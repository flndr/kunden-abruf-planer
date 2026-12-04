/**
 * Screenshots for the landing page (landing/), taken from the real app with its example plan.
 *
 *   bun scripts/landing-screens.ts [--no-build] [--only=overview,calendar,…]
 *
 * Builds the app (dist/index.html) unless --no-build, opens it in headless Chromium
 * (CHROMIUM=/path, default /usr/bin/chromium) with a fixed date (DEMO_TODAY) so the example plan
 * and therefore every picture is reproducible, and writes WebP files to landing/public/screens/:
 *   <shot>-<de|en>-<light|dark>.webp  – desktop 1440 × 900, phone 390 × 844, both at 2× pixel density.
 * Fails (exit 1) on console errors or page errors.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Page } from 'playwright-core';
import sharp from 'sharp';

const root = path.resolve(import.meta.dir, '..');
const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const outDir = path.join(root, 'landing', 'public', 'screens');
const appUrl = `file://${path.join(root, 'dist', 'index.html')}`;
const DEMO_TODAY = new Date('2026-12-04T09:00:00');
const CHROMIUM = process.env.CHROMIUM ?? '/usr/bin/chromium';

type Lang = 'de' | 'en';
type Theme = 'light' | 'dark';
const T = {
  de: { example: 'Erst das Beispiel ansehen', gotIt: 'Verstanden', setup: 'Projekt Schritt für Schritt einrichten', start: 'Los geht’s', next: 'Weiter', calendar: 'Kalender' },
  en: { example: 'Look at the example first', gotIt: 'Got it', setup: 'Set up your project step by step', start: 'Let’s go', next: 'Next', calendar: 'Calendar' },
} as const;

if (!args.includes('--no-build')) {
  const build = Bun.spawnSync(['bun', 'run', 'build'], { cwd: root, stdout: 'inherit', stderr: 'inherit' });
  if (build.exitCode !== 0) process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
const errors: string[] = [];

async function open(lang: Lang, theme: Theme, phone: boolean): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: theme,
    locale: lang === 'de' ? 'de-DE' : 'en-GB',
    isMobile: phone,
    hasTouch: phone,
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${lang}/${theme}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${lang}/${theme}: ${m.text()}`));
  await page.clock.setFixedTime(DEMO_TODAY);
  await page.goto(appUrl, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  // First start: the guide opens – look at the example instead, then hide the example hint.
  await page.locator('dialog[open]').getByRole('button', { name: T[lang].example }).click();
  await page.getByRole('button', { name: T[lang].gotIt }).click();
  await page.waitForTimeout(300);
  return page;
}

async function save(name: string, png: Buffer) {
  const file = path.join(outDir, `${name}.webp`);
  await sharp(png).webp({ quality: 82, effort: 6 }).toFile(file);
  const { size } = Bun.file(file);
  console.log(`${name}.webp  ${(size / 1024).toFixed(0)} KB`);
}

const shots: Record<string, (lang: Lang, theme: Theme) => Promise<void>> = {
  /** Desktop, top of the app: setup sidebar + forecast. */
  overview: async (lang, theme) => {
    const page = await open(lang, theme, false);
    await save(`overview-${lang}-${theme}`, await page.screenshot());
    await page.context().close();
  },
  /** Desktop, the calendar card (first row of months). */
  calendar: async (lang, theme) => {
    const page = await open(lang, theme, false);
    const card = page.locator('section').filter({ has: page.getByRole('heading', { name: T[lang].calendar, exact: true }) }).first();
    await card.scrollIntoViewIfNeeded();
    const box = (await card.boundingBox())!;
    await page.mouse.move(0, 0);
    await save(`calendar-${lang}-${theme}`, await page.screenshot({ clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 470) } }));
    await page.context().close();
  },
  /** Desktop, the setup guide at the hours-left step. */
  guide: async (lang, theme) => {
    const page = await open(lang, theme, false);
    await page.getByRole('button', { name: T[lang].setup }).click();
    await page.locator('dialog[open]').getByRole('button', { name: T[lang].start }).click();
    await page.locator('dialog[open]').getByRole('button', { name: T[lang].next }).click();
    await page.waitForTimeout(300);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); // no focus ring in the picture
    const box = (await page.locator('dialog[open] > div').boundingBox())!;
    await save(`guide-${lang}-${theme}`, await page.screenshot({ clip: box }));
    await page.context().close();
  },
  /** Phone, the forecast. */
  phone: async (lang, theme) => {
    const page = await open(lang, theme, true);
    await save(`phone-${lang}-${theme}`, await page.screenshot());
    await page.context().close();
  },
  /** Phone, a day tapped in the calendar (bottom sheet). */
  'phone-day': async (lang, theme) => {
    const page = await open(lang, theme, true);
    const day = page.locator('[data-date="2026-12-15"]').first();
    await day.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 120));
    await day.tap();
    await page.waitForTimeout(400);
    await save(`phone-day-${lang}-${theme}`, await page.screenshot());
    await page.context().close();
  },
};

for (const [name, take] of Object.entries(shots)) {
  if (only && !only.includes(name)) continue;
  for (const lang of ['de', 'en'] as const) for (const theme of ['light', 'dark'] as const) await take(lang, theme);
}
await browser.close();
if (errors.length) {
  console.error(`Errors in the app:\n${errors.join('\n')}`);
  process.exit(1);
}
