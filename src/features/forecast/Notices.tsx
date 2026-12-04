import type { ReactNode } from 'react';
import type { Issue, IssueCode } from '../../engine';
import { useI18n } from '../../i18n';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { statusIcon, type Status } from '../../ui/layout';
import { entriesNeedingAttention } from './derive';
import { Rich } from './Rich';

const statusText: Record<Status, string> = {
  good: 'text-good',
  warning: 'text-warning',
  critical: 'text-critical',
  neutral: 'text-ink-3',
};

/**
 * Global issues as a compact list (icon + short text). Entry-level issues collapse into one
 * line that points to the entries list. `hide` skips codes another element already explains
 * (e.g. the verdict for an over-booking or an invalid period) so nothing is said twice.
 */
export function Notices({ issues, hide = [], className }: { issues: readonly Issue[]; hide?: readonly IssueCode[]; className?: string }) {
  const { m, fmt } = useI18n();
  const t = m.forecast.notices;
  const has = (code: IssueCode) => !hide.includes(code) && issues.some((i) => i.code === code);

  const items: { key: string; status: Status; text: ReactNode }[] = [];
  if (has('endBeforeStart')) items.push({ key: 'endBeforeStart', status: 'critical', text: t.endBeforeStart });
  if (has('weekZero')) items.push({ key: 'weekZero', status: 'warning', text: t.weekZero });
  if (has('onsiteOverbooked')) {
    const amount = issues.find((i) => i.code === 'onsiteOverbooked')?.amount ?? 0;
    items.push({ key: 'onsiteOverbooked', status: 'critical', text: <Rich text={t.onsiteOverbooked(fmt.hours(amount))} /> });
  }
  const entryCount = entriesNeedingAttention(issues.filter((i) => !hide.includes(i.code)));
  if (entryCount > 0) {
    items.push({
      key: 'entries',
      status: 'warning',
      text: (
        <>
          {t.entries(entryCount)} –{' '}
          <a href="#entries" className="font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">
            {t.seeEntries}
          </a>
        </>
      ),
    });
  }
  if (items.length === 0) return null;

  return (
    <ul aria-label={t.title} className={cx('flex flex-col gap-1.5', className)}>
      {items.map((it) => (
        <li key={it.key} className="flex items-start gap-2 text-[13px] text-ink-2">
          <Icon name={statusIcon[it.status]} size={15} className={cx('mt-0.5 shrink-0', statusText[it.status])} />
          <span className="min-w-0">{it.text}</span>
        </li>
      ))}
    </ul>
  );
}
