import { memo, useEffect, useRef, type ReactNode } from 'react';
import type { DayResult, ISODate } from '../../engine';
import type { I18n } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { categoryBg } from '../../ui/layout';
import { cx } from '../../ui/cx';
import { dayAriaLabel, isOffDay, labelWidth, segmentsOf, type HolidayMark } from './model';

export type SelectionState = 'none' | 'inside' | 'edge';

export interface DayCellProps {
  date: ISODate;
  /** Engine result – only for days inside the project period. */
  day: DayResult | undefined;
  holiday: HolidayMark | undefined;
  today: boolean;
  warn: boolean;
  marked: boolean;
  selection: SelectionState;
  /** Roving tab stop of the calendar. */
  tabbable: boolean;
  pulse: boolean;
  /** Bar width in px when hour labels may be shown inside the segments, else 0. */
  labelBarWidth: number;
  /** Max number of corner markers that fit. */
  maxMarkers: number;
  i18n: I18n;
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One calendar day: number, corner markers and the segmented hour bar. */
export const DayCell = memo(function DayCell(props: DayCellProps) {
  const { date, day, holiday, today, warn, marked, selection, tabbable, pulse, labelBarWidth, maxMarkers, i18n } = props;
  const ref = useRef<HTMLElement | null>(null);
  const setRef = (el: HTMLElement | null) => {
    ref.current = el;
  };
  const interactive = day !== undefined;
  const off = isOffDay(day, date, holiday);

  useEffect(() => {
    if (!pulse || reducedMotion()) return;
    const a = ref.current?.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 520, delay: 250, iterations: 2, easing: 'ease-in-out' });
    return () => a?.cancel();
  }, [pulse]);

  const ring = pulse
    ? 'ring-2 ring-focus'
    : selection === 'edge'
      ? 'ring-2 ring-inset ring-ink'
      : today
        ? 'ring-[1.5px] ring-inset ring-ink'
        : '';

  const workday = day && day.kind !== 'weekend' && day.kind !== 'holiday';
  const bg =
    selection !== 'none'
      ? 'bg-ink/10'
      : !interactive
        ? ''
        : workday
          ? 'bg-surface-2 hover:bg-surface-3'
          : 'hover:bg-surface-2';
  const className = cx(
    'relative flex h-10 min-w-0 flex-col justify-between rounded-md px-1 pb-1 pt-0.5 text-left sm:h-12',
    interactive ? 'cursor-pointer' : 'cursor-default opacity-45',
    bg,
    ring,
    (pulse || selection === 'edge') && 'z-10',
    'focus-visible:z-10',
  );

  const content = (
    <>
      <span className="flex items-start justify-between gap-0.5">
        <span
          className={cx(
            'tabular text-[11px] leading-4 sm:text-xs',
            today ? 'font-semibold text-ink' : off ? 'text-ink-3' : 'font-medium text-ink-2',
            off && 'line-through decoration-ink-3/70',
          )}
        >
          {+date.slice(8)}
        </span>
        <Markers day={day} holiday={holiday} warn={warn} marked={marked} max={maxMarkers} />
      </span>
      {day && <DayBar day={day} labelBarWidth={labelBarWidth} i18n={i18n} />}
    </>
  );

  const label = dayAriaLabel(date, day, holiday, { today, marked, warn }, i18n);

  if (!interactive) {
    return (
      <div ref={setRef} data-date={date} className={className} role="img" aria-label={label}>
        {content}
      </div>
    );
  }
  return (
    <button
      ref={setRef}
      type="button"
      data-date={date}
      data-in=""
      tabIndex={tabbable ? 0 : -1}
      aria-label={label}
      className={className}
    >
      {content}
    </button>
  );
});

/* ---------- Bar ---------- */

function DayBar({ day, labelBarWidth, i18n }: { day: DayResult; labelBarWidth: number; i18n: I18n }) {
  const tall = labelBarWidth > 0;
  const h = tall ? 'h-3.5' : 'h-1.5';
  // A half working day (24.12./31.12.) gets a half-length bar – the day itself shows it is short.
  const half = day.halfDay !== undefined && !day.halfDay.excluded;
  const w = half ? 'w-1/2' : 'w-full';
  if (day.kind === 'vacation') return <span aria-hidden className={cx('block rounded-[3px] hatch-vacation', w, h)} />;
  if (day.kind !== 'work' && day.kind !== 'internalAllDay') return null;
  const segs = segmentsOf(day);
  if (!segs.length) return null;
  const total = segs.reduce((a, s) => a + s.hours, 0);
  const avail = (half ? labelBarWidth / 2 : labelBarWidth) - 2 * (segs.length - 1);
  return (
    <span aria-hidden className={cx('flex gap-[2px]', w, h)}>
      {segs.map((s) => {
        const text = tall ? i18n.fmt.num(s.hours) : '';
        const fits = tall && labelWidth(text) <= (avail * s.hours) / total;
        return (
          <span
            key={s.category}
            style={{ flexGrow: s.hours, flexBasis: 0 }}
            className={cx(
              'flex min-w-[3px] items-center justify-center rounded-[3px] text-[10px] font-semibold leading-none tabular text-[#0b0b0b]',
              categoryBg[s.category],
            )}
          >
            {fits ? text : null}
          </span>
        );
      })}
    </span>
  );
}

/* ---------- Corner markers ---------- */

/** Run-out flag in the category colour (a mark, not text). */
export function RunOutFlag({ category, className }: { category: 'remote' | 'onsite'; className?: string }) {
  return (
    <svg aria-hidden width="9" height="11" viewBox="0 0 9 11" className={cx('shrink-0', className)}>
      <rect x="0" y="0" width="1.6" height="11" rx="0.8" className="fill-ink-2" />
      <path d="M1.6 0.4H8.4L6.6 3L8.4 5.6H1.6Z" className={category === 'remote' ? 'fill-remote' : 'fill-onsite'} />
    </svg>
  );
}

/** Small diamond for public holidays (hollow when the holiday is not counted). */
export function HolidayMarker({ excluded, className }: { excluded?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('inline-block size-[6px] shrink-0 rotate-45 rounded-[1px]', excluded ? 'border border-ink-3' : 'bg-ink-3', className)}
    />
  );
}

/** "½" for a counting half working day (24.12./31.12., owner rule). */
export function HalfDayMarker({ className }: { className?: string }) {
  return <span aria-hidden className={cx('tabular shrink-0 text-[9px] font-semibold leading-none text-ink-3', className)}>½</span>;
}

export function NoteDot({ className }: { className?: string }) {
  return <span aria-hidden className={cx('inline-block size-1 shrink-0 rounded-full bg-ink-3', className)} />;
}

function Markers({ day, holiday, warn, marked, max }: { day?: DayResult; holiday?: HolidayMark; warn: boolean; marked: boolean; max: number }) {
  const items: ReactNode[] = [];
  if (day?.remoteRunsOut) items.push(<RunOutFlag key="r" category="remote" />);
  if (day?.onsiteRunsOut) items.push(<RunOutFlag key="o" category="onsite" />);
  if (warn) items.push(<Icon key="w" name="alert" size={11} strokeWidth={2.4} className="shrink-0 text-warning" />);
  if (holiday) items.push(<HolidayMarker key="h" excluded={holiday.excluded} />);
  if (day?.halfDay && !day.halfDay.excluded) items.push(<HalfDayMarker key="half" />);
  if (marked) items.push(<NoteDot key="n" />);
  if (!items.length) return null;
  return <span className="mt-[3px] flex items-center gap-[3px]">{items.slice(0, max)}</span>;
}
