/** The story behind the average: what is left of a national change without one authority, how much depends on whom you ask, and what does not
 *  explain the speed. The page /deep and the film about the analysis read their numbers from here, so they always agree. */
import { LATEST, type Db } from './data';
import { median, value, type Val } from './metrics';
import { corrCI, mean, spearman } from './stats';
import type { Complaint, Sector } from './types';

export const DEEP_METRICS = [['t30', 'מענה בתוך 30 יום'], ['given', 'נמסר מידע'], ['refused', 'נדחה'], ['stopped', 'הופסק בלי החלטה']] as const;
export type DeepMetric = (typeof DEEP_METRICS)[number][0];
/** authorities with fewer requests than this are left out where one request would move the result by itself */
export const MIN = 20;

function val(db: Db, m: DeepMetric, id: string, y: number): Val | null {
  if (m !== 'stopped') return value(db, m, id, y);
  const a = value(db, 'fee_stop', id, y), b = value(db, 'applicant_stop', id, y);
  return a && b ? { v: a.v + b.v, n: a.n + b.n, d: a.d } : null;
}
const ids = (db: Db, s: Sector) => db.bodies.filter((b) => b.sector === s).map((b) => b.id);

/** the share of a whole sector, with or without some authorities */
export function share(db: Db, m: DeepMetric, s: Sector, y: number, skip: readonly string[] = []): number {
  let n = 0, d = 0;
  for (const id of ids(db, s)) { if (skip.includes(id)) continue; const v = val(db, m, id, y); if (v) { n += v.n; d += v.d; } }
  return n / d;
}
export interface Change { from: number; to: number; diff: number }
export const change = (db: Db, m: DeepMetric, s: Sector, y0: number, y1: number, skip: readonly string[] = []): Change => { const from = share(db, m, s, y0, skip), to = share(db, m, s, y1, skip); return { from, to, diff: to - from }; };

/** every authority by how much the national change itself changes when it is taken out */
export function influence(db: Db, m: DeepMetric, s: Sector, y0: number, y1: number) {
  const all = change(db, m, s, y0, y1);
  return ids(db, s).flatMap((id) => {
    const a = val(db, m, id, y0), b = val(db, m, id, y1);
    if (!a && !b) return [];
    const w = change(db, m, s, y0, y1, [id]);
    return [{ id, without: w, effect: all.diff - w.diff, own: a && b ? { from: a.v, to: b.v } : null, n: b?.d ?? 0 }];
  }).sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
}
/** the fewest authorities, taken out one after the other, that make the change disappear (or three, whichever comes first) */
export function carriers(db: Db, m: DeepMetric, s: Sector, y0: number, y1: number, most = 3): string[] {
  const all = change(db, m, s, y0, y1).diff, out: string[] = [];
  while (out.length < most && change(db, m, s, y0, y1, out).diff * Math.sign(all) > Math.abs(all) * 0.1) {
    let best = '', left = Infinity;
    for (const id of ids(db, s)) { if (out.includes(id)) continue; const r = change(db, m, s, y0, y1, [...out, id]).diff * Math.sign(all); if (Math.max(0, r) < left) { left = Math.max(0, r); best = id; } }
    if (!best) break;
    out.push(best);
  }
  return out;
}

/** of all the differences in a metric: how much are steady differences between authorities, and how much is the year */
export function spread(db: Db, m: DeepMetric, s: Sector, y0 = LATEST - 4, y1 = LATEST) {
  const rows: { id: string; y: number; v: number }[] = [];
  for (const id of ids(db, s)) { const a: typeof rows = []; for (let y = y0; y <= y1; y++) { const v = val(db, m, id, y); if (v && v.d >= MIN) a.push({ id, y, v: v.v }); } if (a.length >= y1 - y0) rows.push(...a); }
  const all = mean(rows.map((r) => r.v)), total = rows.reduce((t, r) => t + (r.v - all) ** 2, 0);
  const part = (key: 'id' | 'y') => { const g = new Map<string | number, number[]>(); rows.forEach((r) => g.set(r[key], [...(g.get(r[key]) ?? []), r.v])); return [...g.values()].reduce((t, a) => t + a.length * (mean(a) - all) ** 2, 0) / total; };
  return { bodies: new Set(rows.map((r) => r.id)).size, who: part('id'), year: part('y'), rows };
}

/** what happened to the speed of authorities whose requests jumped */
export function jump(db: Db, up = 0.2, y0 = LATEST - 4, y1 = LATEST) {
  const all: { id: string; y: number; growth: number; speed: number }[] = [];
  for (const b of db.bodies) for (let y = y0 + 1; y <= y1; y++) {
    const r0 = db.fact(b.id, y - 1)?.r, r1 = db.fact(b.id, y)?.r, a = val(db, 't30', b.id, y - 1), z = val(db, 't30', b.id, y);
    if (r0 && r1 && a && z && r0 >= MIN && r1 >= MIN) all.push({ id: b.id, y, growth: r1 / r0 - 1, speed: z.v - a.v });
  }
  const big = all.filter((x) => x.growth > up);
  return { all, n: big.length, mean: mean(big.map((x) => x.speed)), median: median(big.map((x) => x.speed))!, slower: big.filter((x) => x.speed < 0).length };
}

/** do authorities that answer fast also give information */
export function pace(db: Db, s: Sector, y = LATEST) {
  const pts = ids(db, s).flatMap((id) => { const a = val(db, 't30', id, y), b = val(db, 'given', id, y); return a && b && a.d >= MIN ? [{ id, fast: a.v, given: b.v, n: a.d }] : []; });
  const r = spearman(pts.map((p) => p.fast), pts.map((p) => p.given))!;
  return { pts, r, ci: corrCI(r, pts.length) };
}

/** how many authorities went up by more than two points, and how many went down */
export function moved(db: Db, m: DeepMetric, s: Sector, y0: number, y1: number) {
  let up = 0, down = 0, n = 0;
  for (const id of ids(db, s)) { const a = val(db, m, id, y0), b = val(db, m, id, y1); if (!a || !b || a.d < MIN || b.d < MIN) continue; n++; if (b.v - a.v > 0.02) up++; else if (b.v - a.v < -0.02) down++; }
  return { up, down, n };
}

/** complaints by the year they were opened, with the median number of days until the inquiry ended */
export function inquiries(rows: Complaint[], y0 = 2019, y1 = LATEST) {
  return Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i).map((y) => {
    const a = rows.filter((r) => r.d?.startsWith(`${y}-`)), days = a.flatMap((r) => (r.d && r.e?.length === 10 ? [(Date.parse(r.e) - Date.parse(r.d)) / 864e5] : [])).filter((d) => d >= 0);
    return { y, n: a.length, closed: days.length, days: median(days)! };
  });
}
