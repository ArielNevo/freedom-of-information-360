import { Link } from 'react-router-dom';
import { Ext, PageHead, Section, usePageTitle } from '../components/ui';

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
      <Section title="יחידת ה־CDO · משרד המשפטים">
        <div className="card" style={{ display: 'flex', gap: 22, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <img src="./media/cdo-logo-sm.png" alt="סמל יחידת ה־CDO" width={84} height={84} style={{ objectFit: 'contain' }} />
          <div style={{ flex: '1 1 320px' }}>
            <p>יחידת ה־CDO, ראשי תיבות של Chief Data Officer, אחראית במשרד המשפטים על תחום הנתונים והבינה המלאכותית. הנושאים המרכזיים שהיחידה מובילה הם ניהול מבוסס נתונים, מדידה, אנליטיקה מתקדמת ובינה מלאכותית. מטרתה המרכזית של יחידת ה־CDO היא לסייע בהגנה על הזכויות של אזרחי מדינת ישראל תוך שימוש בדאטה וב־AI, ובהתמקדות ביצירת אימפקט.</p>
            <p style={{ marginTop: 10 }}>הפרויקט פותח והובל על ידי יחידת ה־CDO, ברוח הגישה human-centered intelligence: מנתונים לתובנה, מתובנה להחלטה ומהחלטה להשפעה.</p>
          </div>
        </div>
      </Section>
      <Section title="קוד פתוח"><p>הקוד, הנתונים המעובדים ותהליך העיבוד פתוחים <Ext href="https://github.com/ArielNevo/freedom-of-information-360">ב־GitHub</Ext>. אפשר לבדוק, לתקן ולהציע. <Link to="/method">איך נוצר כל מספר</Link> · <Link to="/data">מקורות והורדה</Link> · <a href="./accessibility.html">הצהרת נגישות</a></p><p className="small muted" style={{ marginTop: 8 }}>האיורים בדף הבית נוצרו בעזרת בינה מלאכותית.</p></Section>
    </div>
  );
}
