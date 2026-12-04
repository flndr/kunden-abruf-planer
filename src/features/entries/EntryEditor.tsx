import { useId, useMemo, useState, type ReactNode } from 'react';
import { holidayName, isISODate, weekdayOf, WEEKDAYS, type EntryType, type ISODate } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan, type EntryDraft } from '../../store/plan';
import { usePlanResult } from '../../store/result';
import { useUi } from '../../store/ui';
import { Button, DateField, dateGridClass, Field, inputClass, NumberField, Segmented, Switch } from '../../ui/controls';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { Term } from '../../ui/Term';
import { categoryIcon } from '../../ui/layout';
import { Dialog } from '../../ui/overlay';
import { draftDates, isWorkKind } from './model';
import { useRemoveEntry } from './useRemoveEntry';

/** Editor form state – a superset of the draft so switching options keeps values. */
interface Form {
  type: EntryType;
  range: boolean;
  start: ISODate;
  end: ISODate;
  weekly: boolean;
  allDay: boolean;
  hours: number;
  note: string;
}

const DEFAULT_HOURS = 2;

function toForm(d: EntryDraft): Form {
  const range = d.end !== undefined && d.end > d.start;
  return {
    type: d.type,
    range,
    start: d.start,
    end: range ? d.end! : d.start,
    weekly: !range && d.weekly === true,
    allDay: d.type !== 'internal' || d.hours === undefined,
    hours: d.hours ?? DEFAULT_HOURS,
    note: d.note ?? '',
  };
}

function toDraft(f: Form): EntryDraft {
  // Explicit `undefined`s so `updateEntry` clears fields that no longer apply.
  return {
    type: f.type,
    start: f.start,
    end: f.range ? f.end : undefined,
    weekly: !f.range && f.weekly ? true : undefined,
    hours: f.type === 'internal' && !f.allDay ? f.hours : undefined,
    note: f.note.trim() || undefined,
  };
}

/** Dialog bound to `useUi().editor`: create (no id) or edit (id) an entry. */
export function EntryEditor() {
  const { m } = useI18n();
  const editor = useUi((s) => s.editor);
  const closeEditor = useUi((s) => s.closeEditor);
  const addEntry = usePlan((s) => s.addEntry);
  const updateEntry = usePlan((s) => s.updateEntry);
  const remove = useRemoveEntry();
  const formId = useId();

  // Reset the form whenever a new editor session starts (derived state, no effect needed).
  const [session, setSession] = useState(editor);
  const [form, setForm] = useState<Form | null>(editor ? toForm(editor.draft) : null);
  if (editor !== session) {
    setSession(editor);
    if (editor) setForm(toForm(editor.draft));
  }

  const errors = form ? validate(form) : {};
  const invalid = Object.keys(errors).length > 0;
  const editing = editor?.id !== undefined;

  const save = () => {
    if (!editor || !form || invalid) return;
    const draft = toDraft(form);
    if (editor.id !== undefined) updateEntry(editor.id, draft);
    else addEntry(draft);
    closeEditor();
  };

  const del = () => {
    const id = editor?.id;
    const entry = id ? usePlan.getState().entries.find((e) => e.id === id) : undefined;
    if (entry) remove(entry);
    closeEditor();
  };

  return (
    <Dialog
      open={editor !== null}
      onClose={closeEditor}
      title={editing ? m.entries.editor.titleEdit : m.entries.editor.titleNew}
      closeLabel={m.common.action.close}
      footer={
        <>
          {editing && (
            <Button variant="danger" icon="trash" className="mr-auto" onClick={del}>
              {m.common.action.delete}
            </Button>
          )}
          <Button onClick={closeEditor}>{m.common.action.cancel}</Button>
          <Button variant="primary" type="submit" form={formId} disabled={invalid}>
            {m.common.action.save}
          </Button>
        </>
      }
    >
      {form && (
        <form
          id={formId}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <EditorFields form={form} setForm={setForm} errors={errors} />
        </form>
      )}
    </Dialog>
  );
}

type Errors = Partial<Record<'start' | 'end' | 'hours', 'date' | 'endBeforeStart' | 'hours'>>;

function validate(f: Form): Errors {
  const e: Errors = {};
  if (!isISODate(f.start)) e.start = 'date';
  if (f.range) {
    if (!isISODate(f.end)) e.end = 'date';
    else if (isISODate(f.start) && f.end < f.start) e.end = 'endBeforeStart';
  }
  if (f.type === 'internal' && !f.allDay && !(f.hours > 0)) e.hours = 'hours';
  return e;
}

/* ---------- fields ---------- */

