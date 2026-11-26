import React from 'react';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { COLORS } from '@/theme/tokens';

const MAP: Record<string, { lib: 'mc' | 'mi'; name: string }> = {
  home: { lib: 'mc', name: 'home-outline' },
  home_filled: { lib: 'mc', name: 'home' },
  medical_services: { lib: 'mc', name: 'stethoscope' },
  calendar_month: { lib: 'mc', name: 'calendar-month-outline' },
  menu_book: { lib: 'mc', name: 'book-open-variant' },
  notifications: { lib: 'mc', name: 'bell-outline' },
  notifications_active: { lib: 'mc', name: 'bell-ring-outline' },
  person_search: { lib: 'mc', name: 'account-search-outline' },
  hearing: { lib: 'mc', name: 'ear-hearing' },
  hearing_disabled: { lib: 'mc', name: 'ear-hearing-off' },
  hearing_aid: { lib: 'mc', name: 'ear-hearing' },
  child_care: { lib: 'mc', name: 'baby-face-outline' },
  crib: { lib: 'mc', name: 'cradle-outline' },
  graphic_eq: { lib: 'mc', name: 'waveform' },
  clean_hands: { lib: 'mc', name: 'hand-wash-outline' },
  volume_up: { lib: 'mc', name: 'volume-high' },
  record_voice_over: { lib: 'mc', name: 'account-voice' },
  chevron_right: { lib: 'mi', name: 'chevron-right' },
  arrow_back: { lib: 'mi', name: 'arrow-back' },
  arrow_forward: { lib: 'mi', name: 'arrow-forward' },
  close: { lib: 'mi', name: 'close' },
  search: { lib: 'mi', name: 'search' },
  tune: { lib: 'mi', name: 'tune' },
  location_on: { lib: 'mi', name: 'location-on' },
  verified: { lib: 'mi', name: 'verified' },
  verified_user: { lib: 'mi', name: 'verified-user' },
  local_hospital: { lib: 'mi', name: 'local-hospital' },
  schedule: { lib: 'mi', name: 'schedule' },
  call: { lib: 'mi', name: 'call' },
  chat: { lib: 'mc', name: 'whatsapp' },
  directions: { lib: 'mi', name: 'directions' },
  map: { lib: 'mi', name: 'map' },
  event: { lib: 'mi', name: 'event' },
  check_circle: { lib: 'mi', name: 'check-circle' },
  check: { lib: 'mi', name: 'check' },
  check_box: { lib: 'mi', name: 'check-box' },
  bookmark: { lib: 'mi', name: 'bookmark' },
  bookmark_border: { lib: 'mi', name: 'bookmark-border' },
  download: { lib: 'mi', name: 'download' },
  download_done: { lib: 'mi', name: 'download-done' },
  text_fields: { lib: 'mi', name: 'text-fields' },
  share: { lib: 'mi', name: 'share' },
  tips_and_updates: { lib: 'mi', name: 'lightbulb-outline' },
  info: { lib: 'mi', name: 'info-outline' },
  warning: { lib: 'mi', name: 'warning-amber' },
  error: { lib: 'mi', name: 'error-outline' },
  cloud_off: { lib: 'mi', name: 'cloud-off' },
  wifi_off: { lib: 'mi', name: 'wifi-off' },
  lock: { lib: 'mi', name: 'lock-outline' },
  content_copy: { lib: 'mi', name: 'content-copy' },
  language: { lib: 'mi', name: 'language' },
  help: { lib: 'mi', name: 'help-outline' },
  logout: { lib: 'mi', name: 'logout' },
  delete: { lib: 'mi', name: 'delete-outline' },
  person: { lib: 'mi', name: 'person-outline' },
  school: { lib: 'mi', name: 'school' },
  assignment: { lib: 'mi', name: 'assignment' },
  badge: { lib: 'mi', name: 'badge' },
  support_agent: { lib: 'mi', name: 'support-agent' },
  cyclone: { lib: 'mc', name: 'rotate-3d-variant' },
  headset: { lib: 'mc', name: 'headset' },
  factory: { lib: 'mc', name: 'factory' },
  phone_in_talk: { lib: 'mi', name: 'phone-in-talk' },
  medical_information: { lib: 'mi', name: 'medical-information' },
};

export function AppIcon({
  name,
  size = 22,
  color = COLORS.onSurface,
}: {
  name: string;
  size?: number;
  color?: string;
}) {
  const mapped = MAP[name];
  if (mapped?.lib === 'mi') {
    return <MaterialIcons name={mapped.name as any} size={size} color={color} />;
  }
  return <MaterialCommunityIcons name={(mapped?.name || 'circle-outline') as any} size={size} color={color} />;
}
