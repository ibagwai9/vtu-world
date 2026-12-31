import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderRouterService } from '../providers/provider-router.service';
import type { ProviderAdapter, ServiceType } from '../providers/provider.interface';
import { TransactionSettlementService } from './transaction-settlement.service';

/**
 * TransactionReconcilerService
 *
 * Every minute it checks purchases whose outcome is not final yet
 * (WALLET_DEBITED, PROVIDER_PENDING, RECONCILING, TIMEOUT) and asks the
 * provider for the real status by the original request-id.
 *
 *   success  → mark COMPLETED
 *   failed   → mark failed and refund the wallet
 *   pending  → keep checking, auto-refund after RECONCILE_MAX_AGE_MS
 *
 * A PROVIDER_FAILED order that still has no refund (wallet credit failed)
 * is retried. No debit stays pending forever.
 */
@Injectable()
export class TransactionReconcilerService {
  private readonly logger = new Logger(TransactionReconcilerService.name);
  private running = false;

  /** Grace period before the first check (gives the purchase worker time). */
  private static readonly FIRST_CHECK_AFTER_MS = 30_000;
  /** Final timeout: refund if the provider has not confirmed by then. */
  private static readonly RECONCILE_MAX_AGE_MS = 20 * 60_000;
  /** Retry stuck refunds after this delay. */
  private static readonly REFUND_RETRY_AFTER_MS = 60_000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerRouter: ProviderRouterService,
    private readonly settlement: TransactionSettlementService,
  ) {}

  @Interval(60_000)
  async handleInterval(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.reconcilePending();
    } catch (err) {
      this.logger.error(
        `Reconcile run failed: ${err instanceof Error ? err.message : 'Unknown'}`,
      );
    } finally {
      this.running = false;
    }
  }

  async reconcilePending(): Promise<{ checked: number; completed: number; refunded: number }> {
    const now = Date.now();
    const transactions = await this.prisma.transaction.findMany({
      where: {
        OR: [
          {
            status: { in: ['WALLET_DEBITED', 'PROVIDER_PENDING', 'RECONCILING', 'TIMEOUT'] },
            createdAt: { lt: new Date(now - TransactionReconcilerService.FIRST_CHECK_AFTER_MS) },
          },
          {
            status: 'PROVIDER_FAILED',
            updatedAt: { lt: new Date(now - TransactionReconcilerService.REFUND_RETRY_AFTER_MS) },
          },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    let completed = 0;
    let refunded = 0;

    for (const txn of transactions) {
      if (txn.status === 'PROVIDER_FAILED') {
        const ok = await this.settlement.refund(txn.id, 'Refund retry for failed purchase');
        if (ok) refunded++;
        continue;
      }

      const ageMs = now - txn.createdAt.getTime();
      const timedOut = ageMs > TransactionReconcilerService.RECONCILE_MAX_AGE_MS;

      let adapter: ProviderAdapter;
      try {
        adapter = await this.providerRouter.getAdapter(
          txn.serviceType.toLowerCase() as ServiceType,
          txn.network ?? undefined,
        );
      } catch (err) {
        this.logger.warn(
          `Reconcile: no adapter for transactionId=${txn.id}: ${err instanceof Error ? err.message : 'Unknown'}`,
        );
        if (timedOut) {
          await this.settlement.refund(txn.id, 'Provider unavailable during reconciliation');
          refunded++;
        }
        continue;
      }

      if (typeof adapter.requery !== 'function') {
        if (timedOut) {
          await this.settlement.refund(txn.id, 'Provider does not support status checks');
          refunded++;
        }
        continue;
      }

      try {
        const result = await adapter.requery(txn.idempotencyKey);
        if (result.status === 'success') {
          const ok = await this.settlement.complete(
            txn.id,
            result.providerReference ?? txn.idempotencyKey,
            result.rawResponse,
          );
          if (ok) completed++;
        } else if (result.status === 'failed') {
          const ok = await this.settlement.refund(
            txn.id,
            result.message ?? 'Provider rejected the order',
            result.rawResponse,
          );
          if (ok) refunded++;
        } else if (timedOut) {
          const ok = await this.settlement.refund(
            txn.id,
            'Provider did not confirm the order in time',
          );
          if (ok) refunded++;
        }
      } catch (err) {
        this.logger.warn(
          `Reconcile: requery failed transactionId=${txn.id}: ${err instanceof Error ? err.message : 'Unknown'}`,
        );
        if (timedOut) {
          await this.settlement.refund(txn.id, 'Provider status check failed');
          refunded++;
        }
      }
    }

    if (transactions.length > 0) {
      this.logger.log(
        `Reconcile run: checked=${transactions.length} completed=${completed} refunded=${refunded}`,
      );
    }

    return { checked: transactions.length, completed, refunded };
  }
}
