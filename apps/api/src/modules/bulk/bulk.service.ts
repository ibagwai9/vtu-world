import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PurchasesService } from '../purchases/purchases.service';
import type { PurchaseDto } from '../purchases/dto/purchase.dto';
import type { CreateBulkBatchDto, BulkBatchRowDto } from './dto/create-bulk-batch.dto';

const MIN_AIRTIME_KOBO = 50_00;
const MAX_AIRTIME_KOBO = 50_000_00;
const MAX_ROWS = 1000;

/** Stable key per batch row: bulk_<batchId>_<rowId>. */
export function bulkRowIdempotencyKey(batchId: string, rowId: string): string {
  return `bulk_${batchId}_${rowId}`;
}

/** Clean a phone number to 0XXXXXXXXXX (same rule as the web bulk helper). */
export function cleanBulkPhone(raw: string): string {
  let local = String(raw ?? '').replace(/\D/g, '');
  if (local.startsWith('234')) local = local.slice(3);
  local = local.replace(/^0+/, '');
  return local ? `0${local}` : '';
}

function bundleFromName(name: string | null | undefined): string | null {
  if (!name) return null;
  const match = /(\d+(?:\.\d+)?)\s*(GB|MB)\b/i.exec(name);
  if (!match) return null;
  const amount = String(match[1]).replace(/\.0+$/, '');
  return `${amount}${(match[2] ?? '').toUpperCase()}`;
}

