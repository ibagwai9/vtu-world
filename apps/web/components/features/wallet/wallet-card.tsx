/**
 * WalletCard — displays wallet balance with fund action
 * xs: full-width card with balance hidden toggle
 * lg+: same, wider padding
 */

'use client';

import * as React from 'react';
import { Eye, EyeOff, Plus, RefreshCw } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { FundWalletModal } from './fund-wallet-modal';
import { useWallet } from '@/lib/hooks/use-wallet';
import { formatNaira } from '@/lib/utils';

export function WalletCard() {
  const { data: wallet, isLoading, isError, refetch } = useWallet();
  const [balanceVisible, setBalanceVisible] = React.useState(true);
  const [fundOpen, setFundOpen] = React.useState(false);

  return (
    <>
      <Card
        variant="elevated"
        className={[
          'relative overflow-hidden w-full',
          // Gradient background — uses CSS vars
          'bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-secondary)]',
          'border-transparent text-[var(--color-text-on-primary)]',
        ].join(' ')}
      >
        {/* Decorative circle */}
        <span
          aria-hidden="true"
          className="absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/5"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-14 -left-6 h-44 w-44 rounded-full bg-white/5"
        />

        <CardContent className="relative z-10 flex flex-col gap-4 pt-5">
          {/* Header row */}
          <div className="flex items-center justify-between">
            <span className="text-[var(--font-size-sm)] font-medium opacity-80">
              Wallet Balance
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label={balanceVisible ? 'Hide balance' : 'Show balance'}
                onClick={() => setBalanceVisible((v) => !v)}
                className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
              >
                {balanceVisible
                  ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                  : <Eye className="h-4 w-4" aria-hidden="true" />
                }
              </button>
              <button
                type="button"
                aria-label="Refresh balance"
                onClick={() => void refetch()}
                className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
              >
                <RefreshCw
                  className={['h-4 w-4', isLoading ? 'animate-spin' : ''].join(' ')}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Balance */}
          <div className="min-h-[2.5rem] flex items-center">
            {isLoading ? (
              <Spinner size="sm" className="text-white/70" />
            ) : isError ? (
              <span className="text-[var(--font-size-sm)] opacity-70">
                Failed to load balance
              </span>
            ) : (
              <p
                className="font-display text-[var(--font-size-3xl)] font-bold tracking-tight"
                aria-label={
                  wallet
                    ? `Wallet balance: ${formatNaira(wallet.balanceKobo)}`
                    : 'Balance unavailable'
                }
              >
                {balanceVisible
                  ? wallet
                    ? formatNaira(wallet.balanceKobo)
                    : '—'
                  : '₦ •••••••'}
              </p>
            )}
          </div>

          {/* Fund button */}
          <Button
            variant="accent"
            size="sm"
            className="self-start mt-1"
            onClick={() => setFundOpen(true)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Fund wallet
          </Button>
        </CardContent>
      </Card>

      <FundWalletModal open={fundOpen} onClose={() => setFundOpen(false)} />
    </>
  );
}
