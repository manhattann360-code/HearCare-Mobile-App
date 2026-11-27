import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/useAuthStore';
import { HearCareLogo } from '@/components/HearCareLogo';
import {
  RADIUS,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function SplashScreen() {
  const router = useRouter();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);
  const hydrated = useAuthStore((s) => s.hydrated);
  const onboarded = useAuthStore((s) => s.onboarded);

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      router.replace(onboarded ? '/(tabs)' : '/(auth)/language');
    }, 1500);

    if (hydrated) {
      clearTimeout(fallbackTimer);
      const t = setTimeout(() => {
        router.replace(onboarded ? '/(tabs)' : '/(auth)/language');
      }, 500);
      return () => clearTimeout(t);
    }

    return () => clearTimeout(fallbackTimer);
  }, [hydrated, onboarded, router]);

  return (
    <SafeAreaView style={styles.container}>
      <View />
      <View style={styles.center}>
        <View style={[styles.logoBox, cardShadow]}>
          <HearCareLogo size={56} />
        </View>
        <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>HearCare</Text>
        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, textAlign: 'center' }]}>
          Hearing care, closer to you
        </Text>
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onPrimaryContainer, textAlign: 'center' }]}>
          Huduma ya kusikia karibu nawe
        </Text>
      </View>
      <View style={styles.footer}>
        <View style={styles.track}>
          <View style={styles.fill} />
        </View>
        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>Tanzania</Text>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.primaryContainer,
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 24,
    },
    center: {
      alignItems: 'center',
      gap: 12,
    },
    logoBox: {
      width: 96,
      height: 96,
      borderRadius: RADIUS.xl,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    footer: {
      width: 180,
      alignItems: 'center',
      gap: 8,
      paddingBottom: 16,
    },
    track: {
      width: '100%',
      height: 6,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outlineVariant,
      overflow: 'hidden',
    },
    fill: {
      width: '45%',
      height: '100%',
      borderRadius: RADIUS.full,
      backgroundColor: colors.primary,
    },
  });
