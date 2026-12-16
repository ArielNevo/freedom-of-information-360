"""Download the source files again, by the addresses in data/manifest.json, and compare their fingerprints.

  python pipeline/fetch.py            download what is missing in data/raw
  python pipeline/fetch.py --check    download everything to a temporary folder and only report what changed at the source
Files without a direct address (the gov.il collectors and the GovMap boundaries) are listed and skipped.
"""
import hashlib
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/raw"
HOSTS = {"www.gov.il", "data.gov.il", "www.cbs.gov.il", "naciscdn.org"}
SMALL = ("xlsx", "json")
CURL = "/usr/bin/curl" if Path("/usr/bin/curl").exists() else "curl"     # on a Mac the system curl knows the certificate chain of gov.il


def get(url, to):
    if urlsplit(url).scheme != "https" or urlsplit(url).hostname not in HOSTS: return "כתובת לא מוכרת"
    if "datastore_search" in url: url += "&limit=32000"
    r = subprocess.run([CURL, "-sS", "-L", "--max-time", "300", "--proto", "=https", "--proto-redir", "=https", "-o", str(to), "-w", "%{http_code}", "--", url], capture_output=True, text=True)
    if r.stdout != "200": return f"HTTP {r.stdout or '?'} {r.stderr.strip()[:120]}"
    if "datastore_search" in url:                       # keep only the records, in the form the pipeline reads
        x = json.loads(to.read_text("utf-8"))["result"]
        if len(x["records"]) != x["total"]: return "המאגר לא ירד במלואו"
        to.write_text(json.dumps(dict(resource_id=x["resource_id"], total=x["total"], records=x["records"]), ensure_ascii=False), "utf-8")
    return None


def same(path, entry):
    return hashlib.sha256(path.read_bytes()).hexdigest() == entry["sha256"]


def main():
    check, every = "--check" in sys.argv, "--all" in sys.argv
    entries = json.loads((ROOT / "data/manifest.json").read_text("utf-8"))
    out = {"ללא שינוי": [], "השתנה במקור": [], "לא ירד": [], "ללא כתובת ישירה": []}
    with tempfile.TemporaryDirectory() as tmp:
        for e in entries:
            if not e["download_url"]: out["ללא כתובת ישירה"].append(e["file"]); continue
            if check and not every and e["file_format"] not in SMALL: continue       # the PDF reports do not change; --all checks them too
            to = (Path(tmp) / e["file"].replace("/", "_")) if check else RAW / e["file"]
            if not check and to.exists(): out["ללא שינוי" if same(to, e) else "השתנה במקור"].append(e["file"]); continue
            to.parent.mkdir(parents=True, exist_ok=True)
            err = get(e["download_url"], to)
            time.sleep(2)
            if err: to.unlink(missing_ok=True); out["לא ירד"].append(f"{e['file']} ({err})")
            else: out["ללא שינוי" if same(to, e) else "השתנה במקור"].append(e["file"])
    for k, v in out.items():
        print(f"\n### {k}: {len(v)}")
        for x in v if k != "ללא שינוי" else []: print(f"- {x}")
    return 1 if out["לא ירד"] else 0


if __name__ == "__main__": sys.exit(main())
