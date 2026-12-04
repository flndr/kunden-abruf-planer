/**
 * Generates src/assets/unit-gap.otf – a font with a single empty glyph for U+202F (narrow
 * no-break space), 1em wide. index.css uses it as "KAP Unit Gap" in front of both font stacks
 * and scales it with `size-adjust`, so the gap between a value and its unit ("58 h") is set in
 * CSS (owner's choice "E1", 2026-12-04). JetBrains Mono has no U+202F of its own.
 *
 * Run: bun scripts/unit-gap-font.ts
 */
import opentype from 'opentype.js';

const unitsPerEm = 1000;
const empty = () => new opentype.Path();
const glyphs = [
  new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: unitsPerEm, path: empty() }),
  new opentype.Glyph({ name: 'uni202F', unicode: 0x202f, advanceWidth: unitsPerEm, path: empty() }),
];
const font = new opentype.Font({
  familyName: 'KAP Unit Gap',
  styleName: 'Regular',
  unitsPerEm,
  ascender: 800,
  descender: -200,
  glyphs,
});
const out = new URL('../src/assets/unit-gap.otf', import.meta.url);
await Bun.write(out, new Uint8Array(font.toArrayBuffer()));
console.log(`wrote ${out.pathname} (${(await Bun.file(out).arrayBuffer()).byteLength} bytes)`);
