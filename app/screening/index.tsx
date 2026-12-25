import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { api } from '@/api/client';
import { useAuthStore } from '@/store/useAuthStore';
import { useScreeningSessionStore } from '@/store/useScreeningSessionStore';
import { evaluateAudiometryLocally } from '@/screening/clinicalGrading';
import { saveLocalScreening } from '@/utils/localScreenings';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

function triggerSelectionHaptic() {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => {});
}

export default function ScreeningLandingScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const lang = useAuthStore((s) => s.language);
  const user = useAuthStore((s) => s.user);
  const resetSession = useScreeningSessionStore((s) => s.reset);

  const [selectedRedFlags, setSelectedRedFlags] = useState<string[]>([]);
  const [submittingUrgent, setSubmittingUrgent] = useState(false);

  const hasRedFlags = selectedRedFlags.length > 0;

  const toggleRedFlag = (id: string) => {
    triggerSelectionHaptic();
    setSelectedRedFlags((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleStart = async () => {
    if (!user?.phoneVerified) {
      router.push({
        pathname: '/(auth)/verify-phone',
        params: { mode: 'screening', redirectTo: '/screening' },
      });
      return;
    }
    if (hasRedFlags) {
      setSubmittingUrgent(true);
      const urgentInput = {
        leftThresholds: {
          125: 25,
          250: 25,
          500: 25,
          1000: 25,
          2000: 25,
          4000: 25,
          6000: 25,
          8000: 25,
        },
        rightThresholds: {
          125: 25,
          250: 25,
          500: 25,
          1000: 25,
          2000: 25,
          4000: 25,
          6000: 25,
          8000: 25,
        },
        redFlags: selectedRedFlags,
        ambientNoiseDb: 34,
        ambientNoiseZone: 'quiet' as const,
        headphoneProfile: 'in_ear_wired' as const,
        falsePositives: 0,
        profile: {
          name: user?.name || t('passport.defaultPatient'),
          age: null,
          relation: 'self' as const,
        },
      };

      try {
        const res = await api.post<any>(
          '/screening/audiometry',
          {
            ...urgentInput,
            guestId: user ? undefined : `guest-${Date.now()}`,
          },
          undefined,
           12000,
        );
        await saveLocalScreening(res);
        router.replace({
          pathname: '/screening/results',
          params: { resultData: JSON.stringify(res) },
        });
      } catch {
        const localRes = evaluateAudiometryLocally(urgentInput, lang);
        await saveLocalScreening(localRes);
        router.replace({
          pathname: '/screening/results',
          params: { resultData: JSON.stringify(localRes) },
        });
      } finally {
        setSubmittingUrgent(false);
      }
      return;
    }

    resetSession();
    router.push('/screening/headphone-check');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('screening.title')} />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header Hero */}
        <View style={styles.heroBox}>
          <View style={styles.iconCircle}>
            <AppIcon name="graphic_eq" size={34} color={colors.primary} />
          </View>
          <Text style={[TYPOGRAPHY.headlineMd, { color: colors.onBackground, textAlign: 'center' }]}>
            {t('screening.title')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
            {t('screening.subtitle')}
          </Text>
        </View>

        {/* Clinical Disclaimer Box */}
        <Card soft style={styles.disclaimerCard}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <AppIcon name="info" size={22} color={colors.primary} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                {t('screening.disclaimerBoxTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, lineHeight: 20 }]}>
                {t('screening.disclaimerNotice')}
              </Text>
            </View>
          </View>
        </Card>

        {/* 3-Step Roadmap */}
        <Card style={{ gap: 14 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('screening.readyTitle')}
          </Text>

          {[t('screening.ready1'), t('screening.ready2'), t('screening.ready3')].map((text, idx) => (
            <View key={idx} style={styles.stepRow}>
              <View style={styles.stepNum}>
                <Text style={[styles.stepNumText, styles.tabularNums]}>{idx + 1}</Text>
              </View>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
                {text}
              </Text>
            </View>
          ))}
        </Card>

        {/* 2-Item Urgent Safety Gate */}
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="warning" size={20} color={colors.warning} />
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('screening.urgentTitle')}
            </Text>
          </View>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {t('screening.urgentPrompt')}
          </Text>

          <Pressable
            onPress={() => toggleRedFlag('sudden_loss')}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selectedRedFlags.includes('sudden_loss') }}
            style={[
              styles.flagBox,
              selectedRedFlags.includes('sudden_loss') && styles.flagBoxSelected,
            ]}
          >
            <AppIcon
              name={selectedRedFlags.includes('sudden_loss') ? 'check_box' : 'check_box_outline_blank'}
              size={22}
              color={selectedRedFlags.includes('sudden_loss') ? colors.error : colors.onSurfaceVariant}
            />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
              {t('screening.redFlagSuddenLoss')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => toggleRedFlag('pain_discharge')}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selectedRedFlags.includes('pain_discharge') }}
            style={[
              styles.flagBox,
              selectedRedFlags.includes('pain_discharge') && styles.flagBoxSelected,
            ]}
          >
            <AppIcon
              name={selectedRedFlags.includes('pain_discharge') ? 'check_box' : 'check_box_outline_blank'}
              size={22}
              color={selectedRedFlags.includes('pain_discharge') ? colors.error : colors.onSurfaceVariant}
            />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
              {t('screening.redFlagPainDischarge')}
            </Text>
          </Pressable>
        </Card>
      </ScrollView>

      {/* Primary CTA pinned so it is always reachable */}
      <View style={styles.footer}>
        <Button
          label={hasRedFlags ? t('screening.urgentGuidanceBtn') : t('screening.startBtn')}
          onPress={() => void handleStart()}
          loading={submittingUrgent}
          icon={hasRedFlags ? 'medical_services' : 'headphones'}
        />
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: SPACING.lg,
      gap: SPACING.md,
      paddingBottom: SPACING.lg,
    },
    footer: {
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.md,
      paddingBottom: SPACING.sm,
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    heroBox: {
      alignItems: 'center',
      gap: 10,
      marginTop: SPACING.xs,
    },
    iconCircle: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disclaimerCard: {
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    stepRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    stepNum: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepNumText: {
      ...TYPOGRAPHY.labelMd,
      color: colors.onSurface,
    },
    flagBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      borderColor: colors.outline,
      minHeight: 56,
    },
    flagBoxSelected: {
      borderColor: colors.error,
      backgroundColor: colors.errorContainer,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
