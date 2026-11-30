import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AudiologistDetail, DayAvailability, TimeSlot } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import { addEatDays, eatDateStr, formatMonthYear, formatShortChipDate } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Avatar, ErrorState, SkeletonList } from '@/components/StateViews';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function BookDateTimeScreen() {
  const { audiologistId } = useLocalSearchParams<{ audiologistId: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const draft = useBookingStore((s) => s.draft);
  const startBooking = useBookingStore((s) => s.startBooking);
  const updateDraft = useBookingStore((s) => s.updateDraft);

  const today = eatDateStr(new Date());
  const to = addEatDays(today, 13);

  const audQuery = useQuery({
    queryKey: ['audiologist', audiologistId, lang],
    queryFn: () => api.get<AudiologistDetail>(`/audiologists/${audiologistId}`),
    enabled: !!audiologistId,
  });

  useEffect(() => {
    if (audQuery.data && draft.audiologistId !== audQuery.data.id) {
      startBooking(audQuery.data);
    }
  }, [audQuery.data, draft.audiologistId, startBooking]);

  const avail = useQuery({
    queryKey: ['availability', audiologistId, today, to],
    queryFn: () => api.get<DayAvailability[]>(`/audiologists/${audiologistId}/availability`, { from: today, to }),
    enabled: !!audiologistId,
  });

  const [selectedDate, setSelectedDate] = useState(draft.date || '');
  const [selectedStartAt, setSelectedStartAt] = useState(draft.startAt || '');

  useEffect(() => {
    if (!selectedDate && avail.data?.length) {
      const firstOpen = avail.data.find((d) => d.slots > 0)?.date ?? avail.data[0].date;
      setSelectedDate(firstOpen);
    }
  }, [avail.data, selectedDate]);

  const slots = useQuery({
    queryKey: ['slots', audiologistId, selectedDate, lang],
    queryFn: () => api.get<TimeSlot[]>(`/audiologists/${audiologistId}/slots`, { date: selectedDate }),
    enabled: !!audiologistId && !!selectedDate,
  });

  const aud = audQuery.data ?? draft.audiologist;
  const isReschedule = !!draft.rescheduleAppointmentId;

  const onContinue = () => {
    updateDraft({ date: selectedDate, startAt: selectedStartAt });
    if (isReschedule) {
      router.push(`/book/${audiologistId}/review`);
    } else {
      router.push(`/book/${audiologistId}/details`);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={isReschedule ? t('booking.rescheduleTitle') : t('booking.title')}
        step={1}
        totalSteps={isReschedule ? 2 : 3}
      />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {aud && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
            <Avatar uri={aud.photoUrl} initials={aud.initials} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>{aud.name}</Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {aud.clinic.name} · {aud.clinic.region}
              </Text>
            </View>
          </Card>
        )}

        {/* Choose a date */}
        <View style={{ gap: 12 }}>
          <View style={styles.sectionHead}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
              {t('booking.chooseDate')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <AppIcon name="calendar_month" size={18} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurfaceVariant }]}>
                {formatMonthYear(selectedDate || today, lang)}
              </Text>
            </View>
          </View>

          {avail.isLoading ? (
            <SkeletonList count={1} />
          ) : avail.isError ? (
            <ErrorState onRetry={() => void avail.refetch()} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {avail.data?.map((d) => {
                const selected = selectedDate === d.date;
                const disabled = d.slots === 0;
                return (
                  <Pressable
                    key={d.date}
                    disabled={disabled}
                    onPress={() => {
                      setSelectedDate(d.date);
                      setSelectedStartAt('');
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled }}
                    style={[
                      styles.dateChip,
                      selected && styles.dateChipSelected,
                      disabled && styles.dateChipDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.labelMd,
                        { color: selected ? colors.onPrimary : disabled ? colors.onSurfaceVariant : colors.onSurface },
                      ]}
                    >
                      {formatShortChipDate(d.date, lang)}
                    </Text>
                    <Text
                      style={[
                        TYPOGRAPHY.labelSm,
                        {
                          color: selected
                            ? colors.onPrimary
                            : disabled
                              ? colors.onSurfaceVariant
                              : colors.onSuccessContainer,
                        },
                      ]}
                    >
                      {disabled ? t('booking.fullyBooked') : t('booking.slotsCount', { count: d.slots })}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Choose a time */}
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
              {t('booking.chooseTime')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {t('common.eat')}
            </Text>
          </View>

          {slots.isLoading ? (
            <SkeletonList count={1} />
          ) : (slots.data?.length ?? 0) === 0 ? (
            <Card>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {t('booking.noSlotsDay')}
              </Text>
            </Card>
          ) : (
            <View style={styles.slotGrid}>
              {slots.data?.map((s) => {
                const selected = selectedStartAt === s.startAt;
                return (
                  <Pressable
                    key={s.startAt}
                    onPress={() => setSelectedStartAt(s.startAt)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={[styles.slotBtn, selected && styles.slotBtnSelected]}
                  >
                    {selected && <AppIcon name="schedule" size={16} color={colors.onPrimary} />}
                    <Text
                      style={[
                        TYPOGRAPHY.labelMd,
                        { color: selected ? colors.onPrimary : colors.onSurface },
                      ]}
                    >
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button label={t('common.continue')} disabled={!selectedStartAt} onPress={onContinue} />
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 24,
      paddingBottom: 24,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    dateChip: {
      minWidth: 88,
      minHeight: 62,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.default,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    dateChipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    dateChipDisabled: {
      backgroundColor: colors.surfaceVariant,
      borderColor: colors.outlineVariant,
      opacity: 0.7,
    },
    slotGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    slotBtn: {
      width: '31.5%',
      minHeight: SPACING.tapMin,
      borderRadius: RADIUS.default,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingHorizontal: 6,
    },
    slotBtnSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    footer: {
      padding: SPACING.page,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
  });
