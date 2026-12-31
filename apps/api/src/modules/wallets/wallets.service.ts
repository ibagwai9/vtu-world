import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as crypto from 'crypto';
import axios from 'axios';
import type { Prisma, VirtualAccount } from '@prisma/client';
import { MonnifyService, type MonnifyAccount } from './monnify.service';
import { PaystackService } from './paystack.service';
import { ZENVTU_BRAND, type ApiBrand } from '../../common/brand';
import {
  computeFundingFee,
  fundingFeeRuleFromEnv,
  type FundingFeeRule,
} from './funding-fee';

@Injectable()
export class WalletsService {
  private readonly logger = new Logger(WalletsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly monnify: MonnifyService,
    private readonly paystack: PaystackService,
  ) {}

  /** Current funding fee rule (naira env vars converted to kobo). */
  getFundingFeeRule(): FundingFeeRule {
    return fundingFeeRuleFromEnv();
  }

  async getBalance(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
      select: { id: true, balanceKobo: true, currency: true, updatedAt: true },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    return {
      id: wallet.id,
      balanceKobo: Number(wallet.balanceKobo), // BigInt → number for JSON
      currency: wallet.currency,
      updatedAt: wallet.updatedAt.toISOString(),
    };
  }

  async getOrCreateVirtualAccount(
    userId: string,
    brand: ApiBrand = ZENVTU_BRAND,
  ): Promise<{
    id: string;
    provider: string;
    accountReference: string;
    accountName: string;
    customerEmail: string | null;
    customerName: string | null;
    accounts: MonnifyAccount[];
    status: string;
    createdAt: string;
  }> {
    const existing = await this.prisma.virtualAccount.findUnique({ where: { userId } });
    if (existing) return this.toVirtualAccountDto(existing);

    const usePaystack = this.paystack.isConfigured();
    if (!usePaystack && !this.monnify.isConfigured()) {
      throw new UnprocessableEntityException(
        'Virtual accounts are not configured. Add PAYSTACK_SECRET_KEY, or MONNIFY_API_KEY, MONNIFY_SECRET_KEY and MONNIFY_CONTRACT_CODE.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, email: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const accountName = `${brand.name} ${user.phone}`.slice(0, 100);
    const customerEmail = user.email ?? `${user.phone}@${brand.emailDomain}`;
    const customerName = `${brand.name} Customer ${user.phone}`.slice(0, 100);

    let created: {
      accountReference: string;
      accountName: string;
      accounts: MonnifyAccount[];
      status: string;
      contractCode: string | null;
    };

    if (usePaystack) {
      const customerCode = await this.paystack.createCustomer({
        email: customerEmail,
        firstName: brand.name,
        lastName: 'Customer',
        phone: user.phone,
      });
      const dva = await this.paystack.createDedicatedAccount(customerCode);
      created = {
        ...dva,
        accountReference: `${brand.key}_${dva.accountReference.replace(/^zenvtu_/, '')}`,
        contractCode: null,
      };
    } else {
      const monnifyAccount = await this.monnify.createReservedAccount({
        accountReference: `${brand.key}_${userId}`,
        accountName,
        customerEmail,
        customerName,
      });
      created = { ...monnifyAccount, contractCode: monnifyAccount.contractCode };
    }

    try {
      const record = await this.prisma.virtualAccount.create({
        data: {
          userId,
          provider: usePaystack ? 'paystack' : 'monnify',
          accountReference: created.accountReference,
          accountName: created.accountName,
          customerEmail,
          customerName,
          accounts: created.accounts as unknown as Prisma.InputJsonValue,
          accountNumbers: created.accounts.map((account) => account.accountNumber),
          primaryBankCode: created.accounts[0]?.bankCode ?? null,
          primaryBankName: created.accounts[0]?.bankName ?? null,
          primaryAccountNumber: created.accounts[0]?.accountNumber ?? null,
          primaryAccountName: created.accounts[0]?.accountName ?? null,
          status: created.status,
          contractCode: created.contractCode,
        },
      });
      return this.toVirtualAccountDto(record);
    } catch (error) {
      const raced = await this.prisma.virtualAccount.findUnique({ where: { userId } });
      if (raced) return this.toVirtualAccountDto(raced);
      throw error;
    }
  }

  /**
   * Paystack webhook signature check.
   * New header `paystack-signature: t=<ts>,v1=<keyId>:<hmac>` signs `${t}.${body}`
   * with SHA-512 HMAC (webhook signing secret). Legacy `x-paystack-signature`
   * is a plain SHA-512 HMAC of the body (webhook secret or secret key).
   */
  private verifyWebhookSignature(
    rawBody: Buffer,
    legacySignature: string | undefined,
    newSignature: string | undefined,
  ): boolean {
    const secrets = [
      process.env.PAYSTACK_WEBHOOK_SECRET ?? '',
      process.env.PAYSTACK_SECRET_KEY ?? '',
    ].filter((value) => value.length > 0);
    if (secrets.length === 0) return false;

    const matches = (givenHex: string, message: Buffer): boolean => {
      const given = givenHex.trim().toLowerCase();
      if (!given) return false;
      return secrets.some((secret) => {
        const expected = crypto.createHmac('sha512', secret).update(message).digest('hex');
        const a = Buffer.from(expected, 'utf8');
        const b = Buffer.from(given, 'utf8');
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      });
    };

    if (newSignature) {
      const parts = newSignature.split(',').reduce<Record<string, string>>((acc, part) => {
        const idx = part.indexOf('=');
        if (idx > 0) acc[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
        return acc;
      }, {});
      const timestamp = parts.t;
      const v1 = parts.v1;
      const hmacHex = v1?.includes(':') ? v1.slice(v1.indexOf(':') + 1) : v1;
      if (timestamp && hmacHex) {
        const signed = Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), rawBody]);
        if (matches(hmacHex, signed)) return true;
      }
    }

    return legacySignature ? matches(legacySignature, rawBody) : false;
  }

