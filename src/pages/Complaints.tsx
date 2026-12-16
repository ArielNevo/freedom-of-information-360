import { useMemo } from 'react';
import { BarCard, Lines, Shares } from '../components/Chart';
import { BodyLink, Loading, PageHead, Section, Seg, Select, Stat, Table, usePageTitle, useQuery, type Col } from '../components/ui';
import { useDb, useFile } from '../lib/data';
import { dateHe, fmt, int } from '../lib/format';
import { normalize } from '../search/engine.js';
import type { Complaint, Complaints as File, Pair, Violation } from '../lib/types';

const DEC: Record<string, string> = { j: 'מוצדקת', p: 'מוצדקת חלקית', u: 'לא מוצדקת', x: 'הבירור הופסק', o: 'אחר' };
const ST: Record<number, [string, string]> = { 2: ['בזמן', 'ok'], 1: ['באיחור', 'warn'], 0: ['לא פורסם', 'bad'], 3: ['פורסם', 'ok'] };
const days = (a: string | null, b: string | null) => (a && b ? Math.round((+new Date(b) - +new Date(a)) / 864e5) : null);
const keyOf = (b: Pair) => b[0] ?? b[1];

export default function Complaints() {
  usePageTitle('תלונות ואכיפה');
  const { data, error, retry } = useFile('complaints');
  return (
    <div className="wrap page">
      <PageHead kicker="תלונות ובתי משפט" title="מה קורה כשמתלוננים?">מי שלא קיבל תשובה מגוף ממשלתי יכול להתלונן ביחידה הממשלתית לחופש המידע. היחידה מבררת, קובעת אם התלונה מוצדקת, ויכולה להכריז על הגוף כמפר חוק. אין לה סמכות לברר תלונות על רשויות מקומיות.</PageHead>
      {data ? <Body data={data} /> : <Loading what="התלונות" error={error} retry={retry} />}
    </div>
  );
}

