"""Rebuild everything the site reads from data/raw. Stops at the first failure. Works the same on Windows, Linux and Mac: python pipeline/build_all.py"""
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if __name__ == "__main__":
    env = {**os.environ, "PYTHONUTF8": "1", "PYTHONDONTWRITEBYTECODE": "1"}  # Hebrew text also on a Windows computer
    if not any((HERE.parent / "data/raw").glob("*/*")): sys.exit("אין קובצי מקור בתיקייה data/raw. אפשר להעתיק אותם, או להוריד אותם עם pipeline/fetch.py")
    for s in ("extract_reports", "build_gold", "extract_answers", "build_answer_text", "build_geo", "build_site_data", "validate", "build_docs"):
        r = subprocess.run([sys.executable, "-W", "ignore", str(HERE / f"{s}.py")], env=env, cwd=HERE.parent, stdout=subprocess.PIPE, encoding="utf-8")
        sys.stdout.buffer.write("\n".join([f"== {s}", *(x[:300] for x in r.stdout.splitlines()[-2:]), ""]).encode("utf-8")); sys.stdout.flush()
        if r.returncode: sys.exit(f"הבנייה נעצרה בשלב {s}")
