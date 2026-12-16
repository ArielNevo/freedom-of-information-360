import { Link } from 'react-router-dom';
import { BarCard, Lines, type Line } from '../components/Chart';
import { BodyPicker, PageHead, Section, Select, ShareButton, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { GROUPS, LATEST, SECTOR, useDb } from '../lib/data';
import { delta, fmt } from '../lib/format';
import { AGG, GROUP_MANY, groupValue, isAmount, metric, peers, value, whyMissing, type Agg } from '../lib/metrics';
import type { MetricDef } from '../lib/types';

const SETS: [string, string][] = [
  ['משרדים גדולים', 'ministry-of-health,ministry-of-education,ministry-of-finance,ministry-of-justice,ministry-of-interior'], ['גופי אכיפה וביטחון', 'israel-police,israel-defense-forces,israel-prison-service,ministry-of-defense'],
  ['ערים גדולות', 'jerusalem,tel-aviv-yafo,haifa,rishon-leziyyon,petah-tiqwa,beer-sheva'], ['בתי חולים', 'sheba-hospital,ichilov-hospital,rambam-hospital,shamir-hospital']];

export default function Compare() {
  usePageTitle('השוואה בין רשויות');
  const db = useDb(), [q, set] = useQuery({ ids: 'ministry-of-health,ministry-of-education,ministry-of-finance', y: String(LATEST), m: 'given', ref: 'total', grp: 'auto' }), y = +q.y;
  const ids = q.ids.split(',').filter((i) => db.byId.has(i)).slice(0, 10), bodies = ids.map((i) => db.byId.get(i)!), m = metric(db, q.m), name = (i: string) => db.byId.get(i)!.short ?? db.byId.get(i)!.name;
  const write = (a: string[]) => set({ ids: a.join(',') || '-' }, true);
  // the group the chosen authorities are measured against
  const auto = bodies[0]?.sector ?? 'gov', refIds = (q.grp === 'auto' ? (ids.length === 1 ? peers(db, ids[0]).ids : db.bodies.filter((b) => b.sector === auto).map((b) => b.id)) : q.grp === 'gov' || q.grp === 'local' ? db.bodies.filter((b) => b.sector === q.grp).map((b) => b.id) : db.bodies.filter((b) => b.group === q.grp).map((b) => b.id));
  const refLabel = q.grp === 'auto' ? (ids.length === 1 ? peers(db, ids[0]).label : SECTOR[auto]) : SECTOR[q.grp as 'gov'] ?? GROUP_MANY[q.grp], refName = `${q.ref === 'total' ? 'ממוצע משוקלל' : AGG[q.ref as Agg]}: ${refLabel}`;
  const agg: Agg = isAmount(m) && q.ref === 'total' ? 'mean' : (q.ref as Agg);
  const lines: Line[] = [...ids.slice(0, 6).map((i, k) => ({ name: name(i), color: `c${k + 1}`, data: db.years.map((x) => value(db, q.m, i, x)?.v ?? null), est: db.years.map((x) => !!value(db, q.m, i, x)?.est) })), ...(ids.length <= 6 ? [{ name: isAmount(m) && q.ref === 'total' ? `ממוצע: ${refLabel}` : refName, color: 'rest', dash: true, data: db.years.map((x) => groupValue(db, q.m, refIds, x, agg).v) }] : [])];
  const show = db.metrics.filter((x) => !(bodies.every((b) => b.sector === 'gov') && x.id === 'per10k'));
  const cols: Col<MetricDef>[] = [{ key: 'm', head: 'מדד', th: true, cell: (r) => <button type="button" className="cellb" style={{ fontWeight: 600, textAlign: 'start' }} onClick={() => set({ m: r.id })}>{r.name}</button>, csv: (r) => r.name },
    ...bodies.map((b): Col<MetricDef> => ({ key: b.id, head: b.short ?? b.name, num: true, csv: (r) => value(db, r.id, b.id, y)?.v ?? whyMissing(db, r.id, b.id, y), cell: (r) => { const v = value(db, r.id, b.id, y), d = delta(v?.v, value(db, r.id, b.id, y - 1)?.v, r.unit); return v ? <>{fmt(v.v, r.unit)}{d && r.id !== 'growth' && <div className={`small ${r.dir && Math.abs(d.d) >= 0.05 ? (d.d * r.dir > 0 ? 'up' : 'down') : 'muted'}`}>{d.text}</div>}</> : <span className="miss">{whyMissing(db, r.id, b.id, y)}</span>; } })),
    { key: 'ref', head: refLabel, num: true, csv: (r) => groupValue(db, r.id, refIds, y, isAmount(r) && q.ref === 'total' ? 'mean' : (q.ref as Agg)).v, cell: (r) => <span className="muted">{fmt(groupValue(db, r.id, refIds, y, isAmount(r) && q.ref === 'total' ? 'mean' : (q.ref as Agg)).v, r.unit)}</span> }];
  return (
    <div className="wrap page">
      <PageHead kicker="הרשויות" title="איך רשות אחת נראית ליד אחרת?">בוחרים עד 10 רשויות. אפשר לערבב משרדים ורשויות מקומיות, אבל כדאי לזכור שהן מקבלות בקשות מסוג שונה.</PageHead>
      <div className="bar">
        <BodyPicker label={ids.length >= 10 ? 'נבחרו 10 רשויות, וזה המספר המרבי' : 'הוספת רשות'} only={(b) => !ids.includes(b.id)} onPick={(b) => ids.length < 10 && write([...ids, b.id])} />
        <Select label="שנה" value={q.y} onChange={(v) => set({ y: v })}><YearOptions years={db.years} /></Select>
        <Select label="מדד בתרשימים" value={q.m} onChange={(v) => set({ m: v })}>{[...new Set(show.map((x) => x.group))].map((g) => <optgroup key={g} label={g}>{show.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}</Select>
        <Select label="קבוצת ייחוס" value={q.grp} onChange={(v) => set({ grp: v })}><option value="auto">אוטומטי</option><option value="gov">{SECTOR.gov}</option><option value="local">{SECTOR.local}</option>{GROUPS.map((g) => <option key={g} value={g}>{GROUP_MANY[g]}</option>)}</Select>
        <Select label="הייחוס הוא" value={q.ref} onChange={(v) => set({ ref: v })}><option value="total">ממוצע (בשיעורים: משוקלל)</option><option value="median">חציון</option><option value="top">סף הרבעון העליון</option></Select>
      </div>
      <div className="row between"><ul className="sel" aria-label="הרשויות שנבחרו">{bodies.map((b, i) => <li key={b.id}><i className="sw" style={{ background: i < 6 ? `var(--c${i + 1})` : 'var(--rest)' }} /><Link to={`/authority/${b.id}`}>{b.short ?? b.name}</Link><button type="button" aria-label={`הסרת ${b.name}`} onClick={() => write(ids.filter((x) => x !== b.id))}>×</button></li>)}</ul><ShareButton /></div>
      <div className="chips"><span className="small muted">בחירות מוכנות:</span>{SETS.map(([t, s]) => <button key={t} type="button" className="chip" onClick={() => set({ ids: s }, true)}>{t}</button>)}</div>
      {!ids.length ? <p className="empty card" style={{ marginTop: 20 }}>עוד לא נבחרו רשויות.</p> : (
        <>
          <div className="grid g2" style={{ marginTop: 20 }}>
            <BarCard title={`${m.name}, ${y}`} sub={m.def} file={`compare-${m.id}-${y}`} unit={m.unit} rows={[...bodies.map((b, i) => { const v = value(db, m.id, b.id, y); return { key: b.id, label: b.short ?? b.name, to: `/authority/${b.id}`, v: v?.v ?? null, text: v ? fmt(v.v, m.unit) : whyMissing(db, m.id, b.id, y), color: i < 6 ? `c${i + 1}` : 'rest' }; }).sort((a, b) => (b.v ?? -1e9) - (a.v ?? -1e9)), { key: 'ref', label: lines.at(-1)?.dash ? lines.at(-1)!.name : refName, v: groupValue(db, m.id, refIds, y, agg).v, color: 'rest' }]} note={m.limits} />
            <Lines title={`${m.name} לאורך השנים`} sub={ids.length > 6 ? 'בתרשים 6 הרשויות הראשונות. כולן בטבלה שלמטה.' : 'הקו המקווקו הוא קבוצת הייחוס'} file={`compare-${m.id}`} unit={m.unit} zero={m.id !== 'growth'} years={db.years} lines={lines} height={330} />
          </div>
          <Section title={`כל המדדים, ${y}`} sub="מתחת לכל מספר: השינוי לעומת השנה הקודמת. ירוק הוא שיפור ואדום הוא החמרה, ורק במדדים שיש להם כיוון ברור."><Table rows={show} cols={cols} caption={`השוואת מדדים, ${y}`} name={`compare-${y}`} height="75vh" /></Section>
        </>
      )}
    </div>
  );
}
