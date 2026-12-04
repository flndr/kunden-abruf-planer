/**
 * Plan export / import (pure, no React, no DOM).
 *
 * Accepts
 *  - the v2 export `{ app: 'kap', version: 2, exportedAt, plan }`,
 *  - a bare v2 plan or the persisted zustand shape `{ state: plan, version }`,
 *  - the legacy 2022 object stored under localStorage key "KAP"
 *    (`_reststundenRZ`, `_reststundenSZ`, `_ersterTagAbruf`, `_letzterTagAbruf`,
 *    `_arbeitszeiten`, `_termine`; docs/ANALYSIS.md §4).
 *
 * Everything is sanitised: numbers ≥ 0, ISO dates checked, broken entries dropped
 * and counted, invalid fields replaced by defaults and counted.
 *
 * How the budget is entered (`budgetMode` / `onsiteShare`, UI only) travels as optional fields
 * next to `budget` in the plan object – the same place the persisted store keeps them.
 * Missing → split; legacy files are always split.
 */
import {
  addDays, addMonths, endOfMonth, isISODate, todayISO, weekdayOf, ENTRY_TYPES, REGIONS, WEEKDAYS,
  type Entry, type EntryType, type HolidayId, type ISODate, type PlanInput, type Region, type Weekday,
} from '../../engine';
import type { BudgetMode } from '../../store/plan';
import { initialShare } from '../setup/budget';

/** Mirrors `LEGACY_DEFAULT_EXCLUDED` in src/store/plan.ts (kept local so this module stays store-free). */
const LEGACY_EXCLUDED: HolidayId[] = ['MARIAHIMMELFAHRT'];

export const EXPORT_APP = 'kap';
export const EXPORT_VERSION = 2;

/** How the budget is entered (store `budgetMode` / `onsiteShare`). Never affects the calculation. */
export interface BudgetEntry {
  budgetMode: BudgetMode;
  /** On-site share in percent (0–100), used in `share` mode. */
  onsiteShare: number;
}

export const DEFAULT_BUDGET_ENTRY: Readonly<BudgetEntry> = { budgetMode: 'split', onsiteShare: 0 };

export interface ExportFile {
  app: typeof EXPORT_APP;
  version: typeof EXPORT_VERSION;
  /** ISO timestamp */
  exportedAt: string;
  /** The engine input, optionally with the budget entry mode (older files: without). */
  plan: PlanInput & Partial<BudgetEntry>;
}

export type ImportFormat = 'v2' | 'legacy';

export type ImportError =
  /** not parseable as JSON */
  | 'json'
  /** valid JSON but neither a KAP export nor legacy KAP data */
  | 'unknown';

export type ImportResult =
  | {
      ok: true;
      format: ImportFormat;
      plan: PlanInput;
      /** How the budget was entered; `split` when the file has none (always for legacy files). */
      budgetEntry?: BudgetEntry;
      /** entries imported */
      entries: number;
      /** entries dropped because they were broken */
      skipped: number;
      /** top-level values (budget, dates, weekday hours, region …) replaced by defaults */
      repaired: number;
    }
  | { ok: false; error: ImportError };

/* ---------------------------------------------------------------- export */

/** `entry` (optional) adds `budgetMode` / `onsiteShare` to the exported plan. */
export function buildExport(plan: PlanInput, entry?: BudgetEntry, now: Date = new Date()): ExportFile {
  return {
    app: EXPORT_APP,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    plan: {
      budget: { remote: plan.budget.remote, onsite: plan.budget.onsite },
      ...(entry && { budgetMode: entry.budgetMode, onsiteShare: entry.onsiteShare }),
      period: { start: plan.period.start, end: plan.period.end },
      week: { ...plan.week },
      holidays: { region: plan.holidays.region, excluded: [...plan.holidays.excluded] },
      entries: plan.entries.map((e) => ({ ...e })),
    },
  };
}

export function exportFileName(today: ISODate = todayISO()): string {
  return `kap-plan-${today}.json`;
}

