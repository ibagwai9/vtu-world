import { PurchasesService } from '../purchases/purchases.service';
import { PurchaseDto } from '../purchases/dto/purchase.dto';
export declare class CableTvController {
    private readonly purchases;
    constructor(purchases: PurchasesService);
    purchase(user: {
        sub: string;
    }, dto: Omit<PurchaseDto, 'serviceType'>, idempotencyKey: string): Promise<{
        transactionId: string;
        status: string;
        message: string;
    }>;
}
//# sourceMappingURL=cable-tv.controller.d.ts.map