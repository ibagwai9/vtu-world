/**
 * useWallet hooks
 *
 * Wallet balance query and fund-initiation mutation.
 */

'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import type {
  WalletBalance,
  FundWalletInitiateDto,
  FundWalletInitiateResponse,
  VirtualAccountDto,
  FundingFeeRule,
} from '@vtu/shared-types';

// ── Query keys ────────────────────────────────────────────────────────────────

export const walletKeys = {
  all: ['wallet'] as const,
  balance: () => [...walletKeys.all, 'balance'] as const,
  virtualAccount: () => [...walletKeys.all, 'virtual-account'] as const,
  fundingFee: () => [...walletKeys.all, 'funding-fee'] as const,
};

// ── useFundingFeeRule ─────────────────────────────────────────────────────────

/** Fetch the configured wallet funding fee rule (amounts in kobo). */
export function useFundingFeeRule(enabled = true) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery<FundingFeeRule, Error>({
    queryKey: walletKeys.fundingFee(),
    queryFn: async () => {
      const res = await apiClient.get<FundingFeeRule>('/wallet/funding-fee');
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load funding fee');
      }
      return res.data;
    },
    enabled: isAuthenticated && enabled,
    staleTime: 5 * 60_000,
  });
}

// ── useWallet ─────────────────────────────────────────────────────────────────

/**
 * Fetch the authenticated user's wallet balance.
 * Only fires when the user is authenticated.
 */
export function useWallet() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery<WalletBalance, Error>({
    queryKey: walletKeys.balance(),
    queryFn: async () => {
      const res = await apiClient.get<WalletBalance>('/wallet');
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load wallet');
      }
      return res.data;
    },
    enabled: isAuthenticated,
    staleTime: 30_000,      // treat as fresh for 30 s
    refetchOnWindowFocus: true,
  });
}

// ── useVirtualAccount ─────────────────────────────────────────────────────────

/**
 * Fetch (or lazily create) the authenticated user's Monnify dedicated virtual
 * account. The backend returns the same account on every subsequent request.
 */
export function useVirtualAccount(enabled = true) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery<VirtualAccountDto, Error>({
    queryKey: walletKeys.virtualAccount(),
    queryFn: async () => {
      const res = await apiClient.get<VirtualAccountDto>('/wallet/virtual-account');
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load your virtual account');
      }
      return res.data;
    },
    enabled: isAuthenticated && enabled,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

// ── useFundWallet ─────────────────────────────────────────────────────────────

/**
 * Initiate a wallet top-up.
 * Returns a Paystack / Flutterwave payment URL that the caller should redirect to.
 *
 * Requires an idempotencyKey to be provided — the caller generates a UUID v4
 * and passes it so duplicate POSTs are safe.
 */
export function useFundWallet() {
  const queryClient = useQueryClient();

  return useMutation<FundWalletInitiateResponse, Error, FundWalletInitiateDto & { idempotencyKey: string }>({
    mutationFn: async ({ idempotencyKey, ...dto }) => {
      const res = await apiClient.post<FundWalletInitiateResponse>(
        '/wallet/fund/initiate',
        dto,
        { idempotencyKey }
      );
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to initiate funding');
      }
      return res.data;
    },
    onSuccess() {
      // Invalidate so balance refreshes once the user returns from the payment page
      void queryClient.invalidateQueries({ queryKey: walletKeys.balance() });
    },
  });
}
