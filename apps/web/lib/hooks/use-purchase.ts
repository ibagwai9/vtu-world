/**
 * usePurchase hooks
 *
 * Airtime, data plan listing, and purchase mutations.
 * All purchases require an idempotencyKey and user PIN.
 */

'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { walletKeys } from '@/lib/hooks/use-wallet';
import type {
  PurchaseDto,
  PurchaseResponse,
  ProductSummary,
  ValidateRecipientDto,
  ValidateRecipientResponse,
} from '@vtu/shared-types';

// ── Query keys ────────────────────────────────────────────────────────────────

export const purchaseKeys = {
  dataPlans: (network: string) => ['data-plans', network] as const,
  allDataPlans: () => ['data-plans', 'all'] as const,
};

// ── useAllDataPlans ──────────────────────────────────────────────────────────
// One request for all networks — used by bulk upload to price mixed files.
export function useAllDataPlans(enabled = true) {
  return useQuery<ProductSummary[], Error>({
    queryKey: purchaseKeys.allDataPlans(),
    queryFn: async () => {
      const res = await apiClient.get<ProductSummary[]>('/data/plans');
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load data plans');
      }
      return res.data;
    },
    enabled,
    staleTime: 5 * 60_000, // plans rarely change
  });
}

// ── useDataPlans ──────────────────────────────────────────────────────────────

export function useDataPlans(network: string) {
  return useQuery<ProductSummary[], Error>({
    queryKey: purchaseKeys.dataPlans(network),
    queryFn: async () => {
      const res = await apiClient.get<ProductSummary[]>(
        `/data/plans?network=${encodeURIComponent(network)}`
      );
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load data plans');
      }
      return res.data;
    },
    enabled: !!network,
    staleTime: 5 * 60_000, // plans rarely change
  });
}

// ── useValidateRecipient ──────────────────────────────────────────────────────

export function useValidateRecipient() {
  return useMutation({
    mutationFn: async (dto: ValidateRecipientDto) => {
      const res = await apiClient.post<ValidateRecipientResponse>(
        '/purchases/validate-recipient',
        dto
      );
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Validation failed');
      }
      return res.data;
    },
  });
}

// ── usePurchase ───────────────────────────────────────────────────────────────

export function usePurchase() {
  const queryClient = useQueryClient();

  return useMutation<
    PurchaseResponse,
    Error,
    PurchaseDto & { idempotencyKey: string }
  >({
    mutationFn: async ({ idempotencyKey, ...dto }) => {
      const res = await apiClient.post<PurchaseResponse>('/purchases', dto, {
        idempotencyKey,
      });
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Purchase failed');
      }
      return res.data;
    },
    onSuccess() {
      // Invalidate wallet balance and transactions list
      void queryClient.invalidateQueries({ queryKey: walletKeys.balance() });
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
}
