# KAP – Kunden-Abruf-Planer: analysis of the legacy app (state: May 2022)

> Written 2026-12-03 as a hand-off for agents and contributors, so nobody has to
> re-read the whole code base. It describes the **legacy** app (commit
> `27b6a2a`, CRA/React 17) that is about to be rewritten (see "Modernization
> target" at the end). Code identifiers are German; this document is English.

## 1. TL;DR

KAP is a **client-side-only planning calculator for a consultant on a client
call-off ("Abruf")**. You enter the remaining hours of your call-off, split into
a **remote quota (RZ)** and an **on-site quota (SZ)**, the call-off period, your
weekly working hours per weekday, and your appointments (vacation, planned
on-site days, external appointments). KAP then simulates every day of the
period and answers three questions:

1. **Will the call-off be fully used?** Or are hours left that can never be billed?
2. **Will I run out of call-off hours before the period ends?** If so, how many
   days/hours will I "sit on the bench" (*auf der Bank sitzen*)?
3. **How many on-site days per week** does the plan imply?

It shows the answers as three stat tiles, two arithmetic breakdowns, and a
month-by-month calendar where every working day carries a colored bar
(remote / on-site / external / vacation). All data lives in `localStorage`
under the key `KAP`; there is no backend.

- Repo: `github.com/flndr/kas` (package name `reststunden`, app title `KAP`) – the old repository;
  v2 lives in `github.com/flndr/kunden-abruf-planer` without that history.
- 12 commits, 2022-05-03 → 2022-05-20. ~2,400 lines incl. boilerplate.
- UI language: German, informal "Du", tongue-in-cheek tone.
- Holidays: Bavaria (`BY`) hard-coded, Mariä Himmelfahrt (15 Aug) explicitly
  treated as a working day ("according to *Prisma* not a holiday" – Prisma is
  presumably the employer's HR/time system).

## 2. Domain glossary

| Term | Meaning |
|---|---|
| **Abruf** | Call-off order under a framework contract; a fixed budget of hours for a period. |
| **Reststunden** | Remaining hours (of the Abruf, or as a balance). |
| **RZ** | Remote quota of the Abruf (UI: "Remote-Kontingent"). Color green `#0DD03F`. |
| **SZ** | On-site quota of the Abruf (UI: "Vor-Ort-Kontingent"). Color red `#ff2600`. |
| **ISO / EXTERN** | Time not billable to the Abruf ("extern"): external appointments, and everything after RZ+SZ are exhausted. Color blue `#00A9DC`. |
| **URLAUB** | Vacation. Color grey `#7C7C7C`. |
| **VORORT** | A planned on-site day. |
| **Termin** | A user entry: type + single date or date range, optional hours, optional weekly repeat. |
| **Auf der Bank** | "On the bench": working time not covered by any call-off. |
| **Arbeitszeiten** | Contractual hours per weekday Mon–Fri. |
| **Saldo** | Balance. |

The in-app disclaimer states that terms resembling real companies/authorities
are coincidental. Keep that spirit: don't add real organization names.

## 3. Legacy tech stack & layout

CRA 5 (`react-scripts 5.0.1`), React 17 (`ReactDOM.render`), TypeScript 4.6,
MobX 6 + `mobx-react` 7 + `mobx-persist-store` 1, rsuite 5 (dark theme,
customised via `src/rsuite.less` → compiled by `lessc` before start/build,
output git-ignored), Emotion styled components, date-fns 2, feiertagejs 1.3,
fonts `@fontsource/barlow` (headings) + `typeface-vt323` (imported, unused).
Imports are absolute from `src/` (`baseUrl: ./src`).

```
src/
  index.tsx                 ReactDOM.render, font + css imports
  App.tsx                   page layout (all sections, see §6)
  Stores/CalculatorStore.tsx  THE ENGINE: state, persistence, all calculations (~520 lines)
  Models/                   Tag (per-day result), TerminStore (persisted entry),
                            TerminTagweise (entry expanded to one day), Zeiten {tage, stunden},
                            Zusammenfassung (aggregates + days), Arbeitszeit, Enum/TerminTyp, Enum/Wochentag
  Components/
    Termine.tsx             list/edit/add Termine (largest UI component)
    Abruf.tsx               inputs: Reststunden RZ, SZ, Start, Ende
    Arbeitszeiten.tsx       inputs: hours Mon–Fri, shows per-week / per-day average
    Shared/Stat.tsx         the three stat tiles
    Zusammenfassung/Abruf.tsx, Reststunden.tsx   the two arithmetic breakdowns
    Calendar.tsx, TimeBar.tsx                    month grid + per-day colored bar
    Hinweise.tsx            usage notes, limitations, privacy, disclaimer (German prose)
    Zeiten.tsx, ColorDot.tsx, Shared/SplitLayout.tsx, Zusammenfassung/Styles.tsx  helpers
  Util/ date.ts (yyyy-MM-dd <-> Date), toNumber.ts, twoDigit.ts (toFixed(2))
  Color.ts, Styles/media.ts (breakpoints 576/768/992/1200)
```

Dead/leftover: `App.css`, `App.test.tsx` (CRA default test, fails), `setupTests.ts`,
`public/manifest.json` (still "Create React App Sample"), VT323 font,
`CalculatorStore.holidays` (computed, never read), commented code in `Stat.tsx`.

## 4. State, inputs and persistence

All state is in one MobX class `CalculatorStore`, persisted with
`mobx-persist-store` to `window.localStorage` under key **`KAP`** (a JSON string).
Persisted properties and defaults:

| Property | Type | Default | Meaning |
|---|---|---|---|
| `_reststundenRZ` | number | `580` | remaining remote hours |
| `_reststundenSZ` | number | `300` | remaining on-site hours |
| `_ersterTagAbruf` | `yyyy-MM-dd` | `2022-05-01` | first day of the period (inclusive) |
| `_letzterTagAbruf` | `yyyy-MM-dd` | `2022-10-31` | last day of the period (inclusive) |
| `_arbeitszeiten` | `{Monday..Friday: number}` | 8 each | hours per weekday (keys are English day names = `Wochentag` enum values) |
| `_termine` | `TerminStore[]` | `[]` | user entries, kept sorted by start date |

`TerminStore = { typ: 'URLAUB'|'VORORT'|'EXTERN', dateStringStart, dateStringEnde?, stunden?, repeat?: true }`

- A Termin is identified by **(typ, dateStringStart)** – there is no id.
- `dateStringEnde` set ⇒ a range (every calendar day start..end inclusive).
- `stunden` set ⇒ partial day (only used for EXTERN by the engine).
- `repeat: true` ⇒ weekly: applies to **every day in the whole Abruf period
  with the same weekday**, including days *before* the Termin's own date.

**Migration note for the rewrite:** existing users have data under `KAP` on the
old hosting origin. A single HTML file opened from disk has a different origin,
so data will not carry over automatically → provide JSON export/import and
accept the legacy shape on import.

## 5. Calculation engine (overview)

`CalculatorStore.zusammenfassung` (a MobX computed) does everything:

1. **Expand Termine to days** (`termine` getter): ranges → one entry per day,
   weekly repeats → one entry per matching weekday in the period.
2. **Classify each calendar day** from `ersterTagAbruf` to `letzterTagAbruf`:
   - *Holiday/weekend*: Saturday, or Sunday/BY-holiday except Mariä Himmelfahrt → 0 h.
   - else *Urlaub* (a URLAUB entry on that day) → 0 h worked, "vacation hours" = average day.
   - else *Extern full day* (EXTERN entry without `stunden`) → weekday hours go to extern.
   - else working day: `extern = Σ stunden of partial EXTERN entries`; if a VORORT
     entry exists → `vorOrtGeplant = weekdayHours − extern`, otherwise
     `remote = weekdayHours − extern`.
3. **RZ pass** (chronological): consume `remote` hours from the RZ budget. On the
   day it runs out, the remainder of that day becomes on-site (`vorOrtRest`) and
   the day is flagged `istLetzterTagRZ`; on all later days, remote hours become
   on-site hours. ⇒ *Remote is used first, then on-site* (stated design intent).
4. **SZ pass**: SZ budget = `reststundenSZ − Σ vorOrtGeplant` (planned on-site days
   are always honoured first). Consume `vorOrtRest` chronologically; on the day it
   runs out, the remainder becomes `externRest`; after that, all `vorOrtRest`
   becomes `externRest`. ⇒ *after RZ+SZ are exhausted, time is booked as ISO/extern*.
5. **Aggregate** into `Zeiten {stunden, tage}` where `tage = stunden / averageDay`
   and `averageDay = Σ weekday hours / 5`.

Derived figures (getters):

- `abrufZeitenGesamt = RZ + SZ`
- `abgerufenZeiten = vorOrtGeplant + vorOrtRest + remote` (hours the plan bills to the Abruf)
- `abgerufenRestZeiten = vorOrtRest + remote`
- `saldoAbruf = abrufGesamt − abgerufen` → Abruf hours that will **not** be used
- `saldoReststunden = zeitZuArbeiten − abgerufen − externGeplant` → hours to work that
  are **not covered** ("bench time")
- `zeitGesamt` counts **all calendar days** (incl. weekends) × averageDay.

Stat tiles (`Stat.tsx`):

1. `saldoAbruf.stunden === 0` → green "Abruf komplett ausgeschöpft", else orange
   "Abruf nicht ausgeschöpft – N Stunden übrig".
2. `saldoReststunden.stunden > 0` → neutral "N Rest-Tage nach Abruf – N Stunden auf
   der Bank", else green "Gesamt-Zeit ausgeschöpft".
3. "X Tage VorOrt/Woche" = SZ days / (all billed days / 5), plus percentage.

A precise, reimplementable specification and verified edge cases are in §9.

## 6. UI, top to bottom (`App.tsx`)

1. Header "KAP*" + GitHub icon link.
2. **Termine & Urlaub** (left, wide): list of Termine. Each row: color dot, type
   select (URLAUB/VORORT/EXTERN), date or "from – to", delete button; for single-day
   entries also "wöchentlich" checkbox and a "partial hours" checkbox + number input
   (step 0.25). Add via a date-range picker or a single-date picker (holidays and
   weekends disabled in the single picker only). **New entries are always created as
   URLAUB**; the user changes the type afterwards. Ranges cannot be edited, only
   retyped/deleted.
3. **Setup** (right column): *Reststunden* (RZ, SZ, Start, Ende) and *Arbeitszeiten*
   (Mon–Fri, step 0.25, shows "pro Woche" and "pro Tag").
4. **Stat tiles** (three colored boxes, cyan/green/orange).
5. **Abruf** and **Reststunden** breakdowns side by side, written as arithmetic
   (`Abruf gesamt − davon geplant vor Ort = Rest − … = Reststunden`), each line
   in hours and ~days.
6. **Calendars**: one month grid (Mo–So, ISO weeks) per month touched by the period,
   3 per row on wide screens. Header shows "hours / days" to work that month.
   Day cell: TimeBar with segments RZ/SZ/ISO (hours shown ≥576 px), full grey for
   vacation, full blue for full-day extern; weekends/holidays struck through;
   days outside the period dimmed. `istLetzterTagRZ/SZ` is computed but not shown.
7. **Hinweise**: how to use, limitations, privacy (localStorage only), code link,
   disclaimer, feedback.

Look: rsuite dark theme with white as primary color, Barlow headings, monospace
body text, max-width 1600 px, hand-rolled responsive breakpoints.

## 7. Limitations stated in the app (Hinweise)

- On-site days are always whole days.
- External appointments can only repeat weekly.
- No check for overlapping Termine.
- Weekends are ignored.
- Only "halfway" mobile-friendly, no PWA.
- No input validation.
- Mariä Himmelfahrt is excluded manually; other holidays unclear.

## 8. Bugs and smells found by reading (see §9 for verified details)

- Quota-runout day: `vorOrtRest = stundenGearbeitet − remote` (and the analogous SZ
  line) ignores partial EXTERN hours on that day → hours are double counted.
- If planned VORORT hours exceed SZ, the SZ budget is negative → negative hours.
- `saldoAbruf.stunden === 0` float equality decides the first tile.
- Termin identity (typ, start) collides: two entries with same type and start date
  are deleted/updated together and share a React key; retyping can create duplicates.
- Weekly repeats apply before their start date.
- `stunden` can be set on URLAUB/VORORT in the UI but the engine ignores it there.
- Clearing a number input stores `NaN` (→ `null` in JSON); no validation; end < start
  just yields an empty period.
- Holiday handling: region hard-coded `BY`; Mariä Himmelfahrt hard-coded exception.
- `tage` mixes the 5-day average with per-weekday hours (e.g. `zeitZuArbeiten` uses
  the average, `abgerufen` uses actual weekday hours).
- Engine is a MobX computed re-run on every change with O(days × termine) lookups;
  `Calendar` does `tage.find()` per cell. Fine at this size, but not testable in
  isolation (store instantiates persistence in its constructor).
- No real tests.

## 9. Verified algorithm specification, edge cases and golden scenarios

Source: an independent review that ran the **unmodified** engine (React and
persistence stripped) with the lockfile versions (date-fns 2.28.0, feiertagejs
1.3.2, mobx 6.5.0). The harness lives in `test/legacy-golden/`
(`bun install && bun run golden`, output must equal `golden.out`). [E] =
confirmed by execution, [R] = by reading.

### 9.1 Specification

Notation: `W = Σ az[Mon..Fri]`, `A = W / 5` (average day), `H(D) = az[weekday(D)]`
(0 for Sat/Sun or NaN).

**Termin expansion** – with end: every calendar day start..end (weekends
included, Abruf bounds and `repeat` ignored). No end, no repeat: the start day.
No end + `repeat`: every day *inside the Abruf* with the start's weekday (also
before start; start itself may lie outside the Abruf). `stunden := t.stunden || undefined`
(0/NaN ⇒ whole day).

**Day flags** for every calendar day in [start, end]:
F = Saturday or ((Sunday or BY holiday) and not Mariä Himmelfahrt);
U = ¬F ∧ URLAUB entry; X = EXTERN entry without stunden; V = VORORT entry;
E = Σ stunden of partial EXTERN entries.

**Base values** (defaults `zuArbeiten = A`, `gearbeitet = H`), precedence **F > U > X > V > remote**:

| Case | Values |
|---|---|
| F | zuArbeiten = 0, gearbeitet = 0 |
| U | zuArbeiten = 0, gearbeitet = 0, urlaub = A |
| X | externGeplant = H |
| V | externGeplant = E, vorOrtGeplant = H − E |
| else | externGeplant = E, remote = H − E |

**RZ pass** (date order, skipping F/U/X days, R := RZ): if R ≥ remote then R −= remote;
first time not: remote := R, vorOrtRest := **H** − R (ignores E!), flag `istLetzterTagRZ`,
R := 0; afterwards vorOrtRest := remote, remote := 0.

**SZ pass** (same days, S := SZ − Σ vorOrtGeplant): if S ≥ vorOrtRest then S −= vorOrtRest;
first time not: vorOrtRest := S, externRest := **H** − S (ignores remote and E!),
flag `istLetzterTagSZ`, S := 0; afterwards externRest := vorOrtRest, vorOrtRest := 0.

**Aggregates**: Gesamt += A for *every calendar day*; FeierWE += A per F day;
Urlaub += A per U day; all other days sum zuArbeiten, gearbeitet, externGeplant,
externRest, remote (R), vorOrtGeplant (VG), vorOrtRest (VR). Every `.tage = stunden / A`.

| Panel | Line | Formula |
|---|---|---|
| Abruf | Abruf gesamt | RZ + SZ |
| Abruf | − davon geplant vor Ort | VG |
| Abruf | = Rest | VR + R (not "gesamt − VG"!) |
| Abruf | − davon Remote | R |
| Abruf | − davon vor Ort | VR |
| Abruf | = Reststunden (`saldoAbruf`) | RZ + SZ − VG − VR − R |
| Reststunden | Gesamt-Zeit bis Abruf-Ende | Gesamt |
| Reststunden | − Feiertage/WE | FeierWE |
| Reststunden | − frei (Urlaub) | Urlaub |
| Reststunden | = Zeit zu Arbeiten | ZuArbeiten |
| Reststunden | − davon abgerufen | VG + VR + R |
| Reststunden | − davon geplant extern | ExternGeplant |
| Reststunden | = Saldo (`saldoReststunden`) | ZuArbeiten − abgerufen − ExternGeplant |

**Tiles**: (1) `saldoAbruf.stunden === 0` → "ausgeschöpft", else raw unrounded number.
(2) `saldoRest.stunden > 0` → `round(tage)` Rest-Tage / `round(stunden)` h, else
"Gesamt-Zeit ausgeschöpft". (3) tSZ = VR.t + VG.t, tG = R.t + tSZ:
`(5·tSZ/tG).toFixed(1)` Tage/Woche and `round(100·tSZ/tG)` %.

**Calendar month header** [R]: Σ zuArbeiten (= A) over non-F days of the month
inside the Abruf, and the count of those days (U days add 0 h but count 1 day).

### 9.2 Bugs and odd behaviour

Examples: 8 h × 5, Mon 2022-05-02 … Fri 2022-05-06 unless stated.

| # | Issue | Example |
|---|---|---|
| 1 | [E] Partial EXTERN on the RZ run-out day is double counted | RZ 10, SZ 100, EXTERN 3 h on 05-03 → day = rz 2 + vR 6 + xG 3 = 11 h; saldoAbruf 70 (should be 73), Saldo −3 |
| 2 | [E] SZ run-out day ignores the remote part | RZ 4, SZ 2 → day 1 = rz 4 + vR 2 + xR 6 = 12 h |
| 3 | [E] Planned VORORT > SZ ⇒ negative budget | SZ 0, RZ 100, VORORT 05-04 → first working day vR −8, xR 16; tile 3 "0.0 Tage, 0%"; no over-booking warning |
| 4 | [E] EXTERN hours > H ⇒ negative remote, refunds RZ | EXTERN 10 h on an 8 h day → rz −2 |
| 5 | [E] Float equality in tile 1 | 7.7 h/day, RZ 125, SZ 150, 2022-05-02..10-31 → "Du hast 2.842170943040401e-14 Stunden übrig" |
| 6 | [E] Empty/NaN inputs propagate | empty RZ/SZ → NaN totals; empty Monday → A = NaN → all `tage` NaN; all-zero hours → Infinity; tile 3 NaN whenever nothing is billed |
| 7 | [E] End before start | zero days, saldoAbruf = RZ+SZ, no calendars, tile 3 NaN |
| 8 | [E] Weekly repeat ignores its start date | VORORT Wed 05-18 repeating also lands on 05-04, 05-11 |
| 9 | [E] Termin identity = typ + start | URLAUB range 05-09..13 + single URLAUB 05-09: retyping either collapses both into one; duplicate React keys [R] |
| 10 | [E] Mariä Himmelfahrt on a **Sunday** (2021, 2027) becomes a working day | zuArbeiten 8, gearbeitet 0 → 8 h phantom bench |
| 11 | [E] Average vs. per-weekday mismatch | Mon–Thu 10 h, Fri 0: Mon–Wed Abruf → Saldo −6; URLAUB on the 0 h Friday → −8; URLAUB on a Monday → +2 |
| 12 | [E] EXTERN hours 0/NaN become a whole day | clearing the field unticks the box [R] |
| 13 | [E] Termine on weekends/holidays silently ignored | a Fri–Mon vacation counts 2 days (correct but unexplained) |
| 14 | [E] Run-out flag marks the first day *without* quota when it runs out exactly; `letzterTagRZ/SZ` summary fields always undefined; `holidays` never used | RZ 16 flags 05-04 |
| 15 | [E] All `Tag.date` reference one mutated Date (= end + 1) | invisible today, UI uses `dateString` |
| 16 | [E] DST-at-midnight time zones drop the last day | America/Santiago: 274 instead of 275 days |
| 17 | [E] "= Rest" line does not add up visually | example #1: "110 − 0 = 40" |
| 18 | [E] Month header counts U days but not their hours; uses A not H | Aug 2022 in G2: 104 h / 23 d |
| 19 | [R] Partial-hours checkbox defaults to A, not that weekday's H | |
| 20 | [R] TimeBar width = `A × hours` % (not hours/A); negative hours → invalid width | |
| 21 | [R] `1 + x − 1` would turn a string "20" into 119 | unreachable, UI stores numbers |

### 9.3 Golden scenarios (current output, TZ Europe/Berlin; UTC identical)

Full output: `test/legacy-golden/golden.out`. "abg" = abgerufen.

- **G1 defaults**: RZ 580, SZ 300, 2022-05-01..10-31, 8 h × 5, no Termine →
  Abruf 880 / VG 0 / Rest 880 / R 580 / VR 300 / Reststunden 0. Gesamt 1472 h (184 d),
  FeierWE 456, Urlaub 0, ZuArb 1016, abg 880, ext 0, Saldo 136. Tiles: ausgeschöpft |
  17 Tage / 136 h | 1.7 Tage, 34 %. RZ run-out 2022-08-15 (rz 4, vR 4), SZ run-out
  2022-10-07. Month headers 168/21, 160/20, 168/21, 184/23, 176/22, 160/20.
- **G2 mixed Termine**: RZ 300, SZ 120, 2022-06-01..09-30; VORORT 06-08 weekly;
  EXTERN 06-13 2 h weekly; EXTERN 07-05 whole day; URLAUB 08-01..08-12 →
  420 / VG 128 / Rest 292 / R 300 / VR −8 / 0. Gesamt 976, FeierWE 288, Urlaub 80,
  ZuArb 608, abg 420, ext 36, Saldo 152. Tiles: ausgeschöpft | 19 / 152 | 1.4, 29 %.
  RZ run-out 08-30; SZ "run-out" 06-01 (vG 8, vR −8, xR 16 — bug #3).
- **G3 uneven week, year crossing**: Mon–Thu 9, Fri 4; RZ 60, SZ 40,
  2022-12-19..2023-01-13; EXTERN 12-29 3 h, VORORT 01-10, URLAUB 12-30 →
  100 / VG 9 / Rest 91 / R 60 / VR 31 / 0. Gesamt 208, FeierWE 64, Urlaub 8, ZuArb 136,
  abg 100, ext 3, Saldo 33. Tiles: ausgeschöpft | 4 / 33 | 2.0, 40 %. 12-29: rz 2,
  vR 7, xG 3 (RZ run-out, bug #1). 01-04: vR 6, xR 3 (SZ run-out).
- **G4 SZ over-booked**: RZ 100, SZ 8, 2027-08-02..08-31; VORORT 08-04 and 08-05;
  EXTERN 08-10 10 h → 108 / VG 16 / Rest 92 / R 100 / VR −8 / 0. Saldo 66.
  Exercises bugs #3, #4, #10.
- **G5 float residue**: 7.7 h × 5, RZ 125, SZ 150, 2022-05-02..10-31 → tile 1 says
  "nicht ausgeschöpft, 2.842170943040401e-14 h" (bug #5).

**Use in the rewrite:** G1 (and G3 without the EXTERN on the run-out day) must
match exactly. G2–G5 document *buggy* legacy behaviour: the rewrite should fix
those bugs deliberately and record the new expected values, not reproduce the old ones.

## 10. Modernization target (decided direction, 2026-12)

The owner wants to modernize while keeping **all functionality**, and possibly add
features:

- Bun (package manager/runtime), TypeScript, Vite.
- Build into **one self-contained HTML file** (Vite single-file output) published as
  a GitHub Release asset. Everything runs in the browser.
- More modern look.

Proposals and decisions are tracked in the conversation / follow-up docs; update
this section when decisions are made.

### 10.1 Ecosystem facts checked 2026-12-03 (npm registry / GitHub, partly measured)

- bun 1.4.5 (1.4.4 installed locally), vite 8.4.1 (Rolldown), @vitejs/plugin-react 6.3.1,
  vitest 5.1.2, react/react-dom 19.3.1, zustand 5.1.0, date-fns 4.4.0, tailwindcss +
  @tailwindcss/vite 4.3.5, react-day-picker 10.0.2, rsuite 6.2.5, @mantine/* 9.8.3,
  preact 11.2.0, svelte 5.60.0, solid-js 2.0.4, @fontsource-variable/* 5.3.0.
- **TypeScript 7.0.2 is the native (Go) compiler without the classic JS API**;
  typescript-eslint needs TS < 6.1 → pin `typescript@6.0.3` if typescript-eslint/svelte-check are used.
- **vite-plugin-singlefile 2.3.4** is maintained and supports Vite 8 (forces inline assets,
  no CSS split, no code splitting; dynamic imports get inlined). Vite has no built-in
  single-file mode. `public/` is not inlined; web workers are not inlined; a CSP meta tag
  must allow the inline code.
- Fonts get inlined as base64 woff2 (gzip barely helps): full `@fontsource-variable/inter`
  ≈ 222 KB gz, a latin-only subset ≈ 51 KB gz → subset fonts or use a system font stack.
- Measured single-file sizes (gzip): Preact ≈ 6 KB, Solid 2 ≈ 14 KB, Svelte 5 ≈ 16 KB,
  React 19 ≈ 68 KB, React 19 + react-day-picker range picker (de) ≈ 91 KB,
  React 19 + rsuite 6 (pickers, dark, de_DE) ≈ 210 KB (58 KB rsuite CSS).
- Holidays: **feiertagejs 1.5.1** (lightly maintained, ~3.4 KB gz) covers all 16 states
  plus `BUND`, `AUGSBURG`, `ALL`; treats Mariä Himmelfahrt as holiday for all of BY;
  Augsburger Friedensfest only via region `AUGSBURG`. date-holidays 4.0.0 models BY
  precisely (`BY-KATH`, `BY-A`) but is ≈ 185 KB gz with all countries.
- Tests: `bun test` and Vitest both work for pure TS logic; Vitest shares Vite config.
- CI: `actions/checkout@v7`, `oven-sh/setup-bun@v2`, `softprops/action-gh-release@v3`.
- **localStorage from `file://`**: Chromium 153 and Firefox 157 (tested) give *one shared
  storage area for all local files*; Safari unverified. ⇒ namespaced, versioned key +
  JSON export/import are required; downloaded copies share/overwrite each other's data.

### 9.4 Additional legacy behaviour found while porting (2026-12-03)

Details and before/after numbers in `docs/ENGINE.md`.

- G1's on-site "run-out" 2022-10-07 is itself bug #14 – the budget reaches exactly 0 on 10-06.
- Bug #1 also fires on the day *after* the remote budget hits exactly 0 (8 h remote budget,
  3 h internal on 05-03 → legacy 0 + 8 + 3 = 11 h, balance 68; v2: 0 + 5 + 3, balance 71).
- Legacy's on-site run-out flag ignores planned on-site days after the auto on-site hours end;
  v2 `runOut.onsite` follows date order (G2: 09-28, G3: 01-10).
- feiertagejs 1.3.2 and 1.5.1 give identical BY holidays for 2014–2031.
