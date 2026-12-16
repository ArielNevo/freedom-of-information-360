/** The calculations behind the research screen. No text and no drawing here, so every one of them is tested on its own */
import { groupValue, metric, value } from './metrics';
import { spearman, twoShares } from './stats';
import type { Db } from './data';
import type { Body, Fact } from './types';

// ---------- choosing a group of authorities ----------
export interface Who { s: string; g: string; d: string; c: string; v: string }
export const CLUSTERS: Record<string, [string, number, number]> = { low: ['אשכולות 1–3', 1, 3], mid: ['אשכולות 4–6', 4, 6], high: ['אשכולות 7–10', 7, 10] };
export const VOLUMES: Record<string, [string, number, number]> = { v1: ['עד 29 בקשות בשנה', 0, 29], v2: ['30–99 בקשות', 30, 99], v3: ['100–499 בקשות', 100, 499], v4: ['500 בקשות ויותר', 500, Infinity] };
export const PEOPLE: [string, number, number][] = [['עד 5,000', 0, 5e3], ['5,000–20,000', 5e3, 2e4], ['20,000–50,000', 2e4, 5e4], ['50,000–100,000', 5e4, 1e5], ['מעל 100,000', 1e5, Infinity]];
export const inCluster = (b: Body, c: string) => b.cluster != null && b.cluster >= CLUSTERS[c][1] && b.cluster <= CLUSTERS[c][2];
export function pick(db: Db, w: Who, y: number): Body[] {
  return db.bodies.filter((b) => {
    if ((w.s !== 'all' && b.sector !== w.s) || (w.g !== 'all' && b.group !== w.g) || (w.d !== 'all' && b.district !== w.d) || (w.c !== 'all' && !inCluster(b, w.c))) return false;
    if (w.v === 'all') return true;
    const r = db.fact(b.id, y)?.r, [, lo, hi] = VOLUMES[w.v];
    return r != null && r >= lo && r <= hi;
  });
}

// ---------- what moved a number between two years ----------
export interface Mover { b: Body; a: number; z: number; d: number; n: number }
/** an amount: how much every authority added. Authorities that reported in one of the years only are counted apart, because they are not growth */
export function movers(db: Db, ids: Body[], m: string, y0: number, y1: number) {
  const rows: Mover[] = []; let joined = 0, left = 0, nj = 0, nl = 0;
  for (const b of ids) {
    const a = value(db, m, b.id, y0), z = value(db, m, b.id, y1);
    if (a && z) rows.push({ b, a: a.v, z: z.v, d: z.v - a.v, n: z.v });
    else if (z) { joined += z.v; nj++; } else if (a) { left += a.v; nl++; }
  }
  const from = rows.reduce((s, r) => s + r.a, 0) + left, to = rows.reduce((s, r) => s + r.z, 0) + joined;
  return { rows: rows.sort((p, q) => q.d - p.d), from, to, joined, left, nj, nl };
}
/** a share: the change is split exactly into what authorities did differently, and into a change in who receives the requests */
export function split(db: Db, ids: Body[], m: string, y0: number, y1: number) {
  const x = ids.flatMap((b) => { const a = value(db, m, b.id, y0), z = value(db, m, b.id, y1); return a && z ? [{ b, a, z }] : []; });
  const A = x.reduce((s, r) => s + r.a.d, 0), Z = x.reduce((s, r) => s + r.z.d, 0);
  if (!x.length || !A || !Z) return null;
  const pa = x.reduce((s, r) => s + r.a.n, 0) / A, pz = x.reduce((s, r) => s + r.z.n, 0) / Z, mid = (pa + pz) / 2;
  const rows = x.map((r) => { const wa = r.a.d / A, wz = r.z.d / Z; return { b: r.b, a: r.a.v, z: r.z.v, n: r.z.d, within: ((wa + wz) / 2) * (r.z.v - r.a.v), mix: (wz - wa) * ((r.a.v + r.z.v) / 2 - mid), sig: Math.abs(twoShares(r.a.n, r.a.d, r.z.n, r.z.d)) > 3.09 }; });
  return { from: pa, to: pz, within: rows.reduce((s, r) => s + r.within, 0), mix: rows.reduce((s, r) => s + r.mix, 0), rows: rows.sort((p, q) => q.within + q.mix - p.within - p.mix) };
}

