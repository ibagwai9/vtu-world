import { PurchasesService } from './purchases.service';

describe('PurchasesService idempotency', () => {
  it('returns the original transaction for a repeated idempotency key without charging again', async () => {
    const prisma = {
      transaction: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'txn-existing',
          status: 'COMPLETED',
          idempotencyKey: 'bulk_batch-123_row-a',
        }),
      },
      user: { findUnique: jest.fn() },
      wallet: { findUnique: jest.fn() },
      $transaction: jest.fn(),
    };
    const wallets = { debit: jest.fn(), refund: jest.fn() };
    const providerRouter = { getAdapter: jest.fn() };
    const queue = { add: jest.fn() };
    const service = new PurchasesService(
      prisma as never,
      wallets as never,
      providerRouter as never,
      queue as never,
    );

    const result = await service.purchase(
      'user-1',
      {
        serviceType: 'data',
        recipient: '08031234567',
        amountKobo: 65_000,
        network: 'MTN',
        planId: 'mtn-1gb-sme',
        pin: '0000',
      } as never,
      'bulk_batch-123_row-a',
    );

    expect(result).toEqual({
      transactionId: 'txn-existing',
      status: 'COMPLETED',
      message: 'Transaction already exists',
    });
    expect(prisma.transaction.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: 'bulk_batch-123_row-a' },
    });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.wallet.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });
});
