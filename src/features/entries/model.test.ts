import { describe, expect, test } from 'bun:test';
import { computePlan, type Entry, type PlanInput } from '../../engine';
import { defaultDraft, draftDates, isConflict, issuesByEntry, lastDate, workdaysByEntry } from './model';

const period = { start: '2027-03-01', end: '2027-03-31' }; // Mon 1 Mar … Wed 31 Mar 2027 (Good Friday 26 Mar)

const e = (id: string, patch: Omit<Entry, 'id'>): Entry => ({ id, ...patch });

describe('isConflict', () => {
  const vacation = e('v', { type: 'vacation', start: '2027-03-02', end: '2027-03-05' });
  const weeklyOnsite = e('o', { type: 'onsite', start: '2027-03-02', weekly: true });
  const onsite = e('o1', { type: 'onsite', start: '2027-03-03' });
  const offsite = e('i', { type: 'internal', start: '2027-03-03' });
  const meeting = e('m', { type: 'internal', start: '2027-03-03', hours: 2 });
  const weeklyOffsite = e('wi', { type: 'internal', start: '2027-03-03', weekly: true });

  test('a one-off overriding a weekly routine is expected', () => {
    expect(isConflict(vacation, weeklyOnsite)).toBe(false);
    expect(isConflict(weeklyOnsite, vacation)).toBe(false);
  });
  test('a one-off that loses is a conflict', () => {
    expect(isConflict(vacation, onsite)).toBe(true);
    expect(isConflict(offsite, onsite)).toBe(true);
    expect(isConflict(weeklyOffsite, onsite)).toBe(true);
  });
  test('partial internal hours on an on-site day are fine', () => {
    expect(isConflict(meeting, onsite)).toBe(false);
  });
});

describe('with the engine', () => {
  const input: PlanInput = {
    budget: { remote: 100, onsite: 50 },
    period,
    week: { mon: 8, tue: 8, wed: 8, thu: 8, fri: 8 },
    holidays: { region: 'BY', excluded: [] },
    entries: [
      e('v', { type: 'vacation', start: '2027-03-05', end: '2027-03-09' }), // Fri–Tue → 3 workdays
      e('w', { type: 'onsite', start: '2027-03-02', weekly: true }), // Tuesdays 2, 9, 16, 23, 30
      e('o', { type: 'onsite', start: '2027-03-08' }), // inside the vacation → conflict
      e('h', { type: 'vacation', start: '2027-03-26' }), // Good Friday → no effect
    ],
  };
  const result = computePlan(input);

  test('workdays per entry', () => {
    const w = workdaysByEntry(result.days);
    expect(w.get('v')).toEqual({ count: 3, days: 3 });
    expect(w.get('w')).toEqual({ count: 5, days: 5 });
    expect(w.get('o')).toEqual({ count: 1, days: 1 });
    expect(w.get('h')).toBeUndefined();
  });

  test('a vacation over Christmas counts 24.12. and 31.12. as half days', () => {
    const xmas = computePlan({
      ...input,
      period: { start: '2026-12-01', end: '2027-01-31' },
      entries: [e('x', { type: 'vacation', start: '2026-12-21', end: '2027-01-01' })],
    });
    // 21–23, 24 (½), 28–30, 31 (½); 25.12. and 1.1. are holidays
    expect(workdaysByEntry(xmas.days).get('x')).toEqual({ count: 8, days: 7 });
  });

  test('issues per entry', () => {
    const i = issuesByEntry(result.issues, input.entries);
    expect(i.get('h')?.noEffect).toBe(true);
    expect(i.get('o')?.overlap).toEqual(['2027-03-08']);
    expect(i.get('v')?.overlap).toEqual(['2027-03-08']); // the weekly Tuesday 9 Mar is expected
    expect(i.get('w')?.overlap ?? []).toEqual([]);
  });

  test('default draft skips weekends and holidays', () => {
    expect(defaultDraft(period, result.days, '2027-03-06')).toEqual({ type: 'vacation', start: '2027-03-08' });
    expect(defaultDraft(period, result.days, '2027-02-01')).toEqual({ type: 'vacation', start: '2027-03-01' });
    expect(defaultDraft(period, result.days, '2027-05-01')).toEqual({ type: 'vacation', start: '2027-03-01' });
  });
});

test('draftDates mirrors the expansion', () => {
  expect(draftDates({ type: 'onsite', start: '2027-02-23', weekly: true }, period)).toEqual([
    '2027-03-02', '2027-03-09', '2027-03-16', '2027-03-23', '2027-03-30',
  ]);
  expect(draftDates({ type: 'vacation', start: '2027-02-27', end: '2027-03-02' }, period)).toEqual(['2027-03-01', '2027-03-02']);
  expect(draftDates({ type: 'vacation', start: '2027-04-01' }, period)).toEqual([]);
});

test('lastDate', () => {
  expect(lastDate(e('a', { type: 'onsite', start: '2027-03-02', weekly: true }), period.end)).toBe('2027-03-31');
  expect(lastDate(e('b', { type: 'vacation', start: '2027-03-02', end: '2027-03-04' }), period.end)).toBe('2027-03-04');
  expect(lastDate(e('c', { type: 'vacation', start: '2027-03-02' }), period.end)).toBe('2027-03-02');
});
