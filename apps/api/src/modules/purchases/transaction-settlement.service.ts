import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { WalletsService } from '../wallets/wallets.service';
import { NotificationsService } from '../notifications/notifications.service';

/** Statuses where the wallet is debited but the outcome is not final yet. */
export const PENDING_PURCHASE_STATUSES = [
  'WALLET_DEBITED',
  'PROVIDER_PENDING',
  'RECONCILING',
  'TIMEOUT',
] as const;

/**
 * TransactionSettlementService
 *
 * Single place that moves a debited purchase to a final state:
 *   - complete(): mark COMPLETED (idempotent, only from a pending state)
 *   - refund():   mark PROVIDER_FAILED and credit the wallet once
 *
 * Conditional updates claim the transition first, so the purchase worker,
 * the reconciler and the webhook can never settle the same order twice.
 */
@Injectable()
export class TransactionSettlementService {
  private readonly logger = new Logger(TransactionSettlementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletsService,
    private readonly notifications: NotificationsService,
    private readonly events: EventEmitter2,
  ) {}

  /** Move to RECONCILING so the reconciler checks the provider later. */
  async markReconciling(
    transactionId: string,
    reason: string,
    providerReference?: string,
  ): Promise<void> {
    const txn = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
      select: { status: true, userId: true },
    });
    if (!txn || !this.isPending(txn.status)) return;

    const claimed = await this.prisma.transaction.updateMany({
      where: { id: transactionId, status: txn.status },
      data: {
        status: 'RECONCILING',
        ...(providerReference ? { providerReference } : {}),
      },
    });
    if (claimed.count === 0) return;

    await this.prisma.transactionEvent.create({
      data: {
        transactionId,
        fromStatus: txn.status,
        toStatus: 'RECONCILING',
        triggeredBy: 'system',
        metadata: { reason },
      },
    });
    this.events.emit('transaction.status.updated', {
      userId: txn.userId,
      transactionId,
      status: 'RECONCILING',
    });
  }

  /** Mark the order delivered. Returns true if this call settled it. */
  async complete(
    transactionId: string,
    providerReference?: string,
    rawResponse?: unknown,
  ): Promise<boolean> {
    const txn = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
      select: { status: true, userId: true, serviceType: true, amountKobo: true, metadata: true },
    });
    if (!txn || !this.isPending(txn.status)) return false;

    const existingMeta =
      txn.metadata && typeof txn.metadata === 'object' && !Array.isArray(txn.metadata)
        ? (txn.metadata as Record<string, unknown>)
        : {};

    const claimed = await this.prisma.transaction.updateMany({
      where: { id: transactionId, status: txn.status },
      data: {
        status: 'COMPLETED',
        ...(providerReference ? { providerReference } : {}),
        metadata: {
          ...existingMeta,
          ...(rawResponse !== undefined ? { providerResponse: rawResponse } : {}),
        } as Prisma.InputJsonValue,
      },
    });
    if (claimed.count === 0) return false;

    await this.prisma.transactionEvent.createMany({
      data: [
        {
          transactionId,
          fromStatus: txn.status,
          toStatus: 'PROVIDER_SUCCESS',
          triggeredBy: 'system',
        },
        {
          transactionId,
          fromStatus: 'PROVIDER_SUCCESS',
          toStatus: 'COMPLETED',
          triggeredBy: 'system',
        },
      ],
    });

    await this.notify(txn.userId, {
      title: 'Purchase Successful ✅',
      body: `Your ${txn.serviceType.toLowerCase()} purchase of ₦${Number(txn.amountKobo) / 100} was successful.`,
      type: 'success',
    });

    this.events.emit('transaction.status.updated', {
      userId: txn.userId,
      transactionId,
      status: 'COMPLETED',
    });
    this.logger.log(`Purchase COMPLETED: transactionId=${transactionId}`);
    return true;
  }

  /**
   * Mark the order failed and refund the wallet once.
   * Safe to retry: a PROVIDER_FAILED order is claimed again and the wallet
   * credit is idempotent on `refund_<idempotencyKey>`.
   */
  async refund(transactionId: string, reason: string, rawResponse?: unknown): Promise<boolean> {
    const txn = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
      select: {
        status: true,
        userId: true,
        amountKobo: true,
        idempotencyKey: true,
      },
    });
    if (!txn) return false;
    if (!this.isPending(txn.status) && txn.status !== 'PROVIDER_FAILED') return false;

    const claimed = await this.prisma.transaction.updateMany({
      where: { id: transactionId, status: txn.status },
      data: { status: 'PROVIDER_FAILED' },
    });
    if (claimed.count === 0) return false;

    await this.prisma.transactionEvent.create({
      data: {
        transactionId,
        fromStatus: txn.status,
        toStatus: 'PROVIDER_FAILED',
        triggeredBy: 'system',
        metadata: {
          reason,
          ...(rawResponse !== undefined ? { providerResponse: rawResponse } : {}),
        } as Prisma.InputJsonValue,
      },
    });

    try {
      await this.wallets.creditWallet(
        txn.userId,
        Number(txn.amountKobo),
        `refund_${txn.idempotencyKey}`,
        'refund',
        transactionId,
      );
    } catch (err) {
      this.logger.error(
        `REFUND FAILED transactionId=${transactionId}: ${err instanceof Error ? err.message : 'Unknown'}`,
      );
      return false; // left in PROVIDER_FAILED — the reconciler retries
    }

    await this.prisma.transactionEvent.create({
      data: {
        transactionId,
        fromStatus: 'PROVIDER_FAILED',
        toStatus: 'REFUNDED',
        triggeredBy: 'system',
      },
    });
    await this.prisma.transaction.update({
      where: { id: transactionId },
      data: { status: 'REFUNDED' },
    });

    await this.notify(txn.userId, {
      title: 'Purchase Failed — Refunded',
      body: `Your ₦${Number(txn.amountKobo) / 100} purchase failed${reason ? ` (${reason})` : ''}. The amount has been refunded to your wallet.`,
      type: 'warning',
    });

    this.events.emit('transaction.status.updated', {
      userId: txn.userId,
      transactionId,
      status: 'REFUNDED',
    });
    this.logger.log(`Purchase REFUNDED: transactionId=${transactionId} reason=${reason}`);
    return true;
  }

  private isPending(status: string): boolean {
    return (PENDING_PURCHASE_STATUSES as readonly string[]).includes(status);
  }

  private async notify(
    userId: string,
    input: { title: string; body: string; type: 'success' | 'warning' },
  ): Promise<void> {
    try {
      await this.notifications.createNotification(userId, input);
    } catch (err) {
      this.logger.warn(
        `Notification failed: ${err instanceof Error ? err.message : 'Unknown'}`,
      );
    }
  }
}
