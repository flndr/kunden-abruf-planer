/**
 * Messages of the "setup" feature area (sidebar: project, budget, working week, holidays).
 * Define every string in `en` first; `de` must have the same shape (enforced by the type).
 */
const en = {
  title: 'Setup',
  /** One-line summary on mobile when the setup is collapsed. */
  summary: (range: string, budget: string, week: string) => `${range} · ${budget} budget · ${week}/week`,
  show: 'Show setup',
  hide: 'Hide setup',
  project: {
    title: 'Project',
    subtitle: 'Period of the project budget',
    start: 'First day',
    end: 'Last day',
    startToday: 'Start today',
    startTodayTitle: 'Use today as the first day – handy right after you update the remaining hours',
    info: (days: string, workdays: string) => `${days} calendar days · ${workdays} workdays`,
    endBeforeStart: 'The last day is before the first day.',
  },
  budget: {
    title: 'Hours left',
    /** Subtitle: the date the hours left refer to (= first day of the plan). */
    asOf: (date: string) => `on ${date} (first day), from your timesheet`,
    update: 'Update',
    updateTitle: 'Update hours left – enter what your timesheet shows now',
    total: 'Total',
    approxDays: (days: string) => `≈ ${days} days`,
    empty: 'Enter your remaining hours to get a forecast.',
    stale: (date: string) => `These hours are from ${date} – you have probably booked time since.`,
    staleAction: 'Update now',
  },
  /** BudgetFields: the two ways of entering the budget. */
  fields: {
    mode: 'How you enter the budget',
    modeSplit: 'Remote + on-site',
    modeSplitTitle: 'Enter remote and on-site hours separately',
    modeShare: 'Total + share',
    modeShareTitle: 'Enter the total hours and the on-site share in %',
    total: 'Total hours',
    share: 'On-site share',
    percent: '%',
    /** Screen-reader prefix of the derived split in share mode. */
    derived: 'Resulting split',
  },
  /** BudgetOrder: the order in which the budget is used. */
  order: {
    label: 'Order in which the budget is used',
    bench: 'on the bench',
    caption: 'Planned on-site days always take on-site hours first.',
  },
  /** CheckInDialog: update the hours left and move the first day. */
  checkIn: {
    title: 'Update hours left',
    intro: 'Enter the hours your timesheet shows as left. KAP then plans from that day on.',
    date: 'As of',
    dateHint: (first: string) =>
      `Hours left at the start of that day. The first day of your plan moves to this date (now ${first}); anything before it no longer counts.`,
    afterEnd: (end: string) => `Pick a date on or before the last day of the project (${end}).`,
    expected: (date: string) => `KAP expects on ${date}, from your current plan`,
    less: (h: string) => `${h} less left`,
    more: (h: string) => `${h} more left`,
    same: 'as expected',
    save: 'Update',
  },
  week: {
    title: 'Working week',
    subtitle: 'Contractual hours per weekday',
    perWeek: (h: string) => `${h} per week`,
    perDay: (h: string) => `Ø ${h} per day`,
    setAll: 'Set all…',
    setAllLabel: 'Hours for every weekday',
    apply: 'Apply',
    allZero: 'All weekdays are set to 0 hours – there is nothing to calculate.',
  },
  holidays: {
    title: 'Public holidays',
    region: 'State',
    listTitle: 'Holidays in the project',
    weekend: 'weekend',
    none: 'No public holidays fall into the project period.',
    showAll: (n: number) => `Show all ${n}`,
    showLess: 'Show less',
    hint: 'Ticked holidays count as a day off. Untick one if you work that day.',
    counted: (n: number, total: number) => `${n} of ${total} count as a day off`,
    catholic:
      'Only a public holiday in predominantly Catholic municipalities. Unticked by default – tick it if you have the day off.',
    halfTag: 'half day',
    halfHint:
      'Christmas Eve and New Year’s Eve are half working days in German companies: KAP counts half your hours, and time off there is half a day. Untick a day if you work it in full.',
  },
};

