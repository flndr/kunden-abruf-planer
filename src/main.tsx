import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bindTheme } from './store/prefs';
import './index.css';

declare global {
  const __APP_VERSION__: string;
}

bindTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
