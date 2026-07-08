/**
 * TransactionDetailView — fetches transaction by ID and renders ReceiptCard
 * Used on /transactions/[id]
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { ReceiptCard } from './receipt-card';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { useTransaction } from '@/lib/hooks/use-transactions';

interface TransactionDetailViewProps {
  transactionId: string;
}

export function TransactionDetailView({ transactionId }: TransactionDetailViewProps) {
  const { data: tx, isLoading, isError } = useTransaction(transactionId);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <Spinner size="md" className="text-[var(--color-primary)]" />
        <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Loading transaction…
        </p>
      </div>
    );
  }

  if (isError || !tx) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
        <p className="text-[var(--font-size-base)] font-medium text-[var(--color-text-sub)]">
          Transaction not found
        </p>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/transactions">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to transactions
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Back nav */}
      <Link
        href="/transactions"
        className="flex items-center gap-1.5 text-[var(--font-size-sm)] text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors w-fit"
        aria-label="Back to transactions"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Transactions
      </Link>

      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">
        Transaction Details
      </h1>

      <ReceiptCard tx={tx} />

      {/* Events timeline */}
      {tx.events && tx.events.length > 0 && (
        <section aria-labelledby="timeline-heading">
          <h2
            id="timeline-heading"
            className="text-[var(--font-size-sm)] font-semibold text-[var(--color-text-sub)] mb-3"
          >
            Status Timeline
          </h2>
          <ol className="relative ml-3 border-l border-[var(--color-border)]">
            {tx.events.map((event, i) => (
              <li key={i} className="ml-4 pb-4 last:pb-0">
                <span
                  className="absolute -left-1.5 h-3 w-3 rounded-full bg-[var(--color-primary)]"
                  aria-hidden="true"
                />
                <p className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                  {event.toStatus.replace(/_/g, ' ')}
                </p>
                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                  {new Date(event.createdAt).toLocaleString('en-NG', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
