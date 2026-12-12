#!/usr/bin/env bash
# Build wox-plugin-ocr, install into Wox v2 user space, and restart Wox.
# Install path: ~/.wox/wox-user/plugins/<id>/
# Works on macOS and Linux. On Windows use Git Bash (or copy dist/ manually).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PLUGIN_ID="6a56d6e2-29a5-4e32-989d-df277e987552"
WOX_USER="${HOME}/.wox/wox-user"
DEST="${WOX_USER}/plugins/${PLUGIN_ID}"
SKIP_RESTART="${WOX_SKIP_RESTART:-0}"

cd "$ROOT"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js ≥ 20 is required." >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  npm install -g pnpm
fi

if [[ ! -d node_modules ]]; then
  pnpm install
fi

make build

mkdir -p "$DEST"
# Overwrite in place (user-space install; no directory wipe).
# Prefer rsync; on macOS fall back to cp -RX so sandbox/xattr denials do not abort deploy.
if command -v rsync >/dev/null 2>&1; then
  rsync -a "$ROOT/dist/" "$DEST/"
elif [[ "$(uname -s)" == "Darwin" ]]; then
  cp -RX "$ROOT/dist/." "$DEST/"
else
  cp -R "$ROOT/dist/." "$DEST/"
fi

# Packaged layout expects Entry at plugin root
python3 - "$DEST" <<'PY'
import json, sys
from pathlib import Path
dest = Path(sys.argv[1])
plugin = json.loads((dest / "plugin.json").read_text(encoding="utf-8"))
plugin["Entry"] = "index.js"
plugin["SupportedOS"] = ["windows", "darwin", "linux"]
(dest / "plugin.json").write_text(json.dumps(plugin, indent=4) + "\n", encoding="utf-8")
PY

echo "Installed wox-plugin-ocr to ${DEST}"

if [[ "$SKIP_RESTART" == "1" ]]; then
  echo "Skipping Wox restart (WOX_SKIP_RESTART=1). Toggle the plugin or restart Wox, then query: ocr"
  exit 0
fi

case "$(uname -s)" in
  Darwin)
    "$ROOT/scripts/restart-wox.sh"
    ;;
  *)
    echo "Restart Wox manually on this OS, then query: ocr"
    ;;
esac
