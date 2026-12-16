import { useMemo, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { EChartsOption } from 'echarts';
import { axisStyle, BarCard, Chart, css, esc, Lines, tip, tipRow, SERIES } from '../components/Chart';
import { Loading, PageHead, Section, Seg, Select, ShareButton, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { LATEST, SECTOR, useDb, useFile, type Db } from '../lib/data';
import { fmt, int } from '../lib/format';
import { metric, value } from '../lib/metrics';
import { corrCI, kmeans, limits, mean, ranks, sd, spearman, trend, twoShares } from '../lib/stats';
import { normalize } from '../search/engine.js';
import type { Body, Sector } from '../lib/types';

const TOOLS = [['outliers', 'חריגים'], ['changes', 'שינויים'], ['trends', 'מגמות'], ['corr', 'קשרים'], ['pareto', 'ריכוז'], ['clusters', 'קבוצות דומות'], ['season', 'עונתיות'], ['words', 'מילים']] as const;
const SHARE = ['refused', 'given', 'full', 'partial', 'open', 't30', 't60p', 't120p', 'fee_stop', 'applicant_stop', 'justified'];
const MONTHS = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
const FULL = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const nm = (b: Body) => b.short ?? b.name;
const Why = ({ children }: { children: ReactNode }) => <p className="note" style={{ marginTop: 16 }}>{children}</p>;
type P = { db: Db; list: Body[]; y: number; m: string; m2: string; sec: Sector; set: (p: Record<string, string>) => void; t: string };

export default function Lab() {
  usePageTitle('מעבדת מחקר');
  const db = useDb(), [q, set] = useQuery({ t: 'outliers', s: 'gov', y: String(LATEST), m: 'refused', m2: 't30', q: '' }), sec = q.s as Sector, y = +q.y, list = useMemo(() => db.bodies.filter((b) => b.sector === sec), [db, sec]);
  const m = SHARE.includes(q.m) ? q.m : 'refused', needM = ['outliers', 'changes', 'trends', 'corr'].includes(q.t), needY = ['outliers', 'changes', 'corr', 'pareto', 'clusters'].includes(q.t), needS = !['season', 'words'].includes(q.t), p: P = { db, list, y, m, m2: q.m2, sec, set: set as P['set'], t: q.q };
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="מעבדת מחקר">בדיקות סטטיסטיות מוכנות, למי שרוצה לדעת אם הבדל הוא ממשי או מקרי. כל בדיקה מציגה כמה רשויות נכללו ומה אי אפשר להסיק ממנה.</PageHead>
      <div style={{ marginTop: 20 }}><Seg label="סוג הבדיקה" value={q.t} onChange={(t) => set({ t }, true)} options={TOOLS} /></div>
      {(needM || needY || needS) && <div className="bar" style={{ marginTop: 14 }}>
        {needS && <Seg label="סוג הרשויות" value={sec} onChange={(s) => set({ s })} options={[['gov', SECTOR.gov], ['local', SECTOR.local]]} />}
        {needM && <Select label="מדד" value={m} onChange={(x) => set({ m: x })}>{SHARE.filter((x) => sec === 'gov' || x !== 'justified').map((x) => <option key={x} value={x}>{metric(db, x).name}</option>)}</Select>}
        {needY && <Select label="שנה" value={y} onChange={(x) => set({ y: x })}><YearOptions years={db.years.filter((x) => q.t !== 'changes' || x > db.years[0])} /></Select>}<ShareButton /></div>}
      {q.t === 'outliers' && <Outliers {...p} />}{q.t === 'changes' && <Changes {...p} />}{q.t === 'trends' && <Trends {...p} />}{q.t === 'corr' && <Corr {...p} />}{q.t === 'pareto' && <Pareto {...p} />}{q.t === 'clusters' && <Clusters {...p} />}{q.t === 'season' && <Season />}{q.t === 'words' && <Words {...p} />}
      <Section title="לפני שמסיקים מסקנות"><ul className="facts"><li>קשר בין שני מספרים אינו מוכיח שאחד גורם לשני.</li><li>הנתונים הם דיווח עצמי של הרשויות. חריגה יכולה לנבוע מדרך הרישום ולא מהטיפול בבקשות.</li><li>כשבודקים הרבה רשויות יחד, חלק מהחריגות יופיעו במקרה. לכן מוצגים כאן ספים מחמירים.</li><li>רשויות מקבלות בקשות מסוג שונה. שיעור דחייה גבוה בגוף ביטחוני אינו דומה לשיעור כזה במשרד אזרחי.</li></ul></Section>
    </div>
  );
}

function Outliers({ db, list, y, m }: P) {
  const go = useNavigate(), M = metric(db, m), pts = list.flatMap((b) => { const v = value(db, m, b.id, y); return v && v.d >= 10 ? [{ b, ...v }] : []; }), n = pts.reduce((s, p) => s + p.d, 0), avg = n ? pts.reduce((s, p) => s + p.n, 0) / n : 0;
  const rows = pts.map((p) => { const a = limits(avg, p.d, 1.96), c = limits(avg, p.d, 3.09); return { ...p, z: (p.v - avg) / Math.sqrt((avg * (1 - avg)) / p.d), lvl: p.v < c[0] || p.v > c[1] ? 2 : p.v < a[0] || p.v > a[1] ? 1 : 0 }; }), far = rows.filter((r) => r.lvl === 2), xs = Array.from({ length: 60 }, (_, i) => 10 * (Math.max(...pts.map((p) => p.d), 100) / 10) ** (i / 59));
  if (pts.length < 5) return <p className="empty">אין מספיק רשויות עם נתון בשנה הזו.</p>;
  const C = ['c1', 'c4', 'c2'], T = ['בטווח הצפוי', 'מחוץ ל־95%', 'מחוץ ל־99.8%'];
  return (
    <>
      <Chart title={`${M.name}, ${y}: מי רחוק מהממוצע יותר משאפשר להסביר במקרה?`} sub={`הממוצע המשוקלל: ${fmt(avg, 'pct')}. ${pts.length} רשויות עם לפחות 10 בקשות.`} file={`outliers-${m}-${y}`} height={460} level={2} legend={T.map((name, i) => ({ name, color: C[i] }))}
        table={[['רשות', 'בקשות במכנה', M.name, 'ציון תקן', 'מצב'], ...[...rows].sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).map((r) => [nm(r.b), Math.round(r.d), `${(r.v * 100).toFixed(1)}%`, r.z.toFixed(1), T[r.lvl]])]} onClick={(p) => { const id = (p.data as { id?: string })?.id; if (id) go(`/authority/${id}?y=${y}`); }}
        note="הקווים מסמנים את הטווח שבו נמצאות רשויות שזהות לממוצע ורק המקרה מבדיל ביניהן. הטווח רחב כשיש מעט בקשות."
        option={() => ({
          grid: { left: 12, right: 24, top: 20, bottom: 30, containLabel: true }, tooltip: { trigger: 'item', ...tip(), formatter: (p: unknown) => { const d = (p as { data: { id?: string; value: number[] } }).data; const b = d.id && db.byId.get(d.id); return b ? `<b>${esc(b.name)}</b>${tipRow('transparent', M.name, fmt(d.value[1], 'pct'))}${tipRow('transparent', 'בקשות', int(d.value[0]))}` : ''; } },
          xAxis: { type: 'log', min: 10, max: xs.at(-1), name: 'מספר הבקשות', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...axisStyle(), splitLine: { show: false }, axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => int(v) } }, yAxis: { type: 'value', min: 0, max: 1, interval: 0.25, ...axisStyle(), axisLine: { show: false }, axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${v * 100}%` } },
          series: [...([[1.96, 'dashed'], [3.09, 'solid']] as const).flatMap(([z, type]) => [0, 1].map((k) => ({ type: 'line', silent: true, symbol: 'none', lineStyle: { color: css('muted'), width: 1.2, type }, data: xs.map((x) => [x, limits(avg, x, z)[k]]) }))), { type: 'line', silent: true, symbol: 'none', lineStyle: { color: css('ink'), width: 1.4 }, data: [[10, avg], [xs.at(-1), avg]] },
            { type: 'scatter', symbolSize: 11, data: rows.map((r) => ({ id: r.b.id, value: [Math.max(10, r.d), r.v], itemStyle: { color: css(C[r.lvl]), borderColor: css('card'), borderWidth: 1.2 }, label: { show: r.lvl === 2 && Math.abs(r.z) > [...far].map((f) => Math.abs(f.z)).sort((a, b) => b - a)[Math.min(9, far.length - 1)] - 1e-9, position: r.d < 60 ? 'right' : 'left', formatter: nm(r.b), fontFamily: 'Heebo', fontSize: 11.5, color: css('ink') } })), labelLayout: { hideOverlap: true } }],
        }) as unknown as EChartsOption} />
      <Why><b>{far.length} רשויות</b> מחוץ לטווח של 99.8%. {far.length > pts.length / 4 ? 'זה חלק גדול מהרשויות, והמשמעות היא שהן באמת שונות זו מזו באופי הבקשות ובדרך הטיפול. כדאי להשוות בתוך אותו סוג רשות.' : 'אלה הרשויות שכדאי לבדוק לעומק.'} חריגה היא סיבה לשאול, לא מסקנה.</Why>
    </>
  );
}
function Changes({ db, list, y, m }: P) {
  const M = metric(db, m), rows = list.flatMap((b) => { const a = value(db, m, b.id, y - 1), c = value(db, m, b.id, y); if (!a || !c || a.d < 30 || c.d < 30) return []; const z = twoShares(a.n, a.d, c.n, c.d); return [{ b, a: a.v, c: c.v, n: c.d, d: c.v - a.v, z }]; }), bar = 3.09, real = rows.filter((r) => Math.abs(r.z) > bar);
  type R = (typeof rows)[number];
  const cols: Col<R>[] = [{ key: 'b', head: 'רשות', th: true, sort: (r) => nm(r.b), cell: (r) => <Link to={`/authority/${r.b.id}`}>{nm(r.b)}</Link> }, { key: 'n', head: 'בקשות', num: true, sort: (r) => Math.round(r.n), cell: (r) => int(r.n) }, { key: 'a', head: String(y - 1), num: true, sort: (r) => r.a, cell: (r) => fmt(r.a, 'pct') }, { key: 'c', head: String(y), num: true, sort: (r) => r.c, cell: (r) => fmt(r.c, 'pct') }, { key: 'd', head: 'שינוי, נק׳ אחוז', num: true, sort: (r) => r.d, cell: (r) => <span dir="ltr">{r.d > 0 ? '+' : ''}{(r.d * 100).toFixed(1)}</span> }, { key: 'z', head: 'עוצמה (z)', num: true, sort: (r) => Math.abs(r.z), cell: (r) => Math.abs(r.z).toFixed(1) }, { key: 't', head: 'מסקנה', sort: (r) => (Math.abs(r.z) > bar ? 2 : Math.abs(r.z) > 1.96 ? 1 : 0), csv: (r) => (Math.abs(r.z) > bar ? 'שינוי ברור' : Math.abs(r.z) > 1.96 ? 'ייתכן שינוי' : 'אין ראיה לשינוי'), cell: (r) => (Math.abs(r.z) > bar ? <span className="tag warn">שינוי ברור</span> : Math.abs(r.z) > 1.96 ? <span className="tag">ייתכן שינוי</span> : <span className="miss">אין ראיה לשינוי</span>) }];
  return <><Why>{M.name}, {y} מול {y - 1}. ב־<b>{real.length} מתוך {rows.length}</b> רשויות השינוי גדול ממה שאפשר להסביר במקרה (z מעל 3.09). נבדקו רשויות עם לפחות 30 בקשות בכל אחת מהשנים.</Why><div style={{ marginTop: 16 }}><Table rows={rows} cols={cols} caption={`שינויים ב${M.name}`} name={`changes-${m}-${y}`} first="z" /></div></>;
}
function Trends({ db, list, m }: P) {
  const M = metric(db, m), rows = list.flatMap((b) => { const a = db.years.map((x) => { const v = value(db, m, b.id, x); return v && v.d >= 10 ? v.v : null; }), s = a.filter((x): x is number => x != null); if (s.length < 5) return []; const t = trend(s); return [{ b, a, n: s.length, z: t.z, d: s.at(-1)! - s[0] }]; }), up = rows.filter((r) => r.z > 1.96), down = rows.filter((r) => r.z < -1.96);
  type R = (typeof rows)[number]; const col = (t: string, a: R[], c: string) => <Lines title={t} sub={`${a.length} רשויות, מוצגות עד 6`} file={`trend-${m}`} unit="pct" years={db.years} lines={[...a].sort((x, z) => Math.abs(z.d) - Math.abs(x.d)).slice(0, 6).map((r, i) => ({ name: nm(r.b), data: r.a, color: SERIES[i] ?? c }))} />;
  return <><Why>{M.name}: מבחן מאן־קנדל בודק אם הסדרה עולה או יורדת בעקביות. נבדקו <b>{rows.length}</b> רשויות עם לפחות חמש שנים של נתונים ועשר בקשות בשנה. ב־{up.length} יש עלייה עקבית, ב־{down.length} ירידה עקבית. במקרה בלבד היו צפויות כ־{Math.round(rows.length * 0.05)}.</Why>
    <div className="grid g2" style={{ marginTop: 16 }}>{up.length ? col('עלייה עקבית', up, 'c1') : <p className="card">אין רשויות עם עלייה עקבית.</p>}{down.length ? col('ירידה עקבית', down, 'c2') : <p className="card">אין רשויות עם ירידה עקבית.</p>}</div></>;
}
function Corr({ db, list, y, m, m2, sec, set }: P) {
  const go = useNavigate(), opts = [...SHARE, 'requests', 'per10k', 'complaint_rate', 'petition_rate'].filter((x) => x !== m && (sec === 'gov' ? x !== 'per10k' : !['justified', 'complaint_rate'].includes(x))), x2 = opts.includes(m2) ? m2 : opts.find((o) => o === 't30') ?? opts[0], A = metric(db, m), B = metric(db, x2);
  const pts = list.flatMap((b) => { const a = value(db, m, b.id, y), c = value(db, x2, b.id, y); return a && c && (db.fact(b.id, y)?.r ?? 0) >= 30 ? [{ b, x: c.v, y: a.v }] : []; }), r = pts.length > 5 ? spearman(pts.map((p) => p.x), pts.map((p) => p.y)) : null, ci = r == null ? null : corrCI(r, pts.length), sure = ci && ci[0] * ci[1] > 0, size = r == null ? '' : Math.abs(r) < 0.2 ? 'חלש מאוד' : Math.abs(r) < 0.4 ? 'חלש' : Math.abs(r) < 0.6 ? 'בינוני' : 'חזק', num = (v: number) => `⁦${v.toFixed(2)}⁩`;
  const ax = (M: typeof A) => ({ ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => fmt(v, M.unit) } });
  return (
    <>
      <div className="bar" style={{ marginTop: 0 }}><Select label="מול מדד" value={x2} onChange={(v) => set({ m2: v })}>{opts.map((o) => <option key={o} value={o}>{metric(db, o).name}</option>)}</Select></div>
      <Chart title={`${A.name} מול ${B.name}, ${y}`} sub={`${pts.length} רשויות עם לפחות 30 בקשות`} file={`corr-${m}-${x2}-${y}`} height={430} level={2} table={[['רשות', A.name, B.name], ...pts.map((p) => [nm(p.b), fmt(p.y, A.unit), fmt(p.x, B.unit)])]} onClick={(p) => { const id = (p.data as { id?: string })?.id; if (id) go(`/authority/${id}?y=${y}`); }}
        option={() => ({ grid: { left: 12, right: 24, top: 30, bottom: 30, containLabel: true }, tooltip: { trigger: 'item', ...tip(), formatter: (p: unknown) => { const d = (p as { data: { id: string; value: number[] } }).data; return `<b>${esc(db.byId.get(d.id)!.name)}</b>${tipRow('transparent', A.name, fmt(d.value[1], A.unit))}${tipRow('transparent', B.name, fmt(d.value[0], B.unit))}`; } }, xAxis: { type: 'value', name: B.name, nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...ax(B) }, yAxis: { type: 'value', name: A.name, nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...ax(A) }, series: [{ type: 'scatter', symbolSize: 11, itemStyle: { color: css('c1'), opacity: 0.85, borderColor: css('card'), borderWidth: 1.2 }, data: pts.map((p) => ({ id: p.b.id, value: [p.x, p.y] })) }] }) as unknown as EChartsOption} />
      <Why>{r == null ? 'אין מספיק רשויות לחישוב קשר.' : <>מתאם ספירמן: <b>{num(r)}</b>, רווח סמך של 95%: {num(ci![0])} עד {num(ci![1])}, n={pts.length}. {sure ? <>יש קשר {size} {r > 0 ? 'חיובי: כשמדד אחד גבוה, גם השני נוטה להיות גבוה.' : 'שלילי: כשמדד אחד גבוה, השני נוטה להיות נמוך.'}</> : 'הרווח כולל את האפס, ולכן אין ראיה לקשר.'} מתאם אינו סיבתיות.</>}</Why>
    </>
  );
}
function Pareto({ db, list, y }: P) {
  const s = list.map((b) => ({ b, r: db.fact(b.id, y)?.r ?? 0 })).filter((x) => x.r).sort((a, b) => b.r - a.r), all = s.reduce((t, x) => t + x.r, 0), need = (p: number) => { let t = 0; return s.findIndex((x) => (t += x.r) >= p * all) + 1; };
  let t = 0; const cum = s.map((x) => (t += x.r) / all);
  return <><Why><b>{need(0.5)} רשויות</b> מתוך {s.length} קיבלו מחצית מהבקשות ב־{y}, ו־<b>{need(0.8)}</b> קיבלו 80% מהן. לכן שינוי בכמה רשויות גדולות יכול לשנות את הממוצע הארצי כולו.</Why><div className="grid g2" style={{ marginTop: 16 }}>
    <BarCard title="הרשויות שקיבלו הכי הרבה בקשות" sub="באפור: החלק המצטבר מכל הבקשות" file={`pareto-${y}`} unit="count" rows={s.slice(0, 15).map((x, i) => ({ key: x.b.id, label: nm(x.b), v: x.r, small: `עד כאן ${fmt(cum[i], 'pct')} מהבקשות`, to: `/authority/${x.b.id}?y=${y}` }))} />
    <Lines title="כמה רשויות מרכזות את הבקשות?" sub="הציר האופקי: מספר הרשויות, מהגדולה לקטנה" file={`concentration-${y}`} unit="pct" endLabels={false} height={420} years={cum.map((_, i) => i + 1)} lines={[{ name: 'החלק המצטבר', data: cum }]} /></div></>;
}
const FEAT = ['given', 'refused', 'open', 't30', 't120p'];
function Clusters({ db, list, y }: P) {
  const go = useNavigate(), res = useMemo(() => { const pts = list.flatMap((b) => { const v = FEAT.map((f) => value(db, f, b.id, y)?.v); return (db.fact(b.id, y)?.r ?? 0) >= 30 && v.every((x) => x != null) ? [{ b, v: v as number[] }] : []; }); if (pts.length < 12) return null; const mu = FEAT.map((_, i) => mean(pts.map((p) => p.v[i]))), R = FEAT.map((_, i) => ranks(pts.map((p) => p.v[i]))), m = R.map(mean), s = R.map((r) => sd(r) || 1), X = pts.map((_, j) => R.map((r, i) => (r[j] - m[i]) / s[i])), runs = [2, 3, 4, 5].map((k) => ({ k, ...kmeans(X, k) })).filter((r) => r.centers.every((_, i) => r.label.filter((l) => l === i).length >= Math.max(3, pts.length / 10))), best = runs.sort((a, b) => b.sil - a.sil)[0]; return best && { pts, best, mu }; }, [db, list, y]);
  if (!res) return <p className="empty">אין מספיק רשויות עם כל המדדים בשנה הזו.</p>;
  const { pts, best, mu } = res, groups = best.centers.map((_, i) => pts.filter((_p, j) => best.label[j] === i)).sort((a, b) => b.length - a.length), avg = (g: typeof pts, i: number) => mean(g.map((p) => p.v[i]));
  const say = (g: typeof pts) => FEAT.map((f, i) => ({ f, d: avg(g, i) - mu[i] })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 2).map((x) => `${metric(db, x.f).name}: ${x.d > 0 ? 'גבוה' : 'נמוך'} מהממוצע`).join(' · ');
  return (
    <>
      <Why>הרשויות חולקו לפי המקום שלהן בחמישה מדדים יחד: {FEAT.map((f) => metric(db, f).name).join(', ')}. החלוקה ל־{best.k} קבוצות הייתה המובחנת ביותר (מדד צללית {best.sil.toFixed(2)}{best.sil < 0.25 ? ', כלומר הגבולות בין הקבוצות מטושטשים' : best.sil < 0.5 ? ', כלומר הפרדה בינונית' : ', כלומר הפרדה טובה'}). n={pts.length}.</Why>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <Chart title="הקבוצות" sub="מסירת מידע מול מענה בתוך 30 יום" file={`clusters-${y}`} height={420} level={2} legend={groups.map((_, i) => ({ name: `קבוצה ${i + 1}`, color: SERIES[i] }))} table={[['רשות', 'קבוצה', ...FEAT.map((f) => metric(db, f).name)], ...groups.flatMap((g, i) => g.map((p) => [nm(p.b), i + 1, ...p.v.map((x) => `${(x * 100).toFixed(0)}%`)]))]} onClick={(p) => { const id = (p.data as { id?: string })?.id; if (id) go(`/authority/${id}?y=${y}`); }}
          option={() => ({ grid: { left: 12, right: 20, top: 30, bottom: 30, containLabel: true }, tooltip: { trigger: 'item', ...tip(), formatter: (p: unknown) => `<b>${esc(db.byId.get((p as { data: { id: string } }).data.id)!.name)}</b>` }, xAxis: { type: 'value', min: 0, max: 1, name: 'מסירת מידע', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${Math.round(v * 100)}%` } }, yAxis: { type: 'value', min: 0, max: 1, name: 'מענה בתוך 30 יום', nameTextStyle: { color: css('muted'), fontFamily: 'Heebo' }, ...axisStyle(), axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${Math.round(v * 100)}%` } }, series: groups.map((g, i) => ({ type: 'scatter', symbol: ['circle', 'rect', 'triangle', 'diamond', 'pin'][i], symbolSize: 12, itemStyle: { color: css(SERIES[i]), borderColor: css('card'), borderWidth: 1.2 }, data: g.map((p) => ({ id: p.b.id, value: [p.v[0], p.v[3]] })) })) }) as unknown as EChartsOption} />
        <div className="grid" style={{ alignContent: 'start' }}>{groups.map((g, i) => <div className="card" key={i}><h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><i aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: `var(--${SERIES[i]})` }} />קבוצה {i + 1} · {g.length} רשויות</h3><p className="small muted">{say(g)}</p><p className="small" style={{ marginTop: 6 }}>{g.slice(0, 14).map((p, j) => <span key={p.b.id}>{j > 0 && ' · '}<Link to={`/authority/${p.b.id}?y=${y}`}>{nm(p.b)}</Link></span>)}{g.length > 14 && ` ועוד ${g.length - 14}`}</p></div>)}</div>
      </div>
    </>
  );
}
function Season() {
  const c = useFile('complaints'), k = useFile('cases');
  if (!c.data || !k.data) return <Loading what="התלונות והעתירות" error={c.error || k.error} retry={() => { c.retry(); k.retry(); }} />;
  const by = (ds: (string | null)[], ys: number[]) => { const a = MONTHS.map(() => 0); for (const d of ds) if (d && ys.includes(+d.slice(0, 4))) a[+d.slice(5, 7) - 1]++; const s = a.reduce((x, z) => x + z, 0); return { n: s, v: a.map((x) => x / s) }; };
  const A = by(c.data.rows.map((x) => x.d), [2020, 2021, 2022, 2023, 2024, 2025]), P = by(k.data.petitions.map((x) => x.d), [2021, 2022, 2024, 2025]);
  const low = (v: number[]) => FULL[v.indexOf(Math.min(...v))], high = (v: number[]) => FULL[v.indexOf(Math.max(...v))];
  return <><div style={{ marginTop: 16 }}><Lines title="באיזה חודש פונים?" sub="חלק השנה שנופל בכל חודש, בשנים מלאות בלבד" file="season" unit="pct" years={MONTHS} lines={[{ name: `תלונות (n=${int(A.n)})`, data: A.v }, { name: `עתירות (n=${int(P.n)})`, data: P.v }, { name: 'חלוקה שווה', data: MONTHS.map(() => 1 / 12), color: 'rest', dash: true }]} /></div><Why>השיא של התלונות הוא ב{high(A.v)} והשפל ב{low(A.v)}. השיא של העתירות הוא ב{high(P.v)} והשפל ב{low(P.v)}. התאריך של בקשות המידע עצמן לא פורסם, ולכן אי אפשר לבדוק עונתיות שלהן.</Why></>;
}
function Words({ t, set }: P) {
  const a = useFile('answers'), k = useFile('cases'), terms = (t || 'קורונה, מצלמות, שכר').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6);
  if (!a.data || !k.data) return <Loading what="הכותרות" error={a.error || k.error} retry={() => { a.retry(); k.retry(); }} />;
  const docs = a.data.docs.filter((d) => d.k === 'a' && d.d).map((d) => [d.d!.slice(0, 4), normalize(d.t)] as const), years = Array.from({ length: 10 }, (_, i) => String(2016 + i)), base = years.map((y) => docs.filter((d) => d[0] === y).length), hit = (w: string) => { const n = normalize(w); return years.map((y, i) => (base[i] ? docs.filter((d) => d[0] === y && d[1].includes(n)).length / base[i] : null)); };
  return <><form className="bar" style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); set({ q: String(new FormData(e.currentTarget).get('w') ?? '') }); }}><label className="field" style={{ flex: '1 1 320px' }}>מילים, מופרדות בפסיק (עד 6)<input className="inp" name="w" key={t} defaultValue={terms.join(', ')} /></label><button className="btn">הצגה</button></form>
    <Lines title="על מה עונות הרשויות?" sub="חלק התשובות שפורסמו בכל שנה שהמילה מופיעה בכותרת שלהן" file="words" unit="pct" years={years} lines={terms.map((w) => ({ name: w, data: hit(w) }))} /><Why>נספרו {int(base.reduce((x, z) => x + z, 0))} כותרות של תשובות. הספירה משקפת את מה שהרשויות בחרו לפרסם, ולא את כל הבקשות שהוגשו. השנה היא שנת הפרסום.</Why></>;
}
