/**
 * All texts of the landing page, German first (the app's main language, du-form) and English.
 * Inline markup in strings: **bold**. Vocabulary as in the app: Abruf, Reststunden, Remote,
 * Vor Ort, Intern, auf der Bank (CLAUDE.md §2).
 */

export const REPO = 'https://github.com/flndr/kunden-abruf-planer';
/** The latest release, online (deploy.yml uploads every release there). */
export const APP_URL = 'https://kap.tflndr.com/';
export const DOWNLOAD = `${REPO}/releases/latest/download/kap.html`;
export const RELEASES = `${REPO}/releases`;
export const CALCULATION_DOC = `${REPO}/blob/main/docs/CALCULATION.md`;

const de = {
  nav: { forecast: 'Prognose', calendar: 'Kalender', math: 'Rechnung', privacy: 'Datenschutz', start: 'Loslegen' },
  skip: 'Zum Inhalt',
  hero: {
    eyebrow: 'Stundenabruf planen – für Beraterinnen und Berater',
    title: ['Reicht dein Abruf?', 'Jetzt weißt du es.'],
    lead:
      '**KAP** rechnet jeden Tag deines Projekts durch – Remote, Vor Ort, Urlaub, Feiertage – und sagt dir, ob die Stunden reichen, wie viele übrig bleiben oder ab wann du auf der Bank sitzt. **Eine einzige HTML-Datei**: kein Server, kein Konto, keine Cloud.',
    download: 'kap.html herunterladen',
    tryIt: 'Online ausprobieren',
    note: 'Chrome, Edge, Firefox, Safari · läuft auch offline ·',
    versions: 'Alle Versionen',
    caption: 'Alle Bildschirmfotos zeigen das erfundene Beispielprojekt.',
  },
  forecast: {
    eyebrow: 'Die Prognose',
    title: ['Eine Zahl. Ein Satz.', 'Die Rechnung dazu.'],
    lead:
      'Oben steht in Klartext, was Sache ist: Der Abruf reicht, es bleibt etwas übrig – oder ab wann es fehlt. Darunter die Gleichung, die genau auf die große Zahl aufgeht, und Kacheln mit den Details.',
    demoTitle: 'Ausprobieren – mit genau der Rechnung der App',
    demoHint: 'Ab heute, Montag bis Freitag gleich verteilt. Alles weitere – Urlaub, Vor-Ort-Tage, Termine – planst du in der App.',
    end: 'Letzter Tag',
    week: 'Stunden pro Woche',
    region: 'Bundesland',
    reset: 'Zurücksetzen',
    features: [
      ['Klartext statt Kürzel', 'Remote, Vor Ort und Intern statt RZ, SZ und ISO. Jeder Begriff erklärt sich per Klick.'],
      ['Zum Nachrechnen', 'Abruf minus Kundenarbeit ergibt genau die große Zahl – mit Arbeitstagen und Ø-Tag dahinter.'],
      ['Reicht bis …', 'Für Remote und Vor Ort getrennt: an welchem Tag die Stunden aufgebraucht sind.'],
      ['Budgetverlauf', 'Wie der Abruf schrumpft und wann er die Arbeit unterschreitet – als Diagramm oder Tabelle.'],
    ],
  },
  calendar: {
    eyebrow: 'Der Kalender',
    title: ['Planen,', 'wo die Tage sind.'],
    lead:
      'Jeder Tag zeigt, wofür seine Stunden draufgehen: Remote, Vor Ort, Intern. Urlaub ist schraffiert, Feiertage sind durchgestrichen, und eine Fahne markiert, wo ein Budget aufgebraucht ist.',
    shotDesktop: 'Kalender am Desktop',
    shotPhone: 'Tag am Handy',
    features: [
      ['Tag anklicken', 'Urlaub, Vor-Ort-Tag oder interne Zeit direkt am Tag planen.'],
      ['Ziehen für Zeiträume', 'Über mehrere Tage ziehen – etwa für den Sommerurlaub.'],
      ['Jede Woche', 'Fester Vor-Ort-Tag oder Jour fixe als Serie, ab einem Datum.'],
      ['Am Handy', 'Antippen öffnet ein Blatt mit allen Stunden und dem Restbudget.'],
    ],
  },
  math: {
    eyebrow: 'So wird gerechnet',
    title: ['Erst Remote, dann Vor Ort,', 'dann die Bank.'],
    lead:
      'KAP rechnet Tag für Tag, mit deiner Arbeitswoche und den Feiertagen deines Bundeslands. Geplante Vor-Ort-Tage sind vorab reserviert.',
    steps: [
      ['Remote zuerst', 'Jeder Arbeitstag nimmt Remote-Stunden, solange welche da sind.'],
      ['Dann Vor Ort', 'Danach geht es von den Vor-Ort-Stunden ab – geplante Vor-Ort-Tage haben ihre Stunden sicher.'],
      ['Dann die Bank', 'Ist beides weg, zählt die restliche Arbeitszeit als intern: Dafür fehlen Stunden im Abruf.'],
    ],
    barRemote: 'Remote',
    barOnsite: 'Vor Ort',
    barBench: 'auf der Bank',
    checked:
      '**Nachprüfbar:** Die Rechnung ist offen dokumentiert und mit über 200 automatischen Tests abgesichert.',
    docLink: 'Die ganze Rechnung erklärt',
    germanTitle: 'Für den deutschen Arbeitsalltag',
    german: [
      'Feiertage aller 16 Bundesländer und Augsburg',
      'Mariä Himmelfahrt je nach Gemeinde',
      'Heiligabend und Silvester als halbe Tage',
      'Reststunden getrennt oder Gesamt + Vor-Ort-Anteil',
      'Deutsch und Englisch',
    ],
  },
  setup: {
    eyebrow: 'Einrichten',
    title: ['In einer Minute', 'startklar.'],
    lead:
      'Der Assistent fragt nur, was KAP wirklich braucht: Zeitraum, Reststunden laut Zeiterfassung, Arbeitswoche und Bundesland – und zeigt am Ende gleich deine Prognose.',
    features: [
      ['Reststunden statt Vertragssumme', 'KAP plant ab dem Stand deiner Zeiterfassung – das sagt die App auch deutlich.'],
      ['Stand aktualisieren', 'Neue Zahlen? Ein Klick setzt Reststunden und ersten Tag und zeigt, was KAP erwartet hätte.'],
      ['Erinnert dich', 'Ist der Stand älter als eine Woche, fragt KAP nach den aktuellen Stunden.'],
    ],
  },
  anywhere: {
    eyebrow: 'Überall',
    title: ['Am Schreibtisch', 'und unterwegs.'],
    lead: 'Dieselbe Datei am großen Bildschirm und am Handy – hell, dunkel oder wie dein System. Deutsch oder Englisch, je nach Browser.',
    light: 'Hell',
    dark: 'Dunkel',
    show: 'Bildschirmfotos zeigen',
  },
  privacy: {
    eyebrow: 'Privat und offline',
    title: ['Dein Plan', 'bleibt bei dir.'],
    lead: 'Kein Konto, kein Server, keine Cloud. Sichern und Weitergeben laufen über eine JSON-Datei, die du selbst exportierst.',
    cards: [
      ['Eine Datei', 'Doppelklick genügt – keine Installation, keine Internetverbindung nötig.'],
      ['Speichert im Browser', 'Alles bleibt auf deinem Rechner – nichts geht ins Netz.'],
      ['Export und Import', 'Pläne als JSON-Datei sichern, weitergeben und wieder einlesen.'],
      ['Offener Quellcode', 'Auf GitHub nachlesen, was KAP rechnet und wie – Tests inklusive.'],
    ],
  },
  start: {
    eyebrow: 'Loslegen',
    title: ['In drei Schritten', 'zur Prognose.'],
    lead: 'Zum Ansehen startet KAP mit einem erfundenen Beispielprojekt – dein eigenes richtest du danach mit dem Assistenten ein.',
    steps: [
      ['Herunterladen', 'Unter Releases die Datei kap.html herunterladen – oder KAP online unter kap.tflndr.com öffnen.'],
      ['Doppelklick', 'Sie öffnet sich in deinem Browser – Chrome, Edge, Firefox oder Safari.'],
      ['Einrichten', 'Der Assistent führt dich durch Zeitraum, Reststunden und Arbeitswoche.'],
    ],
    source: 'Quellcode auf GitHub',
    online: 'Online öffnen',
  },
  history:
    '**Über diese Version:** KAP ist die überarbeitete Fassung des ursprünglichen Kunden-Abruf-Planers von 2022 – mit derselben Rechnung, neu gebaut. Pläne der alten Version lassen sich übernehmen.',
  footer: {
    tagline: 'Kunden-Abruf-Planer · Remote · Vor Ort · Intern',
    type: 'Gesetzt in Inter und JetBrains Mono.',
    source: 'Quellcode auf GitHub',
    releases: 'Releases',
    top: 'Nach oben',
  },
  theme: { label: 'Darstellung', light: 'Hell', dark: 'Dunkel' },
  lang: 'Sprache',
};

