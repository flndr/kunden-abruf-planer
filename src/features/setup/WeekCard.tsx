import { useCallback, useRef, useState } from 'react';
import { WEEKDAYS } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { usePlanResult } from '../../store/result';
import { Button, Field, NumberField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Card } from '../../ui/layout';
import { Floating } from '../../ui/overlay';
import { Term } from '../../ui/Term';

/** Contractual hours Mon–Fri, week total and average day. */
export function WeekCard() {
  const { m, fmt } = useI18n();
  const t = m.setup.week;
  const week = usePlan((s) => s.week);
  const setWeekday = usePlan((s) => s.setWeekday);
  const { weekTotal, averageDay } = usePlanResult();

  return (
    <Card title={t.title} subtitle={t.subtitle} icon="clock" actions={<SetAll />}>
      <div className="space-y-1.5">
        {WEEKDAYS.map((d, i) => (
          <Field key={d} inline label={m.common.weekdaysLong[i]}>
            {(id) => <NumberField id={id} value={week[d]} onChange={(h) => setWeekday(d, h)} step={0.25} max={24} className="w-36 shrink-0" />}
          </Field>
        ))}
      </div>
      <div className="tabular mt-3 flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-surface-2 px-3 py-2 text-[13px]">
        <span className="font-semibold text-ink">{t.perWeek(fmt.hours(weekTotal))}</span>
        <span className="text-ink-2">
          <Term id="averageDay">{t.perDay(fmt.hours(averageDay))}</Term>
        </span>
      </div>
      {weekTotal <= 0 && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs text-warning">
          <Icon name="alert" size={14} className="mt-px shrink-0" />
          {t.allZero}
        </p>
      )}
    </Card>
  );
}

/** "Set all…" – small popover that sets every weekday to the same hours. */
function SetAll() {
  const { m } = useI18n();
  const t = m.setup.week;
  const setWeekday = usePlan((s) => s.setWeekday);
  const ref = useRef<HTMLSpanElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [value, setValue] = useState(8);
  const closedAt = useRef(0);
  const close = useCallback(() => {
    closedAt.current = performance.now();
    setAnchor(null);
  }, []);

  const apply = () => {
    for (const d of WEEKDAYS) setWeekday(d, value);
    close();
    ref.current?.querySelector('button')?.focus();
  };

  return (
    <span ref={ref} className="inline-flex">
      <Button
        size="sm"
        variant="ghost"
        className="-mr-1.5 -mt-1"
        aria-expanded={anchor !== null}
        onClick={() => {
          if (anchor) return close();
          // The outside-pointerdown that just closed the popover must not reopen it.
          if (performance.now() - closedAt.current < 250) return;
          const w = usePlan.getState().week;
          setValue(w.mon);
          setAnchor(ref.current?.getBoundingClientRect() ?? null);
        }}
      >
        {t.setAll}
      </Button>
      {anchor && (
        <Floating anchor={anchor} onDismiss={close} placement="bottom" role="dialog" ariaLabel={t.setAllLabel} className="w-60 p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
          >
            <Field label={t.setAllLabel}>
              {(id) => <NumberField id={id} value={value} onChange={setValue} step={0.25} max={24} />}
            </Field>
            <div className="mt-3 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={close}>
                {m.common.action.cancel}
              </Button>
              <Button size="sm" variant="primary" type="submit">
                {t.apply}
              </Button>
            </div>
          </form>
        </Floating>
      )}
    </span>
  );
}
