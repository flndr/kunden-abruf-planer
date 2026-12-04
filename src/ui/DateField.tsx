import { useCallback, useEffect, useId, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { DayPicker, type ChevronProps, type ClassNames, type CustomComponents, type DayButtonProps, type Matcher } from 'react-day-picker';
import { de as dayPickerDe } from 'react-day-picker/locale/de';
import { enGB as dayPickerEnGB } from 'react-day-picker/locale/en-GB';
import { addDays, isISODate, todayISO, yearOf, type ISODate } from '../engine';
import { useI18n } from '../i18n';
// controls ↔ DateField ↔ overlay import each other: only use these inside components, never at module level.
import { Button, inputClass } from './controls';
import { cx } from './cx';
import { clampDate, formatDateInput, isoToLocalDate, localDateToISO, parseDateInput } from './dateInput';
import { Icon } from './Icon';
import { Floating } from './overlay';

/**
 * Grid for date fields placed side by side (at most two columns). A column needs room for
 * "04.12.2026" (10 tabular characters ≤ 10ch, also in monospace fonts) plus the input's
 * padding, border and calendar button (3rem) and a little slack; below that the fields stack.
 * A column is also at least about half the row (50% − 0.5rem: two plus the 0.75rem gap fit
 * with 4px to spare, three never do), so a single field never shrinks to a third.
 */
export const dateGridClass =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(calc(10ch_+_3.5rem),calc(50%_-_0.5rem))),1fr))] gap-3';

interface DateFieldProps {
  id?: string;
  /** ISO `yyyy-mm-dd` or ''. */
  value: string;
  onChange: (iso: string) => void;
  /** Calendar-only bounds: typed dates outside them still commit (callers validate). */
  min?: string;
  max?: string;
  ariaLabel?: string;
  className?: string;
  invalid?: boolean;
  required?: boolean;
}

/**
 * Date input in the app language (de "04.12.2026", en "04/12/2026") with a calendar popover.
 *
 * - Free typing, committed on blur and Enter (see `parseDateInput` for what is understood).
 *   Text that is not a date stays put and marks the field invalid; Escape reverts it.
 * - Enter submits a surrounding form only when the date was already current – a changed
 *   date is shown (reformatted) first.
 * - ArrowUp/ArrowDown: ±1 day (clamped to min/max). Alt+ArrowDown opens the calendar.
 * - Calendar: react-day-picker in a `Floating` panel (portalled into a surrounding <dialog>).
 */
