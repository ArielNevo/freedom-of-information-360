import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BodyPicker, Ext } from './ui';
import { CdoMark } from './CdoLogo';

const MENU: ([string, string] | [string, [string, string, string][]])[] = [
  ['/', 'תמונת מצב'],
  ['הרשויות', [['/authorities', 'כל הרשויות', 'טבלה של 349 משרדים ורשויות, ועמוד לכל אחת'], ['/compare', 'השוואה בין רשויות', 'עד 10 רשויות זו לצד זו'], ['/local', 'הרשויות המקומיות במפה', 'מפה של כל הארץ, לפי יישוב ומחוז'], ['/index', 'מדד השקיפות', 'השוואה לא רשמית, לפי מה שחשוב לך']]],
  ['ניתוח', [['/insights', 'תובנות מהנתונים', 'ממצאים עם המספרים שמאחוריהם'], ['/deep', 'מאחורי הממוצע', 'מי הזיז את הנתון הארצי, ומה נשאר בלעדיו'], ['/research', 'אזור המחקר', 'תשעה כלים: מה השתנה, קבוצה מול קבוצה, קובץ מחקר'], ['/measure', 'מדידת אפקטיביות', 'האם החוק משיג את מטרתו? הכלי מול היעד'], ['/explore', 'סייר הנתונים', 'טבלאות ותרשימים לפי בחירה, עם הורדה'], ['/times', 'זמני מענה', 'מי עונה בתוך 30 יום, ומי לא'], ['/refusals', 'סירובים', 'כמה בקשות נדחו, ולפי איזה סעיף'], ['/lab', 'מעבדת מחקר', 'בדיקות סטטיסטיות: חריגים, קשרים ומגמות']]],
  ['תלונות ובתי משפט', [['/complaints', 'תלונות ואכיפה', 'בירור תלונות, הכרזות על הפרה ודוחות התקשרויות'], ['/court', 'עתירות ופסקי דין', 'חיפוש ב־2,276 עתירות וב־1,554 רשומות של פסקי דין']]],
  ['לפני שמגישים', [['/before', 'לפני שמגישים בקשה', 'כבר ענו על זה? כמה זמן זה לוקח? מה עושים אם לא עונים?'], ['/answers', 'תשובות שפורסמו', 'חיפוש ב־15,781 פריטים שגופי הממשלה פרסמו']]],
  ['הנתונים', [['/data', 'מקורות והורדות', 'כל קובץ מקור, וקבצים נקיים להורדה'], ...(__OFFICE__ ? [['/library', 'ספריית המסמכים', 'קובצי המקור עצמם, חיפוש בתוך הדוחות ומסמכי הפרויקט'] as [string, string, string]] : []), ['/method', 'שיטה ואיכות נתונים', 'איך חושב כל מדד, ומה חסר'], ['/films', 'סרטונים', 'איך משתמשים באתר, ומה אפשר ללמוד מהנתונים'], ['/about', 'על האתר', 'מי עומד מאחורי האתר, פרטיות ונגישות']]],
];

function Drop({ name, items }: { name: string; items: [string, string, string][] }) {
  const [open, set] = useState(false), loc = useLocation(), el = useRef<HTMLDivElement>(null), on = items.some(([to]) => loc.pathname === to) || (name === 'הרשויות' && loc.pathname.startsWith('/authority/'));
  useEffect(() => set(false), [loc]);
  useEffect(() => { const f = (e: Event) => { if (!el.current?.contains(e.target as Node)) set(false); }; document.addEventListener('mousedown', f); document.addEventListener('focusin', f); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('focusin', f); }; }, []);
  return (
    <div className="drop" ref={el} onKeyDown={(e) => { if (e.key === 'Escape') { set(false); el.current?.querySelector('button')?.focus(); } }}>
      <button type="button" aria-expanded={open} className={on ? 'on' : undefined} onClick={() => set(!open)}>{name}<span aria-hidden="true">▾</span></button>
      {open && <ul>{items.map(([to, t, s]) => <li key={to}><Link to={to} aria-current={loc.pathname === to ? 'page' : undefined}>{t}<small>{s}</small></Link></li>)}</ul>}
    </div>
  );
}

