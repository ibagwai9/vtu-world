import { AdminService } from './admin.service';

function makeService() {
  const prisma = {
    user: { count: jest.fn(), findMany: jest.fn() },
    transaction: { count: jest.fn(), aggregate: jest.fn(), findMany: jest.fn() },
    wallet: { aggregate: jest.fn() },
    platformLedgerEntry: { aggregate: jest.fn() },
    provider: { count: jest.fn() },
    role: { findMany: jest.fn() },
    theme: { findMany: jest.fn() },
    auditLog: { findMany: jest.fn() },
  };
  const providerRouter = {};
  const service = new AdminService(prisma as never, providerRouter as never);
  return { service, prisma };
}

const sum = (amountKobo: number) => ({ _sum: { amountKobo } });

describe('AdminService.getOverview', () => {
  it('returns totals, volumes, fee split and recent transactions', async () => {
    const { service, prisma } = makeService();
    prisma.user.count
      .mockResolvedValueOnce(10) // total
      .mockResolvedValueOnce(8) // active
      .mockResolvedValueOnce(2) // suspended
      .mockResolvedValueOnce(3); // new in last 7 days
    prisma.transaction.count
      .mockResolvedValueOnce(20) // total
      .mockResolvedValueOnce(12) // completed
      .mockResolvedValueOnce(5) // failed
      .mockResolvedValueOnce(4); // today
    prisma.transaction.aggregate
      .mockResolvedValueOnce(sum(120_000)) // completed volume
      .mockResolvedValueOnce(sum(30_000)); // today completed volume
    prisma.wallet.aggregate.mockResolvedValueOnce({ _sum: { balanceKobo: BigInt(500_000) } });
    prisma.platformLedgerEntry.aggregate
      .mockResolvedValueOnce(sum(7_000)) // revenue
      .mockResolvedValueOnce(sum(3_000)); // tax
    prisma.provider.count
      .mockResolvedValueOnce(4) // total
      .mockResolvedValueOnce(2); // active
    prisma.transaction.findMany.mockResolvedValueOnce([
      {
        id: 'txn-1',
        serviceType: 'DATA',
        amountKobo: BigInt(65_000),
        status: 'COMPLETED',
        recipient: '08031234567',
        userId: 'user-1',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ]);

    const result = await service.getOverview();

    expect(result).toEqual({
      users: { total: 10, active: 8, suspended: 2, newLast7Days: 3 },
      transactions: {
        total: 20,
        completed: 12,
        failed: 5,
        volumeKobo: 120_000,
        todayCount: 4,
        todayVolumeKobo: 30_000,
      },
      wallets: { totalBalanceKobo: 500_000 },
      fundingFees: { revenueKobo: 7_000, taxKobo: 3_000, totalKobo: 10_000 },
      providers: { total: 4, active: 2 },
      recentTransactions: [
        {
          id: 'txn-1',
          serviceType: 'DATA',
          amountKobo: 65_000,
          status: 'COMPLETED',
          recipient: '08031234567',
          userId: 'user-1',
          createdAt: '2026-01-01T10:00:00.000Z',
        },
      ],
    });
    expect(prisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 8, orderBy: { createdAt: 'desc' } }),
    );
    expect(prisma.transaction.count).toHaveBeenCalledWith({
      where: { status: 'COMPLETED' },
    });
  });

  it('returns zeros when aggregates have no sum', async () => {
    const { service, prisma } = makeService();
    prisma.user.count.mockResolvedValue(0);
    prisma.transaction.count.mockResolvedValue(0);
    prisma.transaction.aggregate.mockResolvedValue({ _sum: { amountKobo: null } });
    prisma.wallet.aggregate.mockResolvedValue({ _sum: { balanceKobo: null } });
    prisma.platformLedgerEntry.aggregate.mockResolvedValue({ _sum: { amountKobo: null } });
    prisma.provider.count.mockResolvedValue(0);
    prisma.transaction.findMany.mockResolvedValue([]);

    const result = await service.getOverview();

    expect(result.transactions.volumeKobo).toBe(0);
    expect(result.wallets.totalBalanceKobo).toBe(0);
    expect(result.fundingFees).toEqual({ revenueKobo: 0, taxKobo: 0, totalKobo: 0 });
    expect(result.recentTransactions).toEqual([]);
  });
});

