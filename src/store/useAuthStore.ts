import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { Lang, User } from '@/api/types';
import { api, registerApiAuthHooks } from '@/api/client';
import { signOutGoogleNative } from '@/auth/google';
import i18n from '@/i18n';

const ACCESS_KEY = 'hc_access_token';
const REFRESH_KEY = 'hc_refresh_token';
const USER_CACHE_KEY = 'hc_cached_user';
const LANG_KEY = 'hc_language';
const ONBOARDED_KEY = 'hc_onboarded';
const TIP_DISMISSED_KEY = 'hc_tip_dismissed_day';

let onSessionClearedCallback: (() => void) | null = null;

export function registerOnSessionCleared(cb: () => void) {
  onSessionClearedCallback = cb;
}

async function setSecure(k: string, v: string | null) {
  try {
    if (Platform.OS === 'web') {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
      return;
    }
    if (v === null) await SecureStore.deleteItemAsync(k);
    else await SecureStore.setItemAsync(k, v);
  } catch (e) {
    console.warn('SecureStore set error:', e);
  }
}

async function getSecure(k: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return localStorage.getItem(k);
    return await SecureStore.getItemAsync(k);
  } catch (e) {
    console.warn('SecureStore get error:', e);
    return null;
  }
}

async function saveCachedUser(user: User | null) {
  try {
    if (user === null) {
      await AsyncStorage.removeItem(USER_CACHE_KEY);
    } else {
      await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    }
  } catch {
    /* ignore storage errors */
  }
}

async function loadCachedUser(): Promise<User | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return parsed && typeof parsed.id === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

interface AuthState {
  hydrated: boolean;
  onboarded: boolean;
  language: Lang;
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  needsRoleSelection: boolean;
  tipDismissedDay: string | null;

  hydrate: () => Promise<void>;
  setLanguage: (lang: Lang) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  dismissTipToday: (dayKey: string) => Promise<void>;
  setSession: (
    accessToken: string,
    refreshToken: string,
    user: User,
    opts?: { needsRoleSelection?: boolean },
  ) => Promise<void>;
  setNeedsRoleSelection: (needs: boolean) => void;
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
  needsRoleSelection: false,
  tipDismissedDay: null,

  hydrate: async () => {
    try {
      const [access, refresh, cachedUser, langRaw, onb, tipDay] = await Promise.all([
        getSecure(ACCESS_KEY),
        getSecure(REFRESH_KEY),
        loadCachedUser(),
        AsyncStorage.getItem(LANG_KEY).catch(() => null),
        AsyncStorage.getItem(ONBOARDED_KEY).catch(() => null),
        AsyncStorage.getItem(TIP_DISMISSED_KEY).catch(() => null),
      ]);
      const language: Lang = langRaw === 'sw' ? 'sw' : 'en';
      await i18n.changeLanguage(language).catch(() => {});

      const hasSession = Boolean(access || refresh);

      // Restore cached user immediately so reopening the app transitions to Home in <200ms
      // instead of blocking on a cold-starting Render backend or offline connection.
      set({
        accessToken: access,
        refreshToken: refresh,
        user: hasSession ? cachedUser : null,
        language,
        onboarded: onb === '1',
        tipDismissedDay: tipDay,
        hydrated: Boolean(!hasSession || cachedUser),
      });

      if (hasSession) {
        // Refresh /me silently in the background. If the 30-day refresh token expired (401),
        // client.ts calls onAuthFailed which clears tokens & redirects to /(auth)/login.
        // If offline/slow, cachedUser stays signed in seamlessly.
        const syncProfile = api
          .get<User>('/me')
          .then(async (freshUser) => {
            await saveCachedUser(freshUser);
            set({ user: freshUser });
          })
          .catch(() => {
            /* keep cached user on transient/offline errors; 401 handled by onAuthFailed */
          });

        // One-time upgrade path: if tokens exist from an older build without hc_cached_user yet,
        // wait briefly for /me before releasing splash so AuthNavigationGuard sees user.
        if (!cachedUser) {
          await syncProfile;
        }
      }
    } catch (e) {
      console.warn('Auth hydrate error:', e);
    } finally {
      set({ hydrated: true });
    }
  },

  setLanguage: async (language) => {
    await i18n.changeLanguage(language).catch(() => {});
    set({ language });
    await AsyncStorage.setItem(LANG_KEY, language).catch(() => {});
    if (get().accessToken) {
      try {
        const user = await api.patch<User>('/me', { language });
        await saveCachedUser(user);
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

  setSession: async (accessToken, refreshToken, user, opts) => {
    await Promise.all([
      setSecure(ACCESS_KEY, accessToken),
      setSecure(REFRESH_KEY, refreshToken),
      saveCachedUser(user),
    ]);
    set({
      accessToken,
      refreshToken,
      user,
      needsRoleSelection: Boolean(opts?.needsRoleSelection),
    });
  },

  setNeedsRoleSelection: (needs) => set({ needsRoleSelection: needs }),

  refreshUser: async () => {
    if (!get().accessToken) return;
    const user = await api.get<User>('/me');
    await saveCachedUser(user);
    set({ user });
  },

  setUser: (user) => {
    void saveCachedUser(user);
    set({ user });
  },

  logout: async () => {
    const rt = get().refreshToken;
    if (rt) {
      api.post('/auth/logout', { refreshToken: rt }).catch(() => {});
    }
    await Promise.all([
      setSecure(ACCESS_KEY, null),
      setSecure(REFRESH_KEY, null),
      saveCachedUser(null),
      signOutGoogleNative(),
    ]);
    set({ accessToken: null, refreshToken: null, user: null, needsRoleSelection: false });
    onSessionClearedCallback?.();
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
    await Promise.all([
      setSecure(ACCESS_KEY, null),
      setSecure(REFRESH_KEY, null),
      saveCachedUser(null),
      signOutGoogleNative(),
    ]);
    useAuthStore.setState({
      accessToken: null,
      refreshToken: null,
      user: null,
      needsRoleSelection: false,
    });
    onSessionClearedCallback?.();
  },
});
