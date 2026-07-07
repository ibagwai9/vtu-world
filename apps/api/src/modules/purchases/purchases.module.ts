import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';
import { WalletsModule } from '../wallets/wallets.module';
import { ProvidersModule } from '../providers/providers.module';

@Module({
  imports: [
    WalletsModule,
    ProvidersModule,
    BullModule.registerQueue({ name: 'purchases' }),
  ],
  controllers: [PurchasesController],
  providers: [PurchasesService],
  exports: [PurchasesService],
})
export class PurchasesModule {}