export function serializeExport(file: ExportFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

/* ---------------------------------------------------------------- helpers */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Finite, ≥ 0 number (numeric strings with "," or "." accepted), else null. */
function toHours(v: unknown): number | null {
  let n: number;
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string' && v.trim() !== '') n = Number(v.trim().replace(',', '.'));
  else return null;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const ENTRY_TYPE_SET: ReadonlySet<string> = new Set(ENTRY_TYPES);
const REGION_SET: ReadonlySet<string> = new Set(REGIONS);

const MAX_NOTE = 200;

/** Counts values that had to be replaced by a default. */
class Repairs {
  n = 0;
  num(v: unknown, fallback: number): number {
    const h = toHours(v);
    if (h === null) {
      this.n++;
      return fallback;
    }
    return h;
  }
  date(v: unknown, fallback: ISODate): ISODate {
    if (isISODate(v)) return v;
    this.n++;
    return fallback;
  }
}

/** Unique id: keeps a valid unused id, else makes a new one. */
function idFor(raw: unknown, used: Set<string>, makeId: () => string): string {
  let id = typeof raw === 'string' && raw.trim() ? raw.trim() : '';
  while (!id || used.has(id)) id = makeId();
  used.add(id);
  return id;
}

/** Build a clean entry (same normalisation as the store's `clean`). */
function makeEntry(
  id: string,
  type: EntryType,
  start: ISODate,
  end: ISODate | undefined,
  weekly: boolean,
  hours: number | undefined,
  note: unknown,
): Entry {
  const e: Entry = { id, type, start };
  if (end !== undefined && end > start) e.end = end;
  else if (weekly) e.weekly = true;
  if (type === 'internal' && hours !== undefined && hours > 0) e.hours = hours;
  if (typeof note === 'string' && note.trim()) e.note = note.trim().slice(0, MAX_NOTE);
  return e;
}

/* ---------------------------------------------------------------- v2 */

function defaultPlan(): PlanInput {
  const today = todayISO();
  return {
    budget: { remote: 0, onsite: 0 },
    period: { start: today, end: endOfMonth(addMonths(today, 5)) },
    week: { mon: 8, tue: 8, wed: 8, thu: 8, fri: 8 },
    holidays: { region: 'BY', excluded: [...LEGACY_EXCLUDED] },
    entries: [],
  };
}

/**
 * `budgetMode` / `onsiteShare` next to the plan's budget. Missing → split / 0 (not a repair);
 * present but invalid → default and counted. In share mode the share is made to match the hours
 * (the hours are what the engine uses).
 */
function readBudgetEntry(raw: Obj, budget: PlanInput['budget'], fix: Repairs): BudgetEntry {
  let budgetMode: BudgetMode = DEFAULT_BUDGET_ENTRY.budgetMode;
  if (raw.budgetMode === 'split' || raw.budgetMode === 'share') budgetMode = raw.budgetMode;
  else if (raw.budgetMode !== undefined) fix.n++;
  let onsiteShare = DEFAULT_BUDGET_ENTRY.onsiteShare;
  if (raw.onsiteShare !== undefined) {
    const p = toHours(raw.onsiteShare);
    if (p === null || p > 100) fix.n++;
    else onsiteShare = p;
  }
  if (budgetMode === 'share') onsiteShare = initialShare(budget.remote, budget.onsite, onsiteShare);
  return { budgetMode, onsiteShare };
}

const looksLikePlan = (v: unknown): v is Obj => isObj(v) && (isObj(v.period) || isObj(v.budget)) && (isObj(v.week) || Array.isArray(v.entries));

/** The plan object inside a v2 export, a persisted store snapshot or a bare plan. */
function findV2Plan(v: Obj): Obj | null {
  if (v.app === EXPORT_APP && looksLikePlan(v.plan)) return v.plan;
  if (looksLikePlan(v.state)) return v.state; // zustand persist snapshot
  if (looksLikePlan(v)) return v;
  return null;
}

function sanitizeV2(raw: Obj, makeId: () => string): Extract<ImportResult, { ok: true }> {
  const def = defaultPlan();
  const fix = new Repairs();

  const budget = isObj(raw.budget) ? raw.budget : {};
  const period = isObj(raw.period) ? raw.period : {};
  const week = isObj(raw.week) ? raw.week : {};
  const holidays = isObj(raw.holidays) ? raw.holidays : {};

  let region: Region = def.holidays.region;
  if (typeof holidays.region === 'string' && REGION_SET.has(holidays.region)) region = holidays.region as Region;
  else fix.n++;
  let excluded: HolidayId[] = [...def.holidays.excluded];
  if (Array.isArray(holidays.excluded)) {
    excluded = [...new Set(holidays.excluded.filter((x): x is string => typeof x === 'string' && x.length > 0))];
  } else fix.n++;

  const plan: PlanInput = {
    budget: { remote: fix.num(budget.remote, 0), onsite: fix.num(budget.onsite, 0) },
    period: { start: fix.date(period.start, def.period.start), end: fix.date(period.end, def.period.end) },
    week: Object.fromEntries(WEEKDAYS.map((d) => [d, fix.num(week[d], def.week[d])])) as Record<Weekday, number>,
    holidays: { region, excluded },
    entries: [],
  };

  const list = Array.isArray(raw.entries) ? raw.entries : [];
  if (raw.entries !== undefined && !Array.isArray(raw.entries)) fix.n++;
  const used = new Set<string>();
  let skipped = 0;
  for (const e of list) {
    if (!isObj(e) || !ENTRY_TYPE_SET.has(e.type as string) || !isISODate(e.start)) {
      skipped++;
      continue;
    }
    const hasEnd = e.end !== undefined && e.end !== null && e.end !== '';
    if (hasEnd && (!isISODate(e.end) || e.end < e.start)) {
      skipped++;
      continue;
    }
    const hours = toHours(e.hours);
    plan.entries.push(
      makeEntry(
        idFor(e.id, used, makeId),
        e.type as EntryType,
        e.start,
        hasEnd ? (e.end as ISODate) : undefined,
        e.weekly === true,
        hours === null ? undefined : hours,
        e.note,
      ),
    );
  }

  const budgetEntry = readBudgetEntry(raw, plan.budget, fix);
  return { ok: true, format: 'v2', plan, budgetEntry, entries: plan.entries.length, skipped, repaired: fix.n };
}

/* ---------------------------------------------------------------- legacy (2022) */

/** The 2022 app's persisted object (mobx-persist-store, key "KAP"). */
export interface LegacyData {
  _reststundenRZ?: unknown;
  _reststundenSZ?: unknown;
  _ersterTagAbruf?: unknown;
  _letzterTagAbruf?: unknown;
  _arbeitszeiten?: unknown;
  _termine?: unknown;
}

const LEGACY_KEYS = ['_reststundenRZ', '_reststundenSZ', '_ersterTagAbruf', '_letzterTagAbruf', '_arbeitszeiten', '_termine'] as const;

/** Defaults of the 2022 `CalculatorStore` – used for missing legacy fields (that is what the old app did). */
export const LEGACY_DEFAULTS = {
  remote: 580,
  onsite: 300,
  start: '2022-05-01',
  end: '2022-10-31',
  hours: 8,
} as const;

const LEGACY_DAY: Record<Weekday, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday' };
const LEGACY_TYPE: Record<string, EntryType> = { URLAUB: 'vacation', VORORT: 'onsite', EXTERN: 'internal' };

export function isLegacyData(v: unknown): v is LegacyData {
  return isObj(v) && LEGACY_KEYS.some((k) => k in v) && !('plan' in v) && !('budget' in v);
}

export function convertLegacy(data: LegacyData, makeId: () => string): Extract<ImportResult, { ok: true }> {
  const fix = new Repairs();
  const opt = <T>(v: unknown, read: (v: unknown) => T, fallback: T) => (v === undefined ? fallback : read(v));

  const az = isObj(data._arbeitszeiten) ? data._arbeitszeiten : {};
  if (data._arbeitszeiten !== undefined && !isObj(data._arbeitszeiten)) fix.n++;

  const plan: PlanInput = {
    budget: {
      remote: opt(data._reststundenRZ, (v) => fix.num(v, 0), LEGACY_DEFAULTS.remote),
      onsite: opt(data._reststundenSZ, (v) => fix.num(v, 0), LEGACY_DEFAULTS.onsite),
    },
    period: {
      start: opt(data._ersterTagAbruf, (v) => fix.date(v, LEGACY_DEFAULTS.start), LEGACY_DEFAULTS.start),
      end: opt(data._letzterTagAbruf, (v) => fix.date(v, LEGACY_DEFAULTS.end), LEGACY_DEFAULTS.end),
    },
    week: Object.fromEntries(
      WEEKDAYS.map((d) => [d, opt(az[LEGACY_DAY[d]], (v) => fix.num(v, 0), LEGACY_DEFAULTS.hours)]),
    ) as Record<Weekday, number>,
    holidays: { region: 'BY', excluded: [...LEGACY_EXCLUDED] },
    entries: [],
  };

  const list = Array.isArray(data._termine) ? data._termine : [];
  if (data._termine !== undefined && !Array.isArray(data._termine)) fix.n++;
  const used = new Set<string>();
  let skipped = 0;
  for (const t of list) {
    const type = isObj(t) && typeof t.typ === 'string' ? LEGACY_TYPE[t.typ] : undefined;
    if (!isObj(t) || !type || !isISODate(t.dateStringStart)) {
      skipped++;
      continue;
    }
    const hasEnd = t.dateStringEnde !== undefined && t.dateStringEnde !== null && t.dateStringEnde !== '';
    if (hasEnd && (!isISODate(t.dateStringEnde) || t.dateStringEnde < t.dateStringStart)) {
      skipped++;
      continue;
    }
    // Legacy: `stunden || undefined` – 0 / NaN (stored as null) mean "whole day"; only EXTERN uses hours.
    const hours = toHours(t.stunden);
    let start: ISODate = t.dateStringStart;
    // The 2022 app applied weekly repeats to the WHOLE period, also before their own date
    // (legacy bug #8). v2 repeats from the entry's date, so move the start back to the first
    // matching weekday of the period – the imported plan then computes exactly as before.
    if (t.repeat === true && !hasEnd && start > plan.period.start && plan.period.start <= plan.period.end) {
      start = addDays(plan.period.start, (weekdayOf(start) - weekdayOf(plan.period.start) + 7) % 7);
    }
    plan.entries.push(
      makeEntry(
        idFor(undefined, used, makeId),
        type,
        start,
        hasEnd ? (t.dateStringEnde as ISODate) : undefined,
        t.repeat === true,
        hours === null || hours === 0 ? undefined : hours,
        undefined,
      ),
    );
  }

  return { ok: true, format: 'legacy', plan, budgetEntry: { ...DEFAULT_BUDGET_ENTRY }, entries: plan.entries.length, skipped, repaired: fix.n };
}

/* ---------------------------------------------------------------- entry points */

/** Sanitise any parsed value (v2 export, bare plan or legacy object). */
export function importValue(value: unknown, makeId: () => string): ImportResult {
  if (!isObj(value)) return { ok: false, error: 'unknown' };
  if (isLegacyData(value)) return convertLegacy(value, makeId);
  const plan = findV2Plan(value);
  if (plan) return sanitizeV2(plan, makeId);
  return { ok: false, error: 'unknown' };
}

/** Parse a file's text. Never throws. */
export function parseImport(text: string, makeId: () => string): ImportResult {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, error: 'json' };
  }
  return importValue(value, makeId);
}

/** The legacy object under localStorage "KAP" (raw string), if it is one. */
export function parseLegacyStorage(raw: string | null): LegacyData | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return isLegacyData(v) ? v : null;
  } catch {
    return null;
  }
}
