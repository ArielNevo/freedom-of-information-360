"""The mapping table of authorities: one stable id per body, with every spelling that the sources use.

Government bodies come from data/reference/government_bodies.txt (written by hand and reviewed).
Local authorities come from the official list on data.gov.il, joined to the CBS file by the authority code.
A name that is not in the table stays as it was written: it is never attached to a body by similarity.
"""
import re
from collections import Counter

from common import RAW, REF, clean, load, sheet

LOCAL_ALIAS = {    # spelling in the reports -> code in the official list
    "בוסתאן אלמרג": 5566, "בקעת הירדן": 5575, "ערבות הירדן": 5575, "גליל תחתון": 5503, "רמת הנגב": 5548, "נאות חובב": 1770, "תעשייתית נאות חובב": 1770,
    "רמת חובב": 1770, "בוקעתא": 4001, "בית ג'אן": 480, "ג'וליס": 485, "גוש חלב": 487, "גוש חלב (ג'ש)": 487, "דליית אל-כרמל": 494, "דלית אל כרמל": 494,
    "דאלית אל כרמל": 494, "טובא זגריה": 962, "טובא זנגריה": 962, "כפר ע'ג'ר": 4501, "ע'ג'ר": 4501, "פקיעין": 536, "שהם": 1304, "מגדל תפן": 1722,
    "תעשייתית מגדל תפן": 1722, "אום אל פאחם": 2710, "אום אל פחם": 2710, "טירת הכרמל": 2100, "תל אביב": 5000, "תל אביב יפו": 5000, "עין קיניה": 4502,
    "תל-אביב-יפו": 5000, "נוף הגליל": 1061, "נצרת עילית": 1061, "שגור": None}
PREFIX = re.compile(r"^(ה?מועצה ה?מקומית[- ]ה?תעשייתית|ה?מועצה ה?תעשייתית|עיריית|עירית|עריית|עירייה|ה?מועצה ה?מקומית|ה?מועצה ה?אזורית|ה?מועצה ה?איזורית|מ\.א\.?|מ\.מ\.?|מוא\"ז|מו\"מ)\s+")
KIND = {"עיר": "עירייה", "ערי": "עירייה", "מקו": "מועצה מקומית", "אזו": "מועצה אזורית"}


def key(t):
    t = re.sub(r"[^א-ת0-9a-zA-Z]", "", clean(t))
    return t.replace("יי", "י").replace("וו", "ו")


def kind_of(t):
    t = clean(t)
    if re.match(r"^(עיריית|עירית|עריית|עירייה)", t): return "עירייה"
    if re.match(r"^(ה?מועצה ה?(אזורית|איזורית)|מ\.א|מוא\"ז)", t): return "מועצה אזורית"
    if re.match(r"^(ה?מועצה ה?(מקומית|תעשייתית)|מ\.מ)", t): return "מועצה מקומית"
    return None


def government():
    out = []
    for line in (REF / "government_bodies.txt").read_text("utf-8").splitlines():
        if not line.strip() or line.startswith("#"): continue
        slug, name, group, alias = [x.strip() for x in line.split("|")]
        out.append(dict(id=slug, name=name, group=group, sector="gov", aliases=[a.strip() for a in alias.split(";") if a.strip()]))
    return out


def cbs_districts():
    """district by authority, from the CBS localities file: by the locality code, and for a regional council by the localities that belong to it.

    The government list of authorities places Akko and Zur Hadassa in Judea and Samaria, and Immanuel in the North. The CBS file does not."""
    code, council = {}, {}
    for r in sheet(RAW / "cbs/bycode2024.xlsx", "קובץ יישובים 2024")[1:]:
        if r[1] is None or not r[4]: continue
        d = {"אזור יהודה ושומרון": "אזור יהודה והשומרון"}.get(clean(r[4]), clean(r[4]))
        code[int(r[1])] = d
        if r[28]: council.setdefault(key(clean(r[28])), Counter())[d] += 1
    return code, {k: c.most_common(1)[0][0] for k, c in council.items()}


