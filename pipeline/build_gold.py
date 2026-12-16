"""Silver -> Gold: one record per authority and year, the enforcement and court lists, and everything the site reads.

Rules that the whole file follows:
- A value is zero only when the source says zero. "Not reported" and "not relevant" stay apart, in `s`.
- For every year the file of that same year wins. A later file fills a hole, and a disagreement is written to `conflicts`.
- Where the source has only percentages, the count is round(share x requests) and the record is marked `dv`.
- No name is attached to an authority by similarity (see authorities.py).
"""
import collections
import datetime as dt
import html
import re

from authorities import Resolver, key
from common import GOLD, RAW, REF, SILVER, clean, load, num, save, sheet
from privacy import org_name, petition_text, scrub

OUT = ("out_full", "out_partial", "out_refused", "out_fee", "out_applicant", "out_open")
TIME = ("t14", "t30", "t60", "t120", "t120p")
VAL = dict(fee_requests="fr", fee_sum="fs", employees="emp", c_handled="ch", c_justified="cj", c_unjustified="cu", c_no_answer="cn", c_answered="ca", c_pending="cp",
           c_before_hearing="cb", c_after_hearing="cg", violating="vi", petitions="pe", verdicts="ve", v_for="vf", v_against="va", cost_against="xa", cost_for="xf", answers_uploaded="an")
R = Resolver()


def ground(t):
    """the section of the law, from the many ways the workbooks write it"""
    t = clean(t)
    if not t or "לא דווח" in t or "לא היה צורך" in t or "לא רלוונטי" in t: return None
    m = re.match(r"^(8|9)\s*\(([א-ת0-9]+)\)\s*(?:\((\d+)\))?", t)
    if m: return f"{m[1]}({m[2]})" + (f"({m[3]})" if m[3] else "")
    if t.startswith("14"): return "14"
    if t.startswith("20"): return "20"
    if t == "ת פגיעה( - 3()א)9": return "9(א)(3)"       # the parentheses were reversed in the 2021 workbook
    return "?"


def row_of(c): return int(re.sub(r"\D", "", c))
def col_of(c): return re.sub(r"\d", "", c)


# ---------------------------------------------------------------- authority x year
def facts():
    V = load(SILVER / "report_values.json")
    sources, layouts, cand = [], {}, collections.defaultdict(lambda: collections.defaultdict(dict))
    for o in V:
        a = R(o["a"], o["k"] if o["d"] == "local" else None)
        sk = (o["src"], o["sh"])
        if sk not in sources: sources.append(sk)
        si = sources.index(sk)
        layouts.setdefault(si, {}).setdefault(o["y"], {})[f'{o["m"]}:{o["u"]}'] = col_of(o["c"])
        cand[(a, o["y"], o["d"])][(o["fy"], si)][(o["m"], o["u"])] = o
    out, conflicts = [], []
    for (a, y, d), by in sorted(cand.items(), key=lambda x: (x[0][0], x[0][1])):
        # own year first (the raw counts before the percentages sheet), then later files in order
        order = sorted(by, key=lambda k: (k[0], 0 if any(u == "count" and m != "requests" for m, u in by[k]) else 1))
        req = {k: by[k].get(("requests", "count")) for k in order}
        base = next((k for k in order if req[k] and req[k]["s"] == "reported"), order[0])
        seen = [(k, req[k]["v"], req[k]["c"]) for k in order if req[k] and req[k]["s"] == "reported"]
        if len({v for _, v, _ in seen}) > 1:
            conflicts.append(dict(id=a, y=y, m="requests", used=int(seen[0][1]), v=[[int(v), k[1], c] for k, v, c in seen]))
        B, f, st = by[base], dict(id=a, y=y), {}
        any_cell = next(iter(B.values()))
        f["p"] = [base[1], row_of(any_cell["c"])]

        def get(m, u):
            o = B.get((m, u))
            if o is None: return None, None
            return (o["v"] if o["s"] == "reported" else None), o["s"]
        q, s = get("requests", "count")
        if q is not None: f["r"] = int(q)
        else: st["r"] = "x" if s == "not_relevant" else "n"
        for ms, name, sh in ((OUT, "o", "os"), (TIME, "t", "ts")):
            n, p = [get(m, "count") for m in ms], [get(m, "pct") for m in ms]
            if any(v is not None for v, _ in n):
                f[name] = [None if v is None else int(v) for v, _ in n]
            elif any(v is not None for v, _ in p) and sum(v or 0 for v, _ in p) > .5:
                f[sh] = [None if v is None else round(v, 4) for v, _ in p]
                if name == "o" and q is not None:
                    f["o"], f["dv"] = [None if v is None else round(v * q) for v, _ in p], 1
            elif any(s == "not_relevant" for _, s in n + p): st[name] = "x"
            elif q: st[name] = "n"
        g, share = [], False
        for i in range(1, 5):
            nm = B.get((f"g{i}", "name"))
            c = ground(nm["t"]) if nm else None
            if not c: continue
            v, _ = get(f"g{i}", "count")
            w, _ = get(f"g{i}", "pct")
            if v is None and w is None: continue
            g.append([c, None if v is None else int(v), None if w is None else round(w, 4)])
        if g:
            f["g"] = g
            v, _ = get("gx", "count"); w, _ = get("gx", "pct")
            if v or w: f["gx"] = [None if v is None else int(v), None if w is None else round(w, 4)]
        for m, k in VAL.items():
            v, s = get(m, "value")
            if s is None:      # e.g. the courts columns sit only in the second sheet of the 2020 local file
                for o2 in (by[k2].get((m, "value")) for k2 in order if k2[0] == y and k2 != base):
                    if o2 and o2["s"] == "reported": v, s = o2["v"], "reported"
            if v is not None: f[k] = int(v) if v == int(v) else round(v, 2)
            elif s in ("not_reported", "not_relevant"): st[k] = "n" if s == "not_reported" else "x"
        cq = [B.get((f"contracts_q{i}", "text")) for i in range(1, 5)]
        if any(cq): f["cq"] = [pub(o["t"]) if o else None for o in cq]
        if st: f["s"] = st
        out.append(f)
    return out, conflicts, sources, layouts


