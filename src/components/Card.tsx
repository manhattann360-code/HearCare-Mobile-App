import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { AppIcon } from './AppIcon';

export function Card({
  children,
  style,
  soft,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  soft?: boolean;
}) {
  const { cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View
      style={[
        styles.card,
        soft ? styles.softCard : styles.whiteCard,
        !soft && cardShadow,
        style,
      ]}
    >
      {children}
    </View>
  );
}

type Tone = 'blue' | 'green' | 'amber' | 'neutral' | 'error';

export function Pill({
  label,
  tone = 'neutral',
  icon,
  style,
}: {
  label: string;
  tone?: Tone;
  icon?: string;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const toneMap: Record<Tone, { bg: string; fg: string; iconColor: string }> = {
    blue: { bg: colors.primaryContainer, fg: colors.onPrimaryContainer, iconColor: colors.primary },
    green: { bg: colors.successContainer, fg: colors.onSuccessContainer, iconColor: colors.success },
    amber: { bg: colors.warningContainer, fg: colors.onWarningContainer, iconColor: colors.warning },
    neutral: { bg: colors.surfaceVariant, fg: colors.onSurface, iconColor: colors.onSurfaceVariant },
    error: { bg: colors.errorContainer, fg: colors.onErrorContainer, iconColor: colors.error },
  };
  const c = toneMap[tone];

  return (
    <View style={[styles.pill, { backgroundColor: c.bg }, style]}>
      {icon && <AppIcon name={icon} size={15} color={c.iconColor} />}
      <Text style={[TYPOGRAPHY.labelSm, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  trailingIcon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: string;
  trailingIcon?: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.chipSelected : styles.chipDefault,
        pressed && { opacity: 0.85 },
      ]}
    >
      {icon && (
        <AppIcon
          name={icon}
          size={16}
          color={selected ? colors.onPrimary : colors.onPrimaryContainer}
        />
      )}
      <Text
        style={[
          TYPOGRAPHY.labelMd,
          { color: selected ? colors.onPrimary : colors.onPrimaryContainer },
        ]}
      >
        {label}
      </Text>
      {trailingIcon && (
        <AppIcon
          name={trailingIcon}
          size={16}
          color={selected ? colors.onPrimary : colors.onPrimaryContainer}
        />
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      padding: SPACING.lg,
    },
    whiteCard: {
      backgroundColor: colors.surface,
    },
    softCard: {
      backgroundColor: colors.primaryContainer,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADIUS.full,
      alignSelf: 'flex-start',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 40,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: RADIUS.full,
      borderWidth: 1,
    },
    chipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipDefault: {
      backgroundColor: colors.primaryContainer,
      borderColor: colors.outline,
    },
  });
