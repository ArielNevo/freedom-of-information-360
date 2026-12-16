// A small file server for a first look. Needs Node only:  node server/serve.mjs   then open http://localhost:8360
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = normalize(join(dirname(fileURLToPath(import.meta.url)), '..', 'app')), port = Number(process.argv[2] ?? 8360);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.csv': 'text/csv; charset=utf-8' };
createServer((q, r) => {
  let file;
  try { file = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); } catch { r.writeHead(400).end(); return; }
  if (file !== root && !file.startsWith(root + sep)) { r.writeHead(403).end(); return; }
  try { if (statSync(file).isDirectory()) file = join(file, 'index.html'); const s = statSync(file); r.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Content-Length': s.size, 'X-Content-Type-Options': 'nosniff' }); if (q.method === 'HEAD') r.end(); else createReadStream(file).pipe(r); }
  catch { r.writeHead(404).end('404'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
