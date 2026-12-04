import type { CSSProperties, ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { cx } from '../../ui/cx';
import { Swatch, type Category } from '../../ui/layout';
import { Term } from '../../ui/Term';

export interface BudgetOrderProps {
  /** Remote budget in hours (first segment). */
  remote: number;
  /** On-site budget in hours (second segment). */
  onsite: number;
  className?: string;
}

/** Hatched internal colour: "no budget left – internal time". */
const benchStyle: CSSProperties = {
  backgroundColor: 'color-mix(in srgb, var(--c-internal) 16%, transparent)',
  backgroundImage: 'repeating-linear-gradient(135deg, var(--c-internal) 0 1.5px, transparent 1.5px 4.5px)',
};

/**
 * The order of use as one horizontal bar, read left to right: remote, then on-site (segment
 * widths ∝ hours), then a hatched internal tail for "afterwards: on the bench". Below it one
 * row per step with its value – a fixed grid, so nothing wraps into odd shapes at ~280px or
 * with wide fonts. Used by BudgetCard and the setup guide.
 */
export function BudgetOrder({ remote, onsite, className }: BudgetOrderProps) {
  const { m, fmt } = useI18n();
  const t = m.setup.order;
  const c = m.common.category;
  const r = Math.max(0, remote);
  const o = Math.max(0, onsite);

  const steps: { category: Category; label: string; value: ReactNode; bench?: boolean }[] = [
    { category: 'remote', label: c.remote, value: <span className="tabular">{fmt.hours(r)}</span> },
    { category: 'onsite', label: c.onsite, value: <span className="tabular">{fmt.hours(o)}</span> },
    { category: 'internal', label: c.internal, value: <Term id="bench">{t.bench}</Term>, bench: true },
  ];

  return (
    <figure aria-label={t.label} className={cx('m-0', className)}>
      <div aria-hidden className="flex h-2.5 gap-0.5">
        {r > 0 && <span className="min-w-1.5 rounded-[3px] bg-remote" style={{ flex: `${r} 1 0` }} />}
        {o > 0 && <span className="min-w-1.5 rounded-[3px] bg-onsite" style={{ flex: `${o} 1 0` }} />}
        <span className="w-[14%] shrink-0 rounded-[3px]" style={benchStyle} />
      </div>
      <ol className="mt-2.5 flex flex-col gap-1">
        {steps.map((s, i) => (
          <li key={s.category} className="grid grid-cols-[0.75rem_auto_minmax(0,1fr)_auto] items-center gap-x-2 text-[13px]">
            <span aria-hidden className="tabular text-[11px] text-ink-3">
              {i + 1}
            </span>
            {s.bench ? <span aria-hidden className="size-2.5 rounded-[3px]" style={benchStyle} /> : <Swatch category={s.category} />}
            <span className="min-w-0 truncate text-ink">{s.label}</span>
            <span className="text-right text-ink-2">{s.value}</span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-2 text-xs text-ink-3">
        {t.caption} <Term id="order" className="-my-1" />
      </figcaption>
    </figure>
  );
}
