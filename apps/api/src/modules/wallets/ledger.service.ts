import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Wallet history for a user.
   *
   * Returns the wallet ledger entries plus the fee lines that were deducted
   * from bank-transfer fundings (funding service fee + transfer tax). Those
   * fee rows live in the platform ledger so they never change the wallet
   * balance, but users must see what was deducted from each funding.
   */
  async getEntries(userId: string, cursor?: string, limit = 20) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) return { items: [], nextCursor: null };

    const safeLimit = Math.min(Math.max(1, Math.trunc(limit) || 20), 100);

    // Cursor is the id of the last item returned (wallet entry id or 'fee:<id>').
    let cursorDate: Date | undefined;
    if (cursor) {
      if (cursor.startsWith('fee:')) {
        const fee = await this.prisma.platformLedgerEntry.findUnique({
          where: { id: cursor.slice(4) },
          select: { createdAt: true },
        });
        cursorDate = fee?.createdAt;
      } else {
        const entry = await this.prisma.ledgerEntry.findUnique({
          where: { id: cursor },
          select: { createdAt: true },
        });
        cursorDate = entry?.createdAt;
      }
      if (!cursorDate) return { items: [], nextCursor: null };
    }

    const before = cursorDate ? { lt: cursorDate } : undefined;

    const [entries, feeEntries] = await Promise.all([
      this.prisma.ledgerEntry.findMany({
        where: { walletId: wallet.id, ...(before ? { createdAt: before } : {}) },
        take: safeLimit + 1,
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
      }),
      // Only bank-transfer fees were deducted from the wallet credit.
      // Checkout fees were paid on top of the principal, so they are not
      // deducted from the wallet balance.
      this.prisma.platformLedgerEntry.findMany({
        where: {
          userId,
          category: { in: ['REVENUE', 'TAX'] },
          metadata: { path: ['fundingChannel'], equals: 'bank_transfer' },
          ...(before ? { createdAt: before } : {}),
        },
        take: safeLimit + 1,
        orderBy: { createdAt: 'desc' },
        select: { id: true, category: true, amountKobo: true, createdAt: true },
      }),
    ]);

    type HistoryItem = {
      id: string;
      amountKobo: number;
      direction: 'CREDIT' | 'DEBIT';
      reason: string;
      balanceAfterKobo: number | null;
      transactionId: string | null;
      feeCategory?: 'REVENUE' | 'TAX';
      createdAt: Date;
      sortKey: string;
    };

    const merged: HistoryItem[] = [
      ...entries.map((e) => ({
        id: e.id,
        amountKobo: Number(e.amountKobo),
        direction: e.direction,
        reason: e.reason,
        balanceAfterKobo: Number(e.balanceAfterKobo) as number | null,
        transactionId: e.referenceTransactionId,
        createdAt: e.createdAt,
        sortKey: `${e.createdAt.getTime()}|${e.id}`,
      })),
      ...feeEntries.map((f) => ({
        id: `fee:${f.id}`,
        amountKobo: Number(f.amountKobo),
        direction: 'DEBIT' as const,
        reason: f.category === 'TAX' ? 'funding_transfer_tax' : 'funding_service_fee',
        balanceAfterKobo: null,
        transactionId: null,
        feeCategory: f.category as 'REVENUE' | 'TAX',
        createdAt: f.createdAt,
        sortKey: `${f.createdAt.getTime()}|fee:${f.id}`,
      })),
    ].sort((a, b) => (a.sortKey < b.sortKey ? 1 : a.sortKey > b.sortKey ? -1 : 0));

    const hasMore = merged.length > safeLimit;
    const page = hasMore ? merged.slice(0, safeLimit) : merged;
    const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

    return {
      items: page.map(({ sortKey: _sortKey, createdAt, ...rest }) => ({
        ...rest,
        createdAt: createdAt.toISOString(),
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
