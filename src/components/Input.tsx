import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { AppIcon } from './AppIcon';

interface Props extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: string;
  leftPrefix?: string;
  containerStyle?: ViewStyle;
}

export function Input({
  label,
  hint,
  error,
  leftIcon,
  leftPrefix,
  containerStyle,
  style,
  ...rest
}: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.box,
          focused && styles.boxFocused,
          !!error && styles.boxError,
        ]}
      >
        {leftIcon && <AppIcon name={leftIcon} size={22} color={colors.onSurfaceVariant} />}
        {leftPrefix && <Text style={styles.prefix}>{leftPrefix}</Text>}
        <TextInput
          placeholderTextColor={colors.onSurfaceVariant}
          selectionColor={colors.primary}
          keyboardAppearance={isDark ? 'dark' : 'light'}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, style]}
          {...rest}
        />
      </View>
      {error ? (
        <View style={styles.errRow}>
          <AppIcon name="error" size={16} color={colors.error} />
          <Text style={styles.errText}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    label: {
      ...TYPOGRAPHY.labelMd,
      color: colors.onSurface,
      marginBottom: 8,
    },
    box: {
      minHeight: SPACING.tapMin,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      paddingHorizontal: SPACING.lg,
    },
    boxFocused: {
      borderColor: colors.primary,
    },
    boxError: {
      borderColor: colors.error,
    },
    prefix: {
      ...TYPOGRAPHY.labelLg,
      color: colors.onSurface,
      borderRightWidth: 1,
      borderRightColor: colors.outlineVariant,
      paddingRight: 10,
    },
    input: {
      flex: 1,
      ...TYPOGRAPHY.bodyLg,
      color: colors.onSurface,
      paddingVertical: 12,
    },
    hint: {
      ...TYPOGRAPHY.labelSm,
      color: colors.onSurfaceVariant,
      marginTop: 6,
    },
    errRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 6,
    },
    errText: {
      ...TYPOGRAPHY.labelSm,
      color: colors.error,
      flex: 1,
    },
  });
