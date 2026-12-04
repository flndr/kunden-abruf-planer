/** Pure helpers for the entries list and editor (no React). */
import { addDays, dayWeight, eachDay, isISODate, maxDate, minDate, todayISO, weekdayOf } from '../../engine';
import type { DayKind, DayResult, Entry, ISODate, Issue, PlanInput } from '../../engine';
import type { EntryDraft } from '../../store/plan';

/** Days on which an entry can have an effect (Mon–Fri, not a counting holiday). */
export const isWorkKind = (k: DayKind) => k !== 'weekend' && k !== 'holiday';

/**
 * Workdays each entry applies to, from the computed days: `count` = occurrences (weekly "25×"),
 * `days` = working days with a half working day (24.12./31.12.) as ½ (ranges: "9,5 workdays").
 */
export function workdaysByEntry(days: readonly DayResult[]): Map<string, { count: number; days: number }> {
  const out = new Map<string, { count: number; days: number }>();
  for (const d of days) {
    if (!isWorkKind(d.kind)) continue;
    for (const id of new Set(d.entryIds)) {
      const cur = out.get(id) ?? { count: 0, days: 0 };
      out.set(id, { count: cur.count + 1, days: cur.days + dayWeight(d) });
    }
  }
  return out;
}

export interface EntryIssues {
  noEffect: boolean;
  /** dates where the entry overlaps another one */
  overlap: ISODate[];
  /** dates where internal hours exceed the day */
  exceeds: ISODate[];
}

/** Precedence on a day (engine): time off > internal all day > on-site; partial internal hours never win. */
function rank(e: Entry): number {
  if (e.type === 'vacation') return 3;
  if (e.type === 'internal') return e.hours === undefined ? 2 : 0;
  return 1;
}

/** Do two entries on the same workday collide (same rules as the engine's `entryOverlap`)? */
function collide(a: Entry, b: Entry): boolean {
  const vac = (e: Entry) => e.type === 'vacation';
  const allDayInternal = (e: Entry) => e.type === 'internal' && e.hours === undefined;
  return vac(a) !== vac(b) || (allDayInternal(a) && b.type === 'onsite') || (allDayInternal(b) && a.type === 'onsite');
}

/**
 * A collision is expected – and not worth a warning – when a one-off entry overrides a
 * weekly routine (time off on a weekly on-site day, an offsite on a weekly jour fixe).
 * It is a real conflict when the loser is a one-off (it silently has no effect) or both repeat.
 */
export function isConflict(a: Entry, b: Entry): boolean {
  if (!collide(a, b)) return false;
  const [winner, loser] = rank(a) >= rank(b) ? [a, b] : [b, a];
  return !(loser.weekly === true && winner.weekly !== true);
}

/** Engine issues grouped per entry id (overlaps filtered with `isConflict`). */
export function issuesByEntry(issues: readonly Issue[], entries: readonly Entry[]): Map<string, EntryIssues> {
  const out = new Map<string, EntryIssues>();
  const byId = new Map(entries.map((e) => [e.id, e]));
  const get = (id: string) => {
    let v = out.get(id);
    if (!v) out.set(id, (v = { noEffect: false, overlap: [], exceeds: [] }));
    return v;
  };
  for (const issue of issues) {
    const ids = issue.entryIds ?? [];
    if (issue.code === 'entryOverlap' && issue.date) {
      const list = ids.map((id) => byId.get(id)).filter((e): e is Entry => e !== undefined);
      for (const e of list) {
        if (list.some((o) => o !== e && isConflict(e, o))) get(e.id).overlap.push(issue.date);
      }
      continue;
    }
    for (const id of ids) {
      if (issue.code === 'entryNoEffect') get(id).noEffect = true;
      else if (issue.code === 'internalExceedsDay' && issue.date) get(id).exceeds.push(issue.date);
    }
  }
  return out;
}

/** Last date an entry applies to (weekly repeats run until the project end). */
export function lastDate(e: Entry, periodEnd: ISODate): ISODate {
  if (e.end && e.end > e.start) return e.end;
  if (e.weekly) return maxDate(e.start, periodEnd);
  return e.start;
}

/** Draft for "Add entry": time off on the first workday from max(today, project start). */
export function defaultDraft(period: PlanInput['period'], days: readonly DayResult[], today: ISODate = todayISO()): EntryDraft {
  if (!isISODate(period.start) || !isISODate(period.end) || period.end < period.start) return { type: 'vacation', start: today };
  let start = maxDate(today, period.start);
  if (start > period.end) start = period.start; // project is over → its first day
  const firstWorkday = days.find((d) => d.date >= start && isWorkKind(d.kind));
  return { type: 'vacation', start: firstWorkday?.date ?? start };
}

/** Dates inside the period a draft applies to (same rules as the engine's expansion). */
export function draftDates(d: EntryDraft, period: PlanInput['period']): ISODate[] {
  const { start: ps, end: pe } = period;
  if (!isISODate(d.start) || !isISODate(ps) || !isISODate(pe) || pe < ps) return [];
  if (d.end !== undefined && isISODate(d.end)) {
    const from = maxDate(d.start, ps);
    const to = minDate(d.end, pe);
    return from <= to ? eachDay(from, to) : [];
  }
  if (d.weekly) {
    const out: ISODate[] = [];
    let day = maxDate(d.start, ps);
    day = addDays(day, (weekdayOf(d.start) - weekdayOf(day) + 7) % 7);
    for (; day <= pe; day = addDays(day, 7)) out.push(day);
    return out;
  }
  return d.start >= ps && d.start <= pe ? [d.start] : [];
}
