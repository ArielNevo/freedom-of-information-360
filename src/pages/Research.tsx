import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { EChartsOption } from 'echarts';
import { axisStyle, BarCard, Chart, css, esc, Lines, tip, tipRow } from '../components/Chart';
import { citation, Cite, Loading, PageHead, Section, Seg, Select, ShareButton, Stat, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { GROUPS, LATEST, OUT, SECTOR, useDb, useFile, type Db } from '../lib/data';
import { saveCsv, saveXlsx, type Cell } from '../lib/exporting';
import { fmt, int, plural, type Unit } from '../lib/format';
import { groupValue, metric, value } from '../lib/metrics';
import { CLUSTERS, duel, feeYear, fields, inCluster, journey, loadBins, loadCorr, loadPairs, movers, PEOPLE, pick, realTopics, reporting, split, VOLUMES, type Who } from '../lib/research';
import { corrCI } from '../lib/stats';
import type { Body } from '../lib/types';

const TABS = [['journey', 'מסלול הבקשה'], ['change', 'מה הניע את השינוי'], ['duel', 'קבוצה מול קבוצה'], ['place', 'מקום וחברה'], ['load', 'עומס ומהירות'], ['money', 'כסף'], ['topics', 'נושאים'], ['report', 'מי לא דיווח'], ['file', 'קובץ מחקר']] as const;
type Tab = (typeof TABS)[number][0];
const ABOUT: Record<Tab, string> = {
  journey: 'מה קורה לכל 1,000 בקשות, מההגשה ועד התלונה והעתירה, ובאילו סוגי רשויות המסלול נראה אחרת.',
  change: 'בוחרים מדד ושתי שנים, ורואים אילו רשויות הזיזו את המספר הארצי, ובכמה.',
  duel: 'מגדירים שתי קבוצות של רשויות ומשווים אותן בכל המדדים יחד, עם בדיקה אם ההבדל יכול להיות מקרי.',
  place: 'מחוז מול אשכול חברתי־כלכלי, גודל או סוג הרשות. לחיצה על תא מציגה את הרשויות שבו.',
  load: 'האם רשות שמקבלת יותר בקשות עונה לאט יותר?',
  money: 'כמה אגרות נגבו, באיזה חלק מהבקשות, ומה פסקו בתי המשפט.',
  topics: 'על אילו נושאים הרשויות מפרסמות תשובות, ואיך זה השתנה לאורך השנים.',
  report: 'אילו רשויות מקומיות דיווחו בכל שנה, ואצל מי חסר הדיווח.',
  file: 'בוחרים רשויות, שנים ושדות ומורידים קובץ מסודר עם מילון שדות, מוכן לאקסל, ל־R או ל־Python.',
};
const START: [string, string][] = [
  ['מי הגדיל את מספר הבקשות לממשלה?', '/research?t=change&s=gov'], ['האם עיריות שונות ממועצות אזוריות?', `/research?t=duel&as=local&ag=${encodeURIComponent('עירייה')}&bg=${encodeURIComponent('מועצה אזורית')}`], ['איפה עונים מהר, לפי מחוז ואשכול?', '/research?t=place&m=t30'],
  ['האם עומס מאט את המענה?', '/research?t=load'], ['אילו נושאים מתחזקים?', '/research?t=topics'], ['מי לא דיווח אף פעם?', '/research?t=report'], ['קובץ לכל הרשויות המקומיות', '/research?t=file&s=local']];
const D = { t: 'journey', y: String(LATEST), y0: String(LATEST - 1), s: 'all', g: 'all', d: 'all', c: 'all', v: 'all', m: '', x: 'cluster', as: 'gov', ag: 'all', ad: 'all', ac: 'all', av: 'all', bs: 'local', bg: 'all', bd: 'all', bc: 'all', bv: 'all', p: '', f: 'requests,m_given,m_refused,m_t30', from: '2021', to: String(LATEST) };
type Q = typeof D;
interface P { db: Db; q: Q; set: (p: Partial<Q>, push?: boolean) => void; list: Body[]; y: number; who: string }

const nm = (b: Body) => b.short ?? b.name, to = (b: Body, y = LATEST) => `/authority/${b.id}?y=${y}`;
const Why = ({ children }: { children: ReactNode }) => <p className="note" style={{ marginTop: 16 }}>{children}</p>;
const signed = (v: number, unit: Unit) => `⁦${v > 0 ? '+' : v < 0 ? '−' : ''}${unit === 'pct' ? (Math.abs(v) * 100).toFixed(1) : int(Math.abs(v))}⁩`;
const PLURAL: Record<string, string> = { 'משרד ממשלתי': 'משרדי ממשלה', 'יחידת סמך': 'יחידות סמך', 'גוף ביטחוני': 'גופים ביטחוניים', 'מערכת המשפט': 'מערכת המשפט', 'בית חולים כללי': 'בתי חולים כלליים', 'בית חולים פסיכיאטרי': 'בתי חולים פסיכיאטריים', 'בית חולים גריאטרי': 'בתי חולים גריאטריים', עירייה: 'עיריות', 'מועצה מקומית': 'מועצות מקומיות', 'מועצה אזורית': 'מועצות אזוריות' };
const named = (w: Who) => [w.g !== 'all' ? PLURAL[w.g] ?? w.g : w.s === 'gov' ? SECTOR.gov : w.s === 'local' ? SECTOR.local : 'כל הרשויות', w.d !== 'all' && (w.d.startsWith('אזור') ? w.d : `מחוז ${w.d}`), w.c !== 'all' && CLUSTERS[w.c]?.[0], w.v !== 'all' && VOLUMES[w.v]?.[0]].filter(Boolean).join(', ');
/** an address may carry anything; only known values get through */
const safe = (w: Who): Who => ({ s: w.s in SECTOR ? w.s : 'all', g: w.g, d: w.d, c: w.c in CLUSTERS ? w.c : 'all', v: w.v in VOLUMES ? w.v : 'all' });

function WhoPicker({ db, w, on, only, vol = true, tag = '' }: { db: Db; w: Who; on: (p: Partial<Who>) => void; only?: 'local'; vol?: boolean; tag?: string }) {
  const local = only === 'local' || w.s === 'local', groups = GROUPS.filter((g) => db.bodies.some((b) => b.group === g && (only ? b.sector === only : w.s === 'all' || b.sector === w.s))), ds = [...new Set(db.bodies.filter((b) => b.sector === 'local').map((b) => b.district).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'he'));
  return <>
    {!only && <Select label={`מגזר${tag}`} value={w.s} onChange={(s) => on({ s, g: 'all', d: 'all', c: 'all' })}><option value="all">הכול</option><option value="gov">{SECTOR.gov}</option><option value="local">{SECTOR.local}</option></Select>}
    <Select label={`סוג הרשות${tag}`} value={w.g} onChange={(g) => on({ g })}><option value="all">כל הסוגים</option>{groups.map((g) => <option key={g} value={g}>{PLURAL[g] ?? g}</option>)}</Select>
    {local && <Select label={`מחוז${tag}`} value={w.d} onChange={(d) => on({ d })}><option value="all">כל המחוזות</option>{ds.map((d) => <option key={d}>{d}</option>)}</Select>}
    {local && <Select label={`אשכול${tag}`} value={w.c} onChange={(c) => on({ c })}><option value="all">כל האשכולות</option>{Object.entries(CLUSTERS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</Select>}
    {vol && <Select label={`היקף הבקשות${tag}`} value={w.v} onChange={(v) => on({ v })}><option value="all">כל היקף</option>{Object.entries(VOLUMES).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</Select>}
  </>;
}

export default function Research() {
  usePageTitle('אזור המחקר');
  const db = useDb(), [q, set] = useQuery(D), t = (TABS.some(([k]) => k === q.t) ? q.t : 'journey') as Tab, y = db.years.includes(+q.y) ? +q.y : LATEST, onlyLocal = t === 'place' || t === 'report';
  const w = safe({ s: onlyLocal ? 'local' : q.s, g: q.g, d: q.d, c: q.c, v: t === 'report' || t === 'file' || t === 'change' ? 'all' : q.v }), key = JSON.stringify(w), list = useMemo(() => pick(db, w, y), [db, key, y]), p: P = { db, q, set, list, y, who: named(w) }; // eslint-disable-line
  const shared = t !== 'duel' && t !== 'topics', hasYear = ['journey', 'duel', 'place', 'money', 'change'].includes(t), years = t === 'change' ? `${Math.min(+q.y0, y)}–${Math.max(+q.y0, y)}` : hasYear ? String(y) : `${db.years[0]}–${LATEST}`;
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="אזור המחקר">תשעה כלים לבדיקת שאלה מחקרית. אותו סינון של רשויות נשמר במעבר בין הכלים, וכל תצוגה אפשר לשתף, לצטט ולהוריד.</PageHead>
      <nav className="chips start" aria-label="שאלות להתחלה"><span className="small">להתחיל משאלה:</span>{START.map(([n, l]) => <Link key={n} className="chip" to={l}>{n}</Link>)}</nav>
      <div style={{ marginTop: 22 }}><Seg label="כלי הניתוח" value={t} onChange={(x) => set({ t: x, m: '' }, true)} options={TABS} /></div>
      <p className="muted" style={{ marginTop: 10 }}>{ABOUT[t]}</p>
      <div className="bar" style={{ marginTop: 14 }}>
        {shared && <WhoPicker db={db} w={w} on={(x) => set(x)} only={onlyLocal ? 'local' : undefined} vol={!['report', 'file', 'change'].includes(t)} />}
        {t === 'change' && <Select label="משנת" value={q.y0} onChange={(x) => set({ y0: x })}><YearOptions years={db.years.filter((x) => x !== y)} /></Select>}
        {hasYear && <Select label={t === 'change' ? 'עד שנת' : 'שנה'} value={y} onChange={(x) => set({ y: x, ...(x === q.y0 ? { y0: String(y) } : {}) })}><YearOptions years={db.years} /></Select>}
        <div className="row"><ShareButton /><Cite what={TABS.find(([k]) => k === t)![1] + (shared ? `: ${p.who}` : '')} years={years} /></div>
      </div>
      {shared && !list.length ? <p className="empty">אין רשויות שמתאימות לבחירה הזו.</p> : <>
        {t === 'journey' && <Journey {...p} />}{t === 'change' && <Change {...p} />}{t === 'duel' && <Duel {...p} />}{t === 'place' && <Place {...p} />}{t === 'load' && <Load {...p} />}{t === 'money' && <Money {...p} />}{t === 'topics' && <Topics {...p} />}{t === 'report' && <Report {...p} />}{t === 'file' && <File {...p} />}</>}
      <Section title="לפני שמסיקים מסקנות"><ul className="facts"><li>הנתונים הם דיווח עצמי של הרשויות. ערך חסר הוא ערך שלא דווח, ולא אפס.</li><li>הבדל בין קבוצות או קשר בין מדדים אינו מראה מה גרם לו.</li><li>הממוצעים משוקללים לפי מספר הבקשות, ולכן רשות גדולה משפיעה יותר. כשהדבר חשוב, החציון מופיע לידם.</li><li>לבדיקת חריגים, מגמות ומתאמים יש כלים נוספים ב<Link to="/lab">מעבדת המחקר</Link>, ולטבלה חופשית יש את <Link to="/explore">סייר הנתונים</Link>.</li></ul></Section>
    </div>
  );
}

function Journey({ db, list, y, who }: P) {
  const J = journey(db, list, y), per = (v: number | null) => (v == null ? '—' : v === 0 ? '0' : v < 10 ? v.toFixed(1) : int(v)), gs = GROUPS.map((g) => ({ g, a: list.filter((b) => b.group === g) })).filter((x) => x.a.length).map((x) => ({ ...x, j: journey(db, x.a, y) })).filter((x) => x.j.all);
  if (!J.all) return <p className="empty">אין פילוח של תוצאות לבחירה הזו בשנת {y}.</p>;
  type R = (typeof gs)[number]; const C = (key: string, head: string, f: (r: R) => number | null): Col<R> => ({ key, head, num: true, sort: (r) => { const v = f(r); return v == null ? null : Math.round(v * 10) / 10; }, cell: (r) => (f(r) == null ? <span className="miss">לא רלוונטי</span> : per(f(r))) });
  return <>
    <div className="grid g2" style={{ marginTop: 16 }}>
      <BarCard title={`מתוך כל 1,000 בקשות, ${y}`} sub={`${who}: ${int(J.all)} בקשות ב־${plural(J.n, 'רשות אחת', 'רשויות')} שפרסמו פילוח`} file={`journey-${y}`} unit="rate" max={1000} level={2} rows={OUT.map((o, i) => ({ key: o.k, label: o.k, v: J.out[i], text: per(J.out[i]), color: o.c }))} />
      <BarCard title="ומה קורה אחר כך?" sub="ביחס ל־1,000 בקשות. תלונות והכרזות: לגופי ממשלה בלבד" file={`after-${y}`} unit="rate" level={2} rows={[{ key: 'c', label: 'תלונות שבירורן הסתיים', v: J.complaints, text: J.complaints == null ? 'לא רלוונטי' : per(J.complaints), small: J.complaints == null ? 'היחידה אינה מבררת תלונות על רשויות מקומיות' : `${int(J.raw.ch)} תלונות` }, { key: 'p', label: 'עתירות לבית המשפט', v: J.petitions, text: J.petitions == null ? 'אין נתון' : per(J.petitions), small: J.petitions == null ? undefined : `${int(J.raw.pe)} עתירות` }, { key: 'v', label: 'הכרזות על הפרה', v: J.violations, text: J.violations == null ? 'לא רלוונטי' : per(J.violations) }]}
        note="תלונה או עתירה יכולות להתייחס לבקשה משנה קודמת. לכן אלה יחסים בין כמויות באותה שנה, ולא מעקב אחרי אותן בקשות." />
    </div>
    <Section title="המסלול לפי סוג הרשות" sub="כל המספרים הם ל־1,000 בקשות."><Table rows={gs} caption="המסלול לפי סוג הרשות" name={`journey-groups-${y}`} cols={[{ key: 'g', head: 'סוג', th: true, sort: (r) => r.g, cell: (r) => PLURAL[r.g] ?? r.g }, { key: 'n', head: 'רשויות', num: true, sort: (r) => r.j.n, cell: (r) => r.j.n }, { key: 'a', head: 'בקשות', num: true, sort: (r) => r.j.all, cell: (r) => int(r.j.all) }, C('gv', 'נמסר מידע', (r) => r.j.out[0]! + r.j.out[1]!), C('rf', 'נדחו', (r) => r.j.out[2]), C('st', 'הופסקו', (r) => r.j.out[3]! + r.j.out[4]!), C('op', 'לא הסתיימו', (r) => r.j.out[5]), C('cm', 'תלונות', (r) => r.j.complaints), C('pt', 'עתירות', (r) => r.j.petitions)]} first="a" /></Section>
  </>;
}

const CH = ['requests', 'given', 'refused', 't30', 't120p', 'open', 'fee_stop', 'applicant_stop'];
function Change({ db, q, set, list, y, who }: P) {
  const m = CH.includes(q.m) ? q.m : 'requests', M = metric(db, m), y0 = db.years.includes(+q.y0) && +q.y0 !== y ? +q.y0 : y - 1, amount = m === 'requests', head = <div style={{ marginTop: 4 }}><Seg label="מדד" value={m} onChange={(x) => set({ m: x })} options={CH.map((x) => [x, metric(db, x).name] as const)} /></div>;
  if (amount) {
    const r = movers(db, list, m, y0, y), up = r.rows.filter((x) => x.d > 0), down = [...r.rows].reverse().filter((x) => x.d < 0), net = r.to - r.from, sum = (a: typeof up) => a.reduce((s, x) => s + x.d, 0);
    if (!r.rows.length) return <>{head}<p className="empty">אין רשויות שדיווחו בשתי השנים.</p></>;
    const bar = (a: typeof up) => a.slice(0, 10).map((x) => ({ key: x.b.id, label: nm(x.b), v: x.d, text: signed(x.d, 'count'), small: `מ־${int(x.a)} ל־${int(x.z)}`, to: to(x.b, y), color: x.d > 0 ? 'c1' : 'c2' }));
    return <>{head}
      <div className="grid g4 card" style={{ marginTop: 16 }}><Stat v={signed(net, 'count')} label="השינוי בסך הבקשות" sub={`מ־${int(r.from)} ב־${y0} ל־${int(r.to)} ב־${y}`} /><Stat v={signed(sum(up), 'count')} label={`נוספו ב־${plural(up.length, 'רשות אחת', 'רשויות')}`} /><Stat v={signed(sum(down), 'count')} label={`ירדו ב־${plural(down.length, 'רשות אחת', 'רשויות')}`} /><Stat v={signed(r.joined - r.left, 'count')} label="השפעת הדיווח" sub={`${r.nj} רשויות דיווחו רק ב־${y}, ${r.nl} רק ב־${y0}`} /></div>
      <div className="grid g2" style={{ marginTop: 18 }}><BarCard title="העליות הגדולות" sub={who} file={`up-${y0}-${y}`} unit="count" rows={bar(up)} /><BarCard title="הירידות הגדולות" sub={who} file={`down-${y0}-${y}`} unit="count" rows={bar(down)} /></div>
      <Why>רשות שדיווחה רק באחת מהשנים לא נספרת כעלייה או כירידה. היא מופיעה בנפרד, תחת ״השפעת הדיווח״, כי אי אפשר לדעת אם מספר הבקשות אצלה השתנה.</Why>
      <Section title="כל הרשויות"><Table rows={r.rows} caption="השינוי בכל רשות" name={`change-${m}-${y0}-${y}`} first="d" cols={[{ key: 'b', head: 'רשות', th: true, sort: (x) => nm(x.b), cell: (x) => <Link to={to(x.b, y)}>{nm(x.b)}</Link> }, { key: 'a', head: String(y0), num: true, sort: (x) => x.a, cell: (x) => int(x.a) }, { key: 'z', head: String(y), num: true, sort: (x) => x.z, cell: (x) => int(x.z) }, { key: 'd', head: 'שינוי', num: true, sort: (x) => x.d, cell: (x) => signed(x.d, 'count') }]} /></Section></>;
  }
  const s = split(db, list, m, y0, y);
  if (!s) return <>{head}<p className="empty">המדד הזה לא פורסם באחת מהשנים עבור הבחירה הזו.</p></>;
  const tot = (x: (typeof s.rows)[number]) => x.within + x.mix, bar = (a: typeof s.rows) => a.slice(0, 10).map((x) => ({ key: x.b.id, label: nm(x.b), v: tot(x), text: signed(tot(x), 'pct'), small: `מ־${fmt(x.a, 'pct')} ל־${fmt(x.z, 'pct')}`, to: to(x.b, y), color: tot(x) > 0 ? 'c1' : 'c2' }));
  return <>{head}
    <div className="grid g4 card" style={{ marginTop: 16 }}><Stat v={fmt(s.from, 'pct')} label={`${M.name}, ${y0}`} /><Stat v={fmt(s.to, 'pct')} label={`${M.name}, ${y}`} sub={`שינוי של ${signed(s.to - s.from, 'pct')} נקודות אחוז`} /><Stat v={signed(s.within, 'pct')} label="בגלל שינוי בתוך הרשויות" sub="נקודות אחוז" /><Stat v={signed(s.mix, 'pct')} label="בגלל שינוי בתמהיל" sub="רשויות אחרות קיבלו חלק גדול יותר מהבקשות" /></div>
    <div className="grid g2" style={{ marginTop: 18 }}><BarCard title="מי העלה את השיעור" sub="התרומה של כל רשות, בנקודות אחוז" file={`up-${m}-${y0}-${y}`} unit="pct" rows={bar(s.rows.filter((x) => tot(x) > 5e-5))} /><BarCard title="מי הוריד את השיעור" sub="התרומה של כל רשות, בנקודות אחוז" file={`down-${m}-${y0}-${y}`} unit="pct" rows={bar([...s.rows].reverse().filter((x) => tot(x) < -5e-5))} /></div>
    <Why>שיעור ארצי יכול להשתנות גם כשאף רשות לא שינתה דבר, אם רשות עם שיעור גבוה קיבלה פתאום יותר בקשות. הפירוק מפריד בין שני הדברים, והסכום שלהם שווה בדיוק לשינוי. נכללו {s.rows.length} רשויות שיש להן נתון בשתי השנים, ולכן השיעורים כאן יכולים להיות מעט שונים מהשיעור הארצי.</Why>
    <Section title="כל הרשויות"><Table rows={s.rows} caption="התרומה של כל רשות" name={`change-${m}-${y0}-${y}`} first="w" cols={[{ key: 'b', head: 'רשות', th: true, sort: (x) => nm(x.b), cell: (x) => <Link to={to(x.b, y)}>{nm(x.b)}</Link> }, { key: 'n', head: 'בקשות', num: true, sort: (x) => Math.round(x.n), cell: (x) => int(x.n) }, { key: 'a', head: String(y0), num: true, sort: (x) => x.a, cell: (x) => fmt(x.a, 'pct') }, { key: 'z', head: String(y), num: true, sort: (x) => x.z, cell: (x) => fmt(x.z, 'pct') }, { key: 'w', head: 'שינוי בתוך הרשות', num: true, sort: (x) => x.within, cell: (x) => signed(x.within, 'pct') }, { key: 'x', head: 'שינוי בתמהיל', num: true, sort: (x) => x.mix, cell: (x) => signed(x.mix, 'pct') }, { key: 's', head: 'מובהקות', sort: (x) => (x.sig ? 1 : 0), csv: (x) => (x.sig ? 'שינוי ברור' : 'אין ראיה לשינוי'), cell: (x) => (x.sig ? <span className="tag warn">שינוי ברור</span> : <span className="miss">אין ראיה לשינוי</span>) }]} /></Section></>;
}

const E = encodeURIComponent, all = { ag: 'all', ad: 'all', ac: 'all', av: 'all', bg: 'all', bd: 'all', bc: 'all', bv: 'all' };
const PAIRS: [string, Partial<Q>][] = [['ממשלה מול רשויות מקומיות', { as: 'gov', bs: 'local' }], ['משרדים מול יחידות סמך', { as: 'gov', ag: 'משרד ממשלתי', bs: 'gov', bg: 'יחידת סמך' }], ['אשכול נמוך מול גבוה', { as: 'local', ac: 'low', bs: 'local', bc: 'high' }], ['עיריות מול מועצות אזוריות', { as: 'local', ag: 'עירייה', bs: 'local', bg: 'מועצה אזורית' }], ['הצפון מול הדרום', { as: 'local', ad: 'הצפון', bs: 'local', bd: 'הדרום' }]];
function Duel({ db, q, set, y }: P) {
  const A = safe({ s: q.as, g: q.ag, d: q.ad, c: q.ac, v: q.av }), B = safe({ s: q.bs, g: q.bg, d: q.bd, c: q.bc, v: q.bv }), a = pick(db, A, y), b = pick(db, B, y), both = a.filter((x) => b.includes(x)).length, rows = duel(db, a, b, y), na = named(A), same = na === named(B), nb = same ? `${named(B)} (ב׳)` : named(B), pct = rows.filter((r) => metric(db, r.m).unit === 'pct' && r.a.v != null && r.b.v != null);
  const put = (k: 'a' | 'b') => (x: Partial<Who>) => set(Object.fromEntries(Object.entries(x).map(([f, v]) => [k + f, v])) as Partial<Q>), verdict = (p: number | null) => (both ? 'הקבוצות חופפות' : p == null ? 'מעט מדי רשויות' : p < 0.004 ? 'הבדל ברור' : p < 0.05 ? 'ייתכן הבדל' : 'אין ראיה להבדל');
  type R = (typeof rows)[number]; const num = (k: 'a' | 'b', f: 'v' | 'med', h: string): Col<R> => ({ key: k + f, head: h, num: true, sort: (r) => r[k][f], csv: (r) => r[k][f], cell: (r) => fmt(r[k][f], metric(db, r.m).unit) });
  return <>
    <div className="chips" style={{ marginTop: 0 }}><span className="small">השוואות מוכנות:</span>{PAIRS.map(([n, x]) => <button key={n} type="button" className="chip" onClick={() => set({ ...all, ...x })}>{n}</button>)}</div>
    <div className="grid g2" style={{ marginTop: 14 }}>{([['a', A, a, 'c1', 'קבוצה א׳'], ['b', B, b, 'c2', 'קבוצה ב׳']] as const).map(([k, w, l, c, n]) => <fieldset key={k} className="card" style={{ borderTop: `4px solid var(--${c})` }}><legend className="sr">{n}</legend><h2 style={{ fontSize: '1.15rem' }}>{n}: {named(w)}</h2><p className="small muted">{plural(l.length, 'רשות אחת', 'רשויות')}, {l.filter((x) => db.fact(x.id, y)?.r != null).length} דיווחו ב־{y}</p><div className="bar" style={{ margin: '12px 0 0', padding: 12 }}><WhoPicker db={db} w={w} on={put(k)} tag={k === 'a' ? ', א׳' : ', ב׳'} /></div></fieldset>)}</div>
    {both > 0 && <Why><b>{plural(both, 'רשות אחת נמצאת', 'רשויות נמצאות')} בשתי הקבוצות.</b> לכן אפשר לקרוא את המספרים, אבל אי אפשר לבדוק אם ההבדל מקרי.</Why>}
    {!rows.length ? <p className="empty">אין נתונים להשוואה בשנה הזו.</p> : <>
      {pct.length > 0 && <div style={{ marginTop: 18 }}><Chart title={`שתי הקבוצות זו מול זו, ${y}`} sub="שיעורים מכלל הבקשות בכל קבוצה" file={`duel-${y}`} level={2} height={pct.length * 46 + 30} legend={[{ name: na, color: 'c1' }, { name: nb, color: 'c2' }]} table={[['מדד', na, nb], ...pct.map((r) => [metric(db, r.m).name, fmt(r.a.v, 'pct'), fmt(r.b.v, 'pct')])]}
        option={() => ({ grid: { left: 40, right: 8, top: 4, bottom: 4, containLabel: true }, tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(120,140,160,.12)' } }, ...tip(), formatter: (p: unknown) => { const r = pct[(p as { dataIndex: number }[])[0].dataIndex]; return `<b>${esc(metric(db, r.m).name)}</b>${tipRow(css('c1'), na, fmt(r.a.v, 'pct'))}${tipRow(css('c2'), nb, fmt(r.b.v, 'pct'))}`; } },
          xAxis: { type: 'value', inverse: true, min: 0, max: 1, ...axisStyle(), axisLabel: { show: false } }, yAxis: { type: 'category', position: 'right', inverse: true, data: pct.map((r) => metric(db, r.m).name), ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, color: css('ink'), width: innerWidth < 560 ? 110 : 210, overflow: 'break' } },
          series: (['a', 'b'] as const).map((k, i) => ({ type: 'bar', barWidth: 14, barGap: '15%', itemStyle: { color: css(i ? 'c2' : 'c1'), borderRadius: [4, 0, 0, 4] }, label: { show: true, position: 'left', color: css('ink'), fontFamily: 'Heebo', fontSize: 12, formatter: (p: { dataIndex: number }) => fmt(pct[p.dataIndex][k].v, 'pct') }, data: pct.map((r) => r[k].v) })) }) as unknown as EChartsOption} /></div>}
      <Section title="כל המדדים" sub="הערך של הקבוצה הוא סכום כל הבקשות שלה. החציון הוא הערך של הרשות האמצעית."><Table rows={rows} caption="השוואה בין שתי הקבוצות" name={`duel-${y}`} cols={[{ key: 'm', head: 'מדד', th: true, cell: (r) => metric(db, r.m).name, csv: (r) => metric(db, r.m).name }, num('a', 'v', 'א׳'), num('b', 'v', 'ב׳'), num('a', 'med', 'חציון א׳'), num('b', 'med', 'חציון ב׳'), { key: 'n', head: 'רשויות שנכללו', num: true, csv: (r) => `${r.a.n} / ${r.b.n}`, cell: (r) => `${r.a.n} / ${r.b.n}` }, { key: 'p', head: 'האם זה מקרי?', sort: (r) => (both ? null : r.p), csv: (r) => `${verdict(r.p)}${r.p == null || both ? '' : ` (p=${r.p.toFixed(4)})`}`, cell: (r) => { const v = verdict(r.p); return <>{v === 'הבדל ברור' ? <span className="tag warn">{v}</span> : v === 'ייתכן הבדל' ? <span className="tag">{v}</span> : <span className="miss">{v}</span>}{r.p != null && !both && <small className="muted"> {r.p < 0.001 ? 'p<0.001' : `p=${r.p.toFixed(3)}`}</small>}</>; } }]} /></Section>
      <Why>המבחן הוא מאן־ויטני: הוא משווה את הדירוג של הרשויות, וכל רשות נספרת פעם אחת בלי קשר לגודלה. כיוון שנבדקים {rows.length} מדדים יחד, ״הבדל ברור״ מסומן רק כש־p קטן מ־0.004. בשיעורים נכללו רשויות עם 10 בקשות לפחות.</Why></>}
  </>;
}

const PL = ['per10k', 'requests', 'given', 'refused', 't30', 't120p', 'open', 'told'];
function Place({ db, q, set, list, y, who }: P) {
  const m = PL.includes(q.m) ? q.m : 'given', told = m === 'told', name = told ? 'שיעור הרשויות שדיווחו' : metric(db, m).name, unit: Unit = told ? 'pct' : metric(db, m).unit, [sel, setSel] = useState<[string, string] | null>(null);
  const X: Record<string, [string, (b: Body) => boolean][]> = { cluster: Object.entries(CLUSTERS).map(([k, [t]]) => [t, (b) => inCluster(b, k)]), size: PEOPLE.map(([k, lo, hi]) => [`${k} תושבים`, (b) => b.pop != null && b.pop >= lo && b.pop < hi]), group: GROUPS.slice(7).map((g) => [PLURAL[g], (b) => b.group === g]) };
  const cols = X[q.x] ?? X.cluster, ds = [...new Set(list.map((b) => b.district).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'he'));
  const cell = (a: Body[]) => { const has = a.filter((b) => (told ? true : value(db, m, b.id, y) != null)); return { a, n: has.length, v: !a.length ? null : told ? a.filter((b) => db.fact(b.id, y)?.r != null).length / a.length : groupValue(db, m, a.map((b) => b.id), y).v }; };
  const rows = [...ds.map((d) => ({ d, a: list.filter((b) => b.district === d) })), { d: 'כל המחוזות', a: list }].map((r) => ({ d: r.d, cells: [...cols.map(([, f]) => cell(r.a.filter(f))), cell(r.a)] })), heads = [...cols.map(([t]) => t), 'סך הכול'];
  const vals = rows.slice(0, -1).flatMap((r) => r.cells.slice(0, -1)).filter((c) => c.v != null && c.n >= 3).map((c) => c.v!), lo = Math.min(...vals), hi = Math.max(...vals), tone = (v: number) => Math.round(6 + (Math.max(0, Math.min(1, hi > lo ? (v - lo) / (hi - lo) : 0))) * 42);
  const open = sel && rows.find((r) => r.d === sel[0])?.cells[heads.indexOf(sel[1])], csv: Cell[][] = [['מחוז', ...heads.flatMap((h) => [h, `${h}: רשויות`])], ...rows.map((r) => [r.d, ...r.cells.flatMap((c) => [c.v, c.n])])];
  return <>
    <div className="bar" style={{ marginTop: 0 }}><Select label="מדד" value={m} onChange={(x) => set({ m: x })}>{PL.map((x) => <option key={x} value={x}>{x === 'told' ? 'שיעור הרשויות שדיווחו' : metric(db, x).name}</option>)}</Select><Select label="מחוז מול" value={q.x in X ? q.x : 'cluster'} onChange={(x) => { setSel(null); set({ x }); }}><option value="cluster">אשכול חברתי־כלכלי</option><option value="size">מספר תושבים</option><option value="group">סוג הרשות</option></Select></div>
    <div className="card chart"><header><div><h2 style={{ fontSize: '1.15rem' }}>{name}, {y}</h2><p>{who}. צבע כהה יותר: ערך גבוה יותר. לחיצה על תא מציגה את הרשויות שבו.</p></div><div className="acts"><button type="button" className="btn mini" onClick={() => saveCsv(csv, `place-${m}-${y}`)}>נתונים</button></div></header>
      <div className="tw" tabIndex={0} role="region" aria-label={`${name} לפי מחוז`}><table className="heat"><caption className="sr">{name} לפי מחוז, {y}</caption><thead><tr><th scope="col">מחוז</th>{heads.map((h) => <th key={h} scope="col" className="n">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.d}><th scope="row">{r.d}</th>{r.cells.map((c, i) => <td key={i} className="n" style={c.v != null && c.n >= 3 ? { background: `color-mix(in srgb, var(--c1) ${tone(c.v)}%, transparent)` } : undefined}>{!c.a.length ? <span className="miss">אין רשויות</span> : <button type="button" className="cellb" aria-pressed={sel?.[0] === r.d && sel[1] === heads[i]} aria-label={`${r.d}, ${heads[i]}: ${c.v == null ? 'אין נתון' : fmt(c.v, unit)}. הצגת הרשויות`} onClick={() => setSel([r.d, heads[i]])}>{c.v == null ? 'אין נתון' : fmt(c.v, unit)}</button>}{c.a.length > 0 && <small style={{ display: 'block' }}>n={c.n}</small>}</td>)}</tr>)}</tbody></table></div>
      <footer>n הוא מספר הרשויות עם נתון. תאים עם פחות משלוש רשויות לא נצבעים, כי רשות אחת קובעת בהם את הערך.</footer></div>
    {open && sel && <div className="card" style={{ marginTop: 16 }} aria-live="polite"><h3>{sel[0]}, {sel[1]}: {plural(open.a.length, 'רשות אחת', 'רשויות')}</h3><p className="small" style={{ marginTop: 8 }}>{[...open.a].sort((a, b) => nm(a).localeCompare(nm(b), 'he')).map((b, i) => { const v = told ? null : value(db, m, b.id, y)?.v; return <span key={b.id}>{i > 0 && ' · '}<Link to={to(b, y)}>{nm(b)}</Link> <span className="muted">({told ? (db.fact(b.id, y)?.r != null ? 'דיווחה' : 'לא דיווחה') : v == null ? 'אין נתון' : fmt(v, unit)})</span></span>; })}</p></div>}
  </>;
}

function Load({ db, list, who, y }: P) {
  const go = useNavigate(), pts = useMemo(() => loadPairs(db, list), [db, list]), bins = loadBins(pts), r = loadCorr(pts), ci = r == null ? null : corrCI(r, pts.length), sure = ci && ci[0] * ci[1] > 0, n2 = (v: number) => `⁦${v.toFixed(2)}⁩`, shown = pts.filter((p) => p.g <= 3), emp = list.flatMap((b) => { const f = db.fact(b.id, y); return f?.emp && f.emp >= 100 && f.r ? [{ b, v: (f.r / f.emp) * 1000, r: f.r, e: f.emp }] : []; }).sort((a, b) => b.v - a.v);
  if (pts.length < 10) return <p className="empty">יש רק {pts.length} מקרים של רשות עם 30 בקשות לפחות בשתי שנים רצופות. כדאי להרחיב את הבחירה.</p>;
  return <>
    <div className="grid g2" style={{ marginTop: 16 }}>
      <BarCard title="באיזה חלק מהמקרים המענה האט?" sub="לפי השינוי במספר הבקשות לעומת השנה הקודמת" file="load" unit="pct" max={1} level={2} rows={bins.map((b) => ({ key: b.k, label: `מספר הבקשות ${b.k}`, v: b.worse, small: plural(b.n, 'מקרה אחד', 'מקרים') }))} note="מענה האט: חלק התשובות שניתנו בתוך 30 יום ירד לעומת השנה הקודמת." />
      <Chart title="כל המקרים" sub={`כל נקודה: רשות בשנה מסוימת. ${who}`} file="load-all" level={2} height={360} table={[['רשות', 'שנה', 'שינוי בבקשות', 'שינוי במענה בתוך 30 יום, נק׳ אחוז'], ...pts.map((p) => [nm(p.b), p.y, `${Math.round(p.g * 100)}%`, (p.d * 100).toFixed(1)])]} onClick={(p) => { const id = (p.data as { id?: string })?.id; if (id) go(`/authority/${id}`); }} note={pts.length > shown.length ? `${plural(pts.length - shown.length, 'מקרה אחד', 'מקרים')} עם עלייה של יותר מ־300% בטבלה בלבד.` : undefined}
        option={() => ({ grid: { left: 12, right: 22, top: 30, bottom: 30, containLabel: true }, tooltip: { trigger: 'item', ...tip(), formatter: (p: unknown) => { const d = (p as { data: { id: string; y: number; value: number[] } }).data; return `<b>${esc(db.byId.get(d.id)!.name)}, ${d.y}</b>${tipRow('transparent', 'שינוי בבקשות', signed(d.value[0], 'pct') + '%')}${tipRow('transparent', 'שינוי במענה, נק׳ אחוז', signed(d.value[1], 'pct'))}`; } },
          xAxis: { type: 'value', name: 'שינוי במספר הבקשות', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${Math.round(v * 100)}%` } }, yAxis: { type: 'value', min: -1, max: 1, interval: 0.5, name: 'שינוי במענה', nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${Math.round(v * 100)}` } },
          series: [{ type: 'scatter', symbolSize: 8, itemStyle: { color: css('c1'), opacity: 0.6, borderColor: css('card'), borderWidth: 0.8 }, data: shown.map((p) => ({ id: p.b.id, y: p.y, value: [p.g, p.d] })) }] }) as unknown as EChartsOption} />
    </div>
    <Why>{r != null && ci && <>מתאם ספירמן: <b>{n2(r)}</b>, רווח סמך של 95%: {n2(ci[0])} עד {n2(ci[1])}, על פני {pts.length} מקרים. {sure ? `הקשר ${r > 0 ? 'חיובי' : 'שלילי'}${Math.abs(r) < 0.4 ? ' וחלש' : ''}: כשמספר הבקשות עולה, המענה נוטה ${r > 0 ? 'דווקא להשתפר' : 'להאט'}.` : 'הרווח כולל את האפס, ולכן אין ראיה לקשר.'} </>}אותה רשות מופיעה בכמה שנים, ולכן הרווח האמיתי רחב מעט יותר.</Why>
    {emp.length >= 5 && <div style={{ marginTop: 18 }}><BarCard title={`בקשות ל־1,000 עובדים, ${y}`} sub="גופי ממשלה עם 100 עובדים לפחות, לפי מספר העובדים שדיווחו" file={`per-employee-${y}`} unit="rate" rows={emp.slice(0, 15).map((x) => ({ key: x.b.id, label: nm(x.b), v: x.v, small: `${int(x.r)} בקשות, ${int(x.e)} עובדים`, to: to(x.b, y) }))} note="מספר העובדים הוא של הגוף כולו. מספר העובדים שמטפלים בבקשות מידע לא פורסם." /></div>}
  </>;
}

