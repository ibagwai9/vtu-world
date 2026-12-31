/**
 * AdminTransactionsContent — all-users transaction list for admin
 */

'use client';

import * as React from 'react';
import { Search } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { formatNaira, cn } from '@/lib/utils';
import type { TransactionSummary, TransactionStatus, PaginatedDto } from '@vtu/shared-types';

// ── Status badge ──────────────────────────────────────────────────────────────

function statusVariant(status: TransactionStatus) {
  if (status === 'COMPLETED') return 'success' as const;
  if (status === 'PROVIDER_FAILED' || status === 'REFUNDED') return 'danger' as const;
  if (status === 'RECONCILING' || status === 'TIMEOUT') return 'warning' as const;
  return 'muted' as const;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

function useAdminTransactions(search: string, serviceType: string) {
  return useQuery<TransactionSummary[], Error>({
    queryKey: ['admin', 'transactions', search, serviceType],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (serviceType) params.set('serviceType', serviceType);
      params.set('limit', '50');
      const res = await apiClient.get<PaginatedDto<TransactionSummary>>(`/admin/transactions?${params.toString()}`);
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load transactions');
      return Array.isArray(res.data) ? res.data : res.data.items;
    },
    staleTime: 30_000,
  });
}

// ── Row ───────────────────────────────────────────────────────────────────────

function TxRow({ tx }: { tx: TransactionSummary }) {
  return (
    <tr className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-2)] transition-colors">
      <td className="py-3 px-4 text-[var(--font-size-xs)] text-[var(--color-muted)] font-mono">
        {tx.id.slice(0, 8)}…
      </td>
      <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-text)] capitalize">
        {tx.serviceType}
      </td>
      <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-text)] font-medium">
        {formatNaira(tx.amountKobo)}
      </td>
      <td className="py-3 px-4">
        <Badge variant={statusVariant(tx.status)}>{tx.status.replace(/_/g, ' ')}</Badge>
      </td>
      <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-muted)]">
        {tx.recipient}
      </td>
      <td className="py-3 px-4 text-[var(--font-size-xs)] text-[var(--color-muted)] whitespace-nowrap">
        {new Date(tx.createdAt).toLocaleString('en-NG', { dateStyle: 'short', timeStyle: 'short' })}
      </td>
    </tr>
  );
}

// ── Mobile card ───────────────────────────────────────────────────────────────

function TxCard({ tx }: { tx: TransactionSummary }) {
  return (
    <div className="py-4 border-b border-[var(--color-border)] last:border-0 flex items-start gap-3">
      <div className="flex flex-1 flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[var(--font-size-sm)] font-semibold capitalize text-[var(--color-text)]">
            {tx.serviceType}
          </span>
          <Badge variant={statusVariant(tx.status)} className="text-[10px]">
            {tx.status.replace(/_/g, ' ')}
          </Badge>
        </div>
        <span className="text-[var(--font-size-xs)] text-[var(--color-muted)] truncate">
          {tx.recipient} · {tx.id.slice(0, 8)}…
        </span>
        <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
          {new Date(tx.createdAt).toLocaleDateString('en-NG')}
        </span>
      </div>
      <span className="shrink-0 font-semibold text-[var(--font-size-sm)] text-[var(--color-text)]">
        {formatNaira(tx.amountKobo)}
      </span>
    </div>
  );
}

const SERVICE_TYPES = ['', 'airtime', 'data', 'cable', 'electricity', 'education'] as const;

// ── Main ──────────────────────────────────────────────────────────────────────

export function AdminTransactionsContent() {
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [serviceType, setServiceType] = React.useState('');

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const { data: txns, isLoading, isError } = useAdminTransactions(debouncedSearch, serviceType);

  return (
    <div className="flex flex-col gap-5">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="max-w-sm flex-1">
          <Input
            type="search"
            placeholder="Search by recipient or ID…"
            startAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            aria-label="Search transactions"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {SERVICE_TYPES.map((s) => (
            <button
              key={s || 'all'}
              onClick={() => setServiceType(s)}
              className={cn(
                'shrink-0 rounded-[var(--radius-full)] px-3 py-1.5',
                'text-[var(--font-size-xs)] font-medium whitespace-nowrap capitalize',
                'transition-colors',
                serviceType === s
                  ? 'bg-[var(--color-primary)] text-[var(--color-text-on-primary)]'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-sub)] hover:bg-[var(--color-border)]'
              )}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="flex justify-center py-10">
          <Spinner size="md" className="text-[var(--color-primary)]" />
        </div>
      )}

      {isError && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Failed to load transactions
        </p>
      )}

      {!isLoading && !isError && (!txns || txns.length === 0) && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          No transactions found
        </p>
      )}

      {txns && txns.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)]">
            <table className="w-full text-left" aria-label="Admin transactions table">
              <thead className="bg-[var(--color-surface-2)]">
                <tr>
                  {['ID', 'Service', 'Amount', 'Status', 'Recipient', 'Date'].map((h) => (
                    <th key={h} className="py-3 px-4 text-[var(--font-size-xs)] font-semibold text-[var(--color-muted)] uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-[var(--color-surface)]">
                {txns.map((tx) => <TxRow key={tx.id} tx={tx} />)}
              </tbody>
            </table>
          </div>

          {/* Mobile */}
          <ul className="lg:hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4" role="list">
            {txns.map((tx) => <li key={tx.id}><TxCard tx={tx} /></li>)}
          </ul>

          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
            {txns.length} transaction{txns.length !== 1 ? 's' : ''} shown
          </p>
        </>
      )}
    </div>
  );
}
