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
      platformLedgerEntry: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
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

    // ₦1,500.75 transfer → ₦50 fee deducted from the credit; wallet gets ₦1,450.75.
    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        walletId: 'wallet-1',
        amountKobo: BigInt(145_075),
        direction: 'CREDIT',
        reason: 'wallet_fund',
        idempotencyKey: 'monnify:MNFY|txn-1',
        balanceAfterKobo: BigInt(245_075),
      }),
    });
    expect(prisma.wallet.update).toHaveBeenCalledWith({
      where: { id: 'wallet-1' },
      data: { balanceKobo: { increment: BigInt(145_075) } },
    });
    expect(prisma.platformLedgerEntry.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          category: 'REVENUE',
          reason: 'funding_service_fee',
          amountKobo: BigInt(5_000),
          idempotencyKey: 'monnify:MNFY|txn-1:revenue',
        }),
      ],
      skipDuplicates: true,
    });
    expect(events.emit).toHaveBeenCalledWith('wallet.balance.updated', {
      userId: 'user-1',
      balanceKobo: 245_075,
    });
  });

  it('caps the fee at the transfer amount so the credit is never negative', async () => {
    const { service, prisma, events } = setup({
      virtualAccount: { userId: 'user-1', accountReference: 'zenvtu_user-1' },
    });

    await service.processMonnifyWebhook(paidEvent({ amountPaid: '30' }), 'valid-signature');

    expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
    expect(prisma.wallet.update).not.toHaveBeenCalled();
    expect(prisma.platformLedgerEntry.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ category: 'REVENUE', amountKobo: BigInt(3_000) }),
      ],
      skipDuplicates: true,
    });
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('deducts ₦100 at ₦15,000 and splits ₦50 tax + ₦50 revenue', async () => {
    const { service, prisma } = setup({
      virtualAccount: { userId: 'user-1', accountReference: 'zenvtu_user-1' },
    });

    await service.processMonnifyWebhook(paidEvent({ amountPaid: '15000' }), 'valid-signature');

    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ amountKobo: BigInt(1_490_000) }),
    });
    expect(prisma.platformLedgerEntry.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ category: 'REVENUE', amountKobo: BigInt(5_000) }),
        expect.objectContaining({ category: 'TAX', amountKobo: BigInt(5_000) }),
      ],
      skipDuplicates: true,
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
      platformLedgerEntry: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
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
    // ₦2,500 bank transfer → ₦50 fee deducted; wallet gets ₦2,450.
    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        walletId: 'wallet-1',
        amountKobo: BigInt(245_000),
        direction: 'CREDIT',
        reason: 'wallet_fund',
        idempotencyKey: 'paystack:dva-ref-1',
        balanceAfterKobo: BigInt(345_000),
      }),
    });
    expect(events.emit).toHaveBeenCalledWith('wallet.balance.updated', {
      userId: 'user-1',
      balanceKobo: 345_000,
    });
  });

  it('rejects a checkout payment that does not cover principal + fee', async () => {
    const { service, prisma } = setup(null);
    const { body, signature } = signedCharge({
      reference: 'fund-underpaid',
      amount: 1_500_000, // ₦15,000 paid, but total should be ₦15,100
      status: 'success',
      metadata: {
        userId: 'user-1',
        fundingType: 'checkout',
        principalKobo: 1_500_000,
        feeKobo: 10_000,
        serviceFeeKobo: 5_000,
        transferTaxKobo: 5_000,
      },
    });

    await expect(service.processWebhook(body, signature)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
    expect(prisma.platformLedgerEntry.createMany).not.toHaveBeenCalled();
  });

  it('credits principal only and records ₦50 revenue for checkout below ₦10,000', async () => {
    const { service, prisma } = setup(null);
    const { body, signature } = signedCharge({
      reference: 'fund-5000',
      amount: 505_000,
      status: 'success',
      metadata: {
        userId: 'user-1',
        fundingType: 'checkout',
        principalKobo: 500_000,
        feeKobo: 5_000,
        serviceFeeKobo: 5_000,
        transferTaxKobo: 0,
      },
    });

    await service.processWebhook(body, signature);

    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        amountKobo: BigInt(500_000),
        reason: 'wallet_fund',
        idempotencyKey: 'fund-5000',
      }),
    });
    expect(prisma.platformLedgerEntry.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          category: 'REVENUE',
          reason: 'funding_service_fee',
          amountKobo: BigInt(5_000),
          idempotencyKey: 'fund-5000:revenue',
        }),
      ],
      skipDuplicates: true,
    });
  });

  it('credits ₦15,000 principal only and records ₦50 tax + ₦50 revenue for a ₦15,100 checkout', async () => {
    const { service, prisma } = setup(null);
    const { body, signature } = signedCharge({
      reference: 'fund-15000',
      amount: 1_510_000,
      status: 'success',
      metadata: {
        userId: 'user-1',
        fundingType: 'checkout',
        principalKobo: 1_500_000,
        feeKobo: 10_000,
        serviceFeeKobo: 5_000,
        transferTaxKobo: 5_000,
      },
    });

    await service.processWebhook(body, signature);

    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ amountKobo: BigInt(1_500_000) }),
    });
    expect(prisma.platformLedgerEntry.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          category: 'REVENUE',
          amountKobo: BigInt(5_000),
          idempotencyKey: 'fund-15000:revenue',
        }),
        expect.objectContaining({
          category: 'TAX',
          reason: 'funding_transfer_tax',
          amountKobo: BigInt(5_000),
          idempotencyKey: 'fund-15000:tax',
        }),
      ],
      skipDuplicates: true,
    });
  });

  it('does not credit or record fees twice when the checkout webhook repeats', async () => {
    const { service, prisma } = setup(null);
    prisma.ledgerEntry.findUnique.mockResolvedValueOnce(null).mockResolvedValue({ id: 'ledger-existing' });
    const { body, signature } = signedCharge({
      reference: 'fund-repeat',
      amount: 1_010_000,
      status: 'success',
      metadata: {
        userId: 'user-1',
        fundingType: 'checkout',
        principalKobo: 1_000_000,
        feeKobo: 10_000,
        serviceFeeKobo: 5_000,
        transferTaxKobo: 5_000,
      },
    });

    await service.processWebhook(body, signature);
    await service.processWebhook(body, signature);

    expect(prisma.ledgerEntry.create).toHaveBeenCalledTimes(1);
    const feeCalls = prisma.platformLedgerEntry.createMany.mock.calls;
    expect(feeCalls.length).toBe(2);
    // Both calls use the same idempotency keys and skip duplicates.
    expect(feeCalls[0][0].data.map((d: { idempotencyKey: string }) => d.idempotencyKey)).toEqual([
      'fund-repeat:revenue',
      'fund-repeat:tax',
    ]);
    expect(feeCalls[1][0]).toEqual(expect.objectContaining({ skipDuplicates: true }));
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
        amountKobo: BigInt(25_000),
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
