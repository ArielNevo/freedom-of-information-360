#!/bin/bash
# Rebuild everything the site reads from data/raw. Stops at the first failure.
set -e
cd "$(dirname "$0")/.."
PY="${PYTHON:-../.venv/bin/python}"; [ -x "$PY" ] || PY=python3
for s in extract_reports build_gold build_geo build_site_data validate build_docs; do echo "== $s"; "$PY" -W ignore "pipeline/$s.py" | tail -${LINES_SHOWN:-2} | cut -c1-300; [ "${PIPESTATUS[0]}" = 0 ] || exit 1; done
