/**
 * useTransactions hooks
 *
 * Paginated transaction list + single transaction detail.
 */

'use client';

import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import type { TransactionSummary, TransactionDetail, ServiceType, TransactionStatus } from '@vtu/shared-types';

export interface PendingTransaction {
  id: string;
  recipient: string;
  network: string | null;
  planId: string | null;
  productName: string | null;
  amountKobo: number;
  serviceType: ServiceType;
  status: TransactionStatus;
  batchId: string | null;
  createdAt: string;
}

/** Statuses shown as Processing — poll quickly so the page settles itself. */
const IN_PROGRESS_STATUSES: TransactionStatus[] = [
  'INITIATED',
  'WALLET_DEBITED',
  'PROVIDER_PENDING',
  'RECONCILING',
  'TIMEOUT',
];

export function isTransactionInProgress(status?: TransactionStatus): boolean {
  return !!status && IN_PROGRESS_STATUSES.includes(status);
}

// ── Query keys ────────────────────────────────────────────────────────────────

export const txKeys = {
  all: ['transactions'] as const,
  list: (filter?: { serviceType?: ServiceType }) =>
    [...txKeys.all, 'list', filter] as const,
  detail: (id: string) => [...txKeys.all, 'detail', id] as const,
  pending: (service: 'data' | 'airtime') => [...txKeys.all, 'pending', service] as const,
};

// ── usePendingTransactions ────────────────────────────────────────────────────
export function usePendingDataTransactions(service: 'data' | 'airtime' = 'data') {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery<PendingTransaction[], Error>({
    queryKey: txKeys.pending(service),
    queryFn: async () => {
      const res = await apiClient.get<PendingTransaction[]>(
        `/transactions/pending?serviceType=${service}`,
      );
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load pending orders');
      }
      return res.data;
    },
    enabled: isAuthenticated,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });
}

// ── useTransactions ───────────────────────────────────────────────────────────

export function useTransactions(filter?: { serviceType?: ServiceType }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useInfiniteQuery({
    queryKey: txKeys.list(filter),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }: { pageParam: string | undefined }) => {
      const params = new URLSearchParams();
      if (pageParam) params.set('cursor', pageParam);
      if (filter?.serviceType) params.set('serviceType', filter.serviceType);
      params.set('limit', '20');

      const res = await apiClient.get<{
        items: TransactionSummary[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(`/transactions?${params.toString()}`);

      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load transactions');
      }

      return {
        items: res.data.items,
        nextCursor: res.data.nextCursor ?? undefined,
        hasMore: res.data.hasMore,
      };
    },
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.nextCursor : undefined,
    enabled: isAuthenticated,
    staleTime: 30_000,
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) =>
        page.items.some((tx) => isTransactionInProgress(tx.status)),
      )
        ? 10_000
        : false,
  });
}

// ── useTransaction ────────────────────────────────────────────────────────────

export function useTransaction(id: string) {
  return useQuery<TransactionDetail, Error>({
    queryKey: txKeys.detail(id),
    queryFn: async () => {
      const res = await apiClient.get<TransactionDetail>(`/transactions/${id}`);
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Transaction not found');
      }
      return res.data;
    },
    enabled: !!id,
    staleTime: 60_000,
    refetchInterval: (query) =>
      isTransactionInProgress(query.state.data?.status) ? 5_000 : false,
  });
}
