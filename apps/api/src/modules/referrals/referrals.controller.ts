import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ReferralsService } from './referrals.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('referrals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('referrals')
export class ReferralsController {
  constructor(private readonly referrals: ReferralsService) {}

  @Get()
  getReferrals(@CurrentUser() user: { sub: string }) {
    return this.referrals.getReferrals(user.sub);
  }

  @Get('code')
  getReferralCode(@CurrentUser() user: { sub: string }) {
    return this.referrals.getReferralCode(user.sub);
  }
}
