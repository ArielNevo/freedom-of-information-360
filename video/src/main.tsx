/** Draws one frame of a film. render.mjs asks for frame after frame: /video/?film=deep, then renderFrame(seconds) */
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import '../../src/styles.css';
import { buildDb, setDb } from '../../src/lib/data';
import { guide, understand } from './explain';
import { deep } from './deep';
import { clipInfo, promoA, promoB } from './promo';
import { C, clamp, type P } from './kit';
import lines from './lines.json';

declare global { interface Window { renderFrame: (t: number) => Promise<void>; film: { end: number; scenes: { id: string; start: number; d: number }[] } } }
const q = new URLSearchParams(location.search), film = q.get('film') ?? 'guide', get = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const [core, comp, timing, clips] = await Promise.all([get('/data/core.json'), get('/data/complaints.json'), get('./narration/timing.json'), get('./clips/clips.json')]);
const db = buildDb(core); setDb(db); Object.assign(clipInfo, clips ?? {});
const make: Record<string, () => Record<string, (p: P) => React.ReactNode>> = { guide: () => guide, understand: () => understand(db), deep: () => deep(db, comp.rows), question: () => promoA(db), person: () => promoB(db) };
const L = lines as Record<string, { say: string }>, S = make[film](), ids = Object.keys(S), TAIL = 1.6;
let at = 0; const scenes = ids.map((id) => { const voice = timing?.[id] ?? (L[id] ? L[id].say.length / 13 : 2.2), d = 0.8 + voice + 0.9, start = at; at += d; return { id, start, d }; });
scenes.at(-1)!.d += TAIL; const end = at + TAIL; window.film = { end, scenes };
const root = createRoot(document.getElementById('root')!), FADE = 0.45, promo = film === 'question' || film === 'person';
const frame = (t: number) => <div style={{ position: 'fixed', left: 0, top: 0, width: 1920, height: 1080, overflow: 'hidden', background: promo ? '#081424' : C.cream }}>
  {scenes.map((s, i) => { const u = t - s.start; if (u < (i ? -FADE : 0) || u >= s.d) return null; const p: P = { t: Math.max(0, u), d: i === scenes.length - 1 ? s.d - TAIL : s.d, text: L[s.id]?.say ?? '' }; return <div key={s.id} style={{ position: 'absolute', inset: 0, opacity: i ? clamp((u + FADE) / FADE) : 1 }}>{S[s.id](p)}</div>; })}
  <div style={{ position: 'absolute', inset: 0, background: '#081424', opacity: Math.max(1 - t / 0.5, clamp((t - end + 0.8) / 0.8)) }} /></div>;
window.renderFrame = async (t) => {
  flushSync(() => root.render(frame(t)));
  const s = [...scenes].reverse().find((x) => t >= x.start)!;
  for (const a of document.getAnimations()) { a.pause(); a.currentTime = (t - s.start) * 1000; }
  await Promise.all([...document.images].map((i) => i.decode().catch(() => { throw new Error(`no picture ${i.src}`); })));
};
await document.fonts.load('900 40px "Frank Ruhl Libre"', 'אב12'); await document.fonts.load('600 40px Heebo', 'אב12'); await document.fonts.ready;
await window.renderFrame(+(q.get('t') ?? 0)); document.body.dataset.ready = '1';
