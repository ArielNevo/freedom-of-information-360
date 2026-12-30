/** Search inside the answers themselves (the pilot: the Ministry of Justice). Texts are pages joined by a form feed. */
import type { AnswerDoc, AnswerFile } from './types';

export const fileKey = (f: { u: string; i: number }) => `${f.u}#${f.i}`;
export interface Passage { page: number; text: string; n: number }

/** the sentences that hold the searched words, each with its page: copied text, never written text. The fullest ones, in the order of the file */
export function passages(text: string, re: RegExp | null, max = 3, len = 260): { list: Passage[]; mentions: number } {
  if (!re || !text) return { list: [], mentions: 0 };
  const all: (Passage & { at: number })[] = [];
  let mentions = 0, at = 0;
  text.split('\f').forEach((p, k) => {
    // a point ends a sentence only before a space, so that dates and section numbers stay whole
    for (const s of p.split(/\n|(?<=[.!?])\s+/)) {
      const m = s.match(re); at++;
      if (!m) continue;
      mentions += m.length;
      all.push({ page: k + 1, text: s.trim(), n: new Set(m.map((x) => x.toLowerCase())).size, at });
    }
  });
  // with "ניגוד עניינים" a sentence that has only one of the two words is weaker, and is left out when a better one exists
  const top = Math.max(0, ...all.map((x) => x.n));
  const best = all.filter((x) => x.n * 2 > top).sort((a, b) => b.n - a.n || a.at - b.at).slice(0, max).sort((a, b) => a.at - b.at);
  return { mentions, list: best.map(({ page, n, text: t }) => ({ page, n, text: cut(t, re, len) })) };
}
function cut(s: string, re: RegExp, len: number) {
  if (s.length <= len) return s;
  let from = Math.max(0, s.search(re) - 90);
  if (from) from = s.indexOf(' ', from) + 1;
  const end = s.length - from <= len ? s.length : Math.max(s.lastIndexOf(' ', from + len), from + 40);
  return `${from ? '…' : ''}${s.slice(from, end)}${end < s.length ? '…' : ''}`;
}

export interface Row { d: AnswerDoc; files: AnswerFile[] }
/** one row for each published answer, with the files that were read (or, after a search, only those that match). The order of `files` is kept */
export function byAnswer(files: AnswerFile[], docs: Map<string, AnswerDoc>): Row[] {
  const m = new Map<string, Row>();
  for (const f of files) { const d = docs.get(f.u); if (!d) continue; const r = m.get(f.u); if (r) r.files.push(f); else m.set(f.u, { d, files: [f] }); }
  return [...m.values()];
}
/** what was read and what was not, in files */
export const coverage = (files: AnswerFile[]) => ({ all: files.length, read: files.filter((f) => f.s === 't').length, scan: files.filter((f) => f.s === 's').length, people: files.filter((f) => f.s === 'p').length, other: files.filter((f) => f.s === 'o').length, lost: files.filter((f) => f.s === 'x').length });
