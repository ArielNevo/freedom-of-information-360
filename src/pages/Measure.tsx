import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BarCard, Lines, type Line } from '../components/Chart';
import { BodyPicker, Cite, Ext, PageHead, Section, Seg, Select, ShareButton, Stat, Table, usePageTitle, useQuery, type Col } from '../components/ui';
import { LATEST, SECTOR, useDb } from '../lib/data';
import { saveXlsx, type Cell } from '../lib/exporting';
import { delta, fmt, int, plural } from '../lib/format';
import { balance, board, bodyCard, LEVELS, METRICS, metricName, MISSING, PAIRS, point, portfolio, progress, provider, scenario, STEP, TRUST, type BodyRow, type Metric, type Moved, type Row } from '../lib/measure';
import { peers } from '../lib/metrics';
import type { Sector } from '../lib/types';

const TABS = [['board', 'תיק המדדים'], ['metric', 'כרטיס מדד'], ['balance', 'בדיקת איזון'], ['body', 'כרטיס לרשות'], ['claims', 'מה אפשר לטעון']] as const;
const SAY: Record<(typeof TABS)[number][0], string> = {
  board: 'עשרה מדדים, מהפעולות של הרשויות ועד מה שהציבור קיבל. לכל מדד יש קו בסיס, חוזק נתון ומדד מאזן.', metric: 'מה המדד סופר, מה הוא לא רואה, ומה היה קורה אילו כל רשות חזרה לשנה הטובה ביותר שלה.',
  balance: 'מדד אחד יכול להשתפר על חשבון אחר. כאן רואים אצל מי זה קרה.', body: 'אותם מדדים לרשות אחת, מול קו הבסיס ומול רשויות דומות.', claims: 'שלוש טענות שונות: הפעולה בוצעה, המצב השתנה, הפעולה גרמה לשינוי. לכל אחת צריך ראיה אחרת.' };
const D = { t: 'board', s: 'gov', b: '2021', m: 't30', tg: '', p: '0', id: '' };
type Q = typeof D; type Set = (p: Partial<Q>, push?: boolean) => void;
const word = (r: Row) => (r.good == null ? '—' : r.good ? 'השתפר' : 'נחלש'), move = (r: Row) => (r.a && r.z ? delta(r.z.v, r.a.v, r.m.unit)?.text ?? '—' : '—');
const Trusted = ({ r }: { r: Row }) => <span className={`tag ${TRUST[r.trust][1]}`}>{TRUST[r.trust][0]}</span>;

