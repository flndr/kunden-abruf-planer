import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  addDays, addMonths, endOfMonth, todayISO, weekdayOf,
  type Entry, type EntryType, type HolidayId, type ISODate, type PlanInput, type Region, type Weekday,
} from '../engine';
import { jsonStorage, newId } from './storage';
import { detectLang } from './prefs';

/** The persisted plan = exactly the engine input. */
export type PlanData = PlanInput;

export type EntryDraft = Omit<Entry, 'id'>;

/**
 * How the user enters the budget (UI only – the engine always gets remote/on-site hours):
 * `split` = remote and on-site hours separately; `share` = total hours + on-site share in %,
 * remote/on-site are derived from it (features/setup/budget.ts).
 */
export type BudgetMode = 'split' | 'share';

interface PlanStore extends PlanData {
  /** True while the generated example is untouched – shows the "example data" hint. */
  isExample: boolean;
  budgetMode: BudgetMode;
  /** On-site share in percent (0–100), used in `share` mode. */
  onsiteShare: number;
  setBudgetEntry: (patch: Partial<{ budgetMode: BudgetMode; onsiteShare: number }>) => void;
  setBudget: (patch: Partial<PlanData['budget']>) => void;
  setPeriod: (patch: Partial<PlanData['period']>) => void;
  setWeekday: (day: Weekday, hours: number) => void;
  setRegion: (region: Region) => void;
  setHolidayExcluded: (id: HolidayId, excluded: boolean) => void;
  addEntry: (draft: EntryDraft) => string;
  updateEntry: (id: string, patch: Partial<EntryDraft>) => void;
  removeEntry: (id: string) => void;
  /** Replace the whole plan (import, setup guide). The entry mode defaults to `split`. */
  replaceAll: (data: PlanData, entry?: Partial<{ budgetMode: BudgetMode; onsiteShare: number }>) => void;
  loadExample: () => void;
  clearAll: () => void;
  dismissExample: () => void;
}

export const LEGACY_DEFAULT_EXCLUDED: HolidayId[] = ['MARIAHIMMELFAHRT'];

const fullWeek = (h: number): Record<Weekday, number> => ({ mon: h, tue: h, wed: h, thu: h, fri: h });

/** Next date ≥ from that falls on weekday (0 = Monday). */
function nextWeekday(from: ISODate, weekday: number): ISODate {
  return addDays(from, (weekday - weekdayOf(from) + 7) % 7);
}

/** Example plan around today: ~6 months, legacy default budget, a few typical entries. */
export function examplePlan(today: ISODate = todayISO()): PlanData {
  const de = detectLang() === 'de';
  const start = today;
  const end = endOfMonth(addMonths(start, 5));
  const vacationStart = nextWeekday(addDays(start, 70), 0);
  return {
    budget: { remote: 580, onsite: 300 },
    period: { start, end },
    week: fullWeek(8),
    holidays: { region: 'BY', excluded: [...LEGACY_DEFAULT_EXCLUDED] },
    entries: [
      { id: newId(), type: 'onsite', start: nextWeekday(start, 1), weekly: true, note: de ? 'Team-Tag beim Kunden' : 'Team day at the client' },
      { id: newId(), type: 'internal', start: nextWeekday(start, 4), weekly: true, hours: 2, note: de ? 'Jour fixe Agentur' : 'Agency jour fixe' },
      { id: newId(), type: 'internal', start: nextWeekday(addDays(start, 40), 3), note: de ? 'Agentur-Offsite' : 'Agency offsite' },
      { id: newId(), type: 'vacation', start: vacationStart, end: addDays(vacationStart, 11), note: de ? 'Sommerurlaub' : 'Summer holiday' },
    ],
  };
}

export function emptyPlan(today: ISODate = todayISO()): PlanData {
  return {
    budget: { remote: 0, onsite: 0 },
    period: { start: today, end: endOfMonth(addMonths(today, 5)) },
    week: fullWeek(8),
    holidays: { region: 'BY', excluded: [...LEGACY_DEFAULT_EXCLUDED] },
    entries: [],
  };
}

const sortEntries = (entries: Entry[]) =>
  [...entries].sort((a, b) => (a.start === b.start ? a.type.localeCompare(b.type) : a.start < b.start ? -1 : 1));

export const usePlan = create<PlanStore>()(
  persist(
    (set) => ({
      ...examplePlan(),
      isExample: true,
      budgetMode: 'split',
      onsiteShare: 0,
      setBudgetEntry: (patch) => set({ ...patch, isExample: false }),
      setBudget: (patch) => set((s) => ({ budget: { ...s.budget, ...patch }, isExample: false })),
      setPeriod: (patch) => set((s) => ({ period: { ...s.period, ...patch }, isExample: false })),
      setWeekday: (day, hours) => set((s) => ({ week: { ...s.week, [day]: hours }, isExample: false })),
      setRegion: (region) => set((s) => ({ holidays: { ...s.holidays, region }, isExample: false })),
      setHolidayExcluded: (id, excluded) =>
        set((s) => {
          const rest = s.holidays.excluded.filter((x) => x !== id);
          return { holidays: { ...s.holidays, excluded: excluded ? [...rest, id] : rest }, isExample: false };
        }),
      addEntry: (draft) => {
        const id = newId();
        set((s) => ({ entries: sortEntries([...s.entries, { ...clean(draft), id }]), isExample: false }));
        return id;
      },
      updateEntry: (id, patch) =>
        set((s) => ({
          entries: sortEntries(s.entries.map((e) => (e.id === id ? { ...clean({ ...e, ...patch }), id } : e))),
          isExample: false,
        })),
      removeEntry: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id), isExample: false })),
      replaceAll: (data, entry) =>
        set({
          ...data,
          entries: sortEntries(data.entries),
          isExample: false,
          budgetMode: entry?.budgetMode ?? 'split',
          onsiteShare: entry?.onsiteShare ?? 0,
        }),
      loadExample: () => set({ ...examplePlan(), isExample: true, budgetMode: 'split', onsiteShare: 0 }),
      clearAll: () => set({ ...emptyPlan(), isExample: false, budgetMode: 'split', onsiteShare: 0 }),
      dismissExample: () => set({ isExample: false }),
    }),
    {
      name: 'kap:plan:v2',
      version: 2,
      storage: jsonStorage,
      partialize: ({ budget, period, week, holidays, entries, isExample, budgetMode, onsiteShare }) => ({
        budget, period, week, holidays, entries, isExample, budgetMode, onsiteShare,
      }),
    },
  ),
);

/** Normalise an entry: drop fields that don't apply to its shape/type. */
function clean<T extends EntryDraft>(e: T): T {
  const out = { ...e };
  if (out.end !== undefined && out.end <= out.start) delete out.end;
  if (out.end !== undefined) delete out.weekly;
  if (out.type !== 'internal') delete out.hours;
  if (!out.weekly) delete out.weekly;
  if (!out.note?.trim()) delete out.note;
  return out;
}

/** Selector: the engine input (stable object shape for memoisation). */
export const selectInput = (s: PlanStore): PlanInput => ({
  budget: s.budget,
  period: s.period,
  week: s.week,
  holidays: s.holidays,
  entries: s.entries,
});

export type { EntryType };
