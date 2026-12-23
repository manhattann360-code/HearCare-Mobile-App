import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { SpecialistMe } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { formatLongDate } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export function SpecialistStatusView({
  hideBack = false,
  edges = ['top', 'bottom'],
}: {
  hideBack?: boolean;
  edges?: Edge[];
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const lang = useAuthStore((s) => s.language);
  const logout = useAuthStore((s) => s.logout);

  const meQuery = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
  });

  if (!accessToken) {
    return (
      <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
        <TopBar title={t('specialistPortal.statusTitle')} hideBack={hideBack} />
        <ScrollView contentContainerStyle={styles.body}>
          <Card style={{ gap: 14, alignItems: 'center', padding: SPACING.xl }}>
            <View style={[styles.iconBadge, { backgroundColor: colors.primaryContainer }]}>
              <AppIcon name="medical_services" size={32} color={colors.primary} />
            </View>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface, textAlign: 'center' }]}>
              {t('specialistPortal.signInPromptTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
              {t('specialistPortal.signInPromptBody')}
            </Text>
            <Button
              label={t('auth.continueWithGoogle')}
              onPress={() => router.replace('/(auth)/login')}
              style={{ width: '100%' }}
            />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const data = meQuery.data;
  const app = data?.application;
  const state = data?.state ?? 'none';

  const statusConfig =
    state === 'approved'
      ? {
          bg: colors.successContainer,
          fg: colors.onSuccessContainer,
          icon: 'verified',
          title: t('specialistPortal.statusApprovedTitle'),
          desc: t('specialistPortal.statusApprovedDesc'),
        }
      : state === 'rejected'
        ? {
            bg: colors.errorContainer,
            fg: colors.onErrorContainer,
            icon: 'error',
            title: t('specialistPortal.statusRejectedTitle'),
            desc: t('specialistPortal.statusRejectedDesc'),
          }
        : state === 'pending'
          ? {
              bg: colors.warningContainer,
              fg: colors.onWarningContainer,
              icon: 'schedule',
              title: t('specialistPortal.statusPendingTitle'),
              desc: t('specialistPortal.statusPendingDesc'),
            }
          : {
              bg: colors.surfaceVariant,
              fg: colors.onSurfaceVariant,
              icon: 'medical_services',
              title: t('specialistPortal.statusNoneTitle'),
              desc: t('specialistPortal.statusNoneDesc', { phone: user?.phone ?? '' }),
            };

  const step1Done = state !== 'none';
  const step2Done = state === 'approved' || state === 'rejected';

  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('specialistPortal.statusTitle')} hideBack={hideBack} />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={meQuery.isRefetching}
            onRefresh={() => void meQuery.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        {meQuery.isLoading ? (
          <SkeletonList count={2} />
        ) : meQuery.isError ? (
          <ErrorState onRetry={() => void meQuery.refetch()} />
        ) : (
          <>
            <Card style={{ gap: 12, alignItems: 'center', padding: SPACING.xl }}>
              <View style={[styles.iconBadge, { backgroundColor: statusConfig.bg }]}>
                <AppIcon name={statusConfig.icon} size={34} color={statusConfig.fg} />
              </View>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface, textAlign: 'center' }]}>
                {statusConfig.title}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
                {statusConfig.desc}
              </Text>
            </Card>

            {app && (
              <Card style={{ gap: 12 }}>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {t('specialistPortal.timelineTitle')}
                </Text>

                {[
                  {
                    label: t('specialistPortal.stepSubmitted'),
                    sub: formatLongDate(app.createdAt, lang),
                    done: step1Done,
                    active: state === 'pending',
                  },
                  {
                    label: t('specialistPortal.stepUnderReview'),
                    sub: app.facilityName,
                    done: step2Done,
                    active: state === 'pending',
                  },
                  {
                    label:
                      state === 'rejected'
                        ? t('specialistPortal.stepRejected')
                        : t('specialistPortal.stepApproved'),
                    sub: app.reviewedAt ? formatLongDate(app.reviewedAt, lang) : t('specialistPortal.awaitingReview'),
                    done: state === 'approved',
                    rejected: state === 'rejected',
                    active: false,
                  },
                ].map((item, idx) => {
                  const dotColor = item.rejected
                    ? colors.error
                    : item.done
                      ? colors.success
                      : item.active
                        ? colors.warning
                        : colors.outline;
                  return (
                    <View key={idx} style={styles.timelineRow}>
                      <View style={[styles.timelineDot, { backgroundColor: dotColor }]} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, fontSize: 15 }]}>
                          {item.label}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                          {item.sub}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </Card>
            )}

            {state === 'rejected' && !!app?.rejectionReason && (
              <Card soft style={{ borderLeftWidth: 4, borderLeftColor: colors.error, gap: 4 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>
                  {t('specialistPortal.rejectionReasonLabel')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                  {app.rejectionReason}
                </Text>
              </Card>
            )}

            <View style={{ gap: 10 }}>
              {state === 'approved' && (
                <Button
                  label={t('specialistPortal.openDashboard')}
                  icon="calendar_month"
                  onPress={() => router.replace('/specialist/dashboard')}
                />
              )}
              {(state === 'none' || state === 'rejected') && (
                <Button
                  label={
                    state === 'rejected'
                      ? t('specialistPortal.reapplyBtn')
                      : t('specialist.homeCta')
                  }
                  icon="person_add"
                  onPress={() => router.push('/specialist/register')}
                />
              )}
              <Button
                variant="outline"
                label={t('specialistPortal.refreshStatus')}
                onPress={() => void meQuery.refetch()}
              />
              <Button
                variant="ghost"
                icon="logout"
                label={t('profile.logout')}
                onPress={async () => {
                  await logout();
                  router.replace('/(auth)/login');
                }}
              />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.lg,
      gap: SPACING.md,
      paddingBottom: SPACING.xxl,
    },
    iconBadge: {
      width: 68,
      height: 68,
      borderRadius: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timelineRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingVertical: 4,
    },
    timelineDot: {
      width: 12,
      height: 12,
      borderRadius: RADIUS.full,
      marginTop: 5,
    },
  });
