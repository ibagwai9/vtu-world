/**
 * useTransactions hooks
 *
 * Paginated transaction list + single transaction detail.
 */

'use client';

import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import type { TransactionSummary, TransactionDetail, PendingDataTransaction, ServiceType } from '@vtu/shared-types';

// ── Query keys ────────────────────────────────────────────────────────────────

export const txKeys = {
  all: ['transactions'] as const,
  list: (filter?: { serviceType?: ServiceType }) =>
    [...txKeys.all, 'list', filter] as const,
  detail: (id: string) => [...txKeys.all, 'detail', id] as const,
  pendingData: () => [...txKeys.all, 'pending-data'] as const,
};

// ── usePendingDataTransactions ────────────────────────────────────────────────
export function usePendingDataTransactions() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery<PendingDataTransaction[], Error>({
    queryKey: txKeys.pendingData(),
    queryFn: async () => {
      const res = await apiClient.get<PendingDataTransaction[]>('/transactions/pending-data');
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load pending data orders');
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
  });
}
