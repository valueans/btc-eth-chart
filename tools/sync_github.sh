#!/bin/sh
# Copy the hourly analysis and paper-trade log to the public GitHub page (valueans/btc-eth-chart).
# Usage: sh sync_github.sh WORKDIR REPODIR
#   WORKDIR holds this run's analysis.json, trades.json and tools/public_copy.py (from the artifact).
#   REPODIR is a clone of valueans/btc-eth-chart (cloned here if missing).
# Only analysis.json (public copy: no positions) and trades.json (paper trades) are pushed.
set -u
W=$1; R=$2
[ -d "$R/.git" ] || git clone -q --depth 20 https://github.com/valueans/btc-eth-chart "$R" || exit 2
cd "$R" || exit 2
for i in 1 2 3; do
  git fetch -q origin main && git reset -q --hard origin/main || { sleep 5; continue; }
  python3 -I "$W/tools/public_copy.py" "$W/analysis.json" analysis.json || exit 3
  cp "$W/trades.json" trades.json
  git add analysis.json trades.json
  if git diff --cached --quiet; then echo "GitHub already current"; exit 0; fi
  git -c user.name="wave-map-routine" -c user.email="noreply@anthropic.com" commit -q -m "Hourly analysis $(date -u +%H:%M) UTC"
  if git push -q origin HEAD:main; then echo "pushed $(git rev-parse --short HEAD)"; exit 0; fi
  sleep 5
done
echo "push failed"; exit 1
