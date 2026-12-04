# KAP – Kunden-Abruf-Planer

Start here. This file is the entry point for every agent; the linked docs hold the details.
**Read the doc for the area you touch before changing it – don't re-derive behaviour from code.**

## 1. What KAP is and why (vision)

A consultant at a German consulting agency works on a client project that has an **hour budget**
(the *Abruf*, "call-off"), split into **remote** hours (from home) and **on-site** hours (at the
client's office), valid for a **project period**. KAP answers one question, every day:

> *Will my budget last until the end of the project – will hours be left over, or how many are
> missing, and from when will I be "on the bench"?*

It simulates every day of the period (working week, public holidays of the Bundesland, time off,
on-site days, internal appointments), shows the **forecast** (verdict + one big ± figure + the
math behind it), a **budget burn-down chart** and a **planning calendar**.

Principles (owner decisions, docs/PLAN.md §1):
- **One self-contained HTML file**, runs offline from disk, released on GitHub. No backend, no
  account, no tracking – data stays in the browser (localStorage + JSON export/import).
- **The calculation must match the 2022 app exactly**, except documented bug fixes and owner
  rules (docs/ENGINE.md §3). A differential test against the unmodified 2022 engine guards this.
- **Bilingual DE/EN**, browser language decides (German if `de*`), toggle in the header.
- **Self-explanatory**: setup guide, glossary popovers on terms, the equation under the verdict,
  plain consequence wording. No abbreviations (the 2022 RZ/SZ/ISO are gone).
- Users are consultants, mostly German; the German UI is primary, written in du-form.

## 2. Vocabulary (use exactly these words)

| Concept | DE (UI) | EN (UI) | Code | 2022 |
|---|---|---|---|---|
| hour budget of the project | Abruf | project budget | `budget` | Abruf |
| hours left on the first day (from the timesheet, *not* the contract total) | Reststunden | hours left | `budget.remote/onsite` | Reststunden |
| client work from home | Remote | Remote | `remote` | RZ |
| client work at the **client's** office | Vor Ort | On-site | `onsite` | SZ |
| agency time, not billed | Intern | Internal | `internal` | ISO |
| working time with no budget left | auf der Bank | on the bench | `internalAuto`, `benchBalance` | – |
| vacation / day off | Urlaub | Time off | `vacation` | Urlaub |
| weekly hours ÷ 5 | Ø-Tag | average day | `averageDay` (A) | – |

Glossary texts shown in the app: `src/i18n/messages/common.ts` → `glossary`.

## 3. How the calculation works (short; full spec: docs/CALCULATION.md, docs/ENGINE.md)

`computePlan(input) → PlanResult` (`src/engine/plan.ts`), pure, ISO dates, UTC arithmetic:
1. **Classify every day** of the period: weekend > public holiday (Bundesland, per-holiday
   opt-out) > time off > internal all day > working day (on-site if planned, else remote).
2. **Day amounts**: a working day has its weekday's hours H; internal hours come off first.
   Planned on-site days take on-site hours, every other working day remote hours.
   24.12./31.12. on weekdays are **half working days** (everything × ½, owner rule).
3. **Budget passes**: planned on-site hours are **reserved** up front; then, day by day,
   **remote hours are used first**, then on-site hours, and when both are gone the rest of each
   working day is internal time – **on the bench**.
4. **Totals and verdict**: `budgetBalance = budget − billed`, `benchBalance = toWork − billed −
   internal`. Verdict: on-site over-booked > short (bench time) > leftover (hours left) > fits.
   Days = hours ÷ average day A (weekly hours ÷ 5) – a 2022 convention kept on purpose.

## 4. Where things are

```
index.html, vite.config.ts   single-file build (vite-plugin-singlefile), __APP_VERSION__ from package.json
src/main.tsx, src/App.tsx    bootstrap, layout (sidebar setup | forecast + calendar + entries + breakdown + about)
src/index.css                design tokens (colours, status, fonts), Tailwind 4 theme, @font-face, utilities
src/assets/unit-gap.otf      1.5 KB font: width of the value–unit gap (scripts/unit-gap-font.ts)

src/engine/                  THE CALCULATION – pure TypeScript, no React
  types.ts                   PlanInput / PlanResult / DayResult contract (read this first)
  plan.ts                    computePlan: classify days, passes, totals, verdict, issues, months; dayWeight
  expand.ts                  entries → dates (ranges, weekly repeats), hour sanitising
  holidays.ts                feiertagejs wrapper, regions, names, half working days (24.12./31.12.)
  dates.ts                   ISO date helpers (UTC)
  *.test.ts, fixtures/       unit tests, golden scenarios G1–G5

src/store/                   zustand
  plan.ts                    the plan (= engine input + budgetMode/onsiteShare), persisted "kap:plan:v2", example plan
  prefs.ts                   lang, theme (system/light/dark), guideSeen – persisted "kap:prefs"
  ui.ts                      transient UI: entry editor, guide open, calendar focus
  result.ts                  usePlanResult(): cached computePlan of the current plan
  storage.ts                 safe localStorage (memory fallback), ids

src/i18n/                    index.ts (useI18n → {lang, m, fmt}), format.ts (Intl, UNIT_GAP), messages/<area>.ts (en + de)
src/ui/                      primitives: controls (Button, NumberField, Segmented, …), DateField (+ react-day-picker),
                             overlay (Dialog, Floating, Sheet), layout (Card, Swatch, StatusPill), Term (glossary), Icon
src/app/                     Header (logo, period, Einrichten, DE/EN, light/dark, GitHub, menu), ExampleBanner
src/features/
  setup/                     sidebar: ProjectCard (period), BudgetCard (+ BudgetFields modes, BudgetOrder bar,
                             CheckInDialog, budget.ts helpers), WeekCard, HolidaysCard (Bundesland, holiday opt-outs)
  forecast/                  Verdict (headline, equation, hero), Tiles, Notices, BurnDownChart, derive.ts (pure)
  calendar/                  CalendarSection, MonthGrid, DayCell, DayDetails (tooltip/popover/sheet), model.ts
  entries/                   EntriesSection (list), EntryEditor (dialog), model.ts
  breakdown/                 "So wird gerechnet": the two 2022 arithmetic panels
  guide/                     setup guide (welcome → period → hours left → week & state → forecast)
  io/                        DataMenu (export/import JSON, 2022 import, print, example, clear), importExport.ts
  about/                     "Über KAP"
test/legacy-golden/          the unmodified 2022 engine + differential test (own package.json)
landing/                     the landing page (GitHub Pages): src/Landing.tsx (sections), content.ts (DE/EN texts),
                             public/screens/ (screenshots of the app, committed) – shares the app's styles,
                             components and engine via ../src (live demo = real computePlan)
.github/workflows/           release.yml (push to main → checks + build → release "Build n" with kap.html, latest),
                             landing-pages.yml (push to main → build landing → GitHub Pages),
                             deploy.yml (after each release, or by hand → kap.html as index.html via FTPS
                             to https://kap.tflndr.com/; secrets FTP_HOST/FTP_USER/FTP_PASSWORD/FTP_PATH)
scripts/                     unit-gap-font.ts, landing-screens.ts (playwright-core + sharp → landing/public/screens)
docs/                        see §7
```

Version: `package.json` version + `KAP_BUILD` (the release run number) → `__APP_VERSION__`, shown in "Über KAP".

Data flow: UI → `usePlan` actions → `selectInput` → `computePlan` (cached in `store/result.ts`)
→ features read `usePlanResult()` and format with `useI18n().fmt`. The engine never imports UI.

## 5. Commands and workflow (Bun)

`/tmp` may be full on this machine: `export TMPDIR=$HOME/.cache/kas-tmp` before bun commands.

- `bun install` · `bun run dev` · `bun run build` → `dist/index.html` (one file, ~680 KB / 256 KB gz)
- `bun run typecheck` (TypeScript 7 native tsc) · `bun test src` (≈210 tests) ·
  `bun run test:legacy` (2000 random plans vs the 2022 engine – must stay at 0 diffs)
- Any change to `src/engine` → run **both** test suites. A new deviation from 2022 must be
  documented in docs/ENGINE.md §3 and switched off in `test/legacy-golden/differential.test.ts`.
- UI changes: check in a real browser (light + dark, DE, ~1440 px and 390 px). Headless option:
  playwright-core with `/usr/bin/chromium` (scripts live outside the repo, in `~/.cache/kas-qa`).
- Landing page: `bun run dev:landing` / `bun run build:landing` (→ `dist-landing/`). Its text sizes
  follow the owner's shared landing-page scale (base 16px, not the app's 14px – docs/UI-GUIDE.md). After visible app
  changes re-take its screenshots: `bun run landing:screens` (fixed demo date, DE/EN × light/dark).
