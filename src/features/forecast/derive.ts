/**
 * Pure helpers that turn a `PlanResult` into what the forecast shows.
 * No React here – easy to reason about and to test.
 */
import { dayWeight, EPSILON, endOfMonth, weekdayOf, type ISODate, type Issue, type IssueCode, type PlanResult } from '../../engine';

/** Remote / on-site budget as entered (reconstructed from day 1, so it is the engine's sanitised value). */
export function budgetOf(result: PlanResult): { remote: number; onsite: number } {
  const d = result.days[0];
  if (!d) return { remote: 0, onsite: 0 };
  return { remote: d.remoteLeft + d.remote, onsite: d.onsiteLeft + d.onsitePlanned + d.onsiteAuto };
}

/**
 * The last day that still drew on the free budget – `shortfall` starts the "no client hours
 * left" date after it.
 *
 * Remote is consumed first, then on-site, so without planned on-site days this is simply the
 * LATER of the two run-out days (`runOut.remote` / `runOut.onsite`): the day the whole budget
 * is used. But planned on-site days are reserved up front: with weekly on-site days (the
 * typical plan), the on-site budget keeps being drawn on every Tuesday until the end, while
 * all *unplanned* days are already on the bench weeks earlier. The later run-out day would
 * then say "runs out on 25 May" although 17 days aren't covered from mid-April.
 *
 * So: when there is bench time, we take the last day that still drew on the free budget
 * (remote or unplanned on-site) up to the first bench day – the day the bench starts, or the
 * day before. Without planned on-site days after it, that is exactly the later run-out day.
 * Without bench time we fall back to the later run-out day. `undefined` when there was no
 * free budget at all (the caller then shows a sentence without a date).
 */
export function budgetRunOut(result: PlanResult): ISODate | undefined {
  const { days } = result;
  const firstBench = days.findIndex((d) => d.internalAuto > EPSILON);
  if (firstBench >= 0) {
    for (let i = firstBench; i >= 0; i--) if (days[i].remote + days[i].onsiteAuto > EPSILON) return days[i].date;
    return undefined;
  }
  const { remote, onsite } = result.runOut;
  if (remote && onsite) return remote > onsite ? remote : onsite;
  return remote ?? onsite;
}

/**
 * How a "short" verdict plays out over time, for its headline.
 * - `from`: the free budget (remote + unplanned on-site) is used up; from `date` on – the first
 *   bench day after `budgetRunOut`, so a day that is still partly billed never counts – no free
 *   client hours are left.
 * - `start`: there is no free budget at all; bench time starts with the first unplanned day.
 * - `partial`: no such day exists – there is no bench day at all (the shortfall comes only from
 *   the average day, legacy #11) or only the very day the budget ran out is partly on the bench.
 * `onsiteAfter`: planned on-site days follow (`from`/`start`) – they stay covered, because planned
 * on-site hours are reserved up front (a short verdict is never over-booked).
 */
export type Shortfall =
  | { kind: 'from'; date: ISODate; onsiteAfter: boolean }
  | { kind: 'start'; onsiteAfter: boolean }
  | { kind: 'partial' };

export function shortfall(result: PlanResult): Shortfall {
  const { days } = result;
  const bench = (i: number) => days[i].internalAuto > EPSILON;
  const runOut = budgetRunOut(result);
  const i = days.findIndex((d, k) => bench(k) && (runOut === undefined || d.date > runOut));
  if (i < 0) return { kind: 'partial' };
  const onsiteAfter = days.slice(i).some((d) => d.onsitePlanned > EPSILON);
  return runOut === undefined ? { kind: 'start', onsiteAfter } : { kind: 'from', date: days[i].date, onsiteAfter };
}

/* ---------- Verdict: the hero figure and the equation that explains it ---------- */

/** The verdict's hero figure in hours, signed as shown: fits 0, leftover +budgetBalance, short −benchBalance, overbooked −onsiteOverbooked. */
export function heroHours(result: PlanResult): number {
  const f = result.figures;
  switch (result.verdict) {
    case 'fits':
      return 0;
    case 'leftover':
      return f.budgetBalance.hours;
    case 'short':
      return -f.benchBalance.hours;
    case 'overbooked':
      return -f.onsiteOverbooked.hours;
  }
}

