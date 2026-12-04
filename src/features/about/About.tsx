import { Fragment, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { Icon, type IconName } from '../../ui/Icon';
import { Card, Swatch } from '../../ui/layout';

const REPO_URL = 'https://github.com/flndr/kunden-abruf-planer';
const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

/** Renders `backticks` in message strings as inline code. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, i) =>
        i % 2 ? (
          <code key={i} className="rounded bg-surface-2 px-1 py-px font-mono text-[0.92em] text-ink">
            {part}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function Section({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon name={icon} size={15} className="text-ink-3" />
        {title}
      </h3>
      <div className="text-[13px] leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((text) => (
        <li key={text} className="flex gap-2.5">
          <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink-3" />
          <span>
            <Rich text={text} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "About KAP": how to use it, the model, limitations, privacy, disclaimer, feedback. */
export function About() {
  const { m } = useI18n();
  const t = m.about;
  const c = m.common.category;

  return (
    <Card id="about" title={t.title} subtitle={t.subtitle} icon="info">
      <div className="grid gap-x-10 gap-y-7 pt-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Section icon="help" title={t.usage.title}>
          <ol className="space-y-2">
            {t.usage.steps.map((step, i) => (
              <li key={step} className="flex gap-2.5">
                <span
                  aria-hidden
                  className="tabular mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-ink-2"
                >
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section icon="sliders" title={t.model.title}>
          {/* remote → on-site → internal */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-ink" aria-hidden>
            {(['remote', 'onsite', 'internal'] as const).map((k, i) => (
              <Fragment key={k}>
                {i > 0 && <Icon name="chevronRight" size={13} className="text-ink-3" />}
                <span className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-1">
                  <Swatch category={k} />
                  {c[k]}
                </span>
              </Fragment>
            ))}
          </div>
          <Bullets items={t.model.points} />
        </Section>

        <Section icon="alert" title={t.limits.title}>
          <Bullets items={t.limits.points} />
        </Section>

        <Section icon="lock" title={t.privacy.title}>
          <Bullets items={t.privacy.points} />
        </Section>

        <Section icon="alertCircle" title={t.disclaimer.title}>
          <div className="space-y-2">
            {t.disclaimer.points.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Section>

        <Section icon="github" title={t.feedback.title}>
          <p>{t.feedback.text}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-2"
            >
              <Icon name="github" size={15} />
              {t.feedback.link}
            </a>
            <span className="tabular text-xs text-ink-3">{t.feedback.version(version)}</span>
          </div>
        </Section>
      </div>
    </Card>
  );
}