def pub(t):
    """published on time 2, late 1, not published 0, other None"""
    t = clean(t)
    if "לא" in t and ("הוגש" in t or "פורסם" in t): return 0
    if "איחור" in t: return 1
    if "הוגש" in t or "פורסם" in t: return 2
    return None


# ---------------------------------------------------------------- dates
def day(v):
    if v is None: return None
    if isinstance(v, (dt.datetime, dt.date)): return v.strftime("%Y-%m-%d")
    t = clean(v)
    m = re.match(r"^(\d{4})-(\d\d)-(\d\d)", t)
    if m: return m[0]
    m = re.match(r"^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$", t)
    if m:
        y = int(m[3]); y += 2000 if y < 100 else 0
        try: return dt.date(y, int(m[2]), int(m[1])).isoformat()
        except ValueError: return None
    return None


def il(v):
    """gov.il writes midnight in Israel as 21:00 or 22:00 UTC of the day before"""
    return (dt.datetime.fromisoformat(v.replace("Z", "+00:00")) + dt.timedelta(hours=3)).strftime("%Y-%m-%d") if v else None


def respondent(name, status=""):
    """[id or None, name as written]"""
    n = clean(name)
    return [R(n), n] if n else None


# ---------------------------------------------------------------- lists
def complaints():
    out = []
    for r in load(RAW / "datagov/complaints_2021_on.json")["records"]:
        no, st = clean(r["מספר התלונה"]), clean(r["סטטוס"])
        if st not in ("סיום טיפול", "בטיפול", ""): st, broken = "סיום טיפול", True
        else: broken = False
        a, b = day(r["תאריך קבלת תלונה"]), day(r["תאריך סיום טיפול"])
        dec = clean(r["החלטה"])
        if broken: dec, b = dec if dec in ("מוצדק", "בלתי מוצדק", "מוצדק חלקית") else "", None
        out.append(mk(no, r["שם הנילון"], a, b, dec, clean(r["נושא התלונה"]), clean(r["סוג המתלונן"]), st, "d1"))
    seen = {x["n"] for x in out}
    for r in load(RAW / "datagov/complaints_2019_2021.json")["records"]:
        no = clean(r["מספר תלונה"])
        if no in seen: continue
        out.append(mk(no, r["שם הנילון"], day(r["תאריך קבלת תלונה"]), day(r["תאריך הסגירה"]), clean(r["תיאור החלטה"]), clean(r["נושא  התלונה"]), None, "", "d2"))
    return sorted(out, key=lambda x: x["d"] or "")


