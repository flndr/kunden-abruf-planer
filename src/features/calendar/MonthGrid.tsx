import { Fragment, memo, useMemo } from 'react';
import type { ISODate, MonthSummary } from '../../engine';
import type { I18n } from '../../i18n';
import { categoryBg } from '../../ui/layout';
import { cx } from '../../ui/cx';
import { DayCell, type SelectionState } from './DayCell';
import { monthWeeks, type CalendarData } from './model';

export interface Selection {
  from: ISODate;
  to: ISODate;
}

interface MonthGridProps {
  /** `yyyy-MM-01` */
  month: ISODate;
  data: CalendarData;
  weekNumbers: boolean;
  selection: Selection | null;
  tabDate: ISODate | null;
  pulseDate: ISODate | null;
  today: ISODate;
  /** Bar width in px when hour labels fit, else 0. */
  labelBarWidth: number;
  maxMarkers: number;
  /** The first month carries the width probe for label fitting. */
  probeRef?: (el: HTMLElement | null) => void;
  i18n: I18n;
}

const selectionOf = (date: ISODate, sel: Selection | null): SelectionState => {
  if (!sel || date < sel.from || date > sel.to) return 'none';
  return date === sel.from || date === sel.to ? 'edge' : 'inside';
};

export const MonthGrid = memo(function MonthGrid(props: MonthGridProps) {
  const { month, data, weekNumbers, selection, tabDate, pulseDate, today, labelBarWidth, maxMarkers, probeRef, i18n } = props;
  const { m, fmt } = i18n;
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const summary = data.monthSummaries.get(month.slice(0, 7));
  const cols = weekNumbers ? 'grid-cols-[1.5rem_repeat(7,minmax(0,1fr))]' : 'grid-cols-7';

  return (
    <div role="group" aria-label={fmt.month(month)} data-month={month.slice(0, 7)} className="min-w-0">
      <MonthHeader month={month} summary={summary} i18n={i18n} />
      <div className={cx('grid gap-[3px] sm:gap-1', cols)}>
        {weekNumbers && <span aria-hidden className="text-center text-[10px] font-medium leading-5 text-ink-3">{m.calendar.weekShort}</span>}
        {m.common.weekdaysShort.map((wd, i) => (
          <span
            key={wd}
            ref={i === 0 ? probeRef : undefined}
            aria-hidden
            className={cx('text-center text-[11px] font-medium leading-5', i >= 5 ? 'text-ink-3' : 'text-ink-2')}
          >
            {wd}
          </span>
        ))}
        {weeks.map((w) => (
          <Fragment key={w.week}>
            {weekNumbers && (
              <span aria-hidden title={m.calendar.week(w.week)} className="flex items-center justify-center text-[10px] leading-none tabular text-ink-3">
                {w.week}
              </span>
            )}
            {w.days.map((date, i) =>
              date ? (
                <DayCell
                  key={date}
                  date={date}
                  day={data.days.get(date)}
                  holiday={data.holidays.get(date)}
                  today={date === today}
                  warn={data.issues.has(date)}
                  marked={data.marked.has(date)}
                  selection={selectionOf(date, selection)}
                  tabbable={date === tabDate}
                  pulse={date === pulseDate}
                  labelBarWidth={labelBarWidth}
                  maxMarkers={maxMarkers}
                  i18n={i18n}
                />
              ) : (
                <span key={`x${i}`} aria-hidden />
              ),
            )}
          </Fragment>
        ))}
      </div>
    </div>
  );
});

/* ---------- Month header: name, hours · workdays, mini split ---------- */

function MonthHeader({ month, summary, i18n }: { month: ISODate; summary: MonthSummary | undefined; i18n: I18n }) {
  const { m, fmt } = i18n;
  const parts = summary
    ? ([
        ['remote', summary.remote],
        ['onsite', summary.onsite],
        ['internal', summary.internal],
      ] as const).filter(([, h]) => h > 0.005)
    : [];
  const barLabel = summary
    ? [
        ...parts.map(([c, h]) => `${m.common.category[c]} ${fmt.hours(h)}`),
        ...(summary.vacationDays > 0 ? [m.calendar.daysOff(summary.vacationDays)] : []),
      ].join(' · ')
    : '';

  return (
    <div className="mb-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="truncate text-sm font-semibold text-ink">{fmt.month(month)}</h3>
        {summary && (
          <p className="shrink-0 text-xs text-ink-3 tabular">
            {fmt.hours(summary.hours)} · {m.common.unit.workdays(summary.workdays, fmt.num(summary.workdays))}
          </p>
        )}
      </div>
      <div
        role={barLabel ? 'img' : undefined}
        aria-label={barLabel || undefined}
        aria-hidden={barLabel ? undefined : true}
        title={barLabel || undefined}
        className="mt-1.5 flex h-2 gap-[2px]"
      >
        {parts.length ? (
          parts.map(([c, h]) => <span key={c} style={{ flexGrow: h, flexBasis: 0 }} className={cx('min-w-1 rounded-full', categoryBg[c])} />)
        ) : (
          <span className="flex-1 rounded-full bg-surface-2" />
        )}
      </div>
    </div>
  );
}
