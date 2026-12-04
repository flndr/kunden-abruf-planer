import {
  addDays, dayWeight, diffDays, endOfMonth, holidayName, isoWeek, listHolidays, monthsBetween, weekdayOf,
  type DayResult, type Entry, type HolidayId, type ISODate, type Issue, type PlanInput, type PlanResult,
} from '../../engine';
import type { I18n } from '../../i18n';
import type { Category } from '../../ui/layout';

/** Holiday shown on a date (also for days outside the project period). */
export interface HolidayMark {
  id: HolidayId;
  excluded: boolean;
}

/** Everything the calendar needs, built once per plan result (no per-cell `find()`). */
export interface CalendarData {
  period: { start: ISODate; end: ISODate };
  /** First days (`yyyy-MM-01`) of every month touched by the period. */
  months: ISODate[];
  days: Map<ISODate, DayResult>;
  /** Day-level issues (overlap, internal longer than the day) by date. */
  issues: Map<ISODate, Issue[]>;
  /** Dates with an entry that carries a note or repeats weekly. */
  marked: Set<ISODate>;
  entries: Map<string, Entry>;
  /** Holidays of the region for all visible months (incl. outside the period). */
  holidays: Map<ISODate, HolidayMark>;
  /** Month summaries by `yyyy-MM`. */
  monthSummaries: Map<string, PlanResult['months'][number]>;
  /** Any marker / warning in the plan – the legend only lists what is used. */
  hasMarkers: boolean;
  hasWarnings: boolean;
}

const DAY_ISSUES = new Set<Issue['code']>(['entryOverlap', 'internalExceedsDay']);

export function buildCalendarData(input: PlanInput, result: PlanResult): CalendarData {
  const { period } = input;
  const days = new Map<ISODate, DayResult>();
  for (const d of result.days) days.set(d.date, d);

  const entries = new Map<string, Entry>();
  for (const e of input.entries) entries.set(e.id, e);

  const issues = new Map<ISODate, Issue[]>();
  for (const i of result.issues) {
    if (!i.date || !DAY_ISSUES.has(i.code)) continue;
    const list = issues.get(i.date);
    if (list) list.push(i);
    else issues.set(i.date, [i]);
  }

  const marked = new Set<ISODate>();
  for (const d of result.days) {
    for (const id of d.entryIds) {
      const e = entries.get(id);
      if (e && (e.weekly || e.note)) {
        marked.add(d.date);
        break;
      }
    }
  }

  const months = monthsBetween(period.start, period.end);
  const holidays = new Map<ISODate, HolidayMark>();
  if (months.length) {
    const excluded = new Set(input.holidays.excluded);
    for (const h of listHolidays(input.holidays.region, months[0], endOfMonth(months[months.length - 1]))) {
      const cur = holidays.get(h.date);
      const ex = excluded.has(h.id);
      if (!cur || (cur.excluded && !ex)) holidays.set(h.date, { id: h.id, excluded: ex });
    }
  }
  // The engine's choice wins inside the period.
  for (const d of result.days) if (d.holiday) holidays.set(d.date, d.holiday);

  const monthSummaries = new Map<string, PlanResult['months'][number]>();
  for (const s of result.months) monthSummaries.set(s.month, s);

  return {
    period,
    months,
    days,
    issues,
    marked,
    entries,
    holidays,
    monthSummaries,
    hasMarkers: marked.size > 0,
    hasWarnings: issues.size > 0,
  };
}

/* ---------- Grid geometry ---------- */

/** Weeks (Mon–Sun) of a month; dates of other months are `null`. */
export function monthWeeks(monthStart: ISODate): { week: number; days: (ISODate | null)[] }[] {
  const last = endOfMonth(monthStart);
  const month = monthStart.slice(0, 7);
  const out: { week: number; days: (ISODate | null)[] }[] = [];
  for (let mon = addDays(monthStart, -weekdayOf(monthStart)); mon <= last; mon = addDays(mon, 7)) {
    const days: (ISODate | null)[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i);
      days.push(d.slice(0, 7) === month ? d : null);
    }
    out.push({ week: isoWeek(mon), days });
  }
  return out;
}

export const inPeriod = (date: ISODate, period: { start: ISODate; end: ISODate }) => date >= period.start && date <= period.end;

export const orderRange = (a: ISODate, b: ISODate): [ISODate, ISODate] => (a <= b ? [a, b] : [b, a]);

export const rangeLength = (from: ISODate, to: ISODate) => diffDays(from, to) + 1;

/** Days that count as working days (not weekend / holiday) in [from, to]; a half working day counts ½. */
export function workdaysIn(data: CalendarData, from: ISODate, to: ISODate): number {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const day = data.days.get(d);
    if (day && day.kind !== 'weekend' && day.kind !== 'holiday') n += dayWeight(day);
  }
  return n;
}

