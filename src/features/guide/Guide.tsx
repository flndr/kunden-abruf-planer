import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { PlanInput } from '../../engine';
import { useI18n } from '../../i18n';
import { selectInput, usePlan } from '../../store/plan';
import { usePrefs } from '../../store/prefs';
import { useUi } from '../../store/ui';
import { Button } from '../../ui/controls';
import { cx } from '../../ui/cx';
import { Dialog } from '../../ui/overlay';
import { showToast } from '../io/toast';
import { applyDraft, firstInvalidStep, initialDraft, NUMBERED_STEPS, shouldAutoOpen, stepError, STEPS, type GuideDraft } from './model';
import { requestedStart, resetStartRequest, startGuide } from './open';
import { BudgetStep, DoneStep, PeriodStep, WeekStep, WelcomeStep, type DraftPatch, type StepProps } from './steps';

interface Session {
  /** Index into STEPS. */
  step: number;
  draft: GuideDraft;
  /** Started on the example plan → "Done" replaces it; otherwise the guide adjusts the plan. */
  fromExample: boolean;
  /** The plan at the start (own plan only): entries and holiday ticks are kept from it. */
  base: PlanInput | null;
  /** The user tried to continue past a step with an error. */
  attempted: boolean;
  /** Bumps on every failed attempt, so focus returns to the field. */
  nonce: number;
}

function startSession(): Session {
  const s = usePlan.getState();
  return {
    step: Math.max(0, STEPS.indexOf(requestedStart())),
    draft: initialDraft(s),
    fromExample: s.isExample,
    base: s.isExample ? null : selectInput(s),
    attempted: false,
    nonce: 0,
  };
}

/**
 * Setup guide ("Projekt einrichten"): welcome → period → hours left → working week & state →
 * forecast preview. Edits a draft; only "Done" writes it to the plan. Opens by itself once for
 * a brand-new user (example plan, guide never seen).
 */
export function Guide() {
  const i18n = useI18n();
  const t = i18n.m.guide;
  const open = useUi((s) => s.guideOpen);
  const closeGuide = useUi((s) => s.closeGuide);
  const setGuideSeen = usePrefs((s) => s.setGuideSeen);
  const bodyRef = useRef<HTMLDivElement>(null);

  // A new session (fresh draft) every time the guide opens – derived state, no effect needed.
  const [wasOpen, setWasOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    setSession(open ? startSession() : null);
  }

  // First start: a brand-new user looking at the generated example.
  useEffect(() => {
    if (shouldAutoOpen(usePrefs.getState().guideSeen, usePlan.getState().isExample)) startGuide('welcome');
  }, []);

  useEffect(() => {
    if (open) setGuideSeen(true);
    else resetStartRequest();
  }, [open, setGuideSeen]);

  // Focus the first field of each step (or the main button on steps without fields).
  const step = session?.step;
  const nonce = session?.nonce;
  useEffect(() => {
    if (!open || step === undefined) return;
    const id = window.requestAnimationFrame(() => {
      const root = bodyRef.current;
      if (!root) return;
      const target =
        root.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        root.querySelector<HTMLElement>('input:not([type="hidden"]):not(:disabled), select:not(:disabled)') ??
        root.closest('dialog')?.querySelector<HTMLElement>('[data-guide-primary]');
      target?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open, step, nonce]);

  const update = (patch: DraftPatch) =>
    setSession((s) => s && { ...s, draft: { ...s.draft, ...(typeof patch === 'function' ? patch(s.draft) : patch) } });

  // Functional updates: an Enter in a number field commits its value first (on blur), then we validate.
  const next = () =>
    setSession((s) => {
      if (!s) return s;
      if (stepError(STEPS[s.step], s.draft)) return { ...s, attempted: true, nonce: s.nonce + 1 };
      return { ...s, step: Math.min(s.step + 1, STEPS.length - 1), attempted: false };
    });

  const back = () => setSession((s) => s && { ...s, step: Math.max(0, s.step - 1), attempted: false });

  const finish = () => {
    if (!session) return;
    const bad = firstInvalidStep(session.draft);
    if (bad >= 0) {
      setSession({ ...session, step: bad, attempted: true, nonce: session.nonce + 1 });
      return;
    }
    applyDraft(session.draft, session.fromExample);
    closeGuide();
    showToast({ message: t.done.applied, tone: 'success' });
  };

  // Enter in a field = Next (or Done). Buttons keep their own Enter.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' || e.defaultPrevented || e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const tag = (e.target as HTMLElement).tagName;
    if (tag !== 'INPUT' && tag !== 'SELECT') return;
    e.preventDefault();
    if (session && STEPS[session.step] === 'done') finish();
    else next();
  };

  const name = session ? STEPS[session.step] : 'welcome';
  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (session) {
    const props: StepProps = {
      draft: session.draft,
      update,
      base: session.base,
      error: stepError(name, session.draft),
      attempted: session.attempted,
    };
    if (name === 'welcome') {
      body = <WelcomeStep fromExample={session.fromExample} />;
      footer = (
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={closeGuide}>{session.fromExample ? t.welcome.example : t.nav.cancel}</Button>
          <Button variant="primary" iconRight="chevronRight" data-guide-primary onClick={next}>
            {session.fromExample ? t.welcome.start : t.welcome.go}
          </Button>
        </div>
      );
    } else {
      body = (
        <>
          <Progress step={session.step} />
          {name === 'period' && <PeriodStep {...props} />}
          {name === 'budget' && <BudgetStep {...props} />}
          {name === 'week' && <WeekStep {...props} />}
          {name === 'done' && <DoneStep {...props} />}
        </>
      );
      footer = (
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          {name !== 'done' && (
            <Button variant="ghost" className="mr-auto -ml-2" onClick={closeGuide}>
              {t.nav.skip}
            </Button>
          )}
          <Button onClick={back}>{t.nav.back}</Button>
          {name === 'done' ? (
            <Button variant="primary" icon="check" data-guide-primary onClick={finish}>
              {t.nav.done}
            </Button>
          ) : (
            <Button variant="primary" iconRight="chevronRight" onClick={next}>
              {t.nav.next}
            </Button>
          )}
        </div>
      );
    }
  }

  return (
    <Dialog open={open} onClose={closeGuide} title={t.title} closeLabel={i18n.m.common.action.close} footer={footer} closeOnBackdrop={false}>
      <div ref={bodyRef} onKeyDown={onKeyDown}>
        {body}
      </div>
    </Dialog>
  );
}

/** "Step 2 of 4" plus dots (the welcome has no number). */
function Progress({ step }: { step: number }) {
  const { m } = useI18n();
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <p className="text-xs font-medium text-ink-3" aria-live="polite">
        {m.guide.step(step, NUMBERED_STEPS)}
      </p>
      <div className="flex items-center gap-1.5" aria-hidden>
        {Array.from({ length: NUMBERED_STEPS }, (_, i) => (
          <span
            key={i}
            className={cx('h-1.5 rounded-full transition-all', i + 1 === step ? 'w-5 bg-primary' : i + 1 < step ? 'w-1.5 bg-primary' : 'w-1.5 bg-line-strong')}
          />
        ))}
      </div>
    </div>
  );
}
