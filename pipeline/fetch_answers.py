"""Download the answer files of one ministry (the pilot: the Ministry of Justice) from gov.il to data/raw/answers_moj.

  python pipeline/fetch_answers.py            download what is missing
  python pipeline/fetch_answers.py --list     only count

The files stay on this computer: data/raw is not in the public repository. The site keeps the text and links to gov.il.
Only PDF files of records that gov.il itself marks as an answer to a request ("תשובה").
"""
import collections
import concurrent.futures as cf
import hashlib
import json
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/raw"
TO = RAW / "answers_moj"
OFFICE = "63"                                      # the number of the Ministry of Justice in the repository
CURL = "/usr/bin/curl" if Path("/usr/bin/curl").exists() else "curl"


def wanted():
    C = json.loads((RAW / "collectors/govil_collectors.json").read_text("utf-8"))
    info = {k for k, v in C["maps"]["answers"]["Info"].items() if v.strip() == "תשובה"}
    out = {}
    for r in C["answers"]:
        if OFFICE not in map(str, r.get("o", [])) or not info & set(map(str, r.get("i", []))): continue
        for f in r.get("f", []):
            if f[2].lower() == "pdf": out[file_id(r["u"], f[0])] = dict(u=r["u"], f=f[0], size=f[3] or 0)
    return out


def file_id(u, name):
    return hashlib.sha256(f"{u}/{name}".encode()).hexdigest()[:12]


def get(item):
    i, x = item
    to, part = TO / f"{i}.pdf", TO / f"{i}.part"
    if to.exists(): return i, "ok"
    url = f"https://www.gov.il/BlobFolder/dynamiccollectorresultitem/{quote(x['u'], safe='')}/he/{quote(x['f'], safe='')}"
    r = subprocess.run([CURL, "-sS", "-L", "--max-time", "300", "--proto", "=https", "--proto-redir", "=https", "-o", str(part), "-w", "%{http_code}", "--", url], capture_output=True, text=True)
    time.sleep(.3)
    if r.stdout == "200" and part.exists() and b"%PDF" in part.read_bytes()[:1024]: part.rename(to); return i, "ok"
    part.unlink(missing_ok=True)
    return i, f"HTTP {r.stdout or '?'}" if r.stdout != "200" else "לא PDF"


def main():
    W = wanted()
    print(f"{len(W)} קבצים, {sum(x['size'] for x in W.values()) / 1e6:.0f} מגה־בייט")
    if "--list" in sys.argv: return 0
    TO.mkdir(parents=True, exist_ok=True)
    with cf.ThreadPoolExecutor(3) as ex: S = dict(ex.map(get, W.items()))
    (TO / "status.json").write_text(json.dumps({i: s for i, s in S.items() if s != "ok"}, ensure_ascii=False, indent=1), "utf-8")
    print(collections.Counter(S.values()))
    return 0


if __name__ == "__main__": sys.exit(main())
