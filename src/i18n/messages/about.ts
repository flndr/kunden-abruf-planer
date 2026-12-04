/**
 * Messages of the "about" feature area (notes, limitations, privacy, disclaimer).
 * Define every string in `en` first; `de` must have the same shape (enforced by the type).
 * Text in `backticks` is rendered as inline code.
 */
const en = {
  title: 'About KAP',
  subtitle: 'How to use it, how it calculates – and the small print',
  usage: {
    title: 'How to use it',
    steps: [
      'Enter the hours left in your project budget – remote and on-site separately.',
      'Set the project period. Just updated your hours? Hit “Start today”.',
      'Set your hours per weekday, as in your contract.',
      'Add time off, on-site days and internal appointments – quickest straight in the calendar.',
      'Done! Bonus points for playing with the numbers until it works out for you and your employer.',
    ],
  },
  model: {
    title: 'How it calculates',
    points: [
      'KAP assumes you’d rather work remotely: your remote hours are used first, then the on-site hours. Once both are gone, the rest counts as internal time – you’re on the bench.',
      'Planned on-site days always come out of the on-site budget first.',
      'A “day” is your average working day (weekly hours ÷ 5). Time off, holidays and all day figures use it.',
      'Weekends and public holidays are days off – entries on those days have no effect.',
    ],
  },
  limits: {
    title: 'Limitations',
    points: [
      'Time off and on-site days are always whole days.',
      'Repeats are weekly only, and only for single days.',
      'Holidays per state come from the feiertagejs library. Municipal holidays such as Assumption Day (15 Aug) need the checkbox.',
      'No sync between devices or browsers – use export and import.',
    ],
  },
  privacy: {
    title: 'Privacy',
    points: [
      'No server, no account, no tracking, no cookie banner – there is simply nothing to track.',
      'Your data stays in this browser’s local storage, under keys starting with `kap:`. Nobody sees it but you and your browser.',
      'Opened the file from disk? Browsers share one storage for all local files, so every local copy of KAP sees the same data. Export now and then as a backup.',
      'Wherever you download KAP from (e.g. GitHub) keeps the usual access logs. KAP itself never phones home.',
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    points: [
      'No warranty. If your planning goes sideways because KAP got its sums wrong – sorry, not my problem. Double-check the numbers that matter.',
      'Any resemblance of terms to real companies or authorities is purely coincidental.',
    ],
  },
  feedback: {
    title: 'Feedback',
    text: 'Ideas, bugs or praise? Open an issue on GitHub – the code is there too.',
    link: 'github.com/flndr/kunden-abruf-planer',
    version: (v: string) => `Version ${v}`,
  },
};

const de: typeof en = {
  title: 'Über KAP',
  subtitle: 'So geht’s, so wird gerechnet – und das Kleingedruckte',
  usage: {
    title: 'So geht’s',
    steps: [
      'Trag die Reststunden deines Abrufs ein – Remote und Vor Ort getrennt.',
      'Setz den Abrufzeitraum. Stunden gerade aktualisiert? Dann „Ab heute“.',
      'Stell deine Wochenarbeitszeit laut Arbeitsvertrag ein – pro Wochentag.',
      'Trag Urlaub, Vor-Ort-Tage und interne Termine ein – am schnellsten direkt im Kalender.',
      'Tadaa! Bonuspunkte, wenn du mit den Werten rumspielst, bis es sich ausgeht und du UND dein Arbeitgeber happy seid.',
    ],
  },
  model: {
    title: 'So wird gerechnet',
    points: [
      'KAP geht davon aus, dass du am liebsten remote arbeitest: Erst gehen deine Remote-Stunden weg, dann die Vor-Ort-Stunden. Ist beides aufgebraucht, wird der Rest intern verbucht – du sitzt auf der Bank.',
      'Geplante Vor-Ort-Tage gehen immer zuerst vom Vor-Ort-Budget ab.',
      'Ein „Tag“ ist deine durchschnittliche Tagesarbeitszeit (Wochenstunden ÷ 5). Damit werden Urlaub, Feiertage und alle Tage-Angaben gerechnet.',
      'Wochenenden und Feiertage sind frei – Einträge an diesen Tagen haben keine Wirkung.',
    ],
  },
  limits: {
    title: 'Grenzen',
    points: [
      'Urlaub und Vor-Ort-Tage sind immer ganze Tage.',
      'Wiederholen geht nur wöchentlich – und nur bei einzelnen Tagen.',
      'Die Feiertage pro Bundesland kommen aus der Bibliothek feiertagejs. Kommunale Feiertage wie Mariä Himmelfahrt (15. August) musst du selbst anhaken.',
      'Keine Synchronisierung zwischen Geräten oder Browsern – dafür gibt’s Export und Import.',
    ],
  },
  privacy: {
    title: 'Datenschutz',
    points: [
      'Kein Server, kein Konto, kein Tracking-Gedöns, kein Cookie-Banner – es gibt schlicht nichts zu tracken.',
      'Deine Angaben liegen nur im Local Storage dieses Browsers, unter Schlüsseln, die mit `kap:` anfangen. Das sieht außer dir und deinem Browser niemand – du hast ja keinen Bock, jedes Mal alles neu einzugeben.',
      'Datei direkt von der Festplatte geöffnet? Dann teilen sich alle lokalen Dateien im Browser einen Speicher – jede lokale KAP-Kopie sieht dieselben Daten. Mach ab und zu einen Export als Sicherung.',
      'Wo du KAP herunterlädst (z. B. GitHub), entstehen die üblichen Zugriffs-Logs. KAP selbst funkt nirgendwohin.',
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    points: [
      'Ohne Gewähr. Läuft deine Planung schief, weil KAP sich verrechnet hat – not my problem! Selber schuld, wer dubiose Internet-Tools nutzt. Wichtige Zahlen also lieber nachrechnen.',
      'Begriffe, die man mit Firmen oder Behörden in Verbindung bringen könnte, sind reiner Zufall – alles frei erfunden.',
    ],
  },
  feedback: {
    title: 'Wünsche & Feedback',
    text: 'Du weißt, wie du mich erreichst. Oder ganz offiziell: Issue auf GitHub aufmachen – da liegt auch der Code.',
    link: 'github.com/flndr/kunden-abruf-planer',
    version: (v) => `Version ${v}`,
  },
};

export const about = { en, de };
