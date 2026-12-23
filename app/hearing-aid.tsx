import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type {
  HearingAidCheck,
  HearingAidComfort,
  HearingAidProblem,
  HearingAidSound,
  User,
} from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { formatLongDate } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Card, Pill } from '@/components/Card';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { AppIcon } from '@/components/AppIcon';
import { NeedHelpButton } from '@/components/NeedHelpSheet';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const SOUND_OPTIONS: { key: HearingAidSound; labelKey: string }[] = [
  { key: 'clear', labelKey: 'followUp.soundClear' },
  { key: 'too_loud', labelKey: 'followUp.soundTooLoud' },
  { key: 'too_soft', labelKey: 'followUp.soundTooSoft' },
  { key: 'distorted', labelKey: 'followUp.soundDistorted' },
  { key: 'uncomfortable', labelKey: 'followUp.soundUncomfortable' },
];

const PROBLEM_OPTIONS: { key: HearingAidProblem; labelKey: string }[] = [
  { key: 'whistling_feedback', labelKey: 'followUp.probWhistling' },
  { key: 'not_working', labelKey: 'followUp.probNotWorking' },
  { key: 'battery_charging', labelKey: 'followUp.probBattery' },
  { key: 'bluetooth_phone', labelKey: 'followUp.probBluetooth' },
  { key: 'ear_mould', labelKey: 'followUp.probEarMould' },
  { key: 'insertion_removal', labelKey: 'followUp.probInsertion' },
  { key: 'other', labelKey: 'followUp.probOther' },
];

