/**
 * Budget entry modes (store/plan.ts `budgetMode`) and the check-in helpers. Pure – the engine
 * always receives plain remote/on-site hours, so nothing here changes the calculation.
 *
 * Rounding: derived hours are kept to 0.01 h. That is exactly what NumberField and `fmt.hours`
 * show, so the stored value never hides digits; the engine rounds internally (r9) anyway.
 * The on-site share is shown to 0.1 % when it is derived from hours.
 */
import { addDays, diffDays, isISODate, type DayResult, type ISODate } from '../../engine';
import type { BudgetMode } from '../../store/plan';

export interface Hours {
  remote: number;
  onsite: number;
}

/** Everything the budget inputs edit (see BudgetFields). */
export interface BudgetValue extends Hours {
  mode: BudgetMode;
  /** On-site share in percent (0–100), used in `share` mode. */
  onsiteShare: number;
}

const finite = (x: number) => (Number.isFinite(x) ? x : 0);

/**
 * Round to 0.01 h, half up. `toPrecision(12)` removes binary residue first, so 1.005 → 1.01
 * (not 1.00). `|| 0` turns −0 and NaN into 0.
 */
export const roundHours = (x: number): number => Math.round(Number((x * 100).toPrecision(12))) / 100 || 0;

const clampShare = (p: number) => Math.min(100, Math.max(0, finite(p)));

/** Display rounding of a derived share: 0.1 %. */
export const roundShare = (p: number): number => Math.round(Number((clampShare(p) * 10).toPrecision(12))) / 10 || 0;

/**
 * Split a total into remote / on-site hours by the on-site share in percent (0–100).
 * Both parts are rounded to 0.01 h and add up to the (rounded) total.
 */
export function splitByShare(total: number, sharePct: number): Hours {
  const t = roundHours(Math.max(0, finite(total)));
  const onsite = roundHours((t * clampShare(sharePct)) / 100);
  return { remote: roundHours(t - onsite), onsite };
}

/** On-site share of remote + on-site in percent (unrounded); 0 when there is no budget. */
export function shareOf(remote: number, onsite: number): number {
  const r = Math.max(0, finite(remote));
  const o = Math.max(0, finite(onsite));
  return r + o > 0 ? (o / (r + o)) * 100 : 0;
}

const sameHours = (a: Hours, b: Hours) => Math.abs(a.remote - b.remote) < 0.005 && Math.abs(a.onsite - b.onsite) < 0.005;

/**
 * The share to show for given hours: keeps `stored` when it reproduces exactly these hours
 * (so a typed 33.33 % or 12.5 % survives a round trip), else the hours' share rounded to 0.1 %.
 * With no budget every share fits, so `stored` is kept.
 */
export function initialShare(remote: number, onsite: number, stored: number): number {
  const total = Math.max(0, finite(remote)) + Math.max(0, finite(onsite));
  if (!(total > 0) || sameHours(splitByShare(total, stored), { remote, onsite })) return clampShare(stored);
  return roundShare(shareOf(remote, onsite));
}

/** A BudgetValue for given hours; in `share` mode the share is made to match the hours. */
export function toBudgetValue(hours: Hours, mode: BudgetMode, storedShare: number): BudgetValue {
  const onsiteShare = mode === 'share' ? initialShare(hours.remote, hours.onsite, storedShare) : clampShare(storedShare);
  return { remote: hours.remote, onsite: hours.onsite, mode, onsiteShare };
}

/**
 * Switch the entry mode. Never changes remote/on-site: split → share only derives the share
 * from the hours; share → split keeps everything.
 */
export function switchMode(value: BudgetValue, mode: BudgetMode): BudgetValue {
  if (mode === value.mode) return value;
  if (mode === 'share') return { ...value, mode, onsiteShare: initialShare(value.remote, value.onsite, value.onsiteShare) };
  return { ...value, mode };
}

/** Share mode: a new total, split by the current share. */
export function withTotal(value: BudgetValue, total: number): BudgetValue {
  return { ...value, ...splitByShare(total, value.onsiteShare) };
}

/** Share mode: a new share, applied to the current total. */
export function withShare(value: BudgetValue, sharePct: number): BudgetValue {
  const onsiteShare = clampShare(sharePct);
  return { ...value, onsiteShare, ...splitByShare(value.remote + value.onsite, onsiteShare) };
}

/* ---------------------------------------------------------------- check-in */

/** Hours left are considered out of date this many days after the first day of the plan. */
export const STALE_AFTER_DAYS = 7;

/**
 * True when the hours left were entered for a first day at least a week ago and the project is
 * still running – the user has most likely booked time since.
 */
export function isStale(period: { start: ISODate; end: ISODate }, today: ISODate): boolean {
  if (!isISODate(period.start) || !isISODate(today)) return false;
  if (isISODate(period.end) && today > period.end) return false;
  return period.start <= addDays(today, -STALE_AFTER_DAYS);
}

/** Default date of a check-in: today, but never after the last day of the project. */
export function checkInDate(today: ISODate, end: ISODate): ISODate {
  return isISODate(end) && end < today ? end : today;
}

/**
 * What the current plan expects to be left at the start of `date`: the balances after the day
 * before. On or before the first day it is the budget itself; after the last day, the end balance.
 * Over-booked on-site hours (negative) count as 0. Rounded to 0.01 h.
 */
export function expectedLeft(days: readonly Pick<DayResult, 'date' | 'remoteLeft' | 'onsiteLeft'>[], budget: Hours, date: ISODate): Hours {
  const first = days[0];
  if (!first || !isISODate(date) || date <= first.date) return { remote: budget.remote, onsite: budget.onsite };
  const day = days[Math.min(days.length, diffDays(first.date, date)) - 1];
  return { remote: Math.max(0, roundHours(day.remoteLeft)), onsite: Math.max(0, roundHours(day.onsiteLeft)) };
}
