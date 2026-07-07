import { Module } from '@nestjs/common';
import { ProviderRouterService } from './provider-router.service';
import { VtpassAdapter } from './adapters/vtpass.adapter';
import { BaxiAdapter } from './adapters/baxi.adapter';

@Module({
  providers: [ProviderRouterService, VtpassAdapter, BaxiAdapter],
  exports: [ProviderRouterService],
})
export class ProvidersModule {}
