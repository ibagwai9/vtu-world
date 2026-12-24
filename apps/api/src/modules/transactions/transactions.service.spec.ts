import { NotFoundException } from '@nestjs/common';
import { TransactionsService, rowIdFromKey } from './transactions.service';

describe('TransactionsService batch idempotency keys', () => {
  function setup(rows: unknown[] = []) {
    const prisma = {
      transaction: {
        findMany: jest.fn().mockResolvedValue(rows),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const service = new TransactionsService(prisma as never);
    return { service, prisma };
  }

  it('reads the batch id from a bulk idempotency key and keeps it on the item', async () => {
    const { service } = setup([
      {
        id: 'txn-1',
        serviceType: 'DATA',
        amountKobo: BigInt(65_000),
        status: 'COMPLETED',
        recipient: '08031234567',
        network: 'MTN',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        idempotencyKey: 'bulk_batch-123_row-a',
        metadata: { planId: 'mtn-1gb-sme', productName: 'MTN 1GB SME' },
      },
      {
        id: 'txn-2',
        serviceType: 'DATA',
        amountKobo: BigInt(70_000),
        status: 'COMPLETED',
        recipient: '08081234567',
        network: 'Airtel',
        createdAt: new Date('2026-01-01T10:01:00.000Z'),
        idempotencyKey: 'single-order-key',
        metadata: null,
      },
    ]);

    const page = await service.findMany('user-1', { limit: 20 });

    expect(page.items[0]).toMatchObject({
      id: 'txn-1',
      batchId: 'batch-123',
      planId: 'mtn-1gb-sme',
      productName: 'MTN 1GB SME',
      amountKobo: 65_000,
    });
    expect(page.items[1]).toMatchObject({ id: 'txn-2', batchId: null, planId: null, productName: null });
  });

  it('returns the same batch id for every row retried with the original key', async () => {
    const { service } = setup([
      {
        id: 'txn-1',
        serviceType: 'AIRTIME',
        amountKobo: BigInt(100_00),
        status: 'PROVIDER_PENDING',
        recipient: '08031234567',
        network: 'MTN',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        idempotencyKey: 'bulk_batch-123_row-a',
        metadata: { planId: null, productName: null },
      },
    ]);

    const items = await service.findPending('user-1', 'airtime');

    expect(items[0]).toMatchObject({
      id: 'txn-1',
      batchId: 'batch-123',
      amountKobo: 100_00,
    });
  });

  it('uses the service filter for the requested pending type', async () => {
    const { service, prisma } = setup([]);

    await service.findPending('user-1', 'airtime');

    expect(prisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: 'user-1', serviceType: 'AIRTIME' }),
      }),
    );
  });

  it('throws not found for an unknown transaction', async () => {
    const { service } = setup();
    await expect(service.findById('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('recovers the original row id from the batch idempotency key', () => {
    expect(rowIdFromKey('bulk_batch-123_row-a', 'batch-123')).toBe('row-a');
    expect(rowIdFromKey('bulk_other_row-a', 'batch-123')).toBeNull();
    expect(rowIdFromKey('bulk_batch-123_', 'batch-123')).toBeNull();
  });

  it('returns a past batch with original row ids so a repeat reuses the same keys', async () => {
    const { service, prisma } = setup([
      {
        id: 'txn-1',
        serviceType: 'AIRTIME',
        amountKobo: BigInt(100_00),
        status: 'COMPLETED',
        recipient: '08031234567',
        network: 'MTN',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        idempotencyKey: 'bulk_batch-123_row-a',
        metadata: { planId: null, productName: null },
      },
      {
        id: 'txn-2',
        serviceType: 'AIRTIME',
        amountKobo: BigInt(200_00),
        status: 'REFUNDED',
        recipient: '08021234567',
        network: 'Airtel',
        createdAt: new Date('2026-01-01T10:01:00.000Z'),
        idempotencyKey: 'bulk_batch-123_row-b',
        metadata: null,
      },
    ]);

    const batch = await service.findBatch('user-1', 'batch-123');

    expect(prisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', idempotencyKey: { startsWith: 'bulk_batch-123_' } },
      }),
    );
    expect(batch.serviceType).toBe('airtime');
    expect(batch.items.map((item) => item.rowId)).toEqual(['row-a', 'row-b']);
    expect(batch.items[0]).toMatchObject({ recipient: '08031234567', amountKobo: 100_00 });
  });

  it('hides another user batch and rejects invalid batch ids', async () => {
    const { service } = setup([]);
    await expect(service.findBatch('user-1', 'batch-123')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.findBatch('user-1', '../bad')).rejects.toBeInstanceOf(NotFoundException);
  });
});
