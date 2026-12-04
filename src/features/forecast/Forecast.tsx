import type { IssueCode } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlanResult } from '../../store/result';
import { Card, StatusPill } from '../../ui/layout';
import { BurnDownCard } from './BurnDownChart';
import { ENTRY_ISSUES, healthOf } from './derive';
import { Notices } from './Notices';
import { Tiles } from './Tiles';
import { Verdict, verdictView } from './Verdict';

/**
 * "Answer first" (docs/PLAN.md §2–§3): verdict + hero balance, the four legacy tiles,
 * notices, then the burn-down chart. Invalid inputs replace everything with one clear message.
 */
export function Forecast() {
  const result = usePlanResult();
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const health = healthOf(result);
  const view = verdictView(result, health, i18n);
  const ok = health === 'ok';
  const first = result.days[0]?.date;
  const last = result.days[result.days.length - 1]?.date;

  // Codes the verdict already explains are not repeated as notices; while the plan can't be
  // computed (invalid dates / no working hours), entry hints are noise and stay hidden too.
  const hide: IssueCode[] =
    health === 'invalid'
      ? ['endBeforeStart', ...ENTRY_ISSUES]
      : health === 'noWeek'
        ? ['weekZero', ...ENTRY_ISSUES]
        : result.verdict === 'overbooked'
          ? ['onsiteOverbooked']
          : [];

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <Card
        id="forecast"
        title={m.forecast.title}
        icon="wallet"
        subtitle={ok && first && last ? fmt.range(first, last) : undefined}
        actions={<StatusPill status={view.status}>{view.label}</StatusPill>}
      >
        <Verdict view={view} howLabel={ok ? m.forecast.howCalculated : undefined} />
        {ok && <Tiles result={result} className="mt-5" />}
        <Notices issues={result.issues} hide={hide} className="mt-4 border-t border-line pt-3" />
      </Card>
      {ok && <BurnDownCard result={result} />}
    </div>
  );
}