function Body({ data }: { data: File }) {
  const db = useDb(), [q, set] = useQuery({ y: 'all', t: '', b: 'all', r: 'all', v: 'list' }), N = db.national.gov.filter((r) => r.ch != null);
  const years = [...new Set(data.rows.map((c) => c.d?.slice(0, 4)).filter(Boolean))].sort().reverse() as string[];
  const byYear = data.rows.filter((c) => q.y === 'all' || c.d?.startsWith(q.y)), names = useMemo(() => { const m = new Map<string, { b: Pair; n: number; j: number; dec: number }>(); for (const c of byYear) { const k = keyOf(c.b), x = m.get(k) ?? { b: c.b, n: 0, j: 0, dec: 0 }; x.n++; if (c.r === 'j' || c.r === 'p') x.j++; if ('jpu'.includes(c.r ?? '-')) x.dec++; m.set(k, x); } return [...m].sort((a, b) => b[1].n - a[1].n); }, [data, q.y]); // eslint-disable-line
  const w = normalize(q.t).split(/\s+/).filter(Boolean), label = (b: Pair) => (b[0] && db.byId.get(b[0])?.name) || b[1];
  const rows = byYear.filter((c) => (q.b === 'all' || keyOf(c.b) === q.b) && (q.r === 'all' || (c.r ?? '-') === q.r) && w.every((x) => normalize(`${label(c.b)} ${c.n} ${c.t ?? ''}`).includes(x)));
  const closed = byYear.map((c) => days(c.d, c.e)).filter((x): x is number => x != null && x >= 0).sort((a, b) => a - b), med = closed[Math.floor(closed.length / 2)], decided = byYear.filter((c) => 'jpu'.includes(c.r ?? '-')), just = decided.filter((c) => c.r !== 'u').length;
  const count = (f: (c: Complaint) => string | null | undefined) => { const m = new Map<string, number>(); for (const c of byYear) { const k = f(c); if (k) m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
  const E = data.enforcement, viol = E.violations.filter((v) => q.b === 'all' || keyOf(v.b) === q.b), vTop = useMemo(() => { const m = new Map<string, { b: Pair; n: number; fix: number }>(); for (const v of E.violations) { const k = keyOf(v.b), x = m.get(k) ?? { b: v.b, n: 0, fix: 0 }; x.n++; x.fix += v.fix ?? 0; m.set(k, x); } return [...m].sort((a, b) => b[1].n - a[1].n); }, [E]);
  const cols: Col<Complaint>[] = [{ key: 'n', head: 'מספר', cell: (c) => <span className="num">{c.n}</span>, csv: (c) => c.n }, { key: 'b', head: 'הרשות', th: true, sort: (c) => label(c.b), csv: (c) => label(c.b), cell: (c) => <BodyLink b={c.b} /> }, { key: 'd', head: 'התקבלה', sort: (c) => c.d, csv: (c) => c.d, cell: (c) => dateHe(c.d) }, { key: 'e', head: 'נסגרה', sort: (c) => c.e, csv: (c) => c.e, cell: (c) => (c.e ? dateHe(c.e) : <span className="miss">לא צוין</span>) }, { key: 'k', head: 'ימים', num: true, sort: (c) => days(c.d, c.e), cell: (c) => int(days(c.d, c.e)) }, { key: 't', head: 'נושא', sort: (c) => c.t, cell: (c) => c.t ?? <span className="miss">לא צוין</span> }, { key: 'w', head: 'סוג המתלונן', sort: (c) => c.w ?? null, cell: (c) => c.w ?? <span className="miss">לא צוין</span> }, { key: 'r', head: 'החלטה', sort: (c) => DEC[c.r] ?? null, cell: (c) => (DEC[c.r] ? <span className={`tag ${c.r === 'j' || c.r === 'p' ? 'warn' : ''}`}>{DEC[c.r]}</span> : <span className="miss">אין החלטה</span>) }];
  const vcols: Col<Violation>[] = [{ key: 'b', head: 'הרשות', th: true, sort: (v) => label(v.b), csv: (v) => label(v.b), cell: (v) => <BodyLink b={v.b} /> }, { key: 'i', head: 'נושא הבקשה', csv: (v) => v.i, cell: (v) => v.i ?? <span className="miss">לא צוין</span> }, { key: 'y', head: 'פורסם', num: true, sort: (v) => v.y, cell: (v) => v.y }, { key: 'dec', head: 'תאריך ההכרזה', sort: (v) => v.dec, csv: (v) => v.dec, cell: (v) => (v.dec ? dateHe(v.dec) : <span className="miss">לא צוין</span>) }, { key: 'fix', head: 'הליקוי תוקן', sort: (v) => v.fix, csv: (v) => (v.fix ? 'כן' : 'לא'), cell: (v) => <span className={`tag ${v.fix ? 'ok' : 'bad'}`}>{v.fix ? 'כן' : 'לא'}</span> }];
  type Row = { b: Pair; v: (number | null | undefined)[] };
  const pub = (head: string[], f: (i: number) => string): Col<Row>[] => [{ key: 'b', head: 'הרשות', th: true, sort: (r) => label(r.b), csv: (r) => label(r.b), cell: (r) => <BodyLink b={r.b} /> }, ...head.map((h, i): Col<Row> => ({ key: h, head: f(i), sort: (r) => r.v[i] ?? null, csv: (r) => (r.v[i] == null ? '' : ST[r.v[i]!][0]), cell: (r) => (r.v[i] == null ? <span className="miss">אין נתון</span> : <span className={`tag ${ST[r.v[i]!][1]}`}>{ST[r.v[i]!][0]}</span>) }))];
  const Q = E.contracts.q, T = ['2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025'];
  return (
    <>
      <div className="bar"><Select label="שנת קבלת התלונה" value={q.y} onChange={(y) => set({ y })}><option value="all">כל השנים, 2019–2026</option>{years.map((y) => <option key={y}>{y}</option>)}</Select><Select label="הרשות" value={q.b} onChange={(b) => set({ b })}><option value="all">כל הרשויות</option>{names.map(([k, x]) => <option key={k} value={k}>{label(x.b)} ({x.n})</option>)}</Select></div>
      <div className="grid g4">
        <div className="card"><Stat v={int(byYear.length)} label="תלונות" sub={q.y === 'all' ? 'שהתקבלו מאז 2019' : `שהתקבלו ב־${q.y}`} /></div>
        <div className="card"><Stat v={decided.length ? fmt(just / decided.length, 'pct') : '—'} label="מהתלונות שהוכרעו נמצאו מוצדקות" sub={`${int(just)} מתוך ${int(decided.length)}, כולל מוצדקות חלקית`} /></div>
        <div className="card"><Stat v={closed.length ? `${int(med)} ימים` : '—'} label="חציון משך הבירור" sub={closed.length ? `לפי ${int(closed.length)} תלונות עם תאריך סגירה` : undefined} /></div>
        <div className="card"><Stat v={int(E.violations.length)} label="הכרזות על הפרה" sub={`${int(E.violations.filter((v) => v.fix).length)} ליקויים סומנו כמתוקנים`} /></div>
      </div>
      <div className="grid g2" style={{ marginTop: 18 }}>
        <Lines title="תלונות שבירורן הסתיים, לפי הדוח השנתי" file="complaints-years" unit="count" years={N.map((r) => r.y)} lines={[{ name: 'כל התלונות', data: N.map((r) => r.ch ?? null), color: 'c1' }, { name: 'מוצדקות', data: N.map((r) => r.cj ?? null), color: 'c2' }, { name: 'לא מוצדקות', data: N.map((r) => r.cu ?? null), color: 'c3' }]} note="שנת 2020 חסרה בקבצים. הספירה כאן היא לפי מועד סיום הבירור, ולכן היא שונה מהספירה לפי מועד קבלת התלונה." />
        <BarCard title="על מי מתלוננים?" sub={q.y === 'all' ? 'כל השנים' : q.y} file="complaints-bodies" unit="count" rows={names.slice(0, 12).map(([k, x]) => ({ key: k, label: label(x.b), v: x.n, small: x.dec ? `${fmt(x.j / x.dec, 'pct')} מוצדקות` : undefined, to: x.b[0] ? `/authority/${x.b[0]}` : undefined }))} note="מספר התלונות תלוי גם במספר הבקשות. ליחס ל־100 בקשות אפשר להשתמש בסייר הנתונים." />
        <BarCard title="על מה מתלוננים?" file="complaints-topics" unit="count" rows={count((c) => c.t).map(([k, n]) => ({ key: k, label: k, v: n }))} />
        <Shares title="החלטות לפי שנת קבלת התלונה" file="complaints-decisions" labels={[...years].reverse()} parts={[{ name: DEC.j, color: 'c2' }, { name: DEC.p, color: 'c4' }, { name: DEC.u, color: 'c1' }]} rows={[...years].reverse().map((y) => ['j', 'p', 'u'].map((r) => data.rows.filter((c) => c.d?.startsWith(y) && c.r === r).length))} note="רק תלונות שהוכרעו. בשנים האחרונות חלק מהתלונות עוד בבירור." />
      </div>
      <Section title="הרשומות עצמן">
        <Seg label="סוג הרשומות" value={q.v} onChange={(v) => set({ v })} options={[['list', 'תלונות'], ['viol', 'הכרזות על הפרה'], ['contracts', 'דוחות התקשרויות'], ['annual', 'פרסום הדוח השנתי']]} />
        <div style={{ marginTop: 16 }}>
          {q.v === 'list' && <><div className="bar" style={{ marginTop: 0 }}><label className="field">חיפוש<input className="inp" value={q.t} onChange={(e) => set({ t: e.target.value })} placeholder="שם רשות, מספר או נושא" /></label><Select label="החלטה" value={q.r} onChange={(r) => set({ r })}><option value="all">כל ההחלטות</option>{Object.entries(DEC).map(([k, t]) => <option key={k} value={k}>{t}</option>)}<option value="-">אין החלטה</option></Select></div><p className="muted" role="status" style={{ marginBottom: 8 }}>{int(rows.length)} תלונות. שמות המתלוננים לא פורסמו כאן.</p><Table rows={rows} cols={cols} caption="תלונות" name="complaints" first="d" /></>}
          {q.v === 'viol' && <><div className="grid g2" style={{ marginBottom: 18 }}><BarCard title="רשויות עם הכי הרבה הכרזות" sub="2016–2026" file="violations-bodies" unit="count" rows={vTop.slice(0, 10).map(([k, x]) => ({ key: k, label: label(x.b), v: x.n, small: `${x.fix} תוקנו`, to: x.b[0] ? `/authority/${x.b[0]}` : undefined }))} /><p className="note" style={{ alignSelf: 'start' }}>היחידה מכריזה על רשות כמפרה אחרי בירור של תלונה, כשהרשות לא פעלה לפי הנחייתה. השנה היא שנת הפרסום באתר היחידה. ההכרזות תלויות גם במספר המתלוננים.</p></div><Table rows={viol} cols={vcols} caption="הכרזות על הפרה" name="violations" first="y" /></>}
          {q.v === 'contracts' && <><p className="muted" style={{ marginBottom: 10 }}>כל גוף ממשלתי צריך לפרסם בכל רבעון את ההתקשרויות שלו עם ספקים. המצב נכון ל־{dateHe(E.contracts.asof)}.</p><Table rows={E.contracts.rows.filter((r) => q.b === 'all' || keyOf(r.b) === q.b)} cols={pub(Q, (i) => `רבעון ${Q[i].slice(-1)}/${Q[i].slice(0, 4)}`)} caption="דוחות התקשרויות" name="contracts" first="b" dir={1} page={120} /></>}
          {q.v === 'annual' && <><p className="muted" style={{ marginBottom: 10 }}>פרסום הדוח השנתי של כל רשות, לפי מעקב היחידה. בשנים 2016, 2017 ו־2019 המעקב לא ציין אם הפרסום היה בזמן.</p><Table rows={E.tracking.filter((r) => q.b === 'all' || keyOf(r.b) === q.b).map((r) => ({ b: r.b, v: T.map((y) => r.v[y]) }))} cols={pub(T, (i) => T[i])} caption="פרסום הדוח השנתי" name="annual-report-publication" first="b" dir={1} page={120} /></>}
        </div>
      </Section>
    </>
  );
}
