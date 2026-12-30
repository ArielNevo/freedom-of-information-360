"""Checks that stop a publish. Every expected number was read from an official report; its place is written next to it.

  python pipeline/validate.py        exit code 1 when a check fails
"""
import re
import sys

from common import ROOT, load

PUB = ROOT / "public/data"
C, CASES, COMP, ANS, TXT, CAT, MOJ, MOJT = (load(PUB / f"{n}.json") for n in ("core", "cases", "complaints", "answers", "answers_text", "catalog", "moj", "moj_text"))
B, F = {b["id"]: b for b in C["bodies"]}, C["facts"]
N = {(s, x["y"]): x for s in ("gov", "local") for x in C["national"][s]}
bad, done = [], 0


def check(name, got, want, tol=0):
    global done
    done += 1
    ok = abs(got - want) <= tol if isinstance(want, (int, float)) and got is not None else got == want
    if not ok: bad.append(f"{name}: got {got}, expected {want}")


# 1. totals against the printed reports
for (s, y), want, where in ((("gov", 2019), 12549, "2019.pdf"), (("gov", 2021), 14838, "2021.xlsx"), (("gov", 2022), 13028, "2022.pdf p5"), (("gov", 2023), 13414, "2023.pdf p7"), (("gov", 2024), 13954, "2025.pdf"), (("gov", 2025), 16896, "2025.pdf p8"),
                            (("local", 2018), 5503, "2018"), (("local", 2020), 7117, "L2022.pdf p5"), (("local", 2021), 7139, "L2022.pdf p5"), (("local", 2022), 8847, "L2022.pdf p5"), (("local", 2023), 8676, "L2023.pdf p5"), (("local", 2024), 9676, "L2024.pdf p9"),
                            (("local", 2025), 11111 + 43, "L2025.pdf p8 + Dimona, whose outcomes are missing")):
    check(f"requests {s} {y} ({where})", N[s, y]["r"], want)
check("requests 2025 with outcomes (2025.xlsx summary)", sum(N["gov", 2025]["o"]), 14474)
for i, w in enumerate((.4471, .1414, .1481, .0828, .1197, .0609)): check(f"outcome share 2025 #{i}", N["gov", 2025]["o"][i] / 14474, w, .0001)
for i, w in enumerate((.4324, .2611, .1413, .0866, .0787)): check(f"time share 2025 #{i}", N["gov", 2025]["t"][i] / sum(N["gov", 2025]["t"]), w, .0004)
g = dict(N["gov", 2025]["g"])
for k, w in (("9(א)(3)", 1115), ("9(ב)(4)", 713), ("14", 585)): check(f"ground {k} 2025", g[k], w)
for y, j in ((2023, 121), (2024, 150), (2025, 195)): check(f"justified complaints {y}", N["gov", y]["cj"], j)
for k, w in (("ch", 328), ("cu", 131), ("pe", 407), ("ve", 376), ("xa", 1189323), ("xf", 56050), ("vi", 97)): check(f"{k} 2025", N["gov", 2025][k], w)
for y, w in ((2023, 151860), (2024, 188361), (2025, 100346)): check(f"fees {y}", N["gov", y]["fs"], w, 1)

# 2. inside each record
seen = set()
for f in F:
    k = f'{f["id"]} {f["y"]}'
    check(f"{k} once", k in seen, False); seen.add(k)
    if f.get("o") and f.get("r"): check(f"{k} outcomes add up", sum(x or 0 for x in f["o"]), f["r"], 2 if f.get("dv") else 0)
    if f.get("t") and f.get("r") and sum(x or 0 for x in f["t"]) > f["r"]: check(f"{k} more answers than requests is listed in the quality page", any(str(f["y"]) in q["what"] and "יותר תשובות" in q["what"] for q in CAT["quality"]), True)
    for v in [f.get(x) for x in ("r", "fr", "fs", "ch", "pe", "ve")] + (f.get("o") or []) + (f.get("t") or []): check(f"{k} not negative", v is None or v >= 0, True)
    for c, *_ in f.get("g", []): check(f"{k} ground {c} known", c in C["grounds"], True)
    check(f"{k} body exists", f["id"] in B, True)
check("bodies unique", len(B), len(C["bodies"]))
check("local authorities", sum(b["sector"] == "local" for b in C["bodies"]), 259)

# 3. privacy: nothing that identifies a private person
rx = re.compile(r"[\w.+-]+@[\w-]+\.\w+|(?<![\d/.-])0(?:[23489]|5\d|7\d)[- ]?\d{3}[- ]?\d{4}(?!\d)|(?:ת\.?\"?ז\.?|תעודת זהות)\s*:?\s*\d{5,9}")
texts = [p["i"] or "" for n in ("petitions", "verdicts", "library") for p in CASES[n]] + [v["i"] or "" for v in COMP["enforcement"]["violations"]] + list(TXT.values()) + [d["t"] for d in ANS["docs"]]
for t in texts: check("text without contact details: " + t[:60], bool(rx.search(t)), False)
for p in CASES["petitions"]:
    if p["w"] == "אדם פרטי": check("private petitioner has no name or case number", "o" in p or "n" in p, False)
check("no complainant names", any("שם" in k or "name" in k for r in COMP["rows"] for k in r), False)

# 4. the text of the answers of the Ministry of Justice
AD = {d["u"]: d for d in ANS["docs"]}
PHONES = re.compile(r"(?<!\d)(?:05\d{2} ?- ?\d{6}|0(?:[23489]|[57]\d) ?- ?\d{7}|\d{7} ?- ?0(?:[23489]|[57]\d))(?!\d)")
for f in MOJ["files"]:
    k = f'{f["u"]}#{f["i"]}'
    check(f"{k} belongs to a listed answer", f["u"] in AD and f["i"] < len(AD[f["u"]].get("f", [])), True)
    if f["s"] != "o": check(f"{k} links to a PDF", AD[f["u"]]["f"][f["i"]][1], "pdf")
    check(f"{k} has text only when it was read", k in MOJT, f["s"] == "t")
    for g in f.get("g", []): check(f"{k} section {g} known", g in C["grounds"], True)
for k, t in MOJT.items():
    check(f"{k} without contact details", bool(rx.search(t) or PHONES.search(t)) or "@" in t, False)
    check(f"{k} without a private party", bool(re.search(r"(?:מדינת ישראל|מד\"י) (?:נ'|נגד) (?!\[|אגד|קווים|נתיב אקספרס)[א-ת]", t)), False)

# 5. files
check("every source has a fingerprint", all(len(s["sha256"]) == 64 for s in CAT["sources"]), True)
print(f"{done:,} checks, {len(bad)} failed")
for b in bad[:40]: print("FAIL", b)
sys.exit(1 if bad else 0)
