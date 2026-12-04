import type { ISODate } from './types';

/**
 * Date helpers on `yyyy-MM-dd` strings. All arithmetic is done in UTC, so there
 * are no DST or time-zone effects (legacy bug #16) and no shared mutable Dates (#15).
 */

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string') return false;
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** Milliseconds since epoch at 00:00 UTC of the date. */
export function toUTC(date: ISODate): number {
  const m = ISO_RE.exec(date);
  if (!m) throw new Error(`Invalid ISO date: ${date}`);
  return Date.UTC(+m[1], +m[2] - 1, +m[3]);
}

export function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** A `Date` at 12:00 local time – safe to hand to libraries that use local dates. */
export function toLocalNoon(date: ISODate): Date {
  const m = ISO_RE.exec(date);
  if (!m) throw new Error(`Invalid ISO date: ${date}`);
  return new Date(+m[1], +m[2] - 1, +m[3], 12);
}

export function todayISO(now: Date = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUTC(toUTC(date) + days * DAY_MS);
}

/** Whole days from a to b (b − a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayOf(date: ISODate): number {
  return (new Date(toUTC(date)).getUTCDay() + 6) % 7;
}

/** Every date from start to end inclusive (empty if end < start). */
export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let t = toUTC(start), last = toUTC(end); t <= last; t += DAY_MS) out.push(fromUTC(t));
  return out;
}

export function yearOf(date: ISODate): number {
  return +date.slice(0, 4);
}

/** `yyyy-MM` */
export function monthOf(date: ISODate): string {
  return date.slice(0, 7);
}

export function startOfMonth(date: ISODate): ISODate {
  return `${date.slice(0, 7)}-01`;
}

export function endOfMonth(date: ISODate): ISODate {
  const y = +date.slice(0, 4);
  const m = +date.slice(5, 7);
  return fromUTC(Date.UTC(y, m, 0));
}

export function addMonths(date: ISODate, months: number): ISODate {
  const y = +date.slice(0, 4);
  const m = +date.slice(5, 7) - 1 + months;
  const d = +date.slice(8, 10);
  const target = new Date(Date.UTC(y, m, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return fromUTC(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d, last)));
}

/** First days (`yyyy-MM-01`) of every month touched by [start, end]. */
export function monthsBetween(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  if (end < start) return out;
  for (let m = startOfMonth(start); m <= end; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** ISO 8601 week number. */
export function isoWeek(date: ISODate): number {
  const t = toUTC(date);
  const wd = weekdayOf(date);
  const thursday = t + (3 - wd) * DAY_MS;
  const yearStart = Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1);
  return Math.floor((thursday - yearStart) / DAY_MS / 7) + 1;
}

export const minDate = (a: ISODate, b: ISODate): ISODate => (a < b ? a : b);
export const maxDate = (a: ISODate, b: ISODate): ISODate => (a > b ? a : b);
