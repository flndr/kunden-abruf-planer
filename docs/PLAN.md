# KAP v2 – Redesign plan

> Status: preview 1 built (2026-12-03) on branch `v2-redesign` – `bun run build` → `dist/index.html`
> (≈ 425 KB, 128 KB gzipped). Engine: 84 unit tests + differential test vs. legacy (0 diffs).
> Read `docs/ANALYSIS.md` for the legacy app, its engine spec and bugs.

## 1. Owner decisions (2026-12-03)

- **React** (modern: React 19), TypeScript, Vite 8, Bun.
- **Bilingual DE/EN**, toggle in the app. Default from the browser language:
  `de*` → German, anything else → English.
- **New words instead of abbreviations** (consulting-agency perspective:
  *external* = client time, *internal* = agency time):

  | Legacy | English | Deutsch | Meaning |
  |---|---|---|---|
  | Abruf | Project budget / project | Abruf | client project with a start, an end and an hour budget |
  | RZ | Remote | Remote | client work from home |
  | SZ | On-site | Vor Ort | client work at the client's office |
  | ISO / EXTERN | Internal | Intern | agency-internal time (meetings, bench, …) |
  | URLAUB | Time off | Urlaub | vacation / day off |
  | auf der Bank | on the bench | auf der Bank | working time the budget does not cover → internal |

- **Hosting**: GitHub Pages = landing page that explains the app; the app itself is one
  self-contained HTML file built with Vite and attached to GitHub Releases.
- **Calculation must match the legacy version exactly.** Only genuine bugs are fixed
  (see §5). The model (remote first, then on-site, then internal; 5-day average day;
  calendar-day "total time") stays.
- **Bundesland selection** decides which days are holidays.
- **Forecast is central**: given start, end and budget — is the budget enough, will
  hours be left over, or are more hours needed?
- Every legacy feature stays (inventory in §6).

## 2. Users and the main job

A consultant opens KAP every few weeks: updates the remaining hours, adds vacation and
office days, and wants to know in seconds **"Does my budget fit? If not, by how much,
and from when?"** and **"Where do I work on which day?"**. Secondary: play with
what-ifs (more office days, a vacation) and see the effect immediately.

Design principles:

1. **Answer first.** The verdict and the run-out dates are the first thing on screen.
2. **Plan where you look.** The calendar is the editor: click a day, drag a range.
3. **Every number explains itself.** Hover/tap any day or figure for its breakdown;
   a "how it's calculated" section keeps the legacy arithmetic visible.
4. **Private and portable.** No server; localStorage plus JSON export/import.
5. **Small.** One HTML file, ~100–150 KB gzipped, system fonts.

## 3. Screen design

### Desktop (≥ 1024 px)

```
┌ Header ───────────────────────────────────────────────────────────────┐
│ KAP  Kunden-Abruf-Planer        1 May – 31 Oct 2022   DE|EN  ◐  ⋯ menu │
├ Setup (sidebar, 320px) ─┬ Main ─────────────────────────────────────────┤
│ Project                 │ Forecast                                      │
│  start · end · [today]  │  ● Verdict sentence (status icon + label)     │
│ Budget                  │  [Budget] [Bench] [Runs out] [On-site/week]   │
│  remote h · on-site h   │                                               │
│  total ≈ days           │ Budget burn-down (chart, hover crosshair)     │
│ Working week            │                                               │
│  Mo..Fr h · Σ · Ø       │ Calendar (months, click/drag to plan, legend) │
│ Holidays                │                                               │
│  Bundesland ▾           │ Entries (list, add, edit, delete)             │
│  ☑ holidays in period   │                                               │
│                         │ How it's calculated (two breakdowns)          │
│                         │ About · notes · privacy · disclaimer          │
└─────────────────────────┴───────────────────────────────────────────────┘
```

### Mobile

Single column: header → collapsible "Setup" card → forecast tiles (2×2) → chart →
calendar (one month per row) → entries → breakdown → about. The day popover becomes
a bottom sheet.

### Forecast (the "prediction")

- **Verdict** (one of, status colour + icon + text, never colour alone):
  - *Budget fits* – the budget covers the working time until the end.
  - *Budget left over* – `saldoAbruf > 0`: N h (≈ d days) will not be billed.
  - *Budget too small* – `saldoReststunden > 0`: the budget runs out on DATE; N h
    (≈ d days) of working time are not covered → "you need N more hours" / bench.
  - *Over-booked* – planned on-site days exceed the on-site budget by N h (was a bug).
