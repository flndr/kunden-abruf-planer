import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { addDays, addMonths, todayISO, weekdayOf, type ISODate } from '../../engine';
import { useI18n, type I18n } from '../../i18n';
import { usePrefs } from '../../store/prefs';
import { usePlanInput, usePlanResult } from '../../store/result';
import { useUi } from '../../store/ui';
import { Button, Switch } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Card, Swatch } from '../../ui/layout';
import { Term } from '../../ui/Term';
import { useIsMobile, useMediaQuery } from '../../ui/overlay';
import { HalfDayMarker, HolidayMarker, NoteDot, RunOutFlag } from './DayCell';
import { DayPopover, DayTooltip, RangePopover } from './DayDetails';
import { buildCalendarData, inPeriod, orderRange, type CalendarData } from './model';
import { MonthGrid } from './MonthGrid';
import { useRangeSelection } from './useRangeSelection';

type Rect = { left: number; top: number; width: number; height: number };
type Popover = { kind: 'day'; date: ISODate; anchor: Rect } | { kind: 'range'; from: ISODate; to: ISODate; anchor: Rect };

const rectOf = (el: Element | null): Rect => {
  const r = el?.getBoundingClientRect();
  return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Min. column width (px) at which hour labels may appear inside the day bars. */
const LABEL_MIN_COLUMN = 48;
/** Horizontal padding of a day cell (px-1 = 2 × 4px). */
const CELL_PADDING_X = 8;

/**
 * The planning surface (docs/PLAN.md §3 "Calendar"): one grid per month of the project,
 * a segmented hour bar per day, hover tooltip, click → day popover with quick actions,
 * drag (mouse/pen) or Shift+click → range popover. Touch: tap = day; ranges via the
 * explicit "Select range" mode (tap first + last day) so page scrolling is never blocked.
 */
export function CalendarSection() {
  const i18n = useI18n();
  const { m } = i18n;
  const input = usePlanInput();
  const result = usePlanResult();
  const data = useMemo(() => buildCalendarData(input, result), [input, result]);
  const { period } = data;

  const weekNumbers = usePrefs((s) => s.weekNumbers);
  const setWeekNumbers = usePrefs((s) => s.setWeekNumbers);
  const isMobile = useIsMobile();
  const canHover = useMediaQuery('(hover: hover) and (pointer: fine)');
  const coarse = useMediaQuery('(pointer: coarse)');
  const today = todayISO();

  const containerRef = useRef<HTMLDivElement>(null);

  /* ----- column width → hour labels inside bars (measured once, not per cell) ----- */
  const [colWidth, setColWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const probeRef = useCallback((el: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setColWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    observer.current = ro;
  }, []);
  const labelBarWidth = !isMobile && colWidth >= LABEL_MIN_COLUMN ? colWidth - CELL_PADDING_X : 0;
  const maxMarkers = colWidth >= 46 ? 3 : 2;

  /* ----- popovers ----- */
  const [popover, setPopover] = useState<Popover | null>(null);
  const lastClicked = useRef<ISODate | null>(null);
  const dismissed = useRef<{ date: ISODate; at: number } | null>(null);
  const [rangeMode, setRangeMode] = useState(false);
  const [pending, setPending] = useState<ISODate | null>(null);

  const openRange = (from: ISODate, to: ISODate, endCell: HTMLElement | null) => {
    setHover(null);
    if (from === to) {
      range.setSelection(null);
      setPopover({ kind: 'day', date: from, anchor: rectOf(endCell) });
      lastClicked.current = from;
      return;
    }
    range.setSelection({ from, to });
    setPopover({ kind: 'range', from, to, anchor: rectOf(endCell) });
  };

  const range = useRangeSelection(openRange);
  const { setSelection } = range;

  const closePopover = useCallback(() => {
    setPopover((p) => {
      if (p?.kind === 'day') dismissed.current = { date: p.date, at: performance.now() };
      return null;
    });
    setSelection(null);
    setPending(null);
    setRangeMode(false);
  }, [setSelection]);

  /* ----- roving tab stop + keyboard ----- */
  const [tabDate, setTabDate] = useState<ISODate | null>(null);
  const tab = tabDate && inPeriod(tabDate, period) ? tabDate : inPeriod(today, period) ? today : period.start <= period.end ? period.start : null;

  const focusDay = (date: ISODate) => {
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-in][data-date="${date}"]`);
    if (el) {
      setTabDate(date);
      el.focus();
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-in]');
    const date = el?.dataset.date;
    if (!el || !date) return;
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      activate(date, el, true);
      return;
    }
    if (e.key === 'Escape' && (pending || range.selection)) {
      setPending(null);
      setSelection(null);
      return;
    }
    const wd = weekdayOf(date);
    const step: Record<string, () => ISODate> = {
      ArrowLeft: () => addDays(date, -1),
      ArrowRight: () => addDays(date, 1),
      ArrowUp: () => addDays(date, -7),
      ArrowDown: () => addDays(date, 7),
      Home: () => addDays(date, -wd),
      End: () => addDays(date, 6 - wd),
      PageUp: () => addMonths(date, -1),
      PageDown: () => addMonths(date, 1),
    };
    const next = step[e.key]?.();
    if (!next) return;
    e.preventDefault();
    focusDay(next < period.start ? period.start : next > period.end ? period.end : next);
  };

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const date = (e.target as Element).closest<HTMLElement>('[data-in]')?.dataset.date;
    if (date && date !== tabDate) setTabDate(date);
  };

  /* ----- click: day details, Shift+click / touch range mode ----- */
  const activate = (date: ISODate, el: HTMLElement, shift: boolean, pointer = false) => {
    setHover(null);
    if (rangeMode) {
      if (!pending) {
        setPending(date);
        setSelection({ from: date, to: date });
        return;
      }
      const [from, to] = orderRange(pending, date);
      setPending(null);
      openRange(from, to, el);
      return;
    }
    if (shift && lastClicked.current && lastClicked.current !== date && inPeriod(lastClicked.current, period)) {
      const [from, to] = orderRange(lastClicked.current, date);
      openRange(from, to, el);
      return;
    }
    // A click on the day whose popover was just closed by this very pointerdown = toggle off.
    const d = dismissed.current;
    if (pointer && d && d.date === date && performance.now() - d.at < 500) return;
    lastClicked.current = date;
    setPopover({ kind: 'day', date, anchor: rectOf(el) });
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (range.consumeClick()) return;
    const el = (e.target as Element).closest<HTMLElement>('[data-in]');
    const date = el?.dataset.date;
    if (el && date) activate(date, el, e.shiftKey, e.detail > 0);
  };

  /* ----- hover tooltip (fine pointers only) ----- */
  const [hover, setHover] = useState<{ date: ISODate; anchor: Rect } | null>(null);
  const hoverTimer = useRef(0);
  const showTooltips = canHover && !popover && !range.dragging;

  const onPointerOver = (e: PointerEvent<HTMLDivElement>) => {
    if (!showTooltips || e.pointerType !== 'mouse') return;
    const el = (e.target as Element).closest<HTMLElement>('[data-date]');
    const date = el?.dataset.date;
    window.clearTimeout(hoverTimer.current);
    if (!el || !date) {
      // Gaps between cells: keep the tooltip briefly so it doesn't flicker.
      hoverTimer.current = window.setTimeout(() => setHover(null), 120);
      return;
    }
    if (hover?.date === date) return;
    const show = () => setHover({ date, anchor: rectOf(el) });
    if (hover) show();
    else hoverTimer.current = window.setTimeout(show, 280);
  };

  const hideHover = () => {
    window.clearTimeout(hoverTimer.current);
    setHover(null);
  };

  useEffect(() => {
    if (!hover) return;
    window.addEventListener('scroll', hideHover, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', hideHover, true);
  }, [hover]);

  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  /* ----- focus requests from other sections (e.g. a run-out date) ----- */
  const focusNonce = useUi((s) => s.focusNonce);
  const [pulseDate, setPulseDate] = useState<ISODate | null>(null);
  useEffect(() => {
    if (!focusNonce) return;
    const date = useUi.getState().focusDate;
    const el = date ? containerRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`) : null;
    if (!date || !el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    setPulseDate(date);
    if (el.hasAttribute('data-in')) setTabDate(date);
    const t = window.setTimeout(() => setPulseDate(null), 2000);
    return () => window.clearTimeout(t);
  }, [focusNonce]);

  /* ----- render ----- */
  const selection = range.selection;

  return (
    <Card
      id="calendar"
      title={m.calendar.title}
      icon="calendar"
      subtitle={coarse ? m.calendar.hintTouch : m.calendar.hint}
      actions={<Switch checked={weekNumbers} onChange={setWeekNumbers} label={<span className="text-[13px] text-ink-2">{m.calendar.weekNumbers}</span>} />}
    >
      <Legend data={data} i18n={i18n} />

      {coarse && (
        <div className="mb-3 flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1.5">
          <Button
            size="sm"
            variant={rangeMode ? 'primary' : 'secondary'}
            icon={rangeMode ? 'x' : 'calendar'}
            onClick={() => {
              setRangeMode((on) => !on);
              setPending(null);
              setSelection(null);
            }}
          >
            {rangeMode ? m.common.action.cancel : m.calendar.range.select}
          </Button>
          {rangeMode && (
            <p role="status" className="text-xs text-ink-2">
              {pending ? m.calendar.range.hintEnd : m.calendar.range.hintStart}
            </p>
          )}
        </div>
      )}

      {data.months.length === 0 && <p className="py-6 text-center text-[13px] text-ink-3">{m.calendar.empty}</p>}

      {data.months.length > 0 && (
        <div className="@container">
          <div
            ref={containerRef}
            className="grid select-none grid-cols-1 gap-x-6 gap-y-6 @min-[600px]:grid-cols-2 @min-[960px]:grid-cols-3"
            onClick={onClick}
            onKeyDown={onKeyDown}
            onFocus={onFocus}
            onPointerOver={onPointerOver}
            onPointerLeave={hideHover}
            onPointerDownCapture={hideHover}
            {...range.handlers}
          >
            {data.months.map((month, i) => (
              <MonthGrid
                key={month}
                month={month}
                data={data}
                weekNumbers={weekNumbers}
                selection={selection && selection.to >= month && selection.from.slice(0, 7) <= month.slice(0, 7) ? selection : null}
                tabDate={tab?.startsWith(month.slice(0, 7)) ? tab : null}
                pulseDate={pulseDate?.startsWith(month.slice(0, 7)) ? pulseDate : null}
                today={today}
                labelBarWidth={labelBarWidth}
                maxMarkers={maxMarkers}
                probeRef={i === 0 ? probeRef : undefined}
                i18n={i18n}
              />
            ))}
          </div>
        </div>
      )}

      {hover && showTooltips && <DayTooltip date={hover.date} anchor={hover.anchor} data={data} i18n={i18n} />}
      {popover?.kind === 'day' && (
        <DayPopover key={popover.date} date={popover.date} anchor={popover.anchor} data={data} i18n={i18n} mobile={isMobile} onClose={closePopover} />
      )}
      {popover?.kind === 'range' && (
        <RangePopover
          key={`${popover.from}/${popover.to}`}
          from={popover.from}
          to={popover.to}
          anchor={popover.anchor}
          data={data}
          i18n={i18n}
          mobile={isMobile}
          onClose={closePopover}
        />
      )}
    </Card>
  );
}

