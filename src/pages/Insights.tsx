import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bars, Lines } from '../components/Chart';
import { citation, Loading, PageHead, Section, Seg, usePageTitle, useQuery } from '../components/ui';
import { LATEST, useDb, useFile } from '../lib/data';
import { saveXlsx } from '../lib/exporting';
import { insights, THEMES, type Insight } from '../lib/insights';

/** one finding: the sentence, the numbers behind it, who was counted and what must not be concluded */
export function InsightCard({ i }: { i: Insight }) {
  const [ok, set] = useState(false), text = () => `${i.title}. ${i.text} (${i.base}.) ${citation(i.title, i.line ? `${i.line.years[0]}–${i.line.years.at(-1)}` : String(LATEST))}`;
  return (
    <article className="card insight" id={i.id}>
      <p className="kicker">{i.theme}</p><h3>{i.title}</h3><p>{i.text}</p>
      {i.bars && <Bars unit={i.unit} lab="190px" rows={i.bars.map((b, k) => ({ key: String(k), ...b }))} />}
      <dl className="small"><dt>מה נספר</dt><dd>{i.base}.</dd><dt>מה לא להסיק</dt><dd>{i.limit}</dd></dl>
      <div className="row"><Link className="btn mini" to={i.to[0]}>{i.to[1]}</Link><button type="button" className="btn mini" aria-label={`העתקה עם ציטוט: ${i.title}`} onClick={() => navigator.clipboard.writeText(text()).then(() => { set(true); setTimeout(() => set(false), 2200); }, () => prompt('הטקסט', text()))}><span aria-live="polite">{ok ? 'הועתק' : 'העתקה עם ציטוט'}</span></button></div>
    </article>
  );
}
function LineCard({ i }: { i: Insight }) { return <div className="insight-line"><InsightCard i={i} /><Lines title={i.line!.title} file={`insight-${i.id}`} unit={i.unit} years={i.line!.years} lines={i.line!.lines} height={250} /></div>; }

export default function Insights() {
  usePageTitle('תובנות מהנתונים');
  const db = useDb(), [q, set] = useQuery({ n: 'all' }), c = useFile('cases'), k = useFile('complaints'), list = useMemo(() => insights(db, c.data, k.data), [db, c.data, k.data]), theme = THEMES.find((t) => t === q.n), show = list.filter((i) => !theme || i.theme === theme), wait = !c.data || !k.data;
  return (
    <div className="wrap page">
      <PageHead kicker="ניתוח" title="תובנות מהנתונים">ממצאים שעולים מהנתונים, עם המספרים שמאחוריהם. ליד כל ממצא כתוב מה נספר, מה אי אפשר להסיק ממנו, ואיפה אפשר להמשיך לבדוק.</PageHead>
      <div className="row between" style={{ marginTop: 20 }}><Seg label="נושא" value={theme ?? 'all'} onChange={(n) => set({ n })} options={[['all', 'הכול'], ...THEMES.map((t) => [t, t] as const)]} />
        <button type="button" className="btn mini" disabled={wait} onClick={() => saveXlsx([['נושא', 'ממצא', 'פירוט', 'מה נספר', 'מה לא להסיק'], ...list.map((i) => [i.theme, i.title, i.text, i.base, i.limit])], 'foi-insights')}>הורדת כל הממצאים</button></div>
      {THEMES.filter((t) => show.some((i) => i.theme === t)).map((t) => { const a = show.filter((i) => i.theme === t); return <Section key={t} title={t}><div className="grid">{a.filter((i) => i.line).map((i) => <LineCard key={i.id} i={i} />)}<div className="grid g2">{a.filter((i) => !i.line).map((i) => <InsightCard key={i.id} i={i} />)}</div></div></Section>; })}
      {wait && (!theme || theme === 'תלונות ובתי משפט') && <Loading what="התלונות והעתירות" error={c.error || k.error} retry={() => { c.retry(); k.retry(); }} />}
      <Section title="איך נוצרו הממצאים?"><p className="note">כל משפט נבנה מכלל קבוע, והמספרים ומילות הכיוון (״עלה״, ״ירד״) מחושבים מהנתונים בכל פתיחה של הדף. הדף אינו פונה למודל שפה. הממצאים הם של האתר, שאינו רשמי, ולא של היחידה הממשלתית לחופש המידע. <Link to="/method">שיטת החישוב</Link></p></Section>
    </div>
  );
}
