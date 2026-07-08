'use client';

import * as React from 'react';

/**
 * ThemeProvider — applies data-theme attribute to <html> based on ui store preference.
 * Runs on the client only; SSR renders with no theme class (avoids flash).
 * Lazy-loads ui store to avoid useContext null during SSG of not-found/error pages.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted) return;
    // Dynamic import to avoid SSR issues with Zustand
    import('@/lib/stores/ui.store').then(({ useUiStore }) => {
      const theme = useUiStore.getState().theme;
      applyTheme(theme);
      // Subscribe to future changes
      const unsub = useUiStore.subscribe((s) => applyTheme(s.theme));
      return unsub;
    }).catch(() => { /* ignore */ });
  }, [mounted]);

  return <>{children}</>;
}

function applyTheme(theme: string) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.setAttribute('data-theme', 'dark');
  } else if (theme === 'light') {
    root.setAttribute('data-theme', 'light');
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  }
}
