import {
  Injectable,
  UnprocessableEntityException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WalletsService } from '../wallets/wallets.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as argon2 from 'argon2';
import type { PurchaseDto, ValidateRecipientDto } from './dto/purchase.dto';
import { ProviderRouterService } from '../providers/provider-router.service';
import type { ServiceType } from '../providers/provider.interface';

@Injectable()
export class PurchasesService {
  private readonly logger = new Logger(PurchasesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletsService,
    private readonly providerRouter: ProviderRouterService,
    @InjectQueue('purchases') private readonly purchaseQueue: Queue,
  ) {}

  async validateRecipient(dto: ValidateRecipientDto) {
    const adapter = await this.providerRouter.getAdapter(
      dto.serviceType as ServiceType,
      dto.network,
    );
    return adapter.validateRecipient(dto.serviceType as ServiceType, dto.identifier, dto.network);
  }

  /** Verify a user's transaction PIN once (used by the bulk batch starter). */
  async verifyPin(userId: string, pin: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { pinHash: true },
    });
    if (!user?.pinHash) {
      throw new UnprocessableEntityException('Please set your transaction PIN first');
    }
    const pinValid = await argon2.verify(user.pinHash, pin);
    if (!pinValid) {
      throw new UnprocessableEntityException('Invalid PIN');
    }
  }

  async purchase(
    userId: string,
    dto: PurchaseDto,
    idempotencyKey: string,
    internal?: { pinVerified?: boolean },
  ): Promise<{ transactionId: string; status: string; message: string }> {
    // 1. Idempotency check — return existing transaction if key was seen
    const existing = await this.prisma.transaction.findUnique({
      where: { idempotencyKey },
    });
    if (existing) {
      return {
        transactionId: existing.id,
        status: existing.status,
        message: 'Transaction already exists',
      };
    }

    // 2. Verify PIN (skipped only when a trusted server caller verified it once)
    if (!internal?.pinVerified) {
      await this.verifyPin(userId, dto.pin);
    }

    // 2.5 Resolve product/plan — server-side price is authoritative for data plans
    const serviceTypeUpper = dto.serviceType.toUpperCase() as 'AIRTIME';
    const product = dto.planId
      ? await this.prisma.product.findFirst({
          where: {
            externalCode: dto.planId,
            serviceType: serviceTypeUpper,
            ...(dto.network
              ? { network: { equals: dto.network, mode: 'insensitive' } }
              : {}),
            isActive: true,
          },
          include: { disco: true },
        })
      : null;

    if (dto.serviceType === 'data' && !product) {
      throw new UnprocessableEntityException('Invalid or unavailable data plan');
    }

    const amountKobo = product ? Number(product.priceKobo) : dto.amountKobo;

    let resolvedProductId: string | undefined;
    let purchaseMetadata: Record<string, unknown> = {};

    if (product) {
      resolvedProductId = product.id;
      purchaseMetadata = {
        planId: dto.planId,
        productName: product.name,
        ...(product.disco
          ? {
              discoExternalCode: product.externalCode,
              discoCode: product.disco.code,
              discoName: product.disco.name,
              meterType: product.meterType ?? 'prepaid',
            }
          : {}),
        ...(product.dataPlanCategory
          ? {
              dataPlanCategory: product.dataPlanCategory,
              dataSize: product.dataSize,
            }
          : {}),
      };
    } else if (dto.planId) {
      purchaseMetadata = { planId: dto.planId };
    }

    // 3. Check wallet balance
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Wallet not found');
    if (wallet.balanceKobo < BigInt(amountKobo)) {
      throw new UnprocessableEntityException(
        `Insufficient balance. Available: ₦${Number(wallet.balanceKobo) / 100}`,
      );
    }

    // 4. Atomic DB transaction: create txn record + debit wallet
    const transaction = await this.prisma.$transaction(async (tx) => {
      // Create transaction row
      const newTxn = await tx.transaction.create({
        data: {
          userId,
          serviceType: serviceTypeUpper,
          amountKobo: BigInt(amountKobo),
          recipient: dto.recipient,
          network: dto.network,
          status: 'INITIATED',
          idempotencyKey,
          ...(resolvedProductId ? { productId: resolvedProductId } : {}),
          metadata: Object.keys(purchaseMetadata).length > 0
            ? (purchaseMetadata as import('@prisma/client').Prisma.InputJsonValue)
            : undefined,
        },
      });

      // Log INITIATED event
      await tx.transactionEvent.create({
        data: {
          transactionId: newTxn.id,
          fromStatus: null,
          toStatus: 'INITIATED',
          triggeredBy: 'system',
        },
      });

      // Debit wallet — ledger entry + balance update in the same transaction
      const debitIdempotencyKey = `debit_${idempotencyKey}`;
      const newBalance = wallet.balanceKobo - BigInt(amountKobo);

      await tx.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          amountKobo: BigInt(amountKobo),
          direction: 'DEBIT',
          reason: 'purchase',
          idempotencyKey: debitIdempotencyKey,
          balanceAfterKobo: newBalance,
          referenceTransactionId: newTxn.id,
        },
      });

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balanceKobo: { decrement: BigInt(amountKobo) } },
      });

      // Log WALLET_DEBITED event
      await tx.transactionEvent.create({
        data: {
          transactionId: newTxn.id,
          fromStatus: 'INITIATED',
          toStatus: 'WALLET_DEBITED',
          triggeredBy: 'system',
        },
      });

      // Update transaction status
      await tx.transaction.update({
        where: { id: newTxn.id },
        data: { status: 'WALLET_DEBITED' },
      });

      return newTxn;
    });

    // 5. Enqueue provider job (async — returns 202 immediately)
    await this.purchaseQueue.add(
      'process-purchase',
      {
        transactionId: transaction.id,
        userId,
        dto: {
          serviceType: dto.serviceType,
          recipient: dto.recipient,
          amountKobo,
          network: dto.network,
          planId: dto.planId,
          // Carry resolved metadata (discoExternalCode, meterType, etc.) into the job
          metadata: (transaction.metadata as Record<string, unknown>) ?? undefined,
        },
        idempotencyKey,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    );

    this.logger.log(`Purchase queued: transactionId=${transaction.id} userId=${userId}`);

    return {
      transactionId: transaction.id,
      status: 'WALLET_DEBITED',
      message: 'Purchase initiated. Processing with provider.',
    };
  }

  async getPurchase(userId: string, transactionId: string) {
    const txn = await this.prisma.transaction.findFirst({
      where: { id: transactionId, userId },
      include: {
        events: { orderBy: { createdAt: 'asc' } },
        product: true,
      },
    });
    if (!txn) throw new NotFoundException('Transaction not found');

    return {
      id: txn.id,
      serviceType: txn.serviceType,
      amountKobo: Number(txn.amountKobo),
      status: txn.status,
      recipient: txn.recipient,
      network: txn.network,
      providerReference: txn.providerReference,
      createdAt: txn.createdAt.toISOString(),
      events: txn.events.map((e) => ({
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }
}
