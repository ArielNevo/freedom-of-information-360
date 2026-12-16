import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDb } from '../lib/data';
import { normalize } from '../search/engine.js';
import { saveCsv, saveXlsx, type Cell } from '../lib/exporting';
import type { Body } from '../lib/types';

export const BASE_TITLE = 'חופש המידע 360';
export function usePageTitle(t: string) { useEffect(() => { document.title = t ? `${t} · ${BASE_TITLE}` : `${BASE_TITLE} · הנתונים על יישום חוק חופש המידע`; }, [t]); }

export function PageHead({ crumb, kicker, title, children }: { crumb?: string; kicker: string; title: string; children?: ReactNode }) {
  return (
    <header>
      <nav className="crumbs" aria-label="מיקום באתר"><Link to="/">דף הבית</Link><span aria-hidden="true">/</span><span>{crumb ?? title}</span></nav>
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      {children && <div className="lede">{children}</div>}
    </header>
  );
}
export function Section({ title, sub, children, id }: { title: string; sub?: ReactNode; children: ReactNode; id?: string }) {
  return <section className="sec" id={id}><header><h2>{title}</h2>{sub && <p>{sub}</p>}</header>{children}</section>;
}
export const Stat = ({ v, label, sub }: { v: ReactNode; label: ReactNode; sub?: ReactNode }) => <div className="stat"><b>{v}</b><span>{label}</span>{sub && <small>{sub}</small>}</div>;

export function Seg<T extends string | number>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export function Select({ label, value, onChange, children }: { label: string; value: string | number; onChange: (v: string) => void; children: ReactNode }) {
  return <label className="field">{label}<select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select></label>;
}
/** the state of a screen lives in the address, so every view can be shared. Defaults are left out of it */
export function useQuery<T extends Record<string, string>>(defaults: T): [T, (p: Partial<T>, push?: boolean) => void] {
  const [sp, set] = useSearchParams();
  const q = useMemo(() => Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, sp.get(k) ?? d])) as T, [sp]); // eslint-disable-line
  return [q, (p, push = false) => set((old) => { const n = new URLSearchParams(old); for (const [k, v] of Object.entries(p)) { if (v == null || v === defaults[k]) n.delete(k); else n.set(k, v as string); } return n; }, { replace: !push })];
}

