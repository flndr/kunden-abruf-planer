import { describe, expect, test } from 'bun:test';
import { addDays, computePlan, dayWeight, EPSILON, type Entry, type EntryType, type PlanInput, type PlanResult } from '../../engine';
import { G1, G2, G3, G4, G5, input, week } from '../../engine/fixtures/golden';
import { messagesFor } from '../../i18n';
import { makeFormat } from '../../i18n/format';
import { examplePlan } from '../../store/plan';
import { budgetOf, clientWorkHours, forecastEquation, healthOf, heroHours, round2, shortfall, type Equation } from './derive';
import { verdictView } from './Verdict';

const de = { m: messagesFor('de'), fmt: makeFormat('de') };
const en = { m: messagesFor('en'), fmt: makeFormat('en') };

/** "1.016 h" / "−72 h" / "+8 h" (de) or "1,016 h" (en) → number */
const parse = (s: string, lang: 'de' | 'en') => {
  const n = s.replace(/\s*h$/, '').replace('−', '-').replace('+', '');
  return Number(lang === 'de' ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, ''));
};

/**
 * The equation must (1) exist whenever the forecast is shown, (2) add up to the hero – both as
 * numbers and as the strings on screen, in both languages – and (3) say what its labels say:
 * every term is the figure it is labelled with (± display rounding).
 */
function check(r: PlanResult): Equation {
  const eq = forecastEquation(r);
  expect(eq).toBeDefined();
  const e = eq!;
  const hero = heroHours(r);
  expect(e.result).toBe(round2(hero));
  expect(round2(e.a - e.b)).toBe(e.result);

  for (const [lang, i18n] of [['de', de], ['en', en]] as const) {
    const view = verdictView(r, healthOf(r), i18n);
    const shown = (h: number) => parse(i18n.fmt.hours(h), lang);
    expect(round2(shown(e.a) - shown(e.b))).toBe(parse(view.hero!.value, lang));
    expect(view.equation).toEqual(e);
  }

  const f = r.figures;
  const near = (shownValue: number, exact: number) => expect(Math.abs(shownValue - exact)).toBeLessThan(EPSILON + 0.011);
  const work = clientWorkHours(r);
  switch (e.kind) {
    case 'budgetWork':
      near(e.a, f.budgetTotal.hours);
      near(e.b, work);
      break;
    case 'budgetBilled':
      near(e.a, f.budgetTotal.hours);
      near(e.b, f.billed.hours);
      break;
    case 'billedWork':
      near(e.a, f.billed.hours);
      near(e.b, work);
      break;
    case 'onsite':
      expect(r.verdict).toBe('overbooked');
      near(e.a, budgetOf(r).onsite);
      near(e.b, r.totals.onsitePlanned.hours);
      break;
  }
  // The plain "budget − client work" is the first choice: a fallback only when it would be wrong.
  if (r.verdict !== 'overbooked') {
    const simpleHolds = Math.abs(f.budgetTotal.hours - work - hero) <= EPSILON + 1e-9;
    expect(e.kind === 'budgetWork').toBe(simpleHolds);
  }
  // Second line: client work = workdays × Ø − internal / billed = remote + on-site (as shown).
  if (e.work) {
    const { workdays, averageDay, internal } = e.work;
    // half working days (24.12./31.12.) count ½
    expect(workdays).toBe(r.days.reduce((n, d) => (d.kind === 'work' || d.kind === 'internalAllDay' ? n + dayWeight(d) : n), 0));
    expect(round2(workdays * round2(averageDay) - round2(internal))).toBe(e.b);
    expect(Math.abs(workdays * averageDay - internal - work)).toBeLessThan(1e-6);
  }
  if (e.billed) expect(round2(round2(e.billed.remote) + round2(e.billed.onsite))).toBe(e.b);
  return e;
}

/** Mon 2022-05-02 … Fri 05-06, 8 h × 5 */
const may = (remote: number, onsite: number, entries: Entry[] = []) => computePlan(input(remote, onsite, '2022-05-02', '2022-05-06', entries));
/** 0-h Friday: average day 6.4 h, but Mon–Thu are 8-h days (legacy #11 – kept on purpose). */
const zeroFri = (remote: number, start: string, end: string) => computePlan(input(remote, 0, start, end, [], week(8, 8, 8, 8, 0)));