function Money({ db, list, y, who }: P) {
  const ys = db.years, S = ys.map((yy) => { const f = list.flatMap((b) => { const x = db.fact(b.id, yy); return x ? [x] : []; }), fee = feeYear(f), n = (a: typeof f, k: 'xa') => a.reduce((s, x) => s + (x[k] ?? 0), 0), a = f.filter((x) => x.xa != null); return { yy, ...fee, stop: groupValue(db, 'fee_stop', list.map((b) => b.id), yy).v, against: a.length ? n(a, 'xa') : null }; });
  const odd = S.flatMap((x) => x.out).sort((a, b) => b.y - a.y || (b.fr ?? 0) - (a.fr ?? 0)), has = S.filter((x) => x.avg != null), cost = S.filter((x) => x.against != null), top = list.flatMap((b) => { const f = db.fact(b.id, y); return f?.fs ? [{ b, v: f.fs, n: f.fr ?? null }] : []; }).sort((a, b) => b.v - a.v), pay = list.flatMap((b) => { const f = db.fact(b.id, y); return f?.xa ? [{ b, v: f.xa }] : []; }).sort((a, b) => b.v - a.v);
  if (!has.length && !cost.length) return <p className="empty">אין נתונים על אגרות או הוצאות לבחירה הזו.</p>;
  return <>
    <div className="grid g2" style={{ marginTop: 16 }}>
      {has.length > 0 && <Lines title="בכמה מהבקשות נגבתה אגרה?" sub={who} file="fee-share" unit="pct" level={2} years={has.map((x) => x.yy)} lines={[{ name: 'נגבתה אגרה', data: has.map((x) => x.share) }, { name: 'הטיפול הופסק כי האגרה לא שולמה', data: has.map((x) => x.stop) }]} />}
      {has.length > 0 && <Lines title="האגרה הממוצעת לבקשה" sub="בבקשות שנגבתה בהן אגרה" file="fee-average" unit="ils" level={2} years={has.map((x) => x.yy)} lines={[{ name: 'שקלים לבקשה', data: has.map((x) => x.avg) }]} note={`סך האגרות ב־${has.at(-1)!.yy}: ${fmt(has.at(-1)!.sum, 'ils')}.`} />}
      <BarCard title={`מי גבה הכי הרבה אגרות ב־${y}?`} file={`fees-${y}`} unit="ils" level={2} rows={top.slice(0, 10).map((x) => ({ key: x.b.id, label: nm(x.b), v: x.v, small: x.n && x.v / x.n >= 5 ? `${plural(x.n, 'בקשה אחת', 'בקשות')}, ${fmt(x.v / x.n, 'ils')} בממוצע` : 'מספר הבקשות חסר או לא סביר', to: to(x.b, y) }))} />
      <BarCard title={`הוצאות משפט שנפסקו נגד הרשות, ${y}`} file={`costs-${y}`} unit="ils" level={2} rows={pay.slice(0, 10).map((x) => ({ key: x.b.id, label: nm(x.b), v: x.v, to: to(x.b, y) }))} note={cost.length ? `שנים שיש בהן נתון: ${cost.map((x) => `${x.yy} (${fmt(x.against, 'ils')})`).join(', ')}.` : 'הנתון לא פורסם לבחירה הזו.'} />
    </div>
    <Why>{odd.length > 0 && <>{plural(odd.length, 'דיווח אחד לא נכלל', 'דיווחים לא נכללו')} בשיעור ובממוצע, כי מספר הבקשות שנגבתה בהן אגרה גדול ממספר הבקשות שהוגשו, או שהאגרה הממוצעת נמוכה מ־5 ₪. ייתכן שהמספרים הוחלפו זה בזה, או שנרשם התעריף במקום הסכום: {odd.slice(0, 4).map((x) => `${nm(db.byId.get(x.id)!)} (${x.y})`).join(', ')}{odd.length > 4 && ` ועוד ${odd.length - 4}`}. </>}הנתונים אינם מפרידים בין אגרת בקשה, אגרת טיפול ואגרת הפקה, ולכן אין להשוות את הממוצע לתעריף שבתקנות.</Why>
  </>;
}

