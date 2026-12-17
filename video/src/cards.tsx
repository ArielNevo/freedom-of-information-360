import { CdoMark } from '../../src/components/CdoLogo';
import { C, Full, Ground, Head, Kicker, N, on, rise, SANS, SERIF, type P } from './kit';

/** the mark of the site: a document under a magnifying glass, drawn line by line */
export const Mark = ({ t, size = 200 }: { t: number; size?: number }) => <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
  <rect width="40" height="40" rx="10" fill="#14365a" /><rect x="1" y="1" width="38" height="38" rx="9" stroke={C.gold} strokeOpacity=".7" />{['M11 9h12l6 6v8', 'M11 9v22h8'].map((d) => <path key={d} d={d} pathLength={1} strokeDasharray={`${on(t, 0.3, 1.2)} 2`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />)}<path d="M15.5 17h7M15.5 22h4" stroke={C.sky} strokeWidth="2.4" strokeLinecap="round" opacity={on(t, 1)} /><g style={{ opacity: on(t, 1.1), transform: `translate(${(1 - on(t, 1.1, 1)) * 7}px,0)` }}><circle cx="25.5" cy="26.5" r="5" stroke={C.gold} strokeWidth="2.6" /><path d="M29.2 30.2 33 34" stroke={C.gold} strokeWidth="2.8" strokeLinecap="round" /></g></svg>;

export function Title({ p, kicker, title, sub, dark }: { p: P; kicker: string; title: string; sub: string; dark?: boolean }) {
  return <Ground dark={dark} t={p.t}><Full style={{ display: 'grid', gridTemplateColumns: '1fr 480px', alignItems: 'center', padding: '0 150px' }}>
    <div style={{ display: 'grid', gap: 30 }}><Kicker k={on(p.t, 0.1)} dark={dark}>{kicker}</Kicker><Head size={132} k={on(p.t, 0.35, 1)}>{title}</Head><div style={{ font: `400 48px/1.4 ${SANS}`, color: dark ? '#c9d7e5' : C.mute, ...rise(on(p.t, 0.8, 1)) }}>{sub}</div></div>
    <div style={{ justifySelf: 'center', filter: 'drop-shadow(0 40px 60px rgba(8,24,42,.35))', transform: `translateY(${Math.sin(p.t * 0.9) * 8}px)` }}><Mark t={p.t} size={360} /></div></Full>
    <Full style={{ top: 'auto', height: 120, padding: '0 150px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', font: `500 28px ${SANS}`, color: dark ? '#b5c5d5' : C.mute, opacity: on(p.t, 1.2) }}><b style={{ font: `800 36px ${SERIF}`, color: dark ? '#fff' : C.ink }}>חופש המידע 360</b><span>אתר לא רשמי, פרויקט של יחידת ה־CDO במשרד המשפטים</span></Full></Ground>;
}
export function End({ p, line, made }: { p: P; line: string; made?: string }) {
  return <Ground dark t={p.t}><Full style={{ display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 26, textAlign: 'center', paddingBottom: 70 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 60 }}><Mark t={p.t} size={190} /><i style={{ width: 2, height: 170 * on(p.t, 0.4), background: 'rgba(255,255,255,.28)' }} /><div data-theme="dark"><CdoMark size={200} /></div></div>
    <Head size={124} k={on(p.t, 0.4, 1)} style={{ marginTop: 10 }}>חופש המידע 360</Head>
    <div style={{ font: `500 50px/1.4 ${SANS}`, color: '#dbe6f0', maxWidth: 1400, ...rise(on(p.t, 1, 1)) }}>{line}</div>
    <div style={{ marginTop: 10, padding: '16px 40px', borderRadius: 99, background: `linear-gradient(90deg,${C.gold},${C.coral})`, color: C.ink, ...rise(on(p.t, 1.5, 1)) }}><N style={{ font: `800 38px ${SANS}` }}>arielnevo.github.io/freedom-of-information-360</N></div></Full>
    <Full style={{ top: 'auto', bottom: 42, height: 'auto', textAlign: 'center', font: `400 25px/1.6 ${SANS}`, color: '#b5c5d5', opacity: on(p.t, 1.8) }}>פרויקט של יחידת ה־CDO, משרד המשפטים. אתר לא רשמי.<br />{made ?? 'הקריינות היא בקולו של ד״ר אריאל נבו, שהופק בבינה מלאכותית.'}</Full></Ground>;
}