const de: typeof en = {
  title: 'Eingaben',
  summary: (range, budget, week) => `${range} · ${budget} Abruf · ${week}/Woche`,
  show: 'Eingaben anzeigen',
  hide: 'Eingaben ausblenden',
  project: {
    title: 'Abruf',
    subtitle: 'Zeitraum deines Abrufs',
    start: 'Erster Tag',
    end: 'Letzter Tag',
    startToday: 'Ab heute',
    startTodayTitle: 'Heute als ersten Tag nehmen – praktisch, wenn du gerade deine Reststunden aktualisiert hast',
    info: (days, workdays) => `${days} Kalendertage · ${workdays} Arbeitstage`,
    endBeforeStart: 'Der letzte Tag liegt vor dem ersten.',
  },
  budget: {
    title: 'Reststunden',
    asOf: (date) => `am ${date} (erster Tag), laut Zeiterfassung`,
    update: 'Aktualisieren',
    updateTitle: 'Stand aktualisieren – trag ein, was deine Zeiterfassung jetzt zeigt',
    total: 'Gesamt',
    approxDays: (days) => `≈ ${days} Tage`,
    empty: 'Trag deine Reststunden ein, dann gibt’s eine Prognose.',
    stale: (date) => `Die Reststunden sind vom ${date} – seitdem hast du vermutlich gebucht.`,
    staleAction: 'Stand aktualisieren',
  },
  fields: {
    mode: 'Wie du den Abruf einträgst',
    modeSplit: 'Remote + Vor Ort',
    modeSplitTitle: 'Remote- und Vor-Ort-Stunden getrennt eintragen',
    modeShare: 'Gesamt + Anteil',
    modeShareTitle: 'Gesamtstunden und Vor-Ort-Anteil in % eintragen',
    total: 'Gesamtstunden',
    share: 'Vor-Ort-Anteil',
    percent: '%',
    derived: 'Daraus ergibt sich',
  },
  order: {
    label: 'Reihenfolge, in der der Abruf verbraucht wird',
    bench: 'auf der Bank',
    caption: 'Geplante Vor-Ort-Tage nehmen immer zuerst Vor-Ort-Stunden.',
  },
  checkIn: {
    title: 'Stand aktualisieren',
    intro: 'Trag ein, wie viele Stunden laut deiner Zeiterfassung noch übrig sind. KAP plant dann ab diesem Tag.',
    date: 'Stand am',
    dateHint: (first) =>
      `Gemeint ist der Stand zu Tagesbeginn. Der erste Tag deiner Planung wird auf dieses Datum gesetzt (bisher ${first}); alles davor zählt nicht mehr.`,
    afterEnd: (end) => `Nimm spätestens den letzten Tag des Abrufs (${end}).`,
    expected: (date) => `KAP erwartet am ${date} laut bisheriger Planung`,
    less: (h) => `${h} weniger übrig`,
    more: (h) => `${h} mehr übrig`,
    same: 'wie erwartet',
    save: 'Übernehmen',
  },
  week: {
    title: 'Arbeitswoche',
    subtitle: 'Stunden pro Wochentag laut Vertrag',
    perWeek: (h) => `${h} pro Woche`,
    perDay: (h) => `Ø ${h} pro Tag`,
    setAll: 'Alle setzen…',
    setAllLabel: 'Stunden für jeden Wochentag',
    apply: 'Übernehmen',
    allZero: 'Alle Wochentage stehen auf 0 Stunden – da gibt’s nichts zu rechnen.',
  },
  holidays: {
    title: 'Feiertage',
    region: 'Bundesland',
    listTitle: 'Feiertage im Abruf',
    weekend: 'Wochenende',
    none: 'In deinem Abrufzeitraum liegen keine Feiertage.',
    showAll: (n) => `Alle ${n} anzeigen`,
    showLess: 'Weniger anzeigen',
    hint: 'Angehakte Feiertage sind frei. Nimm den Haken raus, wenn du an dem Tag arbeitest.',
    counted: (n, total) => `${n} von ${total} sind frei`,
    catholic:
      'Feiertag nur in Gemeinden mit überwiegend katholischer Bevölkerung. Standardmäßig ohne Haken – setz ihn, wenn du frei hast.',
    halfTag: 'halber Tag',
    halfHint:
      'Heiligabend und Silvester sind in deutschen Firmen halbe Arbeitstage: KAP rechnet mit der Hälfte deiner Stunden, Urlaub zählt dort als halber Tag. Nimm den Haken raus, wenn du voll arbeitest.',
  },
};

export const setup = { en, de };
