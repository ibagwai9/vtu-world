import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TransactionsService } from './transactions.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly txns: TransactionsService) {}

  @Get()
  findMany(
    @CurrentUser() user: { sub: string },
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
    @Query('serviceType') serviceType?: string,
    @Query('status') status?: string,
  ) {
    return this.txns.findMany(user.sub, { cursor, limit: Number(limit), serviceType, status });
  }

  @Get('pending')
  findPending(
    @CurrentUser() user: { sub: string },
    @Query('serviceType') serviceType?: string,
  ) {
    return this.txns.findPending(user.sub, serviceType);
  }

  @Get('pending-data')
  findPendingData(@CurrentUser() user: { sub: string }) {
    return this.txns.findPending(user.sub, 'data');
  }

  @Get('batches/:batchId')
  findBatch(@CurrentUser() user: { sub: string }, @Param('batchId') batchId: string) {
    return this.txns.findBatch(user.sub, batchId);
  }

  @Get(':id')
  findById(@CurrentUser() user: { sub: string }, @Param('id') id: string) {
    return this.txns.findById(user.sub, id);
  }
}
