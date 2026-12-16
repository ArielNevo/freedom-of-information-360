import { describe, expect, it } from 'vitest';
import { db } from './db';
import { pivot, type Spec } from '../../src/lib/pivot';
import { groupValue } from '../../src/lib/metrics';
const S: Spec = { row: 'group', col: 'none', metrics: ['requests'], sector: 'all', groups: [], districts: [], ids: [], from: 2025, to: 2025, min: 0, agg: 'total', show: 'v', top: 0, dir: -1, sort: '' };
const sum = (a: (number | null)[]) => a.reduce<number>((s, x) => s + (x ?? 0), 0);
describe('pivot', () => {
  it('groups add up to the national total', () => { const r = pivot(db, S); expect(sum(r.rows.map((x) => x.cells[0].v))).toBe(16896 + 11154); expect(r.total[0].v).toBe(28050); });
  it('rows and columns are the same numbers turned around', () => { const a = pivot(db, { ...S, row: 'sector', col: 'year', from: 2021 }), b = pivot(db, { ...S, row: 'year', col: 'sector', from: 2021 }); expect(a.rows[0].cells.map((c) => c.v)).toEqual(b.rows.map((r) => r.cells[0].v)); });
  it('outcome shares add up to one in every row', () => { for (const r of pivot(db, { ...S, col: 'outcome', show: 'share' }).rows) expect(sum(r.cells.map((c) => c.v))).toBeCloseTo(1, 8); });
  it('ground shares add up to one', () => { for (const r of pivot(db, { ...S, row: 'sector', col: 'ground', show: 'share' }).rows) expect(sum(r.cells.map((c) => c.v))).toBeCloseTo(1, 8); });
  it('a share in the table equals the weighted share of the metric', () => { const r = pivot(db, { ...S, row: 'sector', metrics: ['t30'] }); expect(r.rows[0].cells[0].v).toBeCloseTo(groupValue(db, 't30', db.bodies.filter((b) => b.sector === 'gov').map((b) => b.id), 2025).v!, 12); });
  it('top N hides the rest and says how many', () => { const r = pivot(db, { ...S, row: 'body', top: 10 }); expect(r.rows.length).toBe(10); expect(r.hidden).toBeGreaterThan(200); expect(r.rows[0].cells[0].v! >= r.rows[9].cells[0].v!).toBe(true); });
  it('the threshold drops small authorities', () => { const r = pivot(db, { ...S, row: 'body', min: 100 }); for (const x of r.rows) expect(x.cells[0].v).toBeGreaterThanOrEqual(100); });
});
