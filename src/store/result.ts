import { useShallow } from 'zustand/react/shallow';
import { computePlan, type PlanInput, type PlanResult } from '../engine';
import { usePlan } from './plan';

/** The engine input, shallow-compared so it only changes when the plan changes. */
export function usePlanInput(): PlanInput {
  return usePlan(
    useShallow((s) => ({ budget: s.budget, period: s.period, week: s.week, holidays: s.holidays, entries: s.entries })),
  );
}

// One shared cache for all components: store slices are immutable, so reference
// equality of the five slices means "same input".
let cache: { input: PlanInput; result: PlanResult } | null = null;

export function computeCached(input: PlanInput): PlanResult {
  if (
    cache &&
    cache.input.budget === input.budget &&
    cache.input.period === input.period &&
    cache.input.week === input.week &&
    cache.input.holidays === input.holidays &&
    cache.input.entries === input.entries
  ) {
    return cache.result;
  }
  const result = computePlan(input);
  cache = { input, result };
  return result;
}

/** The computed plan. Cheap to call from many components (shared cache). */
export function usePlanResult(): PlanResult {
  return computeCached(usePlanInput());
}
