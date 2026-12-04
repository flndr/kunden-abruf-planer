import { describe, expect, test } from 'bun:test';
import { REGIONS, holidayDate, holidayName, holidaysOfYear, isRegion, listHolidays } from './holidays';

describe('REGIONS', () => {
  test('display order unchanged, all valid', () => {
    expect(REGIONS).toEqual(['BW', 'BY', 'AUGSBURG', 'BE', 'BB', 'HB', 'HH', 'HE', 'MV', 'NI', 'NW', 'RP', 'SL', 'SN', 'ST', 'SH', 'TH', 'BUND']);
    expect(REGIONS.every(isRegion)).toBe(true);
    expect(isRegion('ALL')).toBe(false);
    expect(isRegion('by')).toBe(false);
  });
  test('every region has holidays every year 2015–2030', () => {
    for (const r of REGIONS) {
      for (let y = 2015; y <= 2030; y++) expect(holidaysOfYear(r, y).length).toBeGreaterThanOrEqual(9);
    }
  });
});

describe('listHolidays', () => {
  test('Bayern 2022', () => {
    expect(listHolidays('BY', '2022-01-01', '2022-12-31')).toEqual([
      { date: '2022-01-01', id: 'NEUJAHRSTAG' },
      { date: '2022-01-06', id: 'HEILIGEDREIKOENIGE' },
      { date: '2022-04-15', id: 'KARFREITAG' },
      { date: '2022-04-18', id: 'OSTERMONTAG' },
      { date: '2022-05-01', id: 'TAG_DER_ARBEIT' },
      { date: '2022-05-26', id: 'CHRISTIHIMMELFAHRT' },
      { date: '2022-06-06', id: 'PFINGSTMONTAG' },
      { date: '2022-06-16', id: 'FRONLEICHNAM' },
      { date: '2022-08-15', id: 'MARIAHIMMELFAHRT' },
      { date: '2022-10-03', id: 'DEUTSCHEEINHEIT' },
      { date: '2022-11-01', id: 'ALLERHEILIGEN' },
      { date: '2022-12-25', id: 'ERSTERWEIHNACHTSFEIERTAG' },
      { date: '2022-12-26', id: 'ZWEITERWEIHNACHTSFEIERTAG' },
    ]);
  });
  test('range across years, inclusive bounds, weekends included, sorted', () => {
    expect(listHolidays('BY', '2022-12-26', '2023-01-06')).toEqual([
      { date: '2022-12-26', id: 'ZWEITERWEIHNACHTSFEIERTAG' },
      { date: '2023-01-01', id: 'NEUJAHRSTAG' }, // Sunday
      { date: '2023-01-06', id: 'HEILIGEDREIKOENIGE' },
    ]);
  });
  test('regional holidays', () => {
    expect(listHolidays('AUGSBURG', '2022-08-01', '2022-08-31').map((h) => h.id)).toEqual(['AUGSBURGER_FRIEDENSFEST', 'MARIAHIMMELFAHRT']);
    expect(listHolidays('BY', '2022-08-08', '2022-08-08')).toEqual([]);
    expect(listHolidays('BE', '2024-03-08', '2024-03-08')).toEqual([{ date: '2024-03-08', id: 'WELTFRAUENTAG' }]);
    expect(listHolidays('MV', '2022-03-08', '2022-03-08')).toEqual([]);
    expect(listHolidays('MV', '2023-03-08', '2023-03-08')).toEqual([{ date: '2023-03-08', id: 'WELTFRAUENTAG' }]);
    expect(listHolidays('TH', '2024-09-20', '2024-09-20')).toEqual([{ date: '2024-09-20', id: 'WELTKINDERTAG' }]);
    expect(listHolidays('SN', '2022-11-01', '2022-11-30')).toEqual([{ date: '2022-11-16', id: 'BUBETAG' }]);
    expect(listHolidays('BB', '2024-03-31', '2024-03-31')).toEqual([{ date: '2024-03-31', id: 'OSTERSONNTAG' }]);
    expect(listHolidays('NI', '2023-10-31', '2023-10-31')).toEqual([{ date: '2023-10-31', id: 'REFORMATIONSTAG' }]);
    expect(listHolidays('BUND', '2023-01-01', '2023-12-31').map((h) => h.id)).toEqual([
      'NEUJAHRSTAG', 'KARFREITAG', 'OSTERMONTAG', 'TAG_DER_ARBEIT', 'CHRISTIHIMMELFAHRT', 'PFINGSTMONTAG',
      'DEUTSCHEEINHEIT', 'ERSTERWEIHNACHTSFEIERTAG', 'ZWEITERWEIHNACHTSFEIERTAG',
    ]);
  });
  test('empty for end < start, invalid region or dates', () => {
    expect(listHolidays('BY', '2022-12-31', '2022-01-01')).toEqual([]);
    expect(listHolidays('XX' as never, '2022-01-01', '2022-12-31')).toEqual([]);
    expect(listHolidays('BY', 'abc', 'abd')).toEqual([]);
  });
  test('results are copies (cache cannot be mutated)', () => {
    const a = listHolidays('BY', '2022-01-01', '2022-01-01');
    a[0].id = 'X';
    expect(listHolidays('BY', '2022-01-01', '2022-01-01')[0].id).toBe('NEUJAHRSTAG');
  });
});

describe('holidayDate', () => {
  test('noon UTC (feiertagejs ≥ 1.4) and local midnight (1.3.x)', () => {
    expect(holidayDate(new Date(Date.UTC(2022, 7, 15, 12)))).toBe('2022-08-15');
    expect(holidayDate(new Date(2022, 7, 15))).toBe('2022-08-15');
  });
});

describe('holidayName', () => {
  const ids = [
    'NEUJAHRSTAG', 'HEILIGEDREIKOENIGE', 'KARFREITAG', 'OSTERSONNTAG', 'OSTERMONTAG', 'TAG_DER_ARBEIT',
    'CHRISTIHIMMELFAHRT', 'MARIAHIMMELFAHRT', 'PFINGSTSONNTAG', 'PFINGSTMONTAG', 'FRONLEICHNAM', 'DEUTSCHEEINHEIT',
    'REFORMATIONSTAG', 'ALLERHEILIGEN', 'BUBETAG', 'ERSTERWEIHNACHTSFEIERTAG', 'ZWEITERWEIHNACHTSFEIERTAG',
    'WELTKINDERTAG', 'WELTFRAUENTAG', 'AUGSBURGER_FRIEDENSFEST',
  ];
  test('every id has a German and an English name', () => {
    for (const id of ids) {
      expect(holidayName(id, 'de')).not.toBe(id);
      expect(holidayName(id, 'en')).not.toBe(id);
    }
  });
  test('examples', () => {
    expect(holidayName('MARIAHIMMELFAHRT', 'de')).toBe('Mariä Himmelfahrt');
    expect(holidayName('MARIAHIMMELFAHRT', 'en')).toBe('Assumption of Mary');
    expect(holidayName('AUGSBURGER_FRIEDENSFEST', 'de')).toBe('Augsburger Friedensfest');
    expect(holidayName('AUGSBURGER_FRIEDENSFEST', 'en')).toBe('Augsburg Peace Festival');
    expect(holidayName('BUBETAG', 'de')).toBe('Buß- und Bettag');
    expect(holidayName('WELTFRAUENTAG', 'en')).toBe("International Women's Day");
    expect(holidayName('WELTKINDERTAG', 'de')).toBe('Weltkindertag');
  });
  test('unknown id falls back to the id', () => {
    expect(holidayName('FOO', 'de')).toBe('FOO');
  });
});
