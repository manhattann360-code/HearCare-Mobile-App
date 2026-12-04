import {
  AUDIOGRAM_FREQUENCIES,
  PTA4_FREQUENCIES,
  type AudiometryData,
  type AudiometryEvaluationInput,
  type AudiometryEvaluationResult,
  type EarHearingGrade,
  type EarScreeningOutcome,
  type EarThresholds,
  type NoiseZone,
  type ReliabilityLevel,
  type TestFrequency,
  type WhoGrade,
} from './types';

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computePta4(thresholds: EarThresholds): number {
  const sum = PTA4_FREQUENCIES.reduce((acc, hz) => acc + (thresholds[hz] ?? 0), 0);
  return round1(sum / PTA4_FREQUENCIES.length);
}

/** Upper threshold (dB HL) for normal hearing screening pass (-10 to 25 dB). */
const NORMAL_HEARING_MAX_DB = 25;

/** Calibrated screening pass level (-10 to 25 dB HL). */
export function getWhoScreeningLevelDb(_age: number | null | undefined): number {
  return NORMAL_HEARING_MAX_DB;
}

export function classifyEarGrade(pta4: number): EarHearingGrade {
  if (pta4 <= 25) return 'normal';
  if (pta4 <= 40) return 'mild';
  if (pta4 <= 55) return 'moderate';
  if (pta4 <= 70) return 'moderately_severe';
  if (pta4 < 90) return 'severe';
  return 'profound';
}

export function evaluateEarResult(
  pta4: number,
  hasRedFlags = false,
): EarScreeningOutcome {
  return !hasRedFlags && pta4 <= NORMAL_HEARING_MAX_DB ? 'pass' : 'refer';
}

export function resolveEarEvaluations(
  audiometry: Pick<
    AudiometryData,
    | 'leftThresholds'
    | 'rightThresholds'
    | 'leftPta4'
    | 'rightPta4'
    | 'leftGrade'
    | 'rightGrade'
    | 'leftResult'
    | 'rightResult'
  >,
  hasRedFlags = false,
): {
  leftPta4: number;
  rightPta4: number;
  leftGrade: EarHearingGrade;
  rightGrade: EarHearingGrade;
  leftResult: EarScreeningOutcome;
  rightResult: EarScreeningOutcome;
} {
  const leftPta4 = audiometry.leftThresholds
    ? computePta4(audiometry.leftThresholds)
    : audiometry.leftPta4;
  const rightPta4 = audiometry.rightThresholds
    ? computePta4(audiometry.rightThresholds)
    : audiometry.rightPta4;
  const leftGrade = audiometry.leftGrade ?? classifyEarGrade(leftPta4);
  const rightGrade = audiometry.rightGrade ?? classifyEarGrade(rightPta4);
  const leftResult =
    hasRedFlags
      ? 'refer'
      : (audiometry.leftResult ?? evaluateEarResult(leftPta4, false));
  const rightResult =
    hasRedFlags
      ? 'refer'
      : (audiometry.rightResult ?? evaluateEarResult(rightPta4, false));

  return {
    leftPta4,
    rightPta4,
    leftGrade,
    rightGrade,
    leftResult,
    rightResult,
  };
}

export function classifyWho2021Grade(
  betterEarPta4: number,
  worseEarPta4: number,
): WhoGrade {
  if (betterEarPta4 <= 25 && worseEarPta4 > 40) return 'unilateral';
  if (betterEarPta4 <= 25) return 'normal';
  if (betterEarPta4 <= 40) return 'mild';
  if (betterEarPta4 <= 55) return 'moderate';
  if (betterEarPta4 <= 70) return 'moderately_severe';
  if (betterEarPta4 < 90) return 'severe';
  return 'profound';
}

export function detectAsymmetry(
  left: EarThresholds,
  right: EarThresholds,
  leftPta4: number,
  rightPta4: number,
): boolean {
  if (Math.abs(leftPta4 - rightPta4) >= 15) return true;
  return AUDIOGRAM_FREQUENCIES.some(
    (hz) => Math.abs((left[hz] ?? 0) - (right[hz] ?? 0)) >= 25,
  );
}

export function detectHighFreqDrop(
  left: EarThresholds,
  right: EarThresholds,
): boolean {
  const highFreqs: TestFrequency[] = [4000, 6000, 8000];
  return highFreqs.some(
    (hz) => (left[hz] ?? 0) >= 30 || (right[hz] ?? 0) >= 30,
  );
}

