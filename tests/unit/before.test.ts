import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { db } from './db';
import { inquiries, lastYear, outcome, speed, tips } from '../../src/lib/before';
const rows = JSON.parse(readFileSync('public/data/complaints.json', 'utf8')).rows;
// the expected numbers come from a separate calculation in Python over public/data
describe('before you ask', () => {
  it('speed is the share within 30 days, with its count, never days from bands', () => {
    const s = speed(db, 'ministry-of-education')!; expect([s.y, s.n, s.d]).toEqual([2025, 1743, 2141]); expect(s.within).toBeCloseTo(0.8141, 4); expect(s.bands!.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9); expect(s.est).toBe(false);
  });
  it('outcomes and the advice that follows the grounds of refusal', () => {
    const o = outcome(db, 'ministry-of-education')!; expect([o.y, o.d]).toEqual([2025, 2245]); expect(o.given).toBeCloseTo(2106 / 2245, 6); expect(o.refused).toBeCloseTo(22 / 2245, 6);
    const t = tips(o, (g) => g); expect(t.map((x) => x.k)).toEqual(['9(א)(3)', '9(ב)(4)', '8(3)']); expect(t[0].why).toContain('803');
  });
  it('a body that published nothing gets nothing, not zeros', () => { expect(speed(db, 'educational-television')).toBeNull(); expect(outcome(db, 'educational-television')).toBeNull(); expect(lastYear(db, 'educational-television')).toBeNull(); expect(tips(null, (g) => g)).toEqual([]); });
  it('complaint inquiries use real dates', () => {
    expect(inquiries(rows, 'ministry-of-education')).toMatchObject({ n: 106, closed: 106, justified: 81, decided: 104, days: 28 });
    expect(inquiries(rows, 'israel-police')).toMatchObject({ n: 41, closed: 39, justified: 11, decided: 39, days: 14 });
    expect(inquiries(rows, 'ministry-of-health')).toMatchObject({ n: 251, closed: 238, justified: 206, decided: 238, days: 46 });
    // the unit has no authority over local authorities: what was sent there anyway was closed without a decision
    const h = inquiries(rows, 'haifa'); expect(h.decided).toBe(0);
  });
});
