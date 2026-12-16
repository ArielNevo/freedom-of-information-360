export type Cell = string | number | null | undefined;
export function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** text that starts with = + - @ could run as a formula in a spreadsheet, so it gets a leading apostrophe */
const guard = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
const csvCell = (c: Cell) => { if (c == null) return ''; if (typeof c === 'number') return String(c); const g = guard(c); return /[",\n]/.test(g) ? `"${g.replace(/"/g, '""')}"` : g; };
export const toCsv = (rows: Cell[][]) => '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
export const saveCsv = (rows: Cell[][], name: string) => save(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), `${name}.csv`);

// ---- a minimal Excel file: right-to-left sheets, stored without compression ----
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : col(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)));
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function head(sig: number, v: number[][]): Uint8Array {
  const d = new DataView(new ArrayBuffer(4 + v.reduce((s, [b]) => s + b, 0)));
  d.setUint32(0, sig, true);
  let p = 4;
  for (const [b, x] of v) { if (b === 2) d.setUint16(p, x, true); else d.setUint32(p, x, true); p += b; }
  return new Uint8Array(d.buffer);
}
function zip(files: [string, string][]): Uint8Array<ArrayBuffer> {
  const E = new TextEncoder(), parts: Uint8Array[] = [], dir: Uint8Array[] = [];
  let off = 0;
  for (const [name, text] of files) {
    const n = E.encode(name), b = E.encode(text), common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, crc(b)], [4, b.length], [4, b.length], [2, n.length], [2, 0]];
    parts.push(head(0x04034b50, common), n, b);
    dir.push(head(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), n);
    off += 30 + n.length + b.length;
  }
  const size = dir.reduce((s, d) => s + d.length, 0), all = [...parts, ...dir, head(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, off], [2, 0]])];
  const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
  let p = 0;
  for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
export interface Sheet { name: string; rows: Cell[][] }
export function toXlsx(first: Cell[][], more: Sheet[] = []): Uint8Array<ArrayBuffer> {
  const all: Sheet[] = [{ name: 'נתונים', rows: first }, ...more];
  const cell = (c: Cell, i: number, j: number) => (c == null || c === '' ? '' : typeof c === 'number' ? `<c r="${col(j)}${i + 1}"><v>${c}</v></c>` : `<c r="${col(j)}${i + 1}" t="inlineStr"${i ? '' : ' s="1"'}><is><t xml:space="preserve">${esc(c)}</t></is></c>`);
  const body = (rows: Cell[][]) => rows.map((r, i) => `<row r="${i + 1}">${r.map((c, j) => cell(c, i, j)).join('')}</row>`).join('');
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/>${all.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYPE}.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${all.map((x, i) => `<sheet name="${esc(x.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${P}/relationships">${all.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${all.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`],
    ...all.map((x, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, `${X}<worksheet xmlns="${M}"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="60" width="16" customWidth="1"/></cols><sheetData>${body(x.rows)}</sheetData></worksheet>`])]);
}
export const saveXlsx = (rows: Cell[][], name: string, more: Sheet[] = []) => save(new Blob([toXlsx(rows, more)], { type: `${TYPE}.sheet` }), `${name}.xlsx`);
