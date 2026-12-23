import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Appointment } from '@/api/types';
import { useSpecialistMode } from '@/hooks/useSpecialistMode';
import { useAuthStore } from '@/store/useAuthStore';
import { formatCardDateParts, isTomorrowEat } from '@/utils/time';
import { Button } from '@/components/Button';
import { Card, Pill } from '@/components/Card';
import { NeedHelpButton } from '@/components/NeedHelpSheet';
import { EmptyState, ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function MyBookingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const accessToken = useAuthStore((s) => s.accessToken);
  const { isSpecialist } = useSpecialistMode();
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');

  useEffect(() => {
    if (isSpecialist) {
      router.replace('/(tabs)/specialist');
    }
  }, [isSpecialist, router]);

  const query = useQuery({
    queryKey: ['appointments', scope, accessToken, lang],
    queryFn: () => api.get<Appointment[]>('/appointments', { scope }),
    enabled: !!accessToken && !isSpecialist,
  });

  if (isSpecialist) return null;

  const items = query.data ?? [];

  const statusMeta = (status: Appointment['status']) => {
    switch (status) {
      case 'confirmed':
        return { label: t('followUp.statusUpcoming'), tone: 'green' as const, icon: 'event_available' };
      case 'completed':
        return { label: t('followUp.statusCompleted'), tone: 'blue' as const, icon: 'check_circle' };
      case 'no_show':
        return { label: t('followUp.statusMissed'), tone: 'amber' as const, icon: 'warning' };
      case 'rescheduled':
        return { label: t('followUp.statusRescheduled'), tone: 'blue' as const, icon: 'update' };
      default:
        return { label: t('bookings.statusCancelled'), tone: 'neutral' as const, icon: 'close' };
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>
          {t('bookings.title')}
        </Text>
        <NeedHelpButton compact />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {!accessToken ? (
          <EmptyState
            icon="calendar_month"
            title={t('bookings.guestTitle')}
            body={t('bookings.guestBody')}
            actionLabel={t('auth.signInPhone')}
            onAction={() => router.push({ pathname: '/(auth)/phone', params: { redirectTo: '/(tabs)/bookings' } })}
          />
        ) : (
          <>
            {/* Segmented Tabs */}
            <View style={styles.tabs} accessibilityRole="tablist">
              {(['upcoming', 'past'] as const).map((tab) => {
                const active = scope === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => setScope(tab)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={[styles.tab, active && styles.tabActive]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.labelLg,
                        { color: active ? colors.onPrimary : colors.onSurfaceVariant },
                      ]}
                    >
                      {t(`bookings.${tab}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {query.isLoading ? (
              <SkeletonList count={2} />
            ) : query.isError ? (
              <ErrorState onRetry={() => void query.refetch()} />
            ) : items.length === 0 ? (
              <EmptyState
                icon="calendar_month"
                title={scope === 'upcoming' ? t('bookings.emptyUpcoming') : t('bookings.emptyPast')}
                body={scope === 'upcoming' ? t('bookings.emptyUpcomingBody') : undefined}
                actionLabel={scope === 'upcoming' ? t('home.findTitle') : undefined}
                onAction={() => router.push('/find/location')}
              />
            ) : (
              <View style={{ gap: 12 }}>
                {items.map((a) => {
                  const parts = formatCardDateParts(a.startAt, lang);
                  const st = statusMeta(a.status);
                  const tomorrow = scope === 'upcoming' && isTomorrowEat(a.startAt);
                  return (
                    <Card key={a.id} style={{ gap: 12 }}>
                      <View style={{ flexDirection: 'row', gap: 12 }}>
                        <View style={styles.dateBlock}>
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                            {parts.weekday}
                          </Text>
                          <Text style={[TYPOGRAPHY.headlineMd, { color: colors.primary }]}>
                            {parts.day}
                          </Text>
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                            {parts.month}
                          </Text>
                        </View>

                        <View style={{ flex: 1, gap: 4 }}>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            {tomorrow && (
                              <Pill label={t('find.tomorrow')} tone="amber" icon="schedule" />
                            )}
                            <Pill label={st.label} tone={st.tone} icon={st.icon} />
                          </View>
                          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                            {parts.time} (EAT)
                          </Text>
                          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                            {a.audiologist.name}
                          </Text>
                          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                            {a.clinic.name}
                            {a.clinic.region ? ` · ${a.clinic.region}` : ''}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardFoot}>
                        <Pill label={a.service.name} tone="neutral" />
                        {scope === 'upcoming' ? (
                          <Button
                            label={t('bookings.details')}
                            variant="secondary"
                            onPress={() => router.push(`/appointment/${a.id}`)}
                            style={{ minHeight: 46, paddingHorizontal: 16 }}
                          />
                        ) : a.status === 'no_show' ? (
                          <Button
                            label={t('followUp.rescheduleNow')}
                            variant="primary"
                            onPress={() => router.push(`/appointment/${a.id}`)}
                            style={{ minHeight: 46, paddingHorizontal: 16 }}
                          />
                        ) : (
                          <Button
                            label={a.followUpOutcome ? t('followUp.outcomeTitle') : t('bookings.bookAgain')}
                            variant="secondary"
                            onPress={() =>
                              a.followUpOutcome
                                ? router.push(`/appointment/${a.id}`)
                                : router.push(`/audiologist/${a.audiologist.id}`)
                            }
                            style={{ minHeight: 46, paddingHorizontal: 16 }}
                          />
                        )}
                      </View>
                    </Card>
                  );
                })}

                {scope === 'upcoming' && (
                  <Button
                    label={t('bookings.bookAnother')}
                    onPress={() => router.push('/(tabs)/doctors')}
                    style={{ marginTop: 6 }}
                  />
                )}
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
    header: {
      paddingHorizontal: SPACING.page,
      paddingTop: 12,
      paddingBottom: 10,
    },
    body: {
      paddingHorizontal: SPACING.page,
      paddingBottom: 32,
      gap: 16,
    },
    tabs: {
      flexDirection: 'row',
      gap: 8,
      padding: 4,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
    },
    tab: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabActive: {
      backgroundColor: colors.primary,
    },
    dateBlock: {
      width: 64,
      paddingVertical: 10,
      borderRadius: RADIUS.default,
      backgroundColor: colors.primaryContainer,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      paddingTop: 12,
    },
  });
