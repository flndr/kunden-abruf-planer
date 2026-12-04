# KAP – Kunden-Abruf-Planer

**Will my project budget last?** KAP is a small planning tool for consultants working on a client
project with an hour budget (*Abruf*): remote hours, on-site hours, a project period. Enter the
hours you have left, your working week and your Bundesland – KAP simulates every day and tells
you whether the budget fits, how many hours will be left over, or from which day you'd be
"on the bench" and how many hours are missing.

*KAP ist ein Planungswerkzeug für Berater:innen mit Stundenabruf: Reicht der Abruf bis zum
Projektende, bleiben Stunden übrig, oder ab wann fehlen wie viele? Deutsch und Englisch.*

<picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/overview-en-dark.webp"><img src="landing/public/screens/overview-en-light.webp" alt="KAP on the desktop: the forecast with verdict, equation and tiles, the budget chart and the setup sidebar"></picture>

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

<picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/calendar-en-dark.webp"><img src="landing/public/screens/calendar-en-light.webp" alt="The planning calendar: every day split into remote, on-site and internal hours, holidays and time off"></picture>

<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/phone-en-dark.webp"><img src="landing/public/screens/phone-en-light.webp" alt="The forecast on a phone" width="250"></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/phone-day-en-dark.webp"><img src="landing/public/screens/phone-day-en-light.webp" alt="A day in the calendar on a phone" width="250"></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/guide-en-dark.webp"><img src="landing/public/screens/guide-en-light.webp" alt="The setup guide asking for the hours left" width="300"></picture>
</p>

<p align="center"><sub>Screenshots show the made-up example project; light or dark follows your GitHub theme.</sub></p>

**Website:** [flndr.github.io/kunden-abruf-planer](https://flndr.github.io/kunden-abruf-planer/) – with a live demo.
**Online:** [kap.tflndr.com](https://kap.tflndr.com/) – the latest release in your browser; your data stays there too.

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
(`.github/workflows/release.yml`) and uploads it to [kap.tflndr.com](https://kap.tflndr.com/) via FTPS
(`.github/workflows/deploy.yml`, needs the secrets `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD`, `FTP_PATH`);
the landing page is deployed to GitHub Pages (`.github/workflows/landing-pages.yml`).

Stack: React 19, TypeScript, Vite + vite-plugin-singlefile, Tailwind CSS 4, zustand, feiertagejs,
react-day-picker; fonts Inter and JetBrains Mono (embedded).

How the calculation works: [`docs/CALCULATION.md`](docs/CALCULATION.md).
Everything else for contributors and coding agents: [`CLAUDE.md`](CLAUDE.md) and [`docs/`](docs).
