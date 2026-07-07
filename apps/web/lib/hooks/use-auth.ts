/**
 * useAuth hooks
 *
 * Thin wrappers over TanStack Query + the auth store.
 * These are the only hooks pages / components should use for auth operations.
 */

'use client';

import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/stores/auth.store';
import { apiClient } from '@/lib/api-client';
import type {
  LoginDto,
  RegisterDto,
  AuthTokensResponse,
  OtpRequestDto,
  OtpVerifyDto,
  UserProfile,
} from '@vtu/shared-types';

// ── useAuth ───────────────────────────────────────────────────────────────────

/**
 * Read current auth state from the store.
 * Components that only need to check auth state use this — no network call.
 */
export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);

  return { user, isAuthenticated, isLoading };
}

// ── useLogin ──────────────────────────────────────────────────────────────────

export function useLogin() {
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (credentials: LoginDto) => {
      const res = await apiClient.post<AuthTokensResponse>('/auth/login', credentials);
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Login failed');
      }
      return res.data;
    },
    onSuccess(data) {
      setAuth(data.user, data.accessToken);
    },
  });
}

// ── useRegister ───────────────────────────────────────────────────────────────

export function useRegister() {
  return useMutation({
    mutationFn: async (dto: RegisterDto) => {
      const res = await apiClient.post<UserProfile>('/auth/register', dto);
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Registration failed');
      }
      return res.data;
    },
  });
}

// ── useLogout ─────────────────────────────────────────────────────────────────

export function useLogout() {
  const clearAuth = useAuthStore((s) => s.clearAuth);

  return useMutation({
    mutationFn: async () => {
      // Best-effort — ignore errors (e.g. token already expired)
      await apiClient.post<null>('/auth/logout', {});
    },
    onSettled() {
      // Always clear local auth state, even if the API call fails
      clearAuth();
    },
  });
}

// ── useVerifyOtp ──────────────────────────────────────────────────────────────

export function useVerifyOtp() {
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (dto: OtpVerifyDto) => {
      const res = await apiClient.post<AuthTokensResponse>('/auth/otp/verify', dto);
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'OTP verification failed');
      }
      return res.data;
    },
    onSuccess(data) {
      // After verifying OTP during register/login, set auth state
      setAuth(data.user, data.accessToken);
    },
  });
}

// ── useRequestOtp ─────────────────────────────────────────────────────────────

export function useRequestOtp() {
  return useMutation({
    mutationFn: async (dto: OtpRequestDto) => {
      const res = await apiClient.post<null>('/auth/otp/request', dto);
      if (res.error) {
        throw new Error(res.error.message ?? 'Failed to send OTP');
      }
    },
  });
}

// ── useSetAccessToken ─────────────────────────────────────────────────────────

export function useSetAccessToken() {
  return useAuthStore((s) => s.setAccessToken);
}
