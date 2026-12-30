import {
  Controller,
  Post,
  Get,
  Query,
  Body,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service';
import { PurchasesService } from '../purchases/purchases.service';
import { PurchaseDto } from '../purchases/dto/purchase.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('data')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('data')
export class DataController {
  constructor(
    private readonly purchases: PurchasesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('plans')
  @ApiQuery({ name: 'network', required: false })
  async listPlans(@Query('network') network?: string) {
    const config = await this.prisma.serviceProviderConfig.findFirst({
      where: {
        serviceType: 'DATA',
        isActive: true,
        ...(network
          ? {
              OR: [
                { network: { equals: network, mode: 'insensitive' } },
                { network: null },
              ],
            }
          : {}),
      },
      orderBy: { network: 'desc' },
    });

    const products = await this.prisma.product.findMany({
      where: {
        serviceType: 'DATA',
        isActive: true,
        ...(config?.activeProviderId
          ? { providerId: config.activeProviderId }
          : {}),
        ...(network
          ? { network: { equals: network, mode: 'insensitive' } }
          : {}),
      },
      orderBy: [{ priceKobo: 'asc' }, { name: 'asc' }],
    });

    return products.map((p) => ({
      id: p.externalCode,
      name: p.name,
      priceKobo: Number(p.priceKobo),
      validity: p.validity,
      serviceType: p.serviceType,
      network: p.network,
      dataPlanCategory: p.dataPlanCategory,
    }));
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  purchase(
    @CurrentUser() user: { sub: string },
    @Body() dto: Omit<PurchaseDto, 'serviceType'>,
    @Headers('idempotency-key') idempotencyKey: string,
  ) {
    return this.purchases.purchase(
      user.sub,
      { ...dto, serviceType: 'data' } as PurchaseDto,
      idempotencyKey,
    );
  }
}
