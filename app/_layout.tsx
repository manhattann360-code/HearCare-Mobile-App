import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import '@/i18n';
import { useAuthStore } from '@/store/useAuthStore';
import { useThemeStore } from '@/store/useThemeStore';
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

export default function RootLayout() {
  const router = useRouter();
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const { colors, isDark } = useTheme();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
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
