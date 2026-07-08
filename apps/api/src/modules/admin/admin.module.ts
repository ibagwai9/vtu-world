import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { ProvidersModule } from '../providers/providers.module';
import { AuditLogInterceptor } from '../../common/interceptors/audit-log.interceptor';

@Module({
  imports: [
    PrismaModule,      // PrismaService → AdminService + AuditLogInterceptor
    ProvidersModule,   // ProviderRouterService → balance check + test-connection
  ],
  controllers: [AdminController],
  providers: [
    AdminService,
    AuditLogInterceptor,  // registered here so NestJS DI can resolve PrismaService + Reflector
  ],
})
export class AdminModule {}
