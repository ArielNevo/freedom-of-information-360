import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cellName, libUrl, markdown, searchPages } from '../../src/lib/library';
describe('the library of the office edition', () => {
  it('names cells as Excel does', () => { expect([cellName(0, 0), cellName(11, 1), cellName(0, 25), cellName(0, 26), cellName(0, 701), cellName(0, 702)]).toEqual(['A1', 'B12', 'Z1', 'AA1', 'ZZ1', 'AAA1']); });
  it('keeps the folders and protects the names', () => { expect(libUrl('sources/a b/c#.pdf')).toBe('./library/sources/a%20b/c%23.pdf'); });
  it('finds only pages with all the words, best first', () => {
    const p = { 'a.pdf': ['מידע על אגרות', 'אגרות ואגרות ועוד מידע'], 'b.pdf': ['אגרות בלבד'] }; const h = searchPages(p, ['אגרות', 'מידע']); expect(h.map((x) => [x.file, x.page])).toEqual([['a.pdf', 2], ['a.pdf', 1]]); expect(searchPages(p, ['אגרות'], 'b.pdf').length).toBe(1); expect(searchPages(p, [])).toEqual([]);
  });
  it('reads every document of the project, with equal rows in each table', () => { for (const f of readdirSync('docs').filter((x) => x.endsWith('.md'))) { const b = markdown(readFileSync(`docs/${f}`, 'utf8')); expect(b[0].k, f).toBe('h'); for (const x of b) if (x.k === 'table') expect(new Set(x.rows.map((r) => r.length)).size, `${f}: ${x.rows[0]}`).toBe(1); } });
});
