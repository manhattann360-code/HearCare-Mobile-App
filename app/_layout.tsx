import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import '@/i18n';
import { configureGoogleSignIn } from '@/auth/google';
import { registerOnSessionCleared, useAuthStore } from '@/store/useAuthStore';
import { useThemeStore } from '@/store/useThemeStore';
import { useSpecialistMode } from '@/hooks/useSpecialistMode';
import { api } from '@/api/client';
import type { AppConfig } from '@/api/types';
import { OfflineBanner } from '@/components/StateViews';
import { useTheme } from '@/theme/tokens';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
    },
  },
});

registerOnSessionCleared(() => {
  queryClient.clear();
});

function AuthNavigationGuard() {
  const router = useRouter();
  const segments = useSegments();
  const hydrated = useAuthStore((s) => s.hydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const needsRoleSelection = useAuthStore((s) => s.needsRoleSelection);

  const isSpecialistAccount = Boolean(accessToken && user?.role === 'specialist');
  const { spState, isResolvingRole } = useSpecialistMode();

  useEffect(() => {
    if (!hydrated) return;

    const segList = segments as string[];
    const rootSeg = segList[0];
    const subSeg = segList[1];

    // Allow splash (index) and maintenance screens without interfering.
    if (!rootSeg || rootSeg === 'maintenance') return;

    const inAuthGroup = rootSeg === '(auth)';

    // 1. Unauthenticated users must sign in with Google before seeing any inner content.
    if (!accessToken || !user) {
      if (!inAuthGroup || subSeg !== 'login') {
        router.replace('/(auth)/login');
      }
      return;
    }

    // 2. First-time Google users who haven't picked a role yet.
    if (needsRoleSelection) {
      if (!(inAuthGroup && subSeg === 'role-select')) {
        router.replace('/(auth)/role-select');
      }
      return;
    }

    // 3. Specialist accounts must verify phone & submit their application before using tabs.
    if (isSpecialistAccount) {
      if (!user.phoneVerified) {
        if (!(inAuthGroup && subSeg === 'verify-phone')) {
          router.replace({
            pathname: '/(auth)/verify-phone',
            params: { mode: 'specialist' },
          });
        }
        return;
      }

      if (!isResolvingRole && spState === 'none') {
        const onRegisterFlow =
          rootSeg === 'specialist' && (subSeg === 'register' || subSeg === 'success');
        if (!onRegisterFlow) {
          router.replace('/specialist/register');
        }
        return;
      }

      if (inAuthGroup) {
        router.replace('/(tabs)/specialist');
      }
      return;
    }

    // 4. Client accounts: keep out of login/role-select, allow verify-phone & profile-setup.
    if (inAuthGroup && subSeg !== 'verify-phone' && subSeg !== 'profile-setup') {
      router.replace('/(tabs)');
    }
  }, [
    hydrated,
    accessToken,
    user,
    needsRoleSelection,
    isSpecialistAccount,
    isResolvingRole,
    spState,
    segments,
    router,
  ]);

  return null;
}

export default function RootLayout() {
  const router = useRouter();
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const { colors, isDark } = useTheme();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    configureGoogleSignIn();
    void hydrate();
    void hydrateTheme();
    const unsub = NetInfo.addEventListener((state) => {
      setOffline(state.isConnected === false);
    });
    api
      .get<AppConfig>('/config')
      .then((cfg) => {
        if (cfg.maintenance?.enabled) {
          router.replace({
            pathname: '/maintenance',
            params: { mode: 'maintenance', message: cfg.maintenance.message },
          });
        }
      })
      .catch(() => {});
    return () => unsub();
  }, [hydrate, hydrateTheme, router]);

  return (
    <SafeAreaProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.background} />
      <QueryClientProvider client={queryClient}>
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <OfflineBanner visible={offline} />
          <AuthNavigationGuard />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </View>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
