import { Module } from '@nestjs/common';
import { PurchasesModule } from '../purchases/purchases.module';
import { DataController } from './data.controller';

@Module({ imports: [PurchasesModule], controllers: [DataController] })
export class DataModule {}