@Injectable()
export class BulkBatchesService {
  private readonly logger = new Logger(BulkBatchesService.name);
  private readonly activeBatches = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly purchases: PurchasesService,
  ) {}

  async createBatch(userId: string, dto: CreateBulkBatchDto) {
    if (dto.rows.length > MAX_ROWS) {
      throw new BadRequestException(`A batch can have at most ${MAX_ROWS} rows`);
    }

    const existing = await this.prisma.bulkBatch.findUnique({ where: { id: dto.batchId } });
    if (existing) {
      if (existing.userId !== userId) throw new ConflictException('Batch id already in use');
      // Repeat a past batch: only rows that failed last time go back to the queue.
      // Every row keeps the same bulk_<batchId>_<rowId> key, so nothing is charged twice.
      if (dto.repeat) {
        await this.purchases.verifyPin(userId, dto.pin);
        await this.requeueFailedRows(userId, dto.batchId, false);
      }
      // Same user retried the start request — return current progress, do not charge again.
      return this.getBatch(userId, dto.batchId);
    }

    await this.purchases.verifyPin(userId, dto.pin);

    const serviceUpper = dto.serviceType === 'airtime' ? 'AIRTIME' : 'DATA';

    // For data rows, the server price is authoritative: look up the live plan.
    const planIds = Array.from(
      new Set(
        dto.rows
          .map((row) => row.planId)
          .filter((value): value is string => typeof value === 'string' && value.length > 0),
      ),
    );
    const products =
      serviceUpper === 'DATA' && planIds.length
        ? await this.prisma.product.findMany({
            where: { externalCode: { in: planIds }, serviceType: 'DATA', isActive: true },
            select: { externalCode: true, name: true, priceKobo: true, network: true },
          })
        : [];

    const seenRowIds = new Set<string>();
    const seenPhones = new Set<string>();

    const rows = dto.rows.map((row: BulkBatchRowDto, index: number) => {
      const position = index;
      const sourceRow = row.sourceRow ?? index + 1;
      const phone = cleanBulkPhone(row.recipient);
      const network = row.network?.trim() || null;
      const base = {
        batchId: dto.batchId,
        rowId: row.rowId,
        position,
        sourceRow,
        recipient: phone || row.recipient,
        network,
        planId: row.planId ?? null,
        amountKobo: BigInt(0),
      };

      const skip = (message: string) => ({
        ...base,
        status: 'skipped',
        message,
        amountKobo: BigInt(Math.max(0, Math.round(row.amountKobo || 0))),
      });

      if (seenRowIds.has(row.rowId)) {
        throw new BadRequestException('Duplicate row id in batch');
      }
      seenRowIds.add(row.rowId);

      if (!/^0\d{10}$/.test(phone)) {
        return skip('Skipped: invalid phone number');
      }
      if (seenPhones.has(phone)) {
        return skip('Skipped: duplicate number in batch');
      }
      seenPhones.add(phone);

      if (serviceUpper === 'AIRTIME') {
        const amountKobo = Math.round(row.amountKobo);
        if (
          !Number.isFinite(amountKobo) ||
          amountKobo < MIN_AIRTIME_KOBO ||
          amountKobo > MAX_AIRTIME_KOBO
        ) {
          return skip('Skipped: amount must be between ₦50 and ₦50,000');
        }
        return {
          ...base,
          amountKobo: BigInt(amountKobo),
          status: 'queued',
          message: 'Waiting…',
        };
      }

      // DATA: resolve the plan for this network.
      const matched = row.planId
        ? products.find(
            (product) =>
              product.externalCode === row.planId &&
              (!network || (product.network ?? '').toLowerCase() === network.toLowerCase()),
          )
        : undefined;
      if (!matched) {
        return skip('Skipped: bundle not available on this network');
      }

      return {
        ...base,
        planId: row.planId ?? null,
        productName: matched.name,
        bundle: bundleFromName(matched.name) ?? row.bundle ?? null,
        amountKobo: matched.priceKobo,
        status: 'queued',
        message: 'Waiting…',
      };
    });

    const queued = rows.filter((row) => row.status === 'queued').length;
    const skipped = rows.length - queued;

    try {
      await this.prisma.$transaction([
        this.prisma.bulkBatch.create({
          data: {
            id: dto.batchId,
            userId,
            serviceType: serviceUpper,
            status: queued > 0 ? 'QUEUED' : 'COMPLETED',
            totalRows: rows.length,
            doneRows: skipped,
            successRows: 0,
            failedRows: 0,
            skippedRows: skipped,
            ...(queued === 0 ? { completedAt: new Date() } : {}),
            rows: {
              create: rows.map((row) => ({
                rowId: row.rowId,
                position: row.position,
                sourceRow: row.sourceRow,
                recipient: row.recipient,
                network: row.network,
                planId: row.planId,
                productName: 'productName' in row ? row.productName : null,
                bundle: 'bundle' in row ? row.bundle : null,
                amountKobo: row.amountKobo,
                status: row.status,
                message: row.message,
              })),
            },
          },
        }),
      ]);
    } catch (error: unknown) {
      // Two start requests raced — return the winner's batch.
      const raced = await this.prisma.bulkBatch.findUnique({ where: { id: dto.batchId } });
      if (raced && raced.userId === userId) return this.getBatch(userId, dto.batchId);
      throw error;
    }

    this.logger.log(
      `Bulk batch created: batchId=${dto.batchId} userId=${userId} rows=${rows.length} queued=${queued}`,
    );
    return this.getBatch(userId, dto.batchId);
  }

  /** Retry only failed rows of a batch the user owns, using the same keys. */
  async retryFailed(userId: string, batchId: string, pin: string) {
    await this.purchases.verifyPin(userId, pin);
    await this.requeueFailedRows(userId, batchId, true);
    return this.getBatch(userId, batchId);
  }

  private async requeueFailedRows(
    userId: string,
    batchId: string,
    mustHaveFailed: boolean,
  ): Promise<void> {
    const batch = await this.prisma.bulkBatch.findFirst({ where: { id: batchId, userId } });
    if (!batch) throw new NotFoundException('Batch not found');
    if (batch.status === 'QUEUED' || batch.status === 'PROCESSING') {
      if (mustHaveFailed) throw new ConflictException('Batch is still running');
      return;
    }

    const failedRows = await this.prisma.bulkBatchRow.findMany({
      where: { batchId, status: 'failed' },
      select: { id: true },
    });
    if (!failedRows.length) {
      if (mustHaveFailed) throw new BadRequestException('This batch has no failed rows to retry');
      return;
    }

    await this.prisma.bulkBatchRow.updateMany({
      where: { batchId, status: 'failed' },
      data: { status: 'queued', message: 'Waiting…' },
    });
    await this.refreshCounters(batchId);
    await this.prisma.bulkBatch.update({
      where: { id: batchId },
      data: { status: 'QUEUED', completedAt: null },
    });
    this.logger.log(
      `Bulk batch re-queued: batchId=${batchId} rows=${failedRows.length} userId=${userId}`,
    );
  }

  async getBatch(userId: string, batchId: string) {
    const batch = await this.prisma.bulkBatch.findFirst({
      where: { id: batchId, userId },
      include: { rows: { orderBy: { position: 'asc' } } },
    });
    if (!batch) throw new NotFoundException('Batch not found');

    return {
      id: batch.id,
      serviceType: batch.serviceType.toLowerCase() as 'data' | 'airtime',
      status: batch.status,
      total: batch.totalRows,
      done: batch.doneRows,
      counts: {
        success: batch.successRows,
        failed: batch.failedRows,
        skipped: batch.skippedRows,
        pending: Math.max(0, batch.totalRows - batch.doneRows),
      },
      createdAt: batch.createdAt.toISOString(),
      completedAt: batch.completedAt?.toISOString() ?? null,
      rows: batch.rows.map((row) => ({
        rowId: row.rowId,
        position: row.position,
        sourceRow: row.sourceRow,
        recipient: row.recipient,
        network: row.network,
        planId: row.planId,
        productName: row.productName,
        bundle: row.bundle,
        amountKobo: Number(row.amountKobo),
        status: row.status,
        message: row.message,
        transactionId: row.transactionId,
        transactionStatus: row.transactionStatus,
      })),
    };
  }

  /** Batches left QUEUED or PROCESSING by a restart must run again. */
  async findUnfinishedBatchIds(): Promise<{ id: string; userId: string }[]> {
    const batches = await this.prisma.bulkBatch.findMany({
      where: { status: { in: ['QUEUED', 'PROCESSING'] } },
      select: { id: true, userId: true },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    if (batches.length) {
      // A row interrupted mid-call goes back to queued. Its idempotency key makes the retry safe.
      await this.prisma.bulkBatchRow.updateMany({
        where: {
          batchId: { in: batches.map((batch) => batch.id) },
          status: 'processing',
        },
        data: { status: 'queued', message: 'Resuming…' },
      });
    }
    return batches;
  }

  async processBatch(batchId: string, userId: string): Promise<void> {
    if (this.activeBatches.has(batchId)) return;
    this.activeBatches.add(batchId);
    try {
      const batch = await this.prisma.bulkBatch.findUnique({ where: { id: batchId } });
      if (!batch || batch.userId !== userId || batch.status === 'COMPLETED') return;

      await this.prisma.bulkBatch.update({
        where: { id: batchId },
        data: { status: 'PROCESSING', startedAt: batch.startedAt ?? new Date() },
      });

      const rows = await this.prisma.bulkBatchRow.findMany({
        where: { batchId, status: { in: ['queued', 'processing'] } },
        orderBy: { position: 'asc' },
      });
      const serviceType: 'data' | 'airtime' =
        batch.serviceType === 'AIRTIME' ? 'airtime' : 'data';

      for (const row of rows) {
        await this.prisma.bulkBatchRow.update({
          where: { id: row.id },
          data: { status: 'processing', message: 'Purchasing…' },
        });

        const key = bulkRowIdempotencyKey(batchId, row.rowId);
        try {
          const dto = {
            serviceType,
            recipient: row.recipient,
            amountKobo: Number(row.amountKobo),
            ...(row.network ? { network: row.network } : {}),
            ...(row.planId ? { planId: row.planId } : {}),
            pin: '',
          } as PurchaseDto;
          // PIN was verified once when the batch started; never stored or queued.
          const res = await this.purchases.purchase(userId, dto, key, { pinVerified: true });
          const alreadyExists = /already exists/i.test(res.message);
          const earlierFailed = res.status === 'PROVIDER_FAILED' || res.status === 'REFUNDED';

          if (alreadyExists && earlierFailed) {
            await this.prisma.bulkBatchRow.update({
              where: { id: row.id },
              data: {
                status: 'skipped',
                message: 'Earlier order did not complete — no new charge',
                transactionId: res.transactionId,
                transactionStatus: res.status,
              },
            });
          } else {
            await this.prisma.bulkBatchRow.update({
              where: { id: row.id },
              data: {
                status: 'success',
                message: alreadyExists
                  ? 'Already submitted — no duplicate charge'
                  : res.message || 'Order submitted',
                transactionId: res.transactionId,
                transactionStatus: res.status,
              },
            });
          }
        } catch (error: unknown) {
          const message =
            error instanceof Error && error.message ? error.message : 'Purchase failed';
          await this.prisma.bulkBatchRow.update({
            where: { id: row.id },
            data: { status: 'failed', message },
          });
        }

        await this.refreshCounters(batchId);
      }

      await this.refreshCounters(batchId);
      await this.prisma.bulkBatch.update({
        where: { id: batchId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      this.logger.log(`Bulk batch completed: batchId=${batchId}`);
    } finally {
      this.activeBatches.delete(batchId);
    }
  }

  private async refreshCounters(batchId: string): Promise<void> {
    const rows = await this.prisma.bulkBatchRow.findMany({
      where: { batchId },
      select: { status: true },
    });
    const success = rows.filter((row) => row.status === 'success').length;
    const failed = rows.filter((row) => row.status === 'failed').length;
    const skipped = rows.filter((row) => row.status === 'skipped').length;
    await this.prisma.bulkBatch.update({
      where: { id: batchId },
      data: {
        doneRows: success + failed + skipped,
        successRows: success,
        failedRows: failed,
        skippedRows: skipped,
      },
    });
  }
}
