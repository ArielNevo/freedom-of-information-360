import { describe, expect, it } from 'vitest';
import { db, json } from './db';
import { insights, THEMES } from '../../src/lib/insights';
import { duel, feeOk, feeYear, fields, journey, loadBins, loadPairs, LOAD, movers, phi, pick, rankTest, realTopics, reporting, split } from '../../src/lib/research';
import { groupValue } from '../../src/lib/metrics';
import type { Answers, Cases, Complaints } from '../../src/lib/types';
const ALL = { s: 'all', g: 'all', d: 'all', c: 'all', v: 'all' }, gov = pick(db, { ...ALL, s: 'gov' }, 2025), loc = pick(db, { ...ALL, s: 'local' }, 2025), f = (id: string, y: number) => db.facts.find((x) => x.id === id && x.y === y);
describe('choosing authorities', () => {
  it('every filter narrows the list to what it says', () => {
    expect(pick(db, ALL, 2025).length).toBe(349); expect(loc.length).toBe(259); const js = pick(db, { ...ALL, s: 'local', d: 'אזור יהודה והשומרון' }, 2025); expect(js.length).toBe(24); expect(js.every((b) => b.district === 'אזור יהודה והשומרון')).toBe(true);
    const big = pick(db, { ...ALL, v: 'v4' }, 2025); expect(big.length).toBeGreaterThan(3); expect(big.every((b) => f(b.id, 2025)!.r! >= 500)).toBe(true); expect(pick(db, { ...ALL, c: 'low' }, 2025).every((b) => b.cluster! <= 3)).toBe(true);
  });
});
describe('what moved a number', () => {
  it('the parts of a change in requests add up to the official change', () => { const m = movers(db, gov, 'requests', 2024, 2025); expect(m.from).toBe(13954); expect(m.to).toBe(16896); expect(m.rows.reduce((s, r) => s + r.d, 0) + m.joined - m.left).toBe(2942); expect(m.rows[0].b.id).toBe('fire-and-rescue-authority'); expect(m.rows[0].d).toBe(2796 - 667); });
  it('for a share, change inside authorities plus change in the mix is exactly the change', () => { for (const [g, k, a, z] of [[gov, 't30', 2024, 2025], [gov, 'given', 2021, 2025], [loc, 'refused', 2022, 2024]] as const) { const s = split(db, g, k, a, z)!; expect(s.within + s.mix).toBeCloseTo(s.to - s.from, 10); } });
  it('nothing to compare gives nothing', () => { expect(split(db, [], 't30', 2024, 2025)).toBeNull(); });
});
describe('one group against another', () => {
  it('the normal distribution and the rank test agree with known values', () => { expect(phi(1.96)).toBeCloseTo(0.975, 4); expect(phi(-1.96)).toBeCloseTo(0.025, 4); const a = [1, 2, 3, 4, 5, 6, 7, 8], b = [9, 10, 11, 12, 13, 14, 15, 16]; expect(rankTest(a, b)!).toBeCloseTo(0.00094, 4); expect(rankTest(a, a)!).toBeGreaterThan(0.9); expect(rankTest(a, [1, 2])).toBeNull(); });
  it('the order of the groups does not change the result', () => { const x = duel(db, gov, loc, 2025), y = duel(db, loc, gov, 2025); x.forEach((r, i) => { expect(r.a.v).toBe(y[i].b.v); if (r.p != null) expect(r.p).toBeCloseTo(y[i].p!, 10); }); expect(x.find((r) => r.m === 'requests')!.a.v).toBe(16896); });
});
describe('load, journey and reporting', () => {
  it('every pair is in exactly one bin', () => { const p = loadPairs(db, [...gov, ...loc]); expect(p.length).toBeGreaterThan(300); expect(loadBins(p).reduce((s, b) => s + b.n, 0)).toBe(p.length); expect(LOAD.length).toBe(4); expect(p.every((x) => x.r >= 30)).toBe(true); });
  it('the outcomes of 1,000 requests add up to 1,000', () => { const j = journey(db, gov, 2025); expect(j.out.reduce<number>((s, x) => s + x!, 0)).toBeCloseTo(1000, 6); expect(j.all).toBe(14474); expect(j.raw.ch).toBe(328); expect(j.raw.pe).toBe(407); expect(journey(db, loc, 2025).complaints).toBeNull(); });
  it('every authority is in one place in the reporting chart', () => { const R = reporting(db, loc, [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025]); expect(R.hist.reduce((a, b) => a + b, 0)).toBe(259); expect(R.rows.filter((r) => r.on[7]).length).toBe(213); });
});
describe('fees and topics', () => {
  it('an impossible report is left out of the average and stays in the total', () => { const i = f('ministry-of-interior', 2025)!; expect(i.fr! > i.r!).toBe(true); expect(feeOk(i)).toBe(false); const y = feeYear(db.facts.filter((x) => x.y === 2025)); expect(y.out).toContain(i); expect(y.avg!).toBeGreaterThan(15); expect(y.avg!).toBeLessThan(60); expect(y.share!).toBeLessThan(1); expect(y.sum!).toBeCloseTo(100346.03 + 138201.6, 0); });
  it('the default set of four topics is not a topic', () => { expect(realTopics(['19', '7', '8', '10'])).toBe(false); expect(realTopics(['7'])).toBe(true); expect(realTopics([])).toBe(false); const a = json<Answers>('answers'); expect(['7', '8', '10', '19'].map((k) => a.topics[k])).toEqual(['בריאות', 'דו"ח התקשרויות', 'חוק ומשפט', 'ממשל ודמוקרטיה']); });
});
describe('the research file', () => {
  it('has a description for every field, and keeps a missing value empty', () => { const F = fields(db); expect(new Set(F.map((x) => x.k)).size).toBe(F.length); expect(F.every((x) => x.name && x.def)).toBe(true); const b = loc.find((x) => f(x.id, 2025) && f(x.id, 2025)!.r == null)!; expect(F.find((x) => x.k === 'requests')!.of(f(b.id, 2025)!, b, db, 2025)).toBeNull(); });
});
describe('insights', () => {
  const I = insights(db, json<Cases>('cases'), json<Complaints>('complaints')), get = (id: string) => I.find((i) => i.id === id)!;
  it('each one has a theme, a base, a limit, numbers and a working link', () => { expect(I.length).toBeGreaterThanOrEqual(20); expect(new Set(I.map((i) => i.id)).size).toBe(I.length); for (const i of I) { expect(THEMES).toContain(i.theme); expect(i.base && i.limit && i.title && i.text, i.id).toBeTruthy(); expect(!!i.bars !== !!i.line, i.id).toBe(true); expect(i.to[0]).toMatch(/^\/[a-z]+/); expect(`${i.title}${i.text}${i.base}${i.limit}`, i.id).not.toMatch(/undefined|NaN|null|Infinity/); for (const b of i.bars ?? []) expect(Number.isFinite(b.v), `${i.id} ${b.label}`).toBe(true); } });
  it('numbers in the text agree with a separate count', () => {
    expect(get('js').title).toContain('243'); const js = db.bodies.filter((b) => b.district === 'אזור יהודה והשומרון' && b.sector === 'local'); expect(js.reduce((s, b) => s + (f(b.id, 2025)?.r ?? 0), 0)).toBe(243);
    const o = db.facts.filter((x) => x.y === 2025 && x.o && db.byId.get(x.id)!.sector === 'gov').map((x) => x.o!), all = o.flat().reduce<number>((s, x) => s + (x ?? 0), 0), st = o.reduce((s, x) => s + (x[3] ?? 0) + (x[4] ?? 0), 0); expect(get('stopped').title).toContain(`${Math.round((st / all) * 100)}%`);
    const late = db.facts.filter((x) => x.y === 2025).map((x) => x.t?.[4] ?? 0).sort((a, b) => b - a); expect(get('late').text).toContain(String(late.reduce((a, b) => a + b, 0))); expect(get('late').text).toContain(String(late.slice(0, 5).reduce((a, b) => a + b, 0)));
    const r = db.facts.filter((x) => x.y === 2025).map((x) => x.r ?? 0).sort((a, b) => b - a), n = Number(get('few').title.split(' ')[0]), sum = (k: number) => r.slice(0, k).reduce((a, b) => a + b, 0); expect(sum(n)).toBeGreaterThanOrEqual(28050 / 2); expect(sum(n - 1)).toBeLessThan(28050 / 2);
    expect(get('sectors').bars![0].v).toBe(groupValue(db, 'given', loc.map((b) => b.id), 2025).v);
  });
});
