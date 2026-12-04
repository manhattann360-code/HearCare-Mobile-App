import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';
import {
  addNoiseSampleListener,
  isNativeAudioGuardAvailable,
  startNoiseMeterAsync,
  stopNoiseMeterAsync,
  type NoiseSampleEvent,
} from '../../modules/hearcare-audio-guard';
import type { NoiseZone } from './types';

export const NOISE_QUIET_MAX_DB = 40;
export const NOISE_MODERATE_MAX_DB = 50;
export const NOISE_BAR_COUNT = 24;
export const DBFS_TO_SPL_OFFSET_DB = 72;
export const AGC_KNEE_DBFS = -22;
export const ANDROID_QUIET_CREST_DB = 13;
export const ANDROID_LOUD_CREST_DB = 5;

/**
 * Normalizes platform-specific `expo-av` `status.metering` values into calibrated dBFS [-160..0].
 *
 * - Android `expo-av` (`AVManager.getAudioRecorderLevels`) computes `(int)(20 * Math.log(amp / 32767))`
 *   using natural logarithm (`ln`) instead of `Math.log10`, stretching negative dB values by `ln(10) ≈ 2.3026`,
 *   and returns `-160` exclusively when `MediaRecorder.getMaxAmplitude() == 0`.
 *   We divide by `Math.LN10` to recover true peak dBFS and subtract a level-dependent crest factor
 *   (13 dB in calm rooms tapering to 5 dB near 0 dBFS) to align with iOS/Web RMS metering.
 * - iOS (`AVAudioRecorder.averagePowerForChannel:0`) already returns base-10 RMS dBFS, with `-160`
 *   (or `<= -159.5`) indicating silence / unpopulated capture buffers.
 *
 * Returns `null` when the sample represents the zero-amplitude / unpopulated buffer sentinel.
 */
export function normalizeNativeMeteringToDbfs(
  rawMetering: number,
  platformOs: string = Platform.OS,
): number | null {
  if (!Number.isFinite(rawMetering)) return null;

  if (platformOs === 'android') {
    if (rawMetering === -160) return null;
    const peakDbfs = Math.max(-160, Math.min(0, rawMetering / Math.LN10));
    const crestDb =
      peakDbfs <= -20
        ? ANDROID_QUIET_CREST_DB
        : ANDROID_LOUD_CREST_DB +
          (ANDROID_QUIET_CREST_DB - ANDROID_LOUD_CREST_DB) * (-peakDbfs / 20);
    return Math.max(-160, Math.min(0, peakDbfs - crestDb));
  }

  if (rawMetering <= -159.5) return null;
  return Math.max(-160, Math.min(0, rawMetering));
}

/**
 * Converts calibrated consumer-microphone dBFS (-160..0) to estimated room noise dB SPL (20..100).
 * Accounts for smartphone voice-recorder preamp/AGC gain (+72 dB offset up to -22 dBFS,
 * with 1.6x expansion above -22 dBFS so 0 dBFS maps to 85 dB SPL).
 */
export function dbfsToEstimatedDbSpl(dbfs: number): number {
  if (!Number.isFinite(dbfs)) return 32;
  const clampedDbfs = Math.max(-160, Math.min(0, dbfs));
  const estimated =
    clampedDbfs <= AGC_KNEE_DBFS
      ? clampedDbfs + DBFS_TO_SPL_OFFSET_DB
      : NOISE_MODERATE_MAX_DB + (clampedDbfs - AGC_KNEE_DBFS) * 1.6;
  return Math.max(20, Math.min(100, Math.round(estimated)));
}

/**
 * Converts linear RMS amplitude [0..1] to dBFS [-160..0].
 */
export function rmsToDbfs(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 1e-8) return -160;
  return Math.max(-160, Math.min(0, 20 * Math.log10(rms)));
}

/**
 * Returns the median of 3 numbers to reject single-frame handling clicks/spikes.
 */
export function median3(a: number, b: number, c: number): number {
  return a + b + c - Math.min(a, b, c) - Math.max(a, b, c);
}

/**
 * Computes floating-point exponential moving average (EMA) without integer quantization stall.
 * Snaps immediately to the first live sample when `prevEma` is `null`.
 * Uses unbiased IEC-Slow weighting (`alpha = 0.35`) by default so room noise variance
 * never ratchets upward toward transient peaks.
 */
