import { Module } from '@nestjs/common';
import { WalletsController } from './wallets.controller';
import { WalletsService } from './wallets.service';
import { LedgerService } from './ledger.service';
import { MonnifyService } from './monnify.service';

@Module({
  controllers: [WalletsController],
  providers: [WalletsService, LedgerService, MonnifyService],
  exports: [WalletsService, LedgerService, MonnifyService],
})
export class WalletsModule {}
