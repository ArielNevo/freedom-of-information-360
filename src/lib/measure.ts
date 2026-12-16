/** Measuring whether the law works, after the method of the CDO unit: what the state did is kept apart from what the public got,
 *  the state of a metric is kept apart from how far its data can be trusted, and no metric stands without its counter-metric. */
import { LATEST, type Db } from './data';
import { combine, groupValue, metric, quantile, value, type Val } from './metrics';
import { inCluster, split } from './research';
import { corrCI, spearman } from './stats';
import type { Unit } from './format';
import type { Body, NatRow, Sector } from './types';

export const LEVELS = [
  { k: 'input', axis: 'tool', name: 'תשומה והקשר', q: 'כמה בקשות נכנסות, ועם אילו משאבים מטפלים בהן?', gap: 'תקציב וכוח אדם לטיפול בבקשות: יש למדוד' },
  { k: 'process', axis: 'tool', name: 'תהליך', q: 'האם הרשויות עושות מה שהחוק דורש מהן כל שנה?' },
  { k: 'output', axis: 'tool', name: 'תפוקה', q: 'האם הבקשות נענות, ובזמן?' },
  { k: 'outcome', axis: 'goal', name: 'תוצאה', q: 'האם המבקשים קיבלו מידע, ובאופן שווה?' },
  { k: 'impact', axis: 'goal', name: 'השפעה', q: 'האם יש יותר אמון, ביקורת ציבורית והחלטות טובות יותר?', gap: 'אין נתון פומבי: יש למדוד' },
  { k: 'efficiency', axis: 'goal', name: 'יעילות', q: 'כמה עולה לטפל בבקשה?', gap: 'עלות הטיפול לא פורסמה: יש למדוד' }] as const;
export type Level = (typeof LEVELS)[number]['k'];
export const axisOf = (l: Level) => LEVELS.find((x) => x.k === l)!.axis;

