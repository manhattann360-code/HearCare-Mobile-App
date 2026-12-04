import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { SpecialistMe, User } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function OtpVerifyScreen() {
  const router = useRouter();
  const { phone, devCode, redirectTo } = useLocalSearchParams<{
    phone: string;
    devCode?: string;
    redirectTo?: string;
  }>();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const setSession = useAuthStore((s) => s.setSession);

  const [code, setCode] = useState('');
  const [hint, setHint] = useState(devCode || '');
  const [seconds, setSeconds] = useState(45);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (seconds <= 0) return;
    const tmr = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(tmr);
  }, [seconds]);

  const onVerify = async () => {
    if (code.trim().length < 4) {
      setError(t('auth.otpInvalid'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{
        accessToken: string;
        refreshToken: string;
        user: User;
        isNewUser: boolean;
      }>('/auth/verify-otp', { phone, code: code.trim() });

      await setSession(res.accessToken, res.refreshToken, res.user);
      const spMe = await queryClient
        .fetchQuery({
          queryKey: ['specialist-me', res.accessToken],
          queryFn: () => api.get<SpecialistMe>('/specialist/me'),
        })
        .catch(() => null);
      const isSp = Boolean(spMe && spMe.state !== 'none');
      const isPatientOnlyRedirect = Boolean(
        redirectTo &&
          (redirectTo.startsWith('/(tabs)/bookings') ||
            redirectTo.startsWith('/(tabs)/doctors') ||
            redirectTo.startsWith('/find') ||
            redirectTo.startsWith('/screening')),
      );

      if (isSp) {
        router.replace((isPatientOnlyRedirect ? '/(tabs)/specialist' : redirectTo || '/(tabs)') as any);
      } else if (res.isNewUser && !res.user.name) {
        router.replace({
          pathname: '/(auth)/profile-setup',
          params: { redirectTo: redirectTo ?? '' },
        });
      } else if (redirectTo) {
        router.replace(redirectTo as any);
      } else {
        router.replace('/(tabs)');
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    setError('');
    try {
      const res = await api.post<{ ok: boolean; devCode?: string }>('/auth/request-otp', { phone });
      setHint(res.devCode ?? '');
      setSeconds(45);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 6 }}>
          <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>
            {t('auth.otpTitle')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant }]}>
            {t('auth.otpSentTo', { phone })}
          </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
              {t('auth.changeNumber')}
            </Text>
          </Pressable>
        </View>

        {!!hint && (
          <View style={styles.devBox}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
              {t('auth.devSmsCode', { code: hint })}
            </Text>
          </View>
        )}

        <View>
          <TextInput
            value={code}
            onChangeText={(v) => {
              setError('');
              setCode(v.replace(/\D/g, '').slice(0, 6));
            }}
            keyboardType="number-pad"
            keyboardAppearance={isDark ? 'dark' : 'light'}
            maxLength={6}
            autoFocus
            accessibilityLabel={t('auth.otpTitle')}
            style={styles.hiddenInput}
          />
          <View style={styles.boxesRow}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const char = code[i] ?? '';
              const active = code.length === i;
              return (
                <View key={i} style={[styles.box, active && styles.boxActive, !!error && styles.boxError]}>
                  <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onSurface }]}>{char}</Text>
                </View>
              );
            })}
          </View>
          {!!error && (
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.error, marginTop: 8 }]}>{error}</Text>
          )}
        </View>

        <View style={{ alignItems: 'center' }}>
          {seconds > 0 ? (
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {t('auth.resendIn', { sec: seconds })}
            </Text>
          ) : (
            <Pressable onPress={onResend}>
              <Text style={[TYPOGRAPHY.labelLg, { color: colors.primary }]}>
                {t('auth.resendNow')}
              </Text>
            </Pressable>
          )}
        </View>

        <Button label={t('auth.verify')} loading={loading} onPress={onVerify} />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 20,
    },
    devBox: {
      padding: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
    },
    hiddenInput: {
      position: 'absolute',
      opacity: 0.01,
      height: 56,
      width: '100%',
      zIndex: 2,
    },
    boxesRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
    },
    box: {
      flex: 1,
      height: 58,
      borderRadius: RADIUS.default,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxActive: {
      borderColor: colors.primary,
      borderWidth: 2,
    },
    boxError: {
      borderColor: colors.error,
    },
  });
