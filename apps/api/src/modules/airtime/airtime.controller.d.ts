import { PurchasesService } from '../purchases/purchases.service';
import { PurchaseDto } from '../purchases/dto/purchase.dto';
export declare class AirtimeController {
    private readonly purchases;
    constructor(purchases: PurchasesService);
    /** Convenience endpoint — same as POST /purchases with serviceType=airtime */
    purchase(user: {
        sub: string;
    }, dto: Omit<PurchaseDto, 'serviceType'>, idempotencyKey: string): Promise<{
        transactionId: string;
        status: string;
        message: string;
    }>;
}
//# sourceMappingURL=airtime.controller.d.ts.map