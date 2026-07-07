import { Module } from '@nestjs/common';
import { PurchasesModule } from '../purchases/purchases.module';
import { AirtimeController } from './airtime.controller';

@Module({
  imports: [PurchasesModule],
  controllers: [AirtimeController],
})
export class AirtimeModule {}