  /**
   * Monnify webhook for successful reserved-account transfers.
   * Signature: HMAC-SHA512 of the raw request body using the Monnify secret key.
   */
  async processMonnifyWebhook(rawBody: Buffer, signature: string | undefined): Promise<void> {
    if (!this.monnify.verifyWebhookSignature(rawBody, signature)) {
      this.logger.warn('Monnify webhook signature verification failed');
      throw new UnprocessableEntityException('Invalid webhook signature');
    }

    let event: {
      eventType?: string;
      eventData?: Record<string, unknown>;
    };
    try {
      event = JSON.parse(rawBody.toString()) as typeof event;
    } catch {
      this.logger.warn('Monnify webhook body is not valid JSON');
      return;
    }

    if (event.eventType !== 'SUCCESSFUL_TRANSACTION') return;

    const data = event.eventData ?? {};
    if (data.paymentStatus !== 'PAID') return;
    if (typeof data.currency === 'string' && data.currency !== 'NGN') {
      this.logger.warn(`Monnify webhook ignored non-NGN currency: ${data.currency}`);
      return;
    }

    const product = this.asRecord(data.product);
    const productType = this.asString(product?.type);
    if (productType && productType !== 'RESERVED_ACCOUNT') return;

    const destination = this.asRecord(data.destinationAccountInformation);
    const accountReference =
      this.asString(data.accountReference) ??
      this.asString(product?.reference) ??
      this.asString(this.asRecord(data.metaData)?.accountReference);
    const accountNumber = this.asString(destination?.accountNumber);

    const or: Prisma.VirtualAccountWhereInput[] = [];
    if (accountReference) or.push({ accountReference });
    if (accountNumber) or.push({ accountNumbers: { has: accountNumber } });
    if (or.length === 0) {
      this.logger.warn('Monnify webhook has no account reference or destination account number');
      return;
    }

    const virtualAccount = await this.prisma.virtualAccount.findFirst({ where: { OR: or } });
    if (!virtualAccount) {
      this.logger.warn(`Monnify webhook for unknown account: ref=${accountReference ?? 'n/a'}`);
      return;
    }

    const amountKobo = this.nairaToKobo(data.amountPaid);
    if (amountKobo <= 0) {
      this.logger.warn(`Monnify webhook has invalid amountPaid: ${String(data.amountPaid)}`);
      return;
    }

    const transactionReference = this.asString(data.transactionReference);
    const paymentReference = this.asString(data.paymentReference);
    const eventKey = transactionReference ?? paymentReference;
    if (!eventKey) {
      this.logger.warn('Monnify webhook missing transaction and payment references');
      return;
    }

    await this.settleBankTransferFunding({
      userId: virtualAccount.userId,
      principalKobo: amountKobo,
      walletKey: `monnify:${eventKey}`,
      provider: 'monnify',
      reference: eventKey,
      metadata: {
        provider: 'monnify',
        transactionReference,
        paymentReference,
        accountReference: virtualAccount.accountReference,
        paidOn: this.asString(data.paidOn),
        paymentMethod: this.asString(data.paymentMethod),
      },
    });
  }

