import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { EChartsOption } from 'echarts';
import { BarCard, Chart, css, esc, inkOn, Shares, tip, tipRow } from '../components/Chart';
import { Loading, PageHead, Section, Seg, Select, Stat, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { GROUPS, LATEST, OUT, useDb, useFile } from '../lib/data';
import { fmt, int, plural } from '../lib/format';
import { groupValue, metric, quantile, value, whyMissing } from '../lib/metrics';
import type { Body } from '../lib/types';

const SHOW = ['per10k', 'requests', 'given', 'refused', 't30', 't120p', 'petitions'];
const SEQ = ['t1', 't2', 't3', 't4', 't5'], JS = 'אזור יהודה והשומרון', SEA = ['חיפה', 'המרכז', 'תל אביב'];
/** the box around one district, so that choosing it brings the map closer */
function box(c: unknown): [number, number, number, number] {
  const b: [number, number, number, number] = [180, 90, -180, -90], walk = (x: unknown) => { const a = x as number[]; if (typeof a[0] === 'number') { b[0] = Math.min(b[0], a[0]); b[1] = Math.min(b[1], a[1]); b[2] = Math.max(b[2], a[0]); b[3] = Math.max(b[3], a[1]); } else (x as unknown[]).forEach(walk); };
  walk(c); return b;
}
const SIZE: [string, (p: number) => boolean][] = [['עד 5,000', (p) => p < 5e3], ['5,000–20,000', (p) => p >= 5e3 && p < 2e4], ['20,000–50,000', (p) => p >= 2e4 && p < 5e4], ['50,000–100,000', (p) => p >= 5e4 && p < 1e5], ['מעל 100,000', (p) => p >= 1e5]];

export default function Local() {
  usePageTitle('רשויות מקומיות');
  const db = useDb(), go = useNavigate(), geo = useFile('geo'), [q, set] = useQuery({ y: String(LATEST), m: 'per10k', d: 'all', k: 'all', c: 'all', l: 'bodies' }), y = +q.y, report = q.m === 'report', M = report ? null : metric(db, SHOW.includes(q.m) ? q.m : 'per10k');
  const all = useMemo(() => db.bodies.filter((b) => b.sector === 'local'), [db]), years = db.years.filter((x) => all.some((b) => db.fact(b.id, x)?.r != null));
  const rows = all.filter((b) => (q.d === 'all' || b.district === q.d) && (q.k === 'all' || b.group === q.k) && (q.c === 'all' || String(b.cluster) === q.c)), inside = new Set(rows.map((b) => b.id));
  const v = (b: Body) => (M ? value(db, M.id, b.id, y)?.v ?? null : null), told = (b: Body, yy = y) => db.fact(b.id, yy)?.r != null;
  const have = rows.map(v).filter((x): x is number => x != null), cuts = [0.2, 0.4, 0.6, 0.8].map((p) => quantile(have, p) ?? 0), edges = [...new Set(cuts)];
  const bin = (x: number) => edges.filter((e) => x > e).length, colour = (b: Body) => { if (!inside.has(b.id)) return css('paper-2'); if (report) return told(b) ? css('t3') : css('c2'); const x = v(b); return x == null ? css('line-2') : css(SEQ[bin(x)]); };
  const word = (b: Body) => (report ? (told(b) ? 'דיווחה' : 'לא דיווחה') : v(b) == null ? whyMissing(db, M!.id, b.id, y) : fmt(v(b), M!.unit));
  const legend = report ? [['דיווחה', 't3'], ['לא דיווחה', 'c2']] : [...Array.from({ length: edges.length + 1 }, (_, i) => [i === 0 ? `עד ${fmt(edges[0], M!.unit)}` : i === edges.length ? `מעל ${fmt(edges[i - 1], M!.unit)}` : `${fmt(edges[i - 1], M!.unit)} עד ${fmt(edges[i], M!.unit)}`, SEQ[i]]), ['אין נתון', 'line-2']];
  const silent = rows.filter((b) => !told(b)), pop = rows.reduce((s, b) => s + (b.pop ?? 0), 0), ids = rows.map((b) => b.id), gv = (m: string) => groupValue(db, m, ids, y).v;
  const by = (keys: string[], of: (b: Body) => string | undefined, label = (k: string) => k) => keys.map((k) => { const g = rows.filter((b) => of(b) === k); return { key: k, label: label(k), small: plural(g.length, 'רשות אחת', 'רשויות'), n: g.length, v: report ? (g.length ? g.filter((b) => !told(b)).length / g.length : null) : groupValue(db, M!.id, g.map((b) => b.id), y).v }; }).filter((x) => x.n);
  const districts = [...new Set(all.map((b) => b.district).filter(Boolean))].sort() as string[], clusters = Array.from({ length: 10 }, (_, i) => String(i + 1)), unit = report ? 'pct' : M!.unit, name = report ? 'לא דיווחו' : M!.name;
  const cols: Col<Body>[] = [
    { key: 'n', head: 'רשות', th: true, sort: (b) => b.short, csv: (b) => b.name, cell: (b) => <Link to={`/authority/${b.id}?y=${y}`}>{b.short}</Link> }, { key: 'g', head: 'סוג', sort: (b) => b.group, cell: (b) => b.group }, { key: 'd', head: 'מחוז', sort: (b) => b.district ?? null, cell: (b) => b.district }, { key: 'p', head: 'תושבים', num: true, sort: (b) => b.pop ?? null, cell: (b) => int(b.pop) }, { key: 'c', head: 'אשכול', num: true, sort: (b) => b.cluster ?? null, cell: (b) => b.cluster ?? '—' },
    ...['requests', 'per10k', 'given', 'refused', 't30'].map((m): Col<Body> => ({ key: m, head: metric(db, m).name, num: true, sort: (b) => value(db, m, b.id, y)?.v ?? null, cell: (b) => { const x = value(db, m, b.id, y); return x ? fmt(x.v, metric(db, m).unit) : <span className="miss">{whyMissing(db, m, b.id, y)}</span>; } }))];
  // the same measure by district. A district without authorities in the selection stays grey
  const inD = (d: string) => rows.filter((b) => b.district === d), dv = (d: string) => { const g = inD(d); return report ? (g.length ? g.filter((b) => told(b)).length / g.length : null) : groupValue(db, M!.id, g.map((b) => b.id), y).v; }, dUnit = report ? 'pct' : M!.unit, dName = report ? 'רשויות שדיווחו' : M!.name;
  const ds = districts.map((d) => ({ d, v: dv(d), n: inD(d).length, told: inD(d).filter((b) => told(b)).length })), order = [...new Set(ds.map((x) => x.v).filter((x): x is number => x != null))].sort((a, b) => a - b), dColour = (d: string) => { const x = ds.find((z) => z.d === d)?.v; return x == null ? css('line-2') : css(SEQ[order.length < 2 ? 2 : Math.round((order.indexOf(x) / (order.length - 1)) * 4)]); };
  const view = geo.data && q.d !== 'all' ? geo.data.districts.features.find((f) => f.properties.name === q.d) : null, b4 = view && box(view.geometry.coordinates), fit = { roam: matchMedia('(hover:hover)').matches ? 'move' : 'scale', scaleLimit: { min: 1, max: 14 }, aspectScale: 0.85, left: 6, right: 6, top: 6, bottom: 6, preserveAspect: 'contain', ...(b4 ? { boundingCoords: [[b4[0], b4[3]], [b4[2], b4[1]]] } : {}) };
  const js = all.filter((b) => b.district === JS), jsNow = js.filter((b) => told(b)), land = { areaColor: css('grid'), borderColor: css('line-2'), borderWidth: 0.6 };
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
      <div className="row between" style={{ marginTop: 18 }}><Seg label="תצוגת המפה" value={q.l} onChange={(l) => set({ l })} options={[['bodies', 'לפי רשות'], ['districts', 'לפי מחוז']]} />
        <p className="small muted">המספרים הם בקשות שהוגשו <b>לרשות</b>. מקום המגורים של המבקשים לא פורסם.</p></div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 12, alignItems: 'start' }}>
        {geo.data && q.l === 'districts' ? (
          <Chart title={`${dName} לפי מחוז, ${y}`} sub="לחיצה על מחוז מציגה את הרשויות שבו" file={`map-district-${q.m}-${y}`} height={760} zoom deps={[JSON.stringify(q)]} map={{ name: 'il-districts', geo: geo.data.districts }} table={[['מחוז', dName, 'רשויות', 'מתוכן דיווחו'], ...ds.map((x) => [x.d, fmt(x.v, dUnit), x.n, x.told])]}
            onClick={(p) => { if (districts.includes(p.name)) set({ d: p.name, l: 'bodies' }, true); }} note="צבע כהה יותר: ערך גבוה יותר. הגבולות להמחשה בלבד ואינם מסמך רשמי."
            option={() => ({
              tooltip: { trigger: 'item', ...tip(), formatter: (p: unknown) => { const x = ds.find((z) => z.d === (p as { name: string }).name); return x ? `<b>${esc(x.d)}</b>${tipRow(dColour(x.d), dName, fmt(x.v, dUnit))}${tipRow('transparent', 'רשויות שדיווחו', `${x.told} מתוך ${x.n}`)}` : ''; } },
              geo: { map: 'il-districts', ...fit, itemStyle: { areaColor: css('grid'), borderColor: css('card'), borderWidth: 1.5 }, select: { disabled: true }, emphasis: { itemStyle: { areaColor: undefined, borderColor: css('ink'), borderWidth: 1.8 } }, label: { show: true, fontFamily: 'Heebo', fontSize: 12.5, fontWeight: 700, lineHeight: 16, formatter: (p: { name: string }) => `${p.name.replace('אזור ', '').replace(' והשומרון', '\nוהשומרון')}${SEA.includes(p.name) ? ': ' : '\n'}${fmt(ds.find((x) => x.d === p.name)?.v, dUnit)}` },
                regions: ds.map((x) => ({ name: x.d, itemStyle: { areaColor: dColour(x.d) }, label: { color: SEA.includes(x.d) ? css('ink') : inkOn(dColour(x.d)) }, emphasis: { label: { color: SEA.includes(x.d) ? css('ink') : inkOn(dColour(x.d)) } } })) },
              series: [{ type: 'map', map: 'il-districts', geoIndex: 0, data: ds.map((x) => ({ name: x.d, value: x.v ?? undefined })) }],
            }) as unknown as EChartsOption} />) : geo.data ? (
          <Chart title={report ? `מי דיווחה ב־${y}?` : `${name}, ${y}`} sub="לחיצה על יישוב פותחת את העמוד שלו. אפשר להגדיל בכפתורים ולגרור." file={`map-${q.m}-${y}`} height={760} zoom deps={[JSON.stringify(q)]} map={{ name: 'il-local', geo: geo.data }}
            legend={[...legend, ['שטח ללא רשות, או שגבולותיה לא פורסמו', 'grid']].map(([n, c]) => ({ name: n, color: c }))} table={[['רשות', 'מחוז', name], ...rows.map((b) => [b.short, b.district, word(b)])]} onClick={(p) => { const id = (p.data as { id?: string })?.id ?? p.name; if (db.byId.has(id)) go(`/authority/${id}?y=${y}`); }}
            note={<>ביהודה ושומרון לא מפורסמים גבולות השיפוט, ולכן רשות שם מסומנת בעיגול, ומועצה אזורית בעיגול גדול. נקודה קטנה היא יישוב של המועצה, באותו צבע. הגבולות וקו המתאר להמחשה בלבד ואינם מסמך רשמי.</>}
            option={() => ({
              tooltip: { trigger: 'item', ...tip(), formatter: (p: unknown) => { const d = (p as { data?: { id?: string; place?: string } }).data, b = db.byId.get(d?.id ?? (p as { name: string }).name); return b ? `${d?.place ? `${esc(d.place)}, ` : ''}<b>${esc(b.name)}</b>${tipRow(colour(b), name, word(b))}${tipRow('transparent', 'בקשות', told(b) ? int(db.fact(b.id, y)!.r) : 'לא דווח')}${tipRow('transparent', 'תושבים', int(b.pop))}` : ''; } },
              geo: { map: 'il-local', ...fit, itemStyle: { areaColor: css('grid'), borderColor: css('card'), borderWidth: 0.6 }, emphasis: { label: { show: false }, itemStyle: { areaColor: undefined, borderColor: css('ink'), borderWidth: 1.6 } }, select: { disabled: true },
                regions: [...all.map((b) => ({ name: b.id, itemStyle: { areaColor: colour(b) } })), ...geo.data!.features.filter((f) => f.properties.name.startsWith('_')).map((f) => ({ name: f.properties.name, silent: true, tooltip: { show: false }, itemStyle: f.properties.name.startsWith('_water') ? { ...land, areaColor: css('sky'), opacity: 0.45 } : land, emphasis: { disabled: true } }))] },
              series: [{ type: 'scatter', coordinateSystem: 'geo', symbolSize: 5, z: 4, data: geo.data!.places.map(([lon, lat, place, id]) => ({ id, place, name: place, value: [lon, lat], itemStyle: { color: colour(db.byId.get(id)!), borderColor: css('muted'), borderWidth: 0.5 } })) },
                { type: 'scatter', coordinateSystem: 'geo', z: 5, data: Object.entries(geo.data!.points).map(([id, xy]) => ({ id, name: id, value: xy, symbolSize: db.byId.get(id)!.group === 'מועצה אזורית' ? 19 : 11, itemStyle: { color: colour(db.byId.get(id)!), borderColor: css('ink'), borderWidth: 1.2 } })) },
                { type: 'map', map: 'il-local', geoIndex: 0, data: all.map((b) => ({ name: b.id, id: b.id, value: v(b) ?? undefined })) }],
            }) as unknown as EChartsOption} />) : <div className="card"><Loading what="המפה" error={geo.error} retry={geo.retry} /></div>}
        <div className="grid" style={{ alignContent: 'start' }}>
          <div className="card"><h3>יהודה ושומרון</h3><p style={{ marginTop: 6 }}>ב־{y} דיווחו {jsNow.length} מתוך {js.length} הרשויות באזור, על <b>{int(jsNow.reduce((s, b) => s + (db.fact(b.id, y)!.r ?? 0), 0))} בקשות</b>: {int(jsNow.filter((b) => b.group === 'מועצה אזורית').reduce((s, b) => s + (db.fact(b.id, y)!.r ?? 0), 0))} למועצות האזוריות והשאר לערים ולמועצות המקומיות.</p>
            <div className="chips"><button type="button" className="chip" aria-pressed={q.d === JS} onClick={() => set({ d: q.d === JS ? 'all' : JS, l: 'bodies' })}>{q.d === JS ? 'חזרה לכל הארץ' : 'להתמקד באזור במפה'}</button></div></div>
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

