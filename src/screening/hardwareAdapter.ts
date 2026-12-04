import { useCallback, useEffect, useState } from 'react';
import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import {
  addAudioRouteListener,
  getAudioRouteAsync,
  isNativeAudioGuardAvailable,
  type AudioRouteSnapshot,
} from '../../modules/hearcare-audio-guard';

export type AudioRouteType = 'wired' | 'bluetooth' | 'speaker' | 'unknown';

export interface HardwareAudioState {
  isHeadphoneConnected: boolean | null;
  routeType: AudioRouteType;
  deviceName: string | null;
  volumeLevel: number | null;
  supportsNativeHeadphoneDetect: boolean;
  supportsNativeVolume: boolean;
}

const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';

export function classifyAudioRouteSnapshot(
  snapshot: AudioRouteSnapshot | null | undefined,
): {
  isHeadphoneConnected: boolean;
  routeType: AudioRouteType;
  deviceName: string | null;
} {
  if (!snapshot) {
    return { isHeadphoneConnected: false, routeType: 'unknown', deviceName: null };
  }
  const routeType: AudioRouteType =
    snapshot.routeType === 'bluetooth'
      ? 'bluetooth'
      : snapshot.routeType === 'wired'
        ? 'wired'
        : 'speaker';
  return {
    isHeadphoneConnected: Boolean(snapshot.connected && (routeType === 'bluetooth' || routeType === 'wired')),
    routeType,
    deviceName: snapshot.deviceName ?? null,
  };
}

export function createRandomizedLrSequence(
  randomFn: () => number = Math.random,
): ['left' | 'right', 'left' | 'right'] {
  return randomFn() < 0.5 ? ['left', 'right'] : ['right', 'left'];
}

function getLegacyHeadphoneModule(): Record<string, any> | null {
  if (Platform.OS === 'web' || isTestEnv) return null;
  try {
    return (
      NativeModules?.RNHeadphoneDetection ||
      NativeModules?.HeadphoneDetect ||
      NativeModules?.RNHeadphoneDetectV2 ||
      null
    );
  } catch {
    return null;
  }
}

function getVolumeNativeModule(): {
  getVolume?: () => Promise<unknown>;
  setVolume?: (
    val: number,
    cfg?: { playSound?: boolean; type?: string; showUI?: boolean },
  ) => Promise<unknown>;
  addListener?: (eventName: string) => void;
  removeListeners?: (count: number) => void;
} | null {
  if (Platform.OS === 'web' || isTestEnv) return null;
  try {
    const mod = NativeModules?.VolumeManager;
    return mod && typeof mod.getVolume === 'function' ? mod : null;
  } catch {
    return null;
  }
}

function extractNumericVolume(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(1, raw));
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const candidate = obj.music ?? obj.volume ?? obj.system;
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return Math.max(0, Math.min(1, candidate));
    }
  }
  return null;
}

/**
 * Hardware audio route & media volume adapter for Dev Client / Preview APK / Production builds.
 * Uses the native HearCareAudioGuard module for real-time wired & Bluetooth headphone detection,
 * and VolumeManager for hardware media volume monitoring.
 */
export function useAudioHardware() {
  const hasAudioGuard = Platform.OS !== 'web' && !isTestEnv && isNativeAudioGuardAvailable();
  const legacyHpMod = hasAudioGuard ? null : getLegacyHeadphoneModule();
  const volMod = getVolumeNativeModule();
  const supportsDetect = hasAudioGuard || Boolean(legacyHpMod);

  const [state, setState] = useState<HardwareAudioState>({
    isHeadphoneConnected: supportsDetect ? false : null,
    routeType: 'unknown',
    deviceName: null,
    volumeLevel: null,
    supportsNativeHeadphoneDetect: supportsDetect,
    supportsNativeVolume: Boolean(volMod),
  });

  const refresh = useCallback(async () => {
    let isHeadphoneConnected: boolean | null = supportsDetect ? false : null;
    let routeType: AudioRouteType = 'unknown';
    let deviceName: string | null = null;
    let volumeLevel: number | null = null;

    if (hasAudioGuard) {
      try {
        const snap = await getAudioRouteAsync();
        const classified = classifyAudioRouteSnapshot(snap);
        isHeadphoneConnected = classified.isHeadphoneConnected;
        routeType = classified.routeType;
        deviceName = classified.deviceName;
      } catch {
        /* ignore native route probe error */
      }
    } else if (legacyHpMod) {
      try {
        const res = legacyHpMod.isAudioDeviceConnected
          ? await legacyHpMod.isAudioDeviceConnected()
          : legacyHpMod.getAudioDeviceStatus
            ? await legacyHpMod.getAudioDeviceStatus()
            : null;
        if (res && typeof res === 'object') {
          const bt = Boolean(res.bluetooth || res.isBluetooth);
          const wired = Boolean(res.audioJack || res.wired || res.isWired);
          const connected = Boolean(res.connected ?? (bt || wired));
          isHeadphoneConnected = connected;
          routeType = bt ? 'bluetooth' : wired ? 'wired' : connected ? 'wired' : 'speaker';
        }
      } catch {
        /* ignore legacy probe error */
      }
    }

    if (volMod?.getVolume) {
      try {
        const vol = await volMod.getVolume();
        volumeLevel = extractNumericVolume(vol);
      } catch {
        /* ignore native volume read error */
      }
    }

    setState({
      isHeadphoneConnected,
      routeType,
      deviceName,
      volumeLevel,
      supportsNativeHeadphoneDetect: supportsDetect,
      supportsNativeVolume: Boolean(volMod),
    });
  }, [hasAudioGuard, legacyHpMod, supportsDetect, volMod]);

  const setMaxVolume = useCallback(async (): Promise<boolean> => {
    if (!volMod?.setVolume) return false;
    try {
      await volMod.setVolume(1.0, { playSound: false, type: 'music', showUI: true });
      setState((prev) => ({ ...prev, volumeLevel: 1.0 }));
      return true;
    } catch {
      return false;
    }
  }, [volMod]);

  useEffect(() => {
    void refresh();

    const subs: Array<{ remove: () => void }> = [];

    if (hasAudioGuard) {
      const sub = addAudioRouteListener((snapshot) => {
        const classified = classifyAudioRouteSnapshot(snapshot);
        setState((prev) => ({
          ...prev,
          isHeadphoneConnected: classified.isHeadphoneConnected,
          routeType: classified.routeType,
          deviceName: classified.deviceName,
        }));
      });
      if (sub) subs.push(sub);
    } else if (legacyHpMod) {
      try {
        const emitter = new NativeEventEmitter(legacyHpMod as any);
        subs.push(
          emitter.addListener('onAudioDeviceChanged', () => {
            void refresh();
          }),
        );
      } catch {
        /* ignore emitter setup failure */
      }
    }

    if (volMod) {
      try {
        const emitter = new NativeEventEmitter(volMod as any);
        subs.push(
          emitter.addListener('RNVMEventVolume', (payload: unknown) => {
            const numeric = extractNumericVolume(payload);
            if (numeric !== null) {
              setState((prev) => ({ ...prev, volumeLevel: numeric }));
            }
          }),
        );
      } catch {
        /* ignore volume listener setup failure */
      }
    }

    return () => {
      subs.forEach((s) => s.remove());
    };
  }, [hasAudioGuard, legacyHpMod, volMod, refresh]);

  return {
    ...state,
    refresh,
    setMaxVolume,
  };
}
