import type { Body, Fact, MetricDef } from './types';
import type { Db } from './data';

/** a measured value with what it is made of. `est`: computed from published percentages, not from counts */
export interface Val { v: number; n: number; d: number; est?: boolean }
type Calc = (f: Fact, b: Body, prev?: Fact) => Omit<Val, 'v'> | null;

const at = (a: (number | null)[] | undefined, ...i: number[]) => (a ? i.reduce((s, x) => s + (a[x] ?? 0), 0) : 0);
const total = (a?: (number | null)[]) => (a ? a.reduce<number>((s, x) => s + (x ?? 0), 0) : 0);
const plain = (k: keyof Fact): Calc => (f) => (f[k] == null ? null : { n: f[k] as number, d: 1 });
const out = (...i: number[]): Calc => (f) => { const d = total(f.o); return f.o && d ? { n: at(f.o, ...i), d, est: !!f.dv } : null; };
/** the share of a time band. 2017–2020 published percentages only, so there the number of requests is the weight */
const time = (...i: number[]): Calc => (f) => {
  const d = total(f.t);
  if (f.t && d) return { n: at(f.t, ...i), d };
  return f.ts && f.r && total(f.ts) > 0 ? { n: at(f.ts, ...i) * f.r, d: f.r, est: true } : null;
};

const CALC: Record<string, Calc> = {
  requests: plain('r'),
  growth: (f, _b, p) => (f.r != null && p?.r ? { n: f.r - p.r, d: p.r } : null),
  per10k: (f, b) => (f.r != null && b.pop ? { n: f.r * 1e4, d: b.pop } : null),
  given: out(0, 1), full: out(0), partial: out(1), refused: out(2), fee_stop: out(3), applicant_stop: out(4), open: out(5),
  t30: time(0, 1), t60p: time(3, 4), t120p: time(4),
  fees: plain('fs'), complaints: plain('ch'), violations: plain('vi'), petitions: plain('pe'), costs: plain('xa'),
  complaint_rate: (f) => (f.ch != null && f.r ? { n: f.ch * 100, d: f.r } : null),
  justified: (f) => (f.cj != null && f.cj + (f.cu ?? 0) > 0 ? { n: f.cj, d: f.cj + (f.cu ?? 0) } : null),
  petition_rate: (f) => (f.pe != null && f.r ? { n: f.pe * 100, d: f.r } : null),
  contracts_ontime: (f) => { const q = f.cq?.filter((x) => x != null) ?? []; return q.length ? { n: q.filter((x) => x === 2).length, d: q.length } : null; },
};

export const isAmount = (m: MetricDef) => m.unit === 'count' || m.unit === 'ils';
export const metric = (db: Db, id: string) => db.metrics.find((m) => m.id === id)!;

export function value(db: Db, id: string, body: string, y: number): Val | null {
  const f = db.fact(body, y), b = db.byId.get(body);
  if (!f || !b) return null;
  const c = CALC[id](f, b, db.fact(body, y - 1));
  return c ? { ...c, v: c.n / c.d } : null;
}

export type Agg = 'total' | 'median' | 'mean' | 'top';
export const AGG: Record<Agg, string> = { total: 'סך הכול או ממוצע משוקלל', median: 'חציון הרשויות', mean: 'ממוצע פשוט של הרשויות', top: 'סף הרבעון העליון' };

export const quantile = (a: number[], q: number) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), p = (s.length - 1) * q, i = Math.floor(p);
  return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (p - i);
};
export const median = (a: number[]) => quantile(a, 0.5);

/** many authorities as one value. Amounts are added. Shares are added up as numerator over denominator, so a big authority weighs more */
export function combine(vals: Val[], m: MetricDef, agg: Agg): number | null {
  if (!vals.length) return null;
  if (agg === 'total') { const n = vals.reduce((s, v) => s + v.n, 0); return isAmount(m) ? n : n / vals.reduce((s, v) => s + v.d, 0); }
  const a = vals.map((v) => v.v);
  if (agg === 'mean') return a.reduce((s, v) => s + v, 0) / a.length;
  if (agg === 'top') return quantile(a, m.dir < 0 ? 0.25 : 0.75);
  return median(a);
}
export function groupValue(db: Db, id: string, ids: string[], y: number, agg: Agg = 'total') {
  const vals = ids.map((b) => value(db, id, b, y)).filter((v): v is Val => !!v);
  return { v: combine(vals, metric(db, id), agg), n: vals.length, est: vals.some((v) => v.est) };
}

