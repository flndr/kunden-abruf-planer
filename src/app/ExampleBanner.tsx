import { startGuide } from '../features/guide/open';
import { useI18n } from '../i18n';
import { usePlan } from '../store/plan';
import { Button } from '../ui/controls';
import { Icon } from '../ui/Icon';

/** Shown while the generated example plan is untouched. */
export function ExampleBanner() {
  const { m } = useI18n();
  const isExample = usePlan((s) => s.isExample);
  const dismiss = usePlan((s) => s.dismissExample);
  if (!isExample) return null;
  return (
    <div className="no-print mb-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface px-4 py-3 sm:flex-row sm:items-center lg:mb-6">
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <Icon name="sparkles" size={18} className="mt-0.5 shrink-0 text-ink-3 sm:mt-0" />
        <p className="min-w-0 flex-1 text-[13px] text-ink-2">
          <strong className="font-semibold text-ink">{m.common.example.title}</strong> {m.common.example.body}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2">
        <Button size="sm" onClick={dismiss}>
          {m.common.example.dismiss}
        </Button>
        {/* The user already chose to start – skip the guide's welcome. */}
        <Button size="sm" variant="primary" iconRight="chevronRight" onClick={() => startGuide('period')}>
          {m.guide.banner.start}
        </Button>
      </div>
    </div>
  );
}