export default function Measure() {
  usePageTitle('מדידת אפקטיביות');
  const db = useDb(), [q, set] = useQuery(D), s: Sector = q.s === 'local' ? 'local' : 'gov', tab = TABS.find(([k]) => k === q.t)?.[0] ?? 'board', bases = db.years.filter((y) => y < LATEST && (s === 'gov' || y >= 2018)), base = bases.includes(+q.b) ? +q.b : 2021, list = portfolio(s), m = list.find((x) => x.id === q.m) ?? list.find((x) => x.id === 't30')!;
  const rows = useMemo(() => board(db, s, base), [db, s, base]);
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="מדידת אפקטיביות">האם חוק חופש המידע משיג את מטרתו? המסך בנוי לפי תפיסת המדידה של יחידת ה־CDO: מפרידים בין מדידת <b>הכלי</b> (מה הרשויות עשו) לבין מדידת <b>היעד</b> (מה הציבור קיבל).</PageHead>
      <div style={{ marginTop: 20 }}><Seg label="תצוגה" value={tab} onChange={(t) => set({ t }, true)} options={TABS} /></div>
      <p className="muted" style={{ marginTop: 10 }}>{SAY[tab]}</p>
      <div className="bar">
        {tab !== 'body' && <Select label="מגזר" value={s} onChange={(v) => set({ s: v })}><option value="gov">{SECTOR.gov}</option><option value="local">{SECTOR.local}</option></Select>}
        <Select label="קו בסיס" value={base} onChange={(b) => set({ b })}>{bases.map((y) => <option key={y} value={y}>{y}{y === 2021 ? ' (ברירת מחדל)' : ''}</option>)}</Select>
        {tab === 'metric' && <Select label="מדד" value={m.id} onChange={(v) => set({ m: v, tg: '' })}>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>}
        <div className="row"><ShareButton /><Cite what={`מדידת אפקטיביות: ${TABS.find(([k]) => k === tab)![1]}`} years={`${base}–${LATEST}`} /></div>
      </div>
      {tab === 'board' && <Board rows={rows} s={s} base={base} set={set} />}
      {tab === 'metric' && <Card r={rows.find((r) => r.m.id === m.id)!} s={s} base={base} q={q} set={set} />}
      {tab === 'balance' && <Balance s={s} base={base} q={q} set={set} />}
      {tab === 'body' && <One base={base} q={q} set={set} />}
      {tab === 'claims' && <Claims rows={rows} s={s} base={base} />}
      <p className="note" style={{ marginTop: 30 }}>הבחירה של המדדים היא של האתר, שאינו רשמי. אין כאן יעד ממשלתי: יעד מופיע רק כשהחוק עצמו קובע חובה. סעיפי החוק מתוארים במילים שלנו לפי <Ext href="https://he.wikisource.org/wiki/חוק_חופש_המידע">ספר החוקים הפתוח</Ext>, ואינם ייעוץ משפטי.</p>
    </div>
  );
}

