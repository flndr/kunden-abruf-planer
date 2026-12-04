import { describe, expect, test } from 'bun:test';
import { computePlan, r9 } from './plan';
import { G1, G2, G3, G4, G5, input, week } from './fixtures/golden';
import type { Amount, DayResult, Entry, PlanInput, PlanResult } from './types';

const day = (r: PlanResult, date: string): DayResult => {
  const d = r.days.find((x) => x.date === date);
  if (!d) throw new Error(`no day ${date}`);
  return d;
};
/** remote/onsitePlanned/onsiteAuto/internalPlanned/internalAuto of a day */
const split = (d: DayResult) => [d.remote, d.onsitePlanned, d.onsiteAuto, d.internalPlanned, d.internalAuto];
const amt = (a: Amount) => [r6(a.hours), r6(a.days)];
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
const codes = (r: PlanResult) => r.issues.map((i) => i.code);
/** every number anywhere in the result is finite */
const allFinite = (x: unknown): boolean =>
  typeof x === 'number'
    ? Number.isFinite(x)
    : Array.isArray(x)
      ? x.every(allFinite)
      : x && typeof x === 'object'
        ? Object.values(x).every(allFinite)
        : true;
/** Mon 2022-05-02 … Fri 2022-05-06, 8 h × 5 (the ANALYSIS §9.2 example week) */
const may = (remote: number, onsite: number, entries: Entry[] = [], extra: Partial<PlanInput> = {}): PlanInput => ({
  ...input(remote, onsite, '2022-05-02', '2022-05-06', entries),
  ...extra,
});

// ------------------------------------------------------------------------------------------------
// Golden scenarios (docs/ANALYSIS.md §9.3, legacy output in test/legacy-golden/golden.out)
// ------------------------------------------------------------------------------------------------

describe('G1 defaults – must equal legacy exactly', () => {
  const r = computePlan(G1);

  test('budget breakdown ("Abruf")', () => {
    expect(amt(r.figures.budgetTotal)).toEqual([880, 110]);
    expect(amt(r.totals.onsitePlanned)).toEqual([0, 0]);
    expect(amt(r.figures.budgetAfterPlanned)).toEqual([880, 110]); // legacy "= Rest" (VR + R) is 880 too
    expect(amt(r.totals.remote)).toEqual([580, 72.5]);
    expect(amt(r.totals.onsiteAuto)).toEqual([300, 37.5]);
    expect(r.figures.budgetBalance).toEqual({ hours: 0, days: 0 });
  });

  test('time breakdown ("Reststunden")', () => {
    expect(amt(r.totals.total)).toEqual([1472, 184]);
    expect(amt(r.totals.weekendsHolidays)).toEqual([456, 57]);
    expect(amt(r.totals.vacation)).toEqual([0, 0]);
    expect(amt(r.totals.toWork)).toEqual([1016, 127]);
    expect(amt(r.figures.billed)).toEqual([880, 110]);
    expect(amt(r.totals.internalPlanned)).toEqual([0, 0]);
    expect(amt(r.figures.benchBalance)).toEqual([136, 17]);
    // legacy "hidden" values
    expect(amt(r.totals.worked)).toEqual([1016, 127]);
    expect(amt(r.totals.internalAuto)).toEqual([136, 17]);
  });

  test('tiles', () => {
    expect(r.verdict).toBe('short'); // budget fully used (balance 0) but 17 days on the bench
    expect(Math.round(r.figures.benchBalance.days)).toBe(17);
    expect(Math.round(r.figures.benchBalance.hours)).toBe(136);
    expect(r.onsitePerWeek!.days.toFixed(1)).toBe('1.7');
    expect(Math.round(r.onsitePerWeek!.percent)).toBe(34);
  });

  test('per-day values around the remote run-out (2022-08-11 … 08-16)', () => {
    expect(r.days).toHaveLength(184);
    for (const d of ['2022-08-11', '2022-08-12']) expect([day(r, d).kind, ...split(day(r, d))]).toEqual(['work', 8, 0, 0, 0, 0]);
    for (const d of ['2022-08-13', '2022-08-14']) {
      expect(day(r, d).kind).toBe('weekend');
      expect([day(r, d).toWork, day(r, d).worked, ...split(day(r, d))]).toEqual([0, 0, 0, 0, 0, 0, 0]);
    }
    const aug15 = day(r, '2022-08-15'); // Mariä Himmelfahrt, not counted (legacy)
    expect(aug15.kind).toBe('work');
    expect(aug15.holiday).toEqual({ id: 'MARIAHIMMELFAHRT', excluded: true });
    expect([aug15.toWork, aug15.worked, ...split(aug15)]).toEqual([8, 8, 4, 0, 4, 0, 0]);
    expect(aug15.remoteRunsOut).toBe(true);
    expect(aug15.remoteLeft).toBe(0);
    expect(split(day(r, '2022-08-16'))).toEqual([0, 0, 8, 0, 0]);
  });

  test('run-out days', () => {
    // Remote: 2022-08-15 as in legacy. On-site: legacy flags 2022-10-07, the first day
    // *without* budget, because the budget reaches exactly 0 on 10-06 (bug #14).
    expect(r.runOut).toEqual({ remote: '2022-08-15', onsite: '2022-10-06' });
    expect(split(day(r, '2022-10-06'))).toEqual([0, 0, 8, 0, 0]);
    expect(day(r, '2022-10-06').onsiteRunsOut).toBe(true);
    expect(split(day(r, '2022-10-07'))).toEqual([0, 0, 0, 0, 8]);
    expect(r.days.filter((d) => d.remoteRunsOut).map((d) => d.date)).toEqual(['2022-08-15']);
    expect(r.days.filter((d) => d.onsiteRunsOut).map((d) => d.date)).toEqual(['2022-10-06']);
  });

  test('months (legacy headers 168/21, 160/20, 168/21, 184/23, 176/22, 160/20)', () => {
    expect(r.months.map((m) => [m.month, m.hours, m.workdays])).toEqual([
      ['2022-05', 168, 21],
      ['2022-06', 160, 20],
      ['2022-07', 168, 21],
      ['2022-08', 184, 23],
      ['2022-09', 176, 22],
      ['2022-10', 160, 20],
    ]);
    expect(r.months.map((m) => [m.remote, m.onsite, m.internal, m.vacationDays])).toEqual([
      [168, 0, 0, 0],
      [160, 0, 0, 0],
      [168, 0, 0, 0],
      [84, 100, 0, 0],
      [0, 176, 0, 0],
      [0, 24, 136, 0],
    ]);
  });

  test('no issues, weekly figures', () => {
    expect(r.issues).toEqual([]);
    expect(r.weekTotal).toBe(40);
    expect(r.averageDay).toBe(8);
  });
});