export default function Layout({ children, ready }: { children: ReactNode; ready: boolean }) {
  const [menu, setMenu] = useState(false), loc = useLocation(), go = useNavigate(), find = useRef<HTMLDialogElement>(null), how = useRef<HTMLDialogElement>(null);
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
  useEffect(() => { setMenu(false); find.current?.close(); how.current?.close(); }, [loc]);
  const theme = () => { const t = dark ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('foi-theme', t); } catch { /* the choice lasts for this visit only */ } setDark(!dark); };
  const outside = (e: React.MouseEvent<HTMLDialogElement>) => { if (e.target === e.currentTarget) e.currentTarget.close(); };
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>דילוג לתוכן</a>
      <header className="top">
        <div className="wrap">
          <Link className="brand" to="/"><img src="./favicon.svg" alt="" width="38" height="38" /><span><b>חופש המידע 360</b><small>פרויקט של יחידת ה־CDO · אתר לא רשמי</small></span></Link>
          <nav className={`nav${menu ? ' open' : ''}`} aria-label="ניווט ראשי" id="nav">
            {MENU.map(([a, b]) => (typeof b === 'string' ? <NavLink key={a} to={a} end className={({ isActive }) => (isActive ? 'on' : '')}>{b}</NavLink> : <Drop key={a} name={a} items={b} />))}
          </nav>
          <div className="tools">
            <button type="button" className="how" onClick={() => how.current?.showModal()}>איך משתמשים?</button>
            <button type="button" className="ic" aria-label="חיפוש רשות" onClick={() => find.current?.showModal()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m16.500 16.500 4.500 4.500" /></svg></button>
            <button type="button" className="ic" aria-label={dark ? 'מעבר לתצוגה בהירה' : 'מעבר לתצוגה כהה'} onClick={theme}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{dark ? <><circle cx="12" cy="12" r="4.500" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M5 19l1.400-1.400M17.600 6.400 19 5" /></> : <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500Z" />}</svg></button>
            <button type="button" className="ic burger" aria-label={menu ? 'סגירת התפריט' : 'פתיחת התפריט'} aria-expanded={menu} aria-controls="nav" onClick={() => setMenu(!menu)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" aria-hidden="true"><path d={menu ? 'M5 5l14 14M19 5 5 19' : 'M4 7h16M4 12h16M4 17h16'} /></svg></button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>{children}</main>
      <footer className="site">
        <div className="wrap">
          <div>
            <div className="footlogo"><CdoMark size={46} flow={false} /><p><b>יחידת ה־CDO</b><span>משרד המשפטים</span></p></div>
            <p>מערכת ניתוח שמבוססת על מקורות פומביים. זה פיילוט, והוא אינו האתר הרשמי של היחידה הממשלתית לחופש המידע.</p>
            <p style={{ marginTop: 8 }}>הפרויקט פותח והובל על ידי יחידת ה־CDO, לפי תפיסת Human-Centered Intelligence: מנתונים לתובנות, מתובנות להחלטות, ומהחלטות להשפעה.</p>
            <p style={{ marginTop: 8 }}>האתר נבנה בסיוע מודלי שפה מתקדמים, ולכן מוצע לתקף כל נתון במידע המקורי. כל המקורות מרוכזים <Link to="/data">בעמוד המקורות</Link>.</p>
          </div>
          <div>
            <h2>באתר הרשמי</h2>
            <ul>
              <li><Ext href="https://www.gov.il/he/departments/freedom_of_information_justice">היחידה הממשלתית לחופש המידע</Ext></li>
              <li><Ext href="https://www.gov.il/he/pages/annual_reports">הדוחות השנתיים</Ext></li>
              <li><Ext href="https://www.gov.il/he/Departments/DynamicCollectors/repository-of-answers">מאגר התשובות לבקשות</Ext></li>
              <li><Ext href="https://www.gov.il/he/Departments/DynamicCollectors/memunim-test">רשימת הממונים על חופש המידע</Ext></li>
            </ul>
          </div>
          <div>
            <h2>באתר הזה</h2>
            <ul>
              <li><Link to="/method">שיטה ואיכות נתונים</Link></li>
              <li><Link to="/data">מקורות והורדת נתונים</Link></li>
              <li><Link to="/about">על האתר</Link></li>
              <li><a href="./accessibility.html">הצהרת נגישות</a></li>
              <li><Ext href="https://github.com/ArielNevo/freedom-of-information-360">הקוד הפתוח ב־GitHub</Ext></li>
            </ul>
            <p className="muted small" style={{ marginTop: 8 }}>הנתונים נאספו עד {__BUILT__.split('-').map(Number).reverse().join('.')}</p>
          </div>
        </div>
      </footer>
      <dialog ref={find} onClick={outside} aria-label="חיפוש רשות">
        <div className="in" style={{ minHeight: 380 }}><button type="button" className="btn mini x" onClick={() => find.current?.close()}>סגירה</button><h2>איזו רשות מעניינת אותך?</h2>
          {ready && <BodyPicker label="שם הרשות" onPick={(b) => go(`/authority/${b.id}`)} extra={(q) => go(`/answers?q=${encodeURIComponent(q)}`)} />}
        </div>
      </dialog>
      <dialog ref={how} onClick={outside} aria-labelledby="howt">
        <div className="in"><button type="button" className="btn mini x" onClick={() => how.current?.close()}>סגירה</button><h2 id="howt">איך משתמשים באתר?</h2>
          <ul className="facts" style={{ marginTop: 14 }}>
            <li>מתחילים מרשות אחת: מקלידים שם של משרד או של יישוב, ומקבלים עמוד עם כל השנים, <Link to="/authority/israel-police">למשל משטרת ישראל</Link>.</li>
            <li>משווים: בוחרים עד 10 רשויות ורואים אותן זו לצד זו, <Link to="/compare?ids=ministry-of-health,ministry-of-education,ministry-of-finance">למשל בריאות, חינוך ואוצר</Link>.</li>
            <li>בונים טבלה: ב<Link to="/explore">סייר הנתונים</Link> בוחרים מה יהיה בשורות, מה בעמודות ומה נמדד.</li>
            <li>מחפשים מסמך: ב<Link to="/answers">תשובות שפורסמו</Link> וב<Link to="/court">עתירות</Link> אפשר לחפש במילים חופשיות.</li>
            <li>בכל תרשים יש כפתור ״טבלה״ עם אותם מספרים, וכפתור להורדה. כתובת הדף שומרת את הבחירה, ולכן אפשר לשלוח אותה הלאה.</li>
            <li>״לא דווח״ פירושו שהרשות לא מסרה נתון. זה לא אפס.</li>
          </ul>
        </div>
      </dialog>
    </>
  );
}
