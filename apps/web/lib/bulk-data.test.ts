import { describe, expect, it } from 'vitest';

import {
  MAX_AIRTIME_KOBO,
  MIN_AIRTIME_KOBO,
  buildPlansByNetwork,
  bulkIdempotencyKey,
  cleanPhone,
  detectNetwork,
  initialDefaultBundles,
  parseBundleMb,
  parseNairaAmount,
  summarizeBulkRows,
  validateBulkRows,
  type BulkRow,
  type PendingOrder,
  type PlanLike,
  type RawBulkRow,
} from './bulk-data';

function rawRow(overrides: Partial<RawBulkRow> = {}): RawBulkRow {
  return {
    id: 'row-1',
    sourceRow: 2,
    phone: '08031234567',
    bundle: '1GB',
    amount: '',
    network: '',
    ...overrides,
  };
}

const plans: PlanLike[] = [
  { id: 'mtn-500-gift', name: 'MTN 500MB Gifting', priceKobo: 40_000, validity: '1 day', network: 'MTN' },
  { id: 'mtn-1gb-gift', name: 'MTN 1GB Gifting', priceKobo: 70_000, validity: '7 days', network: 'MTN' },
  { id: 'mtn-1gb-sme', name: 'MTN 1GB SME', priceKobo: 65_000, validity: '30 days', network: 'MTN' },
  { id: 'airtel-2gb', name: 'Airtel 2GB', priceKobo: 150_000, validity: '30 days', network: 'Airtel' },
  { id: 'glo-1.5gb', name: 'Glo 1.5GB', priceKobo: 100_000, validity: '30 days', network: 'Glo' },
];

const plansByNetwork = buildPlansByNetwork(plans);
const defaults = initialDefaultBundles(plansByNetwork);

function validateData(rows: RawBulkRow[], pending: PendingOrder[] = []) {
  return validateBulkRows(rows, plansByNetwork, defaults, pending, { service: 'data' });
}

function validateAirtime(rows: RawBulkRow[], defaultAirtimeKobo: number | null = 100_00, pending: PendingOrder[] = []) {
  return validateBulkRows(rows, plansByNetwork, defaults, pending, {
    service: 'airtime',
    defaultAirtimeKobo,
  });
}

describe('bulk phone and network validation', () => {
  it('cleans local and international numbers to 0XXXXXXXXXX', () => {
    expect(cleanPhone('0803 123 4567').normalized).toBe('08031234567');
    expect(cleanPhone('+234803-123-4567').normalized).toBe('08031234567');
    expect(cleanPhone('2348031234567').normalized).toBe('08031234567');
    expect(cleanPhone('abc').normalized).toBe('');
  });

  it('detects networks by prefix and prefers the longer 5-digit prefixes', () => {
    expect(detectNetwork('08031234567')).toBe('MTN');
    expect(detectNetwork('07025123456')).toBe('MTN');
    expect(detectNetwork('08081234567')).toBe('Airtel');
    expect(detectNetwork('08051234567')).toBe('Glo');
    expect(detectNetwork('08091234567')).toBe('9mobile');
    expect(detectNetwork('01234567890')).toBeNull();
  });

  it('marks empty, wrong length and unknown prefix rows', () => {
    const [missing, short, unknown] = validateData([
      rawRow({ phone: '' }),
      rawRow({ phone: '0803123' }),
      rawRow({ phone: '09991234567' }),
    ]);

    expect(missing?.reason).toBe('missing number');
    expect(short?.reason).toBe('wrong length');
    expect(unknown?.status).toBe('warning');
    expect(unknown?.reason).toBe('unknown prefix');
  });

  it('rejects a number that appears twice in the same file', () => {
    const rows = validateData([
      rawRow({ id: 'a', phone: '08031234567' }),
      rawRow({ id: 'b', phone: '+234 803 123 4567' }),
    ]);

    expect(rows[0]?.status).toBe('ok');
    expect(rows[1]?.status).toBe('error');
    expect(rows[1]?.reason).toBe('duplicate number in file');
  });
});

