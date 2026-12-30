import { Link } from 'react-router-dom';
import { useMemo, useState, type ReactNode } from 'react';
import { BarCard } from '../components/Chart';
import { Facets, HOW, hlRegex, SearchBox, useFacets, useSearch, type FacetDef } from '../components/search';
import { BodyLink, Ext, Loading, Marked, PageHead, Section, Seg, ShareButton, usePageTitle, useQuery } from '../components/ui';
import { FILE_URL, useDb, useFile } from '../lib/data';
import { saveCsv } from '../lib/exporting';
import { dateHe, int, plural } from '../lib/format';
import type { AnswerDoc, Answers as File } from '../lib/types';
import AnswerText from './AnswerText';

const KIND: Record<string, string> = { a: 'תשובות לבקשות', r: 'דוחות התקשרויות', c: 'הסכמי התקשרות', p: 'דוחות והיתרים' };

export default function Answers() {
  usePageTitle('תשובות שפורסמו');
  const { data, error, retry } = useFile('answers'), [q, set] = useQuery({ in: '', q: '', k: 'a', b: '', y: '', p: '', s: '' });
  // the searched words stay when the place of the search changes; the filters belong to one place and go
  const where = <Seg label="איפה לחפש" value={q.in === 'text' ? 'text' : ''} onChange={(v) => set({ in: v, k: 'a', b: '', y: '', p: '', s: '' })} options={[['', 'כל הגופים: כותרות ותיאורים'], ['text', 'משרד המשפטים: בתוך התשובות']] as const} />;
  return (
    <div className="wrap page">
      <PageHead kicker="תשובות שפורסמו" title="מישהו כבר ביקש את זה?">גופי הממשלה מפרסמים תשובות לבקשות מידע במאגר אחד באתר gov.il. לפני שמגישים בקשה חדשה כדאי לחפש כאן: ייתכן שהמידע כבר נמסר.</PageHead>
      {data ? q.in === 'text' ? <AnswerText data={data} where={where} /> : <Inner data={data} where={where} /> : <Loading what="רשימת התשובות" error={error} retry={retry} />}
    </div>
  );
}

/** the first four files, and the others behind a button: one record has dozens */
function Files({ d }: { d: AnswerDoc }) {
  const [all, setAll] = useState(false), f = d.f ?? [];
  return <>{(all ? f : f.slice(0, 4)).map(([name, ext], k) => <Ext key={`${k}${name}`} className="btn mini" href={FILE_URL(d.u, name)}>{f.length > 1 ? `קובץ ${k + 1}` : 'פתיחת הקובץ'} ({ext.toUpperCase()})</Ext>)}{f.length > 4 && !all && <button type="button" className="cellb" onClick={() => setAll(true)}>ועוד {plural(f.length - 4, 'קובץ אחד', 'קבצים')}</button>}</>;
}

