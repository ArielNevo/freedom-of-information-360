import { BANDS, GROUPS, groundLabel, OUT, SECTOR, type Db } from './data';
import { combine, isAmount, metric, value, type Agg, type Val } from './metrics';
import type { Body, Fact, Sector } from './types';

export type Dim = 'body' | 'group' | 'sector' | 'year' | 'district' | 'cluster' | 'volume';
export type ColDim = 'none' | Exclude<Dim, 'body'> | 'outcome' | 'time' | 'ground';
export type Show = 'v' | 'share' | 'chg' | 'rank';
export const DIMS: Record<Dim, string> = { body: 'רשות', group: 'סוג הרשות', sector: 'ממשלה או שלטון מקומי', year: 'שנה', district: 'מחוז', cluster: 'אשכול חברתי־כלכלי', volume: 'גודל: מספר הבקשות בשנה' };
export const COLS: Record<ColDim, string> = { none: 'ללא, רק מדדים', year: 'שנה', group: 'סוג הרשות', sector: 'ממשלה או שלטון מקומי', district: 'מחוז', cluster: 'אשכול חברתי־כלכלי', volume: 'גודל: מספר הבקשות בשנה', outcome: 'תוצאת הטיפול', time: 'זמן המענה', ground: 'עילת הדחייה' };
const VOLUME = ['ללא בקשות', '1–9 בקשות', '10–29 בקשות', '30–99 בקשות', '100–499 בקשות', '500 בקשות ויותר'];
export const isPart = (c: ColDim) => c === 'outcome' || c === 'time' || c === 'ground';

export interface Spec { row: Dim; col: ColDim; metrics: string[]; sector: 'all' | Sector; groups: string[]; districts: string[]; ids: string[]; from: number; to: number; min: number; agg: Agg; show: Show; top: number; dir: 1 | -1; sort: string }
export interface Cell { v: number | null; n: number; est: boolean; facts: Fact[] }
export interface Row { key: string; label: string; cells: Cell[]; order: number }
export interface Result { heads: { key: string; label: string }[]; rows: Row[]; total: Cell[]; hidden: number; records: number }

function dimOf(_db: Db, d: Dim, b: Body, f: Fact): { key: string; label: string; order: number } | null {
  if (d === 'body') return { key: b.id, label: b.short ?? b.name, order: 0 };
  if (d === 'group') return { key: b.group, label: b.group, order: GROUPS.indexOf(b.group) };
  if (d === 'sector') return { key: b.sector, label: SECTOR[b.sector], order: b.sector === 'gov' ? 0 : 1 };
  if (d === 'year') return { key: String(f.y), label: String(f.y), order: f.y };
  if (d === 'district') return b.district ? { key: b.district, label: b.district, order: 0 } : null;
  if (d === 'cluster') return b.cluster ? { key: String(b.cluster), label: `אשכול ${b.cluster}`, order: b.cluster } : null;
  if (f.r == null) return null;
  const i = f.r === 0 ? 0 : f.r < 10 ? 1 : f.r < 30 ? 2 : f.r < 100 ? 3 : f.r < 500 ? 4 : 5;
  return { key: String(i), label: VOLUME[i], order: i };
}
export function facts(db: Db, s: Spec): Fact[] {
  return db.facts.filter((f) => {
    const b = db.byId.get(f.id)!;
    return f.y >= s.from && f.y <= s.to && (s.sector === 'all' || b.sector === s.sector) && (!s.groups.length || s.groups.includes(b.group)) && (!s.districts.length || (!!b.district && s.districts.includes(b.district))) && (!s.ids.length || s.ids.includes(f.id)) && (!s.min || (f.r ?? -1) >= s.min);
  });
}
/** the parts of one record: outcomes, time bands or refusal grounds */
function parts(db: Db, c: ColDim, f: Fact): { key: string; label: string; order: number; v: Omit<Val, 'v'> }[] {
  if (c === 'ground') {
    const g: [string, number][] = [...(f.g ?? []).filter((x) => x[1]).map((x): [string, number] => [x[0], x[1]!]), ...(f.gx?.[0] ? [['other', f.gx[0]] as [string, number]] : [])], d = g.reduce((s, x) => s + x[1], 0);
    return g.map(([k, n]) => ({ key: k, label: groundLabel(k, db), order: k === 'other' ? 99 : Object.keys(db.grounds).indexOf(k), v: { n, d } }));
  }
  const a = c === 'outcome' ? f.o : f.t ?? f.ts, names = c === 'outcome' ? OUT : BANDS, d = (a ?? []).reduce<number>((s, x) => s + (x ?? 0), 0), w = c === 'time' && !f.t ? f.r ?? 0 : 1;
  return a && d && w ? names.map((x, i) => ({ key: String(i), label: x.k, order: i, v: { n: (a[i] ?? 0) * w, d: d * w, est: c === 'time' ? !f.t : !!f.dv } })) : [];
}

