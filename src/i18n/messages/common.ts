import type { EntryType, Region } from '../../engine';

/**
 * Shared vocabulary. Owner decision: no abbreviations (RZ/SZ/ISO) any more.
 * remote = client work from home, onsite = client work at the client's office (owner),
 * internal = agency-internal time (meetings, bench), vacation = time off.
 */
const en = {
  appName: 'KAP',
  appTagline: 'Project budget planner',
  category: {
    remote: 'Remote',
    onsite: 'On-site',
    internal: 'Internal',
    vacation: 'Time off',
  },
  categoryHint: {
    remote: 'Client work from home',
    onsite: 'Client work at the client’s office',
    internal: 'Agency-internal time',
    vacation: 'Vacation or day off',
  },
  entryType: {
    vacation: 'Time off',
    onsite: 'On-site',
    internal: 'Internal',
  } satisfies Record<EntryType, string>,
  holiday: 'Public holiday',
  weekend: 'Weekend',
  outsidePeriod: 'Outside the project',
  today: 'Today',
  /** Unit suffixes */
  unit: {
    h: 'h',
    hoursLong: (n: string) => `${n} hours`,
    days: (n: string) => `${n} days`,
    daysApprox: (n: string) => `≈ ${n} days`,
    day: (n: string) => `${n} day`,
    /** `shown` = the locale-formatted n (half working days make it fractional, e.g. "9.5"). */
    workdays: (n: number, shown: string = String(n)) => (n === 1 ? '1 workday' : `${shown} workdays`),
    perWeek: 'per week',
    perDay: 'per day',
  },
  weekdaysShort: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  weekdaysLong: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  region: {
    BW: 'Baden-Württemberg',
    BY: 'Bavaria',
    AUGSBURG: 'Bavaria – Augsburg',
    BE: 'Berlin',
    BB: 'Brandenburg',
    HB: 'Bremen',
    HH: 'Hamburg',
    HE: 'Hesse',
    MV: 'Mecklenburg-Western Pomerania',
    NI: 'Lower Saxony',
    NW: 'North Rhine-Westphalia',
    RP: 'Rhineland-Palatinate',
    SL: 'Saarland',
    SN: 'Saxony',
    ST: 'Saxony-Anhalt',
    SH: 'Schleswig-Holstein',
    TH: 'Thuringia',
    BUND: 'Germany (nationwide holidays only)',
  } satisfies Record<Region, string>,
  action: {
    add: 'Add',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    close: 'Close',
    done: 'Done',
    reset: 'Reset',
    more: 'More',
  },
  header: {
    language: 'Language',
    theme: 'Theme',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    menu: 'Menu',
    sourceCode: 'Source code on GitHub',
    period: 'Project period',
  },
  /**
   * Glossary for <Term id="…"> (src/ui/Term.tsx): one short title + 1–2 plain sentences.
   * Keep bodies self-contained – they open as a small popover anywhere in the app.
   */
  glossary: {
    abruf: {
      title: 'Project budget',
      body: 'The hours your client has booked you for in this project, split into remote and on-site. KAP works out how long they last.',
    },
    hoursLeft: {
      title: 'Hours left',
      body: 'What is left of the budget on the first day of the plan – take it from your timesheet. Not the original total of the contract.',
    },
    remote: {
      title: 'Remote',
      body: 'Client work from home. Every working day counts as remote unless you plan something else – remote hours are used first.',
    },
    onsite: {
      title: 'On-site',
      body: 'Client work at the client’s office. Planned on-site days come out of the on-site hours; once the remote hours are gone, normal days use them too.',
    },
    internal: {
      title: 'Internal',
      body: 'Agency time that is not billed to the client – meetings, training, offsites. Plan it for a whole day or a few hours.',
    },
    bench: {
      title: 'On the bench',
      body: 'Working time for which no budget is left. It counts as internal time – unless the client extends the budget.',
    },
    vacation: {
      title: 'Time off',
      body: 'Vacation and other days off. They need no budget and are not working time.',
    },
    holiday: {
      title: 'Public holiday',
      body: 'Depends on the state you pick. A public holiday counts as a day off unless you untick it.',
    },
    averageDay: {
      title: 'Average day',
      body: 'Your weekly hours divided by 5. KAP uses it to turn hours into days and to count days off and the time you are due to work – just like the original KAP.',
    },
    order: {
      title: 'Order of use',
      body: 'Remote hours are used first, then on-site hours. When both are gone, the remaining working time is internal – you are on the bench. Planned on-site days always take on-site hours first.',
    },
  },
  /** aria-label of a <Term> without visible text. */
  explain: (term: string) => `Explain: ${term}`,
  example: {
    title: 'You are looking at example data.',
    body: 'Enter your own project period, budget and working hours on the left – everything updates instantly.',
    dismiss: 'Got it',
  },
  /** <DateField> (src/ui/DateField.tsx): text input + calendar popover. */
  dateField: {
    placeholder: 'DD/MM/YYYY',
    openCalendar: 'Open calendar',
    calendar: 'Choose a date',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    today: 'Today',
    invalid: 'Not a valid date – use DD/MM/YYYY.',
  },
};

export type CommonMessages = typeof en;

