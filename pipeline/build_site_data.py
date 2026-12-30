"""Gold -> what the site loads (public/data) and what a visitor may download (public/downloads).

Also writes the source registry (with sha256 of every raw file), the availability matrix and the quality findings.
"""
import collections
import csv
import datetime as dt
import hashlib
import json
import shutil

import pandas as pd

from common import GOLD, RAW, REF, ROOT, load, save

PUB, DL = ROOT / "public/data", ROOT / "public/downloads"
for d in (PUB, DL): d.mkdir(parents=True, exist_ok=True)
G = "https://www.gov.il/BlobFolder/reports"
PAGE = "https://www.gov.il/he/pages/"
UNIT, CBS = "היחידה הממשלתית לחופש המידע", "הלשכה המרכזית לסטטיסטיקה"

AR = dict(zip(range(2013, 2026), ("annual%20report%202013.pdf", "annual%20report%202014.pdf", "11093-e_HofeshMeida_Doch_book_final_Draft.pdf", "annual%20report%202016.pdf", "report2017.pdf",
          "annual%20report%202018%20foiu.pdf", "report_2019.pdf", "report_2020.pdf", "freedom_of_information_report_2021d.pdf", "freedom_of_information_accessiblegovernment.pdf",
          "freedom_of_information_goverment2023.pdf", "freedom_of_information_Annual_Report_Gov_2024_accessible.pdf", "freedom_of_information_annual_report_gov_2025.pdf")))
XL = {2019: "report_2019.xlsx", 2020: "reports_2020.xlsx", 2021: "freedom_of_information_reports_2021.xlsx", 2022: "freedom_of_information_data2022.xlsx", 2023: "freedom_of_information_data2023.xlsx",
      2024: "freedom_of_information_Annual_Report_Gov_2024_data.xlsx", 2025: "freedom_of_information_annual_report_gov_2025_data.xlsx"}
LX = {2018: "reports_2018.xlsx", 2020: "reports_2020.xlsx", 2021: "freedom_of_information_authorities_2021b.xlsx", 2022: "freedom_of_information_123data2022.xlsx",
      **{y: f"freedom_of_information_annual_report_local_authorities_{y}_data.xlsx" for y in (2023, 2024, 2025)}}
LP = {2018: "reports_2018.pdf", 2019: "reports_2019.pdf", 2020: "reports_2020.pdf", 2021: "freedom_of_information_freedom_1.pdf", 2022: "freedom_of_information_citys2022.pdf",
      **{y: f"freedom_of_information_annual_report_local_authorities_{y}.pdf" for y in (2023, 2024, 2025)}}
TX = {2016: "expense_report_2016.xlsx", 2017: "expense_report_2017.xlsx", 2018: "tracking_annual_report_2018.xlsx", 2019: "reports2019.xlsx", 2020: "reports2020.xlsx",
      2021: "freedom_of_information_freedom_of_information_reports%202021.xlsx", 2022: "freedom_of_information_freedom_of_information_15694reports2022.xlsx", 2023: "reports2023.xlsx",
      2024: "freedom_of_information_freedom_of_information_6reports_reports2024.xlsx", 2025: "freedom_of_information_6freedom_of_information_annual_reports_july2026.xlsx"}
CX = {"2024-Q4": "complaints_report_4_2024/he/reports_complaints_report_4_2024_complaints_report_4_2024_data.xlsx", "2025-Q1": "complaints_report_1_2025/he/reports_complaints_report_1_2025_complaints_report_1_2025_data.xlsx",
      "2025-Q2": "complaints_report_2_2025/he/reports_complaints_complaints_report_2_2025_data.xlsx", "2025-Q3": "complaints_report_3_2025/he/reports_complaints_complaints_report_3_2025_data.xlsx",
      "2025-Q4": "complaints_report_4_2025/he/reports_complaints_complaints_report_4_2025_data.xlsx", "2026-Q1": "complaints_report_1_2026/he/reports_complaints_complaints_report_1_2026_data.xlsx",
      "2026-Q2": "complaints_report_2_2026/he/reports_complaints_complaints_report_2_2026_data.pdf.xlsx"}
