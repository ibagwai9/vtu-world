/**
 * TransactionList — full paginated transaction list
 * Infinite scroll via useIntersectionObserver
 * Service type filter tabs
 */

'use client';

import * as React from 'react';

import { SpinnerOverlay, Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { TransactionRow } from './transaction-row';
import { useTransactions } from '@/lib/hooks/use-transactions';
import { cn } from '@/lib/utils';
import type { ServiceType } from '@vtu/shared-types';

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
        <ul className="divide-y divide-[var(--color-border)]" role="list">
          {items.map((tx) => (
            <li key={tx.id}>
              <TransactionRow tx={tx} />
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
