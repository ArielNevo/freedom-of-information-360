"""Annual-report workbooks -> data/silver/report_values.json

One record per (domain, file year, authority as written, value year, metric), with the sheet and the cell it came from.
Columns are recognised by their header. The year of a column comes from the order of the blocks and not from the header,
because a few headers carry the wrong year.
"""
import collections
import re

from common import RAW, SILVER, cell, clean, num, save, sheet

OUT = [("out_full", "מסרה את כל"), ("out_partial", "באופן חלקי"), ("out_refused", "דחתה את"), ("out_fee", "אי תשלום"),
       ("out_applicant", "הפונה|לפונה"), ("out_open", "טרם הסתיי")]
BAND = [("t14", r"^עד 1[45]\b"), ("t30", r"^1[56]-30"), ("t60", r"^31-60"), ("t120", r"^61-120"), ("t120p", r"^מעל 120")]
SINGLE = [("employees", "מספר עובדים"), ("answers_uploaded", "העלאת תשובות לאתר"), ("fee_requests", "בגינן נגבתה אגרה"),
          ("fee_sum", "סכום האגרות"), ("c_handled", "התלונות שהתבררו"), ("c_justified", "התלונות המוצדקות|^מוצדקות"),
          ("c_no_answer", "^לא נמסר מענה"), ("c_before_hearing", "לפני שימוע"), ("c_after_hearing", "אחרי שימוע"),
          ("c_answered", "^נמסר מענה$"), ("c_unjustified", "לא מוצדקות"), ("c_pending", r"^טרם הסתיים \("),
          ("violating", "רשויות מפ"), ("petitions", "מס עתירות"), ("verdicts", "פסקי הדין שניתנו"), ("v_for", "^בעד הרשות"),
          ("v_against", "^נגד הרשות"), ("cost_against", "הוצאות נגד"), ("cost_for", "הוצאות בעד")]
Q = ["I", "II", "III", "IV"]


def find(table, h):
    return next((k for k, p in table if re.search(p, h)), None)


def columns(head, own, years):
    """{col: (metric, year, unit)}; years = the three years of the file, oldest first"""
    cols, g = {}, 0
    for j, h in enumerate(head):
        h = clean(h)
        pct = "אחוזים" in h
        if not h or h.startswith("השלמה") or h.startswith("אחוז "):
            continue
        if "בקשות מידע שהוגשו" in h:
            cols[j] = ("requests", int(re.search(r"20\d\d", h).group()), "count")
        elif h.startswith("עילה") or h.startswith("אחר מספר"):
            m = re.match(r"עילה (\d)", h)
            kind = "name" if "שם" in h else "pct" if pct else "count"
            if m and m.group(1) == "1" and kind == "name":
                g += 1
            cols[j] = ("g" + (m.group(1) if m else "x"), ("g", g), kind)
        elif not re.match(r"^טרם", h) and find(OUT, h):
            cols[j] = (find(OUT, h), ("o", 0), "pct" if pct else "count")
        elif find(BAND, h):
            cols[j] = (find(BAND, h), ("t", 0), "pct" if pct else "count")
        elif "דוח התקשרויות" in h:
            cols[j] = ("contracts_q" + str(Q.index(h.split()[-1]) + 1), own, "text")
        elif h.startswith("דוח שנתי לשנת"):
            cols[j] = ("annual_report", int(h[-4:]), "text")
        elif find(SINGLE, h):
            cols[j] = (find(SINGLE, h), own, "value")
    for tag, first in (("o", "out_full"), ("t", "t14")):      # every block opens with its first metric
        b, prev = 0, None
        for j in sorted(cols):
            m, y, u = cols[j]
            if not (isinstance(y, tuple) and y[0] == tag):
                continue
            if m == first and not (u == "pct" and prev == (first, "count")):      # "number" is followed by its own "percent"
                b += 1
            prev = (m, u)
            cols[j] = (m, (tag, b), u)
    last = collections.Counter()
    for _, y, _ in cols.values():
        if isinstance(y, tuple):
            last[y[0]] = max(last[y[0]], y[1])
    return {j: (m, years[len(years) - last[y[0]] + y[1] - 1] if isinstance(y, tuple) else y, u) for j, (m, y, u) in cols.items()}


