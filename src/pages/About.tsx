import { Link } from 'react-router-dom';
import CdoLogo from '../components/CdoLogo';
import { Ext, PageHead, Section, usePageTitle } from '../components/ui';

const PROJECTS: [string, string, string][] = [
  ['justice-atlas-public', 'משרד המשפטים בנתונים', 'מה המשרד עושה, ממי הוא בנוי וכמה הוא מטפל בכל שנה, עם מקור ליד כל מספר.'],
  ['land-registry-decisions', 'שאלו את הטאבו', 'פסקי דין של המפקחים על המקרקעין, עררים, נהלים וחוקי מקרקעין, בחיפוש בשפה חופשית.'],
  ['government-appraiser-decisions', 'מאגר השמאי הממשלתי', 'הכרעות, מקדמים, קווים מנחים וסקרים של השמאי הממשלתי, עם חיפוש ומפה.'],
  ['judges-ombudsman-decisions', 'שאלו את הנציבות', 'החלטות, חוות דעת ודוחות שנתיים של נציבות תלונות הציבור על שופטים.'],
  ['legal-counsel-legislation', 'ייעוץ וחקיקה, מאגר פתוח', 'חיפוש אחד בחוות דעת, בהנחיות היועצת המשפטית לממשלה, בעמדות לבתי המשפט ובתזכירי חוק.'],
];