def mk(no, body, a, b, dec, subj, who, st, src):
    dec = {"מוצדק": "j", "מוצדקת": "j", "בלתי מוצדק": "u", "לא מוצדק": "u", "מוצדק חלקית": "p", "חלקית": "p", "הופסק": "x"}.get(dec, dec and "o" or None)
    x = dict(n=no, b=respondent(body), d=a, e=b if a and b and b >= a else None, r=dec, t=subj or None, src=src)
    if who: x["w"] = who
    if not dec and not b: x["open"] = 1
    return x


def petitions():
    out, orgs = [], collections.Counter()
    rows = []
    for y in (2021, 2022, 2024, 2025):
        s = sheet(RAW / f"petitions/{y}.xlsx", "נתונים" if y == 2021 else "גיליון1")
        for i, r in enumerate(s[1:], 2):
            r = list(r) + [None] * 14
            if y == 2021: no, d, dist, name, st, *resp = r[0], r[1], r[2], None, r[3], r[4], r[5], r[6], r[7]; info, gr = r[10], r[11]
            elif y == 2022: no, d, dist, name, st, *resp = r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]; info, gr = r[11], r[12]
            else: no, d, dist, name, st, *resp = r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]; gr, info = r[11], r[12]
            if not clean(resp[0]): continue
            rows.append((y, i, clean(no), day(d), clean(dist), clean(name), clean(st), resp, clean(gr), clean(info)))
            if any(w in clean(st) for w in ("עמותה", "חברה")): orgs[clean(name).strip(" .,-")] += 1
    known = {n for n, c in orgs.items() if c >= 2 and len(n.split()) > 1}
    for y, i, no, d, dist, name, st, resp, gr, info in rows:
        show = org_name(name, st or None, known)
        private = not show and not ("עמותה" in st or "חברה" in st)
        who = "עמותה" if "עמותה" in st else "חברה" if "חברה" in st else "אדם פרטי" if "פרטי" in st else "אחר"
        if show and who == "אדם פרטי": who = "עמותה"        # the name is of a known association, typed with the wrong status
        g = "לא צוין" if not gr else "אי מתן מענה" if y in (2021, 2022) and gr not in ("לא", "0") else gr
        x = dict(y=y, d=d, c=dist or None, w=who, b=[z for z in map(respondent, resp[:3]) if z], k=clean(resp[3]) or None, g=g, i=petition_text(info, name if not show else None, private)[:900] or None, row=i)
        if show: x["o"] = show
        if not private and no: x["n"] = no
        out.append(x)
    return out, known


def verdicts(known):
    out = []
    for y in (2021, 2025):
        s = sheet(RAW / f"verdicts/{y}.xlsx", "גיליון1")
        for i, r in enumerate(s[1:], 2):
            r = list(r) + [None] * 16
            if y == 2021: dist, no, name, a, b, d, st, won, cost, det, dec, law, subj = r[1], r[2], r[4], r[5], r[6], r[7], r[8], r[11], r[12], r[13], r[14], r[15], r[10]
            else: dist, no, name, a, b, d, st, won, cost, dec, det, law, subj = r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[8], r[9], r[10], r[11], None, None
            if not clean(a): continue
            show, name = org_name(name, None, known), clean(name)
            w, c = num(won)[0], num(cost)[0]
            x = dict(y=y, d=day(d), c=clean(dist) or None, b=[z for z in map(respondent, (a, b)) if z], k=clean(st) or None, r={"התקבל": "a", "נדחה": "d", "התקבל חלקית": "p"}.get(clean(dec)),
                     i=" · ".join(scrub(t, None if show else name)[:900] for t in (subj, det) if clean(t)) or None, row=i)
            if show: x["o"], x["n"] = show, clean(no) or None
            if w: x["xa"] = round(w, 2)
            if c: x["xf"] = round(c, 2)
            if clean(law): x["l"] = clean(law)
            out.append(x)
    return out


