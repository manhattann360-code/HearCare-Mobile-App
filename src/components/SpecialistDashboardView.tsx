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
  SpecialistFollowUpItem,
  SpecialistMe,
  TimeSlot,
} from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import {
  addEatDays,
  eatDateStr,
  formatEatTime,
  formatLongDate,
  formatShortChipDate,
  openPhone,
  openWhatsApp,
} from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card, Pill } from '@/components/Card';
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

type MainTab = 'appointments' | 'hearing_aids' | 'follow_ups' | 'inbox';
type ApptScope = 'today' | 'upcoming' | 'past';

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

  const [mainTab, setMainTab] = useState<MainTab>('appointments');
  const [apptScope, setApptScope] = useState<ApptScope>('today');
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
  const [replyAidTarget, setReplyAidTarget] = useState<SpecialistCareInbox['hearingAidChecks'][number] | null>(null);
  const [replyAidText, setReplyAidText] = useState('');
  const [followUpTarget, setFollowUpTarget] = useState<{ patientId: string; patientName: string } | null>(null);
  const [followUpDateInput, setFollowUpDateInput] = useState(() => addEatDays(eatDateStr(new Date()), 7));
  const [followUpReasonInput, setFollowUpReasonInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const meQuery = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
  });

  const apptsQuery = useQuery({
    queryKey: ['specialist-appointments', accessToken, apptScope, lang],
    queryFn: () => api.get<SpecialistAppointment[]>('/specialist/appointments', { scope: apptScope }),
    enabled: !!accessToken && meQuery.data?.state === 'approved' && mainTab === 'appointments',
  });

  const inboxQuery = useQuery({
    queryKey: ['specialist-care-inbox', accessToken],
    queryFn: () => api.get<SpecialistCareInbox>('/specialist/care-inbox'),
    enabled: !!accessToken && meQuery.data?.state === 'approved',
  });

  const followUpsQuery = useQuery({
    queryKey: ['specialist-follow-ups', accessToken],
    queryFn: () => api.get<SpecialistFollowUpItem[]>('/specialist/follow-ups'),
    enabled: !!accessToken && meQuery.data?.state === 'approved' && mainTab === 'follow_ups',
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
      queryClient.invalidateQueries({ queryKey: ['specialist-follow-ups'] }),
    ]);
  };

  const openAidCount = (inboxQuery.data?.hearingAidChecks ?? []).filter(
    (h) => h.status === 'submitted',
  ).length;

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

  const updateAidStatus = async (
    id: string,
    status: 'reviewed' | 'resolved',
    clinicResponse?: string,
  ) => {
    setActionBusy(true);
    try {
      await api.patch(`/specialist/hearing-aid-checks/${id}`, {
        status,
        clinicResponse: clinicResponse?.trim() || undefined,
      });
      setReplyAidTarget(null);
      setReplyAidText('');
      await refreshAll();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setActionBusy(false);
    }
  };

  const openFollowUpSheet = (
    patientId: string,
    patientName: string,
    existingDate?: string | null,
    existingReason?: string,
  ) => {
    setFollowUpTarget({ patientId, patientName });
    setFollowUpDateInput(
      existingDate ? existingDate.slice(0, 10) : addEatDays(eatDateStr(new Date()), 7),
    );
    setFollowUpReasonInput(existingReason || '');
  };

  const submitClientFollowUp = async () => {
    if (!followUpTarget) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(followUpDateInput.trim())) {
      Alert.alert(t('common.errorTitle'), 'Please enter a date in YYYY-MM-DD format.');
      return;
    }
    setActionBusy(true);
    try {
      await api.post(`/specialist/patients/${followUpTarget.patientId}/follow-up`, {
        nextFollowUpDate: followUpDateInput.trim(),
        reason: followUpReasonInput.trim() || undefined,
      });
      setFollowUpTarget(null);
      setFollowUpReasonInput('');
      await refreshAll();
      Alert.alert(t('followUp.setFollowUpTitle'), t('followUp.setFollowUpSaved'));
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
                    style={{ flex: 1, minHeight: 48 }}
                  />
                  <Button
                    variant="outline"
                    icon="person"
                    label={t('specialistPortal.editProfileBtn')}
                    onPress={() => router.push('/specialist/profile-edit')}
                    style={{ flex: 1, minHeight: 48 }}
                  />
                </View>
              </Card>
            )}

            {/* 4 Clean Top-Level Portal Tabs */}
            <View style={styles.tabsRow}>
              {(
                [
                  { key: 'appointments', label: t('followUp.portalTabAppointments') },
                  { key: 'hearing_aids', label: t('followUp.portalTabHearingAids'), badge: openAidCount },
                  { key: 'follow_ups', label: t('followUp.portalTabFollowUps') },
                  { key: 'inbox', label: t('followUp.portalTabInbox') },
                ] as { key: MainTab; label: string; badge?: number }[]
              ).map((tab) => {
                const active = mainTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setMainTab(tab.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={[styles.tabPill, active && { backgroundColor: colors.primary }]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text
                        style={[
                          TYPOGRAPHY.labelSm,
                          { color: active ? colors.onPrimary : colors.onSurfaceVariant },
                        ]}
                        numberOfLines={1}
                      >
                        {tab.label}
                      </Text>
                      {!!tab.badge && tab.badge > 0 && (
                        <View
                          style={{
                            minWidth: 18,
                            height: 18,
                            borderRadius: 9,
                            paddingHorizontal: 4,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active ? colors.onPrimary : colors.warning,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: active ? colors.primary : '#FFFFFF',
                            }}
                          >
                            {tab.badge}
                          </Text>
                        </View>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Sub-filter pills when Appointments tab is active */}
            {mainTab === 'appointments' && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['today', 'upcoming', 'past'] as ApptScope[]).map((sc) => {
                  const active = apptScope === sc;
                  return (
                    <Pressable
                      key={sc}
                      onPress={() => setApptScope(sc)}
                      style={[
                        styles.dateChip,
                        active && { backgroundColor: colors.primaryContainer, borderColor: colors.primary },
                      ]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.labelSm,
                          { color: active ? colors.primary : colors.onSurfaceVariant },
                        ]}
                      >
                        {t(`specialistPortal.scope_${sc}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Dedicated Hearing-Aid Reports Tab */}
            {mainTab === 'hearing_aids' ? (
              inboxQuery.isLoading ? (
                <SkeletonList count={2} />
              ) : inboxQuery.isError ? (
                <ErrorState onRetry={() => void inboxQuery.refetch()} />
              ) : (inboxQuery.data?.hearingAidChecks ?? []).length === 0 ? (
                <EmptyState
                  icon="hearing_aid"
                  title={t('followUp.portalTabHearingAids')}
                  body={t('followUp.hearingAidsEmpty')}
                />
              ) : (
                <View style={{ gap: 14 }}>
                  {(inboxQuery.data?.hearingAidChecks ?? []).map((h) => {
                    const soundIssue = h.sound !== 'clear';
                    const comfortIssue = h.comfort !== 'comfortable';
                    return (
                      <Card
                        key={h.id}
                        style={{
                          gap: 10,
                          borderLeftWidth: 4,
                          borderLeftColor:
                            h.status === 'resolved'
                              ? colors.success
                              : soundIssue || comfortIssue || h.problems.length > 0
                                ? colors.warning
                                : colors.primary,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                              {h.patientName}
                            </Text>
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                              {h.dailyHours}h/day
                              {h.createdAt ? ` · ${formatLongDate(h.createdAt, lang)}` : ''}
                            </Text>
                          </View>
                          <Pill
                            label={h.status}
                            tone={h.status === 'resolved' ? 'green' : h.status === 'reviewed' ? 'blue' : 'amber'}
                          />
                        </View>

                        {/* Issue summary chips */}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          <Pill
                            label={h.sound.replace(/_/g, ' ')}
                            tone={soundIssue ? 'amber' : 'green'}
                          />
                          <Pill
                            label={h.comfort.replace(/_/g, ' ')}
                            tone={comfortIssue ? 'amber' : 'blue'}
                          />
                          {h.problems.map((p) => (
                            <Pill key={p} label={p.replace(/_/g, ' ')} tone="amber" />
                          ))}
                        </View>

                        {!!h.otherProblemNote && (
                          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                            {h.otherProblemNote}
                          </Text>
                        )}

                        {/* Connected Next Follow-Up strip */}
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 8,
                            padding: 10,
                            borderRadius: RADIUS.md,
                            backgroundColor: colors.surfaceVariant,
                          }}
                        >
                          <AppIcon name="event_available" size={18} color={colors.primary} />
                          <View style={{ flex: 1 }}>
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
                              {h.nextFollowUpDate
                                ? `${t('followUp.nextAppointment')}: ${formatShortChipDate(h.nextFollowUpDate.slice(0, 10), lang)}`
                                : t('followUp.noFollowUpScheduled')}
                            </Text>
                            {!!h.nextFollowUpReason && (
                              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 12 }]}>
                                {h.nextFollowUpReason}
                              </Text>
                            )}
                          </View>
                        </View>

                        {!!h.clinicResponse && (
                          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.primary, fontSize: 13 }]}>
                            {h.clinicResponse}
                          </Text>
                        )}

                        {/* Clinic Actions: Call, WhatsApp, Set Follow-Up, Reply / Resolve */}
                        <View style={styles.controlsWrap}>
                          {!!h.patientPhone && (
                            <>
                              <Pressable onPress={() => openPhone(h.patientPhone)} style={styles.smallActionBtn}>
                                <AppIcon name="call" size={16} color={colors.primary} />
                                <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                                  {t('specialistPortal.callPatient')}
                                </Text>
                              </Pressable>
                              <Pressable onPress={() => openWhatsApp(h.patientPhone)} style={styles.smallActionBtn}>
                                <AppIcon name="chat" size={16} color={colors.success} />
                                <Text style={[TYPOGRAPHY.labelSm, { color: colors.success }]}>
                                  WhatsApp
                                </Text>
                              </Pressable>
                            </>
                          )}
                          {!!h.patientId && (
                            <Pressable
                              disabled={actionBusy}
                              onPress={() =>
                                openFollowUpSheet(
                                  h.patientId,
                                  h.patientName,
                                  h.nextFollowUpDate,
                                  h.nextFollowUpReason,
                                )
                              }
                              style={[styles.controlBtn, { backgroundColor: colors.primaryContainer }]}
                            >
                              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                                {t('followUp.setFollowUpBtn')}
                              </Text>
                            </Pressable>
                          )}
                          {h.status !== 'resolved' && (
                            <Pressable
                              disabled={actionBusy}
                              onPress={() => {
                                setReplyAidTarget(h);
                                setReplyAidText(h.clinicResponse || '');
                              }}
                              style={[styles.controlBtn, { backgroundColor: colors.successContainer }]}
                            >
                              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSuccessContainer }]}>
                                {t('followUp.replyAndUpdateBtn')}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      </Card>
                    );
                  })}
                </View>
              )
            ) : mainTab === 'follow_ups' ? (
              /* Dedicated Follow-Ups Tab */
              followUpsQuery.isLoading ? (
                <SkeletonList count={2} />
              ) : followUpsQuery.isError ? (
                <ErrorState onRetry={() => void followUpsQuery.refetch()} />
              ) : (followUpsQuery.data ?? []).length === 0 ? (
                <EmptyState
                  icon="event_available"
                  title={t('followUp.portalTabFollowUps')}
                  body={t('followUp.followUpsEmpty')}
                />
              ) : (
                <View style={{ gap: 14 }}>
                  {(followUpsQuery.data ?? []).map((f) => {
                    const sourceLabel =
                      f.source === 'appointment'
                        ? t('followUp.sourceAppointment')
                        : f.source === 'clinic_outcome'
                          ? t('followUp.sourceClinicOutcome')
                          : t('followUp.sourcePatientUpload');
                    return (
                      <Card key={f.id} style={{ gap: 10, borderLeftWidth: 4, borderLeftColor: colors.primary }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.primary }]}>
                              {formatShortChipDate(f.nextFollowUpDate.slice(0, 10), lang)}
                            </Text>
                            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                              {f.patientName}
                            </Text>
                            {!!f.reason && (
                              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                                {f.reason}
                              </Text>
                            )}
                          </View>
                          <Pill label={sourceLabel} tone="blue" />
                        </View>

                        {f.openHearingAidReports > 0 && (
                          <View style={{ alignSelf: 'flex-start' }}>
                            <Pill
                              label={t('followUp.openAidReportsBadge', { count: f.openHearingAidReports })}
                              tone="amber"
                              icon="hearing_aid"
                            />
                          </View>
                        )}

                        <View style={styles.controlsWrap}>
                          {!!f.patientPhone && (
                            <>
                              <Pressable onPress={() => openPhone(f.patientPhone)} style={styles.smallActionBtn}>
                                <AppIcon name="call" size={16} color={colors.primary} />
                                <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                                  {t('specialistPortal.callPatient')}
                                </Text>
                              </Pressable>
                              <Pressable onPress={() => openWhatsApp(f.patientPhone)} style={styles.smallActionBtn}>
                                <AppIcon name="chat" size={16} color={colors.success} />
                                <Text style={[TYPOGRAPHY.labelSm, { color: colors.success }]}>
                                  WhatsApp
                                </Text>
                              </Pressable>
                            </>
                          )}
                          <Pressable
                            disabled={actionBusy}
                            onPress={() =>
                              openFollowUpSheet(
                                f.patientId,
                                f.patientName,
                                f.nextFollowUpDate,
                                f.reason,
                              )
                            }
                            style={[styles.controlBtn, { backgroundColor: colors.primaryContainer }]}
                          >
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                              {t('followUp.setFollowUpBtn')}
                            </Text>
                          </Pressable>
                        </View>
                      </Card>
                    );
                  })}
                </View>
              )
            ) : mainTab === 'inbox' ? (
              /* Help Requests & Pre-Visit Check-ins Tab */
              inboxQuery.isLoading ? (
                <SkeletonList count={2} />
              ) : inboxQuery.isError ? (
                <ErrorState onRetry={() => void inboxQuery.refetch()} />
              ) : (
                <View style={{ gap: 14 }}>
                  {(inboxQuery.data?.helpRequests.length ?? 0) === 0 &&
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
                    minHeight: 48,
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

      {/* Hearing-Aid Reply & Status Bottom Sheet */}
      <BottomSheet
        visible={Boolean(replyAidTarget)}
        onClose={() => setReplyAidTarget(null)}
        title={t('followUp.replySheetTitle')}
      >
        <View style={{ gap: SPACING.sm }}>
          {replyAidTarget && (
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {replyAidTarget.patientName} · {replyAidTarget.sound.replace(/_/g, ' ')}
            </Text>
          )}
          <Input
            label={t('followUp.replyInputLabel')}
            value={replyAidText}
            onChangeText={setReplyAidText}
            placeholder={t('followUp.replyInputPlaceholder')}
            multiline
            numberOfLines={3}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              label={t('followUp.markReviewed')}
              variant="secondary"
              loading={actionBusy}
              onPress={() =>
                replyAidTarget && void updateAidStatus(replyAidTarget.id, 'reviewed', replyAidText)
              }
              style={{ flex: 1 }}
            />
            <Button
              label={t('followUp.markResolved')}
              loading={actionBusy}
              onPress={() =>
                replyAidTarget && void updateAidStatus(replyAidTarget.id, 'resolved', replyAidText)
              }
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </BottomSheet>

      {/* Set / Schedule Client Next Follow-Up Bottom Sheet */}
      <BottomSheet
        visible={Boolean(followUpTarget)}
        onClose={() => setFollowUpTarget(null)}
        title={t('followUp.setFollowUpTitle')}
      >
        <View style={{ gap: SPACING.sm }}>
          {followUpTarget && (
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {followUpTarget.patientName}
            </Text>
          )}
          <Input
            label={t('followUp.setFollowUpDateLabel')}
            value={followUpDateInput}
            onChangeText={setFollowUpDateInput}
            placeholder="2026-12-30"
          />
          <Input
            label={t('followUp.setFollowUpReasonLabel')}
            value={followUpReasonInput}
            onChangeText={setFollowUpReasonInput}
            placeholder={t('followUp.setFollowUpReasonPlaceholder')}
            multiline
            numberOfLines={2}
          />
          <Button
            label={t('followUp.setFollowUpBtn')}
            loading={actionBusy}
            onPress={() => void submitClientFollowUp()}
          />
        </View>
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
      minHeight: 48,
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
      minHeight: 48,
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
      minHeight: 48,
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
      minHeight: 48,
      justifyContent: 'center',
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
