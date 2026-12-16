import { useMemo, useState } from 'react';
import { BarCard } from '../components/Chart';
import { Facets, HOW, hlRegex, SearchBox, useFacets, useSearch, type FacetDef } from '../components/search';
import { BodyLink, Ext, Loading, Marked, PageHead, Section, Seg, ShareButton, Stat, usePageTitle, useQuery } from '../components/ui';
import { FILE_URL, groundLabel, useDb, useFile } from '../lib/data';
import { saveCsv } from '../lib/exporting';
import { dateHe, fmt, int } from '../lib/format';
import type { Cases, LibItem, Pair, Petition, Verdict } from '../lib/types';

type View = 'petitions' | 'verdicts' | 'library';
interface Item { i: number; y: string; d: string | null; bodies: Pair[]; org?: string | null; text: string; n?: string | null; p?: Petition; v?: Verdict; l?: LibItem }
const RES: Record<string, [string, string]> = { a: ['התקבלה', 'ok'], d: ['נדחתה', 'bad'], p: ['התקבלה חלקית', 'warn'] };
const COURT: Record<string, string> = { '1': 'בית הדין הארצי לעבודה', '2': 'בית משפט מחוזי', '3': 'בית המשפט העליון', '4': 'בית משפט שלום' };
const NOTE: Record<View, string> = {
  petitions: 'הרשימות שפרסמה היחידה לשנים 2021, 2022, 2024 ו־2025. ל־2023 לא פורסמה רשימה. כשהעותר הוא אדם פרטי, שמו ומספר ההליך לא מוצגים.',
  verdicts: 'כל פסקי הדין בשנים 2021 ו־2025, לפי רשימות היחידה. רוב העתירות מסתיימות בלי הכרעה, אחרי שהמידע נמסר.',
  library: 'פסקי דין שהיחידה בחרה ופרסמה במאגר הפסיקה, עם תקציר שכתבה ועם הקובץ המלא.' };
const items = (c: Cases, v: View): Item[] => v === 'petitions' ? c.petitions.map((p, i) => ({ i, y: String(p.y), d: p.d, bodies: p.b, org: p.o, text: p.i ?? '', n: p.n, p })) : v === 'verdicts' ? c.verdicts.map((x, i) => ({ i, y: String(x.y), d: x.d, bodies: x.b, org: x.o, text: x.i ?? '', n: x.n, v: x })) : c.library.map((l, i) => ({ i, y: l.d?.slice(0, 4) ?? 'ללא תאריך', d: l.d, bodies: l.b ? [l.b] : [], org: l.o, text: l.i ?? '', n: l.n, l }));

export default function Court() {
  usePageTitle('עתירות ופסקי דין');
  const { data, error, retry } = useFile('cases');
  return (
    <div className="wrap page">
      <PageHead kicker="תלונות ובתי משפט" title="מה קורה כשפונים לבית המשפט?">מי שלא קיבל מידע יכול לעתור לבית המשפט המחוזי. כאן אפשר לחפש בעתירות, בתוצאות ובפסקי הדין שהיחידה פרסמה.</PageHead>
      {data ? <Inner data={data} /> : <Loading what="העתירות" error={error} retry={retry} />}
    </div>
  );
}