/** a value for a whole sector: how many authorities stand behind it, out of how many that were active */
export interface Point { v: number; n: number; of: number; est: boolean }
export interface Metric {
  id: string; name: string; level: Level; core: boolean; unit: Unit; dir: -1 | 0 | 1; sector?: Sector; /** an existing metric with a value for every authority */ per?: string;
  /** only a duty that the law itself sets is a target here */ duty?: number; law: string; what: string; formula: string; /** who collected it */ by: 'self' | 'unit'; blind: string; game: string; counter: string; use: string;
}
const SELF = 'הרשות מדווחת על עצמה';
export const METRICS: Metric[] = [
  { id: 'requests', name: 'בקשות שהוגשו', level: 'input', core: false, unit: 'count', dir: 0, per: 'requests', law: 'סעיף 1: הזכות לקבל מידע', what: 'כמה פעמים השתמשו בזכות לבקש מידע.', formula: 'סכום הבקשות שדווחו', by: 'self', blind: 'מי שרצה מידע ולא הגיש בקשה, וכמה אנשים שונים עומדים מאחורי הבקשות.', game: 'פיצול או איחוד של בקשות משנה את המספר בלי שינוי בשימוש.', counter: 'report', use: 'הקצאת כוח אדם לטיפול בבקשות.' },
  { id: 'report', name: 'רשויות שדיווחו', level: 'process', core: true, unit: 'pct', dir: 1, duty: 1, law: 'סעיף 5(א): דוח שנתי של הרשות, כולל דיווח הממונה', what: 'חלק הרשויות שמסרו ליחידה את מספר הבקשות שלהן.', formula: 'רשויות שדיווחו ÷ רשויות שפעלו באותה שנה', by: 'unit', blind: 'אם הדיווח נכון ומלא, ואם הרשות פרסמה דוח באתר שלה.', game: 'דיווח חלקי או דיווח של אפס נספר כדיווח.', counter: 'given', use: 'פנייה לרשויות שלא דיווחו.' },
  { id: 'ontime', name: 'דוחות התקשרויות שפורסמו בזמן', level: 'process', core: false, unit: 'pct', dir: 1, sector: 'gov', per: 'contracts_ontime', law: 'הנחיה של היחידה, לא סעיף בחוק', what: 'חלק הדוחות הרבעוניים על התקשרויות שהמשרדים פרסמו במועד.', formula: 'דוחות שפורסמו בזמן ÷ דוחות שנבדקו', by: 'unit', blind: 'איכות הדוח ואם הציבור קורא אותו.', game: 'פרסום קובץ חלקי במועד.', counter: 'requests', use: 'פנייה למשרדים שמאחרים בפרסום.' },
  { id: 't30', name: 'מענה בתוך 30 יום', level: 'output', core: true, unit: 'pct', dir: 1, per: 't30', law: 'סעיף 7(ב): החלטה בלי שיהוי, ולא יאוחר מ־30 יום', what: 'חלק הבקשות שנענו במועד הראשון שבחוק.', formula: 'מענה עד 30 יום ÷ בקשות עם פילוח זמן', by: 'self', blind: 'איכות התשובה, בקשות שעדיין פתוחות ואם הארכה נומקה כחוק.', game: 'סירוב מהיר, או תשובת ביניים שנרשמת כמענה.', counter: 'given', use: 'איפה לקצר את הטיפול.' },
  { id: 't120p', name: 'מענה אחרי 120 יום', level: 'output', core: true, unit: 'pct', dir: -1, per: 't120p', duty: 0, law: 'סעיפים 7(ב) ו־7(ג): 30 יום, הארכה של 30 ועוד עד 60', what: 'חלק הבקשות שנענו אחרי כל ההארכות שהחוק מאפשר.', formula: 'מענה אחרי 120 יום ÷ בקשות עם פילוח זמן', by: 'self', blind: 'בקשות שלא נענו כלל. ימי ההתנגדות של צד שלישי (סעיף 13) אינם נספרים בחוק, ואי אפשר לזהות אותם בנתונים.', game: 'סגירת בקשות ישנות כ״הופסקו״ במקום לענות.', counter: 'stopped', use: 'אילו רשויות צריכות טיפול בבקשות ישנות.' },
  { id: 'stopped', name: 'הופסק בלי החלטה', level: 'output', core: false, unit: 'pct', dir: -1, law: 'סעיף 18: אגרות', what: 'חלק הבקשות שהטיפול בהן נעצר כי האגרה לא שולמה או בגלל המבקש.', formula: '(הופסק בשל אגרה + הופסק מסיבות המבקש) ÷ בקשות עם פילוח תוצאה', by: 'self', blind: 'למה המבקש ויתר, ואם הגובה של האגרה הרתיע אותו.', game: 'סיווג של סירוב כוויתור של המבקש.', counter: 'refused', use: 'בדיקה של אופן הגבייה והפנייה למבקשים.' },
  { id: 'given', name: 'נמסר מידע', level: 'outcome', core: true, unit: 'pct', dir: 1, per: 'given', law: 'סעיפים 1 ו־11: הזכות למידע, ומסירה חלקית', what: 'חלק הבקשות שהמבקש קיבל בהן מידע, במלואו או בחלקו.', formula: '(נמסר במלואו + נמסר בחלקו) ÷ בקשות עם פילוח תוצאה', by: 'self', blind: 'אם המידע ענה על השאלה, וכמה ממנו הושחר.', game: 'מסירה של חלק קטן נספרת כמסירה.', counter: 'full', use: 'איפה לבדוק את מדיניות המסירה.' },
  { id: 'refused', name: 'נדחה', level: 'outcome', core: false, unit: 'pct', dir: -1, per: 'refused', law: 'סעיפים 8, 9 ו־10: עילות ושיקולים', what: 'חלק הבקשות שנדחו.', formula: 'נדחו ÷ בקשות עם פילוח תוצאה', by: 'self', blind: 'אם הדחייה הייתה מוצדקת. דחייה לפי החוק אינה כישלון.', game: 'מסירה חלקית מאוד במקום דחייה.', counter: 'full', use: 'בחינה של העילות הנפוצות.' },
  { id: 'justified', name: 'תלונות מוצדקות ל־100 בקשות', level: 'outcome', core: true, unit: 'rate', dir: -1, sector: 'gov', law: 'סעיפים 3 ו־7: חובות הרשות כלפי המבקש', what: 'כמה פעמים בדיקה של היחידה מצאה שהמבקש צדק.', formula: 'תלונות מוצדקות ÷ בקשות × 100', by: 'unit', blind: 'מי שנפגע ולא התלונן. המדד תלוי במספר המתלוננים ובקצב הבירור.', game: 'פחות תלונות כי פחות אנשים יודעים שאפשר להתלונן.', counter: 'petition', use: 'באילו משרדים היחידה צריכה להתערב.' },
  { id: 'petition', name: 'עתירות ל־100 בקשות', level: 'outcome', core: true, unit: 'rate', dir: -1, sector: 'local', per: 'petition_rate', law: 'סעיף 17: עתירה לבית המשפט', what: 'כמה פעמים המבקש היה צריך לפנות לבית המשפט.', formula: 'עתירות ÷ בקשות × 100', by: 'self', blind: 'מי שוויתר כי עתירה עולה כסף.', game: 'אין דרך ישירה, אבל מעט עותרים מגישים חלק גדול מהעתירות.', counter: 't30', use: 'באילו רשויות כדאי לפתור סכסוכים לפני עתירה.' },
  { id: 'gap', name: 'הפער בין רשויות מהירות לאיטיות', level: 'outcome', core: false, unit: 'pct', dir: -1, law: 'סעיף 1: אותה זכות מול כל רשות', what: 'המרחק במענה בתוך 30 יום בין הרבעון העליון לרבעון התחתון של הרשויות.', formula: 'הרבעון העליון פחות הרבעון התחתון, ברשויות עם 10 תשובות לפחות', by: 'self', blind: 'הבדלים בסוג הבקשות שכל רשות מקבלת.', game: 'הפער קטן גם כשהרשויות הטובות נעשות איטיות.', counter: 't30', use: 'האם לעזור לכולם או למעט רשויות.' },
  { id: 'cluster', name: 'פער המסירה בין אשכולות', level: 'outcome', core: false, unit: 'pct', dir: -1, sector: 'local', law: 'סעיף 1: אותה זכות בכל יישוב', what: 'ההפרש בשיעור מסירת המידע בין אשכולות 7–10 לאשכולות 1–3.', formula: 'שיעור המסירה באשכולות 7–10 פחות אשכולות 1–3, בערך מוחלט', by: 'self', blind: 'רשויות שלא דיווחו, והן רבות יותר באשכולות הנמוכים.', game: 'הפער קטן גם כשהשיעור יורד באשכולות הגבוהים.', counter: 'report', use: 'אילו רשויות צריכות הדרכה וסיוע.' }];
