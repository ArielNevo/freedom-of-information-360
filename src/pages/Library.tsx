import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Ext, Loading, Marked, PageHead, Section, Seg, Select, Table, usePageTitle, useQuery, type Col } from '../components/ui';
import { useFile } from '../lib/data';
import { dateHe, int, kb, plural } from '../lib/format';
import { cellName, libUrl, markdown, searchPages, useLib, useLibrary, type Index, type LibSource, type Sheet } from '../lib/library';
import type { Source } from '../lib/types';

const TABS = [['src', 'קובצי המקור'], ['find', 'חיפוש בתוך הדוחות'], ['layers', 'שכבות הנתונים'], ['docs', 'מסמכי הפרויקט']] as const;
const D = { t: 'src', f: '', q: '', k: 'all', in: '', sh: '0', d: '' };
type Q = typeof D; type Set = (p: Partial<Q>, push?: boolean) => void; type Item = Source & LibSource;

/** office edition only */
export default function Library() {
  usePageTitle('ספריית המסמכים');
  const lib = useLibrary(), cat = useFile('catalog'), [q, set] = useQuery(D), tab = TABS.find(([k]) => k === q.t)?.[0] ?? 'src';
  const items = useMemo(() => (cat.data && lib.data ? cat.data.sources.flatMap((s): Item[] => { const x = lib.data!.get(s.file); return x ? [{ ...s, ...x }] : []; }) : null), [cat.data, lib.data]), one = items?.find((s) => s.file === q.f);
  return (
    <div className="wrap page">
      <PageHead kicker="הגרסה המשרדית" title="ספריית המסמכים">כל קובצי המקור, שכבות הנתונים ומסמכי הפרויקט נמצאים כאן, ונפתחים מהשרת של המשרד בלי אינטרנט.</PageHead>
      <p className="note" style={{ marginTop: 16 }}><b>לשימוש פנימי.</b> קובצי המקור מוצגים כפי שפורסמו, ויש בהם שמות של עותרים, מתלוננים וממונים. באתר הציבורי הם אינם נמצאים.</p>
      {lib.error ? <div className="empty"><p>ספריית המסמכים לא הועתקה לשרת הזה. שאר האתר פועל כרגיל.</p><p><Link className="btn" to="/data">מקורות והורדות</Link></p></div> : !items || !lib.index ? <Loading what="הספרייה" error={cat.error} retry={cat.retry} /> : one ? <File s={one} q={q} set={set} /> : (
        <>
          <div style={{ marginTop: 18 }}><Seg label="תצוגה" value={tab} onChange={(t) => set({ t, f: '', d: '' }, true)} options={TABS} /></div>
          {tab === 'src' && <Sources items={items} q={q} set={set} />}
          {tab === 'find' && <Find items={items} q={q} set={set} />}
          {tab === 'layers' && <Layers x={lib.index} />}
          {tab === 'docs' && <Docs x={lib.index} q={q} set={set} />}
        </>
      )}
    </div>
  );
}

