import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { Lang, User } from '@/api/types';
import { api, registerApiAuthHooks } from '@/api/client';
import i18n from '@/i18n';

const ACCESS_KEY = 'hc_access_token';
const REFRESH_KEY = 'hc_refresh_token';
const LANG_KEY = 'hc_language';
const ONBOARDED_KEY = 'hc_onboarded';
const TIP_DISMISSED_KEY = 'hc_tip_dismissed_day';

async function setSecure(k: string, v: string | null) {
  if (Platform.OS === 'web') {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
    return;
  }
  if (v === null) await SecureStore.deleteItemAsync(k);
  else await SecureStore.setItemAsync(k, v);
}

async function getSecure(k: string): Promise<string | null> {
  if (Platform.OS === 'web') return localStorage.getItem(k);
  return SecureStore.getItemAsync(k);
}

interface AuthState {
  hydrated: boolean;
  onboarded: boolean;
  language: Lang;
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  tipDismissedDay: string | null;

  hydrate: () => Promise<void>;
  setLanguage: (lang: Lang) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  dismissTipToday: (dayKey: string) => Promise<void>;
  setSession: (accessToken: string, refreshToken: string, user: User) => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  hydrated: false,
  onboarded: false,
  language: 'en',
  accessToken: null,
  refreshToken: null,
  user: null,
  tipDismissedDay: null,

  hydrate: async () => {
    const [access, refresh, langRaw, onb, tipDay] = await Promise.all([
      getSecure(ACCESS_KEY),
      getSecure(REFRESH_KEY),
      AsyncStorage.getItem(LANG_KEY),
      AsyncStorage.getItem(ONBOARDED_KEY),
      AsyncStorage.getItem(TIP_DISMISSED_KEY),
    ]);
    const language: Lang = langRaw === 'sw' ? 'sw' : 'en';
    await i18n.changeLanguage(language);
    set({
      accessToken: access,
      refreshToken: refresh,
      language,
      onboarded: onb === '1',
      tipDismissedDay: tipDay,
    });

    if (access) {
      try {
        const user = await api.get<User>('/me');
        set({ user });
      } catch {
        // if refresh hook cleared tokens, user remains null
      }
    }
    set({ hydrated: true });
  },

  setLanguage: async (language) => {
    set({ language });
    await AsyncStorage.setItem(LANG_KEY, language);
    await i18n.changeLanguage(language);
    if (get().accessToken) {
      try {
        const user = await api.patch<User>('/me', { language });
        set({ user });
      } catch {
        /* local preference still saved */
      }
    }
  },

  completeOnboarding: async () => {
    set({ onboarded: true });
    await AsyncStorage.setItem(ONBOARDED_KEY, '1');
  },

  dismissTipToday: async (dayKey) => {
    set({ tipDismissedDay: dayKey });
    await AsyncStorage.setItem(TIP_DISMISSED_KEY, dayKey);
  },

  setSession: async (accessToken, refreshToken, user) => {
    await Promise.all([setSecure(ACCESS_KEY, accessToken), setSecure(REFRESH_KEY, refreshToken)]);
    set({ accessToken, refreshToken, user });
  },

  refreshUser: async () => {
    if (!get().accessToken) return;
    const user = await api.get<User>('/me');
    set({ user });
  },

  setUser: (user) => set({ user }),

  logout: async () => {
    const rt = get().refreshToken;
    if (rt) {
      api.post('/auth/logout', { refreshToken: rt }).catch(() => {});
    }
    await Promise.all([setSecure(ACCESS_KEY, null), setSecure(REFRESH_KEY, null)]);
    set({ accessToken: null, refreshToken: null, user: null });
  },
}));

registerApiAuthHooks({
  getAccessToken: () => useAuthStore.getState().accessToken,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  getLanguage: () => useAuthStore.getState().language,
  onTokensRefreshed: async (accessToken, refreshToken) => {
    await Promise.all([setSecure(ACCESS_KEY, accessToken), setSecure(REFRESH_KEY, refreshToken)]);
    useAuthStore.setState({ accessToken, refreshToken });
  },
  onAuthFailed: async () => {
    await Promise.all([setSecure(ACCESS_KEY, null), setSecure(REFRESH_KEY, null)]);
    useAuthStore.setState({ accessToken: null, refreshToken: null, user: null });
  },
});
