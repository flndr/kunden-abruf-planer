import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { Field, NumberField, Segmented } from '../../ui/controls';
import { Swatch, type Category } from '../../ui/layout';
import { Term } from '../../ui/Term';
import { roundHours, switchMode, withShare, withTotal, type BudgetValue } from './budget';

/** Everything the budget inputs edit. Controlled, so the setup guide can use it on a draft. */
export type { BudgetValue };

export interface BudgetFieldsProps {
  value: BudgetValue;
  onChange: (next: BudgetValue) => void;
}

function KeyLabel({ category, children }: { category: Category; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Swatch category={category} />
      {children}
    </span>
  );
}

/**
 * Budget inputs with the mode switch: "remote + on-site hours" or "total + on-site share %".
 * Switching the mode never changes the hours; only edits in share mode re-split the total
 * (features/setup/budget.ts). Reads no store – used by BudgetCard, the check-in and the guide.
 */
export function BudgetFields({ value, onChange }: BudgetFieldsProps) {
  const { m, fmt } = useI18n();
  const t = m.setup.fields;
  const c = m.common.category;
  const h = m.common.unit.h;

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        size="sm"
        className="w-full"
        ariaLabel={t.mode}
        value={value.mode}
        onChange={(mode) => onChange(switchMode(value, mode))}
        options={[
          { value: 'split', label: t.modeSplit, title: t.modeSplitTitle },
          { value: 'share', label: t.modeShare, title: t.modeShareTitle },
        ]}
      />

      {value.mode === 'split' ? (
        <div className="grid grid-cols-2 gap-3">
          <Field
            label={
              <KeyLabel category="remote">
                <Term id="remote">{c.remote}</Term>
              </KeyLabel>
            }
          >
            {(id) => (
              <NumberField id={id} value={value.remote} onChange={(remote) => onChange({ ...value, remote })} step={0.25} unit={h} steppers={false} />
            )}
          </Field>
          <Field
            label={
              <KeyLabel category="onsite">
                <Term id="onsite">{c.onsite}</Term>
              </KeyLabel>
            }
          >
            {(id) => (
              <NumberField id={id} value={value.onsite} onChange={(onsite) => onChange({ ...value, onsite })} step={0.25} unit={h} steppers={false} />
            )}
          </Field>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.total}>
              {(id) => (
                <NumberField
                  id={id}
                  value={roundHours(value.remote + value.onsite)}
                  onChange={(total) => onChange(withTotal(value, total))}
                  step={0.25}
                  unit={h}
                  steppers={false}
                />
              )}
            </Field>
            <Field
              label={
                <KeyLabel category="onsite">
                  <Term id="onsite">{t.share}</Term>
                </KeyLabel>
              }
            >
              {(id) => (
                <NumberField
                  id={id}
                  value={value.onsiteShare}
                  onChange={(share) => onChange(withShare(value, share))}
                  step={5}
                  min={0}
                  max={100}
                  unit={t.percent}
                  steppers={false}
                />
              )}
            </Field>
          </div>
          {/* The derived hours – exactly what the engine gets. */}
          <p aria-live="polite" className="tabular flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] text-ink-2">
            <span className="sr-only">{t.derived}:</span>
            <span aria-hidden className="text-ink-3">
              =
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Swatch category="onsite" />
              <span>
                <span className="font-semibold text-ink">{fmt.hours(value.onsite)}</span> {c.onsite}
              </span>
            </span>
            <span aria-hidden className="text-ink-3">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Swatch category="remote" />
              <span>
                <span className="font-semibold text-ink">{fmt.hours(value.remote)}</span> {c.remote}
              </span>
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
