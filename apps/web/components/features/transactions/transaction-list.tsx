/**
 * TransactionList — full paginated transaction list
 * Infinite scroll via useIntersectionObserver
 * Service type filter tabs
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import { Layers, RotateCcw } from 'lucide-react';

import { SpinnerOverlay, Spinner } from '@/components/ui/spinner';
import { TransactionRow } from './transaction-row';
import { useTransactions } from '@/lib/hooks/use-transactions';
import { cn, formatNaira } from '@/lib/utils';
import type { ServiceType, TransactionSummary } from '@vtu/shared-types';

interface TransactionGroup {
  batchId: string | null;
  items: TransactionSummary[];
}

/** Keep a bulk batch together under one group header in the history list. */
function groupTransactions(items: TransactionSummary[]): TransactionGroup[] {
  const groups: TransactionGroup[] = [];
  const batchGroups = new Map<string, TransactionGroup>();
  for (const tx of items) {
    if (tx.batchId) {
      let group = batchGroups.get(tx.batchId);
      if (!group) {
        group = { batchId: tx.batchId, items: [] };
        batchGroups.set(tx.batchId, group);
        groups.push(group);
      }
      group.items.push(tx);
    } else {
      groups.push({ batchId: null, items: [tx] });
    }
  }
  return groups;
}

const FILTERS: { label: string; value: ServiceType | undefined }[] = [
  { label: 'All',         value: undefined },
  { label: 'Airtime',     value: 'airtime' },
  { label: 'Data',        value: 'data' },
  { label: 'Cable TV',    value: 'cable' },
  { label: 'Electricity', value: 'electricity' },
  { label: 'Education',   value: 'education' },
];

export function TransactionList() {
  const [activeFilter, setActiveFilter] = React.useState<ServiceType | undefined>(undefined);
  const loadMoreRef = React.useRef<HTMLDivElement>(null);

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useTransactions(activeFilter ? { serviceType: activeFilter } : undefined);

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const groups = React.useMemo(() => groupTransactions(items), [items]);

  // Intersection observer for infinite scroll
  React.useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return (
    <div className="flex flex-col gap-4">
      {/* Filter tabs */}
      <div
        className="flex gap-2 overflow-x-auto pb-1 scrollbar-none"
        role="tablist"
        aria-label="Filter transactions by service"
      >
        {FILTERS.map((f) => (
          <button
            key={f.label}
            role="tab"
            aria-selected={activeFilter === f.value}
            onClick={() => setActiveFilter(f.value)}
            className={cn(
              'shrink-0 rounded-[var(--radius-full)] px-4 py-1.5',
              'text-[var(--font-size-sm)] font-medium whitespace-nowrap',
              'transition-colors duration-[var(--duration-fast)]',
              activeFilter === f.value
                ? 'bg-[var(--color-primary)] text-[var(--color-text-on-primary)]'
                : 'bg-[var(--color-surface-2)] text-[var(--color-text-sub)] hover:bg-[var(--color-border)]'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* List */}
      {isLoading && <SpinnerOverlay label="Loading transactions…" />}

      {isError && (
        <p className="py-8 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Failed to load transactions
        </p>
      )}

      {!isLoading && !isError && items.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-12">
          <p className="text-[var(--font-size-base)] font-medium text-[var(--color-text-sub)]">
            No transactions found
          </p>
          <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
            {activeFilter ? 'Try a different filter' : 'Make a purchase to see it here'}
          </p>
        </div>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col" role="list">
          {groups.map((group, index) => (
            <li
              key={group.batchId ?? group.items[0]?.id ?? index}
              className={cn(
                index > 0 && 'border-t border-[var(--color-border)]',
                group.batchId && 'py-1',
              )}
            >
              {group.batchId && (() => {
                const batchService =
                  group.items[0]?.serviceType?.toLowerCase() === 'airtime' ? 'airtime' : 'data';
                return (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 pt-2 pb-1">
                    <span className="inline-flex items-center gap-1.5 text-[var(--font-size-xs)] font-semibold text-[var(--color-primary)]">
                      <Layers size={14} aria-hidden="true" />
                      Bulk {batchService} batch
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                        {group.items.length} {group.items.length === 1 ? 'order' : 'orders'} ·{' '}
                        {formatNaira(group.items.reduce((sum, tx) => sum + tx.amountKobo, 0))}
                      </span>
                      <Link
                        href={`/dashboard/${batchService}?mode=bulk&repeat=${encodeURIComponent(group.batchId)}`}
                        className="inline-flex min-h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-[var(--font-size-xs)] font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-2)] focus-visible:outline-[var(--focus-ring-width)] focus-visible:outline-[var(--focus-ring-color)] focus-visible:outline-offset-[var(--focus-ring-offset)]"
                      >
                        <RotateCcw size={12} aria-hidden="true" /> Repeat batch
                      </Link>
                    </div>
                  </div>
                );
              })()}
              <ul className="divide-y divide-[var(--color-border)]" role="list">
                {group.items.map((tx) => (
                  <li key={tx.id}>
                    <TransactionRow tx={tx} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      {/* Infinite scroll trigger */}
      <div ref={loadMoreRef} className="h-4" aria-hidden="true" />

      {isFetchingNextPage && (
        <div className="flex justify-center py-4">
          <Spinner size="sm" className="text-[var(--color-primary)]" />
        </div>
      )}

      {!hasNextPage && items.length > 0 && (
        <p className="py-4 text-center text-[var(--font-size-xs)] text-[var(--color-muted-2)]">
          All transactions loaded
        </p>
      )}
    </div>
  );
}
