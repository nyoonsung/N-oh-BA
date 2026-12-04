import { defineConfig } from 'vite';

// GitHub Pages serves the game under /N-oh-BA/; Cloudflare Pages (which sets
// CF_PAGES=1 during its builds) serves it from the domain root.
const productionBase = process.env.CF_PAGES ? '/' : '/N-oh-BA/';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? productionBase : '/',
  server: { host: '0.0.0.0', port: 5173, strictPort: true },
  preview: { host: '0.0.0.0', port: 4173 }
}));