function Board({ rows, s, base, set }: { rows: Row[]; s: Sector; base: number; set: Set }) {
  const told = rows.filter((r) => r.good != null), bad = told.filter((r) => !r.good), goal = (a: 'tool' | 'goal') => told.filter((r) => LEVELS.find((l) => l.k === r.m.level)!.axis === a), count = (a: Row[]) => `${a.filter((r) => r.good).length} מתוך ${a.length}`;
  const cols: Col<Row>[] = [
    { key: 'm', head: 'מדד', th: true, csv: (r) => r.m.name, cell: (r) => <><button type="button" className="cellb" style={{ textAlign: 'start' }} onClick={() => set({ t: 'metric', m: r.m.id, tg: '' }, true)}>{r.m.name}</button><span className="small muted" style={{ display: 'block', fontWeight: 400 }}>{r.m.core ? 'מדד ליבה' : 'מדד משלים'} · {r.m.law}</span></> },
    { key: 'l', head: 'רמה', csv: (r) => LEVELS.find((l) => l.k === r.m.level)!.name, cell: (r) => LEVELS.find((l) => l.k === r.m.level)!.name },
    { key: 'a', head: 'קו בסיס', num: true, csv: (r) => r.a?.v, cell: (r) => <>{fmt(r.a?.v, r.m.unit)}{r.from !== base && <span className="small muted" style={{ display: 'block' }}>מ־{r.from}</span>}</> }, { key: 'z', head: String(LATEST), num: true, csv: (r) => r.z?.v, cell: (r) => <b>{fmt(r.z?.v, r.m.unit)}</b> },
    { key: 'd', head: 'שינוי', num: true, csv: move, cell: (r) => <><span className="num">{move(r)}</span>{r.good != null && <span className={`small ${r.good ? 'up' : 'down'}`} style={{ display: 'block' }}>{word(r)}</span>}</> },
    { key: 'n', head: 'בתוך הרשויות', csv: (r) => (r.better + r.worse ? `${r.better} השתפרו, ${r.worse} נחלשו` : ''), cell: (r) => (r.better + r.worse ? <span style={{ whiteSpace: 'nowrap' }}>{r.better} השתפרו<br />{r.worse} נחלשו</span> : '—') },
    { key: 't', head: 'חוזק הנתון', csv: (r) => TRUST[r.trust][0], cell: (r) => <Trusted r={r} /> }, { key: 'c', head: 'מדד מאזן', csv: (r) => metricName(r.m.counter), cell: (r) => metricName(r.m.counter) }];
  return (
    <>
      <div className="grid g3">
        <div className="card"><Stat v={count(goal('tool'))} label="מדדי כלי השתפרו" sub={`מה הרשויות עשו, ${LATEST} לעומת ${base}`} /></div>
        <div className="card"><Stat v={count(goal('goal'))} label="מדדי יעד השתפרו" sub="מה הציבור קיבל" /></div>
        <div className="card"><Stat v={int(rows.filter((r) => r.trust === 'weak').length)} label="מדדים שהנתון בהם חלש" sub="בעיקר כי רשויות רבות לא דיווחו" /></div>
      </div>
      {bad.length > 0 && <p className="note" style={{ marginTop: 18 }}><b>{SECTOR[s]}, {base}–{LATEST}:</b> {plural(bad.length, 'מדד אחד נחלש', 'מדדים נחלשו')}: {bad.map((r) => r.m.name).join(', ')}. זה שינוי שנצפה. הוא לא מראה מה גרם לו.</p>}
      <Section title="השרשרת: מהכלי אל היעד" sub="כל מדד שייך לחוליה אחת. בשלוש חוליות חסר נתון, וזה חלק מהתשובה.">
        <ol className="chain">{LEVELS.map((l) => <li key={l.k} className={`card ${l.axis}`}><span className="tag">{l.axis === 'tool' ? 'הכלי' : 'היעד'}</span><h3>{l.name}</h3><p className="small muted">{l.q}</p><ul>{rows.filter((r) => r.m.level === l.k).map((r) => <li key={r.m.id}><button type="button" className="cellb" onClick={() => set({ t: 'metric', m: r.m.id, tg: '' }, true)}>{r.m.name}</button> <b className="num">{fmt(r.z?.v, r.m.unit)}</b></li>)}{'gap' in l && <li className="miss">{l.gap}</li>}</ul></li>)}</ol>
      </Section>
      <Section title="תיק המדדים" sub={`${rows.filter((r) => r.m.core).length} מדדי ליבה ו־${rows.filter((r) => !r.m.core).length} משלימים. לחיצה על שם פותחת את הכרטיס המלא.`}><Table key={`${s}${base}`} rows={rows} cols={cols} caption="תיק המדדים" name="foi-measures" height="900px" />
        <details className="fold" style={{ marginTop: 14 }}><summary>איך נקבע חוזק הנתון?</summary><ul className="facts"><li><b>חזק:</b> היחידה הממשלתית אוספת או בודקת את הנתון, והוא קיים ב־90% מהרשויות לפחות בשתי השנים.</li><li><b>בינוני:</b> הנתון קיים ב־80% מהרשויות לפחות, אבל הרשות מדווחת על עצמה או שחלק מהמספרים חושבו מאחוזים.</li><li><b>חלש:</b> הנתון חסר ביותר מ־20% מהרשויות באחת השנים.</li><li>הספים הם בחירה של האתר. הם מתארים את הנתון ולא את הרשויות.</li><li>״בתוך הרשויות״ כולל רק רשויות שיש להן 10 בקשות לפחות בשתי השנים במדדים של אחוזים.</li></ul></details>
      </Section>
    </>
  );
}

