/**
 * Messages of the "forecast" feature area (verdict, tiles, burn-down chart, notices).
 * Interpolated values arrive pre-formatted (`fmt.hours`, `fmt.date`, …).
 */
/** "≈ 17 days" / "≈ 1 day" – `d` is `fmt.days(…)`. */
const dayCount = (d: string) => (d === '1' ? '1 day' : `${d} days`);
const tage = (d: string) => (d === '1' ? '1 Tag' : `${d} Tage`);

const en = {
  title: 'Forecast',
  howCalculated: 'How it’s calculated',

  /** Short status labels (pill next to the verdict). */
  status: {
    fits: 'Budget fits',
    leftover: 'Hours left over',
    short: 'Budget too small',
    overbooked: 'On-site over-booked',
    invalid: 'Check the dates',
    noWeek: 'No working hours',
  },

  /**
   * Verdict headline + body: what the result means, with dates and amounts. Bodies may carry
   * glossary markup `[[termId|text]]` (rendered as <Term>, stripped for plain text).
   */
  verdict: {
    fitsTitle: 'Your budget fits exactly',
    fitsBody: (end: string) =>
      `Until the project ends on ${end}, all your working time is covered and every budget hour gets billed – nothing missing, nothing left over.`,
    leftoverTitle: (h: string) => `You’ll have ${h} left at the end`,
    leftoverBody: (end: string, days: string) =>
      `Your budget lasts beyond the project end on ${end} – for about ${days === '1' ? '1 more working day' : `${days} more working days`}.`,
    /** Short: the free budget is used up on a known day (`date` = first day without client hours). */
    shortFromTitle: (date: string) => `From ${date}, you’re out of client hours`,
    /** … and planned on-site days follow – those stay covered (their hours are reserved). */
    shortFromOnsiteTitle: (date: string) => `From ${date}, only your on-site days are covered`,
    /** Short without any free budget from the start. */
    shortStartTitle: 'You’re short of client hours from the start',
    shortStartOnsiteTitle: 'Only your on-site days are covered',
    /** Short without a bench day to point at (average-day effect or only a partial last day). */
    shortPartialTitle: 'Your budget doesn’t quite cover your working time',
    shortBody: (h: string, days: string, end: string) =>
      `By the project end on ${end}, ${h} (≈ ${dayCount(days)}) are missing. That time would be internal – you’d be [[bench|on the bench]] – unless the budget is topped up.`,
    overbookedTitle: (h: string) => `Your on-site days are ${h} over budget`,
    overbookedBody: (h: string, fewer: number) =>
      `Your planned [[onsite|on-site days]] need more hours than the budget has on-site. Plan about ${fewer === 1 ? '1 fewer on-site day' : `${fewer} fewer on-site days`}, or top up the on-site hours by ${h}.`,
    overbookedAlsoShort: (h: string) => `On top of that, ${h} are missing by the end – time you’d spend [[bench|on the bench]].`,
    invalidTitle: 'No forecast yet – check the dates',
    invalidBody: 'The project needs a start and an end date, with the end on or after the start. Then you’ll see here whether your budget lasts.',
    noWeekTitle: 'No forecast yet – add your working hours',
    noWeekBody: 'All weekdays are set to 0 h, so there’s no working time for the budget to cover. Enter your hours per weekday.',
  },

  /**
   * The equation under the verdict headline: "880 h budget − 952 h client work = −72 h"
   * (number first, then the label). Labels may carry `[[termId|text]]` markup.
   */
  math: {
    label: 'Calculation',
    budget: '[[abruf|budget]]',
    clientWork: 'client work',
    billed: 'billed',
    onsiteBudget: '[[onsite|on-site]] budget',
    onsitePlanned: 'planned on-site days',
    /** Second line, start: "Client work = …" / "Billed = …". */
    clientWorkIs: 'Client work',
    billedIs: 'Billed',
    /** Second line: where the client work comes from ("Client work = 124 working days × Ø 7.6 h − 40 h internal"). */
    workdays: (n: string, count: number) => (count === 1 ? `${n} working day` : `${n} working days`),
    internal: (h: string) => `${h} internal`,
    /** Second line for billed: "Billed = 500 h remote + 300 h on-site". */
    part: (h: string, category: string) => `${h} ${category.toLowerCase()}`,
  },

  /** Caption under the big balance figure. */
  hero: {
    fits: 'balance at the end',
    leftover: 'left over at the end',
    short: 'not covered by the budget',
    overbooked: 'on-site over-booked',
  },

  tiles: {
    usageLabel: 'Budget',
    usageNone: 'No budget',
    usageNoneCaption: 'Enter your remote and on-site hours.',
    usageFull: 'Fully used',
    usageFullCaption: 'Every budget hour gets billed.',
    usageLeft: 'left over',
    usageLeftCaption: (d: string) => `≈ ${d} days won’t be billed`,
    usageOver: 'over-booked',
    usageOverCaption: (d: string) => `≈ ${d} days more than the budget has`,

    benchLabel: 'Bench time',
    benchDays: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    benchOn: 'on the bench',
    benchCaption: (h: string) => `${h} of working time aren’t covered`,
    benchCovered: 'Covered',
    benchCoveredCaption: 'The budget covers all your working time.',

    onsiteLabel: 'On-site share',
    onsiteDays: (d: string) => `${d} days`,
    onsitePerWeek: 'on-site per week',
    onsiteCaption: (p: string) => `${p} of billed time ([[internal|internal]] time not counted)`,
    onsiteNone: 'Nothing is billed to the budget yet.',

    runOutLabel: 'Budget lasts until',
    beyondEnd: 'beyond the end',
    noBudget: 'no budget',
    leftAtEnd: (parts: string) => `Left at the end: ${parts}`,
    leftPart: (h: string, category: string) => `${h} ${category.toLowerCase()}`,
    clickHint: 'Pick a date to see it in the calendar.',
    lastsUntil: (category: string, date: string) => `${category} lasts until ${date} – show in calendar`,
  },

  chart: {
    title: 'Budget over time',
    subtitle: 'Hours left in the budget against the work still to cover',
    remoteLeft: 'Remote left',
    onsiteLeft: 'On-site left',
    /** Legend entries (with glossary markup); tooltip and table use the plain labels above. */
    legendRemote: '[[remote|Remote]] left',
    legendOnsite: '[[onsite|On-site]] left',
    totalLeft: 'Total left',
    workLeft: 'Work to cover',
    end: 'End',
    start: 'Start',
    runsOut: (category: string) => `${category} budget used up`,
    view: 'View',
    viewChart: 'Chart',
    viewTable: 'Table',
    endOfDay: 'at the end of the day',
    reading:
      'If the shaded [[abruf|budget]] reaches zero before the grey line does, hours are missing – you’d be [[bench|on the bench]]; if it stays above the line, hours are left over.',
    ariaLabel: 'Budget over time. Use the left and right arrow keys to step through the days.',
    tableCaption: 'Hours left at the end of each period',
    tableDate: 'Date',
    tableStart: (date: string) => `Start (${date})`,
  },

  notices: {
    title: 'Notices',
    endBeforeStart: 'The project end is before its start.',
    weekZero: 'All weekday hours are 0 – days can’t be calculated.',
    onsiteOverbooked: (h: string) => `Planned [[onsite|on-site days]] exceed the on-site budget by ${h}.`,
    entries: (n: number) => (n === 1 ? '1 entry needs attention' : `${n} entries need attention`),
    seeEntries: 'see Entries',
  },
};

