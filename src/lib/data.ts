import { useEffect, useState } from 'react';
import { load } from './load';
import type { AnswerFile, Answers, Body, Cases, Catalog, Complaints, Core, Fact, Sector } from './types';

const url = (n: string) => `./data/${n}.json?v=${__DATA_V__}`;
const cache = new Map<string, Promise<unknown>>();
export function getJson<T>(n: string): Promise<T> {
  if (!cache.has(n)) cache.set(n, load(`data/${n}.json`, url(n)).catch((e) => { cache.delete(n); throw e; }));
  return cache.get(n) as Promise<T>;
}

export interface Db extends Core { byId: Map<string, Body>; by: Map<string, Map<number, Fact>>; years: number[]; fact: (id: string, y: number) => Fact | undefined }
export function buildDb(c: Core): Db {
  const by = new Map<string, Map<number, Fact>>();
  for (const f of c.facts) { if (!by.has(f.id)) by.set(f.id, new Map()); by.get(f.id)!.set(f.y, f); }
  return { ...c, byId: new Map(c.bodies.map((b) => [b.id, b])), by, years: [...new Set(c.facts.map((f) => f.y))].sort(), fact: (id, y) => by.get(id)?.get(y) };
}
let db: Db | null = null;
export const setDb = (d: Db) => { db = d; };
export const useDb = () => db!;
export const LATEST = 2025;

type Shapes = { type: string; features: { properties: { name: string; short: string }; geometry: { type: string; coordinates: unknown } }[] };
/** `places`: a locality of a regional council: longitude, latitude, name, the council */
export type Geo = Shapes & { points: Record<string, [number, number]>; places: [number, number, string, string][]; districts: Shapes };
type Files = { cases: Cases; complaints: Complaints; answers: Answers; answers_text: Record<string, string>; moj: { files: AnswerFile[] }; moj_text: Record<string, string>; catalog: Catalog; geo: Geo };
/** loads one file when a screen needs it */
export function useFile<K extends keyof Files>(name: K | null): { data: Files[K] | null; error: boolean; retry: () => void } {
  const [s, set] = useState<{ data: Files[K] | null; error: boolean }>({ data: null, error: false });
  const [n, again] = useState(0);
  useEffect(() => {
    if (!name) return;
    let live = true;
    set((x) => ({ ...x, error: false }));
    getJson<Files[K]>(name).then((data) => live && set({ data, error: false }), () => live && set({ data: null, error: true }));
    return () => { live = false; };
  }, [name, n]);
  return { ...s, retry: () => again((x) => x + 1) };
}

export const GROUPS = ['משרד ממשלתי', 'יחידת סמך', 'גוף ביטחוני', 'מערכת המשפט', 'בית חולים כללי', 'בית חולים פסיכיאטרי', 'בית חולים גריאטרי', 'עירייה', 'מועצה מקומית', 'מועצה אזורית'];
export const SECTOR: Record<Sector, string> = { gov: 'גופי ממשלה', local: 'רשויות מקומיות' };
export const OUT = [
  { k: 'נמסר במלואו', c: 'o1' }, { k: 'נמסר בחלקו', c: 'o2' }, { k: 'נדחה', c: 'o3' }, { k: 'הופסק: אגרה לא שולמה', c: 'o4' }, { k: 'הופסק: סיבות המבקש', c: 'o5' }, { k: 'הטיפול לא הסתיים', c: 'o6' }];
export const BANDS = [{ k: 'עד 14 יום', c: 't1' }, { k: '15–30 יום', c: 't2' }, { k: '31–60 יום', c: 't3' }, { k: '61–120 יום', c: 't4' }, { k: 'מעל 120 יום', c: 't5' }];
export const FILE_URL = (u: string, f: string) => `https://www.gov.il/BlobFolder/dynamiccollectorresultitem/${u}/he/${encodeURIComponent(f)}`;
export const groundName = (g: string, d: Db) => (g === 'other' ? 'עילות אחרות' : d.grounds[g]?.[0] ?? g);
export const groundLabel = (g: string, d: Db) => (g === 'other' ? 'עילות אחרות' : g === '?' ? 'סעיף לא קריא' : `${d.grounds[g]?.[0] ?? ''} · סעיף ${g}`);
