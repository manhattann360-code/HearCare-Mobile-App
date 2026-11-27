import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { AppIcon } from './AppIcon';

export function TopBar({
  title,
  step,
  totalSteps,
  right,
  onBack,
  hideBack,
}: {
  title?: string;
  step?: number;
  totalSteps?: number;
  right?: ReactNode;
  onBack?: () => void;
  hideBack?: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.side}>
          {!hideBack && (
            <Pressable
              onPress={onBack ?? (() => router.back())}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: colors.surfaceVariant }]}
            >
              <AppIcon name="arrow_back" size={24} color={colors.onSurface} />
            </Pressable>
          )}
        </View>

        <View style={styles.center}>
          {!!title && (
            <Text numberOfLines={1} style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
              {title}
            </Text>
          )}
          {step != null && totalSteps != null && (
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
              {t('common.step', { current: step, total: totalSteps })}
            </Text>
          )}
        </View>

        <View style={[styles.side, { alignItems: 'flex-end' }]}>{right}</View>
      </View>

      {step != null && totalSteps != null && (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(100, (step / totalSteps) * 100)}%` }]} />
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      paddingHorizontal: SPACING.page,
      paddingTop: 8,
      paddingBottom: 12,
      gap: 10,
      backgroundColor: colors.background,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: SPACING.tapMin,
    },
    side: {
      minWidth: SPACING.tapMin,
      justifyContent: 'center',
    },
    center: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 8,
    },
    iconBtn: {
      width: SPACING.tapMin,
      height: SPACING.tapMin,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    track: {
      height: 6,
      borderRadius: RADIUS.full,
      backgroundColor: colors.outlineVariant,
      overflow: 'hidden',
    },
    fill: {
      height: '100%',
      borderRadius: RADIUS.full,
      backgroundColor: colors.primary,
    },
  });
