import { Module } from '@nestjs/common';
import { PurchasesModule } from '../purchases/purchases.module';
import { CableTvController } from './cable-tv.controller';

@Module({ imports: [PurchasesModule], controllers: [CableTvController] })
export class CableTvModule {}
