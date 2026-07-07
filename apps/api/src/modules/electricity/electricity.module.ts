import { Module } from '@nestjs/common';
import { PurchasesModule } from '../purchases/purchases.module';
import { ElectricityController } from './electricity.controller';

@Module({ imports: [PurchasesModule], controllers: [ElectricityController] })
export class ElectricityModule {}
