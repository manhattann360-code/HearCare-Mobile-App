import fs from 'node:fs';
import path from 'node:path';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from '@/theme/tokens';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const TEXT_BACKGROUND_PAIRS: [keyof ThemeColors, keyof ThemeColors][] = [
  ['onBackground', 'background'],
  ['onSurface', 'surface'],
  ['onSurface', 'background'],
  ['onSurface', 'primaryContainer'],
  ['onSurfaceVariant', 'surface'],
  ['onSurfaceVariant', 'background'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'primaryPressed'],
  ['primary', 'surface'],
  ['primary', 'background'],
  ['onPrimaryContainer', 'primaryContainer'],
  ['onSuccessContainer', 'successContainer'],
  ['onSuccessContainer', 'successContainerStrong'],
  ['onWarningContainer', 'warningContainer'],
  ['onWarningContainer', 'warningContainerStrong'],
  ['onErrorContainer', 'errorContainer'],
  ['error', 'surface'],
  ['error', 'background'],
  ['passportText', 'passportBg'],
  ['passportText', 'passportPanel'],
  ['passportSubtext', 'passportBg'],
  ['passportSubtext', 'passportPanel'],
  ['passportPass', 'passportBg'],
  ['passportPass', 'passportPanel'],
  ['passportRefer', 'passportBg'],
  ['passportRefer', 'passportPanel'],
];

describe('Day and Night theme tokens and screen coverage', () => {
  it('defines identical token keys for LIGHT_COLORS and DARK_COLORS', () => {
    expect(Object.keys(DARK_COLORS).sort()).toEqual(Object.keys(LIGHT_COLORS).sort());
  });

  it('meets WCAG AA (>= 4.5:1) contrast for all text/background pairs in both Day and Night themes', () => {
    const failures: string[] = [];
    for (const [label, palette] of [
      ['LIGHT', LIGHT_COLORS],
      ['DARK', DARK_COLORS],
    ] as const) {
      for (const [fgKey, bgKey] of TEXT_BACKGROUND_PAIRS) {
        const ratio = contrastRatio(palette[fgKey], palette[bgKey]);
        if (ratio < 4.5) {
          failures.push(`${label}: ${String(fgKey)} (${palette[fgKey]}) on ${String(bgKey)} (${palette[bgKey]}) = ${ratio.toFixed(2)}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('has zero hardcoded hex/rgb colors or static COLORS/CARD_SHADOW imports outside src/theme/tokens.ts', () => {
    const root = path.resolve(__dirname, '..');
    const files = [
      ...walkTsFiles(path.join(root, 'app')),
      ...walkTsFiles(path.join(root, 'src')),
    ];
    const colorRegex = /#[0-9A-Fa-f]{3,8}\b|\brgba?\(/;
    const staticImportRegex = /\b(COLORS|CARD_SHADOW)\b/;

    const violations: string[] = [];
    for (const file of files) {
      const rel = path.relative(root, file).replace(/\\/g, '/');
      if (rel === 'src/theme/tokens.ts') continue;
      const content = fs.readFileSync(file, 'utf8');
      if (colorRegex.test(content)) {
        violations.push(`${rel}: contains hardcoded hex/rgb color`);
      }
      if (staticImportRegex.test(content)) {
        violations.push(`${rel}: references static COLORS or CARD_SHADOW`);
      }
    }

    expect(violations).toEqual([]);
  });
});
