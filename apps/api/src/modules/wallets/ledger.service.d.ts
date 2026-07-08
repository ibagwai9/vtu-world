import { PrismaService } from '../../prisma/prisma.service';
export declare class LedgerService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    getEntries(userId: string, cursor?: string, limit?: number): Promise<{
        items: {
            id: string;
            amountKobo: number;
            direction: import("@prisma/client").$Enums.LedgerDirection;
            reason: string;
            balanceAfterKobo: number;
            transactionId: string | null;
            createdAt: string;
        }[];
        nextCursor: string | null;
    }>;
    reconcile(walletId: string): Promise<{
        matches: boolean;
        ledgerSum: bigint;
        walletBalance: bigint;
        delta: bigint;
    }>;
    /** Runs nightly at 2 AM to check all wallets for ledger discrepancies */
    runDailyReconciliation(): Promise<void>;
}
//# sourceMappingURL=ledger.service.d.ts.map