import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { SpecialistMe, WeeklyHour } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card, Chip } from '@/components/Card';
import { Input } from '@/components/Input';
import { BottomSheet } from '@/components/BottomSheet';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const TIME_OPTIONS: string[] = [];
for (let h = 6; h <= 21; h++) {
  TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:00`);
  if (h < 21) TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:30`);
}

export default function SpecialistScheduleScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const accessToken = useAuthStore((s) => s.accessToken);
  const meQuery = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
  });

  const aud = meQuery.data?.audiologist;

  const [isActive, setIsActive] = useState(true);
  const [weeklyHours, setWeeklyHours] = useState<WeeklyHour[]>([]);
  const [slotMinutes, setSlotMinutes] = useState(60);
  const [timePicker, setTimePicker] = useState<{ dayOfWeek: number; field: 'start' | 'end' } | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (aud) {
      setIsActive(aud.isActive);
      setWeeklyHours(aud.weeklyHours ?? []);
      setSlotMinutes(aud.slotMinutes ?? 60);
    }
  }, [aud]);

  const daysList = useMemo(
    () => [
      { dow: 1, label: t('specialist.days.mon') },
      { dow: 2, label: t('specialist.days.tue') },
      { dow: 3, label: t('specialist.days.wed') },
      { dow: 4, label: t('specialist.days.thu') },
      { dow: 5, label: t('specialist.days.fri') },
      { dow: 6, label: t('specialist.days.sat') },
      { dow: 0, label: t('specialist.days.sun') },
    ],
    [t],
  );

  const toggleDay = (dow: number, enabled: boolean) => {
    if (enabled) {
      setWeeklyHours((prev) => [...prev, { dayOfWeek: dow, start: '09:00', end: '16:00' }]);
    } else {
      setWeeklyHours((prev) => prev.filter((w) => w.dayOfWeek !== dow));
    }
  };

  const updateDayTime = (dow: number, field: 'start' | 'end', val: string) => {
    setWeeklyHours((prev) => prev.map((w) => (w.dayOfWeek === dow ? { ...w, [field]: val } : w)));
    setTimePicker(null);
  };

  const handleToggleActive = async (next: boolean) => {
    setIsActive(next);
    try {
      await api.patch('/specialist/availability', { isActive: next });
      await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });
    } catch (e) {
      setIsActive(!next);
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    }
  };

  const handleSaveSchedule = async () => {
    if (!weeklyHours.length) {
      Alert.alert(t('common.errorTitle'), t('specialist.errHours'));
      return;
    }
    if (weeklyHours.some((w) => w.start >= w.end)) {
      Alert.alert(t('common.errorTitle'), t('specialist.errHoursRange'));
      return;
    }
    setSaving(true);
    try {
      await api.put('/specialist/schedule', { weeklyHours, slotMinutes });
      await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });
      router.back();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setSaving(false);
    }
  };

  const handleAddTimeOff = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate.trim()) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate.trim())) {
      Alert.alert(t('common.errorTitle'), t('specialistPortal.dateFormatHint'));
      return;
    }
    setSaving(true);
    try {
      await api.post('/specialist/time-off', {
        from: fromDate.trim(),
        to: toDate.trim(),
        reason: leaveReason.trim(),
      });
      setFromDate('');
      setToDate('');
      setLeaveReason('');
      await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTimeOff = async (idx: number) => {
    try {
      await api.del(`/specialist/time-off/${idx}`);
      await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('specialistPortal.scheduleTitle')} />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Pause / Resume Bookings */}
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('specialistPortal.acceptingBookings')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
              {t('specialistPortal.pauseHelp')}
            </Text>
          </View>
          <Switch
            value={isActive}
            onValueChange={(v) => void handleToggleActive(v)}
            trackColor={{ false: colors.outline, true: colors.primary }}
            thumbColor={colors.onPrimary}
          />
        </Card>

        {/* Slot Duration */}
        <Card style={{ gap: 10 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('specialist.slotDuration')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[30, 45, 60].map((m) => (
              <Chip
                key={m}
                label={t('specialist.minutesUnit', { count: m })}
                selected={slotMinutes === m}
                onPress={() => setSlotMinutes(m)}
              />
            ))}
          </View>
        </Card>

        {/* Weekly Hours */}
        <Card style={{ gap: 10 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('specialist.step3Title')}
          </Text>
          {daysList.map((d) => {
            const wh = weeklyHours.find((w) => w.dayOfWeek === d.dow);
            return (
              <View key={d.dow} style={styles.dayRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>{d.label}</Text>
                  <Switch
                    value={Boolean(wh)}
                    onValueChange={(en) => toggleDay(d.dow, en)}
                    trackColor={{ false: colors.outline, true: colors.primary }}
                    thumbColor={colors.onPrimary}
                  />
                </View>
                {wh && (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable
                      onPress={() => setTimePicker({ dayOfWeek: d.dow, field: 'start' })}
                      style={styles.timeBtn}
                    >
                      <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.primary }]}>
                        {t('specialist.startTime')}: {wh.start}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setTimePicker({ dayOfWeek: d.dow, field: 'end' })}
                      style={styles.timeBtn}
                    >
                      <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.primary }]}>
                        {t('specialist.endTime')}: {wh.end}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
          <Button
            label={t('specialistPortal.saveScheduleBtn')}
            loading={saving}
            onPress={() => void handleSaveSchedule()}
          />
        </Card>

        {/* Time Off / Leave */}
        <Card style={{ gap: 12 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('specialistPortal.timeOffTitle')}
          </Text>

          {(aud?.timeOff ?? []).map((item) => (
            <View key={item.index} style={styles.leaveRow}>
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onSurface }]}>
                  {item.from} → {item.to}
                </Text>
                {!!item.reason && (
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                    {item.reason}
                  </Text>
                )}
              </View>
              <Pressable
                onPress={() => void handleDeleteTimeOff(item.index)}
                accessibilityRole="button"
                style={{ padding: 8 }}
              >
                <AppIcon name="delete" size={20} color={colors.error} />
              </Pressable>
            </View>
          ))}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Input
                label={t('specialistPortal.leaveFrom')}
                value={fromDate}
                onChangeText={setFromDate}
                placeholder="2026-12-20"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label={t('specialistPortal.leaveTo')}
                value={toDate}
                onChangeText={setToDate}
                placeholder="2026-12-22"
              />
            </View>
          </View>
          <Input
            label={t('specialistPortal.leaveReason')}
            value={leaveReason}
            onChangeText={setLeaveReason}
            placeholder={t('specialistPortal.leaveReasonPlaceholder')}
          />
          <Button
            variant="secondary"
            label={t('specialistPortal.addTimeOffBtn')}
            loading={saving}
            onPress={() => void handleAddTimeOff()}
          />
        </Card>
      </ScrollView>

      <BottomSheet
        visible={Boolean(timePicker)}
        onClose={() => setTimePicker(null)}
        title={t('specialist.pickTimeTitle')}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TIME_OPTIONS.map((opt) => (
            <Pressable
              key={opt}
              onPress={() =>
                timePicker && updateDayTime(timePicker.dayOfWeek, timePicker.field, opt)
              }
              style={styles.timeOptBtn}
            >
              <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onSurface }]}>
                {opt}
              </Text>
            </Pressable>
          ))}
        </View>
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
    dayRow: {
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      gap: 8,
    },
    timeBtn: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceVariant,
      alignItems: 'center',
    },
    leaveRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 10,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceVariant,
    },
    timeOptBtn: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
