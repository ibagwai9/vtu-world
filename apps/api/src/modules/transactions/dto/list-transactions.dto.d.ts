import { ServiceType, TransactionStatus } from '@prisma/client';
export declare class ListTransactionsDto {
    cursor?: string;
    limit?: number;
    serviceType?: ServiceType;
    status?: TransactionStatus;
}
//# sourceMappingURL=list-transactions.dto.d.ts.map