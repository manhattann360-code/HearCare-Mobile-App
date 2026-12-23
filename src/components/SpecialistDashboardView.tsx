import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type {
  FollowUpIntervention,
  SpecialistAppointment,
  SpecialistCareInbox,
  SpecialistMe,
  TimeSlot,
} from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import {
  addEatDays,
  eatDateStr,
  formatEatTime,
  formatShortChipDate,
  openPhone,
  openWhatsApp,
} from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Input } from '@/components/Input';
import { BottomSheet } from '@/components/BottomSheet';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState, ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

type Scope = 'today' | 'upcoming' | 'past' | 'inbox';

const OUTCOME_INTERVENTIONS: { key: FollowUpIntervention; labelKey: string }[] = [
  { key: 'assessment_performed', labelKey: 'followUp.intAssessment' },
  { key: 'hearing_aid_checked', labelKey: 'followUp.intHearingAid' },
  { key: 'fine_tuning_performed', labelKey: 'followUp.intFineTuning' },
  { key: 'problem_addressed', labelKey: 'followUp.intProblemAddressed' },
  { key: 'counseling_provided', labelKey: 'followUp.intCounseling' },
  { key: 'other_intervention', labelKey: 'followUp.intOther' },
];

export function SpecialistDashboardView({
  hideBack = false,
  edges = ['top', 'bottom'],
}: {
  hideBack?: boolean;
  edges?: Edge[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);

  const [scope, setScope] = useState<Scope>('today');
  const [cancelTarget, setCancelTarget] = useState<SpecialistAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<SpecialistAppointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(() => eatDateStr(new Date()));
  const [outcomeTarget, setOutcomeTarget] = useState<SpecialistAppointment | null>(null);
  const [outcomeInterventions, setOutcomeInterventions] = useState<FollowUpIntervention[]>([]);
  const [outcomeOtherNote, setOutcomeOtherNote] = useState('');
  const [outcomeRecommendations, setOutcomeRecommendations] = useState('');
  const [outcomeNextDate, setOutcomeNextDate] = useState('');
  const [outcomeNextReason, setOutcomeNextReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const meQuery = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
  });

  const apptsQuery = useQuery({
    queryKey: ['specialist-appointments', accessToken, scope, lang],
    queryFn: () => api.get<SpecialistAppointment[]>('/specialist/appointments', { scope }),
    enabled: !!accessToken && meQuery.data?.state === 'approved' && scope !== 'inbox',
  });

  const inboxQuery = useQuery({
    queryKey: ['specialist-care-inbox', accessToken],
    queryFn: () => api.get<SpecialistCareInbox>('/specialist/care-inbox'),
    enabled: !!accessToken && meQuery.data?.state === 'approved' && scope === 'inbox',
  });

  const slotsQuery = useQuery({
    queryKey: ['specialist-slots', rescheduleDate],
    queryFn: () => api.get<TimeSlot[]>('/specialist/slots', { date: rescheduleDate }),
    enabled: Boolean(rescheduleTarget && accessToken),
  });

  const refreshAll = async () => {
    await Promise.all([
      meQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: ['specialist-appointments'] }),
      queryClient.invalidateQueries({ queryKey: ['specialist-care-inbox'] }),
    ]);
  };

  if (!accessToken) {
    return (
      <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
        <TopBar title={t('specialistPortal.dashboardTitle')} hideBack={hideBack} />
        <View style={{ padding: SPACING.lg }}>
          <Card style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('specialistPortal.signInPromptTitle')}
            </Text>
            <Button
              label={t('auth.continueWithGoogle')}
              onPress={() => router.replace('/(auth)/login')}
            />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const me = meQuery.data;
  const aud = me?.audiologist;

  const openOutcomeModal = (appt: SpecialistAppointment) => {
    setOutcomeTarget(appt);
    setOutcomeInterventions(['assessment_performed']);
    setOutcomeOtherNote('');
    setOutcomeRecommendations('');
    setOutcomeNextDate('');
    setOutcomeNextReason('');
  };

  const toggleOutcomeIntervention = (key: FollowUpIntervention) => {
    setOutcomeInterventions((prev) =>
      prev.includes(key) ? prev.filter((i) => i !== key) : [...prev, key],
    );
  };

  const submitOutcome = async () => {
    if (!outcomeTarget) return;
    setActionBusy(true);
    try {
      await api.post(`/specialist/appointments/${outcomeTarget.id}/complete`, {
        interventions: outcomeInterventions,
        otherInterventionNote: outcomeOtherNote.trim() || undefined,
        recommendations: outcomeRecommendations.trim() || undefined,
        nextAppointmentDate: outcomeNextDate.trim() || undefined,
        nextCareReason: outcomeNextReason.trim() || undefined,
      });
      setOutcomeTarget(null);
      await refreshAll();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setActionBusy(false);
    }
  };

  const updateHelpStatus = async (id: string, status: 'in_progress' | 'resolved') => {
    setActionBusy(true);
    try {
      await api.patch(`/specialist/help-requests/${id}`, { status });
      await refreshAll();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setActionBusy(false);
    }
  };

  const updateAidStatus = async (id: string, status: 'reviewed' | 'resolved') => {
    setActionBusy(true);
    try {
      await api.patch(`/specialist/hearing-aid-checks/${id}`, { status });
      await refreshAll();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleStatusAction = async (id: string, action: 'complete' | 'no-show') => {
    setActionBusy(true);
    try {
      await api.post(`/specialist/appointments/${id}/${action}`, {});
      await refreshAll();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setActionBusy(false);
    }
  };

  const submitCancel = async () => {
    if (!cancelTarget) return;
    setActionBusy(true);
    try {
      await api.post(`/specialist/appointments/${cancelTarget.id}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });
      setCancelTarget(null);
      setCancelReason('');
      await refreshAll();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setActionBusy(false);
    }
  };

  const submitReschedule = async (startAt: string) => {
    if (!rescheduleTarget) return;
    setActionBusy(true);
    try {
      await api.post(`/specialist/appointments/${rescheduleTarget.id}/reschedule`, { startAt });
      setRescheduleTarget(null);
      await refreshAll();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setActionBusy(false);
    }
  };

  const upcomingDates = Array.from({ length: 7 }, (_, i) => addEatDays(eatDateStr(new Date()), i));

  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('specialistPortal.dashboardTitle')} hideBack={hideBack} />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={apptsQuery.isRefetching || meQuery.isRefetching}
            onRefresh={() => void refreshAll()}
            tintColor={colors.primary}
          />
        }
      >
        {meQuery.isLoading ? (
          <SkeletonList count={2} />
        ) : me && me.state !== 'approved' ? (
          <Card style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('specialistPortal.notApprovedYetTitle')}
            </Text>
            <Button
              label={t('specialistPortal.viewApplicationStatus')}
              onPress={() => router.replace('/specialist/status')}
            />
          </Card>
        ) : (
          <>
            {/* Specialist Summary + Quick Nav */}
            {aud && (
              <Card style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                      {aud.name}
                    </Text>
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                      {aud.title} · {aud.clinicName}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: aud.isActive
                          ? colors.successContainer
                          : colors.warningContainer,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.labelSm,
                        {
                          color: aud.isActive
                            ? colors.onSuccessContainer
                            : colors.onWarningContainer,
                        },
                      ]}
                    >
                      {aud.isActive
                        ? t('specialistPortal.acceptingBookings')
                        : t('specialistPortal.bookingsPaused')}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button
                    variant="secondary"
                    icon="schedule"
                    label={t('specialistPortal.scheduleBtn')}
                    onPress={() => router.push('/specialist/schedule')}
                    style={{ flex: 1, minHeight: 46 }}
                  />
                  <Button
                    variant="outline"
                    icon="person"
                    label={t('specialistPortal.editProfileBtn')}
                    onPress={() => router.push('/specialist/profile-edit')}
                    style={{ flex: 1, minHeight: 46 }}
                  />
                </View>
              </Card>
            )}

            {/* Scope Tabs */}
            <View style={styles.tabsRow}>
              {(['today', 'upcoming', 'past', 'inbox'] as Scope[]).map((tab) => {
                const active = scope === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => setScope(tab)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={[styles.tabPill, active && { backgroundColor: colors.primary }]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.labelSm,
                        { color: active ? colors.onPrimary : colors.onSurfaceVariant },
                      ]}
                      numberOfLines={1}
                    >
                      {tab === 'inbox' ? t('followUp.careInboxTab') : t(`specialistPortal.scope_${tab}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Care Inbox View */}
            {scope === 'inbox' ? (
              inboxQuery.isLoading ? (
                <SkeletonList count={2} />
              ) : inboxQuery.isError ? (
                <ErrorState onRetry={() => void inboxQuery.refetch()} />
              ) : (
                <View style={{ gap: 14 }}>
                  {(inboxQuery.data?.helpRequests.length ?? 0) === 0 &&
                  (inboxQuery.data?.hearingAidChecks.length ?? 0) === 0 &&
                  (inboxQuery.data?.checkIns.length ?? 0) === 0 ? (
                    <EmptyState
                      icon="inbox"
                      title={t('followUp.careInboxTab')}
                      body={t('followUp.careInboxEmpty')}
                    />
                  ) : (
                    <>
                      {(inboxQuery.data?.helpRequests ?? []).map((r) => (
                        <Card key={r.id} style={{ gap: 8, borderLeftWidth: 3, borderLeftColor: colors.error }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                              {r.patientName} · {r.category.replace(/_/g, ' ')}
                            </Text>
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>{r.status}</Text>
                          </View>
                          {!!r.message && (
                            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>{r.message}</Text>
                          )}
                          <View style={styles.controlsWrap}>
                            {!!r.patientPhone && (
                              <Pressable onPress={() => openPhone(r.patientPhone)} style={styles.smallActionBtn}>
                                <AppIcon name="call" size={16} color={colors.primary} />
                                <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>{t('specialistPortal.callPatient')}</Text>
                              </Pressable>
                            )}
                            {r.status !== 'resolved' && (
                              <>
                                <Pressable
                                  disabled={actionBusy}
                                  onPress={() => void updateHelpStatus(r.id, 'in_progress')}
                                  style={[styles.controlBtn, { backgroundColor: colors.primaryContainer }]}
                                >
                                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                                    {t('followUp.markInProgress')}
                                  </Text>
                                </Pressable>
                                <Pressable
                                  disabled={actionBusy}
                                  onPress={() => void updateHelpStatus(r.id, 'resolved')}
                                  style={[styles.controlBtn, { backgroundColor: colors.successContainer }]}
                                >
                                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSuccessContainer }]}>
                                    {t('followUp.markResolved')}
                                  </Text>
                                </Pressable>
                              </>
                            )}
                          </View>
                        </Card>
                      ))}

                      {(inboxQuery.data?.hearingAidChecks ?? []).map((h) => (
                        <Card key={h.id} style={{ gap: 8, borderLeftWidth: 3, borderLeftColor: colors.warning }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                              {h.patientName} · {h.dailyHours}h/day
                            </Text>
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>{h.status}</Text>
                          </View>
                          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                            {h.comfort.replace(/_/g, ' ')} · {h.sound.replace(/_/g, ' ')}
                            {h.problems.length ? ` · ${h.problems.map((p) => p.replace(/_/g, ' ')).join(', ')}` : ''}
                          </Text>
                          {!!h.otherProblemNote && (
                            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>{h.otherProblemNote}</Text>
                          )}
                          {h.status !== 'resolved' && (
                            <View style={styles.controlsWrap}>
                              <Pressable
                                disabled={actionBusy}
                                onPress={() => void updateAidStatus(h.id, 'resolved')}
                                style={[styles.controlBtn, { backgroundColor: colors.successContainer }]}
                              >
                                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSuccessContainer }]}>
                                  {t('followUp.markResolved')}
                                </Text>
                              </Pressable>
                            </View>
                          )}
                        </Card>
                      ))}

                      {(inboxQuery.data?.checkIns ?? []).map((c) => (
                        <Card
                          key={c.id}
                          style={{
                            gap: 6,
                            borderLeftWidth: 3,
                            borderLeftColor: c.hasRedFlags ? colors.error : colors.primary,
                          }}
                        >
                          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                            {c.patientName} · {t('followUp.checkInTitle')}
                          </Text>
                          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                            Hearing: {c.hearingStatus} · Communication: {c.communication.replace(/_/g, ' ')} · Symptoms: {c.symptoms.join(', ')}
                          </Text>
                          {!!c.note && (
                            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>{c.note}</Text>
                          )}
                        </Card>
                      ))}
                    </>
                  )}
                </View>
              )
            ) : apptsQuery.isLoading ? (
              <SkeletonList count={2} />
            ) : apptsQuery.isError ? (
              <ErrorState onRetry={() => void apptsQuery.refetch()} />
            ) : (apptsQuery.data ?? []).length === 0 ? (
              <EmptyState
                icon="calendar_month"
                title={t('specialistPortal.emptyBookingsTitle')}
                body={t('specialistPortal.emptyBookingsBody')}
              />
            ) : (
              (apptsQuery.data ?? []).map((a) => {
                const isConfirmed = a.status === 'confirmed';
                const patientLabel =
                  a.bookedFor?.type !== 'self' && a.bookedFor?.name
                    ? `${a.bookedFor.name} (${a.patient.name || a.patient.phone})`
                    : a.patient.name || a.patient.phone;

                const statusLabel =
                  a.status === 'confirmed'
                    ? t('bookings.statusConfirmed')
                    : a.status === 'completed'
                      ? t('bookings.statusCompleted')
                      : a.status === 'no_show'
                        ? t('bookings.statusNoShow')
                        : t('bookings.statusCancelled');

                return (
                  <Card key={a.id} style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.primary }]}>
                          {formatShortChipDate(eatDateStr(a.startAt), lang)} · {formatEatTime(a.startAt)} EAT
                        </Text>
                        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                          {patientLabel}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                          {a.serviceName} · {a.patient.phone}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor:
                              a.status === 'completed'
                                ? colors.successContainer
                                : a.status === 'cancelled' || a.status === 'no_show'
                                  ? colors.errorContainer
                                  : colors.primaryContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.labelSm,
                            {
                              color:
                                a.status === 'completed'
                                  ? colors.onSuccessContainer
                                  : a.status === 'cancelled' || a.status === 'no_show'
                                    ? colors.onErrorContainer
                                    : colors.onPrimaryContainer,
                            },
                          ]}
                        >
                          {statusLabel}
                        </Text>
                      </View>
                    </View>

                    {!!a.note && (
                      <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                        {a.note}
                      </Text>
                    )}

                    {/* Contact row */}
                    {!!a.patient.phone && (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable
                          onPress={() => openPhone(a.patient.phone)}
                          style={styles.smallActionBtn}
                        >
                          <AppIcon name="call" size={16} color={colors.primary} />
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                            {t('specialistPortal.callPatient')}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => openWhatsApp(a.patient.phone)}
                          style={styles.smallActionBtn}
                        >
                          <AppIcon name="chat" size={16} color={colors.primary} />
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                            WhatsApp
                          </Text>
                        </Pressable>
                      </View>
                    )}

                    {!!a.latestCheckIn && (
                      <View
                        style={{
                          padding: 10,
                          borderRadius: RADIUS.sm,
                          backgroundColor: a.latestCheckIn.hasRedFlags
                            ? colors.errorContainer
                            : colors.surfaceVariant,
                          gap: 2,
                        }}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.labelSm,
                            { color: a.latestCheckIn.hasRedFlags ? colors.error : colors.primary },
                          ]}
                        >
                          {t('followUp.checkInTitle')}: {a.latestCheckIn.hearingStatus} ·{' '}
                          {a.latestCheckIn.communication.replace(/_/g, ' ')}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 12 }]}>
                          {a.latestCheckIn.symptoms.join(', ')}
                          {a.latestCheckIn.note ? ` — ${a.latestCheckIn.note}` : ''}
                        </Text>
                      </View>
                    )}

                    {/* Confirmed booking controls */}
                    {isConfirmed && (
                      <View style={styles.controlsWrap}>
                        <Pressable
                          disabled={actionBusy}
                          onPress={() => openOutcomeModal(a)}
                          style={[styles.controlBtn, { backgroundColor: colors.successContainer }]}
                        >
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSuccessContainer }]}>
                            {t('specialistPortal.markCompleted')}
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={actionBusy}
                          onPress={() => void handleStatusAction(a.id, 'no-show')}
                          style={[styles.controlBtn, { backgroundColor: colors.warningContainer }]}
                        >
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onWarningContainer }]}>
                            {t('specialistPortal.markNoShow')}
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={actionBusy}
                          onPress={() => {
                            setRescheduleTarget(a);
                            setRescheduleDate(eatDateStr(a.startAt));
                          }}
                          style={[styles.controlBtn, { backgroundColor: colors.primaryContainer }]}
                        >
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                            {t('bookings.reschedule')}
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={actionBusy}
                          onPress={() => setCancelTarget(a)}
                          style={[styles.controlBtn, { backgroundColor: colors.errorContainer }]}
                        >
                          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onErrorContainer }]}>
                            {t('common.cancel')}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </Card>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {/* Follow-Up Outcome Bottom Sheet */}
      <BottomSheet
        visible={Boolean(outcomeTarget)}
        onClose={() => setOutcomeTarget(null)}
        title={t('followUp.outcomeTitle')}
      >
        <View style={{ gap: 12 }}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('followUp.todaysFollowUp')}
          </Text>
          <View style={{ gap: 6 }}>
            {OUTCOME_INTERVENTIONS.map((item) => {
              const checked = outcomeInterventions.includes(item.key);
              return (
                <Pressable
                  key={item.key}
                  onPress={() => toggleOutcomeIntervention(item.key)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 42,
                    paddingHorizontal: 10,
                    borderRadius: RADIUS.sm,
                    backgroundColor: checked ? colors.primaryContainer : colors.surfaceVariant,
                  }}
                >
                  <AppIcon
                    name={checked ? 'check_box' : 'check_box_outline_blank'}
                    size={20}
                    color={checked ? colors.primary : colors.onSurfaceVariant}
                  />
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                    {t(item.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {outcomeInterventions.includes('other_intervention') && (
            <Input
              placeholder={t('followUp.otherInterventionPlaceholder')}
              value={outcomeOtherNote}
              onChangeText={setOutcomeOtherNote}
            />
          )}

          <Input
            label={t('followUp.clinicalRecommendations')}
            placeholder={t('followUp.recommendationsPlaceholder')}
            value={outcomeRecommendations}
            onChangeText={setOutcomeRecommendations}
            multiline
            numberOfLines={3}
          />

          <Input
            label={t('followUp.nextCareDateLabel')}
            placeholder="YYYY-MM-DD"
            value={outcomeNextDate}
            onChangeText={setOutcomeNextDate}
          />

          <Input
            label={t('followUp.nextCareReasonLabel')}
            placeholder={t('followUp.nextCareReasonPlaceholder')}
            value={outcomeNextReason}
            onChangeText={setOutcomeNextReason}
          />

          <Button
            label={t('followUp.saveOutcomeBtn')}
            icon="check_circle"
            loading={actionBusy}
            onPress={() => void submitOutcome()}
          />
        </View>
      </BottomSheet>

      {/* Cancel Reason Bottom Sheet */}
      <BottomSheet
        visible={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={t('specialistPortal.cancelTitle')}
      >
        <Input
          label={t('specialistPortal.cancelReasonLabel')}
          value={cancelReason}
          onChangeText={setCancelReason}
          placeholder={t('specialistPortal.cancelReasonPlaceholder')}
        />
        <Button
          label={t('bookings.confirmCancel')}
          loading={actionBusy}
          onPress={() => void submitCancel()}
        />
      </BottomSheet>

      {/* Reschedule Slot Picker Bottom Sheet */}
      <BottomSheet
        visible={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={t('booking.rescheduleTitle')}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {upcomingDates.map((d) => {
            const active = rescheduleDate === d;
            return (
              <Pressable
                key={d}
                onPress={() => setRescheduleDate(d)}
                style={[
                  styles.dateChip,
                  active && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text style={[TYPOGRAPHY.labelSm, { color: active ? colors.onPrimary : colors.onSurface }]}>
                  {formatShortChipDate(d, lang)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {slotsQuery.isLoading ? (
          <SkeletonList count={1} />
        ) : (slotsQuery.data ?? []).length === 0 ? (
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {t('booking.noSlotsDay')}
          </Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(slotsQuery.data ?? []).map((slot) => (
              <Pressable
                key={slot.startAt}
                disabled={actionBusy}
                onPress={() => void submitReschedule(slot.startAt)}
                style={styles.slotChip}
              >
                <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onPrimaryContainer }]}>
                  {slot.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </BottomSheet>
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
    statusPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
    },
    tabsRow: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceVariant,
      borderRadius: RADIUS.full,
      padding: 4,
      gap: 4,
    },
    tabPill: {
      flex: 1,
      minHeight: 42,
      borderRadius: RADIUS.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    smallActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      minHeight: 40,
    },
    controlsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    controlBtn: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADIUS.md,
      minHeight: 38,
      justifyContent: 'center',
    },
    dateChip: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
    },
    slotChip: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      minHeight: 44,
      justifyContent: 'center',
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
