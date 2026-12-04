import type { ReactNode } from 'react';
import { cx } from './cx';
import { Icon, type IconName } from './Icon';

/* ---------- Card / Section ---------- */

interface CardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: IconName;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}

/** A surface with an optional header row. Used for every main section and sidebar group. */
export function Card({ title, subtitle, icon, actions, children, className, bodyClassName, id }: CardProps) {
  return (
    <section id={id} className={cx('rounded-2xl border border-line bg-surface', className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
          <div className="min-w-0">
            {title && (
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-ink">
                {icon && <Icon name={icon} size={16} className="text-ink-3" />}
                {title}
              </h2>
            )}
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
        </header>
      )}
      <div className={cx('px-4 pb-4 sm:px-5', title || actions ? 'pt-3' : 'pt-4', bodyClassName)}>{children}</div>
    </section>
  );
}

/* ---------- Category swatches ---------- */

export type Category = 'remote' | 'onsite' | 'internal' | 'vacation';

export const categoryBg: Record<Category, string> = {
  remote: 'bg-remote',
  onsite: 'bg-onsite',
  internal: 'bg-internal',
  vacation: 'hatch-vacation',
};

export const categoryIcon: Record<Category, IconName> = {
  remote: 'home',
  onsite: 'building',
  internal: 'users',
  vacation: 'palm',
};

/** Small colour key next to a label (text never wears the category colour). */
export function Swatch({ category, className, shape = 'square' }: { category: Category; className?: string; shape?: 'square' | 'dot' | 'line' }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block shrink-0',
        shape === 'dot' && 'size-2.5 rounded-full',
        shape === 'square' && 'size-3 rounded-[3px]',
        shape === 'line' && 'h-[3px] w-3 rounded-full',
        categoryBg[category],
        className,
      )}
    />
  );
}

/* ---------- Status pill ---------- */

export type Status = 'good' | 'warning' | 'critical' | 'neutral';

/** Tinted surface + fine edge + status ink (owner's choice "A – Ampel, getönt"). */
const statusClass: Record<Status, string> = {
  good: 'border border-good-line bg-good-bg text-good',
  warning: 'border border-warning-line bg-warning-bg text-warning',
  critical: 'border border-critical-line bg-critical-bg text-critical',
  neutral: 'border border-transparent bg-surface-2 text-ink-2',
};

export const statusIcon: Record<Status, IconName> = {
  good: 'checkCircle',
  warning: 'alert',
  critical: 'alertCircle',
  neutral: 'info',
};

/** Status is always icon + label + colour, never colour alone. */
export function StatusPill({ status, children, className }: { status: Status; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', statusClass[status], className)}>
      <Icon name={statusIcon[status]} size={14} />
      {children}
    </span>
  );
}

export function statusClasses(status: Status): string {
  return statusClass[status];
}

/* ---------- Misc ---------- */

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line bg-surface-2 px-1 font-sans text-[11px] text-ink-2">{children}</kbd>;
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cx('border-0 border-t border-line', className)} />;
}
