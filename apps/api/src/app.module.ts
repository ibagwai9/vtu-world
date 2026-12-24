import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { WalletsModule } from './modules/wallets/wallets.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { AirtimeModule } from './modules/airtime/airtime.module';
import { DataModule } from './modules/data/data.module';
import { CableTvModule } from './modules/cable-tv/cable-tv.module';
import { ElectricityModule } from './modules/electricity/electricity.module';
import { EducationModule } from './modules/education/education.module';
import { PurchasesModule } from './modules/purchases/purchases.module';
import { BulkModule } from './modules/bulk/bulk.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReferralsModule } from './modules/referrals/referrals.module';
import { ThemesModule } from './modules/themes/themes.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { RealtimeGateway } from './gateways/realtime.gateway';

@Module({
  imports: [
    // Config — available globally
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate limiting (Redis-backed in production)
    ThrottlerModule.forRoot([
      {
        name: 'global',
        ttl: 60_000,  // 60 seconds
        limit: 100,
      },
    ]),

    // Event emitter for domain events
    EventEmitterModule.forRoot({ wildcard: true }),

    // Cron jobs
    ScheduleModule.forRoot(),

    // Core
    PrismaModule,

    // Feature modules
    AuthModule,
    UsersModule,
    WalletsModule,
    LedgerModule,
    TransactionsModule,
    ProvidersModule,

    // Purchase modules
    AirtimeModule,
    DataModule,
    CableTvModule,
    ElectricityModule,
    EducationModule,
    PurchasesModule,
    BulkModule,

    // User features
    NotificationsModule,
    ReferralsModule,
    ThemesModule,

    // Admin
    AdminModule,
    AuditLogModule,

    // Webhooks
    WebhooksModule,
  ],
  providers: [RealtimeGateway],
})
export class AppModule {}