describe('G2 mixed entries – fixed values', () => {
  // Legacy: VG 128, VR −8, R 300, Rest 292, ext 36, Saldo 152, tile 3 1.4 / 29 %,
  // remote run-out 08-30, on-site "run-out" 06-01 with vR −8 / xR 16.
  // v2: the weekly on-site day starts on 06-08 (#8), so 06-01 is a remote day → VG 120 = the
  // whole on-site budget, no negative on-site hours (#3), remote runs out 2 working days earlier
  // (08-26, last day that used remote, #14), Saldo unchanged.
  const r = computePlan(G2);

  test('figures', () => {
    expect(amt(r.figures.budgetTotal)).toEqual([420, 52.5]);
    expect(amt(r.totals.onsitePlanned)).toEqual([120, 15]); // legacy 128
    expect(amt(r.figures.budgetAfterPlanned)).toEqual([300, 37.5]);
    expect(amt(r.totals.remote)).toEqual([300, 37.5]);
    expect(amt(r.totals.onsiteAuto)).toEqual([0, 0]); // legacy −8
    expect(amt(r.figures.budgetBalance)).toEqual([0, 0]);
    expect(amt(r.totals.total)).toEqual([976, 122]);
    expect(amt(r.totals.weekendsHolidays)).toEqual([288, 36]);
    expect(amt(r.totals.vacation)).toEqual([80, 10]);
    expect(amt(r.totals.toWork)).toEqual([608, 76]);
    expect(amt(r.figures.billed)).toEqual([420, 52.5]);
    expect(amt(r.totals.internalPlanned)).toEqual([36, 4.5]);
    expect(amt(r.figures.benchBalance)).toEqual([152, 19]);
    expect(amt(r.totals.internalAuto)).toEqual([152, 19]); // legacy 160 (8 h phantom from vR −8)
    expect(r.verdict).toBe('short');
    expect(r.onsitePerWeek!.days.toFixed(1)).toBe('1.4');
    expect(Math.round(r.onsitePerWeek!.percent)).toBe(29);
  });

  test('days', () => {
    expect(split(day(r, '2022-06-01'))).toEqual([8, 0, 0, 0, 0]); // legacy: vG 8, vR −8, xR 16
    expect(split(day(r, '2022-06-08'))).toEqual([0, 8, 0, 0, 0]);
    expect(day(r, '2022-06-06').kind).toBe('holiday'); // Pfingstmontag (weekly internal not applied: starts 06-13)
    expect(split(day(r, '2022-06-13'))).toEqual([6, 0, 0, 2, 0]);
    expect(day(r, '2022-07-05').kind).toBe('internalAllDay');
    expect(split(day(r, '2022-08-26'))).toEqual([6, 0, 0, 0, 2]); // remote run-out; on-site budget fully planned
    expect(split(day(r, '2022-08-29'))).toEqual([0, 0, 0, 2, 6]);
    expect(r.runOut).toEqual({ remote: '2022-08-26', onsite: '2022-09-28' }); // legacy 08-30 / 06-01
    expect(day(r, '2022-08-03').kind).toBe('vacation'); // vacation beats the weekly on-site day
  });

  test('months (legacy August header: 104 h / 23 d)', () => {
    expect(r.months).toEqual([
      { month: '2022-06', workdays: 20, hours: 160, remote: 122, onsite: 32, internal: 6, vacationDays: 0 },
      { month: '2022-07', workdays: 21, hours: 168, remote: 120, onsite: 32, internal: 16, vacationDays: 0 },
      { month: '2022-08', workdays: 13, hours: 104, remote: 58, onsite: 24, internal: 22, vacationDays: 10 },
      { month: '2022-09', workdays: 22, hours: 176, remote: 0, onsite: 32, internal: 144, vacationDays: 0 },
    ]);
  });

  test('a one-off vacation over weekly entries is expected – no overlap issue', () => {
    expect(r.issues).toEqual([]);
  });
});

describe('G3 uneven week, year crossing – fixed values', () => {
  // Legacy: 12-29 rz 2 / vR 7 / xG 3 = 12 h on a 9 h day (bug #1), SZ run-out 01-04 (vR 6, xR 3),
  // externRest 43. v2: 12-29 is rz 2 / vR 4 / xG 3; the on-site budget then lasts exactly until
  // 01-04 and the auto on-site part ends there; externRest 40. All breakdown lines are unchanged.
  const r = computePlan(G3);

  test('figures equal legacy except internalAuto', () => {
    expect(amt(r.figures.budgetTotal)).toEqual([100, 12.5]);
    expect(amt(r.totals.onsitePlanned)).toEqual([9, 1.125]);
    expect(amt(r.figures.budgetAfterPlanned)).toEqual([91, 11.375]);
    expect(amt(r.totals.remote)).toEqual([60, 7.5]);
    expect(amt(r.totals.onsiteAuto)).toEqual([31, 3.875]);
    expect(amt(r.figures.budgetBalance)).toEqual([0, 0]);
    expect(amt(r.totals.total)).toEqual([208, 26]);
    expect(amt(r.totals.weekendsHolidays)).toEqual([64, 8]);
    expect(amt(r.totals.vacation)).toEqual([8, 1]);
    expect(amt(r.totals.toWork)).toEqual([136, 17]);
    expect(amt(r.figures.billed)).toEqual([100, 12.5]);
    expect(amt(r.totals.internalPlanned)).toEqual([3, 0.375]);
    expect(amt(r.figures.benchBalance)).toEqual([33, 4.125]);
    expect(amt(r.totals.worked)).toEqual([143, 17.875]);
    expect(amt(r.totals.internalAuto)).toEqual([40, 5]); // legacy 43
    // every worked hour is accounted for exactly once (legacy: 146 ≠ 143)
    const t = r.totals;
    expect(t.remote.hours + t.onsitePlanned.hours + t.onsiteAuto.hours + t.internalPlanned.hours + t.internalAuto.hours).toBe(143);
    expect(Math.round(r.figures.benchBalance.days)).toBe(4);
    expect(r.onsitePerWeek!.days.toFixed(1)).toBe('2.0');
    expect(Math.round(r.onsitePerWeek!.percent)).toBe(40);
    expect(r.verdict).toBe('short');
  });

  test('days', () => {
    expect(split(day(r, '2022-12-29'))).toEqual([2, 0, 4, 3, 0]); // legacy [2, 0, 7, 3, 0]
    expect(day(r, '2022-12-29').remoteRunsOut).toBe(true);
    expect(day(r, '2022-12-30').kind).toBe('vacation');
    expect(day(r, '2022-12-30').vacation).toBe(8);
    expect(day(r, '2022-12-26').kind).toBe('holiday');
    expect(split(day(r, '2023-01-04'))).toEqual([0, 0, 9, 0, 0]); // legacy [0, 0, 6, 0, 3]
    expect(split(day(r, '2023-01-05'))).toEqual([0, 0, 0, 0, 9]);
    expect(day(r, '2023-01-06').holiday).toEqual({ id: 'HEILIGEDREIKOENIGE', excluded: false });
    expect(split(day(r, '2023-01-10'))).toEqual([0, 9, 0, 0, 0]);
    expect(split(day(r, '2023-01-13'))).toEqual([0, 0, 0, 0, 4]);
    // on-site budget is used last by the planned on-site day (legacy flag: 01-04)
    expect(r.runOut).toEqual({ remote: '2022-12-29', onsite: '2023-01-10' });
  });

  test('months use actual hours (legacy headers 64 h / 9 d and 72 h / 9 d)', () => {
    expect(r.months).toEqual([
      { month: '2022-12', workdays: 8, hours: 67, remote: 60, onsite: 4, internal: 3, vacationDays: 1 },
      { month: '2023-01', workdays: 9, hours: 76, remote: 0, onsite: 36, internal: 40, vacationDays: 0 },
    ]);
  });
});