export function computeReliability(
  falsePositives: number,
  ambientNoiseZone: NoiseZone,
): ReliabilityLevel {
  if (falsePositives >= 5) return 'low';
  if (falsePositives >= 2 || ambientNoiseZone !== 'quiet') return 'moderate';
  return 'high';
}

export function getWhoGradeLabel(grade: WhoGrade, lang: 'en' | 'sw'): string {
  const profoundLabel = {
    en: 'Profound Hearing Loss (90+ dB)',
    sw: 'Upungufu Mkubwa Sana (90+ dB)',
  };
  const labels: Record<WhoGrade, { en: string; sw: string }> = {
    normal: { en: 'Normal Hearing (-10 to 25 dB)', sw: 'Usikivu wa Kawaida (-10 hadi 25 dB)' },
    unilateral: { en: 'Unilateral Hearing Loss', sw: 'Upungufu wa Sikio Moja' },
    mild: { en: 'Mild Hearing Loss (26–40 dB)', sw: 'Upungufu Mdogo (26–40 dB)' },
    moderate: { en: 'Moderate Hearing Loss (41–55 dB)', sw: 'Upungufu wa Wastani (41–55 dB)' },
    moderately_severe: {
      en: 'Moderately Severe Hearing Loss (56–70 dB)',
      sw: 'Upungufu Mkubwa Kiasi (56–70 dB)',
    },
    severe: { en: 'Severe Hearing Loss (71–90 dB)', sw: 'Upungufu Mkubwa (71–90 dB)' },
    profound: profoundLabel,
    complete: profoundLabel,
  };
  return labels[grade]?.[lang] ?? profoundLabel[lang];
}

export function getHeadphoneProfileLabel(
  profile: AudiometryData['headphoneProfile'],
  lang: 'en' | 'sw',
): string {
  const map = {
    in_ear_wired: { en: 'Wired Earphones', sw: 'Spika za Masikioni (Waya)' },
    bluetooth_earbuds: { en: 'Bluetooth Earbuds', sw: 'Spika za Bluetooth' },
    over_ear: { en: 'Over-Ear Headphones', sw: 'Hedifoni Kubwa' },
  };
  return map[profile][lang];
}

