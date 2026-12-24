import { Module } from '@nestjs/common';
import { BulkBatchesController } from './bulk.controller';
import { BulkBatchesService } from './bulk.service';
import { BulkQueueService } from './bulk-queue.service';
import { PurchasesModule } from '../purchases/purchases.module';

@Module({
  imports: [PurchasesModule],
  controllers: [BulkBatchesController],
  providers: [BulkBatchesService, BulkQueueService],
  exports: [BulkBatchesService],
})
export class BulkModule {}