function Topics({ q, set, db }: P) {
  const a = useFile('answers');
  const T = useMemo(() => { if (!a.data) return null; const docs = a.data.docs.filter((d) => d.k === 'a' && d.d && realTopics(d.p)), auto = a.data.docs.filter((d) => d.k === 'a' && d.p?.length && !realTopics(d.p)).length, ys = Array.from({ length: LATEST - 2017 }, (_, i) => 2018 + i), base = ys.map((y) => docs.filter((d) => +d.d!.slice(0, 4) === y).length), ids = Object.keys(a.data.topics), rows = ids.map((id) => { const x = docs.filter((d) => d.p!.includes(id)); return { id, name: a.data!.topics[id], n: x.length, by: ys.map((y, i) => (base[i] ? x.filter((d) => +d.d!.slice(0, 4) === y).length / base[i] : null)) }; }).filter((r) => r.n >= 60).sort((p, r) => r.n - p.n); return { docs, ys, base, rows, auto }; }, [a.data]);
  if (!a.data || !T) return <Loading what="התשובות" error={a.error} retry={a.retry} />;
  const t = T.rows.find((r) => r.id === q.p) ?? T.rows[0], top = Math.max(...T.rows.flatMap((r) => r.by.map((v) => v ?? 0))), rec = (r: (typeof T.rows)[number], i: number) => { const s = r.by.slice(i, i + 3) as number[], w = T.base.slice(i, i + 3); return s.reduce((x, v, k) => x + v * w[k], 0) / w.reduce((x, v) => x + v, 0); }, shift = T.rows.map((r) => ({ r, d: rec(r, 5) - rec(r, 2) })).sort((x, z) => z.d - x.d);
  const who = new Map<string, [number, number]>(); for (const d of T.docs) for (const o of d.o ?? []) { const w = who.get(o) ?? [0, 0]; w[1]++; if (d.p!.includes(t.id)) w[0]++; who.set(o, w); }
  const pub = [...who].filter(([, w]) => w[0]).sort((x, z) => z[1][0] - x[1][0]).slice(0, 10), off = (o: string) => { const x = a.data!.offices[o], b = x?.[0] ? db.byId.get(x[0]) : null; return { label: b ? nm(b) : x?.[1] ?? o, to: b ? `/authority/${b.id}` : undefined }; };
  return <>
    <Why>בין 2020–2022 ל־2023–2025 גדל במיוחד חלקם של הנושאים <b>{shift.slice(0, 2).map((x) => `${x.r.name} (${signed(x.d, 'pct')} נק׳ אחוז)`).join(' ו')}</b>, וקטן חלקם של <b>{shift.slice(-2).reverse().map((x) => `${x.r.name} (${signed(x.d, 'pct')})`).join(' ו')}</b>. אלה תשובות שהרשויות בחרו לפרסם, ולא כל הבקשות, ולכן שינוי יכול לנבוע גם מרשות אחת שהתחילה או הפסיקה לפרסם. {int(T.auto)} תשובות ישנות לא נכללו, כי במקור מופיעים בכולן אותם ארבעה נושאים, בלי קשר לתוכן.</Why>
    <div className="card chart" style={{ marginTop: 16 }}><header><div><h2 style={{ fontSize: '1.15rem' }}>הנושאים לאורך השנים</h2><p>החלק מהתשובות שפורסמו בכל שנה. תשובה יכולה לקבל כמה נושאים. לחיצה על נושא מציגה מי פרסם.</p></div><div className="acts"><button type="button" className="btn mini" onClick={() => saveCsv([['נושא', 'תשובות', ...T.ys], ...T.rows.map((r) => [r.name, r.n, ...r.by])], 'topics')}>נתונים</button></div></header>
      <div className="tw" tabIndex={0} role="region" aria-label="נושאים לפי שנה" style={{ '--h': '560px' } as React.CSSProperties}><table className="heat"><caption className="sr">החלק של כל נושא בתשובות, לפי שנה</caption><thead><tr><th scope="col">נושא</th><th scope="col" className="n">תשובות</th>{T.ys.map((y, i) => <th key={y} scope="col" className="n">{y}<small className="muted" style={{ display: 'block', fontWeight: 400 }}>n={int(T.base[i])}</small></th>)}</tr></thead>
        <tbody>{T.rows.map((r) => <tr key={r.id}><th scope="row"><button type="button" className="cellb" style={{ textAlign: 'start', fontWeight: r.id === t.id ? 800 : 500 }} aria-pressed={r.id === t.id} onClick={() => set({ p: r.id })}>{r.name}</button></th><td className="n">{int(r.n)}</td>{r.by.map((v, i) => <td key={i} className="n" style={v ? { background: `color-mix(in srgb, var(--c1) ${Math.round((v / top) * 45)}%, transparent)` } : undefined}>{fmt(v, 'pct')}</td>)}</tr>)}</tbody></table></div></div>
    <div className="grid g2" style={{ marginTop: 18 }}><Lines title={`${t.name}: החלק מכל התשובות`} file={`topic-${t.id}`} unit="pct" level={2} years={T.ys} lines={[{ name: t.name, data: t.by }]} />
      <BarCard title={`מי פרסם תשובות בנושא ${t.name}?`} file={`topic-${t.id}-who`} unit="count" level={2} rows={pub.map(([o, w]) => ({ key: o, ...off(o), v: w[0], small: `${fmt(w[0] / w[1], 'pct')} מהתשובות שלו` }))} note={<Link to={`/answers?p=${E(t.name)}`}>לכל התשובות בנושא</Link>} /></div>
  </>;
}

