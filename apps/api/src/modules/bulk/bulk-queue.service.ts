import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker, type ConnectionOptions, type JobsOptions } from 'bullmq';
import { BulkBatchesService } from './bulk.service';

const QUEUE_NAME = 'bulk-batches';

function redisConnection(): ConnectionOptions {
  const raw = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  const url = new URL(raw);
  const password = process.env.REDIS_PASSWORD || undefined;
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(password ? { password } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}

@Injectable()
export class BulkQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BulkQueueService.name);
  private queue: Queue | null = null;
  private worker: Worker | null = null;

  constructor(private readonly bulk: BulkBatchesService) {}

  async onModuleInit(): Promise<void> {
    try {
      const connection = redisConnection();
      this.queue = new Queue(QUEUE_NAME, { connection });
      this.queue.on('error', (error) => {
        this.logger.warn(`Bulk queue error: ${error.message}`);
      });
      this.worker = new Worker(
        QUEUE_NAME,
        async (job) => {
          const data = job.data as { batchId: string; userId: string };
          await this.bulk.processBatch(data.batchId, data.userId);
        },
        { connection, concurrency: 1 },
      );
      this.worker.on('error', (error) => {
        this.logger.warn(`Bulk worker error: ${error.message}`);
      });
      await this.resumeUnfinished();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Bulk queue start failed: ${message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.worker?.close();
      await this.queue?.close();
    } catch {
      // Ignore shutdown errors.
    }
  }

  /** Queue a batch job. Falls back to an in-process run if Redis is not reachable. */
  async enqueue(batchId: string, userId: string): Promise<void> {
    const jobOptions: JobsOptions = {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 200,
      removeOnFail: 100,
    };
    try {
      if (!this.queue) throw new Error('Queue not ready');
      await this.queue.add(
        'process-batch',
        { batchId, userId },
        { ...jobOptions, jobId: `bulk-${batchId}-${Date.now()}` },
      );
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`Queue add failed for ${batchId} (${message}); processing in-process`);
      void this.bulk.processBatch(batchId, userId).catch((err: unknown) => {
        const errMsg = err instanceof Error ? err.message : 'Unknown error';
        this.logger.error(`In-process bulk batch failed: ${batchId}: ${errMsg}`);
      });
    }
  }

  private async resumeUnfinished(): Promise<void> {
    const batches = await this.bulk.findUnfinishedBatchIds();
    for (const batch of batches) {
      await this.enqueue(batch.id, batch.userId);
    }
    if (batches.length) {
      this.logger.log(`Resumed ${batches.length} unfinished bulk batch(es)`);
    }
  }
}
