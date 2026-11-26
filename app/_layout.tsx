import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import {
  useFonts,
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import '@/i18n';
import { useAuthStore } from '@/store/useAuthStore';
import { api } from '@/api/client';
import type { AppConfig } from '@/api/types';
import { OfflineBanner } from '@/components/StateViews';
import { COLORS } from '@/theme/tokens';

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
  const [offline, setOffline] = useState(false);

  const [fontsLoaded] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold,
  });

  useEffect(() => {
    void hydrate();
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
  }, [hydrate, router]);

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: COLORS.background }} />;
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>
          <OfflineBanner visible={offline} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }} />
        </View>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
