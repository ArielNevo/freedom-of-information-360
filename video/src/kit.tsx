/** The film kit. Every scene is a pure function of its own time, so each frame can be drawn alone and always comes out the same. */
import type { CSSProperties, ReactNode } from 'react';
import shots from '../shots/shots.json';

export interface P { t: number; d: number; text: string }
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const out = (v: number) => 1 - (1 - clamp(v)) ** 4;
export const io = (v: number) => { const x = clamp(v); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 to 1 that begins at `at` and takes `len` seconds */
export const on = (t: number, at: number, len = 0.8, f = out) => f((t - at) / len);
export const LEAD = 0.8;
/** about when a word is heard: its place in the sentence, over the length of the voice (a scene is 0.8 s, the voice, 0.9 s) */
export const when = (p: P, word: string) => { const i = p.text.indexOf(word); if (i < 0) throw new Error(`"${word}" is not in: ${p.text}`); return LEAD + (p.d - LEAD - 0.9) * (i / p.text.length); };
export const rise = (k: number, y = 34): CSSProperties => ({ opacity: k, transform: `translateY(${(1 - k) * y}px)` });

export const C = { navy: '#0d2238', navy2: '#17375a', gold: '#f4bf36', coral: '#e88d54', sky: '#74b4e8', cream: '#faf7ef', ink: '#102a43', mute: '#52667a', blue: '#2a66b8', teal: '#0a9a8a', line: '#e6dfcf', card: '#fffdf8' };
export const SERIF = '"Frank Ruhl Libre",serif', SANS = '"Heebo",sans-serif';
export const Full = ({ children, style }: { children?: ReactNode; style?: CSSProperties }) => <div style={{ position: 'absolute', inset: 0, ...style }}>{children}</div>;
export const N = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <span dir="ltr" style={{ unicodeBidi: 'isolate', fontVariantNumeric: 'tabular-nums', ...style }}>{children}</span>;

/** the two grounds: paper for the explainers, night for the analysis and the cards of the promotional films */
export function Ground({ dark, t = 0, children }: { dark?: boolean; t?: number; children?: ReactNode }) {
  const bg = dark ? `radial-gradient(1200px 800px at ${70 + Math.sin(t / 9) * 6}% ${18 + Math.cos(t / 11) * 5}%, #1f4a78 0%, transparent 65%), radial-gradient(900px 700px at ${14 + Math.cos(t / 10) * 5}% 92%, #27324f 0%, transparent 60%), linear-gradient(160deg,#0c1f34,#0a1727)`
    : `radial-gradient(1100px 760px at ${84 + Math.sin(t / 9) * 4}% 6%, #fff6df 0%, transparent 62%), radial-gradient(900px 700px at ${8 + Math.cos(t / 10) * 4}% 96%, #e3eef9 0%, transparent 60%), #faf7ef`;
  return <Full style={{ background: bg, color: dark ? '#f2f6fa' : C.ink, fontFamily: SANS, overflow: 'hidden' }}>{children}</Full>;
}
export const Kicker = ({ children, k = 1, dark }: { children: ReactNode; k?: number; dark?: boolean }) => <div style={{ display: 'flex', alignItems: 'center', gap: 18, font: `700 30px ${SANS}`, color: dark ? C.gold : C.blue, opacity: k }}><i style={{ width: 64 * k, height: 5, borderRadius: 3, background: `linear-gradient(90deg,${C.coral},${C.gold})` }} />{children}</div>;
export const Head = ({ children, k = 1, size = 84, style }: { children: ReactNode; k?: number; size?: number; style?: CSSProperties }) => <div style={{ font: `900 ${size}px/1.14 ${SERIF}`, textWrap: 'balance', ...rise(k), ...style }}>{children}</div>;
export const Src = ({ children, dark }: { children: ReactNode; dark?: boolean }) => <div style={{ position: 'absolute', bottom: 44, insetInlineStart: 110, insetInlineEnd: 110, font: `400 25px ${SANS}`, color: dark ? '#b5c5d5' : C.mute }}>{children}</div>;

type Box = [number, number, number, number];
const S = shots as unknown as Record<string, Record<string, Box>>;
export const box = (shot: string, name: string): Box => { const b = S[shot]?.[name]; if (!b) throw new Error(`no box ${shot}/${name}`); return b; };
export interface Look { at: number; on?: Box; zoom?: number }
/** a real screen of the site in a window, with a camera that goes to a place on it, a pointer and gold rings. Places are in the pixels of the 1440×810 page */
export function Screen({ t, shots: list, look, pointer = [], rings = [], w = 1500, x = 210, y = 150, enter = 0 }: { t: number; shots: [number, string][]; look: Look[]; pointer?: { at: number; to: [number, number]; click?: boolean }[]; rings?: { at: number; end?: number; box: Box }[]; w?: number; x?: number; y?: number; enter?: number }) {
  const h = (w * 810) / 1440, s0 = w / 1440;
  const view = (l: Look) => { const z = l.zoom ?? 1; if (!l.on) return { z, cx: 720, cy: 405 }; const [a, b, c, d] = l.on, half = 720 / z, hh = 405 / z; return { z, cx: clamp(a + c / 2, half, 1440 - half), cy: clamp(b + d / 2, hh, 810 - hh) }; };
  let v = view(look[0]); for (const l of look.slice(1)) { const k = io((t - l.at) / 1.3), n = view(l); v = { z: mix(v.z, n.z, k), cx: mix(v.cx, n.cx, k), cy: mix(v.cy, n.cy, k) }; }
  const s = s0 * v.z, tx = w / 2 - v.cx * s, ty = h / 2 - v.cy * s, at = (px: number, py: number): [number, number] => [px * s + tx, py * s + ty];
  let pt: [number, number] | null = null, click = 0; for (const [i, p] of pointer.entries()) { const k = io((t - p.at) / 0.9), from = i ? pointer[i - 1].to : [p.to[0] - 160, p.to[1] + 220] as [number, number]; if (t >= p.at) { pt = [mix(from[0], p.to[0], k), mix(from[1], p.to[1], k)]; click = p.click ? clamp((t - p.at - 0.95) / 0.5) : 0; } }
  const k = on(t, enter, 1);
  return <div dir="ltr" style={{ position: 'absolute', left: x, top: y, width: w, height: h + 46, borderRadius: 22, overflow: 'hidden', background: '#0f2740', boxShadow: '0 50px 110px -40px rgba(8,24,42,.6), 0 4px 18px rgba(8,24,42,.16)', opacity: k, transform: `translateY(${(1 - k) * 60}px) scale(${mix(0.965, 1, k)})` }}>
    <div style={{ height: 46, display: 'flex', alignItems: 'center', gap: 11, paddingInline: 22 }}>{['#e88d54', '#f4bf36', '#74b4e8'].map((c) => <i key={c} style={{ width: 13, height: 13, borderRadius: 9, background: c }} />)}<span style={{ margin: '0 auto', font: `500 19px ${SANS}`, color: '#bfd0e0' }}>arielnevo.github.io/freedom-of-information-360</span></div>
    <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden', background: C.cream }}>
      {list.map(([a, n], i) => { const o = i ? clamp((t - a) / (n.startsWith('type') ? 0.08 : 0.3)) : 1, next = list[i + 1]; return (t < a && i > 0) || (next && t > next[0] + 0.4) ? null : <img key={n + i} src={`./shots/${n}.jpg`} alt="" style={{ position: 'absolute', left: tx, top: ty, width: 1440 * s, height: 810 * s, maxWidth: 'none', opacity: o }} />; })}
      {rings.map((r, i) => { const q = on(t, r.at, 0.6) * (r.end ? 1 - on(t, r.end, 0.4) : 1), [a, b] = at(r.box[0] - 8, r.box[1] - 8); return q <= 0 ? null : <i key={i} style={{ position: 'absolute', left: a, top: b, width: (r.box[2] + 16) * s, height: (r.box[3] + 16) * s, border: `6px solid ${C.gold}`, borderRadius: 20, opacity: q, transform: `scale(${mix(1.08, 1, q)})`, boxShadow: '0 0 0 6px rgba(244,191,54,.25)' }} />; })}
      {pt && (() => { const [a, b] = at(...pt!); return <><i style={{ position: 'absolute', left: a - 46, top: b - 46, width: 92, height: 92, borderRadius: 99, border: `5px solid ${C.coral}`, opacity: click && click < 1 ? 1 - click : 0, transform: `scale(${mix(0.3, 1.1, click)})` }} /><svg width="46" height="56" viewBox="0 0 23 28" style={{ position: 'absolute', left: a, top: b, filter: 'drop-shadow(0 5px 7px rgba(8,24,42,.45))' }}><path d="M1.5 1.5v20l5.2-4.6 3.5 8.4 4-1.7-3.5-8.2h7z" fill="#fff" stroke="#102a43" strokeWidth="2" strokeLinejoin="round" /></svg></>; })()}
    </div>
  </div>;
}
