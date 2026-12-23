import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);
  const hydrated = useAuthStore((s) => s.hydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const needsRoleSelection = useAuthStore((s) => s.needsRoleSelection);

  useEffect(() => {
    if (!hydrated) return;

    const timer = setTimeout(() => {
      if (!accessToken || !user) {
        router.replace('/(auth)/login');
      } else if (needsRoleSelection) {
        router.replace('/(auth)/role-select');
      } else if (user.role === 'specialist' && !user.phoneVerified) {
        router.replace({ pathname: '/(auth)/verify-phone', params: { mode: 'specialist' } });
      } else if (user.role === 'specialist') {
        router.replace('/(tabs)/specialist');
      } else {
        router.replace('/(tabs)');
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [hydrated, accessToken, user, needsRoleSelection, router]);

  return (
    <SafeAreaView style={styles.container}>
      <View />
      <View style={styles.center}>
        <View style={[styles.logoBox, cardShadow]}>
          <HearCareLogo size={56} />
        </View>
        <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>HearCare</Text>
        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, textAlign: 'center' }]}>
          {t('common.tagline')}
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