export const GROUP_MANY: Record<string, string> = {
  'משרד ממשלתי': 'משרדי הממשלה', 'יחידת סמך': 'יחידות הסמך', 'גוף ביטחוני': 'הגופים הביטחוניים', 'מערכת המשפט': 'מערכת המשפט', 'בית חולים כללי': 'בתי החולים הכלליים',
  'בית חולים פסיכיאטרי': 'בתי החולים הפסיכיאטריים', 'בית חולים גריאטרי': 'בתי החולים הגריאטריים', עירייה: 'העיריות', 'מועצה מקומית': 'המועצות המקומיות', 'מועצה אזורית': 'המועצות האזוריות' };
const SIZE_MANY: Record<string, string> = { עירייה: 'עיריות', 'מועצה מקומית': 'מועצות מקומיות', 'מועצה אזורית': 'מועצות אזוריות' };
/** the authorities an authority is compared with: same type, and for local authorities a similar population */
export function peers(db: Db, id: string): { ids: string[]; label: string } {
  const b = db.byId.get(id)!, same = db.bodies.filter((x) => x.group === b.group);
  if (b.sector === 'local' && b.pop) {
    const gap = (x: Body) => Math.abs(Math.log(x.pop! / b.pop!));
    return { ids: same.filter((x) => x.pop && x.id !== id).sort((x, y) => gap(x) - gap(y)).slice(0, 20).map((x) => x.id), label: `20 ${SIZE_MANY[b.group]} בגודל דומה` };
  }
  return { ids: same.map((x) => x.id), label: GROUP_MANY[b.group] };
}

const GOV_ONLY = ['complaints', 'complaint_rate', 'justified', 'violations', 'contracts_ontime'];
/** why there is no number. Zero, not reported and not relevant are three different things */
export function whyMissing(db: Db, id: string, body: string, y: number): string {
  const b = db.byId.get(body), f = db.fact(body, y);
  if ((id === 'per10k' && b?.sector === 'gov') || (b?.sector === 'local' && GOV_ONLY.includes(id))) return 'לא רלוונטי';
  if (!f || f.r == null) return 'לא דווח';
  if (f.r === 0) return 'אין בקשות';
  return 'לא פורסם';
}

// ---------- transparency index ----------
export const PARTS = [
  { k: 'delivery', name: 'מסירת מידע', w: 30, how: 'חלק הבקשות שנמסר בהן מידע, מתוך הבקשות שהוכרעו: נמסר במלואו, נמסר בחלקו או נדחה.' },
  { k: 'speed', name: 'מהירות מענה', w: 25, how: 'חלק הבקשות שנענו בתוך 30 יום.' },
  { k: 'complaints', name: 'תלונות מוצדקות', w: 20, how: 'תלונות מוצדקות ל־100 בקשות. פחות תלונות, ציון גבוה יותר. רק לגופי ממשלה.' },
  { k: 'publish', name: 'פרסום יזום', w: 15, how: 'פרסום בזמן של הדוח השנתי ושל דוחות ההתקשרויות. רק לגופי ממשלה.' },
  { k: 'quality', name: 'איכות הדיווח', w: 10, how: 'חלק השדות שהרשות מילאה בדיווח השנתי. כאן הציון הוא האחוז עצמו, כי רוב הרשויות ממלאות הכול.' }] as const;
export type Weights = number[];
export const DEFAULT_WEIGHTS: Weights = PARTS.map((p) => p.w);
export const MIN_REQUESTS = 30;

