import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';
import { WalletsModule } from '../wallets/wallets.module';
import { ProvidersModule } from '../providers/providers.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PurchaseProcessor } from '../../queues/purchase.processor';
import { TransactionSettlementService } from './transaction-settlement.service';
import { TransactionReconcilerService } from './transaction-reconciler.service';

@Module({
  imports: [
    WalletsModule,
    ProvidersModule,
    NotificationsModule,
    BullModule.registerQueue({ name: 'purchases' }),
  ],
  controllers: [PurchasesController],
  providers: [
    PurchasesService,
    PurchaseProcessor,
    TransactionSettlementService,
    TransactionReconcilerService,
  ],
  exports: [PurchasesService, TransactionSettlementService],
})
export class PurchasesModule {}
