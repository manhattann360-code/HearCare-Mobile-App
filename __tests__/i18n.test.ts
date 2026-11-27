import fs from 'node:fs';
import path from 'node:path';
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
});
