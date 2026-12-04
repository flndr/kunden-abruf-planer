import { useId, useState, type ReactNode } from 'react';
import { isISODate } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { usePlanResult } from '../../store/result';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { useMediaQuery } from '../../ui/overlay';
import { BudgetCard } from './BudgetCard';
import { HolidaysCard } from './HolidaysCard';
import { ProjectCard } from './ProjectCard';
import { WeekCard } from './WeekCard';

/**
 * Setup sidebar (docs/PLAN.md §3 "Setup"): project period, budget, working week, holidays.
 * Desktop (lg+): always expanded in the 320px column. Below lg it sits under the
 * forecast and collapses to a one-line summary.
 */
export function SetupPanel() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const cards = (
    <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
      <ProjectCard />
      <BudgetCard />
      <WeekCard />
      <HolidaysCard />
    </div>
  );
  return isDesktop ? cards : <Collapsible>{cards}</Collapsible>;
}

function Collapsible({ children }: { children: ReactNode }) {
  const { m, fmt } = useI18n();
  const [open, setOpen] = useState(false);
  const id = useId();
  const period = usePlan((s) => s.period);
  const budget = usePlan((s) => s.budget);
  const { weekTotal, issues } = usePlanResult();
  const range =
    isISODate(period.start) && isISODate(period.end) && period.start <= period.end ? fmt.range(period.start, period.end) : '—';
  const summary = m.setup.summary(range, fmt.hours(budget.remote + budget.onsite), fmt.hours(weekTotal));
  const problem = issues.some((i) => i.code === 'endBeforeStart')
    ? m.setup.project.endBeforeStart
    : issues.some((i) => i.code === 'weekZero')
      ? m.setup.week.allZero
      : null;

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-line-strong',
          open && 'mb-3',
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-2">
          <Icon name="sliders" size={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-ink">
            {m.setup.title}
            {problem && <Icon name="alertCircle" size={15} className="text-critical" label={problem} />}
          </span>
          <span className="tabular block truncate text-[13px] text-ink-2">{summary}</span>
        </span>
        <span className="sr-only">{open ? m.setup.hide : m.setup.show}</span>
        <Icon name="chevronDown" size={16} className={cx('shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} />
      </button>
      <div id={id} hidden={!open}>
        {open && children}
      </div>
    </div>
  );
}