const de: CommonMessages = {
  appName: 'KAP',
  appTagline: 'Kunden-Abruf-Planer',
  category: {
    remote: 'Remote',
    onsite: 'Vor Ort',
    internal: 'Intern',
    vacation: 'Urlaub',
  },
  categoryHint: {
    remote: 'Kundenarbeit im Homeoffice',
    onsite: 'Kundenarbeit beim Kunden vor Ort',
    internal: 'Interne Zeit in der Agentur',
    vacation: 'Urlaub oder freier Tag',
  },
  entryType: {
    vacation: 'Urlaub',
    onsite: 'Vor Ort',
    internal: 'Intern',
  },
  holiday: 'Feiertag',
  weekend: 'Wochenende',
  outsidePeriod: 'Außerhalb des Abrufs',
  today: 'Heute',
  unit: {
    h: 'h',
    hoursLong: (n) => `${n} Stunden`,
    days: (n) => `${n} Tage`,
    daysApprox: (n) => `≈ ${n} Tage`,
    day: (n) => `${n} Tag`,
    workdays: (n, shown = String(n)) => (n === 1 ? '1 Arbeitstag' : `${shown} Arbeitstage`),
    perWeek: 'pro Woche',
    perDay: 'pro Tag',
  },
  weekdaysShort: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  weekdaysLong: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  region: {
    BW: 'Baden-Württemberg',
    BY: 'Bayern',
    AUGSBURG: 'Bayern – Augsburg',
    BE: 'Berlin',
    BB: 'Brandenburg',
    HB: 'Bremen',
    HH: 'Hamburg',
    HE: 'Hessen',
    MV: 'Mecklenburg-Vorpommern',
    NI: 'Niedersachsen',
    NW: 'Nordrhein-Westfalen',
    RP: 'Rheinland-Pfalz',
    SL: 'Saarland',
    SN: 'Sachsen',
    ST: 'Sachsen-Anhalt',
    SH: 'Schleswig-Holstein',
    TH: 'Thüringen',
    BUND: 'Deutschland (nur bundesweite Feiertage)',
  },
  action: {
    add: 'Hinzufügen',
    save: 'Speichern',
    cancel: 'Abbrechen',
    delete: 'Löschen',
    edit: 'Bearbeiten',
    close: 'Schließen',
    done: 'Fertig',
    reset: 'Zurücksetzen',
    more: 'Mehr',
  },
  header: {
    language: 'Sprache',
    theme: 'Darstellung',
    themeSystem: 'System',
    themeLight: 'Hell',
    themeDark: 'Dunkel',
    menu: 'Menü',
    sourceCode: 'Quellcode auf GitHub',
    period: 'Abrufzeitraum',
  },
  glossary: {
    abruf: {
      title: 'Abruf',
      body: 'Die Stunden, die der Kunde für dich in diesem Projekt abgerufen hat – getrennt nach Remote und Vor Ort. KAP rechnet aus, wie lange sie reichen.',
    },
    hoursLeft: {
      title: 'Reststunden',
      body: 'Was vom Abruf am ersten Tag der Planung noch übrig ist – laut deiner Zeiterfassung. Nicht die ursprüngliche Gesamtsumme.',
    },
    remote: {
      title: 'Remote',
      body: 'Kundenarbeit im Homeoffice. Jeder Arbeitstag zählt als Remote, wenn du nichts anderes planst – Remote-Stunden werden zuerst verbraucht.',
    },
    onsite: {
      title: 'Vor Ort',
      body: 'Kundenarbeit beim Kunden vor Ort. Geplante Vor-Ort-Tage gehen von den Vor-Ort-Stunden ab; sind die Remote-Stunden weg, auch normale Tage.',
    },
    internal: {
      title: 'Intern',
      body: 'Agenturzeit, die nicht beim Kunden abgerechnet wird – Meetings, Schulungen, Offsites. Ganztägig oder für ein paar Stunden.',
    },
    bench: {
      title: 'Auf der Bank',
      body: 'Arbeitszeit, für die kein Abruf mehr übrig ist. Sie zählt als interne Zeit – außer der Kunde stockt den Abruf auf.',
    },
    vacation: {
      title: 'Urlaub',
      body: 'Urlaub und andere freie Tage. Sie brauchen keinen Abruf und sind keine Arbeitszeit.',
    },
    holiday: {
      title: 'Feiertag',
      body: 'Hängt vom gewählten Bundesland ab. Ein Feiertag ist frei, außer du nimmst den Haken raus.',
    },
    averageDay: {
      title: 'Durchschnittstag',
      body: 'Deine Wochenstunden geteilt durch 5. Damit rechnet KAP Stunden in Tage um und zählt freie Tage und deine Soll-Arbeitszeit – wie das ursprüngliche KAP.',
    },
    order: {
      title: 'Reihenfolge',
      body: 'Zuerst werden die Remote-Stunden verbraucht, dann die Vor-Ort-Stunden. Sind beide weg, ist die restliche Arbeitszeit intern – du bist auf der Bank. Geplante Vor-Ort-Tage nehmen immer zuerst Vor-Ort-Stunden.',
    },
  },
  explain: (term) => `Erklärung: ${term}`,
  example: {
    title: 'Du siehst Beispieldaten.',
    body: 'Trag links deinen Abrufzeitraum, dein Budget und deine Arbeitszeiten ein – alles aktualisiert sich sofort.',
    dismiss: 'Verstanden',
  },
  dateField: {
    placeholder: 'TT.MM.JJJJ',
    openCalendar: 'Kalender öffnen',
    calendar: 'Datum wählen',
    prevMonth: 'Vorheriger Monat',
    nextMonth: 'Nächster Monat',
    today: 'Heute',
    invalid: 'Kein gültiges Datum – bitte als TT.MM.JJJJ eingeben.',
  },
};

export const common = { en, de };
