import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { EChartsOption } from 'echarts';
import { save, saveCsv, type Cell } from '../lib/exporting';
import { fmt, type Unit } from '../lib/format';

let lib: Promise<typeof import('./echarts')> | null = null;
export const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim();
/** Hebrew next to digits keeps its order inside a chart */
export const rtl = (s: string) => `‏${s}‏`;
export const SERIES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];

function useTheme() {
  const [t, set] = useState(document.documentElement.dataset.theme);
  useEffect(() => { const o = new MutationObserver(() => set(document.documentElement.dataset.theme)); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);
  return t;
}
export const axisStyle = () => ({ axisLabel: { color: css('muted'), fontFamily: 'Heebo', fontSize: 12.5 }, axisLine: { lineStyle: { color: css('line-2') } }, axisTick: { show: false }, splitLine: { lineStyle: { color: css('grid') } } });
export const tip = () => ({ backgroundColor: css('card'), borderColor: css('line-2'), textStyle: { color: css('ink'), fontFamily: 'Heebo', fontSize: 13.5 }, extraCssText: 'direction:rtl;text-align:right;border-radius:10px;max-width:320px;white-space:normal;box-shadow:0 8px 24px -8px rgba(0,0,0,.35)', confine: true });
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const tipRow = (color: string, name: string, v: string) => `<div style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span style="display:flex;gap:7px;align-items:center"><i style="width:10px;height:10px;border-radius:3px;background:${color};display:inline-block"></i>${esc(name)}</span><b style="unicode-bidi:isolate">${v}</b></div>`;

interface Props { title: string; sub?: ReactNode; note?: ReactNode; option: () => EChartsOption; table: Cell[][]; height?: number; legend?: { name: string; color: string }[]; file: string; map?: { name: string; geo: unknown }; onClick?: (p: { name: string; data: unknown }) => void; level?: 2 | 3; deps?: unknown[]; zoom?: boolean }
/** one frame for every chart: title, legend, the drawing, the same data as a table, and downloads */
export function Chart({ title, sub, note, option, table, height = 300, legend, file, map, onClick, level = 3, deps = [], zoom }: Props) {
  const el = useRef<HTMLDivElement>(null), inst = useRef<import('echarts').ECharts | null>(null), click = useRef(onClick), theme = useTheme(), [asTable, set] = useState(false), id = useId(), H = `h${level}` as 'h3';
  click.current = onClick;
  useEffect(() => {
    if (asTable || !el.current) return;
    let live = true; const node = el.current;
    const obs = new ResizeObserver(() => inst.current?.resize());
    lib ??= import('./echarts');
    lib.then(({ echarts }) => {
      if (!live) return;
      if (map && !echarts.getMap(map.name)) echarts.registerMap(map.name, map.geo as never);
      const c = echarts.getInstanceByDom(node) ?? echarts.init(node, null, { renderer: 'svg' });
      inst.current = c as never;
      c.setOption({ animation: !matchMedia('(prefers-reduced-motion:reduce)').matches, animationDuration: 450, textStyle: { fontFamily: 'Heebo' }, ...option() } as never, true);
      c.off('click'); c.on('click', (p) => click.current?.(p as never));
      obs.observe(node);
    });
    return () => { live = false; obs.disconnect(); };
  }, [asTable, theme, JSON.stringify(table), ...deps]); // eslint-disable-line
  useEffect(() => () => { inst.current?.dispose(); inst.current = null; }, [asTable]);
  const scale = (z: number) => { const c = inst.current; c?.dispatchAction({ type: 'geoRoam', componentType: 'geo', geoIndex: 0, zoom: z, originX: c.getWidth() / 2, originY: c.getHeight() / 2 }); };
  const picture = () => { const u = inst.current?.renderToSVGString(); if (u) save(new Blob([u], { type: 'image/svg+xml' }), `${file}.svg`); };
  return (
    <figure className="card chart" aria-labelledby={id}>
      <header>
        <div><H id={id}>{title}</H>{sub && <p>{sub}</p>}</div>
        <div className="acts">
          {zoom && !asTable && <><button type="button" className="btn mini" aria-label="הגדלת המפה" onClick={() => scale(1.6)}>+</button><button type="button" className="btn mini" aria-label="הקטנת המפה" onClick={() => scale(1 / 1.6)}>−</button></>}
          <button type="button" className="btn mini" aria-pressed={asTable} onClick={() => set(!asTable)}>{asTable ? 'תרשים' : 'טבלה'}</button>
          <button type="button" className="btn mini" onClick={() => saveCsv(table, file)} aria-label={`נתונים, הורדה: ${title}`}>נתונים</button>
          {!asTable && <button type="button" className="btn mini" onClick={picture} aria-label={`תמונה, הורדה: ${title}`}>תמונה</button>}
        </div>
      </header>
      {legend && legend.length > 1 && !asTable && <ul className="legend">{legend.map((l) => <li key={l.name}><i style={{ background: `var(--${l.color})` }} />{l.name}</li>)}</ul>}
      {asTable ? <PlainTable rows={table} caption={title} /> : <div className="plot" ref={el} style={{ height }} role="img" aria-label={`${title}. הנתונים המלאים זמינים בכפתור טבלה.`} />}
      {note && <footer>{note}</footer>}
    </figure>
  );
}
export function PlainTable({ rows, caption }: { rows: Cell[][]; caption: string }) {
  return (
    <div className="tw" tabIndex={0} role="region" aria-label={caption} style={{ '--h': '420px' } as CSSProperties}>
      <table><caption className="sr">{caption}</caption><thead><tr>{rows[0]?.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j} className="n">{c == null ? <span className="miss">אין נתון</span> : typeof c === 'number' ? c.toLocaleString('en-US', { maximumFractionDigits: 3 }) : c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody></table>
    </div>
  );
}

export interface Line { name: string; data: (number | null)[]; color?: string; dash?: boolean; wide?: boolean; est?: boolean[] }
/** lines over the years. A missing year breaks the line */
export function Lines({ years, lines, unit, zero = true, height = 300, endLabels = true, ...rest }: { years: (number | string)[]; lines: Line[]; unit: Unit; zero?: boolean; height?: number; endLabels?: boolean; title: string; sub?: ReactNode; note?: ReactNode; file: string; level?: 2 | 3 }) {
  const cols = lines.map((l, i) => l.color ?? SERIES[i % 6]);
  const k = unit === 'pct' ? 100 : 1;
  return (
    <Chart {...rest} height={height} legend={lines.map((l, i) => ({ name: l.name, color: cols[i] }))}
      table={[['שנה', ...lines.map((l) => l.name)], ...years.map((y, i) => [String(y), ...lines.map((l) => (l.data[i] == null ? null : unit === 'pct' ? `${((l.data[i] as number) * k).toFixed(1)}%` : (l.data[i] as number)))])]}
      option={() => ({
        grid: { left: 8, right: 18, top: 24, bottom: 4, containLabel: true },
        tooltip: { trigger: 'axis', ...tip(), axisPointer: { type: 'line', lineStyle: { color: css('line-2') } }, formatter: (p: unknown) => { const i = (p as { dataIndex: number }[])[0].dataIndex; return `<b>${years[i]}</b>${lines.map((l, j) => tipRow(css(cols[j]), l.name, l.data[i] == null ? 'אין נתון' : fmt(l.data[i], unit) + (l.est?.[i] ? ' (אומדן)' : ''))).join('')}`; } },
        xAxis: { type: 'category', data: years.map(String), boundaryGap: false, ...axisStyle(), splitLine: { show: false } },
        yAxis: { type: 'value', min: zero ? 0 : undefined, splitNumber: 4, ...axisStyle(), axisLine: { show: false }, axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => fmt(v, unit === 'ils' ? 'count' : unit) } },
        series: lines.map((l, j) => ({
          type: 'line', name: l.name, data: l.data.map((v, i) => ({ value: v, symbol: l.est?.[i] ? 'emptyCircle' : 'circle' })), connectNulls: false, symbolSize: 8, lineStyle: { width: l.wide ? 3 : 2, color: css(cols[j]), type: l.dash ? 'dashed' : 'solid' }, itemStyle: { color: css(cols[j]), borderColor: l.est ? css(cols[j]) : css('card'), borderWidth: l.est ? 2 : 1.5 },
          z: l.wide ? 5 : 3, label: { show: endLabels && lines.length === 1, position: 'top', color: css('ink'), fontFamily: 'Heebo', fontSize: 12, formatter: (p: { dataIndex: number }) => (p.dataIndex % Math.ceil(years.length / 9) === (years.length - 1) % Math.ceil(years.length / 9) ? fmt(l.data[p.dataIndex], unit) : '') },
        })),
      }) as EChartsOption} />
  );
}

export interface Part { name: string; color: string }
/** parts of a whole, a column for each year, always full height */
export function Shares({ labels, parts, rows, est, ...rest }: { labels: (string | number)[]; parts: Part[]; rows: (number[] | null)[]; est?: boolean[]; title: string; sub?: ReactNode; note?: ReactNode; file: string; height?: number }) {
  const sum = rows.map((r) => (r ? r.reduce((a, b) => a + b, 0) : 0)), share = (i: number, j: number) => (rows[i] && sum[i] ? rows[i]![j] / sum[i] : null);
  return (
    <Chart {...rest} legend={parts} table={[['שנה', ...parts.map((p) => p.name)], ...labels.map((l, i) => [String(l), ...parts.map((_, j) => { const v = share(i, j); return v == null ? null : `${(v * 100).toFixed(1)}%`; })])]}
      option={() => ({
        grid: { left: 8, right: 8, top: 10, bottom: 4, containLabel: true },
        tooltip: { trigger: 'axis', ...tip(), axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(120,140,160,.12)' } }, formatter: (p: unknown) => { const i = (p as { dataIndex: number }[])[0].dataIndex; return `<b>${labels[i]}</b>${est?.[i] ? ' · אומדן' : ''}${parts.map((x, j) => tipRow(css(x.color), x.name, rows[i] ? `${fmt(share(i, j), 'pct')}${est?.[i] ? '' : ` · ${fmt(rows[i]![j])}`}` : 'אין נתון')).join('')}`; } },
        xAxis: { type: 'category', data: labels.map(String), ...axisStyle(), splitLine: { show: false } },
        yAxis: { type: 'value', min: 0, max: 1, interval: 0.25, ...axisStyle(), axisLine: { show: false }, axisLabel: { ...axisStyle().axisLabel, formatter: (v: number) => `${Math.round(v * 100)}%` } },
        series: parts.map((x, j) => ({ type: 'bar', stack: 's', name: x.name, barMaxWidth: 46, itemStyle: { color: css(x.color), borderColor: css('card'), borderWidth: 1 }, data: labels.map((_, i) => ({ value: share(i, j), itemStyle: est?.[i] ? { opacity: 0.72 } : {} })),
          label: { show: innerWidth > 560 || labels.length < 5, fontFamily: 'Heebo', fontSize: 11.5, color: inkOn(css(x.color)), formatter: (p: { dataIndex: number }) => { const v = share(p.dataIndex, j); return v != null && v >= 0.085 ? `${Math.round(v * 100)}%` : ''; } } })),
      }) as EChartsOption} />
  );
}
/** black or white, whichever reads better on a fill */
export function inkOn(hex: string): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (l + 0.05) > (l + 0.05) / 0.0525 ? '#ffffff' : '#0b1a28';
}

export interface BarRow { key: string; label: string; small?: string; to?: string; v: number | null; text?: string; me?: boolean; color?: string; onClick?: () => void }
/** ranked bars in plain HTML: they grow from the right, wrap long names and work with a screen reader */
export function Bars({ rows, unit, max, lab }: { rows: BarRow[]; unit: Unit; max?: number; lab?: string }) {
  const top = max ?? Math.max(...rows.map((r) => Math.abs(r.v ?? 0)), 1e-9);
  return (
    <ul className="bars" style={lab ? ({ '--lab': lab } as CSSProperties) : undefined}>
      {rows.map((r) => (
        <li key={r.key} className={r.me ? 'me' : undefined}>
          <span className="lab">{r.to ? <Link to={r.to}>{r.label}</Link> : r.onClick ? <button type="button" className="cellb" style={{ textAlign: 'start' }} onClick={r.onClick}>{r.label}</button> : r.label}{r.small && <small>{r.small}</small>}</span>
          <span className="trk">{r.v != null && <i style={{ width: `calc((100% - 74px) * ${Math.abs(r.v) / top})`, background: `var(--${r.color ?? 'c1'})` }} />}<b className="num">{r.text ?? fmt(r.v, unit)}</b></span>
        </li>
      ))}
    </ul>
  );
}
export function BarCard({ title, sub, note, rows, unit, file, max, lab, level = 3 }: { title: string; sub?: ReactNode; note?: ReactNode; rows: BarRow[]; unit: Unit; file: string; max?: number; lab?: string; level?: 2 | 3 }) {
  const H = `h${level}` as 'h3';
  return (
    <div className="card chart">
      <header><div><H>{title}</H>{sub && <p>{sub}</p>}</div><div className="acts"><button type="button" className="btn mini" aria-label={`נתונים, הורדה: ${title}`} onClick={() => saveCsv([['שם', 'ערך'], ...rows.map((r) => [r.label, r.v])], file)}>נתונים</button></div></header>
      {rows.length ? <Bars rows={rows} unit={unit} max={max} lab={lab} /> : <p className="empty">אין נתונים לבחירה הזו.</p>}
      {note && <footer>{note}</footer>}
    </div>
  );
}
