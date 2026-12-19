import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BarCard, Lines, Shares } from '../components/Chart';
import { PageHead, Section, Select, ShareButton, Stat, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { BANDS, groundLabel, LATEST, OUT, useDb, useFile, type Db } from '../lib/data';
import { dateHe, delta, fmt, int, plural } from '../lib/format';
import { groupValue, lineage, metric, peers, value, whyMissing } from '../lib/metrics';
import type { Body, Fact } from '../lib/types';
import NotFound from './NotFound';

/** sentences that follow fixed rules, so that every one of them can be checked against the numbers on the page */
function story(db: Db, b: Body, y: number, p: { ids: string[]; label: string }): React.ReactNode[] {
  const out: React.ReactNode[] = [], v = (m: string, yy = y) => value(db, m, b.id, yy), r = v('requests');
  if (!r) return [];
  const all = db.bodies.filter((x) => x.sector === b.sector).map((x) => value(db, 'requests', x.id, y)?.v).filter((x): x is number => x != null), rank = all.filter((x) => x > r.v).length + 1;
  if (r.v > 0) out.push(<>הרשות במקום {rank} מתוך {all.length} {b.sector === 'gov' ? 'גופי הממשלה' : 'הרשויות המקומיות'} שדיווחו, לפי מספר הבקשות.</>);
  for (const [m, name] of [['given', 'שיעור מסירת המידע'], ['t30', 'שיעור המענה בתוך 30 יום']] as const) {
    const a = v(m), was = v(m, y - 1), g = groupValue(db, m, p.ids, y);
    if (!a || g.v == null) continue;
    const gap = (a.v - g.v) * 100, d = was ? (a.v - was.v) * 100 : null;
    out.push(<>{name} הוא {fmt(a.v, 'pct')}, {Math.abs(gap) < 3 ? 'קרוב לממוצע' : gap > 0 ? 'גבוה מהממוצע' : 'נמוך מהממוצע'} של {p.label} ({fmt(g.v, 'pct')}).{d != null && Math.abs(d) >= 5 && r.v >= 30 ? ` שנה קודם הוא היה ${fmt(was!.v, 'pct')}.` : ''}</>);
  }
  const f = db.fact(b.id, y), top = f?.g?.[0];
  if (top?.[1] && (f?.o?.[2] ?? 0) >= 5) out.push(<>העילה הנפוצה ביותר לדחייה הייתה ״{db.grounds[top[0]]?.[0] ?? top[0]}״, סעיף {top[0]}: {plural(top[1], 'פעם אחת', 'פעמים')}.</>);
  if (f?.cj != null && f.cj > 0) out.push(<>{plural(f.cj, 'תלונה אחת נמצאה מוצדקת', 'תלונות נמצאו מוצדקות')}, מתוך {int(f.ch)} שבירורן הסתיים.</>);
  if (r.v > 0 && r.v < 30) out.push(<>הוגשו {plural(r.v, 'בקשה אחת', 'בקשות')} בלבד, ולכן האחוזים כאן פחות יציבים.</>);
  return out;
}

export default function Authority() {
  const { id = '' } = useParams(), db = useDb(), b = db.byId.get(id);
  return b ? <Profile key={id} b={b} /> : <NotFound what="הרשות" />;
}

function Profile({ b }: { b: Body }) {
  const db = useDb(), id = b.id, years = [...(db.by.get(id)?.keys() ?? [])].sort(), reported = years.filter((y) => db.fact(id, y)?.r != null), last = reported.at(-1) ?? years.at(-1) ?? LATEST;
  usePageTitle(b.short ?? b.name);
  const [q, set] = useQuery({ y: String(last) }), y = +q.y, f = db.fact(id, y), p = useMemo(() => peers(db, id), [db, id]);
  const { data: cases } = useFile('cases'), { data: comp } = useFile(b.sector === 'gov' ? 'complaints' : null);
  const card = (m: string, label: string) => {
    const d = metric(db, m), v = value(db, m, id, y), was = value(db, m, id, y - 1), g = groupValue(db, m, p.ids, y), c = delta(v?.v, was?.v, d.unit);
    const good = c && d.dir && Math.abs(c.d) >= 0.05 ? (c.d * d.dir > 0 ? 'up' : 'down') : '';
    return <div className="card"><Stat v={v ? fmt(v.v, d.unit) : whyMissing(db, m, id, y)} label={label} sub={<>{c && <span className={good}>{c.text} לעומת {y - 1}<br /></span>}{d.unit === 'pct' && g.v != null && <>{p.label}: {fmt(g.v, 'pct')}</>}</>} /></div>;
  };
  const line = (m: string) => [{ name: b.short ?? b.name, color: 'c1', wide: true, data: years.map((x) => value(db, m, id, x)?.v ?? null), est: years.map((x) => !!value(db, m, id, x)?.est) }, { name: p.label, color: 'c2', data: years.map((x) => groupValue(db, m, p.ids, x).v) }];
  const sentences = story(db, b, y, p), mine = <T extends { b: unknown }>(x: T) => (Array.isArray((x.b as unknown[])?.[0]) ? (x.b as [string | null, string][]) : x.b ? [x.b as [string | null, string]] : []).some((z) => z[0] === id);
  const pets = cases?.petitions.filter(mine) ?? [], lib = cases?.library.filter(mine) ?? [], viol = comp?.enforcement.violations.filter(mine) ?? [], contr = comp?.enforcement.contracts.rows.find((r) => r.b[0] === id);
  const ans = db.answersPer.filter((a) => a[0] === id), answers = ans.reduce((s, a) => s + (a[2].a ?? 0), 0), ansY = [...new Set(ans.map((a) => a[1]))].sort();
  const g = f?.g?.filter((x) => x[1]) ?? [];
  return (
    <div className="wrap page">
      <PageHead crumb={b.short ?? b.name} kicker={b.sector === 'gov' ? `גופי ממשלה · ${b.group}` : `רשויות מקומיות · ${b.group}`} title={b.name}>
        <div className="row">
          {b.district && <span className="tag">{b.district.startsWith('אזור') ? b.district : `מחוז ${b.district}`}</span>}{b.pop && <span className="tag">{int(b.pop)} תושבים (2024)</span>}{b.cluster && <span className="tag">אשכול חברתי־כלכלי {b.cluster}</span>}
          <span className="tag">{reported.length ? `דיווח על ${plural(reported.length, 'שנה אחת', 'שנים')}` : 'אין דיווח'}</span>
        </div>
      </PageHead>
      <div className="bar">
        <Select label="שנה" value={y} onChange={(v) => set({ y: v })}><YearOptions years={years} /></Select>
        <div className="row"><Link className="btn" to={`/compare?ids=${[id, ...p.ids.filter((x) => x !== id).slice(0, 3)].join(',')}`}>השוואה לרשויות דומות</Link><Link className="btn" to={`/answers?b=${id}`}>תשובות שפרסמה</Link><Link className="btn" to={`/before?b=${id}`}>לפני שמגישים בקשה</Link><ShareButton /></div>
      </div>
      {f?.r == null && <p className="note" style={{ marginBottom: 18 }}>הרשות לא דיווחה על מספר הבקשות ב־{y}. ״לא דווח״ אינו אפס: ייתכן שהוגשו בקשות.</p>}
      {f?.r != null && f.r > 0 && !f.o && <p className="note" style={{ marginBottom: 18 }}>ב־{y} ידוע רק מספר הבקשות. התוצאות וזמני המענה לא פורסמו.{f.sup && ` ${f.sup.why}`}</p>}
      <div className="grid g4">{card('requests', `בקשות ב־${y}`)}{card('given', 'נענו במידע, במלואו או בחלקו')}{card('t30', 'מהתשובות ניתנו בתוך 30 יום')}{card('refused', 'מהבקשות נדחו')}</div>
      {sentences.length > 0 && <div className="card" style={{ marginTop: 18 }}><h2 style={{ fontSize: '1.3rem' }}>מה רואים ב־{y}?</h2><ul className="facts" style={{ marginTop: 12 }}>{sentences.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}

      <Section title="לאורך השנים">
        {reported.length ? (
          <div className="grid g2">
            <Lines title="מספר הבקשות" file={`${id}-requests`} unit="count" years={years} lines={[{ name: 'בקשות', data: years.map((x) => db.fact(id, x)?.r ?? null) }]} note="שנה שלא דווחה קוטעת את הקו." />
            <Lines title="שיעור מסירת המידע" sub="נמסר במלואו או בחלקו, מכלל הבקשות" file={`${id}-given`} unit="pct" years={years} lines={line('given')} />
            <Lines title="מענה בתוך 30 יום" sub="מכלל הבקשות שנענו" file={`${id}-t30`} unit="pct" years={years} lines={line('t30')} note="עיגול ריק: אומדן, לפי אחוזים שפורסמו." />
            <Lines title="שיעור הדחייה" sub="מכלל הבקשות" file={`${id}-refused`} unit="pct" years={years} lines={line('refused')} />
            <Shares title="תוצאות הטיפול" file={`${id}-outcomes`} labels={years} parts={OUT.map((o) => ({ name: o.k, color: o.c }))} rows={years.map((x) => fill(db.fact(id, x)?.o))} height={320} />
            <Shares title="זמני המענה" file={`${id}-times`} labels={years} parts={BANDS.map((o) => ({ name: o.k, color: o.c }))} rows={years.map((x) => fill(db.fact(id, x)?.t) ?? fill(db.fact(id, x)?.ts))} est={years.map((x) => !db.fact(id, x)?.t)} height={320} note="הדוחות מפרסמים קבוצות של ימים, ולכן אי אפשר לחשב ממוצע או חציון של ימים." />
          </div>
        ) : <p className="empty card">אין נתונים לאורך השנים. הרשות לא דיווחה.</p>}
      </Section>

      <Section title={`למה נדחו בקשות ב־${y}?`}>
        <div className="grid g2">
          <BarCard title="עילות הדחייה" sub="ארבע העילות המובילות, ובנפרד סך כל השאר" file={`${id}-grounds-${y}`} unit="count" lab="240px" rows={[...g.map(([k, n]) => ({ key: k, label: groundLabel(k, db), v: n })), ...(f?.gx?.[0] ? [{ key: 'x', label: 'עילות אחרות', v: f.gx[0] }] : [])]} note={g.length ? 'הסעיפים הם של חוק חופש המידע. בקשה אחת יכולה להידחות בכמה עילות.' : undefined} />
          <div className="card"><h3>הרשות מול הקבוצה, {y}</h3><Versus db={db} id={id} y={y} p={p} /></div>
        </div>
      </Section>

      {b.sector === 'gov' && (
        <Section title="תלונות ואכיפה" sub="תלונה על רשות ממשלתית מתבררת ביחידה הממשלתית לחופש המידע.">
          <div className="grid g2">
            <Lines title="תלונות שבירורן הסתיים" file={`${id}-complaints`} unit="count" years={years} lines={[{ name: 'כל התלונות', data: years.map((x) => db.fact(id, x)?.ch ?? null), color: 'c1' }, { name: 'נמצאו מוצדקות', data: years.map((x) => db.fact(id, x)?.cj ?? null), color: 'c2' }]} />
            <div className="card"><h3>הכרזות על הפרת חוק או הנחיה</h3>
              {comp ? (viol.length ? <ul className="facts" style={{ marginTop: 10, maxHeight: 300, overflow: 'auto' }} tabIndex={0}>{viol.slice(0, 30).map((v, i) => <li key={i}>{v.i ?? 'לא צוין נושא'} <span className="muted small">· {dateHe(v.dec ?? v.d)}{v.fix === 1 ? ' · תוקן' : ''}</span></li>)}</ul> : <p className="muted" style={{ marginTop: 8 }}>אין הכרזות ברשימה שפורסמה.</p>) : <p className="muted">טוען…</p>}
              {contr && <p style={{ marginTop: 14 }}>דוחות התקשרויות רבעוניים: {contr.v.map((v, i) => <span key={i} className={`tag ${v === 2 ? 'ok' : v === 1 ? 'warn' : v === 0 ? 'bad' : ''}`} style={{ marginInlineEnd: 6 }}>{comp!.enforcement.contracts.q[i].replace(/(\d+)-(\d)/, 'רבעון $2/$1')}: {v === 2 ? 'בזמן' : v === 1 ? 'באיחור' : v === 0 ? 'לא פורסם' : 'אין נתון'}</span>)}</p>}
            </div>
          </div>
        </Section>
      )}

      <Section title="עתירות, פסקי דין ותשובות שפורסמו">
        <div className="grid g2">
          <div className="card"><h3>{cases ? (pets.length ? `${int(pets.length)} עתירות נגד הרשות` : 'אין עתירות ברשימות שפורסמו') : 'טוען עתירות…'}</h3><p className="muted small">2021, 2022, 2024 ו־2025. לא פורסמה רשימה ל־2023.</p>
            {pets.length > 0 && <><ul className="facts" style={{ marginTop: 10 }}>{[...pets].sort((a, z) => (z.d ?? '').localeCompare(a.d ?? '')).slice(0, 5).map((x, i) => <li key={i}>{(x.i ?? '').slice(0, 170)}{(x.i ?? '').length > 170 && '…'} <span className="muted small">· {dateHe(x.d)}{x.o ? ` · ${x.o}` : ''}</span></li>)}</ul><p style={{ marginTop: 12 }}><Link to={`/court?b=${id}`}>כל העתירות{lib.length ? ` ועוד ${plural(lib.length, 'פסק דין אחד', 'פסקי דין')} במאגר` : ''}</Link></p></>}
            {!pets.length && lib.length > 0 && <p style={{ marginTop: 10 }}><Link to={`/court?v=library&b=${id}`}>{plural(lib.length, 'פסק דין אחד', 'פסקי דין')} במאגר הפסיקה</Link></p>}
          </div>
          {ansY.length ? <BarCard title={`${int(answers)} תשובות במאגר הציבורי`} sub="תשובות לבקשות, לפי שנת הפרסום" file={`${id}-answers`} unit="count" lab="60px" rows={ansY.slice(-10).map((x) => ({ key: String(x), label: String(x), v: ans.filter((a) => a[1] === x).reduce((s, a) => s + (a[2].a ?? 0), 0), to: `/answers?b=${id}&y=${x}` }))} /> : <div className="card"><h3>אין תשובות של הרשות במאגר</h3><p className="muted">{b.sector === 'local' ? 'המאגר באתר gov.il כולל גופי ממשלה. רשויות מקומיות מפרסמות תשובות באתרים שלהן.' : 'לא נמצאו פריטים של הרשות במאגר שבאתר gov.il.'}</p></div>}
        </div>
      </Section>

      <Section title="כל הנתונים, ומאיפה הם" sub="הקובץ, הגיליון, השורה והעמודה שמהם נקרא מספר הבקשות.">
        <Source b={b} years={years} />
      </Section>
    </div>
  );
}
export const fill = (a?: (number | null)[]) => (a && a.some((x) => x) ? a.map((x) => x ?? 0) : null);

function Versus({ db, id, y, p }: { db: Db; id: string; y: number; p: { ids: string[]; label: string } }) {
  const sector = db.byId.get(id)!.sector, all = db.bodies.filter((x) => x.sector === sector).map((x) => x.id);
  const rows = ['given', 'full', 'refused', 'open', 't30', 't120p', 'petition_rate', ...(sector === 'gov' ? ['complaint_rate', 'contracts_ontime'] : ['per10k'])].map((m) => ({ m: metric(db, m), v: value(db, m, id, y), g: groupValue(db, m, p.ids, y), a: groupValue(db, m, all, y), md: groupValue(db, m, p.ids, y, 'median') }));
  return (
    <div className="tw" style={{ marginTop: 12 }} tabIndex={0} role="region" aria-label="הרשות מול הקבוצה">
      <table><thead><tr><th scope="col">מדד</th><th scope="col">הרשות</th><th scope="col">ממוצע הקבוצה</th><th scope="col">חציון הקבוצה</th><th scope="col">{sector === 'gov' ? 'כל הממשלה' : 'כל המקומיות'}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.m.id}><th scope="row">{r.m.name}</th><td className="n"><b>{r.v ? fmt(r.v.v, r.m.unit) : <span className="miss">{whyMissing(db, r.m.id, id, y)}</span>}</b></td><td className="n">{fmt(r.g.v, r.m.unit)}</td><td className="n">{fmt(r.md.v, r.m.unit)}</td><td className="n">{fmt(r.a.v, r.m.unit)}</td></tr>)}</tbody></table>
      <p className="small muted" style={{ padding: '8px 12px' }}>הקבוצה: {p.label}. הממוצע משוקלל לפי מספר הבקשות.</p>
    </div>
  );
}
function Source({ b, years }: { b: Body; years: number[] }) {
  const db = useDb(), ms = ['requests', 'given', 'refused', 'open', 't30', 'fees', 'petitions', ...(b.sector === 'gov' ? ['complaints', 'justified', 'violations'] : [])];
  const cols: Col<Fact>[] = [{ key: 'y', head: 'שנה', th: true, sort: (f) => f.y, cell: (f) => f.y },
    ...ms.map((id): Col<Fact> => { const m = metric(db, id); return { key: id, head: m.name, num: true, sort: (f) => value(db, id, b.id, f.y)?.v ?? null, csv: (f) => value(db, id, b.id, f.y)?.v ?? whyMissing(db, id, b.id, f.y), cell: (f) => { const v = value(db, id, b.id, f.y); return v ? <>{fmt(v.v, m.unit)}{v.est && <span className="est" title="מחושב מאחוזים שפורסמו"> *</span>}</> : <span className="miss">{whyMissing(db, id, b.id, f.y)}</span>; } }; }),
    { key: 'src', head: 'מקור', cell: (f) => <span className="small" style={{ display: 'block', minWidth: 300 }}>{lineage(db, f, 'r')}</span>, csv: (f) => lineage(db, f, 'r') }];
  return <><Table rows={years.map((y) => db.fact(b.id, y)!)} cols={cols} caption={`נתוני ${b.name} לפי שנה`} name={b.id} first="y" /><p className="small muted" style={{ marginTop: 8 }}>* מחושב מאחוזים שפורסמו. הקבצים עצמם: <Link to="/data">מקורות והורדות</Link>.</p></>;
}
