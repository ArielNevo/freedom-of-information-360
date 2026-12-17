import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { EChartsOption } from 'echarts';
import { axisStyle, BarCard, Chart, css, esc, Lines, tip, tipRow } from '../components/Chart';
import { Cite, Loading, PageHead, Section, Seg, Select, ShareButton, Stat, usePageTitle, useQuery, YearOptions } from '../components/ui';
import { LATEST, useDb, useFile } from '../lib/data';
import { carriers, change, DEEP_METRICS, influence, inquiries, jump, MIN, moved, pace, share, spread, type DeepMetric } from '../lib/deep';
import { fmt, int } from '../lib/format';
import type { Sector } from '../lib/types';

const WHO: Record<Sector, string> = { gov: 'גופי הממשלה', local: 'הרשויות המקומיות' }, D = { m: 't30', s: 'gov', a: String(LATEST - 1), b: String(LATEST), x: '' };
const pc = (v: number) => `${(v * 100).toFixed(1)}%`, pts = (v: number) => `⁦${v > 0.0005 ? '+' : ''}${(Math.abs(v) < 0.0005 ? 0 : v * 100).toFixed(1)}⁩`, num = (v: number) => `⁦${v.toFixed(2)}⁩`;
const went = (d: number) => (Math.abs(d) < 0.005 ? 'כמעט לא השתנה' : d > 0 ? 'עלה' : 'ירד');

