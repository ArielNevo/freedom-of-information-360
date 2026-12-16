import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toCsv, toXlsx } from '../../src/lib/exporting';
describe('downloads', () => {
  it('CSV opens in Hebrew, quotes what needs quoting and does not run formulas', () => { const c = toCsv([['שם', 'ערך'], ['א,ב "ג"', 3], ['=1+1', null]]); expect(c.charCodeAt(0)).toBe(0xfeff); expect(c).toContain('"א,ב ""ג""",3'); expect(c).toContain("'=1+1,"); });
  it('the Excel file is a sound archive with the right parts', () => { const f = join(mkdtempSync(join(tmpdir(), 'foi-')), 'a.xlsx'); writeFileSync(f, toXlsx([['רשות', 'בקשות'], ['משרד <א> & "ב"', 12.5]])); const list = execFileSync('unzip', ['-t', f]).toString(); expect(list).toContain('No errors'); expect(execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet1.xml']).toString()).toContain('משרד &lt;א&gt; &amp; &quot;ב&quot;'); });
  it('a workbook can have more sheets, each with its name', () => { const f = join(mkdtempSync(join(tmpdir(), 'foi-')), 'b.xlsx'); writeFileSync(f, toXlsx([['א'], [1]], [{ name: 'מילון שדות', rows: [['שדה'], ['הסבר']] }])); expect(execFileSync('unzip', ['-t', f]).toString()).toContain('No errors'); expect(execFileSync('unzip', ['-p', f, 'xl/workbook.xml']).toString()).toContain('מילון שדות'); expect(execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet2.xml']).toString()).toContain('הסבר'); });
});
