/**
 * FundWalletModal — bottom sheet on mobile, centered dialog on desktop.
 * Paystack card/bank payment is the main funding path. A dedicated bank
 * transfer account (Paystack DVA, Monnify fallback) is shown below it.
 */

'use client';

import * as React from 'react';
import { Check, Copy, CreditCard, Landmark, RefreshCw } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useFundWallet, useFundingFeeRule, useVirtualAccount, walletKeys } from '@/lib/hooks/use-wallet';
import { computeFundingFeePreview } from '@/lib/funding-fee';
import { formatNaira } from '@/lib/utils';
import { safeUuid } from '@/lib/uuid';
import { useQueryClient } from '@tanstack/react-query';

interface FundWalletModalProps {
  open: boolean;
  onClose: () => void;
}

export function FundWalletModal({ open, onClose }: FundWalletModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [amountNaira, setAmountNaira] = React.useState('');
  const fundMutation = useFundWallet();
  const { data: feeRule } = useFundingFeeRule(open);

  const principalKobo = React.useMemo(() => {
    const naira = Number(amountNaira);
    return Number.isFinite(naira) && naira > 0 ? Math.round(naira * 100) : 0;
  }, [amountNaira]);
  const checkoutFee = React.useMemo(
    () => (feeRule && principalKobo > 0 ? computeFundingFeePreview(principalKobo, feeRule, 'checkout') : null),
    [feeRule, principalKobo],
  );
  const transferFee = React.useMemo(
    () => (feeRule && principalKobo > 0 ? computeFundingFeePreview(principalKobo, feeRule, 'bank_transfer') : null),
    [feeRule, principalKobo],
  );

  const {
    data: virtualAccount,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useVirtualAccount(open);

  React.useEffect(() => {
    if (open) {
      setCopiedKey(null);
      setAmountNaira('');
      fundMutation.reset();
      void queryClient.invalidateQueries({ queryKey: walletKeys.balance() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, queryClient]);

  async function payWithPaystack() {
    const naira = Number(amountNaira);
    if (!Number.isFinite(naira) || naira < 500 || naira > 500000) {
      toast({
        title: 'Enter an amount from ₦500 to ₦500,000',
        variant: 'danger',
      });
      return;
    }
    try {
      const result = await fundMutation.mutateAsync({
        amountKobo: Math.round(naira * 100),
        idempotencyKey: safeUuid(),
      });
      window.location.href = result.paymentUrl;
    } catch (err) {
      toast({
        title: 'Could not start payment',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'danger',
      });
    }
  }

  async function copyAccount(accountNumber: string, key: string) {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedKey(key);
      toast({ title: 'Account number copied', variant: 'success' });
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 2000);
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Long-press the account number to copy it manually.',
        variant: 'danger',
      });
    }
  }

  async function refreshBalance() {
    await Promise.all([
      refetch(),
      queryClient.invalidateQueries({ queryKey: walletKeys.balance() }),
    ]);
    toast({ title: 'Balance refreshed', variant: 'success' });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Fund Wallet</DialogTitle>
          <DialogDescription>
            Pay with card or bank through Paystack. Your wallet is credited automatically after payment.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 mt-2">
          {/* Paystack card/bank payment — primary funding path */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)] text-[var(--color-primary)]">
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                  Pay with card or bank
                </p>
                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                  Secured by Paystack. Minimum ₦500.
                </p>
              </div>
            </div>

            <Input
              label="Amount (₦)"
              type="number"
              inputMode="numeric"
              min={500}
              max={500000}
              placeholder="500"
              value={amountNaira}
              onChange={(event) => setAmountNaira(event.target.value)}
            />

            {checkoutFee && (
              <div
                className="flex flex-col gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3"
                aria-label="Funding fee breakdown"
              >
                <div className="flex justify-between gap-3 text-[var(--font-size-sm)]">
                  <span className="text-[var(--color-muted)]">Amount to wallet</span>
                  <span className="font-medium text-[var(--color-text)]">
                    {formatNaira(checkoutFee.principalKobo)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-[var(--font-size-sm)]">
                  <span className="text-[var(--color-muted)]">Service fee</span>
                  <span className="font-medium text-[var(--color-text)]">
                    {formatNaira(checkoutFee.serviceFeeKobo)}
                  </span>
                </div>
                {checkoutFee.transferTaxKobo > 0 && (
                  <div className="flex justify-between gap-3 text-[var(--font-size-sm)]">
                    <span className="text-[var(--color-muted)]">Transfer tax (stamp duty)</span>
                    <span className="font-medium text-[var(--color-text)]">
                      {formatNaira(checkoutFee.transferTaxKobo)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-3 border-t border-[var(--color-border)] pt-1.5 text-[var(--font-size-sm)]">
                  <span className="font-semibold text-[var(--color-text)]">Total to pay</span>
                  <span className="font-bold text-[var(--color-text)]">
                    {formatNaira(checkoutFee.totalToPayKobo)}
                  </span>
                </div>
              </div>
            )}

            <Button
              type="button"
              size="lg"
              className="w-full"
              loading={fundMutation.isPending}
              onClick={() => void payWithPaystack()}
            >
              {checkoutFee
                ? `Continue to payment — ${formatNaira(checkoutFee.totalToPayKobo)}`
                : 'Continue to payment'}
            </Button>
          </div>

          {/* Dedicated bank transfer account — secondary option */}
          <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)] text-[var(--color-primary)]">
                <Landmark className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                  Or transfer to your dedicated account
                </p>
                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                  Bank transfer in NGN. Credited automatically.
                </p>
              </div>
            </div>

            {isLoading && (
              <div className="flex items-center gap-3 py-2">
                <Spinner className="text-[var(--color-primary)]" />
                <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
                  Preparing your dedicated account…
                </p>
              </div>
            )}

            {isError && !isLoading && (
              <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3">
                <p className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                  Bank transfer account is not available right now
                </p>
                <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
                  Use card or bank payment above, or try again later.
                  {error instanceof Error && !/not configured/i.test(error.message) ? ` (${error.message})` : ''}
                </p>
                <Button type="button" variant="secondary" size="sm" onClick={() => void refetch()}>
                  Try again
                </Button>
              </div>
            )}

            {virtualAccount && (
              <>
                {virtualAccount.accounts.length > 1 && (
                  <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
                    You can transfer to any of your accounts below.
                  </p>
                )}

                <div className="flex flex-col gap-3">
                  {virtualAccount.accounts.map((account, index) => {
                    const key = `${account.bankCode}-${account.accountNumber}`;
                    const copied = copiedKey === key;
                    return (
                      <div
                        key={key}
                        className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                              {account.bankName}
                            </p>
                            <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                              Dedicated virtual account
                            </p>
                          </div>
                          {index === 0 && virtualAccount.accounts.length > 1 && (
                            <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)] px-2 py-0.5 text-[var(--font-size-xs)] font-medium text-[var(--color-primary)]">
                              Primary
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">Account number</p>
                            <p className="font-mono text-[var(--font-size-xl)] font-bold tracking-wide text-[var(--color-text)]">
                              {account.accountNumber}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void copyAccount(account.accountNumber, key)}
                            aria-label={`Copy ${account.bankName} account number`}
                          >
                            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                            {copied ? 'Copied' : 'Copy'}
                          </Button>
                        </div>

                        <div>
                          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">Account name</p>
                          <p className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                            {account.accountName}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3">
                  <p className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                    Transfer fee
                  </p>
                  {transferFee ? (
                    <>
                      <div className="flex justify-between gap-3 text-[var(--font-size-sm)]">
                        <span className="text-[var(--color-muted)]">You send</span>
                        <span className="font-medium text-[var(--color-text)]">
                          {formatNaira(transferFee.principalKobo)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3 text-[var(--font-size-sm)]">
                        <span className="text-[var(--color-muted)]">Service fee (deducted)</span>
                        <span className="font-medium text-[var(--color-text)]">
                          -{formatNaira(transferFee.serviceFeeKobo)}
                        </span>
                      </div>
                      {transferFee.transferTaxKobo > 0 && (
                        <div className="flex justify-between gap-3 text-[var(--font-size-sm)]">
                          <span className="text-[var(--color-muted)]">Transfer tax (deducted)</span>
                          <span className="font-medium text-[var(--color-text)]">
                            -{formatNaira(transferFee.transferTaxKobo)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between gap-3 border-t border-[var(--color-border)] pt-1.5 text-[var(--font-size-sm)]">
                        <span className="font-semibold text-[var(--color-text)]">Wallet gets</span>
                        <span className="font-bold text-[var(--color-text)]">
                          {formatNaira(transferFee.walletCreditKobo)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                      {feeRule
                        ? `A fee of ${formatNaira(feeRule.flatKobo)} applies to every transfer. From ${formatNaira(feeRule.taxThresholdKobo)} the fee is ${formatNaira(feeRule.highKobo)} (includes ${formatNaira(feeRule.taxPartKobo)} transfer tax). The fee is taken from the amount you send. Enter an amount above to see your exact credit.`
                        : 'A service fee applies to every transfer and is taken from the amount you send.'}
                    </p>
                  )}
                </div>

                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                  Send only NGN bank transfers. Funding reflects automatically once the bank confirms the payment.
                </p>
              </>
            )}
          </div>

          <div className="flex gap-3 mt-1">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="flex-1"
              loading={isFetching}
              onClick={() => void refreshBalance()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button type="button" size="lg" className="flex-1" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
