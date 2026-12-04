import { useMemo, useState, type ReactNode } from 'react';
import { LogoMark } from '../../app/Header';
import { computePlan, dayWeight, isISODate, REGIONS, todayISO, WEEKDAYS, type PlanInput, type Region } from '../../engine';
import { useI18n } from '../../i18n';
import { Button, DateField, dateGridClass, Field, NumberField, Segmented, Select } from '../../ui/controls';
import { Icon, type IconName } from '../../ui/Icon';
import { StatusPill, Swatch } from '../../ui/layout';
import { healthOf } from '../forecast/derive';
import { verdictView } from '../forecast/Verdict';
import { BudgetFields } from '../setup/BudgetFields';
import { BudgetOrder } from '../setup/BudgetOrder';
import { allEqual, planFromDraft, sameWeek, weekTotal, type GuideDraft, type GuideError } from './model';
import { Rich } from './Rich';

export type DraftPatch = Partial<GuideDraft> | ((d: GuideDraft) => Partial<GuideDraft>);

export interface StepProps {
  draft: GuideDraft;
  update: (patch: DraftPatch) => void;
  /** The current plan when re-running the guide; `null` when starting from the example. */
  base: PlanInput | null;
  /** The step's validation error, if any. */
  error: GuideError | null;
  /** The user tried to continue with an error – show errors that stay quiet until then. */
  attempted: boolean;
}

/* ---------- shared bits ---------- */

function StepHeader({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="mb-4">
      <h3 className="text-lg font-semibold leading-snug tracking-tight text-ink text-balance">{title}</h3>
      {lead && <p className="mt-1 text-sm text-ink-2 text-pretty">{lead}</p>}
    </div>
  );
}

function Problem({ tone, children }: { tone: 'warning' | 'critical'; children: ReactNode }) {
  return (
    <p role="alert" className={`mt-2.5 flex items-start gap-1.5 text-xs ${tone === 'critical' ? 'text-critical' : 'text-warning'}`}>
      <Icon name={tone === 'critical' ? 'alertCircle' : 'alert'} size={14} className="mt-px shrink-0" />
      {children}
    </p>
  );
}

/* ---------- 0 · Welcome ---------- */

const welcomeIcons: IconName[] = ['sliders', 'wallet', 'calendar'];

