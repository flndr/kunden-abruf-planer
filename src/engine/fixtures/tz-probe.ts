/**
 * Prints a JSON fingerprint of engine results. `tz.test.ts` runs this script
 * under several TZ values and requires identical output (legacy bugs #15/#16).
 * Test-only; not imported by the app.
 */
import { computePlan } from '../plan';
import { REGIONS, listHolidays } from '../holidays';
import { GOLDEN, input, week } from './golden';
import type { PlanInput } from '../types';

export function probe(): string {
  const plans: Record<string, PlanInput> = {
    ...GOLDEN,
    // Chile switches DST at midnight (2022-09-11, 2023-04-02); Berlin on 2022-03-27/10-30.
    dst: input(300, 200, '2022-03-20', '2023-04-10', [
      { id: 'v', type: 'vacation', start: '2022-09-09', end: '2022-09-13' },
      { id: 'o', type: 'onsite', start: '2022-03-28', weekly: true },
      { id: 'i', type: 'internal', start: '2022-10-31', hours: 2, weekly: true },
    ]),
    regionsTH: { ...input(500, 500, '2019-01-01', '2026-12-31', [], week(8)), holidays: { region: 'TH', excluded: [] } },
    regionsBE: { ...input(500, 500, '2019-01-01', '2026-12-31', [], week(8)), holidays: { region: 'BE', excluded: [] } },
  };
  const out: Record<string, unknown> = {};
  for (const [name, p] of Object.entries(plans)) out[name] = computePlan(p);
  out.holidays = REGIONS.map((r) => [r, listHolidays(r, '2015-01-01', '2030-12-31')]);
  return JSON.stringify(out);
}

if (import.meta.main) {
  process.stdout.write(probe());
}