/** Same as the engine's r9: rounds float residue away, never −0. */
const r9 = (x: number) => {
  const v = Math.round(x * 1e9) / 1e9;
  return v === 0 ? 0 : v;
};

/** Client work as the engine counts it: toWork − internalPlanned = working days × average day − planned internal. */
export function clientWorkHours(result: PlanResult): number {
  return r9(result.totals.toWork.hours - result.totals.internalPlanned.hours);
}

/** Display precision of `fmt.hours` (2 decimals, halves away from zero like Intl), never −0. */
export function round2(x: number): number {
  const v = (Math.sign(x) * Math.round(Math.abs(x) * 100)) / 100;
  return v === 0 ? 0 : v;
}

/**
 * Which two figures the equation subtracts (`a − b = hero`):
 * - `budgetWork`: budget − client work. Since benchBalance = client work − billed, this equals
 *   budgetBalance − benchBalance – the hero whenever the *other* balance is ~0: short with the
 *   budget used up, fits/leftover with benchBalance ~0 (always true for an even week).
 * - `budgetBilled`: budget − billed (= budgetBalance by definition). Fallback for fits/leftover
 *   when benchBalance < 0: an uneven week (e.g. a 0-h Friday) makes "working days × average day"
 *   smaller than the hours actually worked (legacy #11), so budget − client work would be too big.
 * - `billedWork`: billed − client work (= −benchBalance by definition). Fallback for short when
 *   hours are left in the budget at the same time (#11 the other way round).
 * - `onsite`: on-site budget − planned on-site hours (= −onsiteOverbooked) for over-booked.
 */
export type EquationKind = 'budgetWork' | 'budgetBilled' | 'billedWork' | 'onsite';

export interface Equation {
  kind: EquationKind;
  /** `a − b = result`, rounded to display precision so the shown numbers add up exactly. */
  a: number;
  b: number;
  /** = round2(heroHours) */
  result: number;
  /** Client work (b) = workdays × averageDay − internal. Only set when that holds at display precision. */
  work?: { workdays: number; averageDay: number; internal: number };
  /** Billed (b) = remote + on-site (planned + automatic). Only set when that holds at display precision. */
  billed?: { remote: number; onsite: number };
}

/**
 * The line under the verdict that makes the hero checkable. Tries the plain "budget − client
 * work" first and falls back to the definition of the hero when that would not add up (see
 * `EquationKind`). `undefined` when the forecast can't be shown – never a wrong equation.
 *
 * Every term is rounded to display precision; b is derived as round2(a) − round2(hero), so the
 * displayed line always adds up to the displayed hero (b differs from the exact figure by at most
 * EPSILON + 0.01 h, which only happens with sub-cent inputs).
 */
export function forecastEquation(result: PlanResult): Equation | undefined {
  if (healthOf(result) !== 'ok') return undefined;
  const { figures: f, totals: t } = result;
  const hero = heroHours(result);
  const budget = f.budgetTotal.hours;
  const work = clientWorkHours(result);
  const billed = f.billed.hours;
  const candidates: [EquationKind, number, number][] =
    result.verdict === 'overbooked'
      ? [['onsite', budgetOf(result).onsite, t.onsitePlanned.hours]]
      : result.verdict === 'short'
        ? [
            ['budgetWork', budget, work],
            ['billedWork', billed, work],
          ]
        : [
            ['budgetWork', budget, work],
            ['budgetBilled', budget, billed],
          ];

  for (const [kind, a, b] of candidates) {
    if (Math.abs(a - b - hero) > EPSILON + 1e-9) continue;
    const eq: Equation = { kind, a: round2(a), b: round2(round2(a) - round2(hero)), result: round2(hero) };
    const same = (x: number) => Math.abs(round2(x) - eq.b) < 1e-6;
    if (kind === 'budgetWork' || kind === 'billedWork') {
      // A half working day (24.12./31.12.) counts ½ – toWork is A × these weighted days.
      const workdays = result.days.reduce((n, d) => (d.kind === 'work' || d.kind === 'internalAllDay' ? n + dayWeight(d) : n), 0);
      const averageDay = result.averageDay;
      const internal = t.internalPlanned.hours;
      if (same(workdays * round2(averageDay) - round2(internal))) eq.work = { workdays, averageDay, internal };
    } else if (kind === 'budgetBilled') {
      const remote = t.remote.hours;
      const onsite = r9(t.onsitePlanned.hours + t.onsiteAuto.hours);
      if (same(round2(remote) + round2(onsite))) eq.billed = { remote, onsite };
    }
    return eq;
  }
  return undefined;
}

