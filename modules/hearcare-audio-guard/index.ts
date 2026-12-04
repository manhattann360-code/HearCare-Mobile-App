import { Platform } from 'react-native';
import {
  EventEmitter,
  requireOptionalNativeModule,
  type EventSubscription,
} from 'expo-modules-core';

export interface AudioRouteSnapshot {
  connected: boolean;
  routeType: 'bluetooth' | 'wired' | 'speaker';
  deviceName: string | null;
}

export interface NoiseSampleEvent {
  dbfs: number;
  rms: number;
  inputType: string;
}

export interface NativeStereoToneParams {
  frequency: number;
  amplitude: number;
  ear: 'left' | 'right' | 'both';
  pulses?: number;
  pulseMs?: number;
  gapMs?: number;
  rampMs?: number;
}

type HearCareAudioGuardEvents = {
  onAudioRouteChange: (event: AudioRouteSnapshot) => void;
  onNoiseSample: (event: NoiseSampleEvent) => void;
};

type NativeGuardModule = {
  addListener?: <K extends keyof HearCareAudioGuardEvents>(
    eventName: K,
    listener: HearCareAudioGuardEvents[K],
  ) => EventSubscription;
  getAudioRouteAsync: () => Promise<AudioRouteSnapshot>;
  startNoiseMeterAsync: () => Promise<void>;
  stopNoiseMeterAsync: () => Promise<void>;
  playStereoToneAsync: (params: NativeStereoToneParams) => Promise<void>;
  stopToneAsync: () => Promise<void>;
};

const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';

function getNativeGuard(): NativeGuardModule | null {
  if (Platform.OS === 'web' || isTestEnv) return null;
  try {
    return requireOptionalNativeModule<NativeGuardModule>('HearCareAudioGuard');
  } catch {
    return null;
  }
}

export function isNativeAudioGuardAvailable(): boolean {
  return Boolean(getNativeGuard());
}

export async function getAudioRouteAsync(): Promise<AudioRouteSnapshot | null> {
  const mod = getNativeGuard();
  if (!mod) return null;
  return mod.getAudioRouteAsync();
}

export async function startNoiseMeterAsync(): Promise<void> {
  const mod = getNativeGuard();
  if (!mod) throw new Error('HearCareAudioGuard native module unavailable');
  await mod.startNoiseMeterAsync();
}

export async function stopNoiseMeterAsync(): Promise<void> {
  const mod = getNativeGuard();
  if (!mod) return;
  await mod.stopNoiseMeterAsync();
}

export async function playStereoToneAsync(params: NativeStereoToneParams): Promise<void> {
  const mod = getNativeGuard();
  if (!mod) throw new Error('HearCareAudioGuard native module unavailable');
  await mod.playStereoToneAsync(params);
}

export async function stopToneAsync(): Promise<void> {
  const mod = getNativeGuard();
  if (!mod) return;
  await mod.stopToneAsync();
}

function subscribe<K extends keyof HearCareAudioGuardEvents>(
  eventName: K,
  listener: HearCareAudioGuardEvents[K],
): EventSubscription | null {
  const mod = getNativeGuard();
  if (!mod) return null;
  if (typeof mod.addListener === 'function') {
    return mod.addListener(eventName, listener);
  }
  const emitter = new EventEmitter<HearCareAudioGuardEvents>(mod as any);
  return emitter.addListener(eventName, listener);
}

export function addAudioRouteListener(
  listener: (event: AudioRouteSnapshot) => void,
): EventSubscription | null {
  return subscribe('onAudioRouteChange', listener);
}

export function addNoiseSampleListener(
  listener: (event: NoiseSampleEvent) => void,
): EventSubscription | null {
  return subscribe('onNoiseSample', listener);
}
