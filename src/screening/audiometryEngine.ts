import {
  CLINICAL_TEST_ORDER,
  type Ear,
  type EarThresholds,
  type NoResponseMap,
  type TestFrequency,
} from './types';

export const MIN_DB_HL = 0;
export const MAX_DB_HL = 85;
export const DB_STEP = 5;
export const NO_RESPONSE_DB_HL = 90;
export const SWEEP_INTERVAL_MS = 1150;
export const LEAD_IN_MIN_MS = 900;
export const LEAD_IN_MAX_MS = 1800;

export type EnginePhase =
  | 'ready'
  | 'lead_in'
  | 'sweeping'
  | 'ear_transition'
  | 'completed';

export interface HistoryEntry {
  ear: Ear;
  stepIndex: number;
}

export interface AudiometryEngineState {
  phase: EnginePhase;
  ear: Ear;
  stepIndex: number;
  currentDbHl: number;
  leftThresholds: Partial<Record<TestFrequency, number>>;
  rightThresholds: Partial<Record<TestFrequency, number>>;
  leftNoResponse: NoResponseMap;
  rightNoResponse: NoResponseMap;
  falsePositives: number;
  history: HistoryEntry[];
}

export function createInitialEngineState(): AudiometryEngineState {
  return {
    phase: 'ready',
    ear: 'left',
    stepIndex: 0,
    currentDbHl: MIN_DB_HL,
    leftThresholds: {},
    rightThresholds: {},
    leftNoResponse: {},
    rightNoResponse: {},
    falsePositives: 0,
    history: [],
  };
}

export function getCurrentFrequency(state: AudiometryEngineState): TestFrequency {
  return CLINICAL_TEST_ORDER[state.stepIndex] ?? 1000;
}

export function getLeadInDurationMs(randomFn: () => number = Math.random): number {
  return Math.round(LEAD_IN_MIN_MS + randomFn() * (LEAD_IN_MAX_MS - LEAD_IN_MIN_MS));
}

export function startTest(state: AudiometryEngineState): AudiometryEngineState {
  return {
    ...state,
    phase: 'lead_in',
    ear: 'left',
    stepIndex: 0,
    currentDbHl: MIN_DB_HL,
    leftThresholds: {},
    rightThresholds: {},
    leftNoResponse: {},
    rightNoResponse: {},
    falsePositives: 0,
    history: [],
  };
}

export function beginSweep(state: AudiometryEngineState): AudiometryEngineState {
  if (state.phase !== 'lead_in') return state;
  return {
    ...state,
    phase: 'sweeping',
    currentDbHl: MIN_DB_HL,
  };
}

function commitFrequencyAndAdvance(
  state: AudiometryEngineState,
  dbHl: number,
  noResponse: boolean,
): AudiometryEngineState {
  const hz = getCurrentFrequency(state);
  const nextHistory = [...state.history, { ear: state.ear, stepIndex: state.stepIndex }];

  const leftThresholds =
    state.ear === 'left'
      ? { ...state.leftThresholds, [hz]: dbHl }
      : state.leftThresholds;
  const rightThresholds =
    state.ear === 'right'
      ? { ...state.rightThresholds, [hz]: dbHl }
      : state.rightThresholds;

  const leftNoResponse =
    state.ear === 'left'
      ? { ...state.leftNoResponse, [hz]: noResponse }
      : state.leftNoResponse;
  const rightNoResponse =
    state.ear === 'right'
      ? { ...state.rightNoResponse, [hz]: noResponse }
      : state.rightNoResponse;

  const totalStepsPerEar = CLINICAL_TEST_ORDER.length;

  if (state.stepIndex < totalStepsPerEar - 1) {
    return {
      ...state,
      phase: 'lead_in',
      stepIndex: state.stepIndex + 1,
      currentDbHl: MIN_DB_HL,
      leftThresholds,
      rightThresholds,
      leftNoResponse,
      rightNoResponse,
      history: nextHistory,
    };
  }

  if (state.ear === 'left') {
    return {
      ...state,
      phase: 'ear_transition',
      ear: 'left',
      stepIndex: totalStepsPerEar - 1,
      currentDbHl: MIN_DB_HL,
      leftThresholds,
      rightThresholds,
      leftNoResponse,
      rightNoResponse,
      history: nextHistory,
    };
  }

  return {
    ...state,
    phase: 'completed',
    currentDbHl: MIN_DB_HL,
    leftThresholds,
    rightThresholds,
    leftNoResponse,
    rightNoResponse,
    history: nextHistory,
  };
}

