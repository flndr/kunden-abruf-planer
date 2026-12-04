import { useMemo, useState, type ReactNode } from 'react';
import { addMonths, computePlan, endOfMonth, isISODate, REGIONS, todayISO, type PlanInput, type Region } from '../../src/engine';
import { LogoMark } from '../../src/app/Header';
import { BudgetFields, type BudgetValue } from '../../src/features/setup/BudgetFields';
import { healthOf } from '../../src/features/forecast/derive';
import { Tiles } from '../../src/features/forecast/Tiles';
import { Verdict, verdictView } from '../../src/features/forecast/Verdict';
import { useI18n } from '../../src/i18n';
import { usePrefs } from '../../src/store/prefs';
import { Button, DateField, Field, NumberField, Segmented, Select } from '../../src/ui/controls';
import { cx } from '../../src/ui/cx';
import { Icon, type IconName } from '../../src/ui/Icon';
import { useMediaQuery } from '../../src/ui/overlay';
import { content, APP_URL, CALCULATION_DOC, DOWNLOAD, RELEASES, REPO, type Content } from './content';

/* ---------- small helpers ---------- */

const CONTAINER = 'mx-auto w-full max-w-[1200px] px-5 sm:px-8';

function useContent(): Content {
  const { lang } = useI18n();
  return content[lang];
}

/** The theme in effect (the stored choice, else the OS) – picks the matching screenshots. */
function useShownTheme(): 'light' | 'dark' {
  const pref = usePrefs((s) => s.theme);
  const dark = useMediaQuery('(prefers-color-scheme: dark)');
  return pref === 'system' ? (dark ? 'dark' : 'light') : pref;
}

/** `**bold**` inside a text. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith('**') ? (
          <strong key={i} className="font-semibold text-ink">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

const screen = (name: string, lang: string, theme: string) => `${import.meta.env.BASE_URL}screens/${name}-${lang}-${theme}.webp`;

const linkButton = {
  primary:
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-90',
  secondary:
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-[15px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-2',
};

/* ---------- frames for screenshots ---------- */

function BrowserFrame({ src, alt, width, height, className }: { src: string; alt: string; width: number; height: number; className?: string }) {
  return (
    <figure className={cx('m-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop', className)}>
      <div aria-hidden className="flex h-8 items-center gap-1.5 border-b border-line bg-surface-2 px-3">
        <span className="size-2.5 rounded-full bg-surface-3" />
        <span className="size-2.5 rounded-full bg-surface-3" />
        <span className="size-2.5 rounded-full bg-surface-3" />
        <span className="tabular mx-auto rounded-md bg-surface px-3 py-0.5 text-[11px] text-ink-3">kap.html</span>
      </div>
      <img src={src} alt={alt} width={width} height={height} loading="lazy" className="block h-auto w-full" />
    </figure>
  );
}

/**
 * A phone: bezel and corner radii scale with the frame's width (container units), and the screen
 * has a status bar and a home-indicator strip in the app's page colour – so the rounded corners
 * sit in empty space and never cut into the screenshot, at any size.
 */
function PhoneFrame({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={cx('@container', className)}>
      <figure className="m-0 rounded-[13cqw] border border-line-strong bg-ink p-[2.6cqw] shadow-pop dark:bg-surface-3">
        <div className="overflow-hidden rounded-[10.5cqw] bg-page">
          <div aria-hidden className="flex h-[8cqw] items-center justify-center">
            <span className="h-[2.6cqw] w-[22cqw] rounded-full bg-ink dark:bg-surface-3" />
          </div>
          <img src={src} alt={alt} width={390} height={844} loading="lazy" className="block h-auto w-full" />
          <div aria-hidden className="flex h-[7cqw] items-center justify-center">
            <span className="h-[1.2cqw] w-[30cqw] rounded-full bg-ink-3" />
          </div>
        </div>
      </figure>
    </div>
  );
}

/* ---------- section scaffold ---------- */

