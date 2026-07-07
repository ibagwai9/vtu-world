import { Controller, Post, Body, Headers, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PurchasesService } from '../purchases/purchases.service';
import { PurchaseDto } from '../purchases/dto/purchase.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('electricity')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('electricity')
export class ElectricityController {
  constructor(private readonly purchases: PurchasesService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  purchase(
    @CurrentUser() user: { sub: string },
    @Body() dto: Omit<PurchaseDto, 'serviceType'>,
    @Headers('idempotency-key') idempotencyKey: string,
  ) {
    return this.purchases.purchase(user.sub, { ...dto, serviceType: 'electricity' } as PurchaseDto, idempotencyKey);
  }
}