/* ---------- Legend ---------- */

function Legend({ data, i18n }: { data: CalendarData; i18n: I18n }) {
  const { m } = i18n;
  const c = m.common.category;
  const item = (key: string, mark: ReactNode, label: ReactNode) => (
    <li key={key} className="inline-flex items-center gap-1.5">
      {mark}
      {label}
    </li>
  );
  return (
    <ul aria-label={m.calendar.legend.label} className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-2">
      {item('remote', <Swatch category="remote" />, <Term id="remote">{c.remote}</Term>)}
      {item('onsite', <Swatch category="onsite" />, <Term id="onsite">{c.onsite}</Term>)}
      {item('internal', <Swatch category="internal" />, <Term id="internal">{c.internal}</Term>)}
      {item('vacation', <Swatch category="vacation" />, <Term id="vacation">{c.vacation}</Term>)}
      {item(
        'off',
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="text-[11px] leading-none text-ink-3 line-through decoration-ink-3/70 tabular">6</span>
          <HolidayMarker />
        </span>,
        m.calendar.legend.offDay,
      )}
      {item('today', <span aria-hidden className="inline-block size-3 rounded-[4px] ring-[1.5px] ring-inset ring-ink" />, m.common.today)}
      {item(
        'runout',
        <span className="inline-flex items-center gap-0.5">
          <RunOutFlag category="remote" />
          <RunOutFlag category="onsite" />
        </span>,
        m.calendar.legend.runOut,
      )}
      {[...data.days.values()].some((d) => d.halfDay && !d.halfDay.excluded) &&
        item('half', <HalfDayMarker className="text-[11px]" />, m.calendar.legend.halfDay)}
      {data.hasMarkers && item('marker', <NoteDot className="size-1.5" />, m.calendar.legend.marker)}
      {data.hasWarnings && item('warning', <Icon name="alert" size={12} strokeWidth={2.2} className="text-warning" />, m.calendar.legend.warning)}
    </ul>
  );
}
