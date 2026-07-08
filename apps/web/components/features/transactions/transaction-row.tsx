/**
 * TransactionRow — single transaction item in a list
 * Renders service icon, recipient, amount, status badge, relative time.
 * Links to /transactions/[id]
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import { Phone, Wifi, Tv2, Zap, GraduationCap, ArrowLeftRight } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { formatNaira, relativeTime } from '@/lib/utils';
import type { TransactionSummary, ServiceType, TransactionStatus } from '@vtu/shared-types';

// ── Icon map ──────────────────────────────────────────────────────────────────

const SERVICE_ICON: Record<ServiceType, React.ElementType> = {
  airtime:     Phone,
  data:        Wifi,
  cable:       Tv2,
  electricity: Zap,
  education:   GraduationCap,
};

const SERVICE_LABEL: Record<ServiceType, string> = {
  airtime:     'Airtime',
  data:        'Data',
  cable:       'Cable TV',
  electricity: 'Electricity',
  education:   'Education',
};

// ── Status badge variant ──────────────────────────────────────────────────────

type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'default' | 'muted';

function statusVariant(status: TransactionStatus): BadgeVariant {
  switch (status) {
    case 'COMPLETED':
    case 'PROVIDER_SUCCESS': return 'success';
    case 'PROVIDER_FAILED':  return 'danger';
    case 'REFUNDED':         return 'info';
    case 'TIMEOUT':
    case 'RECONCILING':      return 'warning';
    default:                 return 'muted';
  }
}

function statusLabel(status: TransactionStatus): string {
  const map: Record<TransactionStatus, string> = {
    INITIATED:        'Pending',
    WALLET_DEBITED:   'Processing',
    PROVIDER_PENDING: 'Processing',
    PROVIDER_SUCCESS: 'Success',
    COMPLETED:        'Completed',
    PROVIDER_FAILED:  'Failed',
    REFUNDED:         'Refunded',
    TIMEOUT:          'Timeout',
    RECONCILING:      'Reviewing',
  };
  return map[status] ?? status;
}

// ── Component ─────────────────────────────────────────────────────────────────

interface TransactionRowProps {
  tx: TransactionSummary;
}

export function TransactionRow({ tx }: TransactionRowProps) {
  // API returns serviceType in UPPERCASE from Prisma enum — normalise to lowercase
  const serviceType = tx.serviceType.toLowerCase() as ServiceType;
  const Icon = SERVICE_ICON[serviceType] ?? ArrowLeftRight;

  return (
    <Link
      href={`/transactions/${tx.id}`}
      className={[
        'flex items-center gap-3 py-3 px-1',
        'transition-colors duration-[var(--duration-fast)]',
        'hover:bg-[var(--color-surface-2)] rounded-[var(--radius-sm)]',
        'focus-visible:outline-[var(--focus-ring-width)] focus-visible:outline-[var(--focus-ring-color)]',
        'focus-visible:outline-offset-[var(--focus-ring-offset)]',
      ].join(' ')}
      aria-label={`${SERVICE_LABEL[serviceType] ?? serviceType} to ${tx.recipient}, ${formatNaira(tx.amountKobo)}, ${statusLabel(tx.status)}`}
    >
      {/* Icon */}
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-2)]"
        aria-hidden="true"
      >
        <Icon className="h-5 w-5 text-[var(--color-muted)]" />
      </span>

      {/* Info */}
      <div className="flex flex-1 min-w-0 flex-col gap-0.5">
        <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)] truncate">
          {SERVICE_LABEL[serviceType] ?? serviceType}
          {tx.network ? ` · ${tx.network}` : ''}
        </span>
        <span className="text-[var(--font-size-xs)] text-[var(--color-muted)] truncate">
          {tx.recipient}
        </span>
      </div>

      {/* Amount + status + time */}
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className="text-[var(--font-size-sm)] font-semibold text-[var(--color-text)]">
          -{formatNaira(tx.amountKobo)}
        </span>
        <div className="flex items-center gap-1.5">
          <Badge variant={statusVariant(tx.status)}>
            {statusLabel(tx.status)}
          </Badge>
          <span className="text-[var(--font-size-xs)] text-[var(--color-muted-2)]">
            {relativeTime(tx.createdAt)}
          </span>
        </div>
      </div>
    </Link>
  );
}