CK = {"complaints_2021_on": ("תלונות על אי יישום החוק, מ־2021", "b460e022-0f7c-48c6-ba64-ce16e1340056"), "complaints_2019_2021": ("תלונות על אי יישום החוק, 2019 עד 4/2021", "38fc6470-0440-47bb-9eb2-b32dd9c30aec"),
      "verdicts_2021": ("פסקי דין בעתירות חופש מידע, 2021", "6a469006-3844-476f-84e8-960a8fd9df22"), "municipal_authorities": ("רשימת הרשויות המקומיות", "c4916937-f5d3-4295-a22e-88a1af5cde6a")}


def registry():
    out = []

    def add(path, title, typ, pub, year, url, page, used, note=""):
        f = RAW / path
        b = f.read_bytes()
        out.append(dict(source_id=path.replace("/", "-").rsplit(".", 1)[0] + ("-pdf" if path.startswith("local-") and f.suffix == ".pdf" else ""), file=path, title=title, source_type=typ, publisher=pub, reporting_year=year, download_url=url, source_url=page,
                        downloaded_at=dt.date.fromtimestamp(f.stat().st_mtime).isoformat(), file_format=f.suffix[1:], size=len(b), sha256=hashlib.sha256(b).hexdigest(), status=used, note=note))
    for y, n in AR.items():
        add(f"annual-reports/{y}.pdf", f"דוח שנתי על יישום חוק חופש המידע בממשלה, {y}", "דוח שנתי", UNIT, y, f"{G}/annual_reports/he/{n}", PAGE + "annual_reports", "נקראו הסיכומים הארציים" if y < 2019 else "לאימות", "")
    for y, n in XL.items():
        if y == 2020: add("excel/2020.xlsx", "קובץ שמקושר כנתוני הממשלה לשנת 2020", "נתוני דוח", UNIT, y, f"{G}/annual_reports/he/{n}", PAGE + "annual_reports", "לא בשימוש", "הקובץ שבכתובת הזו מכיל את נתוני הרשויות המקומיות. נתוני הממשלה ל־2020 נלקחו מקובץ 2021.")
        else: add(f"excel/{y}.xlsx", f"נתוני הדוח השנתי, גופי ממשלה, {y}", "נתוני דוח", UNIT, y, f"{G}/annual_reports/he/{n}", PAGE + "annual_reports", "בשימוש")
    for y, n in LX.items(): add(f"local-authorities/{y}.xlsx", f"נתוני הדוח השנתי, רשויות מקומיות, {y}", "נתוני דוח", UNIT, y, f"{G}/annual_reports_local_authorities/he/{n}", PAGE + "annual_reports_local_authorities", "בשימוש")
    for y, n in LP.items(): add(f"local-authorities/{y}.pdf", f"דוח שנתי, רשויות מקומיות, {y}", "דוח שנתי", UNIT, y, f"{G}/annual_reports_local_authorities/he/{n}", PAGE + "annual_reports_local_authorities", "לאימות", "הקובץ סרוק, ללא טקסט" if y == 2018 else "")
    for y, n in {2021: "freedom_of_information_reports_2021B.xlsx", 2022: "freedom_of_information_at123.xlsx", 2024: "freedom_of_information_foi_petitions_2024.xlsx", 2025: "freedom_of_information_foi_petitions_2025.xlsx"}.items():
        add(f"petitions/{y}.xlsx", f"עתירות חופש מידע שהוגשו ב־{y}", "נתוני עתירות", UNIT, y, f"{G}/annual_reports/he/{n}", PAGE + "annual_reports", "בשימוש, ללא שמות פרטיים")
    for y, n in {2021: "freedom_of_information_reports_2021A.xlsx", 2025: "freedom_of_information_foi_verdicts_2025.xlsx"}.items():
        add(f"verdicts/{y}.xlsx", f"פסקי דין בעתירות חופש מידע, {y}", "נתוני פסקי דין", UNIT, y, f"{G}/annual_reports/he/{n}", PAGE + "annual_reports", "בשימוש, ללא שמות פרטיים")
    for y, n in TX.items(): add(f"enforcement/tracking-{y}.xlsx", f"מעקב אחר פרסום הדוחות השנתיים של הרשויות, {y}", "אכיפה", UNIT, y, f"{G}/annual_reports_tracking/he/{n}", PAGE + "annual_reports_tracking", "בשימוש")
    add("enforcement/violations.xlsx", "רשויות שהוכרזו כמפרות חוק או הנחיה", "אכיפה", UNIT, "2021–2026", "https://www.gov.il/BlobFolder/generalpage/violate_authorities/he/freedom_of_information_violating_authorities_051026.xlsx", "https://www.gov.il/he/departments/topics/enforcement_freedom_of_information", "בשימוש, ללא שמות המתלוננים", "עדכון 5.10.2026")
    add("enforcement/contracts.xlsx", "מעקב אחר פרסום דוחות ההתקשרויות", "אכיפה", UNIT, "2025–2026", f"{G}/financial-commitments/he/reports_financial-commitments-221126.xlsx", PAGE + "financial-commitments", "בשימוש", "נכון ל־22.11.2026")
    for q, n in CX.items(): add(f"complaints/{q}.xlsx", f"דוח תלונות רבעוני, {q[-1]}/{q[:4]}", "תלונות", UNIT, q, f"{G}/{n}", PAGE + f"complaints_report_{q[-1]}_{q[:4]}", "להשוואה", "התלונות נלקחו ממאגר data.gov.il, שכולל גם את התקופה הזו")
    for k, (t, rid) in CK.items():
        add(f"datagov/{k}.json", t, "מאגר פתוח", "משרד הפנים" if k == "municipal_authorities" else UNIT, None, f"https://data.gov.il/api/3/action/datastore_search?resource_id={rid}", "https://data.gov.il/dataset/ofreedom-of-information-report" if k != "municipal_authorities" else "https://data.gov.il/", "להשוואה" if k == "verdicts_2021" else "בשימוש")
    add("collectors/govil_collectors.json", "מאגר התשובות, מאגר פסקי הדין ורשימת הממונים באתר gov.il", "מאגר תשובות", UNIT, "2000–2026", "", "https://www.gov.il/he/Departments/DynamicCollectors/repository-of-answers", "בשימוש, ללא שמות הממונים", "נאסף מהתצוגה הציבורית של שלושת המאגרים. מאגר התשובות עודכן ב־30.12.2026")
    add("cbs/p_libud_24.xlsx", "הרשויות המקומיות בישראל, 2024", "נתוני רקע", CBS, 2024, "https://www.cbs.gov.il/he/publications/doclib/2019/hamakomiot1999_2017/p_libud_24.xlsx", "https://www.cbs.gov.il/", "בשימוש", "אוכלוסייה 2024; אשכול חברתי־כלכלי לפי מדד 2021")
    add("cbs/bycode2024.xlsx", "קובץ היישובים, 2024", "נתוני רקע", CBS, 2024, "https://www.cbs.gov.il/he/publications/doclib/2019/ishuvim/bycode2024.xlsx", "https://www.cbs.gov.il/", "בשימוש", "מחוז של כל רשות, שמות באנגלית ונקודות מיקום")
    add("govmap/authorities.json", "גבולות שיפוט של הרשויות המקומיות", "נתוני רקע", "המרכז למיפוי ישראל, דרך GovMap", None, "", "https://www.govmap.gov.il/", "בשימוש", "הגבולות פושטו לתצוגה בלבד")
    add("cbs/statisticalareas_2020_demography.gdb.zip", "שכבת אזורים סטטיסטיים, 2020", "נתוני רקע", CBS, 2020, "https://www.cbs.gov.il/he/Documents/statisticalareas_2020_demography.gdb.zip", "https://www.cbs.gov.il/he/Pages/geo-layers.aspx", "בשימוש", "השטח של חמש הערים והמועצות הגדולות ביהודה ושומרון, כי גבולות השיפוט שם אינם בקובץ של GovMap")
    add("naturalearth/ne_10m_admin_0_map_units.zip", "קווי מתאר גאוגרפיים", "נתוני רקע", "Natural Earth, נחלת הכלל", None, "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_0_map_units.zip", "https://www.naturalearthdata.com/", "בשימוש", "רקע בלבד: קו המתאר של יהודה ושומרון, להמחשה")
    return out


