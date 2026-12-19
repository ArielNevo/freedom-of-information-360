import type { Db } from './data';
import { groupValue, peers, value } from './metrics';
import type { Complaint, Fact } from './types';

/** "Before you ask": what the published numbers say about one authority, for someone who is about to send a request.
 *  Every value here is a share of what the authority reported, with its count. Nothing is filled in, and no days are computed from bands. */

/** the last year in which the authority published how it handled requests (outcomes or time bands) */
export function lastYear(db: Db, id: string): number | null {
  const ys = [...(db.by.get(id)?.keys() ?? [])].filter((y) => { const f = db.fact(id, y)!; return !!(f.o || f.t || f.ts); }).sort();
  return ys.at(-1) ?? null;
}

export interface Speed { y: number; within: number; n: number; d: number; est: boolean; bands: number[] | null; group: number | null; groupLabel: string; over60: number | null }
/** how much of the answers came within 30 days, in the last year that has time bands */
export function speed(db: Db, id: string): Speed | null {
  const ys = [...(db.by.get(id)?.keys() ?? [])].filter((y) => value(db, 't30', id, y)).sort(), y = ys.at(-1);
  if (y == null) return null;
  const v = value(db, 't30', id, y)!, f = db.fact(id, y)!, p = peers(db, id), raw = f.t ?? f.ts ?? null, tot = raw ? raw.reduce<number>((s, x) => s + (x ?? 0), 0) : 0;
  return { y, within: v.v, n: Math.round(v.n), d: Math.round(v.d), est: !!v.est, bands: raw && tot ? raw.map((x) => (x ?? 0) / tot) : null, group: groupValue(db, 't30', p.ids, y).v, groupLabel: p.label, over60: value(db, 't60p', id, y)?.v ?? null };
}

export interface Outcome { y: number; r: number | null; given: number; refused: number; fee: number; stopped: number; open: number; d: number; est: boolean; grounds: [string, number][] }
/** what happened to the requests, in the last year with outcomes */
export function outcome(db: Db, id: string): Outcome | null {
  const ys = [...(db.by.get(id)?.keys() ?? [])].filter((y) => db.fact(id, y)?.o?.some((x) => x)).sort(), y = ys.at(-1);
  if (y == null) return null;
  const f = db.fact(id, y)!, o = f.o!.map((x) => x ?? 0), d = o.reduce((s, x) => s + x, 0);
  return { y, r: f.r ?? null, given: (o[0] + o[1]) / d, refused: o[2] / d, fee: o[3] / d, stopped: o[4] / d, open: o[5] / d, d, est: !!f.dv, grounds: (f.g ?? []).filter((g) => g[1]).map((g) => [g[0], g[1]!]) };
}

/** advice for a request, from the grounds on which this authority refused most. General guidance, written by the site, not legal advice */
const ADVICE: Record<string, string> = {
  '8(1)': 'בקשה רחבה עלולה להידחות בגלל העומס. כדאי לצמצם: תקופה מוגדרת, שדות מסוימים, או נתון מסכם במקום כל המסמכים.',
  '8(2)': 'מידע ישן קשה לאתר. כדאי לציין שנה, יחידה או שם מסמך, כדי שיהיה ברור איפה לחפש.',
  '8(3)': 'הרבה בקשות נדחו כי המידע לא אותר. כדאי לשאול קודם אם המידע קיים, ולבקש את המסמך הקרוב ביותר שכן קיים.',
  '8(4)': 'חלק מהבקשות נדחו כי המידע כבר פורסם. כדאי לחפש באתר הרשות ובמאגר התשובות לפני ששולחים.',
  '8(5)': 'אם המידע נוצר ברשות אחרת, כדאי לפנות ישירות אליה.',
  '9(א)(1)': 'מידע ביטחוני נדחה לעיתים קרובות. כדאי לבקש נתונים כלליים או מסוכמים.',
  '9(א)(3)': 'הרבה בקשות נדחו בגלל פרטיות. כדאי לבקש נתונים בלי פרטים מזהים, או נתונים מסוכמים.',
  '9(א)(4)': 'יש מידע שחוק אחר אוסר למסור. כדאי לבדוק אם קיים הסדר אחר לקבלתו.',
  '9(ב)(1)': 'כדאי לנסח בקשה ממוקדת שלא דורשת עבודה רבה מהרשות.',
  '9(ב)(2)': 'מדיניות שעדיין מתגבשת נוטה להידחות. אפשר לבקש שוב אחרי שההחלטה התקבלה.',
  '9(ב)(4)': 'דיונים פנימיים וחוות דעת נדחים לעיתים קרובות. כדאי לבקש את ההחלטה הסופית ואת הנתונים שעליהם נשענה.',
  '9(ב)(6)': 'סוד מסחרי הוא עילה נפוצה כאן. כדאי לבקש את החלקים שאינם מסחריים, כמו סכומים כוללים או תנאים כלליים.',
  '9(ב)(7)': 'מידע שנמסר לרשות בתנאי סודיות נוטה להידחות. כדאי לבקש את מה שהרשות עצמה יצרה.',
  '9(ב)(8)': 'שיטות עבודה של גופי אכיפה נוטות להידחות. כדאי לבקש נתונים מסוכמים על תוצאות האכיפה.',
  '20': 'לחלק מהמידע יש דרך אחרת שקבועה בחוק. כדאי לבדוק אם אפשר לקבל אותו בדרך הזו.',
};
export interface Tip { k: string; text: string; why: string }
export function tips(o: Outcome | null, groundName: (g: string) => string): Tip[] {
  if (!o) return [];
  const out: Tip[] = [], refusedN = Math.round(o.refused * o.d);
  for (const [g, n] of o.grounds) if (ADVICE[g] && out.length < 3) out.push({ k: g, text: ADVICE[g], why: `״${groundName(g)}״, סעיף ${g}: ${n} פעמים ב־${o.y}${refusedN ? `, כשנדחו ${refusedN} בקשות` : ''}` });
  if (o.fee >= 0.05) out.push({ k: 'fee', text: 'הרבה בקשות הופסקו כי האגרה לא שולמה. כדאי לבדוק מראש את גובה האגרה ואת הפטורים ממנה.', why: `${Math.round(o.fee * 100)}% מהבקשות ב־${o.y}` });
  return out;
}

export interface Inquiry { n: number; closed: number; justified: number; decided: number; days: number | null; since: number }
/** complaints about a government body to the government unit: how many, how many were justified, and how long the inquiry took (real dates, not bands) */
export function inquiries(rows: Complaint[], id: string, since = 2021): Inquiry {
  const mine = rows.filter((r) => r.b[0] === id && r.d && +r.d.slice(0, 4) >= since), closed = mine.filter((r) => r.e && !r.open);
  const ds = closed.map((r) => Math.round((+new Date(r.e!) - +new Date(r.d!)) / 864e5)).filter((x) => x >= 0).sort((a, b) => a - b);
  const decided = closed.filter((r) => r.r === 'j' || r.r === 'p' || r.r === 'u');
  return { n: mine.length, closed: closed.length, justified: decided.filter((r) => r.r === 'j' || r.r === 'p').length, decided: decided.length, days: ds.length ? (ds.length % 2 ? ds[(ds.length - 1) / 2] : (ds[ds.length / 2 - 1] + ds[ds.length / 2]) / 2) : null, since };
}

/** a body that did not report is not a body with zero requests */
export const reported = (f?: Fact) => f?.r != null;
