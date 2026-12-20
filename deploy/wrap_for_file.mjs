// The office edition opens with a double click on index.html, without a server. A browser fetches no file there,
// so every data file the site reads gets a twin script next to it: "core.json" -> "core.json.js", which hands the
// same content to the site (src/lib/load.ts). Usage: node deploy/wrap_for_file.mjs <the app folder>
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
const app = process.argv[2];
if (!app || !existsSync(join(app, 'index.html'))) { console.error('usage: node deploy/wrap_for_file.mjs <app folder>'); process.exit(1); }
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; }) : []);
const files = [
  ...walk(join(app, 'data')).filter((f) => f.endsWith('.json')),
  ...['library.json', 'pages.json'].map((n) => join(app, 'library', n)).filter(existsSync),
  ...walk(join(app, 'library', 'tables')).filter((f) => f.endsWith('.json')),
  ...walk(join(app, 'library', 'docs')).filter((f) => f.endsWith('.md')),
  ...walk(join(app, 'media')).filter((f) => f.endsWith('.vtt')),
];
let bytes = 0;
for (const f of files) {
  const key = relative(app, f).split(sep).join('/'), text = readFileSync(f, 'utf8');
  const value = f.endsWith('.json') ? (JSON.parse(text), text.trim()) : JSON.stringify(text);
  const out = `window.__foi&&window.__foi(${JSON.stringify(key)},${value});\n`;
  writeFileSync(`${f}.js`, out); bytes += out.length;
}
console.log(`${files.length} files ready to open without a server (${(bytes / 1e6).toFixed(1)} MB)`);
