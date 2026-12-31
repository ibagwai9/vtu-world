import { LedgerService } from './ledger.service';

describe('LedgerService.getEntries funding fee lines', () => {
  function setup(feeRows: Array<{ id: string; category: string; amountKobo: bigint; createdAt: Date }>) {
    const creditedAt = new Date('2026-12-31T12:00:00.000Z');
    const prisma = {
      wallet: { findUnique: jest.fn().mockResolvedValue({ id: 'wallet-1' }) },
      ledgerEntry: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'entry-credit',
            amountKobo: BigInt(495_000),
            direction: 'CREDIT',
            reason: 'wallet_fund',
            balanceAfterKobo: BigInt(495_000),
            referenceTransactionId: null,
            createdAt: creditedAt,
          },
        ]),
      },
      platformLedgerEntry: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue(feeRows),
      },
    };
    const service = new LedgerService(prisma as never);
    return { service, prisma };
  }

  it('merges bank-transfer fee lines into wallet history above the net credit', async () => {
    const creditedAt = new Date('2026-12-31T12:00:00.000Z');
    const { service, prisma } = setup([
      { id: 'fee-1', category: 'REVENUE', amountKobo: BigInt(5_000), createdAt: new Date(creditedAt.getTime() + 1000) },
    ]);

    const result = await service.getEntries('user-1', undefined, 30);

    expect(prisma.platformLedgerEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          metadata: { path: ['fundingChannel'], equals: 'bank_transfer' },
        }),
      }),
    );
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toEqual(
      expect.objectContaining({
        id: 'fee:fee-1',
        amountKobo: 5_000,
        direction: 'DEBIT',
        reason: 'funding_service_fee',
        balanceAfterKobo: null,
        feeCategory: 'REVENUE',
      }),
    );
    expect(result.items[1]).toEqual(
      expect.objectContaining({
        id: 'entry-credit',
        amountKobo: 495_000,
        direction: 'CREDIT',
        reason: 'wallet_fund',
        balanceAfterKobo: 495_000,
      }),
    );
  });

  it('shows the service fee and the transfer tax as separate lines ordered by time', async () => {
    const creditedAt = new Date('2026-12-31T12:00:00.000Z');
    const { service } = setup([
      { id: 'fee-tax', category: 'TAX', amountKobo: BigInt(5_000), createdAt: new Date(creditedAt.getTime() + 2) },
      { id: 'fee-rev', category: 'REVENUE', amountKobo: BigInt(5_000), createdAt: new Date(creditedAt.getTime() + 1) },
    ]);

    const result = await service.getEntries('user-1', undefined, 30);

    expect(result.items.map((i) => [i.reason, i.amountKobo, i.direction])).toEqual([
      ['funding_transfer_tax', 5_000, 'DEBIT'],
      ['funding_service_fee', 5_000, 'DEBIT'],
      ['wallet_fund', 495_000, 'CREDIT'],
    ]);
  });
});
