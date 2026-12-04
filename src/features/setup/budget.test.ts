import { describe, expect, test } from 'bun:test';
import { computePlan, type PlanInput } from '../../engine';
import {
  checkInDate, expectedLeft, initialShare, isStale, roundHours, roundShare, shareOf, splitByShare, switchMode,
  toBudgetValue, withShare, withTotal, type BudgetValue,
} from './budget';

describe('roundHours', () => {
  test('0.01 h, half up, without binary residue', () => {
    expect(roundHours(1.005)).toBe(1.01);
    expect(roundHours(132.004)).toBe(132);
    expect(roundHours(0.1 + 0.2)).toBe(0.3);
    expect(Object.is(roundHours(-0.001), 0)).toBe(true); // no −0
    expect(roundHours(Number.NaN)).toBe(0);
  });
});

describe('splitByShare', () => {
  test('splits a total by the on-site share', () => {
    expect(splitByShare(880, 15)).toEqual({ remote: 748, onsite: 132 });
    expect(splitByShare(1000, 12.5)).toEqual({ remote: 875, onsite: 125 });
    expect(splitByShare(333, 10)).toEqual({ remote: 299.7, onsite: 33.3 });
    expect(splitByShare(100.5, 1)).toEqual({ remote: 99.49, onsite: 1.01 }); // 1.005 rounds up
    expect(splitByShare(880, 0)).toEqual({ remote: 880, onsite: 0 });
    expect(splitByShare(880, 100)).toEqual({ remote: 0, onsite: 880 });
  });

  test('clamps the share and the total, never NaN', () => {
    expect(splitByShare(880, 150)).toEqual({ remote: 0, onsite: 880 });
    expect(splitByShare(880, -5)).toEqual({ remote: 880, onsite: 0 });
    expect(splitByShare(880, Number.NaN)).toEqual({ remote: 880, onsite: 0 });
    expect(splitByShare(-10, 20)).toEqual({ remote: 0, onsite: 0 });
    expect(splitByShare(Number.POSITIVE_INFINITY, 20)).toEqual({ remote: 0, onsite: 0 });
  });

  test('parts are ≥ 0, have at most 2 decimals and add up to the total', () => {
    for (let total = 0; total <= 1200; total += 13.25) {
      for (const share of [0, 1, 5, 7.5, 10, 12.5, 15, 20, 33.3, 33.33, 50, 66.7, 99, 100]) {
        const { remote, onsite } = splitByShare(total, share);
        expect(remote).toBeGreaterThanOrEqual(0);
        expect(onsite).toBeGreaterThanOrEqual(0);
        expect(roundHours(remote)).toBe(remote);
        expect(roundHours(onsite)).toBe(onsite);
        expect(remote + onsite).toBeCloseTo(total, 9);
        expect(Math.abs(onsite - (total * share) / 100)).toBeLessThanOrEqual(0.005 + 1e-9);
      }
    }
  });
});

describe('shareOf / roundShare / initialShare', () => {
  test('shareOf is the unrounded on-site share, 0 without budget', () => {
    expect(shareOf(748, 132)).toBeCloseTo(15, 12);
    expect(shareOf(580, 300)).toBeCloseTo(34.0909, 4);
    expect(shareOf(0, 0)).toBe(0);
    expect(shareOf(0, 10)).toBe(100);
    expect(shareOf(Number.NaN, 10)).toBe(100);
  });

  test('roundShare: 0.1 %, clamped', () => {
    expect(roundShare(34.0909)).toBe(34.1);
    expect(roundShare(15.000000000000002)).toBe(15);
    expect(roundShare(100 / 3)).toBe(33.3);
    expect(roundShare(120)).toBe(100);
  });

  test('initialShare keeps a stored share that reproduces the hours', () => {
    expect(initialShare(875, 125, 12.5)).toBe(12.5);
    expect(initialShare(200, 100, 100 / 3)).toBe(100 / 3);
    expect(initialShare(748, 132, 15)).toBe(15);
  });

  test('initialShare derives a rounded share otherwise, keeps the stored one without budget', () => {
    expect(initialShare(580, 300, 0)).toBe(34.1);
    expect(initialShare(580, 300, 20)).toBe(34.1);
    expect(initialShare(0, 0, 20)).toBe(20);
    expect(initialShare(0, 0, 150)).toBe(100);
  });
});

