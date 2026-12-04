import { afterAll, describe, expect, test } from 'bun:test';
import { addDays, eachDay } from '../engine/dates';
import { clampDate, formatDateInput, isoToLocalDate, localDateToISO, parseDateInput } from './dateInput';

const TODAY = '2026-12-04';
const parse = (s: string, refYear?: number) => parseDateInput(s, { today: TODAY, refYear });

describe('parseDateInput', () => {
  test('d.m.yyyy with and without leading zeros', () => {
    expect(parse('04.12.2026')).toBe('2026-12-04');
    expect(parse('4.12.2026')).toBe('2026-12-04');
    expect(parse('4.1.2027')).toBe('2027-01-04');
    expect(parse('31.12.2026')).toBe('2026-12-31');
  });

  test('day first in both languages (en "12/04/2026" is 12 April)', () => {
    expect(parse('12/04/2026')).toBe('2026-04-12');
    expect(parse('04/12/2026')).toBe('2026-12-04');
  });

  test('two-digit years are 20yy', () => {
    expect(parse('4.12.26')).toBe('2026-12-04');
    expect(parse('1.1.00')).toBe('2000-01-01');
    expect(parse('31/12/99')).toBe('2099-12-31');
  });

  test('no year: year of the current value, else this year', () => {
    expect(parse('4.12.')).toBe('2026-12-04');
    expect(parse('4.12')).toBe('2026-12-04');
    expect(parse('1.3.', 2027)).toBe('2027-03-01');
    expect(parse('1/3', 2025)).toBe('2025-03-01');
    expect(parseDateInput('5.6.', { today: '2031-01-01' })).toBe('2031-06-05');
  });

  test('separators . / - and spaces, also mixed and padded', () => {
    expect(parse('4-12-2026')).toBe('2026-12-04');
    expect(parse('4 12 2026')).toBe('2026-12-04');
    expect(parse('4. 12. 2026')).toBe('2026-12-04');
    expect(parse('4.12/2026')).toBe('2026-12-04');
    expect(parse('  4.12.2026  ')).toBe('2026-12-04');
    expect(parse('4.12.2026.')).toBe('2026-12-04');
  });

  test('ISO yyyy-mm-dd (year first when the first group has 4 digits)', () => {
    expect(parse('2026-12-04')).toBe('2026-12-04');
    expect(parse('2026-1-5')).toBe('2026-01-05');
    expect(parse('2026/12/04')).toBe('2026-12-04');
    expect(parse('2026-12')).toBeNull();
    expect(parse('2026-12-123')).toBeNull();
  });

  test('digits only: ddmmyyyy, ddmmyy, ddmm', () => {
    expect(parse('04122026')).toBe('2026-12-04');
    expect(parse('041226')).toBe('2026-12-04');
    expect(parse('0412')).toBe('2026-12-04');
    expect(parse('0412', 2027)).toBe('2027-12-04');
    expect(parse('412')).toBeNull();
    expect(parse('41226')).toBeNull();
    expect(parse('2026')).toBeNull(); // not a year on its own: month 26
  });

  test('"heute" / "today" in both languages, any case', () => {
    expect(parse('heute')).toBe(TODAY);
    expect(parse('Today')).toBe(TODAY);
    expect(parse(' HEUTE ')).toBe(TODAY);
  });

  test('impossible dates are rejected', () => {
    expect(parse('31.02.2026')).toBeNull();
    expect(parse('30.02.2028')).toBeNull();
    expect(parse('29.02.2026')).toBeNull();
    expect(parse('29.02.2028')).toBe('2028-02-29');
    expect(parse('29.02.2100')).toBeNull(); // not a leap year
    expect(parse('29.02.2000')).toBe('2000-02-29');
    expect(parse('31.04.2026')).toBeNull();
    expect(parse('0.12.2026')).toBeNull();
    expect(parse('4.0.2026')).toBeNull();
    expect(parse('4.13.2026')).toBeNull();
    expect(parse('32.1.2026')).toBeNull();
    expect(parse('2026-02-30')).toBeNull();
    expect(parse('29.2.', 2026)).toBeNull();
    expect(parse('29.2.', 2028)).toBe('2028-02-29');
  });

  test('half-typed or malformed text is rejected', () => {
    for (const s of ['', '   ', '4', '4.', '4.12.2', '4.12.202', '4.12.20266', '123.4.2026', 'abc', '4.12.2026x', 'x4.12.2026', '4..', '4.12.2026 10:00', '-4.12.2026', '4,12,2026']) {
      expect(parse(s)).toBeNull();
    }
  });

  test('years outside 1900–2199 are rejected (typos like 0226)', () => {
    expect(parse('4.12.0226')).toBeNull();
    expect(parse('4.12.1899')).toBeNull();
    expect(parse('4.12.1900')).toBe('1900-12-04');
    expect(parse('4.12.2199')).toBe('2199-12-04');
    expect(parse('4.12.2200')).toBeNull();
  });

  test('defaults to the real today when none is given', () => {
    const now = new Date();
    expect(parseDateInput('heute')).toBe(localDateToISO(now));
    expect(parseDateInput('1.1.')).toBe(`${now.getFullYear()}-01-01`);
  });
});