// ---------- one group against another ----------
export interface Duel { m: string; a: { v: number | null; n: number; med: number | null }; b: { v: number | null; n: number; med: number | null }; p: number | null }
const mid = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/** the chance that two random samples differ this much (Mann-Whitney with a correction for ties). Every authority counts once, whatever its size */
export function rankTest(a: number[], b: number[]): number | null {
  const n = a.length, m = b.length;
  if (n < 8 || m < 8) return null;
  const all = [...a.map((v) => [v, 0]), ...b.map((v) => [v, 1])].sort((x, y) => x[0] - y[0]); let R = 0, ties = 0;
  for (let i = 0; i < all.length;) { let j = i; while (j + 1 < all.length && all[j + 1][0] === all[i][0]) j++; const r = (i + j) / 2 + 1, t = j - i + 1; ties += t ** 3 - t; for (let k = i; k <= j; k++) if (!all[k][1]) R += r; i = j + 1; }
  const N = n + m, U = R - (n * (n + 1)) / 2, s = Math.sqrt(((n * m) / 12) * (N + 1 - ties / (N * (N - 1))));
  return s ? 2 * (1 - phi(Math.max(0, Math.abs(U - (n * m) / 2) - 0.5) / s)) : 1;
}
/** the normal distribution, Abramowitz and Stegun 26.2.17 */
export function phi(z: number) { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI), p = 1 - d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z < 0 ? 1 - p : p; }
export const DUEL = ['requests', 'per10k', 'given', 'full', 'refused', 'fee_stop', 'applicant_stop', 'open', 't30', 't120p', 'complaint_rate', 'petition_rate'];
export function duel(db: Db, A: Body[], B: Body[], y: number): Duel[] {
  return DUEL.map((m) => {
    const of = (g: Body[]) => { const vals = g.flatMap((b) => { const v = value(db, m, b.id, y); return v && (metric(db, m).unit !== 'pct' || v.d >= 10) ? [v.v] : []; }); return { vals, v: groupValue(db, m, g.map((b) => b.id), y).v, n: vals.length, med: mid(vals) }; };
    const a = of(A), b = of(B);
    return { m, a: { v: a.v, n: a.n, med: a.med }, b: { v: b.v, n: b.n, med: b.med }, p: rankTest(a.vals, b.vals) };
  }).filter((d) => d.a.n || d.b.n);
}

// ---------- load: when requests grow, does speed fall? ----------
export interface Pair2 { b: Body; y: number; g: number; d: number; r: number }
export function loadPairs(db: Db, list: Body[], m = 't30', min = 30): Pair2[] {
  return list.flatMap((b) => db.years.flatMap((y) => {
    const f = db.fact(b.id, y), p = db.fact(b.id, y - 1), a = value(db, m, b.id, y - 1), z = value(db, m, b.id, y);
    return f?.r != null && p?.r != null && f.r >= min && p.r >= min && a && z ? [{ b, y, g: f.r / p.r - 1, d: z.v - a.v, r: f.r }] : [];
  }));
}
export const LOAD: [string, number, number][] = [['ירד ביותר מ־20%', -Infinity, -0.2], ['כמעט לא השתנה', -0.2, 0.2], ['עלה ב־20%–50%', 0.2, 0.5], ['עלה ביותר מ־50%', 0.5, Infinity]];
export function loadBins(pairs: Pair2[]) {
  return LOAD.map(([k, lo, hi]) => { const a = pairs.filter((p) => (lo === -Infinity ? p.g < hi : p.g >= lo && (hi === 0.2 ? p.g <= hi : p.g < hi))); return { k, n: a.length, med: mid(a.map((p) => p.d)), worse: a.length ? a.filter((p) => p.d < 0).length / a.length : null }; });
}
export const loadCorr = (pairs: Pair2[]) => (pairs.length > 10 ? spearman(pairs.map((p) => p.g), pairs.map((p) => p.d)) : null);

// ---------- what happens to 1,000 requests ----------
export function journey(db: Db, list: Body[], y: number) {
  const o = [0, 0, 0, 0, 0, 0]; let all = 0, n = 0, pe = 0, per = 0, ch = 0, chr = 0, vi = 0;
  for (const b of list) {
    const f = db.fact(b.id, y), d = f?.o?.reduce<number>((s, x) => s + (x ?? 0), 0) ?? 0;
    if (!f) continue;
    if (d) { f.o!.forEach((x, i) => { o[i] += x ?? 0; }); all += d; n++; }
    if (f.r && f.pe != null) { pe += f.pe; per += f.r; }
    if (f.r && f.ch != null) { ch += f.ch; chr += f.r; vi += f.vi ?? 0; }
  }
  const k = (x: number, of: number) => (of ? (x / of) * 1000 : null);
  return { n, all, out: o.map((x) => k(x, all)), petitions: k(pe, per), complaints: k(ch, chr), violations: k(vi, chr), raw: { o, pe, ch } };
}