def local():
    by_code, by_council = cbs_districts()
    cbs, head = {}, sheet(RAW / "cbs/p_libud_24.xlsx", "נתונים פיזיים ונתוני אוכלוסייה ")
    for r in head[5:]:
        if r[1] is not None and str(r[1]).strip().isdigit(): cbs[int(r[1])] = r
    bud = {}
    for r in sheet(RAW / "cbs/p_libud_24.xlsx", "נתוני תקציב")[4:]:
        if r[1] is not None and str(r[1]).strip().isdigit(): bud[int(r[1])] = r
    eng = {int(r[1]): clean(r[25]) for r in sheet(RAW / "cbs/bycode2024.xlsx", "קובץ יישובים 2024")[1:] if r[1] is not None and r[25]}
    out, used = [], set()
    for m in load(RAW / "datagov/municipal_authorities.json")["records"]:
        code, kind = int(m["LocalAuthorityCode"]), clean(m["LocalAuthorityType"])
        short = re.sub(r" -(?=\S)", "-", clean(m["LocalAuthorityName"]))
        r = cbs.get(code) or cbs.get(code - 5500) or cbs.get(code % 100 if code > 5500 else -1)
        b = bud.get(code) or bud.get(code - 5500) or bud.get(code % 100 if code > 5500 else -1)
        e = re.sub(r"[^a-z0-9]+", "-", eng.get(code, "").lower().replace("'", "")).strip("-") if kind != "מועצה אזורית" else ""
        slug = e or f"regional-council-{code}" if kind == "מועצה אזורית" or e else f"local-{code}"
        if slug in used: slug += f"-{code}"
        used.add(slug)
        num = lambda v: float(v) if isinstance(v, (int, float)) else None
        out.append(dict(id=slug, code=code, short=short, name={"עירייה": "עיריית ", "מועצה מקומית": "מועצה מקומית ", "מועצה אזורית": "מועצה אזורית "}[kind] + short,
                        group=kind, sector="local", district=by_code.get(code) or by_council.get(key(short)) or clean(m["LocalAuthorityDistrict"]) or None, pop=int(r[12]) if r and num(r[12]) else None,
                        cluster=int(b[5]) if b and num(b[5]) else None, cbs_name=clean(r[0]) if r else None, aliases=[clean(m["LocalAuthorityLongName"])]))
    return out


class Resolver:
    def __init__(self):
        self.gov, self.loc = government(), local()
        self.g = {}
        for b in self.gov:
            for n in [b["name"], *b["aliases"]]:
                k = key(n)
                assert self.g.get(k, b["id"]) == b["id"], (n, b["id"], self.g[k])
                self.g[k] = b["id"]
        self.l, self.by_code = {}, {b["code"]: b for b in self.loc}
        for b in self.loc: self.l.setdefault(key(b["short"]), []).append(b)
        self.alias = {key(a): c for a, c in LOCAL_ALIAS.items()}
        self.by_id = {b["id"]: b for b in self.gov + self.loc}

    def __call__(self, name, kind=None):
        """id of the body, or None. A local authority needs its type in the name (or from the source), so a town is never taken for its council by chance."""
        n = clean(name)
        if not n: return None
        if key(n) in self.g: return self.g[key(n)]
        kind = kind_of(n) or kind
        if not kind: return None
        k = key(PREFIX.sub("", n))
        if self.alias.get(k) in self.by_code:
            b = self.by_code[self.alias[k]]
            return b["id"]
        hit = self.l.get(k, [])
        same = [b for b in hit if b["group"] == kind]
        return (same or hit)[0]["id"] if len(same) == 1 or len(hit) == 1 else None


if __name__ == "__main__":
    import collections, json
    R = Resolver()
    print(len(R.gov), len(R.loc), "no population:", [b["name"] for b in R.loc if not b["pop"]], "no cluster:", [b["name"] for b in R.loc if not b["cluster"]])
    print("cbs check", [(b["name"], b["cbs_name"]) for b in R.loc if key(b["cbs_name"]) != key(b["short"])][:80])
    print("slugs", [b["id"] for b in R.loc][:40], [b["id"] for b in R.loc if b["id"].startswith("local-")])
    V = load(RAW.parent / "silver/report_values.json")
    seen = {(o["a"], o["k"], o["d"]) for o in V}
    print("reports unresolved", [s for s in seen if not R(s[0], s[1] if s[2] == "local" else None)])
    # two spellings of the same file must not fall on one body
    per = collections.defaultdict(set)
    for o in V: per[(o["d"], o["fy"], o["sh"], R(o["a"], o["k"] if o["d"] == "local" else None))].add(o["a"])
    print("collisions", {k: v for k, v in per.items() if len(v) > 1})
