/**
 * KAP engine – public types (the contract between engine and UI).
 *
 * Legacy names (2022 app, see docs/ANALYSIS.md) are given in brackets so the
 * mapping to the original calculation stays traceable.
 */

/** Calendar date as `yyyy-MM-dd`. Never a `Date` object in state or results. */
export type ISODate = string;

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri';
export const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri'];

/** [TerminTyp] vacation = URLAUB, onsite = VORORT, internal = EXTERN/ISO */
export type EntryType = 'vacation' | 'onsite' | 'internal';
export const ENTRY_TYPES: readonly EntryType[] = ['vacation', 'onsite', 'internal'];

/** German states as understood by feiertagejs, plus the city of Augsburg and federal-only. */
export type Region =
  | 'BW' | 'BY' | 'BE' | 'BB' | 'HB' | 'HE' | 'HH' | 'MV'
  | 'NI' | 'NW' | 'RP' | 'SL' | 'SN' | 'ST' | 'SH' | 'TH'
  | 'AUGSBURG' | 'BUND';

/** feiertagejs holiday name, e.g. 'MARIAHIMMELFAHRT'. */
export type HolidayId = string;

/** [TerminStore] A user entry. */
export interface Entry {
  id: string;
  type: EntryType;
  /** First day (inclusive). */
  start: ISODate;
  /** Last day (inclusive) for ranges. Ranges never repeat. */
  end?: ISODate;
  /**
   * Partial day in hours – only meaningful for `internal`. `undefined` = all day.
   * Ignored for vacation and on-site (legacy behaviour).
   */
  hours?: number;
  /** Single days only: repeats every week on the same weekday from `start` until the project end. */
  weekly?: boolean;
  /** Free text label, e.g. "Sprint review". Display only. */
  note?: string;
}

/** Everything the calculation needs. */
export interface PlanInput {
  /** [_reststundenRZ / _reststundenSZ] remaining hours in the project budget */
  budget: { remote: number; onsite: number };
  /** [_ersterTagAbruf / _letzterTagAbruf] both inclusive */
  period: { start: ISODate; end: ISODate };
  /** [_arbeitszeiten] contractual hours per weekday */
  week: Record<Weekday, number>;
  /** Region decides holidays; `excluded` holidays count as normal working days. */
  holidays: { region: Region; excluded: HolidayId[] };
  entries: Entry[];
}

/** [Zeiten] An amount of time in hours and in (average) days: days = hours / averageDay. */
export interface Amount {
  hours: number;
  days: number;
}

/**
 * How a day is classified. Precedence (legacy): weekend/holiday > vacation >
 * internal all day > work (on-site planned or remote).
 */
export type DayKind = 'weekend' | 'holiday' | 'vacation' | 'internalAllDay' | 'work';

export interface DayResult {
  date: ISODate;
  /** 0 = Monday … 6 = Sunday */
  weekday: number;
  kind: DayKind;
  /** Holiday falling on this date in the region – also set when excluded or on a weekend. */
  holiday?: { id: HolidayId; excluded: boolean };
  /**
   * 24.12. / 31.12. on Mon–Fri (not a counting holiday): a half working day unless `excluded`.
   * While it counts, every amount of the day is halved: toWork, worked, vacation, internal,
   * remote/on-site (owner rule, docs/ENGINE.md).
   */
  halfDay?: { id: HolidayId; excluded: boolean };
  /** [stundenZuArbeiten] average day on working days, else 0 */
  toWork: number;
  /** [stundenGearbeitet] contractual hours of this weekday on working days, else 0 */
  worked: number;
  /** [stundenUrlaub] average day on vacation days, else 0 */
  vacation: number;
  /** [stundenRemote] billed remote */
  remote: number;
  /** [stundenVorOrtGeplant] billed on-site because the user planned an on-site day */
  onsitePlanned: number;
  /** [stundenVorOrtRest] billed on-site because the remote budget is used up */
  onsiteAuto: number;
  /** [stundenExternGeplant] internal time from internal entries */
  internalPlanned: number;
  /** [stundenExternRest] internal time because the whole budget is used up ("bench") */
  internalAuto: number;
  /** Remote budget left after this day (chronological). */
  remoteLeft: number;
  /** On-site budget left after this day (chronological, planned + auto on-site). Can go negative when over-booked. */
  onsiteLeft: number;
  /** [istLetzterTagRZ] last day that still used remote budget (budget reached 0 on this day) */
  remoteRunsOut: boolean;
  /** [istLetzterTagSZ] last day that still used on-site budget */
  onsiteRunsOut: boolean;
  /** Ids of entries that apply to this date (after expansion), including ones without effect. */
  entryIds: string[];
}

