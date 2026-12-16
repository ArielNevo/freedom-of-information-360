import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Ext, Loading, PageHead, Section, usePageTitle } from '../components/ui';
import { useDb, useFile } from '../lib/data';
import { fmt, int } from '../lib/format';

const SEV: Record<string, [string, string]> = { high: ['חשוב', 'bad'], mid: ['כדאי לדעת', 'warn'], low: ['פרט', ''], info: ['מידע', ''] };
const ANNUAL = 'https://www.gov.il/he/pages/annual_reports';

export default function Method() {
  usePageTitle('שיטה ואיכות נתונים');
  const db = useDb(), cat = useFile('catalog'), { hash } = useLocation(), H = db.national.history, groups = [...new Set(db.metrics.map((m) => m.group))], name = (id: string) => db.byId.get(id)?.name ?? id;
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash, cat.data]);
  const jump = [['rules', 'הכללים'], ['metrics', 'המדדים'], ['quality', 'בעיות בנתונים'], ['history', 'הסדרה הארצית'], ['conflicts', 'סתירות']];
  return (
    <div className="wrap page">
      <PageHead kicker="הנתונים" title="איך נוצר כל מספר?">איך הנתונים נקראו, איך כל מדד מחושב, ומה חסר או לא ודאי.</PageHead>
      <nav className="chips" aria-label="בדף הזה" style={{ marginTop: 16 }}>{jump.map(([id, t]) => <Link key={id} className="chip" to={`/method#${id}`}>{t}</Link>)}</nav>
      <Section id="rules" title="הכללים">
        <ul className="facts">
          <li><b>שום ערך לא הושלם בניחוש.</b> נתון שלא פורסם מוצג כ״לא דווח״, ״לא פורסם״ או ״לא רלוונטי״, ואף פעם לא כאפס.</li>
          <li><b>שיעור של קבוצה הוא ממוצע משוקלל:</b> סכום המונים חלקי סכום המכנים. כך רשות עם 2,000 בקשות משפיעה יותר מרשות עם 5.</li>
          <li><b>אין כאן ממוצע של ימי המתנה.</b> הדוחות מפרסמים קבוצות של ימים, ואי אפשר לחשב מהן ממוצע או חציון.</li>
          <li><b>תשובה אחרי 30 יום אינה בהכרח הפרה.</b> החוק מאפשר הארכה מנומקת.</li>
          <li><b>מספר הדחיות אינו מספר העילות.</b> בקשה אחת יכולה להידחות בכמה עילות, וגם מסירה חלקית מנומקת בעילה.</li>
          <li><b>תלונות והכרזות קיימות רק לגופי ממשלה.</b> ליחידה אין סמכות לברר תלונות על רשויות מקומיות.</li>
          <li><b>ערך מחושב מסומן.</b> כשפורסמו רק אחוזים, הכמות חושבה מהם ומסומנת בכוכבית או במילוי בהיר.</li>
          <li><b>רשויות לא אוחדו לפי דמיון בשם.</b> כל איחוד של שמות נבדק ונרשם, וגופים לא מזוהים נשארו בשם שבמקור.</li>
          <li><b>אין באתר טקסט שכתב מודל שפה.</b> התקצירים של פסקי הדין נכתבו ביחידה, והמשפטים בעמודי הרשויות נבנים מהמספרים לפי כללים קבועים.</li>
        </ul>
      </Section>
      <Section id="metrics" title="המדדים" sub={`${db.metrics.length} מדדים. השינויים מוצגים בצבע רק במדדים שיש להם כיוון ברור.`}>
        {groups.map((g) => <details key={g} className="fold" open={g === groups[0]}><summary>{g} ({db.metrics.filter((m) => m.group === g).length})</summary><dl className="grid g2" style={{ gap: 12 }}>{db.metrics.filter((m) => m.group === g).map((m) => <div key={m.id} className="card" style={{ padding: '14px 16px' }}><dt><b>{m.name}</b></dt><dd><p>{m.def}</p><p className="small"><b>חישוב:</b> {m.formula}</p><p className="small"><b>שנים:</b> {m.years}</p><p className="small muted">{m.limits}</p><p className="small"><Link to={`/explore?m=${m.id}`}>לפתוח בסייר הנתונים</Link></p></dd></div>)}</dl></details>)}
        <p className="note">מדד השקיפות לפי בחירה מוסבר <Link to="/index">בעמוד שלו</Link>. הוא אינו מדד רשמי.</p>
      </Section>
      <Section id="measure" title="מדידת אפקטיביות"><ul className="facts">
        <li>המסך <Link to="/measure">מדידת אפקטיביות</Link> מפריד בין מדידת הכלי (מה הרשויות עשו) לבין מדידת היעד (מה הציבור קיבל).</li>
        <li>יעד מופיע רק כשהחוק קובע חובה. אין באתר יעדים ממשלתיים ואין תחזיות. התרחישים מבוססים על שנים שכבר היו בכל רשות.</li>
        <li>מצב, שינוי וחוזק הנתון מוצגים בנפרד. ״השתפר״ ו״נחלש״ מתארים שינוי שנצפה, ולא את מה שגרם לו.</li>
      </ul></Section>
      <Section id="research" title="אזור המחקר, התובנות והמפה"><ul className="facts">
        <li><b>שינוי בשיעור</b> מפורק לשני חלקים: מה השתנה בתוך הרשויות, ומה השתנה רק כי רשויות אחרות קיבלו יותר בקשות. הסכום שווה בדיוק לשינוי.</li>
        <li><b>השוואה בין קבוצות</b> משתמשת במבחן מאן־ויטני. ״הבדל ברור״ מסומן רק כש־p קטן מ־0.004, כי נבדקים כמה מדדים יחד.</li>
        <li><b>תובנות</b> נבנות מכללים קבועים. המספרים, השמות ומילות הכיוון מחושבים מהנתונים.</li>
        <li><b>המפה:</b> גבולות הרשויות ביהודה ושומרון לא פורסמו ב־GovMap. לכן רוב הרשויות שם מסומנות בעיגול, וקו המתאר של האזור הוא להמחשה בלבד.</li>
        <li><b>מיקום במפה</b> הוא של הרשות שקיבלה את הבקשה. מקום המגורים של המבקשים לא פורסם.</li></ul></Section>
      <Section id="quality" title="בעיות בנתונים" sub="מה מצאנו, מה ההשפעה, ומה נעשה.">
        {cat.data ? <div className="tw" tabIndex={0} role="region" aria-label="דוח איכות הנתונים"><table><caption className="sr">דוח איכות הנתונים</caption><thead><tr><th scope="col">חשיבות</th><th scope="col">תחום</th><th scope="col">מה נמצא</th><th scope="col">ההשפעה</th><th scope="col">מה נעשה</th></tr></thead><tbody>{cat.data.quality.map((x, i) => <tr key={i}><td><span className={`tag ${SEV[x.sev][1]}`}>{SEV[x.sev][0]}</span></td><td>{x.area}</td><td style={{ minWidth: 220 }}>{x.what}</td><td style={{ minWidth: 180 }}>{x.effect}</td><td style={{ minWidth: 180 }}>{x.how}</td></tr>)}</tbody></table></div> : <Loading what="הדוח" error={cat.error} retry={cat.retry} />}
      </Section>
      <Section id="history" title="הסדרה הארצית, 2012–2025" sub="מספר הבקשות לגופי ממשלה כפי שהודפס בכל דוח. דוחות מאוחרים תיקנו חלק מהשנים.">
        <div className="tw" tabIndex={0} role="region" aria-label="כל הערכים שפורסמו"><table><caption className="sr">כל הערכים שפורסמו לסך הבקשות</caption><thead><tr><th scope="col">שנה</th><th scope="col" className="n">בקשות</th><th scope="col">המקור</th><th scope="col">מוצג בתרשים</th></tr></thead><tbody>{H.rows.map((r, i) => <tr key={i}><th scope="row">{r.y}</th><td className="n">{int(r.v)}</td><td><bdi dir="ltr">{r.doc.split('/').pop()}</bdi>{r.page ? `, עמוד ${r.page}` : r.calc === 'sum' ? ', סכום כל הרשויות' : ''}</td><td>{r.use ? <span className="tag ok">כן</span> : <span className="muted">לא</span>}</td></tr>)}</tbody></table></div>
        <p className="small muted" style={{ marginTop: 8 }}>כל הדוחות נמצאים <Ext href={ANNUAL}>בדף הדוחות השנתיים</Ext>.</p>
      </Section>
      <Section id="conflicts" title="סתירות בין קבצים" sub="מקרים שבהם אותו נתון הופיע בשני קבצים בערכים שונים.">
        <div className="tw" tabIndex={0} role="region" aria-label="סתירות"><table><caption className="sr">סתירות בין קבצים</caption><thead><tr><th scope="col">הרשות</th><th scope="col">שנה</th><th scope="col" className="n">הערך שנבחר</th><th scope="col">כל הערכים והמיקום שלהם</th></tr></thead><tbody>{db.conflicts.map((c, i) => <tr key={i}><th scope="row"><Link to={`/authority/${c.id}?y=${c.y}`}>{name(c.id)}</Link></th><td>{c.y}</td><td className="n">{fmt(c.used)}</td><td>{c.v.map(([v, s, cell], k) => <span key={k} style={{ display: 'block' }}><b>{int(v)}</b> · <bdi dir="ltr">{db.sources[s][0]}</bdi>, גיליון ״{db.sources[s][1].trim()}״, תא {cell}</span>)}</td></tr>)}</tbody></table></div>
      </Section>
    </div>
  );
}