describe('forecastEquation – one case per verdict', () => {
  test('fits: 40 h budget − 40 h client work = 0 h', () => {
    const r = may(40, 0);
    expect(r.verdict).toBe('fits');
    expect(check(r)).toEqual({ kind: 'budgetWork', a: 40, b: 40, result: 0, work: { workdays: 5, averageDay: 8, internal: 0 } });
  });

  test('leftover: 50 h budget − 40 h client work = +10 h', () => {
    const r = may(50, 0);
    expect(r.verdict).toBe('leftover');
    expect(check(r)).toMatchObject({ kind: 'budgetWork', a: 50, b: 40, result: 10 });
  });

  test('short (G1): 880 h budget − 1016 h client work = −136 h', () => {
    const r = computePlan(G1);
    expect(r.verdict).toBe('short');
    expect(check(r)).toEqual({ kind: 'budgetWork', a: 880, b: 1016, result: -136, work: { workdays: 127, averageDay: 8, internal: 0 } });
  });

  test('overbooked (G4): 8 h on-site budget − 16 h planned on-site = −8 h', () => {
    const r = computePlan(G4);
    expect(r.verdict).toBe('overbooked');
    expect(check(r)).toEqual({ kind: 'onsite', a: 8, b: 16, result: -8 });
  });

  test('G5 float residue: 275 h − 977.9 h = −702.9 h', () => {
    expect(check(computePlan(G5))).toMatchObject({ kind: 'budgetWork', a: 275, b: 977.9, result: -702.9 });
  });

  test('no equation while the forecast is hidden (invalid period, no working hours)', () => {
    expect(forecastEquation(computePlan(input(100, 0, '2022-05-06', '2022-05-02')))).toBeUndefined();
    expect(forecastEquation(computePlan(input(100, 0, '2022-05-02', '2022-05-06', [], week(0))))).toBeUndefined();
  });
});

describe('forecastEquation – partial internal hours', () => {
  test('G2 (weekly 2 h internal, an internal day, weekly on-site, vacation): 420 − 572 = −152', () => {
    const e = check(computePlan(G2));
    expect(e).toEqual({ kind: 'budgetWork', a: 420, b: 572, result: -152, work: { workdays: 76, averageDay: 8, internal: 36 } });
  });

  test('G3 (uneven week 9/9/9/9/4, 3 h internal): 100 − 133 = −33', () => {
    expect(check(computePlan(G3))).toEqual({ kind: 'budgetWork', a: 100, b: 133, result: -33, work: { workdays: 17, averageDay: 8, internal: 3 } });
  });

  test('leftover with 3 h internal: 100 − 37 = +63', () => {
    const r = may(100, 0, [{ id: 'i', type: 'internal', start: '2022-05-03', hours: 3 }]);
    expect(check(r)).toMatchObject({ kind: 'budgetWork', a: 100, b: 37, result: 63, work: { internal: 3 } });
  });

  test('2.5 h internal on a 7.5-h week: fractional terms still add up', () => {
    const r = computePlan(input(100, 20.25, '2022-05-02', '2022-06-30', [{ id: 'i', type: 'internal', start: '2022-05-04', hours: 2.5, weekly: true }], week(7.5)));
    check(r);
  });
});

