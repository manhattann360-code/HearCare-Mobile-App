import { Platform } from 'react-native';
import {
  isNativeAudioGuardAvailable,
  playStereoToneAsync,
  stopToneAsync,
} from '../../modules/hearcare-audio-guard';
import type { Ear, HeadphoneProfile, TestFrequency } from './types';

/**
 * ISO 389 reference equivalent threshold offsets normalized to 1000 Hz.
 * Compensates for normal human ear sensitivity differences across frequencies.
 */
export const RETSPL_OFFSET_DB: Record<TestFrequency, number> = {
  125: 22.0,
  250: 14.0,
  500: 5.5,
  1000: 0.0,
  2000: 3.0,
  4000: 4.0,
  6000: 8.5,
  8000: 12.0,
};

/** Transducer coupling offset when phone media volume is anchored at MAX. */
export const HEADPHONE_OFFSET_DB: Record<HeadphoneProfile, number> = {
  in_ear_wired: 0,
  bluetooth_earbuds: 2,
  over_ear: 6,
};

/** Hard digital peak ceiling (-3 dBFS) to prevent clipping or acoustic shock. */
export const MAX_SAFE_AMPLITUDE = 0.707;

/** Reference dBFS level that corresponds to 0 dB HL at 1000 Hz for in-ear wired at MAX phone volume. */
const ZERO_DB_HL_BASE_DBFS = -76;

/**
 * Maps target dB HL + frequency + transducer profile to a safe linear PCM amplitude [0..MAX_SAFE_AMPLITUDE].
 */
export function dbHlToAmplitude(
  dbHl: number,
  frequency: TestFrequency,
  profile: HeadphoneProfile = 'in_ear_wired',
): number {
  const clampedHl = Math.max(0, Math.min(85, dbHl));
  const dbfs =
    ZERO_DB_HL_BASE_DBFS +
    clampedHl +
    RETSPL_OFFSET_DB[frequency] +
    HEADPHONE_OFFSET_DB[profile];

  // Clamp at -3 dBFS ceiling
  const cappedDbfs = Math.min(-3, dbfs);
  const linear = Math.pow(10, cappedDbfs / 20);
  return Math.min(MAX_SAFE_AMPLITUDE, Math.max(0.00001, linear));
}

export interface StereoToneOptions {
  frequency: TestFrequency | number;
  dbHl: number;
  ear: Ear | 'both';
  profile?: HeadphoneProfile;
  pulses?: number;
  pulseMs?: number;
  gapMs?: number;
  rampMs?: number;
  sampleRate?: number;
  amplitudeOverride?: number;
  preserveRecording?: boolean;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Generates a 16-bit signed PCM stereo RIFF/WAVE buffer with strict Left/Right
 * channel isolation and raised-cosine (Hann) fade ramps to eliminate clicks.
 */
export function generateStereoPulsedToneWav(options: StereoToneOptions): Uint8Array {
  const {
    frequency,
    dbHl,
    ear,
    profile = 'in_ear_wired',
    pulses = 3,
    pulseMs = 200,
    gapMs = 120,
    rampMs = 20,
    sampleRate = 44100,
    amplitudeOverride,
  } = options;

  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8; // 4 bytes
  const byteRate = sampleRate * blockAlign;

  const pulseSamples = Math.max(1, Math.round((sampleRate * pulseMs) / 1000));
  const gapSamples = Math.max(0, Math.round((sampleRate * gapMs) / 1000));
  const rampSamples = Math.min(
    Math.floor(pulseSamples / 2),
    Math.max(1, Math.round((sampleRate * rampMs) / 1000)),
  );

  const totalSamples = pulses * pulseSamples + Math.max(0, pulses - 1) * gapSamples;
  const pcmDataSize = totalSamples * blockAlign;
  const buffer = new ArrayBuffer(44 + pcmDataSize);
  const view = new DataView(buffer);

  // RIFF / WAVE Header
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + pcmDataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, pcmDataSize, true);

  const freqKey = ([125, 250, 500, 1000, 2000, 4000, 6000, 8000].includes(frequency)
    ? frequency
    : 1000) as TestFrequency;

  const amplitude =
    typeof amplitudeOverride === 'number'
      ? Math.min(MAX_SAFE_AMPLITUDE, Math.max(0, amplitudeOverride))
      : dbHlToAmplitude(dbHl, freqKey, profile);

