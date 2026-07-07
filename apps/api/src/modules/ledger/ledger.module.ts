import { Module } from '@nestjs/common';
import { WalletsModule } from '../wallets/wallets.module';

/** LedgerModule — ledger functionality is provided by WalletsModule (LedgerService).
 *  This module re-exports it for explicit dependency clarity. */
@Module({ imports: [WalletsModule], exports: [WalletsModule] })
export class LedgerModule {}