function EditorFields({ form, setForm, errors }: { form: Form; setForm: (f: Form) => void; errors: Errors }) {
  const { m, fmt, lang } = useI18n();
  const t = m.entries.editor;
  const period = usePlan((s) => s.period);
  const week = usePlan((s) => s.week);
  const { days } = usePlanResult();
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });

  const dayMap = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const startValid = isISODate(form.start);
  const wd = startValid ? weekdayOf(form.start) : 0;
  const weekdayName = m.common.weekdaysLong[wd];
  const dayHours = wd < 5 ? week[WEEKDAYS[wd]] : 0;

  // Live preview of the effect: which workdays does this entry touch?
  const dates = draftDates(toDraft(form), period);
  const effective = dates.filter((d) => {
    const day = dayMap.get(d);
    return day !== undefined && isWorkKind(day.kind);
  }).length;
  let effect: { tone: 'info' | 'warning'; text: string } | null = null;
  if (startValid && !errors.end) {
    if (!form.range && !form.weekly) {
      const day = dayMap.get(form.start);
      if (!day) effect = { tone: 'warning', text: t.effect.outside };
      else if (day.kind === 'weekend') effect = { tone: 'warning', text: t.effect.weekend };
      else if (day.kind === 'holiday') effect = { tone: 'warning', text: t.effect.holiday(day.holiday ? holidayName(day.holiday.id, lang) : m.common.holiday) };
    } else {
      effect = effective > 0 ? { tone: 'info', text: t.effect.days(effective) } : { tone: 'warning', text: t.effect.none };
    }
  }

  const errorText = (k: keyof Errors) => (errors[k] ? t.error[errors[k]!] : undefined);
  /** Partial internal hours above that weekday's hours – the engine caps them. */
  const capped = form.type === 'internal' && !form.allDay && !form.range && startValid && dayHours > 0 && form.hours > dayHours;

  return (
    <div className="flex flex-col gap-5">
      {/* type */}
      <Group
        label={t.type}
        hint={
          <span>
            {t.typeHint[form.type]} <Term id={form.type} className="-my-1" />
          </span>
        }
      >
        <Segmented
          className="w-full"
          ariaLabel={t.type}
          value={form.type}
          onChange={(type) => set({ type })}
          options={(['vacation', 'onsite', 'internal'] as const).map((v) => ({ value: v, label: m.common.entryType[v], icon: categoryIcon[v] }))}
        />
      </Group>

      {/* when */}
      <div className="flex flex-col gap-3">
        <Group label={t.shape}>
          <Segmented
            className="w-full"
            ariaLabel={t.shape}
            value={form.range ? 'range' : 'single'}
            onChange={(v) => set({ range: v === 'range', end: v === 'range' && form.end < form.start ? form.start : form.end })}
            options={[
              { value: 'single', label: t.single },
              { value: 'range', label: t.range },
            ]}
          />
        </Group>
        <div className={dateGridClass}>
          <Field label={form.range ? t.from : t.date} error={errorText('start')}>
            {(id) => (
              <DateField
                id={id}
                value={form.start}
                invalid={!!errors.start}
                // Keep a range valid when its start moves past the end.
                onChange={(start) => set({ start, end: form.range && isISODate(start) && start > form.end ? start : form.end })}
              />
            )}
          </Field>
          {form.range && (
            <Field label={t.to} error={errorText('end')}>
              {(id) => <DateField id={id} value={form.end} min={startValid ? form.start : undefined} invalid={!!errors.end} onChange={(end) => set({ end })} />}
            </Field>
          )}
        </div>
        {!form.range && (
          <Switch
            checked={form.weekly}
            onChange={(weekly) => set({ weekly })}
            label={
              <span className="inline-flex items-center gap-1.5">
                <Icon name="repeat" size={14} className="text-ink-3" />
                {t.weekly}
              </span>
            }
            description={startValid ? t.weeklyHint(weekdayName) : undefined}
          />
        )}
        {effect && (
          <p className={cx('flex items-start gap-1.5 text-xs', effect.tone === 'warning' ? 'text-ink-2' : 'text-ink-3')}>
            <Icon name={effect.tone === 'warning' ? 'alert' : 'info'} size={14} className={cx('mt-px shrink-0', effect.tone === 'warning' && 'text-warning')} />
            <span className="tabular">{effect.text}</span>
          </p>
        )}
      </div>

      {/* internal: all day or hours */}
      {form.type === 'internal' && (
        <Group
          label={t.internalAmount}
          error={errorText('hours')}
          warn={capped}
          hint={
            !form.allDay && !form.range && startValid && dayHours > 0
              ? capped
                ? t.hoursCapped(fmt.hours(dayHours))
                : t.hoursHint(weekdayName, fmt.hours(dayHours))
              : undefined
          }
        >
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              className="min-w-[13rem] flex-1"
              ariaLabel={t.internalAmount}
              value={form.allDay ? 'allDay' : 'hours'}
              onChange={(v) => set({ allDay: v === 'allDay' })}
              options={[
                { value: 'allDay', label: t.allDay },
                { value: 'hours', label: t.hours },
              ]}
            />
            {!form.allDay && (
              <NumberField
                value={form.hours}
                onChange={(hours) => set({ hours })}
                step={0.25}
                max={24}
                ariaLabel={form.range ? t.hoursPerDay : t.hoursLabel}
                invalid={!!errors.hours}
                className="w-36"
              />
            )}
          </div>
        </Group>
      )}

      {/* note */}
      <Field
        label={
          <>
            {t.note} <span className="text-ink-3">({t.optional})</span>
          </>
        }
      >
        {(id) => (
          <input
            id={id}
            type="text"
            maxLength={80}
            autoComplete="off"
            placeholder={t.notePlaceholder}
            value={form.note}
            onChange={(e) => set({ note: e.target.value })}
            className={inputClass}
          />
        )}
      </Field>
    </div>
  );
}

/** Label + control (+ hint/error) for controls that are not a single input (role=radiogroup). */
function Group({ label, hint, error, warn, children }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; warn?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] text-ink-2">{label}</span>
      {children}
      {error ? (
        <p className="text-xs text-critical">{error}</p>
      ) : hint ? (
        <p className={cx('flex items-start gap-1.5 text-xs', warn ? 'text-ink-2' : 'text-ink-3')}>
          {warn && <Icon name="alert" size={14} className="mt-px shrink-0 text-warning" />}
          {hint}
        </p>
      ) : null}
    </div>
  );
}
