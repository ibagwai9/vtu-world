import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderRouterService } from '../modules/providers/provider-router.service';
import { TransactionSettlementService } from '../modules/purchases/transaction-settlement.service';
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
    private readonly providerRouter: ProviderRouterService,
    private readonly settlement: TransactionSettlementService,
  ) {
    super();
  }

  async process(job: Job<PurchaseJobData>): Promise<void> {
    const { transactionId, dto, idempotencyKey } = job.data;
    this.logger.log(`Processing purchase job: transactionId=${transactionId}`);

    // Move to PROVIDER_PENDING (only from WALLET_DEBITED — a retried job must
    // not overwrite a transaction that is already final or reconciling).
    const moved = await this.prisma.transaction.updateMany({
      where: { id: transactionId, status: 'WALLET_DEBITED' },
      data: { status: 'PROVIDER_PENDING' },
    });
    if (moved.count === 0) {
      this.logger.warn(`Purchase job skipped (already processed): transactionId=${transactionId}`);
      return;
    }
    await this.prisma.transactionEvent.create({
      data: {
        transactionId,
        fromStatus: 'WALLET_DEBITED',
        toStatus: 'PROVIDER_PENDING',
        triggeredBy: 'system',
      },
    });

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
        await this.settlement.complete(
          transactionId,
          result.providerReference,
          result.rawResponse,
        );
      } else if (result.status === 'pending') {
        // Outcome unknown — hand to the reconciler. Never refund a pending order.
        this.logger.warn(
          `Purchase still pending at provider: transactionId=${transactionId} message=${result.message ?? 'none'}`,
        );
        await this.settlement.markReconciling(
          transactionId,
          result.message ?? 'Provider returned pending',
          result.providerReference,
        );
      } else {
        // Provider rejected — refund immediately
        await this.settlement.refund(
          transactionId,
          result.message ?? 'Provider declined',
          result.rawResponse,
        );
      }
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'PROVIDER_TIMEOUT') {
        this.logger.warn(`Purchase TIMEOUT: transactionId=${transactionId}`);
        await this.settlement.markReconciling(transactionId, 'Provider timeout after 30s');
      } else {
        const errMsg = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Purchase ERROR: transactionId=${transactionId} error=${errMsg}`);
        // A thrown error means the order was not sent/confirmed — refund.
        await this.settlement.refund(transactionId, errMsg);
      }
    }
  }
}
