import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
export declare class WalletsService {
    private readonly prisma;
    private readonly events;
    private readonly logger;
    constructor(prisma: PrismaService, events: EventEmitter2);
    getBalance(userId: string): Promise<{
        id: string;
        balanceKobo: number;
        currency: string;
        updatedAt: string;
    }>;
    initiateFunding(userId: string, amountKobo: number): Promise<{
        paymentUrl: string;
        reference: string;
        amountKobo: number;
    }>;
    processWebhook(rawBody: Buffer, signature: string): Promise<void>;
    /**
     * Credit a wallet.
     * MUST insert ledger_entry + update wallet.balanceKobo in ONE transaction.
     * Idempotent: duplicate idempotencyKey → no-op, returns existing entry.
     */
    creditWallet(userId: string, amountKobo: number, idempotencyKey: string, reason: string, transactionId?: string): Promise<void>;
    /**
     * Debit a wallet.
     * MUST insert ledger_entry + update wallet.balanceKobo in ONE transaction.
     * Throws if insufficient balance.
     */
    debitWallet(userId: string, amountKobo: number, transactionId: string, idempotencyKey: string): Promise<void>;
}
//# sourceMappingURL=wallets.service.d.ts.map