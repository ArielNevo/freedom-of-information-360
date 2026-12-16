#!/bin/bash
# Build the folder that is moved to the office. Usage: bash deploy/make_office_bundle.sh [target]
# Needs a committed repository, data/raw next to it, and internet for the offline packages.
set -e
cd "$(dirname "$0")/.."
OUT="${1:-../office-deployment}"
[ -z "$(git status --porcelain)" ] || { echo "יש שינויים שלא נשמרו ב-git"; exit 1; }
mkdir -p "$OUT"/{app,server,source,data,offline,docs}
OUT="$(cd "$OUT" && pwd)"
npm run build
rsync -a --delete dist/ "$OUT/app/"; cp deploy/office/web.config "$OUT/app/"
cp deploy/office/{web.config,nginx.conf,Dockerfile,serve.mjs,start-windows.ps1} "$OUT/server/"
cp deploy/office/README.md "$OUT/README.md"
git archive --format=tar HEAD | tar -x -C "$OUT/source"
git bundle create "$OUT/source/repo.bundle" --all
rsync -a --delete --exclude .DS_Store data/ "$OUT/data/"
rsync -a --delete docs/ "$OUT/docs/"
if [ -z "$SKIP_OFFLINE" ]; then
  T="$(mktemp -d)"; cp package.json package-lock.json "$T/"
  for os in win32 linux; do (cd "$T" && rm -rf node_modules && npm ci --ignore-scripts --no-audit --no-fund --os=$os --cpu=x64 --libc=glibc --cache "$OUT/offline/npm-cache" >/dev/null); done
  rm -rf "$T" "$OUT/offline/npm-cache/_logs"
  "${PYTHON:-../.venv/bin/python}" -m pip download -q --only-binary=:all: --platform win_amd64 --python-version 3.13 -d "$OUT/offline/python-wheels" -r pipeline/requirements.txt
fi
(cd "$OUT" && find . -type f ! -name MANIFEST.sha256 ! -name .DS_Store -print0 | sort -z | xargs -0 shasum -a 256 > MANIFEST.sha256)
du -sh "$OUT"/* ; echo "מוכן: $OUT"
