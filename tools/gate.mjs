#!/usr/bin/env node
// Quality gate for Ariel's sites. node gate.mjs <folder|URL> --level public|kids|private|internal [--repo DIR] [--base /x/] [--files-only] [--runs 3]
// Exit 1 when anything FAILs. Record decisions in <repo>/.gate.json:
// {"waive": {"check-id": "reason"}, "allow": {"docs/files/": "official documents, already published"}}   (allow = folders exempt from office-file and camera-photo)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import http from 'node:http'; import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';

const argv = process.argv.slice(2), flag = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const target = argv[0], LEVELS = ['public', 'kids', 'private', 'internal'], level = flag('level');
if (!target || !LEVELS.includes(level)) { console.error('usage: gate.mjs <folder|URL> --level ' + LEVELS.join('|') + ' [--repo DIR] [--base /x/] [--files-only]'); process.exit(2); }
const isUrl = /^https?:/.test(target), repo = flag('repo'), filesOnly = argv.includes('--files-only'), open = level === 'public' || level === 'kids';
if (!isUrl && !fs.existsSync(path.join(target, 'index.html'))) { console.error('no index.html in ' + target); process.exit(2); }
let waive = {}, allow = {}; const gf = repo && path.join(repo, '.gate.json');
if (gf && fs.existsSync(gf)) ({ waive = {}, allow = {} } = JSON.parse(fs.readFileSync(gf, 'utf8')));
const allowed = r => Object.keys(allow).some(a => r.startsWith(a));
const count = { PASS: 0, WARN: 0, FAIL: 0, WAIVED: 0 };
const say = (lv, id, msg) => { if (lv === 'FAIL' && waive[id]) { lv = 'WAIVED'; msg += ` (reason: ${waive[id]})`; } count[lv]++; console.log(`[${lv}] ${id}: ${msg}`); };
const check = (ok, id, good, bad, lv = 'FAIL') => ok ? say('PASS', id, good) : say(lv, id, bad);
const some = (a, n = 5) => a.slice(0, n).join(', ') + (a.length > n ? ` … +${a.length - n}` : '');
const mb = n => (n / 1048576).toFixed(1) + 'MB';

