import { Platform } from 'react-native';

export const COLORS = {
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
  onWarningContainer: '#B45309',

  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#BA1A1A',
} as const;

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
  section: 24,
  page: 16,
  tapMin: 56,
} as const;

export const FONT = {
  regular: 'AtkinsonHyperlegibleNext_400Regular',
  semiBold: 'AtkinsonHyperlegibleNext_600SemiBold',
  bold: 'AtkinsonHyperlegibleNext_700Bold',
} as const;

export const TYPOGRAPHY = {
  headlineLg: { fontFamily: FONT.bold, fontSize: 24, lineHeight: 32, letterSpacing: -0.25 },
  headlineMd: { fontFamily: FONT.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  headlineSm: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.15 },
  titleMd: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 24 },
  bodyLg: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 24 },
  bodyMd: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22 },
  labelLg: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22 },
  labelMd: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 20 },
  labelSm: { fontFamily: FONT.semiBold, fontSize: 13, lineHeight: 18 },
} as const;

export const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  android: {
    elevation: 2,
  },
  default: {},
});