const what = (s: Item) => (s.pages ? `${int(s.pages)} עמודים${s.scan ? ', סרוק' : ''}` : s.table ? `${int(s.rows)} שורות` : kb(s.size));
function Sources({ items, q, set }: { items: Item[]; q: Q; set: Set }) {
  const types = [...new Set(items.map((s) => s.source_type))], w = q.q.trim().split(/\s+/).filter(Boolean), rows = items.filter((s) => (q.k === 'all' || s.source_type === q.k) && w.every((x) => `${s.title} ${s.file} ${s.publisher} ${s.reporting_year ?? ''}`.includes(x)));
  const cols: Col<Item>[] = [
    { key: 't', head: 'הקובץ', th: true, sort: (s) => s.title, cell: (s) => <><button type="button" className="cellb" onClick={() => set({ f: s.file, q: '', sh: '0' }, true)}>{s.title}</button><span className="small muted" style={{ display: 'block', fontWeight: 400 }}>{s.publisher}{s.note ? ` · ${s.note}` : ''}</span></> },
    { key: 'y', head: 'שנה', sort: (s) => (s.reporting_year == null ? null : String(s.reporting_year)), cell: (s) => s.reporting_year ?? '—' }, { key: 'k', head: 'סוג', sort: (s) => s.source_type, cell: (s) => s.source_type }, { key: 'w', head: 'היקף', sort: (s) => s.size, cell: (s) => <>{s.file_format.toUpperCase()} · {what(s)}</> },
    { key: 'o', head: 'הקובץ עצמו', csv: (s) => s.file, cell: (s) => <Ext href={libUrl(`sources/${s.file}`)}>{s.pages ? 'פתיחה' : 'הורדה'}</Ext> }];
  return (
    <Section title={`${int(items.length)} קובצי מקור`} sub="לחיצה על שם פותחת את התוכן בתוך האתר.">
      <div className="bar" style={{ marginTop: 0 }}><label className="field">חיפוש<input className="inp" value={q.q} onChange={(e) => set({ q: e.target.value })} placeholder="שם, שנה או מפרסם" /></label><Select label="סוג" value={q.k} onChange={(k) => set({ k })}><option value="all">כל הסוגים</option>{types.map((t) => <option key={t}>{t}</option>)}</Select></div>
      <p className="muted" role="status" style={{ marginBottom: 8 }}>{plural(rows.length, 'קובץ אחד', 'קבצים')}</p>
      <Table rows={rows} cols={cols} caption="קובצי המקור בספרייה" name="foi-library" first="y" page={80} />
    </Section>
  );
}

