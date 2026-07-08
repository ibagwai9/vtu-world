import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePreference = 'light' | 'dark' | 'system';

interface UiState {
  drawerOpen: boolean;
  theme: ThemePreference;
  setDrawerOpen: (v: boolean) => void;
  setTheme: (t: ThemePreference) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      drawerOpen: false,
      theme: 'system',
      setDrawerOpen: (v) => set({ drawerOpen: v }),
      setTheme: (t) => set({ theme: t }),
    }),
    {
      name: 'vtu-ui-prefs',
      partialize: (state) => ({ theme: state.theme }),
    },
  ),
);
