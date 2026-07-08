export declare class ValidateRecipientDto {
    serviceType: 'airtime' | 'data' | 'cable' | 'electricity' | 'education';
    identifier: string;
    network?: string;
}
export declare class PurchaseDto {
    serviceType: 'airtime' | 'data' | 'cable' | 'electricity' | 'education';
    recipient: string;
    amountKobo: number;
    network?: string;
    planId?: string;
    pin: string;
}
//# sourceMappingURL=purchase.dto.d.ts.map