import { dayWeight, isISODate, todayISO } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { usePlanResult } from '../../store/result';
import { Button, DateField, dateGridClass, Field } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Card } from '../../ui/layout';
import { Term } from '../../ui/Term';

/** Project period (Abruf): first and last day, "start today", day counts. */
export function ProjectCard() {
  const { m, fmt } = useI18n();
  const t = m.setup.project;
  const period = usePlan((s) => s.period);
  const setPeriod = usePlan((s) => s.setPeriod);
  const { days } = usePlanResult();
  const today = todayISO();

  const invalid = isISODate(period.start) && isISODate(period.end) && period.end < period.start;
  // A half working day (24.12./31.12.) counts ½.
  const workdays = days.reduce((n, d) => (d.kind === 'weekend' || d.kind === 'holiday' ? n : n + dayWeight(d)), 0);

  return (
    <Card
      title={<Term id="abruf">{t.title}</Term>}
      icon="calendar"
      actions={
        <Button
          size="sm"
          variant="ghost"
          className="-mr-1.5 -mt-1"
          title={t.startTodayTitle}
          disabled={period.start === today}
          onClick={() => setPeriod({ start: today })}
        >
          {t.startToday}
        </Button>
      }
    >
      <div className={dateGridClass}>
        <Field label={t.start}>
          {(id) => <DateField id={id} value={period.start} onChange={(start) => setPeriod({ start })} invalid={invalid} />}
        </Field>
        <Field label={t.end}>
          {(id) => (
            <DateField
              id={id}
              value={period.end}
              min={isISODate(period.start) ? period.start : undefined}
              onChange={(end) => setPeriod({ end })}
              invalid={invalid}
            />
          )}
        </Field>
      </div>
      {invalid ? (
        <p role="alert" className="mt-2.5 flex items-start gap-1.5 text-xs text-critical">
          <Icon name="alertCircle" size={14} className="mt-px shrink-0" />
          {t.endBeforeStart}
        </p>
      ) : (
        <p className="tabular mt-2.5 text-xs text-ink-3">{t.info(fmt.num(days.length), fmt.num(workdays))}</p>
      )}
    </Card>
  );
}
