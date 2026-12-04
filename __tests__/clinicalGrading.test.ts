import {
  classifyEarGrade,
  classifyWho2021Grade,
  computePta4,
  computeReliability,
  detectAsymmetry,
  detectHighFreqDrop,
  evaluateAudiometryLocally,
  evaluateEarResult,
  formatClinicalShareReport,
  getWhoGradeLabel,
  resolveEarEvaluations,
} from '@/screening/clinicalGrading';
import type { EarThresholds } from '@/screening/types';

const NORMAL_EARS: EarThresholds = {
  125: 10,
  250: 10,
  500: 10,
  1000: 15,
  2000: 15,
  4000: 15,
  6000: 15,
  8000: 15,
};

function flatEars(db: number): EarThresholds {
  return {
    125: db,
    250: db,
    500: db,
    1000: db,
    2000: db,
    4000: db,
    6000: db,
    8000: db,
  };
}

describe('clinicalGrading', () => {
  it('computes 4-frequency PTA from 500, 1000, 2000, and 4000 Hz divided by 4', () => {
    expect(computePta4(NORMAL_EARS)).toBe(13.8);

    // 125, 250, 6000, 8000 Hz must not affect the 4-frequency PTA average
    const nonFlatPass: EarThresholds = {
      125: 80,
      250: 75,
      500: 10,
      1000: 20,
      2000: 30,
      4000: 40,
      6000: 85,
      8000: 85,
    };
    expect(computePta4(nonFlatPass)).toBe(25);

    const nonFlatMild: EarThresholds = {
      125: 5,
      250: 5,
      500: 20,
      1000: 30,
      2000: 45,
      4000: 55,
      6000: 10,
      8000: 10,
    };
    expect(computePta4(nonFlatMild)).toBe(37.5);
  });

  it('classifies each ear independently across all clinical PTA ranges and pass/refer boundaries', () => {
    // Normal (-10 to 25 dB) -> pass
    expect(classifyEarGrade(-10)).toBe('normal');
    expect(evaluateEarResult(-10)).toBe('pass');
    expect(classifyEarGrade(0)).toBe('normal');
    expect(evaluateEarResult(0)).toBe('pass');
    expect(classifyEarGrade(25)).toBe('normal');
    expect(evaluateEarResult(25)).toBe('pass');

    // Mild (26 to 40 dB) -> refer
    expect(classifyEarGrade(25.1)).toBe('mild');
    expect(evaluateEarResult(25.1)).toBe('refer');
    expect(classifyEarGrade(26)).toBe('mild');
    expect(evaluateEarResult(26)).toBe('refer');
    expect(classifyEarGrade(40)).toBe('mild');
    expect(evaluateEarResult(40)).toBe('refer');

    // Moderate (41 to 55 dB) -> refer
    expect(classifyEarGrade(40.5)).toBe('moderate');
    expect(evaluateEarResult(40.5)).toBe('refer');
    expect(classifyEarGrade(41)).toBe('moderate');
    expect(classifyEarGrade(55)).toBe('moderate');
    expect(evaluateEarResult(55)).toBe('refer');

    // Moderately severe (56 to 70 dB) -> refer
    expect(classifyEarGrade(56)).toBe('moderately_severe');
    expect(classifyEarGrade(70)).toBe('moderately_severe');
    expect(evaluateEarResult(70)).toBe('refer');

    // Severe (71 to 90 dB) -> refer
    expect(classifyEarGrade(71)).toBe('severe');
    expect(classifyEarGrade(89.9)).toBe('severe');
    expect(evaluateEarResult(89.9)).toBe('refer');

    // Profound (90+ dB) -> refer
    expect(classifyEarGrade(90)).toBe('profound');
    expect(classifyEarGrade(95)).toBe('profound');
    expect(evaluateEarResult(90)).toBe('refer');

    // Red flags force refer even with normal thresholds
    expect(evaluateEarResult(15, true)).toBe('refer');

    // Legacy combined classifier remains compatible
    expect(classifyWho2021Grade(-10, -10)).toBe('normal');
    expect(classifyWho2021Grade(12, 45)).toBe('unilateral');
    expect(classifyWho2021Grade(25, 40)).toBe('normal');
  });

  it('returns calibrated English and Swahili grade labels including legacy complete fallback', () => {
    expect(getWhoGradeLabel('normal', 'en')).toBe('Normal Hearing (-10 to 25 dB)');
    expect(getWhoGradeLabel('normal', 'sw')).toBe('Usikivu wa Kawaida (-10 hadi 25 dB)');
    expect(getWhoGradeLabel('mild', 'en')).toBe('Mild Hearing Loss (26–40 dB)');
    expect(getWhoGradeLabel('moderate', 'en')).toBe('Moderate Hearing Loss (41–55 dB)');
    expect(getWhoGradeLabel('moderately_severe', 'en')).toBe('Moderately Severe Hearing Loss (56–70 dB)');
    expect(getWhoGradeLabel('severe', 'en')).toBe('Severe Hearing Loss (71–90 dB)');
    expect(getWhoGradeLabel('profound', 'en')).toBe('Profound Hearing Loss (90+ dB)');
    expect(getWhoGradeLabel('profound', 'sw')).toBe('Upungufu Mkubwa Sana (90+ dB)');
    expect(getWhoGradeLabel('complete', 'en')).toBe('Profound Hearing Loss (90+ dB)');
  });

  it('detects ear asymmetry, high-frequency noise notch, and reliability', () => {
    const rightNotch: EarThresholds = { ...NORMAL_EARS, 4000: 45, 6000: 50 };
    expect(detectAsymmetry(NORMAL_EARS, rightNotch, 13.8, 21.3)).toBe(true);
    expect(detectHighFreqDrop(NORMAL_EARS, rightNotch)).toBe(true);

    expect(computeReliability(0, 'quiet')).toBe('high');
    expect(computeReliability(2, 'quiet')).toBe('moderate');
    expect(computeReliability(0, 'moderate')).toBe('moderate');
    expect(computeReliability(5, 'quiet')).toBe('low');
  });

  it('evaluates Right and Left ears separately for mixed PASS/REFER outcomes and share reports', () => {
    // Right Ear PASS (PTA 20 dB) + Left Ear REFER Moderate (PTA 47.5 dB)
    const mixedRightPass = evaluateAudiometryLocally(
      {
        rightThresholds: { 125: 15, 250: 15, 500: 15, 1000: 20, 2000: 20, 4000: 25, 6000: 25, 8000: 25 },
        leftThresholds: { 125: 40, 250: 40, 500: 40, 1000: 45, 2000: 50, 4000: 55, 6000: 55, 8000: 60 },
        ambientNoiseDb: 34,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'in_ear_wired',
        falsePositives: 0,
        profile: { name: 'Asha', age: 34, relation: 'self' },
      },
      'en',
    );
    expect(mixedRightPass.audiometry.rightPta4).toBe(20);
    expect(mixedRightPass.audiometry.rightGrade).toBe('normal');
    expect(mixedRightPass.audiometry.rightResult).toBe('pass');
    expect(mixedRightPass.audiometry.leftPta4).toBe(47.5);
    expect(mixedRightPass.audiometry.leftGrade).toBe('moderate');
    expect(mixedRightPass.audiometry.leftResult).toBe('refer');
    expect(mixedRightPass.recommendations[0]).toContain('Right Ear: PASS');
    expect(mixedRightPass.recommendations[1]).toContain('Left Ear: REFER');

    const shareEn = formatClinicalShareReport(mixedRightPass, 'en');
    expect(shareEn).toContain('Right Ear: PASS · PTA4 20 dB HL · Normal Hearing (-10 to 25 dB)');
    expect(shareEn).toContain('Left Ear: REFER · PTA4 47.5 dB HL · Moderate Hearing Loss (41–55 dB)');

    // Right Ear REFER Mild (PTA 30 dB) + Left Ear PASS (PTA 15 dB) in Swahili
    const mixedLeftPass = evaluateAudiometryLocally(
      {
        rightThresholds: flatEars(30),
        leftThresholds: flatEars(15),
        ambientNoiseDb: 32,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'in_ear_wired',
        falsePositives: 0,
        profile: { name: 'Bakari', age: 40, relation: 'self' },
      },
      'sw',
    );
    expect(mixedLeftPass.audiometry.rightResult).toBe('refer');
    expect(mixedLeftPass.audiometry.rightGrade).toBe('mild');
    expect(mixedLeftPass.audiometry.leftResult).toBe('pass');
    expect(mixedLeftPass.audiometry.leftGrade).toBe('normal');
    expect(mixedLeftPass.recommendations[0]).toContain('Sikio la Kulia: RUFAA');
    expect(mixedLeftPass.recommendations[1]).toContain('Sikio la Kushoto: FAULU');

    const shareSw = formatClinicalShareReport(mixedLeftPass, 'sw');
    expect(shareSw).toContain('Sikio la Kulia: RUFAA (REFER) · PTA4 30 dB HL');
    expect(shareSw).toContain('Sikio la Kushoto: FAULU (PASS) · PTA4 15 dB HL');
  });

  it('resolves separate per-ear grades and outcomes for legacy records lacking explicit ear fields', () => {
    const legacy = resolveEarEvaluations({
      leftThresholds: flatEars(15),
      rightThresholds: flatEars(60),
      leftPta4: 15,
      rightPta4: 60,
    });
    expect(legacy.leftPta4).toBe(15);
    expect(legacy.leftGrade).toBe('normal');
    expect(legacy.leftResult).toBe('pass');
    expect(legacy.rightPta4).toBe(60);
    expect(legacy.rightGrade).toBe('moderately_severe');
    expect(legacy.rightResult).toBe('refer');
  });

  it('evaluates calibrated PASS/REFER outcomes, severities, and doctor share report', () => {
    const pass25 = evaluateAudiometryLocally(
      {
        leftThresholds: flatEars(25),
        rightThresholds: flatEars(25),
        ambientNoiseDb: 34,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'in_ear_wired',
        falsePositives: 0,
        profile: { name: 'Amina', age: 29, relation: 'self' },
      },
      'en',
    );
    expect(pass25.result).toBe('pass');
    expect(pass25.severity).toBe('low_risk');
    expect(pass25.audiometry.leftResult).toBe('pass');
    expect(pass25.audiometry.rightResult).toBe('pass');
    expect(pass25.audiometry.whoGrade).toBe('normal');

    const mild40 = evaluateAudiometryLocally(
      {
        leftThresholds: flatEars(40),
        rightThresholds: flatEars(40),
        ambientNoiseDb: 34,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'in_ear_wired',
        falsePositives: 0,
        profile: { name: 'Neema', age: 30, relation: 'self' },
      },
      'en',
    );
    expect(mild40.result).toBe('refer');
    expect(mild40.severity).toBe('mild_moderate');
    expect(mild40.audiometry.leftGrade).toBe('mild');
    expect(mild40.audiometry.rightGrade).toBe('mild');
    expect(mild40.audiometry.leftResult).toBe('refer');
    expect(mild40.audiometry.rightResult).toBe('refer');

    const moderate45: EarThresholds = { ...NORMAL_EARS, 500: 40, 1000: 45, 2000: 45, 4000: 50 };
    const referModerate = evaluateAudiometryLocally(
      {
        leftThresholds: moderate45,
        rightThresholds: moderate45,
        ambientNoiseDb: 36,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'bluetooth_earbuds',
        falsePositives: 1,
        profile: { name: 'Juma', age: 54, relation: 'family' },
      },
      'sw',
    );
    expect(referModerate.result).toBe('refer');
    expect(referModerate.severity).toBe('significant');
    expect(referModerate.audiometry.leftGrade).toBe('moderate');
    expect(referModerate.audiometry.rightGrade).toBe('moderate');
    expect(referModerate.canBookDirectly).toBe(true);

    const shareText = formatClinicalShareReport(referModerate, 'sw');
    expect(shareText).toContain('Juma');
    expect(shareText).toContain('Sikio la Kulia: RUFAA (REFER)');
    expect(shareText).toContain('Sikio la Kushoto: RUFAA (REFER)');
    expect(shareText).toContain('4000 Hz');

    const profound90 = evaluateAudiometryLocally(
      {
        leftThresholds: flatEars(90),
        rightThresholds: flatEars(90),
        ambientNoiseDb: 34,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'in_ear_wired',
        falsePositives: 0,
        profile: { name: 'Baraka', age: 65, relation: 'self' },
      },
      'en',
    );
    expect(profound90.result).toBe('refer');
    expect(profound90.severity).toBe('significant');
    expect(profound90.audiometry.leftGrade).toBe('profound');
    expect(profound90.audiometry.rightGrade).toBe('profound');
  });
});
