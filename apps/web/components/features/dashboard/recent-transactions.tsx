/**
 * RecentTransactions — shows last 5 transactions on the dashboard
 * Skeleton loading state, empty state, links to full list
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { SpinnerOverlay } from '@/components/ui/spinner';
import { useTransactions } from '@/lib/hooks/use-transactions';
import { TransactionRow } from '@/components/features/transactions/transaction-row';

export function RecentTransactions() {
  const { data, isLoading, isError } = useTransactions();

  const items = data?.pages.flatMap((p) => p.items).slice(0, 5) ?? [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-[var(--font-size-base)]">Recent Transactions</CardTitle>
          <Link
            href="/transactions"
            className="flex items-center gap-1 text-[var(--font-size-sm)] text-[var(--color-primary)] hover:underline"
            aria-label="View all transactions"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="pt-0 pb-2">
        {isLoading && <SpinnerOverlay label="Loading transactions…" />}

        {isError && (
          <p className="py-6 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
            Failed to load transactions
          </p>
        )}

        {!isLoading && !isError && items.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-8">
            <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
              No transactions yet
            </p>
            <Link href="/dashboard/airtime" className="text-[var(--font-size-sm)] text-[var(--color-primary)] hover:underline">
              Buy airtime to get started
            </Link>
          </div>
        )}

        {items.length > 0 && (
          <ul className="divide-y divide-[var(--color-border)]" role="list">
            {items.map((tx) => (
              <li key={tx.id}>
                <TransactionRow tx={tx} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
