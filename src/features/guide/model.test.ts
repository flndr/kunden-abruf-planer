import { beforeEach, describe, expect, test } from 'bun:test';
import type { Entry, PlanInput } from '../../engine';
import { examplePlan, selectInput, usePlan } from '../../store/plan';
import {
  allEqual,
  applyDraft,
  firstInvalidStep,
  holidaysFor,
  initialDraft,
  parseRich,
  planFromDraft,
  sameWeek,
  shouldAutoOpen,
  stepError,
  STEPS,
  weekTotal,
  type GuideDraft,
} from './model';

const TODAY = '2026-12-04';
const MH = 'MARIAHIMMELFAHRT';

const entries: Entry[] = [
  { id: 'a', type: 'onsite', start: '2027-01-05', weekly: true },
  { id: 'b', type: 'vacation', start: '2027-02-01', end: '2027-02-05' },
];

/** An own (non-example) plan with entries and a custom holiday tick. */
function ownPlan(): PlanInput {
  return {
    budget: { remote: 300, onsite: 100 },
    period: { start: '2027-01-01', end: '2027-06-30' },
    week: { mon: 8, tue: 8, wed: 8, thu: 8, fri: 6 },
    holidays: { region: 'BY', excluded: ['HEILIGEDREIKOENIGE', MH] },
    entries,
  };
}

function setOwnPlan(plan = ownPlan()) {
  usePlan.setState({ ...plan, isExample: false, budgetMode: 'split', onsiteShare: 0 });
}

function draftOf(plan: PlanInput, patch: Partial<GuideDraft> = {}): GuideDraft {
  return {
    budget: { ...plan.budget },
    budgetMode: 'split',
    onsiteShare: 0,
    period: { ...plan.period },
    week: { ...plan.week },
    region: plan.holidays.region,
    ...patch,
  };
}

describe('initialDraft', () => {
  test('from the example: empty budget, period from today, full week, Bavaria', () => {
    const d = initialDraft({ ...examplePlan(TODAY), isExample: true, budgetMode: 'share', onsiteShare: 30 }, TODAY);
    expect(d).toEqual({
      budget: { remote: 0, onsite: 0 },
      budgetMode: 'split',
      onsiteShare: 0,
      period: { start: TODAY, end: '2027-05-31' },
      week: sameWeek(8),
      region: 'BY',
    });
  });

  test('from an own plan: the current values, copied', () => {
    const plan = ownPlan();
    const d = initialDraft({ ...plan, isExample: false, budgetMode: 'share', onsiteShare: 25 }, TODAY);
    expect(d).toEqual(draftOf(plan, { budgetMode: 'share', onsiteShare: 25 }));
    d.week.mon = 1;
    d.budget.remote = 1;
    expect(plan.week.mon).toBe(8);
    expect(plan.budget.remote).toBe(300);
  });
});

describe('stepError', () => {
  const ok = draftOf(ownPlan());

  test('a complete draft passes every step', () => {
    for (const s of STEPS) expect(stepError(s, ok)).toBeNull();
    expect(firstInvalidStep(ok)).toBe(-1);
  });

  test('period: last day before the first day, invalid dates; one day is fine', () => {
    expect(stepError('period', { ...ok, period: { start: '2027-03-02', end: '2027-03-01' } })).toBe('endBeforeStart');
    expect(stepError('period', { ...ok, period: { start: '', end: '2027-03-01' } })).toBe('date');
    expect(stepError('period', { ...ok, period: { start: '2027-03-01', end: '2027-02-30' } })).toBe('date');
    expect(stepError('period', { ...ok, period: { start: '2027-03-01', end: '2027-03-01' } })).toBeNull();
  });

  test('budget: needs more than 0 hours in total', () => {
    expect(stepError('budget', { ...ok, budget: { remote: 0, onsite: 0 } })).toBe('budgetZero');
    expect(stepError('budget', { ...ok, budget: { remote: 0, onsite: 0.25 } })).toBeNull();
  });

  test('week: needs hours on at least one weekday', () => {
    expect(stepError('week', { ...ok, week: sameWeek(0) })).toBe('weekZero');
    expect(stepError('week', { ...ok, week: { ...sameWeek(0), fri: 4 } })).toBeNull();
  });

  test('firstInvalidStep points at the earliest problem', () => {
    const bad = { ...ok, budget: { remote: 0, onsite: 0 }, week: sameWeek(0) };
    expect(STEPS[firstInvalidStep(bad)]).toBe('budget');
    expect(STEPS[firstInvalidStep({ ...bad, period: { start: '2027-03-02', end: '2027-03-01' } })]).toBe('period');
  });
});

