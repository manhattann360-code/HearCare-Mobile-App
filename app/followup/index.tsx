import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { ClinicalRecord, NextCareSummary } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { addMonthsIso, formatLongDate, formatShortChipDate } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { NextCareCard } from '@/components/NextCareCard';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function FollowUpHubScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);

  const nextCareQuery = useQuery({
    queryKey: ['next-care', accessToken, lang],
    queryFn: () => api.get<NextCareSummary>('/me/next-care'),
    enabled: !!accessToken,
  });

  const clinicalRecordsQuery = useQuery({
    queryKey: ['clinical-records', accessToken],
    queryFn: () => api.get<ClinicalRecord[]>('/me/clinical-records'),
    enabled: !!accessToken,
  });

  const clinicalRecords = clinicalRecordsQuery.data ?? [];
  const visibleReports = clinicalRecords.slice(0, 5);

  const tools: Array<{
    id: string;
    icon: string;
    title: string;
    sub: string;
    badge?: string;
    onPress: () => void;
  }> = [
    {
      id: 'check-in',
      icon: 'fact_check',
      title: t('followUp.hubCheckInTitle'),
      sub: t('followUp.hubCheckInSub'),
      onPress: () => router.push('/followup/check-in'),
    },
    {
      id: 'hearing-aid',
      icon: 'hearing_aid',
      title: t('followUp.hearingAidCheckTitle'),
      sub: t('hearingAid.heroTitle'),
      badge: t('home.comingSoon'),
      onPress: () => router.push('/hearing-aid'),
    },
    {
      id: 'passport',
      icon: 'badge',
      title: t('followUp.hubSavedReportsTitle'),
      sub: t('followUp.hubSavedReportsSub'),
      onPress: () => router.push('/passport'),
    },
  ];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('followUp.hubTitle')} />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 4 }}>
          <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
            {t('followUp.hubHeadline')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {t('followUp.hubSubtitle')}
          </Text>
        </View>

        {nextCareQuery.data && (
          <NextCareCard data={nextCareQuery.data} />
        )}

        {/* Primary Action: Upload Clinic Report / Audiogram */}
        <Card soft style={styles.uploadCard}>
          <View style={styles.uploadHeader}>
            <View style={styles.uploadIconBox}>
              <AppIcon name="upload_file" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.hubUploadTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {t('followUp.hubUploadDesc')}
              </Text>
            </View>
          </View>
          <Button
            label={t('followUp.hubUploadCta')}
            icon="upload_file"
            onPress={() => router.push('/passport/upload')}
          />
        </Card>

        {/* Uploaded Reports Section — directly visible on Follow-Up Hub */}
        {visibleReports.length > 0 && (
          <View style={{ gap: 10 }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onBackground }]}>
                {t('followUp.uploadedReportsHeading')} ({clinicalRecords.length})
              </Text>
              <Pressable
                onPress={() => router.push('/passport')}
                accessibilityRole="button"
                style={styles.seeAllBtn}
              >
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                  {t('followUp.uploadedReportsSeeAll')}
                </Text>
              </Pressable>
            </View>

            <Card style={{ paddingVertical: 4 }}>
              {visibleReports.map((rec, idx) => {
                const isPdf = rec.file?.mimeType === 'application/pdf';
                const nextDateIso =
                  rec.nextFollowUpDate ?? addMonthsIso(rec.visitDate ?? rec.createdAt, 3);
                return (
                  <Pressable
                    key={rec.id}
                    onPress={() => router.push(`/passport/record/${rec.id}`)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.reportRow,
                      idx > 0 && styles.dividerTop,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <View style={styles.toolIconBox}>
                      <AppIcon
                        name={isPdf ? 'picture_as_pdf' : 'description'}
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, fontSize: 16 }]}
                        numberOfLines={1}
                      >
                        {rec.title}
                      </Text>
                      <Text
                        style={[
                          TYPOGRAPHY.bodyMd,
                          styles.tabularNums,
                          { color: colors.onSurfaceVariant, fontSize: 13 },
                        ]}
                        numberOfLines={1}
                      >
                        {[
                          rec.visitDate ? formatLongDate(rec.visitDate, lang) : null,
                          rec.clinicName || rec.specialistName || null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                      <View style={styles.followUpChipRow}>
                        <AppIcon name="event_available" size={14} color={colors.primary} />
                        <Text
                          style={[
                            TYPOGRAPHY.labelSm,
                            styles.tabularNums,
                            { color: colors.primary },
                          ]}
                        >
                          {t('followUp.nextFollowUpShort')}:{' '}
                          {formatShortChipDate(nextDateIso.slice(0, 10), lang)}
                        </Text>
                      </View>
                    </View>
                    <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                );
              })}
            </Card>
          </View>
        )}

        {/* Secondary Follow-Up Tools */}
        <View style={{ gap: 8 }}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurfaceVariant }]}>
            {t('followUp.hubMoreHeading')}
          </Text>
          <Card style={{ paddingVertical: 4 }}>
            {tools.map((item, idx) => (
              <Pressable
                key={item.id}
                onPress={item.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.toolRow,
                  idx > 0 && styles.dividerTop,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <View style={styles.toolIconBox}>
                  <AppIcon name={item.icon} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, fontSize: 16 }]}>
                      {item.title}
                    </Text>
                    {!!item.badge && (
                      <View style={styles.comingSoonPill}>
                        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                          {item.badge}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                    {item.sub}
                  </Text>
                </View>
                <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
              </Pressable>
            ))}
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: SPACING.lg,
      paddingBottom: SPACING.xxl,
    },
    uploadCard: {
      gap: SPACING.md,
    },
    uploadHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    uploadIconBox: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    seeAllBtn: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    reportRow: {
      minHeight: 72,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
    },
    followUpChipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 2,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
    toolRow: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
    },
    toolIconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dividerTop: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    comingSoonPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
    },
  });
