import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { PurchasesService } from './purchases.service';
import { ValidateRecipientDto, PurchaseDto } from './dto/purchase.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';

@ApiTags('purchases')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Post('validate-recipient')
  @HttpCode(HttpStatus.OK)
  validateRecipient(@Body() dto: ValidateRecipientDto) {
    return this.purchases.validateRecipient(dto);
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(IdempotencyInterceptor)
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'UUID for request deduplication' })
  purchase(
    @CurrentUser() user: { sub: string },
    @Body() dto: PurchaseDto,
    @Headers('idempotency-key') idempotencyKey: string,
  ) {
    return this.purchases.purchase(user.sub, dto, idempotencyKey);
  }

  @Get(':id')
  getPurchase(
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
  ) {
    return this.purchases.getPurchase(user.sub, id);
  }
}
