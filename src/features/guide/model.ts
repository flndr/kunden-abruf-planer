/**
 * Setup guide – pure logic (no React): the draft the guide edits, step validation, and how
 * the draft is applied to the plan store. Tested in model.test.ts.
 */
import { isISODate, todayISO, WEEKDAYS, type HolidayId, type ISODate, type PlanInput, type Region, type Weekday } from '../../engine';
import { emptyPlan, LEGACY_DEFAULT_EXCLUDED, usePlan, type BudgetMode } from '../../store/plan';

/** Steps in order. `welcome` is an intro without a step number; the others count "1 of 4" … */
export const STEPS = ['welcome', 'period', 'budget', 'week', 'done'] as const;
export type GuideStep = (typeof STEPS)[number];

/** Steps that show "Step n of N" (everything after the welcome). */
export const NUMBERED_STEPS = STEPS.length - 1;

/** Everything the guide lets the user change. Entries and holiday ticks are not part of it. */
export interface GuideDraft {
  budget: { remote: number; onsite: number };
  budgetMode: BudgetMode;
  /** On-site share in percent (0–100), used in `share` mode. */
  onsiteShare: number;
  period: { start: ISODate; end: ISODate };
  week: Record<Weekday, number>;
  region: Region;
}

/** The plan-store state (data + actions) the guide reads and writes. */
export type PlanState = ReturnType<typeof usePlan.getState>;

/** Mariä Himmelfahrt – excluded by default in Bavaria only (same rule as setup/HolidaysCard). */
const ASSUMPTION: HolidayId = 'MARIAHIMMELFAHRT';

/**
 * Where a guide session starts from.
 * - Example plan: an empty plan (budget 0, so the user has to enter it; period from today).
 * - Own plan: the current values, so the guide can be re-run to adjust them.
 */
export function initialDraft(s: Pick<PlanState, 'isExample' | 'budget' | 'period' | 'week' | 'holidays' | 'budgetMode' | 'onsiteShare'>, today: ISODate = todayISO()): GuideDraft {
  if (s.isExample) {
    const p = emptyPlan(today);
    return { budget: { ...p.budget }, budgetMode: 'split', onsiteShare: 0, period: { ...p.period }, week: { ...p.week }, region: p.holidays.region };
  }
  return {
    budget: { ...s.budget },
    budgetMode: s.budgetMode,
    onsiteShare: s.onsiteShare,
    period: { ...s.period },
    week: { ...s.week },
    region: s.holidays.region,
  };
}

/** Holidays after a region change: Mariä Himmelfahrt is reset (excluded only in BY), other ticks stay. */
export function holidaysFor(region: Region, base: PlanInput['holidays'] | null): PlanInput['holidays'] {
  if (!base) return { region, excluded: region === 'BY' ? [...LEGACY_DEFAULT_EXCLUDED] : [] };
  if (base.region === region) return base;
  const rest = base.excluded.filter((id) => id !== ASSUMPTION);
  return { region, excluded: region === 'BY' ? [...rest, ASSUMPTION] : rest };
}

/**
 * The plan the draft results in. `base` = the current plan when re-running the guide
 * (keeps entries and holiday ticks), `null` when starting from the example (fresh plan).
 */
export function planFromDraft(d: GuideDraft, base: PlanInput | null): PlanInput {
  return {
    budget: { ...d.budget },
    period: { ...d.period },
    week: { ...d.week },
    holidays: holidaysFor(d.region, base ? base.holidays : null),
    entries: base ? base.entries : [],
  };
}

export const weekTotal = (week: Record<Weekday, number>) => WEEKDAYS.reduce((sum, d) => sum + (week[d] || 0), 0);

export const allEqual = (week: Record<Weekday, number>) => WEEKDAYS.every((d) => week[d] === week.mon);

/** The same hours on every weekday. */
export const sameWeek = (hours: number): Record<Weekday, number> => ({ mon: hours, tue: hours, wed: hours, thu: hours, fri: hours });

export type GuideError = 'date' | 'endBeforeStart' | 'budgetZero' | 'weekZero';

/** Why the user can't continue past `step` – `null` when the step is fine. */
export function stepError(step: GuideStep, d: GuideDraft): GuideError | null {
  switch (step) {
    case 'period':
      if (!isISODate(d.period.start) || !isISODate(d.period.end)) return 'date';
      return d.period.end < d.period.start ? 'endBeforeStart' : null;
    case 'budget':
      return d.budget.remote + d.budget.onsite > 0 ? null : 'budgetZero';
    case 'week':
      return weekTotal(d.week) > 0 ? null : 'weekZero';
    default:
      return null;
  }
}

/** Index of the first step with an error, or -1 when the draft can be applied. */
export function firstInvalidStep(d: GuideDraft): number {
  return STEPS.findIndex((s) => stepError(s, d) !== null);
}

/** Open automatically once: a brand-new user who sees the generated example plan. */
export const shouldAutoOpen = (guideSeen: boolean, isExample: boolean) => !guideSeen && isExample;

/**
 * Write the draft to the plan store.
 * - From the example: replace everything (drops the example entries).
 * - Own plan: only the changed parts, via the regular setters – entries stay; holiday ticks
 *   are reset only when the region changed (as setup/HolidaysCard does).
 */
export function applyDraft(d: GuideDraft, fromExample: boolean, s: PlanState = usePlan.getState()): void {
  if (fromExample) {
    s.replaceAll(planFromDraft(d, null), { budgetMode: d.budgetMode, onsiteShare: d.onsiteShare });
    return;
  }
  if (d.budget.remote !== s.budget.remote || d.budget.onsite !== s.budget.onsite) s.setBudget({ ...d.budget });
  if (d.budgetMode !== s.budgetMode || d.onsiteShare !== s.onsiteShare) s.setBudgetEntry({ budgetMode: d.budgetMode, onsiteShare: d.onsiteShare });
  if (d.period.start !== s.period.start || d.period.end !== s.period.end) s.setPeriod({ ...d.period });
  for (const day of WEEKDAYS) if (d.week[day] !== s.week[day]) s.setWeekday(day, d.week[day]);
  if (d.region !== s.holidays.region) {
    s.setRegion(d.region);
    s.setHolidayExcluded(ASSUMPTION, d.region === 'BY');
  }
}

/* ---------- Inline markup in guide texts ---------- */

export type RichToken = { kind: 'text'; text: string } | { kind: 'term'; id: string; text: string } | { kind: 'strong'; text: string };

/**
 * Tiny markup for translatable sentences: `[[termId|visible text]]` renders a <Term>,
 * `**text**` renders bold. Everything else is plain text.
 */
export function parseRich(input: string): RichToken[] {
  const out: RichToken[] = [];
  const re = /\[\[(\w+)\|([^\]]+)\]\]|\*\*([^*]+)\*\*/g;
  let last = 0;
  for (let match = re.exec(input); match; match = re.exec(input)) {
    if (match.index > last) out.push({ kind: 'text', text: input.slice(last, match.index) });
    if (match[1] !== undefined) out.push({ kind: 'term', id: match[1], text: match[2] });
    else out.push({ kind: 'strong', text: match[3] });
    last = re.lastIndex;
  }
  if (last < input.length) out.push({ kind: 'text', text: input.slice(last) });
  return out;
}
