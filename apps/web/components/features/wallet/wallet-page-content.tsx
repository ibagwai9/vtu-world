/**
 * WalletPageContent — wallet balance card + ledger history list
 * xs: stacked full-width
 * lg+: same, wider padding handled by parent
 */

'use client';

import * as React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';

import { WalletCard } from './wallet-card';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import { formatNaira } from '@/lib/utils';
import type { LedgerEntryDto, LedgerDirection } from '@vtu/shared-types';

// ── Ledger hook ───────────────────────────────────────────────────────────────

function useLedger() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery<LedgerEntryDto[], Error>({
    queryKey: ['wallet', 'ledger'],
    queryFn: async () => {
      const res = await apiClient.get<{ items: LedgerEntryDto[]; nextCursor: string | null }>(
        '/wallet/ledger?limit=30',
      );
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load ledger');
      }
      return res.data.items ?? [];
    },
    enabled: isAuthenticated,
    staleTime: 30_000,
  });
}

// ── Direction badge ───────────────────────────────────────────────────────────

function DirectionBadge({ direction }: { direction: LedgerDirection }) {
  if (direction === 'CREDIT') {
    return (
      <span
        aria-label="Credit"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)]"
      >
        <ArrowDownLeft className="h-4 w-4 text-[var(--color-success)]" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      aria-label="Debit"
      className="flex h-8 w-8 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)]"
    >
      <ArrowUpRight className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
    </span>
  );
}

// ── Ledger row ────────────────────────────────────────────────────────────────

const REASON_LABELS: Record<string, string> = {
  funding_service_fee: 'Funding service fee',
  funding_transfer_tax: 'Transfer tax (stamp duty)',
};

function LedgerRow({ entry }: { entry: LedgerEntryDto }) {
  const isCredit = entry.direction === 'CREDIT';
  const isFee = entry.feeCategory !== undefined;
  const label =
    REASON_LABELS[entry.reason] ??
    entry.reason.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const dateText = new Date(entry.createdAt).toLocaleString('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="flex items-center gap-3 py-3.5 border-b border-[var(--color-border)] last:border-0">
      <DirectionBadge direction={entry.direction} />

      <div className="flex flex-1 flex-col min-w-0">
        <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)] truncate">
          {label}
        </span>
        <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
          {isFee ? `Deducted from bank transfer · ${dateText}` : dateText}
        </span>
      </div>

      <div className="flex flex-col items-end gap-0.5">
        <span
          className={[
            'font-semibold text-[var(--font-size-sm)]',
            isCredit ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]',
          ].join(' ')}
        >
          {isCredit ? '+' : '-'}{formatNaira(entry.amountKobo)}
        </span>
        {entry.balanceAfterKobo !== null && (
          <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
            Bal: {formatNaira(entry.balanceAfterKobo)}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function WalletPageContent() {
  const { data: entries, isLoading, isError } = useLedger();

  return (
    <div className="flex flex-col gap-6">
      {/* Balance card */}
      <WalletCard />

      {/* Ledger history */}
      <section aria-labelledby="ledger-heading">
        <div className="flex items-center justify-between mb-3">
          <h2
            id="ledger-heading"
            className="text-[var(--font-size-base)] font-semibold text-[var(--color-text)]"
          >
            Transaction History
          </h2>
          {entries && entries.length > 0 && (
            <Badge variant="muted">{entries.length} entries</Badge>
          )}
        </div>

        {isLoading && (
          <div className="flex justify-center py-10">
            <Spinner size="md" className="text-[var(--color-primary)]" />
          </div>
        )}

        {isError && (
          <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
            Failed to load history
          </p>
        )}

        {!isLoading && !isError && (!entries || entries.length === 0) && (
          <div className="flex flex-col items-center gap-2 py-12">
            <p className="text-[var(--font-size-base)] font-medium text-[var(--color-text-sub)]">
              No transactions yet
            </p>
            <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
              Fund your wallet to get started
            </p>
          </div>
        )}

        {entries && entries.length > 0 && (
          <ul
            role="list"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4"
          >
            {entries.map((entry) => (
              <li key={entry.id}>
                <LedgerRow entry={entry} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
