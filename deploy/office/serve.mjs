// A small file server for a first look. Needs Node only:  node server/serve.mjs   then open http://localhost:8360
// It answers only this computer. Another port: node server/serve.mjs 9000. Another folder: node server/serve.mjs 9000 path/to/folder
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(process.argv[3] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'app')), port = Number(process.argv[2] ?? 8360), u = '; charset=utf-8';
const TYPES = { '.html': `text/html${u}`, '.js': `text/javascript${u}`, '.css': `text/css${u}`, '.csv': `text/csv${u}`, '.md': `text/markdown${u}`, '.txt': `text/plain${u}`, '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': `text/vtt${u}`, '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.zip': 'application/zip', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
createServer((q, r) => {
  let file;
  try { file = resolve(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (file.includes('\0')) throw 0; } catch { r.writeHead(400).end(); return; }
  if (file !== root && !file.startsWith(root + sep)) { r.writeHead(403).end(); return; }
  try {
    if (statSync(file).isDirectory()) file = join(file, 'index.html');
    const s = statSync(file);
    // a part of a file: the browser asks for it when someone jumps inside a film
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? ''), part = m && (m[1] || m[2]), a = part ? (m[1] ? +m[1] : Math.max(0, s.size - m[2])) : 0, z = part && m[1] && m[2] ? Math.min(+m[2], s.size - 1) : s.size - 1;
    if (part && a > z) { r.writeHead(416, { 'Content-Range': `bytes */${s.size}` }).end(); return; }
    r.writeHead(part ? 206 : 200, { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': z - a + 1, 'Accept-Ranges': 'bytes', ...(part ? { 'Content-Range': `bytes ${a}-${z}/${s.size}` } : {}), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' });
    if (q.method === 'HEAD' || !s.size) r.end(); else createReadStream(file, { start: a, end: z }).on('error', () => r.destroy()).pipe(r);
  } catch { r.writeHead(404).end('404'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