describe('bulk data validation and default bundles', () => {
  it('picks the cheapest SME plan for each size and sorts sizes ascending', () => {
    const mtn = plansByNetwork.MTN ?? [];
    expect(mtn.map((option) => option.label)).toEqual(['500MB', '1GB']);
    expect(mtn[1]?.planId).toBe('mtn-1gb-sme');
    expect(mtn[1]?.priceKobo).toBe(65_000);
  });

  it('defaults to 1GB when available, else the first size, and skips networks with no plans', () => {
    expect(defaults).toEqual({ MTN: '1GB', Airtel: '2GB', Glo: '1.5GB' });
    expect(defaults['9mobile']).toBeUndefined();
  });

  it('resolves a supplied bundle, applies the network default, and rejects unknown bundles', () => {
    const [supplied, fallback, unavailable] = validateData([
      rawRow({ id: 'a', phone: '08031234567', bundle: '500MB' }),
      rawRow({ id: 'b', phone: '08081234567', bundle: '' }),
      rawRow({ id: 'c', phone: '08051234567', bundle: '10GB' }),
    ]);

    expect(supplied?.status).toBe('ok');
    expect(supplied?.planId).toBe('mtn-500-gift');
    expect(supplied?.unitPriceKobo).toBe(40_000);

    expect(fallback?.status).toBe('ok');
    expect(fallback?.bundle).toBe('2GB');
    expect(fallback?.planId).toBe('airtel-2gb');

    expect(unavailable?.status).toBe('error');
    expect(unavailable?.reason).toBe('bundle not available on this network');
  });

  it('warns when the same bundle is already pending for the number', () => {
    const [row] = validateData([rawRow({ phone: '08031234567', bundle: '1GB' })], [
      { recipient: '08031234567', planId: 'mtn-1gb-sme', productName: 'MTN 1GB SME' },
    ]);

    expect(row?.status).toBe('warning');
    expect(row?.reason).toBe('phone already has the same bundle pending');
  });

  it('parses bundle sizes from GB and MB labels', () => {
    expect(parseBundleMb('1GB')).toBe(1024);
    expect(parseBundleMb('1.5 GB')).toBe(1536);
    expect(parseBundleMb('500MB')).toBe(500);
    expect(parseBundleMb('free')).toBeNull();
  });
});

describe('bulk airtime validation and limits', () => {
  it('parses naira amounts with symbols, commas and up to two decimals', () => {
    expect(parseNairaAmount('₦1,250.50')).toBe(1250.5);
    expect(parseNairaAmount('100')).toBe(100);
    expect(parseNairaAmount('10.999')).toBeNull();
    expect(parseNairaAmount('-5')).toBeNull();
    expect(parseNairaAmount('abc')).toBeNull();
  });

  it('uses the supplied amount, else the default, and requires one of them', () => {
    const [supplied, fallback, missing] = validateAirtime([
      rawRow({ id: 'a', phone: '08031234567', amount: '250' }),
      rawRow({ id: 'b', phone: '08081234567', amount: '' }),
      rawRow({ id: 'c', phone: '08051234567', amount: '' }),
    ], 100_00);

    expect(supplied?.status).toBe('ok');
    expect(supplied?.amountKobo).toBe(250_00);
    expect(supplied?.unitPriceKobo).toBe(250_00);

    expect(fallback?.status).toBe('ok');
    expect(fallback?.amountKobo).toBe(100_00);

    expect(missing?.status).toBe('ok');

    const [noDefault] = validateAirtime([rawRow({ amount: '' })], null);
    expect(noDefault?.status).toBe('error');
    expect(noDefault?.reason).toBe('missing amount');
  });

  it('accepts the minimum and maximum airtime amounts', () => {
    const [min] = validateAirtime([rawRow({ amount: String(MIN_AIRTIME_KOBO / 100) })]);
    const [max] = validateAirtime([rawRow({ amount: String(MAX_AIRTIME_KOBO / 100) })]);

    expect(min?.status).toBe('ok');
    expect(min?.amountKobo).toBe(MIN_AIRTIME_KOBO);
    expect(max?.status).toBe('ok');
    expect(max?.amountKobo).toBe(MAX_AIRTIME_KOBO);
  });

  it('rejects amounts below ₦50, above ₦50,000 and non-numeric values', () => {
    const [tooLow, tooHigh, invalid] = validateAirtime([
      rawRow({ id: 'a', phone: '08031234567', amount: '49.99' }),
      rawRow({ id: 'b', phone: '08081234567', amount: '50000.01' }),
      rawRow({ id: 'c', phone: '08051234567', amount: 'ten' }),
    ]);

    for (const row of [tooLow, tooHigh, invalid]) {
      expect(row?.status).toBe('error');
      expect(row?.reason).toBe('invalid amount');
      expect(row?.note).toContain('₦50 and ₦50,000');
    }
  });

  it('rejects a default amount outside the limits', () => {
    const [row] = validateAirtime([rawRow({ amount: '' })], MIN_AIRTIME_KOBO - 1);
    expect(row?.status).toBe('error');
    expect(row?.reason).toBe('invalid amount');
  });

  it('warns when the same airtime amount is already pending for the number', () => {
    const [row] = validateAirtime(
      [rawRow({ phone: '08031234567', amount: '200' })],
      100_00,
      [{ recipient: '08031234567', planId: null, productName: null, amountKobo: 200_00 }],
    );

    expect(row?.status).toBe('warning');
    expect(row?.reason).toBe('phone already has the same amount pending');
  });
});

