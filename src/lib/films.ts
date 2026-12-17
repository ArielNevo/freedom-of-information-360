import films from '../films.json';

export type Film = { id: keyof typeof films; kind: string; t: string; s: string; k: string; to: [string, string][] };
/** k is the first letter of the film's lines in video/src/lines.json, the text that was narrated */
export const FILMS: Film[] = [
  { id: 'guide', k: 'g', kind: 'מדריך', t: 'איך משתמשים באתר?', s: 'חיפוש של רשות, השוואה, מפה, סייר הנתונים, תשובות שפורסמו, שיתוף והורדה.', to: [['לחיפוש רשות', '/authorities'], ['להשוואה', '/compare'], ['לסייר הנתונים', '/explore'], ['לתשובות שפורסמו', '/answers']] },
  { id: 'understand', k: 'u', kind: 'מדריך', t: 'מה אפשר להבין מהנתונים?', s: 'חמישה דברים שכדאי לדעת לפני שמסיקים מסקנות, ומה הנתונים לא אומרים.', to: [['לתובנות', '/insights'], ['לשיטה ולאיכות הנתונים', '/method'], ['לזמני המענה', '/times']] },
  { id: 'deep', k: 'd', kind: 'ניתוח מעמיק', t: 'מאחורי הממוצע', s: 'מה קורה לנתון הארצי כשמוציאים ממנו רשות אחת, ומה מסבירות 44 רשויות לאורך חמש שנים.', to: [['לבדוק לבד, עם כל רשות', '/deep'], ['לאזור המחקר', '/research'], ['למדידת האפקטיביות', '/measure']] },
  { id: 'question', k: 'a', kind: 'סרטון קצר', t: 'שאלה אחת', s: 'אימא, סבא וסטודנטית שואלים שאלה פשוטה. הסיפורים להמחשה.', to: [['מישהו כבר ביקש את זה?', '/answers'], ['לכל הרשויות', '/authorities']] },
  { id: 'person', k: 'b', kind: 'סרטון קצר', t: 'מאחורי כל מספר יש אדם', s: 'על מי ששואל, על מי שעונה, ועל מה שאפשר לראות כשמסתכלים על הכול ביחד. הדמויות להמחשה.', to: [['לתמונת המצב', '/'], ['על הפרויקט', '/about']] },
];
export const filmTime = (s: number) => { const r = Math.round(s); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; };
