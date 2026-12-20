import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// the data version is part of every data address, so an update reaches everybody at once and the files stay cached until then
const version = JSON.parse(readFileSync('public/data/version.json', 'utf8')) as { v: string; built: string };

const preload: Plugin = {
  name: 'foi-preload',
  transformIndexHtml: { order: 'post', handler: (_h, ctx) => (ctx.bundle ? [{ tag: 'link', attrs: { rel: 'preload', href: `./data/core.json?v=${version.v}`, as: 'fetch', crossorigin: 'anonymous' }, injectTo: 'head' as const }] : []) },
};

// The office edition also opens with a double click on index.html, without a server (file://).
// A browser runs no module script and fetches no file there, so the code is one classic script
// and the data comes as small script files (deploy/wrap_for_file.mjs) instead of fetch.
// The fonts travel inside the code (a browser loads no font file there), and the captions play from memory (blob:)
const classic: Plugin = {
  name: 'foi-classic-script',
  enforce: 'pre',
  transform: (code, id) => (id.endsWith('/src/styles.css') ? code.replace(/url\(\/fonts\/([\w-]+\.woff2)\)/g, (_m, f: string) => `url(data:font/woff2;base64,${readFileSync(`public/fonts/${f}`).toString('base64')})`) : undefined),
  transformIndexHtml: {
    order: 'post',
    handler: (h) => h.replace(/<script type="module" crossorigin/g, '<script defer').replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"').replace(/<link rel="preload" as="font"[^>]*>\n?/g, '')
      .replace("default-src 'self'", "default-src 'self' file:").replace("script-src 'self'", "script-src 'self' file:").replace("font-src 'self'", "font-src 'self' data:").replace("media-src 'self'", "media-src 'self' file: blob:"),
  },
};

export default defineConfig(({ mode }) => {
  const office = mode === 'office';
  return {
    base: './', // a relative base: works under any folder, on GitHub Pages and on an office server
    plugins: [react(), office ? classic : preload],
    define: { __DATA_V__: JSON.stringify(version.v), __BUILT__: JSON.stringify(version.built), __OFFICE__: JSON.stringify(office) },
    build: office
      ? { chunkSizeWarningLimit: 4000, modulePreload: false, rollupOptions: { output: { format: 'iife' as const, inlineDynamicImports: true } } }
      : { chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: (id: string) => (id.includes('echarts') || id.includes('zrender') ? 'charts' : undefined) } } },
    server: { port: 5188, strictPort: true },
  };
});
