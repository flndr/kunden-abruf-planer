import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { bindTheme, usePrefs } from '../../src/store/prefs';
import { Landing } from './Landing';
import './landing.css';

// `?lang=de|en` in the address wins (for sharing a link); otherwise the stored or browser language.
const param = new URLSearchParams(location.search).get('lang');
if (param === 'de' || param === 'en') usePrefs.getState().setLang(param);

bindTheme();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Landing />
  </StrictMode>,
);
