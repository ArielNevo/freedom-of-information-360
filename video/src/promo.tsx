/** The two promotional films: animated shots, one thought on the screen at a time, and the real screens of the site */
import type { ReactNode } from 'react';
import type { Db } from '../../src/lib/data';
import { End } from './cards';
import { C, clamp, Full, Ground, io, mix, N, on, rise, SANS, Screen, SERIF, when, type P } from './kit';

/** number of frames of every clip, at 24 a second. A clip that is shorter than its scene plays slower, and never stops */
export const clipInfo: Record<string, number> = {};
function Clip({ p, id, from = 0, to = 1, zoom = 1.05, children, shade = 'bottom' }: { p: P; id: string; from?: number; to?: number; zoom?: number; children?: ReactNode; shade?: 'bottom' | 'none' | 'all' }) {
  const n = clipInfo[id], a = from * p.d, len = (to - from) * p.d, k = clamp((p.t - a) / len), f = n ? Math.min(n, 1 + Math.floor(Math.min(k * len * 24 * Math.min(1, n / 24 / len), n - 1))) : 0;
  if (p.t < a - 0.5 || p.t > a + len + 0.02) return null;
  return <Full style={{ opacity: from ? clamp((p.t - a + 0.5) / 0.5) : 1, overflow: 'hidden', background: '#0a1727' }}><img src={n ? `./clips/${id}/${String(f).padStart(4, '0')}.jpg` : `./art/img/${id}.png`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', maxWidth: 'none', transform: `scale(${mix(1.01, zoom, k)})` }} />
    {shade !== 'none' && <Full style={{ background: shade === 'all' ? 'rgba(8,20,36,.5)' : 'linear-gradient(0deg,rgba(8,20,36,.82) 0%,rgba(8,20,36,.34) 26%,transparent 48%)' }} />}{children}</Full>;
}
const Say = ({ p, at, end, children, size = 92, style }: { p: P; at: number; end?: number; children: ReactNode; size?: number; style?: React.CSSProperties }) => { const k = on(p.t, at, 1) * (end ? 1 - on(p.t, end, 0.45, io) : 1); return <div style={{ position: 'absolute', bottom: 96, insetInlineStart: 130, insetInlineEnd: 130, font: `900 ${size}px/1.15 ${SERIF}`, color: '#fff', textShadow: '0 4px 40px rgba(6,16,30,.75)', ...rise(k, 40), ...style }}>{children}</div>; };
const Tag = ({ p, children }: { p: P; children: ReactNode }) => <div style={{ position: 'absolute', top: 44, insetInlineEnd: 54, font: `500 24px ${SANS}`, color: '#fff', background: 'rgba(8,20,36,.5)', padding: '8px 22px', borderRadius: 99, opacity: on(p.t, 0.6) * 0.95 }}>{children}</div>;
const Count = ({ v, k }: { v: number; k: number }) => <N>{Math.round(v * k).toLocaleString('en-US')}</N>;
const Envelope = ({ x, y, r, s = 1 }: { x: number; y: number; r: number; s?: number }) => <svg width="260" height="180" viewBox="0 0 260 180" style={{ position: 'absolute', left: x - 130, top: y - 90, transform: `rotate(${r}deg) scale(${s})`, filter: 'drop-shadow(0 0 46px rgba(244,191,54,.75))' }}><rect x="6" y="6" width="248" height="168" rx="12" fill="#ffe6a3" /><path d="M8 12l122 92L252 12" fill="none" stroke="#d99a2b" strokeWidth="7" strokeLinejoin="round" /><path d="M10 170l84-78M250 170l-84-78" stroke="#e7b552" strokeWidth="5" /></svg>;
const AI = 'הקריינות בקולו של ד״ר אריאל נבו. הקול, התמונות והתנועה הופקו בבינה מלאכותית.';

export const promoA = (db: Db): Record<string, (p: P) => ReactNode> => {
  const N25 = db.national.gov.find((r) => r.y === 2025)!.r + db.national.local.find((r) => r.y === 2025)!.r; if (!(N25 > 28000 && N25 < 29000)) throw new Error('the narration says more than 28,000');
  return {
    a1: (p) => <Clip p={p} id="a1"><Tag p={p}>הסיפורים להמחשה</Tag><Say p={p} at={when(p, 'מה איכות')}>מה איכות המים בבית הספר?</Say></Clip>,
    a2: (p) => { const z = when(p, 'וסטודנטית') / p.d; return <><Clip p={p} id="a2" to={z + 0.05}><Say p={p} at={when(p, 'למה קו')} end={p.d * z - 0.5}>למה קו האוטובוס השתנה?</Say></Clip><Clip p={p} id="a2b" from={z}><Say p={p} at={when(p, 'לאן הולך')}>לאן הולך הכסף?</Say></Clip><Tag p={p}>הסיפורים להמחשה</Tag></>; },
    a3: (p) => { const z = when(p, 'לשאול'), k = io(clamp(p.t / p.d)), fly = (q: number): [number, number] => [mix(1980, 330, q), 560 - Math.sin(q * Math.PI) * 330], [x, y] = fly(k); return <Ground dark t={p.t}>{Array.from({ length: 16 }, (_, i) => { const [a, b] = fly(clamp(k - i * 0.018)); return <i key={i} style={{ position: 'absolute', left: a + 90 + i * 9, top: b + Math.sin(i * 2.1) * 26, width: 9, height: 9, borderRadius: 9, background: C.gold, opacity: 0.6 - i * 0.034 }} />; })}<Envelope x={x} y={y} r={Math.sin(p.t * 1.6) * 8 - 6} s={0.9} />
      <Full style={{ display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 20, paddingTop: 260 }}><div style={{ font: `600 60px ${SANS}`, color: '#c9d7e5', ...rise(on(p.t, 0.8)) }}>החוק נותן לכולנו זכות פשוטה</div><div style={{ font: `900 250px/1.1 ${SERIF}`, color: '#fff', ...rise(on(p.t, z - 0.1, 1), 70) }}>לשאול</div></Full></Ground>; },
    a4: (p) => <Clip p={p} id="a4"><Say p={p} at={when(p, 'הוגשו')} size={190} style={{ lineHeight: 1 }}><Count v={N25} k={on(p.t, when(p, 'הוגשו'), 2.2, io)} /><div style={{ font: `600 48px/1.3 ${SANS}`, marginTop: 14 }}>בקשות מידע הוגשו ב־2025</div></Say></Clip>,
    a5: (p) => { const z = when(p, 'עכשיו'), k = on(p.t, z - 0.2, 1.4); return <><Clip p={p} id="a5" shade={p.t > z ? 'all' : 'bottom'}><Say p={p} at={when(p, 'התשובה')} end={z - 0.5}>פזור בעשרות קבצים</Say></Clip>{p.t > z - 0.2 && <Full><div style={{ position: 'absolute', inset: 0, opacity: k }}><Screen t={p.t} enter={z - 0.2} w={1320} x={300} y={110} shots={[[0, 'home']]} look={[{ at: 0 }]} /></div><div style={{ position: 'absolute', bottom: 34, insetInline: 0, textAlign: 'center', font: `900 66px ${SERIF}`, color: '#fff', ...rise(on(p.t, z + 0.4)) }}>הכול במקום אחד</div></Full>}</>; },
    a6: (p) => <Clip p={p} id="a6" zoom={1.08}>{['מי עונה מהר', 'מי מתעכב', 'ומה השתנה', 'בכול משרד'].map((w, i, A) => <Say key={w} p={p} at={when(p, w) - 0.1} end={i < 3 ? when(p, A[i + 1]) - 0.4 : undefined}>{['מי עונה מהר?', 'מי מתעכב?', 'ומה השתנה?', 'בכל משרד, ובכל עיר.'][i]}</Say>)}</Clip>,
    a7: (p) => <End p={p} line="גם השאלה שלכם מתחילה כאן" made={AI} />,
  };
};
export const promoB = (db: Db): Record<string, (p: P) => ReactNode> => {
  const years = new Map(db.national.history.rows.filter((r) => r.use !== false).map((r) => [r.y, r.v])), sum = [...years.values()].reduce((s, v) => s + v, 0) + db.national.local.reduce((s, r) => s + r.r, 0); // government from 2012, local authorities from 2018
  if (!(sum > 2e5 && sum < 2.2e5)) throw new Error(`the narration says more than 200,000, the data say ${sum}`);
  return {
    b1: (p) => <Clip p={p} id="b1"><Tag p={p}>הדמויות להמחשה</Tag><Say p={p} at={0.9} size={108}>מאחורי כל מספר יש אדם</Say></Clip>,
    b2: (p) => <Clip p={p} id="b2"><Say p={p} at={when(p, 'שחיפש')} size={108}>מישהו חיפש. בדק. וענה.</Say></Clip>,
    b3: (p) => <Clip p={p} id="b3" zoom={1.1}><Say p={p} at={0.5} size={170} style={{ textAlign: 'center', lineHeight: 1, bottom: 44 }}><Count v={Math.floor(sum / 1000) * 1000} k={on(p.t, 0.6, 2.6, io)} /><div style={{ font: `600 48px/1.3 ${SANS}`, marginTop: 14 }}>בקשות מידע שדווחו מאז 2012, לממשלה ולרשויות המקומיות</div></Say></Clip>,
    b4: (p) => <Clip p={p} id="b4" zoom={1.08}>{['איפה עונים', 'איפה מתקשים', 'ואיפה משתפרים'].map((w, i, A) => <Say key={w} p={p} at={when(p, w) - 0.1} end={i < 2 ? when(p, A[i + 1]) - 0.4 : undefined} size={120}>{w}</Say>)}</Clip>,
    b5: (p) => <Clip p={p} id="b5"><div style={{ position: 'absolute', top: 300, left: 110, width: 800, textAlign: 'right', font: `900 92px/1.2 ${SERIF}`, color: '#fff' }}><div style={rise(on(p.t, 0.9, 1))}>שיקול הדעת נשאר אנושי</div><div style={{ ...rise(on(p.t, when(p, 'לשאול שאלה'), 1)), font: `500 50px/1.4 ${SANS}`, color: C.gold, marginTop: 34 }}>הנתונים עוזרים לשאול שאלה טובה יותר</div></div></Clip>,
    b6: (p) => <Clip p={p} id="b6" zoom={1.08}><Say p={p} at={when(p, 'מתחיל')} size={120}>שירות טוב יותר</Say></Clip>,
    b7: (p) => { const L = ['מנתונים לתובנות', 'מתובנות להחלטות', 'מהחלטות להשפעה'], W = ['מנתונים', 'מתובנות', 'ומהחלטות']; return <End p={p} line={L.filter((_, i) => p.t > when(p, W[i]) - 0.15).join(', ') || ' '} made={AI} />; },
  };
};
