# KAP v2 – UI guide (for everyone building features)

Read with `docs/PLAN.md` (screens, decisions) and `src/engine/types.ts` (data).

## Stack & rules

- React 19 function components, TypeScript strict, Tailwind CSS 4 utility classes.
- **No new dependencies.** Everything ships in one HTML file.
- State: `usePlan` (persisted plan + actions, `src/store/plan.ts`), `usePrefs` (lang, theme,
  weekNumbers), `useUi` (entry editor dialog, calendar focus), `usePlanResult()`
  (`src/store/result.ts`, the computed `PlanResult`, cached – call it freely).
- Engine helpers: `import { … } from '../../engine'` – dates (`addDays`, `eachDay`,
  `weekdayOf`, `isoWeek`, `monthsBetween`, `todayISO`, …), `REGIONS`, `listHolidays`,
  `holidayName(id, lang)`, constants `EPSILON`, `WEEKDAYS`, `ENTRY_TYPES`.
- Dates are ISO strings everywhere. Format only via `fmt` from `useI18n()`.

## i18n

- `const { m, fmt, lang } = useI18n()` (`src/i18n`). Every visible string comes from
  `m.<area>.*`; your area file is `src/i18n/messages/<area>.ts` (`en` first, `de: typeof en`).
  Shared words are in `m.common` (category names, units, weekdays, regions, actions).
- German: informal "du", natural German (not literal translations). English: plain, friendly.
- Vocabulary (owner decision): Remote / Remote, On-site / Vor Ort, Internal / Intern,
  Time off / Urlaub, project budget / Abruf, on the bench / auf der Bank. Never RZ/SZ/ISO.
- Numbers: `fmt.hours(n)` → "7.75 h" / "7,75 h", `fmt.days(n)`, `fmt.percent(n)`,
  `fmt.num(n)`, dates `fmt.date/dateShort/dateLong/dateWeekday/month/range`.

## Visual language

- Surfaces: page `bg-page`, cards `bg-surface` with `border-line` and `rounded-2xl`
  (use `<Card>` from `src/ui/layout.tsx`), insets `bg-surface-2`.
- Ink: `text-ink` (primary), `text-ink-2` (secondary, 13px), `text-ink-3` (tertiary/hints, 12–13px).
- Body 14px; card titles 15px semibold; big figures semibold, proportional digits;
  columns of numbers use the `tabular` utility.
- Category colours are for **marks only** (bars, swatches, areas, dots):
  `bg-remote`, `bg-onsite`, `bg-internal`, time off = `hatch-vacation` utility.
  Text never wears a category colour – put a `<Swatch category=…/>` next to the label.
- Status (good/warning/critical) only for verdicts/warnings, always icon + label
  (`StatusPill`, `statusClasses`, `statusIcon` in `src/ui/layout.tsx`).
- Charts (dataviz rules): thin marks, 2px surface gaps between stacked segments,
  area fills ≈10% opacity + 2px line, hairline solid gridlines (`stroke-line`), no dual
  axes, legend for ≥2 series, crosshair/tooltip on hover, a table view for accessibility.
- Radius: cards 16px, controls 8px, small marks 3–4px. Shadows only on floating layers (`shadow-pop`).
- Icons: `<Icon name=… />` from `src/ui/Icon.tsx` (add a path there if you need one – keep it tiny).

## Components available (`src/ui`)

`Button`, `IconButton`, `Field` (label/hint/error wrapper, render-prop id), `NumberField`
(decimal, accepts "7,5", steppers, never NaN), `DateField` (text in app language + react-day-picker calendar popover; `dateGridClass` for two side by side), `Select` (native),
`Checkbox`, `Switch`, `Segmented`, `Card`, `Swatch`, `StatusPill`, `Divider`, `Kbd`,
`Dialog` (native dialog; bottom sheet on mobile; `closeOnBackdrop={false}` for dialogs with unsaved input), `Floating` (anchored popover/tooltip with
outside-click/Esc dismiss), `Sheet` (mobile bottom sheet), `useIsMobile`, `useMediaQuery`, `cx`.

**Explaining terms – `Term`** (`src/ui/Term.tsx`): `<Term id="onsite">Vor Ort</Term>` renders the
text with a dotted underline; click/tap/Enter opens a popover with the glossary entry
(`m.common.glossary`: abruf, hoursLeft, remote, onsite, internal, bench, vacation, holiday,
averageDay, order). `<Term id="order" />` without children renders a small (?) icon button.
It is a `<button>`: never nest it in another button, link or Segmented option. Use it on the
*first* prominent occurrence of a term per card/section, not on every repetition.

## Accessibility & responsiveness

- Real buttons/inputs, visible focus (global), `aria-label` on icon-only controls.
- Mobile first: works at 360px wide; desktop layout from `lg` (sidebar 320px).
- Hover details must also be reachable by tap/click or keyboard.
- Respect `prefers-reduced-motion` (global CSS handles transitions).

## Working agreement for parallel agents

- Only edit the files your task names. Shared files (`src/ui/*`, `src/store/*`,
  `src/i18n/index.ts`, `src/i18n/format.ts`, `App.tsx`, `index.css`, engine) belong to the
  lead – if you need a change there, keep it additive and minimal and mention it in your report.
- `export TMPDIR=$HOME/.cache/kas-tmp` before any bun command (`/tmp` is full).
- Verify with `bun run typecheck` (filter output to your files – others are mid-work).
  Do **not** run `vite build` or a dev server (others share `dist/` and ports) and do not
  use the browser; the lead does visual QA.

## Decided look (2026-12-04, owner)

- **Type (T1):** Inter for text; JetBrains Mono for values and small text. Put `tabular` on every
  value (hours, dates, day numbers, inputs) – it switches to mono with tabular digits. Small text
  (`text-xs`, `text-[11px]`, `text-[12px]` on p/li/td/…) is mono automatically; buttons, pills and
  controls keep Inter.
- **Status (A – Ampel, getönt):** tinted surface + `border-{status}-line` + `text-{status}` + icon +
  wording. Never a status colour for hour types, never an hour-type colour for status.
  Hour types: Remote green, On-site orange, Internal blue, Time off grey hatch – small marks only.
- **Value + unit (E1):** join with `UNIT_GAP` (U+202F) from `src/i18n/format.ts` – `fmt.hours`,
  `fmt.hoursSigned`, `fmt.percent` and the unit messages already do. Its width (0.2em) comes from
  the "KAP Unit Gap" face in `index.css` (`size-adjust`), identical in Inter and JetBrains Mono.
- **Half working days** (24.12./31.12.): calendar "½" marker + half-length bar; counts use
  `dayWeight(day)` (½) – never count those days as 1.
- **Landing page type scale** (owner, 2026-12-04): the owner's landing pages share one text size scale,
  independent of their apps (reference: the VAEBI editor's page). Base 16px; hero headline 72px,
  section titles 44px; leads 19px (hero) / 17px (sections); navigation 14px; buttons 15px;
  descriptions 14.5px; smallest text 13px. The KAP app stays at 14px – the landing page's live demo
  sets 14px on its own container so it looks exactly like the app.

