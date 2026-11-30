import {
  advanceSweepLevel,
  beginSweep,
  canGoBack,
  continueAfterEarTransition,
  createInitialEngineState,
  getCurrentFrequency,
  goBackPreviousStep,
  MAX_DB_HL,
  NO_RESPONSE_DB_HL,
  recordHeardTap,
  startTest,
} from '@/screening/audiometryEngine';
import { CLINICAL_TEST_ORDER } from '@/screening/types';

describe('audiometryEngine', () => {
  it('starts at Left ear 1000 Hz and advances through 8 steps on tap', () => {
    let state = startTest(createInitialEngineState());
    expect(state.ear).toBe('left');
    expect(state.stepIndex).toBe(0);
    expect(getCurrentFrequency(state)).toBe(1000);
    expect(CLINICAL_TEST_ORDER[0]).toBe(1000);

    state = beginSweep(state);
    expect(state.phase).toBe('sweeping');
    expect(state.currentDbHl).toBe(0);

    // Step up +5 dB twice -> 10 dB HL
    state = advanceSweepLevel(state);
    state = advanceSweepLevel(state);
    expect(state.currentDbHl).toBe(10);

    const outcome = recordHeardTap(state);
    expect(outcome.status).toBe('recorded');
    expect(outcome.recordedDbHl).toBe(10);
    expect(outcome.state.leftThresholds[1000]).toBe(10);
    expect(outcome.state.stepIndex).toBe(1);
    expect(outcome.state.phase).toBe('lead_in');
  });

  it('tracks premature taps during silent lead-in as false positives without advancing', () => {
    const state = startTest(createInitialEngineState());
    expect(state.phase).toBe('lead_in');

    const outcome = recordHeardTap(state);
    expect(outcome.status).toBe('false_positive');
    expect(outcome.state.falsePositives).toBe(1);
    expect(outcome.state.stepIndex).toBe(0);
    expect(outcome.state.phase).toBe('lead_in');
  });

  it('supports stepping back to redo the previous frequency', () => {
    let state = startTest(createInitialEngineState());
    state = beginSweep(state);
    state = advanceSweepLevel(state); // 5 dB
    state = recordHeardTap(state).state;

    expect(state.stepIndex).toBe(1);
    expect(canGoBack(state)).toBe(true);

    state = goBackPreviousStep(state);
    expect(state.stepIndex).toBe(0);
    expect(state.leftThresholds[1000]).toBeUndefined();
    expect(state.phase).toBe('lead_in');
  });

  it('records NO_RESPONSE_DB_HL (90) if sweep passes MAX_DB_HL and transitions Left -> Right -> completed', () => {
    let state = startTest(createInitialEngineState());

    for (let step = 0; step < 8; step++) {
      state = beginSweep(state);
      // 0..85 dB is 18 levels (17 advances to reach 85, 18th overflows MAX_DB_HL)
      for (let level = 0; level <= MAX_DB_HL; level += 5) {
        state = advanceSweepLevel(state);
      }
    }

    expect(state.phase).toBe('ear_transition');
    expect(state.leftThresholds[1000]).toBe(NO_RESPONSE_DB_HL);
    expect(state.leftNoResponse[1000]).toBe(true);

    state = continueAfterEarTransition(state);
    expect(state.ear).toBe('right');
    expect(state.stepIndex).toBe(0);

    for (let step = 0; step < 8; step++) {
      state = beginSweep(state);
      state = advanceSweepLevel(state); // 5 dB
      state = advanceSweepLevel(state); // 10 dB
      state = recordHeardTap(state).state;
    }

    expect(state.phase).toBe('completed');
    expect(state.rightThresholds[1000]).toBe(10);
    expect(state.rightThresholds[125]).toBe(10);
  });
});
