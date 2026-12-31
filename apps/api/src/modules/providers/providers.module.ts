import { Module } from '@nestjs/common';
import { ProviderRouterService } from './provider-router.service';
import { VtpassAdapter } from './adapters/vtpass.adapter';
import { BaxiAdapter } from './adapters/baxi.adapter';
import { AdexDataPlugAdapter } from './adapters/adex-dataplug.adapter';
import { MySubWalletAdapter } from './adapters/mysubwallet.adapter';
import { SmePlugAdapter } from './adapters/smeplug.adapter';

@Module({
  providers: [
    ProviderRouterService,
    VtpassAdapter,
    BaxiAdapter,
    AdexDataPlugAdapter,
    MySubWalletAdapter,
    SmePlugAdapter,
  ],
  exports: [ProviderRouterService],
})
export class ProvidersModule {}
