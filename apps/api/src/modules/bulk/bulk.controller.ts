import { Body, Controller, Get, Param, Post, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateBulkBatchDto, RetryBulkBatchDto } from './dto/create-bulk-batch.dto';
import { BulkBatchesService } from './bulk.service';
import { BulkQueueService } from './bulk-queue.service';

@ApiTags('bulk-batches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('bulk-batches')
export class BulkBatchesController {
  constructor(
    private readonly bulk: BulkBatchesService,
    private readonly queue: BulkQueueService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async create(@CurrentUser() user: { sub: string }, @Body() dto: CreateBulkBatchDto) {
    const batch = await this.bulk.createBatch(user.sub, dto);
    if (batch.status === 'QUEUED' || batch.status === 'PROCESSING') {
      await this.queue.enqueue(batch.id, user.sub);
    }
    return batch;
  }

  @Post(':batchId/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  async retry(
    @CurrentUser() user: { sub: string },
    @Param('batchId') batchId: string,
    @Body() dto: RetryBulkBatchDto,
  ) {
    const batch = await this.bulk.retryFailed(user.sub, batchId, dto.pin);
    if (batch.status === 'QUEUED' || batch.status === 'PROCESSING') {
      await this.queue.enqueue(batch.id, user.sub);
    }
    return batch;
  }

  @Get(':batchId')
  findOne(@CurrentUser() user: { sub: string }, @Param('batchId') batchId: string) {
    return this.bulk.getBatch(user.sub, batchId);
  }
}
