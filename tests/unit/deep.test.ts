import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { db } from './db';
import { carriers, change, influence, inquiries, jump, moved, pace, share, spread } from '../../src/lib/deep';
const pc = (v: number) => Math.round(v * 1000) / 10, name = (id: string) => db.byId.get(id)!.name;
// the expected numbers come from a separate calculation in Python (docs/DEEP_ANALYSIS.md)
describe('the story behind the average', () => {
  it('the improvement of 2025 belongs to one ministry', () => {
    const a = change(db, 't30', 'gov', 2024, 2025); expect([pc(a.from), pc(a.to)]).toEqual([62.6, 69.3]);
    expect(influence(db, 't30', 'gov', 2024, 2025)[0].id).toBe('ministry-of-education'); const w = change(db, 't30', 'gov', 2024, 2025, ['ministry-of-education']); expect([pc(w.from), pc(w.to)]).toEqual([66.2, 66.3]);
  });
  it('the rise of refusals in local authorities belongs to two cities', () => {
    const a = change(db, 'refused', 'local', 2021, 2025), c = carriers(db, 'refused', 'local', 2021, 2025); expect([pc(a.from), pc(a.to)]).toEqual([9.1, 14.6]); expect(c.map(name)).toEqual(['עיריית אשדוד', 'עיריית חולון']);
    const w = change(db, 'refused', 'local', 2021, 2025, c); expect([pc(w.from), pc(w.to)]).toEqual([10.1, 10.3]);
  });
  it('taking nobody out is the published share', () => { expect(share(db, 'given', 'gov', 2025)).toBeCloseTo(0.588, 3); expect(pc(share(db, 'stopped', 'gov', 2025))).toBe(20.3); expect(moved(db, 'stopped', 'gov', 2024, 2025)).toMatchObject({ up: 38, down: 4 }); });
  it('whom you ask matters more than when', () => { const s = spread(db, 't30', 'gov'); expect(s.bodies).toBe(44); expect(s.who).toBeCloseTo(0.73, 2); expect(s.year).toBeLessThan(0.02); expect(s.who).toBeLessThanOrEqual(1); });
  it('speed and giving go together, weakly', () => { for (const y of [2023, 2024, 2025]) { const p = pace(db, 'gov', y); expect(p.r).toBeGreaterThan(0.25); expect(p.r).toBeLessThan(0.4); expect(p.ci[0]).toBeGreaterThan(0); } });
  it('a jump in requests is not followed by slower answers', () => { const j = jump(db); expect(j.n).toBeGreaterThan(90); expect(j.median).toBeGreaterThan(0); expect(j.slower / j.n).toBeLessThan(0.5); });
  it('inquiries became shorter while complaints grew', () => { const r = inquiries(JSON.parse(readFileSync('public/data/complaints.json', 'utf8')).rows), a = r[0], z = r.at(-1)!; expect([a.y, a.n, a.days, z.y, z.n, z.days]).toEqual([2019, 167, 56, 2025, 377, 16]); expect(z.closed).toBe(z.n); });
});