def verdict_library(known):
    C = load(RAW / "collectors/govil_collectors.json")
    out = []
    for v in C["verdicts"]:
        if not v.get("l") and not v.get("x"): continue
        name, show = clean(v.get("s1")), org_name(v.get("s1"), None, known)
        text = clean(html.unescape(re.sub(r"<[^>]+>", " ", v.get("h") or v.get("x") or "")))
        f = [[z[0], z[2], z[3]] for z in (v.get("f") if isinstance(v.get("f"), list) else eval_list(v.get("f")))][:2]
        out.append(dict(u=v["u"], d=il(v.get("d")), n=clean(v.get("n")) or None, o=show, b=respondent(v.get("s2")), l=sections(v.get("l") or ""), lt=clean(v.get("l")) or None,
                        c=eval_list(v.get("c")), i=scrub(text, None if show else name), f=f))
    return sorted(out, key=lambda x: x["d"] or "", reverse=True), C["maps"].get("verdicts")


def eval_list(s):
    import ast
    if isinstance(s, list): return s
    try: return list(ast.literal_eval(s)) if s else []
    except (ValueError, SyntaxError): return []


def sections(t):
    out = []
    for m in re.finditer(r"(?<!\d)(\d{1,2})\s*((?:\([א-ת0-9]+\))*)", clean(t)):
        if 1 <= int(m[1]) <= 25: out.append(m[1] + m[2])
    return sorted(set(out), key=out.index)


def violations():
    out = []
    for i, r in enumerate(sheet(RAW / "enforcement/violations.xlsx", "גיליון1")[1:], 2):
        r = list(r) + [None] * 10
        if not clean(r[0]): continue
        y = num(r[6])[0]
        # column C holds the name of the complainant, and is never read
        out.append(dict(b=respondent(r[0]), d=day(r[1]), g=clean(r[3]) or None, i=scrub(r[4])[:500] or None, ins=day(r[5]), y=int(y) if y else None, fix={"כן": 1, "לא": 0}.get(clean(r[7])), dec=day(r[8]), row=i))
    return out


def contracts():
    rows, out, head = sheet(RAW / "enforcement/contracts.xlsx", "גיליון1"), {}, ["2025-3", "2025-4", "2026-1", "2026-2", "2026-3"]
    for r in rows[9:]:
        r = [clean(x).replace("​", "") for x in list(r) + [None] * 8]
        cells = [x for x in r if x]
        if len(cells) < 4 or "רבעון" in " ".join(cells[1:]): continue
        i = next(j for j, x in enumerate(r) if x)
        out[cells[0]] = [pub(x) for x in r[i + 1:i + 6]]
    return dict(q=head, asof="2026-11-22", rows=[dict(b=[R(n), n], v=v) for n, v in out.items()])


def tracking():
    import openpyxl
    out, names = collections.defaultdict(dict), {}
    for y in range(2016, 2026):
        f = RAW / f"enforcement/tracking-{y}.xlsx"
        for n in openpyxl.load_workbook(f, read_only=True).sheetnames:
            for r in sheet(f, n):
                r = [clean(x) for x in list(r) + [None] * 6]
                if y == 2018: r = r[1:] if not r[0] else r
                name, st = r[0], r[2] if y in (2016, 2019) else r[1]
                if not name or name.startswith("שם הרשות") or name in ("משרדי ממשלה", "יחידות סמך"): continue
                if y in (2016, 2017, 2019): v = 0 if ("לא " in st + " " or "אין" in st) else 3 if st else None      # 3: published, the source does not say whether on time
                else: v = pub(st)
                if v is None: continue
                a = R(name)
                k = a or name
                names[k] = [a, name]
                out[k][y] = v
    return [dict(b=names[k], v=v) for k, v in out.items()]