function Inner({ data }: { data: Cases }) {
  const db = useDb(), [q, set] = useQuery({ v: 'petitions', q: '', b: '', y: '', w: '', g: '', c: '', r: '', o: '', l: '' }), view = (q.v in NOTE ? q.v : 'petitions') as View, [n, setN] = useState(25);
  const list = useMemo(() => items(data, view), [data, view]), name = (b: Pair) => (b[0] && (db.byId.get(b[0])?.short ?? db.byId.get(b[0])?.name)) || b[1];
  const docs = useMemo(() => list.map((x) => ({ id: String(x.i), title: [x.n, ...x.bodies.map(name)].filter(Boolean).join(' '), kw: x.org ? [x.org] : [] })), [list]), texts = useMemo(() => Object.fromEntries(list.map((x) => [String(x.i), [x.text, x.org].filter(Boolean).join('. ')])), [list]); // eslint-disable-line
  const S = useSearch(view, docs, texts), found = useMemo(() => (S && q.q.trim() ? S.words(q.q) : null), [S, q.q]), re = found ? hlRegex(found.hl) : null;
  const pool = useMemo(() => (found ? found.list.map((i) => list[i]) : q.q.trim() && !S ? [] : [...list].sort((a, b) => (b.d ?? '').localeCompare(a.d ?? ''))), [found, list, S, q.q]);
  const defs = useMemo((): FacetDef<Item>[] => [
    { key: 'y', title: 'שנה', of: (x) => [x.y], sort: 'desc' }, { key: 'b', title: 'הרשות', of: (x) => x.bodies.map((b) => b[0] ?? b[1]), label: (v) => db.byId.get(v)?.short ?? db.byId.get(v)?.name ?? v },
    ...(view === 'petitions' ? [{ key: 'g', title: 'עילת העתירה', of: (x: Item) => [x.p!.g] }, { key: 'w', title: 'סוג העותר', of: (x: Item) => [x.p!.w] }] : []), ...(view === 'verdicts' ? [{ key: 'r', title: 'תוצאה', of: (x: Item) => (x.v!.r ? [x.v!.r] : []), label: (v: string) => RES[v][0] }] : []),
    ...(view === 'library' ? [{ key: 'l', title: 'סעיף בחוק', of: (x: Item) => x.l!.l.filter((s) => db.grounds[s]), label: (v: string) => groundLabel(v, db) }, { key: 'c', title: 'ערכאה', of: (x: Item) => x.l!.c.map((c) => COURT[c] ?? c) }] : [{ key: 'c', title: 'בית המשפט', of: (x: Item) => [(x.p ?? x.v)!.c].filter(Boolean) }]),
    { key: 'o', title: 'ארגון עותר', of: (x) => (x.org ? [x.org] : []) }], [view, db]);
  const chosen = { y: q.y, b: q.b, w: q.w, g: q.g, c: q.c, r: q.r, o: q.o, l: q.l } as Record<string, string>, { rows, lists } = useFacets(pool, defs, chosen);
  const pick = (k: string, v: string) => { setN(25); set(k ? { [k]: v } : { y: '', b: '', w: '', g: '', c: '', r: '', o: '', l: '' }); };
  const P = data.petitions, V = data.verdicts, V25 = V.filter((x) => x.y === 2025), won = V25.filter((x) => x.r === 'a' || x.r === 'p').length;
  const top = (a: Item[], f: (x: Item) => string[]) => { const m = new Map<string, number>(); a.forEach((x) => f(x).forEach((k) => m.set(k, (m.get(k) ?? 0) + 1))); return [...m].sort((x, y) => y[1] - x[1]); };
  return (
    <>
      <div className="grid g4" style={{ marginTop: 20 }}>
        <div className="card"><Stat v={int(P.filter((p) => p.y === 2025).length)} label="עתירות ברשימת 2025" sub={`לעומת ${int(P.filter((p) => p.y === 2024).length)} ברשימת 2024`} /></div>
        <div className="card"><Stat v={fmt(P.filter((p) => p.y >= 2024 && p.g === 'אי מתן מענה').length / P.filter((p) => p.y >= 2024 && p.g !== 'לא צוין').length, 'pct')} label="הוגשו כי לא התקבלה תשובה" sub="מהעתירות של 2024–2025 שצוינה בהן עילה" /></div>
        <div className="card"><Stat v={fmt(won / V25.filter((x) => x.r).length, 'pct')} label="מהעתירות שהסתיימו ב־2025 סומנו כהתקבלו" sub="במלואן או בחלקן, לפי סימון היחידה. כולל עתירות שנמחקו אחרי שהמידע נמסר" /></div>
        <div className="card"><Stat v={fmt(V25.reduce((s, x) => s + (x.xa ?? 0), 0), 'ils')} label="הוצאות לטובת העותרים ב־2025" sub={`ב־${int(V25.filter((x) => x.xa).length)} תיקים, נגד כל סוגי הרשויות`} /></div>
      </div>
      <Section title="חיפוש ברשומות">
        <div className="row between" style={{ marginBottom: 14 }}><Seg label="מה מחפשים" value={view} onChange={(v) => { setN(25); set({ v, b: q.b, y: '', w: '', g: '', c: '', r: '', o: '', l: '' }); }} options={[['petitions', `עתירות (${int(P.length)})`], ['verdicts', `תוצאות (${int(V.length)})`], ['library', `מאגר הפסיקה (${int(data.library.length)})`]]} /><ShareButton /></div>
        <SearchBox value={q.q} onSearch={(t) => { setN(25); set({ q: t }); }} label="חיפוש בעתירות ובפסקי דין" placeholder="נושא, ארגון, רשות או מספר הליך" examples={view === 'library' ? ['פרוטוקולים', 'סוד מסחרי', 'הקצאת משאבים', 'יומן פגישות'] : ['מצלמות', 'יומן פגישות', 'ארנונה', 'התנועה לחופש המידע']} />
        <p className="small muted" style={{ marginTop: 10 }}>{NOTE[view]}</p>
        <div className="grid side" style={{ marginTop: 16 }}>
          <Facets lists={lists} chosen={chosen} set={pick} />
          <div style={{ minWidth: 0 }}>
            <div className="row between" style={{ marginBottom: 10 }}><p role="status"><b>{int(rows.length)}</b> רשומות{found && HOW[found.how] ? <span className="muted"> · {HOW[found.how]}</span> : null}</p><button type="button" className="btn mini" disabled={!rows.length} onClick={() => saveCsv([['תאריך', 'הליך', 'רשויות', 'ארגון', 'תוכן', 'תוצאה', 'הוצאות לעותר'], ...rows.map((x) => [x.d, x.n, x.bodies.map((b) => b[1]).join(' | '), x.org, x.text, x.v?.r ? RES[x.v.r][0] : null, x.v?.xa])], `court-${view}`)}>הורדת התוצאות</button></div>
            {q.q.trim() && !S ? <Loading what="החיפוש" /> : <ul className="res">{rows.slice(0, n).map((x) => <li key={x.i} className="hit"><Hit x={x} re={re} /></li>)}</ul>}
            {!rows.length && S && <p className="empty">לא נמצאו רשומות. אפשר לנסות מילה אחרת או להסיר סינון.</p>}
            {rows.length > n && <div className="more"><button type="button" className="btn" onClick={() => setN(n + 50)}>להציג עוד</button></div>}
          </div>
        </div>
      </Section>
      <Section title="מי עותר, ונגד מי?" sub="לפי הרשומות שנבחרו למעלה.">
        <div className="grid g2">
          <BarCard title="הרשויות" file={`court-bodies-${view}`} unit="count" rows={top(rows, (x) => x.bodies.map((b) => b[0] ?? b[1])).slice(0, 12).map(([k, v]) => ({ key: k, label: db.byId.get(k)?.short ?? db.byId.get(k)?.name ?? k, v, to: db.byId.has(k) ? `/authority/${k}` : undefined }))} />
          <BarCard title="הארגונים העותרים" sub="עמותות, חברות וגופים. עותרים פרטיים לא מוצגים." file={`court-orgs-${view}`} unit="count" rows={top(rows, (x) => (x.org ? [x.org] : [])).slice(0, 12).map(([k, v]) => ({ key: k, label: k, v, color: 'c3', onClick: () => pick('o', k) }))} />
        </div>
      </Section>
    </>
  );
}

