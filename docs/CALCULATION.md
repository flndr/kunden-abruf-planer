# How KAP calculates – in plain words

This is the explainer. The exact, test-backed spec is `docs/ENGINE.md`; the 2022 original is
`docs/ANALYSIS.md` §9. Code: `src/engine/plan.ts` (`computePlan`), UI-side derivations in
`src/features/forecast/derive.ts`.

## 1. Inputs (`PlanInput`, `src/engine/types.ts`)

| Input | Meaning |
|---|---|
| `budget.remote`, `budget.onsite` | **Hours left on the first day** of the plan (from the timesheet), per kind. In "total + share" mode the UI splits a total by the on-site % (`src/features/setup/budget.ts`, 0.01 h) – the engine only ever sees hours. |
| `period.start`, `period.end` | First and last day (inclusive). The first day is the "as of" date of the hours left. |
| `week.mon … fri` | Contract hours per weekday (H). Weekends never count. |
| `holidays.region`, `holidays.excluded` | Bundesland (feiertagejs) and opt-outs: a public holiday id in `excluded` is a normal working day (Mariä Himmelfahrt is excluded by default in Bayern); `HEILIGABEND` / `SILVESTER` in `excluded` turns the half working day off. |
| `entries` | Time off, on-site days, internal time – single day, range or weekly (weekly repeats start at their own date). Internal time is all day or a number of hours. |

Derived constant: **average day A = weekly hours ÷ 5.** KAP (like the 2022 app) uses A to turn
hours into days and to count planned working time and time off; actual hours per day use H.

## 2. Step by step

### Step 1 – what kind of day is it?
First match wins: **weekend** → **public holiday** (counted ones) → **time off** → **internal all
day** → **working day** (on-site if an on-site entry is planned, else remote). Entries on
weekends or counted holidays have no effect (the entry list says so).

### Step 2 – the day's hours
- Working day: `worked = H`, `toWork = A`. Partial internal hours E come off first
  (capped at H, with a warning). The rest, `H − E`, is **planned on-site** on an on-site day,
  otherwise **remote demand**.
- Internal all day: all H hours internal, `toWork = A`.
- Time off: `vacation = A`, nothing to work.
- **Half working days** (owner rule): 24.12. and 31.12. on Mon–Fri count half – H, A, time off
  and internal are all halved (4 h instead of 8 h; both days off = one vacation day).

### Step 3 – reserve planned on-site days
All planned on-site hours are taken out of the on-site budget **up front**:
`free on-site = budget.onsite − Σ planned on-site`. If that is negative, the plan is
**over-booked** (more on-site days planned than on-site hours) – the free pool is then 0.

### Step 4 – remote first (day by day, in date order)
Each working day's remote demand is paid from the remote budget while it lasts. On the day it
runs out, the day is split: the rest of the remote hours, the remainder becomes on-site demand.
After that, all remote demand becomes **on-site demand**.

### Step 5 – then the free on-site hours
On-site demand (from step 4) is paid from the free on-site pool. On the day it runs out, the day is
split again; after that, every remaining hour is **internal time – on the bench**
(`internalAuto`).

### Step 6 – balances, run-out days
`remoteLeft` / `onsiteLeft` after every day (planned on-site counts on its own day). The **run-out
day** of a kind is the first day after which its balance is ~0. The forecast headline uses the
*budget run-out*: the last day that still drew on the remote or free on-site budget
(`budgetRunOut`, derive.ts) – planned on-site days may keep using reserved hours later.

### Step 7 – totals, figures, verdict
- `total = A × calendar days`; `weekendsHolidays`, `vacation`, `toWork` split it (they add up).
- `billed = remote + planned on-site + automatic on-site` (hours paid from the budget).
- **`budgetBalance = budget − billed`** – hours left over at the end (negative = over-booked).
- **`benchBalance = toWork − billed − internal planned`** – working time not covered.
- Verdict (first match): **overbooked** (on-site) → **short** (bench time > 0) → **leftover**
  (hours left > 0) → **fits**. Tolerance ε = 0.005 h; all sums rounded to 1e-9.
- The equation under the verdict ("880 h Abruf − 814 h Kundenarbeit = +66 h") always adds up to
  the hero figure; client work = toWork − internal planned (`forecastEquation`, derive.ts).
- On-site per week = 5 × on-site days ÷ billed days (days via A).

## 3. Worked example (numbers from the engine)

Bayern, Mon 4 – Fri 15 Jan 2027, 8 h Mon–Fri (A = 8). Budget: remote 40 h, on-site 16 h.
Entries: internal 2 h on Mon 11 Jan, on-site Tue 12 Jan, time off Fri 15 Jan.

| Day | Kind | Remote | On-site planned | On-site auto | Internal | Bench | Remote left | On-site left |
|---|---|---|---|---|---|---|---|---|
| Mo 4 | work | 8 | | | | | 32 | 16 |
| Tu 5 | work | 8 | | | | | 24 | 16 |
| We 6 | **holiday** (Heilige Drei Könige) | | | | | | 24 | 16 |
| Th 7 | work | 8 | | | | | 16 | 16 |
| Fr 8 | work | 8 | | | | | 8 | 16 |
| Mo 11 | work | 6 | | | 2 (planned) | | 2 | 16 |
| Tu 12 | work, on-site | | 8 | | | | 2 | 8 |
| We 13 | work | 2 | | 6 | | | **0** (remote runs out) | 2 |
| Th 14 | work | | | 2 | | **6** | 0 | **0** (on-site runs out) |
| Fr 15 | **time off** | | | | | | 0 | 0 |

Free on-site pool = 16 − 8 (Tue 12 reserved) = 8 h → 6 h on We 13 + 2 h on Th 14.
Totals: toWork 64 h (8 days), billed 40 + 8 + 8 = 56 h, internal planned 2 h.
`budgetBalance = 56 − 56 = 0`, `benchBalance = 64 − 56 − 2 = 6 h` → verdict **short**:
6 h (0.75 days) not covered; budget run-out Th 14 Jan.

## 4. Where it is tested

- `src/engine/plan.test.ts` – golden scenarios G1–G5, every fix, half working days, edge cases.
- `src/features/forecast/derive.test.ts` – the equation adds up (incl. 2000 random plans).
- `test/legacy-golden/differential.test.ts` – 2000 random plans against the unmodified 2022 engine;
  everything except the documented deviations must match (currently 0 diffs).
