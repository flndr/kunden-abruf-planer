import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { todayISO, WEEKDAYS } from '../../engine';
import { useI18n } from '../../i18n';
import { selectInput, usePlan } from '../../store/plan';
import { startGuide } from '../guide/open';
import { newId, readRaw } from '../../store/storage';
import { Button, IconButton } from '../../ui/controls';
import { cx } from '../../ui/cx';
import { Icon, type IconName } from '../../ui/Icon';
import { Swatch } from '../../ui/layout';
import { Dialog, Floating } from '../../ui/overlay';
import { buildExport, convertLegacy, exportFileName, parseImport, parseLegacyStorage, serializeExport, type ImportResult } from './importExport';
import { showToast, ToastHost } from './toast';

type ImportOk = Extract<ImportResult, { ok: true }>;

type Pending = { kind: 'import'; result: ImportOk; fileName?: string } | { kind: 'example' } | { kind: 'clear' };

const MENU_WIDTH = 288;

function download(name: string, text: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch {
    return false;
  }
}

/** Header "⋯" menu: export / import (incl. 2022 data), example, clear, print. */
export function DataMenu() {
  const { m } = useI18n();
  const t = m.io;
  const wrapRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const closedAt = useRef(0);
  const viaKeyboard = useRef(false);
  const [anchor, setAnchor] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  const replaceAll = usePlan((s) => s.replaceAll);
  const loadExample = usePlan((s) => s.loadExample);
  const clearAll = usePlan((s) => s.clearAll);

  // Data of the 2022 app (same origin, key "KAP") – read once.
  const legacy = useMemo(() => parseLegacyStorage(readRaw('KAP')), []);

  const close = useCallback(() => {
    closedAt.current = performance.now();
    setAnchor(null);
  }, []);

  const focusTrigger = () => wrapRef.current?.querySelector('button')?.focus();

  const open = (keyboard: boolean) => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return;
    viaKeyboard.current = keyboard;
    // Right-align the menu with the button (Floating centres on the anchor).
    setAnchor({ left: r.right - MENU_WIDTH, top: r.top, width: MENU_WIDTH, height: r.height });
  };

  // Menu button pattern: keyboard opens focus the first item; pointer opens focus the menu (arrows still work).
  const isOpen = anchor !== null;
  useEffect(() => {
    if (!isOpen) return;
    const id = window.requestAnimationFrame(() => {
      const menu = menuRef.current;
      if (!menu) return;
      const first = menu.querySelector<HTMLElement>('[role="menuitem"]');
      (viaKeyboard.current && first ? first : menu).focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [isOpen]);

  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  const onExport = () => {
    const s = usePlan.getState();
    const file = buildExport(selectInput(s), { budgetMode: s.budgetMode, onsiteShare: s.onsiteShare });
    if (download(exportFileName(todayISO()), serializeExport(file))) showToast({ message: t.result.exported, tone: 'success' });
    else showToast({ message: t.result.errorExport, tone: 'error' });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch {
      showToast({ message: t.result.errorRead, tone: 'error' });
      return;
    }
    const result = parseImport(text, newId);
    if (!result.ok) {
      showToast({ message: result.error === 'json' ? t.result.errorJson : t.result.errorUnknown, tone: 'error' });
      return;
    }
    setPending({ kind: 'import', result, fileName: file.name });
  };

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === 'import') {
      const { result } = pending;
      replaceAll(result.plan, result.budgetEntry);
      const msg = t.result.imported(result.entries) + (result.skipped ? ` ${t.result.skipped(result.skipped)}` : '');
      showToast({ message: msg, tone: 'success' });
    } else if (pending.kind === 'example') {
      loadExample();
      showToast({ message: t.result.exampleLoaded, tone: 'success' });
    } else {
      clearAll();
      showToast({ message: t.result.cleared, tone: 'success' });
    }
    setPending(null);
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const focus = (n: number) => items[(n + items.length) % items.length]?.focus();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focus(i + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focus(i < 0 ? -1 : i - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focus(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focus(-1);
    } else if (e.key === 'Escape') {
      focusTrigger();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      close();
      focusTrigger();
    }
  };

  return (
    <>
      <span ref={wrapRef} className="inline-flex">
        <IconButton
          icon="more"
          label={t.menu}
          variant="soft"
          className="size-8!"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={(e) => {
            if (isOpen) close();
            // The outside-pointerdown that closed the menu must not reopen it on the same click.
            else if (performance.now() - closedAt.current > 250) open(e.detail === 0);
          }}
        />
      </span>

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {anchor && (
        <Floating anchor={anchor} onDismiss={close} placement="bottom" gap={6} className="p-1.5" role="presentation">
          <div ref={menuRef} role="menu" aria-label={t.menu} tabIndex={-1} style={{ width: MENU_WIDTH - 12 }} onKeyDown={onMenuKey} className="outline-none">
            <MenuItem icon="download" label={t.export} hint={t.exportHint} onSelect={run(onExport)} />
            <MenuItem icon="upload" label={t.import} hint={t.importHint} onSelect={run(() => fileRef.current?.click())} />
            {legacy && (
              <MenuItem
                icon="clock"
                label={t.importLegacy}
                hint={t.importLegacyHint}
                onSelect={run(() => setPending({ kind: 'import', result: convertLegacy(legacy, newId) }))}
              />
            )}
            <Separator />
            <MenuItem icon="sliders" label={m.guide.menu.label} hint={m.guide.menu.hint} onSelect={run(() => startGuide())} />
            <MenuItem
              icon="sparkles"
              label={t.loadExample}
              onSelect={run(() => {
                if (usePlan.getState().isExample) {
                  loadExample();
                  showToast({ message: t.result.exampleLoaded, tone: 'success' });
                } else setPending({ kind: 'example' });
              })}
            />
            <MenuItem icon="trash" label={t.clearAll} danger onSelect={run(() => setPending({ kind: 'clear' }))} />
            <Separator />
            <MenuItem icon="printer" label={t.print} onSelect={run(() => window.setTimeout(() => window.print(), 80))} />
          </div>
        </Floating>
      )}

      <ConfirmDialog pending={pending} onCancel={() => setPending(null)} onConfirm={confirm} />
      <ToastHost dismissLabel={t.dismiss} />
    </>
  );
}

/* ---------- menu parts ---------- */

function MenuItem({ icon, label, hint, onSelect, danger }: { icon: IconName; label: string; hint?: string; onSelect: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={onSelect}
      className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left outline-offset-[-2px] transition-colors hover:bg-surface-2 focus:bg-surface-2"
    >
      <Icon name={icon} size={16} className={cx('mt-0.5 shrink-0', danger ? 'text-critical' : 'text-ink-3')} />
      <span className="min-w-0">
        <span className={cx('block text-sm', danger ? 'text-critical' : 'text-ink')}>{label}</span>
        {hint && <span className="block text-xs text-ink-3">{hint}</span>}
      </span>
    </button>
  );
}

function Separator() {
  return <div role="separator" className="-mx-1.5 my-1.5 h-px bg-line" />;
}

/* ---------- confirmation ---------- */

function ConfirmDialog({ pending, onCancel, onConfirm }: { pending: Pending | null; onCancel: () => void; onConfirm: () => void }) {
  const { m } = useI18n();
  const t = m.io.confirm;
  const p = pending;

  let title = '';
  let body: ReactNode = null;
  let action = '';
  let danger = false;
  if (p?.kind === 'import') {
    title = p.result.format === 'legacy' ? t.legacyTitle : t.importTitle;
    body = (
      <>
        <p className="text-sm text-ink-2">{p.result.format === 'legacy' ? t.legacyBody : t.importBody}</p>
        <ImportSummary result={p.result} fileName={p.fileName} />
      </>
    );
    action = t.replace;
  } else if (p?.kind === 'example') {
    title = t.exampleTitle;
    body = <p className="text-sm text-ink-2">{t.exampleBody}</p>;
    action = t.exampleConfirm;
  } else if (p?.kind === 'clear') {
    title = t.clearTitle;
    body = <p className="text-sm text-ink-2">{t.clearBody}</p>;
    action = t.clearConfirm;
    danger = true;
  }

  return (
    <Dialog
      open={pending !== null}
      onClose={onCancel}
      title={title}
      closeLabel={m.common.action.close}
      footer={
        <>
          <Button onClick={onCancel}>{m.common.action.cancel}</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            icon={danger ? 'trash' : undefined}
            className={danger ? 'bg-critical-bg' : undefined}
            onClick={onConfirm}
          >
            {action}
          </Button>
        </>
      }
    >
      {body}
    </Dialog>
  );
}

function ImportSummary({ result, fileName }: { result: ImportOk; fileName?: string }) {
  const { m, fmt } = useI18n();
  const t = m.io.summary;
  const { plan } = result;
  const week = WEEKDAYS.reduce((a, d) => a + plan.week[d], 0);
  const rows: [string, ReactNode][] = [
    [t.file, fileName ? <span className="break-all">{fileName}</span> : t.source[result.format]],
    [t.period, plan.period.start <= plan.period.end ? fmt.range(plan.period.start, plan.period.end) : `${fmt.date(plan.period.start)} – ${fmt.date(plan.period.end)}`],
    [
      t.budget,
      <span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-0.5">
        <span className="inline-flex items-center gap-1.5">
          <Swatch category="remote" />
          {fmt.hours(plan.budget.remote)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Swatch category="onsite" />
          {fmt.hours(plan.budget.onsite)}
        </span>
      </span>,
    ],
    [t.week, t.perWeek(fmt.hours(week))],
    [t.region, m.common.region[plan.holidays.region]],
    [t.entries, fmt.num(result.entries)],
  ];
  return (
    <div className="mt-4 space-y-3">
      <dl className="divide-y divide-line rounded-xl border border-line text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 px-3 py-2">
            <dt className="shrink-0 text-ink-3">{k}</dt>
            <dd className="tabular min-w-0 text-right text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {(result.skipped > 0 || result.repaired > 0) && (
        <ul className="space-y-1 text-[13px] text-ink-2">
          {result.skipped > 0 && <Warn>{t.skipped(result.skipped)}</Warn>}
          {result.repaired > 0 && <Warn>{t.repaired}</Warn>}
        </ul>
      )}
    </div>
  );
}

function Warn({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-warning" />
      <span>{children}</span>
    </li>
  );
}
