import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { IconButton } from './controls';

/* ---------- useMediaQuery ---------- */

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

/** True below the `sm` breakpoint – popovers become bottom sheets there. */
export const useIsMobile = () => useMediaQuery('(max-width: 639px)');

/* ---------- Dialog (native <dialog>, bottom sheet on mobile) ---------- */

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  closeLabel: string;
  className?: string;
  /** Close on a click beside the dialog (default). Off for dialogs that hold unsaved input, e.g. the setup guide. */
  closeOnBackdrop?: boolean;
}

export function Dialog({ open, onClose, title, children, footer, closeLabel, className, closeOnBackdrop = true }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === ref.current) onClose(); // backdrop
      }}
      className={cx(
        'm-0 w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-black/40',
        'max-sm:mt-auto max-sm:max-h-[90dvh]',
        'sm:m-auto sm:w-[min(32rem,calc(100vw-2rem))]',
        className,
      )}
    >
      {open && (
        <div className="flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-pop sm:rounded-2xl">
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <h2 className="text-[15px] font-semibold">{title}</h2>
            <IconButton icon="x" label={closeLabel} size="sm" onClick={onClose} />
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

/* ---------- Floating panel anchored to a rect ---------- */

interface FloatingProps {
  /** Viewport rect to anchor to (e.g. a day cell's getBoundingClientRect()). */
  anchor: DOMRect | { left: number; top: number; width: number; height: number };
  children: ReactNode;
  className?: string;
  /** Preferred side. Flips when there is no room. */
  placement?: 'bottom' | 'top' | 'right';
  /** Pointer-transparent (tooltips). */
  passive?: boolean;
  onDismiss?: () => void;
  role?: string;
  ariaLabel?: string;
  gap?: number;
  /**
   * Portal target. Pass the open <dialog> the trigger sits in (`el.closest('dialog')`):
   * a modal dialog is in the top layer, so a panel portalled to <body> would be hidden behind it.
   */
  container?: Element | null;
}

/**
 * Positions children next to `anchor`, clamped to the viewport. Rendered in a portal.
 * With `onDismiss`: closes on outside pointerdown and Escape (the Escape does not also close
 * a surrounding dialog).
 */
export function Floating({ anchor, children, className, placement = 'bottom', passive, onDismiss, role, ariaLabel, gap = 8, container }: FloatingProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  // Re-measure when the panel's own size changes (content growing/shrinking).
  const [size, setSize] = useState('');

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setSize(`${el.offsetWidth}x${el.offsetHeight}`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const m = 8;
    let left: number;
    let top: number;
    if (placement === 'right') {
      left = anchor.left + anchor.width + gap;
      if (left + w > vw - m) left = anchor.left - w - gap;
      top = anchor.top + anchor.height / 2 - h / 2;
    } else {
      left = anchor.left + anchor.width / 2 - w / 2;
      const below = anchor.top + anchor.height + gap;
      const above = anchor.top - h - gap;
      top = placement === 'bottom' ? (below + h > vh - m && above > m ? above : below) : above < m ? below : above;
    }
    left = Math.max(m, Math.min(left, vw - w - m));
    top = Math.max(m, Math.min(top, vh - h - m));
    setPos({ left, top });
  }, [anchor.left, anchor.top, anchor.width, anchor.height, placement, gap, size]);

  useEffect(() => {
    if (!onDismiss) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onDismiss();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); // keeps a surrounding <dialog> open (no "cancel")
      onDismiss();
    };
    const onScroll = () => onDismiss();
    // Defer so the opening click does not immediately close it.
    const t = window.setTimeout(() => {
      document.addEventListener('pointerdown', onDown, true);
      window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    }, 0);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [onDismiss]);

  return createPortal(
    <div
      ref={ref}
      role={role}
      aria-label={ariaLabel}
      style={{ position: 'fixed', left: pos?.left ?? -9999, top: pos?.top ?? -9999, zIndex: 50 }}
      className={cx(
        'rounded-xl border border-line bg-surface text-ink shadow-pop',
        passive && 'pointer-events-none',
        !pos && 'invisible',
        className,
      )}
    >
      {children}
    </div>,
    container ?? document.body,
  );
}

/* ---------- Bottom sheet (mobile alternative to Floating) ---------- */

export function Sheet({ children, onDismiss, ariaLabel }: { children: ReactNode; onDismiss: () => void; ariaLabel?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDismiss();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onDismiss]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40" onPointerDown={(e) => e.target === e.currentTarget && onDismiss()}>
      <div role="dialog" aria-label={ariaLabel} className="max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-pop">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-surface-3" />
        {children}
      </div>
    </div>,
    document.body,
  );
}
