import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarCard, Lines, Shares } from '../components/Chart';
import { BodyPicker, PageHead, Section, Seg, Select, ShareButton, usePageTitle, useQuery, YearOptions } from '../components/ui';
import { BANDS, GROUPS, LATEST, OUT, SECTOR, useDb } from '../lib/data';
import { saveCsv, saveXlsx, type Cell as Out } from '../lib/exporting';
import { fmt, int, type Unit } from '../lib/format';
import { AGG, isAmount, lineage, metric, value, type Agg } from '../lib/metrics';
import { COLS, DIMS, isPart, pivot, type Cell, type ColDim, type Dim, type Show, type Spec } from '../lib/pivot';

const READY: [string, string][] = [
  ['אילו משרדים השתפרו בזמני המענה?', 'r=body&c=year&m=t30&s=gov&min=100&show=chg'], ['תוצאות לפי סוג הרשות', 'r=group&c=outcome&show=share'], ['אשכול חברתי־כלכלי ומענה', 'r=cluster&m=requests,per10k,given,t30&s=local'],
  ['עילות דחייה במשרדים', 'r=body&c=ground&s=gov&top=15'], ['מחוזות לאורך השנים', 'r=district&c=year&m=given&s=local&from=2018'], ['האם רשות גדולה עונה לאט יותר?', 'r=volume&m=requests,given,t30,open'], ['עתירות ביחס לבקשות', 'r=body&m=petitions,petition_rate,requests&min=100&top=20']];
const D = { r: 'body', c: 'none', m: 'requests,given,t30,refused', s: 'all', g: '', d: '', ids: '', from: String(LATEST), to: String(LATEST), min: '0', agg: 'total', show: 'v', top: '20', dir: '-1', sort: '', heat: '1' };

