import { describe, expect, it } from 'vitest';
import { db } from './db';
import { combine, DEFAULT_WEIGHTS, groupValue, lineage, metric, quantile, transparency, value, whyMissing } from '../../src/lib/metrics';
const gov = db.bodies.filter((b) => b.sector === 'gov').map((b) => b.id), local = db.bodies.filter((b) => b.sector === 'local').map((b) => b.id);
describe('national figures agree with the official 2025 report', () => {
  it('requests', () => { expect(groupValue(db, 'requests', gov, 2025).v).toBe(16896); expect(groupValue(db, 'requests', local, 2025).v).toBe(11154); });
  it('outcomes are computed on the requests that have a breakdown', () => { const v = gov.map((b) => value(db, 'given', b, 2025)).filter((x) => x != null); expect(v.reduce((s, x) => s + x.d, 0)).toBe(14474); });
  it('the five outcome shares and the open share add up to one', () => { const s = ['given', 'refused', 'fee_stop', 'applicant_stop', 'open'].reduce((a, m) => a + groupValue(db, m, gov, 2025).v!, 0); expect(s).toBeCloseTo(1, 10); });
});
describe('rules', () => {
  it('a weighted share is the sum of numerators over the sum of denominators', () => { const m = metric(db, 'given'); expect(combine([{ v: 1, n: 1, d: 1 }, { v: 0, n: 0, d: 9 }], m, 'total')).toBe(0.1); expect(combine([{ v: 1, n: 1, d: 1 }, { v: 0, n: 0, d: 9 }], m, 'mean')).toBe(0.5); });
  it('quantiles', () => { expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5); expect(quantile([], 0.5)).toBeNull(); });
  it('a missing value is never zero', () => {
    const silent = local.find((b) => db.fact(b, 2025)?.r == null)!;
    expect(value(db, 'requests', silent, 2025)).toBeNull(); expect(whyMissing(db, 'requests', silent, 2025)).toBe('לא דווח');
    expect(whyMissing(db, 'complaints', local[0], 2025)).toBe('לא רלוונטי'); expect(value(db, 'given', 'ministry-of-transport', 2025)).toBeNull();
  });
  it('every share is between 0 and 1', () => { for (const m of db.metrics.filter((x) => x.unit === 'pct' && x.id !== 'growth')) for (const f of db.facts) { const v = value(db, m.id, f.id, f.y); if (v) { expect(v.v, `${m.id} ${f.id} ${f.y}`).toBeGreaterThanOrEqual(0); expect(v.v, `${m.id} ${f.id} ${f.y}`).toBeLessThanOrEqual(1.0001); } } });
  it('every value points to a file and a row', () => { const f = db.fact('israel-police', 2025)!; expect(lineage(db, f, 'r')).toMatch(/excel\/2025\.xlsx.*שורה \d+/); });
});
describe('transparency index', () => {
  const t = transparency(db, gov, 2025, DEFAULT_WEIGHTS);
  it('includes only authorities with enough data, and says why about the others', () => { expect(t.rows.length).toBeGreaterThan(30); expect(t.skipped.every((s) => s.why)).toBe(true); for (const r of t.rows) { expect(db.fact(r.id, 2025)!.r).toBeGreaterThanOrEqual(30); expect(r.used).toBeGreaterThanOrEqual(3); } });
  it('scores are 0 to 100 and the rank is inside its own range', () => { for (const r of t.rows) { expect(r.score).toBeGreaterThanOrEqual(0); expect(r.score).toBeLessThanOrEqual(100); expect(r.low).toBeLessThanOrEqual(r.rank); expect(r.high).toBeGreaterThanOrEqual(r.rank); } });
  it('a part without data is left out, not counted as zero', () => { const r = t.rows.find((x) => x.parts[2] == null)!; const w = DEFAULT_WEIGHTS, s = r.parts.reduce<number>((a, p, i) => a + (p == null ? 0 : p * w[i]), 0), d = r.parts.reduce<number>((a, p, i) => a + (p == null ? 0 : w[i]), 0); expect(r.score).toBeCloseTo(s / d, 8); });
  it('only speed counts when only speed has a weight', () => { const s = transparency(db, gov, 2025, [0, 100, 0, 0, 0]).rows; const v = s.map((r) => value(db, 't30', r.id, 2025)?.v).filter((x): x is number => x != null); expect([...v].sort((a, b) => b - a)).toEqual(v); });
});
