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
import { SegmentedNoiseBar } from '@/components/SegmentedNoiseBar';
import { useAmbientNoiseMeter } from '@/screening/ambientNoise';
import { useAudioHardware } from '@/screening/hardwareAdapter';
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
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function HearingTestScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const headphoneProfile = useScreeningSessionStore((s) => s.headphoneProfile);
  const setAmbientNoise = useScreeningSessionStore((s) => s.setAmbientNoise);
  const setTestOutcomes = useScreeningSessionStore((s) => s.setTestOutcomes);

  const {
    dbSpl: noiseDbSpl,
    zone: noiseZone,
    barCount: noiseBarCount,
    startContinuous: startNoiseContinuous,
    stopAndReleaseForPlayback: stopNoiseForPlayback,
    samplePulse: sampleNoisePulse,
  } = useAmbientNoiseMeter();
  const hardware = useAudioHardware();

  const [engine, setEngine] = useState(createInitialEngineState);
  const [pausedReason, setPausedReason] = useState<'user' | 'background' | 'unplugged' | null>(null);
  const [falsePositiveBanner, setFalsePositiveBanner] = useState(false);
  const [isPulsingNoise, setIsPulsingNoise] = useState(false);
  const [isTransitioningStep, setIsTransitioningStep] = useState(false);

  const leadInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sweepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioningRef = useRef(false);
  const earTransitionSampledRef = useRef(false);
  const engineRef = useRef(engine);
  engineRef.current = engine;

  const isBluetooth = headphoneProfile === 'bluetooth_earbuds';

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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-pause if app moves to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && (engine.phase === 'lead_in' || engine.phase === 'sweeping')) {
        clearTimers();
        void stopActiveTone();
        setPausedReason('background');
      }
    });
    return () => sub.remove();
  }, [clearTimers, engine.phase]);

  // Auto-pause if native adapter detects headphones unplugged mid-test
  useEffect(() => {
    if (
      hardware.supportsNativeHeadphoneDetect &&
      hardware.isHeadphoneConnected === false &&
      (engine.phase === 'lead_in' || engine.phase === 'sweeping')
    ) {
      clearTimers();
      void stopActiveTone();
      setPausedReason('unplugged');
    }
  }, [
    clearTimers,
    engine.phase,
    hardware.isHeadphoneConnected,
    hardware.supportsNativeHeadphoneDetect,
  ]);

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
      });

      sweepTimerRef.current = setTimeout(() => {
        setEngine((prev) => advanceSweepLevel(prev));
      }, SWEEP_INTERVAL_MS);
    } else if (engine.phase === 'ear_transition') {
      if (!earTransitionSampledRef.current) {
        earTransitionSampledRef.current = true;
        void stopActiveTone();
        setIsPulsingNoise(true);
        void sampleNoisePulse(1100)
          .then(({ dbSpl, zone }) => {
            setAmbientNoise(dbSpl, zone);
          })
          .finally(() => {
            setIsPulsingNoise(false);
          });
      }
    } else if (engine.phase === 'completed') {
      const latest = engineRef.current;
      void stopActiveTone();
      void stopNoiseForPlayback();
      setAmbientNoise(noiseDbSpl, noiseZone);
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
    pausedReason,
  ]);

  const handleStartTest = async () => {
    if (noiseZone === 'noisy') return;
    setAmbientNoise(noiseDbSpl, noiseZone);

    // Release mic before tone playback on Bluetooth to protect A2DP stereo
    if (isBluetooth) {
      await stopNoiseForPlayback();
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
    if (!isBluetooth) {
      void startNoiseContinuous();
    }
    setEngine((prev) => continueAfterEarTransition(prev));
  };

  const handleResume = () => {
    if (
      pausedReason === 'unplugged' &&
      hardware.supportsNativeHeadphoneDetect &&
      hardware.isHeadphoneConnected === false
    ) {
      return;
    }
    setPausedReason(null);
    setEngine((prev) => ({ ...prev, phase: 'lead_in', currentDbHl: 0 }));
  };

  const isReadyScreen = engine.phase === 'ready';
  const isEarTransition = engine.phase === 'ear_transition';
  const isTesting = engine.phase === 'lead_in' || engine.phase === 'sweeping';
  const isBlockedByNoise = isReadyScreen && noiseZone === 'noisy';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={t('screening.hearingTestTitle')}
        hideBack
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {isTesting && (
              <Pressable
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
          {isReadyScreen && noiseZone !== 'quiet' && (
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
                    fontSize: 13,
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
                disabled={isPulsingNoise}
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
          />

          {isReadyScreen ? (
            <Button
              label={t('screening.startTheTest')}
              disabled={isBlockedByNoise}
              onPress={() => void handleStartTest()}
            />
          ) : isTesting ? (
            <Pressable
              onPress={() => void handleHeardPress()}
              disabled={isTransitioningStep}
              accessibilityRole="button"
              accessibilityState={{ disabled: isTransitioningStep }}
              accessibilityLabel={t('screening.pressWhenHear')}
              style={({ pressed }) => [
                styles.hearBtn,
                { backgroundColor: colors.primary },
                isTransitioningStep && { opacity: 0.65 },
                pressed && !isTransitioningStep && { backgroundColor: colors.primaryPressed, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={[TYPOGRAPHY.labelLg, { color: colors.onPrimary, textAlign: 'center' }]}>
                {t('screening.pressWhenHear')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Pause / Unplugged Overlay */}
      {pausedReason && (
        <View style={[styles.pauseOverlay, { backgroundColor: colors.backdrop }]}>
          <Card style={styles.pauseCard}>
            <AppIcon
              name={pausedReason === 'unplugged' ? 'headphones' : 'pause'}
              size={32}
              color={colors.primary}
            />
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface, textAlign: 'center' }]}>
              {pausedReason === 'unplugged'
                ? t('screening.hpDisconnectedTitle')
                : t('screening.pausedTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
              {pausedReason === 'unplugged'
                ? t('screening.hpDisconnectedBody')
                : t('screening.pausedBody')}
            </Text>
            <Button
              label={t('screening.resumeTest')}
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
      width: 44,
      height: 44,
      borderRadius: 22,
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
      minHeight: 44,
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
      borderRadius: RADIUS.default,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.lg,
    },
    pauseOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SPACING.xl,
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