function File({ s, q, set }: { s: Item; q: Q; set: Set }) {
  return (
    <div style={{ marginTop: 18 }}>
      <p><button type="button" className="btn mini" onClick={() => set({ f: '', q: '', sh: '0' }, true)}>חזרה לכל הקבצים</button></p>
      <div className="row between" style={{ marginTop: 12 }}><h2>{s.title}</h2><Ext className="btn" href={libUrl(`sources/${s.file}`)}>{s.pages ? 'פתיחת המסמך' : 'הורדת הקובץ המקורי'}</Ext></div>
      <dl className="card dl" style={{ marginTop: 14 }}>{([['מפרסם', s.publisher], ['שנה', s.reporting_year ?? '—'], ['היקף', `${s.file_format.toUpperCase()}, ${kb(s.size)}, ${what(s)}`], ['הורד בתאריך', dateHe(s.downloaded_at)], ['שימוש באתר', s.status], ['הדף הרשמי (דרך האינטרנט)', <Ext key="u" href={s.source_url}>{s.source_url}</Ext>], ['טביעת אצבע (SHA-256)', <span key="h" className="num" style={{ wordBreak: 'break-all' }}>{s.sha256}</span>]] as [string, ReactNode][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd style={{ overflowWrap: 'anywhere' }}>{v}</dd></div>)}</dl>
      {s.table && <Sheets s={s} q={q} set={set} />}
      {s.pages && (s.scan ? <p className="note" style={{ marginTop: 18 }}>המסמך סרוק כתמונה, ולכן אי אפשר לחפש בתוכו. אפשר לפתוח אותו ולקרוא.</p> : <Find items={[s]} q={q} set={set} />)}
      {!s.table && !s.pages && <p className="note" style={{ marginTop: 18 }}>זה קובץ נתונים גולמי. התוכן שלו מוצג במסכים של האתר, ואפשר להוריד אותו כמו שהוא.</p>}
    </div>
  );
}

const ROWS = 100;
function Sheets({ s, q, set }: { s: Item; q: Q; set: Set }) {
  const { data, error } = useLib<Sheet[]>(`tables/${s.file}.json`), i = data?.[+q.sh] ? +q.sh : 0, sheet = data?.[i], used = useMemo(() => new Set(sheet?.used), [sheet]), [show, more] = useState(ROWS), w = q.q.trim().toLowerCase();
  const rows = useMemo(() => (sheet ? sheet.rows.map((r, k) => ({ r, k })).filter(({ r }) => !w || r.some((c) => c != null && String(c).toLowerCase().includes(w))) : []), [sheet, w]), wide = sheet ? Math.max(0, ...sheet.rows.map((r) => r.length)) : 0;
  if (!sheet) return <Loading what="הטבלה" error={error} />;
  return (
    <Section title="תוכן הקובץ" sub={used.size ? 'תא מסומן: הערך שבו נקרא לנתונים של האתר. כך אפשר לבדוק כל מספר מול המקור.' : undefined}>
      <div className="bar" style={{ marginTop: 0 }}>{data.length > 1 && <Select label="גיליון" value={i} onChange={(sh) => { more(ROWS); set({ sh }); }}>{data.map((x, k) => <option key={k} value={k}>{x.n.trim()} ({int(x.rows.length)})</option>)}</Select>}<label className="field">חיפוש בגיליון<input className="inp" value={q.q} onChange={(e) => set({ q: e.target.value })} placeholder="שם רשות, מילה או מספר" /></label></div>
      <p className="muted" role="status" style={{ marginBottom: 8 }}>{plural(rows.length, 'שורה אחת', 'שורות')}{used.size ? `, ${int(used.size)} תאים מסומנים בגיליון` : ''}</p>
      <div className="tw sheet" tabIndex={0} role="region" aria-label={`תוכן הגיליון ${sheet.n}`} style={{ '--h': '620px' } as React.CSSProperties}><table><caption className="sr">{s.title}, {sheet.n}</caption>
        <thead><tr><th scope="col"><span className="sr">מספר שורה</span></th>{Array.from({ length: wide }, (_, c) => <th key={c} scope="col">{cellName(0, c).slice(0, -1)}</th>)}</tr></thead>
        <tbody>{rows.slice(0, show).map(({ r, k }) => <tr key={k}><th scope="row">{k + 1}</th>{Array.from({ length: wide }, (_, c) => { const on = used.has(cellName(k, c)); return <td key={c} className={on ? 'on' : undefined}>{on && <span className="sr">נקרא: </span>}{r[c] == null ? '' : String(r[c])}</td>; })}</tr>)}</tbody></table></div>
      {rows.length > show && <div className="more"><button type="button" className="btn" onClick={() => more(show + 300)}>להציג עוד ({int(rows.length - show)})</button></div>}
    </Section>
  );
}

function Find({ items, q, set }: { items: Item[]; q: Q; set: Set }) {
  const { data, error } = useLib<Record<string, string[]>>('pages.json'), name = new Map(items.map((s) => [s.file, s])), only = items.length === 1 ? items[0].file : q.in, words = q.q.trim().split(/\s+/).filter((x) => x.length > 1), [show, more] = useState(25);
  const hits = useMemo(() => (data ? searchPages(data, words, only) : []), [data, q.q, only]), re = words.length ? new RegExp(words.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi') : null, total = data ? Object.values(data).reduce((n, p) => n + p.length, 0) : 0;
  if (!data) return <Loading what="הדוחות" error={error} />;
  return (
    <Section title={items.length === 1 ? 'חיפוש בתוך המסמך' : 'חיפוש בתוך הדוחות השנתיים'} sub={items.length === 1 ? 'התוצאה נפתחת בעמוד המתאים.' : `${int(Object.keys(data).length)} דוחות, ${int(total)} עמודים. החיפוש מוצא עמודים שיש בהם את כל המילים, כפי שנכתבו.`}>
      <div className="bar" style={{ marginTop: 0 }}><label className="field">מילים לחיפוש<input className="inp" type="search" value={q.q} onChange={(e) => { more(25); set({ q: e.target.value }); }} placeholder="למשל: הקצאת משאבים" /></label>{items.length > 1 && <Select label="דוח" value={q.in} onChange={(x) => set({ in: x })}><option value="">כל הדוחות</option>{Object.keys(data).map((f) => <option key={f} value={f}>{name.get(f)?.title ?? f}</option>)}</Select>}</div>
      {words.length > 0 && <p className="muted" role="status" style={{ marginBottom: 10 }}>{hits.length ? plural(hits.length, 'עמוד אחד', 'עמודים') : 'לא נמצא עמוד עם כל המילים. אפשר לנסות צורה אחרת של המילה.'}</p>}
      <ul className="grid">{hits.slice(0, show).map((h) => <li key={`${h.file}${h.page}`} className="card hit"><h3><Ext href={`${libUrl(`sources/${h.file}`)}#page=${h.page}`}>{name.get(h.file)?.title ?? h.file}, עמוד {h.page} בקובץ</Ext></h3><p><Marked text={h.text} re={re} /></p></li>)}</ul>
      {hits.length > show && <div className="more"><button type="button" className="btn" onClick={() => more(show + 50)}>להציג עוד ({int(hits.length - show)})</button></div>}
      <p className="small muted" style={{ marginTop: 10 }}>הטקסט הוצא מהקובץ באופן אוטומטי, ולכן סדר המילים עשוי להיות שונה מהדף. הנוסח הקובע הוא במסמך עצמו.</p>
    </Section>
  );
}

const Layers = ({ x }: { x: Index }) => (
  <Section title="שכבות הנתונים" sub="מהקובץ המקורי אל האתר: קריאה, ניקוי ואיחוד. אפשר להוריד כל שלב ולבדוק אותו.">
    <Table rows={x.layers} caption="שכבות הנתונים" page={50} cols={[{ key: 'f', head: 'הקובץ', th: true, cell: (r) => <a download href={libUrl(`layers/${r.file}`)}><span className="num">{r.file}</span></a> }, { key: 't', head: 'מה יש בו', cell: (r) => r.title }, { key: 's', head: 'גודל', num: true, sort: (r) => r.size, cell: (r) => kb(r.size) }]} />
    <p className="note" style={{ marginTop: 14 }}>הטבלאות הסופיות, ב־CSV וב־Parquet, נמצאות במסך <Link to="/data">מקורות והורדות</Link>.</p>
  </Section>
);

/** **bold**, `code` and [links](address) inside a line */
function Inline({ t }: { t: string }) {
  return <>{t.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/).map((p, i) => {
    if (p.startsWith('**')) return <b key={i}>{p.slice(2, -2)}</b>;
    if (p.startsWith('`')) return <code key={i} dir="ltr">{p.slice(1, -1)}</code>;
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p);
    return m ? (/^https?:/.test(m[2]) ? <Ext key={i} href={m[2]}>{m[1]}</Ext> : <span key={i}>{m[1]}</span>) : p;
  })}</>;
}
function Docs({ x, q, set }: { x: Index; q: Q; set: Set }) {
  const d = x.docs.find((r) => r.file === q.d) ?? x.docs[0], { data, error } = useLib<string>(`docs/${d.file}`, true), B = useMemo(() => (data ? markdown(data) : []), [data]);
  return (
    <Section title="מסמכי הפרויקט" sub="שיטה, מקורות, מילון נתונים, איכות ופרטיות.">
      <div className="bar" style={{ marginTop: 0 }}><label className="field" style={{ maxWidth: 520, flexBasis: 320 }}>המסמך<select value={d.file} onChange={(e) => set({ d: e.target.value }, true)}>{x.docs.map((r) => <option key={r.file} value={r.file}>{r.title}</option>)}</select></label><div className="row"><a className="btn mini" download href={libUrl(`docs/${d.file}`)}>הורדה</a></div></div>
      {!data ? <Loading what="המסמך" error={error} /> : <article className="card md">{B.map((b, i) => {
        if (b.k === 'h') { const H = `h${Math.min(6, b.level + 2)}` as 'h3'; return <H key={i}><Inline t={b.text} /></H>; }
        if (b.k === 'p') return <p key={i}><Inline t={b.text} /></p>;
        if (b.k === 'code') return <pre key={i} dir="ltr" tabIndex={0}>{b.text}</pre>;
        if (b.k === 'table') return <div key={i} className="tw" tabIndex={0} role="region" aria-label={`טבלה ${i + 1}`}><table><thead><tr>{b.rows[0].map((c, k) => <th key={k} scope="col"><Inline t={c} /></th>)}</tr></thead><tbody>{b.rows.slice(1).map((r, n) => <tr key={n}>{r.map((c, k) => <td key={k}><Inline t={c} /></td>)}</tr>)}</tbody></table></div>;
        if (b.k === 'ul' || b.k === 'ol') { const L = b.k; return <L key={i}>{b.items.map((t, n) => <li key={n}><Inline t={t} /></li>)}</L>; }
        return null;
      })}</article>}
    </Section>
  );
}
