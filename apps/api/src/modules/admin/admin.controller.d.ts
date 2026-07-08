import { AdminService } from './admin.service';
export declare class AdminController {
    private readonly admin;
    constructor(admin: AdminService);
    listUsers(cursor?: string, limit?: number, search?: string): Promise<{
        items: {
            lastLoginAt: string | null;
            createdAt: string;
            phone: string;
            id: string;
            email: string | null;
            kycTier: import("@prisma/client").$Enums.KycTier;
            isActive: boolean;
            isSuspended: boolean;
        }[];
        nextCursor: string | null;
    }>;
    updateUserStatus(id: string, body: {
        action: 'suspend' | 'activate';
        reason?: string;
    }): Promise<{
        id: string;
        isActive: boolean;
        isSuspended: boolean;
    }>;
    listProviders(): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        adapterKey: string;
        sandboxMode: boolean;
    }[]>;
    updateProvider(id: string, body: {
        isActive?: boolean;
        sandboxMode?: boolean;
    }): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        sandboxMode: boolean;
    }>;
    listTransactions(cursor?: string, limit?: number, userId?: string, status?: string, from?: string, to?: string): Promise<{
        items: {
            amountKobo: number;
            createdAt: string;
            status: import("@prisma/client").$Enums.TransactionStatus;
            id: string;
            userId: string;
            serviceType: import("@prisma/client").$Enums.ServiceType;
            recipient: string;
        }[];
        nextCursor: string | null;
    }>;
    listAuditLogs(cursor?: string, limit?: number, action?: string): Promise<{
        items: {
            createdAt: string;
            id: string;
            userId: string | null;
            action: string;
            metadata: import("@prisma/client/runtime/library").JsonValue;
        }[];
        nextCursor: string | null;
    }>;
}
//# sourceMappingURL=admin.controller.d.ts.map