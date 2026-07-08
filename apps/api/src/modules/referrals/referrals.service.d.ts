import { PrismaService } from '../../prisma/prisma.service';
export declare class ReferralsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getReferrals(userId: string): Promise<{
        items: {
            id: string;
            referredUserPhone: string;
            status: string;
            rewardKobo: number;
            createdAt: string;
        }[];
    }>;
    getReferralCode(userId: string): Promise<{
        code: string;
        totalReferrals: number;
        totalEarnedKobo: number;
    }>;
}
//# sourceMappingURL=referrals.service.d.ts.map