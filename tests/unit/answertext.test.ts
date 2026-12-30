import { beforeAll, describe, expect, it } from 'vitest';
import { json } from './db';
import { byAnswer, coverage, fileKey, passages } from '../../src/lib/answertext';
import { hlRegex, Search } from '../../src/search/search-core.js';
import type { AnswerFile, Answers } from '../../src/lib/types';

describe('the sentences that are shown', () => {
  const t = 'בקשתך מיום 15.3.2020 התקבלה. אין בידינו נתונים.\nהתלונה נגד השוטר נסגרה.\fעמוד שני: תלונה נוספת על שוטר. סוף.';
  const re = /(?<![א-ת])(התלונה|תלונה|השוטר|שוטר)(?![א-ת])/gu;
  it('says on which page each one is', () => { const r = passages(t, re); expect(r.list.map((x) => x.page)).toEqual([1, 2]); expect(r.mentions).toBe(4); });
  it('does not cut a sentence inside a date', () => { expect(passages(t, /התקבלה/gu).list[0].text).toBe('בקשתך מיום 15.3.2020 התקבלה.'); });
  it('a long sentence is cut around the word', () => { const s = passages('מילה '.repeat(200) + 'יעד ' + 'סוף '.repeat(200), /יעד/gu).list[0].text; expect(s).toContain('יעד'); expect(s.length).toBeLessThan(270); });
  it('a sentence with one of two words is left out when another has both', () => { const r = passages('עתירה לבית המשפט לעניינים מנהליים.\nהסדר ניגוד העניינים צורף.', /ניגוד|ל?ה?עניינים/gu); expect(r.list.map((x) => x.text)).toEqual(['הסדר ניגוד העניינים צורף.']); expect(r.mentions).toBe(3); });
  it('no word, no sentence', () => { expect(passages(t, /קורונה/gu).list).toEqual([]); expect(passages(t, null).list).toEqual([]); });
});

describe('search inside the answers of the Ministry of Justice', () => {
  let S: Search, A: Answers, F: AnswerFile[], T: Record<string, string>;
  beforeAll(async () => { A = json('answers'); T = json('moj_text'); F = json<{ files: AnswerFile[] }>('moj').files.filter((f) => f.s === 't'); const d = new Map(A.docs.map((x) => [x.u, x.t])); S = new Search(F.map((f) => ({ id: fileKey(f), title: d.get(f.u) ?? '' })), T); await S.ready(); }, 60000);
  // a question, and what must be in a sentence shown for each of the first five answers
  const ask: [string, RegExp][] = [['פוליגמיה', /פוליגמי/], ['תלונות נגד שוטרים', /תלונ|שוטר/], ['הסדרי טיעון', /טיעון/], ['ניגוד עניינים', /ניגוד/], ['"הקצאת משאבים בלתי סבירה"', /הקצאת משאבים בלתי סבירה/], ['הטרדה מינית', /מיני|הטרד/], ['סיוע משפטי', /סיוע|משפטי/], ['חנינה', /חנינ/], ['מינוי דיינים', /דיינ|מינוי/], ['שמאי מקרקעין', /שמא|מקרקעין/], ['ועדת איתור', /איתור|ועד/], ['כתבי אישום', /אישום/]];
  it('finds a sentence with the subject in each of the first results', () => {
    const bad = ask.filter(([q, rx]) => { const r = S.words(q), top = r.list.slice(0, 5), re = hlRegex(r.hl); return top.length < 3 || !top.every((i) => { const p = passages(T[fileKey(F[i])], re).list; return p.length > 0 && p.some((x) => rx.test(x.text)); }); });
    expect(bad.map((b) => b[0])).toEqual([]);
  });
  it('finds what the titles alone do not', () => { const q = 'אפקט מצנן', titles = new Map(A.docs.map((x) => [x.u, x.t])), r = S.words(q); expect(r.how).toBe('all'); expect(r.list.filter((i) => !/מצנן/.test(titles.get(F[i].u)!)).length).toBeGreaterThan(3); });
  it('a shown sentence is copied from the file, letter for letter', () => { const r = S.words('פגיעה בפרטיות'), re = hlRegex(r.hl); for (const i of r.list.slice(0, 20)) for (const p of passages(T[fileKey(F[i])], re).list) expect(T[fileKey(F[i])].split('\f')[p.page - 1].includes(p.text.replace(/^…|…$/g, ''))).toBe(true); });
  it('the brackets are not mirrored', () => { const all = Object.values(T).join('\n'), bad = all.match(/ \)להלן/g)?.length ?? 0, good = all.match(/ \(להלן/g)!.length; expect(bad / good).toBeLessThan(0.01); });
  it('a meaningless word finds nothing', () => { expect(S.words('זזקקקטטט').list).toEqual([]); });
  it('every file belongs to an answer of the ministry, and the counts add up', () => { const all = json<{ files: AnswerFile[] }>('moj').files, m = new Map(A.docs.map((d) => [d.u, d])), c = coverage(all); expect(c.read + c.scan + c.people + c.other + c.lost).toBe(c.all); expect(all.every((f) => m.get(f.u)?.o?.includes('63'))).toBe(true); expect(byAnswer(all, m).reduce((s, r) => s + r.files.length, 0)).toBe(c.all); });
});