export function DateField({ id, value, onChange, min, max, ariaLabel, className, invalid, required = true }: DateFieldProps) {
  const { m, lang } = useI18n();
  const t = m.common.dateField;
  const lo = min && isISODate(min) ? min : undefined;
  const hi = max && isISODate(max) ? max : undefined;
  const current = isISODate(value) ? value : null;

  const [text, setText] = useState(() => formatDateInput(value, lang));
  const [focused, setFocused] = useState(false);
  /** The user typed since the text was last set from a date. */
  const [dirty, setDirty] = useState(false);
  /** The last commit failed: the text is not a date. */
  const [bad, setBad] = useState(false);
  /** Sets the text from a date (not typed). */
  const show = (iso: string) => {
    setText(formatDateInput(iso, lang));
    setDirty(false);
    setBad(false);
  };
  // A new value or language from outside rewrites the text – unless the user is typing in it.
  const [synced, setSynced] = useState({ value, lang });
  if (synced.value !== value || synced.lang !== lang) {
    setSynced({ value, lang });
    if (!(focused && dirty)) show(value);
  }

  const parse = (s: string) => parseDateInput(s, { refYear: current ? yearOf(current) : undefined });

  /** Takes a date: reports it if it changed and shows it formatted. */
  const apply = (iso: ISODate) => {
    if (iso !== value) onChange(iso);
    show(iso);
  };

  /** Commits the typed text. Returns the date in effect afterwards (null: none / not a date). */
  const commit = (): ISODate | null => {
    if (!text.trim()) {
      if (required) {
        show(value); // can't be empty: show the current date again
        return current;
      }
      if (value !== '') onChange('');
      show('');
      return null;
    }
    const iso = parse(text);
    if (!iso) {
      setBad(true); // keep the text so it can be fixed
      return null;
    }
    apply(iso);
    return iso;
  };

  /* ---------- calendar popover ---------- */

  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [openMonth, setOpenMonth] = useState<Date>();
  // Floating closes on any outside pointerdown – including the one on the calendar button.
  // Without this guard the following click would reopen it at once.
  const closedAt = useRef(0);
  /** The last interaction in the panel was a tap. */
  const tapped = useRef(false);

  const close = useCallback(() => {
    closedAt.current = Date.now();
    setAnchor(null);
  }, []);

  const openCalendar = (day: ISODate | null) => {
    if (!fieldRef.current) return;
    tapped.current = false;
    setOpenMonth(isoToLocalDate(day ?? clampDate(todayISO(), lo, hi)));
    setAnchor(fieldRef.current.getBoundingClientRect());
  };

  // On open, focus the calendar's tab stop: the selected day, else today, else the first
  // enabled day (react-day-picker's roving tabindex). Floating is invisible until it has
  // measured itself, and invisible elements can't take focus – so retry on the next frames.
  useEffect(() => {
    if (!anchor) return;
    let frame = 0;
    let tries = 0;
    const focusDay = () => {
      const panel = panelRef.current;
      const target =
        panel?.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]') ?? panel?.querySelector<HTMLElement>('button:not([disabled])');
      target?.focus({ preventScroll: true });
      if (target && document.activeElement !== target && ++tries < 10) frame = requestAnimationFrame(focusDay);
    };
    focusDay();
    return () => cancelAnimationFrame(frame);
  }, [anchor]);

  const pick = (iso: ISODate) => {
    apply(iso);
    close();
    // Back to the input – except after a tap: focusing it would pop up the on-screen keyboard.
    (tapped.current ? buttonRef : inputRef).current?.focus({ preventScroll: true });
  };

  const onPanelKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    tapped.current = false;
    if (e.key === 'Escape') {
      e.preventDefault(); // keeps a surrounding <dialog> open
      e.stopPropagation();
      close();
      inputRef.current?.focus({ preventScroll: true });
    } else if (e.key === 'Tab') {
      // Tab cycles inside the panel (dialog pattern); the day grid is a single tab stop.
      const stops = [...(panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"])') ?? [])];
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (edge && document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
      }
    }
  };

  const onPanelBlur = (e: FocusEvent<HTMLDivElement>) => {
    // Focus went elsewhere on the page (null = lost to a re-render or the browser UI: keep open).
    if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) close();
  };

  /* ---------- input ---------- */

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const iso = commit();
      // Confirm first: a changed or unreadable date doesn't also submit a surrounding form.
      if (iso !== current || (iso === null && text.trim() !== '')) e.preventDefault();
    } else if (e.key === 'Escape') {
      if (text !== formatDateInput(value, lang) || bad) {
        e.preventDefault(); // revert instead of closing a surrounding dialog
        e.stopPropagation();
        show(value);
      }
    } else if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault();
      openCalendar(commit() ?? current);
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const base = parse(text);
      if (!base) return;
      e.preventDefault();
      apply(clampDate(addDays(base, e.key === 'ArrowUp' ? 1 : -1), lo, hi));
    }
  };

  const msgId = useId();
  const showInvalid = invalid || bad;
  const labels = useMemo(() => ({ labelPrevious: () => t.prevMonth, labelNext: () => t.nextMonth }), [t]);
  const today = todayISO();
  const disabledDays: Matcher[] = [];
  if (lo) disabledDays.push({ before: isoToLocalDate(lo) });
  if (hi) disabledDays.push({ after: isoToLocalDate(hi) });

  return (
    <div className={className}>
      <div ref={fieldRef} className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          data-date-field=""
          autoComplete="off"
          spellCheck={false}
          placeholder={t.placeholder}
          required={required}
          aria-label={ariaLabel}
          aria-invalid={showInvalid || undefined}
          aria-describedby={bad ? msgId : undefined}
          value={text}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            if (dirty || bad) commit();
          }}
          onChange={(e) => {
            setText(e.target.value);
            setDirty(true);
            if (bad && parse(e.target.value)) setBad(false);
          }}
          onKeyDown={onInputKeyDown}
          className={cx(inputClass, 'tabular pr-9', showInvalid && 'border-critical focus:border-critical')}
        />
        <button
          ref={buttonRef}
          type="button"
          aria-label={t.openCalendar}
          title={t.openCalendar}
          aria-haspopup="dialog"
          aria-expanded={!!anchor}
          onClick={() => {
            if (anchor) return close();
            if (Date.now() - closedAt.current < 300) return;
            openCalendar(current);
          }}
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg text-ink-3 transition-colors hover:text-ink focus-visible:-outline-offset-2"
        >
          <Icon name="calendar" size={16} />
        </button>
      </div>
      {bad && (
        <p id={msgId} className="mt-1.5 text-xs text-critical">
          {t.invalid}
        </p>
      )}
      {anchor && (
        <Floating anchor={anchor} onDismiss={close} container={buttonRef.current?.closest('dialog')} role="dialog" ariaLabel={t.calendar} className="p-3">
          <div
            ref={panelRef}
            onKeyDown={onPanelKeyDown}
            onBlur={onPanelBlur}
            onPointerDown={(e) => {
              tapped.current = e.pointerType === 'touch';
            }}
          >
            <DayPicker
              mode="single"
              required
              selected={current ? isoToLocalDate(current) : undefined}
              onSelect={(_, day) => pick(localDateToISO(day))}
              defaultMonth={openMonth}
              locale={lang === 'de' ? dayPickerDe : dayPickerEnGB}
              weekStartsOn={1}
              disabled={disabledDays}
              showOutsideDays
              fixedWeeks
              navLayout="around"
              labels={labels}
              classNames={calendarClassNames}
              components={calendarComponents}
            />
            <div className="mt-2 flex justify-end border-t border-line pt-2">
              <Button variant="ghost" disabled={clampDate(today, lo, hi) !== today} onClick={() => pick(today)}>
                {t.today}
              </Button>
            </div>
          </div>
        </Floating>
      )}
    </div>
  );
}

