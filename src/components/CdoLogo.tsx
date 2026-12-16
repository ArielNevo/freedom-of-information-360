import { useId, useState } from 'react';
import m from '../brand/cdo-mark.json';

const at = (s: number) => ({ '--at': `${s}s` }) as React.CSSProperties;

/** The unit's mark, redrawn as shapes so that it can move: the shield draws itself, the bars rise, the line passes through them and leaves
 *  as an arrow, and then light keeps flowing along the same road. People who asked for less motion get the finished mark, still. */
export function CdoMark({ size = 120, flow = true, title }: { size?: number; flow?: boolean; title?: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, ''), g = (k: string) => `url(#${id}${k})`;
  return (
    <svg className={`cdo${flow ? ' flow' : ''}`} viewBox={m.box} width={size} height={size * 1.108} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        {Object.entries(m.grads).map(([k, c]) => <linearGradient key={k} id={id + k} x1="0" x2={'cbe'.includes(k) ? '0' : '.6'} y1={k === 'i' ? '1' : '0'} y2={k === 'i' ? '0' : '1'}>{c.map((s, i) => <stop key={i} offset={i / 2} stopColor={s} className={`g${k}${i}`} />)}</linearGradient>)}
        <linearGradient id={`${id}s`} x1="0" x2="1" y1="0" y2=".35"><stop offset=".3" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".5" /><stop offset=".7" stopColor="#fff" stopOpacity="0" /></linearGradient>
        {[...m.shield, m.arrow].map((p, i) => <mask key={i} id={`${id}m${i}`} maskUnits="userSpaceOnUse" x="200" y="0" width="900" height="900"><path className="ln" d={p.line} style={at([0.1, 0.75, 0.55, 2.35][i])} stroke="#fff" strokeWidth={p.w} fill="none" pathLength={1} /></mask>)}
        <clipPath id={`${id}all`}>{[...m.shield, ...m.bars, m.arrow].map((p) => <path key={p.d} d={p.d} />)}{m.nodes.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</clipPath>
        <clipPath id={`${id}bars`}>{m.bars.map((p) => <path key={p.d} d={p.d} />)}</clipPath>
      </defs>
      {m.shield.map((p, i) => <g key={i} mask={g(`m${i}`)}><path d={p.d} fill={g(p.g)} /></g>)}
      {m.bars.map((p, i) => <path key={i} className="bar" d={p.d} fill={g(p.g)} style={at(0.95 + i * 0.16)} />)}
      {m.links.map(([d, c], i) => <path key={i} className={`ln lk l${i}`} d={d} stroke={c} strokeWidth="23" fill="none" pathLength={1} style={at(1.75 + i * 0.2)} />)}
      {m.nodes.map(([x, y, r, c], i) => <circle key={i} className={`nd n${i}`} cx={x} cy={y} r={r} fill={c as string} style={at(1.6 + i * 0.2)} />)}
      <g mask={g('m3')}><path d={m.arrow.d} fill={g('i')} /></g>
      <g className="lights" aria-hidden="true">
        <g clipPath={g('bars')}>{[[434, 3.2, 0], [557, 3.8, 1.1], [686, 3.4, 0.5], [815, 3, 1.7], [535, 4.2, 2.4], [712, 3.9, 2.9]].map(([x, d, w]) => <circle key={x} className="rise" cx={x} cy="790" r="9" fill="#fff" style={{ animationDuration: `${d}s`, '--w': `${w}s` } as React.CSSProperties} />)}</g>
        <g clipPath={g('all')}><rect className="sheen" x="-100" y="0" width="700" height="900" fill={g('s')} /></g>
        {m.shield.filter((_, i) => i !== 1).map((p, i) => <path key={i} className="run" d={p.line} stroke="#bff0ff" strokeWidth="7" strokeLinecap="round" fill="none" pathLength={1} style={{ '--w': `${i * 0.4}s` } as React.CSSProperties} />)}
        <path className="run fast" d={m.flow} stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" pathLength={1} />
      </g>
    </svg>
  );
}

/** the full logo for the unit's own section: the moving mark, the name, and a button that stops the movement */
export default function CdoLogo() {
  const [on, set] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), [n, again] = useState(0);
  return (
    <figure className="cdologo">
      <div className={on ? undefined : 'still'}><CdoMark key={n} size={196} title="סמל יחידת ה־CDO: מגן, עמודות נתונים וחץ שעולה" /></div>
      <figcaption><b>יחידת ה־CDO</b><span>משרד המשפטים</span><i aria-hidden="true" /><small lang="en" dir="ltr">DATA. AI. IMPACT.</small></figcaption>
      <button type="button" className="btn mini" onClick={() => { if (!on) again(n + 1); set(!on); }}>{on ? 'עצירת התנועה' : 'הפעלת התנועה'}</button>
    </figure>
  );
}
