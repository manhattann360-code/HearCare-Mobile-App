import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { Appointment, SlotOption } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import { formatEatTime, formatLongDate } from '@/utils/time';
import { cancelAppointmentReminders, scheduleAppointmentReminders } from '@/utils/reminders';
import { TopBar } from '@/components/TopBar';
import { Avatar } from '@/components/StateViews';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { BottomSheet } from '@/components/BottomSheet';
import { SignInSheet } from '@/components/SignInSheet';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

function newUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export default function BookReviewConfirmScreen() {
  const { audiologistId } = useLocalSearchParams<{ audiologistId: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const lang = useAuthStore((s) => s.language);
  const accessToken = useAuthStore((s) => s.accessToken);
  const draft = useBookingStore((s) => s.draft);
  const updateDraft = useBookingStore((s) => s.updateDraft);
  const setLastConfirmed = useBookingStore((s) => s.setLastConfirmed);

  const idempotencyKey = useMemo(() => newUuid(), [draft.startAt, audiologistId]);
  const [submitting, setSubmitting] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [slotTakenAlts, setSlotTakenAlts] = useState<SlotOption[] | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const aud = draft.audiologist;
  const isReschedule = !!draft.rescheduleAppointmentId;

  const submitBooking = async () => {
    if (!draft.startAt) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      let appt: Appointment;
      if (isReschedule && draft.rescheduleAppointmentId) {
        appt = await api.post<Appointment>(
          `/appointments/${draft.rescheduleAppointmentId}/reschedule`,
          { startAt: draft.startAt },
        );
        await cancelAppointmentReminders(draft.rescheduleAppointmentId);
      } else {
        appt = await api.post<Appointment>(
          '/appointments',
          {
            audiologistId: draft.audiologistId || audiologistId,
            serviceId: draft.serviceId,
            startAt: draft.startAt,
            bookedFor: {
              type: draft.bookedForType,
              name: draft.bookedForName || undefined,
              ageYears: draft.bookedForAge ? Number(draft.bookedForAge) : null,
            },
            note: draft.note || undefined,
            remindersEnabled: draft.remindersEnabled,
          },
          { 'Idempotency-Key': idempotencyKey },
        );
      }
      await scheduleAppointmentReminders(appt, lang);
      setLastConfirmed(appt);
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      void qc.invalidateQueries({ queryKey: ['audiologists'] });
      router.replace(`/book/${audiologistId}/success`);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'SLOT_TAKEN') {
        setSlotTakenAlts(e.details?.alternatives ?? []);
      } else {
        setErrorMsg(e instanceof ApiError ? e.message : t('common.errorBody'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onConfirmPress = () => {
    if (!accessToken) {
      setSignInOpen(true);
      return;
    }
    void submitBooking();
  };

  const whoLabel =
    draft.bookedForType === 'self'
      ? t('booking.me')
      : `${draft.bookedForType === 'child' ? t('booking.myChild') : t('booking.someoneElse')}${
          draft.bookedForName ? ` (${draft.bookedForName})` : ''
        }`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={t('booking.reviewTitle')}
        step={isReschedule ? 2 : 3}
        totalSteps={isReschedule ? 2 : 3}
      />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Card style={{ gap: 0, paddingVertical: 8 }}>
          {aud && (
            <View style={styles.summaryRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <Avatar uri={aud.photoUrl} initials={aud.initials} size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>{aud.name}</Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                    {aud.clinic.name} · {aud.clinic.region}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {!isReschedule && (
            <View style={[styles.summaryRow, styles.dividerTop]}>
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('booking.service')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>
                  {draft.serviceName}
                </Text>
              </View>
              <Pressable onPress={() => router.replace(`/book/${audiologistId}/details`)}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>{t('common.edit')}</Text>
              </Pressable>
            </View>
          )}

          <View style={[styles.summaryRow, styles.dividerTop]}>
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {t('booking.date')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>
                {draft.startAt ? formatLongDate(draft.startAt, lang) : '—'}
              </Text>
            </View>
            <Pressable onPress={() => router.replace(`/book/${audiologistId}/datetime`)}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>{t('common.edit')}</Text>
            </Pressable>
          </View>

          <View style={[styles.summaryRow, styles.dividerTop]}>
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {t('booking.time')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>
                {draft.startAt ? `${formatEatTime(draft.startAt)} (EAT)` : '—'}
              </Text>
            </View>
            <Pressable onPress={() => router.replace(`/book/${audiologistId}/datetime`)}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>{t('common.edit')}</Text>
            </Pressable>
          </View>

          {!isReschedule && (
            <View style={[styles.summaryRow, styles.dividerTop]}>
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('booking.bookedFor')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>{whoLabel}</Text>
              </View>
              <Pressable onPress={() => router.replace(`/book/${audiologistId}/details`)}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>{t('common.edit')}</Text>
              </Pressable>
            </View>
          )}
        </Card>

        {/* Info Card */}
        <Card soft style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="verified_user" size={22} color={colors.primary} />
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, flex: 1 }]}>
              {t('booking.payAtClinic')}{' '}
              {aud?.acceptsInsurance?.length
                ? aud.acceptsInsurance
                    .map((ins) => (ins === 'Cash' ? t('find.insuranceCash') : ins))
                    .join(' / ')
                : ''}
            </Text>
          </View>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onPrimaryContainer }]}>
            {t('booking.arriveEarly')}
          </Text>
        </Card>

        {/* Reminder Card */}
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <AppIcon name="notifications_active" size={22} color={colors.primary} />
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface, flex: 1 }]}>
            {t('booking.reminderRow')}
          </Text>
          <Switch
            value={draft.remindersEnabled}
            onValueChange={(v) => updateDraft({ remindersEnabled: v })}
            trackColor={{ false: colors.outline, true: colors.primary }}
            thumbColor={colors.onPrimary}
          />
        </Card>

        {!!errorMsg && (
          <Card style={{ backgroundColor: colors.errorContainer, borderColor: colors.error }}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>{errorMsg}</Text>
          </Card>
        )}

        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
          {t('booking.cancelPolicy')}
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={t('booking.confirmBtn')}
          icon="check_circle"
          loading={submitting}
          onPress={onConfirmPress}
        />
      </View>

      {/* 18b Sign-in Gate Bottom Sheet */}
      <SignInSheet
        visible={signInOpen}
        onClose={() => setSignInOpen(false)}
        onSignedIn={() => {
          setSignInOpen(false);
          void submitBooking();
        }}
      />

      {/* 20 Slot Taken Error Sheet */}
      <BottomSheet
        visible={slotTakenAlts !== null}
        onClose={() => setSlotTakenAlts(null)}
        title={t('booking.slotTakenTitle')}
      >
        <View style={{ alignItems: 'center', gap: 12 }}>
          <View style={styles.amberCircle}>
            <AppIcon name="schedule" size={34} color={colors.warning} />
          </View>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
            {t('booking.slotTakenBody')}
          </Text>
        </View>

        {slotTakenAlts && slotTakenAlts.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {slotTakenAlts.map((alt) => (
              <Pressable
                key={alt.startAt}
                onPress={() => {
                  updateDraft({ startAt: alt.startAt });
                  setSlotTakenAlts(null);
                }}
                style={styles.altChip}
              >
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                  {alt.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <Button
          label={t('booking.pickAnother')}
          onPress={() => {
            setSlotTakenAlts(null);
            router.replace(`/book/${audiologistId}/datetime`);
          }}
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
      paddingBottom: 24,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingVertical: 14,
    },
    dividerTop: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    footer: {
      padding: SPACING.page,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    amberCircle: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.warningContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    altChip: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
      borderWidth: 1,
      borderColor: colors.primary,
      justifyContent: 'center',
    },
  });
