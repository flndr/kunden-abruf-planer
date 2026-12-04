/**
 * KAP calculation engine: `computePlan(input) → PlanResult`.
 *
 * Re-implements the 2022 `CalculatorStore.zusammenfassung` (docs/ANALYSIS.md §9.1)
 * with the deliberate bug fixes listed in docs/ENGINE.md. Pure: no React, no
 * globals, no `Date` objects in the result; dates are ISO strings (UTC arithmetic).
 */
import { eachDay, isISODate, monthOf, weekdayOf } from './dates';
import { expandEntries, sanitizeHours, type ExpandedEntry } from './expand';
import { halfDayOf, isRegion, listHolidays, type HolidayInfo } from './holidays';
import type {
  Amount,
  DayKind,
  DayResult,
  Figures,
  HolidayId,
  ISODate,
  Issue,
  MonthSummary,
  PlanInput,
  PlanResult,
  Region,
  Totals,
  Verdict,
} from './types';
import { EPSILON, WEEKDAYS } from './types';

/**
 * Round budget arithmetic to 1e-9 h so float residues (legacy bug #5, e.g.
 * 2.842e-14) become exactly 0. Also normalises −0 to 0.
 */
export function r9(x: number): number {
  const v = Math.round(x * 1e9) / 1e9;
  return v === 0 ? 0 : v;
}

const sum = (xs: readonly number[]): number => r9(xs.reduce((a, b) => a + b, 0));

interface Holidays {
  /** holiday shown on the date (a counting one if several fall on it) */
  shown?: { id: HolidayId; excluded: boolean };
  /** a non-excluded holiday falls on the date */
  counts: boolean;
}

function holidayIndex(region: Region, start: ISODate, end: ISODate, excluded: ReadonlySet<string>) {
  const byDate = new Map<ISODate, Holidays>();
  const list: HolidayInfo[] = listHolidays(region, start, end);
  for (const h of list) {
    const isExcluded = excluded.has(h.id);
    const cur = byDate.get(h.date) ?? { counts: false };
    if (!cur.shown || (cur.shown.excluded && !isExcluded)) cur.shown = { id: h.id, excluded: isExcluded };
    if (!isExcluded) cur.counts = true;
    byDate.set(h.date, cur);
  }
  return byDate;
}

/** Weight of a day when counting working / vacation days: ½ on a counting half working day, else 1. */
export function dayWeight(d: Pick<DayResult, 'halfDay'>): number {
  return d.halfDay && !d.halfDay.excluded ? 0.5 : 1;
}

