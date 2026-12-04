import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import { addDays, diffDays, monthsBetween, todayISO, weekdayOf, type ISODate, type PlanResult } from '../../engine';
import { useI18n } from '../../i18n';
import { Segmented } from '../../ui/controls';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { Card, Swatch } from '../../ui/layout';
import { useIsMobile } from '../../ui/overlay';
import { burnDownPoints, niceTicks, pos, tableRows, type BurnPoint } from './derive';
import { Rich } from './Rich';

/*
 * Budget burn-down: remaining remote (bottom) + on-site (top) budget as a stacked area,
 * against the billable work still ahead (neutral line). Hand-written SVG, no libraries.
 *
 * x axis: t = 0 … n where n = days in the period; t = 0 is the start (full budget), t = i + 1
 * the end of day i – so month ticks sit at the start of the 1st and the right edge is the
 * project end. Values are the engine's running balances at the end of each day.
 */

type View = 'chart' | 'table';

export function BurnDownCard({ result }: { result: PlanResult }) {
  const { m } = useI18n();
  const c = m.forecast.chart;
  const [view, setView] = useState<View>('chart');
  const points = useMemo(() => burnDownPoints(result), [result]);
  if (points.length < 2) return null;

  return (
    <Card
      title={c.title}
      icon="trendDown"
      subtitle={c.subtitle}
      actions={
        <Segmented<View>
          size="sm"
          ariaLabel={c.view}
          value={view}
          onChange={setView}
          options={[
            { value: 'chart', label: c.viewChart },
            { value: 'table', label: c.viewTable },
          ]}
        />
      }
    >
      <Legend />
      {view === 'chart' ? <Chart result={result} points={points} /> : <BurnTable points={points} />}
      {view === 'chart' && (
        <p className="mt-2 text-xs text-ink-3 text-pretty">
          <Rich text={c.reading} />
        </p>
      )}
    </Card>
  );
}

/* ---------- Legend (mirrors the marks: rect for areas, line for the line) ---------- */

function LineKey({ className }: { className?: string }) {
  return <span aria-hidden className={cx('inline-block h-[2px] w-3.5 shrink-0 rounded-full', className)} />;
}

function Legend() {
  const { m } = useI18n();
  const c = m.forecast.chart;
  return (
    <ul className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
      <li className="flex items-center gap-1.5">
        <Swatch category="remote" />
        <span>
          <Rich text={c.legendRemote} />
        </span>
      </li>
      <li className="flex items-center gap-1.5">
        <Swatch category="onsite" />
        <span>
          <Rich text={c.legendOnsite} />
        </span>
      </li>
      <li className="flex items-center gap-1.5">
        <LineKey className="bg-ink-3" />
        {c.workLeft}
      </li>
    </ul>
  );
}

/* ---------- Helpers ---------- */

