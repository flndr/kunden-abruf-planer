import type { ReactNode } from 'react';
import { EPSILON, type PlanResult } from '../../engine';
import { useI18n } from '../../i18n';
import { useUi } from '../../store/ui';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { Swatch, statusIcon, type Status } from '../../ui/layout';
import { Term } from '../../ui/Term';
import { budgetOf } from './derive';
import { Rich } from './Rich';

/** Locale number with exactly one decimal ("1.5" / "1,5", "2.0") – legacy `toFixed(1)`. */
const fixed1 = (lang: string, n: number) =>
  new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);

/* ---------- Tile shell (stat tile contract: label · value · caption; status = icon + wording) ---------- */

/**
 * Status tiles get a tinted surface with a fine edge, the value in the status ink and a filled
 * status chip (owner's choice "A – Ampel, getönt"); neutral tiles stay plain. Status hues are
 * kept clear of the hour-type colours, and every status also has an icon and wording.
 */
const tileTone: Record<Status, string> = {
  good: 'border-good-line bg-good-bg',
  warning: 'border-warning-line bg-warning-bg',
  critical: 'border-critical-line bg-critical-bg',
  neutral: 'border-transparent bg-surface-2',
};
const chipTone: Record<Status, string> = {
  good: 'bg-good text-good-bg',
  warning: 'bg-warning text-warning-bg',
  critical: 'bg-critical text-critical-bg',
  neutral: 'bg-surface-3 text-ink-2',
};

function Tile({ label, status, children, caption }: { label: ReactNode; status?: Status; children: ReactNode; caption?: ReactNode }) {
  const tone = status ?? 'neutral';
  return (
    <div data-status={tone} className={cx('group/tile @container flex min-w-0 flex-col rounded-xl border p-3 sm:p-3.5', tileTone[tone])}>
      <div className="flex min-h-6 items-start justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-2">{label}</p>
        {status && (
          <span className={cx('-mr-0.5 -mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full', chipTone[status])}>
            <Icon name={statusIcon[status]} size={14} strokeWidth={2.2} />
          </span>
        )}
      </div>
      <div className="mt-1">{children}</div>
      {caption && <p className="mt-auto pt-1.5 text-xs text-ink-3 text-pretty">{caption}</p>}
    </div>
  );
}

/** Big value (mono, as all values) in the tile's status ink, with an optional qualifier that names the state. */
function Value({ main, suffix }: { main: string; suffix?: string }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5 hyphens-auto">
      <span
        className={cx(
          'tabular text-lg font-semibold leading-tight tracking-tight text-ink sm:text-[22px]',
          'group-data-[status=good]/tile:text-good group-data-[status=warning]/tile:text-warning group-data-[status=critical]/tile:text-critical',
        )}
      >
        {main}
      </span>
      {suffix && <span className="text-[13px] text-ink-2">{suffix}</span>}
    </p>
  );
}

/* ---------- The four tiles ---------- */

export function Tiles({ result, className }: { result: PlanResult; className?: string }) {
  return (
    <div className={cx('grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4', className)}>
      <UsageTile result={result} />
      <BenchTile result={result} />
      <OnsiteTile result={result} />
      <RunOutTile result={result} />
    </div>
  );
}

/** Legacy tile 1 – "Abruf komplett ausgeschöpft" / "N Stunden übrig" (+ over-booking, legacy bug #3). */
function UsageTile({ result }: { result: PlanResult }) {
  const { m, fmt } = useI18n();
  const t = m.forecast.tiles;
  const b = result.figures.budgetBalance;
  const label = <Term id="abruf">{t.usageLabel}</Term>;
  if (result.figures.budgetTotal.hours <= EPSILON) {
    return (
      <Tile label={label} status="neutral" caption={t.usageNoneCaption}>
        <Value main={t.usageNone} />
      </Tile>
    );
  }
  if (Math.abs(b.hours) < EPSILON) {
    return (
      <Tile label={label} status="good" caption={t.usageFullCaption}>
        <Value main={t.usageFull} />
      </Tile>
    );
  }
  const over = b.hours < 0;
  return (
    <Tile
      label={label}
      status={over ? 'critical' : 'warning'}
      caption={over ? t.usageOverCaption(fmt.days(-b.days)) : t.usageLeftCaption(fmt.days(b.days))}
    >
      <Value main={fmt.hours(Math.abs(b.hours))} suffix={over ? t.usageOver : t.usageLeft} />
    </Tile>
  );
}