describe('G4 on-site over-booked – fixed values', () => {
  // Legacy: VG 16 > SZ 8 → budget −8, 08-02 vR −8 / xR 16; 2027-08-15 (Sunday) is a working day
  // (bug #10); 10 h internal on an 8 h day → remote −2 (bug #4). Saldo 66, tile 3 0.4 / 7 %.
  // v2: over-booking reported (8 h), no negative hours; 08-15 is a weekend; internal capped at 8 h.
  const r = computePlan(G4);

  test('figures', () => {
    expect(r.verdict).toBe('overbooked');
    expect(amt(r.figures.onsiteOverbooked)).toEqual([8, 1]);
    expect(amt(r.figures.budgetTotal)).toEqual([108, 13.5]);
    expect(amt(r.totals.onsitePlanned)).toEqual([16, 2]);
    expect(amt(r.figures.budgetAfterPlanned)).toEqual([92, 11.5]);
    expect(amt(r.totals.remote)).toEqual([100, 12.5]);
    expect(amt(r.totals.onsiteAuto)).toEqual([0, 0]); // legacy −8
    expect(amt(r.figures.billed)).toEqual([116, 14.5]); // legacy 108
    expect(amt(r.figures.budgetBalance)).toEqual([-8, -1]); // over-booked by the planned on-site days
    expect(amt(r.totals.weekendsHolidays)).toEqual([64, 8]); // legacy 56 / 7
    expect(amt(r.totals.toWork)).toEqual([176, 22]); // legacy 184
    expect(amt(r.totals.internalPlanned)).toEqual([8, 1]); // legacy 10
    expect(amt(r.figures.benchBalance)).toEqual([52, 6.5]); // legacy 66
    expect(amt(r.totals.internalAuto)).toEqual([52, 6.5]); // legacy 66
    expect(r.onsitePerWeek!.days.toFixed(1)).toBe('0.7'); // legacy 0.4
    expect(Math.round(r.onsitePerWeek!.percent)).toBe(14); // legacy 7
  });

  test('days and issues', () => {
    expect(split(day(r, '2027-08-02'))).toEqual([8, 0, 0, 0, 0]); // legacy rz 8, vR −8, xR 16
    expect(day(r, '2027-08-15').kind).toBe('weekend');
    expect(day(r, '2027-08-15').holiday).toEqual({ id: 'MARIAHIMMELFAHRT', excluded: true });
    expect(day(r, '2027-08-15').toWork).toBe(0);
    expect(split(day(r, '2027-08-10'))).toEqual([0, 0, 0, 8, 0]); // legacy rz −2, xG 10
    expect(split(day(r, '2027-08-23'))).toEqual([4, 0, 0, 0, 4]);
    expect(day(r, '2027-08-05').onsiteLeft).toBe(-8);
    expect(r.runOut).toEqual({ remote: '2027-08-23', onsite: '2027-08-04' });
    expect(r.days.every((d) => split(d).every((x) => x >= 0))).toBe(true);
    expect(r.issues).toEqual([
      { code: 'onsiteOverbooked', amount: 8 },
      { code: 'internalExceedsDay', date: '2027-08-10', entryIds: ['internal-10h'] },
    ]);
  });
});

describe('G5 float residue – fixed values', () => {
  // Legacy tile 1: "nicht ausgeschöpft, 2.842170943040401e-14 h" (bug #5). v2: exactly 0.
  const r = computePlan(G5);

  test('budget balance is exactly 0', () => {
    expect(r.figures.budgetBalance).toEqual({ hours: 0, days: 0 });
    expect(amt(r.figures.budgetTotal)).toEqual([275, 35.714286]);
    expect(amt(r.totals.total)).toEqual([1409.1, 183]);
    expect(amt(r.totals.weekendsHolidays)).toEqual([431.2, 56]);
    expect(amt(r.totals.toWork)).toEqual([977.9, 127]);
    expect(amt(r.figures.benchBalance)).toEqual([702.9, 91.285714]);
    expect(r.figures.benchBalance.hours).toBe(702.9);
    expect(r.verdict).toBe('short');
    expect(r.onsitePerWeek!.days.toFixed(1)).toBe('2.7');
    expect(Math.round(r.onsitePerWeek!.percent)).toBe(55);
  });

  test('run-out splits are clean decimals', () => {
    expect(split(day(r, '2022-05-24'))).toEqual([1.8, 0, 5.9, 0, 0]);
    expect(split(day(r, '2022-06-23'))).toEqual([0, 0, 5.5, 0, 2.2]);
    expect(r.runOut).toEqual({ remote: '2022-05-24', onsite: '2022-06-23' }); // same as legacy
    expect(r.months[0]).toEqual({ month: '2022-05', workdays: 21, hours: 161.7, remote: 125, onsite: 36.7, internal: 0, vacationDays: 0 });
  });
});