/** counter-metrics that are not in the portfolio by themselves */
const EXTRA: Record<string, string> = { full: 'נמסר במלואו' };
export const metricName = (id: string) => METRICS.find((m) => m.id === id)?.name ?? EXTRA[id];
export const portfolio = (s: Sector) => METRICS.filter((m) => !m.sector || m.sector === s);
export const provider = (m: Metric) => (m.by === 'self' ? SELF : 'היחידה הממשלתית אוספת או בודקת');

const of = (db: Db, s: Sector) => db.bodies.filter((b) => b.sector === s);
const nat = (db: Db, s: Sector, y: number): NatRow | undefined => db.national[s].find((r) => r.y === y);
/** one authority. The two that are not in the shared catalogue are calculated here */
export function one(db: Db, id: string, b: Body, y: number): Val | null {
  const f = db.fact(b.id, y);
  if (id === 'stopped') { const a = value(db, 'fee_stop', b.id, y), z = value(db, 'applicant_stop', b.id, y); return a && z ? { v: a.v + z.v, n: a.n + z.n, d: a.d, est: a.est } : null; }
  if (id === 'justified') return f?.cj != null && f.r ? { v: (f.cj / f.r) * 100, n: f.cj * 100, d: f.r } : null;
  const per = METRICS.find((m) => m.id === id)?.per ?? (id === 'full' ? 'full' : null);
  return per ? value(db, per, b.id, y) : null;
}
export function point(db: Db, m: Metric, s: Sector, y: number): Point | null {
  const all = of(db, s), N = nat(db, s, y), total = N?.n ?? 0, pack = (v: number | null, n: number, est = false): Point | null => (v == null || !n ? null : { v, n, of: total, est });
  if (!N) return null;
  if (m.id === 'report') return pack(N.rep / N.n, N.n);
  if (m.id === 'requests') return pack(N.r, N.rep);
  if (m.id === 'justified') return N.cj == null ? null : pack((N.cj / N.r) * 100, N.n);
  if (m.id === 'stopped') { const v = all.flatMap((b) => one(db, 'stopped', b, y) ?? []); return v.length ? pack(v.reduce((t, x) => t + x.n, 0) / v.reduce((t, x) => t + x.d, 0), v.length, v.some((x) => x.est)) : null; }
  if (m.id === 'gap') { const told = all.flatMap((b) => value(db, 't30', b.id, y) ?? []), v = told.filter((x) => x.d >= 10), a = v.map((x) => x.v); return a.length < 8 ? null : pack(quantile(a, 0.75)! - quantile(a, 0.25)!, told.length, v.some((x) => x.est)); }
  if (m.id === 'cluster') { const g = (c: string) => groupValue(db, 'given', all.filter((b) => inCluster(b, c)).map((b) => b.id), y), hi = g('high'), lo = g('low'); return hi.v == null || lo.v == null ? null : pack(Math.abs(hi.v - lo.v), all.filter((b) => b.cluster != null && value(db, 'given', b.id, y)).length, hi.est || lo.est); }
  const g = groupValue(db, m.per!, all.map((b) => b.id), y);
  return pack(g.v, g.n, g.est);
}
export const series = (db: Db, m: Metric, s: Sector, years: number[]) => years.map((y) => point(db, m, s, y));

