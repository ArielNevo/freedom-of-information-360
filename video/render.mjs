// Draws a film frame by frame in Chrome and gives the frames to ffmpeg. "npx vite" must be running.
//   node video/render.mjs deep                        -> video/out/deep.mp4, without sound (sound.py adds it)
//   node video/render.mjs deep --still all /tmp/deep  -> two pictures of every scene, to look at before drawing the film
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(os.homedir() + '/.cache/ariel-site/x.js')('playwright-core'), H = fileURLToPath(new URL('.', import.meta.url)), FF = process.env.FFMPEG ?? 'ffmpeg';
const [film, flag, times, out] = process.argv.slice(2), FPS = 25, PAGES = 5, b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const open = async () => {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => { console.error('ERROR', e.message); process.exit(1); });
  await p.goto(`http://localhost:5188/video/?film=${film}`); await p.waitForSelector('body[data-ready]', { state: 'attached', timeout: 30000 }); return p;
};
if (flag === '--still') {
  const p = await open(), f = await p.evaluate(() => window.film); console.log(film, f.end.toFixed(1), f.scenes.map((s) => `${s.id}@${s.start.toFixed(1)}+${s.d.toFixed(1)}`).join(' '));
  const ts = times === 'all' ? f.scenes.flatMap((s) => [s.start + s.d * 0.45, s.start + s.d - 0.7]) : times.split(',').map(Number);
  for (const [i, t] of ts.entries()) { await p.evaluate((x) => window.renderFrame(x), t); await p.screenshot({ path: `${out}-${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
  await b.close(); process.exit();
}
mkdirSync(H + 'out', { recursive: true });
const pages = await Promise.all(Array.from({ length: PAGES }, open)), f = await pages[0].evaluate(() => window.film), N = Math.round(f.end * FPS), t0 = Date.now(), ready = new Map();
writeFileSync(`${H}out/${film}.json`, JSON.stringify(f));
const ff = spawn(FF, ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', `${H}out/${film}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
let next = 0, sent = 0, chain = Promise.resolve();
const flush = async () => { while (ready.has(sent)) { const x = ready.get(sent); ready.delete(sent++); if (!ff.stdin.write(x)) await new Promise((r) => ff.stdin.once('drain', r)); } };
await Promise.all(pages.map(async (p) => {
  while (next < N) { const i = next++; while (i - sent > 60) await new Promise((r) => setTimeout(r, 20)); await p.evaluate((x) => window.renderFrame(x), i / FPS); ready.set(i, await p.screenshot({ type: 'jpeg', quality: 96 })); chain = chain.then(flush); await chain; }
}));
await chain; ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await b.close(); console.log(film, `${f.end.toFixed(1)} s`, `${N} frames`, `drawn in ${Math.round((Date.now() - t0) / 1000)} s`);
