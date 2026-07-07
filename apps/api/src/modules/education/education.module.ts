import { Module } from '@nestjs/common';
import { PurchasesModule } from '../purchases/purchases.module';
import { EducationController } from './education.controller';

@Module({ imports: [PurchasesModule], controllers: [EducationController] })
export class EducationModule {}