function Report({ db, list, who }: P) {
  const years = db.years.filter((y) => db.bodies.some((b) => b.sector === 'local' && db.fact(b.id, y)?.r != null)), R = reporting(db, list, years), N = years.length; type X = (typeof R.rows)[number];
  const streak = (r: X) => { let k = 0; for (let i = N - 1; i >= 0 && !r.on[i]; i--) k++; return k; };
  return <>
    <div className="grid g2" style={{ marginTop: 16 }}><BarCard title="בכמה שנים דיווחה כל רשות?" sub={`${who}, ${years[0]}–${years.at(-1)}`} file="reporting" unit="count" level={2} rows={R.hist.map((v, i) => ({ key: String(i), label: i === 0 ? 'באף שנה' : i === N ? `בכל ${N} השנים` : i === 1 ? 'בשנה אחת' : `ב־${i} שנים`, v, color: i === 0 ? 'c2' : 'c1' })).reverse()} /><Lines title="שיעור הרשויות שדיווחו" sub={who} file="reporting-years" unit="pct" level={2} years={years} lines={[{ name: 'דיווחו', data: years.map((_, i) => R.rows.filter((r) => r.on[i]).length / R.rows.length) }]} /></div>
    <Section title="רשות אחר רשות" sub="הרשויות שחסר אצלן הכי הרבה מופיעות ראשונות."><Table rows={R.rows} caption="דיווח לפי רשות ושנה" name="reporting" first="n" dir={1} cols={[{ key: 'b', head: 'רשות', th: true, sort: (r) => nm(r.b), cell: (r) => <Link to={`/authority/${r.b.id}`}>{nm(r.b)}</Link> }, { key: 'd', head: 'מחוז', sort: (r) => r.b.district ?? '', cell: (r) => r.b.district }, { key: 'c', head: 'אשכול', num: true, sort: (r) => r.b.cluster ?? null, cell: (r) => r.b.cluster ?? '—' }, { key: 'n', head: 'שנים שדווחו', num: true, sort: (r) => r.n, cell: (r) => `${r.n} מתוך ${N}` }, { key: 'k', head: 'שנים חסרות ברצף עד היום', num: true, sort: streak, cell: streak }, ...years.map((y, i): Col<X> => ({ key: String(y), head: String(y), csv: (r) => (r.on[i] ? 'כן' : 'לא'), cell: (r) => (r.on[i] ? <span style={{ color: 'var(--ok)', fontWeight: 700 }}>כן</span> : <span className="miss">לא</span>) }))]} /></Section>
    <Why>״לא״ פירושו שאין מספר בקשות לרשות בקובץ המרכזי של היחידה לאותה שנה. ייתכן שהרשות פרסמה דוח באתר שלה.</Why>
  </>;
}

