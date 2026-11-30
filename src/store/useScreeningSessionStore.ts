import { create } from 'zustand';
import type {
  EarThresholds,
  HeadphoneProfile,
  NoiseZone,
  NoResponseMap,
  ScreeningProfileInfo,
} from '@/screening/types';

interface ScreeningSessionState {
  redFlags: string[];
  headphoneProfile: HeadphoneProfile;
  headphoneVerified: boolean;
  driverCheckPassed: boolean;
  volumeVerified: boolean;
  ambientNoiseDb: number;
  ambientNoiseZone: NoiseZone;
  leftThresholds: Partial<EarThresholds>;
  rightThresholds: Partial<EarThresholds>;
  leftNoResponse: NoResponseMap;
  rightNoResponse: NoResponseMap;
  falsePositives: number;
  profile: ScreeningProfileInfo;

  setRedFlags: (flags: string[]) => void;
  setHeadphoneProfile: (profile: HeadphoneProfile) => void;
  setHeadphoneVerified: (verified: boolean) => void;
  setDriverCheckPassed: (passed: boolean) => void;
  setVolumeVerified: (verified: boolean) => void;
  setAmbientNoise: (db: number, zone: NoiseZone) => void;
  setTestOutcomes: (payload: {
    leftThresholds: Partial<EarThresholds>;
    rightThresholds: Partial<EarThresholds>;
    leftNoResponse: NoResponseMap;
    rightNoResponse: NoResponseMap;
    falsePositives: number;
  }) => void;
  setProfile: (profile: ScreeningProfileInfo) => void;
  reset: () => void;
}

const initialState = {
  redFlags: [] as string[],
  headphoneProfile: 'in_ear_wired' as HeadphoneProfile,
  headphoneVerified: false,
  driverCheckPassed: false,
  volumeVerified: false,
  ambientNoiseDb: 34,
  ambientNoiseZone: 'quiet' as NoiseZone,
  leftThresholds: {} as Partial<EarThresholds>,
  rightThresholds: {} as Partial<EarThresholds>,
  leftNoResponse: {} as NoResponseMap,
  rightNoResponse: {} as NoResponseMap,
  falsePositives: 0,
  profile: {
    name: '',
    age: null as number | null,
    relation: 'self' as const,
  },
};

export const useScreeningSessionStore = create<ScreeningSessionState>((set) => ({
  ...initialState,
  setRedFlags: (redFlags) => set({ redFlags }),
  setHeadphoneProfile: (headphoneProfile) => set({ headphoneProfile }),
  setHeadphoneVerified: (headphoneVerified) => set({ headphoneVerified }),
  setDriverCheckPassed: (driverCheckPassed) => set({ driverCheckPassed }),
  setVolumeVerified: (volumeVerified) => set({ volumeVerified }),
  setAmbientNoise: (ambientNoiseDb, ambientNoiseZone) =>
    set({ ambientNoiseDb, ambientNoiseZone }),
  setTestOutcomes: (payload) => set(payload),
  setProfile: (profile) => set({ profile }),
  reset: () => set({ ...initialState, profile: { ...initialState.profile } }),
}));
