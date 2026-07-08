import { PrismaService } from '../../prisma/prisma.service';
import { WalletsService } from '../wallets/wallets.service';
import { Queue } from 'bullmq';
import type { PurchaseDto, ValidateRecipientDto } from './dto/purchase.dto';
import { ProviderRouterService } from '../providers/provider-router.service';
export declare class PurchasesService {
    private readonly prisma;
    private readonly wallets;
    private readonly providerRouter;
    private readonly purchaseQueue;
    private readonly logger;
    constructor(prisma: PrismaService, wallets: WalletsService, providerRouter: ProviderRouterService, purchaseQueue: Queue);
    validateRecipient(dto: ValidateRecipientDto): Promise<import("../providers/provider.interface").ValidationResult>;
    purchase(userId: string, dto: PurchaseDto, idempotencyKey: string): Promise<{
        transactionId: string;
        status: string;
        message: string;
    }>;
    getPurchase(userId: string, transactionId: string): Promise<{
        id: string;
        serviceType: import("@prisma/client").$Enums.ServiceType;
        amountKobo: number;
        status: import("@prisma/client").$Enums.TransactionStatus;
        recipient: string;
        network: string | null;
        providerReference: string | null;
        createdAt: string;
        events: {
            fromStatus: import("@prisma/client").$Enums.TransactionStatus | null;
            toStatus: import("@prisma/client").$Enums.TransactionStatus;
            createdAt: string;
        }[];
    }>;
}
//# sourceMappingURL=purchases.service.d.ts.map