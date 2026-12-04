# KAP v2 – calculation engine

> For agents and contributors. The engine is the 2022 algorithm
> (`docs/ANALYSIS.md` §9.1) with a fixed list of deliberate bug fixes (§9.2).
> Contract: `src/engine/types.ts`. Everything else here is implementation.

## 1. API

```ts
import { computePlan, listHolidays, holidayName, REGIONS } from './engine';

computePlan(input: PlanInput): PlanResult          // pure, never throws, no Date objects in the result
listHolidays(region, start, end): HolidayInfo[]    // [start, end] inclusive, weekends included, sorted
holidayName(id, 'de' | 'en'): string               // feiertagejs names; unknown id → id
REGIONS                                            // display order: BW, BY, AUGSBURG, BE, … , TH, BUND
```

Extra exports (not re-exported from `index.ts`): `isRegion(x)`, `holidaysOfYear(region, year)`
(cached per region+year) and `holidayDate(d)` in `holidays.ts`; `r9(x)` in `plan.ts`;
`entryDates(entry, start, end)` / `expandEntries` in `expand.ts`.

Files: `plan.ts` (computePlan), `expand.ts` (entry → dates), `holidays.ts` (feiertagejs wrapper),
`dates.ts` (UTC ISO-date helpers), `fixtures/` (test-only: golden inputs, TZ probe).
Performance: O(days + expanded entry-days); entries are indexed by date in a `Map`, holidays are
cached per (region, year). G1 ≈ 0.2 ms; an extreme 10-year plan with 200 weekly + 200 range
entries (≈ 100k entry-days) ≈ 40 ms. The UI should memoise `computePlan` on its input.

## 2. Semantics (legacy names in brackets)

Notation: `A = Σweek / 5` (average day), `H(D) = week[weekday(D)]` (0 on Sat/Sun).

**Input sanitising.** Budgets and week hours: non-number, NaN, ±Infinity, negative → 0.
Invalid region → `BUND` (federal holidays). `excluded` not an array → none. `entries` not an
array → none. Period with a missing/invalid date or `end < start` → empty plan (see §2.8).

