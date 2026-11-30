import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  RADIUS,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

interface VerticalVolumeMeterProps {
  /** Normalized media volume 0..1 */
  level: number;
  segments?: number;
}

export function VerticalVolumeMeter({
  level,
  segments = 22,
}: VerticalVolumeMeterProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const clamped = Math.max(0, Math.min(1, level));
  const filledCount = Math.round(clamped * segments);
  const isAtMax = clamped >= 0.9;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.maxBadge,
          {
            backgroundColor: isAtMax ? colors.success : colors.primary,
          },
        ]}
      >
        <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimary, letterSpacing: 0.8 }]}>
          MAX
        </Text>
      </View>

      <View style={styles.stack}>
        {Array.from({ length: segments }).map((_, idx) => {
          // Top segment is index 0; bottom segment is segments - 1
          const rankFromBottom = segments - 1 - idx;
          const active = rankFromBottom < filledCount;
          return (
            <View
              key={idx}
              style={[
                styles.segment,
                {
                  backgroundColor: active
                    ? isAtMax
                      ? colors.success
                      : colors.primary
                    : colors.outlineVariant,
                },
              ]}
            />
          );
        })}
      </View>

      <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onSurfaceVariant }]}>
        {Math.round(clamped * 100)}%
      </Text>
    </View>
  );
}

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      alignItems: 'center',
      gap: 10,
    },
    maxBadge: {
      paddingHorizontal: 20,
      paddingVertical: 6,
      borderRadius: RADIUS.sm,
      minWidth: 80,
      alignItems: 'center',
    },
    stack: {
      gap: 4,
      alignItems: 'center',
    },
    segment: {
      width: 44,
      height: 7,
      borderRadius: 3,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
