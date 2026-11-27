import AsyncStorage from '@react-native-async-storage/async-storage';

const LOCAL_SCREENINGS_KEY = 'hc_local_screenings_v1';

export interface StoredScreening {
  id: string;
  result: 'pass' | 'refer';
  totalScore: number;
  maxScore: number;
  severity: string;
  completedAt: string;
  recommendations: string[];
}

export async function getLocalScreenings(): Promise<StoredScreening[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_SCREENINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveLocalScreening(item: StoredScreening): Promise<void> {
  try {
    const existing = await getLocalScreenings();
    const filtered = existing.filter((s) => s.id !== item.id);
    const next = [item, ...filtered].slice(0, 20);
    await AsyncStorage.setItem(LOCAL_SCREENINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore storage errors */
  }
}