describe('mode switching and share-mode edits', () => {
  const split: BudgetValue = { remote: 580, onsite: 300, mode: 'split', onsiteShare: 0 };

  test('switching modes never changes the hours', () => {
    for (const [remote, onsite] of [[580, 300], [748, 132], [0, 0], [0, 50], [123.45, 6.78], [1000.01, 0.01]]) {
      for (const stored of [0, 15, 33.33, 100]) {
        const v: BudgetValue = { remote, onsite, mode: 'split', onsiteShare: stored };
        const share = switchMode(v, 'share');
        expect(share.mode).toBe('share');
        expect([share.remote, share.onsite]).toEqual([remote, onsite]);
        const back = switchMode(share, 'split');
        expect(back.mode).toBe('split');
        expect([back.remote, back.onsite]).toEqual([remote, onsite]);
        expect(back.onsiteShare).toBe(share.onsiteShare); // share → split keeps the share
      }
    }
  });

  test('split → share derives the share for display only', () => {
    expect(switchMode(split, 'share')).toEqual({ remote: 580, onsite: 300, mode: 'share', onsiteShare: 34.1 });
    expect(switchMode(split, 'split')).toBe(split);
  });

  test('edits in share mode re-split the total', () => {
    const share = switchMode({ remote: 748, onsite: 132, mode: 'split', onsiteShare: 0 }, 'share');
    expect(share.onsiteShare).toBe(15);
    expect(withTotal(share, 1000)).toEqual({ remote: 850, onsite: 150, mode: 'share', onsiteShare: 15 });
    expect(withShare(share, 20)).toEqual({ remote: 704, onsite: 176, mode: 'share', onsiteShare: 20 });
    expect(withShare(share, 140).onsiteShare).toBe(100);
    // the rounded derived share applies from the first edit on
    const derived = switchMode(split, 'share');
    expect(withTotal(derived, 880)).toEqual({ remote: 579.92, onsite: 300.08, mode: 'share', onsiteShare: 34.1 });
  });

  test('repeated share edits do not drift the total', () => {
    let v = switchMode({ remote: 333.33, onsite: 66.67, mode: 'split', onsiteShare: 0 }, 'share');
    for (const p of [7, 13.3, 50, 99.9, 0.1, 33.33, 21]) v = withShare(v, p);
    expect(v.remote + v.onsite).toBeCloseTo(400, 9);
  });

  test('toBudgetValue matches the share to the hours in share mode only', () => {
    expect(toBudgetValue({ remote: 400, onsite: 132 }, 'share', 15)).toEqual({ remote: 400, onsite: 132, mode: 'share', onsiteShare: 24.8 });
    expect(toBudgetValue({ remote: 400, onsite: 132 }, 'split', 15)).toEqual({ remote: 400, onsite: 132, mode: 'split', onsiteShare: 15 });
  });
});

describe('check-in helpers', () => {
  test('isStale: first day at least 7 days ago and the project still running', () => {
    const end = '2027-05-31';
    expect(isStale({ start: '2026-11-27', end }, '2026-12-04')).toBe(true); // exactly 7 days
    expect(isStale({ start: '2026-11-28', end }, '2026-12-04')).toBe(false);
    expect(isStale({ start: '2026-12-04', end }, '2026-12-04')).toBe(false);
    expect(isStale({ start: '2027-01-04', end }, '2026-12-04')).toBe(false); // planned ahead
    expect(isStale({ start: '2025-06-01', end: '2026-12-04' }, '2026-12-04')).toBe(true); // last day today
    expect(isStale({ start: '2025-06-01', end: '2026-12-03' }, '2026-12-04')).toBe(false); // project over
    expect(isStale({ start: '', end }, '2026-12-04')).toBe(false);
  });

  test('checkInDate: today, but never after the last day', () => {
    expect(checkInDate('2026-12-04', '2027-05-31')).toBe('2026-12-04');
    expect(checkInDate('2026-12-04', '2026-12-04')).toBe('2026-12-04');
    expect(checkInDate('2026-12-04', '2026-11-30')).toBe('2026-11-30');
    expect(checkInDate('2026-12-04', '')).toBe('2026-12-04');
  });

  // Mon 2022-05-02 … Fri 05-13, 8 h a day, no holidays (BUND): 16 h remote, 8 h on-site.
  const input: PlanInput = {
    budget: { remote: 16, onsite: 8 },
    period: { start: '2022-05-02', end: '2022-05-13' },
    week: { mon: 8, tue: 8, wed: 8, thu: 8, fri: 8 },
    holidays: { region: 'BUND', excluded: [] },
    entries: [],
  };
  const { days } = computePlan(input);

  test('expectedLeft: balances at the start of the date (= after the day before)', () => {
    expect(expectedLeft(days, input.budget, '2022-05-02')).toEqual({ remote: 16, onsite: 8 }); // first day
    expect(expectedLeft(days, input.budget, '2022-04-20')).toEqual({ remote: 16, onsite: 8 }); // before
    expect(expectedLeft(days, input.budget, '2022-05-03')).toEqual({ remote: 8, onsite: 8 });
    expect(expectedLeft(days, input.budget, '2022-05-04')).toEqual({ remote: 0, onsite: 8 });
    expect(expectedLeft(days, input.budget, '2022-05-05')).toEqual({ remote: 0, onsite: 0 });
    expect(expectedLeft(days, input.budget, '2022-05-13')).toEqual({ remote: 0, onsite: 0 });
    expect(expectedLeft(days, input.budget, '2022-06-01')).toEqual({ remote: 0, onsite: 0 }); // after the end
  });

  test('expectedLeft: weekends keep the Friday balance; empty plan → budget', () => {
    const big = { remote: 100, onsite: 50 };
    const res = computePlan({ ...input, budget: big });
    expect(expectedLeft(res.days, big, '2022-05-07')).toEqual({ remote: 60, onsite: 50 }); // Sat
    expect(expectedLeft(res.days, big, '2022-05-09')).toEqual({ remote: 60, onsite: 50 }); // Mon
    expect(expectedLeft([], big, '2022-05-09')).toEqual(big);
  });

  test('expectedLeft: over-booked on-site hours count as 0', () => {
    const over: PlanInput = { ...input, budget: { remote: 100, onsite: 0 }, entries: [{ id: 'a', type: 'onsite', start: '2022-05-03' }] };
    const res = computePlan(over);
    expect(res.days[1].onsiteLeft).toBeLessThan(0);
    expect(expectedLeft(res.days, over.budget, '2022-05-04')).toEqual({ remote: 92, onsite: 0 });
  });
});
