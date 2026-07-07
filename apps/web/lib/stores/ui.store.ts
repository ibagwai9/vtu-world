import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type ThemeMode = 'light' | 'dark' | 'system';

interface UiState {
  drawerOpen: boolean;
  theme: ThemeMode;
  setDrawerOpen: (v: boolean) => void;
  setTheme: (t: ThemeMode) => void;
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