export function evaluateAudiometryLocally(
  input: AudiometryEvaluationInput,
  lang: 'en' | 'sw' = 'en',
): AudiometryEvaluationResult {
  const {
    leftThresholds,
    rightThresholds,
    leftNoResponse = {},
    rightNoResponse = {},
    redFlags = [],
    ambientNoiseDb,
    ambientNoiseZone,
    headphoneProfile,
    falsePositives,
    profile,
  } = input;

  const hasRedFlags = redFlags.length > 0;
  const leftPta4 = computePta4(leftThresholds);
  const rightPta4 = computePta4(rightThresholds);
  const leftGrade = classifyEarGrade(leftPta4);
  const rightGrade = classifyEarGrade(rightPta4);
  const leftResult = evaluateEarResult(leftPta4, hasRedFlags);
  const rightResult = evaluateEarResult(rightPta4, hasRedFlags);

  const betterEarPta4 = round1(Math.min(leftPta4, rightPta4));
  const worseEarPta4 = round1(Math.max(leftPta4, rightPta4));
  const whoGrade = classifyWho2021Grade(betterEarPta4, worseEarPta4);
  const asymmetryDetected = detectAsymmetry(
    leftThresholds,
    rightThresholds,
    leftPta4,
    rightPta4,
  );
  const highFreqDropDetected = detectHighFreqDrop(leftThresholds, rightThresholds);
  const reliability = computeReliability(falsePositives, ambientNoiseZone);

  const isPass = !hasRedFlags && leftResult === 'pass' && rightResult === 'pass';

  const result: 'pass' | 'refer' = isPass ? 'pass' : 'refer';

  let severity: 'low_risk' | 'mild_moderate' | 'significant' = 'low_risk';
  if (hasRedFlags || worseEarPta4 > 40 || asymmetryDetected) {
    severity = 'significant';
  } else if (!isPass || highFreqDropDetected) {
    severity = 'mild_moderate';
  }

  const recommendations: string[] = [];
  if (lang === 'sw') {
    if (hasRedFlags) {
      recommendations.push(
        'Una dalili za dharura (kupoteza kusikia ghafla au maumivu/usaha). Tafadhali muone daktari wa ENT au mtaalamu wa kusikia leo haraka iwezekanavyo.',
      );
    } else {
      recommendations.push(
        rightResult === 'pass'
          ? `Sikio la Kulia: FAULU — ${getWhoGradeLabel(rightGrade, 'sw')} (PTA ${rightPta4} dB HL).`
          : `Sikio la Kulia: RUFAA — ${getWhoGradeLabel(rightGrade, 'sw')} (PTA ${rightPta4} dB HL). Uchunguzi wa mtaalamu unapendekezwa.`,
      );
      recommendations.push(
        leftResult === 'pass'
          ? `Sikio la Kushoto: FAULU — ${getWhoGradeLabel(leftGrade, 'sw')} (PTA ${leftPta4} dB HL).`
          : `Sikio la Kushoto: RUFAA — ${getWhoGradeLabel(leftGrade, 'sw')} (PTA ${leftPta4} dB HL). Uchunguzi wa mtaalamu unapendekezwa.`,
      );
      if (asymmetryDetected) {
        recommendations.push(
          'Kuna tofauti kubwa ya usikivu kati ya sikio la kushoto na la kulia. Ni muhimu kufanyiwa uchunguzi wa kliniki na mtaalamu wa ENT au audiologist.',
        );
      }
      if (isPass && !highFreqDropDetected) {
        recommendations.push(
          'Endelea kulinda masikio yako dhidi ya sauti kubwa kupita kiasi na fanya uchunguzi wa kawaida mara moja kwa mwaka.',
        );
      }
      if (highFreqDropDetected) {
        recommendations.push(
          'Kuna kupungua kwa usikivu kwenye sauti za juu (4000–8000 Hz), jambo linaloweza kusababishwa na kelele au uchovu wa sikio la ndani.',
        );
      }
    }
    if (reliability === 'low') {
      recommendations.push(
        'Kiwango cha uhakika kilikuwa cha chini kutokana na kubonyeza kabla ya sauti au kelele ya mazingira. Jaribu tena kwenye chumba tulivu.',
      );
    }
  } else {
    if (hasRedFlags) {
      recommendations.push(
        'You reported urgent ear symptoms (sudden hearing loss or severe ear pain/drainage). Please see an ENT doctor or audiologist immediately today.',
      );
    } else {
      recommendations.push(
        rightResult === 'pass'
          ? `Right Ear: PASS — ${getWhoGradeLabel(rightGrade, 'en')} (PTA ${rightPta4} dB HL).`
          : `Right Ear: REFER — ${getWhoGradeLabel(rightGrade, 'en')} (PTA ${rightPta4} dB HL). Clinical assessment recommended.`,
      );
      recommendations.push(
        leftResult === 'pass'
          ? `Left Ear: PASS — ${getWhoGradeLabel(leftGrade, 'en')} (PTA ${leftPta4} dB HL).`
          : `Left Ear: REFER — ${getWhoGradeLabel(leftGrade, 'en')} (PTA ${leftPta4} dB HL). Clinical assessment recommended.`,
      );
      if (asymmetryDetected) {
        recommendations.push(
          'A noticeable difference was detected between your left and right ears. Prompt clinical evaluation by an audiologist or ENT specialist is recommended.',
        );
      }
      if (isPass && !highFreqDropDetected) {
        recommendations.push(
          'Keep protecting your ears from loud noise and repeat a routine check once a year.',
        );
      }
      if (highFreqDropDetected) {
        recommendations.push(
          'Reduced sensitivity was noted at high pitches (4000–8000 Hz), which can affect clarity in noisy rooms and warrants ear protection and professional review.',
        );
      }
    }
    if (reliability === 'low') {
      recommendations.push(
        'Test reliability was marked low due to early taps or background noise. Consider re-testing in a quieter room.',
      );
    }
  }

  const disclaimer =
    lang === 'sw'
      ? 'Kipimo hiki cha awali kinatumia makadirio ya dB HL kupitia spika za kawaida na si mbadala wa kipimo rasmi cha kliniki.'
      : 'Screening estimates hearing level using consumer transducers (Estimated Screening dB HL) and does not replace a diagnostic clinical audiogram.';

  const audiometry: AudiometryData = {
    frequencies: [...AUDIOGRAM_FREQUENCIES],
    leftThresholds: { ...leftThresholds },
    rightThresholds: { ...rightThresholds },
    leftNoResponse: { ...leftNoResponse },
    rightNoResponse: { ...rightNoResponse },
    leftPta4,
    rightPta4,
    leftGrade,
    rightGrade,
    leftResult,
    rightResult,
    betterEarPta4,
    worseEarPta4,
    whoGrade,
    asymmetryDetected,
    highFreqDropDetected,
    ambientNoiseDb,
    ambientNoiseZone,
    headphoneProfile,
    reliability,
    falsePositives,
    totalSteps: AUDIOGRAM_FREQUENCIES.length * 2,
    featureTier: 'free',
  };

  return {
    id: `local-${Date.now()}`,
    testType: 'audiometry',
    result,
    severity,
    hasRedFlags,
    totalScore: Math.round(betterEarPta4),
    maxScore: 90,
    profile,
    audiometry,
    recommendations,
    disclaimer,
    completedAt: new Date().toISOString(),
    canBookDirectly: !isPass,
  };
}

