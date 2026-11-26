import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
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
        {leftIcon && <AppIcon name={leftIcon} size={22} color={COLORS.onSurfaceVariant} />}
        {leftPrefix && <Text style={styles.prefix}>{leftPrefix}</Text>}
        <TextInput
          placeholderTextColor={COLORS.onSurfaceVariant}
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
          <AppIcon name="error" size={16} color={COLORS.error} />
          <Text style={styles.errText}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    ...TYPOGRAPHY.labelMd,
    color: COLORS.onSurface,
    marginBottom: 8,
  },
  box: {
    minHeight: SPACING.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.outline,
    borderRadius: RADIUS.default,
    paddingHorizontal: SPACING.lg,
  },
  boxFocused: {
    borderColor: COLORS.primary,
  },
  boxError: {
    borderColor: COLORS.error,
  },
  prefix: {
    ...TYPOGRAPHY.labelLg,
    color: COLORS.onSurface,
    borderRightWidth: 1,
    borderRightColor: COLORS.outlineVariant,
    paddingRight: 10,
  },
  input: {
    flex: 1,
    ...TYPOGRAPHY.bodyLg,
    color: COLORS.onSurface,
    paddingVertical: 12,
  },
  hint: {
    ...TYPOGRAPHY.labelSm,
    color: COLORS.onSurfaceVariant,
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
    color: COLORS.error,
    flex: 1,
  },
});
