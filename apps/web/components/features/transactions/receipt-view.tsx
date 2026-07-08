/**
 * ReceiptView — print-friendly receipt sub-page wrapper
 * Used on /transactions/[id]/receipt
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';

import { ReceiptCard } from './receipt-card';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { useTransaction } from '@/lib/hooks/use-transactions';

interface ReceiptViewProps {
  transactionId: string;
}

export function ReceiptView({ transactionId }: ReceiptViewProps) {
  const { data: tx, isLoading, isError } = useTransaction(transactionId);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <Spinner size="md" className="text-[var(--color-primary)]" />
        <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Loading receipt…
        </p>
      </div>
    );
  }

  if (isError || !tx) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
        <p className="text-[var(--font-size-base)] font-medium text-[var(--color-text-sub)]">
          Receipt not found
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
        href={`/transactions/${transactionId}`}
        className="flex items-center gap-1.5 text-[var(--font-size-sm)] text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors w-fit"
        aria-label="Back to transaction"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back
      </Link>

      <div className="flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Receipt</h1>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => window.print()}
          aria-label="Print receipt"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print
        </Button>
      </div>

      <ReceiptCard tx={tx} />
    </div>
  );
}
