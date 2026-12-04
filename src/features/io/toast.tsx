import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { Icon, type IconName } from '../../ui/Icon';

/**
 * Minimal app-wide toast (one at a time). Shown by `ToastHost`, which DataMenu
 * renders (it is always mounted in the header). Portalled to <body> because the
 * header's backdrop-filter would otherwise trap `position: fixed`.
 */
export type ToastTone = 'success' | 'error' | 'info';

interface ToastData {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; run: () => void };
}

interface ToastStore {
  toast: ToastData | null;
  show: (t: Omit<ToastData, 'id' | 'tone'> & { tone?: ToastTone }) => void;
  hide: () => void;
}

let seq = 0;

export const useToast = create<ToastStore>()((set) => ({
  toast: null,
  show: (t) => set({ toast: { tone: 'info', ...t, id: ++seq } }),
  hide: () => set({ toast: null }),
}));

export const showToast: ToastStore['show'] = (t) => useToast.getState().show(t);

const toneIcon: Record<ToastTone, IconName> = { success: 'checkCircle', error: 'alertCircle', info: 'info' };

export function ToastHost({ dismissLabel }: { dismissLabel: string }) {
  const toast = useToast((s) => s.toast);
  const hide = useToast((s) => s.hide);

  useEffect(() => {
    if (!toast) return;
    const ms = toast.tone === 'error' ? 9000 : toast.action ? 7000 : 4000;
    const t = window.setTimeout(() => {
      if (useToast.getState().toast?.id === toast.id) hide();
    }, ms);
    return () => window.clearTimeout(t);
  }, [toast, hide]);

  return createPortal(
    <div
      role={toast?.tone === 'error' ? 'alert' : 'status'}
      aria-live={toast?.tone === 'error' ? 'assertive' : 'polite'}
      className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-primary py-2 pl-3.5 pr-2 text-[13px] text-on-primary shadow-pop"
        >
          <Icon name={toneIcon[toast.tone]} size={16} className="shrink-0 opacity-80" />
          <span className="min-w-0 flex-1 py-1">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                hide();
              }}
              className="shrink-0 rounded-md px-2 py-1 font-semibold underline-offset-2 hover:underline"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={hide}
            aria-label={dismissLabel}
            title={dismissLabel}
            className="flex size-7 shrink-0 items-center justify-center rounded-md opacity-70 hover:opacity-100"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
