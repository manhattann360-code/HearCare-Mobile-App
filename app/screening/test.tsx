import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { HeadphoneVisual } from '@/components/HeadphoneVisual';
import { HeadphoneGuardOverlay } from '@/components/HeadphoneGuardOverlay';
import { SegmentedNoiseBar, type NoiseMeterStatus } from '@/components/SegmentedNoiseBar';
import { useAmbientNoiseMeter } from '@/screening/ambientNoise';
import { useAudioHardware } from '@/screening/hardwareAdapter';
import { isNativeAudioGuardAvailable } from '../../modules/hearcare-audio-guard';
import {
  advanceSweepLevel,
  beginSweep,
  canGoBack,
  continueAfterEarTransition,
  createInitialEngineState,
  getCurrentFrequency,
  getLeadInDurationMs,
  goBackPreviousStep,
  recordHeardTap,
  startTest,
  SWEEP_INTERVAL_MS,
} from '@/screening/audiometryEngine';
import { playClinicalTone, stopActiveTone } from '@/screening/toneSynthesizer';
import { CLINICAL_TEST_ORDER } from '@/screening/types';
import { useScreeningSessionStore } from '@/store/useScreeningSessionStore';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useReducedMotion,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function HearingTestScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const reducedMotion = useReducedMotion();

  const headphoneProfile = useScreeningSessionStore((s) => s.headphoneProfile);
  const setAmbientNoise = useScreeningSessionStore((s) => s.setAmbientNoise);
  const setTestOutcomes = useScreeningSessionStore((s) => s.setTestOutcomes);

  const {
    dbSpl: noiseDbSpl,
    zone: noiseZone,
    barCount: noiseBarCount,
    permissionStatus: noisePermissionStatus,
    isSampling: isNoiseSampling,
    hasLiveSample: hasLiveNoiseSample,
    error: noiseError,
    startContinuous: startNoiseContinuous,
    stopAndReleaseForPlayback: stopNoiseForPlayback,
    samplePulse: sampleNoisePulse,
    getLatestReading: getLatestNoise,
  } = useAmbientNoiseMeter();
  const hardware = useAudioHardware();

  const [engine, setEngine] = useState(createInitialEngineState);
  const [pausedReason, setPausedReason] = useState<
    'user' | 'background' | 'unplugged' | 'noise' | null
  >(null);
  const [falsePositiveBanner, setFalsePositiveBanner] = useState(false);
  const [isPulsingNoise, setIsPulsingNoise] = useState(false);
  const [isTransitioningStep, setIsTransitioningStep] = useState(false);

  const leadInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sweepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioningRef = useRef(false);
  const earTransitionSampledRef = useRef(false);
  const engineRef = useRef(engine);
  engineRef.current = engine;

  // Only legacy iOS without HearCareAudioGuard must pause the mic for Bluetooth A2DP stereo.
  // On Android and on iOS with HearCareAudioGuard, phone mic runs continuously alongside Bluetooth stereo.
  const pauseMicForBluetoothStereo =
    Platform.OS === 'ios' &&
    !isNativeAudioGuardAvailable() &&
    headphoneProfile === 'bluetooth_earbuds';

  const isHeadphoneDisconnected =
    hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false;

  const clearTimers = useCallback(() => {
    if (leadInTimerRef.current) {
      clearTimeout(leadInTimerRef.current);
      leadInTimerRef.current = null;
    }
    if (sweepTimerRef.current) {
      clearTimeout(sweepTimerRef.current);
      sweepTimerRef.current = null;
    }
  }, []);

  // Start continuous mic metering on Ready screen
  useEffect(() => {
    if (engine.phase === 'ready') {
      void startNoiseContinuous();
    }
    return () => {
      clearTimers();
      void stopActiveTone();
      void stopNoiseForPlayback();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-pause / release mic on background, and auto-resume metering when returning to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        if (engine.phase === 'lead_in' || engine.phase === 'sweeping') {
          clearTimers();
          void stopActiveTone();
          void stopNoiseForPlayback();
          setPausedReason('background');
        } else if (engine.phase === 'ready' || engine.phase === 'ear_transition') {
          void stopNoiseForPlayback();
        }
      } else if (
        (!pausedReason || pausedReason === 'noise') &&
        (engine.phase === 'ready' ||
          engine.phase === 'lead_in' ||
          engine.phase === 'sweeping' ||
          (engine.phase === 'ear_transition' && !pauseMicForBluetoothStereo))
      ) {
        void startNoiseContinuous();
      }
    });
    return () => sub.remove();
  }, [
    clearTimers,
    engine.phase,
    pauseMicForBluetoothStereo,
    pausedReason,
    startNoiseContinuous,
    stopNoiseForPlayback,
  ]);

  // Auto-pause if native adapter detects headphones unplugged mid-test
  useEffect(() => {
    if (isHeadphoneDisconnected && (engine.phase === 'lead_in' || engine.phase === 'sweeping')) {
      clearTimers();
      void stopActiveTone();
      setPausedReason('unplugged');
    }
  }, [clearTimers, engine.phase, isHeadphoneDisconnected]);

  const isReadyScreen = engine.phase === 'ready';
  const isEarTransition = engine.phase === 'ear_transition';
  const isTesting = engine.phase === 'lead_in' || engine.phase === 'sweeping';

  // Auto-pause mid-test if sustained room noise exceeds 50 dB for >= 1.5s
  useEffect(() => {
    if (!isTesting || pausedReason || !hasLiveNoiseSample || noiseZone !== 'noisy') {
      return;
    }
    const timer = setTimeout(() => {
      clearTimers();
      void stopActiveTone();
      setPausedReason('noise');
    }, 1500);
    return () => clearTimeout(timer);
  }, [clearTimers, hasLiveNoiseSample, isTesting, noiseZone, pausedReason]);

  // Drive engine phases: lead_in -> sweeping -> next step / ear_transition / completed
  useEffect(() => {
    clearTimers();
    if (pausedReason) return;

    if (engine.phase !== 'ear_transition') {
      earTransitionSampledRef.current = false;
    }

    if (engine.phase === 'lead_in') {
      void stopActiveTone();
      const delayMs = getLeadInDurationMs();
      leadInTimerRef.current = setTimeout(() => {
        setEngine((prev) => beginSweep(prev));
      }, delayMs);
    } else if (engine.phase === 'sweeping') {
      const hz = getCurrentFrequency(engine);
      void playClinicalTone({
        frequency: hz,
        dbHl: engine.currentDbHl,
        ear: engine.ear,
        profile: headphoneProfile,
        preserveRecording: !pauseMicForBluetoothStereo,
      });

      sweepTimerRef.current = setTimeout(() => {
        setEngine((prev) => advanceSweepLevel(prev));
      }, SWEEP_INTERVAL_MS);
    } else if (engine.phase === 'ear_transition') {
      if (!earTransitionSampledRef.current) {
        earTransitionSampledRef.current = true;
        void stopActiveTone();
        if (pauseMicForBluetoothStereo) {
          setIsPulsingNoise(true);
          void sampleNoisePulse(1100)
            .then(({ dbSpl, zone }) => {
              setAmbientNoise(dbSpl, zone);
            })
            .finally(() => {
              setIsPulsingNoise(false);
            });
        } else {
          const latestNoise = getLatestNoise();
          setAmbientNoise(latestNoise.dbSpl, latestNoise.zone);
          if (!isNoiseSampling) {
            void startNoiseContinuous();
          }
        }
      }
    } else if (engine.phase === 'completed') {
      const latest = engineRef.current;
      const latestNoise = getLatestNoise();
      void stopActiveTone();
      void stopNoiseForPlayback();
      setAmbientNoise(latestNoise.dbSpl, latestNoise.zone);
      setTestOutcomes({
        leftThresholds: latest.leftThresholds,
        rightThresholds: latest.rightThresholds,
        leftNoResponse: latest.leftNoResponse,
        rightNoResponse: latest.rightNoResponse,
        falsePositives: latest.falsePositives,
      });
      router.replace('/screening/save-profile');
    }

    return () => {
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    clearTimers,
    engine.phase,
    engine.ear,
    engine.stepIndex,
    engine.currentDbHl,
    headphoneProfile,
    pauseMicForBluetoothStereo,
    pausedReason,
  ]);

  const handleStartTest = async () => {
    await hardware.refresh();
    if (hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false) {
      return;
    }
    const startNoise = getLatestNoise();
    if (hasLiveNoiseSample && startNoise.zone === 'noisy') return;
    setAmbientNoise(startNoise.dbSpl, startNoise.zone);

    if (pauseMicForBluetoothStereo) {
      await stopNoiseForPlayback();
    } else if (!isNoiseSampling) {
      void startNoiseContinuous();
    }

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setEngine((prev) => startTest(prev));
  };

  const handleHeardPress = async () => {
    if (isTransitioningRef.current) return;

    const outcome = recordHeardTap(engine);
    if (outcome.status === 'false_positive') {
      setEngine(outcome.state);
      setFalsePositiveBanner(true);
      setTimeout(() => setFalsePositiveBanner(false), 2200);
      return;
    }

    if (outcome.status === 'recorded') {
      isTransitioningRef.current = true;
      setIsTransitioningStep(true);
      clearTimers();
      try {
        await stopActiveTone();
        if (Platform.OS !== 'web') {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        // Brief silence settle guarantees previous audio ceased before next step starts
        await new Promise((resolve) => setTimeout(resolve, 100));
        setEngine(outcome.state);
      } finally {
        isTransitioningRef.current = false;
        setIsTransitioningStep(false);
      }
    }
  };

  const handleStepBack = async () => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    setIsTransitioningStep(true);
    clearTimers();
    try {
      await stopActiveTone();
      await new Promise((resolve) => setTimeout(resolve, 80));
      setEngine((prev) => goBackPreviousStep(prev));
    } finally {
      isTransitioningRef.current = false;
      setIsTransitioningStep(false);
    }
  };

  const handleContinueRightEar = async () => {
    await hardware.refresh();
    if (hardware.supportsNativeHeadphoneDetect && hardware.isHeadphoneConnected === false) {
      return;
    }
    if (!pauseMicForBluetoothStereo && !isNoiseSampling) {
      void startNoiseContinuous();
    }
    setEngine((prev) => continueAfterEarTransition(prev));
  };

  const handleResume = () => {
    if (pausedReason === 'unplugged' && isHeadphoneDisconnected) {
      return;
    }
    if (pausedReason === 'noise' && (!hasLiveNoiseSample || noiseZone === 'noisy')) {
      return;
    }
    if (!pauseMicForBluetoothStereo && !isNoiseSampling) {
      void startNoiseContinuous();
    }
    setPausedReason(null);
    // Resume on the exact same ear & frequency step from silent lead-in
    setEngine((prev) => ({ ...prev, phase: 'lead_in', currentDbHl: 0 }));
  };

  const isBlockedByNoise = isReadyScreen && hasLiveNoiseSample && noiseZone === 'noisy';
  const isBlockedToStart = isBlockedByNoise || isHeadphoneDisconnected;

  const meterStatus: NoiseMeterStatus =
    noisePermissionStatus === 'denied'
      ? 'denied'
      : pauseMicForBluetoothStereo && isTesting
        ? 'paused_bluetooth'
        : noiseError && !isNoiseSampling
          ? 'unavailable'
          : !isNoiseSampling || !hasLiveNoiseSample
            ? 'measuring'
            : 'live';

  const canResumeFromOverlay =
    pausedReason === 'unplugged'
      ? !isHeadphoneDisconnected
      : pausedReason === 'noise'
        ? hasLiveNoiseSample && noiseZone !== 'noisy'
        : true;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={t('screening.hearingTestTitle')}
        hideBack
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {isTesting && (
              <Pressable
                android_disableSound
                onPress={() => {
                  clearTimers();
                  void stopActiveTone();
                  setPausedReason('user');
                }}
                accessibilityRole="button"
                accessibilityLabel={t('screening.pauseTest')}
                style={styles.topIconBtn}
              >
                <AppIcon name="pause" size={18} color={colors.onSurface} />
              </Pressable>
            )}
            <Pressable
              android_disableSound
              onPress={() => {
                clearTimers();
                void stopActiveTone();
                void stopNoiseForPlayback();
                router.replace('/screening');
              }}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              style={styles.topIconBtn}
            >
              <AppIcon name="close" size={18} color={colors.onSurface} />
            </Pressable>
          </View>
        }
      />

      <View style={styles.screenBody}>
        {/* Floating L / R Ear Badge */}
        {isTesting && (
          <View
            style={[
              styles.earBadgeContainer,
              engine.ear === 'left' ? styles.earBadgeLeft : styles.earBadgeRight,
              { backgroundColor: colors.surface, borderColor: colors.outline },
            ]}
          >
            <View
              style={[
                styles.earDot,
                { backgroundColor: engine.ear === 'left' ? colors.earLeft : colors.earRight },
              ]}
            >
              <Text style={[styles.earLetter, { color: colors.onPrimary }]}>
                {engine.ear === 'left' ? 'L' : 'R'}
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
              {engine.ear === 'left' ? t('screening.leftEarShort') : t('screening.rightEarShort')}
            </Text>
          </View>
        )}

        {/* Center Visual */}
        <View style={styles.centerStage}>
          <HeadphoneVisual activeEar={isTesting ? engine.ear : null} size={220} />

          {/* 8 Numbered Step Circles */}
          <View style={styles.stepsRow}>
            {CLINICAL_TEST_ORDER.map((hz, idx) => {
              const isCurrent = isTesting && idx === engine.stepIndex;
              const isDone = isTesting && idx < engine.stepIndex;
              return (
                <View
                  key={hz}
                  style={[
                    styles.stepCircle,
                    {
                      backgroundColor: isCurrent
                        ? colors.primary
                        : isDone
                          ? colors.primaryContainer
                          : colors.surfaceVariant,
                      borderColor: isCurrent ? colors.primary : colors.outlineVariant,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelSm,
                      styles.tabularNums,
                      {
                        color: isCurrent
                          ? colors.onPrimary
                          : isDone
                            ? colors.onPrimaryContainer
                            : colors.onSurfaceVariant,
                      },
                    ]}
                  >
                    {idx + 1}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Back to previous step */}
          {isTesting && canGoBack(engine) && (
            <Pressable
              onPress={() => void handleStepBack()}
              accessibilityRole="button"
              style={styles.backStepBtn}
            >
              <AppIcon name="arrow_back" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                {t('screening.backToPreviousStep')}
              </Text>
            </Pressable>
          )}

          {/* False-positive gentle nudge */}
          {falsePositiveBanner && (
            <View style={[styles.nudgePill, { backgroundColor: colors.warningContainer }]}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onWarningContainer }]}>
                {t('screening.waitForToneHint')}
              </Text>
            </View>
          )}

          {/* Ready Noise Gate Banner */}
          {isReadyScreen && hasLiveNoiseSample && noiseZone !== 'quiet' && (
            <Card
              soft
              style={{
                borderLeftWidth: 4,
                borderLeftColor: noiseZone === 'noisy' ? colors.error : colors.warning,
                width: '100%',
              }}
            >
              <Text
                style={[
                  TYPOGRAPHY.bodyMd,
                  {
                    color:
                      noiseZone === 'noisy'
                        ? colors.onErrorContainer
                        : colors.onWarningContainer,
                    fontSize: 14,
                  },
                ]}
              >
                {noiseZone === 'noisy'
                  ? t('screening.noiseBlockedHint')
                  : t('screening.noiseModerateHint')}
              </Text>
            </Card>
          )}

          {/* Ear Transition Card (Left -> Right) */}
          {isEarTransition && (
            <Card style={{ width: '100%', gap: 12, alignItems: 'center' }}>
              <AppIcon name="check_circle" size={30} color={colors.success} />
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, textAlign: 'center' }]}>
                {t('screening.leftEarCompleteTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
                {t('screening.leftEarCompleteDesc')}
              </Text>
              <Button
                label={t('screening.continueRightEar')}
                disabled={isPulsingNoise || isHeadphoneDisconnected}
                onPress={() => void handleContinueRightEar()}
                style={{ width: '100%' }}
              />
            </Card>
          )}
        </View>

        {/* Bottom Dock: Live Noise Meter + Primary Action Button */}
        <View style={styles.bottomDock}>
          <SegmentedNoiseBar
            dbSpl={noiseDbSpl}
            zone={noiseZone}
            barCount={noiseBarCount}
            meterStatus={meterStatus}
            onRetryPermission={() => void startNoiseContinuous({ fromUserAction: true })}
          />

          {isReadyScreen ? (
            <Button
              label={t('screening.startTheTest')}
              disabled={isBlockedToStart}
              onPress={() => void handleStartTest()}
            />
          ) : isTesting ? (
            <Pressable
              android_disableSound
              onPress={() => void handleHeardPress()}
              disabled={isTransitioningStep}
              accessibilityRole="button"
              accessibilityState={{ disabled: isTransitioningStep }}
              accessibilityLabel={t('screening.pressWhenHear')}
              style={({ pressed }) => [
                styles.hearBtn,
                { backgroundColor: colors.primary },
                isTransitioningStep && { opacity: 0.65 },
                pressed &&
                  !isTransitioningStep && {
                    backgroundColor: colors.primaryPressed,
                    ...(reducedMotion ? {} : { transform: [{ scale: 0.99 }] }),
                  },
              ]}
            >
              <Text style={[TYPOGRAPHY.labelLg, { color: colors.onPrimary, textAlign: 'center' }]}>
                {t('screening.pressWhenHear')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Strict Headphone Guard on Ready / Ear Transition */}
      <HeadphoneGuardOverlay
        visible={!isTesting && !pausedReason && isHeadphoneDisconnected}
        onRefresh={() => void hardware.refresh()}
        onExit={() => {
          clearTimers();
          void stopActiveTone();
          void stopNoiseForPlayback();
          router.replace('/screening');
        }}
      />

      {/* Pause / Unplugged / High-Noise Overlay */}
      {pausedReason && (
        <View style={[styles.pauseOverlay, { backgroundColor: colors.backdrop }]}>
          <Card style={styles.pauseCard}>
            <AppIcon
              name={
                pausedReason === 'unplugged'
                  ? 'headphones'
                  : pausedReason === 'noise'
                    ? 'graphic_eq'
                    : 'pause'
              }
              size={32}
              color={pausedReason === 'noise' ? colors.error : colors.primary}
            />
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface, textAlign: 'center' }]}>
              {pausedReason === 'unplugged'
                ? t('screening.hpDisconnectedTitle')
                : pausedReason === 'noise'
                  ? t('screening.noisePausedTitle')
                  : t('screening.pausedTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
              {pausedReason === 'unplugged'
                ? t('screening.hpDisconnectedBody')
                : pausedReason === 'noise'
                  ? t('screening.noisePausedBody')
                  : t('screening.pausedBody')}
            </Text>

            {pausedReason === 'noise' && (
              <View style={{ width: '100%', gap: 8 }}>
                <SegmentedNoiseBar
                  dbSpl={noiseDbSpl}
                  zone={noiseZone}
                  barCount={noiseBarCount}
                  meterStatus={meterStatus}
                  onRetryPermission={() => void startNoiseContinuous({ fromUserAction: true })}
                />
                {noiseZone === 'noisy' && (
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.error, textAlign: 'center' }]}>
                    {t('screening.noiseWaitQuietHint')}
                  </Text>
                )}
              </View>
            )}

            <Button
              label={t('screening.resumeTest')}
              disabled={!canResumeFromOverlay}
              onPress={handleResume}
              style={{ width: '100%' }}
            />
          </Card>
        </View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screenBody: {
      flex: 1,
      paddingHorizontal: SPACING.lg,
      paddingBottom: SPACING.lg,
      justifyContent: 'space-between',
    },
    topIconBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    earBadgeContainer: {
      position: 'absolute',
      top: SPACING.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      zIndex: 10,
    },
    earBadgeLeft: {
      left: SPACING.lg,
    },
    earBadgeRight: {
      right: SPACING.lg,
    },
    earDot: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    earLetter: {
      color: colors.onPrimary,
      fontWeight: '700',
      fontSize: 13,
    },
    centerStage: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.md,
    },
    stepsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    stepCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backStepBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 48,
      paddingHorizontal: 12,
    },
    nudgePill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: RADIUS.full,
    },
    bottomDock: {
      gap: SPACING.md,
      paddingTop: SPACING.sm,
    },
    hearBtn: {
      minHeight: 62,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.lg,
    },
    pauseOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SPACING.xl,
      zIndex: 50,
    },
    pauseCard: {
      width: '100%',
      maxWidth: 340,
      alignItems: 'center',
      gap: SPACING.md,
      padding: SPACING.xl,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
