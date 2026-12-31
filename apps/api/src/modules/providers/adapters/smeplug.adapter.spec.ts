const mockGet = jest.fn();
const mockPost = jest.fn();
const mockCreate = jest.fn(() => ({ get: mockGet, post: mockPost }));

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  const mocked = {
    create: (...args: unknown[]) => mockCreate(...(args as [])),
    isAxiosError: actual.default.isAxiosError,
  };
  return { __esModule: true, default: mocked, ...mocked };
});

import { SmePlugAdapter } from './smeplug.adapter';

function build() {
  const config = {
    get: (key: string, fallback?: string) => {
      if (key === 'SMEPLUG_API_KEY') return 'test-key';
      if (key === 'SMEPLUG_BASE_URL') return 'https://smeplug.ng/api/v1';
      return fallback;
    },
  };
  return new SmePlugAdapter(config as never);
}

function axiosError(response?: { status: number; data: unknown }) {
  return {
    isAxiosError: true,
    message: response ? `Request failed with status code ${response.status}` : 'timeout',
    ...(response ? { response } : {}),
  };
}

describe('SmePlugAdapter', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockCreate.mockClear();
  });

  it('uses Bearer auth with the v2 key from env', () => {
    build();
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'https://smeplug.ng/api/v1',
        headers: expect.objectContaining({ Authorization: 'Bearer test-key' }),
      }),
    );
  });

  it('buys data with network id, plan id, local phone and customer_reference', async () => {
    mockPost.mockResolvedValue({
      data: {
        status: true,
        data: { reference: '49e2e6ea', msg: 'You have successfully transferred 500MB Data to 07035384184.' },
      },
    });
    const adapter = build();

    const result = await adapter.purchase(
      {
        serviceType: 'data',
        recipient: '+2347035384184',
        amountKobo: 30_000,
        network: 'MTN',
        planId: '423',
      },
      'idem-123',
    );

    expect(mockPost).toHaveBeenCalledWith('/data/purchase', {
      network_id: 1,
      plan_id: 423,
      phone: '07035384184',
      customer_reference: 'idem-123',
    });
    expect(result.status).toBe('success');
    expect(result.providerReference).toBe('49e2e6ea');
  });

  it('returns pending when SMEPlug says the order is processing', async () => {
    mockPost.mockResolvedValue({
      data: { status: true, data: { reference: 'ref-1', current_status: 'process', msg: 'Processing' } },
    });
    const adapter = build();

    const result = await adapter.purchase(
      { serviceType: 'data', recipient: '07035384184', amountKobo: 30_000, network: 'Airtel', planId: '111' },
      'idem-2',
    );

    expect(result.status).toBe('pending');
  });

  it('returns failed with the provider message when status is false', async () => {
    mockPost.mockResolvedValue({
      data: { status: false, message: 'Insufficient balance' },
    });
    const adapter = build();

    const result = await adapter.purchase(
      { serviceType: 'data', recipient: '07035384184', amountKobo: 30_000, network: 'MTN', planId: '423' },
      'idem-3',
    );

    expect(result).toMatchObject({ status: 'failed', message: 'Insufficient balance' });
  });

  it('treats an HTTP 4xx as failed and a network error as pending', async () => {
    const adapter = build();

    mockPost.mockRejectedValueOnce(
      axiosError({ status: 422, data: { status: false, message: 'Invalid plan' } }),
    );
    const failed = await adapter.purchase(
      { serviceType: 'data', recipient: '07035384184', amountKobo: 30_000, network: 'MTN', planId: '423' },
      'idem-4',
    );
    expect(failed).toMatchObject({ status: 'failed', message: 'Invalid plan' });

    mockPost.mockRejectedValueOnce(axiosError());
    const pending = await adapter.purchase(
      { serviceType: 'data', recipient: '07035384184', amountKobo: 30_000, network: 'MTN', planId: '423' },
      'idem-5',
    );
    expect(pending.status).toBe('pending');
  });

  it('requeries a transaction by our customer reference', async () => {
    const adapter = build();

    mockGet.mockResolvedValueOnce({
      data: { status: 'success', reference: 'ref-9', customer_reference: 'idem-9', response: 'Delivered' },
    });
    const ok = await adapter.requery('idem-9');
    expect(mockGet).toHaveBeenCalledWith('/transactions/idem-9');
    expect(ok).toMatchObject({ status: 'success', providerReference: 'ref-9', message: 'Delivered' });

    mockGet.mockResolvedValueOnce({ data: { status: 'failed', reference: 'ref-10' } });
    expect((await adapter.requery('idem-10')).status).toBe('failed');

    mockGet.mockResolvedValueOnce({ data: { status: 'pending', reference: 'ref-11' } });
    expect((await adapter.requery('idem-11')).status).toBe('pending');

    mockGet.mockRejectedValueOnce(axiosError({ status: 404, data: { message: 'Not found' } }));
    expect((await adapter.requery('idem-12')).status).toBe('failed');
  });

  it('throws on a requery network error so the reconciler retries later', async () => {
    const adapter = build();
    mockGet.mockRejectedValueOnce(axiosError());
    await expect(adapter.requery('idem-13')).rejects.toBeTruthy();
  });

  it('lists plans grouped by network and converts naira to kobo', async () => {
    mockGet.mockResolvedValue({
      data: {
        status: true,
        data: {
          '1': [{ id: 423, name: '500MB Share - Weekly', price: 280, telco_price: 0 }],
          '2': [{ id: 111, name: '300MB [Corporate] - 7 Days', price: '150', telco_price: 0 }],
        },
      },
    });
    const adapter = build();

    const mtn = await adapter.getPlans('data', 'mtn');
    expect(mtn).toHaveLength(1);
    expect(mtn[0]).toEqual(
      expect.objectContaining({ id: '423', externalId: '423', priceKobo: 28_000, validity: '7 days' }),
    );

    const all = await adapter.getPlans('data');
    expect(all).toHaveLength(2);
  });

  it('reads the wallet balance in naira and returns kobo', async () => {
    mockGet.mockResolvedValue({ data: { balance: 4950 } });
    const adapter = build();
    const balance = await adapter.checkBalance();
    expect(balance.balanceKobo).toBe(495_000);
  });

  it('normalises the webhook payload', async () => {
    const adapter = build();
    const result = await adapter.handleWebhook({
      transaction: {
        status: 'success',
        reference: 'ref-1',
        customer_reference: 'idem-1',
        response: '500MB delivered',
      },
    });
    expect(result).toMatchObject({ providerReference: 'idem-1', status: 'success' });
  });
});
