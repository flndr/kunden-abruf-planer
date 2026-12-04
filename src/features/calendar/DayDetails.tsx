import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ENTRY_TYPES, isoWeek, weekdayOf, type DayResult, type Entry, type EntryType, type ISODate } from '../../engine';
import type { I18n } from '../../i18n';
import { usePlan, type EntryDraft } from '../../store/plan';
import { useUi } from '../../store/ui';
import { Button, Checkbox, IconButton, NumberField, Segmented } from '../../ui/controls';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { Swatch } from '../../ui/layout';
import { Floating, Sheet } from '../../ui/overlay';
import { HalfDayMarker, HolidayMarker, RunOutFlag } from './DayCell';
import { detailRows, halfDayText, holidayText, kindText, rangeLength, workdaysIn, type CalendarData } from './model';

type Rect = { left: number; top: number; width: number; height: number };

/* ---------- Shared read-only part (tooltip + popover) ---------- */

function DayInfo({ date, data, i18n }: { date: ISODate; data: CalendarData; i18n: I18n }) {
  const { m, fmt } = i18n;
  const day = data.days.get(date);
  const holiday = data.holidays.get(date);
  const hol = holidayText(holiday, i18n);
  const half = halfDayText(day, i18n);
  const rows = day ? detailRows(day, i18n) : [];
  const issues = data.issues.get(date) ?? [];

  return (
    <>
      <p className="text-[13px] font-semibold text-ink">{fmt.dateLong(date)}</p>
      <p className="mt-0.5 text-xs text-ink-3">
        {kindText(day, i18n)} · {m.calendar.week(isoWeek(date))}
      </p>
      {hol && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-2">
          <HolidayMarker excluded={holiday?.excluded} />
          {hol}
        </p>
      )}
      {half && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-2">
          <HalfDayMarker className="w-[6px] text-center" />
          {half}
        </p>
      )}

      {day && (day.kind === 'work' || day.kind === 'internalAllDay' || day.kind === 'vacation') && (
        <ul className="mt-2.5 space-y-1">
          {rows.map((r) => (
            <ValueRow key={r.key} value={fmt.hours(r.hours)}>
              <Swatch category={r.category} shape="line" />
              <span className="min-w-0 text-ink-2">{r.label}</span>
            </ValueRow>
          ))}
          {rows.length > 1 && (
            <ValueRow value={fmt.hours(day.worked)} strong className="border-t border-line pt-1">
              <span className="w-3 shrink-0" />
              <span className="text-ink-2">{m.calendar.row.total}</span>
            </ValueRow>
          )}
          {rows.length === 0 && <li className="text-xs text-ink-3">{m.calendar.noHours}</li>}
        </ul>
      )}

      {day && (
        <div className="mt-2.5 border-t border-line pt-2">
          <p className="text-xs text-ink-3">{m.calendar.budgetLeft}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px]">
            <BudgetLeft value={fmt.hours(day.remoteLeft)} category="remote" label={m.common.category.remote} />
            <BudgetLeft value={fmt.hours(day.onsiteLeft)} category="onsite" label={m.common.category.onsite} />
          </p>
        </div>
      )}

      {(day?.remoteRunsOut || day?.onsiteRunsOut || issues.length > 0) && (
        <ul className="mt-2 space-y-1 text-xs text-ink-2">
          {day?.remoteRunsOut && (
            <li className="flex items-center gap-1.5">
              <RunOutFlag category="remote" />
              {m.calendar.runOut.remote}
            </li>
          )}
          {day?.onsiteRunsOut && (
            <li className="flex items-center gap-1.5">
              <RunOutFlag category="onsite" />
              {m.calendar.runOut.onsite}
            </li>
          )}
          {issues.map((i) => (
            <li key={i.code} className="flex items-start gap-1.5">
              <Icon name="alert" size={13} className="mt-px shrink-0 text-warning" />
              <span>
                {i.code === 'internalExceedsDay'
                  ? m.calendar.issue.internalExceedsDay(fmt.hours(day?.worked ?? 0))
                  : m.calendar.issue.entryOverlap}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ValueRow({ value, strong, className, children }: { value: string; strong?: boolean; className?: string; children: ReactNode }) {
  return (
    <li className={cx('flex items-center gap-2 text-[13px]', className)}>
      <span className={cx('w-14 shrink-0 text-right tabular text-ink', strong ? 'font-semibold' : 'font-medium')}>{value}</span>
      {children}
    </li>
  );
}

function BudgetLeft({ value, category, label }: { value: string; category: 'remote' | 'onsite'; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="font-medium tabular text-ink">{value}</span>
      <Swatch category={category} shape="line" />
      <span className="text-ink-2">{label}</span>
    </span>
  );
}

/** "On-site · every Tuesday", "Time off · 21 Dec – 3 Jan 2027", "Internal · 2 h" */
function entryScope(e: Entry, { m, fmt }: I18n): string {
  const parts: string[] = [m.common.entryType[e.type]];
  if (e.end) parts.push(fmt.range(e.start, e.end));
  if (e.type === 'internal') parts.push(e.hours !== undefined ? fmt.hours(e.hours) : m.calendar.entries.allDay);
  if (e.weekly) parts.push(m.calendar.entries.every(m.common.weekdaysLong[weekdayOf(e.start)]));
  return parts.join(' · ');
}

function entriesOf(day: DayResult | undefined, data: CalendarData): Entry[] {
  if (!day) return [];
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (const id of day.entryIds) {
    const e = data.entries.get(id);
    if (e && !seen.has(id)) {
      seen.add(id);
      out.push(e);
    }
  }
  return out;
}

/* ---------- Hover tooltip (pointer: fine) ---------- */

export function DayTooltip({ date, anchor, data, i18n }: { date: ISODate; anchor: Rect; data: CalendarData; i18n: I18n }) {
  const day = data.days.get(date);
  const list = entriesOf(day, data);
  const off = day?.kind === 'weekend' || day?.kind === 'holiday';
  return (
    <Floating anchor={anchor} passive placement="top" role="tooltip" className="w-[17rem] px-3 py-2.5">
      <DayInfo date={date} data={data} i18n={i18n} />
      {list.length > 0 && (
        <ul className="mt-2.5 space-y-1 border-t border-line pt-2">
          {list.map((e) => (
            <li key={e.id} className="flex items-start gap-2 text-xs">
              <Swatch category={e.type} className="mt-0.5" />
              <span className="min-w-0">
                <span className="text-ink-2">
                  {entryScope(e, i18n)}
                  {e.weekly && <Icon name="repeat" size={11} className="ml-1 inline-block align-[-1px] text-ink-3" />}
                </span>
                {e.note && <span className="block truncate text-ink-3">{e.note}</span>}
              </span>
            </li>
          ))}
          {off && <li className="text-xs text-ink-3">{i18n.m.calendar.offDayNoEffect}</li>}
        </ul>
      )}
    </Floating>
  );
}

/* ---------- Popover shell: Floating on desktop, bottom sheet on mobile ---------- */

function Overlay({
  anchor, mobile, onClose, label, restoreTo, children, width,
}: {
  anchor: Rect;
  mobile: boolean;
  onClose: () => void;
  label: string;
  /** Element that gets focus back if the popover had it when closing. */
  restoreTo: () => HTMLElement | null;
  children: ReactNode;
  width: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const restore = useRef(restoreTo);
  restore.current = restoreTo;

  // Focus moves into the popover (next frame: Floating is invisible until it has measured itself);
  // it goes back to the day if the popover still had it on close (layout cleanup = before removal).
  useLayoutEffect(() => {
    const el = ref.current;
    const raf = requestAnimationFrame(() => el?.focus({ preventScroll: true }));
    return () => {
      cancelAnimationFrame(raf);
      if (el && (el.contains(document.activeElement) || document.activeElement === document.body)) restore.current()?.focus({ preventScroll: true });
    };
  }, []);

  // Floating positions itself when the anchor changes. When the content grows or shrinks
  // (internal-hours panel, deleted entry) nudge the anchor by a sub-pixel amount so it
  // re-measures and stays inside the viewport (scrolling would dismiss it).
  const [relayout, setRelayout] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (mobile || !el || typeof ResizeObserver === 'undefined') return;
    let last = el.offsetHeight;
    const ro = new ResizeObserver(() => {
      if (el.offsetHeight !== last) {
        last = el.offsetHeight;
        setRelayout((n) => (n + 1) % 1000);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobile]);

  const body = (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
  if (mobile) {
    return (
      <Sheet onDismiss={onClose} ariaLabel={label}>
        <div className="px-4 pb-5 pt-2">{body}</div>
      </Sheet>
    );
  }
  return (
    <Floating
      anchor={{ ...anchor, height: anchor.height + relayout * 1e-6 }}
      onDismiss={onClose}
      role="dialog"
      ariaLabel={label}
      placement="bottom"
      className={cx('p-3.5', width)}
    >
      {body}
    </Floating>
  );
}

function CloseButton({ onClose, i18n }: { onClose: () => void; i18n: I18n }) {
  return <IconButton icon="x" size="sm" label={i18n.m.common.action.close} onClick={onClose} className="-mr-1.5 -mt-1.5" />;
}

const cellOf = (date: ISODate) => () => document.querySelector<HTMLElement>(`[data-in][data-date="${date}"]`);

/* ---------- Day popover: details + quick actions ---------- */

interface DayPopoverProps {
  date: ISODate;
  anchor: Rect;
  data: CalendarData;
  i18n: I18n;
  mobile: boolean;
  onClose: () => void;
}

export function DayPopover({ date, anchor, data, i18n, mobile, onClose }: DayPopoverProps) {
  const { m, fmt } = i18n;
  const day = data.days.get(date);
  const list = entriesOf(day, data);
  const off = day?.kind === 'weekend' || day?.kind === 'holiday';

  return (
    <Overlay anchor={anchor} mobile={mobile} onClose={onClose} label={fmt.dateLong(date)} restoreTo={cellOf(date)} width="w-[21rem]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <DayInfo date={date} data={data} i18n={i18n} />
        </div>
        <CloseButton onClose={onClose} i18n={i18n} />
      </div>

      {list.length > 0 && (
        <section className="mt-3 border-t border-line pt-2.5">
          <h3 className="text-xs font-medium text-ink-3">{m.calendar.entries.title}</h3>
          <ul className="mt-1.5 space-y-1">
            {list.map((e) => (
              <EntryItem key={e.id} entry={e} i18n={i18n} onEdit={onClose} />
            ))}
          </ul>
        </section>
      )}

      {day && <PlanActions date={date} day={day} entries={list} off={off} i18n={i18n} onDone={onClose} />}
    </Overlay>
  );
}

function EntryItem({ entry, i18n, onEdit }: { entry: Entry; i18n: I18n; onEdit: () => void }) {
  const { m } = i18n;
  const [confirm, setConfirm] = useState(false);
  return (
    <li className="flex items-center gap-2 rounded-lg py-0.5">
      <Swatch category={entry.type} />
      <span className="min-w-0 flex-1 text-[13px]">
        <span className="flex items-center gap-1 text-ink">
          <span className="truncate">{entryScope(entry, i18n)}</span>
          {entry.weekly && <Icon name="repeat" size={12} className="shrink-0 text-ink-3" />}
        </span>
        {entry.note && <span className="block truncate text-xs text-ink-3">{entry.note}</span>}
      </span>
      {confirm ? (
        <Button size="sm" variant="danger" icon="trash" onClick={() => usePlan.getState().removeEntry(entry.id)} onBlur={() => setConfirm(false)} autoFocus>
          {m.calendar.entries.confirmDelete}
        </Button>
      ) : (
        <>
          <IconButton
            icon="pencil"
            size="sm"
            label={m.calendar.entries.edit}
            onClick={() => {
              const { id, ...draft } = entry;
              onEdit();
              useUi.getState().openEditor(draft, id);
            }}
          />
          <IconButton icon="trash" size="sm" label={m.calendar.entries.delete} onClick={() => setConfirm(true)} />
        </>
      )}
    </li>
  );
}

function PlanActions({ date, day, entries, off, i18n, onDone }: { date: ISODate; day: DayResult; entries: Entry[]; off: boolean; i18n: I18n; onDone: () => void }) {
  const { m } = i18n;
  const [weekly, setWeekly] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);
  const [mode, setMode] = useState<'allDay' | 'hours'>('allDay');
  const [hours, setHours] = useState(1);
  const has = (t: EntryType) => entries.some((e) => e.type === t);
  const weekdayName = m.common.weekdaysLong[day.weekday];

  const add = (draft: EntryDraft) => {
    usePlan.getState().addEntry({ ...draft, ...(weekly ? { weekly: true } : {}) });
    onDone();
  };

  const more = () => {
    const draft: EntryDraft = { type: internalOpen ? 'internal' : 'vacation', start: date };
    if (weekly) draft.weekly = true;
    if (internalOpen && mode === 'hours') draft.hours = hours;
    onDone();
    useUi.getState().openEditor(draft, undefined);
  };

  return (
    <section className="mt-3 border-t border-line pt-2.5">
      <h3 className="text-xs font-medium text-ink-3">{m.calendar.plan.title}</h3>
      {off && (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-ink-2">
          <Icon name="info" size={13} className="mt-px shrink-0 text-ink-3" />
          {m.calendar.offDayNoEffect}
        </p>
      )}
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {ENTRY_TYPES.map((t) => {
          const done = t !== 'internal' && has(t);
          return (
            <Button
              key={t}
              size="sm"
              disabled={done}
              title={done ? m.calendar.plan.already : undefined}
              aria-expanded={t === 'internal' ? internalOpen : undefined}
              onClick={() => (t === 'internal' ? setInternalOpen((o) => !o) : add({ type: t, start: date }))}
              className={cx('px-2', t === 'internal' && internalOpen && 'border-line-strong bg-surface-2')}
            >
              {done ? <Icon name="check" size={14} className="text-ink-3" /> : <Swatch category={t} />}
              {m.common.entryType[t]}
            </Button>
          );
        })}
      </div>

      {internalOpen && (
        <div className="mt-2 space-y-2 rounded-lg bg-surface-2 p-2.5">
          <Segmented
            size="sm"
            className="w-full"
            ariaLabel={m.common.entryType.internal}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'allDay', label: m.calendar.plan.allDay },
              { value: 'hours', label: m.calendar.plan.hours },
            ]}
          />
          {mode === 'hours' && (
            <NumberField value={hours} onChange={setHours} step={0.25} min={0.25} max={24} ariaLabel={m.calendar.plan.hoursLabel} />
          )}
          <Button
            size="sm"
            variant="primary"
            className="w-full"
            onClick={() => add(mode === 'hours' ? { type: 'internal', start: date, hours } : { type: 'internal', start: date })}
          >
            {m.calendar.plan.addInternal}
          </Button>
        </div>
      )}

      <Checkbox className="mt-2.5" checked={weekly} onChange={setWeekly} label={m.calendar.plan.weekly(weekdayName)} />
      <button type="button" onClick={more} className="mt-2 rounded text-[13px] text-ink-2 underline-offset-2 hover:text-ink hover:underline">
        {m.calendar.plan.more}
      </button>
    </section>
  );
}

/* ---------- Range popover ---------- */

interface RangePopoverProps {
  from: ISODate;
  to: ISODate;
  anchor: Rect;
  data: CalendarData;
  i18n: I18n;
  mobile: boolean;
  onClose: () => void;
}

export function RangePopover({ from, to, anchor, data, i18n, mobile, onClose }: RangePopoverProps) {
  const { m, fmt } = i18n;
  const n = rangeLength(from, to);
  const workdays = workdaysIn(data, from, to);
  const add = (type: EntryType) => {
    usePlan.getState().addEntry({ type, start: from, end: to });
    onClose();
  };
  const more = () => {
    onClose();
    useUi.getState().openEditor({ type: 'vacation', start: from, end: to }, undefined);
  };
  return (
    <Overlay anchor={anchor} mobile={mobile} onClose={onClose} label={m.calendar.range.title} restoreTo={cellOf(to)} width="w-[19rem]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-ink">{fmt.range(from, to)}</p>
          <p className="mt-0.5 text-xs text-ink-3">
            {m.calendar.range.days(n)} · {m.common.unit.workdays(workdays, fmt.num(workdays))}
          </p>
        </div>
        <CloseButton onClose={onClose} i18n={i18n} />
      </div>
      <h3 className="mt-3 text-xs font-medium text-ink-3">{m.calendar.range.planAs}</h3>
      <div className="mt-1.5 grid grid-cols-3 gap-1.5">
        {ENTRY_TYPES.map((t) => (
          <Button key={t} size="sm" className="px-2" onClick={() => add(t)}>
            <Swatch category={t} />
            {m.common.entryType[t]}
          </Button>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" onClick={more} className="rounded text-[13px] text-ink-2 underline-offset-2 hover:text-ink hover:underline">
          {m.calendar.plan.more}
        </button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          {m.common.action.cancel}
        </Button>
      </div>
    </Overlay>
  );
}
