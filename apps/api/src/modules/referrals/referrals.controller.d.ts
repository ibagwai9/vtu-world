import { ReferralsService } from './referrals.service';
export declare class ReferralsController {
    private readonly referrals;
    constructor(referrals: ReferralsService);
    getReferrals(user: {
        sub: string;
    }): Promise<{
        items: {
            id: string;
            referredUserPhone: string;
            status: string;
            rewardKobo: number;
            createdAt: string;
        }[];
    }>;
    getReferralCode(user: {
        sub: string;
    }): Promise<{
        code: string;
        totalReferrals: number;
        totalEarnedKobo: number;
    }>;
}
//# sourceMappingURL=referrals.controller.d.ts.map