/**
 * Messages of the setup guide (features/guide).
 * Define every string in `en` first; `de` must have the same shape (enforced by the type).
 * Inline markup: `[[termId|text]]` = explained term (<Term>), `**text**` = bold.
 */
const en = {
  title: 'Set up your project',
  step: (n: number, total: number) => `Step ${n} of ${total}`,
  nav: {
    back: 'Back',
    next: 'Next',
    skip: 'Skip',
    done: 'Done',
    cancel: 'Cancel',
  },
  welcome: {
    title: 'Welcome to KAP',
    lead: 'KAP works out whether your [[abruf|project budget]] lasts until the project ends.',
    points: [
      'You enter the hours left, the project period and your working week.',
      'KAP forecasts whether the hours fit – how many will be left over, or how many are missing.',
      'In the calendar you plan time off, on-site days and internal appointments.',
    ],
    privacy: 'Everything stays in your browser – no server, no account.',
    duration: 'Four short steps, about a minute.',
    rerun: 'Your current values are already filled in – just change what’s new.',
    start: 'Start my project',
    example: 'Look at the example first',
    go: 'Let’s go',
  },
  period: {
    title: 'When does your project run?',
    lead: 'The period of your [[abruf|project budget]]: from the first to the last day you work for the client.',
    start: 'First day',
    end: 'Last day',
    tip: 'Just took your hours left from your timesheet? Then use today as the first day.',
    today: 'Use today',
    info: (days: string, workdays: string) => `${days} calendar days · ${workdays} workdays`,
  },
  budget: {
    title: 'How many hours are left?',
    callout: (date: string) =>
      `Enter the [[hoursLeft|hours left]] **on your first day** (${date}) as your timesheet shows them – not the total from the contract.`,
    order: 'They are used in this order',
  },
  week: {
    title: 'Your working week',
    lead: 'Your hours per weekday, as in your contract.',
    mode: 'Hours per weekday',
    same: 'Same every day',
    perDay: 'Per weekday',
    hoursPerDay: 'Hours per day',
    total: (week: string, day: string) => `${week} per week · Ø ${day} per day`,
    region: 'State',
    regionHint: 'Your state decides which days are [[holiday|public holidays]].',
  },
  done: {
    title: 'Your forecast',
    lead: 'With these numbers it looks like this:',
    summary: (range: string, budget: string, week: string, region: string) => `${range} · ${budget} · ${week}/week · ${region}`,
    noEntries: 'No time off or on-site days planned yet – the forecast gets more accurate with every entry.',
    keptEntries: (n: number) => (n === 1 ? 'Includes your 1 entry.' : `Includes your ${n} entries.`),
    nextTitle: 'Next steps',
    next: {
      calendar: 'Add [[vacation|time off]] and [[onsite|on-site]] days in the calendar: click a day, or drag across days for a range.',
      internal: 'Add [[internal|internal]] appointments such as team meetings or training – all day or for a few hours.',
      help: 'Not sure what a term means? Dotted words and (?) explain themselves on click.',
    },
    applied: 'Your project is set up.',
  },
  error: {
    date: 'Enter a valid date.',
    endBeforeStart: 'The last day is before the first day.',
    budgetZero: 'Enter your hours left first – with 0 hours there’s nothing to forecast.',
    weekZero: 'Enter hours for at least one weekday.',
  },
  /** Example banner (app/ExampleBanner). */
  banner: {
    start: 'Start my project',
  },
  /** Prominent header button (app/Header) – starts the guide at the welcome step. */
  header: {
    label: 'Set up',
    title: 'Set up your project step by step',
  },
  /** Data menu entry (features/io/DataMenu). */
  menu: {
    label: 'Set up project…',
    hint: 'Period, hours and working week, step by step',
  },
};