describe('forecastEquation – 0-h weekday (average day ≠ hours worked, legacy #11)', () => {
  test('short with hours left in the budget: billed − client work, never budget − client work', () => {
    // Fri–Fri: 6 working days × 6.4 = 38.4 h client work, but only 32 h are worked and billed.
    const r = zeroFri(40, '2022-05-06', '2022-05-13');
    expect(r.verdict).toBe('short');
    expect(r.figures.budgetBalance.hours).toBe(8);
    expect(round2(r.figures.budgetTotal.hours - clientWorkHours(r))).toBe(1.6); // the wrong "+1.6 h"
    expect(check(r)).toEqual({ kind: 'billedWork', a: 32, b: 38.4, result: -6.4, work: { workdays: 6, averageDay: 6.4, internal: 0 } });
  });

  test('leftover with a negative bench balance: budget − billed', () => {
    // Mon–Thu: 4 × 6.4 = 25.6 h client work, but 32 h are worked and billed.
    const r = zeroFri(40, '2022-05-02', '2022-05-05');
    expect(r.verdict).toBe('leftover');
    expect(check(r)).toEqual({ kind: 'budgetBilled', a: 40, b: 32, result: 8, billed: { remote: 32, onsite: 0 } });
  });

  test('fits with a negative bench balance: budget − billed = 0', () => {
    const r = zeroFri(30, '2022-05-02', '2022-05-05');
    expect(r.verdict).toBe('fits');
    expect(check(r)).toMatchObject({ kind: 'budgetBilled', a: 30, b: 30, result: 0 });
  });

  test('short with the budget used up: the plain equation holds', () => {
    const r = zeroFri(20, '2022-05-02', '2022-05-13');
    expect(r.verdict).toBe('short');
    expect(check(r)).toMatchObject({ kind: 'budgetWork', a: 20, b: 64, result: -44, work: { workdays: 10, averageDay: 6.4 } });
  });
});

describe('forecastEquation – the example plan', () => {
  test('example plan from 2026-12-04', () => {
    const r = computePlan(examplePlan('2026-12-04'));
    expect(check(r)).toMatchObject({ kind: 'budgetWork', a: 880 });
  });

  test('example plan for every start week of a year', () => {
    const verdicts = new Set<string>();
    for (let i = 0; i < 53; i++) {
      const r = computePlan(examplePlan(addDays('2026-01-05', i * 7)));
      verdicts.add(r.verdict);
      check(r);
    }
    expect(verdicts.size).toBeGreaterThan(0);
  });
});

/* ---------- Randomised plans: the equation always adds up ---------- */

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomPlan(rand: () => number): PlanInput {
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const start = addDays('2022-01-03', Math.floor(rand() * 1200));
  const length = 1 + Math.floor(rand() * 260);
  const end = addDays(start, length - 1);
  const hours = [0, 0, 4, 6, 7.5, 7.75, 8, 8, 8, 9, 10];
  const even = rand() < 0.4;
  const h = pick(hours);
  const w = even ? week(h || 8) : week(pick(hours), pick(hours), pick(hours), pick(hours), pick(hours));
  const budget = () => (rand() < 0.15 ? 0 : Math.round(rand() * 3200) / 4);
  const types: EntryType[] = ['vacation', 'onsite', 'internal'];
  const entries: Entry[] = Array.from({ length: Math.floor(rand() * 10) }, (_, i) => {
    const type = pick(types);
    const s = addDays(start, Math.floor(rand() * length));
    const e: Entry = { id: `e${i}`, type, start: s };
    const shape = rand();
    if (shape < 0.35) e.weekly = true;
    else if (shape < 0.55) e.end = addDays(s, Math.floor(rand() * 15));
    if (type === 'internal' && rand() < 0.6) e.hours = pick([0.5, 1, 2, 2.5, 3, 4, 7.5, 12]);
    return e;
  });
  return { ...input(budget(), budget(), start, end, entries, w) };
}

describe('forecastEquation – randomised plans', () => {
  test('2000 plans: defined iff the forecast is shown, adds up, terms mean what they say', () => {
    const rand = rng(20261204);
    const kinds: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const r = computePlan(randomPlan(rand));
      if (healthOf(r) !== 'ok') {
        expect(forecastEquation(r)).toBeUndefined();
        continue;
      }
      const e = check(r);
      kinds[`${r.verdict}/${e.kind}`] = (kinds[`${r.verdict}/${e.kind}`] ?? 0) + 1;
    }
    // every branch is exercised
    for (const k of ['fits/budgetWork', 'leftover/budgetWork', 'leftover/budgetBilled', 'short/budgetWork', 'short/billedWork', 'overbooked/onsite']) {
      expect(kinds[k] ?? 0).toBeGreaterThan(0);
    }
  });
});

/* ---------- shortfall (headline of a short verdict) ---------- */

