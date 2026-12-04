import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useI18n, type Messages } from '../i18n';
import { cx } from './cx';
import { Icon } from './Icon';
import { Floating } from './overlay';

export type TermId = keyof Messages['common']['glossary'];

interface TermProps {
  /** Glossary entry (m.common.glossary). */
  id: TermId;
  /** Visible text – rendered with a dotted underline. Omit for a small (?) icon button. */
  children?: ReactNode;
  className?: string;
}

/**
 * Explains a domain term in place: click / tap / Enter opens a small popover with the
 * glossary title and 1–2 sentences. It is a <button>, so never put it inside another
 * interactive element (buttons, Segmented options, links).
 */
export function Term({ id, children, className }: TermProps) {
  const { m } = useI18n();
  const g = m.common.glossary[id];
  const ref = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  // Floating closes on any outside pointerdown – including the one on this button. Without
  // this guard the following click would immediately reopen it.
  const closedAt = useRef(0);
  const close = useCallback(() => {
    closedAt.current = Date.now();
    setAnchor(null);
  }, []);

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-expanded={!!anchor}
        aria-label={children ? undefined : m.common.explain(g.title)}
        onClick={(e) => {
          e.preventDefault(); // inside a <label>: don't focus the field
          if (anchor) return close();
          if (Date.now() - closedAt.current < 300) return;
          setAnchor(ref.current!.getBoundingClientRect());
        }}
        className={cx(
          'rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          children
            ? 'cursor-help text-left underline decoration-ink-3 decoration-dotted underline-offset-[3px] hover:decoration-ink'
            : 'inline-grid size-5 shrink-0 place-items-center align-middle text-ink-3 hover:text-ink',
          className,
        )}
      >
        {children ?? <Icon name="help" size={14} />}
      </button>
      {anchor && (
        <Floating anchor={anchor} onDismiss={close} container={ref.current?.closest('dialog')} role="dialog" ariaLabel={g.title} className="w-72 max-w-[calc(100vw-1rem)] p-3 text-left">
          <p className="text-[13px] font-semibold text-ink">{g.title}</p>
          <p className="mt-1 text-[13px] leading-relaxed font-normal text-ink-2 text-pretty">{g.body}</p>
        </Floating>
      )}
    </>
  );
}
