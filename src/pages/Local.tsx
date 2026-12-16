import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { EChartsOption } from 'echarts';
import { BarCard, Chart, css, esc, Shares, tip, tipRow } from '../components/Chart';
import { Loading, PageHead, Section, Select, Stat, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { GROUPS, LATEST, OUT, useDb, useFile } from '../lib/data';
import { fmt, int } from '../lib/format';
import { groupValue, metric, quantile, value, whyMissing } from '../lib/metrics';
import type { Body } from '../lib/types';

const SHOW = ['per10k', 'requests', 'given', 'refused', 't30', 't120p', 'petitions'];
const SEQ = ['t1', 't2', 't3', 't4', 't5'];
const SIZE: [string, (p: number) => boolean][] = [['עד 5,000', (p) => p < 5e3], ['5,000–20,000', (p) => p >= 5e3 && p < 2e4], ['20,000–50,000', (p) => p >= 2e4 && p < 5e4], ['50,000–100,000', (p) => p >= 5e4 && p < 1e5], ['מעל 100,000', (p) => p >= 1e5]];

export default function Local() {
  usePageTitle('רשויות מקומיות');
  const db = useDb(), go = useNavigate(), geo = useFile('geo'), [q, set] = useQuery({ y: String(LATEST), m: 'per10k', d: 'all', k: 'all', c: 'all' }), y = +q.y, report = q.m === 'report', M = report ? null : metric(db, SHOW.includes(q.m) ? q.m : 'per10k');
  const all = useMemo(() => db.bodies.filter((b) => b.sector === 'local'), [db]), years = db.years.filter((x) => all.some((b) => db.fact(b.id, x)?.r != null));
  const rows = all.filter((b) => (q.d === 'all' || b.district === q.d) && (q.k === 'all' || b.group === q.k) && (q.c === 'all' || String(b.cluster) === q.c)), inside = new Set(rows.map((b) => b.id));
  const v = (b: Body) => (M ? value(db, M.id, b.id, y)?.v ?? null : null), told = (b: Body, yy = y) => db.fact(b.id, yy)?.r != null;
  const have = rows.map(v).filter((x): x is number => x != null), cuts = [0.2, 0.4, 0.6, 0.8].map((p) => quantile(have, p) ?? 0), edges = [...new Set(cuts)];
  const bin = (x: number) => edges.filter((e) => x > e).length, colour = (b: Body) => { if (!inside.has(b.id)) return css('grid'); if (report) return told(b) ? css('t3') : css('c2'); const x = v(b); return x == null ? css('line-2') : css(SEQ[bin(x)]); };
  const word = (b: Body) => (report ? (told(b) ? 'דיווחה' : 'לא דיווחה') : v(b) == null ? whyMissing(db, M!.id, b.id, y) : fmt(v(b), M!.unit));
  const legend = report ? [['דיווחה', 't3'], ['לא דיווחה', 'c2']] : [...Array.from({ length: edges.length + 1 }, (_, i) => [i === 0 ? `עד ${fmt(edges[0], M!.unit)}` : i === edges.length ? `מעל ${fmt(edges[i - 1], M!.unit)}` : `${fmt(edges[i - 1], M!.unit)} עד ${fmt(edges[i], M!.unit)}`, SEQ[i]]), ['אין נתון', 'line-2']];
  const silent = rows.filter((b) => !told(b)), pop = rows.reduce((s, b) => s + (b.pop ?? 0), 0), ids = rows.map((b) => b.id), gv = (m: string) => groupValue(db, m, ids, y).v;
  const by = (keys: string[], of: (b: Body) => string | undefined, label = (k: string) => k) => keys.map((k) => { const g = rows.filter((b) => of(b) === k); return { key: k, label: label(k), small: `${g.length} רשויות`, v: report ? (g.length ? g.filter((b) => !told(b)).length / g.length : null) : groupValue(db, M!.id, g.map((b) => b.id), y).v }; }).filter((x) => x.small !== '0 רשויות');
  const districts = [...new Set(all.map((b) => b.district).filter(Boolean))].sort() as string[], clusters = Array.from({ length: 10 }, (_, i) => String(i + 1)), unit = report ? 'pct' : M!.unit, name = report ? 'לא דיווחו' : M!.name;
  const cols: Col<Body>[] = [
    { key: 'n', head: 'רשות', th: true, sort: (b) => b.short, csv: (b) => b.name, cell: (b) => <Link to={`/authority/${b.id}?y=${y}`}>{b.short}</Link> }, { key: 'g', head: 'סוג', sort: (b) => b.group, cell: (b) => b.group }, { key: 'd', head: 'מחוז', sort: (b) => b.district ?? null, cell: (b) => b.district }, { key: 'p', head: 'תושבים', num: true, sort: (b) => b.pop ?? null, cell: (b) => int(b.pop) }, { key: 'c', head: 'אשכול', num: true, sort: (b) => b.cluster ?? null, cell: (b) => b.cluster ?? '—' },
    ...['requests', 'per10k', 'given', 'refused', 't30'].map((m): Col<Body> => ({ key: m, head: metric(db, m).name, num: true, sort: (b) => value(db, m, b.id, y)?.v ?? null, cell: (b) => { const x = value(db, m, b.id, y); return x ? fmt(x.v, metric(db, m).unit) : <span className="miss">{whyMissing(db, m, b.id, y)}</span>; } }))];
  const features = geo.data?.features ?? [], noShape = all.filter((b) => !features.some((f) => f.properties.name === b.id) && !geo.data?.points[b.id]);
  return (
    <div className="wrap page">
      <PageHead kicker="הרשויות" title="ומה קורה ביישוב שלי?">כל העיריות, המועצות המקומיות והמועצות האזוריות, על המפה ובטבלה. הנתונים מהשנים {years[0]}–{years.at(-1)}.</PageHead>
      <div className="bar">
        <Select label="מה להציג" value={q.m} onChange={(m) => set({ m })}>{SHOW.map((m) => <option key={m} value={m}>{metric(db, m).name}</option>)}<option value="report">מי דיווחה ומי לא</option></Select>
        <Select label="שנה" value={y} onChange={(x) => set({ y: x })}><YearOptions years={years} /></Select>
        <Select label="מחוז" value={q.d} onChange={(d) => set({ d })}><option value="all">כל המחוזות</option>{districts.map((d) => <option key={d}>{d}</option>)}</Select>
        <Select label="סוג הרשות" value={q.k} onChange={(k) => set({ k })}><option value="all">כל הסוגים</option>{GROUPS.slice(7).map((g) => <option key={g}>{g}</option>)}</Select>
        <Select label="אשכול חברתי־כלכלי" value={q.c} onChange={(c) => set({ c })}><option value="all">כל האשכולות</option>{clusters.map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      <div className="grid g4">
        <div className="card"><Stat v={int(gv('requests'))} label={`בקשות ב־${y}`} sub={`${int(rows.length - silent.length)} מתוך ${int(rows.length)} רשויות דיווחו`} /></div>
        <div className="card"><Stat v={fmt(gv('per10k'), 'rate')} label="בקשות ל־10,000 תושבים" sub={`ברשויות שדיווחו. ${int(pop)} תושבים בסך הכול`} /></div>
        <div className="card"><Stat v={fmt(gv('given'), 'pct')} label="מהבקשות נענו במידע" sub="במלואו או בחלקו" /></div>
        <div className="card"><Stat v={int(silent.length)} label="רשויות לא דיווחו" sub="הן לא נספרות כאפס" /></div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 18, alignItems: 'start' }}>
        {geo.data ? (
          <Chart title={report ? `מי דיווחה ב־${y}?` : `${name}, ${y}`} sub="לחיצה על יישוב פותחת את העמוד שלו. אפשר להגדיל בכפתורים ולגרור." file={`map-${q.m}-${y}`} height={760} zoom deps={[JSON.stringify(q)]} map={{ name: 'il-local', geo: geo.data }}
            legend={legend.map(([n, c]) => ({ name: n, color: c }))} table={[['רשות', name], ...rows.map((b) => [b.short, word(b)])]} onClick={(p) => { const id = (p.data as { id?: string })?.id ?? p.name; if (db.byId.has(id)) go(`/authority/${id}?y=${y}`); }}
            note={<>עיגול מסמן רשות שאין לה גבול בקובץ המפה. ל־{noShape.length} מועצות אזוריות אין שם מיקום כלל: {noShape.map((b) => b.short).join(', ')}. הן מופיעות בטבלה. הגבולות להמחשה בלבד ואינם מסמך רשמי.</>}
            option={() => ({
              tooltip: { trigger: 'item', ...tip(), formatter: (p: unknown) => { const b = db.byId.get((p as { data?: { id?: string } }).data?.id ?? (p as { name: string }).name); return b ? `<b>${esc(b.name)}</b>${tipRow(colour(b), name, word(b))}${tipRow('transparent', 'תושבים', int(b.pop))}` : ''; } },
              geo: { map: 'il-local', roam: matchMedia('(hover:hover)').matches ? 'move' : 'scale', scaleLimit: { min: 1, max: 14 }, aspectScale: 0.85, layoutCenter: ['50%', '50%'], layoutSize: 750, itemStyle: { areaColor: css('grid'), borderColor: css('card'), borderWidth: 0.6 }, emphasis: { label: { show: false }, itemStyle: { areaColor: undefined, borderColor: css('ink'), borderWidth: 1.6 } }, select: { disabled: true },
                regions: all.map((b) => ({ name: b.id, itemStyle: { areaColor: colour(b) } })) },
              series: [{ type: 'scatter', coordinateSystem: 'geo', symbolSize: 11, data: Object.entries(geo.data!.points).filter(([id]) => db.byId.has(id)).map(([id, xy]) => ({ id, name: id, value: xy, itemStyle: { color: colour(db.byId.get(id)!), borderColor: css('card'), borderWidth: 1.5 } })) }, { type: 'map', map: 'il-local', geoIndex: 0, data: all.map((b) => ({ name: b.id, id: b.id, value: v(b) ?? undefined })) }],
            }) as unknown as EChartsOption} />) : <div className="card"><Loading what="המפה" error={geo.error} retry={geo.retry} /></div>}
        <div className="grid" style={{ alignContent: 'start' }}>
          <BarCard title={`${name} לפי מחוז`} file="by-district" unit={unit} max={unit === 'pct' ? 1 : undefined} rows={by(districts, (b) => b.district)} />
          <BarCard title={`${name} לפי אשכול חברתי־כלכלי`} sub="אשכול 1 הוא הנמוך ביותר, 10 הגבוה ביותר" file="by-cluster" unit={unit} max={unit === 'pct' ? 1 : undefined} rows={by(clusters, (b) => String(b.cluster), (c) => `אשכול ${c}`)} note="הבדל בין אשכולות אינו מוכיח שהמצב החברתי־כלכלי גורם לו. ייתכן שהוא קשור לגודל הרשות או למספר העובדים שלה." />
          <BarCard title={`${name} לפי גודל היישוב`} file="by-size" unit={unit} max={unit === 'pct' ? 1 : undefined} rows={by(SIZE.map((s) => s[0]), (b) => SIZE.find((s) => b.pop != null && s[1](b.pop))?.[0], (s) => `${s} תושבים`)} />
        </div>
      </div>
      <Section title="מי בקצוות?" sub={report ? undefined : `ברשויות עם לפחות 30 בקשות ב־${y}.`}>
        {report ? <div className="card"><h3>{silent.length} רשויות לא דיווחו על מספר הבקשות ב־{y}</h3><p style={{ columns: '180px auto', marginTop: 10 }}>{silent.map((b) => <Link key={b.id} to={`/authority/${b.id}`} style={{ display: 'block', padding: '3px 0' }}>{b.short}</Link>)}</p><p className="small muted" style={{ marginTop: 10 }}>ייתכן שהרשות פרסמה דוח באתר שלה, אבל הנתון לא נכלל בקובץ המרכזי של היחידה.</p></div> : <Edges rows={rows.filter((b) => (db.fact(b.id, y)?.r ?? 0) >= 30 && v(b) != null).sort((a, b) => v(b)! - v(a)!)} v={v} unit={unit} name={name} y={y} />}
      </Section>
      <Section title="מה עלה בגורל הבקשות?" sub="לפי הרשויות שנבחרו למעלה."><Shares title="תוצאות הטיפול לאורך השנים" file="local-outcomes" height={320} labels={years} parts={OUT.map((o) => ({ name: o.k, color: o.c }))} rows={years.map((yy) => { const s = [0, 0, 0, 0, 0, 0]; let any = false; for (const b of rows) { const o = db.fact(b.id, yy)?.o; if (o) { any = true; o.forEach((x, i) => { s[i] += x ?? 0; }); } } return any ? s : null; })} est={years.map((yy) => rows.some((b) => db.fact(b.id, yy)?.dv))} note="מילוי בהיר: בשנה הזו חלק מהכמויות חושבו מאחוזים שפורסמו." /></Section>
      <Section title={`כל הרשויות, ${y}`} sub="מספר התושבים ואשכול חברתי־כלכלי: הלשכה המרכזית לסטטיסטיקה ומשרד הפנים."><Table rows={rows} cols={cols} caption={`רשויות מקומיות, ${y}`} name={`local-${y}`} first="requests" /></Section>
    </div>
  );
}
function Edges({ rows, v, unit, name, y }: { rows: Body[]; v: (b: Body) => number | null; unit: 'count' | 'pct' | 'rate' | 'ils'; name: string; y: number }) {
  const bar = (b: Body, color: string) => ({ key: b.id, label: b.short, v: v(b), to: `/authority/${b.id}?y=${y}`, color }), max = unit === 'pct' ? 1 : v(rows[0] ?? ({} as Body)) ?? undefined;
  return <div className="grid g2"><BarCard title={`${name}: הגבוה ביותר`} file="top" unit={unit} max={max} rows={rows.slice(0, 10).map((b) => bar(b, 'c1'))} /><BarCard title={`${name}: הנמוך ביותר`} file="bottom" unit={unit} max={max} rows={rows.slice(-10).reverse().map((b) => bar(b, 'c3'))} /></div>;
}