export function computeNextSmoothedDb(
  prevEma: number | null,
  rawSpl: number,
  alpha = 0.35,
): number {
  if (prevEma === null || !Number.isFinite(prevEma)) return rawSpl;
  return alpha * rawSpl + (1 - alpha) * prevEma;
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
  hasLiveSample: boolean;
  error: string | null;
}

export interface NativeRecordingInput {
  name: string;
  type: string;
  uid: string;
}

export type NativeRecordingLike = {
  prepareToRecordAsync?: (options: Record<string, unknown>) => Promise<unknown>;
  startAsync?: () => Promise<unknown>;
  getStatusAsync: () => Promise<{
    isRecording?: boolean;
    isDoneRecording?: boolean;
    metering?: number;
  }>;
  stopAndUnloadAsync: () => Promise<unknown>;
  getAvailableInputs?: () => Promise<NativeRecordingInput[]>;
  setInput?: (inputUid: string) => Promise<void>;
  getURI?: () => string | null;
  setProgressUpdateInterval?: (intervalMillis: number) => void;
  setOnRecordingStatusUpdate?: (
    cb: ((status: { isRecording?: boolean; isDoneRecording?: boolean; metering?: number }) => void) | null,
  ) => void;
};

export interface ExpoAvAudioLike {
  getPermissionsAsync?: () => Promise<{ granted: boolean; canAskAgain?: boolean }>;
  requestPermissionsAsync: () => Promise<{ granted: boolean; canAskAgain?: boolean }>;
  setAudioModeAsync: (mode: Record<string, unknown>) => Promise<unknown>;
  Recording: new () => NativeRecordingLike;
  RecordingOptionsPresets: {
    HIGH_QUALITY: {
      android: Record<string, unknown>;
      ios: Record<string, unknown>;
      web: Record<string, unknown>;
      isMeteringEnabled?: boolean;
    };
  };
}

export interface WebStreamLike {
  getTracks: () => Array<{ stop: () => void; readyState?: string }>;
}

export interface WebAudioContextLike {
  state?: 'suspended' | 'running' | 'closed' | string;
  resume?: () => Promise<void>;
  createMediaStreamSource: (stream: unknown) => { connect: (node: unknown) => void };
  createAnalyser: () => {
    fftSize: number;
    getFloatTimeDomainData?: (arr: Float32Array) => void;
    getByteTimeDomainData: (arr: Uint8Array) => void;
  };
  close: () => Promise<unknown>;
}

export interface WebAudioEnvironment {
  getUserMedia: (constraints: MediaStreamConstraints) => Promise<WebStreamLike>;
  createAudioContext: () => WebAudioContextLike;
}

export interface NativeAudioGuardNoiseAdapter {
  startNoiseMeterAsync: () => Promise<void>;
  stopNoiseMeterAsync: () => Promise<void>;
  addNoiseSampleListener: (
    listener: (event: NoiseSampleEvent) => void,
  ) => { remove: () => void } | null;
}

export interface AmbientNoiseControllerDeps {
  platform?: string;
  pollIntervalMs?: number;
  getExpoAv?: () => ExpoAvAudioLike;
  getWebAudio?: () => WebAudioEnvironment | null;
  getNativeAudioGuard?: () => NativeAudioGuardNoiseAdapter | null;
  openSettings?: () => Promise<void>;
  deleteFile?: (uri: string) => Promise<void>;
}

export interface StartContinuousOptions {
  fromUserAction?: boolean;
}

export interface AmbientNoiseController {
  getState: () => AmbientNoiseState;
  subscribe: (listener: (state: AmbientNoiseState) => void) => () => void;
  startContinuous: (options?: StartContinuousOptions) => Promise<boolean>;
  stopAndReleaseForPlayback: () => Promise<void>;
  samplePulse: (durationMs?: number) => Promise<{ dbSpl: number; zone: NoiseZone }>;
  getLatestReading: () => { dbSpl: number; zone: NoiseZone };
  dispose: () => void;
}

const activeRecordingsByAudioModule = new WeakMap<object, NativeRecordingLike | null>();
let recorderOpChain: Promise<void> = Promise.resolve();

