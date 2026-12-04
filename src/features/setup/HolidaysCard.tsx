import { Fragment, useMemo, useState } from 'react';
import { holidayName, listHalfDays, listHolidays, weekdayOf, REGIONS, type Region } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { Button, Checkbox, Field, Select } from '../../ui/controls';
import { cx } from '../../ui/cx';
import { Icon } from '../../ui/Icon';
import { Card } from '../../ui/layout';
import { Term } from '../../ui/Term';

/** Mariä Himmelfahrt: a public holiday in Bavaria only in predominantly Catholic municipalities. */
const ASSUMPTION = 'MARIAHIMMELFAHRT';
const isBavaria = (r: Region) => r === 'BY' || r === 'AUGSBURG';

/** Show this many rows while collapsed; collapse only when it saves more than two rows. */
const COLLAPSED = 6;

/** Region (Bundesland) and the period's holidays with a "counts as a day off" checkbox each. */
export function HolidaysCard() {
  const { m, fmt, lang } = useI18n();
  const t = m.setup.holidays;
  const region = usePlan((s) => s.holidays.region);
  const excluded = usePlan((s) => s.holidays.excluded);
  const period = usePlan((s) => s.period);
  const setRegion = usePlan((s) => s.setRegion);
  const setHolidayExcluded = usePlan((s) => s.setHolidayExcluded);
  const [expanded, setExpanded] = useState(false);

  // Public holidays plus the half working days (24.12./31.12., owner rule), in date order.
  const list = useMemo(
    () =>
      [
        ...listHolidays(region, period.start, period.end).map((h) => ({ ...h, half: false })),
        ...listHalfDays(period.start, period.end).map((h) => ({ ...h, half: true })),
      ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    [region, period.start, period.end],
  );
  const workdayList = list.filter((h) => !h.half && weekdayOf(h.date) < 5);
  const anyHalf = list.some((h) => h.half && weekdayOf(h.date) < 5);
  const counted = workdayList.filter((h) => !excluded.includes(h.id)).length;
  const multiYear = list.length > 0 && list[0].date.slice(0, 4) !== list[list.length - 1].date.slice(0, 4);
  const collapsible = list.length > COLLAPSED + 2;
  const shown = collapsible && !expanded ? list.slice(0, COLLAPSED) : list;

  const changeRegion = (next: Region) => {
    const prev = region;
    setRegion(next);
    // Default: 15 Aug does not count in Bavaria (legacy behaviour – only Catholic-majority
    // municipalities have it off). Augsburg (Catholic majority) and e.g. Saarland count it.
    if (prev !== next) setHolidayExcluded(ASSUMPTION, next === 'BY');
  };

  return (
    <Card title={<Term id="holiday">{t.title}</Term>} icon="flag">
      <Field label={t.region}>
        {(id) => (
          <Select id={id} value={region} onChange={(e) => changeRegion(e.target.value as Region)}>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {m.common.region[r]}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[13px] font-medium text-ink-2">{t.listTitle}</h3>
          {workdayList.length > 0 && <span className="tabular text-xs text-ink-3">{t.counted(counted, workdayList.length)}</span>}
        </div>

        {list.length === 0 ? (
          <p className="mt-2 text-xs text-ink-3">{t.none}</p>
        ) : (
          <>
            <ul className="mt-2 space-y-2">
              {shown.map((h, i) => {
                const year = h.date.slice(0, 4);
                const newYear = multiYear && (i === 0 || shown[i - 1].date.slice(0, 4) !== year);
                const weekend = weekdayOf(h.date) >= 5;
                const date = <span className="tabular inline-block w-[13ch] shrink-0 whitespace-nowrap text-[13px] text-ink-2">{fmt.dateWeekday(h.date)}</span>;
                const name = holidayName(h.id, lang);
                return (
                  <Fragment key={`${h.date}-${h.id}`}>
                    {newYear && <li className="pt-1 text-xs font-medium text-ink-3">{year}</li>}
                    {weekend ? (
                      <li className="flex items-start gap-2.5 text-sm text-ink-3">
                        <span className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span className="flex min-w-0 gap-2">
                          <span className="tabular inline-block w-[13ch] shrink-0 whitespace-nowrap text-[13px]">{fmt.dateWeekday(h.date)}</span>
                          <span>
                            {name} <span className="text-xs">({t.weekend})</span>
                          </span>
                        </span>
                      </li>
                    ) : (
                      <li>
                        <Checkbox
                          checked={!excluded.includes(h.id)}
                          onChange={(on) => setHolidayExcluded(h.id, !on)}
                          label={
                            <span className="flex min-w-0 gap-2">
                              {date}
                              <span className="min-w-0">
                                {name}
                                {h.half && (
                                  <span className="ml-1.5 inline-block rounded bg-surface-2 px-1 py-px align-[1px] text-[11px] font-medium text-ink-2">{t.halfTag}</span>
                                )}
                              </span>
                            </span>
                          }
                          description={h.id === ASSUMPTION && isBavaria(region) ? <span className="mt-1 block">{t.catholic}</span> : undefined}
                        />
                      </li>
                    )}
                  </Fragment>
                );
              })}
            </ul>
            {collapsible && (
              <Button size="sm" variant="ghost" className="-ml-2.5 mt-1.5" onClick={() => setExpanded((x) => !x)} aria-expanded={expanded}>
                {expanded ? t.showLess : t.showAll(list.length)}
                <Icon name="chevronDown" size={14} className={cx('transition-transform', expanded && 'rotate-180')} />
              </Button>
            )}
            {workdayList.length > 0 && <p className="mt-2 text-xs text-ink-3">{t.hint}</p>}
            {anyHalf && <p className="mt-1.5 text-xs text-ink-3">{t.halfHint}</p>}
          </>
        )}
      </div>
    </Card>
  );
}
