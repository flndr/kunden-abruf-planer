import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ISODate } from '../../engine';
import type { Selection } from './MonthGrid';
import { orderRange } from './model';

/**
 * Drag-to-select a range of days with a mouse or pen.
 *
 * - Cells are found with `elementFromPoint` + `[data-in]` (in-period day buttons carry
 *   `data-date` and `data-in`), so the drag works across months and grids.
 * - The pointer is captured only once the drag reaches a second day; a plain click
 *   therefore stays a normal button click (→ day details).
 * - Touch is deliberately ignored: a finger drag must keep scrolling the page. On touch
 *   devices ranges are picked with the explicit "Select range" mode (tap first + last day),
 *   handled by the section's click logic.
 */
export function useRangeSelection(onRange: (from: ISODate, to: ISODate, endCell: HTMLElement | null) => void) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; anchor: ISODate; current: ISODate; ranging: boolean; root: HTMLElement } | null>(null);
  const suppressClick = useRef(false);

  const cancel = useCallback(() => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (d?.ranging) {
      try {
        d.root.releasePointerCapture(d.id);
      } catch {
        /* not captured */
      }
      setSelection(null);
    }
  }, []);

  // Escape aborts a running drag.
  useEffect(() => {
    if (!dragging) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancel();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dragging, cancel]);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    const date = (e.target as Element).closest<HTMLElement>('[data-in]')?.dataset.date;
    if (!date) return;
    drag.current = { id: e.pointerId, anchor: date, current: date, ranging: false, root: e.currentTarget };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const date = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-in]')?.dataset.date;
    if (!date || date === d.current) return;
    d.current = date;
    if (!d.ranging) {
      d.ranging = true;
      setDragging(true);
      try {
        d.root.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
    }
    const [from, to] = orderRange(d.anchor, date);
    setSelection({ from, to });
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (!d.ranging) return; // plain click – the button's click handler takes over
    // The click that follows a drag must not open the day details.
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
    const [from, to] = orderRange(d.anchor, d.current);
    onRange(from, to, d.root.querySelector<HTMLElement>(`[data-in][data-date="${d.current}"]`));
  };

  const onPointerCancel = (e: ReactPointerEvent<HTMLElement>) => {
    if (drag.current?.id === e.pointerId) cancel();
  };

  /** True (once) if the current click ends a drag and must be ignored. */
  const consumeClick = () => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  };

  return {
    selection,
    setSelection,
    dragging,
    consumeClick,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
