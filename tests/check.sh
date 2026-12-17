#!/usr/bin/env bash
# The project's check: the arithmetic under Node, then the page in the system's WebKit with a simulated mouse.
# Usage: tests/check.sh [page address]   (without one, this folder is served on this computer)
set -euo pipefail
cd "$(dirname "$0")/.."
node="${NODE:-$HOME/.local/opt/node-v26.15.0-linux-x64/bin/node}"
"$node" --test tests/
mkdir -p shots
address="${1:-}"
if [ -z "$address" ]; then
  python3 -m http.server 8123 --bind 127.0.0.1 >/dev/null 2>&1 &
  trap 'kill "$!"' EXIT
  sleep 1
  address="http://127.0.0.1:8123/"
fi
python3 tests/page_test.py "$address" 1280 shots
python3 tests/page_test.py "$address" 320 shots
echo "CHECK PASSED"
