import { computeFundingFee, fundingFeeRuleFromEnv } from './funding-fee';

describe('funding fee rule', () => {
  const rule = { flatKobo: 5_000, highKobo: 10_000, taxPartKobo: 5_000, taxThresholdKobo: 1_000_000 };

  it('uses default env values when nothing is configured', () => {
    expect(fundingFeeRuleFromEnv({})).toEqual(rule);
  });

  it('reads the rule from env vars (naira → kobo)', () => {
    expect(
      fundingFeeRuleFromEnv({
        FUNDING_FEE_FLAT: '75',
        FUNDING_FEE_HIGH: '150',
        FUNDING_FEE_TAX_PART: '60',
        FUNDING_FEE_TAX_THRESHOLD: '20000',
      }),
    ).toEqual({
      flatKobo: 7_500,
      highKobo: 15_000,
      taxPartKobo: 6_000,
      taxThresholdKobo: 2_000_000,
    });
  });

  it('charges ₦50 flat (all revenue) below ₦10,000', () => {
    const fee = computeFundingFee(500_000, rule, 'checkout');
    expect(fee).toEqual({
      principalKobo: 500_000,
      feeKobo: 5_000,
      serviceFeeKobo: 5_000,
      transferTaxKobo: 0,
      totalToPayKobo: 505_000,
      walletCreditKobo: 500_000,
    });
  });

  it('charges ₦100 (₦50 tax + ₦50 revenue) at exactly ₦10,000', () => {
    const fee = computeFundingFee(1_000_000, rule, 'checkout');
    expect(fee.feeKobo).toBe(10_000);
    expect(fee.transferTaxKobo).toBe(5_000);
    expect(fee.serviceFeeKobo).toBe(5_000);
    expect(fee.totalToPayKobo).toBe(1_010_000);
    expect(fee.walletCreditKobo).toBe(1_000_000);
  });

  it('charges ₦100 (₦50 tax + ₦50 revenue) at ₦15,000', () => {
    const fee = computeFundingFee(1_500_000, rule, 'checkout');
    expect(fee.feeKobo).toBe(10_000);
    expect(fee.transferTaxKobo).toBe(5_000);
    expect(fee.serviceFeeKobo).toBe(5_000);
    expect(fee.totalToPayKobo).toBe(1_510_000);
    expect(fee.walletCreditKobo).toBe(1_500_000);
  });

  it('bank transfer deducts the fee from the wallet credit', () => {
    const fee = computeFundingFee(500_000, rule, 'bank_transfer');
    expect(fee.feeKobo).toBe(5_000);
    expect(fee.walletCreditKobo).toBe(495_000);
    expect(fee.totalToPayKobo).toBe(500_000);
  });

  it('bank transfer at ₦15,000 deducts ₦100 split into tax and revenue', () => {
    const fee = computeFundingFee(1_500_000, rule, 'bank_transfer');
    expect(fee.feeKobo).toBe(10_000);
    expect(fee.transferTaxKobo).toBe(5_000);
    expect(fee.serviceFeeKobo).toBe(5_000);
    expect(fee.walletCreditKobo).toBe(1_490_000);
  });

  it('never lets the fee make the bank transfer credit negative', () => {
    const fee = computeFundingFee(3_000, rule, 'bank_transfer');
    expect(fee.feeKobo).toBe(3_000);
    expect(fee.walletCreditKobo).toBe(0);
  });
});