export type ForecastMessages = typeof en;

const de: ForecastMessages = {
  title: 'Prognose',
  howCalculated: 'So wird gerechnet',

  status: {
    fits: 'Abruf passt',
    leftover: 'Stunden übrig',
    short: 'Abruf reicht nicht',
    overbooked: 'Vor Ort überbucht',
    invalid: 'Daten prüfen',
    noWeek: 'Keine Arbeitszeit',
  },

  verdict: {
    fitsTitle: 'Dein Abruf geht genau auf',
    fitsBody: (end) =>
      `Bis zum Projektende am ${end} ist deine Arbeitszeit gedeckt und jede Stunde im Abruf wird abgerufen – nichts fehlt, nichts bleibt übrig.`,
    leftoverTitle: (h) => `Am Projektende bleiben ${h} übrig`,
    leftoverBody: (end, days) =>
      `Dein Abruf reicht über das Projektende am ${end} hinaus – für etwa ${days === '1' ? 'einen weiteren Arbeitstag' : `${days} weitere Arbeitstage`}.`,
    shortFromTitle: (date) => `Ab dem ${date} sind keine Kundenstunden mehr übrig`,
    shortFromOnsiteTitle: (date) => `Ab dem ${date} sind nur noch deine Vor-Ort-Tage gedeckt`,
    shortStartTitle: 'Von Anfang an fehlen Kundenstunden',
    shortStartOnsiteTitle: 'Nur deine Vor-Ort-Tage sind gedeckt',
    shortPartialTitle: 'Dein Abruf deckt deine Arbeitszeit nicht ganz',
    shortBody: (h, days, end) =>
      `Bis zum Projektende am ${end} fehlen ${h} (≈ ${tage(days)}). Diese Zeit wäre interne Zeit – du wärst [[bench|auf der Bank]] –, wenn der Abruf nicht aufgestockt wird.`,
    overbookedTitle: (h) => `Für deine Vor-Ort-Tage fehlen ${h}`,
    overbookedBody: (h, fewer) =>
      `Deine geplanten [[onsite|Vor-Ort-Tage]] brauchen mehr Stunden, als der Abruf vor Ort hergibt. Plane etwa ${fewer === 1 ? 'einen Vor-Ort-Tag' : `${fewer} Vor-Ort-Tage`} weniger oder stock die Vor-Ort-Stunden um ${h} auf.`,
    overbookedAlsoShort: (h) => `Außerdem fehlen bis zum Projektende ${h} – diese Zeit wärst du [[bench|auf der Bank]].`,
    invalidTitle: 'Noch keine Prognose – prüf die Daten',
    invalidBody: 'Dein Abruf braucht ein Start- und ein Enddatum, und das Ende darf nicht vor dem Start liegen. Dann siehst du hier, ob dein Abruf reicht.',
    noWeekTitle: 'Noch keine Prognose – es fehlt deine Arbeitszeit',
    noWeekBody: 'Alle Wochentage stehen auf 0 h – es gibt also keine Arbeitszeit, die der Abruf decken müsste. Trag deine Stunden pro Wochentag ein.',
  },

  math: {
    label: 'Rechnung',
    budget: '[[abruf|Abruf]]',
    clientWork: 'Kundenarbeit',
    billed: 'abgerufen',
    onsiteBudget: '[[onsite|Vor Ort]] im Abruf',
    onsitePlanned: 'geplante Vor-Ort-Tage',
    clientWorkIs: 'Kundenarbeit',
    billedIs: 'Abgerufen',
    workdays: (n, count) => (count === 1 ? `${n} Arbeitstag` : `${n} Arbeitstage`),
    internal: (h) => `${h} intern`,
    part: (h, category) => `${h} ${category}`,
  },

  hero: {
    fits: 'Saldo am Ende',
    leftover: 'übrig am Ende',
    short: 'nicht durch den Abruf gedeckt',
    overbooked: 'vor Ort überbucht',
  },

  tiles: {
    usageLabel: 'Abruf',
    usageNone: 'Kein Budget',
    usageNoneCaption: 'Trag deine Remote- und Vor-Ort-Stunden ein.',
    usageFull: 'Ausgeschöpft',
    usageFullCaption: 'Jede Stunde im Budget wird abgerufen.',
    usageLeft: 'übrig',
    usageLeftCaption: (d) => `≈ ${d} Tage werden nicht abgerufen`,
    usageOver: 'überbucht',
    usageOverCaption: (d) => `≈ ${d} Tage mehr, als das Budget hat`,

    benchLabel: 'Bank-Zeit',
    benchDays: (n) => (n === 1 ? '1 Tag' : `${n} Tage`),
    benchOn: 'auf der Bank',
    benchCaption: (h) => `${h} Arbeitszeit sind nicht gedeckt`,
    benchCovered: 'Gedeckt',
    benchCoveredCaption: 'Der Abruf deckt deine gesamte Arbeitszeit.',

    onsiteLabel: 'Vor-Ort-Anteil',
    onsiteDays: (d) => `${d} Tage`,
    onsitePerWeek: 'vor Ort pro Woche',
    onsiteCaption: (p) => `${p} der abgerufenen Zeit (ohne [[internal|interne]] Zeit)`,
    onsiteNone: 'Noch wird nichts vom Abruf abgerufen.',

    runOutLabel: 'Budget reicht bis',
    beyondEnd: 'über das Ende hinaus',
    noBudget: 'kein Budget',
    leftAtEnd: (parts) => `Übrig am Ende: ${parts}`,
    leftPart: (h, category) => `${h} ${category}`,
    clickHint: 'Wähl ein Datum, um es im Kalender zu sehen.',
    lastsUntil: (category, date) => `${category} reicht bis ${date} – im Kalender zeigen`,
  },

  chart: {
    title: 'Budgetverlauf',
    subtitle: 'Verbleibende Abrufstunden im Vergleich zur Arbeit, die noch ansteht',
    remoteLeft: 'Remote übrig',
    onsiteLeft: 'Vor Ort übrig',
    legendRemote: '[[remote|Remote]] übrig',
    legendOnsite: '[[onsite|Vor Ort]] übrig',
    totalLeft: 'Gesamt übrig',
    workLeft: 'Noch zu arbeiten',
    end: 'Ende',
    start: 'Start',
    runsOut: (category) => `${category}-Budget aufgebraucht`,
    view: 'Ansicht',
    viewChart: 'Diagramm',
    viewTable: 'Tabelle',
    endOfDay: 'am Ende des Tages',
    reading:
      'Fällt die Fläche ([[abruf|Abruf]]) auf null, bevor die graue Linie es tut, fehlen Stunden – du wärst [[bench|auf der Bank]]; bleibt sie über der Linie, bleiben Stunden übrig.',
    ariaLabel: 'Budgetverlauf. Mit den Pfeiltasten links und rechts gehst du durch die Tage.',
    tableCaption: 'Verbleibende Stunden jeweils am Ende des Zeitraums',
    tableDate: 'Datum',
    tableStart: (date) => `Start (${date})`,
  },

  notices: {
    title: 'Hinweise',
    endBeforeStart: 'Das Abrufende liegt vor dem Start.',
    weekZero: 'Alle Wochentage haben 0 Stunden – Tage lassen sich nicht berechnen.',
    onsiteOverbooked: (h) => `Die geplanten [[onsite|Vor-Ort-Tage]] übersteigen das Vor-Ort-Budget um ${h}.`,
    entries: (n) => (n === 1 ? '1 Termin braucht deine Aufmerksamkeit' : `${n} Termine brauchen deine Aufmerksamkeit`),
    seeEntries: 'siehe Termine',
  },
};

export const forecast = { en, de };
