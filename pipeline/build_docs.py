"""Write the reference documents in docs/ from the published data, so the numbers in them cannot drift from the site."""
import json
import sys
from pathlib import Path

from common import ROOT, load

D, PUB = ROOT / "docs", ROOT / "public/data"
NOTE = "<!-- נוצר אוטומטית על ידי pipeline/build_docs.py. לא לערוך ידנית. -->\n\n"
SEC = {"gov": "גופי ממשלה", "local": "רשויות מקומיות"}


def cell(x): return "" if x is None else str(x).replace("|", "\\|").replace("\n", " ")
def table(head, rows): return "\n".join(["| " + " | ".join(head) + " |", "|" + "---|" * len(head)] + ["| " + " | ".join(cell(c) for c in r) + " |" for r in rows]) + "\n"


def main():
    core, cat, ver, fields = load(PUB / "core.json"), load(PUB / "catalog.json"), load(PUB / "version.json"), load(ROOT / "data/reference/fields.json")
    out = {}
    S = cat["sources"]
    out["DATA_SOURCES.md"] = f"# מרשם המקורות\n\n{len(S)} קבצים. הרשימה המלאה, עם טביעת אצבע (SHA-256) לכל קובץ, נמצאת ב־`data/manifest.json`.\n\nכדי להוריד את הקבצים שוב ולבדוק אם השתנו: `python pipeline/fetch.py --check`.\n\n" + table(
        ["קובץ", "מה יש בו", "מי פרסם", "שנה", "שימוש", "קישור", "SHA-256 (התחלה)"], [[f"`{s['file']}`", s["title"], s["publisher"], s["reporting_year"], s["status"] + (f". {s['note']}" if s["note"] else ""), f"[קובץ]({s['download_url'].replace(' ', '%20')}) · [דף]({s['source_url']})" if s["download_url"] else f"[דף]({s['source_url']})", f"`{s['sha256'][:12]}`"] for s in S])
    out["DATA_DICTIONARY.md"] = "# מילון הנתונים\n\nהשדות בקבצים שבתיקייה `public/downloads`. כל טבלה קיימת כ־CSV וכ־Parquet. תא ריק פירושו שאין נתון, והוא אינו אפס.\n\n" + "\n".join(f"## {k}\n\n{f['title']}. {f['rows']:,} שורות.\n\n" + table(["שדה", "משמעות"], [[f"`{c}`", fields[c]] for c in f["cols"]]) for k, f in cat["files"].items())
    out["METRIC_CATALOG.md"] = "# קטלוג המדדים\n\nשיעור של קבוצת רשויות הוא סכום המונים חלקי סכום המכנים, ולא ממוצע של שיעורים.\n\n" + "\n".join(f"## {m['name']}\n\n{m['def']}\n\n- **מזהה:** `{m['id']}`\n- **חישוב:** {m['formula']}\n" + (f"- **מונה:** {m['num']}\n" if m.get("num") else "") + (f"- **מכנה:** {m['den']}\n" if m.get("den") else "") + f"- **שנים:** {m['years']}\n- **מגבלות:** {m['limits']}\n" for m in core["metrics"])
    years = sorted({y for a in cat["availability"] for y in a["years"]})
    out["AVAILABILITY_MATRIX.md"] = "# מה פורסם בכל שנה\n\nבכל תא: כמה רשויות דיווחו, מתוך כמה. ״%״ פירושו שפורסמו אחוזים בלבד. תא עם קו פירושו שהנתון לא פורסם.\n\n" + "\n".join(f"## {SEC[k]}\n\n" + table(["נתון", *years], [[a["name"], *[(f"{v[0]}/{v[1]}" + ("%" if len(v) > 2 and v[2] == "s" else "")) if (v := a["years"].get(y)) and v[0] else "–" for y in years]] for a in cat["availability"] if a["sector"] == k]) for k in SEC)
    sev = {"high": "חשוב", "mid": "כדאי לדעת", "low": "פרט", "info": "מידע"}
    out["DATA_QUALITY.md"] = "# דוח איכות הנתונים\n\nהבדיקות האוטומטיות נמצאות ב־`pipeline/validate.py`, ורצות אחרי כל בנייה.\n\n" + table(["חשיבות", "תחום", "מה נמצא", "השפעה", "איך טופל"], [[sev[q["sev"]], q["area"], q["what"], q["effect"], q["how"]] for q in cat["quality"]]) + "\n## סתירות בין קבצים\n\n" + table(["רשות", "שנה", "נבחר", "הערכים והמקום שלהם"], [[next(b["name"] for b in core["bodies"] if b["id"] == c["id"]), c["y"], c["used"], "; ".join(f"{v[0]} (`{core['sources'][v[1]][0]}`, {core['sources'][v[1]][1].strip()}, תא {v[2]})" for v in c["v"])] for c in core["conflicts"]])
    missing = {c for f in cat["files"].values() for c in f["cols"]} - set(fields)
    if missing: sys.exit(f"חסר תיאור לשדות: {missing}")
    D.mkdir(exist_ok=True)
    for n, t in out.items(): (D / n).write_text(NOTE + t, "utf-8"); print(n, len(t))


if __name__ == "__main__": main()
