import { ProviderRouterService } from './provider-router.service';

describe('ProviderRouterService DATA_PROVIDER env switch', () => {
  function build() {
    const smeplug = { name: 'smeplug' };
    const mysubwallet = { name: 'mysubwallet' };
    const prisma = {
      serviceProviderConfig: {
        findFirst: jest.fn().mockResolvedValue({
          activeProvider: { adapterKey: 'mysubwallet' },
        }),
      },
    };
    const router = new ProviderRouterService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      mysubwallet as never,
      smeplug as never,
    );
    return { router, prisma, smeplug, mysubwallet };
  }

  afterEach(() => {
    delete process.env.DATA_PROVIDER;
  });

  it('uses SMEPlug for data when DATA_PROVIDER=smeplug, without touching the DB', async () => {
    process.env.DATA_PROVIDER = 'smeplug';
    const { router, prisma, smeplug } = build();

    const adapter = await router.getAdapter('data', 'MTN');

    expect(adapter).toBe(smeplug);
    expect(prisma.serviceProviderConfig.findFirst).not.toHaveBeenCalled();
  });

  it('falls back to database routing when DATA_PROVIDER is unset or unknown', async () => {
    const { router, mysubwallet } = build();
    expect(await router.getAdapter('data', 'MTN')).toBe(mysubwallet);

    process.env.DATA_PROVIDER = 'not-a-provider';
    expect(await router.getAdapter('data', 'MTN')).toBe(mysubwallet);
  });

  it('keeps airtime on database routing even when DATA_PROVIDER is set', async () => {
    process.env.DATA_PROVIDER = 'smeplug';
    const { router, prisma } = build();
    prisma.serviceProviderConfig.findFirst.mockResolvedValue({
      activeProvider: { adapterKey: 'mysubwallet' },
    });
    const adapter = await router.getAdapter('airtime', 'MTN');
    expect(adapter).toEqual({ name: 'mysubwallet' });
  });
});
