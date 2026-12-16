const n0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }), n1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
export type Unit = 'count' | 'pct' | 'rate' | 'ils';
/** a minus or a plus stays on the left of its number also inside Hebrew text */
const iso = (s: string) => (/^[-+]/.test(s) ? `\u2066${s}\u2069` : s);
export const int = (v: number | null | undefined) => (v == null ? '—' : n0.format(v));
/** a value with its unit. Small shares keep one digit, so 0.4% is not shown as 0% */
export function fmt(v: number | null | undefined, unit: Unit = 'count'): string {
  if (v == null || Number.isNaN(v)) return '—';
  if (unit === 'pct') { const p = v * 100; return iso(`${Math.abs(p) < 10 && Math.abs(p % 1) > 0.05 ? n1.format(p) : n0.format(p)}%`); }
  if (unit === 'ils') return `${n0.format(v)} ₪`;
  return iso(n1.format(v));
}
const sign = (d: number, s: string) => (d > 0 ? `+${s}` : s);
/** change between two values: points for shares, percent for amounts */
export function delta(now: number | null | undefined, before: number | null | undefined, unit: Unit): { d: number; text: string } | null {
  if (now == null || before == null) return null;
  if (unit === 'pct') { const d = (now - before) * 100; return { d, text: `${iso(sign(d, n1.format(d)))} נק׳ אחוז` }; }
  if (!before) return null;
  const d = (now / before - 1) * 100;
  return { d, text: iso(`${sign(d, n0.format(d))}%`) };
}
export const dateHe = (s: string | null | undefined) => (s ? s.split('-').map(Number).reverse().join('.') : 'ללא תאריך');
export const kb = (b: number) => (b > 1048576 ? `${n1.format(b / 1048576)} MB` : `${n0.format(b / 1024)} KB`);
/** "בקשה אחת", "3 בקשות" */
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${int(n)} ${many}`);
