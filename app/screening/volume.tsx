import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { VerticalVolumeMeter } from '@/components/VerticalVolumeMeter';
import { HeadphoneGuardOverlay } from '@/components/HeadphoneGuardOverlay';
import { useAudioHardware } from '@/screening/hardwareAdapter';
import { playVolumeCalibrationTone, stopActiveTone } from '@/screening/toneSynthesizer';
import { useScreeningSessionStore } from '@/store/useScreeningSessionStore';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function VolumeSettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const hardware = useAudioHardware();
  const headphoneProfile = useScreeningSessionStore((s) => s.headphoneProfile);
  const setVolumeVerified = useScreeningSessionStore((s) => s.setVolumeVerified);

  const [manualConfirmed, setManualConfirmed] = useState(false);

  const isDisconnected =
    hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false;

  useEffect(() => {
    if (isDisconnected) {
      void stopActiveTone();
    }
  }, [isDisconnected]);

  useEffect(() => {
    return () => {
      void stopActiveTone();
    };
  }, []);

  const liveVolume =
    hardware.supportsNativeVolume && hardware.volumeLevel !== null
      ? hardware.volumeLevel
      : manualConfirmed
        ? 1.0
        : 0.72;

  const nativeIsAtMax =
    hardware.supportsNativeVolume && (hardware.volumeLevel ?? 0) >= 0.95;

  const isReady =
    !isDisconnected &&
    (hardware.supportsNativeVolume
      ? nativeIsAtMax || (manualConfirmed && (hardware.volumeLevel ?? 0) >= 0.85)
      : manualConfirmed);

  const handleContinue = async () => {
    await hardware.refresh();
    if (hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false) {
      return;
    }
    await stopActiveTone();
    setVolumeVerified(true);
    router.push({ pathname: '/screening/headphone-check', params: { step: 'verify' } });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={t('screening.volumeTitle')}
        right={
          <Pressable
            onPress={() => {
              void stopActiveTone();
              router.replace('/screening');
            }}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={styles.closeBtn}
          >
            <AppIcon name="close" size={20} color={colors.onSurface} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
          {t('screening.volumeSubtitle')}
        </Text>

        <View style={styles.meterCenter}>
          <VerticalVolumeMeter level={liveVolume} />
        </View>

        <Card soft style={styles.safetyCard}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <AppIcon name="verified_user" size={20} color={colors.primary} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1, fontSize: 14, lineHeight: 20 }]}>
              {t('screening.volumeSafetyNote')}
            </Text>
          </View>
        </Card>

        {hardware.supportsNativeVolume ? (
          <View style={{ gap: 10 }}>
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: nativeIsAtMax
                    ? colors.successContainer
                    : colors.primaryContainer,
                },
              ]}
            >
              <AppIcon
                name={nativeIsAtMax ? 'check_circle' : 'volume_up'}
                size={20}
                color={nativeIsAtMax ? colors.onSuccessContainer : colors.onPrimaryContainer}
              />
              <Text
                style={[
                  TYPOGRAPHY.labelMd,
                  {
                    color: nativeIsAtMax ? colors.onSuccessContainer : colors.onPrimaryContainer,
                    flex: 1,
                  },
                ]}
              >
                {nativeIsAtMax
                  ? t('screening.volumeMaxDetected')
                  : t('screening.volumeTurnUpPrompt')}
              </Text>
            </View>

            {!nativeIsAtMax && (
              <Button
                variant="secondary"
                icon="volume_up"
                label={t('screening.setVolumeMaxAuto')}
                onPress={() => void hardware.setMaxVolume()}
              />
            )}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Button
              variant="secondary"
              icon="volume_up"
              disabled={isDisconnected}
              label={t('screening.playCalibrationTone')}
              onPress={() => void playVolumeCalibrationTone(headphoneProfile)}
            />

            <Pressable
              onPress={() => setManualConfirmed((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: manualConfirmed }}
              style={[
                styles.confirmBox,
                manualConfirmed && {
                  borderColor: colors.success,
                  backgroundColor: colors.successContainer,
                },
              ]}
            >
              <AppIcon
                name={manualConfirmed ? 'check_box' : 'check_box_outline_blank'}
                size={22}
                color={manualConfirmed ? colors.onSuccessContainer : colors.onSurfaceVariant}
              />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                {t('screening.volumeManualConfirm')}
              </Text>
            </Pressable>
          </View>
        )}

      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={t('common.continue')}
          disabled={!isReady}
          onPress={() => void handleContinue()}
        />
      </View>

      <HeadphoneGuardOverlay
        visible={isDisconnected}
        onRefresh={() => void hardware.refresh()}
        onExit={() => {
          void stopActiveTone();
          router.replace('/screening');
        }}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: SPACING.lg,
      gap: SPACING.lg,
      paddingBottom: SPACING.lg,
    },
    footer: {
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.md,
      paddingBottom: SPACING.sm,
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    closeBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    meterCenter: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.sm,
    },
    safetyCard: {
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    statusBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
    },
    confirmBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      minHeight: 56,
    },
  });
