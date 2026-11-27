import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_KEY = 'hc_theme_mode';

async function readSavedTheme(): Promise<ThemeMode | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? localStorage.getItem(THEME_KEY)
        : await AsyncStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
    return null;
  } catch {
    return null;
  }
}

async function writeSavedTheme(mode: ThemeMode): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      localStorage.setItem(THEME_KEY, mode);
    } else {
      await AsyncStorage.setItem(THEME_KEY, mode);
    }
  } catch {
    // Ignore persistence failures
  }
}

interface ThemeState {
  mode: ThemeMode;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: (currentlyDark: boolean) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'light',
  hydrated: false,

  hydrate: async () => {
    const saved = await readSavedTheme();
    set({ mode: saved ?? 'light', hydrated: true });
  },

  setMode: async (mode) => {
    set({ mode });
    await writeSavedTheme(mode);
  },

  toggleTheme: async (currentlyDark) => {
    const next: ThemeMode = currentlyDark ? 'light' : 'dark';
    set({ mode: next });
    await writeSavedTheme(next);
  },
}));
