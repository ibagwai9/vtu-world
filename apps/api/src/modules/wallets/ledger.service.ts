import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getEntries(userId: string, cursor?: string, limit = 20) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) return { items: [], nextCursor: null };

    const entries = await this.prisma.ledgerEntry.findMany({
      where: { walletId: wallet.id },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        amountKobo: true,
        direction: true,
        reason: true,
        balanceAfterKobo: true,
        referenceTransactionId: true,
        createdAt: true,
      },
    });

    const hasMore = entries.length > limit;
    const items = hasMore ? entries.slice(0, limit) : entries;
    const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;

    return {
      items: items.map((e) => ({
        id: e.id,
        amountKobo: Number(e.amountKobo),
        direction: e.direction,
        reason: e.reason,
        balanceAfterKobo: Number(e.balanceAfterKobo),
        transactionId: e.referenceTransactionId,
        createdAt: e.createdAt.toISOString(),
      })),
      nextCursor,
    };
  }

  async reconcile(walletId: string): Promise<{
    matches: boolean;
    ledgerSum: bigint;
    walletBalance: bigint;
    delta: bigint;
  }> {
    const [wallet, ledgerAgg] = await Promise.all([
      this.prisma.wallet.findUnique({ where: { id: walletId }, select: { balanceKobo: true } }),
      this.prisma.ledgerEntry.groupBy({
        by: ['direction'],
        where: { walletId },
        _sum: { amountKobo: true },
      }),
    ]);

    if (!wallet) {
      return { matches: false, ledgerSum: BigInt(0), walletBalance: BigInt(0), delta: BigInt(0) };
    }

    let credits = BigInt(0);
    let debits = BigInt(0);
    for (const row of ledgerAgg) {
      if (row.direction === 'CREDIT') credits = row._sum.amountKobo ?? BigInt(0);
      if (row.direction === 'DEBIT') debits = row._sum.amountKobo ?? BigInt(0);
    }

    const ledgerSum = credits - debits;
    const walletBalance = wallet.balanceKobo;
    const delta = walletBalance - ledgerSum;

    return {
      matches: delta === BigInt(0),
      ledgerSum,
      walletBalance,
      delta,
    };
  }

  /** Runs nightly at 2 AM to check all wallets for ledger discrepancies */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runDailyReconciliation(): Promise<void> {
    this.logger.log('Starting daily ledger reconciliation...');

    const wallets = await this.prisma.wallet.findMany({ select: { id: true, userId: true } });
    let mismatches = 0;

    for (const wallet of wallets) {
      const result = await this.reconcile(wallet.id);
      if (!result.matches) {
        mismatches++;
        this.logger.error(
          `RECONCILIATION MISMATCH walletId=${wallet.id} userId=${wallet.userId} ` +
            `ledger=${result.ledgerSum} balance=${result.walletBalance} delta=${result.delta}`,
        );
        // TODO: alert via email/Slack, freeze wallet for manual review
      }
    }

    this.logger.log(
      `Reconciliation complete. ${wallets.length} wallets checked. ${mismatches} mismatches.`,
    );
  }
}