function Hit({ x, re }: { x: Item; re: RegExp | null }) {
  const [open, set] = useState(false), long = x.text.length > 420, t = long && !open ? cut(x.text, re) : x.text;
  return (
    <>
      <h3>{x.bodies.length ? x.bodies.slice(0, 4).map((b, i) => <span key={i}>{i > 0 && ', '}<BodyLink b={b} /></span>) : 'הרשות לא צוינה'}{x.bodies.length > 4 && ` ועוד ${x.bodies.length - 4}`}</h3>
      {x.text ? <p><Marked text={t} re={re} /> {long && <button type="button" className="cellb" onClick={() => set(!open)}>{open ? 'פחות' : 'להמשך'}</button>}</p> : <p className="muted">לא צוין תוכן.</p>}
      <div className="meta">
        <span>{dateHe(x.d)}</span>{x.n && <span className="num">{x.n}</span>}{x.org && <span><Marked text={x.org} re={re} /></span>}
        {x.p && <>{!x.org && <span>{x.p.w}</span>}{x.p.g !== 'לא צוין' && <span className="tag">{x.p.g}</span>}{x.p.c && <span>{x.p.c}</span>}</>}
        {x.v && <>{x.v.r && <span className={`tag ${RES[x.v.r][1]}`}>{RES[x.v.r][0]}</span>}{!!x.v.xa && <span>הוצאות לעותר: {fmt(x.v.xa, 'ils')}</span>}{!!x.v.xf && <span>הוצאות לרשות: {fmt(x.v.xf, 'ils')}</span>}{x.v.c && <span>{x.v.c}</span>}</>}
        {x.l && <>{x.l.lt && <span className="tag">{x.l.lt.startsWith('סעי') ? x.l.lt : `סעיפים ${x.l.lt}`}</span>}{x.l.f.map(([f, ext]) => <Ext key={f} href={FILE_URL(x.l!.u, f)}>לקובץ המלא ({ext.toUpperCase()})</Ext>)}</>}
      </div>
    </>
  );
}
/** the start of a text, or the part around the first matched word */
function cut(t: string, re: RegExp | null) { const i = re ? t.search(re) : -1, a = i > 300 ? t.lastIndexOf(' ', i - 140) + 1 : 0; return `${a ? '…' : ''}${t.slice(a, a + 400).replace(/\s+\S*$/, '')}…`; }
