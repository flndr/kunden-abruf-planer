/**
 * Golden scenarios G1–G5 from docs/ANALYSIS.md §9.3 as v2 `PlanInput`s
 * (legacy behaviour: region BY, Mariä Himmelfahrt not counted).
 * Test-only; not imported by the app.
 */
import type { Entry, PlanInput, Weekday } from '../types';

export const week = (mon: number, tue = mon, wed = mon, thu = mon, fri = mon): Record<Weekday, number> => ({
  mon,
  tue,
  wed,
  thu,
  fri,
});

export function input(
  remote: number,
  onsite: number,
  start: string,
  end: string,
  entries: Entry[] = [],
  w: Record<Weekday, number> = week(8),
): PlanInput {
  return {
    budget: { remote, onsite },
    period: { start, end },
    week: w,
    holidays: { region: 'BY', excluded: ['MARIAHIMMELFAHRT'] },
    entries,
  };
}

export const G1 = input(580, 300, '2022-05-01', '2022-10-31');

export const G2 = input(300, 120, '2022-06-01', '2022-09-30', [
  { id: 'onsite-wed', type: 'onsite', start: '2022-06-08', weekly: true },
  { id: 'internal-mon', type: 'internal', start: '2022-06-13', hours: 2, weekly: true },
  { id: 'internal-day', type: 'internal', start: '2022-07-05' },
  { id: 'vacation', type: 'vacation', start: '2022-08-01', end: '2022-08-12' },
]);

export const G3 = input(
  60,
  40,
  '2022-12-19',
  '2023-01-13',
  [
    { id: 'internal-3h', type: 'internal', start: '2022-12-29', hours: 3 },
    { id: 'onsite', type: 'onsite', start: '2023-01-10' },
    { id: 'vacation', type: 'vacation', start: '2022-12-30' },
  ],
  week(9, 9, 9, 9, 4),
);

export const G4 = input(100, 8, '2027-08-02', '2027-08-31', [
  { id: 'onsite-1', type: 'onsite', start: '2027-08-04' },
  { id: 'onsite-2', type: 'onsite', start: '2027-08-05' },
  { id: 'internal-10h', type: 'internal', start: '2027-08-10', hours: 10 },
]);

export const G5 = input(125, 150, '2022-05-02', '2022-10-31', [], week(7.7));

export const GOLDEN = { G1, G2, G3, G4, G5 } as const;
