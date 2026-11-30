import { useCallback, useEffect, useState } from 'react';
import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

export type AudioRouteType = 'wired' | 'bluetooth' | 'speaker' | 'unknown';

export interface HardwareAudioState {
  isHeadphoneConnected: boolean | null;
  routeType: AudioRouteType;
  volumeLevel: number | null;
  supportsNativeHeadphoneDetect: boolean;
  supportsNativeVolume: boolean;
}

const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.appOwnership === 'expo';

const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';

function getHeadphoneNativeModule(): Record<string, any> | null {
  if (Platform.OS === 'web' || isExpoGo || isTestEnv) return null;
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
  if (Platform.OS === 'web' || isExpoGo || isTestEnv) return null;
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
 * Hybrid hardware adapter:
 * - Probes NativeModules directly (never calling require() on unlinked JS wrappers)
 *   so Metro/Expo Go never crashes with unknown-module or linking errors.
 * - In Dev Client / EAS Preview / Production builds where VolumeManager or headphone
 *   detection is linked natively, reads live route & physical media volume (0..1).
 */
export function useAudioHardware() {
  const hpMod = getHeadphoneNativeModule();
  const volMod = getVolumeNativeModule();

  const [state, setState] = useState<HardwareAudioState>({
    isHeadphoneConnected: hpMod ? false : null,
    routeType: 'unknown',
    volumeLevel: null,
    supportsNativeHeadphoneDetect: Boolean(hpMod),
    supportsNativeVolume: Boolean(volMod),
  });

  const refresh = useCallback(async () => {
    let isHeadphoneConnected: boolean | null = hpMod ? false : null;
    let routeType: AudioRouteType = 'unknown';
    let volumeLevel: number | null = null;

    if (hpMod) {
      try {
        const res = hpMod.isAudioDeviceConnected
          ? await hpMod.isAudioDeviceConnected()
          : hpMod.getAudioDeviceStatus
            ? await hpMod.getAudioDeviceStatus()
            : null;
        if (res && typeof res === 'object') {
          const bt = Boolean(res.bluetooth || res.isBluetooth);
          const wired = Boolean(res.audioJack || res.wired || res.isWired);
          const connected = Boolean(res.connected ?? (bt || wired));
          isHeadphoneConnected = connected;
          routeType = bt ? 'bluetooth' : wired ? 'wired' : connected ? 'wired' : 'speaker';
        }
      } catch {
        /* ignore native probe error */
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
      volumeLevel,
      supportsNativeHeadphoneDetect: Boolean(hpMod),
      supportsNativeVolume: Boolean(volMod),
    });
  }, [hpMod, volMod]);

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

    if (hpMod) {
      try {
        const emitter = new NativeEventEmitter(hpMod as any);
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
  }, [hpMod, volMod, refresh]);

  return {
    ...state,
    refresh,
    setMaxVolume,
  };
}