export function Loading({ what, error, retry }: { what: string; error?: boolean; retry?: () => void }) {
  return error ? <div className="empty" role="alert"><p>הקובץ לא נטען. ייתכן שהחיבור נותק.</p><button type="button" className="btn" onClick={retry}>לנסות שוב</button></div> : <div className="load" role="status">טוען {what}…</div>;
}
export const YearOptions = ({ years }: { years: number[] }) => <>{[...years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}</>;

export interface Col<R> { key: string; head: string; cell: (r: R) => ReactNode; sort?: (r: R) => number | string | null; csv?: (r: R) => Cell; num?: boolean; th?: boolean }
/** a sortable table. Empty values always stay at the end, so "not reported" never looks like the lowest score */
export function Table<R>({ rows, cols, caption, name, first, dir = -1, height, page = 60, className }: { rows: R[]; cols: Col<R>[]; caption: string; name?: string; first?: string; dir?: 1 | -1; height?: string; page?: number; className?: string }) {
  const [s, setS] = useState<{ k?: string; d: 1 | -1 }>({ k: first, d: dir }), [n, setN] = useState(page);
  const sorted = useMemo(() => {
    const c = cols.find((x) => x.key === s.k);
    if (!c?.sort) return rows;
    return [...rows].sort((a, b) => { const x = c.sort!(a), y = c.sort!(b); if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1; return (typeof x === 'string' ? x.localeCompare(y as string, 'he') : x - (y as number)) * s.d; });
  }, [rows, cols, s]);
  const out = () => [cols.map((c) => c.head), ...sorted.map((r) => cols.map((c) => (c.csv ? c.csv(r) : c.sort ? c.sort(r) : null)))];
  return (
    <div>
      {name && <div className="row acts" style={{ marginBottom: 8, justifyContent: 'flex-end' }}><button type="button" className="btn mini" onClick={() => saveCsv(out(), name)}>הורדת CSV</button><button type="button" className="btn mini" onClick={() => saveXlsx(out(), name)}>הורדת Excel</button></div>}
      <div className="tw" tabIndex={0} role="region" aria-label={caption} style={height ? ({ '--h': height } as CSSProperties) : undefined}>
        <table className={className}>
          <caption className="sr">{caption}</caption>
          <thead><tr>{cols.map((c) => <th key={c.key} scope="col" className={c.num ? 'n' : undefined} aria-sort={s.k === c.key ? (s.d === 1 ? 'ascending' : 'descending') : undefined}>{c.sort ? <button type="button" onClick={() => setS({ k: c.key, d: s.k === c.key ? (-s.d as 1 | -1) : c.num ? -1 : 1 })}>{c.head}<span aria-hidden="true">{s.k === c.key ? (s.d === 1 ? '▲' : '▼') : '↕'}</span></button> : c.head}</th>)}</tr></thead>
          <tbody>{sorted.slice(0, n).map((r, i) => <tr key={i}>{cols.map((c) => (c.th ? <th key={c.key} scope="row">{c.cell(r)}</th> : <td key={c.key} className={c.num ? 'n' : undefined}>{c.cell(r)}</td>))}</tr>)}</tbody>
        </table>
      </div>
      {sorted.length > n && <div className="more"><button type="button" className="btn" onClick={() => setN(n + 100)}>להציג עוד ({(sorted.length - n).toLocaleString('en-US')})</button></div>}
      {!rows.length && <p className="empty">אין שורות שמתאימות לבחירה.</p>}
    </div>
  );
}

/** letters only, with one ו or י where spelling differs: קרית and קריית, תקוה and תקווה. An abbreviation is one word: שב״ס */
export const bare = (s: string) => normalize(s).replace(/([א-ת])["״”]([א-ת])/g, '$1$2').replace(/["'()\-.,]/g, ' ').replace(/וו/g, 'ו').replace(/יי/g, 'י').replace(/\s+/g, ' ').trim();
export const bodyWords = (b: Body) => bare([b.name, b.short ?? '', ...(b.aka ?? []), ...(b.say ?? [])].join(' | '));
let hay: [Body, string][] | null = null;
/** authorities whose name, in any of its known forms, has every typed word */
export function findBodies(all: Body[], q: string, only?: (b: Body) => boolean): Body[] {
  hay ??= all.map((b) => [b, `${bodyWords(b)} ${b.id.replace(/-/g, ' ')}`]);
  const w = bare(q).split(' ').filter(Boolean);
  if (!w.length) return [];
  const score = ([b, h]: [Body, string]) => (bare(b.short ?? b.name) === w.join(' ') ? 0 : h.startsWith(w[0]) || bare(b.short ?? '').startsWith(w[0]) ? 1 : 2) + (b.sector === 'gov' ? 0 : 0.5);
  return hay.filter(([b, h]) => (!only || only(b)) && w.every((x) => h.includes(x))).sort((a, b) => score(a) - score(b) || (b[0].pop ?? 0) - (a[0].pop ?? 0)).slice(0, 12).map(([b]) => b);
}
/** a text box that finds an authority. Works with the keyboard and with a screen reader */
export function BodyPicker({ label, placeholder = 'שם של משרד, רשות או יישוב', onPick, only, big, extra }: { label: string; placeholder?: string; onPick: (b: Body) => void; only?: (b: Body) => boolean; big?: boolean; extra?: (q: string) => void }) {
  const db = useDb(), id = useId(), [q, setQ] = useState(''), [i, setI] = useState(0), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  const list = useMemo(() => findBodies(db.bodies, q, only), [q, db, only]);
  const pick = (b: Body) => { setQ(''); setOpen(false); onPick(b); };
  const enter = () => { if (list[i]) pick(list[i]); else if (q.trim()) extra?.(q.trim()); };
  useEffect(() => { const f = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f); }, []);
  const input = (
    <input id={id} className={big ? undefined : 'inp'} type="text" role="combobox" autoComplete="off" aria-expanded={open && !!list.length} aria-controls={`${id}l`} aria-activedescendant={open && list[i] ? `${id}${i}` : undefined} aria-autocomplete="list" placeholder={placeholder} value={q}
      onChange={(e) => { setQ(e.target.value); setI(0); setOpen(true); }} onFocus={() => setOpen(true)}
      onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, list.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } else if (e.key === 'Enter') { e.preventDefault(); enter(); } else if (e.key === 'Escape') setOpen(false); }} />
  );
  return (
    <div className={big ? 'find' : 'pick field'} ref={box}>
      <label htmlFor={id} className={big ? 'sr' : undefined}>{label}</label>
      {big ? <div className="box">{input}<button type="button" className="go" onClick={enter}>חיפוש</button></div> : input}
      <ul className="opts" id={`${id}l`} role="listbox" aria-label="רשויות מתאימות" hidden={!open || !q.trim() || (!list.length && !extra)}>
        {list.map((b, k) => <li key={b.id} id={`${id}${k}`} role="option" aria-selected={k === i} onMouseDown={(e) => { e.preventDefault(); pick(b); }}><span>{b.name}</span><small>{b.group}</small></li>)}
        {!list.length && extra && <li role="option" aria-selected="true" onMouseDown={(e) => { e.preventDefault(); extra(q.trim()); }}><span>לחפש ״{q}״ בתשובות שפורסמו</span></li>}
      </ul>
    </div>
  );
}