/* ---------- react-day-picker styling (no stylesheet: Tailwind via classNames + components) ---------- */

const navButton =
  'absolute top-0 inline-flex size-9 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink aria-disabled:pointer-events-none aria-disabled:opacity-40';

/** Layout only. Day states (selected, today, outside, disabled) are styled by `CalendarDayButton`. */
const calendarClassNames: Partial<ClassNames> = {
  root: 'text-sm text-ink',
  months: 'relative',
  month: 'relative',
  month_caption: 'flex h-9 items-center justify-center px-10',
  caption_label: 'text-sm font-semibold',
  button_previous: `${navButton} left-0`,
  button_next: `${navButton} right-0`,
  chevron: '',
  month_grid: 'mt-1 border-collapse',
  weekdays: '',
  weekday: 'h-8 p-0 text-center text-xs font-medium text-ink-3',
  weeks: '',
  week: '',
  day: 'p-px text-center',
  day_button: '',
  footer: '',
  // Modifier classes would land on the cell; keep the DOM free of unstyled rdp-* names.
  today: '',
  selected: '',
  disabled: '',
  outside: '',
  focused: '',
  hidden: 'invisible',
};

/** Neutral tokens only – category colours mean remote/on-site/internal elsewhere. */
function CalendarDayButton({ day, modifiers, className, ...rest }: DayButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  // As in react-day-picker's DayButton: keyboard navigation moves focus by re-rendering.
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus({ preventScroll: true });
  }, [modifiers.focused]);
  const { selected, disabled, outside, today } = modifiers;
  return (
    <button
      ref={ref}
      {...rest}
      className={cx(
        'tabular inline-flex size-9 items-center justify-center rounded-lg text-sm transition-colors focus-visible:outline-offset-0',
        selected
          ? 'bg-primary font-semibold text-on-primary'
          : disabled
            ? 'cursor-not-allowed text-ink-3 opacity-40'
            : cx('hover:bg-surface-2', outside ? 'text-ink-3' : 'text-ink'),
        today && cx('font-semibold ring-1 ring-inset', selected ? 'ring-on-primary/50' : 'ring-ink-3'),
      )}
    />
  );
}

function CalendarChevron({ orientation, className }: ChevronProps) {
  const name = orientation === 'left' ? 'chevronLeft' : orientation === 'right' ? 'chevronRight' : 'chevronDown';
  return <Icon name={name} size={16} className={cx(orientation === 'up' && 'rotate-180', className)} />;
}

const calendarComponents: Partial<CustomComponents> = { DayButton: CalendarDayButton, Chevron: CalendarChevron };
