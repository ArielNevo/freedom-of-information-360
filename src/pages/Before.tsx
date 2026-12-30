import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BarCard } from '../components/Chart';
import { hlRegex, SearchBox, useSearch } from '../components/search';
import { BodyPicker, Ext, Loading, Marked, PageHead, Section, ShareButton, Stat, usePageTitle, useQuery } from '../components/ui';
import { inquiries, outcome, speed, tips } from '../lib/before';
import { BANDS, FILE_URL, groundName, useDb, useFile } from '../lib/data';
import { dateHe, fmt, int, plural } from '../lib/format';
import type { Body } from '../lib/types';

const EXAMPLES = ['ministry-of-health', 'israel-police', 'haifa'];
const LAW = 'החוק קובע תשובה בתוך 30 יום, ומאפשר להאריך בהודעה מנומקת עד 120 יום. תשובה אחרי 30 יום אינה בהכרח הפרה.';

export default function Before() {
  usePageTitle('לפני שמגישים בקשה');
  const db = useDb(), [q, set] = useQuery({ b: '', q: '' }), b = db.byId.get(q.b);
  return (
    <div className="wrap page">
      <PageHead kicker="לפני שמגישים בקשה" title="לפני שמגישים בקשת מידע">בוחרים את הרשות, וכותבים במילים פשוטות מה רוצים לדעת. המסך בודק אם התשובה כבר פורסמה, וכמה זמן הרשות עונה בדרך כלל. הוא מראה גם מה קרה לבקשות שהוגשו אליה, ומה אפשר לעשות אם לא עונים.</PageHead>
      <div className="card" style={{ marginTop: 20 }}>
        <div className="grid g2" style={{ alignItems: 'start' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', marginBottom: 8 }}>1. לאיזו רשות?</h2>
            {b ? <p className="row"><b style={{ fontSize: '1.1rem' }}>{b.name}</b><span className="tag">{b.group}</span><button type="button" className="btn mini" onClick={() => set({ b: '' })}>החלפת רשות</button></p>
              : <><BodyPicker label="שם הרשות" onPick={(x) => set({ b: x.id })} /><div className="chips"><span className="small muted">למשל:</span>{EXAMPLES.filter((x) => db.byId.has(x)).map((x) => <button key={x} type="button" className="chip" onClick={() => set({ b: x })}>{db.byId.get(x)!.short ?? db.byId.get(x)!.name}</button>)}</div></>}
          </div>
          <div>
            <h2 style={{ fontSize: '1.15rem', marginBottom: 8 }}>2. מה רוצים לדעת? <span className="muted small">(לא חובה)</span></h2>
            <SearchBox value={q.q} onSearch={(t) => set({ q: t })} label="על מה המידע" placeholder="למשל: זמני המתנה, תקציב, אלימות בבתי ספר" />
          </div>
        </div>
      </div>
      {b ? <Report key={b.id} b={b} term={q.q.trim()} /> : <p className="note" style={{ marginTop: 20 }}>אפשר גם לחפש בלי לבחור רשות, ב<Link to="/answers">מאגר התשובות שפורסמו</Link>.</p>}
    </div>
  );
}

function Report({ b, term }: { b: Body; term: string }) {
  const db = useDb(), s = useMemo(() => speed(db, b.id), [db, b]), o = useMemo(() => outcome(db, b.id), [db, b]), gov = b.sector === 'gov';
  const t = useMemo(() => tips(o, (g) => groundName(g, db)), [o, db]);
  const { data: comp } = useFile('complaints'), { data: cases } = useFile('cases');
  const inq = useMemo(() => (comp ? inquiries(comp.rows, b.id) : null), [comp, b]), viol = comp?.enforcement.violations.filter((v) => v.b[0] === b.id) ?? [];
  const pets = cases?.petitions.filter((p) => p.b.some((x) => x[0] === b.id)) ?? [];
  const name = b.short ?? b.name;
  return (
    <>
      <div className="row between" style={{ marginTop: 22 }}><p className="muted small">הנתונים: הדוחות השנתיים על יישום החוק, כפי שהרשות דיווחה. <Link to={`/authority/${b.id}`}>כל הנתונים של {name}</Link></p><ShareButton /></div>

      <Section title="אולי כבר ענו על זה" sub={gov ? 'גופי הממשלה מפרסמים חלק מהתשובות במאגר באתר gov.il. אם המידע שם, אין צורך לחכות לתשובה.' : undefined}>
        <Published b={b} term={term} />
      </Section>

      <Section title="כמה זמן זה לוקח בדרך כלל?" sub={LAW}>
        {s ? (
          <div className="grid g2">
            <div className="card">
              <Stat v={fmt(s.within, 'pct')} label={`מהתשובות של ${name} ניתנו בתוך 30 יום, ב־${s.y}`} sub={<>{s.est ? `מחושב מאחוזים שפורסמו, לפי ${plural(s.d, 'בקשה אחת', 'בקשות')}` : `${int(s.n)} מתוך ${int(s.d)} תשובות`}{s.group != null && <><br />{s.groupLabel}: {fmt(s.group, 'pct')}</>}</>} />
              <p style={{ marginTop: 14 }}>{s.within >= 0.8 ? 'רוב גדול של התשובות הגיע בתוך חודש.' : s.within >= 0.5 ? 'רוב התשובות הגיע בתוך חודש, אבל חלק ניכר לקח יותר.' : 'רוב התשובות לקח יותר מחודש. כדאי לתכנן לפי זה.'}{s.over60 != null && s.over60 >= 0.1 && ` ${fmt(s.over60, 'pct')} לקחו יותר מ־60 יום.`}</p>
              {s.d < 30 && <p className="small muted" style={{ marginTop: 8 }}>הוגשו מעט בקשות, ולכן האחוז פחות יציב.</p>}
              <p className="small muted" style={{ marginTop: 8 }}>הדוחות מפרסמים קבוצות של ימים, ולכן אין כאן מספר ימים ממוצע.</p>
            </div>
            {s.bands ? <BarCard title={`זמני המענה של ${name}, ${s.y}`} sub="מכלל התשובות" file={`${b.id}-before-times`} unit="pct" lab="110px" rows={BANDS.map((x, i) => ({ key: x.k, label: x.k, v: s.bands![i], color: i < 2 ? 'c1' : 'c3' }))} /> : <div />}
          </div>
        ) : <p className="card empty">{name} לא פרסמה זמני מענה. ״לא פורסם״ אינו ״עונה מהר״ וגם לא ״עונה לאט״.</p>}
      </Section>

      <Section title={`מה קרה לבקשות שהוגשו ל${name}?`} sub={o ? `ב־${o.y}, לפי ${plural(o.d, 'בקשה אחת שהרשות דיווחה עליה', 'בקשות שהרשות דיווחה עליהן')}.${o.est ? ' מחושב מאחוזים שפורסמו.' : ''}` : undefined}>
        {o ? (
          <div className="grid g2">
            <div className="card">
              <div className="grid g2"><Stat v={fmt(o.given, 'pct')} label="קיבלו מידע, במלואו או בחלקו" /><Stat v={fmt(o.refused, 'pct')} label="נדחו" /></div>
              {o.fee > 0 && <p style={{ marginTop: 12 }}>{fmt(o.fee, 'pct')} הופסקו כי האגרה לא שולמה, ו־{fmt(o.stopped, 'pct')} הופסקו מסיבות של המבקש.</p>}
              {o.d < 30 && <p className="small muted" style={{ marginTop: 8 }}>הוגשו מעט בקשות, ולכן האחוזים פחות יציבים.</p>}
            </div>
            <div className="card"><h3>מה אפשר ללמוד מזה לבקשה שלך</h3>
              {t.length ? <ul className="facts" style={{ marginTop: 10 }}>{t.map((x) => <li key={x.k}>{x.text}<br /><span className="small muted">למה: {x.why}</span></li>)}</ul>
                : <p className="muted" style={{ marginTop: 8 }}>{o.refused > 0 ? 'הרשות לא פרסמה עילות דחייה שאפשר ללמוד מהן.' : 'הרשות לא דיווחה על בקשות שנדחו.'}</p>}
              <p className="small muted" style={{ marginTop: 10 }}>אלה עצות כלליות שנכתבו לאתר לפי עילות הדחייה שהרשות דיווחה. הן אינן ייעוץ משפטי.</p>
            </div>
          </div>
        ) : <p className="card empty">{name} לא פרסמה את תוצאות הטיפול בבקשות.</p>}
      </Section>

      <Section title="ואם לא עונים, או מסרבים?">
        <div className="grid g2">
          {gov ? (
            <div className="card"><h3>תלונה ליחידה הממשלתית לחופש המידע</h3>
              <p style={{ marginTop: 8 }}>אפשר להתלונן על גוף ממשלתי שלא ענה או שסירב בלי הנמקה. היחידה מבררת את התלונה ומחליטה אם היא מוצדקת.</p>
              {inq ? (inq.n ? <ul className="facts" style={{ marginTop: 10 }}>
                <li>מ־{inq.since} הוגשו ליחידה {plural(inq.n, 'תלונה אחת', 'תלונות')} על {name}{inq.closed < inq.n ? `, ו־${int(inq.n - inq.closed)} מהן עדיין בבירור` : ''}.</li>
                {inq.decided > 0 && <li>{int(inq.justified)} מתוך {int(inq.decided)} שהוכרעו נמצאו מוצדקות, במלואן או בחלקן.</li>}
                {inq.days != null && <li>בחצי מהתלונות הבירור הסתיים בתוך {plural(Math.round(inq.days), 'יום אחד', 'ימים')} או פחות. החישוב לפי תאריך הפתיחה ותאריך ההחלטה.</li>}
                {viol.length > 0 && <li>היחידה הכריזה על {name} כמפרה חוק או הנחיה {plural(viol.length, 'פעם אחת', 'פעמים')}.</li>}
              </ul> : <p className="muted" style={{ marginTop: 8 }}>לא פורסמו תלונות על {name} מ־2021.</p>) : <Loading what="התלונות" />}
              <p style={{ marginTop: 12 }}><Link to="/complaints">איך נראות התלונות בכל הממשלה</Link></p>
            </div>
          ) : (
            <div className="card"><h3>על רשות מקומית</h3>
              <p style={{ marginTop: 8 }}>ליחידה הממשלתית לחופש המידע אין סמכות לברר תלונות על רשויות מקומיות. אפשר לפנות שוב לממונה על חופש המידע ברשות.</p>
              {inq && inq.n > 0 && <p style={{ marginTop: 8 }}>מ־{inq.since} נשלחו ליחידה בכל זאת {plural(inq.n, 'תלונה אחת', 'תלונות')} על {name}. {inq.decided ? `${plural(inq.decided, 'אחת מהן הוכרעה', 'מהן הוכרעו')}.` : 'אף אחת מהן לא הוכרעה.'}</p>}
            </div>
          )}
          <div className="card"><h3>עתירה לבית המשפט</h3>
            <p style={{ marginTop: 8 }}>מי שבקשתו נדחתה, או שלא נענתה, יכול לעתור לבית המשפט לעניינים מנהליים.</p>
            {cases ? <p style={{ marginTop: 8 }}>{pets.length ? <>ברשימות שפורסמו יש {plural(pets.length, 'עתירה אחת', 'עתירות')} נגד {name}. <Link to={`/court?b=${b.id}`}>לעתירות ולפסקי הדין</Link></> : <>אין עתירות נגד {name} ברשימות שפורסמו.</>}</p> : <Loading what="העתירות" />}
            <p className="small muted" style={{ marginTop: 8 }}>הרשימות פורסמו ל־2021, 2022, 2024 ו־2025.</p>
          </div>
        </div>
      </Section>

      <Section title="לפני ששולחים: רשימת בדיקה">
        <div className="card"><ul className="facts">
          <li>חיפשתי את המידע באתר הרשות ובמאגר התשובות.</li>
          <li>כתבתי בדיוק מה אני מבקש: נושא, תקופה, ומה ייחשב תשובה מספקת.</li>
          <li>ביקשתי נתונים או מסמכים, ולא חוות דעת או הסבר.</li>
          <li>אם המידע עלול לכלול פרטים אישיים, ביקשתי אותו בלי פרטים מזהים.</li>
          <li>בדקתי את גובה האגרה, ואם מגיע לי פטור.</li>
          <li>שמרתי את תאריך השליחה, כדי לדעת מתי עברו 30 יום.</li>
        </ul>
          <p style={{ marginTop: 14 }}><Ext className="btn" href="https://www.gov.il/he/Departments/DynamicCollectors/memunim-test">הממונים על חופש המידע ברשויות</Ext> <Ext className="btn" href="https://www.gov.il/he/pages/fees_foi">האגרות והפטורים</Ext></p>
        </div>
      </Section>
      <p className="note" style={{ marginTop: 24 }}>המסך מסכם את מה שהרשות דיווחה, ואינו מנבא מה יקרה לבקשה מסוימת. הנתונים אינם רשמיים, וכדאי לבדוק כל נתון במקור.</p>
    </>
  );
}

function Published({ b, term }: { b: Body; term: string }) {
  const db = useDb(), { data, error, retry } = useFile('answers'), { data: texts } = useFile(term ? 'answers_text' : null), name = b.short ?? b.name;
  const docs = useMemo(() => (data ? data.docs.map((d) => ({ id: d.u, title: d.t, kw: (d.p ?? []).map((p) => data.topics[p]) })) : null), [data]);
  const S = useSearch('answers', texts ? docs : null, texts), found = useMemo(() => (S && term ? S.words(term) : null), [S, term]), re = found ? hlRegex(found.hl) : null;
  if (!data) return <Loading what="מאגר התשובות" error={error} retry={retry} />;
  const mineOf = (i: number) => (data.docs[i].o ?? []).some((o) => data.offices[o]?.[0] === b.id), all = data.docs.map((_, i) => i).filter(mineOf);
  if (b.sector === 'local') return <div className="card"><p>המאגר הציבורי באתר gov.il כולל תשובות של גופי ממשלה בלבד. חלק מהרשויות המקומיות מפרסמות תשובות באתר שלהן.</p>{term && <p style={{ marginTop: 10 }}><Link to={`/answers?q=${encodeURIComponent(term)}`}>לחפש ״{term}״ בתשובות של גופי הממשלה</Link></p>}</div>;
  if (!term) return <div className="card"><p>{all.length ? <>{name} פרסמה במאגר {plural(all.length, 'פריט אחד', 'פריטים')}. כתבו למעלה מה רוצים לדעת, ונחפש ביניהם.</> : <>אין פריטים של {name} במאגר התשובות.</>}</p>{all.length > 0 && <p style={{ marginTop: 10 }}><Link to={`/answers?b=${b.id}`}>לכל הפריטים של {name}</Link></p>}</div>;
  if (!S || !found) return <Loading what="את הטקסטים בפעם הראשונה (כ־1.3 מגה־בייט)" />;
  const mine = found.list.filter(mineOf), other = found.list.length - mine.length;
  return (
    <div className="card">
      <p role="status">{mine.length ? <><b>{int(mine.length)}</b> פריטים של {name} מתאימים ל״{term}״.</> : <>לא נמצאו פריטים של {name} שמתאימים ל״{term}״.</>}{other > 0 && <> ועוד {plural(other, 'פריט אחד', 'פריטים')} של גופים אחרים.</>}</p>
      {mine.length > 0 && <ul className="res" style={{ marginTop: 10 }}>{mine.slice(0, 5).map((i) => { const d = data.docs[i]; return (
        <li key={d.u} className="hit"><h3><Marked text={d.t} re={re} /></h3>{texts?.[d.u] && <p><Marked text={S.quote(i, found.hl)} re={re} /></p>}
          <div className="meta"><span>{dateHe(d.d)}</span>{(d.f ?? []).slice(0, 1).map(([f, ext]) => <Ext key={f} className="btn mini" href={FILE_URL(d.u, f)}>פתיחת הקובץ ({ext.toUpperCase()})</Ext>)}</div></li>); })}</ul>}
      <p style={{ marginTop: 10 }}><Link to={`/answers?q=${encodeURIComponent(term)}${mine.length ? `&b=${b.id}` : ''}`}>לכל התוצאות במאגר התשובות</Link>{b.id === 'ministry-of-justice' && <> · <Link to={`/answers?in=text&q=${encodeURIComponent(term)}`}>לחפש בתוך קובצי התשובות</Link></>}</p>
      {!mine.length && <p className="small muted" style={{ marginTop: 8 }}>{db.byId.get(b.id)?.group === 'משרד ממשלתי' ? 'לא כל התשובות מתפרסמות במאגר. ' : ''}אם לא מצאתם, זה הזמן להגיש בקשה.</p>}
    </div>
  );
}
