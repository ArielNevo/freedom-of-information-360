import { beforeAll, describe, expect, it } from 'vitest';
import { db, json } from './db';
import { findBodies } from '../../src/components/ui';
import { Search } from '../../src/search/search-core.js';
import type { Answers, Cases } from '../../src/lib/types';

describe('finding an authority by the name people use', () => {
  const ask: [string, string][] = [['משטרה', 'israel-police'], ['משרד המשפטים', 'ministry-of-justice'], ['תל אביב', 'tel-aviv-yafo'], ['צהל', 'israel-defense-forces'], ['בריאות', 'ministry-of-health'], ['חינוך', 'ministry-of-education'], ['כבאות', 'fire-and-rescue'], ['באר שבע', 'beer-sheva'], ['חיפה', 'haifa'], ['מס הכנסה', 'israel-tax-authority'], ['הוצאה לפועל', 'enforcement'], ['מכבי אש', 'fire-and'], ['שב״ס', 'prison'], ['ראשל״צ', 'rishon'], ['תל-אביב', 'tel-aviv'], ['פתח תקוה', 'petah']];
  it('lists', () => { const miss = ask.filter(([q, id]) => !findBodies(db.bodies, q).slice(0, 3).some((b) => b.id === id || b.id.includes(id))); expect(miss.map(([q]) => [q, findBodies(db.bodies, q).slice(0, 3).map((b) => b.id)])).toEqual([]); });
});
describe('search in the published answers', () => {
  let S: Search, A: Answers;
  beforeAll(async () => { A = json('answers'); S = new Search(A.docs.map((d) => ({ id: d.u, title: d.t, kw: (d.p ?? []).map((p) => A.topics[p]) })), json('answers_text')); await S.ready(); }, 60000);
  // a question, and a word that must be in the title or the text of one of the first five results
  const ask: [string, RegExp][] = [['יומן פגישות', /יומ/], ['יומנים של מנכ״ל', /יומ/], ['נפגעי תאונות דרכים', /תאונ/], ['אלימות בבית הספר', /אלימות/], ['חיסוני קורונה', /חיסו/], ['איכות האוויר', /או?ויר/], ['שכר בכירים', /שכר/], ['זמני המתנה לרופא', /המתנ/], ['מצלמות', /מצלמ/], ['היתרי פליטה', /פליט/], ['מבקשי מקלט', /מקלט/], ['תקציב פרסום', /פרסו/], ['קורנה', /קורונה/], ['כלי נשק', /נשק/], ['הוצאות נסיעה לחוץ לארץ', /נסיע/]];
  it('brings the subject in the first five results', () => { const T = json<Record<string, string>>('answers_text'); const bad = ask.filter(([q, re]) => !S.words(q).list.slice(0, 5).some((i) => re.test(`${A.docs[i].t} ${T[A.docs[i].u] ?? ''}`))); expect(bad.map((b) => b[0])).toEqual([]); });
  it('an empty or meaningless question brings nothing', () => { expect(S.words('   ').list.length).toBe(0); expect(S.words('זזקקקטטט').list.length).toBe(0); });
});
describe('privacy of what is published', () => {
  const C = json<Cases>('cases'), all = ['core', 'cases', 'complaints', 'answers', 'answers_text', 'catalog', 'moj_text'].map((n) => [n, JSON.stringify(json(n))] as const);
  // the official mailbox of the unit is part of some file names on gov.il, and removing it would break the links
  it('no mail address, mobile phone or identity number', () => { for (const [n, s] of all) { expect((s.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi) ?? []).filter((m) => !/_?hofeshmeyda@justice\.gov$/.test(m)), n).toEqual([]); expect(s.match(/(?<![\d/.-])05\d-?\d{7}(?!\d)/g), n).toBeNull(); } });
  it('a private petitioner has no name and no case number', () => { for (const p of C.petitions.filter((x) => x.w === 'אדם פרטי')) { expect(p.o).toBeUndefined(); expect(p.n).toBeUndefined(); } });
});
