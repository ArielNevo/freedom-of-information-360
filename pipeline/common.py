"""Shared helpers: paths, reading sheets, cleaning names and numbers."""
import json
import re
from pathlib import Path

import openpyxl
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
RAW, SILVER, GOLD = ROOT / "data/raw", ROOT / "data/silver", ROOT / "data/gold"
REF = ROOT / "data/reference"
for d in (SILVER, GOLD, REF):
    d.mkdir(parents=True, exist_ok=True)

NOT_REPORTED = ("לא דווח", "לא הוגש", "לא הגיש", "אין דיווח", "לא דיווח", "חסר")
NOT_RELEVANT = ("לא היה צורך", "לא רלוונטי", "נכלל", "ראו הערה")


def clean(s):
    if s is None:
        return ""
    s = str(s)
    for a, b in (("‏", ""), ("‎", ""), ("\xa0", " "), ("﻿", ""), ("״", '"'), ("׳", "'"), ("''", '"'), ("–", "-"), ("־", "-")):
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", s).strip()


def num(v):
    """(value, status). A word such as "not reported" never becomes 0."""
    if v is None or (isinstance(v, str) and not v.strip()):
        return None, "empty"
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return float(v), "reported"
    t = clean(v)
    if any(w in t for w in NOT_RELEVANT):
        return None, "not_relevant"
    if any(w in t for w in NOT_REPORTED):
        return None, "not_reported"
    u = t.replace(",", "").replace("₪", "").replace("%", "").strip()
    try:
        x = float(u)
        return (x / 100 if "%" in t else x), "reported"
    except ValueError:
        return None, "text"


def sheet(path, name):
    """rows of a sheet, stopping after 40 empty ones (some files claim a million rows)"""
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = wb[name]
    ws.reset_dimensions()
    out, gap = [], 0
    for r in ws.iter_rows(values_only=True):
        if any(c is not None and str(c).strip() for c in r):
            gap = 0
        else:
            gap += 1
            if gap > 40:
                break
        out.append(r)
    while out and not any(c is not None for c in out[-1]):
        out.pop()
    return out


def cell(row, col):
    return f"{get_column_letter(col + 1)}{row + 1}"


def load(p):
    return json.loads(Path(p).read_text("utf-8"))


def save(p, d, **k):
    k.setdefault("separators", (",", ":"))
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(d, ensure_ascii=False, **k), "utf-8")