describe('formatDateInput', () => {
  test('app language, day first, zero-padded', () => {
    expect(formatDateInput('2026-12-04', 'de')).toBe('04.12.2026');
    expect(formatDateInput('2026-12-04', 'en')).toBe('04/12/2026');
    expect(formatDateInput('2027-01-31', 'de')).toBe('31.01.2027');
  });

  test('passes anything that is not an ISO date through', () => {
    expect(formatDateInput('', 'de')).toBe('');
    expect(formatDateInput('2026-02-30', 'en')).toBe('2026-02-30');
    expect(formatDateInput('garbage', 'de')).toBe('garbage');
  });

  test('round-trips through the parser in both languages', () => {
    for (const iso of ['2026-12-04', '2028-02-29', '2000-01-01', '2199-12-31']) {
      expect(parse(formatDateInput(iso, 'de'))).toBe(iso);
      expect(parse(formatDateInput(iso, 'en'))).toBe(iso);
    }
  });
});

describe('clampDate', () => {
  test('clamps to optional bounds', () => {
    expect(clampDate('2026-12-04', '2026-12-10')).toBe('2026-12-10');
    expect(clampDate('2026-12-04', undefined, '2026-12-01')).toBe('2026-12-01');
    expect(clampDate('2026-12-04', '2026-12-01', '2026-12-31')).toBe('2026-12-04');
    expect(clampDate('2026-12-04')).toBe('2026-12-04');
  });
});

describe('ISO ↔ local Date (react-day-picker)', () => {
  const originalTZ = process.env.TZ;
  afterAll(() => {
    if (originalTZ === undefined) delete process.env.TZ;
    else process.env.TZ = originalTZ;
  });

  // East of UTC (Berlin, +14), west (Los Angeles, −11), DST at midnight (Santiago), UTC.
  const ZONES = ['Europe/Berlin', 'Pacific/Kiritimati', 'America/Los_Angeles', 'Pacific/Pago_Pago', 'America/Santiago', 'UTC'];
  // Every day of 2026 plus DST switches, leap days and year ends.
  const DAYS = [...eachDay('2026-01-01', '2026-12-31'), '2024-02-29', '2028-02-29', '2025-12-31', '2027-01-01', '2026-09-06', '2026-04-05'];

  for (const TZ of ZONES) {
    test(`round-trips every day in TZ=${TZ}`, () => {
      process.env.TZ = TZ;
      for (const iso of DAYS) {
        const d = isoToLocalDate(iso);
        // Same calendar day locally …
        expect(d.getFullYear()).toBe(+iso.slice(0, 4));
        expect(d.getMonth() + 1).toBe(+iso.slice(5, 7));
        expect(d.getDate()).toBe(+iso.slice(8, 10));
        // … and back.
        expect(localDateToISO(d)).toBe(iso);
      }
    });
  }

  test('local midnight east of UTC is the previous day in UTC – the toISOString() trap', () => {
    process.env.TZ = 'Europe/Berlin';
    const d = isoToLocalDate('2026-12-04');
    expect(d.getHours()).toBe(0);
    expect(d.toISOString().slice(0, 10)).toBe('2026-12-03');
    expect(localDateToISO(d)).toBe('2026-12-04');
  });

  test('a Date that react-day-picker built later in the day still maps to its local day', () => {
    process.env.TZ = 'Pacific/Kiritimati';
    expect(localDateToISO(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04');
    expect(localDateToISO(new Date(2026, 11, 4, 12))).toBe('2026-12-04');
    expect(localDateToISO(isoToLocalDate(addDays('2026-12-31', 1)))).toBe('2027-01-01');
  });
});
