import { UsersService, UpdateProfileDto } from './users.service';
export declare class UsersController {
    private readonly users;
    constructor(users: UsersService);
    getProfile(user: {
        sub: string;
    }): Promise<{
        id: string;
        phone: string;
        email: string | null;
        kycTier: import("@prisma/client").$Enums.KycTier;
        isActive: boolean;
        createdAt: string;
        roles: string[];
    }>;
    updateProfile(user: {
        sub: string;
    }, dto: UpdateProfileDto): Promise<{
        id: string;
        phone: string;
        email: string | null;
        kycTier: import("@prisma/client").$Enums.KycTier;
        isActive: boolean;
        createdAt: string;
    }>;
}
//# sourceMappingURL=users.controller.d.ts.map