function enqueueRecorderOp<T>(fn: () => Promise<T>): Promise<T> {
  const next = recorderOpChain.then(fn, fn);
  recorderOpChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function defaultDeleteFile(uri: string): Promise<void> {
  if (!uri.startsWith('file://')) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const FileSystem = require('expo-file-system') as typeof import('expo-file-system');
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    /* ignore cache deletion errors */
  }
}

function defaultGetExpoAv(): ExpoAvAudioLike {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Audio } = require('expo-av') as typeof import('expo-av');
  return Audio as unknown as ExpoAvAudioLike;
}

function defaultGetWebAudio(): WebAudioEnvironment | null {
  const g = globalThis as unknown as {
    navigator?: {
      mediaDevices?: {
        getUserMedia?: (c: MediaStreamConstraints) => Promise<WebStreamLike>;
      };
    };
    AudioContext?: new () => WebAudioContextLike;
    webkitAudioContext?: new () => WebAudioContextLike;
  };
  const getUserMedia = g.navigator?.mediaDevices?.getUserMedia?.bind(g.navigator.mediaDevices);
  const AudioCtx = g.AudioContext ?? g.webkitAudioContext;
  if (!getUserMedia || !AudioCtx) return null;
  return {
    getUserMedia,
    createAudioContext: () => new AudioCtx(),
  };
}

function defaultGetNativeAudioGuard(): NativeAudioGuardNoiseAdapter | null {
  if (Platform.OS === 'web' || !isNativeAudioGuardAvailable()) return null;
  return {
    startNoiseMeterAsync,
    stopNoiseMeterAsync,
    addNoiseSampleListener,
  };
}

function selectPreferredInputs(inputs: NativeRecordingInput[]): {
  builtInInput: NativeRecordingInput | null;
  fallbackWiredInput: NativeRecordingInput | null;
} {
  const builtInInput =
    inputs.find(
      (inp) =>
        inp.type === 'MicrophoneBuiltIn' ||
        /built.?in/i.test(inp.type) ||
        /built.?in/i.test(inp.name),
    ) ?? null;

  const fallbackWiredInput =
    inputs.find(
      (inp) =>
        (inp.type === 'MicrophoneWired' || /wired|headset/i.test(inp.type)) &&
        !/bluetooth|sco|hfp|a2dp/i.test(inp.type),
    ) ?? null;

  return { builtInInput, fallbackWiredInput };
}

function createInitialState(): AmbientNoiseState {
  return {
    dbSpl: 32,
    zone: 'quiet',
    barCount: dbSplToBarCount(32),
    permissionStatus: 'undetermined',
    isSampling: false,
    hasLiveSample: false,
    error: null,
  };
}

