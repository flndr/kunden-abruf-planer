import { useMemo, useState, type ReactNode } from 'react';
import { todayISO, weekdayOf, type Entry } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { usePlanResult } from '../../store/result';
import { useUi } from '../../store/ui';
import { Button, IconButton } from '../../ui/controls';
import { cx } from '../../ui/cx';
import { Icon, type IconName } from '../../ui/Icon';
import { Card, categoryIcon, Swatch } from '../../ui/layout';
import { defaultDraft, issuesByEntry, lastDate, workdaysByEntry, type EntryIssues } from './model';
import { useRemoveEntry } from './useRemoveEntry';

/** "Entries" card: list of time off / on-site / internal entries with add, edit and delete. */
export function EntriesSection() {
  const { m } = useI18n();
  const t = m.entries;
  const entries = usePlan((s) => s.entries);
  const period = usePlan((s) => s.period);
  const openEditor = useUi((s) => s.openEditor);
  const remove = useRemoveEntry();
  const result = usePlanResult();
  const [showPast, setShowPast] = useState(false);
  const today = todayISO();

  const workdays = useMemo(() => workdaysByEntry(result.days), [result.days]);
  const issues = useMemo(() => issuesByEntry(result.issues, entries), [result.issues, entries]);

  // Fold away finished entries only while the project is running; for a project that
  // is over (or not started) every entry is equally relevant.
  const running = period.start < today && period.end >= today;
  const isPast = (e: Entry) => running && lastDate(e, period.end) < today;
  const past = entries.filter(isPast);
  const current = entries.filter((e) => !isPast(e));

  const add = () => openEditor(defaultDraft(period, result.days, today));
  const row = (e: Entry, faded = false) => (
    <EntryRow
      key={e.id}
      entry={e}
      faded={faded}
      workdays={workdays.get(e.id) ?? { count: 0, days: 0 }}
      issues={issues.get(e.id)}
      onEdit={() => {
        const { id, ...draft } = e;
        openEditor(draft, id);
      }}
      onDelete={() => remove(e)}
    />
  );

  return (
    <Card
      id="entries"
      title={t.title}
      subtitle={t.subtitle}
      icon="calendar"
      actions={
        entries.length > 0 && (
          <Button size="sm" variant="primary" icon="plus" onClick={add} className="no-print">
            {t.add}
          </Button>
        )
      }
    >
      {entries.length === 0 ? (
        <EmptyState onAdd={add} />
      ) : (
        <>
          {past.length > 0 && (
            <button
              type="button"
              onClick={() => setShowPast((x) => !x)}
              aria-expanded={showPast}
              className="no-print -ml-1 mb-1 inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-[13px] text-ink-2 hover:text-ink"
            >
              <Icon name="chevronRight" size={14} className={cx('transition-transform', showPast && 'rotate-90')} />
              {showPast ? t.hidePast : t.showPast(past.length)}
            </button>
          )}
          <ul className="-mx-2 divide-y divide-line">
            {showPast && past.map((e) => row(e, true))}
            {current.map((e) => row(e))}
          </ul>
        </>
      )}
    </Card>
  );
}

/* ---------- row ---------- */

interface RowProps {
  entry: Entry;
  /** occurrences + working days (½ on 24.12./31.12.) */
  workdays: { count: number; days: number };
  issues?: EntryIssues;
  faded?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function EntryRow({ entry, workdays, issues, faded, onEdit, onDelete }: RowProps) {
  const { m, fmt } = useI18n();
  const t = m.entries;
  const typeName = m.common.entryType[entry.type];
  const isRange = entry.end !== undefined && entry.end > entry.start;
  const when = isRange ? fmt.range(entry.start, entry.end!) : fmt.date(entry.start);
  const what = `${typeName}, ${when}`;

  const issueLines: string[] = [];
  if (issues?.noEffect) issueLines.push(t.issue.noEffect);
  if (issues?.overlap.length) {
    issueLines.push(issues.overlap.length === 1 ? t.issue.overlapOn(fmt.dateShort(issues.overlap[0])) : t.issue.overlapDays(issues.overlap.length));
  }
  if (issues?.exceeds.length) {
    issueLines.push(issues.exceeds.length === 1 ? t.issue.exceedsOn(fmt.dateShort(issues.exceeds[0])) : t.issue.exceedsDays(issues.exceeds.length));
  }

  return (
    <li className={cx('flex items-start gap-3 px-2 py-2.5', faded && 'opacity-60')}>
      <span className="relative mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-ink-2">
        <Icon name={categoryIcon[entry.type]} size={16} />
        <Swatch category={entry.type} className="absolute -bottom-0.5 -right-0.5 ring-2 ring-surface" />
      </span>

      <button type="button" onClick={onEdit} className="min-w-0 flex-1 rounded-md text-left">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 font-medium text-ink">{typeName}</span>
          {entry.note && <span className="min-w-0 truncate text-[13px] text-ink-3">{entry.note}</span>}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-2">
          <span className="tabular">{when}</span>
          {isRange && <span className="tabular text-ink-3">· {m.common.unit.workdays(workdays.days, fmt.num(workdays.days))}</span>}
          {entry.weekly && (
            <Badge icon="repeat" title={t.timesTitle(workdays.count)}>
              {t.everyWeekday(m.common.weekdaysLong[weekdayOf(entry.start)])}
              <span className="tabular text-ink-3">· {t.times(workdays.count)}</span>
            </Badge>
          )}
          {entry.type === 'internal' && <Badge icon="clock">{entry.hours ? fmt.hours(entry.hours) : t.allDay}</Badge>}
        </span>
        {issueLines.map((line) => (
          <span key={line} className="mt-1 flex items-start gap-1.5 text-xs text-ink-2">
            <Icon name="alert" size={13} className="mt-px shrink-0 text-warning" />
            {line}
          </span>
        ))}
      </button>

      <span className="no-print flex shrink-0 items-center">
        <IconButton icon="pencil" size="sm" label={t.editLabel(what)} onClick={onEdit} />
        <IconButton icon="trash" size="sm" label={t.deleteLabel(what)} onClick={onDelete} className="hover:text-critical" />
      </span>
    </li>
  );
}

function Badge({ icon, children, title }: { icon: IconName; children: ReactNode; title?: string }) {
  return (
    <span title={title} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-px text-xs text-ink-2">
      <Icon name={icon} size={12} className="text-ink-3" />
      {children}
    </span>
  );
}

/* ---------- empty state ---------- */

function EmptyState({ onAdd }: { onAdd: () => void }) {
  const { m } = useI18n();
  const t = m.entries;
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-8 text-center">
      <div className="mb-3 flex gap-1.5" aria-hidden>
        {(['vacation', 'onsite', 'internal'] as const).map((c) => (
          <span key={c} className="relative flex size-9 items-center justify-center rounded-xl bg-surface-2 text-ink-3">
            <Icon name={categoryIcon[c]} size={16} />
            <Swatch category={c} className="absolute -bottom-0.5 -right-0.5 ring-2 ring-surface" />
          </span>
        ))}
      </div>
      <p className="font-medium text-ink">{t.empty.title}</p>
      <p className="mt-1 max-w-md text-[13px] text-ink-3">{t.empty.body}</p>
      <Button variant="primary" icon="plus" className="no-print mt-4" onClick={onAdd}>
        {t.add}
      </Button>
    </div>
  );
}
