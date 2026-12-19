import { Link, useNavigate } from 'react-router-dom';
import { BarCard, Lines, Shares } from '../components/Chart';
import { BodyPicker, Section, Seg, Stat, usePageTitle, useQuery } from '../components/ui';
import { BANDS, groundLabel, LATEST, OUT, SECTOR, useDb, type Db } from '../lib/data';
import { delta, fmt, int } from '../lib/format';
import { insights } from '../lib/insights';
import { value } from '../lib/metrics';
import { FILMS, filmTime } from '../lib/films';
import films from '../films.json';
import type { NatRow, Sector } from '../lib/types';

const DOORS: [string, string, string, string, string][] = [
  ['/authorities', 'authority', 'כל הרשויות', '349 עמודים', '#2459a6'], ['/compare', 'compare', 'השוואה', 'עד 10 רשויות', '#319c9b'], ['/explore', 'explore', 'סייר הנתונים', 'טבלה לפי בחירה', '#f4bf36'],
  ['/times', 'times', 'זמני מענה', 'מי עונה בזמן', '#74b4e8'], ['/refusals', 'refusals', 'סירובים', 'לפי סעיף בחוק', '#e88d54'], ['/complaints', 'complaints', 'תלונות', '2,138 תלונות', '#8c6bb1'],
  ['/court', 'court', 'בתי משפט', '2,276 עתירות', '#c4523a'], ['/answers', 'answers', 'תשובות', '15,781 פריטים', '#1c7c77'], ['/local', 'local', 'מפת יישובים', '259 רשויות', '#6f8f3a']];

const sum = (a?: number[]) => (a ? a.reduce((x, y) => x + y, 0) : 0);
const share = (a: number[] | undefined, ...i: number[]) => (a ? i.reduce((s, x) => s + a[x], 0) / sum(a) : null);
export const t30 = (r: NatRow) => (r.t ? share(r.t, 0, 1) : r.te ? r.te[0] + r.te[1] : null);
/** the totals by year: the printed reports reach further back than the data files */
export function longSeries(db: Db) { const h = db.national.history.rows.filter((r) => r.use); return { years: h.map((r) => r.y), v: h.map((r) => r.v) }; }

function facts(db: Db, sec: Sector) {
  const N = db.national[sec], now = N[N.length - 1], was = N[N.length - 2], out: { t: React.ReactNode }[] = [];
  const d = delta(now.r, was.r, 'count')!, g = [share(now.o, 0, 1)!, share(was.o, 0, 1)!], stop = [share(now.o, 3, 4)!, share(was.o, 3, 4)!], f = [t30(now)!, t30(was)!];
  const ids = db.bodies.filter((b) => b.sector === sec), top = ids.map((b) => ({ b, v: db.fact(b.id, LATEST)?.r ?? 0 })).sort((a, b) => b.v - a.v), ten = top.slice(0, 10).reduce((s, x) => s + x.v, 0);
  out.push({ t: <>מספר הבקשות {d.d > 0 ? 'עלה' : 'ירד'} ב־{fmt(Math.abs(d.d) / 100, 'pct')} לעומת {LATEST - 1}, מ־{int(was.r)} ל־{int(now.r)}.</> });
  out.push({ t: <>שיעור מסירת המידע {g[0] < g[1] ? 'ירד' : 'עלה'} מ־{fmt(g[1], 'pct')} ל־{fmt(g[0], 'pct')}. באותה תקופה חלק הבקשות שהטיפול בהן הופסק, בגלל אגרה או בגלל המבקש, {stop[0] > stop[1] ? 'עלה' : 'ירד'} מ־{fmt(stop[1], 'pct')} ל־{fmt(stop[0], 'pct')}.</> });
  out.push({ t: <>{fmt(f[0], 'pct')} מהבקשות שנענו קיבלו תשובה בתוך 30 יום, לעומת {fmt(f[1], 'pct')} שנה קודם. <Link to={`/times?s=${sec}`}>מי עונה בזמן</Link></> });
  out.push({ t: <>עשר רשויות קיבלו {fmt(ten / now.r, 'pct')} מהבקשות. הראשונה היא <Link to={`/authority/${top[0].b.id}`}>{top[0].b.short ?? top[0].b.name}</Link>, עם {int(top[0].v)} בקשות.</> });
  if (sec === 'gov') out.push({ t: <>{int(now.cj)} תלונות נמצאו מוצדקות, לעומת {int(was.cj)} שנה קודם. <Link to="/complaints">התלונות והאכיפה</Link></> });
  else { const miss = now.n - now.rep; out.push({ t: <>{miss} רשויות מקומיות לא דיווחו על מספר הבקשות ב־{LATEST}. <Link to="/local?m=report">מי הן, על המפה</Link></> }); }
  return out;
}

