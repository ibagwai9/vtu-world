import { Module } from '@nestjs/common';
import { WalletsController } from './wallets.controller';
import { WalletsService } from './wallets.service';
import { LedgerService } from './ledger.service';
import { MonnifyService } from './monnify.service';
import { PaystackService } from './paystack.service';

@Module({
  controllers: [WalletsController],
  providers: [WalletsService, LedgerService, PaystackService, MonnifyService],
  exports: [WalletsService, LedgerService, PaystackService, MonnifyService],
})
export class WalletsModule {}
