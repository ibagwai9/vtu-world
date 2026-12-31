import { TransactionReconcilerService } from './transaction-reconciler.service';

function pendingTxn(overrides: Record<string, unknown> = {}) {
  return {
    id: 'txn-1',
    userId: 'user-1',
    serviceType: 'DATA',
    status: 'RECONCILING',
    amountKobo: BigInt(29973),
    recipient: '07035384184',
    network: 'MTN',
    idempotencyKey: 'key-1',
    createdAt: new Date(Date.now() - 5 * 60_000),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('TransactionReconcilerService', () => {
  function build(txns: unknown[], requeryResult: unknown) {
    const prisma = { transaction: { findMany: jest.fn().mockResolvedValue(txns) } };
    const adapter = { requery: jest.fn().mockResolvedValue(requeryResult) };
    const providerRouter = { getAdapter: jest.fn().mockResolvedValue(adapter) };
    const settlement = {
      complete: jest.fn().mockResolvedValue(true),
      refund: jest.fn().mockResolvedValue(true),
    };
    const service = new TransactionReconcilerService(
      prisma as never,
      providerRouter as never,
      settlement as never,
    );
    return { service, adapter, settlement };
  }

  it('marks the order completed when the provider says success', async () => {
    const { service, adapter, settlement } = build(
      [pendingTxn()],
      { providerReference: 'key-1', status: 'success', rawResponse: {} },
    );

    const result = await service.reconcilePending();

    expect(adapter.requery).toHaveBeenCalledWith('key-1');
    expect(settlement.complete).toHaveBeenCalledWith('txn-1', 'key-1', {});
    expect(settlement.refund).not.toHaveBeenCalled();
    expect(result.completed).toBe(1);
  });

  it('refunds when the provider says failed', async () => {
    const { service, settlement } = build(
      [pendingTxn()],
      { providerReference: 'key-1', status: 'failed', message: 'Not eligible' },
    );

    const result = await service.reconcilePending();

    expect(settlement.refund).toHaveBeenCalledWith('txn-1', 'Not eligible', undefined);
    expect(settlement.complete).not.toHaveBeenCalled();
    expect(result.refunded).toBe(1);
  });

  it('keeps a pending order inside the grace window', async () => {
    const { service, settlement } = build(
      [pendingTxn()],
      { providerReference: 'key-1', status: 'pending' },
    );

    await service.reconcilePending();

    expect(settlement.refund).not.toHaveBeenCalled();
    expect(settlement.complete).not.toHaveBeenCalled();
  });

  it('auto-refunds a pending order after the timeout', async () => {
    const { service, settlement } = build(
      [pendingTxn({ createdAt: new Date(Date.now() - 25 * 60_000) })],
      { providerReference: 'key-1', status: 'pending' },
    );

    await service.reconcilePending();

    expect(settlement.refund).toHaveBeenCalledWith(
      'txn-1',
      'Provider did not confirm the order in time',
    );
  });
});