describe('holidaysFor', () => {
  test('fresh plan: Assumption Day excluded only in Bavaria', () => {
    expect(holidaysFor('BY', null)).toEqual({ region: 'BY', excluded: [MH] });
    expect(holidaysFor('NW', null)).toEqual({ region: 'NW', excluded: [] });
    expect(holidaysFor('AUGSBURG', null)).toEqual({ region: 'AUGSBURG', excluded: [] });
  });

  test('same region keeps every tick', () => {
    const base = ownPlan().holidays;
    expect(holidaysFor('BY', base)).toBe(base);
  });

  test('region change resets only Assumption Day', () => {
    const base = ownPlan().holidays;
    expect(holidaysFor('SL', base)).toEqual({ region: 'SL', excluded: ['HEILIGEDREIKOENIGE'] });
    expect(holidaysFor('BY', { region: 'SL', excluded: ['X'] })).toEqual({ region: 'BY', excluded: ['X', MH] });
  });
});

describe('planFromDraft', () => {
  test('from the example: no entries, fresh holidays', () => {
    const d = draftOf(ownPlan(), { region: 'HE' });
    expect(planFromDraft(d, null)).toEqual({ ...ownPlan(), holidays: { region: 'HE', excluded: [] }, entries: [] });
  });

  test('own plan: keeps entries and holiday ticks', () => {
    const base = ownPlan();
    const p = planFromDraft(draftOf(base, { budget: { remote: 10, onsite: 5 } }), base);
    expect(p.entries).toBe(base.entries);
    expect(p.holidays).toBe(base.holidays);
    expect(p.budget).toEqual({ remote: 10, onsite: 5 });
  });
});

describe('applyDraft', () => {
  beforeEach(() => setOwnPlan());

  test('from the example: replaces everything and drops the example entries', () => {
    usePlan.getState().loadExample();
    expect(usePlan.getState().isExample).toBe(true);
    const d: GuideDraft = {
      budget: { remote: 420, onsite: 180 },
      budgetMode: 'share',
      onsiteShare: 30,
      period: { start: '2027-01-04', end: '2027-03-31' },
      week: { ...sameWeek(8), fri: 5 },
      region: 'BY',
    };
    applyDraft(d, true);
    const s = usePlan.getState();
    expect(selectInput(s)).toEqual(planFromDraft(d, null));
    expect(s.entries).toEqual([]);
    expect(s.holidays).toEqual({ region: 'BY', excluded: [MH] });
    expect(s.isExample).toBe(false);
    expect(s.budgetMode).toBe('share');
    expect(s.onsiteShare).toBe(30);
  });

  test('own plan: the setters give the same plan as the preview, entries kept', () => {
    const base = ownPlan();
    const d = draftOf(base, {
      budget: { remote: 250, onsite: 80 },
      budgetMode: 'share',
      onsiteShare: 24.24,
      period: { start: '2027-02-01', end: '2027-07-31' },
      week: { mon: 8, tue: 8, wed: 8, thu: 8, fri: 4 },
      region: 'NW',
    });
    applyDraft(d, false);
    const s = usePlan.getState();
    expect(selectInput(s)).toEqual(planFromDraft(d, base));
    expect(s.entries).toEqual(entries);
    expect(s.holidays).toEqual({ region: 'NW', excluded: ['HEILIGEDREIKOENIGE'] });
    expect(s.budgetMode).toBe('share');
    expect(s.onsiteShare).toBe(24.24);
  });

  test('own plan, unchanged draft: nothing is touched', () => {
    const before = usePlan.getState();
    applyDraft(draftOf(ownPlan()), false);
    const after = usePlan.getState();
    expect(after.budget).toBe(before.budget);
    expect(after.period).toBe(before.period);
    expect(after.week).toBe(before.week);
    expect(after.holidays).toBe(before.holidays);
    expect(after.entries).toBe(before.entries);
  });

  test('own plan, same region: holiday ticks stay', () => {
    applyDraft(draftOf(ownPlan(), { budget: { remote: 1, onsite: 1 } }), false);
    expect(usePlan.getState().holidays).toEqual(ownPlan().holidays);
  });
});

describe('helpers', () => {
  test('auto-open only for a brand-new user on the example', () => {
    expect(shouldAutoOpen(false, true)).toBe(true);
    expect(shouldAutoOpen(true, true)).toBe(false);
    expect(shouldAutoOpen(false, false)).toBe(false);
  });

  test('week helpers', () => {
    expect(weekTotal({ mon: 8, tue: 8, wed: 8, thu: 8, fri: 6.5 })).toBe(38.5);
    expect(allEqual(sameWeek(7.5))).toBe(true);
    expect(allEqual({ ...sameWeek(8), wed: 4 })).toBe(false);
  });

  test('parseRich: terms and bold inside text', () => {
    expect(parseRich('Enter the [[hoursLeft|hours left]] **on day one** – ok.')).toEqual([
      { kind: 'text', text: 'Enter the ' },
      { kind: 'term', id: 'hoursLeft', text: 'hours left' },
      { kind: 'text', text: ' ' },
      { kind: 'strong', text: 'on day one' },
      { kind: 'text', text: ' – ok.' },
    ]);
    expect(parseRich('plain')).toEqual([{ kind: 'text', text: 'plain' }]);
    expect(parseRich('[[abruf|Abruf]]')).toEqual([{ kind: 'term', id: 'abruf', text: 'Abruf' }]);
  });
});