def answers():
    C = load(RAW / "collectors/govil_collectors.json")
    M = C["maps"]["answers"]
    docs, texts, per = [], {}, collections.Counter()
    kinds = {"תשובה": "a", "דו\"ח התקשרויות": "r", "הסכם התקשרות": "c", "דוח": "p", "היתר": "p"}
    offices, topics = {}, {str(k): clean(v) for k, v in M["Topic"].items()}
    bad_date = 0
    for r in C["answers"]:
        d = il(r.get("d"))
        if d and not "1999" < d[:4] <= C["fetched"][:4]: d, bad_date = None, bad_date + 1
        o = [str(x) for x in r.get("o", [])]
        for x in o: offices.setdefault(x, respondent(M["Office"].get(x) or ""))
        ks = {kinds.get(clean(M["Info"].get(str(x))), None) for x in r.get("i", [])} - {None}
        k = "a" if "a" in ks else "r" if "r" in ks else "c" if "c" in ks else "p" if ks else "a"
        t, body = scrub(html.unescape(r.get("t") or "")), scrub(html.unescape(re.sub(r"<[^>]+>", " ", r.get("x") or "")))
        if key(body) == key(t) or (k == "r" and len(body) < 90): body = ""
        x = dict(u=r["u"], t=t[:260] or "ללא כותרת", k=k, d=d)
        if o: x["o"] = o
        if r.get("p"): x["p"] = [str(z) for z in r["p"]]
        if r.get("f"): x["f"] = [[z[0], z[2].lower()] for z in r["f"][:4]]; x["m"] = len(r["f"])
        docs.append(x)
        if body: texts[r["u"]] = body[:800]
        for z in o:
            a = (offices[z] or [None])[0]
            if a and d: per[(a, d[:4], k)] += 1
    docs.sort(key=lambda x: x["d"] or "", reverse=True)
    return docs, texts, offices, topics, per, bad_date


def coverage():
    """how many public bodies of each type have an officer in charge, from the official registry (no names of people)"""
    C = load(RAW / "collectors/govil_collectors.json")
    c = collections.Counter()
    flat = {str(k): clean(v) for k, v in C["maps"]["memunim"]["MMDOfficesTypes"].items()}
    for r in C["memunim"]:
        for name, vals in r.get("k", []):
            if name == "MMDOfficesTypes":
                for v in vals: c[flat.get(str(v), str(v))] += 1
    return dict(total=len(C["memunim"]), types=c.most_common())


if __name__ == "__main__":
    F, conflicts, sources, layouts = facts()
    P, known = petitions()
    VD = verdicts(known)
    VL, vmaps = verdict_library(known)
    CM, VI, CT, TR = complaints(), violations(), contracts(), tracking()
    AD, AT, AO, ATp, per, bad_date = answers()
    annual = {t["b"][0]: t["v"] for t in TR if t["b"][0]}
    for f in F:
        v = annual.get(f["id"], {}).get(f["y"])
        if v is not None and R.by_id[f["id"]]["sector"] == "gov": f["ar"] = v
    have = {f["id"] for f in F}
    bodies = []
    for b in R.gov + R.loc:
        x = {k: b[k] for k in ("id", "name", "group", "sector") if k in b}
        for k in ("code", "short", "district", "pop", "cluster"):
            if b.get(k) is not None: x[k] = b[k]
        if b["sector"] == "gov" and b["aliases"]: x["aka"] = b["aliases"]
        x["n"] = sum(1 for f in F if f["id"] == b["id"])
        bodies.append(x)
    save(GOLD / "core.json", dict(bodies=bodies, facts=F, sources=[list(s) for s in sources], layouts=layouts))
    save(GOLD / "conflicts.json", conflicts)
    save(GOLD / "petitions.json", P)
    save(GOLD / "verdicts.json", VD)
    save(GOLD / "verdict_library.json", VL)
    save(GOLD / "complaints.json", CM)
    save(GOLD / "enforcement.json", dict(violations=VI, contracts=CT, tracking=TR))
    save(GOLD / "answers.json", dict(docs=AD, offices=AO, topics=ATp, per=[[a, int(y), k, n] for (a, y, k), n in sorted(per.items())], bad_date=bad_date))
    save(GOLD / "answers_text.json", AT)
    save(GOLD / "coverage.json", coverage())
    print("facts", len(F), "bodies", len(bodies), "without any year", [b["name"] for b in bodies if not b["n"]][:60], "conflicts", len(conflicts))
    print("petitions", len(P), "verdicts", len(VD), "library", len(VL), "complaints", len(CM), "violations", len(VI), "contracts", len(CT["rows"]), "tracking", len(TR), "answers", len(AD), "texts", len(AT))
    print("unknown grounds", collections.Counter(c for f in F for c, *_ in f.get("g", []) if c == "?"))
    print("shown petitioners", sorted({p["o"] for p in P + VD + VL if p.get("o")}))
    print("verdict maps", str(vmaps)[:600])
    print("contracts unresolved", [r["b"][1] for r in CT["rows"] if not r["b"][0]], "tracking unresolved", [r["b"][1] for r in TR if not r["b"][0]])
    print("answers offices unresolved", [v[1] for v in AO.values() if v and not v[0]])
    print(conflicts[:12])
