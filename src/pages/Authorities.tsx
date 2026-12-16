import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { bare, bodyWords, PageHead, Select, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { GROUPS, SECTOR, useDb } from '../lib/data';
import { fmt, int } from '../lib/format';
import { metric, value, whyMissing } from '../lib/metrics';
import type { Body } from '../lib/types';

export default function Authorities() {
  usePageTitle('כל הרשויות');
  const db = useDb(), [q, set] = useQuery({ s: 'all', g: 'all', y: '2025', t: '' }), y = +q.y;
  const rows = useMemo(() => { const w = bare(q.t).split(' ').filter(Boolean); return db.bodies.filter((b) => (q.s === 'all' || b.sector === q.s) && (q.g === 'all' || b.group === q.g) && w.every((x) => `${bodyWords(b)} ${bare(b.district ?? '')}`.includes(x))); }, [db, q]);
  const cols = useMemo(() => {
    const col = (id: string): Col<Body> => { const m = metric(db, id); return { key: id, head: m.name, num: true, sort: (b) => value(db, id, b.id, y)?.v ?? null, csv: (b) => value(db, id, b.id, y)?.v ?? whyMissing(db, id, b.id, y), cell: (b) => { const v = value(db, id, b.id, y); return v ? fmt(v.v, m.unit) : <span className="miss">{whyMissing(db, id, b.id, y)}</span>; } }; };
    return [{ key: 'n', head: 'רשות', th: true, sort: (b) => b.short ?? b.name, csv: (b) => b.name, cell: (b) => <Link to={`/authority/${b.id}`}>{b.name}</Link> }, { key: 'g', head: 'סוג', sort: (b) => b.group, cell: (b) => b.group }, col('requests'), col('given'), col('refused'), col('t30'), col('petitions')] as Col<Body>[];
  }, [db, y]);
  return (
    <div className="wrap page">
      <PageHead kicker="הרשויות" title="כל הרשויות, בטבלה אחת">לוחצים על שם כדי לפתוח את עמוד הרשות, ועל כותרת של עמודה כדי למיין.</PageHead>
      <div className="bar">
        <label className="field">חיפוש בשם או במחוז<input className="inp" value={q.t} onChange={(e) => set({ t: e.target.value })} placeholder="למשל: בריאות, חיפה" /></label>
        <Select label="תחום" value={q.s} onChange={(s) => set({ s, g: 'all' })}><option value="all">הכול</option><option value="gov">{SECTOR.gov}</option><option value="local">{SECTOR.local}</option></Select>
        <Select label="סוג הרשות" value={q.g} onChange={(g) => set({ g })}><option value="all">כל הסוגים</option>{GROUPS.filter((g) => q.s === 'all' || db.bodies.some((b) => b.group === g && b.sector === q.s)).map((g) => <option key={g}>{g}</option>)}</Select>
        <Select label="שנה" value={q.y} onChange={(v) => set({ y: v })}><YearOptions years={db.years} /></Select>
      </div>
      <p className="muted" role="status" style={{ marginBottom: 8 }}>{int(rows.length)} רשויות</p>
      <Table rows={rows} cols={cols} caption={`רשויות, ${y}`} name={`authorities-${y}`} first="requests" height="72vh" />
      <p className="note" style={{ marginTop: 16 }}>שיעורים ברשות עם מעט בקשות משתנים מאוד משנה לשנה. ברשות עם 5 בקשות, בקשה אחת היא 20%.</p>
    </div>
  );
}