/**
 * Advances to the next +5 dB level during sweep. If MAX_DB_HL (85) has already played
 * with no user tap, records NO_RESPONSE_DB_HL (90) and advances to the next step.
 */
export function advanceSweepLevel(state: AudiometryEngineState): AudiometryEngineState {
  if (state.phase !== 'sweeping') return state;
  const nextDb = state.currentDbHl + DB_STEP;
  if (nextDb > MAX_DB_HL) {
    return commitFrequencyAndAdvance(state, NO_RESPONSE_DB_HL, true);
  }
  return {
    ...state,
    currentDbHl: nextDb,
  };
}

export interface TapOutcome {
  state: AudiometryEngineState;
  status: 'ignored' | 'false_positive' | 'recorded';
  recordedDbHl?: number;
}

/**
 * Handles the user pressing "Press as soon as you hear the sound".
 * - During silent lead-in: increments falsePositives and warns without advancing.
 * - During sweeping: records currentDbHl for the active ear & frequency and advances.
 */
export function recordHeardTap(state: AudiometryEngineState): TapOutcome {
  if (state.phase === 'lead_in') {
    return {
      state: { ...state, falsePositives: state.falsePositives + 1 },
      status: 'false_positive',
    };
  }

  if (state.phase !== 'sweeping') {
    return { state, status: 'ignored' };
  }

  const recordedDbHl = state.currentDbHl;
  return {
    state: commitFrequencyAndAdvance(state, recordedDbHl, false),
    status: 'recorded',
    recordedDbHl,
  };
}

export function continueAfterEarTransition(state: AudiometryEngineState): AudiometryEngineState {
  if (state.phase !== 'ear_transition') return state;
  return {
    ...state,
    phase: 'lead_in',
    ear: 'right',
    stepIndex: 0,
    currentDbHl: MIN_DB_HL,
  };
}

export function canGoBack(state: AudiometryEngineState): boolean {
  return (
    (state.phase === 'lead_in' || state.phase === 'sweeping') &&
    state.stepIndex > 0 &&
    state.history.length > 0
  );
}

/**
 * Restores the previous frequency step in the active ear so the user can redo it.
 */
export function goBackPreviousStep(state: AudiometryEngineState): AudiometryEngineState {
  if (!canGoBack(state)) return state;
  const last = state.history[state.history.length - 1];
  if (!last || last.ear !== state.ear) return state;

  const prevHz = CLINICAL_TEST_ORDER[last.stepIndex];
  const leftThresholds = { ...state.leftThresholds };
  const rightThresholds = { ...state.rightThresholds };
  const leftNoResponse = { ...state.leftNoResponse };
  const rightNoResponse = { ...state.rightNoResponse };

  if (last.ear === 'left') {
    delete leftThresholds[prevHz];
    delete leftNoResponse[prevHz];
  } else {
    delete rightThresholds[prevHz];
    delete rightNoResponse[prevHz];
  }

  return {
    ...state,
    phase: 'lead_in',
    ear: last.ear,
    stepIndex: last.stepIndex,
    currentDbHl: MIN_DB_HL,
    leftThresholds,
    rightThresholds,
    leftNoResponse,
    rightNoResponse,
    history: state.history.slice(0, -1),
  };
}

export function finalizeThresholds(
  partial: Partial<Record<TestFrequency, number>>,
): EarThresholds {
  return {
    125: partial[125] ?? 20,
    250: partial[250] ?? 20,
    500: partial[500] ?? 20,
    1000: partial[1000] ?? 20,
    2000: partial[2000] ?? 20,
    4000: partial[4000] ?? 20,
    6000: partial[6000] ?? 20,
    8000: partial[8000] ?? 20,
  };
}