export default function Deep() {
  usePageTitle('מאחורי הממוצע');
  const db = useDb(), go = useNavigate(), [q, set] = useQuery(D), c = useFile('complaints');
  const s: Sector = q.s === 'local' ? 'local' : 'gov', m = (DEEP_METRICS.find((x) => x[0] === q.m)?.[0] ?? 't30') as DeepMetric, name = DEEP_METRICS.find((x) => x[0] === m)![1];
  const years = useMemo(() => db.national[s].map((r) => r.y).filter((y) => Number.isFinite(share(db, m, s, y))), [db, m, s]);
  const ok = (v: string, or: number) => (years.includes(+v) ? +v : or), b = ok(q.b, LATEST), a = ok(q.a, years.filter((y) => y < b).at(-1) ?? b), nm = (id: string) => db.byId.get(id)!.short ?? db.byId.get(id)!.name;
  const out = q.x.split(',').filter((id) => db.byId.get(id)?.sector === s), all = change(db, m, s, a, b), rest = change(db, m, s, a, b, out);
  const list = useMemo(() => influence(db, m, s, a, b), [db, m, s, a, b]), who = useMemo(() => (a === b || Math.abs(all.diff) < 0.01 ? [] : carriers(db, m, s, a, b)), [db, m, s, a, b, all.diff]);
  const top = [...list.slice(0, 10), ...list.filter((x, i) => i > 9 && out.includes(x.id))], same = who.length === out.length && who.every((x) => out.includes(x)), gone = Math.abs(rest.diff) <= Math.abs(all.diff) * 0.1;
  const flip = (id: string) => set({ x: (out.includes(id) ? out.filter((x) => x !== id) : [...out, id]).join(',') });
  const sp = { gov: useMemo(() => spread(db, 't30', 'gov'), [db]), local: useMemo(() => spread(db, 't30', 'local'), [db]) }, j = useMemo(() => jump(db), [db]), p = useMemo(() => pace(db, 'gov'), [db]), p3 = useMemo(() => [LATEST - 2, LATEST - 1, LATEST].map((y) => pace(db, 'gov', y).r), [db]);
  const st = [LATEST - 1, LATEST].map((y) => share(db, 'stopped', 'gov', y)), mv = moved(db, 'stopped', 'gov', LATEST - 1, LATEST), fire = change(db, 'stopped', 'gov', LATEST - 1, LATEST, influence(db, 'stopped', 'gov', LATEST - 1, LATEST).slice(0, 1).map((x) => x.id)), fireName = nm(influence(db, 'stopped', 'gov', LATEST - 1, LATEST)[0].id), sy = [LATEST - 4, LATEST - 3, LATEST - 2, LATEST - 1, LATEST];
  const inq = useMemo(() => (c.data ? inquiries(c.data.rows) : null), [c.data]);
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="מאחורי הממוצע">נתון ארצי אחד יכול להסתיר סיפור אחר לגמרי. כאן אפשר להוציא רשות מהחישוב ולראות מה נשאר מהשינוי, ואחר כך לקרוא חמש בדיקות נוספות. <Link to="/films?v=deep">סרטון קצר על הממצאים</Link></PageHead>

      <Section title="מי הזיז את הממוצע?" sub="בוחרים מדד ושתי שנים, ומוציאים רשויות מהחישוב.">
        <div className="bar" style={{ marginTop: 0 }}>
          <Seg label="רשויות" value={s} onChange={(v) => set({ s: v, x: '' })} options={[['gov', 'ממשלה'], ['local', 'רשויות מקומיות']]} />
          <Select label="מדד" value={m} onChange={(v) => set({ m: v, x: '' })}>{DEEP_METRICS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Select>
          <Select label="משנת" value={a} onChange={(v) => set({ a: v, x: '' })}><YearOptions years={years.filter((y) => y < b)} /></Select>
          <Select label="עד שנת" value={b} onChange={(v) => set({ b: v, x: '', ...(a >= +v ? { a: String(years.filter((y) => y < +v).at(-1) ?? a) } : {}) })}><YearOptions years={years.slice(1)} /></Select>
          <ShareButton /><Cite what={`מי הזיז את הממוצע: ${name}, ${WHO[s]}`} years={`${a}–${b}`} />
        </div>
        <div className="grid g2 kpis" aria-live="polite">
          <Stat v={`${pc(all.from)} ← ${pc(all.to)}`} label={`כל ${WHO[s]}`} sub={`${pts(all.diff)} נקודות אחוז, ${a}–${b}`} />
          <Stat v={out.length ? `${pc(rest.from)} ← ${pc(rest.to)}` : '—'} label={out.length ? `בלי ${out.length === 1 ? nm(out[0]) : `${out.length} רשויות`}` : 'עדיין לא הוצאה רשות'} sub={out.length ? `${pts(rest.diff)} נקודות אחוז` : 'בוחרים מהרשימה שלמטה'} />
        </div>
        <p className="note">{Math.abs(all.diff) < 0.01 ? <>בין {a} ל־{b} הנתון הארצי כמעט לא השתנה, ולכן אין שינוי לפרק. אפשר להוציא רשויות ולראות אם השקט מסתיר תנועות הפוכות.</>
          : out.length === 0 ? <>הנתון <b>{went(all.diff)}</b> ב־{pts(Math.abs(all.diff)).replace('+', '')} נקודות אחוז. {who.length === 1 ? 'רשות אחת יכולה להסביר חלק גדול ממנו.' : `בודקים אם ${who.length} רשויות מסבירות חלק גדול ממנו.`}</>
          : gone ? <>בלי {out.map(nm).join(', ')}, הנתון הארצי <b>כמעט לא השתנה</b>. כלומר, השינוי הארצי משקף בעיקר את מה שקרה {out.length === 1 ? 'ברשות הזו' : 'ברשויות האלה'}.</>
          : <>בלי {out.map(nm).join(', ')}, הנתון <b>{went(rest.diff)}</b>: {pts(rest.diff)} נקודות אחוז, לעומת {pts(all.diff)} בסך הכול. {Math.sign(rest.diff) === Math.sign(all.diff) ? 'חלק מהשינוי נשאר גם בלעדיהן.' : 'הכיוון התהפך.'}</>}</p>
        <div className="row" style={{ marginTop: 12 }}>{who.length > 0 && !same && <button type="button" className="btn" onClick={() => set({ x: who.join(',') })}>להוציא את מי שהזיז הכי הרבה: {who.map(nm).join(', ')}</button>}{out.length > 0 && <button type="button" className="btn ghost" onClick={() => set({ x: '' })}>להחזיר את כולן</button>}</div>
        <div className="grid g2" style={{ marginTop: 18 }}>
          <div className="card"><h3 style={{ marginTop: 0 }}>מי השפיע הכי הרבה?</h3><p className="small muted">בכמה נקודות אחוז השתנה השינוי הארצי בגלל הרשות. סימון מוציא אותה מהחישוב.</p>
            <ul className="pickout">{top.map((x) => <li key={x.id}><label><input type="checkbox" checked={out.includes(x.id)} onChange={() => flip(x.id)} /><span>{nm(x.id)}<small>{x.own ? `${pc(x.own.from)} ← ${pc(x.own.to)}, ${int(x.n)} בקשות ב־${b}` : x.n ? `אין נתון ב־${a}` : `אין נתון ב־${b}`}</small></span></label><b className="n">{pts(x.effect)}</b></li>)}</ul></div>
          <Lines title={`${name}, לאורך השנים`} sub={WHO[s]} file={`deep-${m}-${s}`} unit="pct" years={years} lines={[{ name: 'כולן', data: years.map((y) => share(db, m, s, y)) }, ...(out.length ? [{ name: 'בלי מי שסומן', data: years.map((y) => share(db, m, s, y, out)) }] : [])]} note="הנתונים של 2017–2020 פורסמו באחוזים בלבד, ולכן בשנים האלה הם הערכה לפי מספר הבקשות." />
        </div>
        <Limit>הבדיקה מראה תרומה לחישוב, ולא סיבה. רשות גדולה משפיעה יותר גם כששינתה מעט, וחלק מהשינויים יכולים לנבוע מדרך הדיווח. רשות שיש לה נתון רק באחת השנים נכללת רק בשנה הזו.</Limit>
      </Section>

      <Section title="מה חשוב יותר: השנה או הרשות?" sub={`מענה בתוך 30 יום, ${LATEST - 4}–${LATEST}`}>
        <p className="note">אצל {sp.gov.bodies} גופי ממשלה, <b>{Math.round(sp.gov.who * 100)}%</b> מכל ההבדלים במהירות הם הבדלים קבועים בין הגופים. השנה עצמה מסבירה <b>{(sp.gov.year * 100).toFixed(1)}%</b> בלבד. ברשויות המקומיות המצב דומה, עם הבדלים קבועים קטנים יותר. לכן כדאי להשוות בין רשויות, ולא רק בין שנים.</p>
        <div className="grid g2" style={{ marginTop: 16 }}>{(['gov', 'local'] as const).map((k) => <BarCard key={k} title={WHO[k]} sub={`${sp[k].bodies} רשויות`} file={`spread-${k}`} unit="pct" max={1} rows={[{ key: 'w', label: 'הבדל קבוע בין הרשויות', v: sp[k].who }, { key: 'y', label: 'השנה', v: sp[k].year }, { key: 'r', label: 'שינויים של רשות מסוימת בשנה מסוימת', v: 1 - sp[k].who - sp[k].year }]} />)}</div>
        <Limit>נכללו רשויות עם {MIN} בקשות לפחות, בארבע שנים לפחות מתוך חמש. ״הבדל קבוע״ אומר שהרשויות שונות זו מזו שנה אחר שנה. הוא לא מסביר למה.</Limit>
      </Section>

      <Section title="האם העומס מאט?" sub="מה קרה למענה בתוך 30 יום כשמספר הבקשות קפץ">
        <p className="note">ב־{j.n} מקרים מספר הבקשות עלה ביותר מ־20% בשנה אחת. המענה נעשה איטי יותר רק ב־{j.slower} מהם ({fmt(j.slower / j.n, 'pct')}), ובמקרה האמצעי הוא דווקא השתפר ב־{pts(j.median).replace('+', '')} נקודות אחוז.</p>
        <p style={{ marginTop: 12 }}><Link className="btn mini" to="/research?t=load">כל המקרים באזור המחקר</Link></p>
        <Limit>לא נמדד כמה עובדים מטפלים בבקשות, ולא כמה כל בקשה מורכבת. ייתכן שרשויות שקיבלו יותר בקשות גם הוסיפו כוח אדם.</Limit>
      </Section>

      <Section title="האם מי שעונה מהר מוסר פחות?" sub={`גופי ממשלה עם ${MIN} בקשות לפחות, ${LATEST}`}>
        <p className="note">לא. גופים מהירים מסרו בדרך כלל קצת יותר מידע. הקשר חלש ({num(p.r)}), אבל הוא חוזר שלוש שנים ברצף: {p3.map(num).join(', ')}.</p>
        <div style={{ marginTop: 16 }}><Chart title="מהירות ומסירת מידע" sub={`כל נקודה היא גוף אחד. ${p.pts.length} גופים`} file="pace" height={380} deps={[p]} table={[['גוף', 'מענה בתוך 30 יום', 'נמסר מידע', 'בקשות'], ...p.pts.map((x) => [nm(x.id), pc(x.fast), pc(x.given), x.n])]} onClick={(e) => { const id = (e.data as { id?: string })?.id; if (id) go(`/authority/${id}`); }}
          option={() => ({ grid: { left: 12, right: 22, top: 30, bottom: 30, containLabel: true }, tooltip: { trigger: 'item', ...tip(), formatter: (e: unknown) => { const d = (e as { data: { id: string; value: number[] } }).data; return `<b>${esc(db.byId.get(d.id)!.name)}</b>${tipRow('transparent', 'מענה בתוך 30 יום', pc(d.value[0]))}${tipRow('transparent', 'נמסר מידע', pc(d.value[1]))}`; } },
            xAxis: { type: 'value', min: 0, max: 1, name: 'מענה בתוך 30 יום', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${Math.round(v * 100)}%` } }, yAxis: { type: 'value', min: 0, max: 1, name: 'נמסר מידע', nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${Math.round(v * 100)}%` } },
            series: [{ type: 'scatter', itemStyle: { color: css('c1'), opacity: 0.65, borderColor: css('card'), borderWidth: 1 }, data: p.pts.map((x) => ({ id: x.id, value: [x.fast, x.given], symbolSize: Math.max(8, Math.min(34, Math.sqrt(x.n) * 0.9)) })) }] }) as unknown as EChartsOption} note="גודל הנקודה לפי מספר הבקשות." /></div>
        <Limit>מתאם ספירמן, רווח סמך של 95%: {num(p.ci[0])} עד {num(p.ci[1])}. קשר בין שני מדדים אינו אומר שהאחד גורם לשני.</Limit>
      </Section>

      <Section title="סימן שאלה: בקשות שנעצרו בלי החלטה" sub="הטיפול הופסק כי האגרה לא שולמה, או מסיבות של המבקש">
        <p className="note">בגופי הממשלה חלקן עלה מ־<b>{pc(st[0])}</b> ב־{LATEST - 1} ל־<b>{pc(st[1])}</b> ב־{LATEST}. גם בלי {fireName}, שהזיז הכי הרבה, הוא עלה מ־{pc(fire.from)} ל־{pc(fire.to)}. השינוי רחב: מתוך {mv.n} גופים עם {MIN} בקשות לפחות בשתי השנים, אצל {mv.up} השיעור עלה ביותר משתי נקודות, ורק אצל {mv.down} הוא ירד כך.</p>
        <div style={{ marginTop: 16 }}><Lines title="הופסק בלי החלטה, גופי הממשלה" file="stopped" unit="pct" height={260} years={sy} lines={[{ name: 'הופסק בלי החלטה', data: sy.map((y) => share(db, 'stopped', 'gov', y)) }, { name: 'נמסר מידע', data: sy.map((y) => share(db, 'given', 'gov', y)) }]} /></div>
        <Limit>הנתונים לא מסבירים את העלייה. היא יכולה לנבוע משינוי בדרישת האגרה, מהתנהגות של מבקשים, או מדרך הרישום. כדי לדעת צריך לשאול את הגופים.</Limit>
      </Section>

      <Section title="סיפור מעודד: בירור התלונות התקצר" sub="תלונות ליחידה הממשלתית לחופש המידע, לפי השנה שבה נפתחו">
        {!inq ? <Loading what="התלונות" error={c.error} retry={c.retry} /> : <>
          <p className="note">ב־{inq[0].y} נפתחו {inq[0].n} תלונות, והבירור נמשך {Math.round(inq[0].days)} ימים במקרה האמצעי. ב־{inq.at(-1)!.y} נפתחו {inq.at(-1)!.n}, והבירור נמשך {Math.round(inq.at(-1)!.days)} ימים.</p>
          <div className="grid g2" style={{ marginTop: 16 }}><Lines title="ימים עד סיום הבירור" sub="חציון" file="inquiry-days" unit="count" height={260} years={inq.map((x) => x.y)} lines={[{ name: 'ימים', data: inq.map((x) => x.days) }]} /><Lines title="תלונות שנפתחו" file="inquiry-count" unit="count" height={260} years={inq.map((x) => x.y)} lines={[{ name: 'תלונות', data: inq.map((x) => x.n) }]} /></div>
          <Limit>הזמן נמדד עד סיום הבירור, ולא עד שהמבקש קיבל מידע. רוב התלונות הן על היעדר מענה, ובירור כזה יכול להיות קצר מבירור של סירוב.</Limit></>}
      </Section>

      <Section title="מה לומדים מזה?"><ul className="prose learn">
        <li>לפני שמסיקים משינוי ארצי, בודקים אם רשות אחת או שתיים עומדות מאחוריו.</li>
        <li>ההבדלים בין רשויות גדולים ויציבים. כדאי לבדוק מה עושות הרשויות שמצליחות, כבר היום, באותו חוק.</li>
        <li>מהירות ומסירת מידע יכולות ללכת יחד.</li>
        <li>הנתונים מראים איפה לשאול. הם לא עונים לבדם על השאלה למה.</li></ul>
        <p className="note">כל המספרים בדף מחושבים מהדיווחים הרשמיים בכל פתיחה, בלי מודל שפה. הדף אינו רשמי. <Link to="/method">שיטת החישוב</Link> · <Link to="/insights">עוד תובנות</Link> · <Link to="/measure">מדידת האפקטיביות של החוק</Link></p></Section>
    </div>
  );
}
function Limit({ children }: { children: React.ReactNode }) { return <p className="small muted limit"><b>מה לא להסיק: </b>{children}</p>; }
