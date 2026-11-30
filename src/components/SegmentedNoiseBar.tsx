import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { NOISE_BAR_COUNT } from '@/screening/ambientNoise';
import type { NoiseZone } from '@/screening/types';

interface SegmentedNoiseBarProps {
  dbSpl: number;
  zone: NoiseZone;
  barCount: number;
  showReadout?: boolean;
}

export function SegmentedNoiseBar({
  dbSpl,
  zone,
  barCount,
  showReadout = true,
}: SegmentedNoiseBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const zoneColor =
    zone === 'quiet'
      ? colors.success
      : zone === 'moderate'
        ? colors.warning
        : colors.error;

  const zoneBg =
    zone === 'quiet'
      ? colors.successContainer
      : zone === 'moderate'
        ? colors.warningContainer
        : colors.errorContainer;

  const zoneTextColor =
    zone === 'quiet'
      ? colors.onSuccessContainer
      : zone === 'moderate'
        ? colors.onWarningContainer
        : colors.onErrorContainer;

  const zoneLabel =
    zone === 'quiet'
      ? t('screening.noiseQuiet')
      : zone === 'moderate'
        ? t('screening.noiseModerate')
        : t('screening.noiseTooLoud');

  return (
    <View style={styles.container}>
      <View style={styles.barsRow}>
        {Array.from({ length: NOISE_BAR_COUNT }).map((_, index) => {
          const isActive = index < barCount;
          return (
            <View
              key={index}
              style={[
                styles.bar,
                {
                  backgroundColor: isActive ? zoneColor : colors.outlineVariant,
                },
              ]}
            />
          );
        })}
      </View>

      <View style={styles.labelRow}>
        <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurfaceVariant }]}>
          {t('screening.noiseLevelLabel')}
        </Text>
        {showReadout && (
          <View style={[styles.badge, { backgroundColor: zoneBg }]}>
            <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: zoneTextColor }]}>
              {dbSpl} dB · {zoneLabel}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: SPACING.sm,
      alignItems: 'center',
      width: '100%',
    },
    barsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      width: '100%',
      paddingHorizontal: SPACING.sm,
    },
    bar: {
      flex: 1,
      maxWidth: 8,
      height: 18,
      borderRadius: 4,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.sm,
      flexWrap: 'wrap',
    },
    badge: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: RADIUS.full,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