def wide(domain, year, path, name):
    rows = sheet(path, name)
    cols = columns(rows[0], year, [year - 2, year - 1, year])
    out, notes = [], []
    for i, r in enumerate(rows[1:], 1):
        a, kind = clean(r[0]), clean(r[1]) if len(r) > 1 else ""
        if a and not kind and year == 2019 and domain == "gov" and any(num(x)[1] == "reported" for x in r[9:]) and not re.match(r'סה"כ|ממוצע|סך', a):
            kind = "יחידת סמך"                                  # two bodies in the 2019 file have no classification
        if not a or not kind or a.startswith('סה"כ') or a.startswith("ממוצע") or a.startswith("סך"):
            if a:
                notes.append((i + 1, a, kind))
            continue
        for j, (m, y, u) in cols.items():
            v = r[j] if j < len(r) else None
            if u in ("name", "text"):
                t = clean(v)
                if t and t != "0":
                    out.append(dict(a=a, k=kind, y=y, m=m, u=u, t=t, c=cell(i, j)))
                continue
            x, st = num(v)
            if st == "empty":
                continue
            out.append(dict(a=a, k=kind, y=y, m=m, u=u, v=x, s=st, c=cell(i, j)))
            if st == "text":
                notes.append((cell(i, j), m, clean(v)))
                out[-1]["t"] = clean(v)
    src = str(path.relative_to(RAW))
    for o in out:
        o.update(d=domain, fy=year, src=src, sh=name)
    blocks = sorted({(m, y) for m, y, _ in cols.values() if m in ("out_full", "t14", "g1")})
    print(domain, year, "authorities", len({o["a"] for o in out}), "values", len(out), blocks, "notes", len(notes), notes[:6])
    return out


def raw_local(year, name, cmap):
    """the 2018 and 2020 workbooks keep the reporting system's own columns, with counts"""
    rows = sheet(RAW / f"local-authorities/{year}.xlsx", name)
    out, seen = [], collections.defaultdict(list)
    for i, r in enumerate(rows[1:], 1):
        a, k = clean(r[3]) if len(r) > 3 else "", clean(r[4]) if len(r) > 4 else ""
        if not a or k not in ("עירייה", "מועצה מקומית", "מועצה אזורית"):
            if a:
                print("   skipped", i + 1, a, k)
            continue
        seen[a].append(i + 1)
        for j, m in cmap.items():
            v = r[j] if j < len(r) else None
            if re.fullmatch(r"g\dn", m):
                if clean(v):
                    out.append(dict(a=a, k=k, y=year, m=m[:-1], u="name", t=clean(v), c=cell(i, j)))
                continue
            x, st = num(v)
            if st != "empty":
                out.append(dict(a=a, k=k, y=year, m=m, u="value" if m.startswith("fee") else "count", v=x, s=st, c=cell(i, j)))
    for o in out:
        o.update(d="local", fy=year, src=f"local-authorities/{year}.xlsx", sh=name)
    print("local raw", year, len(seen), "more than one row:", {a: n for a, n in seen.items() if len(n) > 1})
    return out


def main():
    V = []
    gov = {2019: "נתונים מעובדים לגרפיקה", 2021: "אחוזים - רשויות פרטני", 2022: "נתונים לחלק הכללי", 2023: "נתונים גולמיים",
           2024: "2024", 2025: "נתונים גולמיים"}
    loc = {2020: "נתונים לגרפיקה - אחוזים בלבד", 2021: "נתונים גולמיים לאתר", 2022: "טבלת אחוזים ", 2023: "טבלת אחוזים ",
           2024: "טבלת אחוזים ", 2025: "טבלת אחוזים "}
    for y, s in gov.items():
        V += wide("gov", y, RAW / f"excel/{y}.xlsx", s)
    for y, s in loc.items():
        V += wide("local", y, RAW / f"local-authorities/{y}.xlsx", s)
    V += raw_local(2018, "נתוני מקור", {10: "out_full", 12: "out_partial", 14: "out_refused", 16: "out_fee", 18: "out_applicant",
                   20: "out_open", 22: "requests", 26: "t14", 28: "t30", 30: "t60", 32: "t120", 34: "t120p", 37: "fee_requests", 38: "fee_sum"})
    V += raw_local(2020, "נתונים גולמיים לשנת 2020", {8: "out_full", 9: "out_partial", 10: "out_refused", 11: "out_fee", 12: "out_applicant",
                   13: "out_open", 14: "requests", 18: "t14", 19: "t30", 20: "t60", 21: "t120", 22: "t120p", 24: "fee_requests", 25: "fee_sum",
                   26: "g1n", 27: "g1", 28: "g2n", 29: "g2", 30: "g3n", 31: "g3", 32: "g4n", 33: "g4", 34: "gx"})
    save(SILVER / "report_values.json", V)
    print(len(V), "values")


if __name__ == "__main__":
    main()