export type Health = 'invalid' | 'noWeek' | 'ok';

/** Whether the forecast can be shown at all (empty/invalid states replace verdict, tiles and chart). */
export function healthOf(result: PlanResult): Health {
  if (result.issues.some((i) => i.code === 'endBeforeStart') || result.days.length === 0) return 'invalid';
  if (result.issues.some((i) => i.code === 'weekZero') || !(result.averageDay > 0)) return 'noWeek';
  return 'ok';
}

export const ENTRY_ISSUES: readonly IssueCode[] = ['entryOverlap', 'entryNoEffect', 'internalExceedsDay'];

/** Number of distinct entries involved in entry-level issues. */
export function entriesNeedingAttention(issues: readonly Issue[]): number {
  const ids = new Set<string>();
  for (const i of issues) if (ENTRY_ISSUES.includes(i.code)) for (const id of i.entryIds ?? []) ids.add(id);
  return ids.size;
}

/* ---------- Burn-down series ---------- */

export interface BurnPoint {
  /** Day the values belong to (end of that day); `null` for the start point before day 1. */
  date: ISODate | null;
  /** Remote budget left (raw, may be ≤ 0). */
  remote: number;
  /** On-site budget left (raw, negative when over-booked). */
  onsite: number;
  /** Billable work still ahead: Σ over later days of (worked − internalPlanned). */
  work: number;
}

/**
 * points[0] = before the first day (full budget, all work ahead),
 * points[i + 1] = at the end of day i. So a period of n days maps to t = 0…n on the x axis.
 */
export function burnDownPoints(result: PlanResult): BurnPoint[] {
  const { days } = result;
  const n = days.length;
  if (n === 0) return [];
  const demand = days.map((d) => Math.max(0, d.worked - d.internalPlanned));
  const after = new Array<number>(n).fill(0);
  for (let i = n - 2; i >= 0; i--) after[i] = after[i + 1] + demand[i + 1];
  const budget = budgetOf(result);
  const points: BurnPoint[] = [{ date: null, remote: budget.remote, onsite: budget.onsite, work: after[0] + demand[0] }];
  days.forEach((d, i) => points.push({ date: d.date, remote: d.remoteLeft, onsite: d.onsiteLeft, work: after[i] }));
  return points;
}

/** Clamp tiny/negative values to 0 for drawing (the area never dips below the baseline). */
export const pos = (v: number) => (v > EPSILON ? v : 0);

/** Clean axis values: 0 … top in `count`-ish steps of 1/2/2.5/5 × 10^k. */
export function niceTicks(max: number, count = 4): number[] {
  const m = Math.max(max, 4);
  const raw = m / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
  const top = Math.ceil(m / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

/**
 * Rows for the table view: the start, then one row per month end (per week end – Sunday –
 * for periods up to ~2 months), always ending with the last day of the period.
 */
export function tableRows(points: BurnPoint[]): { index: number; date: ISODate | null }[] {
  const rows: { index: number; date: ISODate | null }[] = [{ index: 0, date: null }];
  const n = points.length - 1;
  const weekly = n <= 62;
  for (let t = 1; t <= n; t++) {
    const date = points[t].date!;
    const boundary = weekly ? weekdayOf(date) === 6 : date === endOfMonth(date);
    if (boundary || t === n) rows.push({ index: t, date });
  }
  return rows;
}
