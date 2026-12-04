import { EPSILON, type ISODate, type PlanResult } from '../../engine';
import { useI18n, type I18n } from '../../i18n';
import { Icon } from '../../ui/Icon';
import type { Status } from '../../ui/layout';
import { Term } from '../../ui/Term';
import { forecastEquation, heroHours, shortfall, type Equation, type Health } from './derive';
import { plain, Rich } from './Rich';

export interface VerdictView {
  status: Status;
  /** Short status label for the pill. */
  label: string;
  title: string;
  /** Supporting sentence(s) as plain text (previews, aria). */
  body: string;
  /** The same text with glossary markup `[[termId|text]]` – render with <Rich>. */
  bodyMarkup: string;
  /** The one hero figure of the view: the balance in hours. */
  hero?: { value: string; caption: string };
  /** The line that makes the hero checkable (`a − b = hero`); see `forecastEquation`. */
  equation?: Equation;
}

/** Everything the verdict says, derived from the result (no JSX, so it is easy to scan). */
export function verdictView(result: PlanResult, health: Health, { m, fmt }: Pick<I18n, 'm' | 'fmt'>): VerdictView {
  const t = m.forecast;
  const v = t.verdict;
  const text = (markup: string) => ({ body: plain(markup), bodyMarkup: markup });
  if (health === 'invalid') {
    return { status: 'critical', label: t.status.invalid, title: v.invalidTitle, ...text(v.invalidBody) };
  }
  if (health === 'noWeek') {
    return { status: 'warning', label: t.status.noWeek, title: v.noWeekTitle, ...text(v.noWeekBody) };
  }

  const { figures, days } = result;
  // Dates without the year unless the period spans years (as in the run-out tile).
  const multiYear = days[0].date.slice(0, 4) !== days[days.length - 1].date.slice(0, 4);
  const day = (iso: ISODate) => (multiYear ? fmt.date(iso) : fmt.dateShort(iso));
  const end = day(days[days.length - 1].date);
  const hero = (caption: string) => ({ value: fmt.hoursSigned(heroHours(result)), caption });
  const equation = forecastEquation(result);

  switch (result.verdict) {
    case 'fits':
      return {
        status: 'good',
        label: t.status.fits,
        title: v.fitsTitle,
        ...text(v.fitsBody(end)),
        hero: hero(t.hero.fits),
        equation,
      };
    case 'leftover': {
      const b = figures.budgetBalance;
      return {
        status: 'warning',
        label: t.status.leftover,
        title: v.leftoverTitle(fmt.hours(b.hours)),
        ...text(v.leftoverBody(end, fmt.days(b.days))),
        hero: hero(t.hero.leftover),
        equation,
      };
    }
    case 'short': {
      const b = figures.benchBalance;
      const s = shortfall(result);
      const title =
        s.kind === 'from'
          ? (s.onsiteAfter ? v.shortFromOnsiteTitle : v.shortFromTitle)(day(s.date))
          : s.kind === 'start'
            ? s.onsiteAfter
              ? v.shortStartOnsiteTitle
              : v.shortStartTitle
            : v.shortPartialTitle;
      return {
        status: 'critical',
        label: t.status.short,
        title,
        ...text(v.shortBody(fmt.hours(b.hours), fmt.days(b.days), end)),
        hero: hero(t.hero.short),
        equation,
      };
    }
    case 'overbooked': {
      const o = figures.onsiteOverbooked;
      const bench = figures.benchBalance.hours;
      // Whole on-site days to drop (each ≈ one average day of on-site hours).
      const fewer = Math.max(1, Math.ceil(o.days - 1e-9));
      const markup = v.overbookedBody(fmt.hours(o.hours), fewer) + (bench > EPSILON ? ` ${v.overbookedAlsoShort(fmt.hours(bench))}` : '');
      return {
        status: 'critical',
        label: t.status.overbooked,
        title: v.overbookedTitle(fmt.hours(o.hours)),
        ...text(markup),
        hero: hero(t.hero.overbooked),
        equation,
      };
    }
  }
}

/** Headline, the equation behind the hero and a supporting sentence on the left; the hero balance on the right (below on mobile). */
export function Verdict({ view, howLabel }: { view: VerdictView; howLabel?: string }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
      <div className="min-w-0 max-w-2xl">
        <p className="text-xl font-semibold leading-snug tracking-tight text-ink text-balance sm:text-[22px]">{view.title}</p>
        {view.equation && view.hero && <EquationLine eq={view.equation} result={view.hero.value} />}
        <p className="mt-1.5 text-sm text-ink-2 text-pretty">
          <Rich text={view.bodyMarkup} />
        </p>
        {howLabel && (
          <a
            href="#breakdown"
            className="mt-2 inline-flex items-center gap-1 text-[13px] text-ink-3 underline-offset-2 hover:text-ink hover:underline"
          >
            <Icon name="help" size={14} />
            {howLabel}
          </a>
        )}
      </div>
      {view.hero && (
        <div className="shrink-0 sm:text-right">
          <p className="tabular whitespace-nowrap text-5xl font-semibold leading-none tracking-tighter text-ink">{view.hero.value}</p>
          <p className="mt-2 text-[13px] text-ink-3">{view.hero.caption}</p>
        </div>
      )}
    </div>
  );
}

/**
 * "880 h budget − 952 h client work = −72 h", plus where b comes from in small print.
 * `result` is the hero's own string, so both always read the same.
 */
function EquationLine({ eq, result }: { eq: Equation; result: string }) {
  const { m, fmt } = useI18n();
  const t = m.forecast.math;
  const labels: Record<Equation['kind'], [string, string]> = {
    budgetWork: [t.budget, t.clientWork],
    budgetBilled: [t.budget, t.billed],
    billedWork: [t.billed, t.clientWork],
    onsite: [t.onsiteBudget, t.onsitePlanned],
  };
  const [la, lb] = labels[eq.kind];
  const term = (h: number, label: string) => (
    <span className="whitespace-nowrap">
      <span className="tabular font-medium text-ink">{fmt.hours(h)}</span> <Rich text={label} />
    </span>
  );

  let detail = null;
  if (eq.work) {
    const { workdays, averageDay, internal } = eq.work;
    detail = (
      <>
        {t.clientWorkIs} = {t.workdays(fmt.num(workdays), workdays)} ×{' '}
        <Term id="averageDay">Ø {fmt.hours(averageDay)}</Term>
        {internal > EPSILON && <> − {t.internal(fmt.hours(internal))}</>}
      </>
    );
  } else if (eq.billed) {
    const parts = (['remote', 'onsite'] as const)
      .filter((cat) => eq.billed![cat] > EPSILON)
      .map((cat) => t.part(fmt.hours(eq.billed![cat]), m.common.category[cat]));
    if (parts.length) detail = <>{t.billedIs} = {parts.join(' + ')}</>;
  }

  return (
    <>
      <p className="mt-2 text-sm text-ink-2 text-pretty">
        <span className="sr-only">{t.label}: </span>
        {term(eq.a, la)} − {term(eq.b, lb)} = <span className="tabular whitespace-nowrap font-semibold text-ink">{result}</span>
      </p>
      {detail && <p className="mt-0.5 text-xs text-ink-3 text-pretty">{detail}</p>}
    </>
  );
}