def facts(C):
    sup = {(s["id"], s["y"]): s for s in load(REF / "national_history.json")["supplement"]}
    for f in C["facts"]:
        s = sup.get((f["id"], f["y"]))
        if s and "r" not in f:
            f["r"], f["sup"] = s["r"], dict(doc=s["doc"], page=s["page"], why=s["why"])
            f["s"] = {**{k: v for k, v in f.get("s", {}).items() if k != "r"}, "o": "n", "t": "n"}
    return C["facts"]


def agg(F, sec, B):
    """official style totals: a plain sum over the authorities that reported"""
    out = []
    for y in sorted({f["y"] for f in F}):
        L = [f for f in F if f["y"] == y and B[f["id"]]["sector"] == sec]
        if not L: continue
        vec = lambda k, n: [sum((f[k][i] or 0) for f in L if f.get(k)) for i in range(n)] if any(f.get(k) for f in L) else None
        s = lambda k: sum(f[k] for f in L if f.get(k) is not None) if any(f.get(k) is not None for f in L) else None
        x = dict(y=y, n=len(L), rep=sum(1 for f in L if f.get("r") is not None), r=s("r"), o=vec("o", 6), t=vec("t", 5))
        if not x["t"]:      # only shares were published: weighted by the requests of each authority, and labelled as an estimate
            w = [(f["r"], f["ts"]) for f in L if f.get("ts") and f.get("r")]
            if w: x["te"] = [round(sum(r * (t[i] or 0) for r, t in w) / sum(r for r, _ in w), 4) for i in range(5)]
        for k in ("fr", "fs", "ch", "cj", "cu", "cn", "vi", "pe", "ve", "vf", "va", "xa", "xf"): x[k] = s(k)
        g = collections.Counter()
        for f in L:
            for c, n, _ in f.get("g", []):
                if n: g[c] += n
            if f.get("gx") and f["gx"][0]: g["other"] += f["gx"][0]
        if g: x["g"] = g.most_common()
        out.append({k: v for k, v in x.items() if v is not None})
    return out


