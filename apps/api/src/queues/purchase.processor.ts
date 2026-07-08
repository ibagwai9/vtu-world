import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { WalletsService } from '../modules/wallets/wallets.service';
import { ProviderRouterService } from '../modules/providers/provider-router.service';
import { NotificationsService } from '../modules/notifications/notifications.service';
import type { ServiceType } from '../modules/providers/provider.interface';

interface PurchaseJobData {
  transactionId: string;
  userId: string;
  dto: {
    serviceType: string;
    recipient: string;
    amountKobo: number;
    network?: string;
    planId?: string;
    /** Extra context populated by PurchasesService before queuing.
     *  For electricity: discoExternalCode, meterType.
     *  For data: dataPlanCategory, dataSize. */
    metadata?: Record<string, unknown>;
  };
  idempotencyKey: string;
}

@Processor('purchases')
export class PurchaseProcessor extends WorkerHost {
  private readonly logger = new Logger(PurchaseProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletsService,
    private readonly providerRouter: ProviderRouterService,
    private readonly notifications: NotificationsService,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  async process(job: Job<PurchaseJobData>): Promise<void> {
    const { transactionId, userId, dto, idempotencyKey } = job.data;
    this.logger.log(`Processing purchase job: transactionId=${transactionId}`);

    // Move to PROVIDER_PENDING
    await this.appendEvent(transactionId, 'WALLET_DEBITED', 'PROVIDER_PENDING', 'system');
    await this.prisma.transaction.update({
      where: { id: transactionId },
      data: { status: 'PROVIDER_PENDING' },
    });
    this.events.emit('transaction.status.updated', { userId, transactionId, status: 'PROVIDER_PENDING' });

    try {
      const adapter = await this.providerRouter.getAdapter(
        dto.serviceType as ServiceType,
        dto.network,
      );

      const result = await Promise.race([
        adapter.purchase(
          {
            serviceType: dto.serviceType as ServiceType,
            recipient: dto.recipient,
            amountKobo: dto.amountKobo,
            network: dto.network,
            planId: dto.planId,
            metadata: dto.metadata,
          },
          idempotencyKey,
        ),
        // 30-second timeout
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('PROVIDER_TIMEOUT')), 30_000),
        ),
      ]);

      if (result.status === 'success') {
        // Success path
        await this.prisma.$transaction([
          this.prisma.transactionEvent.create({
            data: { transactionId, fromStatus: 'PROVIDER_PENDING', toStatus: 'PROVIDER_SUCCESS', triggeredBy: 'system' },
          }),
          this.prisma.transactionEvent.create({
            data: { transactionId, fromStatus: 'PROVIDER_SUCCESS', toStatus: 'COMPLETED', triggeredBy: 'system' },
          }),
          this.prisma.transaction.update({
            where: { id: transactionId },
            data: {
              status: 'COMPLETED',
              providerReference: result.providerReference,
              metadata: { providerResponse: result.rawResponse } as unknown as import('@prisma/client').Prisma.InputJsonValue,
            },
          }),
        ]);

        await this.notifications.createNotification(userId, {
          title: 'Purchase Successful ✅',
          body: `Your ${dto.serviceType} purchase of ₦${dto.amountKobo / 100} was successful.`,
          type: 'success',
        });

        this.events.emit('transaction.status.updated', { userId, transactionId, status: 'COMPLETED' });
        this.logger.log(`Purchase COMPLETED: transactionId=${transactionId}`);
      } else {
        // Provider failure — refund
        await this.handleFailure(transactionId, userId, dto.amountKobo, idempotencyKey, result.message ?? 'Provider declined');
      }
    } catch (error: unknown) {
      const isTimeout = error instanceof Error && error.message === 'PROVIDER_TIMEOUT';

      if (isTimeout) {
        this.logger.warn(`Purchase TIMEOUT: transactionId=${transactionId}`);
        await this.appendEvent(transactionId, 'PROVIDER_PENDING', 'TIMEOUT', 'system', { reason: 'Provider timeout after 30s' });
        await this.appendEvent(transactionId, 'TIMEOUT', 'RECONCILING', 'system');
        await this.prisma.transaction.update({
          where: { id: transactionId },
          data: { status: 'RECONCILING' },
        });
        this.events.emit('transaction.status.updated', { userId, transactionId, status: 'RECONCILING' });
      } else {
        const errMsg = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Purchase ERROR: transactionId=${transactionId} error=${errMsg}`);
        await this.handleFailure(transactionId, userId, dto.amountKobo, idempotencyKey, errMsg);
      }
    }
  }

  private async handleFailure(
    transactionId: string,
    userId: string,
    amountKobo: number,
    idempotencyKey: string,
    reason: string,
  ): Promise<void> {
    await this.appendEvent(transactionId, 'PROVIDER_PENDING', 'PROVIDER_FAILED', 'system', { reason });
    await this.prisma.transaction.update({
      where: { id: transactionId },
      data: { status: 'PROVIDER_FAILED' },
    });

    // Refund — credit wallet back
    const refundKey = `refund_${idempotencyKey}`;
    try {
      await this.wallets.creditWallet(userId, amountKobo, refundKey, 'refund', transactionId);
      await this.appendEvent(transactionId, 'PROVIDER_FAILED', 'REFUNDED', 'system');
      await this.prisma.transaction.update({
        where: { id: transactionId },
        data: { status: 'REFUNDED' },
      });

      await this.notifications.createNotification(userId, {
        title: 'Purchase Failed — Refunded',
        body: `Your ${amountKobo / 100} ₦ purchase failed. The amount has been refunded to your wallet.`,
        type: 'warning',
      });

      this.events.emit('transaction.status.updated', { userId, transactionId, status: 'REFUNDED' });
    } catch (refundError: unknown) {
      const msg = refundError instanceof Error ? refundError.message : 'Unknown';
      this.logger.error(`REFUND FAILED transactionId=${transactionId}: ${msg}`);
      // Manual review required — leave in PROVIDER_FAILED state
    }
  }

  private async appendEvent(
    transactionId: string,
    fromStatus: string,
    toStatus: string,
    triggeredBy: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.transactionEvent.create({
      data: {
        transactionId,
        fromStatus: fromStatus as 'INITIATED',
        toStatus: toStatus as 'INITIATED',
        triggeredBy,
        ...(metadata ? { metadata: metadata as unknown as import('@prisma/client').Prisma.InputJsonValue } : {}),
      },
    });
  }
}
