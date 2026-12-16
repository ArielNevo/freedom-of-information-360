/* Ranking without a page: runs in the browser and in Node (tests). Words first, meaning when the model is ready, joined by rank. */
import { Engine, hlRegex, normalize } from "./engine.js";
const OPT = {prefix: true, suffix: true, derive: true, substring: false, fuzzy: false, field: null};
const OPERATORS = /["*=#]|(^|\s)-\S|\sOR\s|כותרת:/;
const fill = d => ({summary: "", case: "", ...d, kw: d.kw || [], issues: [], laws: []});

export class Search {
  constructor(docs, texts) { this.D = docs.map(fill); this.T = texts; this.E = new Engine(this.D); }
  ready() { return this._ready ??= this.E.setTextsAsync(this.T); }

  /** words only: every word, then any word, then spelling tolerance. `how` says which one answered, so the page can tell the visitor. */
  words(q) {
    let strict = this.E.run(q, OPT);
    if (!strict.empty && !strict.scores.size) strict = this.E.run(q, {...OPT, substring: true});      // inside a longer word, only when nothing else was found ("בלי" is not in "מתבלים")
    if (strict.empty) return {list: [], hl: strict.hl, how: "empty"};
    const rank = r => [...r.scores].sort((a, b) => b[1] - a[1]).map(([d]) => d);
    if (strict.scores.size || OPERATORS.test(q)) return {list: rank(strict), hl: strict.hl, how: "all"};
    const any = this.E.runLoose(q, OPT);
    if (any.scores.size) return {list: rank(any), hl: any.hl, how: "some"};
    const fz = this.E.runLoose(q, {...OPT, fuzzy: true});
    return {list: rank(fz), hl: fz.hl, how: fz.scores.size ? "spelling" : "none"};
  }

  /** words and meaning together. A question typed with operators is exact and is left to the words.
      only: d => true/false, the visitor's filter. It applies BEFORE the closest k are chosen: cutting first and filtering afterwards
      once left one result where 46 were relevant. */
  async smart(q, sem, {k = 30, only = () => true} = {}) {
    const all = this.words(q), w = {...all, list: all.list.filter(only)};
    if (!sem || sem.state !== "ready" || OPERATORS.test(q) || w.how === "empty") return w;
    const loose = [...this.E.runLoose(q, OPT).scores].sort((a, b) => b[1] - a[1]).map(([d]) => d).filter(only), best = await sem.search(q);
    const m = [...best].filter(([d]) => only(d)).sort((a, b) => b[1].s - a[1].s).slice(0, k), score = new Map(), add = (d, s) => score.set(d, (score.get(d) || 0) + s);
    loose.slice(0, k).forEach((d, i) => add(d, 1 / (60 + i)));
    m.forEach(([d], i) => add(d, 1.2 / (60 + i)));
    if (w.how === "all") w.list.forEach(d => add(d, 1));                                            // pages with every word come first, so the count shown is true
    return {list: [...score].sort((a, b) => b[1] - a[1]).map(([d]) => d), hl: w.hl, how: w.how === "all" ? "all" : "meaning", n: w.list.length, best};
  }

  /** the sentence to show: the one with most matched words; with no words, the passage nearest in meaning. Copied text, never written text. */
  quote(d, hl, best, len = 230) {
    const t = this.T[this.D[d].id] || "", re = hlRegex(hl), p = best?.get(d);
    let top = null;
    if (re) for (const m of t.matchAll(/[^\n.!?]+[.!?]?/g)) {
      const n = new Set((normalize(m[0]).match(re) || [])).size;
      if (n && (!top || n > top.n)) top = {n, s: m[0].trim()};
    }
    let s = top ? top.s : p && p.a >= 0 ? t.slice(p.a, p.b).trim() : this.D[d].summary || t.slice(0, len);
    if (s.length > len) { const i = re ? Math.max(0, s.search(re) - 70) : 0; s = (i ? "…" : "") + s.slice(i, i + len).replace(/\s+\S*$/, "") + "…"; }
    return s;
  }
}
export { hlRegex };
