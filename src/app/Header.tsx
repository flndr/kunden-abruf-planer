import { useI18n } from '../i18n';
import { usePlan } from '../store/plan';
import { usePrefs } from '../store/prefs';
import { useUi } from '../store/ui';
import { DataMenu } from '../features/io/DataMenu';
import { startGuide } from '../features/guide/open';
import { Button, Segmented } from '../ui/controls';
import { Icon, type IconName } from '../ui/Icon';
import { useMediaQuery } from '../ui/overlay';

export const REPO_URL = 'https://github.com/flndr/kunden-abruf-planer';

/** Three rising bars in the category colours – the KAP mark. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <rect x="6" y="18" width="6" height="8" rx="2" className="fill-remote" />
      <rect x="13" y="12" width="6" height="14" rx="2" className="fill-onsite" />
      <rect x="20" y="7" width="6" height="19" rx="2" className="fill-internal" />
    </svg>
  );
}

const themeIcon: Record<'light' | 'dark', IconName> = { light: 'sun', dark: 'moon' };

export function Header() {
  const { m, fmt, lang } = useI18n();
  const setLang = usePrefs((s) => s.setLang);
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const period = usePlan((s) => s.period);
  const focusOn = useUi((s) => s.focusOn);
  const themeLabel = { light: m.common.header.themeLight, dark: m.common.header.themeDark };
  // Until the user picks one, the OS decides ("system"); the toggle shows what is in effect.
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const shownTheme = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-page/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-3 sm:px-6">
        <a href="#top" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap" aria-label={m.common.appName}>
          <LogoMark />
          <span className="flex items-baseline gap-2">
            <span className="text-[17px] font-bold tracking-tight">{m.common.appName}</span>
            <span className="hidden text-[13px] text-ink-3 xl:inline">{m.common.appTagline}</span>
          </span>
        </a>

        <button
          type="button"
          onClick={() => focusOn(period.start)}
          title={m.common.header.period}
          className="ml-auto hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1 text-[13px] text-ink-2 hover:border-line-strong hover:text-ink lg:inline-flex"
        >
          <Icon name="calendar" size={14} />
          <span className="tabular">{period.end >= period.start ? fmt.range(period.start, period.end) : '—'}</span>
        </button>

        <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-2">
          {/* Always reachable: the guide auto-opens only on the very first visit. */}
          <Button
            size="sm"
            variant="primary"
            icon="sparkles"
            title={m.guide.header.title}
            aria-label={m.guide.header.title}
            onClick={() => startGuide()}
            className="mr-1 shrink-0 max-md:w-8 max-md:px-0"
          >
            <span className="max-md:sr-only">{m.guide.header.label}</span>
          </Button>
          <Segmented
            size="sm"
            ariaLabel={m.common.header.language}
            value={lang}
            onChange={setLang}
            options={[
              { value: 'de', label: 'DE', title: 'Deutsch' },
              { value: 'en', label: 'EN', title: 'English' },
            ]}
          />
          {/* Same control as the language toggle. Default follows the OS; a click overrides it. */}
          <Segmented
            size="sm"
            ariaLabel={m.common.header.theme}
            value={shownTheme}
            onChange={setTheme}
            options={(['light', 'dark'] as const).map((t) => ({
              value: t,
              icon: themeIcon[t],
              title: themeLabel[t],
              label: <span className="sr-only">{themeLabel[t]}</span>,
            }))}
          />
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            title={m.common.header.sourceCode}
            aria-label={m.common.header.sourceCode}
            className="hidden size-8 items-center justify-center rounded-lg bg-surface-2 text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink sm:inline-flex"
          >
            <Icon name="github" size={17} />
          </a>
          <DataMenu />
        </div>
      </div>
    </header>
  );
}
