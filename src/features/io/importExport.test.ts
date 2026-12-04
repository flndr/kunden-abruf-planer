import { describe, expect, test } from 'bun:test';
import { computePlan, type PlanInput } from '../../engine';
import {
  buildExport, convertLegacy, exportFileName, importValue, isLegacyData, parseImport, parseLegacyStorage,
  serializeExport, LEGACY_DEFAULTS,
} from './importExport';

/** Deterministic id factory for tests. */
function ids(prefix = 'id') {
  let n = 0;
  return () => `${prefix}${++n}`;
}

const plan: PlanInput = {
  budget: { remote: 580, onsite: 300 },
  period: { start: '2026-12-01', end: '2027-05-31' },
  week: { mon: 8, tue: 8, wed: 7.5, thu: 8, fri: 6.25 },
  holidays: { region: 'NW', excluded: ['FRONLEICHNAM'] },
  entries: [
    { id: 'a', type: 'onsite', start: '2026-12-08', weekly: true, note: 'Team day' },
    { id: 'b', type: 'internal', start: '2026-12-11', hours: 2 },
    { id: 'c', type: 'internal', start: '2027-01-14' },
    { id: 'd', type: 'vacation', start: '2027-02-16', end: '2027-02-27', note: 'Skiing' },
  ],
};

describe('export', () => {
  test('file name uses the date', () => {
    expect(exportFileName('2026-12-03')).toBe('kap-plan-2026-12-03.json');
  });

  test('wraps the plan with app, version and timestamp', () => {
    const file = buildExport(plan, undefined, new Date('2026-12-03T10:00:00Z'));
    expect(file.app).toBe('kap');
    expect(file.version).toBe(2);
    expect(file.exportedAt).toBe('2026-12-03T10:00:00.000Z');
    expect(file.plan).toEqual(plan);
    expect(file.plan.entries).not.toBe(plan.entries); // copied
    expect('budgetMode' in file.plan).toBe(false);
    expect('onsiteShare' in file.plan).toBe(false);
  });

  test('includes the budget entry mode when given', () => {
    const file = buildExport(plan, { budgetMode: 'share', onsiteShare: 15 });
    expect(file.plan.budgetMode).toBe('share');
    expect(file.plan.onsiteShare).toBe(15);
    // next to the budget, readable in the file
    expect(Object.keys(file.plan).slice(0, 3)).toEqual(['budget', 'budgetMode', 'onsiteShare']);
  });
});

