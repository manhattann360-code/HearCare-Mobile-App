import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import { formatLongDate, formatWeekdayTime, openDirections } from '@/utils/time';
import { addAppointmentToCalendar } from '@/utils/reminders';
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

export default function BookingSuccessScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const user = useAuthStore((s) => s.user);
  const appt = useBookingStore((s) => s.draft.lastConfirmed);
  const [calAdded, setCalAdded] = useState(false);

  if (!appt) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: 24 }}>
        <Button label={t('booking.backHome')} onPress={() => router.replace('/(tabs)')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 16 }}>
          <Card style={styles.greenCard}>
            <View style={styles.checkCircle}>
              <AppIcon name="check_circle" size={44} color={colors.onPrimary} />
            </View>
            <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onSurface, textAlign: 'center' }]}>
              {t('booking.confirmedTitle')}
            </Text>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Text style={[TYPOGRAPHY.headlineMd, { color: colors.onSuccessContainer }]}>
                {formatWeekdayTime(appt.startAt, lang)}
              </Text>
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>
                {formatLongDate(appt.startAt, lang)} (EAT)
              </Text>
            </View>
            <View style={styles.audDivider}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, textAlign: 'center' }]}>
                {appt.audiologist.name}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSuccessContainer, textAlign: 'center' }]}>
                {appt.clinic.name}
                {appt.clinic.region ? ` · ${appt.clinic.region}` : ''}
              </Text>
            </View>
          </Card>

          <View style={styles.reminderBanner}>
            <AppIcon name="notifications_active" size={22} color={colors.onSuccessContainer} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSuccessContainer, flex: 1 }]}>
              {t('booking.reminderSet')}
            </Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Button
            label={t('booking.viewAppointment')}
            onPress={() => router.replace(`/appointment/${appt.id}`)}
          />
          <Button
            label={calAdded ? t('booking.addedCalendar') : t('booking.addCalendar')}
            variant="secondary"
            icon="event"
            onPress={async () => {
              const ok = await addAppointmentToCalendar(appt, lang);
              if (ok) setCalAdded(true);
            }}
          />
          <Button
            label={t('home.getDirections')}
            variant="outline"
            icon="directions"
            onPress={() =>
              openDirections({
                lat: appt.clinic.lat,
                lng: appt.clinic.lng,
                query: `${appt.clinic.name} ${appt.clinic.addressLine}`,
              })
            }
          />
          <Button
            label={t('booking.backHome')}
            variant="ghost"
            onPress={() => router.replace('/(tabs)')}
          />
          {!!user?.phone && (
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
              {t('booking.smsSent', { phone: user.phone })}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      flexGrow: 1,
      padding: SPACING.page,
      paddingVertical: 24,
      justifyContent: 'space-between',
      gap: 24,
    },
    greenCard: {
      backgroundColor: colors.successContainer,
      borderColor: colors.successContainerStrong,
      alignItems: 'center',
      gap: 14,
      paddingVertical: 24,
    },
    checkCircle: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.success,
      alignItems: 'center',
      justifyContent: 'center',
    },
    audDivider: {
      width: '100%',
      borderTopWidth: 1,
      borderTopColor: colors.successContainerStrong,
      paddingTop: 14,
      gap: 2,
    },
    reminderBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.successContainer,
      borderWidth: 1,
      borderColor: colors.successContainerStrong,
      borderRadius: RADIUS.default,
      padding: SPACING.md,
    },
  });
