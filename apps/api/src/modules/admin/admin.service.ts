import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Users ────────────────────────────────────────────────────────────────

  async listUsers(opts: { cursor?: string; limit?: number; search?: string }) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const items = await this.prisma.user.findMany({
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      ...(opts.search ? { where: { phone: { contains: opts.search } } } : {}),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, phone: true, email: true, kycTier: true,
        isActive: true, isSuspended: true, lastLoginAt: true, createdAt: true,
      },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      items: page.map((u) => ({
        ...u,
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        createdAt: u.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async updateUserStatus(
    targetUserId: string,
    action: 'suspend' | 'activate',
    reason?: string,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        isSuspended: action === 'suspend',
        suspendedAt: action === 'suspend' ? new Date() : null,
        suspendReason: action === 'suspend' ? (reason ?? null) : null,
        isActive: action !== 'suspend',
      },
      select: { id: true, isSuspended: true, isActive: true },
    });
  }

  // ── Providers ────────────────────────────────────────────────────────────

  async listProviders() {
    return this.prisma.provider.findMany({
      select: { id: true, name: true, adapterKey: true, isActive: true, sandboxMode: true },
      orderBy: { name: 'asc' },
    });
  }

  async updateProvider(
    providerId: string,
    data: { isActive?: boolean; sandboxMode?: boolean },
  ) {
    const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!provider) throw new NotFoundException('Provider not found');

    return this.prisma.provider.update({
      where: { id: providerId },
      data,
      select: { id: true, name: true, isActive: true, sandboxMode: true },
    });
  }

  // ── Transactions ─────────────────────────────────────────────────────────

  async listTransactions(opts: {
    cursor?: string;
    limit?: number;
    userId?: string;
    status?: string;
    from?: string;
    to?: string;
  }) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const items = await this.prisma.transaction.findMany({
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      where: {
        ...(opts.userId ? { userId: opts.userId } : {}),
        ...(opts.status ? { status: opts.status.toUpperCase() as 'COMPLETED' } : {}),
        ...(opts.from || opts.to
          ? {
              createdAt: {
                ...(opts.from ? { gte: new Date(opts.from) } : {}),
                ...(opts.to ? { lte: new Date(opts.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, serviceType: true, amountKobo: true, status: true,
        recipient: true, userId: true, createdAt: true,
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
    };
  }

  // ── Audit Logs ────────────────────────────────────────────────────────────

  async listAuditLogs(opts: { cursor?: string; limit?: number; action?: string }) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const items = await this.prisma.auditLog.findMany({
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      ...(opts.action ? { where: { action: { contains: opts.action } } } : {}),
      orderBy: { createdAt: 'desc' },
      select: { id: true, userId: true, action: true, metadata: true, createdAt: true },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      items: page.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }
}