export type Content = typeof de;

const en: Content = {
  nav: { forecast: 'Forecast', calendar: 'Calendar', math: 'The math', privacy: 'Privacy', start: 'Get started' },
  skip: 'Skip to content',
  hero: {
    eyebrow: 'Plan your project hours – for consultants',
    title: ['Will your budget last?', 'Now you know.'],
    lead:
      '**KAP** works through every day of your project – remote, on-site, time off, public holidays – and tells you whether the hours will last, how many will be left over, or from when you’ll be on the bench. **A single HTML file**: no server, no account, no cloud.',
    download: 'Download kap.html',
    tryIt: 'Try it online',
    note: 'Chrome, Edge, Firefox, Safari · works offline ·',
    versions: 'All versions',
    caption: 'All screenshots show the made-up example project.',
  },
  forecast: {
    eyebrow: 'The forecast',
    title: ['One number. One sentence.', 'The math behind it.'],
    lead:
      'At the top, in plain words: the budget fits, hours will be left over – or from when they are missing. Below it the equation that adds up to exactly that number, and tiles with the details.',
    demoTitle: 'Try it – with exactly the app’s calculation',
    demoHint: 'From today, Monday to Friday spread evenly. Everything else – time off, on-site days, appointments – you plan in the app.',
    end: 'Last day',
    week: 'Hours per week',
    region: 'State',
    reset: 'Reset',
    features: [
      ['Plain words, no codes', 'Remote, on-site and internal instead of RZ, SZ and ISO. Every term explains itself on click.'],
      ['Check the math', 'Budget minus client work gives exactly the big number – with workdays and average day behind it.'],
      ['Lasts until …', 'Separately for remote and on-site: the day the hours are used up.'],
      ['Budget over time', 'How the budget shrinks and when it drops below the work – as a chart or a table.'],
    ],
  },
  calendar: {
    eyebrow: 'The calendar',
    title: ['Plan', 'where the days are.'],
    lead:
      'Every day shows what its hours go to: remote, on-site, internal. Time off is hatched, public holidays are struck through, and a flag marks where a budget runs out.',
    shotDesktop: 'Calendar on the desktop',
    shotPhone: 'A day on the phone',
    features: [
      ['Click a day', 'Plan time off, an on-site day or internal time right on the day.'],
      ['Drag for ranges', 'Drag across days – for the summer holiday, say.'],
      ['Every week', 'A fixed on-site day or jour fixe as a series, from a date on.'],
      ['On the phone', 'A tap opens a sheet with all hours and the budget left.'],
    ],
  },
  math: {
    eyebrow: 'How it’s calculated',
    title: ['Remote first, then on-site,', 'then the bench.'],
    lead:
      'KAP calculates day by day, with your working week and the public holidays of your German state. Planned on-site days are reserved up front.',
    steps: [
      ['Remote first', 'Every working day takes remote hours as long as there are any.'],
      ['Then on-site', 'After that the on-site hours are used – planned on-site days have their hours set aside.'],
      ['Then the bench', 'When both are gone, the remaining working time counts as internal: hours missing from the budget.'],
    ],
    barRemote: 'Remote',
    barOnsite: 'On-site',
    barBench: 'on the bench',
    checked:
      '**Verifiable:** the calculation is documented in the open and backed by more than 200 automated tests.',
    docLink: 'The whole calculation explained',
    germanTitle: 'Made for German working life',
    german: [
      'Public holidays of all 16 states and Augsburg',
      'Assumption Day depending on the municipality',
      'Christmas Eve and New Year’s Eve as half days',
      'Hours left per kind, or total + on-site share',
      'German and English',
    ],
  },
  setup: {
    eyebrow: 'Set up',
    title: ['Ready', 'in a minute.'],
    lead:
      'The guide asks only what KAP really needs: period, hours left according to your timesheet, working week and state – and shows your forecast right at the end.',
    features: [
      ['Hours left, not the contract total', 'KAP plans from where your timesheet stands – and the app says so clearly.'],
      ['Update hours left', 'New numbers? One click sets hours left and first day and shows what KAP expected.'],
      ['Reminds you', 'If your numbers are more than a week old, KAP asks for the current hours.'],
    ],
  },
  anywhere: {
    eyebrow: 'Anywhere',
    title: ['At your desk', 'and on the go.'],
    lead: 'The same file on a big screen and on your phone – light, dark or like your system. German or English, depending on your browser.',
    light: 'Light',
    dark: 'Dark',
    show: 'Show screenshots',
  },
  privacy: {
    eyebrow: 'Private and offline',
    title: ['Your plan', 'stays with you.'],
    lead: 'No account, no server, no cloud. Backups and sharing work with a JSON file you export yourself.',
    cards: [
      ['One file', 'A double-click is enough – no installation, no internet connection needed.'],
      ['Saved in your browser', 'Everything stays on your computer – nothing goes online.'],
      ['Export and import', 'Back up, share and reload plans as a JSON file.'],
      ['Open source', 'Read on GitHub what KAP calculates and how – tests included.'],
    ],
  },
  start: {
    eyebrow: 'Get started',
    title: ['Three steps', 'to your forecast.'],
    lead: 'KAP opens with a made-up example project to look around – then the guide sets up your own.',
    steps: [
      ['Download', 'Download kap.html from the releases – or open KAP online at kap.tflndr.com.'],
      ['Double-click', 'It opens in your browser – Chrome, Edge, Firefox or Safari.'],
      ['Set up', 'The guide takes you through period, hours left and working week.'],
    ],
    source: 'Source on GitHub',
    online: 'Open online',
  },
  history:
    '**About this version:** KAP is the updated version of the original Kunden-Abruf-Planer from 2022 – the same calculation, rebuilt. Plans from the old version can be imported.',
  footer: {
    tagline: 'Kunden-Abruf-Planer · Remote · On-site · Internal',
    type: 'Set in Inter and JetBrains Mono.',
    source: 'Source on GitHub',
    releases: 'Releases',
    top: 'Back to top',
  },
  theme: { label: 'Appearance', light: 'Light', dark: 'Dark' },
  lang: 'Language',
};

export const content = { de, en };
