export type Ear = 'left' | 'right';

export type TestFrequency = 125 | 250 | 500 | 1000 | 2000 | 4000 | 6000 | 8000;

/**
 * Clinical testing order starts at 1000 Hz (most familiar and stable pitch),
 * progresses upward through high frequencies, then covers low frequencies.
 */
export const CLINICAL_TEST_ORDER: readonly TestFrequency[] = [
  1000, 2000, 4000, 6000, 8000, 500, 250, 125,
] as const;

/** Standard left-to-right audiogram plotting frequencies (Hz). */
export const AUDIOGRAM_FREQUENCIES: readonly TestFrequency[] = [
  125, 250, 500, 1000, 2000, 4000, 6000, 8000,
] as const;

/** WHO 2021 4-frequency pure-tone average frequencies (Hz). */
export const PTA4_FREQUENCIES: readonly TestFrequency[] = [
  500, 1000, 2000, 4000,
] as const;

/** WHO 2021 pure-tone screening frequencies (Hz). */
export const WHO_SCREENING_FREQUENCIES: readonly TestFrequency[] = [
  1000, 2000, 4000,
] as const;

export type HeadphoneProfile = 'in_ear_wired' | 'bluetooth_earbuds' | 'over_ear';

export type NoiseZone = 'quiet' | 'moderate' | 'noisy';

export type ProfileRelation = 'self' | 'family' | 'child';

export type EarHearingGrade =
  | 'normal'
  | 'mild'
  | 'moderate'
  | 'moderately_severe'
  | 'severe'
  | 'profound';

export type EarScreeningOutcome = 'pass' | 'refer';

export type WhoGrade =
  | EarHearingGrade
  | 'unilateral'
  | 'complete';

export type ReliabilityLevel = 'high' | 'moderate' | 'low';

export type EarThresholds = Record<TestFrequency, number>;

export type NoResponseMap = Partial<Record<TestFrequency, boolean>>;

export interface ScreeningProfileInfo {
  name: string;
  age: number | null;
  relation: ProfileRelation;
}

export interface AudiometryData {
  frequencies: TestFrequency[];
  leftThresholds: EarThresholds;
  rightThresholds: EarThresholds;
  leftNoResponse: NoResponseMap;
  rightNoResponse: NoResponseMap;
  leftPta4: number;
  rightPta4: number;
  leftGrade?: EarHearingGrade;
  rightGrade?: EarHearingGrade;
  leftResult?: EarScreeningOutcome;
  rightResult?: EarScreeningOutcome;
  betterEarPta4: number;
  worseEarPta4: number;
  whoGrade: WhoGrade;
  asymmetryDetected: boolean;
  highFreqDropDetected: boolean;
  ambientNoiseDb: number;
  ambientNoiseZone: NoiseZone;
  headphoneProfile: HeadphoneProfile;
  reliability: ReliabilityLevel;
  falsePositives: number;
  totalSteps: number;
  featureTier: 'free' | 'pro';
}

export interface AudiometryEvaluationInput {
  leftThresholds: EarThresholds;
  rightThresholds: EarThresholds;
  leftNoResponse?: NoResponseMap;
  rightNoResponse?: NoResponseMap;
  redFlags?: string[];
  ambientNoiseDb: number;
  ambientNoiseZone: NoiseZone;
  headphoneProfile: HeadphoneProfile;
  falsePositives: number;
  profile: ScreeningProfileInfo;
}

export interface AudiometryEvaluationResult {
  id: string;
  testType: 'audiometry';
  result: 'pass' | 'refer';
  severity: 'low_risk' | 'mild_moderate' | 'significant';
  hasRedFlags: boolean;
  totalScore: number;
  maxScore: number;
  profile: ScreeningProfileInfo;
  audiometry: AudiometryData;
  recommendations: string[];
  disclaimer: string;
  completedAt: string;
  canBookDirectly: boolean;
}