// ------------------------------------------------------------------------------------------------
// Focused tests per fix (docs/ANALYSIS.md §9.2)
// ------------------------------------------------------------------------------------------------

describe('#1 partial internal hours on the remote run-out day', () => {
  test('RZ 10, SZ 100, internal 3 h on 05-03 → 2 + 3 + 3 = 8 h, balance 73', () => {
    const r = computePlan(may(10, 100, [{ id: 'x', type: 'internal', start: '2022-05-03', hours: 3 }]));
    expect(split(day(r, '2022-05-03'))).toEqual([2, 0, 3, 3, 0]); // legacy 2 + 6 + 3 = 11
    expect(r.figures.budgetBalance.hours).toBe(73); // legacy 70
    expect(r.figures.benchBalance.hours).toBe(0); // legacy −3
    expect(r.verdict).toBe('leftover');
  });
  test('also on the day after the budget reached exactly 0 (legacy: rz 0 + vR 8 + xG 3 = 11 h)', () => {
    const r = computePlan(may(8, 100, [{ id: 'x', type: 'internal', start: '2022-05-03', hours: 3 }]));
    expect(split(day(r, '2022-05-02'))).toEqual([8, 0, 0, 0, 0]);
    expect(split(day(r, '2022-05-03'))).toEqual([0, 0, 5, 3, 0]);
    expect(r.figures.budgetBalance.hours).toBe(71); // legacy 68
    expect(r.figures.benchBalance.hours).toBe(0); // legacy −3
    expect(r.runOut.remote).toBe('2022-05-02'); // legacy flag: 05-03
  });
});

describe('#2 remote part of the on-site run-out day', () => {
  test('RZ 4, SZ 2 → day 1 = 4 remote + 2 on-site + 2 internal', () => {
    const r = computePlan(may(4, 2));
    expect(split(day(r, '2022-05-02'))).toEqual([4, 0, 2, 0, 2]); // legacy 4 + 2 + 6 = 12
    expect(r.runOut).toEqual({ remote: '2022-05-02', onsite: '2022-05-02' });
    expect(day(r, '2022-05-02').remoteRunsOut && day(r, '2022-05-02').onsiteRunsOut).toBe(true);
    expect(r.totals.internalAuto.hours).toBe(34);
    expect(r.figures.benchBalance.hours).toBe(34);
  });
});

describe('#3 planned on-site above the on-site budget', () => {
  const r = computePlan(may(100, 0, [{ id: 'o', type: 'onsite', start: '2022-05-04' }]));
  test('no negative hours, over-booking reported', () => {
    expect(r.days.every((d) => split(d).every((x) => x >= 0))).toBe(true);
    expect(split(day(r, '2022-05-02'))).toEqual([8, 0, 0, 0, 0]); // legacy vR −8, xR 16
    expect(r.figures.onsiteOverbooked).toEqual({ hours: 8, days: 1 });
    expect(r.issues).toEqual([{ code: 'onsiteOverbooked', amount: 8 }]);
    expect(r.verdict).toBe('overbooked');
    expect(r.figures.budgetBalance.hours).toBe(60); // 100 − 32 remote − 8 on-site
    expect(r.onsitePerWeek).toEqual({ days: 1, percent: 20 }); // legacy "0.0 Tage, 0 %"
    expect(day(r, '2022-05-06').onsiteLeft).toBe(-8);
  });
  test('exactly fully planned is not over-booked', () => {
    const r2 = computePlan(may(100, 8, [{ id: 'o', type: 'onsite', start: '2022-05-04' }]));
    expect(r2.figures.onsiteOverbooked.hours).toBe(0);
    expect(r2.issues).toEqual([]);
    expect(r2.verdict).toBe('leftover');
  });
});

describe('#4 internal hours above the day hours', () => {
  test('10 h on an 8 h day is capped', () => {
    const r = computePlan(may(100, 100, [{ id: 'x', type: 'internal', start: '2022-05-03', hours: 10 }]));
    expect(split(day(r, '2022-05-03'))).toEqual([0, 0, 0, 8, 0]); // legacy remote −2
    expect(r.issues).toEqual([{ code: 'internalExceedsDay', date: '2022-05-03', entryIds: ['x'] }]);
    expect(r.days.every((d) => d.remoteLeft <= 100)).toBe(true);
  });
  test('several partial entries are summed and capped; on-site day too', () => {
    const r = computePlan(
      may(100, 100, [
        { id: 'a', type: 'internal', start: '2022-05-04', hours: 5 },
        { id: 'b', type: 'internal', start: '2022-05-04', hours: 4 },
        { id: 'o', type: 'onsite', start: '2022-05-04' },
        { id: 'c', type: 'internal', start: '2022-05-05', hours: 4 },
        { id: 'd', type: 'internal', start: '2022-05-05', hours: 4 },
      ]),
    );
    expect(split(day(r, '2022-05-04'))).toEqual([0, 0, 0, 8, 0]);
    expect(split(day(r, '2022-05-05'))).toEqual([0, 0, 0, 8, 0]); // exactly 8: no issue
    expect(r.issues).toEqual([{ code: 'internalExceedsDay', date: '2022-05-04', entryIds: ['a', 'b'] }]);
  });
  test('partial internal on a 0 h weekday', () => {
    const r = computePlan({ ...may(100, 100, [{ id: 'x', type: 'internal', start: '2022-05-06', hours: 2 }]), week: week(8, 8, 8, 8, 0) });
    expect(split(day(r, '2022-05-06'))).toEqual([0, 0, 0, 0, 0]);
    expect(codes(r)).toEqual(['internalExceedsDay']);
  });
});

describe('#5 float tolerance', () => {
  test('r9 removes residues and −0', () => {
    expect(r9(2.842170943040401e-14)).toBe(0);
    expect(Object.is(r9(-1e-12), 0)).toBe(true);
    expect(r9(0.1 + 0.2)).toBe(0.3);
  });
  test('verdict uses EPSILON', () => {
    // 0.004 h left over (< EPSILON) is "fits"; the amount itself is kept
    const r = computePlan(may(32, 8.004));
    expect(r.figures.budgetBalance.hours).toBe(0.004);
    expect(r.verdict).toBe('fits');
    const r2 = computePlan(may(40.01, 0));
    expect(r2.verdict).toBe('leftover');
    // 0.004 h missing is "fits" too
    expect(computePlan(may(39.996, 0)).verdict).toBe('fits');
  });
});

