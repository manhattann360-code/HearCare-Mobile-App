import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import { useThemeStore, type ThemeMode } from '@/store/useThemeStore';

export type { ThemeMode };

export interface ThemeColors {
  primary: string;
  onPrimary: string;
  primaryPressed: string;
  primaryContainer: string;
  onPrimaryContainer: string;

  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;

  outline: string;
  outlineVariant: string;

  success: string;
  successContainer: string;
  successContainerStrong: string;
  onSuccessContainer: string;

  warning: string;
  warningContainer: string;
  warningContainerStrong: string;
  onWarningContainer: string;

  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;

  backdrop: string;

  passportBg: string;
  passportPanel: string;
  passportText: string;
  passportSubtext: string;
  passportPass: string;
  passportRefer: string;
  passportOverlay: string;
  passportDivider: string;

  earLeft: string;
  earRight: string;
  bandNormal: string;
  bandMild: string;
  bandModerate: string;
  bandModeratelySevere: string;
  bandSevere: string;
  bandProfound: string;
  headphoneShell: string;
  headphoneShellMid: string;
  headphoneCushion: string;
  headphoneShadow: string;
}

export const LIGHT_COLORS: ThemeColors = {
  primary: '#0066CC',
  onPrimary: '#FFFFFF',
  primaryPressed: '#0369A1',
  primaryContainer: '#E0F2FE',
  onPrimaryContainer: '#0369A1',

  background: '#F8FAFC',
  onBackground: '#0F172A',
  surface: '#FFFFFF',
  onSurface: '#0F172A',
  surfaceVariant: '#F1F5F9',
  onSurfaceVariant: '#627188',

  outline: '#CBD5E1',
  outlineVariant: '#E2E8F0',

  success: '#10B981',
  successContainer: '#ECFDF5',
  successContainerStrong: '#D1FAE5',
  onSuccessContainer: '#047857',

  warning: '#F59E0B',
  warningContainer: '#FFFBEB',
  warningContainerStrong: '#FEF3C7',
  onWarningContainer: '#B45309',

  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#BA1A1A',

  backdrop: 'rgba(15, 23, 42, 0.45)',

  passportBg: '#004E9F',
  passportPanel: '#003B7A',
  passportText: '#FFFFFF',
  passportSubtext: '#BAE6FD',
  passportPass: '#6EE7B7',
  passportRefer: '#FDE68A',
  passportOverlay: 'rgba(255, 255, 255, 0.16)',
  passportDivider: 'rgba(255, 255, 255, 0.18)',

  earLeft: '#2563EB',
  earRight: '#DC2626',
  bandNormal: '#ECFDF5',
  bandMild: '#F8FAFC',
  bandModerate: '#FFFBEB',
  bandModeratelySevere: '#FFF7ED',
  bandSevere: '#FEF2F2',
  bandProfound: '#FEE2E2',
  headphoneShell: '#E2E8F0',
  headphoneShellMid: '#CBD5E1',
  headphoneCushion: '#F1F5F9',
  headphoneShadow: '#CBD5E1',
};

export const DARK_COLORS: ThemeColors = {
  primary: '#4DA3FF',
  onPrimary: '#061529',
  primaryPressed: '#2E8BFF',
  primaryContainer: '#102A48',
  onPrimaryContainer: '#93C5FD',

  background: '#0B1220',
  onBackground: '#F1F5F9',
  surface: '#131F33',
  onSurface: '#F1F5F9',
  surfaceVariant: '#1C2A42',
  onSurfaceVariant: '#94A3B8',

  outline: '#2B3D59',
  outlineVariant: '#1E2E47',

  success: '#34D399',
  successContainer: '#0D2F27',
  successContainerStrong: '#134E3F',
  onSuccessContainer: '#6EE7B7',

  warning: '#FBBF24',
  warningContainer: '#33240B',
  warningContainerStrong: '#4A3410',
  onWarningContainer: '#FDE68A',

  error: '#F87171',
  onError: '#2A0808',
  errorContainer: '#3B1217',
  onErrorContainer: '#FCA5A5',

  backdrop: 'rgba(2, 6, 23, 0.72)',

  passportBg: '#0E3A6E',
  passportPanel: '#0A2B52',
  passportText: '#FFFFFF',
  passportSubtext: '#BAE6FD',
  passportPass: '#6EE7B7',
  passportRefer: '#FDE68A',
  passportOverlay: 'rgba(255, 255, 255, 0.16)',
  passportDivider: 'rgba(255, 255, 255, 0.18)',

  earLeft: '#60A5FA',
  earRight: '#F87171',
  bandNormal: '#0D2F27',
  bandMild: '#1A2D42',
  bandModerate: '#33240B',
  bandModeratelySevere: '#3A1F0D',
  bandSevere: '#3B1217',
  bandProfound: '#4C1119',
  headphoneShell: '#334155',
  headphoneShellMid: '#1E293B',
  headphoneCushion: '#475569',
  headphoneShadow: '#020617',
};

export const RADIUS = {
  sm: 8,
  md: 12,
  default: 16,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  section: 24,
  page: 16,
  tapMin: 56,
  control: 48,
} as const;

export const FONT = {
  regular: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }) as string,
  semiBold: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }) as string,
  bold: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }) as string,
} as const;

export const TYPOGRAPHY = {
  headlineLg: { fontFamily: FONT.bold, fontWeight: '700' as const, fontSize: 24, lineHeight: 32, letterSpacing: -0.3 },
  headlineMd: { fontFamily: FONT.bold, fontWeight: '700' as const, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  headlineSm: { fontFamily: FONT.bold, fontWeight: '700' as const, fontSize: 20, lineHeight: 26, letterSpacing: -0.15 },
  titleMd: { fontFamily: FONT.bold, fontWeight: '700' as const, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  bodyLg: { fontFamily: FONT.regular, fontWeight: '400' as const, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  bodyMd: { fontFamily: FONT.regular, fontWeight: '400' as const, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  labelLg: { fontFamily: FONT.bold, fontWeight: '700' as const, fontSize: 16, lineHeight: 22, letterSpacing: 0 },
  labelMd: { fontFamily: FONT.semiBold, fontWeight: '600' as const, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  labelSm: { fontFamily: FONT.semiBold, fontWeight: '600' as const, fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
} as const;

export const MOTION = {
  press: 150,
  stateChange: 200,
  surfaceEnter: 240,
  surfaceExit: 160,
} as const;

// Light mode separates cards with a hairline border only (no shadow).
export const LIGHT_CARD_SHADOW = {} as Record<string, unknown>;

export const DARK_CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  android: {
    elevation: 0,
  },
  default: {},
}) as Record<string, unknown>;

export function useTheme() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const systemScheme = useColorScheme();

  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;
  const cardShadow = isDark ? DARK_CARD_SHADOW : LIGHT_CARD_SHADOW;

  return { mode, isDark, colors, cardShadow, setMode, toggleTheme };
}

export function useThemedStyles<T>(factory: (colors: ThemeColors, isDark: boolean) => T): T {
  const { colors, isDark } = useTheme();
  return useMemo(() => factory(colors, isDark), [factory, colors, isDark]);
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduced(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      if (mounted) setReduced(Boolean(enabled));
    });

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}