export function pivot(db: Db, s: Spec): Result {
  const F = facts(db, s), rows = new Map<string, { label: string; order: number; cells: Map<string, { vals: Val[]; facts: Fact[] }> }>(), heads = new Map<string, { label: string; order: number }>();
  const all = new Map<string, { vals: Val[]; facts: Fact[] }>(), part = isPart(s.col), seen = new Set<Fact>();
  if (s.col === 'none') s.metrics.forEach((m, i) => heads.set(m, { label: metric(db, m).name, order: i }));
  const add = (map: Map<string, { vals: Val[]; facts: Fact[] }>, k: string, v: Val | null, f: Fact) => { if (!map.has(k)) map.set(k, { vals: [], facts: [] }); const c = map.get(k)!; c.facts.push(f); if (v) c.vals.push(v); };
  for (const f of F) {
    const b = db.byId.get(f.id)!, r = dimOf(db, s.row, b, f);
    if (!r) continue;
    const put = (k: string, v: Val | null) => { if (!rows.has(r.key)) rows.set(r.key, { label: r.label, order: r.order, cells: new Map() }); add(rows.get(r.key)!.cells, k, v, f); add(all, k, v, f); seen.add(f); };
    if (s.col === 'none') s.metrics.forEach((m) => put(m, value(db, m, f.id, f.y)));
    else if (part) parts(db, s.col, f).forEach((p) => { heads.set(p.key, p); put(p.key, { ...p.v, v: p.v.n / p.v.d }); });
    else { const c = dimOf(db, s.col as Dim, b, f); if (c) { heads.set(c.key, c); put(c.key, value(db, s.metrics[0], f.id, f.y)); } }
  }
  const H = [...heads].map(([key, h]) => ({ key, ...h })).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'he'));
  // a part that an authority did not list still counts in the whole: the denominator of a share is every record of the row
  const whole = (cells: Map<string, { vals: Val[]; facts: Fact[] }>) => { if (s.col !== 'ground') return null; const d = new Map<Fact, number>(); for (const c of cells.values()) c.facts.forEach((f, i) => c.vals[i] && d.set(f, c.vals[i].d)); return [...d.values()].reduce((a, b) => a + b, 0); };
  const cell = (c: { vals: Val[]; facts: Fact[] } | undefined, k: string, D: number | null): Cell => {
    if (!c) return { v: part && s.show !== 'share' && D ? 0 : null, n: 0, est: false, facts: [] };
    const est = c.vals.some((v) => v.est), n = c.vals.reduce((a, v) => a + v.n, 0);
    if (part) return { v: !c.vals.length ? null : s.show === 'share' ? n / (D ?? c.vals.reduce((a, v) => a + v.d, 0)) : Math.round(n), n: c.vals.length, est, facts: c.facts };
    return { v: combine(c.vals, metric(db, s.col === 'none' ? k : s.metrics[0]), s.agg), n: c.vals.length, est, facts: c.facts };
  };
  let out: Row[] = [...rows].map(([key, r]) => { const D = whole(r.cells); return { key, label: r.label, order: r.order, cells: H.map((h) => cell(r.cells.get(h.key), h.key, D)) }; });
  const W = whole(all), total = H.map((h) => cell(all.get(h.key), h.key, W)), amount = (i: number) => isAmount(metric(db, s.col === 'none' ? s.metrics[i] : s.metrics[0]));
  if (!part && s.show === 'share' && s.agg === 'total') out.forEach((r) => r.cells.forEach((c, i) => { if (amount(i)) c.v = c.v != null && total[i].v ? c.v / total[i].v! : null; }));
  if (!part && s.show === 'chg' && s.col === 'year') [...out.map((r) => r.cells), total].forEach((cells) => { const v = cells.map((c) => c.v), am = amount(0); cells.forEach((c, i) => { const a = v[i], b = v[i - 1]; c.v = i && a != null && b != null ? (am ? (b ? a / b - 1 : null) : a - b) : null; }); });
  const at = Math.max(0, H.findIndex((h) => h.key === s.sort)), by = s.sort === 'name' || (s.sort === '' && s.row !== 'body' && s.row !== 'district') ? -1 : s.sort === '' ? (s.col === 'year' ? H.length - 1 : 0) : at;
  out.sort((a, b) => (by < 0 ? (a.order - b.order || a.label.localeCompare(b.label, 'he')) : a.cells[by]?.v == null || b.cells[by]?.v == null ? (a.cells[by]?.v == null ? 1 : 0) - (b.cells[by]?.v == null ? 1 : 0) : (a.cells[by].v! - b.cells[by].v!) * s.dir));
  if (s.show === 'rank') H.forEach((_, i) => { const v = out.map((r) => r.cells[i].v).filter((x): x is number => x != null).sort((a, b) => b - a); out.forEach((r) => { const c = r.cells[i]; if (c.v != null) c.v = v.indexOf(c.v) + 1; }); });
  const hidden = s.top && out.length > s.top ? out.length - s.top : 0;
  if (hidden) out = out.slice(0, s.top);
  return { heads: H.map(({ key, label }) => ({ key, label })), rows: out, total: s.show === 'rank' ? [] : total, hidden, records: seen.size };
}