describe('AdminService.listRoles', () => {
  it('maps permissions sorted by key and counts assigned users', async () => {
    const { service, prisma } = makeService();
    prisma.role.findMany.mockResolvedValueOnce([
      {
        id: 'role-1',
        name: 'super_admin',
        description: 'Full access',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        permissions: [
          { permission: { key: 'users.read' } },
          { permission: { key: 'admin.write' } },
        ],
        _count: { userRoles: 3 },
      },
    ]);

    const result = await service.listRoles();

    expect(result).toEqual([
      {
        id: 'role-1',
        name: 'super_admin',
        description: 'Full access',
        permissions: ['admin.write', 'users.read'],
        userCount: 3,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(prisma.role.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { name: 'asc' } }),
    );
  });
});

describe('AdminService.listThemes', () => {
  it('maps themes and their versions, defaulting tokens to an empty object', async () => {
    const { service, prisma } = makeService();
    prisma.theme.findMany.mockResolvedValueOnce([
      {
        id: 'theme-1',
        name: 'Default',
        description: null,
        isActive: true,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
        versions: [
          {
            id: 'ver-2',
            isDraft: true,
            activatedAt: null,
            createdAt: new Date('2026-01-02T00:00:00.000Z'),
            tokens: null,
          },
          {
            id: 'ver-1',
            isDraft: false,
            activatedAt: new Date('2026-01-01T12:00:00.000Z'),
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            tokens: { primary: '#000000' },
          },
        ],
      },
    ]);

    const result = await service.listThemes();

    expect(result).toEqual([
      {
        id: 'theme-1',
        name: 'Default',
        description: null,
        isActive: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        versions: [
          {
            id: 'ver-2',
            isDraft: true,
            activatedAt: null,
            createdAt: '2026-01-02T00:00:00.000Z',
            tokens: {},
          },
          {
            id: 'ver-1',
            isDraft: false,
            activatedAt: '2026-01-01T12:00:00.000Z',
            createdAt: '2026-01-01T00:00:00.000Z',
            tokens: { primary: '#000000' },
          },
        ],
      },
    ]);
  });
});

describe('AdminService.getSystemConfig', () => {
  const keys = [
    'NODE_ENV',
    'APP_URL',
    'MAINTENANCE_MODE',
    'FUNDING_FEE_FLAT',
    'FUNDING_FEE_HIGH',
    'FUNDING_FEE_TAX_PART',
    'FUNDING_FEE_TAX_THRESHOLD',
    'OTP_EXPIRES_IN_MINUTES',
    'OTP_MAX_ATTEMPTS',
    'PIN_MAX_ATTEMPTS',
    'PIN_LOCKOUT_MINUTES',
    'RATE_LIMIT_AUTH_MAX',
    'RATE_LIMIT_AUTH_TTL_SEC',
    'RATE_LIMIT_GLOBAL_MAX',
    'RATE_LIMIT_GLOBAL_TTL_SEC',
    'SMS_PROVIDER',
    'RECONCILIATION_CRON',
  ];
  let saved: Record<string, string | undefined>;

  beforeEach(() => {
    saved = {};
    for (const key of keys) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it('returns safe defaults when nothing is configured', () => {
    const { service } = makeService();
    const result = service.getSystemConfig();

    expect(result).toEqual({
      environment: 'development',
      appUrl: null,
      maintenanceMode: false,
      fundingFee: {
        flatKobo: 5_000,
        highKobo: 10_000,
        taxPartKobo: 5_000,
        taxThresholdKobo: 1_000_000,
      },
      otp: { expiresInMinutes: 5, maxAttempts: 3 },
      pin: { maxAttempts: 5, lockoutMinutes: 15 },
      rateLimit: { authMax: 10, authTtlSec: 60, globalMax: 120, globalTtlSec: 60 },
      smsProvider: null,
      reconciliationCron: null,
    });
  });

  it('reads configured env values and ignores invalid numbers', () => {
    process.env.NODE_ENV = 'production';
    process.env.APP_URL = 'https://zenvtu.com';
    process.env.MAINTENANCE_MODE = 'true';
    process.env.FUNDING_FEE_FLAT = '75';
    process.env.OTP_EXPIRES_IN_MINUTES = '0';
    process.env.PIN_MAX_ATTEMPTS = 'not-a-number';
    process.env.RATE_LIMIT_GLOBAL_MAX = '300';
    process.env.SMS_PROVIDER = 'termii';
    process.env.RECONCILIATION_CRON = '*/5 * * * *';
    const { service } = makeService();

    const result = service.getSystemConfig();

    expect(result.environment).toBe('production');
    expect(result.appUrl).toBe('https://zenvtu.com');
    expect(result.maintenanceMode).toBe(true);
    expect(result.fundingFee.flatKobo).toBe(7_500);
    expect(result.otp.expiresInMinutes).toBe(5); // invalid 0 → fallback
    expect(result.pin.maxAttempts).toBe(5); // NaN → fallback
    expect(result.rateLimit.globalMax).toBe(300);
    expect(result.smsProvider).toBe('termii');
    expect(result.reconciliationCron).toBe('*/5 * * * *');
  });

  it('does not expose secret environment values', () => {
    process.env.JWT_SECRET = 'super-secret-jwt';
    process.env.PROVIDER_API_KEY = 'super-secret-key';
    const { service } = makeService();

    const serialized = JSON.stringify(service.getSystemConfig());

    expect(serialized).not.toContain('super-secret-jwt');
    expect(serialized).not.toContain('super-secret-key');
    delete process.env.JWT_SECRET;
    delete process.env.PROVIDER_API_KEY;
  });
});

describe('AdminService list filters', () => {
  it('filters transactions by search (recipient, id, provider reference) and serviceType', async () => {
    const { service, prisma } = makeService();
    prisma.transaction.findMany.mockResolvedValueOnce([
      {
        id: 'txn-1',
        serviceType: 'DATA',
        amountKobo: BigInt(65_000),
        status: 'COMPLETED',
        recipient: '08031234567',
        userId: 'user-1',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ]);

    const result = await service.listTransactions({
      search: '  08031234567  ',
      serviceType: 'data',
      limit: 10,
    });

    expect(prisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 11,
        where: {
          serviceType: 'DATA',
          OR: [
            { recipient: { contains: '08031234567', mode: 'insensitive' } },
            { id: { contains: '08031234567', mode: 'insensitive' } },
            { providerReference: { contains: '08031234567', mode: 'insensitive' } },
          ],
        },
      }),
    );
    expect(result).toEqual({
      items: [
        {
          id: 'txn-1',
          serviceType: 'DATA',
          amountKobo: 65_000,
          status: 'COMPLETED',
          recipient: '08031234567',
          userId: 'user-1',
          createdAt: '2026-01-01T10:00:00.000Z',
        },
      ],
      nextCursor: null,
    });
  });

  it('ignores a blank transaction search and returns nextCursor on a full page', async () => {
    const { service, prisma } = makeService();
    prisma.transaction.findMany.mockResolvedValueOnce([
      {
        id: 'txn-1',
        serviceType: 'AIRTIME',
        amountKobo: BigInt(10_000),
        status: 'COMPLETED',
        recipient: '0803',
        userId: 'user-1',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
      },
      {
        id: 'txn-2',
        serviceType: 'AIRTIME',
        amountKobo: BigInt(10_000),
        status: 'COMPLETED',
        recipient: '0808',
        userId: 'user-1',
        createdAt: new Date('2026-01-01T09:00:00.000Z'),
      },
    ]);

    const result = await service.listTransactions({ search: '   ', limit: 1 });

    const call = prisma.transaction.findMany.mock.calls[0][0];
    expect(call.where).toEqual({});
    expect(result.items).toHaveLength(1);
    expect(result.nextCursor).toBe('txn-1');
  });

  it('filters users by phone search', async () => {
    const { service, prisma } = makeService();
    prisma.user.findMany.mockResolvedValueOnce([]);

    const result = await service.listUsers({ search: '0703', limit: 20 });

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { phone: { contains: '0703' } } }),
    );
    expect(result).toEqual({ items: [], nextCursor: null });
  });

  it('filters audit logs by action substring', async () => {
    const { service, prisma } = makeService();
    prisma.auditLog.findMany.mockResolvedValueOnce([
      {
        id: 'log-1',
        userId: 'admin-1',
        action: 'admin.provider.update',
        metadata: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ]);

    const result = await service.listAuditLogs({ action: 'admin', limit: 20 });

    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { action: { contains: 'admin' } } }),
    );
    expect(result).toEqual({
      items: [
        {
          id: 'log-1',
          userId: 'admin-1',
          action: 'admin.provider.update',
          metadata: null,
          createdAt: '2026-01-01T10:00:00.000Z',
        },
      ],
      nextCursor: null,
    });
  });
});