describe('bulk pricing totals', () => {
  it('totals only ok rows in kobo and ignores warning and error rows', () => {
    const rows = validateData([
      rawRow({ id: 'a', phone: '08031234567', bundle: '500MB' }),
      rawRow({ id: 'b', phone: '08021234567', bundle: '2GB' }),
      rawRow({ id: 'c', phone: '08091234567', bundle: '1GB' }),
    ]);
    const summary = summarizeBulkRows(rows);

    expect(summary.totalRows).toBe(3);
    expect(summary.validCount).toBe(2);
    expect(summary.invalidCount).toBe(1);
    expect(summary.totalKobo).toBe(40_000 + 150_000);
    expect(summary.statusCounts).toEqual({ ok: 2, warning: 0, error: 1 });
    expect(summary.networkStats.MTN).toEqual({ total: 1, ok: 1 });
    expect(summary.networkStats.Airtel).toEqual({ total: 1, ok: 1 });
    expect(summary.networkStats['9mobile']).toEqual({ total: 1, ok: 0 });
  });

  it('excludes pending warnings from the payable total', () => {
    const rows = validateAirtime(
      [rawRow({ id: 'a', phone: '08031234567', amount: '100' }), rawRow({ id: 'b', phone: '08021234567', amount: '200' })],
      100_00,
      [{ recipient: '08031234567', planId: null, productName: null, amountKobo: 100_00 }],
    );
    const summary = summarizeBulkRows(rows);

    expect(summary.statusCounts.warning).toBe(1);
    expect(summary.validCount).toBe(1);
    expect(summary.totalKobo).toBe(200_00);
  });

  it('returns zero totals for an empty list', () => {
    const summary = summarizeBulkRows([] as BulkRow[]);
    expect(summary.totalRows).toBe(0);
    expect(summary.totalKobo).toBe(0);
    expect(summary.invalidCount).toBe(0);
  });
});

describe('bulk idempotency keys', () => {
  it('builds the same key for the same batch and row so a retry cannot charge twice', () => {
    const first = bulkIdempotencyKey('batch-123', 'row-a');
    const retry = bulkIdempotencyKey('batch-123', 'row-a');

    expect(first).toBe('bulk_batch-123_row-a');
    expect(retry).toBe(first);
  });

  it('uses a different key for another row or batch', () => {
    expect(bulkIdempotencyKey('batch-123', 'row-a')).not.toBe(bulkIdempotencyKey('batch-123', 'row-b'));
    expect(bulkIdempotencyKey('batch-123', 'row-a')).not.toBe(bulkIdempotencyKey('batch-456', 'row-a'));
  });

  it('matches the batch-id pattern the API reads back from the key', () => {
    const key = bulkIdempotencyKey('a1b2-c3d4', 'row-9');
    const match = /^bulk_([A-Za-z0-9-]+)_/.exec(key);
    expect(match?.[1]).toBe('a1b2-c3d4');
  });
});
