import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ext, Loading, PageHead, Section, Seg, Select, Stat, Table, usePageTitle, useQuery, type Col } from '../components/ui';
import { SECTOR, useDb, useFile } from '../lib/data';
import { dateHe, fmt, int, kb } from '../lib/format';
import { normalize } from '../search/engine.js';
import { useLibrary } from '../lib/library';
import type { Catalog, Sector, Source } from '../lib/types';

export default function Data() {
  usePageTitle('מקורות והורדת נתונים');
  const { data, error, retry } = useFile('catalog');
  return (
    <div className="wrap page">
      <PageHead kicker="הנתונים" title="מאיפה הנתונים, ואיך מורידים אותם?">כל הנתונים באתר נלקחו מקבצים שפורסמו לציבור. כאן אפשר לראות כל קובץ מקור, לפתוח אותו באתר הרשמי ולהוריד את הנתונים המסודרים.</PageHead>
      {data ? <Inner c={data} /> : <Loading what="רשימת המקורות" error={error} retry={retry} />}
    </div>
  );
}
function Inner({ c }: { c: Catalog }) {
  const db = useDb(), [q, set] = useQuery({ t: 'all', q: '', s: 'gov' }), sec = q.s as Sector, types = [...new Set(c.sources.map((s) => s.source_type))], w = normalize(q.q).split(/\s+/).filter(Boolean), [open, setOpen] = useState(''), lib = useLibrary().data;
  const rows = c.sources.filter((s) => (q.t === 'all' || s.source_type === q.t) && w.every((x) => normalize(`${s.title} ${s.file} ${s.publisher} ${s.reporting_year ?? ''}`).includes(x))), years = [...new Set(c.availability.flatMap((a) => Object.keys(a.years)))].sort();
  const cols: Col<Source>[] = [
    { key: 't', head: 'הקובץ', th: true, sort: (s) => s.title, csv: (s) => s.title, cell: (s) => <>{lib?.has(s.file) ? <Link to={`/library?f=${encodeURIComponent(s.file)}`}>{s.title}</Link> : <Ext href={s.download_url || s.source_url}>{s.title}</Ext>}<span className="small muted" style={{ display: 'block' }}>{s.publisher}{s.note ? ` · ${s.note}` : ''}</span></> }, { key: 'y', head: 'שנה', sort: (s) => (s.reporting_year == null ? null : String(s.reporting_year)), cell: (s) => s.reporting_year ?? '—' }, { key: 'k', head: 'סוג', sort: (s) => s.source_type, cell: (s) => s.source_type },
    { key: 'f', head: 'קובץ', sort: (s) => s.file_format, cell: (s) => <span style={{ whiteSpace: 'nowrap' }}>{s.file_format.toUpperCase()} · {kb(s.size)}</span> }, { key: 'd', head: 'הורד', sort: (s) => s.downloaded_at, cell: (s) => dateHe(s.downloaded_at) }, { key: 'st', head: 'שימוש', sort: (s) => s.status, cell: (s) => s.status }, { key: 'u', head: 'דף המקור', csv: (s) => s.source_url, cell: (s) => <Ext href={s.source_url}>לדף</Ext> },
    { key: 'h', head: 'טביעת אצבע', csv: (s) => s.sha256, cell: (s) => <button type="button" className="cellb num small" title="הצגת הטביעה המלאה" aria-expanded={open === s.source_id} onClick={() => setOpen(open === s.source_id ? '' : s.source_id)} style={{ wordBreak: 'break-all', maxWidth: 190, textAlign: 'start', whiteSpace: open === s.source_id ? 'normal' : 'nowrap' }}>{open === s.source_id ? s.sha256 : `${s.sha256.slice(0, 10)}…`}</button> }];
  return (
    <>
      <div className="grid g4" style={{ marginTop: 20 }}><div className="card"><Stat v={int(c.sources.length)} label="קובצי מקור" sub="לכל אחד כתובת, תאריך וטביעת אצבע" /></div><div className="card"><Stat v={int(db.bodies.length)} label="רשויות" sub={`${int(db.bodies.filter((b) => b.sector === 'gov').length)} גופי ממשלה, ${int(db.bodies.filter((b) => b.sector === 'local').length)} רשויות מקומיות`} /></div><div className="card"><Stat v={int(db.facts.length)} label="צירופים של רשות ושנה" sub={`${db.years[0]}–${db.years.at(-1)}`} /></div><div className="card"><Stat v={int(db.metrics.length)} label="מדדים" sub={<Link to="/method">איך כל מדד מחושב</Link>} /></div></div>
      <Section title="הורדת הנתונים" sub="CSV נפתח ב־Excel. Parquet מתאים לכלי ניתוח כמו Python, R ו־Power BI.">
        <div className="grid g3">{Object.entries(c.files).map(([k, f]) => <div className="card" key={k}><h3>{f.title}</h3><p className="small muted">{int(f.rows)} שורות, {f.cols.length} עמודות</p><p className="row" style={{ marginTop: 10 }}><a className="btn mini" download href={`./downloads/${k}.csv`}>CSV · {kb(f.csv)}</a><a className="btn mini" download href={`./downloads/${k}.parquet`}>Parquet · {kb(f.parquet)}</a></p><details className="small" style={{ marginTop: 8 }}><summary>העמודות</summary><p className="num" dir="ltr" style={{ textAlign: 'left', wordBreak: 'break-word' }}>{f.cols.join(', ')}</p></details></div>)}</div>
        <p className="note" style={{ marginTop: 16 }}>אפשר להשתמש בנתונים בחופשיות. מומלץ לציין את המקור הרשמי ואת תאריך האיסוף. הזכויות בקובצי המקור שייכות לגופים שפרסמו אותם.</p>
      </Section>
      <Section title="מה קיים בכל שנה?" sub="כמה רשויות יש להן נתון, מתוך כל הרשויות שפעלו באותה שנה.">
        <Seg label="סוג הרשויות" value={sec} onChange={(s) => set({ s })} options={[['gov', SECTOR.gov], ['local', SECTOR.local]]} />
        <div className="tw" tabIndex={0} role="region" aria-label="מטריצת זמינות" style={{ marginTop: 12 }}><table><caption className="sr">זמינות הנתונים לפי שנה</caption><thead><tr><th scope="col">נתון</th>{years.map((y) => <th key={y} scope="col" className="n">{y}</th>)}</tr></thead>
          <tbody>{c.availability.filter((a) => a.sector === sec).map((a) => { const none = !Object.keys(a.years).length; return <tr key={a.name}><th scope="row">{a.name}</th>{none ? <td colSpan={years.length} className="miss">לא רלוונטי לרשויות מקומיות, או לא פורסם</td> : years.map((y) => { const x = a.years[y], p = x ? x[0] / x[1] : 0; return <td key={y} className="n" style={x ? { background: `color-mix(in srgb, var(--c1) ${Math.round(p * 34)}%, transparent)` } : undefined}>{x ? <span title={`${x[0]} מתוך ${x[1]}`}>{fmt(p, 'pct')}{x[2] === 's' ? ' *' : ''}</span> : <span className="miss">אין</span>}</td>; })}</tr>; })}</tbody></table></div>
        <p className="small muted" style={{ marginTop: 8 }}>* פורסמו אחוזים בלבד, והכמויות חושבו מהם. ״אין״ פירושו שלא נמצא קובץ לאותה שנה, ולא שהערך אפס.</p>
      </Section>
      <Section title="כל קובצי המקור">
        <div className="bar" style={{ marginTop: 0 }}><label className="field">חיפוש<input className="inp" value={q.q} onChange={(e) => set({ q: e.target.value })} placeholder="שם, שנה או מפרסם" /></label><Select label="סוג" value={q.t} onChange={(t) => set({ t })}><option value="all">כל הסוגים</option>{types.map((t) => <option key={t}>{t}</option>)}</Select></div>
        <p className="muted" role="status" style={{ marginBottom: 8 }}>{int(rows.length)} קבצים</p>
        <Table rows={rows} cols={cols} caption="מרשם המקורות" name="sources" first="y" page={80} />
        <p className="small muted" style={{ marginTop: 8 }}>טביעת האצבע (SHA-256) מאפשרת לבדוק שהקובץ שבידיכם זהה לקובץ שממנו נקראו הנתונים.</p>
      </Section>
    </>
  );
}
