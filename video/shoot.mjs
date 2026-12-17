// Real screens of the site for the films, with the place of every element that the camera or the pointer goes to.
// Usage, with "npx vite" running: node video/shoot.mjs
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(os.homedir() + '/.cache/ariel-site/x.js')('playwright-core'), OUT = fileURLToPath(new URL('./shots/', import.meta.url)), SITE = 'http://localhost:5188/#';
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }), p = await b.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }), all = {};
const go = async (u) => { await p.goto('about:blank'); await p.goto(SITE + u, { waitUntil: 'networkidle' }); await p.waitForFunction(() => !document.querySelector('.load')); await p.waitForTimeout(700); };
const top = async (l, gap = 130) => { await l.evaluate((e, g) => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, e.getBoundingClientRect().top + scrollY - g); }, gap); await p.waitForTimeout(400); };
const shot = async (k, boxes = {}) => { await p.screenshot({ path: `${OUT}${k}.jpg`, type: 'jpeg', quality: 93 }); const o = {}; for (const [n, l] of Object.entries(boxes)) { const r = await l.first().boundingBox(); if (!r) throw new Error(`${k}: no ${n}`); o[n] = [r.x, r.y, r.width, r.height].map(Math.round); } all[k] = o; console.log(k, JSON.stringify(o)); };
const btn = (n) => p.getByRole('button', { name: n }), card = (t) => p.locator('.card').filter({ hasText: t });

await go('/'); const box = p.locator('main input').first(); await shot('home', { search: box });
let typed = ''; for (const c of 'נתניה') { typed += c; await box.fill(typed); await p.waitForTimeout(250); await shot(`type${typed.length}`, typed === 'נתניה' ? { search: box, first: p.getByRole('option').first() } : { search: box }); }
await go('/authority/netanya'); await shot('body', { title: p.locator('main h1'), requests: card('בקשות ב־2025'), given: card('נענו במידע, במלואו'), t30: card('מהתשובות ניתנו בתוך 30 יום'), refused: card('מהבקשות נדחו') });
const src = p.getByRole('heading', { name: /מאיפה|מקור/ }).first(); await top(src, 200); await shot('source', { head: src });
await go('/compare?ids=netanya,jerusalem,beer-sheva'); await shot('compare', { add: p.locator('main input').first(), chips: p.getByText('באר שבע').first() });
await go('/local?m=t30'); const map = p.locator('.plot').first(); await shot('mapTop', { metric: p.locator('main select').first() }); await top(map, 190); await shot('map', { map });
await go('/explore?r=group&c=year&m=t30'); await shot('explore', { rows: p.getByLabel('שורות'), cols: p.getByLabel('עמודות'), table: p.locator('main table').first(), share: btn('העתקת קישור'), excel: btn('Excel') });
await go('/answers?q=מצלמות'); await shot('answers', { search: p.locator('main input').first(), hit: p.locator('.hit, .card').filter({ hasText: 'רשימת המצלמות' }) });
await go('/explore'); await shot('missing', { cell: p.getByText('אין נתון').first(), table: p.locator('main table').first() });
await go('/data'); await shot('data', { title: p.locator('main h1') });
for (const [k, u] of [['times', '/times'], ['refusals', '/refusals'], ['deep', '/deep?x=ministry-of-education'], ['complaints', '/complaints'], ['insights', '/insights'], ['measure', '/measure']]) { await go(u); await shot(k); }
writeFileSync(OUT + 'shots.json', JSON.stringify(all)); await b.close();
