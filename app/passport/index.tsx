import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Appointment, PassportData } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { getLocalScreenings, type StoredScreening } from '@/utils/localScreenings';
import { formatEatTime, formatShortChipDate } from '@/utils/time';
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

export default function HearingPassportScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [localList, setLocalList] = useState<StoredScreening[]>([]);

  useEffect(() => {
    void getLocalScreenings().then(setLocalList);
  }, []);

  const passportQuery = useQuery({
    queryKey: ['hearing-passport', accessToken, lang],
    queryFn: () => api.get<PassportData>('/me/passport'),
    enabled: !!accessToken,
  });

  const appointmentsQuery = useQuery({
    queryKey: ['appointments', accessToken],
    queryFn: () => api.get<Appointment[]>('/appointments'),
    enabled: !!accessToken,
  });

  const passport = passportQuery.data;
  const appointments = appointmentsQuery.data ?? [];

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

  const passportId = passport?.passportNumber ?? (user ? `TZ-HC-${user.id.slice(-6).toUpperCase()}` : 'TZ-HC-GUEST');
  const holderName = user?.name || passport?.holderName || 'HearCare Patient';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('passport.title')} />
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
                {latestScreening?.result ? latestScreening.result.toUpperCase() : '—'}
              </Text>
              <Text style={styles.metricLabel}>{t('passport.latestResult')}</Text>
            </View>
          </View>
        </View>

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

        {/* Screening History Section */}
        <View style={{ gap: 12 }}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
              {t('passport.screeningHistory')}
            </Text>
            <Pressable onPress={() => router.push('/screening')}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                + {t('passport.screenNow')}
              </Text>
            </Pressable>
          </View>

          {screenings.length > 0 ? (
            screenings.map((s) => {
              const isPass = s.result === 'pass';
              return (
                <Card key={s.id} style={styles.historyCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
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
                          {s.completedAt ? new Date(s.completedAt).toLocaleDateString() : 'Recent'}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.resultPill, { backgroundColor: isPass ? colors.successContainer : colors.warningContainer }]}>
                      <Text style={[TYPOGRAPHY.labelSm, { color: isPass ? colors.onSuccessContainer : colors.onWarningContainer }]}>
                        {s.totalScore} / 40
                      </Text>
                    </View>
                  </View>
                </Card>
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
                onPress={() => router.push('/screening')}
                style={{ paddingHorizontal: 24 }}
              />
            </Card>
          )}
        </View>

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
                    <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer, textTransform: 'capitalize' }]}>
                      {a.status}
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
  });
