import { Linking, Platform } from 'react-native';
import type { Lang } from '@/api/types';

const EAT_OFFSET_MS = 3 * 3600_000;
const DAY_MS = 24 * 3600_000;

const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD_SW = ['Jpl', 'Jtt', 'Jnn', 'Jtn', 'Alh', 'Ijm', 'Jms'];
const WD_EN_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WD_SW_LONG = ['Jumapili', 'Jumatatu', 'Jumanne', 'Jumatano', 'Alhamisi', 'Ijumaa', 'Jumamosi'];
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_SW = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ago', 'Sep', 'Okt', 'Nov', 'Des'];
const MON_EN_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON_SW_LONG = ['Januari', 'Februari', 'Machi', 'Aprili', 'Mei', 'Juni', 'Julai', 'Agosti', 'Septemba', 'Oktoba', 'Novemba', 'Desemba'];

const pad = (n: number) => String(n).padStart(2, '0');

function toEat(d: Date | string) {
  const ms = typeof d === 'string' ? Date.parse(d) : d.getTime();
  return new Date(ms + EAT_OFFSET_MS);
}

export function eatDateStr(d: Date | string = new Date()): string {
  const e = toEat(d);
  return `${e.getUTCFullYear()}-${pad(e.getUTCMonth() + 1)}-${pad(e.getUTCDate())}`;
}

export function addEatDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + n * DAY_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function addMonthsIso(iso: string, months: number): string {
  const base = new Date(iso);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setUTCMonth(fallback.getUTCMonth() + months);
    return fallback.toISOString();
  }
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + months;
  const day = base.getUTCDate();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return new Date(
    Date.UTC(
      year,
      month,
      clampedDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
    ),
  ).toISOString();
}

export function formatEatTime(d: Date | string): string {
  const e = toEat(d);
  const h = e.getUTCHours();
  const m = pad(e.getUTCMinutes());
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${pad(h12)}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatShortChipDate(dateStr: string, lang: Lang = 'en'): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const wd = (lang === 'sw' ? WD_SW : WD_EN)[dow];
  return `${wd} ${d}`;
}

export function formatMonthYear(dateStr: string, lang: Lang = 'en'): string {
  const [y, m] = dateStr.split('-').map(Number);
  const mon = (lang === 'sw' ? MON_SW_LONG : MON_EN_LONG)[m - 1];
  return `${mon} ${y}`;
}

export function formatLongDate(iso: string, lang: Lang = 'en'): string {
  const e = toEat(iso);
  const wd = (lang === 'sw' ? WD_SW_LONG : WD_EN_LONG)[e.getUTCDay()];
  const mon = (lang === 'sw' ? MON_SW_LONG : MON_EN_LONG)[e.getUTCMonth()];
  return `${wd}, ${e.getUTCDate()} ${mon} ${e.getUTCFullYear()}`;
}

export function formatCardDateParts(iso: string, lang: Lang = 'en') {
  const e = toEat(iso);
  return {
    weekday: (lang === 'sw' ? WD_SW : WD_EN)[e.getUTCDay()].toUpperCase(),
    day: String(e.getUTCDate()),
    month: (lang === 'sw' ? MON_SW : MON_EN)[e.getUTCMonth()].toUpperCase(),
    time: formatEatTime(iso),
  };
}

export function isTomorrowEat(iso: string): boolean {
  const tomorrow = addEatDays(eatDateStr(new Date()), 1);
  return eatDateStr(iso) === tomorrow;
}

export function formatWeekdayTime(iso: string, lang: Lang = 'en'): string {
  const e = toEat(iso);
  const wd = (lang === 'sw' ? WD_SW_LONG : WD_EN_LONG)[e.getUTCDay()];
  return `${wd}, ${formatEatTime(iso)}`;
}

/** Normalise Tanzanian phone input (07..., 7..., +2557...) to E.164 or null. */
export function normalizeTzPhone(input: string): string | null {
  let p = input.replace(/[\s\-()]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (/^0[67]\d{8}$/.test(p)) p = '+255' + p.slice(1);
  else if (/^255[67]\d{8}$/.test(p)) p = '+' + p;
  else if (/^[67]\d{8}$/.test(p)) p = '+255' + p;
  return /^\+255[67]\d{8}$/.test(p) ? p : null;
}

export function initialsOf(name: string | undefined | null): string {
  if (!name) return '';
  const parts = name.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, '').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function openPhone(phone: string) {
  const clean = phone.replace(/[^\d+]/g, '');
  if (clean) void Linking.openURL(`tel:${clean}`);
}

const PLACEHOLDER_WHATSAPP_NUMBERS = new Set(['255700000000', '255712345678']);

/**
 * Resolves the HearCare WhatsApp support number from EXPO_PUBLIC_SUPPORT_WHATSAPP (.env)
 * first, falling back to backend /config only when it is not a dummy placeholder.
 */
export function getSupportWhatsappNumber(backendSupportWhatsapp?: string | null): string {
  const fromEnv = process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP?.trim() ?? '';
  if (fromEnv.replace(/[^\d]/g, '').length >= 7) {
    return fromEnv;
  }
  const fromBackend = backendSupportWhatsapp?.trim() ?? '';
  const backendDigits = fromBackend.replace(/[^\d]/g, '');
  if (backendDigits.length >= 7 && !PLACEHOLDER_WHATSAPP_NUMBERS.has(backendDigits)) {
    return fromBackend;
  }
  return '';
}

export function openWhatsApp(phone: string, text?: string) {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return;
  const url = `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
  void Linking.openURL(url);
}

export function openDirections(opts: { lat?: number | null; lng?: number | null; query: string }) {
  const q =
    opts.lat != null && opts.lng != null
      ? `${opts.lat},${opts.lng}`
      : encodeURIComponent(opts.query);
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?q=${q}`
      : `https://www.google.com/maps/search/?api=1&query=${q}`;
  void Linking.openURL(url);
}