/** how far the number itself can be trusted. The rule is written on the screen, and it is not a grade of the authorities */
export type Trust = 'strong' | 'medium' | 'weak';
export const TRUST: Record<Trust, [string, string]> = { strong: ['חזק', 'ok'], medium: ['בינוני', 'warn'], weak: ['חלש', 'bad'] };
export function trust(m: Metric, a: Point | null, z: Point | null): Trust {
  const cover = Math.min(a ? a.n / a.of : 0, z ? z.n / z.of : 0);
  if (cover < 0.8) return 'weak';
  return m.by === 'unit' && cover >= 0.9 && !a!.est && !z!.est ? 'strong' : 'medium';
}

export interface Row { m: Metric; from: number; a: Point | null; z: Point | null; good: boolean | null; better: number; worse: number; same: number; trust: Trust; within: number | null }
/** every metric between the baseline and the last year. A metric that began later starts at its own first year */
export function board(db: Db, s: Sector, base: number, to = LATEST): Row[] {
  const years = db.years.filter((y) => y >= base && y < to);
  return portfolio(s).map((m) => {
    const from = years.find((y) => point(db, m, s, y)) ?? base, a = point(db, m, s, from), z = point(db, m, s, to), d = a && z ? z.v - a.v : 0; let better = 0, worse = 0, same = 0;
    if (m.dir && (m.per || m.id === 'stopped' || m.id === 'justified')) for (const b of of(db, s)) {
      const p = one(db, m.id, b, from), q = one(db, m.id, b, to);
      if (!p || !q || (m.unit === 'pct' && m.id !== 'ontime' && (p.d < 10 || q.d < 10))) continue;
      const g = (q.v - p.v) * m.dir; if (Math.abs(g) < 1e-9) same++; else if (g > 0) better++; else worse++;
    }
    const sp = m.per && m.unit === 'pct' ? split(db, of(db, s), m.per, from, to) : null;
    return { m, from, a, z, good: !m.dir || !d ? null : d * m.dir > 0, better, worse, same, trust: trust(m, a, z), within: sp ? sp.within : null };
  });
}

// ---------- what if ----------
/** Two scenarios built only from what authorities have already done: each one repeats its own best year, or its own weakest year. Not a forecast */
export function scenario(db: Db, m: Metric, s: Sector, base: number, to = LATEST) {
  if (m.unit !== 'pct' || !m.dir || m.id === 'ontime' || !(m.per || m.id === 'stopped')) return null;
  const years = db.years.filter((y) => y >= base && y <= to); let D = 0, N = 0, best = 0, worst = 0, n = 0;
  for (const b of of(db, s)) {
    const now = one(db, m.id, b, to); if (!now) continue;
    const v = years.flatMap((y) => { const x = one(db, m.id, b, y); return x && x.d >= 10 ? [x.v] : []; }); if (!v.length) v.push(now.v);
    const hi = Math.max(...v), lo = Math.min(...v);
    D += now.d; N += now.n; n++; best += (m.dir > 0 ? hi : lo) * now.d; worst += (m.dir > 0 ? lo : hi) * now.d;
  }
  return D ? { n, requests: D, now: N / D, best: best / D, worst: worst / D } : null;
}
/** the share of the way from the baseline to a target, and how many requests are missing */
export const progress = (a: number, z: number, target: number) => (Math.abs(target - a) < 1e-9 ? null : (z - a) / (target - a));

// ---------- balance: did one thing improve at the price of another? ----------
export const PAIRS: [string, string, string][] = [
  ['t30', 'given', 'האם מי שעונה מהר יותר מוסר פחות מידע?'], ['given', 'full', 'האם יותר מסירה פירושה יותר מסירה מלאה, או רק חלקית?'],
  ['t120p', 'stopped', 'האם האיחורים ירדו כי בקשות נעצרו?'], ['refused', 'stopped', 'האם פחות דחיות פירושן יותר הפסקות טיפול?']];
