import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import pkg from './package.json' with { type: 'json' };

// The release workflow sets KAP_BUILD (its run number); "Über KAP" then shows "2.0.0 · Build 7".
const build = process.env.KAP_BUILD;
const version = build ? `${pkg.version} · Build ${build}` : pkg.version;

// The app ships as ONE self-contained HTML file (see docs/PLAN.md §4).
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile({ removeViteModuleLoader: true })],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  build: {
    target: 'es2022',
    reportCompressedSize: true,
  },
});