def availability(F, B):
    M = [("בקשות", "r"), ("תוצאות הטיפול", "o"), ("זמני מענה", "t"), ("עילות דחייה", "g"), ("סכום האגרות", "fs"), ("תלונות ביחידה", "ch"), ("הכרזות על הפרה", "vi"), ("עתירות", "pe"), ("פסקי דין", "ve"), ("הוצאות משפט", "xa"), ("דוחות התקשרויות", "cq"), ("פרסום הדוח השנתי", "ar")]
    out = []
    for sec in ("gov", "local"):
        for name, k in M:
            row = {}
            for y in range(2017, 2026):
                L = [f for f in F if f["y"] == y and B[f["id"]]["sector"] == sec]
                n = sum(1 for f in L if f.get(k) is not None or (k in "ot" and f.get(k + "s") is not None))
                only = sum(1 for f in L if k in "ot" and f.get(k) is None and f.get(k + "s") is not None)
                if L and n: row[y] = [n, len(L), "s" if only > n / 2 or (k == "o" and sum(1 for f in L if f.get("dv")) > n / 2) else "c"]
            out.append(dict(sector=sec, name=name, years=row))
    return out


def downloads(C, F, B, reg, J):
    metrics = [("requests", "r"), ("fee_requests", "fr"), ("fees_ils", "fs"), ("employees", "emp"), ("complaints_handled", "ch"), ("complaints_justified", "cj"), ("complaints_unjustified", "cu"), ("complaints_pending", "cp"),
               ("violation_declarations", "vi"), ("petitions", "pe"), ("verdicts", "ve"), ("verdicts_for_authority", "vf"), ("verdicts_against_authority", "va"), ("costs_against_ils", "xa"), ("costs_for_ils", "xf")]
    O, T = ("given_full", "given_partial", "refused", "stopped_fee", "stopped_applicant", "open"), ("days_0_14", "days_15_30", "days_31_60", "days_61_120", "days_over_120")
    wide = []
    for f in F:
        b = B[f["id"]]
        src = C["sources"][f["p"][0]]
        x = dict(authority_id=f["id"], authority=b["name"], sector=b["sector"], group=b["group"], district=b.get("district"), population_2024=b.get("pop"), socioeconomic_cluster=b.get("cluster"), year=f["y"])
        for n, k in metrics: x[n] = f.get(k)
        for i, n in enumerate(O): x[n] = (f.get("o") or [None] * 6)[i]
        for i, n in enumerate(T): x[n] = (f.get("t") or [None] * 5)[i]
        for i, n in enumerate(T): x["share_" + n] = (f.get("ts") or [None] * 5)[i]
        x.update(outcomes_derived_from_percent=bool(f.get("dv")), not_reported=";".join(k for k, v in f.get("s", {}).items() if v == "n"), not_relevant=";".join(k for k, v in f.get("s", {}).items() if v == "x"),
                 source_file=f["sup"]["doc"] if f.get("sup") else src[0], source_sheet="עמוד %d" % f["sup"]["page"] if f.get("sup") else src[1].strip(), source_row=None if f.get("sup") else f["p"][1])
        wide.append(x)
    out = {}

    def put(name, rows, title):
        df = pd.DataFrame(rows).convert_dtypes()
        df.to_csv(DL / f"{name}.csv", index=False, encoding="utf-8-sig", quoting=csv.QUOTE_MINIMAL)
        d2 = df.copy()
        for c in d2.columns:
            if d2[c].dtype == object: d2[c] = d2[c].astype("string")
        d2.to_parquet(DL / f"{name}.parquet", index=False)
        out[name] = dict(title=title, rows=len(df), cols=list(map(str, df.columns)), csv=(DL / f"{name}.csv").stat().st_size, parquet=(DL / f"{name}.parquet").stat().st_size)
    nm = lambda b: b[1] if b else None
    ident = lambda b: b[0] if b else None
    put("authority_year", wide, "נתוני כל רשות בכל שנה")
    put("authorities", [{k: (";".join(v) if isinstance(v, list) else v) for k, v in b.items() if k not in ("n", "say")} for b in C["bodies"]], "רשימת הרשויות")
    put("refusal_grounds", [dict(authority_id=f["id"], authority=B[f["id"]]["name"], year=f["y"], section=c, count=n, share=s) for f in F for c, n, s in f.get("g", [])], "עילות הדחייה המובילות בכל רשות")
    put("complaints", [dict(number=c["n"], authority_id=ident(c["b"]), authority=nm(c["b"]), received=c["d"], closed=c["e"], decision={"j": "מוצדק", "u": "בלתי מוצדק", "p": "מוצדק חלקית", "x": "הופסק"}.get(c["r"]), subject=c["t"], complainant_type=c.get("w")) for c in J["complaints"]], "תלונות ליחידה, ללא פרטי המתלוננים")
    put("petitions", [dict(year=p["y"], case=p.get("n"), filed=p["d"], district=p["c"], petitioner_type=p["w"], organisation=p.get("o"), respondents=" | ".join(b[1] for b in p["b"]), respondent_ids=" | ".join(b[0] or "" for b in p["b"]), respondent_type=p["k"], ground=p["g"], information=p["i"], source_row=p["row"]) for p in J["petitions"]], "עתירות חופש מידע, ללא שמות פרטיים")
    put("verdicts", [dict(year=p["y"], case=p.get("n"), decided=p["d"], district=p["c"], organisation=p.get("o"), respondents=" | ".join(b[1] for b in p["b"]), respondent_type=p["k"], result={"a": "התקבל", "d": "נדחה", "p": "התקבל חלקית"}.get(p["r"]), costs_to_petitioner=p.get("xa"), costs_to_respondent=p.get("xf"), detail=p["i"], source_row=p["row"]) for p in J["verdicts"]], "פסקי דין, ללא שמות פרטיים")
    put("violations", [dict(authority_id=ident(v["b"]), authority=nm(v["b"]), complaint_date=v["d"], ground=v["g"], subject=v["i"], instruction_date=v["ins"], year=v["y"], fixed=v["fix"], declared=v["dec"]) for v in J["enforcement"]["violations"]], "הכרזות על הפרת חוק או הנחיה")
    put("sources", [{k: (str(v) if k == "reporting_year" and v is not None else v) for k, v in r.items()} for r in reg], "מרשם המקורות")
    put("metrics", load(REF / "metrics.json"), "קטלוג המדדים")
    return out


