import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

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
      },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;

    return {
      items: page.map((t) => ({
        ...t,
        amountKobo: Number(t.amountKobo),
        createdAt: t.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
      hasMore,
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