  const maxInt16 = 32767 * amplitude;
  const cycleSamples = pulseSamples + gapSamples;
  let offset = 44;

  for (let i = 0; i < totalSamples; i++) {
    const posInCycle = i % cycleSamples;
    let sampleVal = 0;

    if (posInCycle < pulseSamples) {
      let envelope = 1.0;
      if (posInCycle < rampSamples) {
        envelope = 0.5 * (1 - Math.cos((Math.PI * posInCycle) / rampSamples));
      } else if (posInCycle >= pulseSamples - rampSamples) {
        const tailIdx = pulseSamples - 1 - posInCycle;
        envelope = 0.5 * (1 - Math.cos((Math.PI * tailIdx) / rampSamples));
      }
      const phase = (2 * Math.PI * frequency * posInCycle) / sampleRate;
      sampleVal = Math.round(Math.sin(phase) * envelope * maxInt16);
    }

    const leftSample = ear === 'left' || ear === 'both' ? sampleVal : 0;
    const rightSample = ear === 'right' || ear === 'both' ? sampleVal : 0;

    view.setInt16(offset, leftSample, true);
    view.setInt16(offset + 2, rightSample, true);
    offset += 4;
  }

  return new Uint8Array(buffer);
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Pure-JS Uint8Array to base64 converter compatible with Hermes, Web, and Jest. */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;

    out += BASE64_CHARS[(triplet >> 18) & 0x3f];
    out += BASE64_CHARS[(triplet >> 12) & 0x3f];
    out += i + 1 < len ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    out += i + 2 < len ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return out;
}

type ManagedSound = {
  setStatusAsync?: (status: { shouldPlay?: boolean; volume?: number }) => Promise<unknown>;
  unloadAsync: () => Promise<unknown>;
};

let playbackGenerationId = 0;
const liveSounds = new Set<ManagedSound>();
let inFlightLoadPromise: Promise<void> | null = null;
const uriMemoryCache = new Map<string, string>();

async function getToneUri(options: StereoToneOptions, cacheKey: string): Promise<string> {
  const cached = uriMemoryCache.get(cacheKey);
  if (cached) return cached;

  const wavBytes = generateStereoPulsedToneWav(options);
  const base64 = uint8ArrayToBase64(wavBytes);

  // Use expo-file-system file:// cache on native so Android MediaPlayer plays reliably
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const FileSystem = require('expo-file-system') as typeof import('expo-file-system');
    if (FileSystem?.cacheDirectory) {
      const fileUri = `${FileSystem.cacheDirectory}hc_${cacheKey}.wav`;
      const info = await FileSystem.getInfoAsync(fileUri);
      if (!info.exists) {
        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }
      uriMemoryCache.set(cacheKey, fileUri);
      return fileUri;
    }
  } catch {
    // Fallback to data URI on web or if FileSystem is unavailable
  }

  const dataUri = `data:audio/wav;base64,${base64}`;
  uriMemoryCache.set(cacheKey, dataUri);
  return dataUri;
}

export async function stopActiveTone(): Promise<void> {
  // Synchronously invalidate any in-flight tone generation or Audio.Sound.createAsync call
  playbackGenerationId += 1;

  if (Platform.OS !== 'web' && isNativeAudioGuardAvailable()) {
    await stopToneAsync().catch(() => {});
  }

  if (inFlightLoadPromise) {
    try {
      await inFlightLoadPromise;
    } catch {
      /* ignore */
    }
  }

  const toStop = Array.from(liveSounds);
  liveSounds.clear();

  await Promise.all(
    toStop.map(async (sound) => {
      try {
        await sound.setStatusAsync?.({ shouldPlay: false, volume: 0 });
      } catch {
        /* ignore */
      }
      try {
        await sound.unloadAsync();
      } catch {
        /* ignore */
      }
    }),
  );
}

/**
 * Plays a calibrated clinical pulsed tone via expo-av after ensuring stereo A2DP audio mode.
 * Uses Audio.Sound.createAsync(..., { shouldPlay: true }) + real Sound class methods
 * (avoiding expo-av's shadowed PlaybackMixin fields under Hermes) with an inFlightLoadPromise
 * barrier so cancelled tones stop and unload immediately before the next step starts.
 */
