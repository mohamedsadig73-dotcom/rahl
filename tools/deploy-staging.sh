#!/usr/bin/env bash
# Publishes dist-staging/ to the rahl-staging repository (GitHub Pages, branch main), keeping the previous build's
# assets so pages a CDN still serves from the previous deploy can load. Usage: tools/deploy-staging.sh <clone_dir>
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"; DST="$1"
npm --prefix "$SRC" run -s build:staging
cd "$DST"
keep=$(mktemp -d); [ -d assets ] && cp -r assets/. "$keep"/ || true
git rm -rqf . >/dev/null 2>&1 || true
cp -r "$SRC/dist-staging/." .
cp -rn "$keep"/. assets/ 2>/dev/null || true
git add -A
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "RAHAL STAGING build from rahl@$(git -C "$SRC" rev-parse --short HEAD)"
git -c push.negotiate=true push -q origin main 2>&1 | grep -v "negotiat\|acknowledg" || true
git log --oneline -1