/* ---------- files ---------- */
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['.git', 'node_modules'].includes(e.name)) continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : e.isFile() && o.push(p); } return o; };
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', '-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const files = new Set(isUrl ? [] : walk(target)); let isGit = false;
if (repo) { try { git('ls-files', '-z').split('\0').filter(Boolean).forEach(f => { const p = path.join(repo, f); if (fs.existsSync(p)) files.add(p); }); isGit = true; } catch { say('WARN', 'repo', 'not a git repository, so history and tracked files were not checked'); } }
const rel = p => path.relative(repo || target, p), list = [...files];
if (list.length) {
  const text = list.filter(p => /\.(html?|m?[jt]sx?|json|css|md|txt|csv|tsv|py|ya?ml|toml|env|svg|xml|rules)$|\/\.env/i.test(p) && fs.statSync(p).size < 30e6);
  // private words live outside every repo and outside this skill: ~/.config/ariel-site/private-terms.txt, one per line
  const tf = path.join(os.homedir(), '.config/ariel-site/private-terms.txt');
  const terms = fs.existsSync(tf) ? fs.readFileSync(tf, 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#')) : [];
  const SECRET = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{30,}|\bAKIA[0-9A-Z]{16}\b|\bxox[bap]-[\w-]{20,}/;
  const hitT = [], hitS = [], hitG = [], cdn = [], keys = [], colors = new Set();
  for (const p of text) {
    const s = fs.readFileSync(p, 'utf8');
    if (terms.some(t => s.includes(t))) hitT.push(rel(p));
    if (SECRET.test(s)) hitS.push(rel(p));
    if (/\bAIza[\w-]{35}/.test(s)) hitG.push(rel(p));
    if (/\.(html?|m?[jt]sx?)$/i.test(p) && s.length < 3e6) {
      const loose = [...s.matchAll(/<script\b[^>]*\bsrc=["']https?:[^>]*>/gi)].some(m => !/\bintegrity=/i.test(m[0]));                 // can be replaced at the source without anyone noticing
      const floating = [...s.matchAll(/https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com|esm\.sh)\/((?:@[\w.-]+\/)?[\w.-]+)(@[^/"'`\s]*)?/g)].some(m => !/^@\d+\.\d+\.\d+/.test(m[2] || ''));
      if (loose || floating) cdn.push(rel(p));
      if (/exportKey\s*\(/.test(s) && /localStorage\.setItem/.test(s)) keys.push(rel(p));
    }
    if (/\.(css|[jt]sx|html)$/.test(p) && !/tokens\.css$/.test(p) && s.length < 1e6) (s.match(/#[0-9a-f]{6}\b/gi) || []).forEach(c => colors.add(c.toLowerCase()));
  }
  if (!terms.length) say('WARN', 'private-term', 'no private word list on this computer, so names were not checked');
  else check(!hitT.length || !open, 'private-term', `none of the ${terms.length} private words found`, 'private names in: ' + some(hitT));
  if (isGit && terms.length && open) { const h = terms.filter(t => git('log', '--all', '--format=%h', '-S' + t).trim()); check(!h.length, 'private-history', 'private words not in the history either', `${h.length} private word(s) in old versions. Deleting the file is not enough`); }
  check(!hitS.length, 'secret', 'no keys or tokens', 'key or token in: ' + some(hitS));
  if (hitG.length) say('WARN', 'google-key', `Google key in ${some(hitG)}. Normal for Firebase in a browser, but the database rules and key limits must do the protecting`);
  check(!cdn.length, 'outside-code', 'outside code is locked to one version', 'outside script without an integrity hash or an exact version: ' + some(cdn));
  check(!keys.length, 'key-storage', 'no exported key in localStorage', 'a decryption key is exported and kept in localStorage, where every site on the same address can read it: ' + some(keys));
  const office = list.filter(p => /\.(xlsx?|docx?|pptx?|numbers|pages|sqlite|db|pem|p12|kdbx)$|(^|\/)\.env(\.|$)|password[^/]*\.txt$/i.test(p) && !/\.env\.example$/.test(p)).map(rel).filter(r => !allowed(r));
  check(!office.length || !open, 'office-file', 'no office documents, databases or password files', 'would become public: ' + some(office));
  const imgs = list.filter(p => /\.(jpe?g|png|webp|avif|heic)$/i.test(p));
  const cam = imgs.filter(p => { const b = fs.readFileSync(p).subarray(0, 65536).toString('latin1'); return /\.(jpe?g|heic)$/i.test(p) && b.includes('Exif') && /Apple|Canon|NIKON|SONY|samsung|Google|FUJIFILM|OLYMPUS|iPhone/.test(b); }).map(rel).filter(r => !allowed(r));
  check(!cam.length || !open, 'camera-photo', 'no file carries camera details', 'straight from a camera, may include location: ' + some(cam));
  const big = list.filter(p => fs.statSync(p).size > 95e6).map(rel), heavy = imgs.filter(p => fs.statSync(p).size > 4e5).map(rel);
  check(!big.length, 'file-size', 'no file near the 100MB limit', 'too large for GitHub: ' + some(big));
  if (heavy.length) say('WARN', 'heavy-image', `${heavy.length} images over 400KB: ${some(heavy)}`);
  check(colors.size <= 25, 'colours', `${colors.size} colours outside tokens.css`, `${colors.size} different colours outside tokens.css (aim for 25 or fewer)`, 'WARN');
  if (isGit) {
    const co = git('count-objects', '-v'), kb = ['size', 'size-pack'].reduce((s, k) => s + +(new RegExp(`^${k}: (\\d+)`, 'm').exec(co) || [0, 0])[1], 0);
    check(kb < 800e3, 'repo-size', `history is ${mb(kb * 1024)}`, `history is ${mb(kb * 1024)}; GitHub recommends under 1GB. Is every publish rewriting unchanged files?`);
  }
}

/* ---------- browser ---------- */
let out;
if (!filesOnly) {
  const cache = process.env.SITE_GATE_HOME || path.join(os.homedir(), '.cache/ariel-site'), req = createRequire(path.join(cache, 'x.js'));
  const { chromium } = req('playwright-core'), { AxeBuilder } = req('@axe-core/playwright');
  out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-gate-')); let base = target, server;
  if (!isUrl) {
    const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
    const pre = flag('base', '/'), root = path.resolve(target);
    server = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split('?')[0]); if (!u.startsWith(pre)) { r.writeHead(404); return r.end(); }
      let f = path.resolve(root, u.slice(pre.length)); if (f !== root && !f.startsWith(root + path.sep)) { r.writeHead(403); return r.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      const e = path.extname(f), z = /html|js|css|json|svg|webmanifest/.test(e), b = fs.readFileSync(f);
      r.writeHead(200, { 'content-type': T[e] || 'application/octet-stream', 'cache-control': 'max-age=600', ...(z ? { 'content-encoding': 'gzip' } : {}) }); r.end(z ? zlib.gzipSync(b) : b);
    }); await new Promise(r => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}${pre}`;
  }
  const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', origin = new URL(base).origin;
  const browser = await chromium.launch({ executablePath: exe }), errs = new Set(), miss = new Set(), hosts = new Set(); let bytes = 0, meta, a11y = new Map();
  for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, locale: 'he-IL' }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable');
    if (name === 'phone') cdp.on('Network.loadingFinished', e => bytes += e.encodedDataLength);
    p.on('pageerror', e => errs.add(e.message.slice(0, 120))); p.on('response', r => { const u = new URL(r.url()); if (!/^http/.test(u.protocol)) return; if (r.status() >= 400) miss.add(`${r.status()} ${u.pathname}`); if (u.origin !== origin) hosts.add(u.host); });
    await p.goto(base, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(3500);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 1, `overflow-${name}`, 'nothing spills sideways', `page is ${over}px wider than the screen`);
    await p.screenshot({ path: path.join(out, name + '.png') }); await p.screenshot({ path: path.join(out, name + '-full.png'), fullPage: true });
    for (const v of (await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations) if (['serious', 'critical'].includes(v.impact)) a11y.set(v.id, Math.max(a11y.get(v.id) || 0, v.nodes.length));
    meta ??= await p.evaluate(() => { const m = s => document.querySelector(s)?.getAttribute('content') || ''; const h = document.documentElement; return { lang: h.lang, dir: getComputedStyle(h).direction, title: document.title, desc: m('meta[name=description]'), og: m('meta[property="og:image"]'), vp: m('meta[name=viewport]'), robots: m('meta[name=robots]'), csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy" i]'), statement: [...document.querySelectorAll('a,button')].some(a => /נגישות/.test(a.textContent)) }; });
    await ctx.close();
  }
  check(!errs.size, 'script-errors', 'no script errors', some([...errs], 3)); check(!miss.size, 'missing-files', 'every file loads', some([...miss]));
  check(!a11y.size, 'accessibility', 'no serious automatic findings (manual pass still needed)', [...a11y].map(([k, n]) => `${k} ×${n}`).join(', '));
  check(meta.lang.startsWith('he') && meta.dir === 'rtl', 'hebrew', 'lang=he, right to left', `lang="${meta.lang}" direction=${meta.dir}`, 'WARN');
  check(!/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0+)?\b/.test(meta.vp) && meta.vp, 'zoom', 'visitors can zoom', 'zoom is blocked or viewport is missing');
  check(bytes < 2.5e6, 'transfer', `${mb(bytes)} on entry`, `${mb(bytes)} on entry; load heavy data on first use`);
  if (open) {
    check(meta.title && meta.desc, 'title-description', 'present', 'title or description missing');
    check(/^https:\/\//.test(meta.og), 'share-image', 'present', 'no og:image with a full https address, so a shared link shows no picture');
    check(meta.statement, 'statement', 'accessibility statement is linked', 'no link to an accessibility statement', level === 'public' ? 'FAIL' : 'WARN');
  } else check(/noindex/.test(meta.robots), 'noindex', 'search engines are told to stay out', 'missing robots noindex');
  check(meta.csp, 'content-policy', 'present in the page', 'no content policy in the page (fine if the host sends one as a header)', 'WARN');
  const ext = [...hosts].filter(h => !/fonts\.(googleapis|gstatic)\.com/.test(h)); check(!ext.length, 'third-parties', 'no outside services beyond fonts', 'contacts: ' + some(ext), level === 'public' ? 'WARN' : 'FAIL');
  const pics = list.filter(p => /\.(jpe?g|png|webp|avif)$/i.test(p));      // a person must look: the gate cannot recognise a child
  if (pics.length) {
    const f = path.join(out, 'images.html'), p = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    fs.writeFileSync(f, '<body style="display:flex;flex-wrap:wrap;gap:8px;font:11px sans-serif">' + pics.slice(0, 160).map(x => `<div style="width:160px"><img src="${new URL('file://' + path.resolve(x)).href}" style="width:160px;height:120px;object-fit:contain;background:#ddd"><br>${path.basename(x)}</div>`).join(''));
    await p.goto('file://' + f); await p.waitForTimeout(1200); await p.screenshot({ path: path.join(out, 'images.png'), fullPage: true });
    say('WARN', 'look-at-images', `${pics.length} images${pics.length > 160 ? ' (first 160 shown)' : ''}; open images.png and confirm nothing personal is there`);
  }
  await browser.close();
  // speed: median of several phone runs
  const runs = []; const bin = path.join(cache, 'node_modules/lighthouse/cli/index.js');
  const { spawn } = await import('node:child_process');
  for (let i = 0; i < +flag('runs', 3); i++) {
    const f = path.join(out, `speed-${i}.json`);
    await new Promise(r => spawn(process.execPath, [bin, base, '--quiet', '--only-categories=performance', '--chrome-flags=--headless=new', '--output=json', '--output-path=' + f], { stdio: 'ignore', env: { ...process.env, CHROME_PATH: exe } }).on('close', r));
    try { const d = JSON.parse(fs.readFileSync(f)); if (d.categories.performance.score != null) runs.push([Math.round(d.categories.performance.score * 100), d.audits['cumulative-layout-shift'].numericValue, d.audits['largest-contentful-paint'].numericValue / 1000]); } catch { }
  }
  if (!runs.length) say('FAIL', 'speed', 'could not be measured');
  else { const med = k => runs.map(r => r[k]).sort((a, b) => a - b)[runs.length >> 1]; const s = med(0), d = `phone speed ${s} (runs ${runs.map(r => r[0]).join('/')}), main content after ${med(2).toFixed(1)}s`; check(s >= 85, 'speed', d, d, s < 70 ? 'FAIL' : 'WARN'); check(med(1) <= .1, 'layout-shift', 'page does not jump', `page jumps while loading (${med(1).toFixed(2)}, aim ≤0.10)`, med(1) > .25 ? 'FAIL' : 'WARN'); }
  server?.close();
}
console.log(`\nPASS ${count.PASS} · WARN ${count.WARN} · FAIL ${count.FAIL} · WAIVED ${count.WAIVED}` + (out ? `\nLook at the pictures: ${out}` : ''));
process.exit(count.FAIL ? 1 : 0);