// ---------- fees ----------
/** some reports have more fee requests than requests, or an average of a few agorot: the two numbers were probably swapped. They are left out of averages and counted, never corrected by guess */
export const feeOk = (f: Fact) => f.fr != null && f.fs != null && (f.r == null || f.fr <= f.r) && (f.fr === 0 || f.fs / f.fr >= 5);
export function feeYear(facts: Fact[]) {
  const told = facts.filter((f) => f.fr != null && f.fs != null), ok = told.filter(feeOk), both = ok.filter((f) => f.r), s = (a: Fact[], k: 'fr' | 'fs' | 'r') => a.reduce((t, f) => t + (f[k] ?? 0), 0);
  return { told: told.length, out: told.filter((f) => !feeOk(f)), sum: told.length ? s(told, 'fs') : null, avg: s(ok, 'fr') ? s(ok, 'fs') / s(ok, 'fr') : null, share: both.length ? s(both, 'fr') / s(both, 'r') : null };
}

// ---------- topics of the published answers ----------
/** thousands of older answers carry exactly these four topics together, whatever they are about. It is a default of the source, not a topic */
export const DEFAULT_TOPICS = '10,19,7,8';
export const realTopics = (p?: string[]) => !!p?.length && [...p].sort().join(',') !== DEFAULT_TOPICS;

// ---------- who reports, and for how many years ----------
export function reporting(db: Db, list: Body[], years: number[]) {
  const rows = list.map((b) => { const on = years.map((y) => db.fact(b.id, y)?.r != null); return { b, on, n: on.filter(Boolean).length }; });
  return { rows, hist: Array.from({ length: years.length + 1 }, (_, i) => rows.filter((r) => r.n === i).length) };
}

// ---------- a file for research: one row for an authority in a year ----------
const part = (k: 'o' | 't' | 'ts', i: number) => (f: Fact) => f[k]?.[i] ?? null;
const plain = (k: keyof Fact) => (f: Fact) => (f[k] as number | undefined) ?? null;
const calc = (m: string) => (_: Fact, b: Body, db: Db, y: number) => { const v = value(db, m, b.id, y); return v ? Math.round(v.v * 1e4) / 1e4 : null; };
export interface Field { k: string; name: string; set: string; def: string; of: (f: Fact, b: Body, db: Db, y: number) => number | string | null }
export function fields(db: Db): Field[] {
  const raw = (k: string, name: string, set: string, def: string, of: Field['of']): Field => ({ k, name, set, def, of });
  return [
    raw('requests', 'בקשות שהוגשו', 'היקף', 'מספר הבקשות, לפי דיווח הרשות', plain('r')),
    ...['נמסר במלואו', 'נמסר בחלקו', 'נדחה', 'הופסק: אגרה', 'הופסק: סיבות המבקש', 'לא הסתיים'].map((n, i) => raw(['full', 'partial', 'refused', 'stop_fee', 'stop_applicant', 'open'][i], `${n} (מספר)`, 'תוצאת הטיפול', 'מספר הבקשות. בשנים 2017–2020 חלק מהמספרים חושבו מאחוזים', part('o', i))),
    ...['עד 14 יום', '15–30 יום', '31–60 יום', '61–120 יום', 'מעל 120 יום'].map((n, i) => raw(['d14', 'd30', 'd60', 'd120', 'd120p'][i], `${n} (מספר)`, 'זמן המענה', 'מספר התשובות. ריק בשנים שפורסמו בהן אחוזים בלבד', part('t', i))),
    ...['given', 'refused', 't30', 't60p', 't120p', 'growth', 'per10k', 'complaint_rate', 'justified', 'petition_rate'].map((m) => { const x = metric(db, m); return raw(`m_${m}`, `${x.name}${x.unit === 'pct' ? ' (שיעור, 0–1)' : ''}`, 'מדדים מחושבים', `${x.def} חישוב: ${x.formula}`, calc(m)); }),
    raw('fee_requests', 'בקשות שנגבתה בהן אגרה', 'אגרות', 'מספר הבקשות. בכמה דיווחים המספר גדול ממספר הבקשות שהוגשו, וכנראה הוחלף עם סכום האגרות', plain('fr')), raw('fees', 'אגרות שנגבו (₪)', 'אגרות', 'סך הכול בשנה', plain('fs')),
    raw('employees', 'מספר העובדים', 'היקף', 'לפי דיווח הרשות. גופי ממשלה בלבד', plain('emp')),
    raw('complaints', 'תלונות שבירורן הסתיים', 'תלונות ועתירות', 'גופי ממשלה בלבד', plain('ch')), raw('justified', 'מתוכן מוצדקות', 'תלונות ועתירות', 'גופי ממשלה בלבד', plain('cj')), raw('petitions', 'עתירות', 'תלונות ועתירות', 'עתירות שהוגשו נגד הרשות', plain('pe')),
    raw('ground1', 'עילת הדחייה המובילה', 'תוצאת הטיפול', 'הסעיף בחוק שצוין הכי הרבה', (f) => f.g?.length ? [...f.g].sort((p, q) => (q[1] ?? q[2] ?? 0) - (p[1] ?? p[2] ?? 0))[0][0].replace('?', 'לא קריא') : null)];
}