export default function About() {
  usePageTitle('על האתר');
  return (
    <div className="wrap page">
      <PageHead kicker="על האתר" title="למה האתר הזה קיים?">חוק חופש המידע נותן לכל אזרח ותושב זכות לקבל מידע מרשויות המדינה. הנתונים על יישום החוק מפורסמים מדי שנה בקבצים נפרדים. כאן הם נמצאים במקום אחד, ואפשר לשאול אותם שאלות.</PageHead>
      <p className="note warn" style={{ marginTop: 18 }}><b>זה פיילוט, לא אתר רשמי.</b> הוא אינו האתר של היחידה הממשלתית לחופש המידע. במקרה של סתירה, המקור הרשמי הוא הקובע. <Ext href="https://www.gov.il/he/departments/freedom_of_information_justice">לאתר היחידה</Ext></p>
      <Section title="איך מגישים בקשת מידע?">
        <ol className="grid g4" style={{ listStyle: 'none', padding: 0 }}>
          <li className="card"><h3>1. בודקים אם המידע כבר פורסם</h3><p>אפשר <Link to="/answers">לחפש בתשובות קודמות</Link> של גופי הממשלה.</p></li>
          <li className="card"><h3>2. פונים לממונה ברשות</h3><p>בכל רשות יש ממונה על חופש המידע. <Ext href="https://www.gov.il/he/Departments/DynamicCollectors/memunim-test">רשימת הממונים</Ext></p></li>
          <li className="card"><h3>3. משלמים אגרה</h3><p>24 ₪ לבקשה. מהשעה הרביעית של טיפול, 36 ₪ לשעה. 0.24 ₪ לדף. יש פטורים, למשל למי שמבקש מידע על עצמו. <Ext href="https://www.gov.il/he/pages/fees_foi">כל האגרות והפטורים</Ext></p></li>
          <li className="card"><h3>4. מחכים לתשובה</h3><p>30 יום, עם אפשרות להארכה. לא ענו? אפשר <Link to="/complaints">להתלונן על גוף ממשלתי</Link>, או <Link to="/court">לעתור לבית המשפט</Link>.</p></li>
        </ol>
        <p className="small muted" style={{ marginTop: 10 }}>סכומי האגרות נכונים ל־1.10.2026. אין באמור ייעוץ משפטי.</p>
      </Section>
      <Section title="פרטיות">
        <ul className="facts">
          <li>האתר לא אוסף מידע על מי שמשתמש בו. אין בו עוגיות, אין מעקב ואין הרשמה. רק הבחירה בין תצוגה בהירה לכהה נשמרת, במחשב שלך.</li>
          <li>שמות של עותרים פרטיים ושל מתלוננים לא מופיעים כאן, גם כשהופיעו בקובץ המקור. מספרי ההליכים שלהם הושמטו.</li>
          <li>בתיאורים של תשובות הוסרו פרטי קשר ושמות שזוהו. הקבצים המצורפים נמצאים באתר gov.il ולא כאן.</li>
          <li>נתקלת בפרט אישי שלא צריך להופיע? אפשר <Ext href="https://github.com/ArielNevo/freedom-of-information-360/issues">לפתוח פנייה</Ext>, בלי לכתוב בה את הפרט עצמו, והוא יוסר.</li>
        </ul>
      </Section>
      <Section title="איך נבנה הפרויקט?">
        <p>הפרויקט נבנה בסיוע מודלי שפה מתקדמים, ולכן מוצע לתקף כל נתון במידע המקורי. מודלי השפה סייעו בכתיבת הקוד, בעיבוד הקבצים ובניסוח ההסברים. באתר עצמו אין מודל שפה: המספרים מחושבים מתוך <Link to="/data">קובצי המקור</Link>, ובעמוד <Link to="/method">השיטה</Link> כתוב איך.</p>
      </Section>
      <Section title="יחידת ה־CDO · משרד המשפטים" id="cdo">
        <div className="card unit">
          <CdoLogo />
          <div>
            <p>יחידת ה־CDO מובילה את תחומי הנתונים והבינה המלאכותית במשרד המשפטים, במטרה לרתום את כוחם להגנה על זכויות אזרחי מדינת ישראל ולשיפור השירות לציבור.</p>
            <p>היחידה פועלת לקידום ניהול וקבלת החלטות מבוססי נתונים, מדידה והערכת אפקטיביות, אנליטיקה מתקדמת ויישומי בינה מלאכותית, תוך התמקדות ביצירת ערך ציבורי והשפעה ממשית ומדידה.</p>
            <p>תפיסת הפעולה מבוססת Human-Centered Intelligence: מנתונים לתובנות, מתובנות להחלטות, ומהחלטות להשפעה.</p>
          </div>
        </div>
        <h3 style={{ margin: '26px 0 4px' }}>עוד פרויקטים שמנגישים מידע לציבור</h3>
        <p className="small muted" style={{ marginBottom: 12 }}>כולם פיילוטים פתוחים של היחידה, שנבנו מפרסומים פומביים. הם אינם אתרים רשמיים.</p>
        <ul className="grid g3">{PROJECTS.map(([u, t, d]) => <li key={u} className="card proj"><h4><Ext href={`https://arielnevo.github.io/${u}/`}>{t}</Ext></h4><p>{d}</p></li>)}</ul>
        <div className="card contact">
          <div><h3>יש לך רעיון, שאלה או נתון שכדאי להנגיש?</h3><p>אפשר לפנות למנהל היחידה, ד״ר אריאל נבו.</p></div>
          <a className="btn main" href="mailto:ArielNev@justice.gov.il"><span className="ltr">ArielNev@justice.gov.il</span></a>
        </div>
        <p className="small muted" style={{ marginTop: 10 }}>בקשות מידע לפי חוק חופש המידע מגישים לממונה ברשות עצמה, ולא ליחידת ה־CDO.</p>
      </Section>
      <Section title="קוד פתוח"><p>הקוד, הנתונים המעובדים ותהליך העיבוד פתוחים <Ext href="https://github.com/ArielNevo/freedom-of-information-360">ב־GitHub</Ext>. אפשר לבדוק, לתקן ולהציע. <Link to="/method">איך נוצר כל מספר</Link> · <Link to="/data">מקורות והורדה</Link> · <a href="./accessibility.html">הצהרת נגישות</a></p><p className="small muted" style={{ marginTop: 8 }}>האיורים בדף הבית נוצרו בעזרת בינה מלאכותית.</p></Section>
    </div>
  );
}
