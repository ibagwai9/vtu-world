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

@Injectable()
export class WalletsService {
  private readonly logger = new Logger(WalletsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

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

  async initiateFunding(userId: string, amountKobo: number): Promise<{
    paymentUrl: string;
    reference: string;
    amountKobo: number;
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

    // Paystack Initialize Transaction
    const response = await axios.post<{
      status: boolean;
      data: { authorization_url: string; reference: string };
    }>(
      'https://api.paystack.co/transaction/initialize',
      {
        email: user.email ?? `${user.phone}@vtu.app`,
        amount: amountKobo, // Paystack uses kobo already
        reference,
        metadata: { userId },
      },
      {
        headers: {
          Authorization: `Bearer ${paystackKey}`,
          'Content-Type': 'application/json',
        },
      },
    );

    return {
      paymentUrl: response.data.data.authorization_url,
      reference,
      amountKobo,
    };
  }

  async processWebhook(rawBody: Buffer, signature: string): Promise<void> {
    // Verify Paystack HMAC-SHA512 signature
    const expectedSig = crypto
      .createHmac('sha512', process.env.PAYSTACK_WEBHOOK_SECRET ?? '')
      .update(rawBody)
      .digest('hex');

    if (signature !== expectedSig) {
      this.logger.warn('Webhook signature verification failed');
      throw new UnprocessableEntityException('Invalid webhook signature');
    }

    const event = JSON.parse(rawBody.toString()) as {
      event: string;
      data: {
        reference: string;
        amount: number;
        status: string;
        metadata?: { userId?: string };
      };
    };

    if (event.event !== 'charge.success') return;
    if (event.data.status !== 'success') return;

    const { reference, amount, metadata } = event.data;
    const userId = metadata?.userId;
    if (!userId) {
      this.logger.error(`Webhook missing userId in metadata: reference=${reference}`);
      return;
    }

    await this.creditWallet(userId, amount, reference, 'wallet_fund');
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
  ): Promise<void> {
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
