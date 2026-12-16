/** small, tested statistics. Nothing here is a claim about causes */
export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
export const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
export function ranks(a: number[]): number[] {
  const i = a.map((v, k) => [v, k] as const).sort((x, y) => x[0] - y[0]), out = new Array<number>(a.length);
  for (let s = 0; s < i.length;) { let e = s; while (e + 1 < i.length && i[e + 1][0] === i[s][0]) e++; for (let k = s; k <= e; k++) out[i[k][1]] = (s + e) / 2 + 1; s = e + 1; }
  return out;
}
export function pearson(x: number[], y: number[]): number | null {
  if (x.length < 3) return null;
  const a = mean(x), b = mean(y); let n = 0, p = 0, q = 0;
  x.forEach((v, i) => { n += (v - a) * (y[i] - b); p += (v - a) ** 2; q += (y[i] - b) ** 2; });
  return p && q ? n / Math.sqrt(p * q) : null;
}
export const spearman = (x: number[], y: number[]) => pearson(ranks(x), ranks(y));
/** 95% interval of a correlation (Fisher) */
export function corrCI(r: number, n: number): [number, number] {
  const z = Math.atanh(Math.max(-0.9999, Math.min(0.9999, r))), e = 1.96 / Math.sqrt(n - 3);
  return [Math.tanh(z - e), Math.tanh(z + e)];
}
/** limits around a share p for n cases. Outside z=1.96 happens by chance in 5% of cases, outside 3.09 in 0.2% */
export const limits = (p: number, n: number, z: number): [number, number] => { const e = z * Math.sqrt((p * (1 - p)) / n); return [Math.max(0, p - e), Math.min(1, p + e)]; };
/** the z of a difference between two shares */
export function twoShares(n1: number, d1: number, n2: number, d2: number): number {
  const p = (n1 + n2) / (d1 + d2), e = Math.sqrt(p * (1 - p) * (1 / d1 + 1 / d2));
  return e ? (n2 / d2 - n1 / d1) / e : 0;
}
/** Mann-Kendall: is there a steady direction over the years */
export function trend(a: number[]): { s: number; z: number; n: number } {
  let s = 0; const n = a.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) s += Math.sign(a[j] - a[i]);
  const v = (n * (n - 1) * (2 * n + 5)) / 18;
  return { s, n, z: s === 0 ? 0 : (s - Math.sign(s)) / Math.sqrt(v) };
}
/** k-means on standardised columns, started from fixed spread-out points so that the result never changes between visits */
export function kmeans(X: number[][], k: number, steps = 60): { label: number[]; centers: number[][]; sil: number } {
  const dist = (a: number[], b: number[]) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0), zero = X[0].map(() => 0);
  let C = [X.reduce((b, x) => (dist(x, zero) < dist(b, zero) ? x : b), X[0])];
  const near = (x: number[]) => Math.min(...C.map((c) => dist(x, c)));
  while (C.length < k) C = [...C, X.reduce((b, x) => (near(x) > near(b) ? x : b), X[0])];
  let label: number[] = [];
  for (let s = 0; s < steps; s++) {
    const next = X.map((x) => C.reduce((b, c, i) => (dist(x, c) < dist(x, C[b]) ? i : b), 0));
    if (s && next.every((v, i) => v === label[i])) break;
    label = next;
    C = C.map((c, i) => { const m = X.filter((_, j) => label[j] === i); return m.length ? c.map((_, d) => mean(m.map((x) => x[d]))) : c; });
  }
  const sil = mean(X.map((x, i) => {
    const d = C.map((_, c) => { const m = X.filter((_, j) => label[j] === c && j !== i); return m.length ? mean(m.map((y) => Math.sqrt(dist(x, y)))) : Infinity; });
    const a = d[label[i]], b = Math.min(...d.filter((_, c) => c !== label[i]));
    return a === Infinity || b === Infinity ? 0 : (b - a) / Math.max(a, b);
  }));
  return { label, centers: C, sil };
}
