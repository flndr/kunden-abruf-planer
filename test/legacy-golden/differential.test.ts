/**
 * Differential test: the unmodified 2022 engine (src/Calc.ts, feiertagejs 1.3.2)
 * vs. the v2 engine (../../src/engine, feiertagejs 1.5.1) on generated scenarios.
 *
 * Run:  cd test/legacy-golden && TZ=Europe/Berlin bun test      (or `bun run test:legacy` at the root)
 *
 * Module resolution: bun resolves bare imports per importing file. Legacy imports
 * such as 'Calc' / 'Models/...' resolve through this folder's tsconfig.json
 * (`baseUrl: "src"`), and legacy 'feiertagejs' from ./node_modules (1.3.2); the v2
 * engine's 'feiertagejs' resolves from the repo root node_modules (1.5.1).
 *
 * Scenarios that hit a legacy bug the v2 engine fixes on purpose are skipped
 * (see `skipReason`); every other scenario must agree on every per-day value,
 * all totals, the figures and the on-site share within 1e-6.
 */
// The legacy engine works on local dates; pin the zone it was written for (also set by the
// npm script). Assigning TZ at runtime is supported by bun and affects later Date calls.
process.env.TZ = 'Europe/Berlin';

import { describe, expect, test } from 'bun:test';
import { getHolidays as legacyGetHolidays } from 'feiertagejs';
import { CalculatorStore } from 'Calc';
import { TerminTyp } from 'Models/Enum/TerminTyp';
import type { TerminStore } from 'Models/TerminStore';
import type { Tag } from 'Models/Tag';
import { computePlan } from '../../src/engine/plan';
import { HALF_DAY_IDS, listHolidays } from '../../src/engine/holidays';
import { addDays, monthOf, weekdayOf } from '../../src/engine/dates';
import type { DayKind, Entry, PlanInput, PlanResult, Weekday } from '../../src/engine/types';
import { G1, G2, G3, G4, G5 } from '../../src/engine/fixtures/golden';

const SEED = 20221203;
const SCENARIOS = 2000;
const MIN_COMPARED = 1000;
const TOL = 1e-6;

