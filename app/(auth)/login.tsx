import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { api, ApiError } from '@/api/client';
import type { Lang, SpecialistMe, User, UserRole } from '@/api/types';
import { signInWithGoogleNative } from '@/auth/google';
import { useAuthStore } from '@/store/useAuthStore';
import { HearCareLogo } from '@/components/HearCareLogo';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

interface GoogleAuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
  isNewUser: boolean;
  needsRoleSelection: boolean;
}

export default function LoginScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const language = useAuthStore((s) => s.language);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const setSession = useAuthStore((s) => s.setSession);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const [busyMode, setBusyMode] = useState<'general' | 'specialist' | null>(null);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async (requestedRole?: UserRole) => {
    setError('');
    setBusyMode(requestedRole === 'specialist' ? 'specialist' : 'general');
    try {
      const outcome = await signInWithGoogleNative();
      if (outcome.status === 'cancelled') {
        return;
      }
      if (outcome.status === 'error') {
        setError(outcome.message);
        return;
      }

      const res = await api.post<GoogleAuthResponse>('/auth/google', {
        idToken: outcome.idToken,
        ...(requestedRole ? { role: requestedRole } : {}),
      });

      await completeOnboarding();
      await setSession(res.accessToken, res.refreshToken, res.user, {
        needsRoleSelection: res.needsRoleSelection,
      });

      if (res.needsRoleSelection) {
        router.replace('/(auth)/role-select');
        return;
      }

      if (res.user.role === 'specialist') {
        if (!res.user.phoneVerified) {
          router.replace({
            pathname: '/(auth)/verify-phone',
            params: { mode: 'specialist' },
          });
          return;
        }
        try {
          const sp = await api.get<SpecialistMe>('/specialist/me');
          if (sp.state === 'none') {
            router.replace('/specialist/register');
          } else {
            router.replace('/(tabs)/specialist');
          }
        } catch {
          router.replace('/(tabs)/specialist');
        }
        return;
      }

      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top bar: language switch */}
        <View style={styles.topRow}>
          <View style={styles.brandBadge}>
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>HearCare Tanzania</Text>
          </View>
          <View style={styles.langPill} accessibilityRole="radiogroup" accessibilityLabel={t('home.langSwitchLabel')}>
            {(['en', 'sw'] as Lang[]).map((code) => {
              const active = language === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => void setLanguage(code)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.langBtn, active && { backgroundColor: colors.primary }]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelSm,
                      { color: active ? colors.onPrimary : colors.onSurfaceVariant },
                    ]}
                  >
                    {code.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.logoFrame}>
            <HearCareLogo size={52} />
          </View>
          <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground, textAlign: 'center' }]}>
            {t('auth.loginHeadline')}
          </Text>
          <Text
            style={[
              TYPOGRAPHY.bodyLg,
              { color: colors.onSurfaceVariant, textAlign: 'center', maxWidth: 320 },
            ]}
          >
            {t('auth.loginSubtitle')}
          </Text>
        </View>

        {/* Error banner */}
        {!!error && (
          <View style={styles.errorBox} accessibilityRole="alert">
            <AppIcon name="error_outline" size={20} color={colors.error} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.error, flex: 1 }]}>{error}</Text>
          </View>
        )}

        {/* Primary CTA: Continue with Google */}
        <View style={styles.actionsSection}>
          <Pressable
            onPress={() => void handleGoogleSignIn()}
            disabled={busyMode !== null}
            accessibilityRole="button"
            accessibilityLabel={t('auth.continueWithGoogle')}
            style={({ pressed }) => [
              styles.googlePrimaryBtn,
              pressed && { opacity: 0.9 },
              busyMode !== null && { opacity: 0.7 },
            ]}
          >
            {busyMode === 'general' ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <>
                <View style={styles.googleIconWrap}>
                  <Ionicons name="logo-google" size={20} color={colors.primary} />
                </View>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onPrimary }]}>
                  {t('auth.continueWithGoogle')}
                </Text>
              </>
            )}
          </Pressable>

          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center', fontSize: 13 }]}>
            {t('auth.noPhoneNeededNote')}
          </Text>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
              {t('auth.orDivider')}
            </Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Secondary: Register as Clinic / ENT / Audiologist */}
          <Pressable
            onPress={() => void handleGoogleSignIn('specialist')}
            disabled={busyMode !== null}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.specialistCard,
              pressed && { borderColor: colors.primary },
              busyMode !== null && { opacity: 0.7 },
            ]}
          >
            <View style={styles.specialistIcon}>
              {busyMode === 'specialist' ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : (
                <AppIcon name="medical_services" size={22} color={colors.primary} />
              )}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, fontSize: 16 }]}>
                {t('auth.registerAsClinicTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                {t('auth.registerAsClinicSub')}
              </Text>
            </View>
            <AppIcon name="chevron_right" size={22} color={colors.primary} />
          </Pressable>
        </View>

        <View style={styles.footer}>
          <AppIcon name="lock" size={14} color={colors.onSurfaceVariant} />
          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
            {t('auth.privacyNote')}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      flexGrow: 1,
      paddingHorizontal: SPACING.page,
      paddingTop: SPACING.md,
      paddingBottom: SPACING.xl,
      justifyContent: 'space-between',
      gap: SPACING.xl,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    brandBadge: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
    },
    langPill: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      gap: 4,
    },
    langBtn: {
      minWidth: 44,
      minHeight: 36,
      borderRadius: RADIUS.full,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 10,
    },
    hero: {
      alignItems: 'center',
      gap: 12,
      paddingTop: SPACING.md,
    },
    logoFrame: {
      width: 88,
      height: 88,
      borderRadius: RADIUS.xl,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: SPACING.md,
      borderRadius: RADIUS.default,
      backgroundColor: colors.errorContainer,
      borderWidth: 1,
      borderColor: colors.error,
    },
    actionsSection: {
      gap: SPACING.md,
    },
    googlePrimaryBtn: {
      minHeight: 56,
      borderRadius: RADIUS.default,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      paddingHorizontal: SPACING.lg,
    },
    googleIconWrap: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginVertical: 4,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.outlineVariant,
    },
    specialistCard: {
      minHeight: 76,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.surface,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      padding: SPACING.md,
    },
    specialistIcon: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingTop: SPACING.sm,
    },
  });