function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver((entries) => setWidth(Math.round(entries[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** Text halo so in-plot labels stay legible over lines and washes. */
const halo: CSSProperties = { paintOrder: 'stroke', stroke: 'var(--c-surface)', strokeWidth: 3, strokeLinejoin: 'round' };

interface XTick {
  t: number;
  label: string;
  /** Year line under the first tick of each year (multi-year periods only). */
  year?: string;
}

/** Month starts (fallback: Mondays for short periods), thinned so labels never collide. */
function xTicks(start: ISODate, end: ISODate, pxPerDay: number, fmt: ReturnType<typeof useI18n>['fmt']): XTick[] {
  let dates = monthsBetween(start, end).filter((d) => d >= start);
  let spacingDays = 30.4;
  let minGap = 40;
  let label = fmt.monthShort;
  if (dates.length < 2) {
    dates = [];
    for (let d = addDays(start, (7 - weekdayOf(start)) % 7); d <= end; d = addDays(d, 7)) dates.push(d);
    spacingDays = 7;
    minGap = 56;
    label = fmt.dateShort;
  }
  const every = Math.max(1, Math.ceil(minGap / (spacingDays * pxPerDay)));
  const multiYear = start.slice(0, 4) !== end.slice(0, 4);
  let prevYear = '';
  return dates
    .filter((_, i) => i % every === 0)
    .map((d) => {
      const year = d.slice(0, 4);
      const tick: XTick = { t: diffDays(start, d), label: label(d) };
      if (multiYear && year !== prevYear) tick.year = year;
      prevYear = year;
      return tick;
    });
}

/* ---------- Chart ---------- */

const TIP_W = 216;

function Chart({ result, points }: { result: PlanResult; points: BurnPoint[] }) {
  const { m, fmt } = useI18n();
  const c = m.forecast.chart;
  const isMobile = useIsMobile();
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useWidth(wrapRef);
  const height = isMobile ? 180 : 220;
  const [active, setActive] = useState<number | null>(null);
  const [live, setLive] = useState('');

  const n = points.length - 1;
  const start = points[1].date!;
  const end = points[n].date!;
  const multiYear = start.slice(0, 4) !== end.slice(0, 4);
  const today = todayISO();
  const todayT = today >= start && today <= end ? diffDays(start, today) : null;

  // Stack tops (drawing clamps negative balances at 0; tooltip/table show the raw values).
  const remoteTop = useMemo(() => points.map((p) => pos(p.remote)), [points]);
  const totalTop = useMemo(() => points.map((p, t) => remoteTop[t] + pos(p.onsite)), [points, remoteTop]);

  // Scales
  const ticks = useMemo(() => niceTicks(Math.max(...totalTop, ...points.map((p) => p.work))), [points, totalTop]);
  const yMax = ticks[ticks.length - 1];
  const tickLabel = (v: number, i: number) => (i === ticks.length - 1 ? fmt.hours(v) : fmt.num(v));
  const longest = Math.max(...ticks.map((v, i) => tickLabel(v, i).length));
  const mg = { top: 22, right: 12, bottom: multiYear ? 36 : 24, left: Math.ceil(longest * 6.4) + 10 };
  const plotW = Math.max(1, width - mg.left - mg.right);
  const plotH = height - mg.top - mg.bottom;
  const base = mg.top + plotH;
  const x = (t: number) => mg.left + (t / n) * plotW;
  const y = (v: number) => base - (v / yMax) * plotH;

  const paths = useMemo(() => {
    const X = (t: number) => (mg.left + (t / n) * plotW).toFixed(1);
    const Y = (v: number) => (base - (v / yMax) * plotH).toFixed(1);
    const line = (vals: number[]) => vals.map((v, t) => `${t ? 'L' : 'M'}${X(t)},${Y(v)}`).join('');
    const back = (vals: number[]) =>
      vals
        .map((v, t) => `L${X(t)},${Y(v)}`)
        .reverse()
        .join('');
    const remote = line(remoteTop);
    const total = line(totalTop);
    return {
      remote,
      total,
      work: line(points.map((p) => p.work)),
      remoteArea: `${remote}L${X(n)},${base}L${X(0)},${base}Z`,
      onsiteArea: `${total}${back(remoteTop)}Z`,
    };
  }, [points, remoteTop, totalTop, n, plotW, plotH, base, yMax, mg.left]);

  const xt = useMemo(() => (width > 0 ? xTicks(start, end, plotW / n, fmt) : []), [start, end, plotW, n, fmt, width]);

  // Run-out markers (dot on the series' edge at the end of the run-out day)
  const markers = (['remote', 'onsite'] as const)
    .map((cat) => {
      const date = result.runOut[cat];
      if (!date) return null;
      const t = diffDays(start, date) + 1;
      if (t < 1 || t > n) return null;
      return { cat, date, t, cx: x(t), cy: y(cat === 'remote' ? remoteTop[t] : totalTop[t]), label: true };
    })
    .filter((v) => v !== null);
  // Selective direct labels: if the two dates would collide, label only the later one.
  if (markers.length === 2 && Math.abs(markers[0].cx - markers[1].cx) < 64) {
    markers[markers[0].t <= markers[1].t ? 0 : 1].label = false;
  }

  /* ----- interaction ----- */
  const signed = (v: number) => (v < -0.005 ? `−${fmt.hours(-v)}` : fmt.hours(v));
  const describe = (t: number) => {
    const p = points[t];
    return [
      fmt.dateLong(p.date!),
      `${c.remoteLeft} ${signed(p.remote)}`,
      `${c.onsiteLeft} ${signed(p.onsite)}`,
      `${c.totalLeft} ${signed(p.remote + p.onsite)}`,
      `${c.workLeft} ${fmt.hours(p.work)}`,
    ].join(', ');
  };
  const clampT = (t: number) => Math.min(n, Math.max(1, t));
  const fromPointer = (clientX: number, el: Element) => {
    const rect = el.getBoundingClientRect();
    return clampT(Math.round(((clientX - rect.left - mg.left) / plotW) * n));
  };
  const initialT = todayT !== null ? clampT(todayT + 1) : 1;

  const onKeyDown = (e: KeyboardEvent) => {
    let next: number | null = null;
    const cur = active ?? initialT;
    if (e.key === 'ArrowRight') next = clampT(cur + (e.shiftKey ? 7 : 1));
    else if (e.key === 'ArrowLeft') next = clampT(cur - (e.shiftKey ? 7 : 1));
    else if (e.key === 'Home') next = 1;
    else if (e.key === 'End') next = n;
    else if (e.key === 'Escape') {
      setActive(null);
      return;
    } else return;
    e.preventDefault();
    setActive(next);
    setLive(describe(next));
  };

  const a = active !== null ? points[active] : null;
  const ax = active !== null ? x(active) : 0;
  const tipLeft = ax + 14 + TIP_W <= width ? ax + 14 : Math.max(0, ax - 14 - TIP_W);
  const runOutHere = a ? (['remote', 'onsite'] as const).filter((cat) => result.runOut[cat] === a.date) : [];

  const endLabelFits = todayT === null || x(n) - x(todayT) > 56;

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      role="group"
      aria-roledescription={c.viewChart}
      aria-label={c.ariaLabel}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        // Keyboard focus starts the crosshair at today; pointer focus keeps the pointer's day.
        if (e.currentTarget.matches(':focus-visible')) {
          setActive((cur) => cur ?? initialT);
          setLive(describe(active ?? initialT));
        }
      }}
      onBlur={() => setActive(null)}
      onPointerMove={(e) => setActive(fromPointer(e.clientX, e.currentTarget))}
      onPointerDown={(e) => setActive(fromPointer(e.clientX, e.currentTarget))}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setActive(null);
      }}
      className="relative touch-pan-y select-none rounded-lg"
      style={{ height }}
    >
      {width > 0 && (
        <svg width={width} height={height} className="block overflow-visible" aria-hidden>
          {/* gridlines + y ticks */}
          {ticks.map((v, i) => (
            <g key={v}>
              <line
                x1={mg.left}
                x2={mg.left + plotW}
                y1={Math.round(y(v)) + 0.5}
                y2={Math.round(y(v)) + 0.5}
                className={i === 0 ? 'stroke-line-strong' : 'stroke-line'}
                shapeRendering="crispEdges"
              />
              <text x={mg.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="tabular fill-ink-3 text-[11px]">
                {tickLabel(v, i)}
              </text>
            </g>
          ))}

          {/* x ticks */}
          {xt.map((tk) => {
            const tx = x(tk.t);
            const half = tk.label.length * 3.2;
            const anchor = tx - half < mg.left - 6 ? 'start' : tx + half > width ? 'end' : 'middle';
            return (
              <g key={tk.t}>
                <line x1={Math.round(tx) + 0.5} x2={Math.round(tx) + 0.5} y1={base} y2={base + 4} className="stroke-line-strong" shapeRendering="crispEdges" />
                <text x={tx} y={base + 16} textAnchor={anchor} className="fill-ink-3 text-[11px]">
                  {tk.label}
                </text>
                {tk.year && (
                  <text x={tx} y={base + 29} textAnchor={anchor} className="tabular fill-ink-3 text-[10px]">
                    {tk.year}
                  </text>
                )}
              </g>
            );
          })}

          {/* stacked area: remote (bottom) + on-site (top), ~10% washes with a 2px top edge */}
          <path d={paths.onsiteArea} className="fill-onsite/10 dark:fill-onsite/12" />
          <path d={paths.remoteArea} className="fill-remote/10 dark:fill-remote/12" />
          <path d={paths.total} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-onsite" />
          <path d={paths.remote} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-remote" />
          {/* work still to cover */}
          <path d={paths.work} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-ink-3" />

          {/* project end (right edge) */}
          <line x1={Math.round(x(n)) - 0.5} x2={Math.round(x(n)) - 0.5} y1={mg.top - 4} y2={base} className="stroke-line-strong" shapeRendering="crispEdges" />
          {endLabelFits && (
            <text x={x(n)} y={mg.top - 9} textAnchor="end" className="fill-ink-3 text-[11px]">
              {c.end}
            </text>
          )}

          {/* today */}
          {todayT !== null && (
            <g>
              <line x1={Math.round(x(todayT)) + 0.5} x2={Math.round(x(todayT)) + 0.5} y1={mg.top - 4} y2={base} className="stroke-ink-2" shapeRendering="crispEdges" />
              <text
                x={x(todayT)}
                y={mg.top - 9}
                textAnchor={x(todayT) - mg.left < 24 ? 'start' : 'middle'}
                className="fill-ink-2 text-[11px] font-medium"
              >
                {m.common.today}
              </text>
            </g>
          )}

          {/* run-out markers: ≥ 8px dots with a 2px surface ring, selective date labels */}
          {markers.map((mk) => {
            const above = mk.cy - 12 > mg.top + 8;
            const anchor = mk.cx - mg.left < 24 ? 'start' : x(n) - mk.cx < 24 ? 'end' : 'middle';
            return (
              <g key={mk.cat}>
                <circle cx={mk.cx} cy={mk.cy} r={4.5} strokeWidth={2} className={cx('stroke-surface', mk.cat === 'remote' ? 'fill-remote' : 'fill-onsite')} />
                {mk.label && (
                  <text x={mk.cx} y={above ? mk.cy - 11 : mk.cy + 20} textAnchor={anchor} style={halo} className="fill-ink-2 text-[11px] font-medium">
                    {fmt.dateShort(mk.date)}
                  </text>
                )}
              </g>
            );
          })}

          {/* crosshair */}
          {a && (
            <g>
              <line x1={Math.round(ax) + 0.5} x2={Math.round(ax) + 0.5} y1={mg.top} y2={base} className="stroke-ink-3" shapeRendering="crispEdges" />
              <circle cx={ax} cy={y(a.work)} r={4} strokeWidth={2} className="fill-ink-3 stroke-surface" />
              <circle cx={ax} cy={y(totalTop[active!])} r={4} strokeWidth={2} className="fill-onsite stroke-surface" />
              <circle cx={ax} cy={y(remoteTop[active!])} r={4} strokeWidth={2} className="fill-remote stroke-surface" />
            </g>
          )}
        </svg>
      )}

      {/* tooltip: values lead, labels follow, line keys */}
      {a && width > 0 && (
        <div
          className="pointer-events-none absolute z-10 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs shadow-pop"
          style={{ left: tipLeft, top: mg.top, width: TIP_W }}
        >
          <p className="font-semibold text-ink">
            {fmt.dateWeekday(a.date!)}
            {multiYear && ` ${a.date!.slice(0, 4)}`}
          </p>
          <p className="mb-2 text-[11px] text-ink-3">{c.endOfDay}</p>
          <div className="grid grid-cols-[auto_auto_1fr] items-center gap-x-2 gap-y-1">
            <LineKey className="bg-remote" />
            <span className="tabular text-right font-semibold text-ink">{signed(a.remote)}</span>
            <span className="truncate text-ink-3">{c.remoteLeft}</span>
            <LineKey className="bg-onsite" />
            <span className="tabular text-right font-semibold text-ink">{signed(a.onsite)}</span>
            <span className="truncate text-ink-3">{c.onsiteLeft}</span>
            <span />
            <span className="tabular text-right font-semibold text-ink">{signed(a.remote + a.onsite)}</span>
            <span className="truncate text-ink-3">{c.totalLeft}</span>
            <LineKey className="bg-ink-3" />
            <span className="tabular text-right font-semibold text-ink">{fmt.hours(a.work)}</span>
            <span className="truncate text-ink-3">{c.workLeft}</span>
          </div>
          {runOutHere.map((cat) => (
            <p key={cat} className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-ink-2">
              <Icon name="flag" size={13} className="shrink-0 text-ink-3" />
              {c.runsOut(m.common.category[cat])}
            </p>
          ))}
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {live}
      </p>
    </div>
  );
}

/* ---------- Table view (the accessible twin of the chart) ---------- */

function BurnTable({ points }: { points: BurnPoint[] }) {
  const { m, fmt } = useI18n();
  const c = m.forecast.chart;
  const rows = tableRows(points);
  const signed = (v: number) => (v < -0.005 ? `−${fmt.hours(-v)}` : fmt.hours(v));
  const start = points[1].date!;
  const th = 'px-2 pb-2 text-right font-medium whitespace-nowrap';

  return (
    <div className="-mx-2 max-h-[22rem] overflow-auto">
      <table className="w-full text-[13px]">
        <caption className="sr-only">{c.tableCaption}</caption>
        <thead className="sticky top-0 bg-surface text-xs text-ink-3">
          <tr>
            <th scope="col" className="px-2 pb-2 text-left font-medium">
              {c.tableDate}
            </th>
            <th scope="col" className={th}>
              <span className="inline-flex items-center gap-1.5">
                <Swatch category="remote" />
                {c.remoteLeft}
              </span>
            </th>
            <th scope="col" className={th}>
              <span className="inline-flex items-center gap-1.5">
                <Swatch category="onsite" />
                {c.onsiteLeft}
              </span>
            </th>
            <th scope="col" className={th}>
              {c.totalLeft}
            </th>
            <th scope="col" className={th}>
              <span className="inline-flex items-center gap-1.5">
                <LineKey className="bg-ink-3" />
                {c.workLeft}
              </span>
            </th>
          </tr>
        </thead>
        <tbody className="tabular">
          {rows.map(({ index, date }) => {
            const p = points[index];
            return (
              <tr key={index} className="border-t border-line">
                <th scope="row" className="whitespace-nowrap px-2 py-1.5 text-left font-normal text-ink-2">
                  {date ? fmt.date(date) : c.tableStart(fmt.date(start))}
                </th>
                <td className="px-2 py-1.5 text-right">{signed(p.remote)}</td>
                <td className="px-2 py-1.5 text-right">{signed(p.onsite)}</td>
                <td className="px-2 py-1.5 text-right font-medium">{signed(p.remote + p.onsite)}</td>
                <td className="px-2 py-1.5 text-right text-ink-2">{fmt.hours(p.work)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
