#!/usr/bin/env bash
# Quit and relaunch Wox v2 so it reloads user-space plugins.
set -euo pipefail

WOX_APP="${WOX_APP:-}"
if [[ -z "$WOX_APP" ]]; then
  for candidate in \
    "${HOME}/Applications/Wox.app" \
    "/Applications/Wox.app"
  do
    if [[ -d "$candidate" ]]; then
      WOX_APP="$candidate"
      break
    fi
  done
fi

if [[ -z "${WOX_APP:-}" || ! -d "$WOX_APP" ]]; then
  echo "Wox.app not found under ~/Applications or /Applications." >&2
  echo "Install Wox v2, or set WOX_APP=/path/to/Wox.app" >&2
  exit 1
fi

echo "Stopping Wox…"
# Prefer a clean quit; fall back to force-kill of the supervisor/child binaries.
osascript -e 'tell application "Wox" to quit' >/dev/null 2>&1 || true
sleep 1
# Match Contents/MacOS/wox only — avoid killing Cursor hosts that mention "wox" in paths.
pkill -x wox 2>/dev/null || true
# Wait until the lock clears (Wox refuses a second instance while wox.lock is held).
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if ! pgrep -x wox >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done
if pgrep -x wox >/dev/null 2>&1; then
  echo "Force-killing remaining wox processes…" >&2
  pkill -9 -x wox 2>/dev/null || true
  sleep 1
fi

echo "Starting ${WOX_APP}…"
open -a "$WOX_APP"
# Give the supervisor a moment to come up.
sleep 2
if pgrep -x wox >/dev/null 2>&1; then
  echo "Wox restarted."
else
  echo "Wox did not appear to start. Open it manually from ${WOX_APP}." >&2
  exit 1
fi
