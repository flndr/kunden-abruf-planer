import { useMemo } from 'react';
import { usePrefs, type Lang } from '../store/prefs';
import { makeFormat, type Format } from './format';
import { about } from './messages/about';
import { breakdown } from './messages/breakdown';
import { calendar } from './messages/calendar';
import { common } from './messages/common';
import { entries } from './messages/entries';
import { forecast } from './messages/forecast';
import { guide } from './messages/guide';
import { io } from './messages/io';
import { setup } from './messages/setup';

const areas = { common, setup, forecast, calendar, entries, breakdown, about, io, guide };

export type Messages = { [K in keyof typeof areas]: (typeof areas)[K]['en'] };

const cache = new Map<Lang, Messages>();

export function messagesFor(lang: Lang): Messages {
  let m = cache.get(lang);
  if (!m) {
    m = Object.fromEntries(Object.entries(areas).map(([k, v]) => [k, v[lang]])) as Messages;
    cache.set(lang, m);
  }
  return m;
}

export interface I18n {
  lang: Lang;
  /** Typed messages: `m.common.category.remote`, `m.forecast.title`, … */
  m: Messages;
  /** Locale-aware number/date formatters. */
  fmt: Format;
}

export function useI18n(): I18n {
  const lang = usePrefs((s) => s.lang);
  return useMemo(() => ({ lang, m: messagesFor(lang), fmt: makeFormat(lang) }), [lang]);
}

export type { Lang };
