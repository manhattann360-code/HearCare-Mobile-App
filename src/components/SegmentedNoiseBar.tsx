import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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

export type NoiseMeterStatus = 'live' | 'measuring' | 'paused_bluetooth' | 'denied' | 'unavailable';

interface SegmentedNoiseBarProps {
  dbSpl: number;
  zone: NoiseZone;
  barCount: number;
  showReadout?: boolean;
  meterStatus?: NoiseMeterStatus;
  onRetryPermission?: () => void;
}

export function SegmentedNoiseBar({
  dbSpl,
  zone,
  barCount,
  showReadout = true,
  meterStatus = 'live',
  onRetryPermission,
}: SegmentedNoiseBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const isLive = meterStatus === 'live';
  const isMeasuring = meterStatus === 'measuring';
  const isPausedBt = meterStatus === 'paused_bluetooth';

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

  const badgeBg = isLive
    ? zoneBg
    : isPausedBt || isMeasuring
      ? colors.surfaceVariant
      : meterStatus === 'denied'
        ? colors.warningContainer
        : colors.errorContainer;

  const badgeTextColor = isLive
    ? zoneTextColor
    : isPausedBt || isMeasuring
      ? colors.onSurfaceVariant
      : meterStatus === 'denied'
        ? colors.onWarningContainer
        : colors.onErrorContainer;

  const badgeText = isLive
    ? `${dbSpl} dB · ${zoneLabel}`
    : isMeasuring
      ? t('screening.noiseMeasuring')
      : isPausedBt
        ? `${dbSpl} dB · ${t('screening.noisePausedBluetooth')}`
        : meterStatus === 'denied'
          ? `${t('screening.noiseMicDenied')}${onRetryPermission ? ` · ${t('screening.noiseTapToEnable')}` : ''}`
          : `${t('screening.noiseMicUnavailable')}${onRetryPermission ? ` · ${t('screening.noiseTapToEnable')}` : ''}`;

  const canRetry =
    (meterStatus === 'denied' || meterStatus === 'unavailable') && Boolean(onRetryPermission);

  const badgeContent = (
    <View style={[styles.badge, { backgroundColor: badgeBg }]}>
      <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: badgeTextColor }]}>
        {badgeText}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.barsRow}>
        {Array.from({ length: NOISE_BAR_COUNT }).map((_, index) => {
          const isActive = isLive && index < barCount;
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
        {showReadout &&
          (canRetry ? (
            <Pressable
              onPress={onRetryPermission}
              accessibilityRole="button"
              accessibilityLabel={badgeText}
              style={styles.retryBtn}
            >
              {badgeContent}
            </Pressable>
          ) : (
            badgeContent
          ))}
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
    retryBtn: {
      minHeight: 44,
      justifyContent: 'center',
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
