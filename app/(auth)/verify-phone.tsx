import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { SpecialistMe, User } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { normalizeTzPhone } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function VerifyPhoneScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const params = useLocalSearchParams<{
    mode?: 'specialist' | 'screening' | 'booking' | 'general';
    redirectTo?: string;
  }>();
  const mode = params.mode ?? 'general';
  const isSpecialistFlow = mode === 'specialist';

  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [e164, setE164] = useState('');
  const [code, setCode] = useState('');
  const [devHint, setDevHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const reasonText =
    mode === 'specialist'
      ? t('auth.verifyPhoneSpecialistBody')
      : mode === 'screening'
        ? t('auth.verifyPhoneScreeningBody')
        : mode === 'booking'
          ? t('auth.verifyPhoneBookingBody')
          : t('auth.verifyPhoneGeneralBody');

  const sendOtp = async () => {
    const normalized = normalizeTzPhone(phoneInput);
    if (!normalized) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ ok: boolean; devCode?: string }>('/auth/phone/request-otp', {
        phone: normalized,
      });
      setE164(normalized);
      setDevHint(res.devCode ?? null);
      setCooldown(30);
      setStep('otp');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    if (cooldown > 0 || !e164) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ ok: boolean; devCode?: string }>('/auth/phone/request-otp', {
        phone: e164,
      });
      setDevHint(res.devCode ?? null);
      setCooldown(30);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (code.trim().length < 4) {
      setError(t('auth.otpInvalid'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ user: User; linkedExistingSpecialist?: boolean }>(
        '/auth/phone/verify-otp',
        { phone: e164, code: code.trim() },
      );
      setUser(res.user);
      await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });

      if (res.user.role === 'specialist' || isSpecialistFlow) {
        try {
          const sp = await api.get<SpecialistMe>('/specialist/me');
          if (sp.state === 'none') {
            router.replace('/specialist/register');
          } else {
            router.replace('/(tabs)/specialist');
          }
        } catch {
          router.replace('/specialist/register');
        }
        return;
      }

      if (params.redirectTo) {
        router.replace(params.redirectTo as any);
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('auth.verifyPhoneTitle')} hideBack={isSpecialistFlow} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!!user?.email && (
            <View style={styles.accountRow}>
              <AppIcon name="account_circle" size={18} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer, flex: 1 }]} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          )}

          {step === 'phone' ? (
            <View style={{ gap: SPACING.md }}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                {t('auth.phoneTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant }]}>
                {reasonText}
              </Text>
              <Input
                label={t('auth.phoneTitle')}
                leftPrefix="+255"
                placeholder={t('auth.phonePlaceholder')}
                keyboardType="phone-pad"
                value={phoneInput}
                onChangeText={(v) => {
                  setError('');
                  setPhoneInput(v);
                }}
                error={error || undefined}
              />
              <Button label={t('auth.sendCode')} loading={loading} onPress={() => void sendOtp()} />
            </View>
          ) : (
            <View style={{ gap: SPACING.md }}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                {t('auth.otpTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant }]}>
                {t('auth.otpSentTo', { phone: e164 })}
              </Text>
              {!!devHint && (
                <View style={styles.devBox}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                    {t('auth.devSmsCode', { code: devHint })}
                  </Text>
                </View>
              )}
              <Input
                label={t('auth.otpTitle')}
                placeholder="000000"
                keyboardType="number-pad"
                maxLength={6}
                value={code}
                onChangeText={(v) => {
                  setError('');
                  setCode(v);
                }}
                error={error || undefined}
              />
              <Button label={t('auth.verify')} loading={loading} onPress={() => void verifyOtp()} />
              <View style={styles.otpActions}>
                <Pressable
                  onPress={() => {
                    setStep('phone');
                    setCode('');
                    setError('');
                  }}
                  style={styles.linkBtn}
                >
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                    {t('auth.changeNumber')}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={cooldown > 0 || loading}
                  onPress={() => void resendOtp()}
                  style={styles.linkBtn}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelMd,
                      { color: cooldown > 0 ? colors.onSurfaceVariant : colors.primary },
                    ]}
                  >
                    {cooldown > 0 ? t('auth.resendIn', { sec: cooldown }) : t('auth.resendNow')}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {isSpecialistFlow && (
            <View style={{ marginTop: 'auto', paddingTop: SPACING.lg }}>
              <Button
                label={t('auth.switchAccount')}
                variant="ghost"
                onPress={async () => {
                  await logout();
                  router.replace('/(auth)/login');
                }}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      flexGrow: 1,
      padding: SPACING.page,
      gap: SPACING.lg,
    },
    accountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: RADIUS.default,
      backgroundColor: colors.primaryContainer,
    },
    devBox: {
      padding: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
    },
    otpActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
    },
    linkBtn: {
      minHeight: 44,
      justifyContent: 'center',
    },
  });
