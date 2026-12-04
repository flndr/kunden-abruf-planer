/**
 * Messages of the "calendar" feature area. Define every string in `en` first;
 * `de` must have the same shape (enforced by the type). Values may be strings
 * or functions for interpolation, e.g. `left: (h: string) => \`${h} left\``.
 */
const en = {
  title: 'Calendar',
  hint: 'Click a day to plan it, drag across days for a range.',
  hintTouch: 'Tap a day to plan it. For several days in a row, use “Select range”.',
  weekNumbers: 'Week numbers',
  empty: 'Set a project period (end after start) to see the calendar.',
  weekShort: 'Wk',
  week: (n: number) => `Week ${n}`,
  daysOff: (n: number) => (n === 1 ? '1 day off' : `${n} days off`),

  legend: {
    label: 'Legend',
    offDay: 'Weekend / holiday',
    runOut: 'Budget used up',
    marker: 'Note or weekly',
    warning: 'Check entries',
    halfDay: 'Half working day',
  },

  kind: {
    work: 'Working day',
    weekend: 'Weekend',
    holiday: 'Public holiday',
    vacation: 'Time off',
    internalAllDay: 'Internal all day',
    outside: 'Outside the project',
  },
  noHours: 'No working hours on this weekday',
  holidayNotCounted: 'not counted, normal working day',
  halfDay: 'half working day',
  halfDayNotCounted: 'counted as a full working day',

  row: {
    onsiteAuto: 'On-site · remote budget used up',
    internalAuto: 'Internal · on the bench',
    total: 'Total',
  },
  budgetLeft: 'Budget left after this day',
  runOut: {
    remote: 'Remote budget used up after this day',
    onsite: 'On-site budget used up after this day',
  },
  issue: {
    entryOverlap: 'Entries overlap here. Time off beats everything, internal all day beats on-site.',
    internalExceedsDay: (h: string) => `Internal time is longer than the day, so only ${h} count.`,
  },
  offDayNoEffect: 'Weekends and public holidays don’t count, so entries here have no effect.',

  entries: {
    title: 'On this day',
    every: (weekday: string) => `every ${weekday}`,
    allDay: 'all day',
    edit: 'Edit entry',
    delete: 'Delete entry',
    confirmDelete: 'Delete',
  },

  plan: {
    title: 'Plan this day',
    weekly: (weekday: string) => `Repeat every ${weekday}`,
    allDay: 'All day',
    hours: 'Hours',
    hoursLabel: 'Internal hours',
    addInternal: 'Add internal time',
    more: 'More options…',
    already: 'Already planned',
  },

  range: {
    days: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    planAs: 'Plan these days as',
    title: 'Selected days',
    select: 'Select range',
    hintStart: 'Tap the first day of the range.',
    hintEnd: 'Now tap the last day.',
  },

  aria: {
    today: 'today',
    marker: 'has notes or weekly entries',
    warning: 'please check the entries',
  },
};

const de: typeof en = {
  title: 'Kalender',
  hint: 'Klick auf einen Tag, um ihn zu planen. Zieh über mehrere Tage für einen Zeitraum.',
  hintTouch: 'Tipp auf einen Tag, um ihn zu planen. Für mehrere Tage am Stück: „Zeitraum wählen“.',
  weekNumbers: 'Kalenderwochen',
  empty: 'Leg einen Abrufzeitraum fest (Ende nach Beginn), dann erscheint hier der Kalender.',
  weekShort: 'KW',
  week: (n) => `KW ${n}`,
  daysOff: (n) => (n === 1 ? '1 Tag Urlaub' : `${n} Tage Urlaub`),

  legend: {
    label: 'Legende',
    offDay: 'Wochenende / Feiertag',
    runOut: 'Budget aufgebraucht',
    marker: 'Notiz oder wöchentlich',
    warning: 'Einträge prüfen',
    halfDay: 'Halber Arbeitstag',
  },

  kind: {
    work: 'Arbeitstag',
    weekend: 'Wochenende',
    holiday: 'Feiertag',
    vacation: 'Urlaub',
    internalAllDay: 'Ganztägig intern',
    outside: 'Außerhalb des Abrufs',
  },
  noHours: 'An diesem Wochentag arbeitest du nicht',
  holidayNotCounted: 'zählt nicht, normaler Arbeitstag',
  halfDay: 'halber Arbeitstag',
  halfDayNotCounted: 'zählt als voller Arbeitstag',

  row: {
    onsiteAuto: 'Vor Ort · Remote-Budget aufgebraucht',
    internalAuto: 'Intern · auf der Bank',
    total: 'Gesamt',
  },
  budgetLeft: 'Restbudget nach diesem Tag',
  runOut: {
    remote: 'Nach diesem Tag ist das Remote-Budget aufgebraucht',
    onsite: 'Nach diesem Tag ist das Vor-Ort-Budget aufgebraucht',
  },
  issue: {
    entryOverlap: 'Hier überschneiden sich Einträge: Urlaub geht immer vor, ganztägig intern geht vor Vor Ort.',
    internalExceedsDay: (h) => `Die interne Zeit ist länger als der Tag, es zählen nur ${h}.`,
  },
  offDayNoEffect: 'Wochenenden und Feiertage zählen nicht, Einträge hier wirken sich nicht aus.',

  entries: {
    title: 'An diesem Tag',
    every: (weekday) => `jeden ${weekday}`,
    allDay: 'ganztägig',
    edit: 'Eintrag bearbeiten',
    delete: 'Eintrag löschen',
    confirmDelete: 'Löschen',
  },

  plan: {
    title: 'Diesen Tag planen',
    weekly: (weekday) => `Jeden ${weekday} wiederholen`,
    allDay: 'Ganztägig',
    hours: 'Stunden',
    hoursLabel: 'Interne Stunden',
    addInternal: 'Interne Zeit eintragen',
    more: 'Weitere Optionen …',
    already: 'Schon eingetragen',
  },

  range: {
    days: (n) => (n === 1 ? '1 Tag' : `${n} Tage`),
    planAs: 'Diese Tage eintragen als',
    title: 'Ausgewählte Tage',
    select: 'Zeitraum wählen',
    hintStart: 'Tipp auf den ersten Tag des Zeitraums.',
    hintEnd: 'Jetzt auf den letzten Tag tippen.',
  },

  aria: {
    today: 'heute',
    marker: 'mit Notiz oder wöchentlichem Eintrag',
    warning: 'Einträge bitte prüfen',
  },
};

export const calendar = { en, de };