describe('shortfall', () => {
  test('G1: free budget used up on 10-06 (exactly 0), no client hours from 10-07', () => {
    expect(shortfall(computePlan(G1))).toEqual({ kind: 'from', date: '2022-10-07', onsiteAfter: false });
  });

  test('split day: the day the budget runs out is still partly billed, so the next bench day counts', () => {
    const r = may(10, 0); // 05-02: 8 h remote; 05-03: 2 h remote + 6 h bench
    expect(r.days[1].internalAuto).toBe(6);
    expect(shortfall(r)).toEqual({ kind: 'from', date: '2022-05-04', onsiteAfter: false });
  });

  test('weekly on-site days after the free budget is gone stay covered (G2)', () => {
    expect(shortfall(computePlan(G2))).toMatchObject({ kind: 'from', onsiteAfter: true });
  });

  test('no budget at all: short from the start', () => {
    expect(shortfall(may(0, 0))).toEqual({ kind: 'start', onsiteAfter: false });
    expect(shortfall(may(0, 8, [{ id: 'o', type: 'onsite', start: '2022-05-05' }]))).toEqual({ kind: 'start', onsiteAfter: true });
  });

  test('no bench day (0-h Friday shortfall only): partial', () => {
    expect(shortfall(zeroFri(40, '2022-05-06', '2022-05-13'))).toEqual({ kind: 'partial' });
  });

  test('randomised: no free client hours from the date on; on-site after iff planned on-site days follow', () => {
    const rand = rng(42);
    let from = 0;
    for (let i = 0; i < 1500; i++) {
      const r = computePlan(randomPlan(rand));
      if (healthOf(r) !== 'ok' || r.verdict !== 'short') continue;
      const s = shortfall(r);
      const free = (d: PlanResult['days'][number]) => d.remote + d.onsiteAuto > EPSILON;
      if (s.kind === 'from') {
        from++;
        const rest = r.days.filter((d) => d.date >= s.date);
        expect(rest[0].internalAuto).toBeGreaterThan(EPSILON);
        expect(rest.some(free)).toBe(false);
        expect(r.days.some((d) => d.date < s.date && free(d))).toBe(true);
        expect(s.onsiteAfter).toBe(rest.some((d) => d.onsitePlanned > EPSILON));
      } else if (s.kind === 'start') {
        expect(r.days.some(free)).toBe(false);
      }
    }
    expect(from).toBeGreaterThan(0);
  });
});

/* ---------- verdict texts ---------- */

describe('verdictView', () => {
  test('short G1 (de): date headline, bench term in the markup, plain body without markup', () => {
    const v = verdictView(computePlan(G1), 'ok', de);
    expect(v.title).toBe('Ab dem 7. Okt. sind keine Kundenstunden mehr übrig');
    expect(v.hero!.value).toBe('−136 h');
    expect(v.bodyMarkup).toContain('[[bench|auf der Bank]]');
    expect(v.body).toBe(
      'Bis zum Projektende am 31. Okt. fehlen 136 h (≈ 17 Tage). Diese Zeit wäre interne Zeit – du wärst auf der Bank –, wenn der Abruf nicht aufgestockt wird.',
    );
  });

  test('short with on-site days after (en)', () => {
    expect(verdictView(computePlan(G2), 'ok', en).title).toMatch(/^From .+, only your on-site days are covered$/);
  });

  test('leftover, fits and overbooked (de)', () => {
    const left = verdictView(may(50, 0), 'ok', de);
    expect(left.title).toBe('Am Projektende bleiben 10 h übrig');
    expect(left.body).toBe('Dein Abruf reicht über das Projektende am 6. Mai hinaus – für etwa 1,3 weitere Arbeitstage.');
    expect(verdictView(may(40, 0), 'ok', de).title).toBe('Dein Abruf geht genau auf');
    const over = verdictView(computePlan(G4), 'ok', de);
    expect(over.title).toBe('Für deine Vor-Ort-Tage fehlen 8 h');
    expect(over.body).toContain('Plane etwa einen Vor-Ort-Tag weniger oder stock die Vor-Ort-Stunden um 8 h auf.');
    expect(over.body).toContain('Außerdem fehlen bis zum Projektende 52 h');
  });

  test('invalid and noWeek have no hero and no equation', () => {
    const r = computePlan(input(100, 0, '2022-05-06', '2022-05-02'));
    const v = verdictView(r, healthOf(r), de);
    expect(v.hero).toBeUndefined();
    expect(v.equation).toBeUndefined();
    expect(v.title).toBe('Noch keine Prognose – prüf die Daten');
  });
});
