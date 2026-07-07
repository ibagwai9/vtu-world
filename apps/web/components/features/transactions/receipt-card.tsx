/**
 * ReceiptCard — styled receipt for a completed transaction
 * Used on the transaction detail page
 */

'use client';

import * as React from 'react';
import { CheckCircle2, XCircle, Clock, Download } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatNaira, relativeTime } from '@/lib/utils';
import type { TransactionDetail, TransactionStatus } from '@vtu/shared-types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function statusIcon(status: TransactionStatus) {
  if (status === 'COMPLETED' || status === 'PROVIDER_SUCCESS') {
    return <CheckCircle2 className="h-12 w-12 text-[var(--color-success)]" aria-hidden="true" />;
  }
  if (status === 'PROVIDER_FAILED') {
    return <XCircle className="h-12 w-12 text-[var(--color-danger)]" aria-hidden="true" />;
  }
  return <Clock className="h-12 w-12 text-[var(--color-warning)]" aria-hidden="true" />;
}

function statusLabel(status: TransactionStatus): string {
  const map: Record<TransactionStatus, string> = {
    INITIATED:        'Pending',
    WALLET_DEBITED:   'Processing',
    PROVIDER_PENDING: 'Processing',
    PROVIDER_SUCCESS: 'Successful',
    COMPLETED:        'Successful',
    PROVIDER_FAILED:  'Failed',
    REFUNDED:         'Refunded',
    TIMEOUT:          'Timed out',
    RECONCILING:      'Under review',
  };
  return map[status] ?? status;
}

function statusBadgeVariant(status: TransactionStatus) {
  if (status === 'COMPLETED' || status === 'PROVIDER_SUCCESS') return 'success' as const;
  if (status === 'PROVIDER_FAILED') return 'danger' as const;
  if (status === 'REFUNDED') return 'info' as const;
  if (status === 'TIMEOUT' || status === 'RECONCILING') return 'warning' as const;
  return 'muted' as const;
}

// ── Row helper ────────────────────────────────────────────────────────────────

function ReceiptRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-[var(--color-border)] last:border-0">
      <span className="text-[var(--font-size-sm)] text-[var(--color-muted)] shrink-0">{label}</span>
      <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)] text-right">
        {value}
      </span>
    </div>
  );
}

// ── ReceiptCard ───────────────────────────────────────────────────────────────

interface ReceiptCardProps {
  tx: TransactionDetail;
}

export function ReceiptCard({ tx }: ReceiptCardProps) {
  const SERVICE_LABELS: Record<string, string> = {
    airtime: 'Airtime', data: 'Data', cable: 'Cable TV',
    electricity: 'Electricity', education: 'Education',
  };

  return (
    <Card variant="elevated">
      {/* Status header */}
      <div className="flex flex-col items-center gap-3 pt-8 pb-5 px-5">
        {statusIcon(tx.status)}
        <div className="text-center">
          <p className="font-display text-[var(--font-size-2xl)] font-bold text-[var(--color-text)]">
            {formatNaira(tx.amountKobo)}
          </p>
          <Badge variant={statusBadgeVariant(tx.status)} className="mt-2">
            {statusLabel(tx.status)}
          </Badge>
        </div>
      </div>

      {/* Receipt rows */}
      <CardContent>
        <ReceiptRow label="Service" value={SERVICE_LABELS[tx.serviceType] ?? tx.serviceType} />
        <ReceiptRow label="Recipient" value={tx.recipient} />
        {tx.network && <ReceiptRow label="Network" value={tx.network} />}
        {tx.product && <ReceiptRow label="Plan" value={tx.product.name} />}
        <ReceiptRow label="Amount" value={formatNaira(tx.amountKobo)} />
        <ReceiptRow label="Transaction ID" value={
          <span className="font-mono text-[var(--font-size-xs)] break-all">{tx.id}</span>
        } />
        {tx.providerReference && (
          <ReceiptRow
            label="Provider Ref"
            value={<span className="font-mono text-[var(--font-size-xs)] break-all">{tx.providerReference}</span>}
          />
        )}
        <ReceiptRow label="Date" value={new Date(tx.createdAt).toLocaleString('en-NG', {
          dateStyle: 'medium', timeStyle: 'short',
        })} />
      </CardContent>

      {/* Download receipt link */}
      {tx.receiptUrl && (
        <div className="px-5 pb-5">
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            asChild
          >
            <a href={tx.receiptUrl} download target="_blank" rel="noopener noreferrer">
              <Download className="h-4 w-4" aria-hidden="true" />
              Download receipt
            </a>
          </Button>
        </div>
      )}
    </Card>
  );
}
