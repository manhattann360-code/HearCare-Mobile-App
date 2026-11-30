import fs from 'node:fs';
import path from 'node:path';
import i18n from '@/i18n';
import en from '@/i18n/en.json';
import sw from '@/i18n/sw.json';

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

function getKeyValue(obj: Record<string, unknown>, key: string): unknown {
  const parts = key.split('.');
  let cur: unknown = obj;
  for (let i = 0; i < parts.length; i++) {
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return undefined;
    const record = cur as Record<string, unknown>;
    const part = parts[i];
    if (part in record) {
      cur = record[part];
    } else if (i === parts.length - 1 && `${part}_one` in record && `${part}_other` in record) {
      return record[`${part}_one`];
    } else {
      return undefined;
    }
  }
  return cur;
}

function collectLeafPaths(obj: Record<string, unknown>, prefix = ''): string[] {
  const paths: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      paths.push(...collectLeafPaths(v as Record<string, unknown>, next));
    } else {
      paths.push(next);
    }
  }
  return paths.sort();
}

describe('i18n translation completeness', () => {
  it('defines every static t() key used in app/ and src/ in both EN and SW', () => {
    const root = path.resolve(__dirname, '..');
    const files = [
      ...walkTsFiles(path.join(root, 'app')),
      ...walkTsFiles(path.join(root, 'src')),
    ];

    const keyRegex = /(?<![A-Za-z0-9_])t\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g;
    const missingEn: string[] = [];
    const missingSw: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      let match: RegExpExecArray | null;
      while ((match = keyRegex.exec(content)) !== null) {
        const key = match[1];
        const rel = path.relative(root, file);
        const enVal = getKeyValue(en as Record<string, unknown>, key);
        const swVal = getKeyValue(sw as Record<string, unknown>, key);

        const isNonEmpty = (val: unknown) =>
          (typeof val === 'string' && val.trim().length > 0) ||
          (Array.isArray(val) && val.length > 0);

        if (!isNonEmpty(enVal)) missingEn.push(`${rel}: ${key}`);
        if (!isNonEmpty(swVal)) missingSw.push(`${rel}: ${key}`);
      }
    }

    expect(missingEn).toEqual([]);
    expect(missingSw).toEqual([]);
  });

  it('keeps identical key trees between en.json and sw.json', () => {
    const enPaths = collectLeafPaths(en as Record<string, unknown>);
    const swPaths = collectLeafPaths(sw as Record<string, unknown>);
    expect(swPaths).toEqual(enPaths);
  });

  it('does not leak Swahili greetings into en.json or English prompts into sw.json', () => {
    const enLeaves = collectLeafPaths(en as Record<string, unknown>);
    const swLeaves = collectLeafPaths(sw as Record<string, unknown>);

    const enAllowlist = new Set(['home.whatsappGreeting']);
    for (const p of enLeaves) {
      if (enAllowlist.has(p)) continue;
      const val = getKeyValue(en as Record<string, unknown>, p);
      const text = Array.isArray(val) ? val.join(' ') : String(val);
      expect(text).not.toMatch(/\b(karibu|habari|endelea|chagua lugha)\b/i);
    }

    for (const p of swLeaves) {
      const val = getKeyValue(sw as Record<string, unknown>, p);
      const text = Array.isArray(val) ? val.join(' ') : String(val);
      expect(text).not.toMatch(/\b(welcome|choose your language)\b/i);
    }
  });

  it('switches cleanly between English and Swahili via i18n.changeLanguage', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('home.kicker')).toBe('Welcome to HearCare Tanzania');
    expect(i18n.t('home.greeting', { name: 'Amina' })).toBe('Hello, Amina');
    expect(i18n.t('home.greetingGuest')).toBe('Hello');
    expect(i18n.t('learn.ctaTitle')).toBe('Need personalised advice?');
    expect(i18n.t('auth.welcomeTitle')).toBe('Welcome');
    expect(i18n.t('profile.aboutBody')).toContain('HearCare Tanzania helps patients');
    expect(i18n.t('learn.tags.care-guide')).toBe('Care guide');

    await i18n.changeLanguage('sw');
    expect(i18n.t('home.kicker')).toBe('Karibu HearCare Tanzania');
    expect(i18n.t('home.greeting', { name: 'Amina' })).toBe('Habari, Amina');
    expect(i18n.t('home.greetingGuest')).toBe('Habari');
    expect(i18n.t('learn.ctaTitle')).toBe('Habari! Unahitaji ushauri binafsi?');
    expect(i18n.t('auth.welcomeTitle')).toBe('Karibu');
    expect(i18n.t('profile.aboutBody')).toContain('HearCare Tanzania inawasaidia wagonjwa');
    expect(i18n.t('learn.tags.care-guide')).toBe('Mwongozo wa utunzaji');

    await i18n.changeLanguage('en');
  });
});