export function createAmbientNoiseController(
  deps: AmbientNoiseControllerDeps = {},
): AmbientNoiseController {
  const platform = deps.platform ?? Platform.OS;
  const pollIntervalMs = deps.pollIntervalMs ?? 180;
  const getExpoAv = deps.getExpoAv ?? defaultGetExpoAv;
  const getWebAudio = deps.getWebAudio ?? defaultGetWebAudio;
  const getNativeAudioGuard = deps.getNativeAudioGuard ?? defaultGetNativeAudioGuard;
  const openSettings = deps.openSettings ?? (() => Linking.openSettings());
  const deleteFile = deps.deleteFile ?? defaultDeleteFile;

  let state: AmbientNoiseState = createInitialState();
  const listeners = new Set<(s: AmbientNoiseState) => void>();

  let sessionToken = 0;
  let disposed = false;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let recording: NativeRecordingLike | null = null;
  let currentAudioModule: ExpoAvAudioLike | null = null;
  let activeGuardAdapter: NativeAudioGuardNoiseAdapter | null = null;
  let guardSubscription: { remove: () => void } | null = null;
  let webStream: WebStreamLike | null = null;
  let webAudioCtx: WebAudioContextLike | null = null;

  let emaDb: number | null = null;
  let recentRawSamples: number[] = [];
  let latestDb = 32;
  let consecutiveSilentTicks = 0;
  let receivedNonSilentSample = false;
  let switchedToFallbackInput = false;
  let fallbackWiredInput: NativeRecordingInput | null = null;
  let lastInterruptionRestartAt = 0;
  let isRestartingFromInterruption = false;

  const setState = (updater: (prev: AmbientNoiseState) => AmbientNoiseState) => {
    if (disposed) return;
    state = updater(state);
    listeners.forEach((listener) => listener(state));
  };

  const clearPollTimer = () => {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  };

  const applyMeteringSample = (rawSpl: number) => {
    if (disposed) return;
    recentRawSamples.push(rawSpl);
    if (recentRawSamples.length > 3) {
      recentRawSamples.shift();
    }
    const filteredSpl =
      recentRawSamples.length === 1
        ? recentRawSamples[0]
        : recentRawSamples.length === 2
          ? (recentRawSamples[0] + recentRawSamples[1]) / 2
          : median3(recentRawSamples[0], recentRawSamples[1], recentRawSamples[2]);

    const nextEma = computeNextSmoothedDb(emaDb, filteredSpl);
    emaDb = nextEma;
    const displayDb = Math.round(nextEma);
    latestDb = displayDb;
    setState((prev) => ({
      ...prev,
      dbSpl: displayDb,
      zone: classifyNoiseZone(displayDb),
      barCount: dbSplToBarCount(displayDb),
      hasLiveSample: true,
      error: null,
    }));
  };

  const unloadAndDeleteRecording = async (
    rec: NativeRecordingLike | null,
    audioMod: ExpoAvAudioLike | null,
  ) => {
    if (!rec) return;
    let uri: string | null = null;
    try {
      uri = rec.getURI?.() ?? null;
    } catch {
      /* ignore */
    }
    try {
      rec.setOnRecordingStatusUpdate?.(null);
    } catch {
      /* ignore */
    }
    try {
      await rec.stopAndUnloadAsync();
    } catch {
      /* ignore cleanup errors */
    }
    if (!uri) {
      try {
        uri = rec.getURI?.() ?? null;
      } catch {
        /* ignore */
      }
    }
    if (audioMod && activeRecordingsByAudioModule.get(audioMod) === rec) {
      activeRecordingsByAudioModule.set(audioMod, null);
    }
    if (uri) {
      await deleteFile(uri).catch(() => {});
    }
  };

  const releaseWebResources = async () => {
    if (webStream) {
      try {
        webStream.getTracks().forEach((track) => track.stop());
      } catch {
        /* ignore */
      }
      webStream = null;
    }
    if (webAudioCtx) {
      const ctx = webAudioCtx;
      webAudioCtx = null;
      try {
        await ctx.close();
      } catch {
        /* ignore */
      }
    }
  };

  const releaseGuardResources = async () => {
    if (guardSubscription) {
      try {
        guardSubscription.remove();
      } catch {
        /* ignore */
      }
      guardSubscription = null;
    }
    if (activeGuardAdapter) {
      const adapter = activeGuardAdapter;
      activeGuardAdapter = null;
      try {
        await adapter.stopNoiseMeterAsync();
      } catch {
        /* ignore */
      }
    }
  };

  const releaseNativeResources = async (resetAudioModeForPlayback: boolean) => {
    await releaseGuardResources();
    const localRec = recording;
    recording = null;
    const audioMod = currentAudioModule;

    if (!localRec && (!audioMod || !activeRecordingsByAudioModule.get(audioMod))) {
      return;
    }

    await enqueueRecorderOp(async () => {
      if (localRec) {
        await unloadAndDeleteRecording(localRec, audioMod);
      }
      if (audioMod) {
        const leftover = activeRecordingsByAudioModule.get(audioMod) ?? null;
        if (leftover && leftover !== localRec) {
          await unloadAndDeleteRecording(leftover, audioMod);
        }
      }
      if (resetAudioModeForPlayback && platform !== 'web') {
        try {
          const Audio = audioMod ?? getExpoAv();
          await Audio.setAudioModeAsync({
            allowsRecordingIOS: false,
            playsInSilentModeIOS: true,
            staysActiveInBackground: false,
            shouldDuckAndroid: false,
            playThroughEarpieceAndroid: false,
          });
        } catch {
          /* ignore */
        }
      }
    });
  };

  const stopAndReleaseForPlayback = async (): Promise<void> => {
    sessionToken += 1;
    clearPollTimer();
    await releaseWebResources();
    await releaseNativeResources(true);
    if (!disposed) {
      setState((prev) => ({ ...prev, isSampling: false }));
    }
  };

  const startContinuous = async (options?: StartContinuousOptions): Promise<boolean> => {
    if (disposed) return false;

    const myToken = ++sessionToken;
    clearPollTimer();
    await releaseWebResources();
    await releaseNativeResources(false);

    if (disposed || myToken !== sessionToken) return false;

    emaDb = null;
    recentRawSamples = [];
    consecutiveSilentTicks = 0;
    receivedNonSilentSample = false;
    switchedToFallbackInput = false;
    fallbackWiredInput = null;

    if (platform === 'web') {
      try {
        const webEnv = getWebAudio();
        if (!webEnv) {
          setState((prev) => ({
            ...prev,
            isSampling: false,
            error: 'Microphone unavailable',
          }));
          return false;
        }

        let stream: WebStreamLike;
        try {
          stream = await webEnv.getUserMedia({
            audio: {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
          });
        } catch (constraintErr) {
          const name = constraintErr instanceof Error ? constraintErr.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            throw constraintErr;
          }
          stream = await webEnv.getUserMedia({ audio: true });
        }

        if (disposed || myToken !== sessionToken) {
          stream.getTracks().forEach((t) => t.stop());
          return false;
        }
        webStream = stream;

        const ctx = webEnv.createAudioContext();
        webAudioCtx = ctx;
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          await ctx.resume();
        }
        if (disposed || myToken !== sessionToken) {
          await releaseWebResources();
          return false;
        }

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        source.connect(analyser);

        const floatBuf = new Float32Array(analyser.fftSize);
        const byteBuf = new Uint8Array(analyser.fftSize);

        setState((prev) => ({
          ...prev,
          permissionStatus: 'granted',
          isSampling: true,
          error: null,
        }));

        const scheduleWebPoll = () => {
          if (disposed || myToken !== sessionToken) return;
          pollTimer = setTimeout(() => {
            if (disposed || myToken !== sessionToken || !webAudioCtx) return;

            const tracks = webStream?.getTracks() ?? [];
            if (
              tracks.length > 0 &&
              tracks.every((t) => t.readyState === 'ended')
            ) {
              setState((prev) => ({
                ...prev,
                isSampling: false,
                error: 'Microphone unavailable',
              }));
              return;
            }

            if (webAudioCtx.state === 'suspended') {
              void webAudioCtx.resume?.().catch(() => {});
              scheduleWebPoll();
              return;
            }

            let sumSq = 0;
            if (typeof analyser.getFloatTimeDomainData === 'function') {
              analyser.getFloatTimeDomainData(floatBuf);
              for (let i = 0; i < floatBuf.length; i++) {
                const s = floatBuf[i];
                sumSq += s * s;
              }
            } else {
              analyser.getByteTimeDomainData(byteBuf);
              for (let i = 0; i < byteBuf.length; i++) {
                const s = (byteBuf[i] - 128) / 128;
                sumSq += s * s;
              }
            }

            const rms = Math.sqrt(sumSq / analyser.fftSize);
            if (rms <= 1e-8) {
              consecutiveSilentTicks += 1;
              if (consecutiveSilentTicks >= 3) {
                applyMeteringSample(dbfsToEstimatedDbSpl(-160));
              }
            } else {
              consecutiveSilentTicks = 0;
              applyMeteringSample(dbfsToEstimatedDbSpl(rmsToDbfs(rms)));
            }

            scheduleWebPoll();
          }, pollIntervalMs);
        };

        scheduleWebPoll();
        return true;
      } catch (err) {
        const errName = err instanceof Error ? err.name : '';
        const isDenied = errName === 'NotAllowedError' || errName === 'PermissionDeniedError';
        setState((prev) => ({
          ...prev,
          permissionStatus: isDenied ? 'denied' : prev.permissionStatus,
          isSampling: false,
          error: isDenied
            ? 'Microphone permission denied'
            : err instanceof Error
              ? err.message
              : 'Microphone unavailable',
        }));
        return false;
      }
    }

    try {
      const Audio = getExpoAv();
      currentAudioModule = Audio;

      let perm = Audio.getPermissionsAsync
        ? await Audio.getPermissionsAsync()
        : await Audio.requestPermissionsAsync();
      if (!perm.granted && perm.canAskAgain !== false) {
        perm = await Audio.requestPermissionsAsync();
      }
      if (disposed || myToken !== sessionToken) return false;

      if (!perm.granted) {
        setState((prev) => ({
          ...prev,
          permissionStatus: 'denied',
          isSampling: false,
          error: 'Microphone permission denied',
        }));
        if (options?.fromUserAction && perm.canAskAgain === false) {
          await openSettings().catch(() => {});
        }
        return false;
      }

      const guardAdapter = getNativeAudioGuard();
      if (guardAdapter) {
        activeGuardAdapter = guardAdapter;
        guardSubscription = guardAdapter.addNoiseSampleListener((sample) => {
          if (disposed || myToken !== sessionToken) return;
          const dbfs = sample?.dbfs;
          if (!Number.isFinite(dbfs)) return;
          if (dbfs <= -159.5) {
            consecutiveSilentTicks += 1;
            if (consecutiveSilentTicks >= 3) {
              applyMeteringSample(dbfsToEstimatedDbSpl(-160));
            }
          } else {
            consecutiveSilentTicks = 0;
            applyMeteringSample(dbfsToEstimatedDbSpl(Math.max(-160, Math.min(0, dbfs))));
          }
        });

        await guardAdapter.startNoiseMeterAsync();
        if (disposed || myToken !== sessionToken) {
          await releaseGuardResources();
          return false;
        }

        setState((prev) => ({
          ...prev,
          permissionStatus: 'granted',
          isSampling: true,
          error: null,
        }));
        return true;
      }

      const startedRec = await enqueueRecorderOp(async (): Promise<NativeRecordingLike | null> => {
        if (disposed || myToken !== sessionToken) return null;

        const staleGlobal = activeRecordingsByAudioModule.get(Audio) ?? null;
        if (staleGlobal) {
          await unloadAndDeleteRecording(staleGlobal, Audio);
        }

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          shouldDuckAndroid: false,
          playThroughEarpieceAndroid: false,
        });

        const rec = new Audio.Recording();
        const preset = Audio.RecordingOptionsPresets.HIGH_QUALITY;
        await rec.prepareToRecordAsync?.({
          ...preset,
          isMeteringEnabled: true,
          keepAudioActiveHint: true,
          android: {
            ...preset.android,
            numberOfChannels: 1,
            sampleRate: 44100,
            bitRate: 64000,
          },
          ios: {
            ...preset.ios,
            numberOfChannels: 1,
            sampleRate: 44100,
            bitRate: 64000,
          },
        });

        if (disposed || myToken !== sessionToken) {
          await unloadAndDeleteRecording(rec, Audio);
          return null;
        }

        let builtInInput: NativeRecordingInput | null = null;
        try {
          if (typeof rec.getAvailableInputs === 'function') {
            const inputs = await rec.getAvailableInputs();
            const picked = selectPreferredInputs(inputs);
            builtInInput = picked.builtInInput;
            fallbackWiredInput = picked.fallbackWiredInput;
          }
        } catch {
          /* ignore input enumeration failure */
        }

        if (platform === 'android' && builtInInput && typeof rec.setInput === 'function') {
          await rec.setInput(builtInInput.uid).catch(() => {});
        }

        await rec.startAsync?.();

        if (platform !== 'android' && builtInInput && typeof rec.setInput === 'function') {
          await rec.setInput(builtInInput.uid).catch(() => {});
        }

        if (disposed || myToken !== sessionToken) {
          await unloadAndDeleteRecording(rec, Audio);
          return null;
        }

        activeRecordingsByAudioModule.set(Audio, rec);
        recording = rec;
        return rec;
      });

      if (!startedRec || disposed || myToken !== sessionToken) {
        return false;
      }

      setState((prev) => ({
        ...prev,
        permissionStatus: 'granted',
        isSampling: true,
        error: null,
      }));

      const scheduleNativePoll = () => {
        if (disposed || myToken !== sessionToken || recording !== startedRec) return;
        pollTimer = setTimeout(async () => {
          if (disposed || myToken !== sessionToken || recording !== startedRec) return;
          try {
            const status = await startedRec.getStatusAsync();
            if (disposed || myToken !== sessionToken || recording !== startedRec) return;

            if (!status.isRecording) {
              if (status.isDoneRecording) {
                setState((prev) => ({ ...prev, isSampling: false }));
                return;
              }
              const now = Date.now();
              if (!isRestartingFromInterruption && now - lastInterruptionRestartAt >= 1500) {
                lastInterruptionRestartAt = now;
                isRestartingFromInterruption = true;
                void startContinuous().finally(() => {
                  isRestartingFromInterruption = false;
                });
                return;
              }
              scheduleNativePoll();
              return;
            }

            const dbfs =
              typeof status.metering === 'number'
                ? normalizeNativeMeteringToDbfs(status.metering, platform)
                : null;

            if (dbfs !== null) {
              consecutiveSilentTicks = 0;
              receivedNonSilentSample = true;
              applyMeteringSample(dbfsToEstimatedDbSpl(dbfs));
            } else {
              consecutiveSilentTicks += 1;
              if (
                consecutiveSilentTicks === 6 &&
                !receivedNonSilentSample &&
                !switchedToFallbackInput &&
                fallbackWiredInput &&
                typeof startedRec.setInput === 'function'
              ) {
                switchedToFallbackInput = true;
                emaDb = null;
                recentRawSamples = [];
                await startedRec.setInput(fallbackWiredInput.uid).catch(() => {});
              } else if (
                consecutiveSilentTicks >= 3 &&
                (receivedNonSilentSample || !fallbackWiredInput || switchedToFallbackInput)
              ) {
                applyMeteringSample(dbfsToEstimatedDbSpl(-160));
              }
            }
          } catch {
            /* ignore transient polling error */
          }
          scheduleNativePoll();
        }, pollIntervalMs);
      };

      scheduleNativePoll();
      return true;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isSampling: false,
        error: err instanceof Error ? err.message : 'Microphone unavailable',
      }));
      return false;
    }
  };

  const getLatestReading = (): { dbSpl: number; zone: NoiseZone } => {
    return { dbSpl: latestDb, zone: classifyNoiseZone(latestDb) };
  };

  const samplePulse = async (
    durationMs = 1200,
  ): Promise<{ dbSpl: number; zone: NoiseZone }> => {
    const started = await startContinuous();
    if (started) {
      await new Promise((resolve) => setTimeout(resolve, durationMs));
    }
    const reading = getLatestReading();
    await stopAndReleaseForPlayback();
    return reading;
  };

  const dispose = () => {
    disposed = true;
    sessionToken += 1;
    clearPollTimer();
    listeners.clear();
    void releaseWebResources();
    void releaseNativeResources(true);
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    startContinuous,
    stopAndReleaseForPlayback,
    samplePulse,
    getLatestReading,
    dispose,
  };
}

