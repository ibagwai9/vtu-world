import { RawBodyRequest } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { LedgerService } from './ledger.service';
import type { Request } from 'express';
declare class FundWalletDto {
    amountKobo: number;
}
export declare class WalletsController {
    private readonly wallets;
    private readonly ledger;
    constructor(wallets: WalletsService, ledger: LedgerService);
    getBalance(user: {
        sub: string;
    }): Promise<{
        id: string;
        balanceKobo: number;
        currency: string;
        updatedAt: string;
    }>;
    initiateFunding(user: {
        sub: string;
    }, dto: FundWalletDto): Promise<{
        paymentUrl: string;
        reference: string;
        amountKobo: number;
    }>;
    handleWebhook(req: RawBodyRequest<Request>, signature: string): Promise<{
        received: boolean;
    }>;
    getLedger(user: {
        sub: string;
    }, cursor?: string, limit?: number): Promise<{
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
}
export {};
//# sourceMappingURL=wallets.controller.d.ts.map