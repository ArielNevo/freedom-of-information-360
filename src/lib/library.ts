import { useEffect, useState } from 'react';
/** The office edition carries the source files inside the site, in the folder "library". The public site never asks for it */
export interface LibSource { file: string; pages?: number; scan?: 1; table?: 1; rows?: number }
export interface Index { sources: LibSource[]; layers: { file: string; title: string; size: number }[]; docs: { file: string; title: string }[] }
export interface Sheet { n: string; rows: (string | number | boolean | null)[][]; used: string[] }
export const libUrl = (p: string) => `./library/${p.split('/').map(encodeURIComponent).join('/')}`;

const cache = new Map<string, Promise<unknown>>();
export function libFile<T>(p: string, text = false): Promise<T> {
  if (!cache.has(p)) cache.set(p, fetch(libUrl(p), { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return text ? r.text() : r.json(); }).catch((e) => { cache.delete(p); throw e; }));
  return cache.get(p) as Promise<T>;
}
export function useLib<T>(p: string | null, text = false): { data: T | null; error: boolean } {
  const [s, set] = useState<{ p: string | null; data: T | null; error: boolean }>({ p: null, data: null, error: false });
  useEffect(() => {
    if (!p) return;
    let live = true;
    libFile<T>(p, text).then((data) => live && set({ p, data, error: false }), () => live && set({ p, data: null, error: true }));
    return () => { live = false; };
  }, [p, text]);
  return s.p === p ? s : { data: null, error: false };
}
/** the files that are in the library, by name. Empty on the public site, and in an office that deleted the folder */
export function useLibrary(): { data: Map<string, LibSource> | null; index: Index | null; error: boolean } {
  const { data, error } = useLib<Index>(__OFFICE__ ? 'library.json' : null);
  const [m, set] = useState<Map<string, LibSource> | null>(null);
  useEffect(() => { if (data) set(new Map(data.sources.map((s) => [s.file, s]))); }, [data]);
  return { data: m, index: data, error };
}

/** "B12" of a row and a column that start at zero */
export function cellName(r: number, c: number): string { let s = ''; for (let n = c + 1; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return `${s}${r + 1}`; }

export interface Hit { file: string; page: number; n: number; text: string }
/** pages that hold every word of the question, with the sentence around the first one */
export function searchPages(pages: Record<string, string[]>, words: string[], only = ''): Hit[] {
  const out: Hit[] = [], w = words.map((x) => x.toLowerCase());
  if (!w.length) return out;
  for (const [file, list] of Object.entries(pages)) {
    if (only && file !== only) continue;
    list.forEach((raw, i) => {
      const t = raw.toLowerCase(); let n = 0;
      for (const x of w) { let at = t.indexOf(x), k = 0; while (at >= 0) { k++; at = t.indexOf(x, at + x.length); } if (!k) return; n += k; }
      const at = t.indexOf(w[0]), a = Math.max(0, at - 130), z = Math.min(raw.length, at + 210);
      out.push({ file, page: i + 1, n, text: `${a ? '…' : ''}${raw.slice(a, z)}${z < raw.length ? '…' : ''}` });
    });
  }
  return out.sort((a, b) => b.n - a.n || b.file.localeCompare(a.file) || a.page - b.page);
}

export type Block = { k: 'h'; level: number; text: string } | { k: 'p' | 'code'; text: string } | { k: 'ul' | 'ol'; items: string[] } | { k: 'table'; rows: string[][] };
/** the part of Markdown that the documents of the project use */
export function markdown(src: string): Block[] {
  const out: Block[] = [], L = src.replace(/<!--[\s\S]*?-->/g, '').replace(/\r/g, '').split('\n'), cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  for (let i = 0; i < L.length;) {
    const l = L[i], h = /^(#{1,6})\s+(.*)/.exec(l), li = /^\s*(?:([-*])|\d+\.)\s+/;
    if (!l.trim() || /^-{3,}$/.test(l.trim())) { i++; continue; }
    if (h) { out.push({ k: 'h', level: h[1].length, text: h[2] }); i++; continue; }
    if (l.startsWith('```')) { const a: string[] = []; i++; while (i < L.length && !L[i].startsWith('```')) a.push(L[i++]); i++; out.push({ k: 'code', text: a.join('\n') }); continue; }
    if (l.trim().startsWith('|')) { const a: string[][] = []; while (i < L.length && L[i].trim().startsWith('|')) { if (!/^[\s|:-]+$/.test(L[i])) a.push(cells(L[i])); i++; } out.push({ k: 'table', rows: a }); continue; }
    const m = li.exec(l);
    if (m) { const a: string[] = []; while (i < L.length && L[i].trim() && (li.test(L[i]) || /^\s+\S/.test(L[i]))) { if (li.test(L[i])) a.push(L[i].replace(li, '')); else a[a.length - 1] += ` ${L[i].trim()}`; i++; } out.push({ k: m[1] ? 'ul' : 'ol', items: a }); continue; }
    const a: string[] = []; do a.push(L[i++].replace(/^>\s?/, '').trim()); while (i < L.length && L[i].trim() && !/^(#|```|\||\s*[-*]\s|\s*\d+\.\s)/.test(L[i])); out.push({ k: 'p', text: a.join(' ') });
  }
  return out;
}
