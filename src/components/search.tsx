import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { hlRegex, Search } from '../search/search-core.js';
import { int } from '../lib/format';

/** the tested Hebrew engine of the search kit: word forms, then any word, then typing mistakes */
export function useSearch(key: string, docs: { id: string; title: string; kw?: string[] }[] | null, texts: Record<string, string> | null) {
  const [s, set] = useState<Search | null>(null);
  useEffect(() => { if (!docs || !texts) { set(null); return; } let live = true; const x = new Search(docs, texts); x.ready().then(() => live && set(x)); return () => { live = false; }; }, [key, docs, texts]);
  return s;
}
export const HOW: Record<string, string> = { some: 'לא נמצאו פריטים עם כל המילים. מוצגים פריטים עם חלק מהן.', spelling: 'לא נמצאה התאמה מדויקת. מוצגות מילים דומות, אולי בגלל טעות הקלדה.' };

/** the typed text waits for a pause before it searches and before it enters the address */
export function SearchBox({ value, onSearch, label, placeholder, examples }: { value: string; onSearch: (q: string) => void; label: string; placeholder: string; examples?: string[] }) {
  const [t, setT] = useState(value);
  useEffect(() => setT(value), [value]);
  useEffect(() => { if (t === value) return; const h = setTimeout(() => onSearch(t), 350); return () => clearTimeout(h); }, [t]); // eslint-disable-line
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); onSearch(t); }}>
      <div className="sbox"><input type="search" aria-label={label} value={t} placeholder={placeholder} onChange={(e) => setT(e.target.value)} /><button className="go" type="submit">חיפוש</button></div>
      {examples && <div className="chips"><span className="small muted">למשל:</span>{examples.map((x) => <button key={x} type="button" className="chip" onClick={() => { setT(x); onSearch(x); }}>{x}</button>)}</div>}
    </form>
  );
}

export interface FacetDef<T> { key: string; title: string; of: (x: T) => string[]; label?: (v: string) => string; sort?: 'count' | 'desc'; max?: number }
/** filter lists. Each list counts what choosing an item in it would really show: all the other filters apply to it, its own does not */
export function useFacets<T>(items: T[], defs: FacetDef<T>[], chosen: Record<string, string>) {
  return useMemo(() => {
    const pass = (x: T, skip?: string) => defs.every((d) => d.key === skip || !chosen[d.key] || d.of(x).includes(chosen[d.key]));
    const lists = defs.map((d) => { const m = new Map<string, number>(); for (const x of items) if (pass(x, d.key)) for (const v of d.of(x)) m.set(v, (m.get(v) ?? 0) + 1); return { d, list: [...m].sort((a, b) => (d.sort === 'desc' ? b[0].localeCompare(a[0]) : b[1] - a[1] || a[0].localeCompare(b[0], 'he'))) }; });
    return { rows: items.filter((x) => pass(x)), lists };
  }, [items, JSON.stringify(chosen)]); // eslint-disable-line
}
export function Facets<T>({ lists, chosen, set, children }: { lists: { d: FacetDef<T>; list: [string, number][] }[]; chosen: Record<string, string>; set: (k: string, v: string) => void; children?: ReactNode }) {
  const [all, setAll] = useState<Record<string, boolean>>({}), n = Object.values(chosen).filter(Boolean).length;
  return (
    <details className="fold" open={matchMedia('(min-width:1021px)').matches}>
      <summary>סינון{n ? ` (${n})` : ''}</summary>
      {n > 0 && <button type="button" className="btn mini" style={{ marginBottom: 12 }} onClick={() => set('', '')}>ניקוי הסינון</button>}
      {children}
      {lists.filter((l) => l.list.length).map(({ d, list }) => {
        const show = all[d.key] ? list : list.filter(([v], i) => i < (d.max ?? 7) || v === chosen[d.key]);
        return <div key={d.key} role="group" aria-label={d.title} style={{ marginBottom: 14 }}><p style={{ fontWeight: 700, fontSize: '.92rem', marginBottom: 4 }}>{d.title}</p>
          <div className="facet">{show.map(([v, c]) => <button key={v} type="button" aria-pressed={chosen[d.key] === v} onClick={() => set(d.key, chosen[d.key] === v ? '' : v)}><span>{d.label ? d.label(v) : v}</span><span>{int(c)}</span></button>)}</div>
          {list.length > (d.max ?? 7) && <button type="button" className="cellb small" style={{ padding: '4px 10px' }} onClick={() => setAll({ ...all, [d.key]: !all[d.key] })}>{all[d.key] ? 'פחות' : `עוד ${int(list.length - (d.max ?? 7))}`}</button>}</div>;
      })}
    </details>
  );
}
export { hlRegex };