const de: typeof en = {
  title: 'Projekt einrichten',
  step: (n, total) => `Schritt ${n} von ${total}`,
  nav: {
    back: 'Zurück',
    next: 'Weiter',
    skip: 'Überspringen',
    done: 'Fertig',
    cancel: 'Abbrechen',
  },
  welcome: {
    title: 'Willkommen bei KAP',
    lead: 'KAP rechnet aus, ob dein [[abruf|Abruf]] bis zum Projektende reicht.',
    points: [
      'Du trägst deine Reststunden, den Abrufzeitraum und deine Arbeitswoche ein.',
      'KAP sagt dir, ob die Stunden reichen – wie viele übrig bleiben oder wie viele fehlen.',
      'Im Kalender planst du Urlaub, Vor-Ort-Tage und interne Termine.',
    ],
    privacy: 'Alles bleibt in deinem Browser – kein Server, kein Konto.',
    duration: 'Vier kurze Schritte, etwa eine Minute.',
    rerun: 'Deine aktuellen Werte sind schon eingetragen – pass einfach an, was sich geändert hat.',
    start: 'Mein Projekt starten',
    example: 'Erst das Beispiel ansehen',
    go: 'Los geht’s',
  },
  period: {
    title: 'Wann läuft dein Abruf?',
    lead: 'Der Zeitraum deines [[abruf|Abrufs]]: vom ersten bis zum letzten Tag, an dem du für den Kunden arbeitest.',
    start: 'Erster Tag',
    end: 'Letzter Tag',
    tip: 'Hast du deine Reststunden gerade aus der Zeiterfassung? Dann nimm heute als ersten Tag.',
    today: 'Ab heute',
    info: (days, workdays) => `${days} Kalendertage · ${workdays} Arbeitstage`,
  },
  budget: {
    title: 'Wie viele Stunden hat dein Abruf noch?',
    callout: (date) =>
      `Trag die [[hoursLeft|Reststunden]] **am ersten Tag** (${date}) ein, wie sie in deiner Zeiterfassung stehen – nicht die Gesamtsumme aus dem Vertrag.`,
    order: 'In dieser Reihenfolge werden sie verbraucht',
  },
  week: {
    title: 'Deine Arbeitswoche',
    lead: 'Deine Stunden pro Wochentag laut Arbeitsvertrag.',
    mode: 'Stunden pro Wochentag',
    same: 'Jeden Tag gleich',
    perDay: 'Pro Wochentag',
    hoursPerDay: 'Stunden pro Tag',
    total: (week, day) => `${week} pro Woche · Ø ${day} pro Tag`,
    region: 'Bundesland',
    regionHint: 'Das Bundesland bestimmt, welche Tage [[holiday|Feiertage]] sind.',
  },
  done: {
    title: 'Deine Prognose',
    lead: 'Mit diesen Angaben sieht’s so aus:',
    summary: (range, budget, week, region) => `${range} · ${budget} · ${week}/Woche · ${region}`,
    noEntries: 'Urlaub und Vor-Ort-Tage sind noch nicht eingeplant – mit jedem Eintrag wird die Prognose genauer.',
    keptEntries: (n) => (n === 1 ? 'Dein Eintrag ist eingerechnet.' : `Deine ${n} Einträge sind eingerechnet.`),
    nextTitle: 'Nächste Schritte',
    next: {
      calendar: 'Trag [[vacation|Urlaub]] und [[onsite|Vor-Ort-Tage]] im Kalender ein: Tag anklicken – oder über mehrere Tage ziehen für einen Zeitraum.',
      internal: 'Interne Termine wie Jour fixe oder Schulungen trägst du als [[internal|Intern]] ein – ganztägig oder stundenweise.',
      help: 'Begriff unklar? Gepunktet unterstrichene Wörter und (?) erklären sich per Klick.',
    },
    applied: 'Dein Projekt ist eingerichtet.',
  },
  error: {
    date: 'Gib ein gültiges Datum ein.',
    endBeforeStart: 'Der letzte Tag liegt vor dem ersten.',
    budgetZero: 'Trag zuerst deine Reststunden ein – mit 0 Stunden gibt’s nichts zu rechnen.',
    weekZero: 'Trag für mindestens einen Wochentag Stunden ein.',
  },
  banner: {
    start: 'Mein Projekt starten',
  },
  header: {
    label: 'Einrichten',
    title: 'Projekt Schritt für Schritt einrichten',
  },
  menu: {
    label: 'Einrichtung starten',
    hint: 'Zeitraum, Stunden und Arbeitswoche – Schritt für Schritt',
  },
};

export const guide = { en, de };
