import { Fragment, useId, useState } from 'react';
import { isISODate, todayISO, type ISODate } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { usePlanResult } from '../../store/result';
import { Button, DateField, dateGridClass, Field } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Swatch } from '../../ui/layout';
import { Dialog } from '../../ui/overlay';
import { BudgetFields } from './BudgetFields';
import { checkInDate, expectedLeft, toBudgetValue, type BudgetValue } from './budget';

interface CheckInDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * "Update hours left": the user enters what the timesheet shows on a date (default today);
 * saving stores the hours and moves the first day of the plan to that date. Next to it, what
 * the current plan expects for that date, so the drift is visible.
 *
 * The fields start at KAP's expectation and follow the date until the user edits them – a field
 * the user forgets then holds the plan's estimate, not the old (too high) hours.
 */
export function CheckInDialog({ open, onClose }: CheckInDialogProps) {
  const { m, fmt } = useI18n();
  const t = m.setup.checkIn;
  const budget = usePlan((s) => s.budget);
  const period = usePlan((s) => s.period);
  const budgetMode = usePlan((s) => s.budgetMode);
  const onsiteShare = usePlan((s) => s.onsiteShare);
  const { days } = usePlanResult();
  const formId = useId();

  const [date, setDate] = useState<ISODate>(() => checkInDate(todayISO(), period.end));
  /** null = untouched: the fields show KAP's expectation for `date`. */
  const [draft, setDraft] = useState<BudgetValue | null>(null);
  // Fresh form on every open (derived state, no effect needed).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDate(checkInDate(todayISO(), period.end));
      setDraft(null);
    }
  }

  const expected = expectedLeft(days, budget, date);
  const value = draft ?? toBudgetValue(expected, budgetMode, onsiteShare);

  const endValid = isISODate(period.end);
  // DateField only reports complete dates; the last day is the only limit.
  const error = endValid && date > period.end ? t.afterEnd(fmt.date(period.end)) : undefined;

  const canSave = !error && isISODate(date);

  const save = () => {
    if (!canSave) return;
    const s = usePlan.getState();
    s.setBudget({ remote: value.remote, onsite: value.onsite });
    s.setBudgetEntry({ budgetMode: value.mode, onsiteShare: value.onsiteShare });
    s.setPeriod({ start: date });
    onClose();
  };

  const drift = (d: number) => (Math.abs(d) < 0.005 ? t.same : d < 0 ? t.less(fmt.hours(-d)) : t.more(fmt.hours(d)));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t.title}
      closeLabel={m.common.action.close}
      footer={
        <>
          <Button onClick={onClose}>{m.common.action.cancel}</Button>
          <Button variant="primary" type="submit" form={formId} disabled={!canSave}>
            {t.save}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <p className="text-[13px] text-ink-2 text-pretty">{t.intro}</p>

        <div>
          <div className={dateGridClass}>
            <Field label={t.date}>
              {(id) => <DateField id={id} value={date} max={endValid ? period.end : undefined} invalid={!!error} onChange={setDate} />}
            </Field>
          </div>
          {error ? (
            <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-critical">
              <Icon name="alertCircle" size={14} className="mt-px shrink-0" />
              {error}
            </p>
          ) : (
            isISODate(period.start) && <p className="mt-1.5 text-xs text-ink-3 text-pretty">{t.dateHint(fmt.date(period.start))}</p>
          )}
        </div>

        <BudgetFields value={value} onChange={setDraft} />

        <section aria-labelledby={`${formId}-expected`} className="rounded-lg bg-surface-2 px-3 py-2.5">
          <h3 id={`${formId}-expected`} className="text-[13px] text-ink-2">
            {t.expected(isISODate(date) ? fmt.date(date) : '—')}
          </h3>
          <dl className="tabular mt-1.5 grid grid-cols-[auto_auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 text-[13px]">
            {(['remote', 'onsite'] as const).map((c) => (
              <Fragment key={c}>
                <dt className="flex items-center gap-1.5 text-ink-2">
                  <Swatch category={c} />
                  {m.common.category[c]}
                </dt>
                <dd className="text-right font-semibold text-ink">≈ {fmt.hours(expected[c])}</dd>
                <dd className="text-ink-3">{drift(value[c] - expected[c])}</dd>
              </Fragment>
            ))}
          </dl>
        </section>
      </form>
    </Dialog>
  );
}