function Inner({ data, where }: { data: File; where: ReactNode }) {
  const db = useDb(), [q, set] = useQuery({ q: '', k: 'a', b: '', y: '', p: '' }), [n, setN] = useState(25), term = q.q.trim();
  // the full texts are large, so they load with the first search
  const { data: texts, error, retry } = useFile(term ? 'answers_text' : null);
  const office = (o: string) => data.offices[o] ?? [null, o], bodyKey = (o: string) => office(o)[0] ?? office(o)[1];
  const docs = useMemo(() => data.docs.map((d) => ({ id: d.u, title: d.t, kw: (d.p ?? []).map((p) => data.topics[p]) })), [data]);
  const S = useSearch('answers', texts ? docs : null, texts), found = useMemo(() => (S && term ? S.words(term) : null), [S, term]), re = found ? hlRegex(found.hl) : null;
  const pool = useMemo(() => (found ? found.list.map((i) => ({ d: data.docs[i], i })) : term ? [] : data.docs.map((d, i) => ({ d, i }))), [found, data, term]);
  type R = { d: AnswerDoc; i: number };
  const defs = useMemo((): FacetDef<R>[] => [{ key: 'k', title: 'סוג הפריט', of: (x) => [x.d.k], label: (v) => KIND[v] }, { key: 'y', title: 'שנת הפרסום', of: (x) => [x.d.d?.slice(0, 4) ?? 'ללא תאריך'], sort: 'desc' }, { key: 'b', title: 'הגוף המפרסם', of: (x) => [...new Set((x.d.o ?? []).map(bodyKey))], label: (v) => db.byId.get(v)?.name ?? v, max: 10 }, { key: 'p', title: 'נושא', of: (x) => (x.d.p ?? []).map((p) => data.topics[p]), max: 10 }], [data, db]); // eslint-disable-line
  const chosen = { k: q.k === 'all' ? '' : q.k, b: q.b, y: q.y, p: q.p } as Record<string, string>, { rows, lists } = useFacets(pool, defs, chosen);
  const pick = (k: string, v: string) => { setN(25); set(k ? { [k]: k === 'k' && !v ? 'all' : v } : { k: 'all', b: '', y: '', p: '' }); };
  const others = chosen.k ? lists[0].list.filter(([v]) => v !== chosen.k) : [];
  return (
    <>
      <div className="card" style={{ marginTop: 20 }}>{where}<SearchBox value={q.q} onSearch={(t) => { setN(25); set({ q: t }); }} label="חיפוש בתשובות שפורסמו" placeholder="על מה המידע? למשל: יומן השר, תאונות עבודה" examples={['יומן פגישות', 'אלימות בבתי ספר', 'זמני המתנה', 'איכות האוויר', 'נסיעות לחו״ל']} />
        <p className="small muted" style={{ marginTop: 10 }}>החיפוש מוצא גם צורות אחרות של המילה. גרשיים מחפשים צירוף מדויק, ומינוס לפני מילה מוציא אותה. החיפוש עובד על הכותרות ועל תיאור הבקשה, ולא על תוכן הקבצים המצורפים. בתשובות של משרד המשפטים אפשר לחפש <Link to={`/answers?in=text${term ? `&q=${encodeURIComponent(term)}` : ''}`}>גם בתוך הקבצים</Link>.</p></div>
      <div className="grid side" style={{ marginTop: 18 }}>
        <Facets lists={lists} chosen={chosen} set={pick} />
        <div style={{ minWidth: 0 }}>
          {term && !S ? <Loading what="את הטקסטים בפעם הראשונה (כ־1.3 מגה־בייט)" error={error} retry={retry} /> : <>
            <div className="row between" style={{ marginBottom: 10 }}><p role="status"><b>{int(rows.length)}</b> פריטים{found && HOW[found.how] ? <span className="muted"> · {HOW[found.how]}</span> : null}{others.length > 0 && rows.length < 5 && <> · <button type="button" className="cellb" onClick={() => pick('k', '')}>{int(others.reduce((s, x) => s + x[1], 0))} נוספים בסוגים אחרים</button></>}</p><div className="row"><ShareButton /><button type="button" className="btn mini" disabled={!rows.length} onClick={() => saveCsv([['כותרת', 'סוג', 'תאריך', 'גוף', 'נושאים', 'קבצים'], ...rows.map(({ d }) => [d.t, KIND[d.k], d.d, (d.o ?? []).map((o) => office(o)[1]).join(' | '), (d.p ?? []).map((p) => data.topics[p]).join(' | '), (d.f ?? []).map(([f]) => FILE_URL(d.u, f)).join(' ')])], 'answers')}>הורדת הרשימה</button></div></div>
            <ul className="res">{rows.slice(0, n).map(({ d, i }) => (
              <li key={d.u} className="hit">
                <h3><Marked text={d.t} re={re} /></h3>
                {found && texts?.[d.u] && <p><Marked text={S!.quote(i, found.hl)} re={re} /></p>}
                <div className="meta"><span>{dateHe(d.d)}</span>{(d.o ?? []).map((o) => <span key={o}><BodyLink b={office(o)} /></span>)}{d.k !== 'a' && <span className="tag">{KIND[d.k]}</span>}{(d.p ?? []).slice(0, 3).map((p) => <button key={p} type="button" className="cellb" onClick={() => pick('p', data.topics[p])}>{data.topics[p]}</button>)}</div>
                <div className="meta"><Files d={d} />{!d.f && <span>לא צורף קובץ</span>}</div>
              </li>))}</ul>
            {!rows.length && <div className="empty"><p>לא נמצאו פריטים. אפשר לנסות מילה כללית יותר או להסיר סינון.</p></div>}
            {rows.length > n && <div className="more"><button type="button" className="btn" onClick={() => setN(n + 50)}>להציג עוד</button></div>}
          </>}
        </div>
      </div>
      <Section title="מי מפרסם תשובות, ובאילו נושאים?" sub="לפי הפריטים שנבחרו למעלה. מספר הפריטים אינו מדד לאיכות: יש גופים שמפרסמים כל תשובה, ויש שמפרסמים רק חלק.">
        <div className="grid g2">
          <BarCard title="הגופים המפרסמים" file="answers-bodies" unit="count" rows={lists[2].list.slice(0, 12).map(([k, v]) => ({ key: k, label: db.byId.get(k)?.name ?? k, v, onClick: () => pick('b', k) }))} />
          <BarCard title="הנושאים" sub="כפי שסומנו באתר gov.il" file="answers-topics" unit="count" rows={lists[3].list.slice(0, 12).map(([k, v]) => ({ key: k, label: k, v, color: 'c3', onClick: () => pick('p', k) }))} />
        </div>
      </Section>
      <p className="note" style={{ marginTop: 24 }}>לא מצאת? אפשר להגיש בקשה לרשות עצמה. <Link to="/before">מה כדאי לדעת לפני שמגישים</Link> · <Ext href="https://www.gov.il/he/Departments/DynamicCollectors/memunim-test">רשימת הממונים על חופש המידע</Ext> · <Ext href="https://www.gov.il/he/pages/fees_foi">האגרות</Ext></p>
    </>
  );
}