export function computePlan(input: PlanInput): PlanResult {
  // ---- sanitise inputs (legacy bugs #6, #7) -------------------------------------------------
  const budgetRemote = sanitizeHours(input?.budget?.remote);
  const budgetOnsite = sanitizeHours(input?.budget?.onsite);
  const week = WEEKDAYS.map((w) => sanitizeHours(input?.week?.[w]));
  const weekTotal = r9(week.reduce((a, b) => a + b, 0));
  /** A – the average day */
  const averageDay = weekTotal / 5;
  const toDays = (hours: number) => (averageDay > 0 ? hours / averageDay : 0);
  const amount = (hours: number): Amount => ({ hours, days: toDays(hours) });

  const region: Region = isRegion(input?.holidays?.region) ? input.holidays.region : 'BUND';
  const excluded = new Set<string>(
    Array.isArray(input?.holidays?.excluded) ? input.holidays.excluded.map(String) : [],
  );
  const entries = Array.isArray(input?.entries) ? input.entries : [];

  const start = input?.period?.start;
  const end = input?.period?.end;
  const periodValid = isISODate(start) && isISODate(end) && start <= end;

  const issues: Issue[] = [];
  if (!periodValid) issues.push({ code: 'endBeforeStart' });
  if (!(averageDay > 0)) issues.push({ code: 'weekZero' });

  const dates = periodValid ? eachDay(start, end) : [];
  const holidays = periodValid ? holidayIndex(region, start, end, excluded) : new Map<ISODate, Holidays>();
  const { byDate: entriesByDate, datesOf } = periodValid
    ? expandEntries(entries, start, end)
    : { byDate: new Map<ISODate, ExpandedEntry[]>(), datesOf: entries.map(() => [] as ISODate[]) };

  /** Mon–Fri and not a (counting) holiday — the only days entries can affect (#10, #13). */
  const isWorkdayDate = (date: ISODate) => weekdayOf(date) < 5 && !holidays.get(date)?.counts;

  // ---- classify days and base values (precedence weekend/holiday > vacation > internal all day > on-site > remote)
  const perDateIssues: Issue[] = [];
  const days: DayResult[] = dates.map((date) => {
    const weekday = weekdayOf(date);
    const hol = holidays.get(date);
    const list = entriesByDate.get(date) ?? [];
    // Half working day (24.12./31.12. on Mon–Fri, owner rule): every amount of the day × ½.
    const halfId = weekday < 5 && !hol?.counts ? halfDayOf(date) : undefined;
    const half = halfId !== undefined && !excluded.has(halfId);
    const f = half ? 0.5 : 1;
    const H = weekday < 5 ? r9(week[weekday] * f) : 0;
    const A = r9(averageDay * f);

    let vacation = false;
    let onsite = false;
    let internalAllDay = false;
    let E = 0;
    for (const e of list) {
      if (e.type === 'vacation') vacation = true;
      else if (e.type === 'onsite') onsite = true;
      else if (e.hours === undefined) internalAllDay = true;
      else E += e.hours;
    }
    E = r9(E);

    let kind: DayKind;
    if (weekday >= 5) kind = 'weekend';
    else if (hol?.counts) kind = 'holiday';
    else if (vacation) kind = 'vacation';
    else if (internalAllDay) kind = 'internalAllDay';
    else kind = 'work';

    const day: DayResult = {
      date,
      weekday,
      kind,
      toWork: 0,
      worked: 0,
      vacation: 0,
      remote: 0,
      onsitePlanned: 0,
      onsiteAuto: 0,
      internalPlanned: 0,
      internalAuto: 0,
      remoteLeft: 0,
      onsiteLeft: 0,
      remoteRunsOut: false,
      onsiteRunsOut: false,
      entryIds: list.map((e) => e.id),
    };
    if (hol?.shown) day.holiday = { ...hol.shown };
    if (halfId !== undefined) day.halfDay = { id: halfId, excluded: !half };

    if (kind === 'vacation') {
      day.vacation = A;
    } else if (kind === 'internalAllDay') {
      day.toWork = A;
      day.worked = H;
      day.internalPlanned = H;
    } else if (kind === 'work') {
      day.toWork = A;
      day.worked = H;
      if (E > r9(H)) {
        // #4: cap partial internal hours at the day's hours
        perDateIssues.push({
          code: 'internalExceedsDay',
          date,
          entryIds: list.filter((e) => e.type === 'internal' && e.hours !== undefined).map((e) => e.id),
        });
        E = H;
      }
      day.internalPlanned = E;
      if (onsite) day.onsitePlanned = r9(H - E);
      else day.remote = r9(H - E);
    }

    // Overlaps that matter: only on Mon–Fri non-holidays (elsewhere entries have no effect).
    // A conflicting pair is (vacation, anything else) or (internal all day, on-site); the first
    // one wins by precedence. A one-off entry overriding a weekly routine (e.g. a vacation over
    // the weekly on-site day) is expected and not reported.
    if (kind !== 'weekend' && kind !== 'holiday' && list.length > 1) {
      const rank = (e: ExpandedEntry) =>
        e.type === 'vacation' ? 0 : e.type === 'internal' && e.hours === undefined ? 1 : e.type === 'onsite' ? 2 : 3;
      const conflicts = (w: ExpandedEntry, l: ExpandedEntry) =>
        (rank(w) === 0 && rank(l) > 0) || (rank(w) === 1 && rank(l) === 2);
      const reported = list.some((a) =>
        list.some((b) => a !== b && conflicts(a, b) && !(!a.weekly && b.weekly)),
      );
      if (reported) perDateIssues.push({ code: 'entryOverlap', date, entryIds: [...new Set(day.entryIds)] });
    }
    return day;
  });

  // Days that take part in the budget passes (legacy: not F, not U, not X).
  const passDays = days.filter((d) => d.kind === 'work');

  // ---- remote pass (RZ): remote first; the rest becomes on-site ----------------------------
  {
    let R = budgetRemote;
    let full = false;
    for (const d of passDays) {
      const r0 = d.remote;
      if (R >= r0) {
        R = r9(R - r0);
      } else if (!full) {
        full = true;
        d.remote = R;
        d.onsiteAuto = r9(r0 - R); // #1: was H − R (double counted partial internal hours)
        R = 0;
      } else {
        d.onsiteAuto = r0;
        d.remote = 0;
      }
    }
  }

  // ---- on-site pass (SZ): planned on-site is reserved up front; the rest becomes internal --
  const plannedOnsite = sum(days.map((d) => d.onsitePlanned));
  const S0 = r9(budgetOnsite - plannedOnsite);
  const onsiteOverbooked = S0 < 0 ? -S0 : 0; // #3: no negative budget, report instead
  {
    let S = Math.max(0, S0);
    let full = false;
    for (const d of passDays) {
      const v0 = d.onsiteAuto;
      if (S >= v0) {
        S = r9(S - v0);
      } else if (!full) {
        full = true;
        d.onsiteAuto = S;
        d.internalAuto = r9(v0 - S); // #2: was H − S (ignored the remote part of the day)
        S = 0;
      } else {
        d.internalAuto = v0;
        d.onsiteAuto = 0;
      }
    }
  }
  if (onsiteOverbooked > EPSILON) {
    issues.push({ code: 'onsiteOverbooked', amount: onsiteOverbooked });
  }

  // ---- running balances and run-out days (#14) ---------------------------------------------
  let remoteUsed = 0;
  let onsiteUsed = 0;
  const runOut: PlanResult['runOut'] = {};
  for (const d of days) {
    remoteUsed += d.remote;
    onsiteUsed += d.onsitePlanned + d.onsiteAuto;
    d.remoteLeft = r9(budgetRemote - remoteUsed);
    d.onsiteLeft = r9(budgetOnsite - onsiteUsed);
    if (runOut.remote === undefined && d.remote > EPSILON && d.remoteLeft <= EPSILON) {
      d.remoteRunsOut = true;
      runOut.remote = d.date;
    }
    if (runOut.onsite === undefined && d.onsitePlanned + d.onsiteAuto > EPSILON && d.onsiteLeft <= EPSILON) {
      d.onsiteRunsOut = true;
      runOut.onsite = d.date;
    }
  }

  // ---- totals --------------------------------------------------------------------------------
  const count = (kinds: DayKind[]) => days.filter((d) => kinds.includes(d.kind)).length;
  const working = days.filter((d) => d.kind === 'work' || d.kind === 'internalAllDay');
  // Counting half days: their other half moves to "weekends & holidays", so
  // total = weekendsHolidays + vacation + toWork keeps adding up. Without half days these are
  // exactly the legacy formulas (A × count).
  const isHalf = (d: DayResult) => d.halfDay !== undefined && !d.halfDay.excluded;
  const halfWorking = working.filter(isHalf).length;
  const halfVacation = days.filter((d) => d.kind === 'vacation' && isHalf(d)).length;
  const totalOf = (key: 'toWork' | 'worked' | 'remote' | 'onsitePlanned' | 'onsiteAuto' | 'internalPlanned' | 'internalAuto') =>
    amount(sum(working.map((d) => d[key])));
  const totals: Totals = {
    total: amount(r9(averageDay * days.length)),
    weekendsHolidays: amount(r9(averageDay * (count(['weekend', 'holiday']) + 0.5 * (halfWorking + halfVacation)))),
    vacation: amount(r9(averageDay * (count(['vacation']) - 0.5 * halfVacation))),
    toWork: amount(r9(averageDay * (working.length - 0.5 * halfWorking))),
    worked: totalOf('worked'),
    remote: totalOf('remote'),
    onsitePlanned: totalOf('onsitePlanned'),
    onsiteAuto: totalOf('onsiteAuto'),
    internalPlanned: totalOf('internalPlanned'),
    internalAuto: totalOf('internalAuto'),
  };

  // ---- figures -------------------------------------------------------------------------------
  const budgetTotal = r9(budgetRemote + budgetOnsite);
  const billed = r9(totals.onsitePlanned.hours + totals.onsiteAuto.hours + totals.remote.hours);
  const figures: Figures = {
    budgetTotal: amount(budgetTotal),
    billed: amount(billed),
    budgetAfterPlanned: amount(r9(budgetTotal - totals.onsitePlanned.hours)),
    budgetBalance: amount(r9(budgetTotal - billed)),
    benchBalance: amount(r9(totals.toWork.hours - billed - totals.internalPlanned.hours)),
    onsiteOverbooked: amount(onsiteOverbooked),
  };

  const verdict: Verdict =
    figures.onsiteOverbooked.hours > EPSILON
      ? 'overbooked'
      : figures.benchBalance.hours > EPSILON
        ? 'short'
        : figures.budgetBalance.hours > EPSILON
          ? 'leftover'
          : 'fits';

  // ---- on-site days per week (stat tile 3) --------------------------------------------------
  const onsiteDays = totals.onsiteAuto.days + totals.onsitePlanned.days;
  const billedDays = totals.remote.days + onsiteDays;
  const onsitePerWeek =
    billed > EPSILON && billedDays > 0
      ? { days: (5 * onsiteDays) / billedDays, percent: (100 * onsiteDays) / billedDays }
      : null;

  // ---- months (#18) --------------------------------------------------------------------------
  const months: MonthSummary[] = [];
  for (const d of days) {
    const m = monthOf(d.date);
    let ms = months[months.length - 1];
    if (!ms || ms.month !== m) {
      ms = { month: m, workdays: 0, hours: 0, remote: 0, onsite: 0, internal: 0, vacationDays: 0 };
      months.push(ms);
    }
    const weight = isHalf(d) ? 0.5 : 1;
    if (d.kind === 'work' || d.kind === 'internalAllDay') {
      ms.workdays += weight;
      ms.hours += d.worked;
      ms.remote += d.remote;
      ms.onsite += d.onsitePlanned + d.onsiteAuto;
      ms.internal += d.internalPlanned + d.internalAuto;
    } else if (d.kind === 'vacation') {
      ms.vacationDays += weight;
    }
  }
  for (const ms of months) {
    ms.hours = r9(ms.hours);
    ms.remote = r9(ms.remote);
    ms.onsite = r9(ms.onsite);
    ms.internal = r9(ms.internal);
  }

  // ---- entry issues --------------------------------------------------------------------------
  issues.push(...perDateIssues);
  entries.forEach((entry, i) => {
    if (!datesOf[i].some(isWorkdayDate)) {
      issues.push({ code: 'entryNoEffect', entryIds: [String(entry?.id)] });
    }
  });

  return {
    weekTotal,
    averageDay,
    days,
    totals,
    figures,
    verdict,
    runOut,
    onsitePerWeek,
    months,
    issues,
  };
}