  private toVirtualAccountDto(account: VirtualAccount): {
    id: string;
    provider: string;
    accountReference: string;
    accountName: string;
    customerEmail: string | null;
    customerName: string | null;
    accounts: MonnifyAccount[];
    status: string;
    createdAt: string;
  } {
    return {
      id: account.id,
      provider: account.provider,
      accountReference: account.accountReference,
      accountName: account.accountName,
      customerEmail: account.customerEmail,
      customerName: account.customerName,
      accounts: Array.isArray(account.accounts) ? (account.accounts as unknown as MonnifyAccount[]) : [],
      status: account.status,
      createdAt: account.createdAt.toISOString(),
    };
  }

  private asRecord(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private asString(value: unknown): string | null {
    return typeof value === 'string' && value.length > 0 ? value : null;
  }

  private nairaToKobo(value: unknown): number {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? Math.round(value * 100) : 0;
    }
    if (typeof value === 'string') {
      const parsed = Number(value.replace(/,/g, '').trim());
      return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
    }
    return 0;
  }

  async initiateFunding(
    userId: string,
    amountKobo: number,
    brand: ApiBrand = ZENVTU_BRAND,
  ): Promise<{
    paymentUrl: string;
    reference: string;
    amountKobo: number;
    feeKobo: number;
    serviceFeeKobo: number;
    transferTaxKobo: number;
    totalToPayKobo: number;
  }> {
    const paystackKey = process.env.PAYSTACK_SECRET_KEY ?? '';
    if (!paystackKey || paystackKey.startsWith('sk_test_REPLACE')) {
      throw new UnprocessableEntityException(
        'Payment gateway is not configured. Set PAYSTACK_SECRET_KEY in your .env file.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, email: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const reference = `fund_${userId}_${Date.now()}`;
    // Customer pays principal + fee; the wallet receives the principal only.
    const fee = computeFundingFee(amountKobo, fundingFeeRuleFromEnv(), 'checkout');

    // Paystack Initialize Transaction
    let response: { data: { data: { authorization_url: string; reference: string } } };
    try {
      response = await axios.post<{
        status: boolean;
        data: { authorization_url: string; reference: string };
      }>(
        'https://api.paystack.co/transaction/initialize',
        {
          email: user.email ?? `${user.phone}@${brand.emailDomain}`,
          amount: fee.totalToPayKobo, // Paystack uses kobo already
          reference,
          callback_url: `${brand.url}/wallet`,
          metadata: {
            userId,
            brand: brand.key,
            fundingType: 'checkout',
            principalKobo: fee.principalKobo,
            feeKobo: fee.feeKobo,
            serviceFeeKobo: fee.serviceFeeKobo,
            transferTaxKobo: fee.transferTaxKobo,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${paystackKey}`,
            'Content-Type': 'application/json',
          },
        },
      );
    } catch (error) {
      const providerMessage = axios.isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      this.logger.error(
        `Paystack initialize failed: ${providerMessage ?? (error as Error).message}`,
      );
      throw new UnprocessableEntityException(
        'Card/bank funding is not available right now. Please try again later.',
      );
    }

    return {
      paymentUrl: response.data.data.authorization_url,
      reference,
      amountKobo: fee.principalKobo,
      feeKobo: fee.feeKobo,
      serviceFeeKobo: fee.serviceFeeKobo,
      transferTaxKobo: fee.transferTaxKobo,
      totalToPayKobo: fee.totalToPayKobo,
    };
  }

  async processWebhook(
    rawBody: Buffer,
    signature: string,
    newSignature?: string,
  ): Promise<void> {
    if (!this.verifyWebhookSignature(rawBody, signature, newSignature)) {
      this.logger.warn('Webhook signature verification failed');
      throw new UnprocessableEntityException('Invalid webhook signature');
    }

    const event = JSON.parse(rawBody.toString()) as {
      event: string;
      data: {
        reference: string;
        amount: number;
        status: string;
        channel?: string;
        metadata?: {
          userId?: string;
          receiver_account_number?: string;
          principalKobo?: number;
          feeKobo?: number;
          serviceFeeKobo?: number;
          transferTaxKobo?: number;
        };
        authorization?: { receiver_bank_account_number?: string };
        dedicated_account?: { account_number?: string };
      };
    };

    if (event.event !== 'charge.success') return;
    if (event.data.status !== 'success') return;

    const { reference, amount, metadata, channel, authorization, dedicated_account } = event.data;
    const userId = metadata?.userId;
    if (userId) {
      // Paystack checkout funding: the customer paid principal + fee.
      // Credit the principal only after verifying the paid amount covers both.
      const principal = Number(metadata?.principalKobo);
      if (Number.isFinite(principal) && principal > 0) {
        const metaFee = Number(metadata?.feeKobo);
        const metaService = Number(metadata?.serviceFeeKobo);
        const metaTax = Number(metadata?.transferTaxKobo);
        const metaFeeValid =
          [metaFee, metaService, metaTax].every((v) => Number.isFinite(v) && v >= 0) &&
          metaFee === metaService + metaTax;
        const computed = computeFundingFee(principal, fundingFeeRuleFromEnv(), 'checkout');
        const fee = metaFeeValid
          ? { feeKobo: metaFee, serviceFeeKobo: metaService, transferTaxKobo: metaTax }
          : computed;
        const expectedTotal = principal + fee.feeKobo;

        if (amount < expectedTotal) {
          this.logger.error(
            `Paystack checkout amount too low: reference=${reference} paid=${amount} expected=${expectedTotal}`,
          );
          throw new UnprocessableEntityException(
            'Paid amount does not cover the funding amount and fee',
          );
        }

        await this.creditWallet(userId, principal, reference, 'wallet_fund');
        await this.recordFundingFee({
          idempotencyBase: reference,
          provider: 'paystack',
          userId,
          reference,
          fundingChannel: 'checkout',
          serviceFeeKobo: fee.serviceFeeKobo,
          transferTaxKobo: fee.transferTaxKobo,
        });
        this.logger.log(
          `Paystack checkout funding credited: userId=${userId} principal=${principal} fee=${fee.feeKobo} ref=${reference}`,
        );
        return;
      }

      // Legacy payment started before the fee rule: the amount is the principal.
      await this.creditWallet(userId, amount, reference, 'wallet_fund');
      return;
    }

    // Bank transfer to a dedicated virtual account has no userId metadata —
    // match the receiving account number to the user's virtual account.
    const accountNumber =
      authorization?.receiver_bank_account_number ??
      dedicated_account?.account_number ??
      metadata?.receiver_account_number;
    if (!accountNumber) {
      this.logger.error(`Webhook missing userId in metadata: reference=${reference}`);
      return;
    }

    const virtualAccount = await this.prisma.virtualAccount.findFirst({
      where: { provider: 'paystack', accountNumbers: { has: accountNumber } },
    });
    if (!virtualAccount) {
      this.logger.warn(`Paystack webhook for unknown virtual account: ${accountNumber}`);
      return;
    }

    await this.settleBankTransferFunding({
      userId: virtualAccount.userId,
      principalKobo: amount,
      walletKey: `paystack:${reference}`,
      provider: 'paystack_dva',
      reference,
      metadata: { provider: 'paystack', reference, channel, accountNumber },
    });
  }

  /**
   * Bank transfer to a dedicated account: the sender sends the principal only,
   * so the funding fee is deducted from the wallet credit. The wallet can
   * never be credited a negative amount. The fee split is recorded in the
   * platform fee ledger (revenue + tax) and the net principal is credited to
   * the wallet in one ledger entry.
   */
  private async settleBankTransferFunding(params: {
    userId: string;
    principalKobo: number;
    walletKey: string;
    provider: 'paystack_dva' | 'monnify';
    reference: string;
    metadata: Record<string, unknown>;
  }): Promise<void> {
    const breakdown = computeFundingFee(
      params.principalKobo,
      fundingFeeRuleFromEnv(),
      'bank_transfer',
    );

    if (breakdown.walletCreditKobo > 0) {
      await this.creditWallet(
        params.userId,
        breakdown.walletCreditKobo,
        params.walletKey,
        'wallet_fund',
        undefined,
        {
          ...params.metadata,
          fundingType: 'bank_transfer',
          principalKobo: breakdown.principalKobo,
          feeKobo: breakdown.feeKobo,
          serviceFeeKobo: breakdown.serviceFeeKobo,
          transferTaxKobo: breakdown.transferTaxKobo,
        } as Prisma.InputJsonValue,
      );
    }

    await this.recordFundingFee({
      idempotencyBase: params.walletKey,
      provider: params.provider,
      userId: params.userId,
      reference: params.reference,
      fundingChannel: 'bank_transfer',
      serviceFeeKobo: breakdown.serviceFeeKobo,
      transferTaxKobo: breakdown.transferTaxKobo,
    });

    this.logger.log(
      `Bank transfer funding settled: userId=${params.userId} provider=${params.provider} ` +
        `principal=${breakdown.principalKobo} fee=${breakdown.feeKobo} credited=${breakdown.walletCreditKobo} ref=${params.reference}`,
    );
  }

  /**
   * Record the funding fee in the platform ledger: the ZenVTU revenue part and
   * the tax part as separate entries. Idempotent on the unique idempotencyKey
   * so a repeated webhook cannot record the fee twice.
   */
  private async recordFundingFee(params: {
    idempotencyBase: string;
    provider: string;
    userId: string;
    reference: string;
    fundingChannel: 'checkout' | 'bank_transfer';
    serviceFeeKobo: number;
    transferTaxKobo: number;
  }): Promise<void> {
    const feeMetadata = {
      idempotencyBase: params.idempotencyBase,
      fundingChannel: params.fundingChannel,
    } as Prisma.InputJsonValue;
    const rows: Array<{
      category: string;
      reason: string;
      amountKobo: bigint;
      provider: string;
      userId: string;
      reference: string;
      idempotencyKey: string;
      metadata: Prisma.InputJsonValue;
    }> = [];

    if (params.serviceFeeKobo > 0) {
      rows.push({
        category: 'REVENUE',
        reason: 'funding_service_fee',
        amountKobo: BigInt(params.serviceFeeKobo),
        provider: params.provider,
        userId: params.userId,
        reference: params.reference,
        idempotencyKey: `${params.idempotencyBase}:revenue`,
        metadata: feeMetadata,
      });
    }
    if (params.transferTaxKobo > 0) {
      rows.push({
        category: 'TAX',
        reason: 'funding_transfer_tax',
        amountKobo: BigInt(params.transferTaxKobo),
        provider: params.provider,
        userId: params.userId,
        reference: params.reference,
        idempotencyKey: `${params.idempotencyBase}:tax`,
        metadata: feeMetadata,
      });
    }
    if (rows.length === 0) return;

    try {
      await this.prisma.platformLedgerEntry.createMany({
        data: rows,
        skipDuplicates: true,
      });
    } catch (err) {
      this.logger.error(
        `FUNDING FEE LEDGER FAILED reference=${params.reference}: ${err instanceof Error ? err.message : 'Unknown'}`,
      );
    }
  }

  /**
   * Credit a wallet.
   * MUST insert ledger_entry + update wallet.balanceKobo in ONE transaction.
   * Idempotent: duplicate idempotencyKey → no-op, returns existing entry.
   */
  async creditWallet(
    userId: string,
    amountKobo: number,
    idempotencyKey: string,
    reason: string,
    transactionId?: string,
    metadata?: Prisma.InputJsonValue,
  ): Promise<void> {
    if (amountKobo <= 0) {
      this.logger.warn(`Skipped non-positive wallet credit: key=${idempotencyKey} amount=${amountKobo}`);
      return;
    }

    // Idempotency check
    const existing = await this.prisma.ledgerEntry.findUnique({
      where: { idempotencyKey },
    });
    if (existing) {
      this.logger.debug(`Duplicate credit idempotency key: ${idempotencyKey} — skipping`);
      return;
    }

    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Wallet not found');

    const newBalance = wallet.balanceKobo + BigInt(amountKobo);

    // DBA Rule: MUST be one atomic transaction
    await this.prisma.$transaction([
      this.prisma.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          amountKobo: BigInt(amountKobo),
          direction: 'CREDIT',
          reason,
          idempotencyKey,
          balanceAfterKobo: newBalance,
          ...(transactionId ? { referenceTransactionId: transactionId } : {}),
          ...(metadata !== undefined ? { metadata } : {}),
        },
      }),
      this.prisma.wallet.update({
        where: { id: wallet.id },
        data: { balanceKobo: { increment: BigInt(amountKobo) } },
      }),
    ]);

    // Emit realtime event for WebSocket push
    this.events.emit('wallet.balance.updated', {
      userId,
      balanceKobo: Number(newBalance),
    });
  }

  /**
   * Debit a wallet.
   * MUST insert ledger_entry + update wallet.balanceKobo in ONE transaction.
   * Throws if insufficient balance.
   */
  async debitWallet(
    userId: string,
    amountKobo: number,
    transactionId: string,
    idempotencyKey: string,
  ): Promise<void> {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Wallet not found');

    if (wallet.balanceKobo < BigInt(amountKobo)) {
      throw new UnprocessableEntityException(
        `Insufficient balance. Available: ${Number(wallet.balanceKobo)} kobo`,
      );
    }

    const newBalance = wallet.balanceKobo - BigInt(amountKobo);

    await this.prisma.$transaction([
      this.prisma.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          amountKobo: BigInt(amountKobo),
          direction: 'DEBIT',
          reason: 'purchase',
          idempotencyKey,
          balanceAfterKobo: newBalance,
          referenceTransactionId: transactionId,
        },
      }),
      this.prisma.wallet.update({
        where: { id: wallet.id },
        data: { balanceKobo: { decrement: BigInt(amountKobo) } },
      }),
    ]);

    this.events.emit('wallet.balance.updated', {
      userId,
      balanceKobo: Number(newBalance),
    });
  }
}