export async function playClinicalTone(options: StereoToneOptions): Promise<void> {
  await stopActiveTone();
  const myGen = ++playbackGenerationId;

  if (Platform.OS !== 'web' && isNativeAudioGuardAvailable()) {
    const profile = options.profile ?? 'in_ear_wired';
    const freqKey = ([125, 250, 500, 1000, 2000, 4000, 6000, 8000].includes(options.frequency)
      ? options.frequency
      : 1000) as TestFrequency;
    const amplitude =
      typeof options.amplitudeOverride === 'number'
        ? Math.min(MAX_SAFE_AMPLITUDE, Math.max(0, options.amplitudeOverride))
        : dbHlToAmplitude(options.dbHl, freqKey, profile);

    if (myGen !== playbackGenerationId) return;
    await playStereoToneAsync({
      frequency: options.frequency,
      amplitude,
      ear: options.ear,
      pulses: options.pulses ?? 3,
      pulseMs: options.pulseMs ?? 200,
      gapMs: options.gapMs ?? 120,
      rampMs: options.rampMs ?? 20,
    });
    return;
  }

  const loadPromise = (async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Audio } = require('expo-av') as typeof import('expo-av');

    if (!options.preserveRecording) {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: false,
        playThroughEarpieceAndroid: false,
      });
    }
    if (myGen !== playbackGenerationId) return;

    const profile = options.profile ?? 'in_ear_wired';
    const cacheKey = `${options.ear}_${options.frequency}_${options.dbHl}_${profile}_${options.pulses ?? 3}_${options.pulseMs ?? 200}`;
    const uri = await getToneUri(options, cacheKey);
    if (myGen !== playbackGenerationId) return;

    let createdSound: ManagedSound | null = null;
    const { sound } = (await Audio.Sound.createAsync(
      { uri },
      { shouldPlay: true, volume: 1.0 },
      (status) => {
        if (status.isLoaded && status.didJustFinish && createdSound) {
          liveSounds.delete(createdSound);
          void createdSound.unloadAsync().catch(() => {});
        }
      },
    )) as unknown as { sound: ManagedSound };

    createdSound = sound;
    liveSounds.add(sound);

    if (myGen !== playbackGenerationId) {
      liveSounds.delete(sound);
      await sound.setStatusAsync?.({ shouldPlay: false, volume: 0 }).catch(() => {});
      await sound.unloadAsync().catch(() => {});
    }
  })();

  inFlightLoadPromise = loadPromise;
  try {
    await loadPromise;
  } finally {
    if (inFlightLoadPromise === loadPromise) {
      inFlightLoadPromise = null;
    }
  }
}

/**
 * Plays a clear comfort-level tone for headphone L/R and driver checks (46 dB HL).
 */
export async function playCheckTone(
  frequency: TestFrequency,
  ear: Ear | 'both',
  profile: HeadphoneProfile = 'in_ear_wired',
): Promise<void> {
  await playClinicalTone({
    frequency,
    dbHl: 46,
    ear,
    profile,
    pulses: 2,
    pulseMs: 260,
    gapMs: 120,
  });
}

/**
 * Plays a gentle 36 dB HL calibration tone for manual MAX-volume verification in Expo Go.
 */
export async function playVolumeCalibrationTone(
  profile: HeadphoneProfile = 'in_ear_wired',
): Promise<void> {
  await playClinicalTone({
    frequency: 1000,
    dbHl: 36,
    ear: 'both',
    profile,
    pulses: 2,
    pulseMs: 250,
    gapMs: 120,
  });
}

export async function cleanupToneCache(): Promise<void> {
  await stopActiveTone();
  uriMemoryCache.clear();
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const FileSystem = require('expo-file-system') as typeof import('expo-file-system');
    if (!FileSystem?.cacheDirectory) return;
    const files = await FileSystem.readDirectoryAsync(FileSystem.cacheDirectory);
    await Promise.all(
      files
        .filter((name) => name.startsWith('hc_') && name.endsWith('.wav'))
        .map((name) => FileSystem.deleteAsync(`${FileSystem.cacheDirectory}${name}`, { idempotent: true })),
    );
  } catch {
    /* ignore cache cleanup errors */
  }
}
