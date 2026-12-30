import { UnprocessableEntityException } from '@nestjs/common';
import * as crypto from 'crypto';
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
    const paystack = {
      isConfigured: jest.fn().mockReturnValue(false),
    };
    const service = new WalletsService(prisma as never, events as never, monnify as never, paystack as never);
    return { service, prisma, events, monnify, paystack };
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

describe('WalletsService Paystack webhook', () => {
  function setup(virtualAccount: { userId: string; accountReference: string } | null) {
    const prisma = {
      virtualAccount: {
        findFirst: jest.fn().mockResolvedValue(virtualAccount),
      },
      ledgerEntry: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      wallet: {
        findUnique: jest.fn().mockResolvedValue({ id: 'wallet-1', balanceKobo: BigInt(100_000) }),
        update: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
    };
    const events = { emit: jest.fn() };
    const monnify = { verifyWebhookSignature: jest.fn() };
    const paystack = { isConfigured: jest.fn().mockReturnValue(true) };
    const service = new WalletsService(prisma as never, events as never, monnify as never, paystack as never);
    return { service, prisma, events };
  }

  const secret = 'sk_test_spec_secret';

  function signedCharge(data: Record<string, unknown>): { body: Buffer; signature: string } {
    const body = Buffer.from(JSON.stringify({ event: 'charge.success', data }));
    const signature = crypto.createHmac('sha512', secret).update(body).digest('hex');
    return { body, signature };
  }

  beforeEach(() => {
    process.env.PAYSTACK_WEBHOOK_SECRET = secret;
  });

  it('credits the wallet for a bank transfer to a Paystack virtual account', async () => {
    const { service, prisma, events } = setup({ userId: 'user-1', accountReference: 'zenvtu_CUS_1' });
    const { body, signature } = signedCharge({
      reference: 'dva-ref-1',
      amount: 250_000,
      status: 'success',
      channel: 'dedicated_nuban',
      authorization: { receiver_bank_account_number: '9790671115' },
    });

    await service.processWebhook(body, signature);

    expect(prisma.virtualAccount.findFirst).toHaveBeenCalledWith({
      where: { provider: 'paystack', accountNumbers: { has: '9790671115' } },
    });
    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        walletId: 'wallet-1',
        amountKobo: BigInt(250_000),
        direction: 'CREDIT',
        reason: 'wallet_fund',
        idempotencyKey: 'paystack:dva-ref-1',
        balanceAfterKobo: BigInt(350_000),
      }),
    });
    expect(events.emit).toHaveBeenCalledWith('wallet.balance.updated', {
      userId: 'user-1',
      balanceKobo: 350_000,
    });
  });

  it('accepts a signature made with the Paystack secret key', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'rk_live_spec_key';
    const { service, prisma } = setup(null);
    const body = Buffer.from(
      JSON.stringify({
        event: 'charge.success',
        data: {
          reference: 'dva-ref-3',
          amount: 100,
          status: 'success',
          authorization: { receiver_bank_account_number: '0000000000' },
        },
      }),
    );
    const signature = crypto
      .createHmac('sha512', 'rk_live_spec_key')
      .update(body)
      .digest('hex');

    await service.processWebhook(body, signature);

    expect(prisma.virtualAccount.findFirst).toHaveBeenCalled();
    delete process.env.PAYSTACK_SECRET_KEY;
  });

  it('accepts the new paystack-signature header signed over t.body', async () => {
    process.env.PAYSTACK_WEBHOOK_SECRET = 'whsec_spec_key';
    const { service, prisma } = setup({ userId: 'user-1', accountReference: 'zenvtu_CUS_2' });
    const body = Buffer.from(
      JSON.stringify({
        event: 'charge.success',
        data: {
          reference: 'dva-ref-5',
          amount: 30000,
          status: 'success',
          channel: 'dedicated_nuban',
          authorization: { receiver_bank_account_number: '9790671500' },
        },
      }),
    );
    const timestamp = '1798647582';
    const hmac = crypto
      .createHmac('sha512', 'whsec_spec_key')
      .update(Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), body]))
      .digest('hex');
    const newHeader = `t=${timestamp},v1=whk_test:${hmac}`;

    await service.processWebhook(body, undefined as unknown as string, newHeader);

    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        amountKobo: BigInt(30_000),
        idempotencyKey: 'paystack:dva-ref-5',
      }),
    });
    process.env.PAYSTACK_WEBHOOK_SECRET = secret;
  });

  it('rejects a signature that matches neither configured key', async () => {
    const { service, prisma } = setup(null);
    const { body } = signedCharge({ reference: 'dva-ref-4', amount: 100, status: 'success' });

    await expect(service.processWebhook(body, 'deadbeef')).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(prisma.virtualAccount.findFirst).not.toHaveBeenCalled();
  });

  it('ignores a signed charge for an unknown account without metadata', async () => {
    const { service, prisma } = setup(null);
    const { body, signature } = signedCharge({
      reference: 'dva-ref-2',
      amount: 100,
      status: 'success',
      authorization: { receiver_bank_account_number: '0000000000' },
    });

    await service.processWebhook(body, signature);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
