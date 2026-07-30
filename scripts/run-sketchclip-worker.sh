#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PYTHON_EXECUTABLE="${SKETCHCLIP_PYTHON:-$PROJECT_DIR/.venv-sketchclip/bin/python}"

if [[ ! -x "$PYTHON_EXECUTABLE" ]]; then
  echo 'SketchCLIP Python environment is missing; run `npm run setup:model`' >&2
  exit 1
fi

export PYTHONDONTWRITEBYTECODE=1
exec "$PYTHON_EXECUTABLE" -u "$PROJECT_DIR/scripts/sketchclip_worker.py"
