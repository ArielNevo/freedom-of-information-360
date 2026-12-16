import { Link } from 'react-router-dom';
import { BarCard, Lines } from '../components/Chart';
import { Ext, PageHead, Section, Seg, Select, Stat, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { groundLabel, groundName, LATEST, SECTOR, useDb } from '../lib/data';
import { delta, fmt, int } from '../lib/format';
import { groupValue, value } from '../lib/metrics';
import type { Body, Sector } from '../lib/types';

export default function Refusals() {
  usePageTitle('סירובים');
  const db = useDb(), [q, set] = useQuery({ s: 'gov', y: String(LATEST), min: '50', g: '' }), y = +q.y, sec = q.s as Sector, N = db.national[sec], years = N.filter((r) => r.g).map((r) => r.y), yy = years.includes(y) ? y : years.at(-1)!;
  const bodies = db.bodies.filter((b) => b.sector === sec), ids = bodies.map((b) => b.id), v = (b: Body) => value(db, 'refused', b.id, yy), name = (b: Body) => b.short ?? b.name;
  const rows = bodies.filter((b) => (db.fact(b.id, yy)?.r ?? 0) >= +q.min && v(b)), nat = N.find((r) => r.y === yy)!, grounds = nat.g!.filter(([g]) => g !== '?'), all = grounds.reduce((s, [, n]) => s + n, 0), refusedN = nat.o?.[2] ?? 0, g0 = groupValue(db, 'refused', ids, yy).v, d = delta(g0, groupValue(db, 'refused', ids, yy - 1).v, 'pct');
  const sel = q.g && db.grounds[q.g] ? q.g : '', users = sel ? bodies.map((b) => ({ b, n: db.fact(b.id, yy)?.g?.find((x) => x[0] === sel)?.[1] ?? 0 })).filter((x) => x.n).sort((a, b) => b.n - a.n) : [];
  const top5 = grounds.filter(([g]) => g !== 'other').slice(0, 5).map(([g]) => g), shareOf = (r: (typeof N)[number], g: string) => { if (!r.g) return null; const t = r.g.reduce((s, x) => s + x[1], 0); return (r.g.find((x) => x[0] === g)?.[1] ?? 0) / t; };
  const cols: Col<Body>[] = [
    { key: 'n', head: 'רשות', th: true, sort: name, csv: (b) => b.name, cell: (b) => <Link to={`/authority/${b.id}?y=${yy}`}>{name(b)}</Link> }, { key: 'r', head: 'בקשות', num: true, sort: (b) => db.fact(b.id, yy)!.r!, cell: (b) => int(db.fact(b.id, yy)!.r) },
    { key: 'x', head: 'נדחו', num: true, sort: (b) => db.fact(b.id, yy)!.o![2] ?? 0, cell: (b) => int(db.fact(b.id, yy)!.o![2] ?? 0) }, { key: 'p', head: 'שיעור הדחייה', num: true, sort: (b) => v(b)!.v, cell: (b) => fmt(v(b)!.v, 'pct') }, { key: 'was', head: String(yy - 1), num: true, sort: (b) => value(db, 'refused', b.id, yy - 1)?.v ?? null, cell: (b) => fmt(value(db, 'refused', b.id, yy - 1)?.v, 'pct') },
    { key: 'g', head: 'העילה המובילה', sort: (b) => db.fact(b.id, yy)?.g?.[0]?.[0] ?? null, csv: (b) => { const x = db.fact(b.id, yy)?.g?.[0]; return x ? groundLabel(x[0], db) : null; }, cell: (b) => { const x = db.fact(b.id, yy)?.g?.[0]; return x ? <>{groundName(x[0], db)} <span className="muted small">סעיף {x[0]} · {int(x[1])}</span></> : <span className="miss">לא צוינה</span>; } }];
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="מתי הרשות אומרת לא, ולמה?">חוק חופש המידע מונה את הסיבות שמאפשרות לרשות לסרב, ואת המידע שאסור לה למסור. דחייה לפי סעיף כזה יכולה להיות מוצדקת, ולכן שיעור דחייה גבוה לא מעיד לבדו על הפרת החוק.</PageHead>
      <div className="bar"><Seg label="סוג הרשויות" value={sec} onChange={(s) => set({ s, g: '' })} options={[['gov', SECTOR.gov], ['local', SECTOR.local]]} /><Select label="שנה" value={yy} onChange={(x) => set({ y: x })}><YearOptions years={years} /></Select><Select label="רק רשויות עם לפחות" value={q.min} onChange={(min) => set({ min })}>{[10, 30, 50, 100].map((n) => <option key={n} value={n}>{n} בקשות</option>)}</Select></div>
      <div className="grid g3">
        <div className="card"><Stat v={fmt(g0, 'pct')} label={`מהבקשות נדחו ב־${yy}`} sub={d && `${d.text} לעומת ${yy - 1}`} /></div>
        <div className="card"><Stat v={int(refusedN)} label="בקשות שנדחו" sub="לא כולל מסירה חלקית" /></div>
        <div className="card"><Stat v={int(all)} label="עילות שצוינו" sub={`יותר ממספר הדחיות: בקשה אחת יכולה לקבל כמה עילות, וגם מסירה חלקית מנומקת בעילה`} /></div>
      </div>
      <div className="grid g2" style={{ marginTop: 18 }}>
        <BarCard title={`העילות ב־${yy}`} sub="לחיצה על עילה מציגה מי השתמש בה" file={`grounds-${sec}-${yy}`} unit="count" lab="250px" rows={grounds.slice(0, 14).map(([g, n]) => ({ key: g, label: groundLabel(g, db), v: n, me: g === sel, color: sel && g !== sel ? 'rest' : 'c1', onClick: g === 'other' ? undefined : () => set({ g: g === sel ? '' : g }, true) }))} note={`לפי ארבע העילות המובילות בכל רשות. ${sec === 'gov' && yy === 2025 ? 'שני ניסוחים של סעיף 8(3) אוחדו, ולכן הוא ראשון כאן ושני בדוח הרשמי.' : ''}`} />
        {sel ? <BarCard title={`מי השתמש בעילה ״${db.grounds[sel][0]}״?`} sub={db.grounds[sel][1]} file={`ground-${sec}-${yy}`} unit="count" rows={users.slice(0, 14).map(({ b, n }) => ({ key: b.id, label: name(b), v: n, to: `/authority/${b.id}?y=${yy}` }))} note={`${users.length} רשויות ציינו את העילה בין ארבע המובילות שלהן.`} />
          : <BarCard title={`שיעור הדחייה הגבוה ביותר ב־${yy}`} sub={`ברשויות עם לפחות ${q.min} בקשות`} file={`refused-${sec}-${yy}`} unit="pct" max={1} rows={[...rows].sort((a, b) => v(b)!.v - v(a)!.v).slice(0, 14).map((b) => ({ key: b.id, label: name(b), v: v(b)!.v, to: `/authority/${b.id}?y=${yy}`, small: `${int(db.fact(b.id, yy)!.o![2])} מתוך ${int(db.fact(b.id, yy)!.r)}`, color: 'c2' }))} />}
        <Lines title="שיעור הדחייה לאורך השנים" file="refused-years" unit="pct" years={db.years} lines={[{ name: SECTOR.gov, color: 'c1', data: db.years.map((x) => groupValue(db, 'refused', db.bodies.filter((b) => b.sector === 'gov').map((b) => b.id), x).v) }, { name: SECTOR.local, color: 'c2', data: db.years.map((x) => groupValue(db, 'refused', db.bodies.filter((b) => b.sector === 'local').map((b) => b.id), x).v) }]} />
        <Lines title="משקל העילות לאורך השנים" sub="חמש העילות המובילות, כחלק מכל העילות שצוינו" file={`grounds-years-${sec}`} unit="pct" years={years} lines={top5.map((g) => ({ name: `${groundName(g, db)}, ${g}`, data: years.map((x) => shareOf(N.find((r) => r.y === x)!, g)) }))} />
      </div>
      <Section title={`כל הרשויות, ${yy}`} sub={`${rows.length} רשויות עם לפחות ${q.min} בקשות.`}><Table rows={rows} cols={cols} caption={`סירובים, ${yy}`} name={`refusals-${sec}-${yy}`} first="p" /></Section>
      <Section title="מה אומר כל סעיף?" sub={<>הסבר קצר במילים פשוטות. הנוסח המחייב הוא <Ext href="https://www.gov.il/he/pages/annotated_foi_law">נוסח החוק</Ext>.</>}>
        <dl className="grid g3" style={{ gap: 12 }}>{Object.entries(db.grounds).filter(([g]) => g !== '?').map(([g, [t, x]]) => <div key={g} className="card" style={{ padding: '12px 16px' }}><dt style={{ fontWeight: 700 }}>סעיף {g} · {t}</dt><dd className="small">{x}</dd></div>)}</dl>
      </Section>
    </div>
  );
}
