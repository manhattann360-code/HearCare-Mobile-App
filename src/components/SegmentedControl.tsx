import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  RADIUS,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
}

/** Two-or-more option segmented control. Selected segment = filled primary. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (key: T) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            onPress={() => onChange(opt.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.segment,
              active && styles.segmentActive,
              !active && pressed && { backgroundColor: colors.surfaceVariant },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.labelLg,
                { color: active ? colors.onPrimary : colors.onSurfaceVariant },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      gap: 4,
      padding: 4,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
    },
    segment: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    segmentActive: {
      backgroundColor: colors.primary,
    },
  });