const DIR = (id: string) => METRICS.find((m) => m.id === id)?.dir ?? 1;
/** a change of less than this is called "no change". A choice, written on the screen */
export const STEP = 0.05;
export interface Moved { b: Body; main: [number, number]; side: [number, number]; n: number }
export function balance(db: Db, s: Sector, pair: [string, string, string], from: number, to = LATEST, min = 30) {
  const [a, c] = pair, rows: Moved[] = of(db, s).flatMap((b) => {
    const p = one(db, a, b, from), q = one(db, a, b, to), u = one(db, c, b, from), w = one(db, c, b, to);
    return p && q && u && w && Math.min(p.d, q.d, u.d, w.d) >= min ? [{ b, main: [p.v, q.v], side: [u.v, w.v], n: q.d }] : [];
  });
  const gain = (r: [number, number], id: string) => { const d = (r[1] - r[0]) * DIR(id); return d >= STEP - 1e-9 ? 1 : d <= -STEP + 1e-9 ? -1 : 0; };
  const better = rows.filter((r) => gain(r.main, a) > 0), both = better.filter((r) => gain(r.side, c) > 0), price = better.filter((r) => gain(r.side, c) < 0), x = rows.map((r) => (r.main[1] - r.main[0]) * DIR(a)), y = rows.map((r) => (r.side[1] - r.side[0]) * DIR(c));
  const rho = rows.length >= 20 ? spearman(x, y) : null;
  return { rows, better: better.length, both: both.length, flat: better.length - both.length - price.length, price: price.sort((p, q) => Math.abs(q.side[1] - q.side[0]) - Math.abs(p.side[1] - p.side[0])), rho, ci: rho == null ? null : corrCI(rho, rows.length) };
}

// ---------- the card of one authority ----------
export interface BodyRow { m: Metric; from: number | null; a: Val | null; z: Val | null; peers: number | null; n: number }
export function bodyCard(db: Db, b: Body, peers: string[], base: number, to = LATEST): BodyRow[] {
  return portfolio(b.sector).filter((m) => m.per || m.id === 'stopped' || m.id === 'justified').map((m) => {
    const years = db.years.filter((y) => y >= base && y < to), from = years.find((y) => one(db, m.id, b, y)) ?? null, vals = peers.flatMap((p) => one(db, m.id, db.byId.get(p)!, to) ?? []);
    return { m, from, a: from == null ? null : one(db, m.id, b, from), z: one(db, m.id, b, to), peers: combine(vals, metric(db, 'given'), 'median'), n: vals.length };
  });
}

/** what nobody publishes yet. Without it the question "does the law work" has no full answer */
export const MISSING: { what: string; why: string; how: string; level: string }[] = [
  { what: 'כוח אדם ותקציב לטיפול בבקשות', level: 'תשומה', why: 'בלי זה אי אפשר לדעת אם איחור נובע ממחסור במשאבים.', how: 'שני שדות חדשים בדיווח השנתי: שעות עבודה ועלות.' },
  { what: 'מספר הימים לכל בקשה', level: 'תפוקה', why: 'הדוחות מפרסמים קבוצות זמן, ולכן אין חציון ואין תמונה של הבקשות הארוכות ביותר.', how: 'תאריך הגשה ותאריך החלטה לכל בקשה, בלי פרטי המבקש.' },
  { what: 'הארכות מועד ונימוקיהן', level: 'תפוקה', why: 'רק כך אפשר להבדיל בין איחור לבין הארכה כדין.', how: 'סימון של כל הארכה לפי סעיף 7(ב) או 7(ג).' },
  { what: 'כמה מהמידע נמסר במסירה חלקית', level: 'תוצאה', why: 'מסירה של עמוד אחד מתוך מאה נספרת היום כמו מסירה כמעט מלאה.', how: 'דירוג קצר של היקף ההשחרה, או בדיקה של מדגם.' },
  { what: 'מי מגיש בקשות, ומי לא', level: 'תוצאה', why: 'זכות שמשתמשים בה רק ארגונים ועיתונאים אינה נגישה לכולם.', how: 'סוג המבקש בקבוצות רחבות, כמו שכבר קיים בקובצי העתירות.' },
  { what: 'מה נעשה עם המידע', level: 'השפעה', why: 'זה מה שמחבר בין החוק לבין ביקורת ציבורית והחלטות טובות יותר.', how: 'מעקב אחרי אזכורים בתקשורת, במחקר ובכנסת של תשובות שפורסמו.' },
  { what: 'עלות הטיפול בבקשה', level: 'יעילות', why: 'בלי עלות אי אפשר להשוות בין מענה לבקשות לבין פרסום יזום.', how: 'שעות עבודה לפי סוג בקשה, במדגם של כמה משרדים.' }];