def quality(C, F, B, J, reg):
    """what we know to be wrong, missing or odd, found by the checks and by reading the files"""
    A = J["answers"]
    q = []
    M = collections.Counter(f["s"] for f in load(GOLD / "moj.json")["files"])
    add = lambda sev, area, what, effect, how: q.append(dict(sev=sev, area=area, what=what, effect=effect, how=how))
    add("info", "מאגר התשובות", f"החיפוש בתוך התשובות כולל רק את משרד המשפטים: {M['t']:,} קבצים שנקראו מתוך {sum(M.values()):,}.", f"{M['s']:,} קבצים סרוקים, {M['o']:,} קבצים שאינם PDF, {M['p']:,} צרופות שהן בעיקר רשימות של שמות ו־{M['x']:,} קבצים שהקישור אליהם שבור אינם כלולים בחיפוש הזה.", "המספרים מוצגים ליד תיבת החיפוש. סעיפי החוק זוהו אוטומטית, ואזכור של סעיף אינו תמיד דחייה.")
    none = [f for f in F if f["y"] == 2025 and B[f["id"]]["sector"] == "local" and f.get("s", {}).get("r")]
    add("high", "דיווח", f"{len(none)} רשויות מקומיות לא דיווחו על מספר הבקשות ב־2025.", "הסכום הארצי של הרשויות המקומיות נמוך מהמציאות.", "הרשויות מוצגות כ״לא דווח״ ולא כאפס.")
    add("high", "דיווח", "משרד התחבורה דיווח ב־2025 על 2,422 בקשות, ללא פילוח של התוצאות וזמני המענה.", "הבקשות נספרות בסך הכול (16,896) אך לא בשיעורים, שמחושבים על 14,474 בקשות.", "כך נעשה גם בדוח הרשמי.")
    odd = [f for f in F if f.get("fr") is not None and f.get("fs") is not None and ((f.get("r") is not None and f["fr"] > f["r"]) or (f["fr"] and f["fs"] / f["fr"] < 5))]
    big = max(odd, key=lambda f: f["fr"])
    add("mid", "אגרות", f"ב־{len(odd)} דיווחים מספר הבקשות שנגבתה בהן אגרה אינו סביר. לדוגמה: {B[big['id']]['name']}, {big['y']}: {big['fr']:,} בקשות עם אגרה, {big['fs']:,.0f} ₪, מתוך {big['r']:,} בקשות שהוגשו.", "ייתכן שהמספרים הוחלפו זה בזה, או שנרשם התעריף (20 ₪) במקום הסכום.", "המספרים מוצגים כפי שדווחו. הם לא נכללים בשיעור ובממוצע של האגרות באזור המחקר.")
    add("info", "נושאים", "באלפי תשובות ישנות במאגר מופיעים אותם ארבעה נושאים: חוק ומשפט, ממשל ודמוקרטיה, בריאות ודו״ח התקשרויות.", "הנושאים האלה אינם מתארים את תוכן התשובה.", "התשובות נשארו בחיפוש. הן לא נכללות בניתוח הנושאים באזור המחקר.")
    add("mid", "כיסוי", "אין קובץ עתירות לשנת 2023.", "רשימת העתירות כוללת רק את השנים 2021, 2022, 2024 ו־2025.", "השנה החסרה מסומנת בתרשים. בדוח 2024 מצוין שב־2023 הוגשו 435 עתירות.")
    add("mid", "כיסוי", "הקובץ שמקושר כנתוני הממשלה ל־2020 מכיל את נתוני הרשויות המקומיות.", "לגופי ממשלה ב־2020 יש רק מה שהופיע בדוחות הבאים: סך הבקשות ואחוזים.", "הכמויות חושבו מהאחוזים ומסומנות כמחושבות.")
    n = sum(1 for f in F if f.get("dv"))
    add("mid", "חישוב", f"ב־{n:,} צירופי רשות ושנה (בעיקר 2017–2020) פורסמו אחוזים בלי כמויות.", "הכמויות המוצגות הן אחוז כפול מספר הבקשות, מעוגל לשלם. ייתכן הפרש של בקשה אחת.", "מסומן ״מחושב מאחוזים״.")
    add("mid", "חישוב", "בשנים 2017–2020 פורסמו זמני המענה של גופי הממשלה כאחוזים, בלי מספר הבקשות שנענו.", "הנתון הארצי לשנים האלה הוא אומדן, משוקלל לפי מספר הבקשות.", "מסומן ״אומדן״ ומוצג במילוי בהיר.")
    add("mid", "עילות", "הקבצים כוללים לכל רשות רק את ארבע העילות המובילות, והשאר מסוכם כ״אחר״.", "עילה נדירה ברשות מסוימת אינה נספרת בשמה, וכך גם בדוח הרשמי.", "מוצג ״לפי ארבע העילות המובילות בכל רשות״. שני הניסוחים של סעיף 8(3) אוחדו, ולכן הוא מופיע כאן ראשון (1,284) ובדוח הרשמי שני (1,008).")
    add("mid", "סתירה", f"ב־{len(C['conflicts'])} מקרים מספר הבקשות של רשות מקומית שונה בין הקבצים. ארבע מועצות אזוריות קיבלו בקובץ 2020 ערכים של השורה הסמוכה.", "בלי בדיקה היו מוצגים ערכים של רשות אחרת.", "נבחר הקובץ של אותה שנה. כל הערכים מוצגים בטבלת הסתירות.")
    add("low", "סתירה", "בדוח 2023 נכתב בהערה שמשרד העבודה דיווח על 316 בקשות אחרי הירידה לדפוס. הקובץ לא עודכן.", "סך 2023 הוא 13,414 ולא 13,098.", "הערך נוסף מההערה, עם הפניה לעמוד.")
    add("low", "סתירה", "סך הבקשות לשנים 2013–2018 תוקן בדוחות מאוחרים יותר.", "לאותה שנה יש יותר ממספר רשמי אחד.", "בסדרה מוצג הערך המאוחר, וכל הערכים מופיעים בטבלה.")
    d25 = next((f for f in F if f["id"] == "dimona" and f["y"] == 2025), None)
    if d25: add("low", "דיווח", f"עיריית דימונה דיווחה ב־2025 על {d25['r']} בקשות ללא פילוח.", "סך הרשויות המקומיות הוא 11,154. בדוח הרשמי מופיע 11,111, שאינו כולל את דימונה.", "הבקשות נספרות, ומצוין שאין פילוח.")
    odd = [f"{B[f['id']]['short'] if 'short' in B[f['id']] else B[f['id']]['name']} ({f['y']})" for f in F if f.get("t") and f["t"][1] == 0 and sum(x or 0 for x in f["t"]) >= 150]
    if odd: add("low", "חריג", "רשויות גדולות שדיווחו אפס בקשות שנענו בין 15 ל־30 יום: " + ", ".join(odd) + ".", "ייתכן שקבוצות הזמן הוזנו באופן חריג.", "הערך מוצג כפי שדווח.")
    over = [f"{B[f['id']].get('short') or B[f['id']]['name']} ({f['y']}: {sum(x or 0 for x in f['t'])} מתוך {f['r']})" for f in F if f.get("t") and f.get("r") and sum(x or 0 for x in f["t"]) > f["r"]]
    if over: add("low", "חריג", "רשויות שדיווחו על יותר תשובות מבקשות: " + ", ".join(over) + ".", "ייתכן שנספרו תשובות לבקשות מהשנה הקודמת.", "הערכים מוצגים כפי שדווחו.")
    miss = sum(1 for p in J["petitions"] if p["g"] == "לא צוין")
    add("mid", "עתירות", f"ב־{miss:,} עתירות (בעיקר 2021–2022) לא צוינה עילת העתירה.", "פילוח העילות מתבסס על 2024–2025.", "מוצג מספר העתירות שבהן יש עילה.")
    other = sum(1 for p in J["petitions"] if not any(b[0] for b in p["b"]))
    add("low", "זיהוי רשות", f"{other} עתירות הוגשו נגד גופים שאינם בדוחות השנתיים (תאגידים, קופות חולים, אוניברסיטאות ועוד).", "אין להם עמוד רשות באתר.", "הם מופיעים בשמם כפי שנכתב במקור, ולא שויכו לגוף דומה.")
    add("low", "תלונות", "בשלוש רשומות בקובץ התלונות של data.gov.il השדות זזו בגלל מירכאות שבורות.", "תאריך הסגירה וההחלטה שלהן אינם ודאיים.", "ההחלטה נשמרה רק כשהיא קריאה.")
    add("low", "מאגר התשובות", f"{'פריט אחד' if A['bad_date']==1 else str(A['bad_date'])+' פריטים'} במאגר התשובות {'נושא' if A['bad_date']==1 else 'נושאים'} תאריך בלתי אפשרי (למשל 2027), ו־{sum(1 for d in A['docs'] if not d['d'])} בלי תאריך תקין.", "הם נכללים בחיפוש אך לא בספירה לפי שנה.", "התאריך הושמט.")
    add("info", "פרטיות", "שמות של עותרים פרטיים, מתלוננים וממונים לא פורסמו כאן. מספר ההליך הושמט כשהעותר הוא אדם פרטי.", "אי אפשר לחפש לפי שם של אדם.", "הנתונים המקוריים נמצאים באתר gov.il.")
    add("info", "מפה", "ביהודה ושומרון לא מפורסמים גבולות שיפוט בקובץ של GovMap.", "חמש רשויות שם מצוירות לפי שכבת הלמ״ס, והשאר כנקודה. שש המועצות האזוריות מוצגות כנקודה גדולה, וכל יישוב שלהן כנקודה קטנה.", "כל הרשויות מופיעות על המפה ובטבלה. קו המתאר הוא רקע בלבד.")
    add("mid", "מחוז", "ברשימת הרשויות של data.gov.il עכו וצור הדסה רשומות באזור יהודה והשומרון, ועמנואל במחוז הצפון.", "סיכום לפי מחוז היה כולל את 366 הבקשות של עכו (2019–2025) במחוז הלא נכון.", "המחוז של כל הרשויות נלקח מקובץ היישובים של הלמ״ס: עכו בצפון, צור הדסה בירושלים ועמנואל ביהודה ושומרון.")
    return q


