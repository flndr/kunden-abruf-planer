import { useI18n } from '../../i18n';
import { Term, type TermId } from '../../ui/Term';
import { parseRich } from './model';

/** Renders a guide sentence with `[[termId|text]]` (explained term) and `**bold**` markup. */
export function Rich({ text }: { text: string }) {
  const { m } = useI18n();
  return (
    <>
      {parseRich(text).map((t, i) =>
        t.kind === 'term' && t.id in m.common.glossary ? (
          <Term key={i} id={t.id as TermId}>
            {t.text}
          </Term>
        ) : t.kind === 'strong' ? (
          <strong key={i} className="font-semibold text-ink">
            {t.text}
          </strong>
        ) : (
          t.text
        ),
      )}
    </>
  );
}
