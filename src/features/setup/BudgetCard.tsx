import { useState } from 'react';
import { isISODate, todayISO, yearOf } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { usePlanResult } from '../../store/result';
import { Button } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Card } from '../../ui/layout';
import { Term } from '../../ui/Term';
import { BudgetFields } from './BudgetFields';
import { BudgetOrder } from './BudgetOrder';
import { isStale, type BudgetValue } from './budget';
import { CheckInDialog } from './CheckInDialog';

/**
 * Hours left of the project budget on the first day of the plan (period.start) – as the
 * timesheet shows them, not the original contract total. Entry mode switch, check-in
 * ("update hours left"), a nudge when the hours are older than a week, and the order of use.
 */
export function BudgetCard() {
  const { m, fmt } = useI18n();
  const t = m.setup.budget;
  const budget = usePlan((s) => s.budget);
  const period = usePlan((s) => s.period);
  const budgetMode = usePlan((s) => s.budgetMode);
  const onsiteShare = usePlan((s) => s.onsiteShare);
  const setBudget = usePlan((s) => s.setBudget);
  const setBudgetEntry = usePlan((s) => s.setBudgetEntry);
  const { averageDay } = usePlanResult();
  const [checkIn, setCheckIn] = useState(false);

  const total = budget.remote + budget.onsite;
  const today = todayISO();
  const startValid = isISODate(period.start);
  const stale = isStale(period, today);

  const value: BudgetValue = { remote: budget.remote, onsite: budget.onsite, mode: budgetMode, onsiteShare };
  const onChange = (next: BudgetValue) => {
    // Only touch what changed: a new budget object recomputes the plan.
    if (next.remote !== budget.remote || next.onsite !== budget.onsite) setBudget({ remote: next.remote, onsite: next.onsite });
    if (next.mode !== budgetMode || next.onsiteShare !== onsiteShare) setBudgetEntry({ budgetMode: next.mode, onsiteShare: next.onsiteShare });
  };

  return (
    <Card
      title={<Term id="hoursLeft">{t.title}</Term>}
      subtitle={startValid ? t.asOf(fmt.date(period.start)) : undefined}
      icon="wallet"
      actions={
        <Button size="sm" variant="ghost" className="-mr-1.5 -mt-1" title={t.updateTitle} onClick={() => setCheckIn(true)}>
          {t.update}
        </Button>
      }
    >
      {stale && (
        <div className="mb-3 flex flex-col items-start gap-2 rounded-lg bg-surface-2 px-3 py-2.5">
          <p className="flex items-start gap-2 text-[13px] text-ink-2 text-pretty">
            <Icon name="clock" size={15} className="mt-0.5 shrink-0 text-ink-3" />
            {t.stale(yearOf(period.start) === yearOf(today) ? fmt.dateShort(period.start) : fmt.date(period.start))}
          </p>
          <Button size="sm" onClick={() => setCheckIn(true)}>
            {t.staleAction}
          </Button>
        </div>
      )}

      <BudgetFields value={value} onChange={onChange} />

      <div className="tabular mt-3 flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-surface-2 px-3 py-2 text-[13px]">
        <span className="text-ink-2">{t.total}</span>
        <span className="text-right">
          <span className="font-semibold text-ink">{fmt.hours(total)}</span>
          {averageDay > 0 && total > 0 && <span className="ml-2 text-ink-3">{t.approxDays(fmt.days(total / averageDay))}</span>}
        </span>
      </div>

      {total > 0 ? <BudgetOrder remote={budget.remote} onsite={budget.onsite} className="mt-3" /> : <p className="mt-2 text-xs text-ink-3">{t.empty}</p>}

      <CheckInDialog open={checkIn} onClose={() => setCheckIn(false)} />
    </Card>
  );
}
