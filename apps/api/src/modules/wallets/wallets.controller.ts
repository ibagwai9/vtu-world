import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Headers,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  RawBodyRequest,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { WalletsService } from './wallets.service';
import { LedgerService } from './ledger.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { IsInt, Min, Max } from 'class-validator';
import type { Request } from 'express';
import { brandFromRequest } from '../../common/brand';

class FundWalletDto {
  @IsInt()
  @Min(50000, { message: 'Minimum funding amount is ₦500' })
  @Max(50000000, { message: 'Maximum single funding is ₦500,000' })
  amountKobo!: number;
}

@ApiTags('wallet')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletsController {
  constructor(
    private readonly wallets: WalletsService,
    private readonly ledger: LedgerService,
  ) {}

  @Get()
  getBalance(@CurrentUser() user: { sub: string }) {
    return this.wallets.getBalance(user.sub);
  }

  @Get('funding-fee')
  getFundingFeeRule() {
    return this.wallets.getFundingFeeRule();
  }

  @Get('virtual-account')
  getVirtualAccount(@CurrentUser() user: { sub: string }, @Req() req: Request) {
    return this.wallets.getOrCreateVirtualAccount(user.sub, brandFromRequest(req));
  }

  @Post('fund/initiate')
  @HttpCode(HttpStatus.OK)
  initiateFunding(
    @CurrentUser() user: { sub: string },
    @Body() dto: FundWalletDto,
    @Req() req: Request,
  ) {
    return this.wallets.initiateFunding(user.sub, dto.amountKobo, brandFromRequest(req));
  }

  @Public()
  @Post('fund/webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-paystack-signature') signature: string,
    @Headers('paystack-signature') newSignature?: string,
  ) {
    const rawBody = req.rawBody;
    if (!rawBody) return { received: true };
    await this.wallets.processWebhook(rawBody, signature, newSignature);
    return { received: true };
  }

  @Public()
  @Post('fund/webhook/monnify')
  @HttpCode(HttpStatus.OK)
  async handleMonnifyWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('monnify-signature') signature?: string,
    @Headers('x-monnify-signature') altSignature?: string,
  ) {
    const rawBody = req.rawBody;
    if (!rawBody) return { received: true };
    await this.wallets.processMonnifyWebhook(rawBody, signature || altSignature);
    return { received: true };
  }

  @Get('ledger')
  getLedger(
    @CurrentUser() user: { sub: string },
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
  ) {
    return this.ledger.getEntries(user.sub, cursor, Number(limit));
  }
}
