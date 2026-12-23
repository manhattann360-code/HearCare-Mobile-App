import React from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, API_BASE } from '@/api/client';
import type { ClinicalRecord } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { formatLongDate } from '@/utils/time';
import { addFollowUpToCalendar, cancelFollowUpRecordReminders } from '@/utils/reminders';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card, Pill } from '@/components/Card';
import { ErrorState, SkeletonList } from '@/components/StateViews';
import { TopBar } from '@/components/TopBar';
import { AiExplanationCard } from '@/components/AiExplanationCard';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function ClinicalRecordDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const accessToken = useAuthStore((s) => s.accessToken);

  const query = useQuery({
    queryKey: ['clinical-record', id],
    queryFn: () => api.get<ClinicalRecord>(`/me/clinical-records/${id}`),
    enabled: !!id && !!accessToken,
  });

  const rec = query.data;

  const handleAddCalendar = async () => {
    if (!rec) return;
    const ok = await addFollowUpToCalendar(rec, lang);
    Alert.alert(
      t('followUp.addToCalendar'),
      ok ? t('followUp.addedToCalendar') : t('followUp.calendarUnavailable'),
    );
  };

  const handleDelete = () => {
    if (!rec) return;
    Alert.alert(t('followUp.deleteReport'), t('followUp.deleteReportConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('followUp.deleteReport'),
        style: 'destructive',
        onPress: async () => {
          await api.del(`/me/clinical-records/${rec.id}`);
          await cancelFollowUpRecordReminders(rec.id);
          void qc.invalidateQueries({ queryKey: ['clinical-records'] });
          void qc.invalidateQueries({ queryKey: ['next-care'] });
          router.back();
        },
      },
    ]);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('followUp.recordDetailTitle')} />

      {query.isLoading ? (
        <View style={{ padding: SPACING.page }}>
          <SkeletonList count={3} />
        </View>
      ) : query.isError || !rec ? (
        <View style={{ padding: SPACING.page }}>
          <ErrorState onRetry={() => void query.refetch()} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Card style={{ gap: SPACING.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Pill
                label={
                  rec.source === 'clinic_outcome'
                    ? t('followUp.badgeClinicOutcome')
                    : t('followUp.badgeClinicReport')
                }
                tone="blue"
                icon="verified"
              />
            </View>

            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface }]}>{rec.title}</Text>

            {rec.visitDate && (
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {formatLongDate(rec.visitDate, lang)}
              </Text>
            )}

            {(rec.specialistName || rec.clinicName) && (
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                {[rec.specialistName, rec.clinicName].filter(Boolean).join(' · ')}
              </Text>
            )}
          </Card>

          {rec.nextFollowUpDate && (
            <Card style={[styles.followUpCard, { gap: SPACING.sm }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AppIcon name="event_available" size={20} color={colors.primary} />
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {t('followUp.nextAppointment')}: {formatLongDate(rec.nextFollowUpDate, lang)}
                </Text>
              </View>
              {!!rec.nextFollowUpReason && (
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                  {rec.nextFollowUpReason}
                </Text>
              )}
              <Button
                label={t('followUp.addToCalendar')}
                variant="secondary"
                icon="calendar_month"
                onPress={() => void handleAddCalendar()}
                style={{ minHeight: 46 }}
              />
            </Card>
          )}

          {rec.file && rec.file.mimeType.startsWith('image/') && accessToken && (
            <Card style={{ gap: SPACING.xs }}>
              <Image
                source={{
                  uri: `${API_BASE}${rec.file.downloadPath}`,
                  headers: { Authorization: `Bearer ${accessToken}` },
                }}
                style={styles.fullImage}
                resizeMode="contain"
              />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {rec.file.fileName}
              </Text>
            </Card>
          )}

          {rec.file && !rec.file.mimeType.startsWith('image/') && (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
              <AppIcon name="picture_as_pdf" size={28} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {rec.file.fileName}
                </Text>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {(rec.file.sizeBytes / 1024).toFixed(1)} KB · PDF
                </Text>
              </View>
            </Card>
          )}

          {!!rec.findingsNotes && (
            <Card style={{ gap: 6 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                {t('followUp.findingsLabel')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                {rec.findingsNotes}
              </Text>
            </Card>
          )}

          {!!rec.managementPlan && (
            <Card style={{ gap: 6 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                {t('followUp.managementLabel')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                {rec.managementPlan}
              </Text>
            </Card>
          )}

          <AiExplanationCard
            endpoint={`/me/clinical-records/${rec.id}/explain`}
            initialSummary={rec.aiSummary ?? null}
            variant="report"
            onExplained={() => {
              void qc.invalidateQueries({ queryKey: ['clinical-record', id] });
            }}
          />

          <Button
            label={t('followUp.deleteReport')}
            variant="outline"
            icon="delete"
            onPress={handleDelete}
          />
        </ScrollView>
      )}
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
    followUpCard: {
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    fullImage: {
      width: '100%',
      height: 360,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceVariant,
    },
  });

