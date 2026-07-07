/**
 * useTheme hook
 *
 * Reads the theme preference from UiStore and exposes helpers.
 * The actual DOM class application lives in ThemeProvider;
 * this hook is for components that need to read/toggle theme.
 */

'use client';

import { useCallback } from 'react';
import { useUiStore, type ThemePreference } from '@/lib/stores/ui.store';

export interface UseThemeReturn {
  theme: ThemePreference;
  isDark: boolean;
  toggleTheme(): void;
  setTheme(t: ThemePreference): void;
}

export function useTheme(): UseThemeReturn {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  /**
   * Resolve whether the current effective mode is dark.
   * 'system' defers to the OS preference.
   */
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  /**
   * Cycle: system → light → dark → system
   */
  const toggleTheme = useCallback(() => {
    if (theme === 'system') setTheme('light');
    else if (theme === 'light') setTheme('dark');
    else setTheme('system');
  }, [theme, setTheme]);

  return { theme, isDark, toggleTheme, setTheme };
}