if __name__ == "__main__":
    C = load(GOLD / "core.json")
    C["conflicts"] = load(GOLD / "conflicts.json")
    kinds = {"min": "משרד ממשלתי", "unit": "יחידת סמך", "sec": "גוף ביטחוני", "jus": "מערכת המשפט", "hosp": "בית חולים כללי", "psy": "בית חולים פסיכיאטרי", "ger": "בית חולים גריאטרי"}
    for b in C["bodies"]: b["group"] = kinds.get(b["group"], b["group"])
    B = {b["id"]: b for b in C["bodies"]}
    F = facts(C)
    J = {k: load(GOLD / f"{k}.json") for k in ("complaints", "petitions", "verdicts", "verdict_library", "enforcement", "answers", "coverage")}
    reg = registry()
    H = load(REF / "national_history.json")
    national = dict(gov=agg(F, "gov", B), local=agg(F, "local", B), history=H)
    up = {(a, y): collections.Counter() for a, y, _, _ in J["answers"]["per"]}
    for a, y, k, n in J["answers"]["per"]: up[(a, y)][k] += n
    for k, v in load(REF / "everyday_names.json").items():
        if k != "_": B[k]["say"] = v
    save(PUB / "core.json", dict(bodies=C["bodies"], facts=F, sources=C["sources"], layouts=C["layouts"], conflicts=C["conflicts"], national=national, grounds=load(REF / "grounds.json"), metrics=load(REF / "metrics.json"),
                                 answersPer=[[a, y, dict(c)] for (a, y), c in sorted(up.items())], coverage=J["coverage"]))
    save(PUB / "cases.json", dict(petitions=J["petitions"], verdicts=J["verdicts"], library=J["verdict_library"]))
    save(PUB / "complaints.json", dict(rows=J["complaints"], enforcement=J["enforcement"]))
    A = J["answers"]
    for d in A["docs"]:  # "_none" is the source's own mark for "no topic"
        t = [x for x in d.get("p", []) if x in A["topics"]]
        if t: d["p"] = t
        else: d.pop("p", None)
    save(PUB / "answers.json", dict(docs=A["docs"], offices=A["offices"], topics=A["topics"]))
    for n in ("answers_text.json", "moj.json", "moj_text.json"): shutil.copy(GOLD / n, PUB / n)
    shutil.copy(GOLD / "geo.json", PUB / "geo.json")
    files = downloads(C, F, B, reg, J)
    save(PUB / "catalog.json", dict(sources=reg, availability=availability(F, B), quality=quality(C, F, B, J, reg), files=files))
    h = hashlib.sha256(b"".join((PUB / n).read_bytes() for n in ("core.json", "cases.json", "complaints.json", "answers.json", "answers_text.json", "moj.json", "moj_text.json", "geo.json", "catalog.json"))).hexdigest()[:10]
    save(PUB / "version.json", dict(v=h, built=dt.date.today().isoformat(), counts=dict(bodies=len(C["bodies"]), facts=len(F), petitions=len(J["petitions"]), verdicts=len(J["verdicts"]), library=len(J["verdict_library"]),
                                                                                         complaints=len(J["complaints"]), violations=len(J["enforcement"]["violations"]), answers=len(A["docs"]), sources=len(reg))))
    save(ROOT / "data/manifest.json", reg, indent=1)
    print({p.name: p.stat().st_size for p in sorted(PUB.iterdir())}); print({p.name: p.stat().st_size for p in sorted(DL.iterdir())})
    for n in national["gov"]: print("gov", {k: v for k, v in n.items() if k != "g"})
    for n in national["local"]: print("local", {k: v for k, v in n.items() if k != "g"})
    print(json.dumps(national["gov"][-1]["g"], ensure_ascii=False)); print(J["coverage"])
    for x in quality(C, F, B, J, reg): print("-", x["sev"], x["what"])