// ---- seeded PRNG (mulberry32) -----------------------------------------------------------------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = ReturnType<typeof mulberry32>;
const int = (rnd: Rand, lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
const quarter = (rnd: Rand, lo: number, hi: number) => int(rnd, lo * 4, hi * 4) / 4;
const pick = <T,>(rnd: Rand, xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];

const WD: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
const LEGACY_WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;
const LEGACY_TYPE = { vacation: TerminTyp.URLAUB, onsite: TerminTyp.VORORT, internal: TerminTyp.EXTERN } as const;

interface Scenario {
  input: PlanInput;
  legacy: { rz: number; sz: number; start: string; end: string; az: Record<string, number>; termine: TerminStore[] };
}

/** v2 input → legacy CalculatorStore fields (region BY / Mariä Himmelfahrt excluded is implied). */
function toLegacy(input: PlanInput): Scenario {
  return {
    input,
    legacy: {
      rz: input.budget.remote,
      sz: input.budget.onsite,
      start: input.period.start,
      end: input.period.end,
      az: Object.fromEntries(LEGACY_WD.map((w, i) => [w, input.week[WD[i]]])),
      termine: input.entries.map((e) => {
        const t: TerminStore = { typ: LEGACY_TYPE[e.type], dateStringStart: e.start };
        if (e.end) t.dateStringEnde = e.end;
        else if (e.weekly) t.repeat = true;
        if (e.hours !== undefined) t.stunden = e.hours;
        return t;
      }),
    },
  };
}

function generate(rnd: Rand): PlanInput {
  // period 2015–2030, 1–400 days
  const len = rnd() < 0.15 ? int(rnd, 1, 30) : int(rnd, 1, 400);
  const span = 365 * 16 + 4 - len; // days from 2015-01-01 so that the end stays ≤ 2030-12-31
  const start = addDays('2015-01-01', int(rnd, 0, span - 1));
  const end = addDays(start, len - 1);

  // week hours in 0.25 steps, total > 0
  let hours: number[];
  do {
    const style = rnd();
    hours = WD.map(() => {
      if (style < 0.3) return 8;
      if (rnd() < 0.15) return 0;
      return quarter(rnd, 0, 10);
    });
  } while (hours.reduce((a, b) => a + b, 0) <= 0);
  const week = Object.fromEntries(WD.map((w, i) => [w, hours[i]])) as Record<Weekday, number>;
  const H = (date: string) => {
    const wd = weekdayOf(date);
    return wd < 5 ? hours[wd] : 0;
  };

  // budgets relative to the rough capacity of the period
  const capacity = (len * 5) / 7 * (hours.reduce((a, b) => a + b, 0) / 5);
  const budget = () => {
    const r = rnd();
    if (r < 0.1) return 0;
    if (r < 0.2) return quarter(rnd, 0, 40);
    return Math.round(capacity * rnd() * 0.9 * 4) / 4;
  };
  const remote = budget();
  let onsite = budget();

  // entries
  const entries: Entry[] = [];
  const nEntries = int(rnd, 0, 12);
  for (let i = 0; i < nEntries; i++) {
    const type = pick(rnd, ['vacation', 'onsite', 'internal'] as const);
    const shape = rnd();
    const id = `e${i}`;
    const entry: Entry = { id, type, start };
    if (shape < 0.5) {
      // single day around / inside the period
      entry.start = addDays(start, int(rnd, -10, len + 5));
    } else if (shape < 0.75) {
      // range
      entry.start = addDays(start, int(rnd, -20, len + 5));
      entry.end = addDays(entry.start, int(rnd, 0, 30));
    } else {
      // weekly: mostly starting before / in the first week of the period (legacy bug #8 otherwise)
      entry.start = rnd() < 0.95 ? addDays(start, int(rnd, -40, 6)) : addDays(start, int(rnd, 7, len + 5));
      entry.weekly = true;
    }

    if (type === 'internal' && rnd() < 0.5) {
      // partial hours ≥ 0.25 and ≤ that weekday's hours
      const dayHours = entry.end
        ? Math.min(...hours.filter((h) => h > 0))
        : H(entry.start);
      if (dayHours >= 0.25) {
        entry.hours = quarter(rnd, 0.25, dayHours);
      }
    } else if (type !== 'internal' && rnd() < 0.1) {
      // hours on vacation/on-site are ignored by both engines
      entry.hours = quarter(rnd, 0.25, 8);
    }
    entries.push(entry);
  }

  // Mostly keep the on-site budget ≥ the planned on-site hours (legacy bug #3 otherwise):
  // upper bound = Σ H over the distinct period dates covered by on-site entries.
  const onsiteDates = new Set<string>();
  for (const e of entries) {
    if (e.type !== 'onsite') continue;
    const last = e.end ?? (e.weekly ? end : e.start);
    for (let d = e.start; d <= last; d = addDays(d, e.weekly && !e.end ? 7 : 1)) {
      if (d >= start && d <= end) onsiteDates.add(d);
    }
  }
  const plannedMax = [...onsiteDates].reduce((a, d) => a + H(d), 0);
  if (onsite < plannedMax && rnd() < 0.85) onsite = plannedMax + quarter(rnd, 0, 40);

  return {
    budget: { remote, onsite },
    period: { start, end },
    week,
    // Half working days (24.12./31.12., owner rule 2026-12-04) are new in v2 – off for parity.
    holidays: { region: 'BY', excluded: ['MARIAHIMMELFAHRT', ...HALF_DAY_IDS] },
    entries,
  };
}

// ---- legacy runner ----------------------------------------------------------------------------
function runLegacy(l: Scenario['legacy']) {
  const c = new CalculatorStore();
  c._reststundenRZ = l.rz;
  c._reststundenSZ = l.sz;
  c._ersterTagAbruf = l.start;
  c._letzterTagAbruf = l.end;
  c._arbeitszeiten = { ...c._arbeitszeiten, ...l.az };
  c._termine = l.termine;
  const z = c.zusammenfassung;
  return {
    z,
    abrufGesamt: c.abrufZeitenGesamt,
    abgerufen: c.abgerufenZeiten,
    saldoAbruf: c.saldoAbruf,
    saldoRest: c.saldoReststunden,
  };
}
type Legacy = ReturnType<typeof runLegacy>;

const legacyKind = (t: Tag): DayKind | 'F' =>
  t.istFeiertagOderWE ? 'F' : t.istUrlaubstag ? 'vacation' : t.istExternGanztaegig ? 'internalAllDay' : 'work';

/** Why a scenario cannot be compared 1:1 (a deliberately fixed legacy bug), or null. */
function skipReason(s: Scenario, legacy: Legacy): string | null {
  const { start: pStart } = s.input.period;
  // #8 weekly entries apply before their own start in legacy
  for (const e of s.input.entries) {
    if (e.weekly && !e.end && addDays(e.start, -7) >= pStart) return '#8 weekly entry starts after the first week';
  }
  // #10 Mariä Himmelfahrt on a Sunday inside the period becomes a legacy working day
  if (legacy.z.tage.some((t) => t.dateString.endsWith('-08-15') && weekdayOf(t.dateString) === 6)) {
    return '#10 15 Aug on a Sunday';
  }
  const vg = legacy.z.tage.reduce((a, t) => a + t.stundenVorOrtGeplant, 0);
  // #3 planned on-site above the on-site budget
  if (vg > s.legacy.sz) return '#3 planned on-site > on-site budget';
  for (const t of legacy.z.tage) {
    const k = legacyKind(t);
    // #4 internal hours above the day's hours
    if (k === 'work' && t.stundenExternGeplant > t.stundenGearbeitet) return '#4 internal hours > day hours';
    // #1 partial internal hours on the RZ run-out day
    if (t.istLetzterTagRZ && t.stundenExternGeplant > 0) return '#1 partial internal on RZ run-out day';
    // #2 SZ run-out day with remote or partial internal hours
    if (t.istLetzterTagSZ && (t.stundenRemote > 0 || t.stundenExternGeplant > 0)) {
      return '#2 SZ run-out day with remote/internal hours';
    }
  }
  return null;
}

// ---- comparison -------------------------------------------------------------------------------
function compare(s: Scenario, legacy: Legacy, plan: PlanResult): string[] {
  const errs: string[] = [];
  const near = (what: string, a: number, b: number) => {
    if (!(Math.abs(a - b) <= TOL)) errs.push(`${what}: legacy ${a} vs v2 ${b}`);
  };
  const tage = legacy.z.tage;
  if (tage.length !== plan.days.length) {
    errs.push(`day count: legacy ${tage.length} vs v2 ${plan.days.length}`);
    return errs;
  }
  tage.forEach((t, i) => {
    const d = plan.days[i];
    const at = `${t.dateString}`;
    if (t.dateString !== d.date) errs.push(`${at}: date ${d.date}`);
    const lk = legacyKind(t);
    const nk = d.kind === 'weekend' || d.kind === 'holiday' ? 'F' : d.kind;
    if (lk !== nk) errs.push(`${at}: kind legacy ${lk} vs v2 ${d.kind}`);
    near(`${at} toWork`, t.stundenZuArbeiten, d.toWork);
    near(`${at} worked`, t.stundenGearbeitet, d.worked);
    near(`${at} vacation`, t.stundenUrlaub, d.vacation);
    near(`${at} remote`, t.stundenRemote, d.remote);
    near(`${at} onsitePlanned`, t.stundenVorOrtGeplant, d.onsitePlanned);
    near(`${at} onsiteAuto`, t.stundenVorOrtRest, d.onsiteAuto);
    near(`${at} internalPlanned`, t.stundenExternGeplant, d.internalPlanned);
    near(`${at} internalAuto`, t.stundenExternRest, d.internalAuto);
  });

  const z = legacy.z;
  const pairs = [
    ['total', z.zeitGesamt],
    ['weekendsHolidays', z.zeitFeierOderWE],
    ['vacation', z.zeitUrlaub],
    ['toWork', z.zeitZuArbeiten],
    ['worked', z.zeitGearbeitet],
    ['remote', z.zeitRemote],
    ['onsitePlanned', z.zeitVorOrtGeplant],
    ['onsiteAuto', z.zeitVorOrtRest],
    ['internalPlanned', z.zeitExternGeplant],
    ['internalAuto', z.zeitExternRest],
  ] as const;
  for (const [k, lz] of pairs) {
    near(`totals.${k}.hours`, lz.stunden, plan.totals[k].hours);
    near(`totals.${k}.days`, lz.tage, plan.totals[k].days);
  }
  const figs = [
    ['budgetTotal', legacy.abrufGesamt],
    ['billed', legacy.abgerufen],
    ['budgetBalance', legacy.saldoAbruf],
    ['benchBalance', legacy.saldoRest],
  ] as const;
  for (const [k, lz] of figs) {
    near(`figures.${k}.hours`, lz.stunden, plan.figures[k].hours);
    near(`figures.${k}.days`, lz.tage, plan.figures[k].days);
  }
  near('figures.budgetAfterPlanned.hours', legacy.abrufGesamt.stunden - z.zeitVorOrtGeplant.stunden, plan.figures.budgetAfterPlanned.hours);
  near('figures.onsiteOverbooked.hours', 0, plan.figures.onsiteOverbooked.hours);

  // stat tile 3 (legacy formula, day amounts)
  const tageSZ = z.zeitVorOrtRest.tage + z.zeitVorOrtGeplant.tage;
  const tageGes = z.zeitRemote.tage + tageSZ;
  const legacyDays = tageSZ / (tageGes / 5);
  const legacyPercent = (100 / tageGes) * tageSZ;
  if (Number.isFinite(legacyDays)) {
    if (!plan.onsitePerWeek) errs.push(`onsitePerWeek: legacy ${legacyDays} vs v2 null`);
    else {
      near('onsitePerWeek.days', legacyDays, plan.onsitePerWeek.days);
      near('onsitePerWeek.percent', legacyPercent, plan.onsitePerWeek.percent);
    }
  } else if (plan.onsitePerWeek) {
    errs.push(`onsitePerWeek: legacy NaN vs v2 ${JSON.stringify(plan.onsitePerWeek)}`);
  }

  // month summaries (#18, new definition) recomputed from legacy per-day values
  const months = new Map<string, { workdays: number; hours: number; remote: number; onsite: number; internal: number; vacationDays: number }>();
  for (const t of tage) {
    const m = monthOf(t.dateString);
    const ms = months.get(m) ?? { workdays: 0, hours: 0, remote: 0, onsite: 0, internal: 0, vacationDays: 0 };
    const k = legacyKind(t);
    if (k === 'work' || k === 'internalAllDay') {
      ms.workdays++;
      ms.hours += t.stundenGearbeitet;
      ms.remote += t.stundenRemote;
      ms.onsite += t.stundenVorOrtGeplant + t.stundenVorOrtRest;
      ms.internal += t.stundenExternGeplant + t.stundenExternRest;
    } else if (k === 'vacation') ms.vacationDays++;
    months.set(m, ms);
  }
  if (months.size !== plan.months.length) errs.push(`months: legacy ${months.size} vs v2 ${plan.months.length}`);
  for (const pm of plan.months) {
    const lm = months.get(pm.month);
    if (!lm) {
      errs.push(`month ${pm.month} missing in legacy`);
      continue;
    }
    for (const k of ['workdays', 'hours', 'remote', 'onsite', 'internal', 'vacationDays'] as const) {
      near(`month ${pm.month}.${k}`, lm[k], pm[k]);
    }
  }

  // verdict consistent with the legacy figures (no over-booking in compared scenarios)
  const expected =
    legacy.saldoRest.stunden > 0.005 ? 'short' : legacy.saldoAbruf.stunden > 0.005 ? 'leftover' : 'fits';
  if (plan.verdict !== expected) errs.push(`verdict: expected ${expected} vs v2 ${plan.verdict}`);
  return errs;
}

// ---- tests ------------------------------------------------------------------------------------
describe('legacy vs v2 engine', () => {
  test('process runs in Europe/Berlin (legacy engine uses local dates)', () => {
    expect(new Date(2022, 6, 1).getTimezoneOffset()).toBe(-120);
  });

  test('BY holidays 2014–2031: feiertagejs 1.3.2 (legacy) == 1.5.1 (v2)', () => {
    const diffs: string[] = [];
    for (let y = 2014; y <= 2031; y++) {
      const legacy = legacyGetHolidays(y, 'BY')
        .map((h) => `${h.dateString} ${h.name}`)
        .sort();
      const v2 = listHolidays('BY', `${y}-01-01`, `${y}-12-31`)
        .map((h) => `${h.date} ${h.id}`)
        .sort();
      if (legacy.join() !== v2.join()) diffs.push(`${y}: legacy [${legacy}] v2 [${v2}]`);
    }
    expect(diffs).toEqual([]);
  });

  test('G1 and G3 without the internal entry on the run-out day match legacy exactly', () => {
    const g3 = { ...G3, entries: G3.entries.filter((e) => e.type !== 'internal') };
    for (const input of [G1, g3]) {
      const s = toLegacy(input);
      const legacy = runLegacy(s.legacy);
      expect(skipReason(s, legacy)).toBeNull();
      expect(compare(s, legacy, computePlan(input))).toEqual([]);
    }
  });

  test('G2–G5 hit fixed legacy bugs: skipped, and they really differ', () => {
    const reasons = [G2, G3, G4, G5].map((input) => {
      const s = toLegacy(input);
      const legacy = runLegacy(s.legacy);
      const errs = compare(s, legacy, computePlan(input));
      return [skipReason(s, legacy), errs.length > 0];
    });
    expect(reasons).toEqual([
      ['#8 weekly entry starts after the first week', true],
      ['#1 partial internal on RZ run-out day', true],
      ['#10 15 Aug on a Sunday', true],
      // G5 differs only by float residue (#5): within tolerance, nothing to skip
      [null, false],
    ]);
    // the residue itself
    const g5 = runLegacy(toLegacy(G5).legacy);
    expect(g5.saldoAbruf.stunden).not.toBe(0);
    expect(computePlan(G5).figures.budgetBalance.hours).toBe(0);
  });

  test(`${SCENARIOS} generated scenarios agree (≥ ${MIN_COMPARED} compared)`, () => {
    const rnd = mulberry32(SEED);
    const skipped = new Map<string, number>();
    const skippedDiffering = new Map<string, number>();
    const coverage = new Map<string, number>();
    const cover = (what: string, yes: boolean) => yes && coverage.set(what, (coverage.get(what) ?? 0) + 1);
    let compared = 0;
    const failures: string[] = [];
    for (let n = 0; n < SCENARIOS; n++) {
      const s = toLegacy(generate(rnd));
      const legacy = runLegacy(s.legacy);
      const plan = computePlan(s.input);
      const reason = skipReason(s, legacy);
      if (reason) {
        skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
        if (compare(s, legacy, plan).length) skippedDiffering.set(reason, (skippedDiffering.get(reason) ?? 0) + 1);
        continue;
      }
      compared++;
      const t = legacy.z.tage;
      cover('remote run-out split', t.some((d) => d.istLetzterTagRZ && d.stundenRemote > 0 && d.stundenVorOrtRest > 0));
      cover('on-site run-out split', t.some((d) => d.istLetzterTagSZ && d.stundenVorOrtRest > 0 && d.stundenExternRest > 0));
      cover('vacation', t.some((d) => d.istUrlaubstag));
      cover('internal all day', t.some((d) => !d.istFeiertagOderWE && !d.istUrlaubstag && d.istExternGanztaegig));
      cover('internal partial', t.some((d) => legacyKind(d) === 'work' && d.stundenExternGeplant > 0));
      cover('on-site planned', t.some((d) => d.stundenVorOrtGeplant > 0));
      cover('holiday on a weekday', plan.days.some((d) => d.kind === 'holiday'));
      cover('15 Aug on a weekday (excluded)', plan.days.some((d) => d.holiday?.excluded && d.weekday < 5));
      cover(`verdict ${plan.verdict}`, true);
      const errs = compare(s, legacy, plan);
      if (errs.length && failures.length < 5) {
        failures.push(`scenario #${n} ${JSON.stringify(s.input)}\n  ${errs.slice(0, 8).join('\n  ')}`);
      }
    }
    const fmt = (m: Map<string, number>) => [...m.entries()].map(([k, v]) => `${k}: ${v}`).join(', ');
    console.log(`differential: ${SCENARIOS} scenarios, ${compared} compared, ${SCENARIOS - compared} skipped`);
    console.log(`  skipped by reason: ${fmt(skipped)}`);
    console.log(`  skipped that really differ: ${fmt(skippedDiffering)}`);
    console.log(`  compared scenarios covering: ${fmt(coverage)}`);
    expect(failures).toEqual([]);
    expect(compared).toBeGreaterThanOrEqual(MIN_COMPARED);
    for (const what of ['remote run-out split', 'on-site run-out split', 'vacation', 'internal all day', 'internal partial', 'on-site planned', 'holiday on a weekday', '15 Aug on a weekday (excluded)']) {
      expect(coverage.get(what) ?? 0).toBeGreaterThanOrEqual(50);
    }
  }, 600_000);
});
