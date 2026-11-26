import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { CARD_SHADOW, COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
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
  return (
    <View
      style={[
        styles.card,
        soft ? styles.softCard : styles.whiteCard,
        !soft && CARD_SHADOW,
        style,
      ]}
    >
      {children}
    </View>
  );
}

type Tone = 'blue' | 'green' | 'amber' | 'neutral' | 'error';

const TONE_MAP: Record<Tone, { bg: string; fg: string; iconColor: string }> = {
  blue: { bg: COLORS.primaryContainer, fg: COLORS.onPrimaryContainer, iconColor: COLORS.primary },
  green: { bg: COLORS.successContainer, fg: COLORS.onSuccessContainer, iconColor: COLORS.success },
  amber: { bg: COLORS.warningContainer, fg: COLORS.onWarningContainer, iconColor: COLORS.warning },
  neutral: { bg: COLORS.surfaceVariant, fg: COLORS.onSurface, iconColor: COLORS.onSurfaceVariant },
  error: { bg: COLORS.errorContainer, fg: COLORS.onErrorContainer, iconColor: COLORS.error },
};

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
  const c = TONE_MAP[tone];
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
          color={selected ? COLORS.onPrimary : COLORS.onPrimaryContainer}
        />
      )}
      <Text
        style={[
          TYPOGRAPHY.labelMd,
          { color: selected ? COLORS.onPrimary : COLORS.onPrimaryContainer },
        ]}
      >
        {label}
      </Text>
      {trailingIcon && (
        <AppIcon
          name={trailingIcon}
          size={16}
          color={selected ? COLORS.onPrimary : COLORS.onPrimaryContainer}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.default,
    borderWidth: 1,
    borderColor: COLORS.outline,
    padding: SPACING.lg,
  },
  whiteCard: {
    backgroundColor: COLORS.surface,
  },
  softCard: {
    backgroundColor: COLORS.primaryContainer,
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
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipDefault: {
    backgroundColor: COLORS.primaryContainer,
    borderColor: COLORS.outline,
  },
});
