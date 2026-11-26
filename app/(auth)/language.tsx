import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/useAuthStore';
import type { Lang } from '@/api/types';
import { HearCareLogo } from '@/components/HearCareLogo';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function LanguageWelcomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const current = useAuthStore((s) => s.language);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);
  const [selected, setSelected] = useState<Lang>(current);

  const pick = async (lang: Lang) => {
    setSelected(lang);
    await setLanguage(lang);
  };

  const onContinue = async () => {
    await setLanguage(selected);
    await completeOnboarding();
    router.replace('/(tabs)');
  };

  const onSignIn = async () => {
    await setLanguage(selected);
    await completeOnboarding();
    router.push('/(auth)/phone');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <View style={styles.heroCircle}>
            <HearCareLogo size={54} />
          </View>
          <Text style={[TYPOGRAPHY.headlineLg, { color: COLORS.onBackground, textAlign: 'center' }]}>
            {t('auth.welcomeTitle')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyLg, { color: COLORS.onSurfaceVariant, textAlign: 'center' }]}>
            {t('auth.chooseLanguage')}
          </Text>
        </View>

        <View style={{ gap: 12 }}>
          {(
            [
              { code: 'en' as Lang, label: 'English', sub: 'Use HearCare in English' },
              { code: 'sw' as Lang, label: 'Kiswahili', sub: 'Tumia HearCare kwa Kiswahili' },
            ]
          ).map((item) => {
            const active = selected === item.code;
            return (
              <Pressable
                key={item.code}
                onPress={() => void pick(item.code)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.langCard, active && styles.langCardActive]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>{item.label}</Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant }]}>{item.sub}</Text>
                </View>
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active && <AppIcon name="check" size={16} color={COLORS.onPrimary} />}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: 12, marginTop: 'auto', paddingTop: 16 }}>
          <Button label={`${t('common.continue')} / Endelea`} onPress={() => void onContinue()} />
          <Button
            label={t('auth.signInPhone')}
            variant="secondary"
            onPress={() => void onSignIn()}
          />
          <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant, textAlign: 'center' }]}>
            {t('auth.guestNote')}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: {
    flexGrow: 1,
    padding: SPACING.page,
    gap: 24,
  },
  hero: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 20,
  },
  heroCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  langCard: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    borderWidth: 2,
    borderColor: COLORS.outline,
    padding: SPACING.lg,
  },
  langCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryContainer,
  },
  radio: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.outline,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
});
