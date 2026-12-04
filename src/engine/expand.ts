import { fromUTC, isISODate, maxDate, minDate, toUTC, weekdayOf } from './dates';
import type { Entry, EntryType, ISODate } from './types';
import { ENTRY_TYPES } from './types';

/** One entry applied to one date (legacy `TerminTagweise`). */
export interface ExpandedEntry {
  /** Index of the entry in `PlanInput.entries`. */
  index: number;
  id: string;
  type: EntryType;
  /**
   * Internal entries only: partial hours (sanitised, ≥ 0). `undefined` = all day.
   * Always `undefined` for vacation and on-site (hours are ignored there).
   */
  hours?: number;
  /** The entry is a weekly repeat (routine). One-off entries may override routines silently. */
  weekly?: boolean;
}

const ENTRY_TYPE_SET: ReadonlySet<string> = new Set(ENTRY_TYPES);
const DAY_MS = 86_400_000;

/** Dates from `from` to `to` (inclusive) every `step` days. */
function stepDates(from: ISODate, to: ISODate, step: number, out: ISODate[]): void {
  for (let t = toUTC(from), last = toUTC(to); t <= last; t += step * DAY_MS) out.push(fromUTC(t));
}

/** finite and > 0, else 0 (NaN, negative, ±Infinity, non-numbers → 0). */
export function sanitizeHours(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function isEntryType(value: unknown): value is EntryType {
  return typeof value === 'string' && ENTRY_TYPE_SET.has(value);
}

/**
 * Dates (inside [periodStart, periodEnd]) an entry applies to, in order.
 *
 * - `end` is a valid date ⇒ range: every calendar day start..end (`weekly` ignored).
 * - `weekly` ⇒ every day with the start's weekday from `start` (not before, legacy bug #8) until the period end.
 * - otherwise the start day.
 *
 * Invalid entries (unknown type, invalid start) expand to nothing.
 */
export function entryDates(entry: Entry, periodStart: ISODate, periodEnd: ISODate): ISODate[] {
  const out: ISODate[] = [];
  if (!entry || !isEntryType(entry.type) || !isISODate(entry.start)) return out;
  if (!(periodStart <= periodEnd)) return out;
  const { start } = entry;

  if (isISODate(entry.end)) {
    stepDates(maxDate(start, periodStart), minDate(entry.end, periodEnd), 1, out);
    return out;
  }

  if (entry.weekly === true) {
    const from = maxDate(start, periodStart);
    const first = fromUTC(toUTC(from) + ((weekdayOf(start) - weekdayOf(from) + 7) % 7) * DAY_MS);
    stepDates(first, periodEnd, 7, out);
    return out;
  }

  if (start >= periodStart && start <= periodEnd) out.push(start);
  return out;
}

/** Entry → one `ExpandedEntry` per date. */
export function expandedFor(entry: Entry, index: number): ExpandedEntry {
  const hours =
    entry.type === 'internal' && typeof entry.hours === 'number' ? sanitizeHours(entry.hours) : undefined;
  const out: ExpandedEntry = { index, id: String(entry.id), type: entry.type };
  if (hours !== undefined) out.hours = hours;
  if (entry.weekly === true && !isISODate(entry.end)) out.weekly = true;
  return out;
}

/**
 * Index all entries by date (only dates inside the period). O(Σ expanded days).
 * Per date, entries keep their input order.
 */
export function expandEntries(
  entries: readonly Entry[],
  periodStart: ISODate,
  periodEnd: ISODate,
): { byDate: Map<ISODate, ExpandedEntry[]>; datesOf: ISODate[][] } {
  const byDate = new Map<ISODate, ExpandedEntry[]>();
  const datesOf: ISODate[][] = [];
  entries.forEach((entry, index) => {
    const dates = entryDates(entry, periodStart, periodEnd);
    datesOf.push(dates);
    if (dates.length === 0) return;
    const ex = expandedFor(entry, index);
    for (const d of dates) {
      const list = byDate.get(d);
      if (list) list.push(ex);
      else byDate.set(d, [ex]);
    }
  });
  return { byDate, datesOf };
}