describe('#6/#7 invalid input', () => {
  test('NaN / negative / missing numbers become 0', () => {
    const r = computePlan({
      ...may(NaN, -5),
      week: { mon: NaN, tue: -8, wed: 8, thu: Infinity, fri: undefined as unknown as number },
    });
    expect(r.weekTotal).toBe(8);
    expect(r.averageDay).toBe(1.6);
    expect(r.figures.budgetTotal.hours).toBe(0);
    expect(day(r, '2022-05-02').worked).toBe(0);
    expect(day(r, '2022-05-04').worked).toBe(8);
    expect(allFinite(r)).toBe(true);
    expect(r.verdict).toBe('short');
  });

  test('all-zero week: no NaN/Infinity, issue weekZero', () => {
    const r = computePlan({ ...may(10, 10), week: week(0) });
    expect(r.averageDay).toBe(0);
    expect(allFinite(r)).toBe(true);
    expect(codes(r)).toEqual(['weekZero']);
    expect(r.days.every((d) => d.toWork === 0 && d.worked === 0)).toBe(true);
    expect(r.figures.budgetTotal).toEqual({ hours: 20, days: 0 });
    expect(r.onsitePerWeek).toBeNull();
    expect(r.verdict).toBe('leftover');
  });

  test('end before start: empty plan', () => {
    const r = computePlan({ ...may(10, 5, [{ id: 'v', type: 'vacation', start: '2022-05-03' }]), period: { start: '2022-05-06', end: '2022-05-02' } });
    expect(r.days).toEqual([]);
    expect(r.months).toEqual([]);
    expect(Object.values(r.totals).every((a) => a.hours === 0 && a.days === 0)).toBe(true);
    expect(r.figures.budgetBalance.hours).toBe(15);
    expect(r.figures.benchBalance.hours).toBe(0);
    expect(r.onsitePerWeek).toBeNull();
    expect(r.runOut).toEqual({});
    expect(r.verdict).toBe('leftover');
    expect(r.issues).toEqual([{ code: 'endBeforeStart' }, { code: 'entryNoEffect', entryIds: ['v'] }]);
    expect(computePlan({ ...may(0, 0), period: { start: '2022-05-06', end: '2022-05-02' } }).verdict).toBe('fits');
  });

  test('missing / invalid dates and garbage do not throw', () => {
    for (const period of [{ start: '', end: '2022-05-06' }, { start: '2022-02-30', end: '2022-03-01' }, {} as never]) {
      const r = computePlan({ ...may(10, 5), period });
      expect(r.days).toEqual([]);
      expect(codes(r)).toContain('endBeforeStart');
    }
    const r = computePlan({} as PlanInput);
    expect(allFinite(r)).toBe(true);
    expect(codes(r)).toEqual(['endBeforeStart', 'weekZero']);
    const r2 = computePlan({
      ...may(10, 5),
      holidays: { region: 'XX' as never, excluded: null as never },
      entries: [
        null as never,
        { id: 'bad-type', type: 'meeting' as never, start: '2022-05-03' },
        { id: 'bad-date', type: 'vacation', start: '03.05.2022' },
      ],
    });
    expect(r2.days).toHaveLength(5);
    expect(r2.issues.map((i) => i.entryIds)).toEqual([['undefined'], ['bad-type'], ['bad-date']]);
  });

  test('single day period', () => {
    const r = computePlan({ ...may(4, 4), period: { start: '2022-05-04', end: '2022-05-04' } });
    expect(r.days).toHaveLength(1);
    expect(split(r.days[0])).toEqual([4, 0, 4, 0, 0]);
    expect(r.verdict).toBe('fits');
  });
});

describe('#8 weekly entries', () => {
  const wed = (start: string): Entry => ({ id: 'w', type: 'onsite', start, weekly: true });
  const period = { start: '2022-05-02', end: '2022-05-31' };
  test('apply from their own start (legacy: whole period)', () => {
    const r = computePlan({ ...may(500, 500, [wed('2022-05-18')]), period });
    expect(r.days.filter((d) => d.onsitePlanned > 0).map((d) => d.date)).toEqual(['2022-05-18', '2022-05-25']);
    expect(r.days.filter((d) => d.entryIds.length).map((d) => d.date)).toEqual(['2022-05-18', '2022-05-25']);
  });
  test('start before the period: every matching weekday in the period', () => {
    const r = computePlan({ ...may(500, 500, [wed('2022-01-05')]), period });
    expect(r.days.filter((d) => d.onsitePlanned > 0).map((d) => d.date)).toEqual(['2022-05-04', '2022-05-11', '2022-05-18', '2022-05-25']);
  });
  test('start after the period end: no effect', () => {
    const r = computePlan({ ...may(500, 500, [wed('2022-06-01')]), period });
    expect(r.issues).toEqual([{ code: 'entryNoEffect', entryIds: ['w'] }]);
  });
  test('ranges ignore weekly and are clipped to the period', () => {
    const r = computePlan(may(500, 500, [{ id: 'r', type: 'vacation', start: '2022-04-28', end: '2022-05-03', weekly: true }]));
    expect(r.days.filter((d) => d.kind === 'vacation').map((d) => d.date)).toEqual(['2022-05-02', '2022-05-03']);
  });
  test('internal partial hours repeat weekly', () => {
    const r = computePlan({ ...may(500, 500, [{ id: 'm', type: 'internal', start: '2022-05-09', hours: 1.5, weekly: true }]), period });
    expect(r.days.filter((d) => d.internalPlanned > 0).map((d) => [d.date, d.internalPlanned, d.remote])).toEqual([
      ['2022-05-09', 1.5, 6.5],
      ['2022-05-16', 1.5, 6.5],
      ['2022-05-23', 1.5, 6.5],
      ['2022-05-30', 1.5, 6.5],
    ]);
  });
});

