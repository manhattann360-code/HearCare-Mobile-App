import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { CheckInSymptom, CommunicationStatus, HearingStatus } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Input } from '@/components/Input';
import { TopBar } from '@/components/TopBar';
import { NeedHelpButton } from '@/components/NeedHelpSheet';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const SYMPTOMS: { key: CheckInSymptom; labelKey: string }[] = [
  { key: 'pain', labelKey: 'followUp.symptomPain' },
  { key: 'discharge', labelKey: 'followUp.symptomDischarge' },
  { key: 'dizziness', labelKey: 'followUp.symptomDizziness' },
  { key: 'tinnitus', labelKey: 'followUp.symptomTinnitus' },
  { key: 'blocked_ear', labelKey: 'followUp.symptomBlockedEar' },
  { key: 'none', labelKey: 'followUp.symptomNone' },
];

export default function PatientCheckInScreen() {
  const { appointmentId } = useLocalSearchParams<{ appointmentId?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const accessToken = useAuthStore((s) => s.accessToken);

  const [hearingStatus, setHearingStatus] = useState<HearingStatus>('same');
  const [communication, setCommunication] = useState<CommunicationStatus>('easy');
  const [symptoms, setSymptoms] = useState<CheckInSymptom[]>(['none']);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleSymptom = (key: CheckInSymptom) => {
    if (key === 'none') {
      setSymptoms(['none']);
      return;
    }
    setSymptoms((prev) => {
      const withoutNone = prev.filter((s) => s !== 'none');
      if (withoutNone.includes(key)) {
        const next = withoutNone.filter((s) => s !== key);
        return next.length ? next : ['none'];
      }
      return [...withoutNone, key];
    });
  };

  const hasRedFlags = symptoms.some((s) => s === 'pain' || s === 'discharge' || s === 'dizziness');

  const handleSubmit = async () => {
    if (!accessToken) {
      router.push({ pathname: '/(auth)/phone', params: { redirectTo: '/followup/check-in' } });
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/me/check-ins', {
        appointmentId: appointmentId || undefined,
        hearingStatus,
        communication,
        symptoms,
        note: note.trim() || undefined,
      });
      void qc.invalidateQueries({ queryKey: ['next-care'] });
      Alert.alert(t('followUp.checkInSentTitle'), t('followUp.checkInSentBody'), [
        { text: t('common.ok'), onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setSubmitting(false);
    }
  };

  const hearingOptions: { key: HearingStatus; label: string; dotColor: string }[] = [
    { key: 'better', label: t('followUp.hearingBetter'), dotColor: colors.success },
    { key: 'same', label: t('followUp.hearingSame'), dotColor: colors.warning },
    { key: 'worse', label: t('followUp.hearingWorse'), dotColor: colors.error },
  ];

  const commOptions: { key: CommunicationStatus; label: string }[] = [
    { key: 'easy', label: t('followUp.commEasy') },
    { key: 'some_difficulty', label: t('followUp.commSome') },
    { key: 'very_difficult', label: t('followUp.commVery') },
  ];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('followUp.checkInTitle')} right={<NeedHelpButton compact />} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 4 }}>
          <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
            {t('followUp.howAreYou')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {t('followUp.checkInSubtitle')}
          </Text>
        </View>

        {/* Hearing status */}
        <Card style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('followUp.hearingSection')}
          </Text>
          <View style={styles.optionRow}>
            {hearingOptions.map((opt) => {
              const active = hearingStatus === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setHearingStatus(opt.key)}
                  style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                >
                  <View style={[styles.statusDot, { backgroundColor: opt.dotColor }]} />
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

        {/* Communication */}
        <Card style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('followUp.communicationSection')}
          </Text>
          <View style={{ gap: SPACING.xs }}>
            {commOptions.map((opt) => {
              const active = communication === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setCommunication(opt.key)}
                  style={[styles.fullChoiceBtn, active && styles.choiceBtnActive]}
                >
                  <AppIcon
                    name={active ? 'radio_button_checked' : 'radio_button_unchecked'}
                    size={20}
                    color={active ? colors.onPrimary : colors.onSurfaceVariant}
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

        {/* Symptoms */}
        <Card style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('followUp.symptomsSection')}
          </Text>
          <View style={styles.chipWrap}>
            {SYMPTOMS.map((item) => {
              const active = symptoms.includes(item.key);
              return (
                <Pressable
                  key={item.key}
                  onPress={() => toggleSymptom(item.key)}
                  style={[styles.symptomChip, active && styles.symptomChipActive]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelMd,
                      { color: active ? colors.onPrimary : colors.onSurface },
                    ]}
                  >
                    {t(item.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {hasRedFlags && (
            <View style={styles.redFlagBox}>
              <AppIcon name="warning" size={20} color={colors.error} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.error, flex: 1, fontSize: 13 }]}>
                {t('followUp.redFlagBanner')}
              </Text>
            </View>
          )}
        </Card>

        {/* Optional Note */}
        <Input
          label={t('followUp.noteOptional')}
          placeholder={t('followUp.notePlaceholder')}
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
        />

        <Button
          label={t('followUp.sendUpdateBtn')}
          icon="send"
          loading={submitting}
          onPress={() => void handleSubmit()}
        />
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
    optionRow: {
      flexDirection: 'row',
      gap: SPACING.xs,
    },
    choiceBtn: {
      flex: 1,
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      paddingHorizontal: 8,
    },
    fullChoiceBtn: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      paddingHorizontal: SPACING.md,
    },
    choiceBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.xs,
    },
    symptomChip: {
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    symptomChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    redFlagBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.sm,
      backgroundColor: colors.errorContainer,
      padding: SPACING.sm,
      borderRadius: RADIUS.md,
    },
  });

