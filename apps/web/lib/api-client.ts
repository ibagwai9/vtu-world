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
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const BASE_URL =
  (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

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
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include', // refresh token is in an httpOnly cookie
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      });

      if (!res.ok) return null;

      const body = (await res.json()) as ApiResponse<RefreshResponse>;
      if (!body.data?.accessToken) return null;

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
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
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

  // 401 → try silent refresh, then retry once
  if (res.status === 401 && !isRetry) {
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

  del<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return request<T>('DELETE', path, undefined, options);
  },
} as const;