describe('#10 weekends and holidays', () => {
  test('excluded holiday on a Sunday is a weekend (2027-08-15)', () => {
    const r = computePlan(input(100, 100, '2027-08-13', '2027-08-16'));
    expect(r.days.map((d) => d.kind)).toEqual(['work', 'weekend', 'weekend', 'work']);
    expect(day(r, '2027-08-15').holiday).toEqual({ id: 'MARIAHIMMELFAHRT', excluded: true });
    expect(r.totals.weekendsHolidays.hours).toBe(16); // legacy 8 (15 Aug a working day with 0 h worked)
    expect(r.totals.toWork.hours).toBe(16);
  });
  test('excluded holiday on a weekday is a working day; counted when not excluded', () => {
    const legacy = computePlan(input(100, 100, '2022-08-15', '2022-08-15'));
    expect(legacy.days[0].kind).toBe('work');
    const counted = computePlan({ ...input(100, 100, '2022-08-15', '2022-08-15'), holidays: { region: 'BY', excluded: [] } });
    expect(counted.days[0].kind).toBe('holiday');
    expect(counted.days[0].holiday).toEqual({ id: 'MARIAHIMMELFAHRT', excluded: false });
    expect(counted.totals.weekendsHolidays.hours).toBe(8);
  });
  test('holiday on a weekend keeps kind weekend but carries the holiday', () => {
    const r = computePlan(input(100, 100, '2022-05-01', '2022-05-01'));
    expect(r.days[0]).toMatchObject({ kind: 'weekend', weekday: 6, holiday: { id: 'TAG_DER_ARBEIT', excluded: false } });
  });
  test('regions: Augsburg 08-08, Berlin 03-08, Saxony Buß- und Bettag', () => {
    const aug8 = (region: 'BY' | 'AUGSBURG') =>
      computePlan({ ...input(100, 100, '2022-08-08', '2022-08-08'), holidays: { region, excluded: [] } }).days[0];
    expect(aug8('BY').kind).toBe('work');
    expect(aug8('BY').holiday).toBeUndefined();
    expect(aug8('AUGSBURG')).toMatchObject({ kind: 'holiday', holiday: { id: 'AUGSBURGER_FRIEDENSFEST', excluded: false } });
    const mar8 = (region: 'BY' | 'BE') =>
      computePlan({ ...input(100, 100, '2024-03-08', '2024-03-08'), holidays: { region, excluded: [] } }).days[0].kind;
    expect(mar8('BY')).toBe('work');
    expect(mar8('BE')).toBe('holiday');
    const sn = computePlan({ ...input(100, 100, '2024-11-20', '2024-11-20'), holidays: { region: 'SN', excluded: [] } });
    expect(sn.days[0].holiday).toEqual({ id: 'BUBETAG', excluded: false });
  });
});

describe('#12 internal hours: undefined = all day, number = partial', () => {
  const one = (hours: unknown, type: Entry['type'] = 'internal') =>
    day(computePlan(may(100, 100, [{ id: 'x', type, start: '2022-05-03', hours: hours as number }])), '2022-05-03');
  test.each([
    ['undefined → all day', undefined, 'internalAllDay', [0, 0, 0, 8, 0]],
    ['0 → partial 0 h', 0, 'work', [8, 0, 0, 0, 0]],
    ['NaN → partial 0 h', NaN, 'work', [8, 0, 0, 0, 0]],
    ['negative → partial 0 h', -3, 'work', [8, 0, 0, 0, 0]],
    ['2.5 → partial', 2.5, 'work', [5.5, 0, 0, 2.5, 0]],
  ])('%s', (_name, hours, kind, values) => {
    const d = one(hours);
    expect(d.kind).toBe(kind as DayResult['kind']);
    expect(split(d)).toEqual(values as number[]);
  });
  test('hours are ignored for vacation and on-site', () => {
    expect(one(3, 'vacation')).toMatchObject({ kind: 'vacation', vacation: 8, worked: 0 });
    expect(split(one(3, 'onsite'))).toEqual([0, 8, 0, 0, 0]);
  });
});

describe('#14 run-out day = last day that used the budget', () => {
  test('RZ 16 runs out on 05-03 (legacy flags 05-04)', () => {
    const r = computePlan(may(16, 100));
    expect(r.runOut.remote).toBe('2022-05-03');
    expect(r.days.map((d) => d.remoteLeft)).toEqual([8, 0, 0, 0, 0]);
    expect(r.days.map((d) => d.remoteRunsOut)).toEqual([false, true, false, false, false]);
    expect(r.days.map((d) => d.onsiteLeft)).toEqual([100, 100, 92, 84, 76]);
    expect(r.runOut.onsite).toBeUndefined();
  });
  test('on-site run-out is chronological: a planned on-site day after the auto on-site end', () => {
    // SZ 16 with 8 h planned on 05-06: auto on-site ends 05-03 (legacy flags 05-04), but the
    // planned day still uses the on-site budget, so it runs out on 05-06.
    const r = computePlan(may(8, 16, [{ id: 'o', type: 'onsite', start: '2022-05-06' }]));
    expect(r.days.map(split)).toEqual([
      [8, 0, 0, 0, 0],
      [0, 0, 8, 0, 0],
      [0, 0, 0, 0, 8],
      [0, 0, 0, 0, 8],
      [0, 8, 0, 0, 0],
    ]);
    expect(r.days.map((d) => d.onsiteLeft)).toEqual([16, 8, 8, 8, 0]);
    expect(r.runOut).toEqual({ remote: '2022-05-02', onsite: '2022-05-06' });
  });
  test('budget 0 or never used up: no run-out', () => {
    expect(computePlan(may(0, 0)).runOut).toEqual({});
    expect(computePlan(may(100, 100)).runOut).toEqual({});
  });
  test('run-out on a weekday after a weekend keeps balances on the weekend', () => {
    const r = computePlan(input(44, 0, '2022-05-02', '2022-05-10'));
    expect(r.runOut.remote).toBe('2022-05-09');
    expect(day(r, '2022-05-07').remoteLeft).toBe(4);
    expect(split(day(r, '2022-05-09'))).toEqual([4, 0, 0, 0, 4]);
  });
});

