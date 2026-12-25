import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Appointment, ClinicalRecord, NextCareSummary, PassportData } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { usePhoneGate } from '@/hooks/usePhoneGate';
import { getLocalScreenings, type StoredScreening } from '@/utils/localScreenings';
import { formatEatTime, formatLongDate, formatShortChipDate } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card, Pill } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { AudiogramChart } from '@/components/AudiogramChart';
import { NextCareCard } from '@/components/NextCareCard';
import { NeedHelpButton } from '@/components/NeedHelpSheet';
import { getWhoGradeLabel, resolveEarEvaluations } from '@/screening/clinicalGrading';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function HearingPassportScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const { navigateWithPhoneGate } = usePhoneGate();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [localList, setLocalList] = useState<StoredScreening[]>([]);
  const [filterTab, setFilterTab] = useState<'all' | 'clinic' | 'screenings'>('all');

  useEffect(() => {
    void getLocalScreenings().then(setLocalList);
  }, []);

  const passportQuery = useQuery({
    queryKey: ['hearing-passport', accessToken, lang],
    queryFn: () => api.get<PassportData>('/me/passport'),
    enabled: !!accessToken,
  });

  const appointmentsQuery = useQuery({
    queryKey: ['appointments', accessToken, lang],
    queryFn: () => api.get<Appointment[]>('/appointments'),
    enabled: !!accessToken,
  });

  const clinicalRecordsQuery = useQuery({
    queryKey: ['clinical-records', accessToken],
    queryFn: () => api.get<ClinicalRecord[]>('/me/clinical-records'),
    enabled: !!accessToken,
  });

  const nextCareQuery = useQuery({
    queryKey: ['next-care', accessToken, lang],
    queryFn: () => api.get<NextCareSummary>('/me/next-care'),
    enabled: !!accessToken,
  });

  const passport = passportQuery.data;
  const appointments = appointmentsQuery.data ?? [];
  const clinicalRecords = clinicalRecordsQuery.data ?? [];

  const screenings = useMemo(() => {
    const remote = passport?.screeningHistory ?? [];
    const seen = new Set(remote.map((s) => s.id));
    const merged = [
      ...remote,
      ...localList.filter((l) => !seen.has(l.id)),
    ];
    return merged.sort(
      (a, b) => Date.parse(b.completedAt || '') - Date.parse(a.completedAt || ''),
    );
  }, [passport?.screeningHistory, localList]);

  const latestScreening = passport?.latestScreening ?? screenings[0] ?? null;
  const latestEarEval =
    latestScreening?.testType === 'audiometry' &&
      latestScreening.audiometry &&
      !latestScreening.hasRedFlags
      ? resolveEarEvaluations(latestScreening.audiometry, Boolean(latestScreening.hasRedFlags))
      : null;

  const passportId = passport?.passportNumber ?? (user ? `TZ-HC-${user.id.slice(-6).toUpperCase()}` : 'TZ-HC-GUEST');
  const holderName = user?.name || passport?.holderName || t('passport.defaultPatient');

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('passport.title')} right={<NeedHelpButton compact />} />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Digital Passport Card */}
        <View style={[styles.passportCard, cardShadow]}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.badgePill}>
              <AppIcon name="badge" size={16} color={colors.passportText} />
              <Text style={styles.badgeText}>{t('passport.cardBadge')}</Text>
            </View>
            <AppIcon name="hearing" size={24} color={colors.passportText} />
          </View>

          <View style={{ gap: 4, marginTop: SPACING.sm }}>
            <Text style={styles.passportIdText}>{passportId}</Text>
            <Text style={styles.holderNameText}>{holderName}</Text>
            <Text style={styles.phoneText}>{user?.phone || t('passport.guestProfile')}</Text>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>{screenings.length}</Text>
              <Text style={styles.metricLabel}>{t('passport.screeningsCount')}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>{appointments.length}</Text>
              <Text style={styles.metricLabel}>{t('passport.visitsCount')}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              {latestEarEval ? (
                <View style={{ alignItems: 'center', gap: 2 }}>
                  <Text
                    style={[
                      styles.earMetricVal,
                      styles.tabularNums,
                      {
                        color:
                          latestEarEval.rightResult === 'pass'
                            ? colors.passportPass
                            : colors.passportRefer,
                      },
                    ]}
                  >
                    {`R: ${latestEarEval.rightResult === 'pass' ? t('screening.earPassBadge') : t('screening.earReferBadge')}`}
                  </Text>
                  <Text
                    style={[
                      styles.earMetricVal,
                      styles.tabularNums,
                      {
                        color:
                          latestEarEval.leftResult === 'pass'
                            ? colors.passportPass
                            : colors.passportRefer,
                      },
                    ]}
                  >
                    {`L: ${latestEarEval.leftResult === 'pass' ? t('screening.earPassBadge') : t('screening.earReferBadge')}`}
                  </Text>
                </View>
              ) : (
                <Text
                  style={[
                    styles.metricVal,
                    {
                      color:
                        latestScreening?.result === 'pass'
                          ? colors.passportPass
                          : latestScreening?.result === 'refer'
                            ? colors.passportRefer
                            : colors.passportSubtext,
                    },
                  ]}
                >
                  {latestScreening?.result === 'pass'
                    ? t('passport.resultPass')
                    : latestScreening?.result === 'refer'
                      ? t('passport.resultRefer')
                      : '—'}
                </Text>
              )}
              <Text style={styles.metricLabel}>{t('passport.latestResult')}</Text>
            </View>
          </View>
        </View>

        {/* Next Care Follow-up Banner */}
        {nextCareQuery.data && <NextCareCard data={nextCareQuery.data} compact />}

        {/* Filter Segmented Control + Upload CTA */}
        <View style={{ gap: SPACING.sm }}>
          <View style={styles.filterRow}>
            {(
              [
                { key: 'all', label: t('followUp.passportTabAll') },
                { key: 'clinic', label: t('followUp.passportTabClinic') },
                { key: 'screenings', label: t('followUp.passportTabScreenings') },
              ] as const
            ).map((tab) => {
              const active = filterTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setFilterTab(tab.key)}
                  style={[styles.filterTab, active && styles.filterTabActive]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelSm,
                      { color: active ? colors.onPrimary : colors.onSurfaceVariant },
                    ]}
                    numberOfLines={1}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Button
            label={t('followUp.uploadReportBtn')}
            variant="secondary"
            icon="upload_file"
            onPress={() => router.push('/passport/upload')}
            style={{ minHeight: 48 }}
          />
        </View>

        {/* Uploaded Clinical Reports & Outcomes Section */}
        {filterTab !== 'screenings' && (
          <View style={{ gap: 12 }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                {t('followUp.passportTabClinic')}
              </Text>
              <Pressable onPress={() => router.push('/passport/upload')}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                  + {t('followUp.uploadReportBtn')}
                </Text>
              </Pressable>
            </View>

            {clinicalRecords.length > 0 ? (
              clinicalRecords.map((rec) => (
                <Pressable
                  key={rec.id}
                  onPress={() => router.push(`/passport/record/${rec.id}`)}
                >
                  <Card style={[styles.historyCard, { gap: 8, borderLeftWidth: 3, borderLeftColor: colors.primary }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Pill
                        label={
                          rec.source === 'clinic_outcome'
                            ? t('followUp.badgeClinicOutcome')
                            : t('followUp.badgeClinicReport')
                        }
                        tone="blue"
                        icon="verified"
                      />
                      {rec.visitDate && (
                        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                          {formatLongDate(rec.visitDate, lang)}
                        </Text>
                      )}
                    </View>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                      {rec.title}
                    </Text>
                    {!!(rec.specialistName || rec.clinicName) && (
                      <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                        {[rec.specialistName, rec.clinicName].filter(Boolean).join(' · ')}
                      </Text>
                    )}
                    {rec.clinicMatched && !!rec.clinicName && (
                      <View style={{ alignSelf: 'flex-start' }}>
                        <Pill
                          label={t('followUp.clinicAutoLinkedBadge', { clinic: rec.clinicName })}
                          tone="green"
                          icon="local_hospital"
                        />
                      </View>
                    )}
                    {rec.nextFollowUpDate && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <AppIcon name="event_available" size={16} color={colors.primary} />
                        <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: colors.primary }]}>
                          {t('followUp.nextAppointment')}: {formatShortChipDate(rec.nextFollowUpDate.slice(0, 10), lang)}
                        </Text>
                      </View>
                    )}
                  </Card>
                </Pressable>
              ))
            ) : (
              <Card soft style={{ alignItems: 'center', padding: SPACING.lg, gap: 10 }}>
                <AppIcon name="description" size={28} color={colors.onSurfaceVariant} />
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
                  {t('followUp.emptyClinicRecords')}
                </Text>
              </Card>
            )}
          </View>
        )}

        {/* Doctor Visit Notice */}
        <Card soft style={styles.noticeCard}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <AppIcon name="tips_and_updates" size={22} color={colors.primary} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                {t('passport.subtitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, lineHeight: 20 }]}>
                {t('passport.doctorNotice')}
              </Text>
            </View>
          </View>
        </Card>

        {/* Latest Audiogram Preview */}
        {latestScreening?.testType === 'audiometry' &&
          latestScreening.audiometry &&
          !latestScreening.hasRedFlags &&
          latestEarEval && (
            <Card style={{ gap: 10 }}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {t('passport.latestAudiogram')}
                  </Text>
                  <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: colors.onSurfaceVariant }]}>
                    {`${latestScreening.profile?.name || holderName} · ${t('screening.rightEarShort')}: ${latestEarEval.rightResult === 'pass' ? t('screening.earPassBadge') : t('screening.earReferBadge')} (${latestEarEval.rightPta4} dB) · ${t('screening.leftEarShort')}: ${latestEarEval.leftResult === 'pass' ? t('screening.earPassBadge') : t('screening.earReferBadge')} (${latestEarEval.leftPta4} dB)`}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/screening/results',
                      params: { resultData: JSON.stringify(latestScreening) },
                    })
                  }
                >
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                    {t('passport.viewReport')}
                  </Text>
                </Pressable>
              </View>

              <AudiogramChart
                compact
                leftThresholds={latestScreening.audiometry.leftThresholds}
                rightThresholds={latestScreening.audiometry.rightThresholds}
                leftNoResponse={latestScreening.audiometry.leftNoResponse}
                rightNoResponse={latestScreening.audiometry.rightNoResponse}
              />
            </Card>
          )}

        {/* Screening History Section */}
        {filterTab !== 'clinic' && (
          <View style={{ gap: 12 }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                {t('passport.screeningHistory')}
              </Text>
              <Pressable onPress={() => navigateWithPhoneGate('/screening', 'screening')}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                  + {t('passport.screenNow')}
                </Text>
              </Pressable>
            </View>

            {screenings.length > 0 ? (
              screenings.map((s) => {
                const isPass = s.result === 'pass';
                const isAudiometry = s.testType === 'audiometry' && Boolean(s.audiometry);
                const earEval =
                  isAudiometry && s.audiometry && !s.hasRedFlags
                    ? resolveEarEvaluations(s.audiometry, Boolean(s.hasRedFlags))
                    : null;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() =>
                      router.push({
                        pathname: '/screening/results',
                        params: { resultData: JSON.stringify(s) },
                      })
                    }
                  >
                    <Card style={[styles.historyCard, { gap: 8 }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Pill label={t('followUp.badgeAppScreening')} tone="neutral" icon="hearing" />
                      </View>
                      {earEval ? (
                        <View style={{ gap: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, flex: 1 }]}>
                              {s.profile?.name || holderName}
                            </Text>
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                              {s.completedAt ? formatLongDate(s.completedAt, lang) : t('passport.recent')}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                            <View
                              style={[
                                styles.resultPill,
                                {
                                  backgroundColor:
                                    earEval.rightResult === 'pass'
                                      ? colors.successContainer
                                      : colors.warningContainer,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  TYPOGRAPHY.labelSm,
                                  styles.tabularNums,
                                  {
                                    color:
                                      earEval.rightResult === 'pass'
                                        ? colors.onSuccessContainer
                                        : colors.onWarningContainer,
                                  },
                                ]}
                              >
                                {`${t('screening.rightEarShort')}: ${earEval.rightResult === 'pass' ? t('screening.earPassBadge') : t('screening.earReferBadge')} · ${earEval.rightPta4} dB`}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.resultPill,
                                {
                                  backgroundColor:
                                    earEval.leftResult === 'pass'
                                      ? colors.successContainer
                                      : colors.warningContainer,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  TYPOGRAPHY.labelSm,
                                  styles.tabularNums,
                                  {
                                    color:
                                      earEval.leftResult === 'pass'
                                        ? colors.onSuccessContainer
                                        : colors.onWarningContainer,
                                  },
                                ]}
                              >
                                {`${t('screening.leftEarShort')}: ${earEval.leftResult === 'pass' ? t('screening.earPassBadge') : t('screening.earReferBadge')} · ${earEval.leftPta4} dB`}
                              </Text>
                            </View>
                          </View>
                        </View>
                      ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                            <AppIcon
                              name={isPass ? 'check_circle' : 'warning'}
                              size={22}
                              color={isPass ? colors.onSuccessContainer : colors.onWarningContainer}
                            />
                            <View style={{ flex: 1 }}>
                              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                                {isPass ? t('screening.passTitle') : t('screening.referTitle')}
                              </Text>
                              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                                {s.profile?.name ? `${s.profile.name} · ` : ''}
                                {s.completedAt ? formatLongDate(s.completedAt, lang) : t('passport.recent')}
                              </Text>
                            </View>
                          </View>
                          <View style={[styles.resultPill, { backgroundColor: isPass ? colors.successContainer : colors.warningContainer }]}>
                            <Text style={[TYPOGRAPHY.labelSm, { color: isPass ? colors.onSuccessContainer : colors.onWarningContainer }]}>
                              {`${s.totalScore} / 40`}
                            </Text>
                          </View>
                        </View>
                      )}
                    </Card>
                  </Pressable>
                );
              })
            ) : (
              <Card style={{ alignItems: 'center', padding: SPACING.xl, gap: 12 }}>
                <AppIcon name="hearing" size={32} color={colors.onSurfaceVariant} />
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
                  {t('passport.emptyScreenings')}
                </Text>
                <Button
                  label={t('passport.screenNow')}
                  onPress={() => navigateWithPhoneGate('/screening', 'screening')}
                  style={{ paddingHorizontal: 24 }}
                />
              </Card>
            )}
          </View>
        )}

        {/* Clinical Consultations Section */}
        <View style={{ gap: 12, marginTop: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
            {t('passport.clinicalAppointments')}
          </Text>

          {appointments.length > 0 ? (
            appointments.map((a) => (
              <Card key={a.id} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ gap: 2, flex: 1 }}>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                      {a.service.name}
                    </Text>
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                      {a.audiologist.name} · {a.clinic.name}
                    </Text>
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.primary, fontSize: 13 }]}>
                      {formatShortChipDate(a.startAt.slice(0, 10), lang)} · {formatEatTime(a.startAt)}
                    </Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                      {a.status === 'confirmed'
                        ? t('bookings.statusConfirmed')
                        : a.status === 'completed'
                          ? t('bookings.statusCompleted')
                          : a.status === 'no_show'
                            ? t('bookings.statusNoShow')
                            : t('bookings.statusCancelled')}
                    </Text>
                  </View>
                </View>
              </Card>
            ))
          ) : (
            <Card style={{ alignItems: 'center', padding: SPACING.lg, gap: 6 }}>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {t('passport.emptyAppointments')}
              </Text>
            </Card>
          )}
        </View>

        {/* Future EMR Diagnostic Note */}
        <Card soft style={{ marginTop: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center', fontSize: 13 }]}>
            {t('passport.disclaimer')}
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: SPACING.lg,
      gap: SPACING.lg,
    },
    passportCard: {
      backgroundColor: colors.passportBg,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
      gap: SPACING.md,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    badgePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.passportOverlay,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
    },
    badgeText: {
      ...TYPOGRAPHY.labelSm,
      color: colors.passportText,
      letterSpacing: 0.8,
    },
    passportIdText: {
      ...TYPOGRAPHY.headlineSm,
      color: colors.passportText,
      letterSpacing: 1.2,
    },
    holderNameText: {
      ...TYPOGRAPHY.titleMd,
      color: colors.passportSubtext,
    },
    phoneText: {
      ...TYPOGRAPHY.labelSm,
      color: colors.passportSubtext,
    },
    metricsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.passportPanel,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginTop: SPACING.xs,
    },
    metricItem: {
      alignItems: 'center',
      flex: 1,
    },
    metricVal: {
      ...TYPOGRAPHY.titleMd,
      color: colors.passportText,
    },
    earMetricVal: {
      ...TYPOGRAPHY.labelSm,
      color: colors.passportText,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
    metricLabel: {
      ...TYPOGRAPHY.labelSm,
      color: colors.passportSubtext,
      fontSize: 11,
      marginTop: 2,
    },
    metricDivider: {
      width: 1,
      height: 24,
      backgroundColor: colors.passportDivider,
    },
    noticeCard: {
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    historyCard: {
      padding: SPACING.md,
    },
    resultPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
    },
    statusPill: {
      backgroundColor: colors.primaryContainer,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.sm,
    },
    filterRow: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceVariant,
      borderRadius: RADIUS.md,
      padding: 4,
      gap: 4,
    },
    filterTab: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    filterTabActive: {
      backgroundColor: colors.primary,
    },
  });