export function useAmbientNoiseMeter() {
  const controllerRef = useRef<AmbientNoiseController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createAmbientNoiseController();
  }

  const [state, setState] = useState<AmbientNoiseState>(() =>
    controllerRef.current!.getState(),
  );

  useEffect(() => {
    const controller = controllerRef.current!;
    setState(controller.getState());
    const unsub = controller.subscribe(setState);
    return () => {
      unsub();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const startContinuous = useCallback(
    (options?: StartContinuousOptions) =>
      controllerRef.current?.startContinuous(options) ?? Promise.resolve(false),
    [],
  );

  const stopAndReleaseForPlayback = useCallback(
    () => controllerRef.current?.stopAndReleaseForPlayback() ?? Promise.resolve(),
    [],
  );

  const samplePulse = useCallback(
    (durationMs = 1200) =>
      controllerRef.current?.samplePulse(durationMs) ??
      Promise.resolve({ dbSpl: 32, zone: 'quiet' as const }),
    [],
  );

  const getLatestReading = useCallback(
    () =>
      controllerRef.current?.getLatestReading() ?? {
        dbSpl: 32,
        zone: 'quiet' as const,
      },
    [],
  );

  return {
    ...state,
    startContinuous,
    stopAndReleaseForPlayback,
    samplePulse,
    getLatestReading,
  };
}
