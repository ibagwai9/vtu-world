'use client';

/**
 * AuthProvider
 *
 * On mount, calls GET /users/me with whatever access token is currently in
 * the auth store. If the call succeeds, the store is populated with fresh
 * user data. If it returns 401, the store is cleared.
 *
 * No loading screen is rendered here — each page is responsible for its own
 * skeleton states. This provider is purely a silent hydration layer.
 */

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import type { UserProfile } from '@vtu/shared-types';

const PUBLIC_AUTH_PATHS = ['/login', '/register', '/forgot-password', '/otp', '/reset-password'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const setLoading = useAuthStore((s) => s.setLoading);
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    // Do not restore or clear a session on the public auth pages. A stale
    // refresh token there can race with a fresh login and wipe the new session.
    if (PUBLIC_AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      setLoading(false);
      return;
    }

    // If there is no token in memory and nothing stored in sessionStorage,
    // skip the /me call entirely — the user is not logged in.
    const hasStoredSession =
      typeof window !== 'undefined' &&
      Boolean(sessionStorage.getItem('vtu:user') || localStorage.getItem('vtu_refresh_token'));

    if (!accessToken && !hasStoredSession) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchMe() {
      setLoading(true);
      if (!useAuthStore.getState().accessToken) {
        const restored = await apiClient.restoreSession();
        if (!restored) {
          if (!cancelled && !useAuthStore.getState().accessToken) {
            apiClient.forgetSession();
            clearAuth();
          }
          return;
        }
      }
      const res = await apiClient.get<UserProfile>('/users/me');
      if (cancelled) return;

      if (res.data) {
        // Re-hydrate with fresh profile; token is unchanged (stays in memory)
        const currentToken = useAuthStore.getState().accessToken;
        if (currentToken) {
          setAuth(res.data, currentToken);
        } else {
          // Token may have been refreshed silently inside api-client; re-read
          const latestToken = useAuthStore.getState().accessToken;
          if (latestToken) setAuth(res.data, latestToken);
          else clearAuth();
        }
      } else {
        // 401 or server error — treat as unauthenticated, but never wipe a
        // newer session that was created while this request was in flight.
        if (!useAuthStore.getState().accessToken) {
          apiClient.forgetSession();
          clearAuth();
        }
      }
    }

    void fetchMe();

    return () => {
      cancelled = true;
    };
    // Only run once on mount — we deliberately omit deps to avoid re-running
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render children immediately — no loading gate
  return <>{children}</>;
}
