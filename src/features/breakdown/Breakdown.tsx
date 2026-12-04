import { useId } from 'react';
import { EPSILON, type Amount } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlanResult } from '../../store/result';
import { cx } from '../../ui/cx';
import { Card, Swatch, type Category } from '../../ui/layout';
import { Term } from '../../ui/Term';

/**
 * "How the forecast is calculated" – the two legacy panels (docs/ANALYSIS.md §9.1),
 * written as arithmetic: operator · item · hours · ≈ days.
 *
 *  Budget (legacy "Abruf"):
 *      budgetTotal − onsitePlanned = budgetAfterPlanned − remote − onsiteAuto = budgetBalance
 *  Working time (legacy "Reststunden"):
 *      total − weekendsHolidays − vacation = toWork − billed − internalPlanned = benchBalance
 *
 * The "= Rest" line is budgetTotal − onsitePlanned, so every line adds up (legacy bug #17).
 */

type Op = '' | '−' | '=';

interface Line {
  op: Op;
  label: string;
  amount: Amount;
  keys?: Category[];
  /** Final result line – emphasised. */
  total?: boolean;
}

export function Breakdown() {
  const result = usePlanResult();
  const { m, fmt } = useI18n();
  const t = m.breakdown;
  const { totals, figures, averageDay } = result;

  const budgetLines: Line[] = [
    { op: '', label: t.budget.total, amount: figures.budgetTotal, keys: ['remote', 'onsite'] },
    { op: '−', label: t.budget.plannedOnsite, amount: totals.onsitePlanned, keys: ['onsite'] },
    { op: '=', label: t.budget.rest, amount: figures.budgetAfterPlanned },
    { op: '−', label: t.budget.remote, amount: totals.remote, keys: ['remote'] },
    { op: '−', label: t.budget.onsiteAuto, amount: totals.onsiteAuto, keys: ['onsite'] },
    {
      op: '=',
      label: figures.budgetBalance.hours < -EPSILON ? t.budget.balanceOver : t.budget.balance,
      amount: figures.budgetBalance,
      total: true,
    },
  ];

  const workLines: Line[] = [
    { op: '', label: t.work.total, amount: totals.total },
    // The free half of 24.12./31.12. (owner rule) is part of this line.
    { op: '−', label: result.days.some((d) => d.halfDay && !d.halfDay.excluded) ? t.work.weekendsHolidaysHalf : t.work.weekendsHolidays, amount: totals.weekendsHolidays },
    { op: '−', label: t.work.vacation, amount: totals.vacation, keys: ['vacation'] },
    { op: '=', label: t.work.toWork, amount: totals.toWork },
    { op: '−', label: t.work.billed, amount: figures.billed, keys: ['remote', 'onsite'] },
    { op: '−', label: t.work.internalPlanned, amount: totals.internalPlanned, keys: ['internal'] },
    {
      op: '=',
      label: figures.benchBalance.hours > EPSILON ? t.work.balanceBench : t.work.balance,
      amount: figures.benchBalance,
      total: true,
    },
  ];

  return (
    <Card id="breakdown" title={t.title} icon="help">
      <p className="max-w-3xl text-[13px] text-ink-2 text-pretty">
        {t.rules.order} <Term id="order" /> {t.rules.bench} <Term id="bench" /> {t.rules.days(fmt.hours(averageDay))}{' '}
        <Term id="averageDay" />
      </p>
      <div className="mt-5 grid gap-x-10 gap-y-6 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Panel title={t.budget.title} lines={budgetLines} showDays={averageDay > 0} />
        <Panel title={t.work.title} lines={workLines} showDays={averageDay > 0} />
      </div>
    </Card>
  );
}

function Panel({ title, lines, showDays }: { title: string; lines: Line[]; showDays: boolean }) {
  const { m, fmt } = useI18n();
  const t = m.breakdown;
  const id = useId();
  /** Results can be negative (over-booked, surplus); subtracted amounts are shown as magnitudes. */
  const num = (v: number, digits?: number) => (v < -EPSILON ? `−${fmt.num(-v, digits)}` : fmt.num(v, digits));
  const opLabel: Record<Op, string> = { '': '', '−': t.minus, '=': t.equals };

  return (
    <section aria-labelledby={id} className="min-w-0">
      <h3 id={id} className="text-[13px] font-semibold text-ink">
        {title}
      </h3>
      <table className="mt-1 w-full text-sm">
        <thead>
          <tr className="text-xs text-ink-3">
            <th scope="col" className="w-5 p-0">
              <span className="sr-only">{t.colOperator}</span>
            </th>
            <th scope="col" className="p-0">
              <span className="sr-only">{t.colItem}</span>
            </th>
            <th scope="col" className="pb-1.5 pl-3 text-right font-normal whitespace-nowrap">
              {t.colHours}
            </th>
            <th scope="col" className="w-16 pb-1.5 pl-3 text-right font-normal whitespace-nowrap">
              {t.colDays}
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.label} className={cx(l.op === '=' && 'border-t border-line', l.total ? 'font-semibold text-ink' : l.op === '=' ? 'font-medium text-ink' : 'text-ink')}>
              <td className="py-1.5 pr-1 align-top text-ink-3">
                <span aria-hidden>{l.op}</span>
                {l.op && <span className="sr-only">{opLabel[l.op]}</span>}
              </td>
              <th scope="row" className="py-1.5 text-left" style={{ fontWeight: 'inherit' }}>
                <span className="flex items-start gap-2">
                  <span className="mt-[3px] flex w-7 shrink-0 gap-1" aria-hidden>
                    {l.keys?.map((k) => <Swatch key={k} category={k} />)}
                  </span>
                  <span className="min-w-0">{l.label}</span>
                </span>
              </th>
              <td className="tabular py-1.5 pl-3 text-right align-top whitespace-nowrap">{num(l.amount.hours)}</td>
              <td className="tabular py-1.5 pl-3 text-right align-top whitespace-nowrap font-normal text-ink-3">
                {showDays ? num(l.amount.days, 1) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
