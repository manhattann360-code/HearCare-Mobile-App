import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { Appointment, AudiologistDetail } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import { usePhoneGate } from '@/hooks/usePhoneGate';
import { formatEatTime, formatLongDate, openDirections, openPhone } from '@/utils/time';
import { cancelAppointmentReminders } from '@/utils/reminders';
import { TopBar } from '@/components/TopBar';
import { Avatar, ErrorState, SkeletonList } from '@/components/StateViews';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { BottomSheet } from '@/components/BottomSheet';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function AppointmentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const startBooking = useBookingStore((s) => s.startBooking);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [reasonIdx, setReasonIdx] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const detail = useQuery({
    queryKey: ['appointment', id, lang],
    queryFn: () => api.get<Appointment>(`/appointments/${id}`),
    enabled: !!id,
  });

  const a = detail.data;
  const reasons = t('bookings.cancelReasons', { returnObjects: true }) as string[];
  const { navigateWithPhoneGate } = usePhoneGate();

  const onReschedule = async () => {
    if (!a) return;
    try {
      const aud = await api.get<AudiologistDetail>(`/audiologists/${a.audiologist.id}`);
      startBooking(aud, {
        serviceId: a.service.id,
        serviceName: a.service.name,
        rescheduleAppointmentId: a.id,
      });
      navigateWithPhoneGate(`/book/${a.audiologist.id}/datetime`, 'booking');
    } catch {
      router.push(`/audiologist/${a.audiologist.id}`);
    }
  };

  const onConfirmCancel = async () => {
    if (!a) return;
    setCancelError('');
    setCancelling(true);
    try {
      await api.post(`/appointments/${a.id}/cancel`, { reason: reasons[reasonIdx] });
      await cancelAppointmentReminders(a.id);
      setCancelOpen(false);
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      void detail.refetch();
    } catch (e) {
      setCancelError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setCancelling(false);
    }
  };

  const whoLabel =
    !a || a.bookedFor.type === 'self'
      ? t('booking.me')
      : `${a.bookedFor.type === 'child' ? t('booking.myChild') : t('booking.someoneElse')}${a.bookedFor.name ? ` (${a.bookedFor.name})` : ''
      }`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('bookings.detailsTitle')} />

      {detail.isLoading ? (
        <View style={{ padding: SPACING.page }}>
          <SkeletonList count={3} />
        </View>
      ) : detail.isError || !a ? (
        <View style={{ padding: SPACING.page }}>
          <ErrorState onRetry={() => void detail.refetch()} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {/* Status Banner */}
          <Card
            style={{
              backgroundColor: a.status === 'confirmed' ? colors.successContainer : colors.surfaceVariant,
              borderColor: a.status === 'confirmed' ? colors.successContainerStrong : colors.outline,
              gap: 4,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <AppIcon
                name={a.status === 'confirmed' ? 'check_circle' : 'info'}
                size={20}
                color={a.status === 'confirmed' ? colors.success : colors.onSurfaceVariant}
              />
              <Text
                style={[
                  TYPOGRAPHY.labelMd,
                  { color: a.status === 'confirmed' ? colors.onSuccessContainer : colors.onSurfaceVariant },
                ]}
              >
                {a.status === 'confirmed'
                  ? t('followUp.statusUpcoming')
                  : a.status === 'completed'
                    ? t('followUp.statusCompleted')
                    : a.status === 'no_show'
                      ? t('followUp.statusMissed')
                      : a.status === 'rescheduled'
                        ? t('followUp.statusRescheduled')
                        : t('bookings.statusCancelled')}
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {formatLongDate(a.startAt, lang)} · {formatEatTime(a.startAt)}
            </Text>
          </Card>

          {/* Audiologist Card */}
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Pressable
              onPress={() => router.push(`/audiologist/${a.audiologist.id}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}
            >
              <Avatar uri={a.audiologist.photoUrl} initials={a.audiologist.initials} size={56} />
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {a.audiologist.name}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                  {a.clinic.name}
                </Text>
              </View>
            </Pressable>
            {!!(a.clinic.phone || a.audiologist.phone) && (
              <Pressable
                onPress={() => openPhone(a.clinic.phone || a.audiologist.phone)}
                accessibilityRole="button"
                accessibilityLabel={t('find.callClinic')}
                style={styles.callIconBtn}
              >
                <AppIcon name="call" size={22} color={colors.onPrimaryContainer} />
              </Pressable>
            )}
          </Card>

          {/* Details Card */}
          <Card style={{ gap: 0, paddingVertical: 8 }}>
            <View style={styles.row}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {t('booking.service')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>{a.service.name}</Text>
            </View>
            <View style={[styles.row, styles.divTop]}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {t('booking.bookedFor')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>{whoLabel}</Text>
            </View>
            <View style={[styles.row, styles.divTop]}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {t('find.clinic')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>
                {[a.clinic.addressLine, a.clinic.district, a.clinic.region].filter(Boolean).join(', ') || a.clinic.name}
              </Text>
            </View>
            {!!a.followUpReason && (
              <View style={[styles.row, styles.divTop]}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('followUp.reasonLabel')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>{a.followUpReason}</Text>
              </View>
            )}
            {!!a.note && (
              <View style={[styles.row, styles.divTop]}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('bookings.notes')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>{a.note}</Text>
              </View>
            )}
          </Card>

          {a.status === 'no_show' && (
            <Card style={{ backgroundColor: colors.warningContainer, gap: 10 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onWarningContainer }]}>
                {t('followUp.missedPromptTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onWarningContainer }]}>
                {t('followUp.missedPromptBody')}
              </Text>
              <Button label={t('followUp.rescheduleNow')} icon="event_repeat" onPress={onReschedule} />
            </Card>
          )}

          {a.status === 'confirmed' && (
            <Card soft style={{ gap: 10 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.checkInTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {t('followUp.checkInSubtitle')}
              </Text>
              <Button
                label={t('followUp.checkInBtn')}
                variant="secondary"
                icon="favorite"
                onPress={() =>
                  router.push({
                    pathname: '/followup/check-in',
                    params: { appointmentId: a.id },
                  })
                }
              />
            </Card>
          )}

          {a.followUpOutcome && (
            <Card style={{ gap: 10, borderLeftWidth: 4, borderLeftColor: colors.primary }}>
              <View style={{ gap: 2 }}>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {t('followUp.outcomeTitle')}
                </Text>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('followUp.outcomeSubtitle')}
                </Text>
              </View>

              {a.followUpOutcome.interventions.length > 0 && (
                <View style={{ gap: 6 }}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                    {t('followUp.todaysFollowUp')}
                  </Text>
                  {a.followUpOutcome.interventions.map((key) => {
                    const labelMap: Record<string, string> = {
                      assessment_performed: t('followUp.intAssessment'),
                      hearing_aid_checked: t('followUp.intHearingAid'),
                      fine_tuning_performed: t('followUp.intFineTuning'),
                      problem_addressed: t('followUp.intProblemAddressed'),
                      counseling_provided: t('followUp.intCounseling'),
                      other_intervention:
                        a.followUpOutcome?.otherInterventionNote || t('followUp.intOther'),
                    };
                    return (
                      <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <AppIcon name="check_circle" size={18} color={colors.success} />
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                          {labelMap[key] ?? key}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {!!a.followUpOutcome.recommendations && (
                <View style={{ gap: 4 }}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                    {t('followUp.clinicalRecommendations')}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                    {a.followUpOutcome.recommendations}
                  </Text>
                </View>
              )}

              {!!a.followUpOutcome.nextAppointmentDate && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <AppIcon name="event_available" size={18} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                    {t('followUp.nextAppointment')}:{' '}
                    {formatLongDate(a.followUpOutcome.nextAppointmentDate, lang)}
                  </Text>
                </View>
              )}
            </Card>
          )}

          {a.remindersEnabled && a.status === 'confirmed' && (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AppIcon name="notifications_active" size={22} color={colors.primary} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                {t('bookings.remindersOn')}
              </Text>
            </Card>
          )}

          {/* What to bring */}
          {a.status === 'confirmed' && (
            <Card style={{ gap: 10 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('bookings.whatToBring')}
              </Text>
              {[t('bookings.bringReports'), t('bookings.bringNhif'), t('bookings.bringMeds')].map(
                (item) => (
                  <View key={item} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <AppIcon name="check_box" size={20} color={colors.primary} />
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>{item}</Text>
                  </View>
                ),
              )}
            </Card>
          )}

          {/* Actions */}
          <View style={{ gap: 10 }}>
            <Button
              label={t('home.getDirections')}
              icon="directions"
              onPress={() =>
                openDirections({
                  lat: a.clinic.lat,
                  lng: a.clinic.lng,
                  query: `${a.clinic.name} ${a.clinic.addressLine}`,
                })
              }
            />
            {a.status === 'confirmed' && a.canCancel && (
              <Button label={t('bookings.reschedule')} variant="secondary" onPress={onReschedule} />
            )}
            {!!(a.clinic.phone || a.audiologist.phone) && (
              <Button
                label={t('find.callClinic')}
                variant="outline"
                icon="call"
                onPress={() => openPhone(a.clinic.phone || a.audiologist.phone)}
              />
            )}
            {a.status === 'confirmed' && a.canCancel && (
              <Pressable onPress={() => setCancelOpen(true)} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>
                  {t('bookings.cancelAppointment')}
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      )}

      {/* Cancel Bottom Sheet */}
      <BottomSheet
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={t('bookings.cancelTitle')}
      >
        <View style={{ gap: 8 }}>
          {reasons.map((r, i) => {
            const active = reasonIdx === i;
            return (
              <Pressable
                key={r}
                onPress={() => setReasonIdx(i)}
                style={[styles.reasonRow, active && styles.reasonRowActive]}
              >
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>{r}</Text>
                <View style={[styles.radio, active && styles.radioOn]}>
                  {active && <AppIcon name="check" size={14} color={colors.onPrimary} />}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
          {t('booking.cancelPolicy')}
        </Text>
        {!!cancelError && (
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>{cancelError}</Text>
        )}
        <Button
          label={t('bookings.confirmCancel')}
          variant="dangerOutline"
          loading={cancelling}
          onPress={onConfirmCancel}
        />
        <Button
          label={t('bookings.keepAppointment')}
          variant="secondary"
          onPress={() => setCancelOpen(false)}
        />
      </BottomSheet>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 16,
      paddingBottom: 36,
    },
    callIconBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    row: {
      paddingVertical: 12,
      gap: 2,
    },
    divTop: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    reasonRow: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
    },
    reasonRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryContainer,
    },
    radio: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOn: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
  });
