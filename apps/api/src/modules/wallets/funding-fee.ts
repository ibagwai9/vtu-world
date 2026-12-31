/**
 * Wallet funding fee rule.
 *
 * Every wallet funding attracts a flat fee (ZenVTU revenue).
 * At or above the threshold, the fee is higher and includes a transfer tax
 * (stamp duty / electronic transfer tax) that is collected, not revenue.
 *
 * Defaults (naira, configurable through env):
 *   FUNDING_FEE_FLAT=50            total fee below threshold (all revenue)
 *   FUNDING_FEE_HIGH=100           total fee at/above threshold
 *   FUNDING_FEE_TAX_PART=50        tax part of the HIGH fee (not revenue)
 *   FUNDING_FEE_TAX_THRESHOLD=10000 principal at/above which HIGH applies
 */

export interface FundingFeeRule {
  /** Total fee in kobo below the threshold (all revenue). */
  flatKobo: number;
  /** Total fee in kobo at or above the threshold. */
  highKobo: number;
  /** Tax part in kobo inside the high fee. */
  taxPartKobo: number;
  /** Principal in kobo at or above which the high fee applies. */
  taxThresholdKobo: number;
}

export type FundingChannel = 'checkout' | 'bank_transfer';

export interface FundingFeeBreakdown {
  principalKobo: number;
  /** Full fee charged/collected. */
  feeKobo: number;
  /** ZenVTU revenue part. */
  serviceFeeKobo: number;
  /** Tax part (stamp duty on transfers of the threshold and above). */
  transferTaxKobo: number;
  /** Checkout: principal + fee the customer pays. Bank transfer: principal received. */
  totalToPayKobo: number;
  /** Amount added to the wallet (principal for checkout, principal - fee for bank transfer). */
  walletCreditKobo: number;
}

function envNairaKobo(env: NodeJS.ProcessEnv, key: string, defaultNaira: number): number {
  const raw = env[key];
  if (raw === undefined || raw.trim() === '') return Math.round(defaultNaira * 100);
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return Math.round(defaultNaira * 100);
  return Math.round(value * 100);
}

export function fundingFeeRuleFromEnv(env: NodeJS.ProcessEnv = process.env): FundingFeeRule {
  const flatKobo = envNairaKobo(env, 'FUNDING_FEE_FLAT', 50);
  const highKobo = Math.max(envNairaKobo(env, 'FUNDING_FEE_HIGH', 100), 0);
  const taxPartKobo = Math.min(envNairaKobo(env, 'FUNDING_FEE_TAX_PART', 50), highKobo);
  const taxThresholdKobo = envNairaKobo(env, 'FUNDING_FEE_TAX_THRESHOLD', 10_000);
  return { flatKobo, highKobo, taxPartKobo, taxThresholdKobo };
}

/**
 * Compute the fee split for a funding amount.
 *
 * checkout      — customer pays principal + fee; wallet gets principal only.
 * bank_transfer — sender sends principal; fee is deducted from the credit, so
 *                 the wallet gets principal - fee. The fee is capped at the
 *                 principal so the credit can never be negative.
 */
export function computeFundingFee(
  principalKobo: number,
  rule: FundingFeeRule = fundingFeeRuleFromEnv(),
  channel: FundingChannel = 'checkout',
): FundingFeeBreakdown {
  const principal = Math.max(0, Math.round(principalKobo));
  const isHigh = principal >= rule.taxThresholdKobo;
  const rawFee = isHigh ? rule.highKobo : rule.flatKobo;
  const rawTax = isHigh ? rule.taxPartKobo : 0;

  if (channel === 'bank_transfer') {
    const feeKobo = Math.min(rawFee, principal);
    const transferTaxKobo = Math.min(rawTax, feeKobo);
    const serviceFeeKobo = feeKobo - transferTaxKobo;
    return {
      principalKobo: principal,
      feeKobo,
      serviceFeeKobo,
      transferTaxKobo,
      totalToPayKobo: principal,
      walletCreditKobo: principal - feeKobo,
    };
  }

  const transferTaxKobo = Math.min(rawTax, rawFee);
  const serviceFeeKobo = rawFee - transferTaxKobo;
  return {
    principalKobo: principal,
    feeKobo: rawFee,
    serviceFeeKobo,
    transferTaxKobo,
    totalToPayKobo: principal + rawFee,
    walletCreditKobo: principal,
  };
}