describe('v2 import', () => {
  test('roundtrip keeps the plan unchanged (ids included)', () => {
    const text = serializeExport(buildExport(plan));
    const r = parseImport(text, ids());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.format).toBe('v2');
    expect(r.plan).toEqual(plan);
    expect(r.entries).toBe(4);
    expect(r.skipped).toBe(0);
    expect(r.repaired).toBe(0);
    expect(r.budgetEntry).toEqual({ budgetMode: 'split', onsiteShare: 0 }); // older files: split
  });

  test('roundtrip keeps the budget entry mode, the plan stays engine input only', () => {
    const shared: PlanInput = { ...plan, budget: { remote: 748, onsite: 132 } };
    const r = parseImport(serializeExport(buildExport(shared, { budgetMode: 'share', onsiteShare: 15 })), ids());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan).toEqual(shared);
    expect('budgetMode' in r.plan).toBe(false);
    expect(r.budgetEntry).toEqual({ budgetMode: 'share', onsiteShare: 15 });
    expect(r.repaired).toBe(0);
  });

  test('budget entry mode: split keeps the share as is, share mode makes it match the hours', () => {
    const split = importValue({ ...plan, budgetMode: 'split', onsiteShare: 20 }, ids());
    expect(split.ok && split.budgetEntry).toEqual({ budgetMode: 'split', onsiteShare: 20 });
    // 580 / 300 is 34.09 % on-site, not 20 % – the hours win (they are what the engine uses)
    const share = importValue({ ...plan, budgetMode: 'share', onsiteShare: 20 }, ids());
    expect(share.ok && share.budgetEntry).toEqual({ budgetMode: 'share', onsiteShare: 34.1 });
    expect(share.ok && share.plan.budget).toEqual(plan.budget);
    // a share that reproduces the hours is kept with its precision
    const exact = importValue({ ...plan, budget: { remote: 875, onsite: 125 }, budgetMode: 'share', onsiteShare: 12.5 }, ids());
    expect(exact.ok && exact.budgetEntry).toEqual({ budgetMode: 'share', onsiteShare: 12.5 });
  });

  test('budget entry mode: invalid values fall back to split / 0 and count as repaired', () => {
    const r = importValue({ ...plan, budgetMode: 'percent', onsiteShare: 120 }, ids());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.budgetEntry).toEqual({ budgetMode: 'split', onsiteShare: 0 });
    expect(r.repaired).toBe(2);
    const text = importValue({ ...plan, budgetMode: 'share', onsiteShare: '15,5' }, ids());
    expect(text.ok && text.repaired).toBe(0);
  });

  test('budget entry mode from a persisted store snapshot', () => {
    const r = importValue({ state: { ...plan, budget: { remote: 748, onsite: 132 }, isExample: false, budgetMode: 'share', onsiteShare: 15 }, version: 2 }, ids());
    expect(r.ok && r.budgetEntry).toEqual({ budgetMode: 'share', onsiteShare: 15 });
  });

  test('accepts a bare plan and a persisted store snapshot', () => {
    const bare = importValue(JSON.parse(JSON.stringify(plan)), ids());
    const snapshot = importValue({ state: { ...plan, isExample: false }, version: 2 }, ids());
    expect(bare.ok && bare.plan).toEqual(plan);
    expect(snapshot.ok && snapshot.plan).toEqual(plan);
  });

  test('sanitises values and drops broken entries', () => {
    const r = importValue(
      {
        app: 'kap',
        version: 2,
        plan: {
          budget: { remote: -5, onsite: '120,5' },
          period: { start: '2026-02-30', end: '2026-06-30' },
          week: { mon: 8, tue: null, wed: 'x', thu: 8, fri: 4 },
          holidays: { region: 'XX', excluded: ['MARIAHIMMELFAHRT', 3, 'MARIAHIMMELFAHRT'] },
          entries: [
            { id: 'ok', type: 'vacation', start: '2026-03-02', end: '2026-03-06', weekly: true, hours: 3 },
            { id: 'ok', type: 'internal', start: '2026-03-10', hours: 0 }, // duplicate id, 0 h → all day
            { type: 'internal', start: '2026-03-11', hours: 1.5, note: '  Review  ' },
            { type: 'onsite', start: '2026-03-12', end: '2026-03-12', weekly: true }, // end = start → weekly single day
            { type: 'meeting', start: '2026-03-12' }, // unknown type
            { type: 'vacation', start: '12.03.2026' }, // bad date
            { type: 'vacation', start: '2026-03-12', end: '2026-03-01' }, // end before start
            { type: 'vacation', start: '2026-03-12', end: 'soon' }, // bad end
            null,
            'nope',
          ],
        },
      },
      ids('new'),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan.budget).toEqual({ remote: 0, onsite: 120.5 });
    expect(r.plan.period.end).toBe('2026-06-30');
    expect(r.plan.period.start).toMatch(/^\d{4}-\d{2}-\d{2}$/); // default (today)
    expect(r.plan.week).toEqual({ mon: 8, tue: 8, wed: 8, thu: 8, fri: 4 });
    expect(r.plan.holidays).toEqual({ region: 'BY', excluded: ['MARIAHIMMELFAHRT'] });
    expect(r.plan.entries).toEqual([
      { id: 'ok', type: 'vacation', start: '2026-03-02', end: '2026-03-06' },
      { id: 'new1', type: 'internal', start: '2026-03-10' },
      { id: 'new2', type: 'internal', start: '2026-03-11', hours: 1.5, note: 'Review' },
      { id: 'new3', type: 'onsite', start: '2026-03-12', weekly: true },
    ]);
    expect(r.entries).toBe(4);
    expect(r.skipped).toBe(6);
    // remote, period.start, tue, wed, region
    expect(r.repaired).toBe(5);
  });
});