export default function Explore() {
  usePageTitle('סייר הנתונים');
  const db = useDb(), [raw, set] = useQuery(D), dlg = useRef<HTMLDialogElement>(null), [open, setOpen] = useState<{ title: string; cell: Cell } | null>(null);
  // a table by years starts from the first year unless the visitor chose one
  const q = raw.c === 'year' || raw.r === 'year' ? { ...raw, from: raw.from === D.from && raw.to === D.to ? '2017' : raw.from } : raw;
  const col = (q.c in COLS && q.c !== q.r ? q.c : 'none') as ColDim, part = isPart(col), metrics = q.m.split(',').filter((m) => db.metrics.some((x) => x.id === m)).slice(0, 6), list = metrics.length ? metrics : ['requests'];
  const m0 = metric(db, list[0]), show = (part ? (q.show === 'share' ? 'share' : 'v') : q.show === 'chg' && col !== 'year' ? 'v' : q.show) as Show;
  const spec: Spec = { row: (q.r in DIMS ? q.r : 'body') as Dim, col, metrics: list, sector: q.s as 'all', groups: q.g ? q.g.split(',') : [], districts: q.d ? q.d.split(',') : [], ids: q.ids ? q.ids.split(',') : [], from: Math.min(+q.from, +q.to), to: Math.max(+q.from, +q.to), min: +q.min, agg: q.agg as Agg, show, top: +q.top, dir: +q.dir as 1, sort: q.sort };
  const key = JSON.stringify(spec), res = useMemo(() => pivot(db, spec), [db, key]); // eslint-disable-line
  const unit = (i: number): Unit => (show === 'rank' ? 'count' : part ? (show === 'share' ? 'pct' : 'count') : show === 'chg' ? 'pct' : show === 'share' && isAmount(metric(db, col === 'none' ? list[i] : list[0])) && spec.agg === 'total' ? 'pct' : metric(db, col === 'none' ? list[i] : list[0]).unit);
  const text = (c: Cell, i: number) => (show === 'chg' && c.v != null ? (isAmount(m0) ? `\u2066${c.v > 0 ? '+' : ''}${fmt(c.v, 'pct')}\u2069` : `\u2066${c.v > 0 ? '+' : ''}${(c.v * 100).toFixed(1)}\u2069 נק׳`) : fmt(c.v, unit(i)));
  const rows = (): Out[][] => [[DIMS[spec.row], ...res.heads.map((h) => h.label)], ...res.rows.map((r) => [r.label, ...r.cells.map((c) => c.v)]), ...(res.total.length ? [['כל הבחירה', ...res.total.map((c) => c.v)]] : [])];
  const toggle = (k: 'g' | 'd', v: string) => { const a = q[k] ? q[k].split(',') : []; set({ [k]: (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]).join(',') }); };
  const max = res.heads.map((_, i) => Math.max(...res.rows.map((r) => Math.abs(r.cells[i].v ?? 0)), 1e-9)), top = col === 'none' ? max : max.map(() => Math.max(...max));
  const title = part ? `${COLS[col]} לפי ${DIMS[spec.row]}` : col === 'none' ? `${list.map((m) => metric(db, m).name).join(', ')} לפי ${DIMS[spec.row]}` : `${m0.name} לפי ${DIMS[spec.row]} ו${COLS[col]}`, period = spec.from === spec.to ? String(spec.from) : `${spec.from}–${spec.to}`;
  const districts = [...new Set(db.bodies.map((b) => b.district).filter(Boolean))] as string[];
  const sortBy = (k: string) => set(spec.sort === k ? { dir: String(-spec.dir) } : { sort: k, dir: '-1' });
  const chartRows = res.rows.filter((r) => r.cells[0]?.v != null).slice(0, 25);
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="מה תרצו לבדוק?">בוחרים מה יהיה בשורות, מה בעמודות ומה נמדד. כל בחירה נשמרת בכתובת של הדף, וכל תא נפתח לרשומות ולמקור שמהם חושב.</PageHead>
      <div className="chips" style={{ marginTop: 18 }}><span className="small muted">להתחיל מכאן:</span>{READY.map(([t, s]) => <Link key={t} className="chip" to={`/explore?${s}`}>{t}</Link>)}</div>
      <div className="grid side" style={{ marginTop: 20 }}>
        <div className="card" style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ fontSize: '1.15rem' }}>הבחירה</h2>
          <Select label="שורות" value={spec.row} onChange={(r) => set({ r, sort: '' })}>{Object.entries(DIMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select label="עמודות" value={col} onChange={(c) => set({ c, sort: '', show: isPart(c as ColDim) ? 'share' : 'v' })}>{Object.entries(COLS).filter(([k]) => k !== spec.row).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          {!part && (col === 'none'
            ? <details className="fold" open><summary>מדדים ({list.length} מתוך 6 לכל היותר)</summary><div style={{ maxHeight: 250, overflow: 'auto' }} tabIndex={0} role="group" aria-label="בחירת מדדים">{[...new Set(db.metrics.map((x) => x.group))].map((g) => <fieldset key={g} style={{ border: 0, padding: 0, margin: '0 0 8px' }}><legend className="small muted" style={{ padding: 0 }}>{g}</legend>{db.metrics.filter((x) => x.group === g).map((x) => <label key={x.id} className="row" style={{ gap: 8, flexWrap: 'nowrap', padding: '3px 0' }}><input type="checkbox" checked={list.includes(x.id)} disabled={!list.includes(x.id) && list.length >= 6} onChange={(e) => set({ m: (e.target.checked ? [...list, x.id] : list.filter((y) => y !== x.id)).join(',') || 'requests' })} />{x.name}</label>)}</fieldset>)}</div></details>
            : <Select label="מדד" value={m0.id} onChange={(m) => set({ m })}>{[...new Set(db.metrics.map((x) => x.group))].map((g) => <optgroup key={g} label={g}>{db.metrics.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}</Select>)}
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}><Select label="משנת" value={spec.from} onChange={(v) => set({ from: v, to: String(Math.max(+v, spec.to)) })}><YearOptions years={db.years} /></Select><Select label="עד שנת" value={spec.to} onChange={(v) => set({ to: v, from: String(Math.min(+v, spec.from)) })}><YearOptions years={db.years} /></Select></div>
          {!part && <Select label="איך מסכמים כמה רשויות" value={spec.agg} onChange={(agg) => set({ agg })}>{Object.entries(AGG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}
          <Select label="מה מציגים בתא" value={show} onChange={(v) => set({ show: v })}><option value="v">{part ? 'מספר' : 'ערך'}</option><option value="share">{part ? 'חלק מהשורה' : 'חלק מכלל העמודה'}</option>{col === 'year' && <option value="chg">שינוי מהשנה הקודמת</option>}{!part && <option value="rank">מקום בעמודה</option>}</Select>
          <Select label="תחום" value={q.s} onChange={(s) => set({ s, g: '', d: '' })}><option value="all">ממשלה ושלטון מקומי</option><option value="gov">{SECTOR.gov}</option><option value="local">{SECTOR.local}</option></Select>
          <details className="fold" open={!!(q.g || q.d || q.ids)}><summary>סינון נוסף</summary>
            <p className="small" style={{ fontWeight: 600 }}>סוג הרשות</p><div className="chips" style={{ margin: '6px 0 12px' }}>{GROUPS.filter((g) => q.s === 'all' || db.bodies.some((b) => b.group === g && b.sector === q.s)).map((g) => <button key={g} type="button" className="chip" aria-pressed={spec.groups.includes(g)} onClick={() => toggle('g', g)}>{g}</button>)}</div>
            {q.s !== 'gov' && <><p className="small" style={{ fontWeight: 600 }}>מחוז</p><div className="chips" style={{ margin: '6px 0 12px' }}>{districts.map((d) => <button key={d} type="button" className="chip" aria-pressed={spec.districts.includes(d)} onClick={() => toggle('d', d)}>{d}</button>)}</div></>}
            <BodyPicker label="רק הרשויות האלה" only={(b) => !spec.ids.includes(b.id)} onPick={(b) => set({ ids: [...spec.ids, b.id].join(',') })} />
            {spec.ids.length > 0 && <ul className="sel" style={{ marginTop: 8 }}>{spec.ids.map((i) => <li key={i}>{db.byId.get(i)?.short ?? db.byId.get(i)?.name}<button type="button" aria-label={`הסרת ${db.byId.get(i)?.name}`} onClick={() => set({ ids: spec.ids.filter((x) => x !== i).join(',') })}>×</button></li>)}</ul>}
          </details>
          <Select label="רק רשויות עם לפחות" value={q.min} onChange={(min) => set({ min })}>{[0, 10, 30, 100, 500].map((n) => <option key={n} value={n}>{n ? `${n} בקשות בשנה` : 'ללא סף'}</option>)}</Select>
          <button type="button" className="btn" onClick={() => set(D)}>איפוס הבחירה</button>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <div><h2 style={{ fontSize: '1.3rem' }}>{title}</h2><p className="muted small" role="status">{period} · {int(res.rows.length + res.hidden)} שורות מתוך {int(res.records)} רשומות של רשות בשנה{!part && ` · ${AGG[spec.agg]}`}</p></div>
            <div className="row"><ShareButton /><button type="button" className="btn mini" onClick={() => saveCsv(rows(), 'foi360')}>CSV</button><button type="button" className="btn mini" onClick={() => saveXlsx(rows(), 'foi360')}>Excel</button></div>
          </div>
          <div className="row between" style={{ marginBottom: 8 }}>
            <div className="row"><Seg label="כמה שורות" value={q.top} onChange={(t) => set({ top: t })} options={[['10', '10'], ['20', '20'], ['50', '50'], ['0', 'הכול']]} /><Seg label="סדר" value={String(spec.dir)} onChange={(dir) => set({ dir })} options={[['-1', 'מהגבוה'], ['1', 'מהנמוך']]} /></div>
            <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={q.heat === '1'} onChange={(e) => set({ heat: e.target.checked ? '1' : '0' })} />צביעת התאים לפי הערך</label>
          </div>
          <div className="tw" style={{ '--h': '74vh' } as React.CSSProperties} tabIndex={0} role="region" aria-label={title}>
            <table>
              <caption className="sr">{title}, {period}</caption>
              <thead><tr><th scope="col" aria-sort={spec.sort === 'name' ? (spec.dir === 1 ? 'ascending' : 'descending') : undefined}><button type="button" onClick={() => set({ sort: 'name' })}>{DIMS[spec.row]}</button></th>{res.heads.map((h) => <th key={h.key} scope="col" className="n" style={part ? { whiteSpace: 'normal', minWidth: 96 } : undefined} aria-sort={spec.sort === h.key ? (spec.dir === 1 ? 'ascending' : 'descending') : undefined}><button type="button" style={{ textAlign: 'start' }} onClick={() => sortBy(h.key)}>{h.label}<span aria-hidden="true">{spec.sort === h.key ? (spec.dir === 1 ? '▲' : '▼') : '↕'}</span></button></th>)}</tr></thead>
              <tbody>
                {res.rows.map((r) => (
                  <tr key={r.key}><th scope="row">{spec.row === 'body' ? <Link to={`/authority/${r.key}`}>{r.label}</Link> : r.label}</th>
                    {r.cells.map((c, i) => <td key={i} className="n" style={q.heat === '1' && c.v && show !== 'rank' ? { background: show === 'chg' ? `color-mix(in srgb, var(--${c.v > 0 ? 'c1' : 'c2'}) ${Math.round((Math.abs(c.v) / top[i]) * 45)}%, transparent)` : `color-mix(in srgb, var(--c1) ${Math.round((Math.abs(c.v) / top[i]) * 38)}%, transparent)` } : undefined}>
                      {c.facts.length ? <button type="button" className="cellb" aria-label={`${r.label}, ${res.heads[i].label}: ${c.v == null ? 'אין נתון' : text(c, i)}. פתיחת הרשומות`} onClick={() => { setOpen({ title: `${r.label} · ${res.heads[i].label}`, cell: c }); dlg.current?.showModal(); }}>{c.v == null ? <span className="miss">אין נתון</span> : text(c, i)}{c.est && c.v != null && '*'}</button> : c.v == null ? <span className="miss">אין נתון</span> : text(c, i)}</td>)}</tr>
                ))}
                {res.total.length > 0 && res.rows.length > 1 && <tr style={{ background: 'var(--paper-2)' }}><th scope="row">כל הבחירה</th>{res.total.map((c, i) => <td key={i} className="n"><b>{show === 'share' && !part && isAmount(metric(db, col === 'none' ? list[i] : list[0])) ? '100%' : text(c, i)}</b></td>)}</tr>}
              </tbody>
            </table>
            {!res.rows.length && <p className="empty">אין נתונים לבחירה הזו. אפשר להרחיב את השנים או להסיר סינון.</p>}
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>{res.hidden > 0 && `מוצגות ${res.rows.length} שורות, ועוד ${int(res.hidden)} מוסתרות. `}* חלק מהנתון חושב מאחוזים שפורסמו. ״אין נתון״ פירושו שלא דווח, או שהמדד אינו רלוונטי לרשות.</p>
          <div style={{ marginTop: 18 }}>
            {col === 'outcome' || col === 'time'
              ? res.rows.length > 0 && <Shares title={title} sub={period} file="foi360-chart" labels={res.rows.slice(0, 14).map((r) => r.label)} parts={(col === 'outcome' ? OUT : BANDS).filter((_, i) => res.heads.some((h) => h.key === String(i))).map((o) => ({ name: o.k, color: o.c }))} rows={res.rows.slice(0, 14).map((r) => r.cells.map((c) => c.v ?? 0))} height={360} note={res.rows.length > 14 ? 'בתרשים 14 השורות הראשונות.' : undefined} />
              : col === 'year' && show !== 'rank' && res.heads.length > 1
                ? <Lines title={title} sub={res.rows.length > 6 ? '6 השורות הראשונות בטבלה' : period} file="foi360-chart" unit={unit(0)} zero={show !== 'chg'} years={res.heads.map((h) => h.label)} lines={res.rows.slice(0, 6).map((r) => ({ name: r.label, data: r.cells.map((c) => c.v) }))} height={340} />
                : show !== 'rank' && chartRows.length > 0 && <BarCard title={`${res.heads[0]?.label} לפי ${DIMS[spec.row]}`} sub={`${period}${res.heads.length > 1 ? ' · העמודה הראשונה בטבלה' : ''}`} file="foi360-chart" unit={unit(0)} rows={chartRows.map((r) => ({ key: r.key, label: r.label, v: r.cells[0].v, text: text(r.cells[0], 0), to: spec.row === 'body' ? `/authority/${r.key}` : undefined }))} />}
          </div>
          {!part && <Section title="מה נמדד כאן?"><dl className="grid" style={{ gap: 10 }}>{(col === 'none' ? list : [list[0]]).map((id) => { const m = metric(db, id); return <div key={id} className="card" style={{ padding: '12px 16px' }}><dt style={{ fontWeight: 700 }}>{m.name}</dt><dd>{m.def} <span className="muted">חישוב: {m.formula}. {m.limits}</span></dd></div>; })}</dl></Section>}
        </div>
      </div>
      <dialog ref={dlg} aria-labelledby="dt" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} style={{ maxWidth: 900 }}>
        {open && <div className="in"><button type="button" className="btn mini x" onClick={() => dlg.current?.close()}>סגירה</button><h2 id="dt" style={{ fontSize: '1.25rem' }}>{open.title}</h2>
          <p className="muted small">{int(open.cell.facts.length)} רשומות, ומתוכן {int(open.cell.n)} עם נתון</p>
          <div className="tw" style={{ marginTop: 12, '--h': '56vh' } as React.CSSProperties} tabIndex={0} role="region" aria-label="הרשומות והמקור"><table><thead><tr><th scope="col">רשות</th><th scope="col">שנה</th><th scope="col">בקשות</th>{!part && <th scope="col">{metric(db, col === 'none' ? list[res.heads.findIndex((h) => open.title.endsWith(`· ${h.label}`))] ?? list[0] : list[0]).name}</th>}<th scope="col">מקור</th></tr></thead>
            <tbody>{[...open.cell.facts].sort((a, b) => (b.r ?? -1) - (a.r ?? -1)).slice(0, 200).map((f) => { const id = col === 'none' ? list[res.heads.findIndex((h) => open.title.endsWith(`· ${h.label}`))] ?? list[0] : list[0], v = value(db, id, f.id, f.y); return <tr key={f.id + f.y}><th scope="row"><Link to={`/authority/${f.id}?y=${f.y}`}>{db.byId.get(f.id)!.short ?? db.byId.get(f.id)!.name}</Link></th><td>{f.y}</td><td className="n">{int(f.r)}</td>{!part && <td className="n">{v ? fmt(v.v, metric(db, id).unit) : <span className="miss">אין נתון</span>}</td>}<td className="small">{lineage(db, f, 'r')}</td></tr>; })}</tbody></table></div>
          {open.cell.facts.length > 200 && <p className="small muted" style={{ marginTop: 8 }}>מוצגות 200 הרשומות הגדולות.</p>}</div>}
      </dialog>
    </div>
  );
}
