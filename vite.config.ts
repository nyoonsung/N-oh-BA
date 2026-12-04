import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

// GitHub Pages serves the game under /N-oh-BA/; Cloudflare Pages (which sets
// CF_PAGES=1 during its builds) serves it from the domain root.
const productionBase = process.env.CF_PAGES ? '/' : '/N-oh-BA/';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? productionBase : '/',
  build: { rollupOptions: { input: { main: resolve(root, 'index.html'), gm: resolve(root, 'gm.html') } } },
  server: { host: '0.0.0.0', port: 5173, strictPort: true },
  preview: { host: '0.0.0.0', port: 4173 }
}));
