#!/usr/bin/env bash
# The design check's pictures (slow, so not part of check.sh): every state of the design brief at
# 360, 390, 1346 and 1600 wide under the fixtures of DESIGN.md's decision 7, the capture screen at
# 360 x 600, and baseline full-page pictures from the shared wk_shot.py (not in this repository).
# All go in shots/, with each picture's scrollWidth and innerWidth in shots/overflow.txt.
# Usage: WK_SHOT=<path to wk_shot.py> tests/shots.sh
set -euo pipefail
wk_shot="${WK_SHOT:?set WK_SHOT to the path of wk_shot.py}"
cd "$(dirname "$0")/.."
folder=shots
mkdir -p "$folder"
rm -f "$folder"/*--*.png "$folder/overflow.txt"

python3 -m http.server 8126 --bind 127.0.0.1 >/dev/null 2>&1 &
server=$!
trap 'kill "$server"' EXIT
sleep 1
address="http://127.0.0.1:8126/"

status=0
pids=()
for width in 360 390 1346 1600; do
  python3 tests/states.py "$address" "$folder" "$width" &
  pids+=("$!")
done
python3 tests/states.py "$address" "$folder" 360 600 || status=1
for pid in "${pids[@]}"; do wait "$pid" || status=1; done

# The shared tool, as the design standard names it. It reads the page from file://. Without these
# three settings WebKitGTK stops here, asking for OpenGL that an off-screen window does not have.
export GDK_DEBUG=gl-disable WEBKIT_DISABLE_DMABUF_RENDERER=1 WEBKIT_DISABLE_COMPOSITING_MODE=1
for width in 360 390 1346 1600; do
  probe=$(python3 "$wk_shot" index.html "$width" \
    "$folder/baseline--wk_shot--$width.png" 2>/dev/null | tail -n 1)
  sw=$(python3 -c 'import json, sys; print(json.loads(sys.argv[1])["sw"])' "$probe")
  iw=$(python3 -c 'import json, sys; print(json.loads(sys.argv[1])["iw"])' "$probe")
  verdict=ok
  if [ "$sw" -gt "$iw" ]; then verdict=OVERFLOW; status=1; fi
  echo "baseline--wk_shot--$width.png sw=$sw iw=$iw $verdict wk_shot: $probe" >> "$folder/overflow.txt"
done

sort -o "$folder/overflow.txt" "$folder/overflow.txt"
echo "$(wc -l < "$folder/overflow.txt") pictures; figures in $folder/overflow.txt"
if [ "$status" -ne 0 ]; then echo "SHOTS FAILED"; exit 1; fi
echo "SHOTS DONE"
