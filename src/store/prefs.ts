import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { jsonStorage } from './storage';

export type Lang = 'de' | 'en';
export type ThemePref = 'system' | 'light' | 'dark';

/** Browser language decides the default: German for `de*`, English for everything else. */
export function detectLang(): Lang {
  const langs = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [];
  return langs[0]?.toLowerCase().startsWith('de') ? 'de' : 'en';
}

interface PrefsState {
  lang: Lang;
  theme: ThemePref;
  /** Show ISO week numbers in the calendar. */
  weekNumbers: boolean;
  /** The setup guide (features/guide) was opened once – don't auto-open it again. */
  guideSeen: boolean;
  setLang: (lang: Lang) => void;
  setTheme: (theme: ThemePref) => void;
  setWeekNumbers: (on: boolean) => void;
  setGuideSeen: (seen: boolean) => void;
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      lang: detectLang(),
      theme: 'system',
      weekNumbers: false,
      guideSeen: false,
      setLang: (lang) => set({ lang }),
      setTheme: (theme) => set({ theme }),
      setWeekNumbers: (weekNumbers) => set({ weekNumbers }),
      setGuideSeen: (guideSeen) => set({ guideSeen }),
    }),
    {
      name: 'kap:prefs',
      version: 1,
      storage: jsonStorage,
      partialize: ({ lang, theme, weekNumbers, guideSeen }) => ({ lang, theme, weekNumbers, guideSeen }),
    },
  ),
);

/** Resolve "system" against the OS setting and stamp <html data-theme>. Returns an unsubscribe fn. */
export function bindTheme(): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const pref = usePrefs.getState().theme;
    const dark = pref === 'dark' || (pref === 'system' && mq.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.lang = usePrefs.getState().lang;
  };
  apply();
  mq.addEventListener('change', apply);
  const unsub = usePrefs.subscribe(apply);
  return () => {
    mq.removeEventListener('change', apply);
    unsub();
  };
}
