import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { Term, type TermId } from '../../ui/Term';

/**
 * Glossary markup in forecast messages: `[[termId|visible text]]` renders a <Term> (same syntax
 * as the setup guide's texts), so a translated sentence can carry a term without being split up.
 */
const TERM = /\[\[(\w+)\|([^\]]+)\]\]/g;

/** The message without markup – for plain-text consumers (aria labels, previews). */
export function plain(text: string): string {
  return text.replace(TERM, '$2');
}

/** Renders a message with `[[termId|text]]` markup; unknown ids render as plain text. */
export function Rich({ text }: { text: string }) {
  const { m } = useI18n();
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TERM)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const [whole, id, visible] = match;
    out.push(
      id in m.common.glossary ? (
        <Term key={match.index} id={id as TermId}>
          {visible}
        </Term>
      ) : (
        visible
      ),
    );
    last = match.index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