- **Tiles**: Budget (left over / missing), Bench time, Run-out dates (remote budget
  lasts until …, on-site budget lasts until …), On-site days per week (+ %).
- **Burn-down chart**: remaining budget over the project (stacked area remote +
  on-site), today line, project-end line, run-out markers; crosshair tooltip with date
  and remaining hours. Reading: line hits zero before the end → budget too small;
  ends above zero → hours left over.

### Calendar (the planning surface)

- Months of the project period in a responsive grid (1–3 columns), ISO weeks Mo–Su,
  optional week numbers.
- Day cell: day number, **segmented bar** of the day's hours (remote / on-site /
  internal; vacation = neutral hatched), hours when space allows; weekends and holidays
  muted, holiday name on hover; days outside the period faded; **today** ring;
  **run-out flags** on the days the remote / on-site budget ends.
- Month header: month name, hours and working days, mini split (remote/on-site/internal).
- **Hover** (desktop) → tooltip: date, holiday/weekday, hours per category, budget left
  after this day, entries on this day.
- **Click** a day → popover: the same details + quick actions "Time off", "On-site",
  "Internal (all day / N h)", "repeat weekly", list of entries on that day (edit/delete).
- **Drag** across days → range → popover with the type buttons → one range entry.
- Keyboard: days are buttons; Enter opens the popover.

### Entries (Termine)

List sorted by date: type swatch + name, date or range with workday count, options
(weekly repeat for single days, all-day / hours for internal), optional note, delete.
"Add entry" opens the same editor as the calendar popover (type, from, to, hours,
weekly, note). Warnings inline: entry on a weekend/holiday (has no effect), overlaps.

### Setup

Number inputs with steppers (step 0.25), inline validation (≥ 0, end ≥ start), ≈ days
hints, "start today" button. Holidays: Bundesland select (16 states + Augsburg) and the
period's holidays as checkboxes ("counts as day off"); default Bayern with Mariä
Himmelfahrt **not** counted (= legacy behaviour).

### Visual language

- Light and dark theme (system default, toggle), neutral surfaces, rounded cards,
  hairline borders, system font stack, tabular numbers in tables.
- Category colours (validated colour-blind safe, all pairs, both modes):

  | Category | Light | Dark |
  |---|---|---|
  | Remote | `#00b894` | `#00a888` |
  | On-site | `#f47230` | `#e76624` |
  | Internal | `#257de0` | `#338ced` |
  | Time off | neutral grey + 45° hatch | same |

  Status colours (good / warning / critical) only for the verdict, always with icon + label.

## 4. Architecture

```
src/
  engine/          pure TS, no React: dates.ts, holidays.ts, types.ts, plan.ts (+ tests)
  store/           zustand stores: plan (persisted, versioned), prefs (lang, theme)
  i18n/            tiny typed dictionary: de.ts / en.ts per feature area, useT(), Intl formatters
  ui/              primitives: Button, Card, NumberField, DateField, Select, Switch,
                   Segmented, Popover/Sheet, Tooltip, Dialog, Badge, Icon
  features/
    setup/         sidebar cards
    forecast/      verdict, tiles, burn-down chart
    calendar/      month grid, day cell, tooltip, popover, drag selection
    entries/       list + editor
    breakdown/     the two arithmetic tables
    about/         notes, limitations, privacy, disclaimer
    io/            export / import / reset (accepts legacy `KAP` JSON)
  App.tsx, main.tsx, index.css (Tailwind 4 + CSS variables)
test/legacy-golden/  unmodified 2022 engine for differential tests
site/              GitHub Pages landing page (later phase)
```

- **Engine** = one pure function `computePlan(input) → PlanResult`; UI memoises it.
  Dates are ISO strings with UTC-based arithmetic (no DST bugs, no shared mutable Dates).
