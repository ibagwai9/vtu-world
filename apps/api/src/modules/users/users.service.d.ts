import { PrismaService } from '../../prisma/prisma.service';
export declare class UpdateProfileDto {
    email?: string;
    firstName?: string;
    lastName?: string;
}
export declare class UsersService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findById(id: string): Promise<{
        roleAssignments: ({
            role: {
                id: string;
                createdAt: Date;
                name: string;
                description: string | null;
            };
        } & {
            userId: string;
            roleId: string;
            grantedAt: Date;
            grantedBy: string | null;
        })[];
    } & {
        phone: string;
        id: string;
        createdAt: Date;
        email: string | null;
        passwordHash: string;
        pinHash: string | null;
        kycTier: import("@prisma/client").$Enums.KycTier;
        isActive: boolean;
        isSuspended: boolean;
        suspendedAt: Date | null;
        suspendReason: string | null;
        lastLoginAt: Date | null;
        updatedAt: Date;
        deletedAt: Date | null;
        registrationDevice: string | null;
        registrationIp: string | null;
    }>;
    findByPhone(phone: string): Promise<{
        phone: string;
        id: string;
        createdAt: Date;
        email: string | null;
        passwordHash: string;
        pinHash: string | null;
        kycTier: import("@prisma/client").$Enums.KycTier;
        isActive: boolean;
        isSuspended: boolean;
        suspendedAt: Date | null;
        suspendReason: string | null;
        lastLoginAt: Date | null;
        updatedAt: Date;
        deletedAt: Date | null;
        registrationDevice: string | null;
        registrationIp: string | null;
    } | null>;
    getProfile(userId: string): Promise<{
        id: string;
        phone: string;
        email: string | null;
        kycTier: import("@prisma/client").$Enums.KycTier;
        isActive: boolean;
        createdAt: string;
        roles: string[];
    }>;
    updateProfile(userId: string, dto: UpdateProfileDto): Promise<{
        id: string;
        phone: string;
        email: string | null;
        kycTier: import("@prisma/client").$Enums.KycTier;
        isActive: boolean;
        createdAt: string;
    }>;
}
//# sourceMappingURL=users.service.d.ts.map