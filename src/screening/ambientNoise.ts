import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { NoiseZone } from './types';

export const NOISE_QUIET_MAX_DB = 40;
export const NOISE_MODERATE_MAX_DB = 50;
export const NOISE_BAR_COUNT = 24;

/**
 * Converts native microphone dBFS (-160..0) to estimated room noise dB SPL (20..100).
 */
export function dbfsToEstimatedDbSpl(dbfs: number): number {
  if (!Number.isFinite(dbfs)) return 32;
  return Math.max(20, Math.min(100, Math.round(dbfs + 96)));
}

export function classifyNoiseZone(dbSpl: number): NoiseZone {
  if (dbSpl < NOISE_QUIET_MAX_DB) return 'quiet';
  if (dbSpl <= NOISE_MODERATE_MAX_DB) return 'moderate';
  return 'noisy';
}

export function dbSplToBarCount(dbSpl: number, totalBars = NOISE_BAR_COUNT): number {
  const normalized = (dbSpl - 20) / (85 - 20);
  const clamped = Math.max(0.05, Math.min(1, normalized));
  return Math.max(1, Math.min(totalBars, Math.round(clamped * totalBars)));
}

export interface AmbientNoiseState {
  dbSpl: number;
  zone: NoiseZone;
  barCount: number;
  permissionStatus: 'undetermined' | 'granted' | 'denied';
  isSampling: boolean;
  error: string | null;
}

export function useAmbientNoiseMeter() {
  const [state, setState] = useState<AmbientNoiseState>({
    dbSpl: 32,
    zone: 'quiet',
    barCount: dbSplToBarCount(32),
    permissionStatus: 'undetermined',
    isSampling: false,
    error: null,
  });

  const recordingRef = useRef<{
    getStatusAsync: () => Promise<{ isRecording?: boolean; metering?: number }>;
    stopAndUnloadAsync: () => Promise<unknown>;
  } | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const emaDbRef = useRef<number>(32);
  const mountedRef = useRef(true);

  const stopAndReleaseForPlayback = useCallback(async () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    const rec = recordingRef.current;
    recordingRef.current = null;
    if (rec) {
      try {
        await rec.stopAndUnloadAsync();
      } catch {
        /* ignore cleanup errors */
      }
    }

    if (Platform.OS !== 'web') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { Audio } = require('expo-av') as typeof import('expo-av');
        // Explicitly disable iOS recording mode so Bluetooth headsets return to full stereo A2DP
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          shouldDuckAndroid: false,
        });
      } catch {
        /* ignore */
      }
    }

    if (mountedRef.current) {
      setState((prev) => ({ ...prev, isSampling: false }));
    }
  }, []);

  const startContinuous = useCallback(async (): Promise<boolean> => {
    await stopAndReleaseForPlayback();

    if (Platform.OS === 'web') {
      setState((prev) => ({
        ...prev,
        permissionStatus: 'granted',
        isSampling: false,
        dbSpl: 34,
        zone: 'quiet',
        barCount: dbSplToBarCount(34),
      }));
      return true;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Audio } = require('expo-av') as typeof import('expo-av');
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        if (mountedRef.current) {
          setState((prev) => ({
            ...prev,
            permissionStatus: 'denied',
            isSampling: false,
          }));
        }
        return false;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync({
        ...Audio.RecordingOptionsPresets.LOW_QUALITY,
        isMeteringEnabled: true,
      });
      await recording.startAsync();
      recordingRef.current = recording;

      if (mountedRef.current) {
        setState((prev) => ({
          ...prev,
          permissionStatus: 'granted',
          isSampling: true,
          error: null,
        }));
      }

      pollTimerRef.current = setInterval(async () => {
        if (!recordingRef.current || !mountedRef.current) return;
        try {
          const status = await recordingRef.current.getStatusAsync();
          if (status.isRecording && typeof status.metering === 'number') {
            const rawSpl = dbfsToEstimatedDbSpl(status.metering);
            const smoothed = Math.round(0.35 * rawSpl + 0.65 * emaDbRef.current);
            emaDbRef.current = smoothed;
            setState((prev) => ({
              ...prev,
              dbSpl: smoothed,
              zone: classifyNoiseZone(smoothed),
              barCount: dbSplToBarCount(smoothed),
            }));
          }
        } catch {
          /* ignore transient polling read */
        }
      }, 150);

      return true;
    } catch (err) {
      if (mountedRef.current) {
        setState((prev) => ({
          ...prev,
          isSampling: false,
          error: err instanceof Error ? err.message : 'Microphone unavailable',
        }));
      }
      return false;
    }
  }, [stopAndReleaseForPlayback]);

  /**
   * Samples ambient noise briefly (e.g., 1.2s between Bluetooth steps/ears),
   * then releases the mic immediately so Bluetooth A2DP stereo remains unaffected.
   */
  const samplePulse = useCallback(
    async (durationMs = 1200): Promise<{ dbSpl: number; zone: NoiseZone }> => {
      const started = await startContinuous();
      if (started && Platform.OS !== 'web') {
        await new Promise((resolve) => setTimeout(resolve, durationMs));
      }
      await stopAndReleaseForPlayback();
      const dbSpl = emaDbRef.current;
      return { dbSpl, zone: classifyNoiseZone(dbSpl) };
    },
    [startContinuous, stopAndReleaseForPlayback],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void stopAndReleaseForPlayback();
    };
  }, [stopAndReleaseForPlayback]);

  return {
    ...state,
    startContinuous,
    stopAndReleaseForPlayback,
    samplePulse,
  };
}