export function formatClinicalShareReport(
  record: AudiometryEvaluationResult,
  lang: 'en' | 'sw' = 'en',
): string {
  const { audiometry, profile, completedAt } = record;
  const earEval = resolveEarEvaluations(audiometry, record.hasRedFlags);
  const dateStr = completedAt.slice(0, 10);
  const agePart = profile.age ? ` (${lang === 'sw' ? 'Umri' : 'Age'}: ${profile.age})` : '';
  const freqRows = AUDIOGRAM_FREQUENCIES.map((hz) => {
    const l = audiometry.leftNoResponse[hz] ? '>85' : `${audiometry.leftThresholds[hz] ?? '-'}`;
    const r = audiometry.rightNoResponse[hz] ? '>85' : `${audiometry.rightThresholds[hz] ?? '-'}`;
    return `${String(hz).padStart(4, ' ')} Hz | L: ${l.padStart(3, ' ')} dB | R: ${r.padStart(3, ' ')} dB`;
  }).join('\n');

  if (lang === 'sw') {
    const rightStatus = earEval.rightResult === 'pass' ? 'FAULU (PASS)' : 'RUFAA (REFER)';
    const leftStatus = earEval.leftResult === 'pass' ? 'FAULU (PASS)' : 'RUFAA (REFER)';
    return [
      'HEARCARE TANZANIA — MUHTASARI WA UPIMAJI WA KUSIKIA',
      `Wasifu: ${profile.name || 'Mgonjwa'}${agePart}`,
      `Tarehe: ${dateStr}`,
      `Sikio la Kulia: ${rightStatus} · PTA4 ${earEval.rightPta4} dB HL · ${getWhoGradeLabel(earEval.rightGrade, 'sw')}`,
      `Sikio la Kushoto: ${leftStatus} · PTA4 ${earEval.leftPta4} dB HL · ${getWhoGradeLabel(earEval.leftGrade, 'sw')}`,
      '',
      'Viwango vya Sauti (Makadirio ya dB HL):',
      freqRows,
      '',
      `Kelele ya Mazingira: ${audiometry.ambientNoiseDb} dB (${audiometry.ambientNoiseZone})`,
      `Kifaa: ${getHeadphoneProfileLabel(audiometry.headphoneProfile, 'sw')}`,
      `Uhakika wa Kipimo: ${audiometry.reliability.toUpperCase()}`,
      '',
      record.disclaimer,
    ].join('\n');
  }

  const rightStatus = earEval.rightResult === 'pass' ? 'PASS' : 'REFER';
  const leftStatus = earEval.leftResult === 'pass' ? 'PASS' : 'REFER';
  return [
    'HEARCARE TANZANIA — HEARING SCREENING SUMMARY',
    `Profile: ${profile.name || 'Patient'}${agePart}`,
    `Date: ${dateStr}`,
    `Right Ear: ${rightStatus} · PTA4 ${earEval.rightPta4} dB HL · ${getWhoGradeLabel(earEval.rightGrade, 'en')}`,
    `Left Ear: ${leftStatus} · PTA4 ${earEval.leftPta4} dB HL · ${getWhoGradeLabel(earEval.leftGrade, 'en')}`,
    '',
    'Pure-Tone Thresholds (Estimated Screening dB HL):',
    freqRows,
    '',
    `Ambient Room Noise: ${audiometry.ambientNoiseDb} dB (${audiometry.ambientNoiseZone})`,
    `Headphones: ${getHeadphoneProfileLabel(audiometry.headphoneProfile, 'en')}`,
    `Test Reliability: ${audiometry.reliability.toUpperCase()}`,
    '',
    record.disclaimer,
  ].join('\n');
}
