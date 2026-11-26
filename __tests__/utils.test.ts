import {
  eatDateStr,
  addEatDays,
  formatEatTime,
  formatShortChipDate,
  normalizeTzPhone,
  initialsOf,
} from '@/utils/time';

describe('HearCare mobile utilities', () => {
  it('normalizes Tanzanian phone numbers to E.164', () => {
    expect(normalizeTzPhone('0712 345 678')).toBe('+255712345678');
    expect(normalizeTzPhone('712345678')).toBe('+255712345678');
    expect(normalizeTzPhone('+255 754 000 111')).toBe('+255754000111');
    expect(normalizeTzPhone('0655123456')).toBe('+255655123456');
    expect(normalizeTzPhone('12345')).toBeNull();
  });

  it('formats EAT dates and times cleanly', () => {
    // 07:00 UTC === 10:00 AM EAT
    const iso = '2026-11-23T07:00:00.000Z';
    expect(eatDateStr(iso)).toBe('2026-11-23');
    expect(formatEatTime(iso)).toBe('10:00 AM');
    expect(formatShortChipDate('2026-11-23', 'en')).toBe('Mon 23');
    expect(addEatDays('2026-11-23', 1)).toBe('2026-11-24');
  });

  it('extracts initials skipping Dr. prefix', () => {
    expect(initialsOf('Dr. Amani Lucas')).toBe('AL');
    expect(initialsOf('John Mwangi')).toBe('JM');
  });
});
