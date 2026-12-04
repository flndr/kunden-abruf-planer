import { getHolidays } from 'feiertagejs';
import type { HolidayId, ISODate, Region } from './types';

export interface HolidayInfo {
  date: ISODate;
  id: HolidayId;
}

/** All selectable regions, in display order. */
export const REGIONS: readonly Region[] = [
  'BW', 'BY', 'AUGSBURG', 'BE', 'BB', 'HB', 'HH', 'HE', 'MV', 'NI', 'NW', 'RP', 'SL', 'SN', 'ST', 'SH', 'TH', 'BUND',
];

const REGION_SET: ReadonlySet<string> = new Set(REGIONS);

/** Is `value` a region feiertagejs understands (and the UI offers)? */
export function isRegion(value: unknown): value is Region {
  return typeof value === 'string' && REGION_SET.has(value);
}

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

/**
 * Calendar date of a feiertagejs holiday, independent of the local time zone.
 *
 * feiertagejs ≥ 1.4 creates every holiday at 12:00 UTC, so the UTC date is the
 * holiday's date. (Its `dateString` is derived from the *local* date and is wrong
 * in zones ≥ UTC+12, e.g. Pacific/Kiritimati.) Older versions (1.3.x) used local
 * midnight; that shape is recognised and read with local getters.
 */
export function holidayDate(d: Date): ISODate {
  if (d.getUTCHours() === 12 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0) {
    return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Cache of holidays per (region, year), sorted by date.
const cache = new Map<string, readonly HolidayInfo[]>();

/** All holidays of `region` in `year`, sorted by date (cached). */
export function holidaysOfYear(region: Region, year: number): readonly HolidayInfo[] {
  const key = `${region}:${year}`;
  let list = cache.get(key);
  if (!list) {
    list = getHolidays(year, region)
      .map((h): HolidayInfo => ({ date: holidayDate(h.date), id: h.name }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    cache.set(key, list);
  }
  return list;
}

/** Holidays of `region` within [start, end] (inclusive), sorted by date. Includes those on weekends. */
export function listHolidays(region: Region, start: ISODate, end: ISODate): HolidayInfo[] {
  const out: HolidayInfo[] = [];
  if (!isRegion(region) || !(start <= end)) return out;
  const y0 = +start.slice(0, 4);
  const y1 = +end.slice(0, 4);
  if (!Number.isFinite(y0) || !Number.isFinite(y1)) return out;
  for (let y = y0; y <= y1; y++) {
    for (const h of holidaysOfYear(region, y)) {
      if (h.date >= start && h.date <= end) out.push({ ...h });
    }
  }
  return out;
}

// feiertagejs translations: German ('de') and English ('en') are built in.
// Calling `translate()` needs a holiday object, so names are looked up via
// region 'ALL' (contains every holiday except AUGSBURGER_FRIEDENSFEST) plus
// 'AUGSBURG', once, and cached.
let names: Map<string, { de: string; en: string }> | undefined;

function nameTable(): Map<string, { de: string; en: string }> {
  if (names) return names;
  names = new Map();
  // Any year ≥ 2023 contains every holiday (Weltkindertag ≥ 2019, Weltfrauentag in MV ≥ 2023).
  for (const region of ['ALL', 'AUGSBURG'] as const) {
    for (const h of getHolidays(2024, region)) {
      if (!names.has(h.name)) {
        names.set(h.name, { de: h.translate('de') ?? h.name, en: h.translate('en') ?? h.name });
      }
    }
  }
  return names;
}

/* ---------- Half working days (owner rule, 2026-12-04) ----------
 * In German companies Christmas Eve and New Year's Eve are half working days. They are no
 * public holidays (feiertagejs doesn't know them), so they live here. A plan turns one off by
 * putting its id into `holidays.excluded` – the same list the public holidays use, so plans
 * saved before this rule existed get it automatically. Not in the 2022 app: a documented
 * owner-requested deviation (docs/ENGINE.md).
 */
export const HALF_DAYS: readonly { id: HolidayId; monthDay: string; de: string; en: string }[] = [
  { id: 'HEILIGABEND', monthDay: '12-24', de: 'Heiligabend', en: 'Christmas Eve' },
  { id: 'SILVESTER', monthDay: '12-31', de: 'Silvester', en: 'New Year’s Eve' },
];

/** Ids of the half working days – handy to switch them all off (legacy parity tests). */
export const HALF_DAY_IDS: readonly HolidayId[] = HALF_DAYS.map((h) => h.id);

/** The half working day on `date` (any weekday), if any. */
export function halfDayOf(date: ISODate): HolidayId | undefined {
  const md = date.slice(5);
  return HALF_DAYS.find((h) => h.monthDay === md)?.id;
}

/** Half working days within [start, end] (inclusive), sorted by date. Includes those on weekends. */
export function listHalfDays(start: ISODate, end: ISODate): HolidayInfo[] {
  const out: HolidayInfo[] = [];
  if (!(start <= end)) return out;
  const y0 = +start.slice(0, 4);
  const y1 = +end.slice(0, 4);
  if (!Number.isFinite(y0) || !Number.isFinite(y1)) return out;
  for (let y = y0; y <= y1; y++) {
    for (const h of HALF_DAYS) {
      const date = `${pad(y, 4)}-${h.monthDay}`;
      if (date >= start && date <= end) out.push({ date, id: h.id });
    }
  }
  return out;
}

/** Localised holiday name (falls back to the id for unknown ids). Also names the half working days. */
export function holidayName(id: HolidayId, lang: 'de' | 'en'): string {
  const half = HALF_DAYS.find((h) => h.id === id);
  if (half) return lang === 'en' ? half.en : half.de;
  const entry = nameTable().get(id);
  if (!entry) return id;
  return lang === 'en' ? entry.en : entry.de;
}