export default function HearingAidScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);

  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);
  const setUser = useAuthStore((s) => s.setUser);

  const [dailyHours, setDailyHours] = useState(8);
  const [comfort, setComfort] = useState<HearingAidComfort>('comfortable');
  const [sound, setSound] = useState<HearingAidSound>('clear');
  const [problems, setProblems] = useState<HearingAidProblem[]>([]);
  const [otherProblemNote, setOtherProblemNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const historyQuery = useQuery({
    queryKey: ['hearing-aid-checks', accessToken],
    queryFn: () => api.get<HearingAidCheck[]>('/me/hearing-aid-checks'),
    enabled: !!accessToken && Boolean(user?.usesHearingAid),
  });

  const toggleUsesHearingAid = async (value: boolean) => {
    if (!accessToken) {
      router.push({ pathname: '/(auth)/phone', params: { redirectTo: '/hearing-aid' } });
      return;
    }
    try {
      const updated = await api.patch<User>('/me', { usesHearingAid: value });
      setUser(updated);
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    }
  };

  const toggleProblem = (key: HearingAidProblem) => {
    setProblems((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  };

  const handleSubmit = async () => {
    if (!accessToken) {
      router.push({ pathname: '/(auth)/phone', params: { redirectTo: '/hearing-aid' } });
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/me/hearing-aid-checks', {
        dailyHours,
        comfort,
        sound,
        problems,
        otherProblemNote: otherProblemNote.trim() || undefined,
      });
      setProblems([]);
      setOtherProblemNote('');
      void qc.invalidateQueries({ queryKey: ['hearing-aid-checks'] });
      Alert.alert(t('followUp.aidCheckSentTitle'), t('followUp.aidCheckSentBody'));
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setSubmitting(false);
    }
  };

  const comfortOptions: { key: HearingAidComfort; label: string; icon: string; tone: string }[] = [
    { key: 'comfortable', label: t('followUp.comfortComfortable'), icon: 'sentiment_satisfied', tone: colors.success },
    { key: 'some_discomfort', label: t('followUp.comfortSome'), icon: 'sentiment_neutral', tone: colors.warning },
    { key: 'very_uncomfortable', label: t('followUp.comfortVery'), icon: 'sentiment_dissatisfied', tone: colors.error },
  ];

  const isHearingAidUser = Boolean(user?.usesHearingAid);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('followUp.hearingAidCheckTitle')} right={<NeedHelpButton compact />} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {!isHearingAidUser ? (
          <Card style={[styles.heroCard, cardShadow]}>
            <View style={styles.heroIconBox}>
              <AppIcon name="hearing_aid" size={28} color={colors.primary} />
            </View>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface }]}>
              {t('followUp.hearingAidCheckTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {t('followUp.usesHearingAidHint')}
            </Text>
            <View style={styles.switchRow}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, flex: 1 }]}>
                {t('followUp.usesHearingAidToggle')}
              </Text>
              <Switch
                value={false}
                onValueChange={(v) => void toggleUsesHearingAid(v)}
                trackColor={{ false: colors.outline, true: colors.primary }}
              />
            </View>
          </Card>
        ) : (
          <>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {t('followUp.hearingAidCheckSub')}
            </Text>

            {/* Daily Use */}
            <Card style={{ gap: SPACING.sm }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.dailyUseLabel')}
              </Text>
              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => setDailyHours((h) => Math.max(0, h - 1))}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                >
                  <AppIcon name="remove" size={22} color={colors.primary} />
                </Pressable>
                <View style={styles.hoursDisplay}>
                  <Text style={[TYPOGRAPHY.headlineMd, styles.tabularNums, { color: colors.primary }]}>
                    {dailyHours}
                  </Text>
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                    {t('followUp.hoursPerDay')}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setDailyHours((h) => Math.min(24, h + 1))}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                >
                  <AppIcon name="add" size={22} color={colors.primary} />
                </Pressable>
              </View>
            </Card>

            {/* Comfort */}
            <Card style={{ gap: SPACING.sm }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.comfortLabel')}
              </Text>
              <View style={{ gap: SPACING.xs }}>
                {comfortOptions.map((opt) => {
                  const active = comfort === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setComfort(opt.key)}
                      style={[styles.fullChoice, active && styles.choiceActive]}
                    >
                      <AppIcon
                        name={opt.icon}
                        size={22}
                        color={active ? colors.onPrimary : opt.tone}
                      />
                      <Text
                        style={[
                          TYPOGRAPHY.labelMd,
                          { color: active ? colors.onPrimary : colors.onSurface },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            {/* Sound */}
            <Card style={{ gap: SPACING.sm }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.soundLabel')}
              </Text>
              <View style={styles.chipWrap}>
                {SOUND_OPTIONS.map((opt) => {
                  const active = sound === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setSound(opt.key)}
                      style={[styles.chip, active && styles.choiceActive]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.labelMd,
                          { color: active ? colors.onPrimary : colors.onSurface },
                        ]}
                      >
                        {t(opt.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            {/* Problems */}
            <Card style={{ gap: SPACING.sm }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.problemsLabel')}
              </Text>
              <View style={styles.chipWrap}>
                {PROBLEM_OPTIONS.map((opt) => {
                  const active = problems.includes(opt.key);
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => toggleProblem(opt.key)}
                      style={[styles.chip, active && styles.choiceActive]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.labelMd,
                          { color: active ? colors.onPrimary : colors.onSurface },
                        ]}
                      >
                        {t(opt.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Input
                placeholder={t('followUp.otherProblemPlaceholder')}
                value={otherProblemNote}
                onChangeText={setOtherProblemNote}
                multiline
                numberOfLines={2}
              />
            </Card>

            <Button
              label={t('followUp.reportAidProblemBtn')}
              icon="build"
              loading={submitting}
              onPress={() => void handleSubmit()}
            />

            {/* Recent Checks */}
            {(historyQuery.data?.length ?? 0) > 0 && (
              <View style={{ gap: SPACING.sm, marginTop: SPACING.sm }}>
                <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                  {t('followUp.recentAidChecks')}
                </Text>
                {historyQuery.data!.map((item) => (
                  <Card key={item.id} style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onSurface }]}>
                        {item.dailyHours} {t('followUp.hoursPerDay')}
                      </Text>
                      <Pill
                        label={item.status}
                        tone={item.status === 'resolved' ? 'green' : 'amber'}
                      />
                    </View>
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                      {formatLongDate(item.createdAt, lang)}
                      {item.problems.length ? ` · ${item.problems.map((p) => p.replace(/_/g, ' ')).join(', ')}` : ''}
                    </Text>
                    {!!item.clinicResponse && (
                      <Text style={[TYPOGRAPHY.bodyMd, { color: colors.primary, fontSize: 13 }]}>
                        {item.clinicResponse}
                      </Text>
                    )}
                  </Card>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: SPACING.md,
      paddingBottom: SPACING.xxl,
    },
    heroCard: {
      gap: SPACING.md,
      padding: SPACING.lg,
    },
    heroIconBox: {
      width: 52,
      height: 52,
      borderRadius: RADIUS.lg,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      paddingTop: SPACING.xs,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
    },
    stepBtn: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hoursDisplay: {
      alignItems: 'center',
      flex: 1,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
    fullChoice: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.xs,
    },
    chip: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    choiceActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
  });