/** [Zusammenfassung] totals over the project period */
export interface Totals {
  /** [zeitGesamt] averageDay × every calendar day of the period (weekends included) */
  total: Amount;
  /** [zeitFeierOderWE] – plus the free half of counting half working days (24.12./31.12.) */
  weekendsHolidays: Amount;
  /** [zeitUrlaub] */
  vacation: Amount;
  /** [zeitZuArbeiten] */
  toWork: Amount;
  /** [zeitGearbeitet] */
  worked: Amount;
  /** [zeitRemote] */
  remote: Amount;
  /** [zeitVorOrtGeplant] */
  onsitePlanned: Amount;
  /** [zeitVorOrtRest] */
  onsiteAuto: Amount;
  /** [zeitExternGeplant] */
  internalPlanned: Amount;
  /** [zeitExternRest] */
  internalAuto: Amount;
}

export interface Figures {
  /** [abrufZeitenGesamt] budget.remote + budget.onsite */
  budgetTotal: Amount;
  /** [abgerufenZeiten] onsitePlanned + onsiteAuto + remote */
  billed: Amount;
  /** budgetTotal − onsitePlanned (fixed "= Rest" line of the budget breakdown) */
  budgetAfterPlanned: Amount;
  /** [saldoAbruf] budgetTotal − billed. > 0: hours left over, < 0: over-booked */
  budgetBalance: Amount;
  /** [saldoReststunden] toWork − billed − internalPlanned. > 0: not covered by the budget ("bench") */
  benchBalance: Amount;
  /** Planned on-site hours exceeding the on-site budget (0 if none). */
  onsiteOverbooked: Amount;
}

export type Verdict =
  /** budget covers the working time exactly (within tolerance) */
  | 'fits'
  /** budgetBalance > 0 – hours will be left over */
  | 'leftover'
  /** benchBalance > 0 – the budget runs out before the project ends */
  | 'short'
  /** planned on-site days exceed the on-site budget */
  | 'overbooked';

export interface MonthSummary {
  /** `yyyy-MM` */
  month: ISODate;
  /** working days (kind work or internalAllDay) inside the period; a half working day counts ½ */
  workdays: number;
  /** contractual hours on those days (Σ worked) */
  hours: number;
  remote: number;
  /** onsitePlanned + onsiteAuto */
  onsite: number;
  /** internalPlanned + internalAuto */
  internal: number;
  /** vacation days (kind vacation) inside the period; on a half working day ½ */
  vacationDays: number;
}

export type IssueCode =
  /** period end before start – the plan is empty */
  | 'endBeforeStart'
  /** all weekday hours are 0 – days cannot be computed */
  | 'weekZero'
  /** planned on-site hours exceed the on-site budget (amount = excess hours) */
  | 'onsiteOverbooked'
  /** internal hours on a day exceed that day's hours (capped; date + entryIds) */
  | 'internalExceedsDay'
  /** entry has no effect: all its days are weekends/holidays or outside the period (entryIds) */
  | 'entryNoEffect'
  /** more than one entry type on the same day (date + entryIds) */
  | 'entryOverlap';

export interface Issue {
  code: IssueCode;
  date?: ISODate;
  entryIds?: string[];
  amount?: number;
}

export interface PlanResult {
  /** [durchschnittleicheArbeitszeitProWoche] Σ week */
  weekTotal: number;
  /** [durchschnittleicheArbeitszeitProTag] weekTotal / 5 */
  averageDay: number;
  /** One entry per calendar day of the period, in order. Empty if end < start. */
  days: DayResult[];
  totals: Totals;
  figures: Figures;
  /** Primary verdict; see `figures` for the amounts. */
  verdict: Verdict;
  /** Last day the remote / on-site budget is used, if it runs out within the period. */
  runOut: { remote?: ISODate; onsite?: ISODate };
  /** [Stat tile 3] on-site share of billed time; null when nothing is billed. */
  onsitePerWeek: { days: number; percent: number } | null;
  months: MonthSummary[];
  issues: Issue[];
}

/** Hours below this are treated as zero when comparing (fixes legacy float equality). */
export const EPSILON = 0.005;