function Card({ r, s, base, q, set }: { r: Row; s: Sector; base: number; q: Q; set: Set }) {
  const db = useDb(), m = r.m, years = db.years.filter((y) => (s === 'gov' || y >= 2018) && y >= Math.min(base, 2017)), pts = years.map((y) => point(db, m, s, y)), sc = useMemo(() => scenario(db, m, s, r.from), [db, m, s, r.from]);
  const typed = q.tg !== '' && Number.isFinite(+q.tg) ? Math.min(100, Math.max(0, +q.tg)) / 100 : null, target = m.unit === 'pct' && m.dir ? typed ?? m.duty ?? null : null, way = target != null && r.a && r.z ? progress(r.a.v, r.z.v, target) : null, need = target != null && sc ? Math.round(Math.abs(target - sc.now) * sc.requests) : null, there = target != null && r.z ? (r.z.v - target) * m.dir >= -1e-9 : false;
  const X: (string | number)[] = sc ? [...years, 'תרחיש'] : years, pad = (f: (i: number) => number | null) => X.map((_, i) => f(i)), last = years.length - 1;
  const lines: Line[] = [{ name: 'מה שדווח', data: pad((i) => pts[i]?.v ?? null), est: X.map((_, i) => !!pts[i]?.est), wide: true, color: 'c1' }, ...(sc ? [{ name: 'כל רשות בשנה הטובה שלה', data: pad((i) => (i === last ? sc.now : i > last ? sc.best : null)), dash: true, color: 'c3' }, { name: 'כל רשות בשנה החלשה שלה', data: pad((i) => (i === last ? sc.now : i > last ? sc.worst : null)), dash: true, color: 'c2' }] : []), ...(target != null ? [{ name: typed != null ? 'היעד שבחרת' : 'החובה בחוק', data: pad(() => target), dash: true, color: 'c5' }] : [])];
  const cv = (() => { const c = METRICS.find((x) => x.id === m.counter) ?? null; const a = c && point(db, c, s, r.from), z = c && point(db, c, s, LATEST); return c && a && z ? `${fmt(a.v, c.unit)} ב־${r.from}, ${fmt(z.v, c.unit)} ב־${LATEST}` : null; })();
  const F: [string, ReactNode][] = [['מה נמדד', m.what], ['חישוב', m.formula], ['רמה בשרשרת', `${LEVELS.find((l) => l.k === m.level)!.name} (${LEVELS.find((l) => l.k === m.level)!.axis === 'tool' ? 'מדידת הכלי' : 'מדידת היעד'})`], ['בסיס בחוק', m.law], ['מי אוסף את הנתון', provider(m)], ['כיסוי', `${r.a ? `${r.a.n} מתוך ${r.a.of} רשויות ב־${r.from}` : 'אין נתון בשנת הבסיס'}, ${r.z ? `${r.z.n} מתוך ${r.z.of} ב־${LATEST}` : 'אין נתון בשנה האחרונה'}`],
    ['מה המדד לא רואה', m.blind], ['איך אפשר לשפר את המספר בלי לשפר את המציאות', m.game], ['מדד מאזן', <>{metricName(m.counter)}{cv && <span className="muted"> · {cv}</span>}</>], ['לאיזו החלטה הוא עוזר', m.use], ['מותר לומר', r.a && r.z ? `״${m.name}: ${fmt(r.a.v, m.unit)} ב־${r.from} ו־${fmt(r.z.v, m.unit)} ב־${LATEST}, ${SECTOR[s]}״` : 'אין די נתונים'], ['אי אפשר לומר', 'שפעולה, תקציב או שר מסוים גרמו לשינוי']];
  return (
    <>
      <div className="grid g4"><div className="card"><Stat v={fmt(r.a?.v, m.unit)} label={`קו בסיס, ${r.from}`} /></div><div className="card"><Stat v={fmt(r.z?.v, m.unit)} label={String(LATEST)} sub={r.good == null ? undefined : word(r)} /></div><div className="card"><Stat v={move(r)} label="השינוי" sub={r.within != null && r.a && r.z ? `מתוכו בתוך הרשויות: ${delta(r.within, 0, 'pct')!.text}` : undefined} /></div><div className="card"><Stat v={<Trusted r={r} />} label="חוזק הנתון" sub={provider(m)} /></div></div>
      <div className="grid side" style={{ marginTop: 18 }}>
        <div className="card">
          <h3>מה היעד?</h3>
          {m.unit === 'pct' && m.dir ? <>
            <p className="small muted" style={{ margin: '6px 0 12px' }}>{m.duty != null ? `החוק קובע חובה, ולכן היעד הוא ${fmt(m.duty, 'pct')}. אפשר לבחור גם יעד ביניים.` : 'אין יעד רשמי למדד הזה. אפשר לבחור יעד ולראות מה הוא דורש.'}</p>
            <label className="field">יעד באחוזים<input className="inp" type="number" min={0} max={100} step={1} value={q.tg} placeholder={m.duty != null ? String(m.duty * 100) : 'למשל 80'} onChange={(e) => set({ tg: e.target.value })} /></label>
            {target != null && <div role="status" style={{ marginTop: 12 }}>{there ? <p>ב־{LATEST} {SECTOR[s]} כבר עמדו ביעד הזה.</p> : <><p>{way == null ? 'קו הבסיס כבר היה ביעד.' : way > 0 ? `נעשו ${fmt(way, 'pct')} מהדרך מקו הבסיס אל היעד.` : 'מאז קו הבסיס התרחקנו מהיעד.'}</p>{need != null && <p style={{ marginTop: 6 }}>כדי להגיע אליו ב־{LATEST}, התוצאה הייתה צריכה להיות אחרת ב־<b className="num">{int(need)}</b> בקשות מתוך {int(sc!.requests)}.</p>}</>}</div>}
          </> : <p className="small muted" style={{ marginTop: 6 }}>{m.dir ? 'למדד הזה אין יעד באחוזים.' : 'זה מדד הקשר. יותר בקשות אינן טובות או רעות בפני עצמן.'}</p>}
        </div>
        <Lines title={`${m.name}, ${SECTOR[s]}`} sub={sc ? `התרחישים מראים מה היה ב־${LATEST} אילו כל אחת מ־${sc.n} הרשויות חזרה לשנה הטובה או החלשה שלה מאז ${r.from}` : undefined} note={sc ? 'תרחיש להמחשה, לא תחזית. הוא מבוסס רק על מה שכל רשות כבר עשתה.' : undefined} file={`foi-measure-${m.id}`} unit={m.unit} years={X} lines={lines} height={310} />
      </div>
      <Section title="הכרטיס המלא"><dl className="card dl">{F.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="row" style={{ marginTop: 12 }}><button type="button" className="btn mini" onClick={() => saveXlsx([['שדה', 'ערך'], ['מדד', m.name], ...F.map(([k, v]): Cell[] => [k, typeof v === 'string' ? v : `${metricName(m.counter)}${cv ? ` · ${cv}` : ''}`])], `foi-card-${m.id}`, [{ name: 'סדרה', rows: [['שנה', 'ערך', 'רשויות עם נתון', 'רשויות פעילות'], ...years.map((y, i): Cell[] => [y, pts[i]?.v, pts[i]?.n, pts[i]?.of])] }])}>הורדת הכרטיס</button></p></Section>
    </>
  );
}

function Balance({ s, base, q, set }: { s: Sector; base: number; q: Q; set: Set }) {
  const db = useDb(), i = PAIRS[+q.p] ? +q.p : 0, pair = PAIRS[i], b = useMemo(() => balance(db, s, pair, base), [db, s, pair, base]), tied = b.ci ? b.ci[0] * b.ci[1] > 0 : false, P = (v: [number, number]) => `${fmt(v[0], 'pct')} ← ${fmt(v[1], 'pct')}`;
  const cols: Col<Moved>[] = [{ key: 'b', head: 'רשות', th: true, sort: (r) => r.b.name, cell: (r) => <Link to={`/authority/${r.b.id}`}>{r.b.short ?? r.b.name}</Link> }, { key: 'm', head: metricName(pair[0]), csv: (r) => P(r.main), sort: (r) => r.main[1] - r.main[0], num: true, cell: (r) => <span className="ltr">{fmt(r.main[0], 'pct')} → {fmt(r.main[1], 'pct')}</span> }, { key: 's', head: metricName(pair[1]), csv: (r) => P(r.side), sort: (r) => r.side[1] - r.side[0], num: true, cell: (r) => <span className="ltr">{fmt(r.side[0], 'pct')} → {fmt(r.side[1], 'pct')}</span> }, { key: 'n', head: `בקשות ב־${LATEST}`, num: true, sort: (r) => r.n, cell: (r) => int(r.n) }];
  return (
    <>
      <div className="bar" style={{ marginTop: 0 }}><label className="field" style={{ maxWidth: 560, flexBasis: 320 }}>השאלה<select value={i} onChange={(e) => set({ p: e.target.value })}>{PAIRS.map((p, k) => <option key={p[2]} value={k}>{p[2]}</option>)}</select></label></div>
      <div className="grid g2">
        <BarCard title={`״${metricName(pair[0])}״ השתפר ב־${plural(b.better, 'רשות אחת', 'רשויות')}`} sub={`מתוך ${b.rows.length} רשויות עם 30 בקשות לפחות ב־${base} וב־${LATEST}`} file="foi-balance" unit="count" lab="220px" note={`שינוי של פחות מ־${STEP * 100} נקודות אחוז נספר כ״ללא שינוי״.`}
          rows={[{ key: 'a', label: 'גם המדד המאזן השתפר', v: b.both, color: 'c3' }, { key: 'b', label: 'המדד המאזן לא השתנה', v: b.flat, color: 'rest' }, { key: 'c', label: 'המדד המאזן נחלש', v: b.price.length, color: 'c2' }]} />
        <div className="card"><h3>מה זה אומר?</h3><ul className="facts" style={{ marginTop: 12 }}><li>{b.price.length ? `ב־${plural(b.price.length, 'רשות אחת', 'רשויות')} השיפור בא יחד עם היחלשות של ״${metricName(pair[1])}״. כדאי לבדוק שם אם המספר השתפר בלי שהשירות השתפר.` : 'לא נמצאה רשות שבה השיפור בא יחד עם היחלשות של המדד המאזן.'}</li><li>{b.rho == null ? 'יש מעט מדי רשויות לבדיקה של קשר כללי.' : tied ? `בכלל הרשויות, שני המדדים נוטים לזוז ${b.rho > 0 ? 'יחד' : 'בכיוונים הפוכים'} (מתאם ספירמן ${b.rho.toFixed(2)}).` : 'בכלל הרשויות לא נמצא קשר ברור בין שני המדדים.'}</li><li>זו הצעה לבדיקה. היא אינה מראה שרשות שינתה את הדיווח בכוונה.</li></ul></div>
      </div>
      {b.price.length > 0 && <Section title="רשויות שכדאי לבדוק" sub={`״${metricName(pair[0])}״ השתפר, ו״${metricName(pair[1])}״ נחלש. בכל תא, משמאל לימין: ${base} ואז ${LATEST}.`}><Table key={`${s}${base}${i}`} rows={b.price} cols={cols} caption="רשויות לבדיקה" name="foi-balance-list" /></Section>}
    </>
  );
}

function One({ base, q, set }: { base: number; q: Q; set: Set }) {
  const db = useDb(), b = db.byId.get(q.id) ?? db.byId.get('ministry-of-health')!, P = useMemo(() => peers(db, b.id), [db, b]), rows = useMemo(() => bodyCard(db, b, P.ids, base), [db, b, P, base]), told = rows.filter((r) => r.z), lead = (m: Metric, d: number) => (m.dir && Math.abs(d) > 1e-9 ? (d * m.dir > 0 ? <span className="small up" style={{ display: 'block' }}>השתפר</span> : <span className="small down" style={{ display: 'block' }}>נחלש</span>) : null);
  const cols: Col<BodyRow>[] = [
    { key: 'm', head: 'מדד', th: true, csv: (r) => r.m.name, cell: (r) => <>{r.m.name}<span className="small muted" style={{ display: 'block', fontWeight: 400 }}>{LEVELS.find((l) => l.k === r.m.level)!.axis === 'tool' ? 'הכלי' : 'היעד'}</span></> },
    { key: 'a', head: 'קו בסיס', num: true, csv: (r) => r.a?.v, cell: (r) => (r.a ? <>{fmt(r.a.v, r.m.unit)}{r.from !== base && <span className="small muted" style={{ display: 'block' }}>מ־{r.from}</span>}</> : <span className="miss">אין נתון</span>) }, { key: 'z', head: String(LATEST), num: true, csv: (r) => r.z?.v, cell: (r) => (r.z ? <b>{fmt(r.z.v, r.m.unit)}</b> : <span className="miss">אין נתון</span>) },
    { key: 'd', head: 'שינוי', num: true, csv: (r) => (r.a && r.z ? delta(r.z.v, r.a.v, r.m.unit)?.text : ''), cell: (r) => (r.a && r.z ? <>{delta(r.z.v, r.a.v, r.m.unit)?.text ?? '—'}{lead(r.m, r.z.v - r.a.v)}</> : '—') }, { key: 'p', head: 'חציון להשוואה', num: true, csv: (r) => r.peers, cell: (r) => fmt(r.peers, r.m.unit) },
    { key: 'n', head: 'בסיס החישוב', csv: (r) => (r.z && r.m.unit !== 'count' ? r.z.d : ''), cell: (r) => (r.z && r.m.unit !== 'count' && r.m.id !== 'ontime' ? `${int(r.z.d)} בקשות` : r.z && r.m.id === 'ontime' ? `${int(r.z.d)} דוחות` : '—') }, { key: 'c', head: 'מדד מאזן', csv: (r) => metricName(r.m.counter), cell: (r) => metricName(r.m.counter) }];
  return (
    <>
      <div style={{ maxWidth: 460, marginBottom: 18 }}><BodyPicker label="בחירת רשות" onPick={(x) => set({ id: x.id }, true)} /></div>
      <div className="row between"><h2>{b.name}</h2><div className="row acts"><button type="button" className="btn mini" onClick={() => print()}>הדפסה</button><Link className="btn mini" to={`/authority/${b.id}`}>העמוד המלא של הרשות</Link></div></div>
      <p className="muted" style={{ margin: '6px 0 14px' }}>ההשוואה היא ל{P.label.startsWith('20') ? `־${P.label}` : P.label.replace(/^ה/, '')}. יש נתונים ל־{told.length} מתוך {rows.length} מדדים ב־{LATEST}.</p>
      <Table key={`${b.id}${base}`} rows={rows} cols={cols} caption={`כרטיס מדידה: ${b.name}`} name={`foi-card-${b.id}`} height="900px" />
      <p className="note" style={{ marginTop: 16 }}>ברשות עם מעט בקשות, בקשה אחת משנה מאוד את האחוזים. לכן כתוב ליד כל מדד על כמה בקשות הוא מבוסס. ההבדל מהחציון יכול לנבוע מסוג הבקשות, ולא רק מהטיפול בהן.</p>
    </>
  );
}

function Claims({ rows, s, base }: { rows: Row[]; s: Sector; base: number }) {
  const db = useDb(), rep = rows.find((r) => r.m.id === 'report')!, t = rows.find((r) => r.m.id === 't30')!, T = METRICS.find((m) => m.id === 't30')!, from = Math.max(base, 2018), pt = (k: Sector, y: number) => point(db, T, k, y)?.v ?? null, g = [pt('gov', from), pt('gov', LATEST)], l = [pt('local', from), pt('local', LATEST)], ys = db.years.filter((y) => y >= 2018);
  const cards: [string, string, string, string][] = [
    ['הפעולה בוצעה', 'נתוני ביצוע', `ב־${LATEST} דיווחו ${fmt(rep.z?.v, 'pct')} מהרשויות (${SECTOR[s]}), לעומת ${fmt(rep.a?.v, 'pct')} ב־${rep.from}.`, 'אפשר לומר'],
    ['המצב השתנה', 'מדד עקבי וקו בסיס', `מענה בתוך 30 יום היה ${fmt(t.a?.v, 'pct')} ב־${t.from}, ו־${fmt(t.z?.v, 'pct')} ב־${LATEST}.`, 'אפשר לומר, בלי ״בזכות״ או ״בגלל״'],
    ['הפעולה גרמה לשינוי', 'מה היה קורה בלעדיה', 'הנתונים הפומביים הם שנתיים, והחוק חל על כולם מאותו יום. אין קבוצה שהחוק לא חל עליה, ואין מדידה מלפניו.', 'אי אפשר לומר'] ];
  return (
    <>
      <div className="grid g3">{cards.map(([h, need, say, ok], i) => <div className="card insight" key={h}><p className="kicker">טענה {i + 1}</p><h3>{h}</h3><p>{say}</p><dl className="small"><dt>מה צריך</dt><dd>{need}</dd></dl><p><span className={`tag ${i === 2 ? 'bad' : 'ok'}`}>{ok}</span></p></div>)}</div>
      <Section title="איך אפשר לבדוק השפעה של צעד חדש?" sub="דוגמה: היחידה הממשלתית מבררת תלונות על משרדי הממשלה, ולא על רשויות מקומיות. לכן הרשויות המקומיות יכולות לשמש קו השוואה לצעד שנעשה רק בממשלה.">
        <div className="grid g2">
          <Lines title="מענה בתוך 30 יום: ממשלה מול רשויות מקומיות" file="foi-measure-compare" unit="pct" years={ys} lines={[{ name: 'ממשלה', data: ys.map((y) => pt('gov', y)), est: ys.map((y) => !!point(db, T, 'gov', y)?.est) }, { name: 'רשויות מקומיות', data: ys.map((y) => pt('local', y)), est: ys.map((y) => !!point(db, T, 'local', y)?.est) }]} height={270} note="עיגול ריק: חושב מאחוזים שפורסמו." />
          <div className="card"><h3>מה ההשוואה מראה, ומה לא?</h3><ul className="facts" style={{ marginTop: 12 }}>
            {g[0] != null && g[1] != null && l[0] != null && l[1] != null && <li>מאז {from} השיעור השתנה ב־{delta(g[1], g[0], 'pct')!.text} בממשלה, וב־{delta(l[1], l[0], 'pct')!.text} ברשויות המקומיות. ההפרש בין השינויים: {delta(g[1] - g[0], l[1] - l[0], 'pct')!.text}.</li>}
            <li>ההפרש <b>אינו</b> אומדן של השפעה. לא נבחר כאן צעד מסוים, ושתי הקבוצות מקבלות בקשות שונות.</li><li>כדי שהוא יהיה אומדן, צריך לבחור מראש צעד עם תאריך, להראות שהקבוצות זזו יחד לפניו, ולבדוק אירועים אחרים כמו הקורונה והמלחמה.</li><li>הדרך הפשוטה ביותר: להפעיל צעד חדש בשלבים, ולהשוות בין משרדים שכבר התחילו לבין משרדים שעוד לא.</li></ul></div>
        </div>
      </Section>
      <Section title="מה עוד יש למדוד" sub="אלה הנתונים שחסרים כדי לענות אם החוק משיג את מטרתו. לא השלמנו אותם בהערכה."><Table rows={MISSING} caption="נתונים חסרים" name="foi-to-measure" height="900px" cols={[{ key: 'w', head: 'הנתון', th: true, csv: (r) => r.what, cell: (r) => r.what }, { key: 'l', head: 'רמה', csv: (r) => r.level, cell: (r) => r.level }, { key: 'y', head: 'למה הוא חשוב', csv: (r) => r.why, cell: (r) => r.why }, { key: 'h', head: 'איך אפשר לאסוף אותו', csv: (r) => r.how, cell: (r) => r.how }]} /></Section>
    </>
  );
}
