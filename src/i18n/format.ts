import { toUTC, type ISODate } from '../engine';
import type { Lang } from '../store/prefs';

/** Values below this are shown as 0 (avoids "-0" and float residue). */
const ZERO = 0.005;

export interface Format {
  /** 1234.5 → "1,234.5" / "1.234,5" (0–2 decimals) */
  num: (n: number, maxDigits?: number) => string;
  /** Hours: "580 h", "7.75 h" (narrow gap, see UNIT_GAP) */
  hours: (n: number) => string;
  /** Hours with explicit sign: "+12 h", "−8 h" */
  hoursSigned: (n: number) => string;
  /** Days, 1 decimal: "72.5" (no unit) */
  days: (n: number) => string;
  /** Percent: "34 %" / "34 %" */
  percent: (n: number) => string;
  /** Dates (time-zone safe, ISO in). */
  date: (iso: ISODate) => string; // 03.12.2026 / Dec 3, 2026
  dateShort: (iso: ISODate) => string; // 3.12. / Dec 3
  dateLong: (iso: ISODate) => string; // Donnerstag, 3. Dezember 2026
  dateWeekday: (iso: ISODate) => string; // Do., 3. Dez. / Thu, Dec 3
  month: (iso: ISODate) => string; // Dezember 2026
  monthName: (iso: ISODate) => string; // Dezember
  monthShort: (iso: ISODate) => string; // Dez.
  range: (start: ISODate, end: ISODate) => string; // 1. Mai – 31. Okt. 2022
}

/**
 * Narrow no-break space between a value and its unit ("58 h", "7,3 Tage", "34 %"). Its width is
 * set in CSS (index.css, "KAP Unit Gap"): ≈ 0.2em, so units sit close to their value even in the
 * monospace face (owner's choice "E1"). Use it for every value + unit, also in messages.
 */
export const UNIT_GAP = '\u202F';

const clean = (n: number) => (Math.abs(n) < ZERO || !Number.isFinite(n) ? 0 : n);

export function makeFormat(lang: Lang): Format {
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const nf = new Map<number, Intl.NumberFormat>();
  const numFmt = (digits: number) => {
    let f = nf.get(digits);
    if (!f) {
      f = new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
      nf.set(digits, f);
    }
    return f;
  };
  const dtf = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' });
  const fDate = dtf({ day: '2-digit', month: '2-digit', year: 'numeric' });
  const fDateMed = dtf({ day: 'numeric', month: 'short', year: 'numeric' });
  const fShort = dtf({ day: 'numeric', month: 'short' });
  const fLong = dtf({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fWeekday = dtf({ weekday: 'short', day: 'numeric', month: 'short' });
  const fMonth = dtf({ month: 'long', year: 'numeric' });
  const fMonthName = dtf({ month: 'long' });
  const fMonthShort = dtf({ month: 'short' });
  const d = (iso: ISODate) => new Date(toUTC(iso));
  const num = (n: number, maxDigits = 2) => numFmt(maxDigits).format(clean(n));

  return {
    num,
    hours: (n) => `${num(n)}${UNIT_GAP}h`,
    hoursSigned: (n) => {
      const v = clean(n);
      return `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v))}${UNIT_GAP}h`;
    },
    days: (n) => num(n, 1),
    percent: (n) => `${num(n, 0)}${UNIT_GAP}%`,
    date: (iso) => (lang === 'de' ? fDate.format(d(iso)) : fDateMed.format(d(iso))),
    dateShort: (iso) => fShort.format(d(iso)),
    dateLong: (iso) => fLong.format(d(iso)),
    dateWeekday: (iso) => fWeekday.format(d(iso)),
    month: (iso) => fMonth.format(d(iso.length === 7 ? `${iso}-01` : iso)),
    monthName: (iso) => fMonthName.format(d(iso.length === 7 ? `${iso}-01` : iso)),
    monthShort: (iso) => fMonthShort.format(d(iso.length === 7 ? `${iso}-01` : iso)),
    range: (start, end) => `${fShort.format(d(start))} – ${fDateMed.format(d(end))}`,
  };
}