describe('legacy import (2022)', () => {
  // Exactly what mobx-persist-store wrote under "KAP" – legacy defaults plus a few Termine.
  const legacy = {
    _arbeitszeiten: { Monday: 8, Tuesday: 8, Wednesday: 8, Thursday: 8, Friday: 8 },
    _termine: [
      { typ: 'URLAUB', dateStringStart: '2022-08-01', dateStringEnde: '2022-08-12' },
      { typ: 'VORORT', dateStringStart: '2022-06-08', repeat: true },
      { typ: 'EXTERN', dateStringStart: '2022-06-13', stunden: 2, repeat: true },
      { typ: 'EXTERN', dateStringStart: '2022-07-05' },
      { typ: 'EXTERN', dateStringStart: '2022-07-06', stunden: null }, // NaN in the old app → whole day
      { typ: 'URLAUB', dateStringStart: '2022-09-01', stunden: 4 }, // hours ignored for time off
      { typ: 'VORORT', dateStringStart: '2022-09-05', dateStringEnde: '2022-09-07', repeat: true }, // ranges never repeat
      { typ: 'ISO', dateStringStart: '2022-09-08' }, // unknown type
      { typ: 'URLAUB', dateStringStart: '' }, // broken
    ],
    _ersterTagAbruf: '2022-05-01',
    _letzterTagAbruf: '2022-10-31',
    _reststundenRZ: 580,
    _reststundenSZ: 300,
  };

  test('is detected', () => {
    expect(isLegacyData(legacy)).toBe(true);
    expect(isLegacyData(buildExport(plan))).toBe(false);
    expect(parseLegacyStorage(JSON.stringify(legacy))).toEqual(legacy);
    expect(parseLegacyStorage(null)).toBeNull();
    expect(parseLegacyStorage('{broken')).toBeNull();
    expect(parseLegacyStorage('{"foo":1}')).toBeNull();
  });

  test('converts to a v2 plan', () => {
    const r = parseImport(JSON.stringify(legacy), ids('t'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.format).toBe('legacy');
    expect(r.plan.budget).toEqual({ remote: 580, onsite: 300 });
    expect(r.plan.period).toEqual({ start: '2022-05-01', end: '2022-10-31' });
    expect(r.plan.week).toEqual({ mon: 8, tue: 8, wed: 8, thu: 8, fri: 8 });
    expect(r.plan.holidays).toEqual({ region: 'BY', excluded: ['MARIAHIMMELFAHRT'] });
    expect(r.plan.entries).toEqual([
      { id: 't1', type: 'vacation', start: '2022-08-01', end: '2022-08-12' },
      // weekly repeats covered the whole period in 2022 → start moved to the first Wed / Mon of the period
      { id: 't2', type: 'onsite', start: '2022-05-04', weekly: true },
      { id: 't3', type: 'internal', start: '2022-05-02', weekly: true, hours: 2 },
      { id: 't4', type: 'internal', start: '2022-07-05' },
      { id: 't5', type: 'internal', start: '2022-07-06' },
      { id: 't6', type: 'vacation', start: '2022-09-01' },
      { id: 't7', type: 'onsite', start: '2022-09-05', end: '2022-09-07' },
    ]);
    expect(r.entries).toBe(7);
    expect(r.skipped).toBe(2);
    expect(r.repaired).toBe(0);
    expect(r.budgetEntry).toEqual({ budgetMode: 'split', onsiteShare: 0 }); // 2022 files are always split
  });

  test('golden scenario G1 (legacy defaults) computes like the 2022 app', () => {
    // docs/ANALYSIS.md §9.3 G1: Saldo 136 h bench, Abruf fully used, remote runs out 2022-08-15
    // (Mariä Himmelfahrt excluded → a working day).
    const r = parseImport('{"_termine":[]}', ids());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const res = computePlan(r.plan);
    expect(res.totals.total.hours).toBeCloseTo(1472, 6);
    expect(res.totals.toWork.hours).toBeCloseTo(1016, 6);
    expect(res.figures.billed.hours).toBeCloseTo(880, 6);
    expect(res.figures.benchBalance.hours).toBeCloseTo(136, 6);
    expect(res.figures.budgetBalance.hours).toBeCloseTo(0, 6);
    expect(res.runOut.remote).toBe('2022-08-15');
  });

  test('missing fields fall back to the old defaults, invalid ones are repaired', () => {
    const r = convertLegacy({ _termine: [], _reststundenRZ: null, _arbeitszeiten: { Monday: 6, Friday: 'x' } }, ids());
    expect(r.plan.budget).toEqual({ remote: 0, onsite: LEGACY_DEFAULTS.onsite });
    expect(r.plan.period).toEqual({ start: LEGACY_DEFAULTS.start, end: LEGACY_DEFAULTS.end });
    expect(r.plan.week).toEqual({ mon: 6, tue: 8, wed: 8, thu: 8, fri: 0 });
    expect(r.repaired).toBe(2);
  });
});

describe('garbage', () => {
  test('invalid JSON', () => {
    expect(parseImport('not json', ids())).toEqual({ ok: false, error: 'json' });
    expect(parseImport('', ids())).toEqual({ ok: false, error: 'json' });
  });

  test('JSON that is not a plan', () => {
    for (const text of ['null', '42', '"kap"', '[]', '[1,2]', '{}', '{"app":"kap"}', '{"foo":{"bar":1}}', '{"app":"kap","plan":7}']) {
      expect(parseImport(text, ids())).toEqual({ ok: false, error: 'unknown' });
    }
  });

  test('a BOM is tolerated', () => {
    const r = parseImport(`\uFEFF${serializeExport(buildExport(plan))}`, ids());
    expect(r.ok).toBe(true);
  });
});
