import {
  Controller, Get, Patch, Param, Query, Body,
  UseGuards, UseInterceptors, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RequireRole } from '../../common/decorators/roles.decorator';
import { AuditLogInterceptor, AuditAction } from '../../common/interceptors/audit-log.interceptor';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRole('super_admin', 'support')
@UseInterceptors(AuditLogInterceptor)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  // Users
  @Get('users')
  listUsers(
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
    @Query('search') search?: string,
  ) {
    return this.admin.listUsers({ cursor, limit: Number(limit), search });
  }

  @Patch('users/:id/status')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.user.status_change')
  updateUserStatus(
    @Param('id') id: string,
    @Body() body: { action: 'suspend' | 'activate'; reason?: string },
  ) {
    return this.admin.updateUserStatus(id, body.action, body.reason);
  }

  // Providers
  @Get('providers')
  listProviders() {
    return this.admin.listProviders();
  }

  @Patch('providers/:id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.provider.update')
  updateProvider(
    @Param('id') id: string,
    @Body() body: { isActive?: boolean; sandboxMode?: boolean },
  ) {
    return this.admin.updateProvider(id, body);
  }

  // Transactions
  @Get('transactions')
  listTransactions(
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
    @Query('userId') userId?: string,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.admin.listTransactions({ cursor, limit: Number(limit), userId, status, from, to });
  }

  // Audit logs
  @Get('audit-logs')
  listAuditLogs(
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
    @Query('action') action?: string,
  ) {
    return this.admin.listAuditLogs({ cursor, limit: Number(limit), action });
  }
}
