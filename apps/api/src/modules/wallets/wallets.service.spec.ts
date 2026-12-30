import { UnprocessableEntityException } from '@nestjs/common';
import { WalletsService } from './wallets.service';

describe('WalletsService Monnify webhook', () => {
  function setup(overrides: {
    verify?: boolean;
    virtualAccount?: { userId: string; accountReference: string } | null;
    existingLedger?: unknown;
    walletBalance?: bigint;
  } = {}) {
    const prisma = {
      virtualAccount: {
        findFirst: jest.fn().mockResolvedValue(overrides.virtualAccount ?? null),
      },
      ledgerEntry: {
        findUnique: jest.fn().mockResolvedValue(overrides.existingLedger ?? null),
        create: jest.fn().mockResolvedValue({}),
      },
      wallet: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'wallet-1',
          balanceKobo: overrides.walletBalance ?? BigInt(100_000),
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
    };
    const events = { emit: jest.fn() };
    const monnify = {
      verifyWebhookSignature: jest.fn().mockReturnValue(overrides.verify ?? true),
    };
    const service = new WalletsService(prisma as never, events as never, monnify as never);
    return { service, prisma, events, monnify };
  }

  function paidEvent(overrides: Record<string, unknown> = {}) {
    return Buffer.from(
      JSON.stringify({
        eventType: 'SUCCESSFUL_TRANSACTION',
        eventData: {
          paymentStatus: 'PAID',
          currency: 'NGN',
          amountPaid: '1500.75',
          transactionReference: 'MNFY|txn-1',
          paymentReference: 'pay-1',
          paymentMethod: 'ACCOUNT_TRANSFER',
          product: { type: 'RESERVED_ACCOUNT', reference: 'zenvtu_user-1' },
          destinationAccountInformation: { accountNumber: '1234567890' },
          ...overrides,
        },
      }),
    );
  }

  it('rejects an invalid webhook signature', async () => {
    const { service, prisma } = setup({ verify: false });

    await expect(service.processMonnifyWebhook(paidEvent(), 'bad-signature')).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(prisma.virtualAccount.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('credits the wallet in kobo with a stable idempotency key for a paid transfer', async () => {
    const { service, prisma, events } = setup({
      virtualAccount: { userId: 'user-1', accountReference: 'zenvtu_user-1' },
    });

    await service.processMonnifyWebhook(paidEvent(), 'valid-signature');

    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        walletId: 'wallet-1',
        amountKobo: BigInt(150_075),
        direction: 'CREDIT',
        reason: 'wallet_fund',
        idempotencyKey: 'monnify:MNFY|txn-1',
        balanceAfterKobo: BigInt(250_075),
      }),
    });
    expect(prisma.wallet.update).toHaveBeenCalledWith({
      where: { id: 'wallet-1' },
      data: { balanceKobo: { increment: BigInt(150_075) } },
    });
    expect(events.emit).toHaveBeenCalledWith('wallet.balance.updated', {
      userId: 'user-1',
      balanceKobo: 250_075,
    });
  });

  it('does not credit the wallet when the payment is not PAID', async () => {
    const { service, prisma } = setup({
      virtualAccount: { userId: 'user-1', accountReference: 'zenvtu_user-1' },
    });

    await service.processMonnifyWebhook(paidEvent({ paymentStatus: 'PENDING' }), 'valid-signature');

    expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('ignores a duplicate webhook using the existing idempotency key', async () => {
    const { service, prisma } = setup({
      virtualAccount: { userId: 'user-1', accountReference: 'zenvtu_user-1' },
      existingLedger: { id: 'ledger-1' },
    });

    await service.processMonnifyWebhook(paidEvent(), 'valid-signature');

    expect(prisma.ledgerEntry.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: 'monnify:MNFY|txn-1' },
    });
    expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
  });
});
