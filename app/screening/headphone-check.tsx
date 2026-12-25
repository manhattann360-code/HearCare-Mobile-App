import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { HeadphoneVisual } from '@/components/HeadphoneVisual';
import { HeadphoneGuardOverlay } from '@/components/HeadphoneGuardOverlay';
import {
  createRandomizedLrSequence,
  useAudioHardware,
} from '@/screening/hardwareAdapter';
import { playCheckTone, stopActiveTone } from '@/screening/toneSynthesizer';
import { useScreeningSessionStore } from '@/store/useScreeningSessionStore';
import type { Ear, HeadphoneProfile } from '@/screening/types';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

type CheckPhase = 'connect' | 'lr_verify' | 'driver_sweep';

export default function HeadphoneCheckScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ step?: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const hardware = useAudioHardware();
  const headphoneProfile = useScreeningSessionStore((s) => s.headphoneProfile);
  const setHeadphoneProfile = useScreeningSessionStore((s) => s.setHeadphoneProfile);
  const setHeadphoneVerified = useScreeningSessionStore((s) => s.setHeadphoneVerified);
  const setDriverCheckPassed = useScreeningSessionStore((s) => s.setDriverCheckPassed);

  const initialPhase: CheckPhase = params.step === 'verify' ? 'lr_verify' : 'connect';
  const [phase, setPhase] = useState<CheckPhase>(initialPhase);
  const [lrSequence, setLrSequence] = useState<[Ear, Ear]>(() => createRandomizedLrSequence());
  const [lrStepIndex, setLrStepIndex] = useState<0 | 1>(0);
  const [showNoHeadphoneModal, setShowNoHeadphoneModal] = useState(false);
  const [channelFeedback, setChannelFeedback] = useState<string | null>(null);
  const [isPlayingCheck, setIsPlayingCheck] = useState(false);
  const sweepRunIdRef = useRef(0);

  const isNativeBlocked =
    hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false;

  // Auto-select Bluetooth or Wired profile from live hardware route
  useEffect(() => {
    if (hardware.routeType === 'bluetooth') {
      setHeadphoneProfile('bluetooth_earbuds');
    } else if (hardware.routeType === 'wired') {
      setHeadphoneProfile('in_ear_wired');
    }
  }, [hardware.routeType, setHeadphoneProfile]);

  useEffect(() => {
    if (params.step === 'verify') {
      const seq = createRandomizedLrSequence();
      setLrSequence(seq);
      setLrStepIndex(0);
      setPhase('lr_verify');
      setChannelFeedback(null);
      if (!isNativeBlocked) {
        void playLrTone(seq[0]);
      }
    }
    return () => {
      sweepRunIdRef.current += 1;
      void stopActiveTone();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.step]);

  useEffect(() => {
    if (isNativeBlocked && phase !== 'connect') {
      sweepRunIdRef.current += 1;
      void stopActiveTone();
      setIsPlayingCheck(false);
    }
  }, [isNativeBlocked, phase]);

  const profiles: Array<{ id: HeadphoneProfile; label: string; icon: string }> = [
    { id: 'in_ear_wired', label: t('screening.hpWired'), icon: 'headphones' },
    { id: 'bluetooth_earbuds', label: t('screening.hpBluetooth'), icon: 'bluetooth' },
    { id: 'over_ear', label: t('screening.hpOverEar'), icon: 'headphones' },
  ];

  const handleContinueFromConnect = async () => {
    await hardware.refresh();
    if (hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false) {
      setShowNoHeadphoneModal(true);
      return;
    }
    router.push('/screening/volume');
  };

  const playLrTone = async (ear: Ear) => {
    setIsPlayingCheck(true);
    try {
      await playCheckTone(1000, ear, headphoneProfile);
    } finally {
      setTimeout(() => setIsPlayingCheck(false), 700);
    }
  };

  const handleLrAnswer = async (choice: 'left' | 'right' | 'both') => {
    if (isNativeBlocked) return;
    const expectedEar = lrSequence[lrStepIndex];
    if (choice === expectedEar) {
      setChannelFeedback(null);
      if (lrStepIndex === 0) {
        setLrStepIndex(1);
        void playLrTone(lrSequence[1]);
      } else {
        setHeadphoneVerified(true);
        setPhase('driver_sweep');
        await playDriverSequence();
      }
    } else {
      setChannelFeedback(t('screening.lrMismatchHint'));
      void playLrTone(expectedEar);
    }
  };

  const playDriverSequence = async () => {
    if (isNativeBlocked) return;
    const runId = ++sweepRunIdRef.current;
    setIsPlayingCheck(true);
    try {
      const freqs: Array<250 | 1000 | 8000> = [250, 1000, 8000];
      for (const hz of freqs) {
        if (sweepRunIdRef.current !== runId) return;
        await playCheckTone(hz, 'both', headphoneProfile);
        if (sweepRunIdRef.current !== runId) return;
        await new Promise((r) => setTimeout(r, 820));
      }
    } finally {
      if (sweepRunIdRef.current === runId) {
        setIsPlayingCheck(false);
      }
    }
  };

  const handleDriverConfirm = async () => {
    await hardware.refresh();
    if (hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false) {
      return;
    }
    sweepRunIdRef.current += 1;
    await stopActiveTone();
    setDriverCheckPassed(true);
    router.push('/screening/test');
  };

  const connectionStatusText = hardware.supportsNativeHeadphoneDetect
    ? hardware.isHeadphoneConnected
      ? hardware.routeType === 'bluetooth'
        ? hardware.deviceName
          ? `${t('screening.btConnected')} · ${hardware.deviceName}`
          : t('screening.btConnected')
        : hardware.deviceName
          ? `${t('screening.wiredConnected')} · ${hardware.deviceName}`
          : t('screening.wiredConnected')
      : t('screening.noHpDetected')
    : t('screening.hpManualCheckNote');

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={t('screening.useHeadphonesTitle')}
        right={
          <Pressable
            onPress={() => {
              sweepRunIdRef.current += 1;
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
        {phase === 'connect' && (
          <>
            <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
              {t('screening.useHeadphonesSub')}
            </Text>

            <View style={styles.visualCenter}>
              <HeadphoneVisual size={216} />
            </View>

            {/* Hardware Connection Status Pill */}
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: isNativeBlocked
                    ? colors.errorContainer
                    : hardware.isHeadphoneConnected
                      ? colors.successContainer
                      : colors.primaryContainer,
                },
              ]}
            >
              <AppIcon
                name={hardware.routeType === 'bluetooth' ? 'bluetooth' : 'headphones'}
                size={18}
                color={
                  isNativeBlocked
                    ? colors.onErrorContainer
                    : hardware.isHeadphoneConnected
                      ? colors.onSuccessContainer
                      : colors.onPrimaryContainer
                }
              />
              <Text
                style={[
                  TYPOGRAPHY.labelMd,
                  {
                    color: isNativeBlocked
                      ? colors.onErrorContainer
                      : hardware.isHeadphoneConnected
                        ? colors.onSuccessContainer
                        : colors.onPrimaryContainer,
                    flexShrink: 1,
                  },
                ]}
              >
                {connectionStatusText}
              </Text>
            </View>

            {/* Transducer Type Picker */}
            <Card style={{ gap: 10 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                {t('screening.hpTypeLabel')}
              </Text>
              <View style={styles.profileRow}>
                {profiles.map((p) => {
                  const active = headphoneProfile === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => setHeadphoneProfile(p.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      style={[
                        styles.profileChip,
                        active && {
                          borderColor: colors.primary,
                          backgroundColor: colors.primaryContainer,
                        },
                      ]}
                    >
                      <AppIcon
                        name={p.icon}
                        size={18}
                        color={active ? colors.primary : colors.onSurfaceVariant}
                      />
                      {active && (
                        <View style={styles.profileCheck}>
                          <AppIcon name="check" size={14} color={colors.primary} />
                        </View>
                      )}
                      <Text
                        style={[
                          TYPOGRAPHY.labelSm,
                          {
                            color: active ? colors.onPrimaryContainer : colors.onSurface,
                            textAlign: 'center',
                          },
                        ]}
                      >
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          </>
        )}

        {phase === 'lr_verify' && (
          <>
            {/* Blind check: activeEar is kept null so user relies purely on audio isolation */}
            <View style={styles.visualCenter}>
              <HeadphoneVisual activeEar={null} size={200} />
            </View>

            <Card style={{ gap: 12 }}>
              <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: colors.primary, textAlign: 'center' }]}>
                {t('screening.lrStepProgress', { current: lrStepIndex + 1, total: 2 })}
              </Text>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, textAlign: 'center' }]}>
                {t('screening.lrCheckTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
                {t('screening.lrBlindPrompt')}
              </Text>

              <Button
                variant="secondary"
                icon="volume_up"
                disabled={isNativeBlocked}
                label={
                  isPlayingCheck
                    ? t('screening.playingTone')
                    : t('screening.replayCheckTone')
                }
                onPress={() => void playLrTone(lrSequence[lrStepIndex])}
              />

              {channelFeedback && (
                <View style={[styles.feedbackBox, { backgroundColor: colors.warningContainer }]}>
                  <AppIcon name="warning" size={18} color={colors.onWarningContainer} />
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onWarningContainer, flex: 1, fontSize: 14 }]}>
                    {channelFeedback}
                  </Text>
                </View>
              )}

              <View style={styles.answerRow}>
                <Button
                  variant="outline"
                  label={t('screening.leftEar')}
                  disabled={isNativeBlocked}
                  onPress={() => void handleLrAnswer('left')}
                  style={{ flex: 1 }}
                />
                <Button
                  variant="outline"
                  label={t('screening.rightEar')}
                  disabled={isNativeBlocked}
                  onPress={() => void handleLrAnswer('right')}
                  style={{ flex: 1 }}
                />
              </View>
              <Button
                variant="ghost"
                label={t('screening.bothOrCantTell')}
                disabled={isNativeBlocked}
                onPress={() => void handleLrAnswer('both')}
              />
            </Card>
          </>
        )}

        {phase === 'driver_sweep' && (
          <>
            <View style={styles.visualCenter}>
              <HeadphoneVisual size={184} />
            </View>

            <Card style={{ gap: 14 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, textAlign: 'center' }]}>
                {t('screening.driverCheckTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
                {t('screening.driverCheckDesc')}
              </Text>

              <View style={styles.freqBadgesRow}>
                {['250 Hz', '1000 Hz', '8000 Hz'].map((hz) => (
                  <View key={hz} style={styles.freqBadge}>
                    <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: colors.onPrimaryContainer }]}>
                      {hz}
                    </Text>
                  </View>
                ))}
              </View>

              <Button
                variant="secondary"
                icon="volume_up"
                disabled={isNativeBlocked}
                label={isPlayingCheck ? t('screening.playingTone') : t('screening.replayDriverSweep')}
                onPress={() => void playDriverSequence()}
              />

              <Button
                label={t('screening.driverCheckConfirm')}
                disabled={isNativeBlocked}
                onPress={() => void handleDriverConfirm()}
              />
            </Card>
          </>
        )}
      </ScrollView>

      {phase === 'connect' && (
        <View style={styles.footer}>
          <Button
            label={t('common.continue')}
            disabled={isNativeBlocked}
            onPress={() => void handleContinueFromConnect()}
          />
          <Button
            variant="ghost"
            label={t('screening.noHeadphonesOption')}
            onPress={() => setShowNoHeadphoneModal(true)}
          />
        </View>
      )}

      <HeadphoneGuardOverlay
        visible={phase !== 'connect' && isNativeBlocked}
        onRefresh={() => void hardware.refresh()}
        onExit={() => {
          sweepRunIdRef.current += 1;
          void stopActiveTone();
          router.replace('/screening');
        }}
      />

      {/* Strict Headphone Required Warning Modal */}
      <Modal
        visible={showNoHeadphoneModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNoHeadphoneModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface }]}>
              {t('screening.hpWarningTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, lineHeight: 22 }]}>
              {t('screening.hpWarningBody')}
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={async () => {
                  await hardware.refresh();
                  setShowNoHeadphoneModal(false);
                }}
                style={styles.modalOkBtn}
              >
                <Text style={[TYPOGRAPHY.labelLg, { color: colors.primary }]}>
                  {t('screening.hpWarningOk')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
      gap: SPACING.xs,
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
    visualCenter: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.sm,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.md,
    },
    profileRow: {
      flexDirection: 'row',
      gap: 8,
    },
    profileChip: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      minHeight: 72,
    },
    profileCheck: {
      position: 'absolute',
      top: 6,
      right: 6,
    },
    answerRow: {
      flexDirection: 'row',
      gap: 10,
    },
    feedbackBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      padding: 10,
      borderRadius: RADIUS.md,
    },
    freqBadgesRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 10,
    },
    freqBadge: {
      backgroundColor: colors.primaryContainer,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
    },
    modalBackdrop: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SPACING.xl,
    },
    modalCard: {
      width: '100%',
      maxWidth: 360,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      padding: SPACING.xl,
      gap: SPACING.md,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginTop: SPACING.xs,
    },
    modalOkBtn: {
      minWidth: 64,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
