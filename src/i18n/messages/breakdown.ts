/**
 * Messages of the "breakdown" feature area – the two legacy arithmetic panels
 * ("Abruf" and "Reststunden", docs/ANALYSIS.md §9.1) plus the rules in plain words.
 */
const en = {
  title: 'How the forecast is calculated',
  rules: {
    order: 'Remote hours are used first, then on-site hours. Planned on-site days are always reserved first.',
    bench: 'Once the whole budget is used up, the remaining working time counts as internal – you’re on the bench.',
    days: (avg: string) =>
      `“Days” are based on your average day (weekly hours ÷ 5 = ${avg}). The total time counts every calendar day, weekends included.`,
  },
  colItem: 'Item',
  colOperator: 'Operation',
  colHours: 'Hours',
  colDays: '≈ Days',
  minus: 'minus',
  equals: 'equals',

  budget: {
    title: 'Budget',
    total: 'Project budget',
    plannedOnsite: 'Planned on-site days',
    rest: 'Left for remote and on-site',
    remote: 'Remote',
    onsiteAuto: 'On-site, once remote is used up',
    balance: 'Left over at the end',
    balanceOver: 'Over-booked',
  },

  work: {
    title: 'Working time',
    total: 'Total time until the project ends',
    weekendsHolidays: 'Weekends & public holidays',
    weekendsHolidaysHalf: 'Weekends, public holidays & half days',
    vacation: 'Time off',
    toWork: 'Time to work',
    billed: 'Billed to the budget',
    internalPlanned: 'Planned internal time',
    balance: 'Balance',
    balanceBench: 'Not covered – on the bench',
  },
};

export type BreakdownMessages = typeof en;

const de: BreakdownMessages = {
  title: 'So wird gerechnet',
  rules: {
    order: 'Zuerst werden die Remote-Stunden verbraucht, danach die Vor-Ort-Stunden. Geplante Vor-Ort-Tage sind immer vorab reserviert.',
    bench: 'Ist der Abruf aufgebraucht, zählt die restliche Arbeitszeit als intern – du bist auf der Bank.',
    days: (avg) =>
      `„Tage“ beziehen sich auf deinen Durchschnittstag (Wochenstunden ÷ 5 = ${avg}). Die Gesamtzeit zählt alle Kalendertage, auch Wochenenden.`,
  },
  colItem: 'Posten',
  colOperator: 'Rechenzeichen',
  colHours: 'Stunden',
  colDays: '≈ Tage',
  minus: 'minus',
  equals: 'gleich',

  budget: {
    title: 'Abruf',
    total: 'Abruf gesamt',
    plannedOnsite: 'Geplante Vor-Ort-Tage',
    rest: 'Rest für Remote und Vor Ort',
    remote: 'Remote',
    onsiteAuto: 'Vor Ort, wenn Remote aufgebraucht ist',
    balance: 'Übrig am Ende',
    balanceOver: 'Überbucht',
  },

  work: {
    title: 'Arbeitszeit',
    total: 'Gesamtzeit bis zum Abrufende',
    weekendsHolidays: 'Wochenenden & Feiertage',
    weekendsHolidaysHalf: 'Wochenenden, Feiertage & halbe Tage',
    vacation: 'Urlaub',
    toWork: 'Zeit zu arbeiten',
    billed: 'Vom Abruf abgerufen',
    internalPlanned: 'Geplante interne Zeit',
    balance: 'Saldo',
    balanceBench: 'Nicht gedeckt – auf der Bank',
  },
};

export const breakdown = { en, de };
