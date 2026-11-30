import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';
import type { Appointment } from '@/api/types';
import i18n from '@/i18n';
import { formatEatTime } from './time';

const REMINDER_KEY_PREFIX = 'hearcare_notif_ids:';

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch {
    /* ignore on unsupported platforms */
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleAppointmentReminders(appt: Appointment, lang: 'en' | 'sw' = 'en') {
  if (Platform.OS === 'web' || !appt.remindersEnabled) return;
  const granted = await ensureNotificationPermission();
  if (!granted) return;

  await cancelAppointmentReminders(appt.id);

  const startMs = Date.parse(appt.startAt);
  const now = Date.now();
  const ids: string[] = [];

  const offsets = [
    {
      ms: 24 * 3600_000,
      title: lang === 'sw' ? 'Kikumbusho: miadi kesho' : 'Reminder: appointment tomorrow',
      body: `${appt.audiologist.name} · ${appt.clinic.name} (${formatEatTime(appt.startAt)})`,
    },
    {
      ms: 2 * 3600_000,
      title: lang === 'sw' ? 'Miadi yako iko baada ya saa 2' : 'Your appointment is in 2 hours',
      body: `${appt.audiologist.name} · ${appt.clinic.name} (${formatEatTime(appt.startAt)})`,
    },
  ];

  for (const o of offsets) {
    const triggerMs = startMs - o.ms;
    if (triggerMs > now + 60_000) {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: o.title,
          body: o.body,
          data: { appointmentId: appt.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(triggerMs),
        },
      });
      ids.push(id);
    }
  }

  if (ids.length) {
    await AsyncStorage.setItem(REMINDER_KEY_PREFIX + appt.id, JSON.stringify(ids));
  }
}

export async function cancelAppointmentReminders(appointmentId: string) {
  if (Platform.OS === 'web') return;
  try {
    const raw = await AsyncStorage.getItem(REMINDER_KEY_PREFIX + appointmentId);
    if (!raw) return;
    const ids: string[] = JSON.parse(raw);
    await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
    await AsyncStorage.removeItem(REMINDER_KEY_PREFIX + appointmentId);
  } catch {
    /* ignore */
  }
}

export async function addAppointmentToCalendar(appt: Appointment, lang: 'en' | 'sw' = 'en'): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== 'granted') return false;

  const cals = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const writable =
    cals.find((c) => c.allowsModifications && c.isPrimary) ||
    cals.find((c) => c.allowsModifications);
  if (!writable) return false;

  await Calendar.createEventAsync(writable.id, {
    title: `HearCare: ${appt.service.name} (${appt.audiologist.name})`,
    startDate: new Date(appt.startAt),
    endDate: new Date(appt.endAt),
    location: [appt.clinic.name, appt.clinic.addressLine].filter(Boolean).join(', '),
    notes: i18n.t('booking.calendarNotes', {
      audiologist: appt.audiologist.name,
      clinic: appt.clinic.name,
      lng: lang,
    }),
  });
  return true;
}
