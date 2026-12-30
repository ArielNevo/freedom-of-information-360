export type Sector = 'gov' | 'local';
export type Pair = [string | null, string];
export interface Body { id: string; name: string; short: string; group: string; sector: Sector; code?: number; district?: string; pop?: number; cluster?: number; aka?: string[]; say?: string[] }
/** one authority in one year. See docs/DATA_MODEL.md for every key */
export interface Fact {
  id: string; y: number; p: [number, number]; r?: number; o?: (number | null)[]; dv?: 1; os?: (number | null)[]; t?: (number | null)[]; ts?: (number | null)[];
  g?: [string, number | null, number | null][]; gx?: [number | null, number | null]; fr?: number; fs?: number; emp?: number; ch?: number; cj?: number; cu?: number; cn?: number; cp?: number; vi?: number;
  pe?: number; ve?: number; vf?: number; va?: number; xa?: number; xf?: number; an?: number; cq?: (number | null)[]; ar?: number; s?: Record<string, 'n' | 'x'>;
  sup?: { doc: string; page: number; why: string };
}
export interface NatRow { y: number; n: number; rep: number; r: number; o?: number[]; t?: number[]; te?: number[]; fr?: number; fs?: number; ch?: number; cj?: number; cu?: number; cn?: number; vi?: number; pe?: number; ve?: number; vf?: number; va?: number; xa?: number; xf?: number; g?: [string, number][] }
export interface MetricDef { id: string; name: string; group: string; unit: 'count' | 'pct' | 'rate' | 'ils'; def: string; formula: string; num: string; den: string | null; src: string; years: string; limits: string; dir: -1 | 0 | 1 }
export interface Core {
  bodies: Body[]; facts: Fact[]; sources: [string, string][]; layouts: Record<string, Record<string, Record<string, string>>>;
  conflicts: { id: string; y: number; m: string; used: number; v: [number, number, string][] }[];
  national: { gov: NatRow[]; local: NatRow[]; history: { note: string; rows: { y: number; v: number; doc: string; page?: number; calc?: string; use?: boolean }[]; time: Record<string, number[]>; time_doc: string; time_page: number } };
  grounds: Record<string, [string, string]>; metrics: MetricDef[]; answersPer: [string, number, Record<string, number>][]; coverage: { total: number; types: [string, number][] };
}
export interface Petition { y: number; d: string | null; c: string; w: string; b: Pair[]; k: string; g: string; i: string; row: number; o?: string; n?: string }
export interface Verdict { y: number; d: string | null; c: string; b: Pair[]; k: string; r: string | null; i: string; row: number; o?: string; n?: string; xa?: number; xf?: number }
export interface LibItem { u: string; d: string | null; n: string | null; o: string | null; b: Pair | null; l: string[]; lt: string; c: string[]; i: string; f: [string, string, number][] }
export interface Cases { petitions: Petition[]; verdicts: Verdict[]; library: LibItem[] }
export interface Complaint { n: string; b: Pair; d: string | null; e: string | null; r: string; t: string; w?: string; src: string; open?: 1 }
export interface Violation { b: Pair; d: string | null; g: string; i: string; ins: string | null; y: number; fix: number | null; dec: string | null; row: number }
export interface Complaints { rows: Complaint[]; enforcement: { violations: Violation[]; contracts: { q: string[]; asof: string; rows: { b: Pair; v: (number | null)[] }[] }; tracking: { b: Pair; v: Record<string, number> }[] } }
export interface AnswerDoc { u: string; t: string; k: 'a' | 'r' | 'c' | 'p'; d: string | null; o?: string[]; p?: string[]; f?: [string, string][]; m?: number }
/** one file of an answer of the Ministry of Justice. s: t text was read, s scanned, p a list of people that stays out of the search, o not a PDF, x not opened. i: its place in the files of the record. n pages, w pages without text, l the answer letter itself, g sections of the law it mentions */
export interface AnswerFile { u: string; i: number; s: 't' | 's' | 'p' | 'o' | 'x'; n?: number; w?: number; l?: 0 | 1; g?: string[] }
export interface Answers { docs: AnswerDoc[]; offices: Record<string, Pair>; topics: Record<string, string> }
export interface Source { source_id: string; file: string; title: string; source_type: string; publisher: string; reporting_year: number | string | null; download_url: string; source_url: string; downloaded_at: string; file_format: string; size: number; sha256: string; status: string; note: string }
export interface Catalog { sources: Source[]; availability: { sector: Sector; name: string; years: Record<string, [number, number, 'c' | 's']> }[]; quality: { sev: 'high' | 'mid' | 'low' | 'info'; area: string; what: string; effect: string; how: string }[]; files: Record<string, { title: string; rows: number; cols: string[]; csv: number; parquet: number }> }