**Entry expansion** (only dates inside the period matter):
- `end` is a valid date ⇒ range: every calendar day start..end (`weekly` ignored).
- `weekly` ⇒ every day with the start's weekday **from `start`** to the period end (fix #8).
- otherwise the start day.
- Unknown `type` or invalid `start` ⇒ no dates.
- `hours` only for `internal`: `typeof hours === 'number'` ⇒ partial, value `max(0, finite or 0)`;
  anything else (undefined, null) ⇒ all day (fix #12). Ignored for vacation/on-site.

**Day kind**, precedence: Sat/Sun → `weekend`; holiday of the region not in `excluded` →
`holiday` (Mon–Fri only, fix #10); vacation entry → `vacation`; internal all-day entry →
`internalAllDay`; else `work`. `DayResult.holiday` is set whenever a holiday of the region falls on
the date (`excluded` tells whether it counts), also on weekends. If several holidays fall on one
date, a counting one is shown.

**Base values per day** (`E` = Σ partial internal hours of the day):

| kind | toWork | worked | vacation | internalPlanned | onsitePlanned | remote |
|---|---|---|---|---|---|---|
| weekend / holiday | 0 | 0 | 0 | 0 | 0 | 0 |
| vacation | 0 | 0 | A | 0 | 0 | 0 |
| internalAllDay | A | H | 0 | H | 0 | 0 |
| work + on-site entry | A | H | 0 | E | H − E | 0 |
| work | A | H | 0 | E | 0 | H − E |

On `work` days `E > H` is capped at `H` + issue `internalExceedsDay` (fix #4).

**Remote pass [RZ]** over `work` days in date order, `R := budget.remote`, `r0` = the day's remote:
`R ≥ r0` ⇒ `R −= r0`; first time not ⇒ `remote := R`, `onsiteAuto := r0 − R` (fix #1, legacy
`H − R`), `R := 0`; afterwards `onsiteAuto := r0`, `remote := 0`.

**On-site pass [SZ]**: `S0 = budget.onsite − Σ onsitePlanned` (planned on-site reserved up front).
`S0 < 0` ⇒ `S := 0`, `figures.onsiteOverbooked = −S0` (fix #3). Same days, `v0` = the day's
onsiteAuto: `S ≥ v0` ⇒ `S −= v0`; first time not ⇒ `onsiteAuto := S`, `internalAuto := v0 − S`
(fix #2, legacy `H − S`), `S := 0`; afterwards `internalAuto := v0`, `onsiteAuto := 0`.

**Balances and run-out (fix #14)**: `remoteLeft = budget.remote − Σ remote` and
`onsiteLeft = budget.onsite − Σ (onsitePlanned + onsiteAuto)`, chronological, after each day
(onsiteLeft goes negative when over-booked). `remoteRunsOut` / `runOut.remote` = first day with
`remote > EPSILON` after which `remoteLeft ≤ EPSILON` (same for on-site). Undefined if the
budget never gets to ~0 or is never used. **Note:** because planned on-site is reserved up front,
`runOut.onsite` can be a planned on-site day long after the automatic on-site hours ended
(G2: 09-28, G3: 01-10).

**Rounding (fix #5)**: all budget arithmetic is rounded with `r9(x) = round(x·1e9)/1e9` (also
turns −0 into 0); comparisons for verdict/issues/run-out use `EPSILON = 0.005`. Nothing is rounded
for display (UI: `toFixed(1)` for on-site days/week, `Math.round` for percent and bench days).

**Totals [Zusammenfassung]**: `total = A × calendar days`, `weekendsHolidays = A × (weekend +
holiday days)`, `vacation = A × vacation days`, `toWork = A × (work + internalAllDay days)`;
worked/remote/onsitePlanned/onsiteAuto/internalPlanned/internalAuto = Σ over work +
internalAllDay days. Every `days = hours / A` (0 when `A = 0`).

**Figures**: `budgetTotal = remote + onsite budget`; `billed = onsitePlanned + onsiteAuto +
remote`; `budgetAfterPlanned = budgetTotal − onsitePlanned` (the "= Rest" line, fix #17);
`budgetBalance = budgetTotal − billed`; `benchBalance = toWork − billed − internalPlanned`;
`onsiteOverbooked`.

**Verdict**: `overbooked` if onsiteOverbooked > ε; else `short` if benchBalance > ε; else
`leftover` if budgetBalance > ε; else `fits`. (`short` and a positive budgetBalance can coexist via
#11, e.g. a 0-h Friday.)

**onsitePerWeek** (tile 3): with day amounts `VG, VR, R`: `days = 5·(VR+VG)/(R+VR+VG)`,
`percent = 100·(VR+VG)/(R+VR+VG)`; `null` when billed ≤ ε.

**Months (fix #18)**: one per month touched by the period, only days inside the period:
`workdays` = count of `work | internalAllDay`, `hours = Σ worked`, `remote`, `onsite` (planned +
auto), `internal` (planned + auto), `vacationDays`.

**Issues** (order: global, then per date, then per entry):
- `endBeforeStart` – also used for a missing/invalid period date. `days = []`, totals 0,
  `budgetBalance = budgetTotal` ⇒ verdict `leftover` (or `fits` with no budget).
- `weekZero` – A = 0; all `days` amounts are 0, no NaN/Infinity.
- `onsiteOverbooked {amount}` – only when > ε (matches the verdict).
- `internalExceedsDay {date, entryIds}` – the partial internal entries of that day.
- `entryOverlap {date, entryIds}` – on Mon–Fri non-holidays only: vacation + any other type, or
  internal all day + on-site. Partial internal + on-site is legitimate (no issue). A one-off entry
  that wins over a *weekly* entry (e.g. a vacation over the weekly on-site day) is expected and not
  reported; weekly-over-one-off and one-off-vs-one-off are. entryIds = all entries of the date.
- `entryNoEffect {entryIds:[id]}` – the entry has no date in the period that is Mon–Fri and not a
  counting holiday (an *excluded* holiday counts as a weekday). Also emitted for every entry
  when the period is empty/invalid, and for invalid entries (unknown type, bad start).

`DayResult.entryIds` lists every entry applying to the date, including ones without effect, in
input order.

Kept on purpose (model, not bug): #11 average vs per-weekday hours; #13 entries on weekends and
holidays have no effect.

## 3. Deviations from legacy, golden scenarios (before → after)

All other values are unchanged. Full legacy output: `test/legacy-golden/golden.out`.

| Scenario | Legacy | v2 | Fix |
|---|---|---|---|
| **G1** defaults | SZ run-out flag 2022-10-07 | `runOut.onsite` 2022-10-06 (budget reaches exactly 0 that day; 10-07 is all internal) | #14 |
| G1 | everything else | identical (880 / 0 / 880 / 580 / 300 / 0; 1472 / 456 / 0 / 1016 / 880 / 0 / 136; 17 d / 136 h; 1.7 / 34 %; 08-15 rz 4 + vR 4; months 168/21 … 160/20) | – |
| **G2** mixed | VG 128, VR −8, "= Rest" 292 | VG 120, VR 0, budgetAfterPlanned 300 (weekly on-site starts 06-08, so 06-01 is a remote day) | #8, #3, #17 |
| G2 | 06-01: vG 8, vR −8, xR 16 | 06-01: remote 8 | #8, #3 |
| G2 | externRest 160 | internalAuto 152 | #3 |
| G2 | run-out RZ 08-30, SZ 06-01 | remote 08-26 (rz 6 + xR 2), on-site 09-28 (last planned on-site day) | #8, #14 |
| G2 | Aug header 104 h / 23 d | 13 workdays / 104 h + 10 vacation days | #18 |
| G2 | – | issues: 4 × entryOverlap (vacation vs weekly entries on 08-01/03/08/10) | new |
| G2 | 420 / R 300 / 0; 976 / 288 / 80 / 608 / 420 / 36 / 152; 19 d; 1.4 / 29 % | unchanged, verdict `short` | – |
| **G3** uneven week | 12-29: rz 2 + vR 7 + xG 3 = 12 h (9-h day) | rz 2 + vR 4 + xG 3 = 9 h | #1 |
| G3 | 01-04: vR 6 + xR 3; 01-05: vR 9 | 01-04: vR 9; 01-05: xR 9 | #1 |
| G3 | externRest 43 (Σ split 146 ≠ worked 143) | internalAuto 40 (Σ 143) | #1 |
| G3 | SZ run-out flag 01-04 | `runOut.onsite` 01-10 (planned on-site day) | #14 |
| G3 | months 64 h / 9 d, 72 h / 9 d | 8 workdays / 67 h (+1 vacation), 9 / 76 h | #18 |
| G3 | 100 / 9 / 91 / 60 / 31 / 0; 208 / 64 / 8 / 136 / 100 / 3 / 33; 4 d; 2.0 / 40 % | unchanged, verdict `short` | – |
| **G4** over-booked | 2027-08-15 (Sun): working day, zu 8, gear 0 | weekend (holiday shown, excluded) | #10 |
| G4 | FeierWE 56 h / 7 d, ZuArb 184 | 64 / 8, toWork 176 | #10 |
| G4 | VR −8 (08-02: rz 8, vR −8, xR 16), no warning | VR 0, `onsiteOverbooked` 8 h, verdict `overbooked`, issue | #3 |
| G4 | 08-10: rz −2, xG 10 | internalPlanned 8 (capped), issue `internalExceedsDay` | #4 |
| G4 | billed 108, saldoAbruf 0 | billed 116, budgetBalance −8 | #3 |
| G4 | Saldo 66, externRest 66 | benchBalance 52, internalAuto 52 | #3, #4, #10 |
| G4 | tile 3: 0.4 d / 7 % | 0.7 d / 14 % | #3 |
| G4 | run-out RZ 08-23 (rz 6, xR 2), SZ 08-02 | remote 08-23 (rz 4, xR 4), on-site 08-04 | #4, #3, #14 |
| **G5** float | saldoAbruf 2.842e-14 → "nicht ausgeschöpft" | budgetBalance exactly 0, verdict `short` (bench 702.9 h / 91.3 d) | #5 |
| G5 | run-out 05-24 (rz 1.8, vR 5.9), 06-23 (vR 5.5, xR 2.2) | identical | – |

Other examples (ANALYSIS §9.2 week, 8 h × 5, Mon 2022-05-02 … Fri 05-06):
- #1: RZ 10, SZ 100, internal 3 h on 05-03 → legacy 2 + 6 + 3 = 11 h, saldoAbruf 70; v2 2 + 3 + 3, budgetBalance 73.
  Same bug one day later when RZ hits exactly 0 (RZ 8 → 05-03: legacy 0 + 8 + 3 = 11 h, saldo 68; v2 0 + 5 + 3, 71).
- #2: RZ 4, SZ 2 → day 1 legacy 4 + 2 + 6 = 12 h; v2 4 + 2 + 2.
- #3: RZ 100, SZ 0, on-site 05-04 → legacy vR −8 / xR 16; v2 over-booked 8 h, tile 3 1.0 d / 20 %.
- #14: RZ 16 → legacy flags 05-04, v2 05-03.

### 3.1 Owner rule: half working days (2026-12-04) – not in the 2022 app

24.12. (Heiligabend) and 31.12. (Silvester) are half working days in German companies. On Mon–Fri
(and not a counting public holiday) every amount of that day is halved: `toWork = A/2`,
`worked = H/2`, vacation `A/2`, internal all day `H/2`, partial internal capped at `H/2`,
remote / planned on-site `H/2 − E`. So time off on both days costs one vacation day.
`DayResult.halfDay = { id: 'HEILIGABEND' | 'SILVESTER', excluded }` marks the dates.
Totals keep adding up: the free half moves to `weekendsHolidays`
(`A × (weekend + holiday days + ½ × counting half days)`), `toWork = A × (working − ½ × half)`,
`vacation = A × (vacation − ½ × half)`; months count those days ½ (`workdays`, `vacationDays`);
`dayWeight(day)` gives the ½ for UI counts. Without counting half days every formula is the
legacy one.
Switched off per id via `holidays.excluded` (`HALF_DAY_IDS`) – the list the public holidays use,
so existing plans and 2022 imports get the rule automatically. The legacy differential test runs
with both ids excluded (0 diffs).

## 4. Tests

```sh
export TMPDIR=$HOME/.cache/kas-tmp      # /tmp is full on the dev machine
bun test src/engine                     # unit tests (~0.5 s), also part of `bun run test`
bun run test:legacy                     # differential vs legacy (~50 s)
#   = cd test/legacy-golden && TZ=Europe/Berlin bun test
```

- `src/engine/plan.test.ts` – G1 exact; G2–G5 new values with legacy values in comments; one
  block per fix; precedence, overlaps, entryNoEffect, verdicts, invalid input, performance.
- `src/engine/holidays.test.ts` – BY list, AUGSBURG 08-08, BE/MV Weltfrauentag, TH, SN, BB, NI,
  BUND, names for all 20 ids in de/en.
- `src/engine/tz.test.ts` – spawns `fixtures/tz-probe.ts` under Europe/Berlin, UTC,
  America/Santiago, Pacific/Kiritimati, America/Los_Angeles, Asia/Kolkata; output must be
  byte-identical to the in-process result.
- `test/legacy-golden/differential.test.ts` – runs the unmodified legacy engine
  (`src/Calc.ts`, feiertagejs 1.3.2, mobx 6.5.0, date-fns 2.28.0) and v2 side by side.
  Bun resolves bare imports per file: `Calc`, `Models/…` via `test/legacy-golden/tsconfig.json`
  (`baseUrl: "src"`), legacy `feiertagejs` from `test/legacy-golden/node_modules`, v2 `feiertagejs`
  from the root `node_modules`. Works from the root too
  (`bun test ./test/legacy-golden/differential.test.ts`); the file pins `process.env.TZ` to
  Europe/Berlin itself. (TS 7 rejects `baseUrl`, so `tsc -p test/legacy-golden` does not work; the
  file type-checks with a temporary config using `paths: {"*": ["./src/*"]}`.)

### Differential results (seed 20221203)

2000 random scenarios (periods 2015–2030, 1–400 days, budgets and week hours in 0.25 steps,
0–12 entries: single/range/weekly × vacation/on-site/internal, partial internal hours ≤ that
weekday's hours, sometimes hours on vacation/on-site). **1482 compared, 0 differences**
(per-day toWork, worked, vacation, remote, onsitePlanned, onsiteAuto, internalPlanned,
internalAuto, kind; all totals in hours and days; budgetTotal, billed, budgetBalance,
benchBalance, budgetAfterPlanned; onsitePerWeek; month summaries recomputed from legacy days;
verdict; tolerance 1e-6). Compared scenarios include 902 remote run-out splits, 606 on-site
run-out splits, 948 with vacation, 648 internal all day, 454 partial internal, 818 planned
on-site, 1173 weekday holidays, 530 with the excluded 15 Aug on a weekday; verdicts 922 short,
542 leftover, 18 fits.

518 skipped because they hit a deliberately fixed bug (first matching reason):
#8 weekly entry with an earlier same-weekday date in the period 135 (82 actually differ),
#4 internal > day hours 109, #10 15 Aug on a Sunday 92, #2 on-site run-out day with remote or
partial internal hours 84, #1 partial internal on the remote run-out day 51, #3 planned on-site >
on-site budget 47 (all of these differ). Also tested explicitly: G1 and G3-without-the-internal-entry
match legacy exactly; G2/G3/G4 are caught by the skip rules; G5 differs only by the float residue.

feiertagejs 1.3.2 (legacy) and 1.5.1 (v2) give identical BY holidays for 2014–2031 (asserted).

## 5. Notes for the UI

- feiertagejs 1.5.1 creates holidays at 12:00 UTC; its `dateString` is the *local* date and is
  off by one in zones ≥ UTC+12. Use `listHolidays` (UTC-based), never `dateString`.
- `runOut.onsite` / `onsiteRunsOut` is the last day using on-site budget chronologically, which may be a
  planned on-site day after the automatic on-site hours ended; when over-booked it is the planned
  day on which the budget hits 0 and `onsiteLeft` goes negative afterwards.
- `budgetBalance` is negative when over-booked; `benchBalance` can be negative (#11).
- `holiday.excluded === true` on a `work` day ⇒ show the name but not as a day off.
- Entries on weekends/holidays are listed in `DayResult.entryIds` but have no effect
  (`entryNoEffect` when that holds for all their days).
- Legacy JSON import: `stunden` 0 / null (a cleared input, NaN in JSON) must become
  `hours: undefined` (all day), because legacy used `stunden || undefined`; in v2 a number
  (also 0) means partial. `typ` URLAUB/VORORT/EXTERN → vacation/onsite/internal,
  `repeat: true` → `weekly`, `dateStringEnde` → `end`, add ids; region BY +
  `excluded: ['MARIAHIMMELFAHRT']`. Weekly entries now start at their own date (#8) – an imported
  weekly entry whose start lies after the period start changes the result.
