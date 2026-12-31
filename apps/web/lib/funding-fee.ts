import type { FundingFeeRule } from '@vtu/shared-types';

export type FundingChannel = 'checkout' | 'bank_transfer';

export interface FundingFeePreview {
  principalKobo: number;
  feeKobo: number;
  serviceFeeKobo: number;
  transferTaxKobo: number;
  totalToPayKobo: number;
  walletCreditKobo: number;
}

/**
 * Preview the funding fee using the rule returned by the API
 * (GET /wallet/funding-fee). Same formula as the server:
 *   below threshold      → flat fee, all ZenVTU revenue
 *   at/above threshold   → high fee = tax part (stamp duty) + rest revenue
 * Checkout: customer pays principal + fee, wallet gets principal.
 * Bank transfer: sender sends principal, fee is deducted from the credit.
 */
export function computeFundingFeePreview(
  principalKobo: number,
  rule: FundingFeeRule,
  channel: FundingChannel = 'checkout',
): FundingFeePreview {
  const principal = Math.max(0, Math.round(principalKobo));
  const isHigh = principal >= rule.taxThresholdKobo;
  const rawFee = isHigh ? rule.highKobo : rule.flatKobo;
  const rawTax = isHigh ? rule.taxPartKobo : 0;

  if (channel === 'bank_transfer') {
    const feeKobo = Math.min(rawFee, principal);
    const transferTaxKobo = Math.min(rawTax, feeKobo);
    return {
      principalKobo: principal,
      feeKobo,
      serviceFeeKobo: feeKobo - transferTaxKobo,
      transferTaxKobo,
      totalToPayKobo: principal,
      walletCreditKobo: principal - feeKobo,
    };
  }

  const transferTaxKobo = Math.min(rawTax, rawFee);
  return {
    principalKobo: principal,
    feeKobo: rawFee,
    serviceFeeKobo: rawFee - transferTaxKobo,
    transferTaxKobo,
    totalToPayKobo: principal + rawFee,
    walletCreditKobo: principal,
  };
}