function Section({ id, n, eyebrow, title, lead, children, tinted }: { id: string; n: string; eyebrow: string; title: string[]; lead: ReactNode; children?: ReactNode; tinted?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cx('scroll-mt-16 py-16 md:py-24', tinted && 'border-y border-line bg-surface')}>
      <div className={CONTAINER}>
        <div className="grid gap-x-12 gap-y-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-end">
          <div>
            <p className="flex items-center gap-2 text-[13px] text-ink-2">
              <span className="tabular rounded-md bg-surface-3 px-1.5 py-0.5 text-[11px] font-semibold text-ink">{n}</span>
              {eyebrow}
            </p>
            <h2 id={`${id}-title`} className="mt-3 text-[clamp(30px,4vw,44px)] font-bold leading-[1.05] tracking-[-0.03em] text-balance">
              {title[0]}
              <br />
              <span className="text-ink-3">{title[1]}</span>
            </h2>
          </div>
          <p className="max-w-xl text-[17px] leading-relaxed text-ink-2 text-pretty">{lead}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

function Features({ items, icons, cols = 4 }: { items: string[][]; icons: IconName[]; cols?: 2 | 3 | 4 }) {
  return (
    <ul className={cx('mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2', cols === 4 && 'lg:grid-cols-4', cols === 3 && 'lg:grid-cols-3')}>
      {items.map(([title, text], i) => (
        <li key={title} className="flex gap-3">
          <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-2">
            <Icon name={icons[i % icons.length]} size={16} />
          </span>
          <span>
            <span className="block text-[15px] font-semibold text-ink">{title}</span>
            <span className="mt-1 block text-[14.5px] leading-relaxed text-ink-2">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- header ---------- */

function Header() {
  const c = useContent();
  const { lang } = useI18n();
  const setLang = usePrefs((s) => s.setLang);
  const setTheme = usePrefs((s) => s.setTheme);
  const shown = useShownTheme();
  const links: [string, string][] = [
    ['#prognose', c.nav.forecast],
    ['#kalender', c.nav.calendar],
    ['#rechnung', c.nav.math],
    ['#datenschutz', c.nav.privacy],
    ['#loslegen', c.nav.start],
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/85 backdrop-blur-md">
      <div className={cx(CONTAINER, 'flex h-14 items-center gap-6')}>
        <a href="#top" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap" aria-label="KAP">
          <LogoMark />
          <span className="text-[17px] font-bold tracking-tight">KAP</span>
          <span className="hidden text-[13px] text-ink-3 xl:inline">Kunden-Abruf-Planer</span>
        </a>
        <nav aria-label="KAP" className="hidden items-center gap-5 text-sm text-ink-2 lg:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="whitespace-nowrap hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Segmented
            size="sm"
            ariaLabel={c.lang}
            value={lang}
            onChange={setLang}
            options={[
              { value: 'de', label: 'DE', title: 'Deutsch' },
              { value: 'en', label: 'EN', title: 'English' },
            ]}
          />
          <Segmented
            size="sm"
            ariaLabel={c.theme.label}
            value={shown}
            onChange={setTheme}
            options={[
              { value: 'light', icon: 'sun', title: c.theme.light, label: <span className="sr-only">{c.theme.light}</span> },
              { value: 'dark', icon: 'moon', title: c.theme.dark, label: <span className="sr-only">{c.theme.dark}</span> },
            ]}
          />
          <a
            href={REPO}
            title={c.footer.source}
            aria-label={c.footer.source}
            className="hidden size-8 items-center justify-center rounded-lg bg-surface-2 text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink sm:inline-flex"
          >
            <Icon name="github" size={16} />
          </a>
        </div>
      </div>
    </header>
  );
}

/* ---------- hero ---------- */

function Hero() {
  const c = useContent();
  const { lang } = useI18n();
  const theme = useShownTheme();
  return (
    <section id="top" aria-labelledby="hero-title" className="pb-8 pt-12 md:pt-20">
      <div className={CONTAINER}>
        <p className="flex items-center gap-2 text-[13px] text-ink-2">
          <span aria-hidden className="size-1.5 rounded-full bg-remote" />
          {c.hero.eyebrow}
        </p>
        <h1 id="hero-title" className="mt-4 text-[clamp(40px,6vw,72px)] font-bold leading-[1.0] tracking-[-0.04em]">
          {c.hero.title[0]}
          <br />
          <span className="text-ink-3">{c.hero.title[1]}</span>
        </h1>
        <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
          <p className="max-w-2xl text-[19px] leading-relaxed text-ink-2 text-pretty">
            <Rich text={c.hero.lead} />
          </p>
          <div className="flex flex-col gap-3">
            <a href={DOWNLOAD} className={linkButton.primary}>
              <Icon name="download" size={18} />
              {c.hero.download}
            </a>
            <a href={APP_URL} className={linkButton.secondary}>
              <Icon name="sparkles" size={17} />
              {c.hero.tryIt}
            </a>
            <p className="text-center text-[13px] text-ink-3">
              {c.hero.note}{' '}
              <a href={RELEASES} className="underline underline-offset-2 hover:text-ink">
                {c.hero.versions}
              </a>
            </p>
          </div>
        </div>

        <div className="relative mt-12 md:mt-16">
          {/* Desktop: the app in a browser window with the phone in front; phone screens: the phone alone. */}
          <BrowserFrame src={screen('overview', lang, theme)} alt="" width={1440} height={900} className="hidden md:mr-24 md:block" />
          <PhoneFrame src={screen('phone', lang, theme)} alt="" className="mx-auto w-[72%] max-w-[300px] md:absolute md:-bottom-6 md:right-0 md:w-[19%] md:min-w-[150px] md:max-w-none" />
        </div>
        <p className="mt-10 flex items-center gap-1.5 text-[13px] text-ink-3">
          <Icon name="info" size={13} />
          {c.hero.caption}
        </p>
      </div>
    </section>
  );
}

/* ---------- 01 forecast + live demo ---------- */

const START_BUDGET: BudgetValue = { remote: 580, onsite: 300, mode: 'split', onsiteShare: 34.1 };

function Demo() {
  const c = useContent();
  const i18n = useI18n();
  const { m } = i18n;
  const today = todayISO();
  const defaultEnd = endOfMonth(addMonths(today, 5));
  const [budget, setBudget] = useState<BudgetValue>(START_BUDGET);
  const [end, setEnd] = useState(defaultEnd);
  const [week, setWeek] = useState(40);
  const [region, setRegion] = useState<Region>('BY');

  const result = useMemo(() => {
    const perDay = week / 5;
    const input: PlanInput = {
      budget: { remote: budget.remote, onsite: budget.onsite },
      period: { start: today, end: isISODate(end) ? end : defaultEnd },
      week: { mon: perDay, tue: perDay, wed: perDay, thu: perDay, fri: perDay },
      holidays: { region, excluded: region === 'BY' ? ['MARIAHIMMELFAHRT'] : [] },
      entries: [],
    };
    return computePlan(input);
  }, [budget.remote, budget.onsite, end, week, region, today, defaultEnd]);
  const health = healthOf(result);
  const view = verdictView(result, health, i18n);

  const reset = () => {
    setBudget(START_BUDGET);
    setEnd(defaultEnd);
    setWeek(40);
    setRegion('BY');
  };

  return (
    <div className="mt-12 rounded-3xl border border-line bg-surface p-4 text-[14px] shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold">
          <Icon name="sparkles" size={16} className="text-ink-3" />
          {c.forecast.demoTitle}
        </h3>
        <Button size="sm" variant="ghost" icon="reset" onClick={reset}>
          {c.forecast.reset}
        </Button>
      </div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <BudgetFields value={budget} onChange={setBudget} />
        <Field label={c.forecast.end}>{(id) => <DateField id={id} value={end} min={today} onChange={setEnd} />}</Field>
        <Field label={c.forecast.week}>
          {(id) => <NumberField id={id} value={week} onChange={(v) => setWeek(Math.min(80, Math.max(0, v)))} step={1} unit={m.common.unit.h} steppers={false} />}
        </Field>
        <Field label={c.forecast.region}>
          {(id) => (
            <Select id={id} value={region} onChange={(e) => setRegion(e.target.value as Region)}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {m.common.region[r]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <div className="mt-6 rounded-2xl border border-line bg-page p-4 sm:p-6">
        <Verdict view={view} />
        {health === 'ok' && <Tiles result={result} className="mt-6" />}
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-[13px] text-ink-3">
        <Icon name="info" size={13} className="mt-px shrink-0" />
        {c.forecast.demoHint}
      </p>
    </div>
  );
}

/* ---------- 03 the math ---------- */

function OrderPicture() {
  const c = useContent().math;
  const steps: { color: string; label: string; flex: number; hatch?: boolean }[] = [
    { color: 'bg-remote', label: c.barRemote, flex: 58 },
    { color: 'bg-onsite', label: c.barOnsite, flex: 30 },
    { color: '', label: c.barBench, flex: 16, hatch: true },
  ];
  return (
    <div className="mt-12 rounded-3xl border border-line bg-page p-5 sm:p-8">
      <div aria-hidden className="flex h-5 gap-1">
        {steps.map((s) => (
          <span
            key={s.label}
            className={cx('rounded-md', s.color)}
            style={{
              flex: `${s.flex} 1 0`,
              ...(s.hatch
                ? {
                    backgroundColor: 'color-mix(in srgb, var(--c-internal) 16%, transparent)',
                    backgroundImage: 'repeating-linear-gradient(135deg, var(--c-internal) 0 2px, transparent 2px 6px)',
                  }
                : {}),
            }}
          />
        ))}
      </div>
      <ol className="mt-6 grid gap-6 md:grid-cols-3">
        {c.steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span className="tabular inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[13px] font-semibold text-ink">{i + 1}</span>
            <span>
              <span className="block text-[15px] font-semibold">{title}</span>
              <span className="mt-1 block text-[14.5px] leading-relaxed text-ink-2">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- page ---------- */

export function Landing() {
  const c = useContent();
  const { lang } = useI18n();
  const theme = useShownTheme();
  const setTheme = usePrefs((s) => s.setTheme);

  return (
    <div className="min-h-dvh bg-page text-ink">
      <a href="#prognose" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        {c.skip}
      </a>
      <Header />
      <main>
        <Hero />

        <Section id="prognose" n="01" eyebrow={c.forecast.eyebrow} title={c.forecast.title} lead={c.forecast.lead}>
          <Demo />
          <Features items={c.forecast.features} icons={['help', 'check', 'flag', 'trendDown']} />
        </Section>

        <Section id="kalender" n="02" eyebrow={c.calendar.eyebrow} title={c.calendar.title} lead={c.calendar.lead} tinted>
          <div className="mt-12 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,260px)]">
            <figure className="m-0">
              <img src={screen('calendar', lang, theme)} alt={c.calendar.shotDesktop} width={1048} height={470} loading="lazy" className="block h-auto w-full rounded-2xl border border-line shadow-pop" />
              <figcaption className="mt-2 text-[13px] text-ink-3">{c.calendar.shotDesktop}</figcaption>
            </figure>
            <figure className="m-0 mx-auto w-[260px] max-w-full">
              <PhoneFrame src={screen('phone-day', lang, theme)} alt={c.calendar.shotPhone} />
              <figcaption className="mt-2 text-center text-[13px] text-ink-3">{c.calendar.shotPhone}</figcaption>
            </figure>
          </div>
          <Features items={c.calendar.features} icons={['pencil', 'calendar', 'repeat', 'home']} />
        </Section>

        <Section id="rechnung" n="03" eyebrow={c.math.eyebrow} title={c.math.title} lead={c.math.lead}>
          <OrderPicture />
          <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="rounded-2xl border border-good-line bg-good-bg p-5">
              <p className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-ink-2">
                <Icon name="checkCircle" size={18} className="mt-px shrink-0 text-good" />
                <span>
                  <Rich text={c.math.checked} />{' '}
                  <a href={CALCULATION_DOC} className="whitespace-nowrap font-medium text-ink underline underline-offset-2">
                    {c.math.docLink} →
                  </a>
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-sm font-semibold">{c.math.germanTitle}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {c.math.german.map((g) => (
                  <li key={g} className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px] text-ink-2">
                    {g}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <Section id="einrichten" n="04" eyebrow={c.setup.eyebrow} title={c.setup.title} lead={c.setup.lead} tinted>
          <div className="mt-12 grid items-center gap-10 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
            <img src={screen('guide', lang, theme)} alt="" width={512} height={609} loading="lazy" className="mx-auto block h-auto w-full max-w-[460px] rounded-2xl shadow-pop" />
            <Features items={c.setup.features} icons={['wallet', 'reset', 'clock']} cols={2} />
          </div>
        </Section>

        <Section id="ueberall" n="05" eyebrow={c.anywhere.eyebrow} title={c.anywhere.title} lead={c.anywhere.lead}>
          <div className="mt-10 flex items-center gap-3">
            <span className="text-[13px] text-ink-2">{c.anywhere.show}</span>
            <Segmented
              size="sm"
              ariaLabel={c.anywhere.show}
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'light', icon: 'sun', label: c.anywhere.light },
                { value: 'dark', icon: 'moon', label: c.anywhere.dark },
              ]}
            />
          </div>
          <div className="mt-6 grid items-end gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,200px)_minmax(0,200px)]">
            <BrowserFrame src={screen('overview', lang, theme)} alt="" width={1440} height={900} />
            <PhoneFrame src={screen('phone', lang, theme)} alt="" className="mx-auto w-[200px] max-w-full" />
            <PhoneFrame src={screen('phone-day', lang, theme)} alt="" className="mx-auto w-[200px] max-w-full" />
          </div>
        </Section>

        <Section id="datenschutz" n="06" eyebrow={c.privacy.eyebrow} title={c.privacy.title} lead={c.privacy.lead} tinted>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.privacy.cards.map(([title, text], i) => (
              <li key={title} className="rounded-2xl border border-line bg-page p-5">
                <Icon name={(['download', 'lock', 'upload', 'github'] as const)[i]} size={18} className="text-ink-2" />
                <p className="mt-4 text-[15px] font-semibold">{title}</p>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">{text}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="loslegen" n="07" eyebrow={c.start.eyebrow} title={c.start.title} lead={c.start.lead}>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {c.start.steps.map(([title, text], i) => (
              <li key={title} className="rounded-2xl border border-line bg-surface p-5">
                <span className="tabular inline-flex size-7 items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-on-primary">{i + 1}</span>
                <p className="mt-4 text-[15px] font-semibold">{title}</p>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">{text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={DOWNLOAD} className={linkButton.primary}>
              <Icon name="download" size={18} />
              {c.hero.download}
            </a>
            <a href={APP_URL} className={linkButton.secondary}>
              <Icon name="sparkles" size={17} />
              {c.start.online}
            </a>
            <a href={REPO} className={linkButton.secondary}>
              <Icon name="github" size={17} />
              {c.start.source}
            </a>
            <a href={RELEASES} className="px-2 text-sm text-ink-2 underline-offset-2 hover:text-ink hover:underline">
              {c.hero.versions}
            </a>
          </div>
        </Section>
      </main>

      <aside aria-label="KAP" className="border-t border-line py-6">
        <p className={cx(CONTAINER, 'flex items-start gap-2 text-[13px] leading-relaxed text-ink-2')}>
          <Icon name="info" size={15} className="mt-0.5 shrink-0 text-ink-3" />
          <span>
            <Rich text={c.history} />
          </span>
        </p>
      </aside>

      <footer className="border-t border-line py-10">
        <div className={cx(CONTAINER, 'flex flex-wrap items-end justify-between gap-6')}>
          <div>
            <p className="flex items-center gap-2.5">
              <LogoMark size={24} />
              <span className="font-bold">KAP</span>
            </p>
            <p className="mt-2 text-sm text-ink-2">{c.footer.tagline}</p>
            <p className="mt-1 text-[13px] text-ink-3">{c.footer.type}</p>
          </div>
          <nav aria-label={c.footer.source} className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
            <a href={REPO} className="hover:text-ink">
              {c.footer.source}
            </a>
            <a href={RELEASES} className="hover:text-ink">
              {c.footer.releases}
            </a>
            <a href="#top" className="hover:text-ink">
              {c.footer.top}
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