describe('precedence and entries', () => {
  test('holiday > vacation > internal all day > on-site > remote', () => {
    const r = computePlan(
      input(500, 500, '2022-05-25', '2022-05-31', [
        { id: 'v', type: 'vacation', start: '2022-05-26', end: '2022-05-27' }, // 05-26 Ascension
        { id: 'i', type: 'internal', start: '2022-05-27', end: '2022-05-30' },
        { id: 'o', type: 'onsite', start: '2022-05-25', end: '2022-05-31' },
      ]),
    );
    expect(r.days.map((d) => d.kind)).toEqual(['work', 'holiday', 'vacation', 'weekend', 'weekend', 'internalAllDay', 'work']);
    expect(split(day(r, '2022-05-25'))).toEqual([0, 8, 0, 0, 0]);
    expect(split(day(r, '2022-05-30'))).toEqual([0, 0, 0, 8, 0]);
    expect(day(r, '2022-05-27').entryIds).toEqual(['v', 'i', 'o']);
    expect(day(r, '2022-05-28').entryIds).toEqual(['i', 'o']); // entries without effect still listed
    expect(r.issues).toEqual([
      { code: 'entryOverlap', date: '2022-05-27', entryIds: ['v', 'i', 'o'] },
      { code: 'entryOverlap', date: '2022-05-30', entryIds: ['i', 'o'] },
    ]);
  });

  test('overlap rules: one-off over weekly is silent, weekly over one-off is reported', () => {
    const base = (entries: Entry[]) => computePlan(input(500, 500, '2022-05-02', '2022-05-13', entries)).issues;
    // one-off on-site + weekly internal all day on the same Wednesday → internal (weekly) wins over a one-off: reported
    expect(base([
      { id: 'iw', type: 'internal', start: '2022-05-04', weekly: true },
      { id: 'o', type: 'onsite', start: '2022-05-11' },
    ])).toEqual([{ code: 'entryOverlap', date: '2022-05-11', entryIds: ['iw', 'o'] }]);
    // one-off internal all day over a weekly on-site day → silent
    expect(base([
      { id: 'ow', type: 'onsite', start: '2022-05-04', weekly: true },
      { id: 'i', type: 'internal', start: '2022-05-11' },
    ])).toEqual([]);
    // two one-offs → reported
    expect(base([
      { id: 'v', type: 'vacation', start: '2022-05-05' },
      { id: 'o', type: 'onsite', start: '2022-05-05' },
    ])).toEqual([{ code: 'entryOverlap', date: '2022-05-05', entryIds: ['v', 'o'] }]);
  });

  test('partial internal + on-site is legitimate: on-site = H − E, no overlap issue', () => {
    const r = computePlan(
      may(100, 100, [
        { id: 'o', type: 'onsite', start: '2022-05-03' },
        { id: 'x', type: 'internal', start: '2022-05-03', hours: 2 },
      ]),
    );
    expect(split(day(r, '2022-05-03'))).toEqual([0, 6, 0, 2, 0]);
    expect(r.issues).toEqual([]);
  });

  test('internal all day is not part of the budget passes', () => {
    const r = computePlan(may(8, 0, [{ id: 'x', type: 'internal', start: '2022-05-02' }]));
    expect(split(day(r, '2022-05-02'))).toEqual([0, 0, 0, 8, 0]);
    expect(split(day(r, '2022-05-03'))).toEqual([8, 0, 0, 0, 0]);
    expect(r.runOut.remote).toBe('2022-05-03');
  });

  test('#13 entries on weekends/holidays have no effect (Fri–Mon vacation = 2 days)', () => {
    const r = computePlan(input(500, 500, '2022-05-02', '2022-05-31', [{ id: 'v', type: 'vacation', start: '2022-05-06', end: '2022-05-09' }]));
    expect(r.totals.vacation).toEqual({ hours: 16, days: 2 });
    expect(r.issues).toEqual([]);
  });

  test('entryNoEffect: weekend, holiday, outside the period', () => {
    const r = computePlan(
      input(500, 500, '2022-05-02', '2022-05-31', [
        { id: 'sat', type: 'onsite', start: '2022-05-07' },
        { id: 'asc', type: 'vacation', start: '2022-05-26' },
        { id: 'out', type: 'internal', start: '2022-06-01' },
        { id: 'we', type: 'vacation', start: '2022-05-14', end: '2022-05-15' },
        { id: 'ok', type: 'onsite', start: '2022-05-06' },
        { id: 'rev', type: 'onsite', start: '2022-05-06', end: '2022-05-04' },
      ]),
    );
    expect(r.issues.map((i) => i.entryIds![0])).toEqual(['sat', 'asc', 'out', 'we', 'rev']);
    expect(r.issues.every((i) => i.code === 'entryNoEffect')).toBe(true);
  });

  test('excluded holiday counts as a weekday for entryNoEffect', () => {
    const r = computePlan(input(500, 500, '2022-08-01', '2022-08-31', [{ id: 'v', type: 'vacation', start: '2022-08-15' }]));
    expect(day(r, '2022-08-15').kind).toBe('vacation');
    expect(r.issues).toEqual([]);
  });

  test('two vacation entries on the same day are not an overlap', () => {
    const r = computePlan(
      may(100, 100, [
        { id: 'a', type: 'vacation', start: '2022-05-03' },
        { id: 'b', type: 'vacation', start: '2022-05-02', end: '2022-05-04' },
      ]),
    );
    expect(r.issues).toEqual([]);
    expect(r.totals.vacation.days).toBe(3);
  });
});

describe('#11 average vs per-weekday hours (kept on purpose)', () => {
  test('Mon–Thu 10 h, Fri 0, Mon–Wed period → bench −6', () => {
    const r = computePlan({ ...input(100, 0, '2022-05-02', '2022-05-04'), week: week(10, 10, 10, 10, 0) });
    expect(r.averageDay).toBe(8);
    expect(r.figures.benchBalance.hours).toBe(-6);
    expect(r.totals.toWork.hours).toBe(24);
    expect(r.figures.billed.hours).toBe(30);
    expect(r.verdict).toBe('leftover');
  });
});

describe('verdict', () => {
  test.each([
    [40, 0, 'fits'],
    [20, 20, 'fits'],
    [41, 0, 'leftover'],
    [39, 0, 'short'],
  ] as const)('RZ %d SZ %d → %s', (remote, onsite, verdict) => {
    expect(computePlan(may(remote, onsite)).verdict).toBe(verdict);
  });
});

