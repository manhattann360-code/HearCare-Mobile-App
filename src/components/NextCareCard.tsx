import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Appointment, AudiologistDetail, ClinicalRecord, NextCareSummary } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import { usePhoneGate } from '@/hooks/usePhoneGate';
import { formatEatTime, formatLongDate, formatShortChipDate } from '@/utils/time';
import { addFollowUpToCalendar } from '@/utils/reminders';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card, Pill } from '@/components/Card';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

interface NextCareCardProps {
  data: NextCareSummary;
  compact?: boolean;
}

export function NextCareCard({ data, compact = false }: NextCareCardProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const startBooking = useBookingStore((s) => s.startBooking);
  const { navigateWithPhoneGate } = usePhoneGate();

  const appt: Appointment | null = data.primaryAppointment;
  const recordFollowUp: ClinicalRecord | null = data.upcomingRecordFollowUp;

  if (!appt && !recordFollowUp) return null;

  const handleReschedule = async (target: Appointment) => {
    try {
      const aud = await api.get<AudiologistDetail>(`/audiologists/${target.audiologist.id}`);
      startBooking(aud, {
        serviceId: target.service.id,
        serviceName: target.service.name,
        rescheduleAppointmentId: target.status === 'confirmed' ? target.id : undefined,
      });
      navigateWithPhoneGate(`/book/${target.audiologist.id}/datetime`, 'booking');
    } catch {
      router.push(`/audiologist/${target.audiologist.id}`);
    }
  };

  const handleAddRecordToCalendar = async (rec: ClinicalRecord) => {
    const ok = await addFollowUpToCalendar(rec, lang);
    Alert.alert(
      t('followUp.addToCalendar'),
      ok ? t('followUp.addedToCalendar') : t('followUp.calendarUnavailable'),
    );
  };

  if (appt) {
    const statusMap: Record<
      Appointment['status'],
      { label: string; tone: 'green' | 'blue' | 'amber' | 'neutral'; icon: string }
    > = {
      confirmed: { label: t('followUp.statusUpcoming'), tone: 'green', icon: 'event_available' },
      completed: { label: t('followUp.statusCompleted'), tone: 'blue', icon: 'check_circle' },
      no_show: { label: t('followUp.statusMissed'), tone: 'amber', icon: 'warning' },
      rescheduled: { label: t('followUp.statusRescheduled'), tone: 'blue', icon: 'update' },
      cancelled: { label: t('bookings.statusCancelled'), tone: 'neutral', icon: 'close' },
    };
    const st = statusMap[appt.status] ?? statusMap.confirmed;
    const isMissed = appt.status === 'no_show';
    const isUpcoming = appt.status === 'confirmed';
    const reason = appt.followUpReason?.trim() || appt.service.name;

    return (
      <Card style={[styles.card, cardShadow]}>
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <View style={styles.iconBox}>
              <AppIcon name="event_note" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                {t('followUp.nextCareTitle').toUpperCase()}
              </Text>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.nextAppointment')}
              </Text>
            </View>
          </View>
          <Pill label={st.label} tone={st.tone} icon={st.icon} />
        </View>

        <View style={styles.metaBlock}>
          <View style={styles.metaRow}>
            <AppIcon name="schedule" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.labelLg, styles.tabularNums, { color: colors.onSurface, flex: 1 }]}>
              {formatLongDate(appt.startAt, lang)} · {formatEatTime(appt.startAt)}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <AppIcon name="local_hospital" size={18} color={colors.onSurfaceVariant} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
              {appt.clinic.name}
              {appt.clinic.region ? ` · ${appt.clinic.region}` : ''}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <AppIcon name="person" size={18} color={colors.onSurfaceVariant} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
              {appt.audiologist.name}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <AppIcon name="assignment" size={18} color={colors.onSurfaceVariant} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
              {t('followUp.reasonLabel')}: {reason}
            </Text>
          </View>
        </View>

        {isUpcoming && appt.remindersEnabled && (
          <View style={styles.reminderStrip}>
            <AppIcon name="notifications_active" size={16} color={colors.primary} />
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer, flex: 1 }]}>
              {t('followUp.remindersActive')}
            </Text>
          </View>
        )}

        {isMissed && (
          <View style={styles.missedBanner}>
            <AppIcon name="event_busy" size={20} color={colors.onWarningContainer} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onWarningContainer }]}>
                {t('followUp.missedPromptTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onWarningContainer, fontSize: 13 }]}>
                {t('followUp.missedPromptBody')}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.actionsRow}>
          {isMissed ? (
            <Button
              label={t('followUp.rescheduleNow')}
              icon="event_repeat"
              onPress={() => void handleReschedule(appt)}
              style={{ flex: 1, minHeight: 48 }}
            />
          ) : (
            <Button
              label={t('followUp.viewAppointment')}
              variant="primary"
              onPress={() => router.push(`/appointment/${appt.id}`)}
              style={{ flex: 1, minHeight: 48 }}
            />
          )}

          {isUpcoming && !compact && (
            <Button
              label={t('followUp.checkInBtn')}
              variant="secondary"
              icon="favorite"
              onPress={() =>
                router.push({
                  pathname: '/followup/check-in',
                  params: { appointmentId: appt.id },
                })
              }
              style={{ flex: 1, minHeight: 48 }}
            />
          )}
        </View>
      </Card>
    );
  }

  // Fallback: upcoming follow-up from an uploaded clinic report or clinic outcome
  if (recordFollowUp && recordFollowUp.nextFollowUpDate) {
    return (
      <Card style={[styles.card, cardShadow]}>
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <View style={styles.iconBox}>
              <AppIcon name="description" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                {t('followUp.nextCareTitle').toUpperCase()}
              </Text>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('followUp.upcomingReportFollowUp')}
              </Text>
            </View>
          </View>
          <Pill label={t('followUp.statusUpcoming')} tone="green" icon="event_available" />
        </View>

        <View style={styles.metaBlock}>
          <View style={styles.metaRow}>
            <AppIcon name="calendar_month" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.labelLg, styles.tabularNums, { color: colors.onSurface, flex: 1 }]}>
              {formatShortChipDate(recordFollowUp.nextFollowUpDate.slice(0, 10), lang)}
            </Text>
          </View>
          {!!recordFollowUp.clinicName && (
            <View style={styles.metaRow}>
              <AppIcon name="local_hospital" size={18} color={colors.onSurfaceVariant} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                {recordFollowUp.clinicName}
              </Text>
            </View>
          )}
          {!!recordFollowUp.specialistName && (
            <View style={styles.metaRow}>
              <AppIcon name="person" size={18} color={colors.onSurfaceVariant} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
                {recordFollowUp.specialistName}
              </Text>
            </View>
          )}
          {!!(recordFollowUp.nextFollowUpReason || recordFollowUp.title) && (
            <View style={styles.metaRow}>
              <AppIcon name="assignment" size={18} color={colors.onSurfaceVariant} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
                {recordFollowUp.nextFollowUpReason || recordFollowUp.title}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.actionsRow}>
          <Button
            label={t('followUp.addToCalendar')}
            variant="secondary"
            icon="calendar_month"
            onPress={() => void handleAddRecordToCalendar(recordFollowUp)}
            style={{ flex: 1, minHeight: 46 }}
          />
          <Pressable
            onPress={() => router.push(`/passport/record/${recordFollowUp.id}`)}
            style={styles.outlineLink}
          >
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
              {t('passport.viewReport')}
            </Text>
          </Pressable>
        </View>
      </Card>
    );
  }

  return null;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      gap: SPACING.md,
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      flex: 1,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metaBlock: {
      gap: SPACING.xs,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
    reminderStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      backgroundColor: colors.primaryContainer,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 8,
      borderRadius: RADIUS.sm,
    },
    missedBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.sm,
      backgroundColor: colors.warningContainer,
      padding: SPACING.sm,
      borderRadius: RADIUS.md,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      marginTop: 2,
    },
    outlineLink: {
      minHeight: 46,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

