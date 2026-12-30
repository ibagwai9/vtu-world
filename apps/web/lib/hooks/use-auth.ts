/**
 * useAuth hooks
 *
 * Thin wrappers over TanStack Query + the auth store.
 * These are the only hooks pages / components should use for auth operations.
 */

'use client';

import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/stores/auth.store';
import { apiClient, storeRefreshToken } from '@/lib/api-client';
import type {
  LoginDto,
  RegisterDto,
  AuthTokensResponse,
  OtpRequestDto,
  OtpVerifyDto,
  OtpVerifyResponse,
  ResetPasswordDto,
  ResetPasswordResponse,
} from '@vtu/shared-types';

/** Register returns tokens in development, or a message when an OTP is required. */
export type RegisterResponse = AuthTokensResponse | { message: string };

/** Runtime session response also carries the refresh token. */
type SessionTokens = AuthTokensResponse & { refreshToken?: string };

function persistSessionTokens(data: AuthTokensResponse): void {
  storeRefreshToken((data as SessionTokens).refreshToken);
}

/** Narrow a register/OTP response to one that contains a signed-in session. */
export function hasAuthTokens(
  data: RegisterResponse | OtpVerifyResponse,
): data is AuthTokensResponse {
  return (
    'accessToken' in data &&
    typeof data.accessToken === 'string' &&
    'user' in data &&
    Boolean(data.user)
  );
}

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
      persistSessionTokens(data);
    },
  });
}

// ── useRegister ───────────────────────────────────────────────────────────────

export function useRegister() {
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (dto: RegisterDto) => {
      const res = await apiClient.post<RegisterResponse>('/auth/register', dto);
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Registration failed');
      }
      return res.data;
    },
    onSuccess(data) {
      // Development skips OTP and returns tokens directly — sign the user in.
      if (hasAuthTokens(data)) {
        setAuth(data.user, data.accessToken);
        persistSessionTokens(data);
      }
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
      apiClient.forgetSession();
      clearAuth();
    },
  });
}

// ── useVerifyOtp ──────────────────────────────────────────────────────────────

export function useVerifyOtp() {
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (dto: OtpVerifyDto) => {
      const res = await apiClient.post<OtpVerifyResponse>('/auth/otp/verify', dto);
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'OTP verification failed');
      }
      return res.data;
    },
    onSuccess(data) {
      // Register/login return tokens; password reset returns only a message.
      if (hasAuthTokens(data)) {
        setAuth(data.user, data.accessToken);
        persistSessionTokens(data);
      }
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

// ── useResetPassword ──────────────────────────────────────────────────────────

export function useResetPassword() {
  return useMutation({
    mutationFn: async (dto: ResetPasswordDto) => {
      const res = await apiClient.post<ResetPasswordResponse>('/auth/password/reset', dto);
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Password reset failed');
      }
      return res.data;
    },
  });
}

// ── useSetAccessToken ─────────────────────────────────────────────────────────

export function useSetAccessToken() {
  return useAuthStore((s) => s.setAccessToken);
}
