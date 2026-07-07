import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReferralsService {
  constructor(private readonly prisma: PrismaService) {}

  async getReferrals(userId: string) {
    const items = await this.prisma.referral.findMany({
      where: { referrerId: userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, status: true, rewardKobo: true, createdAt: true,
        referred: { select: { phone: true } },
      },
    });
    return {
      items: items.map((r) => ({
        id: r.id,
        referredUserPhone: r.referred.phone,
        status: r.status,
        rewardKobo: Number(r.rewardKobo),
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async getReferralCode(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true },
    });
    const totalReferrals = await this.prisma.referral.count({ where: { referrerId: userId } });
    const totalEarned = await this.prisma.referral.aggregate({
      where: { referrerId: userId, status: 'rewarded' },
      _sum: { rewardKobo: true },
    });
    return {
      code: user?.phone ?? '',
      totalReferrals,
      totalEarnedKobo: Number(totalEarned._sum.rewardKobo ?? 0),
    };
  }
}