/** the matched words of a result, marked */
export function Marked({ text, re }: { text: string; re: RegExp | null }) {
  if (!re) return <>{text}</>;
  const out: ReactNode[] = []; let last = 0;
  for (const m of text.matchAll(re)) { if (m.index > last) out.push(text.slice(last, m.index)); out.push(<mark key={m.index}>{m[0]}</mark>); last = m.index + m[0].length; }
  return <>{out}{text.slice(last)}</>;
}
export function Ext({ href, children, className }: { href: string; children: ReactNode; className?: string }) { return <a className={className} href={href} target="_blank" rel="noreferrer">{children}<span className="sr"> (נפתח בלשונית חדשה)</span></a>; }
export function BodyLink({ b }: { b: [string | null, string] | null }) { const db = useDb(); return !b ? null : b[0] && db.byId.has(b[0]) ? <Link to={`/authority/${b[0]}`}>{db.byId.get(b[0])!.short ?? db.byId.get(b[0])!.name}</Link> : <>{b[1]}</>; }

export function ShareButton() {
  const [ok, set] = useState(false);
  return <button type="button" className="btn mini" onClick={() => navigator.clipboard.writeText(location.href).then(() => { set(true); setTimeout(() => set(false), 2200); }, () => prompt('הקישור לתצוגה הזו', location.href))}><span aria-live="polite">{ok ? 'הקישור הועתק' : 'העתקת קישור'}</span></button>;
}

/** a line that a researcher can paste into a paper: what, which years, which version of the data and the address of this exact view */
export function citation(what: string, years: string) { return `חופש המידע 360, "${what}", נתוני ${years}, גרסת נתונים ${__DATA_V__} (${__BUILT__}). ${location.href}`; }
export function Cite({ what, years }: { what: string; years: string }) {
  const [ok, set] = useState(false), text = () => citation(what, years);
  return <button type="button" className="btn mini" onClick={() => navigator.clipboard.writeText(text()).then(() => { set(true); setTimeout(() => set(false), 2200); }, () => prompt('הציטוט', text()))}><span aria-live="polite">{ok ? 'הציטוט הועתק' : 'העתקת ציטוט'}</span></button>;
}