/** Legacy tile 2 – "N Rest-Tage nach Abruf – N Stunden auf der Bank" / "Gesamt-Zeit ausgeschöpft". */
function BenchTile({ result }: { result: PlanResult }) {
  const { m, fmt } = useI18n();
  const t = m.forecast.tiles;
  const b = result.figures.benchBalance;
  const label = <Term id="bench">{t.benchLabel}</Term>;
  if (b.hours > EPSILON) {
    return (
      <Tile
        label={label}
        status={result.verdict === 'short' ? 'critical' : 'warning'}
        caption={t.benchCaption(fmt.hours(Math.round(b.hours)))}
      >
        <Value main={t.benchDays(Math.round(b.days))} suffix={t.benchOn} />
      </Tile>
    );
  }
  return (
    <Tile label={label} status="good" caption={t.benchCoveredCaption}>
      <Value main={t.benchCovered} />
    </Tile>
  );
}

/** Legacy tile 3 – "X Tage VorOrt/Woche (N %)". Neutral: it describes, it doesn't judge. */
function OnsiteTile({ result }: { result: PlanResult }) {
  const { m, fmt, lang } = useI18n();
  const t = m.forecast.tiles;
  const ow = result.onsitePerWeek;
  const label = (
    <>
      <Swatch category="onsite" />
      <Term id="onsite">{t.onsiteLabel}</Term>
    </>
  );
  if (!ow) {
    return (
      <Tile label={label} caption={t.onsiteNone}>
        <Value main="—" />
      </Tile>
    );
  }
  return (
    <Tile label={label} caption={<Rich text={t.onsiteCaption(fmt.percent(Math.round(ow.percent)))} />}>
      <Value main={t.onsiteDays(fixed1(lang, ow.days))} suffix={t.onsitePerWeek} />
    </Tile>
  );
}

/** Run-out dates per category; each date jumps to the calendar. */
function RunOutTile({ result }: { result: PlanResult }) {
  const { m, fmt } = useI18n();
  const t = m.forecast.tiles;
  const focusOn = useUi((s) => s.focusOn);
  const budget = budgetOf(result);
  const last = result.days[result.days.length - 1];
  const multiYear = result.days[0].date.slice(0, 4) !== last.date.slice(0, 4);

  const rows = (['remote', 'onsite'] as const).map((cat) => {
    const name = m.common.category[cat];
    const date = result.runOut[cat];
    const left = cat === 'remote' ? last.remoteLeft : last.onsiteLeft;
    let value: ReactNode;
    if (date) {
      value = (
        <button
          type="button"
          onClick={() => focusOn(date)}
          aria-label={t.lastsUntil(name, fmt.date(date))}
          title={fmt.dateLong(date)}
          className="tabular -mx-1 rounded-md px-1 text-left text-[15px] font-semibold text-ink underline decoration-line-strong decoration-dotted underline-offset-4 hover:bg-surface-3 hover:decoration-ink"
        >
          {multiYear ? fmt.date(date) : fmt.dateShort(date)}
        </button>
      );
    } else if (budget[cat] <= EPSILON) {
      value = <span className="text-[13px] text-ink-3">{t.noBudget}</span>;
    } else {
      value = <span className="text-[13px] text-ink-2">{t.beyondEnd}</span>;
    }
    return { cat, name, value, left: !date && left > EPSILON ? left : 0 };
  });

  const leftovers = rows.filter((r) => r.left > 0).map((r) => t.leftPart(fmt.hours(r.left), r.name));
  const anyDate = rows.some((r) => result.runOut[r.cat]);
  const caption = leftovers.length ? t.leftAtEnd(leftovers.join(', ')) : anyDate ? t.clickHint : undefined;

  return (
    <Tile label={t.runOutLabel} caption={caption}>
      <ul className="flex flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.cat} className="flex flex-col @min-[12.5rem]:flex-row @min-[12.5rem]:items-baseline @min-[12.5rem]:justify-between @min-[12.5rem]:gap-2">
            <span className="flex items-center gap-1.5 text-[13px] text-ink-2">
              <Swatch category={r.cat} />
              {r.cat === 'remote' ? <Term id="remote">{r.name}</Term> : r.name}
            </span>
            <span className="min-w-0">{r.value}</span>
          </li>
        ))}
      </ul>
    </Tile>
  );
}
