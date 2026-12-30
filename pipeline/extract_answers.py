"""The text of the downloaded answers (pipeline/fetch_answers.py), page by page: data/raw/answers_moj/*.pdf -> data/raw/answers_moj/pages.json

The text here still has names of private people, so it stays in the folder of the raw files, which is never copied out.

Scanned pages have no text. They are counted, and the site says that they were not read; nothing is guessed.
"""
import collections
import json
import multiprocessing as mp
import re
import statistics
import sys

from common import GOLD, RAW, clean
from fetch_answers import wanted

SRC = RAW / "answers_moj"
HEB = re.compile(r"[א-ת]")
# the ministry's letterhead and footer, on almost every page: address, phones, mail
BOILER = re.compile(r"צלאח א|hofesh|justice\.gov|ת\"ד ?49029|9149001|02-646|073-392|Ministry [Oo]f Justice|Head [Oo]f [Tt]he|^משרד המשפטים$|^מדינת ישראל$|^הממונה על העמדת מידע לציבור$|^\W*\d{1,3}\W*$|^עמוד \d+( מתוך \d+)?$")


def page_text(lines):
    """lines joined to paragraphs: a line that ends short, or a numbered line, starts a new one"""
    L = [(y, s, clean(t)) for y, s, t in lines]
    L = [x for x in L if x[2] and not BOILER.search(x[2])]
    if not L: return ""
    wide = statistics.quantiles([len(x[2]) for x in L], n=10)[8] if len(L) > 1 else len(L[0][2])
    out, prev = [], None
    for y, s, t in L:
        new = prev is None or re.match(r"^(\d{1,2}(\.\d{1,2})*[.)]|[א-ת][.)]|[•·-])\s?", t) or len(prev[2]) < .72 * wide or y - prev[0] > 2.6 * max(s, prev[1])
        if new: out.append(t)
        else: out[-1] += " " + t
        prev = (y, s, t)
    return "\n".join(out)


def readable(t):
    """a text layer of broken fonts looks like text but has no Hebrew words"""
    w = re.findall(r"\S+", t)
    good = [x for x in w if re.fullmatch(r"[\"'(\[]*[א-ת][א-ת\"'-]*[א-ת][\"')\].,:;?!]*|\W*\d[\d.,/:%-]*\W*|[A-Za-z]{2,}\W*", x)]
    return len(good) / len(w) if w else 0


def one(i):
    from pdftext import pdf_lines
    p = SRC / f"{i}.pdf"
    if not p.exists(): return i, dict(s="missing", p=[], n=0)
    try: pages, n = pdf_lines(str(p))
    except Exception as e: return i, dict(s="error", p=[], n=0, e=str(e)[:120])
    T = [page_text(x) for x in pages]
    return i, dict(s="text" if sum(len(HEB.findall(t)) for t in T) >= 60 else "scan", p=T, n=n, scan=sum(len(HEB.findall(t)) < 20 for t in T), q=round(readable(" ".join(T)), 3))


def main():
    if not SRC.exists():
        if (GOLD / "moj_text.json").exists(): return print("אין קובצי PDF ב-data/raw/answers_moj, ולכן נשאר הטקסט הקיים. להורדה: python pipeline/fetch_answers.py")
        sys.exit("חסרה התיקייה data/raw/answers_moj. להורדה: python pipeline/fetch_answers.py")
    W = wanted()
    with mp.Pool(8, maxtasksperchild=60) as pool: S = dict(pool.imap_unordered(one, W, chunksize=4))
    out = {i: {**W[i], **S[i]} for i in W}
    (SRC / "pages.json").write_text(json.dumps(out, ensure_ascii=False), "utf-8")
    c = collections.Counter(x["s"] for x in out.values())
    print(dict(c), "characters", sum(len(t) for x in out.values() for t in x["p"]), "pages", sum(x["n"] for x in out.values()), "pages without text", sum(x.get("scan", 0) for x in out.values()))
    print("low quality", sum(x["s"] == "text" and x["q"] < .6 for x in out.values()))


if __name__ == "__main__": sys.exit(main())
