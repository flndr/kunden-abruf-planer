import { Header } from './app/Header';
import { ExampleBanner } from './app/ExampleBanner';
import { About } from './features/about/About';
import { Breakdown } from './features/breakdown/Breakdown';
import { CalendarSection } from './features/calendar/CalendarSection';
import { EntriesSection } from './features/entries/EntriesSection';
import { EntryEditor } from './features/entries/EntryEditor';
import { Forecast } from './features/forecast/Forecast';
import { Guide } from './features/guide/Guide';
import { SetupPanel } from './features/setup/SetupPanel';

/**
 * Layout (docs/PLAN.md §3):
 *  - desktop: setup sidebar left (sticky), forecast + the rest right
 *  - mobile: forecast first ("answer first"), then setup, then the rest
 */
export function App() {
  return (
    <div id="top" className="min-h-dvh">
      <Header />
      <div className="mx-auto max-w-[1600px] px-3 pb-16 pt-4 sm:px-6 sm:pt-6">
        <ExampleBanner />
        <div className="grid gap-4 [grid-template-areas:'forecast'_'setup'_'rest'] lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-6 lg:[grid-template-areas:'setup_forecast'_'setup_rest'] lg:[grid-template-rows:auto_1fr]">
          <aside className="min-w-0 [grid-area:setup]">
            <div className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:pb-2 lg:[scrollbar-width:thin]">
              <SetupPanel />
            </div>
          </aside>
          <div className="min-w-0 [grid-area:forecast]">
            <Forecast />
          </div>
          <main className="flex min-w-0 flex-col gap-4 [grid-area:rest] lg:gap-6">
            <CalendarSection />
            <EntriesSection />
            <Breakdown />
            <About />
          </main>
        </div>
      </div>
      <EntryEditor />
      <Guide />
    </div>
  );
}