- **State**: zustand + persist; key `kap:plan:v2` (versioned, migratable), prefs in
  `kap:prefs`. Storage access is guarded (file:// and sandboxed iframes).
- **Import** accepts v2 export and the legacy `KAP` object
  (`_reststundenRZ`, `_reststundenSZ`, `_ersterTagAbruf`, `_letzterTagAbruf`,
  `_arbeitszeiten`, `_termine`); legacy → region BY, Mariä Himmelfahrt excluded.
- **Dependencies**: react, react-dom, zustand, feiertagejs. Dev: vite, @vitejs/plugin-react,
  vite-plugin-singlefile, tailwindcss, @tailwindcss/vite, typescript. No date or UI kit
  libraries; date input via native `<input type="date">` plus the calendar.
- **Tests**: `bun test` for the engine; a differential test runs the legacy engine
  (`test/legacy-golden`) and the new one on generated scenarios that avoid the legacy
  bug triggers and requires identical per-day results.

## 5. Engine: what stays, what gets fixed

Stays exactly: classification precedence (weekend/holiday > time off > internal all day
> on-site > remote), remote-first then on-site then internal, planned on-site days
honoured first, average day `A = Σweek/5` for "to work"/vacation/holiday hours and for all
day figures, total time over all calendar days, all breakdown formulas, the tile formulas.

Fixed (ANALYSIS §9.2): run-out-day splits use the actual remote/on-site amount of that
day (#1, #2); planned on-site above the on-site budget no longer creates negative hours,
it is reported as over-booking (#3); internal hours capped at the day's hours (#4);
float tolerance and rounding (#5); validation and NaN guards (#6, #7); weekly repeats
start at their own date (#8); entries get ids (#9); Sunday stays a non-working day even
when it is an excluded holiday (#10); explicit "all day" vs hours (#12); run-out date =
last day that still used budget (#14); ISO-string dates (#15, #16); breakdown lines add
up (#17); month header uses actual hours (#18); bar widths proportional (#20).

Kept on purpose (model, not bug): #11 average vs per-weekday hours, #13 entries on
weekends/holidays have no effect (now shown as a hint).

## 6. Feature parity checklist (legacy → v2)

- [x] Remaining remote / on-site hours, start, end
- [x] Hours per weekday Mo–Fr, week total, day average
- [x] Entries: time off / on-site / internal; single day or range; change type; delete
- [x] Weekly repeat (single days); internal entries all day or N hours
- [x] Holidays (now per Bundesland) incl. Mariä Himmelfahrt handling
- [x] Tile "budget fully used / N h left over"
- [x] Tile "N days on the bench / total time covered"
- [x] Tile "on-site days per week (%)"
- [x] Breakdown "Abruf" and breakdown "Reststunden"
- [x] Month calendars with per-day bars, hours per segment, month totals
- [x] Weekends/holidays struck through, days outside the period dimmed
- [x] Notes: how to use, assumptions, limitations, privacy, disclaimer, GitHub link
- [x] Persistence in localStorage
- [x] Dark theme, responsive

## 7. Phases

1. **Preview (now)**: scaffold, engine + tests, full UI, single-file build. Shared as a
   file / private artifact for review.
2. **Polish**: owner feedback, accessibility pass, edge cases, legacy import test.
3. **Release**: GitHub Actions (tag → typecheck, test, build → `kap.html` on the release),
   landing page on GitHub Pages (explains purpose, screenshots, download link, privacy).

## 8. Decisions taken while building preview 1 (owner may revise)

- **Weekly repeats** start at their own date. Importing a 2022 file moves a weekly entry's start
  back to the first matching weekday of the period, so legacy plans compute exactly as before.
- **Mariä Himmelfahrt**: default not counted for Bayern (legacy); counted for Augsburg and every
  other state. Changing the state resets that default; any holiday can be toggled per plan.
- **Overlap warnings**: a one-off entry overriding a weekly routine (vacation on the weekly
  on-site day) is expected and not flagged; one-off vs one-off and weekly-over-one-off are.
- **"Budget runs out on …"** (verdict when short) = last day that still drew on the remote or
  the *unplanned* on-site budget (planned weekly on-site days may keep using on-site hours later).
- **Example plan** on first start (today + ~6 months, legacy budget 580/300, weekly on-site day,
  weekly 2 h jour fixe, an offsite, two weeks of vacation) with a dismissable "example data" hint.
- **Touch**: tap = day details (bottom sheet); ranges via a "Select range" button (no drag on touch,
  so scrolling never breaks). Mouse: click = details, drag = range, Shift+click extends.

## 9. Open questions for the owner

- ~~"On-site": client office or agency office?~~ **Answered 2026-12-04: the client's office.** Hints say so.
- ~~Default Bundesland?~~ **Answered 2026-12-04: Bayern** (as built, Mariä Himmelfahrt not counted).
- Landing page (GitHub Pages) and release workflow – next phase.

## 10. Preview 2 – "make it understandable" (owner request 2026-12-04, all approved)

1. **Hours left, unmistakable**: the budget is the hours left *on the first day* (timesheet), not
   the contract total – card heading shows the date; **check-in** dialog ("Stand aktualisieren")
   sets hours left + first day in one step and shows what KAP expected; a reminder when the first
   day is ≥ 7 days in the past.
2. **The math next to the verdict**: one line that adds up exactly to the hero figure.
3. **Consequence wording**: the verdict says what happens and when (bench, leftover), with dates.
4. **Order of use as a picture**: Remote → On-site → Internal (on the bench) in the budget card.
5. **Dates in the app language**: own date field (DD.MM.YYYY / DD/MM/YYYY) + calendar popover;
   the native field followed the browser locale (German UI showed 12/04/2026 for 4 Dec).
6. **Setup guide** (owner: "especially useful"): welcome → period → hours left → week & state →
   verdict preview. Auto-opens once for new users; reachable from the example banner and the menu.
7. **Glossary popovers** (`Term`, `m.common.glossary`) on the first occurrence of each term.
8. **Budget entry modes** (owner): some clients give remote + on-site hours, others a total and an
   on-site share ("10–20 % on site"). Switch per plan (`budgetMode` `split`/`share`,
   `onsiteShare` %); the share is converted to on-site/remote hours, **the engine is unchanged**.
   Mode is persisted and exported (optional fields; old files import as `split`).

**Status 2026-12-04:** all eight built and in the preview (551 KB / 164 KB gz; +react-day-picker
10.0.2 for the calendar, owner: "don't reinvent the wheel"). 200 tests pass.
Also done: header theme switch (Hell / Dunkel, same control as DE/EN; follows the OS until the user picks); category colours
swapped by the owner: **Remote = green, Internal = blue** (On-site orange, Time off grey).

### 10.1 Design decisions (canvas "KAP Farben und Schrift") – **decided 2026-12-04: colours A, fonts T1**

- **Status colours vs. hour types** (owner: summary tiles should grab attention like the 2022
  coloured boxes, without clashing with remote green / on-site orange). Options on the canvas:
  A tinted traffic light (grass green / gold / crimson), B colour only when action is needed
  (fits = neutral, leftover = solid gold, short = solid crimson) – recommended, C solid traffic light.
  Rule for all: hour types = small marks (bars, swatches, lines); status = large surfaces + icon + word.
- **Typography** (owner likes JetBrains Mono for values and small text): T1 mono for values + small
  text (recommended, as asked), T2 values only, T3 headings + values, T4 everything mono.
  JetBrains Mono (OFL) must be embedded in the single file (~40 KB woff2 latin).

**Applied 2026-12-04:** status = tinted surfaces + fine edge + status ink (`--c-{good,warning,critical}`,
`-bg`, `-line`; grass green / gold / crimson), used by StatusPill and the forecast tiles.
Fonts embedded (fontsource 5.3.0, latin, variable): Inter for text, JetBrains Mono for values
(`tabular` utility = mono + tabular digits) and small text (p/li/td/… with text-xs/11px/12px).
`--c-ink-3` raised to ≥ 4.5:1. Budget order shown as one horizontal bar (Remote → On-site →
hatched Internal tail) with a row per step (owner: chips wrapped badly). Header button
"Einrichten" starts the guide any time (owner couldn't find it). Build: 673 KB / 254 KB gz.

### 10.2 Owner requests 2026-12-04 (later the same day)

- **Units E1:** narrow 0.2em gap between value and unit everywhere (U+202F + "KAP Unit Gap" face,
  1.5 KB, generated by `scripts/unit-gap-font.ts` with opentype.js – devDependency only).
- **Half working days:** 24.12. and 31.12. on weekdays count half (engine §3.1), on by default,
  untick per day in the holidays card; calendar "½" + half bar; ½ in every day count.
- Header: "Einrichten" button, GitHub + menu with the same soft 32px style; no wrapping at any width.
- Banner/guide button: "Mein Projekt starten".