- Publishing: push to `main`. `release.yml` runs typecheck, both test suites and the build, then
  publishes release `build-<n>` with `kap.html` (marked latest – the landing page links
  `releases/latest/download/kap.html`); landing/docs-only pushes don't release.
  `landing-pages.yml` deploys the landing page to https://flndr.github.io/kunden-abruf-planer/.
  `deploy.yml` puts each release online at https://kap.tflndr.com/ (the landing page's "try it online").

## 6. Rules

- Vocabulary from §2 only; never RZ/SZ/ISO in the UI. Every string in `src/i18n/messages`, EN + DE.
- Value + unit: always `UNIT_GAP` (U+202F, `src/i18n/format.ts`), never a plain space.
- Look (owner-chosen, docs/UI-GUIDE.md "Decided look"): Inter for text, JetBrains Mono for values
  (`tabular`) and small text; status = tinted surface + icon + word (good/warning/critical);
  hour types: Remote **green**, On-site **orange**, Internal **blue**, Time off grey hatch –
  status colours and hour-type colours never mix.
- Count days with `dayWeight(day)` (½ on half working days), never `+1`.
- Glossary: `<Term id="…">` on the first occurrence of a term per card (docs/UI-GUIDE.md).
- No new runtime dependency without a reason (it ships inside the one HTML file).
- Commit or push only when the owner asks.
- The 2022 app is not in this repository's history: it lives in the old repo
  `github.com/flndr/kas` (branch `develop`, commit `27b6a2a`); its engine is copied unchanged
  into `test/legacy-golden/src` for the differential test.

## 7. Docs

| Doc | Read it when |
|---|---|
| `docs/CALCULATION.md` | you need to understand or explain the math (plain language, worked example) |
| `docs/ENGINE.md` | you change `src/engine` – exact semantics, deviations from 2022, tests |
| `docs/UI-GUIDE.md` | you change UI – components, i18n, colours, fonts, accessibility, agent working agreement |
| `docs/PLAN.md` | you need the owner's decisions and their history (§1, §8–§10), screens, phases |
| `docs/ANALYSIS.md` | you need the 2022 app: original algorithm, its 21 bugs, golden scenarios |