export default function Home() {
  usePageTitle('');
  const db = useDb(), go = useNavigate(), [q, set] = useQuery({ s: 'gov' }), sec = q.s as Sector, N = db.national[sec], gov = db.national.gov.at(-1)!, loc = db.national.local.at(-1)!;
  const found = insights(db), shown = ['stopped', 'late', 'load', 'js'].map((id) => found.find((i) => i.id === id)!);
  const long = longSeries(db), lastG = [...N].reverse().find((r) => r.g), top = db.bodies.filter((b) => b.sector === sec).map((b) => ({ b, v: db.fact(b.id, LATEST)?.r ?? null })).filter((x) => x.v != null).sort((a, b) => b.v! - a.v!).slice(0, 12);
  return (
    <>
      <div className="hero">
        <img src="./media/hero.webp" srcSet="./media/hero-sm.webp 800w, ./media/hero.webp 1600w" sizes="100vw" alt="" width="1600" height="900" fetchPriority="high" />
        <div className="wrap">
          <div>
            <p className="kicker">נתונים פומביים על חוק חופש המידע · 2012–2025</p>
            <h1>מה קורה כשמבקשים מידע מהמדינה?</h1>
            <p className="lead">כמה בקשות הוגשו לכל משרד ולכל רשות מקומית, כמה מהן נענו, כמה זמן זה לקח ומה קרה כשסירבו. ליד כל מספר אפשר לראות מאיזה מסמך הוא נלקח.</p>
            <BodyPicker big label="חיפוש רשות" placeholder="שם של משרד, רשות או יישוב" onPick={(b) => go(`/authority/${b.id}`)} extra={(t) => go(`/answers?q=${encodeURIComponent(t)}`)} />
            <div className="chips"><span className="small">למשל:</span>{[['משטרת ישראל', '/authority/israel-police'], ['משרד הבריאות', '/authority/ministry-of-health'], ['תל אביב-יפו', '/authority/tel-aviv-yafo'], ['לפני שמגישים בקשה', '/before'], ['מי עונה הכי מהר?', '/times'], ['תשובות על חינוך', '/answers?q=חינוך']].map(([t, to]) => <Link key={t} className="chip" to={to}>{t}</Link>)}</div>
          </div>
          <nav className="doors" aria-label="מה אפשר לבדוק כאן">
            <h2>מה אפשר לבדוק כאן?</h2>
            <ul>{DOORS.map(([to, img, t, s, k]) => <li key={to}><Link to={to} style={{ '--k': k } as React.CSSProperties}><img src={`./media/doors/${img}.webp`} alt="" width="320" height="200" /><span>{t}<small>{s}</small></span></Link></li>)}</ul>
          </nav>
        </div>
      </div>
      <section className="strip" aria-label={`עיקרי ${LATEST}`}><div className="wrap"><ul>
        <li><Stat v={int(gov.r + loc.r)} label={`בקשות מידע ב־${LATEST}`} sub={`${int(gov.r)} לממשלה, ${int(loc.r)} לרשויות מקומיות`} /></li>
        <li><Stat v={fmt(share(gov.o, 0, 1), 'pct')} label="מהבקשות לממשלה נענו במידע" sub={`במלואו או בחלקו. ברשויות המקומיות: ${fmt(share(loc.o, 0, 1), 'pct')}`} /></li>
        <li><Stat v={fmt(t30(gov), 'pct')} label="מהמענה הממשלתי ניתן בתוך 30 יום" sub={`ברשויות המקומיות: ${fmt(t30(loc), 'pct')}`} /></li>
        <li><Stat v={int(gov.ch)} label="תלונות שהיחידה סיימה לברר" sub={`${int(gov.cj)} מהן נמצאו מוצדקות`} /></li>
        <li><Stat v={int((gov.pe ?? 0) + (loc.pe ?? 0))} label="עתירות לבתי המשפט" sub={`${int(gov.pe)} נגד הממשלה, ${int(loc.pe)} נגד רשויות מקומיות`} /></li>
      </ul></div></section>
      <div className="wrap page">
        <div className="row between"><div><p className="kicker">תמונת מצב ארצית</p><h2>מה השתנה לאורך השנים?</h2></div><Seg label="סוג הרשויות" value={sec} onChange={(s) => set({ s })} options={[['gov', SECTOR.gov], ['local', SECTOR.local]]} /></div>
        <div className="grid g2" style={{ marginTop: 18 }}>
          {sec === 'gov'
            ? <Lines title="מספר הבקשות לגופי ממשלה" sub="לפי שנת ההגשה, 2012–2025" file="requests-gov" unit="count" years={long.years} lines={[{ name: 'בקשות', data: long.v }]} note={<>חלק מהשנים תוקנו בדוחות מאוחרים, וכאן מוצג הערך המתוקן. ב־2025 נכלל משרד התחבורה, עם 2,422 בקשות. <Link to="/method#history">כל הערכים והמקורות</Link></>} />
            : <Lines title="מספר הבקשות לרשויות המקומיות" sub="לפי שנת ההגשה, 2018–2025" file="requests-local" unit="count" years={N.map((r) => r.y)} lines={[{ name: 'בקשות', data: N.map((r) => r.r) }]} note={`מספר הרשויות שדיווחו השתנה משנה לשנה: ${N.map((r) => `${r.rep} ב־${r.y}`).filter((_, i) => i === 0 || i === N.length - 1).join(', ')}.`} />}
          <div className="card"><h3>חמש נקודות על {LATEST}</h3><ul className="facts" style={{ marginTop: 14 }}>{facts(db, sec).map((f, i) => <li key={i}>{f.t}</li>)}</ul></div>
          <Shares title="מה עלה בגורל הבקשות?" sub="חלק מכלל הבקשות שיש להן פילוח" file={`outcomes-${sec}`} labels={N.map((r) => r.y)} parts={OUT.map((o) => ({ name: o.k, color: o.c }))} rows={N.map((r) => r.o ?? null)} height={330} note={sec === 'gov' ? 'עד 2020 פורסמו לרוב אחוזים בלבד, והכמויות חושבו מהם.' : undefined} />
          <Shares title="כמה זמן לקח לקבל תשובה?" sub="חלק מהבקשות שנענו" file={`times-${sec}`} labels={N.map((r) => r.y)} parts={BANDS.map((b) => ({ name: b.k, color: b.c }))} rows={N.map((r) => r.t ?? r.te ?? null)} est={N.map((r) => !r.t)} height={330} note="שנים במילוי בהיר הן אומדן: פורסמו בהן אחוזים לכל רשות, והם שוקללו לפי מספר הבקשות." />
          <BarCard title={`לאן הוגשו הכי הרבה בקשות ב־${LATEST}?`} sub="12 הרשויות הראשונות" file={`top-${sec}`} unit="count" rows={top.map(({ b, v }) => ({ key: b.id, label: b.short ?? b.name, to: `/authority/${b.id}`, v, small: `${fmt(value(db, 'given', b.id, LATEST)?.v, 'pct')} נענו במידע`.replace('— נענו במידע', 'אין פילוח של התוצאות') }))} />
          {lastG?.g && <BarCard title={`למה דחו בקשות ב־${lastG.y}?`} sub="מספר הפעמים שצוינה כל עילה" file={`grounds-${sec}`} unit="count" lab="260px" rows={lastG.g.filter(([g]) => g !== '?').slice(0, 10).map(([g, v]) => ({ key: g, label: groundLabel(g, db), v, to: g === 'other' ? undefined : `/refusals?s=${sec}&g=${encodeURIComponent(g)}` }))} note="לפי ארבע העילות המובילות בכל רשות. בקשה אחת יכולה להידחות בכמה עילות, ולכן הסכום גדול ממספר הבקשות שנדחו." />}
        </div>
        <Section title="תובנות מהנתונים" sub={<>ממצאים שחושבו מהנתונים, עם המגבלות של כל אחד. <Link to="/insights">לכל התובנות</Link> · <Link to="/research">לכלים של אזור המחקר</Link></>}>
          <div className="grid g4">{shown.map((i) => <Link key={i.id} className="card find-card" to={`/insights?n=${encodeURIComponent(i.theme)}`}><span className="kicker">{i.theme}</span><h3>{i.title}</h3></Link>)}</div>
        </Section>
        <Section title="להכיר את האתר בדקה" sub={<>סרטונים קצרים, עם כתוביות ותמליל. <Link to="/films">לכל הסרטונים</Link></>}>
          <ul className="reel three">{FILMS.slice(0, 3).map((x) => <li key={x.id}><Link to={`/films?v=${x.id}`}><span className="pic"><img src={`./media/${x.id}.jpg?v=${films[x.id].v}`} alt="" width="640" height="360" loading="lazy" /><i>{filmTime(films[x.id].s)}</i></span><small>{x.kind}</small><b>{x.t}</b></Link></li>)}</ul>
        </Section>
        <Section title="שאלות שאפשר לענות עליהן כאן">
          <div className="chips">{[
            ['האם החוק משיג את מטרתו?', '/measure'], ['אילו משרדים השתפרו השנה?', '/explore?r=body&c=year&m=t30&s=gov&top=15'], ['איך נראה המענה לפי אשכול חברתי־כלכלי?', '/explore?r=cluster&m=given,t30,per10k&s=local'], ['מי דוחה יותר מהצפוי?', '/lab?t=outliers&m=refused'], ['מי הגדיל את מספר הבקשות?', '/research?t=change&s=gov'], ['איך נראה המענה ביהודה ושומרון?', `/local?d=${encodeURIComponent('אזור יהודה והשומרון')}&m=t30`], ['איך מכינים קובץ למחקר?', '/research?t=file'],
            ['על מה מתלוננים?', '/complaints'], ['מה פסקו בעתירות?', '/court?v=verdicts'], ['אילו רשויות מקומיות לא דיווחו?', '/local?m=report'], ['איך נוצר כל מספר?', '/method']].map(([t, to]) => <Link key={t} to={to} className="chip">{t}</Link>)}</div>
        </Section>
      </div>
    </>
  );
}
