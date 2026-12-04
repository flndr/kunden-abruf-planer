import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

/**
 * The landing page (landing/) – a static page for GitHub Pages that presents KAP. It shares the
 * app's styles, fonts, components and calculation (imports from ../src) but not its single-file
 * build. Relative paths, so it works from any folder (github.io/<repo>/). Output: dist-landing/.
 */
export default defineConfig(({ command }) => ({
  root: path.resolve(import.meta.dirname, 'landing'),
  base: command === 'build' ? './' : '/',
  publicDir: path.resolve(import.meta.dirname, 'landing/public'),
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 5200, fs: { allow: [import.meta.dirname] } },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist-landing'),
    emptyOutDir: true,
    target: 'es2022',
  },
}));
