import { Link } from 'react-router-dom';
import { BarCard, Lines, Shares } from '../components/Chart';
import { PageHead, Section, Seg, Select, Stat, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { BANDS, GROUPS, LATEST, SECTOR, useDb } from '../lib/data';
import { delta, fmt, int } from '../lib/format';
import { GROUP_MANY, groupValue, value } from '../lib/metrics';
import type { Body, Sector } from '../lib/types';
import { fill } from './Authority';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export function Strip({ parts, colors, label }: { parts: number[] | null; colors: string[]; label: string }) {
  if (!parts) return <span className="miss">אין פילוח</span>;
  const s = sum(parts);
  return <span className="stack" role="img" aria-label={label} style={{ minWidth: 180 }}>{parts.map((p, i) => (p ? <i key={i} style={{ width: `${(p / s) * 100}%`, background: `var(--${colors[i]})` }} /> : null))}</span>;
}

export default function Times() {
  usePageTitle('זמני מענה');
  const db = useDb(), [q, set] = useQuery({ s: 'gov', y: String(LATEST), min: '50' }), y = +q.y, sec = q.s as Sector, N = db.national[sec], now = N.find((r) => r.y === y);
  const bodies = db.bodies.filter((b) => b.sector === sec), ids = bodies.map((b) => b.id), rows = bodies.filter((b) => (db.fact(b.id, y)?.r ?? 0) >= +q.min && value(db, 't30', b.id, y));
  const v = (m: string, b: Body, yy = y) => value(db, m, b.id, yy)?.v ?? null, name = (b: Body) => b.short ?? b.name, bar = (b: Body, m: string) => ({ key: b.id, label: name(b), small: `${int(db.fact(b.id, y)?.r)} בקשות`, to: `/authority/${b.id}?y=${y}`, v: v(m, b) });
  const fast = [...rows].sort((a, b) => v('t30', b)! - v('t30', a)!), slow = [...rows].filter((b) => v('t120p', b)! > 0).sort((a, b) => v('t120p', b)! - v('t120p', a)!);
  const g = (m: string, yy = y) => groupValue(db, m, ids, yy).v, change = rows.filter((b) => v('t30', b, y - 1) != null && (db.fact(b.id, y - 1)?.r ?? 0) >= +q.min).map((b) => ({ b, d: v('t30', b)! - v('t30', b, y - 1)! })).sort((a, b) => b.d - a.d);
  const cols: Col<Body>[] = [
    { key: 'n', head: 'רשות', th: true, sort: name, csv: (b) => b.name, cell: (b) => <Link to={`/authority/${b.id}?y=${y}`}>{name(b)}</Link> }, { key: 'r', head: 'בקשות', num: true, sort: (b) => db.fact(b.id, y)?.r ?? null, cell: (b) => int(db.fact(b.id, y)?.r) },
    { key: 'bar', head: 'פילוח לפי ימים', cell: (b) => { const t = fill(db.fact(b.id, y)?.t) ?? fill(db.fact(b.id, y)?.ts); return <Strip parts={t} colors={BANDS.map((x) => x.c)} label={t ? BANDS.map((x, i) => `${x.k}: ${fmt(t[i] / sum(t), 'pct')}`).join(', ') : ''} />; } },
    ...([['t30', 'בתוך 30 יום'], ['t60p', 'מעל 60 יום'], ['t120p', 'מעל 120 יום']] as const).map(([m, h]): Col<Body> => ({ key: m, head: h, num: true, sort: (b) => v(m, b), cell: (b) => fmt(v(m, b), 'pct') }))];
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="כמה זמן מחכים לתשובה?">החוק קובע 30 יום למענה, ומאפשר לרשות להאריך אותם בהחלטה מנומקת, ברוב המקרים עד 120 יום. לכן תשובה אחרי 30 יום אינה בהכרח הפרה של החוק.</PageHead>
      <div className="bar"><Seg label="סוג הרשויות" value={sec} onChange={(s) => set({ s })} options={[['gov', SECTOR.gov], ['local', SECTOR.local]]} /><Select label="שנה" value={y} onChange={(x) => set({ y: x })}><YearOptions years={N.map((r) => r.y)} /></Select><Select label="רק רשויות עם לפחות" value={q.min} onChange={(min) => set({ min })}>{[1, 10, 30, 50, 100].map((n) => <option key={n} value={n}>{n === 1 ? 'בקשה אחת' : `${n} בקשות`}</option>)}</Select></div>
      <div className="grid g3">
        {([['t30', 'מהתשובות ניתנו בתוך 30 יום', 1], ['t60p', 'ניתנו אחרי יותר מ־60 יום', -1], ['t120p', 'ניתנו אחרי יותר מ־120 יום', -1]] as const).map(([m, l, dir]) => { const d = delta(g(m), g(m, y - 1), 'pct'); return <div className="card" key={m}><Stat v={fmt(g(m), 'pct')} label={l} sub={d && <span className={d.d * dir > 0.05 ? 'up' : d.d * dir < -0.05 ? 'down' : ''}>{d.text} לעומת {y - 1}</span>} /></div>; })}
      </div>
      <div className="grid g2" style={{ marginTop: 18 }}>
        <Shares title="זמני המענה לאורך השנים" sub="חלק מהבקשות שנענו" file={`times-${sec}`} labels={N.map((r) => r.y)} parts={BANDS.map((b) => ({ name: b.k, color: b.c }))} rows={N.map((r) => r.t ?? r.te ?? null)} est={N.map((r) => !r.t)} height={330} note="מילוי בהיר: אומדן לפי אחוזים שפורסמו. הדוחות מפרסמים קבוצות של ימים, ולכן אין כאן ממוצע או חציון של ימים." />
        <Lines title="מענה בתוך 30 יום, לפי סוג הרשות" file={`t30-groups-${sec}`} unit="pct" years={N.map((r) => r.y)} height={330} lines={GROUPS.filter((x) => bodies.some((b) => b.group === x) && x !== 'בית חולים גריאטרי').slice(0, 6).map((x) => ({ name: GROUP_MANY[x], data: N.map((r) => groupValue(db, 't30', db.bodies.filter((b) => b.group === x).map((b) => b.id), r.y).v) }))} />
        <BarCard title={`הכי מהר ב־${y}`} sub={`חלק התשובות בתוך 30 יום, ברשויות עם לפחות ${q.min} בקשות`} file={`fastest-${sec}-${y}`} unit="pct" max={1} rows={fast.slice(0, 12).map((b) => bar(b, 't30'))} />
        <BarCard title={`הכי הרבה תשובות אחרי 120 יום ב־${y}`} sub="מחוץ לתקופה המרבית שהחוק קובע ברוב המקרים" file={`slowest-${sec}-${y}`} unit="pct" max={1} rows={slow.slice(0, 12).map((b) => ({ ...bar(b, 't120p'), color: 'c2' }))} note="ייתכנו סיבות מוצדקות, למשל פנייה לצד שלישי. זו אינדיקציה, לא קביעה משפטית." />
      </div>
      {change.length > 4 && <Section title={`מי השתנה הכי הרבה מ־${y - 1} ל־${y}?`} sub="השינוי בשיעור המענה בתוך 30 יום, בנקודות אחוז."><div className="grid g2">
        <BarCard title="השתפרו" file="improved" unit="count" rows={change.filter((x) => x.d > 0).slice(0, 8).map(({ b, d }) => ({ ...bar(b, 't30'), v: d, text: `⁦+${(d * 100).toFixed(0)}⁩`, small: `${fmt(v('t30', b, y - 1), 'pct')} ← ${fmt(v('t30', b), 'pct')}` }))} />
        <BarCard title="ירדו" file="declined" unit="count" rows={change.filter((x) => x.d < 0).reverse().slice(0, 8).map(({ b, d }) => ({ ...bar(b, 't30'), v: -d, color: 'c2', text: `⁦${(d * 100).toFixed(0)}⁩`, small: `${fmt(v('t30', b, y - 1), 'pct')} ← ${fmt(v('t30', b), 'pct')}` }))} />
      </div></Section>}
      <Section title={`כל הרשויות, ${y}`} sub={`${rows.length} רשויות עם לפחות ${q.min} בקשות ועם פילוח של זמני המענה. ${now ? `${now.n - rows.length} אחרות לא מוצגות.` : ''}`}>
        <ul className="legend">{BANDS.map((b) => <li key={b.k}><i style={{ background: `var(--${b.c})` }} />{b.k}</li>)}</ul>
        <Table rows={rows} cols={cols} caption={`זמני מענה, ${y}`} name={`times-${sec}-${y}`} first="t30" />
      </Section>
    </div>
  );
}
