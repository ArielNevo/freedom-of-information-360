"""Office edition only: put the source files, the data layers and the documents inside the site, so nothing has to be opened outside it.
Usage: python pipeline/build_library.py <app folder>. It writes <app folder>/library. The public site never holds this folder: the source files have names of private people."""
import datetime
import json
import re
import shutil
import sys
from pathlib import Path

import openpyxl
import pymupdf

from common import ROOT, load

LAYERS = {  # what each file of the middle layers is
    "silver/report_values.json": "כל ערך שנקרא מקובצי Excel השנתיים, עם הגיליון והתא שממנו נלקח", "gold/core.json": "הרשויות והנתונים השנתיים אחרי איחוד השמות", "gold/answers.json": "רשימת התשובות שפורסמו",
    "gold/answers_text.json": "תקצירי התשובות, כפי שפורסמו", "gold/moj.json": "הקבצים שצורפו לתשובות משרד המשפטים, ומה נקרא מהם", "gold/moj_text.json": "הטקסט של התשובות, אחרי הסרה אוטומטית של שמות ופרטי קשר", "gold/complaints.json": "התלונות, אחרי הסרת פרטים מזהים", "gold/enforcement.json": "הכרזות על הפרה ודוחות התקשרויות", "gold/petitions.json": "העתירות, אחרי הסרת פרטים מזהים",
    "gold/verdicts.json": "טבלת פסקי הדין", "gold/verdict_library.json": "ספריית פסקי הדין המנותחים", "gold/conflicts.json": "ערכים שסותרים זה את זה בין דוחות, ומה נבחר", "gold/coverage.json": "נתוני האוכלוסייה שחוברו לרשויות", "gold/geo.json": "גבולות הרשויות והמחוזות"}


def plain(v):
    if isinstance(v, (datetime.datetime, datetime.date)): return v.isoformat()[:10]
    if isinstance(v, float): return int(v) if v.is_integer() else round(v, 6)
    return v if v is None or isinstance(v, (int, str)) else str(v)


def grid(w):
    """The rows of a sheet up to its last value. Some sheets are formatted down to row 1,048,576, so reading stops after 300 empty rows."""
    w.reset_dimensions(); rows, gap = [], 0
    for r in w.iter_rows(values_only=True):
        r = [plain(c) for c in r]
        while r and r[-1] in (None, ""): r.pop()
        gap = 0 if r else gap + 1; rows.append(r)
        if gap > 300: break
    while rows and not rows[-1]: rows.pop()
    return rows


def write(p, x): p.parent.mkdir(parents=True, exist_ok=True); p.write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), "utf-8")


def main():
    out = Path(sys.argv[1]) / "library"
    if not (Path(sys.argv[1]) / "index.html").exists(): sys.exit("התיקייה אינה תיקיית אתר בנוי")
    shutil.rmtree(out, ignore_errors=True)
    raw, used = ROOT / "data/raw", {}
    for x in load(ROOT / "data/silver/report_values.json"):
        m = re.fullmatch(r"([A-Z]+)(\d+)", x["c"] or "")
        if m: used.setdefault((x["src"], x["sh"]), set()).add(x["c"])
    sources, pages = [], {}
    for s in load(ROOT / "data/manifest.json"):
        f, e = raw / s["file"], {"file": s["file"]}
        if not f.exists(): sys.exit(f"חסר קובץ מקור: {s['file']}")
        (out / "sources" / s["file"]).parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(f, out / "sources" / s["file"])
        sheets = None
        if f.suffix == ".pdf":
            with pymupdf.open(f) as d: t = [" ".join(p.get_text().split()) for p in d]
            e["pages"] = len(t)
            if sum(map(len, t)) > 1000: pages[s["file"]] = t
            else: e["scan"] = 1
        elif f.suffix == ".xlsx":
            wb = openpyxl.load_workbook(f, data_only=True, read_only=True)
            sheets = [{"n": w.title, "rows": grid(w), "used": sorted(used.get((s["file"], w.title), ()))} for w in wb.worksheets]
        elif f.suffix == ".json" and isinstance(load(f), dict) and "records" in load(f):
            r = load(f)["records"]; k = list(r[0]) if r else []
            sheets = [{"n": "רשומות", "rows": [k] + [[plain(x.get(c)) for c in k] for x in r], "used": []}]
        if sheets is not None:
            sheets = [x for x in sheets if x["rows"]]; e["table"], e["rows"] = 1, sum(len(x["rows"]) for x in sheets)
            write(out / "tables" / f"{s['file']}.json", sheets)
        sources.append(e)
    layers = []
    for n, t in LAYERS.items():
        (out / "layers" / n).parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(ROOT / "data" / n, out / "layers" / n)
        layers.append({"file": n, "title": t, "size": (ROOT / "data" / n).stat().st_size})
    missing = {str(p.relative_to(ROOT / "data")).replace("\\", "/") for d in ("silver", "gold") for p in (ROOT / "data" / d).glob("*.json")} - set(LAYERS)
    if missing: sys.exit(f"שכבה בלי תיאור: {missing}")
    docs = []
    for p in sorted((ROOT / "docs").glob("*.md")):
        t = p.read_text("utf-8"); docs.append({"file": p.name, "title": next((x[2:].strip() for x in t.splitlines() if x.startswith("# ")), p.stem)})
        (out / "docs").mkdir(exist_ok=True); shutil.copyfile(p, out / "docs" / p.name)
    write(out / "pages.json", pages)
    write(out / "library.json", {"sources": sources, "layers": layers, "docs": docs})
    print(f"ספרייה: {len(sources)} קובצי מקור, {sum('table' in x for x in sources)} טבלאות, {sum(map(len, pages.values()))} עמודי דוחות לחיפוש, {len(layers)} שכבות, {len(docs)} מסמכים")


if __name__ == "__main__": main()