describe('performance', () => {
  test('10-year period with many entries stays fast', () => {
    const entries: Entry[] = [];
    for (let i = 0; i < 200; i++) {
      entries.push({ id: `w${i}`, type: (['vacation', 'onsite', 'internal'] as const)[i % 3], start: `2020-0${1 + (i % 9)}-1${i % 10}`, weekly: true, hours: i % 2 ? 1 : undefined });
      entries.push({ id: `r${i}`, type: 'vacation', start: `2021-0${1 + (i % 9)}-0${1 + (i % 9)}`, end: `2021-0${1 + (i % 9)}-2${i % 10}` });
    }
    const t0 = performance.now();
    const r = computePlan({ ...input(5000, 5000, '2020-01-01', '2029-12-31', entries) });
    expect(r.days).toHaveLength(3653);
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});

// ------------------------------------------------------------------------------------------------
// Half working days: 24.12. and 31.12. on Mon–Fri (owner rule 2026-12-04, docs/ENGINE.md)
// ------------------------------------------------------------------------------------------------

describe('half working days (24.12. / 31.12.)', () => {
  // Mon 2026-12-21 … Fri 2027-01-01. 24.12. and 31.12. are Thursdays, 25.12. and 1.1. holidays.
  // Workdays: 21–23, 24 (½), 28–30, 31 (½) → 6 + 2 × ½ = 7 days.
  const xmas = (entries: Entry[] = [], extra: Partial<PlanInput> = {}, w = week(8)): PlanInput => ({
    ...input(1000, 0, '2026-12-21', '2027-01-01', entries, w),
    ...extra,
  });
  const total = (r: PlanResult) => r6(r.totals.weekendsHolidays.hours + r.totals.vacation.hours + r.totals.toWork.hours);

  test('count half by default: hours, toWork and the halfDay flag', () => {
    const r = computePlan(xmas());
    for (const date of ['2026-12-24', '2026-12-31']) {
      const d = day(r, date);
      expect(d.kind).toBe('work');
      expect(d.halfDay).toEqual({ id: date.endsWith('24') ? 'HEILIGABEND' : 'SILVESTER', excluded: false });
      expect([d.toWork, d.worked, d.remote]).toEqual([4, 4, 4]);
    }
    expect(day(r, '2026-12-23').halfDay).toBeUndefined();
    expect(amt(r.totals.toWork)).toEqual([56, 7]);
    expect(amt(r.totals.remote)).toEqual([56, 7]);
    expect(r6(r.figures.budgetBalance.hours)).toBe(944);
    // the other halves go to "weekends & holidays", so the breakdown still adds up
    expect(total(r)).toBe(r6(r.totals.total.hours));
    expect(r.months.find((m) => m.month === '2026-12')!.workdays).toBe(7);
  });

  test('excluded → full days, exactly as legacy', () => {
    const r = computePlan(xmas([], { holidays: { region: 'BY', excluded: ['MARIAHIMMELFAHRT', 'HEILIGABEND', 'SILVESTER'] } }));
    expect(day(r, '2026-12-24').halfDay).toEqual({ id: 'HEILIGABEND', excluded: true });
    expect([day(r, '2026-12-24').toWork, day(r, '2026-12-24').worked]).toEqual([8, 8]);
    expect(amt(r.totals.toWork)).toEqual([64, 8]);
    expect(total(r)).toBe(r6(r.totals.total.hours));
  });

  test('one excluded, the other counts', () => {
    const r = computePlan(xmas([], { holidays: { region: 'BY', excluded: ['SILVESTER'] } }));
    expect(day(r, '2026-12-24').worked).toBe(4);
    expect(day(r, '2026-12-31').worked).toBe(8);
    expect(amt(r.totals.toWork)).toEqual([60, 7.5]);
  });

  test('time off on both half days = one vacation day', () => {
    const r = computePlan(
      xmas([
        { id: 'a', type: 'vacation', start: '2026-12-24' },
        { id: 'b', type: 'vacation', start: '2026-12-31' },
      ]),
    );
    expect(day(r, '2026-12-24').vacation).toBe(4);
    expect(amt(r.totals.vacation)).toEqual([8, 1]);
    expect(amt(r.totals.toWork)).toEqual([48, 6]);
    expect(total(r)).toBe(r6(r.totals.total.hours));
    expect(r.months.find((m) => m.month === '2026-12')!.vacationDays).toBe(1);
  });

  test('a vacation range over the holidays costs 7 days (21.–23. + 28.–30. + 2 × ½)', () => {
    const r = computePlan(xmas([{ id: 'v', type: 'vacation', start: '2026-12-21', end: '2026-12-31' }]));
    expect(amt(r.totals.vacation)).toEqual([56, 7]);
    expect(amt(r.totals.toWork)).toEqual([0, 0]);
  });

  test('uneven week: the weekday is halved, the average day too', () => {
    // Mon–Wed, Fri 8 h, Thu 10 h → A = 8.4; Thu 24.12. → worked 5, toWork 4.2
    const r = computePlan(xmas([], {}, week(8, 8, 8, 10, 8)));
    const d = day(r, '2026-12-24');
    expect([d.worked, r6(d.toWork), d.remote]).toEqual([5, 4.2, 5]);
    expect(total(r)).toBe(r6(r.totals.total.hours));
  });

  test('internal all day and partial internal are halved / capped at the half day', () => {
    const all = computePlan(xmas([{ id: 'i', type: 'internal', start: '2026-12-24' }]));
    expect(split(day(all, '2026-12-24'))).toEqual([0, 0, 0, 4, 0]);
    const partial = computePlan(xmas([{ id: 'p', type: 'internal', start: '2026-12-31', hours: 6 }]));
    expect(split(day(partial, '2026-12-31'))).toEqual([0, 0, 0, 4, 0]);
    expect(codes(partial)).toContain('internalExceedsDay');
  });

  test('on-site on a half day takes half the on-site hours', () => {
    const r = computePlan({ ...xmas([{ id: 'o', type: 'onsite', start: '2026-12-24' }]), budget: { remote: 1000, onsite: 100 } });
    expect(day(r, '2026-12-24').onsitePlanned).toBe(4);
    expect(r6(r.totals.onsitePlanned.hours)).toBe(4);
  });

  test('on a weekend the date is just a weekend', () => {
    // 24.12.2022 Sat, 31.12.2022 Sat
    const r = computePlan(input(100, 0, '2022-12-19', '2022-12-31'));
    expect(day(r, '2022-12-24').halfDay).toBeUndefined();
    expect(day(r, '2022-12-24').kind).toBe('weekend');
    expect(amt(r.totals.toWork)).toEqual([72, 9]); // 19–23 + 27–30 (26.12. is a holiday)
  });
});
