import { PurchasesService } from './purchases.service';
import { ValidateRecipientDto, PurchaseDto } from './dto/purchase.dto';
export declare class PurchasesController {
    private readonly purchases;
    constructor(purchases: PurchasesService);
    validateRecipient(dto: ValidateRecipientDto): Promise<import("../providers/provider.interface").ValidationResult>;
    purchase(user: {
        sub: string;
    }, dto: PurchaseDto, idempotencyKey: string): Promise<{
        transactionId: string;
        status: string;
        message: string;
    }>;
    getPurchase(user: {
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
        events: {
            fromStatus: import("@prisma/client").$Enums.TransactionStatus | null;
            toStatus: import("@prisma/client").$Enums.TransactionStatus;
            createdAt: string;
        }[];
    }>;
}
//# sourceMappingURL=purchases.controller.d.ts.map