function File({ db, q, set, list, who }: P) {
  const F = useMemo(() => fields(db), [db]), on = q.f.split(',').filter((k) => F.some((f) => f.k === k)), use = F.filter((f) => on.includes(f.k)), a = Math.min(+q.from || 2021, +q.to || LATEST), z = Math.max(+q.from || 2021, +q.to || LATEST), ys = db.years.filter((y) => y >= a && y <= z && list.some((b) => db.fact(b.id, y)));
  const rows = useMemo(() => list.flatMap((b) => ys.flatMap((y): Cell[][] => { const f = db.fact(b.id, y); return f ? [[b.id, b.name, b.sector === 'gov' ? 'ממשלה' : 'מקומי', b.group, b.district ?? null, b.pop ?? null, b.cluster ?? null, y, f.r != null ? 'כן' : 'לא', ...use.map((u) => u.of(f, b, db, y))]] : []; })), [db, list, q.f, a, z]); // eslint-disable-line
  const base: [string, string][] = [['מזהה', 'מזהה קבוע של הרשות'], ['שם הרשות', ''], ['מגזר', 'ממשלה או מקומי'], ['סוג', 'סוג הרשות'], ['מחוז', 'לפי הלמ״ס, ברשויות מקומיות בלבד'], ['תושבים', 'סוף 2024, הלמ״ס'], ['אשכול', 'אשכול חברתי־כלכלי 1–10, מדד 2021 של הלמ״ס'], ['שנה', 'שנת הדיווח'], ['דיווחה', 'האם דווח מספר הבקשות באותה שנה']], head: Cell[] = [...base.map(([n]) => n), ...use.map((u) => u.name)], out: Cell[][] = [head, ...rows], title = `${who}, ${a}–${z}`;
  const book: Cell[][] = [['שדה', 'הסבר', 'ערכים מלאים', 'ערכים חסרים'], ...head.map((h, i): Cell[] => { const n = rows.filter((r) => r[i] != null).length; return [h, i < base.length ? base[i][1] : use[i - base.length].def, n, rows.length - n]; })], about = (): Cell[][] => [['פרט', 'ערך'], ['הבחירה', title], ['שורות', rows.length], ['ציטוט', citation(`קובץ מחקר: ${who}`, `${a}–${z}`)], ['מקור', 'הדוחות השנתיים וקובצי הנתונים של היחידה הממשלתית לחופש המידע'], ['ערך ריק', 'הנתון לא דווח או אינו רלוונטי. אין לקרוא אותו כאפס'], ['מעמד', 'אתר לא רשמי. לפני פרסום כדאי לבדוק מול המקור']];
  const flip = (k: string) => set({ f: (on.includes(k) ? on.filter((x) => x !== k) : [...on, k]).join(',') || 'requests' }), sets = [...new Set(F.map((f) => f.set))];
  return <>
    <div className="bar" style={{ marginTop: 0 }}><Select label="משנת" value={a} onChange={(x) => set({ from: x })}><YearOptions years={db.years} /></Select><Select label="עד שנת" value={z} onChange={(x) => set({ to: x })}><YearOptions years={db.years} /></Select><div className="row"><button type="button" className="btn mini" onClick={() => set({ f: F.map((f) => f.k).join(',') })}>כל השדות</button><button type="button" className="btn mini" onClick={() => set({ f: D.f })}>בחירה מומלצת</button></div></div>
    <div className="grid g3">{sets.map((s) => <fieldset key={s} className="card"><legend className="sr">{s}</legend><h3>{s}</h3><div style={{ display: 'grid', gap: 2, marginTop: 8 }}>{F.filter((f) => f.set === s).map((f) => <label key={f.k} className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 28 }} title={f.def}><input type="checkbox" checked={on.includes(f.k)} onChange={() => flip(f.k)} />{f.name}</label>)}</div></fieldset>)}</div>
    <div className="card" style={{ marginTop: 18 }}><div className="row between"><div><h2 style={{ fontSize: '1.15rem' }}>הקובץ שלך</h2><p role="status">{title}. <b>{plural(rows.length, 'שורה אחת', 'שורות')}</b>, {head.length} עמודות. כל שורה היא רשות בשנה אחת.</p></div><div className="row"><button type="button" className="btn" disabled={!rows.length} onClick={() => saveXlsx(out, 'foi-research', [{ name: 'מילון שדות', rows: book }, { name: 'על הקובץ', rows: about() }])}>הורדת Excel עם מילון</button><button type="button" className="btn" disabled={!rows.length} onClick={() => saveCsv(out, 'foi-research')}>הורדת CSV</button><button type="button" className="btn" onClick={() => saveCsv(book, 'foi-codebook')}>מילון השדות</button></div></div>
      <p className="small muted" style={{ marginTop: 10 }}>תצוגה מקדימה, 8 השורות הראשונות:</p>
      <div className="tw" tabIndex={0} role="region" aria-label="תצוגה מקדימה של הקובץ" style={{ marginTop: 6 }}><table><caption className="sr">תצוגה מקדימה</caption><thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{rows.slice(0, 8).map((r, i) => <tr key={i}>{r.map((c, j) => (j === 1 ? <th key={j} scope="row">{c}</th> : <td key={j} className={typeof c === 'number' ? 'n' : undefined}>{c == null ? <span className="miss">ריק</span> : c}</td>))}</tr>)}</tbody></table></div></div>
    <Why>תאים ריקים הם נתונים שלא דווחו, ואין לקרוא אותם כאפס. למי שצריך את כל הנתונים הגולמיים, כולל עתירות, תלונות ופסקי דין, יש קבצים מלאים ב<Link to="/data">מקורות והורדות</Link>.</Why>
  </>;
}
