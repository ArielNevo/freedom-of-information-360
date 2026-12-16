import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { PageHead, Section, Seg, Select, ShareButton, Table, usePageTitle, useQuery, YearOptions, type Col } from '../components/ui';
import { GROUPS, LATEST, SECTOR, useDb } from '../lib/data';
import { fmt, int } from '../lib/format';
import { DEFAULT_WEIGHTS, GROUP_MANY, MIN_REQUESTS, PARTS, transparency, type Score } from '../lib/metrics';
import type { Sector } from '../lib/types';

const RAW: ((v: number) => string)[] = [(v) => fmt(v, 'pct'), (v) => fmt(v, 'pct'), (v) => `${fmt(-v, 'rate')} ל־100 בקשות`, (v) => fmt(v, 'pct'), (v) => fmt(v, 'pct')];

export default function Index() {
  usePageTitle('מדד שקיפות לפי בחירה');
  const db = useDb(), [q, set] = useQuery({ s: 'gov', g: 'all', y: String(LATEST), w: DEFAULT_WEIGHTS.join('-') }), sec = q.s as Sector, y = +q.y;
  const w = PARTS.map((_, i) => { const x = Number(q.w.split('-')[i]); return Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : DEFAULT_WEIGHTS[i]; }), sum = w.reduce((a, b) => a + b, 0), active = PARTS.map((_, i) => sec === 'gov' || (i !== 2 && i !== 3));
  const ids = useMemo(() => db.bodies.filter((b) => b.sector === sec && (q.g === 'all' || b.group === q.g)).map((b) => b.id), [db, sec, q.g]), { rows, skipped } = useMemo(() => transparency(db, ids, y, w), [ids, y, q.w]); // eslint-disable-line
  const name = (id: string) => db.byId.get(id)!.short ?? db.byId.get(id)!.name, groups = GROUPS.filter((g) => db.bodies.some((b) => b.sector === sec && b.group === g)), usedW = w.reduce((s, x, i) => s + (active[i] ? x : 0), 0), shaky = rows.filter((r) => r.high - r.low > 10).length;
  const cols: Col<Score>[] = [
    { key: 'rank', head: 'מקום', num: true, sort: (r) => r.rank, cell: (r) => r.rank },
    { key: 'n', head: 'רשות', th: true, sort: (r) => name(r.id), csv: (r) => db.byId.get(r.id)!.name, cell: (r) => <Link to={`/authority/${r.id}?y=${y}`}>{name(r.id)}</Link> },
    { key: 's', head: 'ציון', num: true, sort: (r) => r.score, cell: (r) => <b>{r.score.toFixed(0)}</b> },
    { key: 'range', head: 'טווח המקומות', num: true, sort: (r) => r.high - r.low, csv: (r) => `${r.low}-${r.high}`, cell: (r) => <span title="המקומות שהרשות מקבלת כשמשנים כל משקל ב־10 נקודות">{r.low === r.high ? r.low : `${r.low}–${r.high}`}</span> },
    ...PARTS.map((p, i): Col<Score> => ({ key: p.k, head: p.name, num: true, sort: (r) => r.parts[i], cell: (r) => (r.parts[i] == null ? <span className="miss">אין נתון</span> : <span title={RAW[i](r.raw[i]!)} style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><span aria-hidden="true" style={{ width: 54, height: 8, borderRadius: 4, background: 'var(--grid)', overflow: 'hidden', display: 'inline-block' }}><i style={{ display: 'block', height: '100%', width: `${r.parts[i]}%`, background: 'var(--c1)' }} /></span>{r.parts[i]!.toFixed(0)}</span>) })).filter((_, i) => active[i])];
  return (
    <div className="wrap page">
      <PageHead kicker="הרשויות" title="מה חשוב לך בשקיפות?">קובעים כמה שוקל כל רכיב, והרשימה מסתדרת מחדש. זה כלי לחשיבה ולא דירוג.</PageHead>
      <p className="note warn" role="note" style={{ marginTop: 18 }}><b>המדד אינו רשמי.</b> הוא לא פורסם ולא אושר על ידי היחידה הממשלתית לחופש המידע או משרד המשפטים. הציון תלוי במשקלים שנבחרו, והוא משווה רשויות זו לזו ולא קובע מי עומדת בחוק.</p>
      <div className="bar"><Seg label="סוג הרשויות" value={sec} onChange={(s) => set({ s, g: 'all' })} options={[['gov', SECTOR.gov], ['local', SECTOR.local]]} /><Select label="מול מי משווים" value={q.g} onChange={(g) => set({ g })}><option value="all">כל {SECTOR[sec]}</option>{groups.map((g) => <option key={g} value={g}>{GROUP_MANY[g]}</option>)}</Select><Select label="שנה" value={y} onChange={(x) => set({ y: x })}><YearOptions years={db.years.filter((x) => x >= 2021)} /></Select><ShareButton /></div>
      <div className="grid side">
        <form className="card" onSubmit={(e) => e.preventDefault()} aria-label="משקל הרכיבים">
          <h2 style={{ fontSize: '1.1rem' }}>המשקלים</h2>
          {PARTS.map((p, i) => (
            <div key={p.k} style={{ marginTop: 16, opacity: active[i] ? 1 : 0.6 }}>
              <label htmlFor={p.k} style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>{p.name}</span><output htmlFor={p.k} className="num">{active[i] ? (usedW ? `${Math.round((w[i] / usedW) * 100)}%` : '0%') : 'לא רלוונטי'}</output></label>
              <input id={p.k} type="range" min={0} max={100} step={5} value={w[i]} disabled={!active[i]} onChange={(e) => set({ w: w.map((x, j) => (j === i ? +e.target.value : x)).join('-') })} style={{ width: '100%', accentColor: 'var(--c1)', minHeight: 28 }} aria-describedby={`${p.k}h`} />
              <p id={`${p.k}h`} className="small muted">{p.how}</p>
            </div>))}
          <button type="button" className="btn" style={{ marginTop: 16, width: '100%' }} disabled={q.w === DEFAULT_WEIGHTS.join('-')} onClick={() => set({ w: DEFAULT_WEIGHTS.join('-') })}>חזרה למשקלים שבהתחלה</button>
        </form>
        <div style={{ minWidth: 0 }}>
          <p role="status" style={{ marginBottom: 10 }}><b>{int(rows.length)}</b> רשויות נכנסו להשוואה, <b>{int(skipped.length)}</b> לא נכנסו. {shaky > 0 && <>אצל {int(shaky)} מהן המקום זז ביותר מ־10 מקומות כשמשנים משקל אחד במעט.</>}</p>
          {sum && usedW ? <Table rows={rows} cols={cols} caption="מדד לפי המשקלים שנבחרו" name={`index-${sec}-${y}`} first="rank" dir={1} height="900px" page={100} /> : <p className="empty">כל המשקלים אפס. צריך לתת משקל לפחות לרכיב אחד.</p>}
        </div>
      </div>
      <Section title="איך מחשבים?">
        <ul className="facts">
          <li>כל רכיב מקבל ציון בין 0 ל־100, לפי המקום של הרשות בין הרשויות שמשווים אליהן. 80 פירושו שהיא טובה יותר מכ־80% מהן באותו רכיב. הערך עצמו מופיע כשעומדים על הציון.</li>
          <li>רכיב שאין לו נתון לא נחשב כאפס. המשקל שלו מתחלק בין הרכיבים האחרים, כדי שרשות לא תיענש על נתון שלא פורסם.</li>
          <li>רשות נכנסת רק אם היו לה לפחות {MIN_REQUESTS} בקשות ונתונים בשלושה רכיבים לפחות.</li>
          <li>״טווח המקומות״ מראה כמה המקום יציב: הוא מחושב אחרי שינוי של כל משקל ב־10 נקודות למעלה ולמטה. טווח רחב פירושו שאי אפשר להסתמך על המקום המדויק.</li>
          <li>דחייה של בקשה יכולה להיות מוצדקת. לכן ציון נמוך ב״מסירת מידע״ לא מעיד לבדו על התנהלות לא תקינה.</li>
        </ul>
      </Section>
      {skipped.length > 0 && <details className="fold" style={{ marginTop: 20 }}><summary>הרשויות שלא נכנסו ({int(skipped.length)})</summary><ul style={{ columns: '260px auto' }}>{skipped.map((s) => <li key={s.id}><Link to={`/authority/${s.id}`}>{name(s.id)}</Link> <span className="small muted">{s.why}</span></li>)}</ul></details>}
    </div>
  );
}
