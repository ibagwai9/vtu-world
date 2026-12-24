import { BulkBatchesService, bulkRowIdempotencyKey, cleanBulkPhone } from './bulk.service';

describe('BulkBatchesService server queue', () => {
  function setup(options: { rows?: unknown[]; purchase?: jest.Mock } = {}) {
    const rows = options.rows ?? [
      {
        id: 'db-row-1',
        batchId: 'batch123',
        rowId: 'row-a',
        position: 0,
        sourceRow: 2,
        recipient: '08031234567',
        network: 'MTN',
        planId: 'mtn-1gb',
        amountKobo: BigInt(65_000),
        status: 'queued',
      },
    ];
    const prisma = {
      bulkBatch: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'batch123',
          userId: 'user-1',
          serviceType: 'DATA',
          status: 'QUEUED',
          startedAt: null,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      bulkBatchRow: {
        findMany: jest.fn().mockResolvedValue(rows),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const purchases = {
      purchase: options.purchase ?? jest.fn().mockResolvedValue({
        transactionId: 'txn-1',
        status: 'WALLET_DEBITED',
        message: 'Purchase initiated. Processing with provider.',
      }),
      verifyPin: jest.fn().mockResolvedValue(undefined),
    };
    const service = new BulkBatchesService(prisma as never, purchases as never);
    return { service, prisma, purchases };
  }

  it('uses the stable bulk_<batchId>_<rowId> key and does not re-check the PIN per row', async () => {
    const { service, purchases } = setup();

    await service.processBatch('batch123', 'user-1');

    expect(purchases.purchase).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        serviceType: 'data',
        recipient: '08031234567',
        amountKobo: 65_000,
        planId: 'mtn-1gb',
      }),
      'bulk_batch123_row-a',
      { pinVerified: true },
    );
  });

  it('shows an earlier failed order as skipped instead of charging again', async () => {
    const { service, prisma } = setup({
      purchase: jest.fn().mockResolvedValue({
        transactionId: 'txn-old',
        status: 'REFUNDED',
        message: 'Transaction already exists',
      }),
    });

    await service.processBatch('batch123', 'user-1');

    expect(prisma.bulkBatchRow.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'db-row-1' },
        data: expect.objectContaining({
          status: 'skipped',
          message: 'Earlier order did not complete — no new charge',
        }),
      }),
    );
  });

  it('keeps a failed row as failed and completes the rest of the batch', async () => {
    const rows = [
      {
        id: 'db-row-1',
        batchId: 'batch123',
        rowId: 'row-a',
        position: 0,
        sourceRow: 2,
        recipient: '08031234567',
        network: 'MTN',
        planId: 'mtn-1gb',
        amountKobo: BigInt(65_000),
        status: 'queued',
      },
      {
        id: 'db-row-2',
        batchId: 'batch123',
        rowId: 'row-b',
        position: 1,
        sourceRow: 3,
        recipient: '08021234567',
        network: 'Airtel',
        planId: 'airtel-2gb',
        amountKobo: BigInt(150_000),
        status: 'queued',
      },
    ];
    const purchase = jest
      .fn()
      .mockRejectedValueOnce(new Error('Insufficient balance'))
      .mockResolvedValueOnce({
        transactionId: 'txn-2',
        status: 'WALLET_DEBITED',
        message: 'Purchase initiated.',
      });
    const { service, prisma } = setup({ rows, purchase });

    await service.processBatch('batch123', 'user-1');

    expect(purchase).toHaveBeenCalledTimes(2);
    expect(prisma.bulkBatchRow.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'db-row-1' },
        data: expect.objectContaining({ status: 'failed', message: 'Insufficient balance' }),
      }),
    );
    expect(prisma.bulkBatch.update).toHaveBeenLastCalledWith({
      where: { id: 'batch123' },
      data: { status: 'COMPLETED', completedAt: expect.any(Date) },
    });
  });

  it('cleans phone numbers and builds the same key format the API reads back', () => {
    expect(cleanBulkPhone('+234 803 123 4567')).toBe('08031234567');
    expect(bulkRowIdempotencyKey('batch123', 'row-a')).toBe('bulk_batch123_row-a');
  });

  it('retry re-queues only failed rows and keeps the same batch id', async () => {
    const updatedRows = [
      { status: 'success' },
      { status: 'queued' },
      { status: 'skipped' },
    ];
    const prisma = {
      bulkBatch: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'batch123',
          userId: 'user-1',
          serviceType: 'DATA',
          status: 'COMPLETED',
          totalRows: 3,
          doneRows: 3,
          successRows: 1,
          failedRows: 1,
          skippedRows: 1,
          createdAt: new Date(),
          completedAt: new Date(),
          rows: [],
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      bulkBatchRow: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([{ id: 'db-row-1' }])
          .mockResolvedValueOnce(updatedRows)
          .mockResolvedValueOnce([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const purchases = {
      verifyPin: jest.fn().mockResolvedValue(undefined),
      purchase: jest.fn(),
    };
    const service = new BulkBatchesService(prisma as never, purchases as never);

    await service.retryFailed('user-1', 'batch123', '1234');

    expect(purchases.verifyPin).toHaveBeenCalledWith('user-1', '1234');
    expect(prisma.bulkBatchRow.updateMany).toHaveBeenCalledWith({
      where: { batchId: 'batch123', status: 'failed' },
      data: { status: 'queued', message: 'Waiting…' },
    });
    expect(prisma.bulkBatch.update).toHaveBeenCalledWith({
      where: { id: 'batch123' },
      data: { status: 'QUEUED', completedAt: null },
    });
  });
});