/* ---------- Day content ---------- */

export type BarCategory = Exclude<Category, 'vacation'>;

export interface Segment {
  category: BarCategory;
  hours: number;
}

const EPS = 0.005;

/** Bar segments of a day: remote | on-site (planned + auto) | internal (planned + auto). */
export function segmentsOf(day: DayResult): Segment[] {
  const out: Segment[] = [];
  const onsite = day.onsitePlanned + day.onsiteAuto;
  const internal = day.internalPlanned + day.internalAuto;
  if (day.remote > EPS) out.push({ category: 'remote', hours: day.remote });
  if (onsite > EPS) out.push({ category: 'onsite', hours: onsite });
  if (internal > EPS) out.push({ category: 'internal', hours: internal });
  return out;
}

export interface DetailRow {
  key: string;
  category: Category;
  hours: number;
  label: string;
  hint?: string;
}

/** Tooltip / details rows: one per non-zero part, value first. */
export function detailRows(day: DayResult, { m }: I18n): DetailRow[] {
  const c = m.common.category;
  const rows: DetailRow[] = [];
  const add = (key: string, category: Category, hours: number, label: string, hint?: string) => {
    if (hours > EPS) rows.push({ key, category, hours, label, hint });
  };
  if (day.kind === 'vacation') {
    add('vacation', 'vacation', day.vacation, c.vacation);
    return rows;
  }
  add('remote', 'remote', day.remote, c.remote);
  add('onsitePlanned', 'onsite', day.onsitePlanned, c.onsite);
  add('onsiteAuto', 'onsite', day.onsiteAuto, m.calendar.row.onsiteAuto);
  add('internalPlanned', 'internal', day.internalPlanned, c.internal);
  add('internalAuto', 'internal', day.internalAuto, m.calendar.row.internalAuto);
  return rows;
}

export const isOffDay = (day: DayResult | undefined, date: ISODate, holiday: HolidayMark | undefined) =>
  day ? day.kind === 'weekend' || day.kind === 'holiday' : weekdayOf(date) >= 5 || (!!holiday && !holiday.excluded);

/** "Working day", "Weekend", "Christmas Day", "Time off", … */
export function kindText(day: DayResult | undefined, { m }: I18n): string {
  const k = m.calendar.kind;
  if (!day) return k.outside;
  return k[day.kind];
}

/** Holiday line: "Christmas Day" or "Assumption Day · not counted, normal working day". */
export function holidayText(holiday: HolidayMark | undefined, { m, lang }: I18n): string | null {
  if (!holiday) return null;
  const name = holidayName(holiday.id, lang);
  return holiday.excluded ? `${name} · ${m.calendar.holidayNotCounted}` : name;
}

/** "Heiligabend · halber Arbeitstag" for 24.12./31.12. on a weekday (owner rule), else null. */
export function halfDayText(day: DayResult | undefined, { m, lang }: I18n): string | null {
  if (!day?.halfDay) return null;
  const name = holidayName(day.halfDay.id, lang);
  return `${name} · ${day.halfDay.excluded ? m.calendar.halfDayNotCounted : m.calendar.halfDay}`;
}

/** Short spoken summary for a day button's aria-label. */
export function dayAriaLabel(
  date: ISODate,
  day: DayResult | undefined,
  holiday: HolidayMark | undefined,
  flags: { today: boolean; marked: boolean; warn: boolean },
  i18n: I18n,
): string {
  const { m, fmt } = i18n;
  const parts: string[] = [fmt.dateLong(date)];
  if (flags.today) parts.push(m.calendar.aria.today);
  parts.push(kindText(day, i18n));
  const hol = holidayText(holiday, i18n);
  if (hol) parts.push(hol);
  const half = halfDayText(day, i18n);
  if (half) parts.push(half);
  if (day && (day.kind === 'work' || day.kind === 'internalAllDay')) {
    for (const r of detailRows(day, i18n)) parts.push(`${r.label} ${fmt.hours(r.hours)}`);
  }
  if (day?.remoteRunsOut) parts.push(m.calendar.runOut.remote);
  if (day?.onsiteRunsOut) parts.push(m.calendar.runOut.onsite);
  if (flags.marked) parts.push(m.calendar.aria.marker);
  if (flags.warn) parts.push(m.calendar.aria.warning);
  return parts.join(', ');
}

/* ---------- Label fitting (dataviz: never clip a label) ---------- */

/** Rough rendered width of a 10px tabular label incl. 3px padding per side. */
export function labelWidth(text: string): number {
  let w = 6;
  for (const ch of text) w += ch >= '0' && ch <= '9' ? 6 : 3;
  return w;
}
