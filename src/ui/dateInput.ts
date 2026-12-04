import { isISODate, todayISO, yearOf } from '../engine/dates';
import type { ISODate } from '../engine/types';
import type { Lang } from '../store/prefs';

/**
 * Pure parse/format helpers for <DateField> (src/ui/DateField.tsx).
 *
 * Display: de "04.12.2026", en "04/12/2026" – day first in both languages (en-GB, like `fmt`).
 * Input accepts, in both languages:
 *   d.m.yyyy · d.m.yy (→ 20yy) · d.m. / d.m (year of the current value, else this year)
 *   separators "." "/" "-" and spaces, also mixed ("4. 12. 2026")
 *   ISO yyyy-mm-dd (also with "/" or "." – a 4-digit first group means year first)
 *   digits only: ddmmyyyy · ddmmyy · ddmm
 *   "heute" / "today"
 * Impossible dates (31.02., 29.02. in a non-leap year) and years outside 1900–2199 are rejected.
 */

const YEAR_MIN = 1900;
const YEAR_MAX = 2199;

const TODAY_WORDS = new Set(['heute', 'today']);

/** Two or three groups of digits split by . / - or whitespace (a trailing separator is fine). */
const SEPARATED = /^(\d{1,4})[./\-\s]+(\d{1,2})(?:[./\-\s]+(\d{1,4}))?[./\-\s]*$/;
const DIGITS = /^\d+$/;

export interface ParseOptions {
  /** Year for input without one ("4.12."): pass the year of the current value. Default: today's year. */
  refYear?: number;
  /** Today's date, for "heute"/"today" and the default year. Default: `todayISO()`. */
  today?: ISODate;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function make(y: number, m: number, d: number): ISODate | null {
  if (!(y >= YEAR_MIN && y <= YEAR_MAX)) return null;
  const iso = `${y}-${pad2(m)}-${pad2(d)}`;
  return isISODate(iso) ? iso : null;
}

const fullYear = (digits: string): number | null => (digits.length === 2 ? 2000 + +digits : digits.length === 4 ? +digits : null);

/** Parses what the user typed. Returns an ISO date, or null when it is not a (possible) date. */
export function parseDateInput(text: string, opts: ParseOptions = {}): ISODate | null {
  const s = text.trim();
  if (!s) return null;
  const today = opts.today ?? todayISO();
  if (TODAY_WORDS.has(s.toLowerCase())) return today;
  const refYear = opts.refYear ?? yearOf(today);

  if (DIGITS.test(s)) {
    // ddmm · ddmmyy · ddmmyyyy
    if (s.length !== 4 && s.length !== 6 && s.length !== 8) return null;
    const y = s.length === 4 ? refYear : fullYear(s.slice(4));
    return y === null ? null : make(y, +s.slice(2, 4), +s.slice(0, 2));
  }

  const g = SEPARATED.exec(s);
  if (!g) return null;
  const [, a, b, c] = g;
  if (a.length === 4) {
    // Year first (ISO): needs a day.
    return c !== undefined && c.length <= 2 ? make(+a, +b, +c) : null;
  }
  if (a.length > 2) return null;
  const y = c === undefined ? refYear : fullYear(c);
  return y === null ? null : make(y, +b, +a);
}

/** ISO → text in the app language: de "04.12.2026", en "04/12/2026". Anything else is returned unchanged. */
export function formatDateInput(iso: string, lang: Lang): string {
  if (!isISODate(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return lang === 'de' ? `${d}.${m}.${y}` : `${d}/${m}/${y}`;
}

/** Clamps an ISO date into [min, max] (either bound optional). */
export function clampDate(iso: ISODate, min?: ISODate, max?: ISODate): ISODate {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}

/**
 * ISO → local-midnight `Date` for react-day-picker, which works with local dates.
 * Never go through `toISOString()`/UTC here: east of UTC that shifts the day.
 */
export function isoToLocalDate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Local `Date` (from react-day-picker) → ISO, read from the local calendar fields. */
export function localDateToISO(date: Date): ISODate {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
