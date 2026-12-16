#!/bin/bash
# The same as: python pipeline/build_all.py
cd "$(dirname "$0")/.."
PY="${PYTHON:-../.venv/bin/python}"; [ -x "$PY" ] || PY=python3
exec "$PY" pipeline/build_all.py
