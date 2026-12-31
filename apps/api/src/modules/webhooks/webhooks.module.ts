import { Module } from '@nestjs/common';
import { WebhooksController } from './webhooks.controller';
import { ProvidersModule } from '../providers/providers.module';
import { PurchasesModule } from '../purchases/purchases.module';

@Module({
  imports: [ProvidersModule, PurchasesModule],
  controllers: [WebhooksController],
})
export class WebhooksModule {}
