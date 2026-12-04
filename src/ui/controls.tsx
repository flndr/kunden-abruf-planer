import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';

/* ---------- Button ---------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
}

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:opacity-90 shadow-sm',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-2 hover:border-line-strong',
  ghost: 'text-ink-2 hover:text-ink hover:bg-surface-2',
  danger: 'text-critical hover:bg-critical-bg',
  /** Quiet filled control – same ground as Segmented (header). */
  soft: 'bg-surface-2 text-ink-2 hover:bg-surface-3 hover:text-ink',
};

export function Button({ variant = 'secondary', size = 'md', icon, iconRight, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-45',
        size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-9 px-3.5 text-sm',
        variantClass[variant],
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 14 : 16} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === 'sm' ? 14 : 16} />}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
}

export function IconButton({ icon, label, size = 'md', variant = 'ghost', className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-45',
        size === 'sm' ? 'size-7' : 'size-9',
        variantClass[variant],
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={size === 'sm' ? 15 : 17} />
    </button>
  );
}

/* ---------- Field wrapper ---------- */

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: (id: string) => ReactNode;
  className?: string;
  /** Label left, control right (compact rows in the sidebar). */
  inline?: boolean;
}

export function Field({ label, hint, error, children, className, inline }: FieldProps) {
  const id = useId();
  return (
    <div className={cx(inline ? 'flex items-center justify-between gap-3' : 'flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cx('text-[13px] text-ink-2', inline && 'min-w-0 flex-1')}>
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="text-xs text-critical">{error}</p>
      ) : hint ? (
        <p className={cx('text-xs text-ink-3', inline && 'hidden')}>{hint}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  'h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 hover:border-line-strong focus:border-focus focus-visible:outline-none';

/* ---------- NumberField ---------- */

interface NumberFieldProps {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  ariaLabel?: string;
  className?: string;
  /** Show −/+ stepper buttons. */
  steppers?: boolean;
  invalid?: boolean;
  disabled?: boolean;
}

const toText = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100) : '');
const parseNum = (s: string) => {
  const v = Number.parseFloat(s.replace(',', '.').trim());
  return Number.isFinite(v) ? v : null;
};

/**
 * Decimal input that accepts "7,5" and "7.5", commits numbers only (never NaN),
 * and keeps the user's text while typing.
 */
export function NumberField({ id, value, onChange, step = 0.25, min = 0, max, unit, ariaLabel, className, steppers = true, invalid, disabled }: NumberFieldProps) {
  const [text, setText] = useState(toText(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(toText(value));
  }, [value, focused]);

  const clamp = (v: number) => Math.min(max ?? Infinity, Math.max(min, v));
  const commit = (v: number) => {
    const c = clamp(v);
    if (c !== value) onChange(c);
  };
  const bump = (dir: 1 | -1) => {
    const next = clamp(Math.round((value + dir * step) / step) * step);
    onChange(next);
    setText(toText(next));
  };

  return (
    <div className={cx('relative flex items-center', className)}>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        value={text}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          setFocused(false);
          const v = parseNum(text);
          if (v === null) setText(toText(value));
          else {
            commit(v);
            setText(toText(clamp(v)));
          }
        }}
        onChange={(e) => {
          setText(e.target.value);
          const v = parseNum(e.target.value);
          if (v !== null && v >= min && (max === undefined || v <= max)) commit(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            bump(1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            bump(-1);
          } else if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        className={cx(
          inputBase,
          'tabular text-right',
          // E1: the unit sits a narrow gap after the value (1-char units: h, %; mono, so 1ch wide)
          steppers ? 'pl-8 pr-8' : unit ? 'pr-[calc(0.625rem+1ch+3px)]' : '',
          invalid && 'border-critical focus:border-critical',
        )}
      />
      {unit && !steppers && <span className="tabular pointer-events-none absolute right-2.5 text-sm text-ink-3">{unit}</span>}
      {steppers && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            disabled={disabled || value <= min}
            onClick={() => bump(-1)}
            className="absolute left-1 flex size-7 items-center justify-center rounded-md text-ink-3 hover:bg-surface-2 hover:text-ink disabled:opacity-30"
          >
            <Icon name="minus" size={14} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            disabled={disabled || (max !== undefined && value >= max)}
            onClick={() => bump(1)}
            className="absolute right-1 flex size-7 items-center justify-center rounded-md text-ink-3 hover:bg-surface-2 hover:text-ink disabled:opacity-30"
          >
            <Icon name="plus" size={14} />
          </button>
        </>
      )}
    </div>
  );
}

/* ---------- DateField: text input in the app language + calendar popover ---------- */

export { DateField, dateGridClass } from './DateField';

/* ---------- Select (native) ---------- */

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cx('relative', className)}>
      <select {...rest} className={cx(inputBase, 'appearance-none pr-8')}>
        {children}
      </select>
      <Icon name="chevronDown" size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3" />
    </div>
  );
}

/* ---------- Checkbox & Switch ---------- */

interface CheckProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({ checked, onChange, label, description, disabled, className }: CheckProps) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-2.5 text-sm', disabled && 'cursor-default opacity-50', className)}>
      <span className="relative mt-0.5 flex size-4 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          className="peer absolute inset-0 cursor-pointer appearance-none rounded border border-line-strong bg-surface checked:border-primary checked:bg-primary"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <Icon name="check" size={12} strokeWidth={3} className="pointer-events-none relative hidden text-on-primary peer-checked:block" />
      </span>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="text-ink">{label}</span>}
          {description && <span className="block text-xs text-ink-3">{description}</span>}
        </span>
      )}
    </label>
  );
}

export function Switch({ checked, onChange, label, description, disabled, className }: CheckProps) {
  return (
    <label className={cx('flex cursor-pointer items-center justify-between gap-3 text-sm', disabled && 'cursor-default opacity-50', className)}>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="text-ink">{label}</span>}
          {description && <span className="block text-xs text-ink-3">{description}</span>}
        </span>
      )}
      <span className="relative inline-flex h-5 w-9 shrink-0">
        <input
          type="checkbox"
          role="switch"
          className="peer absolute inset-0 cursor-pointer appearance-none rounded-full bg-surface-3 transition-colors checked:bg-primary"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="pointer-events-none absolute left-0.5 top-0.5 size-4 rounded-full bg-surface shadow transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

/* ---------- Segmented control ---------- */

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; icon?: IconName; title?: string }[];
  ariaLabel: string;
  size?: ButtonSize;
  className?: string;
}

export function Segmented<T extends string>({ value, onChange, options, ariaLabel, size = 'md', className }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cx('inline-flex rounded-lg bg-surface-2 p-0.5', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2 text-xs' : 'h-8 px-3 text-[13px]',
              active ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink',
            )}
          >
            {o.icon && <Icon name={o.icon} size={size === 'sm' ? 13 : 15} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const inputClass = inputBase;
