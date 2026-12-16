import { describe, expect, it } from 'vitest';
import { db } from './db';
import { balance, board, bodyCard, METRICS, metricName, one, PAIRS, point, portfolio, progress, scenario, trust } from '../../src/lib/measure';
import { peers } from '../../src/lib/metrics';
const S = ['gov', 'local'] as const, M = (id: string) => METRICS.find((m) => m.id === id)!, gov = db.bodies.filter((b) => b.sector === 'gov'), f = (id: string, y: number) => db.facts.find((x) => x.id === id && x.y === y);
describe('the portfolio', () => {
  it('has ten metrics, five of them core, each with a real counter-metric, a limit and a way to cheat', () => {
    for (const s of S) { const p = portfolio(s); expect(p.length).toBe(10); expect(p.filter((m) => m.core).length).toBe(5); for (const m of p) { expect(metricName(m.counter)).toBeTruthy(); expect(m.counter).not.toBe(m.id); expect(m.blind && m.game && m.law && m.use && m.formula).toBeTruthy(); } }
  });
  it('a target comes only from a duty in the law', () => { expect(METRICS.filter((m) => m.duty != null).map((m) => m.id)).toEqual(['report', 't120p']); });
});
describe('values', () => {
  it('agree with a separate sum of the reports', () => {
    const t = gov.flatMap((b) => { const x = f(b.id, 2025)?.t; return x ? [x] : []; }), all = t.flat().reduce<number>((s, x) => s + (x ?? 0), 0); expect(point(db, M('t30'), 'gov', 2025)!.v).toBeCloseTo(t.reduce((s, x) => s + (x[0] ?? 0) + (x[1] ?? 0), 0) / all, 10);
    const n = db.national.gov.find((r) => r.y === 2025)!; expect(point(db, M('justified'), 'gov', 2025)!.v).toBeCloseTo((n.cj! / n.r) * 100, 10); expect(point(db, M('requests'), 'local', 2025)!.v).toBe(11154); expect(point(db, M('report'), 'local', 2025)!.v).toBeCloseTo(213 / 259, 10);
  });
  it('a year without data gives nothing, and a later start is said', () => { expect(point(db, M('ontime'), 'gov', 2021)).toBeNull(); expect(board(db, 'gov', 2021).find((r) => r.m.id === 'ontime')!.from).toBe(2022); });
  it('improved follows the good direction of the metric', () => { for (const s of S) for (const r of board(db, s, 2021)) if (r.good != null) expect(r.good).toBe((r.z!.v - r.a!.v) * r.m.dir > 0); });
  it('the strength of a number follows the written rule', () => {
    const p = (n: number, est = false) => ({ v: 1, n, of: 100, est }); expect(trust(M('report'), p(95), p(95))).toBe('strong'); expect(trust(M('t30'), p(95), p(95))).toBe('medium'); expect(trust(M('report'), p(95), p(95, true))).toBe('medium'); expect(trust(M('report'), p(95), p(79))).toBe('weak'); expect(trust(M('t30'), null, p(95))).toBe('weak');
  });
});
describe('scenarios and targets', () => {
  it('the best and the worst year surround what happened, and start from the true value', () => { for (const s of S) for (const m of portfolio(s)) { const x = scenario(db, m, s, 2021); if (!x) continue; expect(x.now).toBeCloseTo(point(db, m, s, 2025)!.v, 10); const [lo, hi] = m.dir > 0 ? [x.worst, x.best] : [x.best, x.worst]; expect(lo).toBeLessThanOrEqual(x.now + 1e-9); expect(hi).toBeGreaterThanOrEqual(x.now - 1e-9); } });
  it('the way to a target', () => { expect(progress(0.5, 0.75, 1)).toBeCloseTo(0.5); expect(progress(0.5, 0.4, 1)).toBeLessThan(0); expect(progress(1, 1, 1)).toBeNull(); });
});
describe('balance', () => {
  it('the three groups add up, and everybody on the list got better in one and worse in the other', () => { for (const s of S) for (const p of PAIRS) { const b = balance(db, s, p, 2021); expect(b.both + b.flat + b.price.length).toBe(b.better); for (const r of b.price) { expect((r.main[1] - r.main[0]) * M(p[0]).dir).toBeGreaterThan(0.049); expect((r.side[1] - r.side[0]) * (METRICS.find((m) => m.id === p[1])?.dir ?? 1)).toBeLessThan(-0.049); } } });
  it('an authority with few requests is not judged', () => { for (const p of PAIRS) expect(balance(db, 'gov', p, 2021).rows.every((r) => f(r.b.id, 2025)!.r! >= 30 && f(r.b.id, 2021)!.r! >= 30)).toBe(true); });
});
it('the card of one authority keeps missing apart from zero', () => {
  const b = db.byId.get('israel-police')!, c = bodyCard(db, b, peers(db, b.id).ids, 2021), get = (id: string) => c.find((r) => r.m.id === id)!; expect(get('ontime').z).toBeNull(); expect(one(db, 'ontime', db.byId.get('ministry-of-health')!, 2025)!.v).toBe(0); expect(get('requests').z!.v).toBe(1525); expect(one(db, 'stopped', b, 2025)!.v).toBeCloseTo(0.0479, 3);
});
