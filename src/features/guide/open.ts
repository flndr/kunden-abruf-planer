import { useUi } from '../../store/ui';
import type { GuideStep } from './model';

/**
 * Which step the next guide session starts at. The example banner's "Start with my project"
 * skips the welcome (the user already chose); everything else starts with it.
 * Read (not consumed) when a session starts, reset when the guide closes – so React's
 * double render in StrictMode reads the same value.
 */
let requested: GuideStep = 'welcome';

export function startGuide(at: GuideStep = 'welcome'): void {
  requested = at;
  useUi.getState().openGuide();
}

export const requestedStart = (): GuideStep => requested;

export function resetStartRequest(): void {
  requested = 'welcome';
}
