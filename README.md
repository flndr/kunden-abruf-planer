# KAP – Kunden-Abruf-Planer

**Will my project budget last?** KAP is a small planning tool for consultants working on a client
project with an hour budget (*Abruf*): remote hours, on-site hours, a project period. Enter the
hours you have left, your working week and your Bundesland – KAP simulates every day and tells
you whether the budget fits, how many hours will be left over, or from which day you'd be
"on the bench" and how many hours are missing.

*KAP ist ein Planungswerkzeug für Berater:innen mit Stundenabruf: Reicht der Abruf bis zum
Projektende, bleiben Stunden übrig, oder ab wann fehlen wie viele? Deutsch und Englisch.*

## Features

- **Forecast** – verdict in plain words, the ± hours figure and the equation behind it,
  run-out dates for remote and on-site hours, budget burn-down chart (with table view).
- **Planning calendar** – every day with its split into remote / on-site / internal time,
  public holidays of your Bundesland, time off; click a day to plan, drag for a range.
- **Entries** – time off, on-site days, internal appointments (all day or hours), one-off,
  ranges or weekly.
- **Budget** – remote + on-site hours, or a total with an on-site share; "update hours left"
  check-in that shows what KAP expected; reminder when the hours left are out of date.
- **German specifics** – holidays per Bundesland (incl. Augsburg), Mariä Himmelfahrt handling,
  24.12. and 31.12. as half working days.
- **Setup guide**, explanations for every term, light/dark mode, German and English.
- **Private** – one HTML file, no server, no account, no tracking. Your plan stays in your
  browser; export/import as JSON (also imports files from the 2022 version).

**Website:** [flndr.github.io/kunden-abruf-planer](https://flndr.github.io/kunden-abruf-planer/) – with a live demo.

## Use it

Download [`kap.html`](https://github.com/flndr/kunden-abruf-planer/releases/latest/download/kap.html)
(latest [release](https://github.com/flndr/kunden-abruf-planer/releases)) and open it in your browser – that's
all (works offline).

Or build it yourself (needs [Bun](https://bun.sh)):

```sh
bun install
bun run build        # → dist/index.html, the whole app in one file
```

## Development

```sh
bun run dev              # Vite dev server
bun run typecheck        # TypeScript
bun test src             # unit tests
bun run test:legacy      # differential test against the original 2022 calculation
bun run dev:landing      # the landing page (landing/), build: bun run build:landing
bun run landing:screens  # re-take the landing page screenshots from the app
```

Every push to `main` that changes the app publishes a release with `kap.html`
(`.github/workflows/release.yml`); the landing page is deployed to GitHub Pages
(`.github/workflows/landing-pages.yml`).

Stack: React 19, TypeScript, Vite + vite-plugin-singlefile, Tailwind CSS 4, zustand, feiertagejs,
react-day-picker; fonts Inter and JetBrains Mono (embedded).

How the calculation works: [`docs/CALCULATION.md`](docs/CALCULATION.md).
Everything else for contributors and coding agents: [`CLAUDE.md`](CLAUDE.md) and [`docs/`](docs).
