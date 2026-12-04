import { describe, expect, test } from 'bun:test';
import { common } from '../../i18n/messages/common';
import { guide } from '../../i18n/messages/guide';
import { parseRich } from './model';

/** Every string of a message tree; functions are called with sample arguments. */
function strings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (typeof node === 'function') return strings((node as (...a: unknown[]) => unknown)('X', 'Y', 'Z', 'W'));
  if (Array.isArray(node)) return node.flatMap(strings);
  if (node && typeof node === 'object') return Object.values(node).flatMap(strings);
  return [];
}

describe('guide messages', () => {
  for (const lang of ['en', 'de'] as const) {
    test(`${lang}: every [[term|…]] is a glossary entry, no unclosed markup`, () => {
      const glossary = common[lang].glossary;
      for (const s of strings(guide[lang])) {
        for (const t of parseRich(s)) {
          if (t.kind === 'term') expect(Object.keys(glossary)).toContain(t.id);
          if (t.kind === 'text') expect(t.text).not.toMatch(/\[\[|\]\]|\*\*/);
        }
      }
    });
  }

  test('no legacy abbreviations in the texts', () => {
    for (const s of [...strings(guide.en), ...strings(guide.de)]) expect(s).not.toMatch(/\b(RZ|SZ|ISO)\b/);
  });
});
