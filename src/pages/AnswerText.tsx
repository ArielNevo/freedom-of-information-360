import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Facets, HOW, hlRegex, SearchBox, useFacets, useSearch, type FacetDef } from '../components/search';
import { Ext, Loading, Marked, ShareButton, useQuery } from '../components/ui';
import { byAnswer, coverage, fileKey, passages, type Row } from '../lib/answertext';
import { FILE_URL, groundLabel, useDb, useFile } from '../lib/data';
import { saveCsv } from '../lib/exporting';
import { dateHe, int, plural } from '../lib/format';
import type { AnswerFile, Answers } from '../lib/types';

const nameOf = (f: AnswerFile) => (f.l ? 'מכתב התשובה' : 'צרופה');

/** the pilot: search in the words of the answers of the Ministry of Justice, not only in their titles */
export default function AnswerText({ data, where }: { data: Answers; where: React.ReactNode }) {
  const db = useDb(), [q, set] = useQuery({ in: '', q: '', y: '', s: '' }), [n, setN] = useState(20), term = q.q.trim();
  const { data: meta, error, retry } = useFile('moj'), { data: texts, error: e2, retry: r2 } = useFile(term ? 'moj_text' : null);
  const docs = useMemo(() => new Map(data.docs.map((d) => [d.u, d])), [data]);
  const read = useMemo(() => (meta ? meta.files.filter((f) => f.s === 't') : []), [meta]);
  const index = useMemo(() => read.map((f) => ({ id: fileKey(f), title: docs.get(f.u)?.t ?? '' })), [read, docs]);
  const S = useSearch('moj', texts && meta ? index : null, texts), found = useMemo(() => (S && term ? S.words(term) : null), [S, term]), re = useMemo(() => (found ? hlRegex(found.hl) : null), [found]);
  const pool = useMemo(() => byAnswer(found ? found.list.map((i) => read[i]) : term ? [] : read, docs), [found, term, read, docs]);
  const defs = useMemo((): FacetDef<Row>[] => [{ key: 's', title: 'סעיפי חוק חופש המידע שמוזכרים', of: (x) => [...new Set(x.files.flatMap((f) => f.g ?? []))], label: (v) => groundLabel(v, db), max: 8 }, { key: 'y', title: 'שנת הפרסום', of: (x) => [x.d.d?.slice(0, 4) ?? 'ללא תאריך'], sort: 'desc', max: 8 }], [db]);
  const { rows, lists } = useFacets(pool, defs, { s: q.s, y: q.y });
  const pick = (k: string, v: string) => { setN(20); set(k ? { [k]: v } : { y: '', s: '' }); };
  const link = (f: AnswerFile, page?: number) => { const x = docs.get(f.u)?.f?.[f.i]; return x ? FILE_URL(f.u, x[0]) + (page && page > 1 ? `#page=${page}` : '') : ''; };
  const quotes = (r: Row, max: number) => r.files.map((f) => ({ f, ...passages(texts?.[fileKey(f)] ?? '', re, max) }));
  const csv = () => saveCsv([['כותרת', 'תאריך', 'סעיפים שמוזכרים', 'קובץ', 'עמוד', 'ציטוט', 'קישור'], ...rows.flatMap((r) => { const base = [r.d.t, r.d.d, [...new Set(r.files.flatMap((f) => f.g ?? []))].join(' | ')], Q = quotes(r, 3).flatMap(({ f, list }) => list.map((p) => [...base, nameOf(f), p.page, p.text, link(f, p.page)])); return Q.length ? Q : [[...base, nameOf(r.files[0]), null, '', link(r.files[0])]]; })], 'moj-answers');
  const c = meta ? coverage(meta.files) : null;
  return (
    <>
      <div className="card" style={{ marginTop: 20 }}>
        {where}
        <SearchBox value={q.q} onSearch={(t) => { setN(20); set({ q: t }); }} label="חיפוש בתוך התשובות של משרד המשפטים" placeholder="מילים מתוך התשובה, למשל: ניגוד עניינים" examples={['תלונות נגד שוטרים', '"הקצאת משאבים בלתי סבירה"', 'ניגוד עניינים', 'הסדרי טיעון', 'ועדת איתור']} />
        <p className="small muted" style={{ marginTop: 10 }}>החיפוש עובר על הטקסט המלא של קובצי ה־PDF ומציג משפטים שהועתקו מהם. גרשיים מחפשים צירוף מדויק. הקישור פותח את המסמך המקורי באתר gov.il, בעמוד שבו נמצא המשפט.</p>
        {c && <p className="small muted" style={{ marginTop: 6 }}><b>מה כלול:</b> {int(c.read)} קבצים שנקראו, מתוך {int(c.all)} קבצים שצורפו לתשובות. לא כלולים {int(c.scan)} קבצים סרוקים, {int(c.other)} קבצים מסוג אחר, כגון Excel, {int(c.people)} צרופות שהן בעיקר רשימות של שמות ו־{int(c.lost)} קבצים שהקישור אליהם באתר gov.il אינו נפתח. שמות של אנשים פרטיים ופרטי קשר הוסרו מהטקסט בזיהוי אוטומטי, וייתכן שחלקם נותרו.</p>}
      </div>
      {!meta ? <Loading what="רשימת הקבצים" error={error} retry={retry} /> : (
        <div className="grid side" style={{ marginTop: 18 }}>
          <Facets lists={lists} chosen={{ s: q.s, y: q.y }} set={pick}><p className="small muted" style={{ marginBottom: 10 }}>הסעיפים זוהו אוטומטית. אזכור של סעיף אינו אומר תמיד שהבקשה נדחתה.</p></Facets>
          <div style={{ minWidth: 0 }}>
            {term && !S ? <Loading what="את תוכן התשובות בפעם הראשונה (כ־3 מגה־בייט)" error={e2} retry={r2} /> : <>
              <div className="row between" style={{ marginBottom: 10 }}>
                <p role="status"><b>{int(rows.length)}</b> תשובות{found && HOW[found.how] ? <span className="muted"> · {HOW[found.how]}</span> : null}</p>
                <div className="row"><ShareButton /><button type="button" className="btn mini" disabled={!rows.length} onClick={csv}>הורדת הרשימה</button></div>
              </div>
              <ul className="res">{rows.slice(0, n).map((r) => {
                const Q = found ? quotes(r, r.files.length > 1 ? 2 : 3).filter((x) => x.list.length) : [], total = Q.reduce((s, x) => s + x.mentions, 0), g = [...new Set(r.files.flatMap((f) => f.g ?? []))];
                return (
                  <li key={r.d.u} className="hit">
                    <h3><Marked text={r.d.t} re={re} /></h3>
                    {Q.slice(0, 3).map(({ f, list }) => <div key={f.i}>{list.map((p) => (
                      <blockquote key={`${p.page}${p.text}`} className="quote"><Marked text={p.text} re={re} /> <Ext className="small" href={link(f, p.page)}>{nameOf(f)}, עמוד {p.page}</Ext></blockquote>))}</div>)}
                    {found && !Q.length && <p className="muted">המילים נמצאות בכותרת של התשובה.</p>}
                    <div className="meta"><span>{dateHe(r.d.d)}</span>{total > 1 && <span>{int(total)} אזכורים</span>}{Q.length > 3 && <span>ועוד {plural(Q.length - 3, 'קובץ אחד', 'קבצים')} עם המילים האלה</span>}{g.slice(0, 4).map((s) => <button key={s} type="button" className="cellb" title={groundLabel(s, db)} onClick={() => pick('s', s)}>סעיף {s}</button>)}</div>
                    <div className="meta">{r.files.slice(0, 4).map((f) => <Ext key={f.i} className="btn mini" href={link(f)}>{nameOf(f)} ({f.n && f.n > 1 ? `${f.n} עמ׳, ` : ''}PDF)</Ext>)}</div>
                  </li>);
              })}</ul>
              {!rows.length && <div className="empty"><p>לא נמצאו תשובות עם המילים האלה. ייתכן שהן מופיעות בקובץ סרוק או באקסל, שאינם כלולים כאן.</p>{term && <p><Link to={`/answers?q=${encodeURIComponent(term)}`}>לחפש בכותרות של כל הגופים</Link></p>}</div>}
              {rows.length > n && <div className="more"><button type="button" className="btn" onClick={() => setN(n + 40)}>להציג עוד</button></div>}
            </>}
          </div>
        </div>)}
    </>
  );
}