export function WelcomeStep({ fromExample }: { fromExample: boolean }) {
  const { m } = useI18n();
  const t = m.guide.welcome;
  return (
    <div>
      <div className="flex items-center gap-3">
        <LogoMark size={36} />
        <h3 className="text-xl font-semibold tracking-tight text-ink">{t.title}</h3>
      </div>
      <p className="mt-3 text-sm text-ink-2 text-pretty">
        <Rich text={t.lead} />
      </p>
      <ul className="mt-4 space-y-3">
        {t.points.map((p, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-ink">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-2">
              <Icon name={welcomeIcons[i] ?? 'check'} size={16} />
            </span>
            <span className="pt-1.5 text-pretty">{p}</span>
          </li>
        ))}
      </ul>
      {!fromExample && <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink-2">{t.rerun}</p>}
      <div className="mt-4 space-y-1 text-[13px] text-ink-3">
        <p className="flex items-center gap-2">
          <Icon name="lock" size={14} className="shrink-0" />
          {t.privacy}
        </p>
        <p className="flex items-center gap-2">
          <Icon name="clock" size={14} className="shrink-0" />
          {t.duration}
        </p>
      </div>
    </div>
  );
}

/* ---------- 1 · Project period ---------- */

export function PeriodStep({ draft, update, base, error }: StepProps) {
  const { m, fmt } = useI18n();
  const t = m.guide.period;
  const { start, end } = draft.period;
  const today = todayISO();
  const invalid = error === 'endBeforeStart';

  const info = useMemo(() => {
    if (error) return null;
    const { days } = computePlan(planFromDraft(draft, base));
    const workdays = days.reduce((n, d) => (d.kind === 'weekend' || d.kind === 'holiday' ? n : n + dayWeight(d)), 0);
    return t.info(fmt.num(days.length), fmt.num(workdays));
  }, [draft, base, error, t, fmt]);

  return (
    <div>
      <StepHeader title={t.title} lead={<Rich text={t.lead} />} />
      <div className={dateGridClass}>
        <Field label={t.start}>
          {(id) => <DateField id={id} value={start} onChange={(s) => update((d) => ({ period: { ...d.period, start: s } }))} invalid={invalid} />}
        </Field>
        <Field label={t.end}>
          {(id) => (
            <DateField
              id={id}
              value={end}
              min={isISODate(start) ? start : undefined}
              onChange={(e) => update((d) => ({ period: { ...d.period, end: e } }))}
              invalid={invalid}
            />
          )}
        </Field>
      </div>
      {error ? <Problem tone="critical">{m.guide.error[error]}</Problem> : <p className="tabular mt-2.5 text-xs text-ink-3">{info}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-surface-2 px-3 py-2.5">
        <p className="flex min-w-0 flex-1 basis-56 items-start gap-2 text-[13px] text-ink-2">
          <Icon name="info" size={15} className="mt-px shrink-0 text-ink-3" />
          <span className="text-pretty">{t.tip}</span>
        </p>
        {start !== today && (
          <Button size="sm" onClick={() => update((d) => ({ period: { ...d.period, start: today } }))}>
            {t.today}
          </Button>
        )}
      </div>
    </div>
  );
}

/* ---------- 2 · Hours left ---------- */

export function BudgetStep({ draft, update, error, attempted }: StepProps) {
  const { m, fmt } = useI18n();
  const t = m.guide.budget;
  const start = isISODate(draft.period.start) ? fmt.date(draft.period.start) : '–';

  return (
    <div>
      <StepHeader title={t.title} />
      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3 py-3 text-sm text-ink">
        <Icon name="info" size={16} className="mt-0.5 shrink-0 text-ink-2" />
        <p className="text-pretty">
          <Rich text={t.callout(start)} />
        </p>
      </div>
      <BudgetFields
        value={{ remote: draft.budget.remote, onsite: draft.budget.onsite, mode: draft.budgetMode, onsiteShare: draft.onsiteShare }}
        onChange={(v) => update({ budget: { remote: v.remote, onsite: v.onsite }, budgetMode: v.mode, onsiteShare: v.onsiteShare })}
      />
      {error && attempted && <Problem tone="warning">{m.guide.error[error]}</Problem>}

      <div className="mt-5 border-t border-line pt-4">
        <p className="text-[13px] font-medium text-ink-2">{t.order}</p>
        <BudgetOrder remote={draft.budget.remote} onsite={draft.budget.onsite} className="mt-2" />
      </div>
    </div>
  );
}

/* ---------- 3 · Working week & state ---------- */

type WeekMode = 'same' | 'perDay';

export function WeekStep({ draft, update, error }: StepProps) {
  const { m, fmt } = useI18n();
  const t = m.guide.week;
  const [mode, setMode] = useState<WeekMode>(() => (allEqual(draft.week) ? 'same' : 'perDay'));
  const total = weekTotal(draft.week);

  const changeMode = (next: WeekMode) => {
    setMode(next);
    // "Same every day" means it: take Monday's hours for the whole week.
    if (next === 'same') update((d) => ({ week: sameWeek(d.week.mon) }));
  };

  return (
    <div>
      <StepHeader title={t.title} lead={t.lead} />
      <Segmented
        className="w-full"
        ariaLabel={t.mode}
        value={mode}
        onChange={changeMode}
        options={[
          { value: 'same', label: t.same },
          { value: 'perDay', label: t.perDay },
        ]}
      />
      {mode === 'same' ? (
        <Field label={t.hoursPerDay} className="mt-3">
          {(id) => (
            <NumberField id={id} value={draft.week.mon} onChange={(h) => update({ week: sameWeek(h) })} step={0.25} max={24} invalid={error === 'weekZero'} className="w-40" />
          )}
        </Field>
      ) : (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {WEEKDAYS.map((day, i) => (
            <Field key={day} label={m.common.weekdaysShort[i]}>
              {(id) => (
                <NumberField
                  id={id}
                  ariaLabel={m.common.weekdaysLong[i]}
                  value={draft.week[day]}
                  onChange={(h) => update((d) => ({ week: { ...d.week, [day]: h } }))}
                  step={0.25}
                  max={24}
                  steppers={false}
                  invalid={error === 'weekZero'}
                />
              )}
            </Field>
          ))}
        </div>
      )}
      <p className="tabular mt-3 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink-2">{t.total(fmt.hours(total), fmt.hours(total / 5))}</p>
      {error && <Problem tone="warning">{m.guide.error[error]}</Problem>}

      <Field label={t.region} hint={<Rich text={t.regionHint} />} className="mt-5">
        {(id) => (
          <Select id={id} value={draft.region} onChange={(e) => update({ region: e.target.value as Region })}>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {m.common.region[r]}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}

/* ---------- 4 · Done: forecast preview + next steps ---------- */

export function DoneStep({ draft, base }: StepProps) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.guide.done;
  const plan = useMemo(() => planFromDraft(draft, base), [draft, base]);
  const result = useMemo(() => computePlan(plan), [plan]);
  const view = verdictView(result, healthOf(result), i18n);
  const range = plan.period.start <= plan.period.end ? fmt.range(plan.period.start, plan.period.end) : '–';
  const summary = t.summary(range, fmt.hours(plan.budget.remote + plan.budget.onsite), fmt.hours(result.weekTotal), m.common.region[plan.holidays.region]);

  return (
    <div>
      <StepHeader title={t.title} lead={t.lead} />
      <div className="rounded-xl border border-line bg-surface-2 p-4">
        <StatusPill status={view.status}>{view.label}</StatusPill>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-[17px] font-semibold leading-snug tracking-tight text-ink text-balance">{view.title}</p>
            <p className="mt-1 text-[13px] text-ink-2 text-pretty">{view.body}</p>
          </div>
          {view.hero && (
            <div className="shrink-0 sm:text-right">
              <p className="whitespace-nowrap text-3xl font-semibold leading-none tracking-tight text-ink">{view.hero.value}</p>
              <p className="mt-1.5 text-xs text-ink-3">{view.hero.caption}</p>
            </div>
          )}
        </div>
      </div>
      <p className="tabular mt-2 text-xs text-ink-3">{summary}</p>
      <p className="mt-1 text-xs text-ink-3">{plan.entries.length > 0 ? t.keptEntries(plan.entries.length) : t.noEntries}</p>

      <h4 className="mt-5 text-[13px] font-semibold text-ink">{t.nextTitle}</h4>
      <ul className="mt-2 space-y-2.5 text-[13px] text-ink-2">
        <NextItem mark={<><Swatch category="vacation" /><Swatch category="onsite" /></>}>
          <Rich text={t.next.calendar} />
        </NextItem>
        <NextItem mark={<Swatch category="internal" />}>
          <Rich text={t.next.internal} />
        </NextItem>
        <NextItem mark={<Icon name="help" size={15} className="text-ink-3" />}>{t.next.help}</NextItem>
      </ul>
    </div>
  );
}

function NextItem({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span aria-hidden className="mt-[3px] flex w-7 shrink-0 items-center gap-1">
        {mark}
      </span>
      <span className="min-w-0 text-pretty">{children}</span>
    </li>
  );
}
