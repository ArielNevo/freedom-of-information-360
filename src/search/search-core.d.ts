export interface Found { list: number[]; hl: unknown; how: 'all' | 'some' | 'spelling' | 'none' | 'empty' }
export class Search {
  constructor(docs: { id: string; title: string; summary?: string; kw?: string[] }[], texts: Record<string, string>);
  ready(): Promise<void>;
  words(q: string): Found;
  quote(d: number, hl: unknown, best?: unknown, len?: number): string;
}
export function hlRegex(hl: unknown): RegExp | null;
