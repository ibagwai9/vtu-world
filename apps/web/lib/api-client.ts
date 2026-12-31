/**
 * API Client
 *
 * Typed fetch wrapper around the NestJS API.
 * - All responses are unwrapped into the { data, error, meta } envelope.
 * - Access token is read from the in-memory auth store on every request.
 * - On 401: silently refreshes the token once, retries, then signs the user out.
 * - Idempotency-Key is forwarded when provided in options.
 *
 * Rule (AGENTS.md): Idempotency-Key is required on all purchase / ledger calls.
 * The caller is responsible for supplying it via options.idempotencyKey.
 */

import type { ApiResponse } from '@vtu/shared-types';
import { safeUuid } from './uuid';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface RequestOptions {
  /** Forwarded as the Idempotency-Key header — required for purchases / ledger ops. */
  idempotencyKey?: string;
  /** Additional headers merged into the request. */
  headers?: Record<string, string>;
  /** AbortSignal for cancellation. */
  signal?: AbortSignal;
}

// ── Refresh token response shape ──────────────────────────────────────────────

interface RefreshResponse {
  accessToken: string;
  refreshToken?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const RAW_BASE_URL =
  (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const BASE_URL = RAW_BASE_URL.endsWith('/api/v1')
  ? RAW_BASE_URL
  : `${RAW_BASE_URL}/api/v1`;

const REFRESH_TOKEN_KEY = 'vtu_refresh_token';
const DEVICE_ID_KEY = 'vtu_device_id';

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr';
  const existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = safeUuid();
  window.localStorage.setItem(DEVICE_ID_KEY, id);
  return id;
}

export function storeRefreshToken(refreshToken?: string | null): void {
  if (typeof window === 'undefined' || !refreshToken) return;
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearRefreshToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/** Clear the stored refresh token only if it is still the token that failed. */
function clearRefreshTokenIfMatches(token: string): void {
  if (typeof window === 'undefined') return;
  if (window.localStorage.getItem(REFRESH_TOKEN_KEY) === token) {
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  }
}

/**
 * Read the current access token from the auth store without creating a React
 * dependency (safe to call outside components and during SSR where the store
 * initialises with null).
 */
function getAccessToken(): string | null {
  // Dynamic import keeps this tree-shakeable on the server; the store itself
  // guards against non-browser environments.
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const { useAuthStore } = require('./stores/auth.store') as typeof import('./stores/auth.store');
    return useAuthStore.getState().accessToken;
  } catch {
    return null;
  }
}

function getSetAccessToken(): ((token: string) => void) | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const { useAuthStore } = require('./stores/auth.store') as typeof import('./stores/auth.store');
    return useAuthStore.getState().setAccessToken;
  } catch {
    return null;
  }
}

function getClearAuth(): (() => void) | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const { useAuthStore } = require('./stores/auth.store') as typeof import('./stores/auth.store');
    return useAuthStore.getState().clearAuth;
  } catch {
    return null;
  }
}

/**
 * Build common headers for every request.
 */
function buildHeaders(
  extra?: Record<string, string>,
  idempotencyKey?: string
): HeadersInit {
  const token = getAccessToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (typeof window !== 'undefined') {
    headers['X-Device-Id'] = getOrCreateDeviceId();
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  return { ...headers, ...extra };
}

// ── Token refresh ─────────────────────────────────────────────────────────────

let refreshPromise: Promise<string | null> | null = null;

/**
 * Attempt a silent token refresh. Only one concurrent refresh is issued
 * regardless of how many parallel requests encounter a 401.
 */
async function silentRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      if (typeof window === 'undefined') return null;
      const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
      if (!refreshToken) return null;

      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken, deviceId: getOrCreateDeviceId() }),
      });

      if (!res.ok) {
        clearRefreshTokenIfMatches(refreshToken);
        return null;
      }

      const body = (await res.json()) as ApiResponse<RefreshResponse>;
      if (!body.data?.accessToken) return null;
      if (body.data.refreshToken) storeRefreshToken(body.data.refreshToken);

      const setter = getSetAccessToken();
      setter?.(body.data.accessToken);

      return body.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

// ── Core fetch ────────────────────────────────────────────────────────────────

/**
 * Execute a fetch and return the typed API envelope.
 * On 401, refreshes once and retries. If still 401, clears auth.
 */
async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  options?: RequestOptions,
  isRetry = false
): Promise<ApiResponse<T>> {
  const url = `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const bodyStr = body !== undefined ? JSON.stringify(body) : null;

  const res = await fetch(url, {
    method,
    headers: buildHeaders(options?.headers, options?.idempotencyKey),
    ...(bodyStr !== null ? { body: bodyStr } : {}),
    credentials: 'include',
    ...(options?.signal !== undefined ? { signal: options.signal } : {}),
  });

  // Handle 204 No Content
  if (res.status === 204) {
    return { data: null, error: null };
  }

  // Attempt to parse JSON regardless of status so we can surface error.message
  let parsed: ApiResponse<T>;
  try {
    parsed = (await res.json()) as ApiResponse<T>;
  } catch {
    parsed = {
      data: null,
      error: {
        code: 'PARSE_ERROR',
        message: `Non-JSON response (${res.status} ${res.statusText})`,
      },
    };
  }

  // Auth endpoints can return 401 for bad credentials or an expired code.
  // Never hide those real errors behind "Session expired" and never try to
  // refresh a login/refresh request.
  const isAuthEndpoint =
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/refresh') ||
    path.startsWith('/auth/otp/') ||
    path.startsWith('/auth/logout');

  // 401 → try silent refresh, then retry once
  if (res.status === 401 && !isRetry && !isAuthEndpoint) {
    const newToken = await silentRefresh();

    if (newToken) {
      // Retry the original request with the fresh token
      return request<T>(method, path, body, options, true);
    }

    // Refresh failed — sign the user out
    getClearAuth()?.();
    return {
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'Session expired. Please log in again.' },
    };
  }

  return parsed;
}

// ── Public API ────────────────────────────────────────────────────────────────

export const apiClient = {
  get<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return request<T>('GET', path, undefined, options);
  },

  post<T>(path: string, body: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return request<T>('POST', path, body, options);
  },

  patch<T>(path: string, body: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return request<T>('PATCH', path, body, options);
  },

  put<T>(path: string, body: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return request<T>('PUT', path, body, options);
  },

  del<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return request<T>('DELETE', path, undefined, options);
  },

  async restoreSession(): Promise<boolean> {
    if (getAccessToken()) return true;
    const token = await silentRefresh();
    return Boolean(token);
  },

  forgetSession(): void {
    clearRefreshToken();
  },
} as const;
