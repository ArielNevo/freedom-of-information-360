#!/bin/bash
# Build the folder that is moved to the office. Usage: bash deploy/make_office_bundle.sh [target]
# Needs a committed repository, data/raw next to it, and internet for the offline packages.
# NO_DATA=1 builds it without the source files and the library (used by the automatic check, which has no source files).
set -e
cd "$(dirname "$0")/.."
OUT="${1:-../foi360}"
[ -z "$(git status --porcelain)" ] || { echo "יש שינויים שלא נשמרו ב-git"; exit 1; }
mkdir -p "$OUT"/{app,server,source,data,offline,docs}
OUT="$(cd "$OUT" && pwd)"
npm run build:office
rsync -a --delete dist-office/ "$OUT/app/"; cp deploy/office/web.config "$OUT/app/"
PY="${PYTHON:-../.venv/bin/python}"
[ -n "$NO_DATA" ] || "$PY" -W ignore pipeline/build_library.py "$OUT/app"
# the data files again as small scripts, so the site also opens with a double click, without a server
node deploy/wrap_for_file.mjs "$OUT/app"
cp deploy/office/{web.config,nginx.conf,Dockerfile,serve.mjs,start-windows.ps1,verify.ps1} "$OUT/server/"; cp deploy/office/{start.cmd,open-site.html} "$OUT/"
cp deploy/office/README.md "$OUT/README.md"
# through a temporary folder, so that a file that left the repository also leaves the copy
A="$(mktemp -d)"; git archive --format=tar HEAD | tar -x -C "$A"; rsync -a --delete "$A/" "$OUT/source/"; rm -rf "$A"
git bundle create "$OUT/source/repo.bundle" --all
# left out: the PDF files of the ministry's answers and their text before names were removed (1.4GB, the site links to gov.il),
# pages of an error that were saved under the name of a file, and two old files that nothing reads
[ -n "$NO_DATA" ] || rsync -a --delete --delete-excluded --exclude .DS_Store --exclude '*.try' --exclude raw/answers_moj --exclude cbs/bycode2021.xlsx --exclude cbs/bycode2023.xlsx --exclude cbs/p_libud_23.xlsx data/ "$OUT/data/"
rsync -a --delete docs/ "$OUT/docs/"
# The packages travel as two single files: the npm cache alone has paths of 175 characters, and a long path
# stops the copy on Windows (260 characters, counting the folder it is copied to). Unpacked only to rebuild.
if [ -z "$SKIP_OFFLINE" ]; then
  T="$(mktemp -d)"; P="$(mktemp -d)"; cp package.json package-lock.json "$T/"
  for os in win32 linux; do (cd "$T" && rm -rf node_modules && npm ci --ignore-scripts --no-audit --no-fund --os=$os --cpu=x64 --libc=glibc --cache "$P/npm-cache" >/dev/null); done
  rm -rf "$P/npm-cache/_logs"
  for os in "--platform win_amd64" "--platform manylinux2014_x86_64 --platform manylinux_2_28_x86_64"; do "$PY" -m pip download -q --only-binary=:all: $os --python-version 3.13 -d "$P/python" -r pipeline/requirements.txt; done
  rm -rf "$OUT/offline"; mkdir -p "$OUT/offline"
  (cd "$P" && export COPYFILE_DISABLE=1 && tar -cf "$OUT/offline/npm.tar" npm-cache && tar -cf "$OUT/offline/python.tar" python)
  rm -rf "$T" "$P"
fi
# short names: every path inside the folder stays under 80 characters
LONG="$(cd "$OUT" && find . -type f ! -name .DS_Store | awk 'length($0) > 82')"
[ -z "$LONG" ] || { echo "נתיבים ארוכים מ־80 תווים:"; echo "$LONG" | head; exit 1; }
(cd "$OUT" && find . -type f ! -name MANIFEST.sha256 ! -name .DS_Store -print0 | LC_ALL=C sort -z | xargs -0 shasum -a 256 > MANIFEST.sha256)
du -sh "$OUT"/* ; echo "מוכן: $OUT"
