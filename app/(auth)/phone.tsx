import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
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

export default function PhoneEntryScreen() {
  const router = useRouter();
  const { redirectTo } = useLocalSearchParams<{ redirectTo?: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSend = async () => {
    const normalized = normalizeTzPhone(phone);
    if (!normalized) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    if (!consent) {
      setError(t('auth.consentRequired'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ ok: boolean; devCode?: string }>('/auth/request-otp', {
        phone: normalized,
      });
      router.push({
        pathname: '/(auth)/otp',
        params: {
          phone: normalized,
          devCode: res.devCode ?? '',
          redirectTo: redirectTo ?? '',
        },
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 8 }}>
            <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>
              {t('auth.phoneTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant }]}>
              {t('auth.phoneHelp')}
            </Text>
          </View>

          <Input
            leftPrefix="TZ +255"
            placeholder={t('auth.phonePlaceholder')}
            keyboardType="phone-pad"
            autoFocus
            value={phone}
            onChangeText={(v) => {
              setError('');
              setPhone(v);
            }}
            error={error || undefined}
          />

          <Pressable
            onPress={() => setConsent((c) => !c)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent }}
            style={styles.consentRow}
          >
            <View style={[styles.checkBox, consent && styles.checkBoxOn]}>
              {consent && <AppIcon name="check" size={18} color={colors.onPrimary} />}
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
              {t('auth.consent')}
            </Text>
          </Pressable>

          <Button label={t('auth.sendCode')} loading={loading} onPress={onSend} />

          <View style={styles.privacyRow}>
            <AppIcon name="lock" size={18} color={colors.onSurfaceVariant} />
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
              {t('auth.privacyNote')}
            </Text>
          </View>

          <View style={styles.specialistDivider}>
            <View style={styles.divLine} />
          </View>

          <Pressable
            onPress={() => router.push('/specialist/register')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.specialistCard,
              pressed && { borderColor: colors.primary },
            ]}
          >
            <View style={styles.specialistIcon}>
              <AppIcon name="medical_services" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                {t('specialist.authPromptTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                {t('specialist.authPromptCta')}
              </Text>
            </View>
            <AppIcon name="chevron_right" size={20} color={colors.primary} />
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 20,
    },
    consentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: SPACING.tapMin,
    },
    checkBox: {
      width: 28,
      height: 28,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkBoxOn: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    privacyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    specialistDivider: {
      paddingVertical: 4,
    },
    divLine: {
      height: 1,
      backgroundColor: colors.outlineVariant,
    },
    specialistCard: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      padding: SPACING.md,
    },
    specialistIcon: {
      width: 42,
      height: 42,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
