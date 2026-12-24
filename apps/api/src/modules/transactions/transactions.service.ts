import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/** Bulk orders encode the batch id at the front of the idempotency key: bulk_<batchId>_<rowId>. */
function batchIdFromKey(key: string | null | undefined): string | null {
  if (!key) return null;
  const match = /^bulk_([A-Za-z0-9-]+)_/.exec(key);
  return match?.[1] ?? null;
}

/** Row id is the part after bulk_<batchId>_. */
export function rowIdFromKey(key: string | null | undefined, batchId: string): string | null {
  if (!key) return null;
  const prefix = `bulk_${batchId}_`;
  if (!key.startsWith(prefix)) return null;
  const rowId = key.slice(prefix.length);
  return rowId.length > 0 ? rowId : null;
}

function metadataObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function stringField(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    userId: string,
    opts: { cursor?: string; limit?: number; serviceType?: string; status?: string },
  ) {
    const limit = Math.min(opts.limit ?? 20, 50);
    const where = {
      userId,
      ...(opts.serviceType ? { serviceType: opts.serviceType.toUpperCase() as 'AIRTIME' } : {}),
      ...(opts.status ? { status: opts.status.toUpperCase() as 'COMPLETED' } : {}),
    };

    const items = await this.prisma.transaction.findMany({
      where,
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        serviceType: true,
        amountKobo: true,
        status: true,
        recipient: true,
        network: true,
        createdAt: true,
        idempotencyKey: true,
        metadata: true,
      },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;

    return {
      items: page.map(({ idempotencyKey, metadata, ...t }) => {
        const meta = metadataObject(metadata);
        return {
          ...t,
          amountKobo: Number(t.amountKobo),
          createdAt: t.createdAt.toISOString(),
          batchId: batchIdFromKey(idempotencyKey),
          planId: stringField(meta?.planId),
          productName: stringField(meta?.productName),
        };
      }),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
      hasMore,
    };
  }

  /**
   * Recent pending data or airtime orders for this user.
   * The bulk upload view uses this to mark rows that already have the same
   * bundle or amount pending, so a batch never submits the same order twice.
   */
  async findPending(userId: string, serviceType?: string) {
    const isAirtime = serviceType?.toLowerCase() === 'airtime';
    const service = isAirtime ? 'AIRTIME' : 'DATA';
    const items = await this.prisma.transaction.findMany({
      where: {
        userId,
        serviceType: service,
        status: { in: ['INITIATED', 'WALLET_DEBITED', 'PROVIDER_PENDING', 'RECONCILING'] },
      },
      take: 500,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        recipient: true,
        network: true,
        serviceType: true,
        amountKobo: true,
        status: true,
        createdAt: true,
        idempotencyKey: true,
        metadata: true,
      },
    });

    return items.map((t) => {
      const meta = metadataObject(t.metadata);
      return {
        id: t.id,
        recipient: t.recipient,
        network: t.network,
        planId: stringField(meta?.planId),
        productName: stringField(meta?.productName),
        amountKobo: Number(t.amountKobo),
        serviceType: t.serviceType,
        status: t.status,
        batchId: batchIdFromKey(t.idempotencyKey),
        createdAt: t.createdAt.toISOString(),
      };
    });
  }

  /**
   * Rows of one past bulk batch, read from the original transactions.
   * Uses the idempotency key to recover the original row id so a repeat
   * reuses the same bulk_<batchId>_<rowId> key and cannot charge twice.
   */
  async findBatch(userId: string, batchId: string) {
    if (!/^[A-Za-z0-9-]{1,40}$/.test(batchId)) {
      throw new NotFoundException('Batch not found');
    }
    const prefix = `bulk_${batchId}_`;
    const items = await this.prisma.transaction.findMany({
      where: { userId, idempotencyKey: { startsWith: prefix } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        serviceType: true,
        amountKobo: true,
        status: true,
        recipient: true,
        network: true,
        createdAt: true,
        idempotencyKey: true,
        metadata: true,
      },
    });
    if (!items.length) throw new NotFoundException('Batch not found');

    return {
      batchId,
      serviceType: items[0]?.serviceType === 'AIRTIME' ? 'airtime' : 'data',
      items: items.map((t) => {
        const meta = metadataObject(t.metadata);
        return {
          transactionId: t.id,
          rowId: rowIdFromKey(t.idempotencyKey, batchId) ?? t.id,
          recipient: t.recipient,
          network: t.network,
          serviceType: t.serviceType,
          planId: stringField(meta?.planId),
          productName: stringField(meta?.productName),
          amountKobo: Number(t.amountKobo),
          status: t.status,
          createdAt: t.createdAt.toISOString(),
        };
      }),
    };
  }

  async findById(userId: string, id: string) {
    const txn = await this.prisma.transaction.findFirst({
      where: { id, userId },
      include: {
        events: { orderBy: { createdAt: 'asc' } },
        product: { select: { name: true, priceKobo: true, validity: true, serviceType: true, network: true } },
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
      product: txn.product
        ? {
            name: txn.product.name,
            priceKobo: Number(txn.product.priceKobo),
            validity: txn.product.validity,
          }
        : null,
      events: txn.events.map((e) => ({
        id: e.id,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }
}
