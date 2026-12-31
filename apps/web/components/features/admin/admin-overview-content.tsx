/**
 * AdminOverviewContent — platform overview dashboard (read-only)
 * xs: stacked stat cards + card list
 * lg+: 4-col stat grid + table
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Users, ArrowLeftRight, Wallet, Receipt, Plug, TrendingUp, AlertTriangle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { formatNaira } from '@/lib/utils';
import type { AdminOverviewDto, TransactionStatus } from '@vtu/shared-types';

function useOverview() {
  return useQuery<AdminOverviewDto, Error>({
    queryKey: ['admin', 'overview'],
    queryFn: async () => {
      const res = await apiClient.get<AdminOverviewDto>('/admin/overview');
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load overview');
      return res.data;
    },
    staleTime: 30_000,
  });
}

function statusVariant(status: TransactionStatus) {
  if (status === 'COMPLETED') return 'success' as const;
  if (status === 'PROVIDER_FAILED' || status === 'REFUNDED') return 'danger' as const;
  if (status === 'RECONCILING' || status === 'TIMEOUT') return 'warning' as const;
  return 'muted' as const;
}

function StatCard({
  label, value, hint, icon: Icon, href,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  href?: string;
}) {
  const body = (
    <Card className="h-full">
      <CardContent className="flex items-start gap-3 pt-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)]">
          <Icon className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">{label}</p>
          <p className="font-display text-[var(--font-size-xl)] font-bold text-[var(--color-text)] truncate">
            {value}
          </p>
          {hint && (
            <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">{hint}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

export function AdminOverviewContent() {
  const { data, isLoading, isError } = useOverview();

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="md" className="text-[var(--color-primary)]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Failed to load overview
      </p>
    );
  }

  const recent = data.recentTransactions ?? [];

  return (
    <div className="flex flex-col gap-5">
      {/* Primary stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total users"
          value={String(data.users.total)}
          hint={`${data.users.active} active · ${data.users.suspended} suspended`}
          icon={Users}
          href="/admin/users"
        />
        <StatCard
          label="New users (7 days)"
          value={String(data.users.newLast7Days)}
          icon={TrendingUp}
        />
        <StatCard
          label="Transactions"
          value={String(data.transactions.total)}
          hint={`${data.transactions.completed} completed · ${data.transactions.failed} failed`}
          icon={ArrowLeftRight}
          href="/admin/transactions"
        />
        <StatCard
          label="Completed volume"
          value={formatNaira(data.transactions.volumeKobo)}
          hint={`Today: ${formatNaira(data.transactions.todayVolumeKobo)} (${data.transactions.todayCount} txns)`}
          icon={Receipt}
        />
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Wallet balances (all users)"
          value={formatNaira(data.wallets.totalBalanceKobo)}
          icon={Wallet}
        />
        <StatCard
          label="Funding fees collected"
          value={formatNaira(data.fundingFees.totalKobo)}
          hint={`Revenue ${formatNaira(data.fundingFees.revenueKobo)} · Tax ${formatNaira(data.fundingFees.taxKobo)}`}
          icon={Wallet}
          href="/admin/funding-fees"
        />
        <StatCard
          label="Providers"
          value={`${data.providers.active} / ${data.providers.total} active`}
          icon={Plug}
          href="/admin/providers"
        />
      </div>

      {/* Recent transactions */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recent transactions</CardTitle>
          <Link
            href="/admin/transactions"
            className="text-[var(--font-size-xs)] font-medium text-[var(--color-primary)] hover:underline"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="py-6 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
              No transactions yet
            </p>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left" aria-label="Recent transactions">
                  <thead>
                    <tr>
                      {['Service', 'Amount', 'Status', 'Recipient', 'Date'].map((h) => (
                        <th
                          key={h}
                          className="py-2 pr-4 text-[var(--font-size-xs)] font-semibold text-[var(--color-muted)] uppercase tracking-wide"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((tx) => (
                      <tr key={tx.id} className="border-t border-[var(--color-border)]">
                        <td className="py-2 pr-4 text-[var(--font-size-sm)] text-[var(--color-text)] capitalize">
                          {tx.serviceType}
                        </td>
                        <td className="py-2 pr-4 text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                          {formatNaira(tx.amountKobo)}
                        </td>
                        <td className="py-2 pr-4">
                          <Badge variant={statusVariant(tx.status)}>
                            {tx.status.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="py-2 pr-4 text-[var(--font-size-sm)] text-[var(--color-muted)]">
                          {tx.recipient}
                        </td>
                        <td className="py-2 text-[var(--font-size-xs)] text-[var(--color-muted)] whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleString('en-NG', { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="lg:hidden flex flex-col" role="list">
                {recent.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-start justify-between gap-3 py-3 border-b border-[var(--color-border)] last:border-0"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--font-size-sm)] font-semibold capitalize text-[var(--color-text)]">
                          {tx.serviceType}
                        </span>
                        <Badge variant={statusVariant(tx.status)} className="text-[10px]">
                          {tx.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <span className="text-[var(--font-size-xs)] text-[var(--color-muted)] truncate">
                        {tx.recipient}
                      </span>
                      <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                        {new Date(tx.createdAt).toLocaleDateString('en-NG')}
                      </span>
                    </div>
                    <span className="shrink-0 text-[var(--font-size-sm)] font-semibold text-[var(--color-text)]">
                      {formatNaira(tx.amountKobo)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {data.users.suspended > 0 && (
        <div className="flex items-center gap-2 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-[var(--color-warning)]" aria-hidden="true" />
          <span className="text-[var(--font-size-sm)] text-[var(--color-text-sub)]">
            {data.users.suspended} user{data.users.suspended !== 1 ? 's are' : ' is'} suspended.
          </span>
          <Link
            href="/admin/users"
            className="text-[var(--font-size-sm)] font-medium text-[var(--color-primary)] hover:underline"
          >
            View users
          </Link>
        </div>
      )}
    </div>
  );
}