function rawPart(f: Fact, sector: string): (number | null)[] {
  const dec = at(f.o, 0, 1, 2), t = time(0, 1)(f, {} as Body), fields: (keyof Fact)[] = ['r', 'o', 't', 'fr', 'fs', 'g'];
  const q = sector === 'gov' ? (f.cq ?? []).filter((x): x is number => x != null).map((x) => x / 2) : [];
  if (sector === 'gov' && f.ar != null && f.ar < 3) q.push(f.ar / 2, f.ar / 2);
  return [
    dec ? at(f.o, 0, 1) / dec : null,
    t ? t.n / t.d : null,
    sector === 'gov' && f.cj != null && f.r ? -(f.cj * 100) / f.r : null,
    q.length ? q.reduce((a, b) => a + b, 0) / q.length : null,
    fields.filter((k) => (k === 'g' ? !at(f.o, 2) || !!f.g?.length : f[k] != null)).length / fields.length];
}
export interface Score { id: string; score: number; parts: (number | null)[]; raw: (number | null)[]; rank: number; low: number; high: number; used: number }
/** every part is the percentile of the authority among the compared ones, except reporting quality, which is the share itself: most authorities fill every field, and a percentile of equal values says nothing. A part without data is left out and its weight is shared by the others */
export function transparency(db: Db, ids: string[], y: number, w: Weights): { rows: Score[]; skipped: { id: string; why: string }[] } {
  const skipped: { id: string; why: string }[] = [];
  const raw = ids.flatMap((id) => {
    const f = db.fact(id, y);
    if (!f || f.r == null) { skipped.push({ id, why: 'לא דווח' }); return []; }
    if (f.r < MIN_REQUESTS) { skipped.push({ id, why: `פחות מ־${MIN_REQUESTS} בקשות` }); return []; }
    const r = rawPart(f, db.byId.get(id)!.sector);
    if (r.filter((x) => x != null).length < 3) { skipped.push({ id, why: 'פחות משלושה רכיבים עם נתונים' }); return []; }
    return [{ id, raw: r }];
  });
  const pct = PARTS.map((_, i) => {
    const a = raw.map((r) => r.raw[i]).filter((x): x is number => x != null);
    return (v: number | null) => (v == null || a.length < 2 ? null : ((a.filter((x) => x < v).length + (a.filter((x) => x === v).length - 1) / 2) / (a.length - 1)) * 100);
  });
  const rows = raw.map((r) => ({ ...r, parts: r.raw.map((v, i) => (PARTS[i].k === 'quality' ? (v == null ? null : v * 100) : pct[i](v))) }));
  const score = (parts: (number | null)[], ws: Weights) => { let s = 0, d = 0; parts.forEach((p, i) => { if (p != null) { s += p * ws[i]; d += ws[i]; } }); return d ? s / d : 0; };
  const ranks = (ws: Weights) => { const a = rows.map((r) => score(r.parts, ws)), o = [...a].sort((x, z) => z - x); return a.map((v) => o.indexOf(v) + 1); };
  const base = ranks(w), variants = w.flatMap((_, i) => [10, -10].map((d) => ranks(w.map((x, j) => (j === i ? Math.max(0, x + d) : x)))));
  return {
    skipped,
    rows: rows.map((r, i) => ({
      ...r, score: score(r.parts, w), rank: base[i], low: Math.min(base[i], ...variants.map((v) => v[i])), high: Math.max(base[i], ...variants.map((v) => v[i])), used: r.parts.filter((p) => p != null).length,
    })).sort((a, b) => a.rank - b.rank),
  };
}

/** where a value was read: file, sheet, row and column */
export function lineage(db: Db, f: Fact, key: string): string {
  if (f.sup) return `${f.sup.doc}, עמוד ${f.sup.page}`;
  const [file, sheet] = db.sources[f.p[0]], col = Object.entries(db.layouts[f.p[0]]?.[f.y] ?? {}).find(([k]) => k.split(':')[0] === key)?.[1];
  return `${file}, גיליון "${sheet.trim()}", שורה ${f.p[1]}${col ? `, עמודה ${col}` : ''}`;
}
