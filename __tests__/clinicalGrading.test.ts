import {
  classifyWho2021Grade,
  computePta4,
  computeReliability,
  detectAsymmetry,
  detectHighFreqDrop,
  evaluateAudiometryLocally,
  formatClinicalShareReport,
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

describe('clinicalGrading', () => {
  it('computes PTA4 and WHO 2021 grades accurately', () => {
    expect(computePta4(NORMAL_EARS)).toBe(13.8);
    expect(classifyWho2021Grade(13.8, 15)).toBe('normal');
    expect(classifyWho2021Grade(12, 40)).toBe('unilateral');
    expect(classifyWho2021Grade(25, 28)).toBe('mild');
    expect(classifyWho2021Grade(40, 42)).toBe('moderate');
    expect(classifyWho2021Grade(55, 60)).toBe('moderately_severe');
    expect(classifyWho2021Grade(70, 75)).toBe('severe');
    expect(classifyWho2021Grade(85, 90)).toBe('profound');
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

  it('produces PASS for normal hearing and REFER with doctor share report for hearing loss', () => {
    const passRes = evaluateAudiometryLocally(
      {
        leftThresholds: NORMAL_EARS,
        rightThresholds: NORMAL_EARS,
        ambientNoiseDb: 34,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'in_ear_wired',
        falsePositives: 0,
        profile: { name: 'Amina', age: 29, relation: 'self' },
      },
      'en',
    );
    expect(passRes.result).toBe('pass');
    expect(passRes.audiometry.whoGrade).toBe('normal');

    const impaired: EarThresholds = { ...NORMAL_EARS, 500: 35, 1000: 40, 2000: 40, 4000: 45 };
    const referRes = evaluateAudiometryLocally(
      {
        leftThresholds: impaired,
        rightThresholds: impaired,
        ambientNoiseDb: 36,
        ambientNoiseZone: 'quiet',
        headphoneProfile: 'bluetooth_earbuds',
        falsePositives: 1,
        profile: { name: 'Juma', age: 54, relation: 'family' },
      },
      'sw',
    );
    expect(referRes.result).toBe('refer');
    expect(referRes.audiometry.whoGrade).toBe('moderate');
    expect(referRes.canBookDirectly).toBe(true);

    const shareText = formatClinicalShareReport(referRes, 'sw');
    expect(shareText).toContain('Juma');
    expect(shareText).toContain('RUFAA YA MTAALAMU');
    expect(shareText).toContain('4000 Hz');
  });
});
