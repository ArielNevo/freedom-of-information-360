import { useEffect, useRef, useState } from 'react';
import { AS_FILE, load } from '../lib/load';
import { Link } from 'react-router-dom';
import { PageHead, Section, ShareButton, usePageTitle, useQuery } from '../components/ui';
import lines from '../../video/src/lines.json';
import { FILMS, filmTime, type Film } from '../lib/films';
import films from '../films.json';

const src = (id: Film['id'], ext: string) => `./media/${id}.${ext}?v=${films[id].v}`;
/** opened as a file, a browser loads no captions file: the captions come as a script (src/lib/load.ts) and play from memory */
function useCaptions(id: Film['id']): string | undefined {
  const [url, set] = useState<string>();
  useEffect(() => {
    if (!AS_FILE) return;
    let live = true, made = '';
    load<string>(`media/${id}.vtt`, src(id, 'vtt'), true).then((t) => { if (live) { made = URL.createObjectURL(new Blob([t], { type: 'text/vtt' })); set(made); } }, () => undefined);
    return () => { live = false; if (made) URL.revokeObjectURL(made); set(undefined); };
  }, [id]);
  return AS_FILE ? url : src(id, 'vtt');
}
const minutes = (s: number) => (s < 55 ? `${Math.round(s)} שניות` : s < 75 ? 'כדקה' : s < 105 ? 'כדקה וחצי' : 'כשתי דקות');

export default function Films() {
  const [q, set] = useQuery({ v: 'guide' }), f = FILMS.find((x) => x.id === q.v) ?? FILMS[0], play = useRef<HTMLVideoElement>(null), was = useRef(f.id);
  usePageTitle('סרטונים');
  const captions = useCaptions(f.id);
  useEffect(() => { if (was.current === f.id) return; was.current = f.id; play.current?.scrollIntoView({ block: 'center', behavior: 'instant' }); play.current?.focus(); }, [f.id]);
  const text = Object.entries(lines).filter(([k]) => k[0] === f.k && k !== 'end').map(([k, v]) => [k, v.cap] as const);
  return (
    <div className="wrap page">
      <PageHead kicker="הנתונים" title="סרטונים">שני מדריכים, ניתוח מעמיק אחד ושני סרטונים קצרים על הרעיון שמאחורי האתר. לכל סרטון יש כתוביות ותמליל מלא.</PageHead>
      <div className="film" aria-live="polite">
        <video key={f.id} ref={play} tabIndex={0} controls playsInline preload="none" poster={src(f.id, 'jpg')} width="1280" height="720" aria-label={f.t}>
          <source src={src(f.id, 'mp4')} type="video/mp4" />{captions && <track key={captions} kind="captions" src={captions} srcLang="he" label="עברית" default />}
        </video>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 420px' }}><p className="kicker">{f.kind} · {minutes(films[f.id].s)}</p><h2>{f.t}</h2><p className="muted" style={{ marginTop: 6 }}>{f.s}</p></div>
          <div className="row"><ShareButton /><a className="btn mini" href={src(f.id, 'mp4')} download={`foi360-${f.id}.mp4`}>הורדה ({films[f.id].mb} MB)</a></div>
        </div>
        <div className="chips">{f.to.map(([t, to]) => <Link key={to} className="chip" to={to}>{t}</Link>)}</div>
        <details className="fold card"><summary>התמליל המלא</summary><div className="prose" style={{ marginTop: 12 }}>{text.map(([k, t]) => <p key={k}>{t}</p>)}</div></details>
        <p className="small muted">הקריינות היא בקולו של ד״ר אריאל נבו, והופקה בבינה מלאכותית. {f.k === 'a' || f.k === 'b' ? 'גם התמונות והתנועה הופקו בבינה מלאכותית, והאנשים שנראים בהן אינם אנשים אמיתיים.' : 'המספרים נלקחו מהנתונים שבאתר ומהמסכים שלו.'} הסרטון אינו רשמי.</p>
      </div>
      <Section title="כל הסרטונים"><ul className="reel">{FILMS.map((x) => <li key={x.id}><button type="button" aria-pressed={x.id === f.id} onClick={() => set({ v: x.id })}><span className="pic"><img src={src(x.id, 'jpg')} alt="" width="640" height="360" loading="lazy" /><i>{filmTime(films[x.id].s)}</i></span><small>{x.kind}</small><b>{x.t}</b></button></li>)}</ul></Section>
    </div>
  );
}
