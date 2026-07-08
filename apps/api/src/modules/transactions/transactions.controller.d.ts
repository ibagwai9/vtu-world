import { TransactionsService } from './transactions.service';
export declare class TransactionsController {
    private readonly txns;
    constructor(txns: TransactionsService);
    findMany(user: {
        sub: string;
    }, cursor?: string, limit?: number, serviceType?: string, status?: string): Promise<{
        items: {
            amountKobo: number;
            createdAt: string;
            status: import("@prisma/client").$Enums.TransactionStatus;
            id: string;
            serviceType: import("@prisma/client").$Enums.ServiceType;
            recipient: string;
            network: string | null;
        }[];
        nextCursor: string | null;
        hasMore: boolean;
    }>;
    findById(user: {
        sub: string;
    }, id: string): Promise<{
        id: string;
        serviceType: import("@prisma/client").$Enums.ServiceType;
        amountKobo: number;
        status: import("@prisma/client").$Enums.TransactionStatus;
        recipient: string;
        network: string | null;
        providerReference: string | null;
        createdAt: string;
        product: {
            name: string;
            priceKobo: number;
            validity: string | null;
        } | null;
        events: {
            id: string;
            fromStatus: import("@prisma/client").$Enums.TransactionStatus | null;
            toStatus: import("@prisma/client").$Enums.TransactionStatus;
            createdAt: string;
        }[];
    }>;
}
//# sourceMappingURL=transactions.controller.d.ts.map