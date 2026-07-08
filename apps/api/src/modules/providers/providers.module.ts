import { Module } from '@nestjs/common';
import { ProviderRouterService } from './provider-router.service';
import { VtpassAdapter } from './adapters/vtpass.adapter';
import { BaxiAdapter } from './adapters/baxi.adapter';
import { AdexDataPlugAdapter } from './adapters/adex-dataplug.adapter';

@Module({
  providers: [
    ProviderRouterService,
    VtpassAdapter,
    BaxiAdapter,
    AdexDataPlugAdapter,
  ],
  exports: [ProviderRouterService],
})
export class ProvidersModule {}
