import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// the data version is part of every data address, so an update reaches everybody at once and the files stay cached until then
const version = JSON.parse(readFileSync('public/data/version.json', 'utf8')) as { v: string; built: string };

const preload: Plugin = {
  name: 'foi-preload',
  transformIndexHtml: { order: 'post', handler: (_h, ctx) => (ctx.bundle ? [{ tag: 'link', attrs: { rel: 'preload', href: `./data/core.json?v=${version.v}`, as: 'fetch', crossorigin: 'anonymous' }, injectTo: 'head' as const }] : []) },
};

export default defineConfig(({ mode }) => ({
  base: './', // a relative base: works under any folder, on GitHub Pages and on an office server
  plugins: [react(), preload],
  define: { __DATA_V__: JSON.stringify(version.v), __BUILT__: JSON.stringify(version.built), __OFFICE__: JSON.stringify(mode === 'office') },
  build: { chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: (id: string) => (id.includes('echarts') || id.includes('zrender') ? 'charts' : undefined) } } },
  server: { port: 5188, strictPort: true },
}));
