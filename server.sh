#!/usr/bin/env bash
# =============================================================================
# VSTEP & English MindMap Studio — Linux/macOS Server Startup Script (server.sh)
# - Serves static files from the project root
# - Auto-starts local KittenTTS server (tts_server.py --serve-static)
# - Supports --skip-tts for static-only serving via Python http.server
# =============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT=8090
HOST="127.0.0.1"
TTS_MODEL=""
INSTALL_TTS_DEPS=0
PRELOAD=0
SKIP_TTS=0

usage() {
  cat <<'EOF'
Usage: ./server.sh [OPTIONS]

Start VSTEP & English MindMap Studio on Linux/macOS.

Options:
  -p, --port <PORT>        Bind port (default: 8090)
  -H, --host <HOST>        Bind host (default: 127.0.0.1)
  -m, --model <MODEL>      KittenTTS model ID (default: KittenML/kitten-tts-mini-0.8)
      --install-tts-deps   Create .venv (if missing) and install requirements-tts.txt
      --preload            Eagerly load KittenTTS weights on startup
      --skip-tts           Serve static web files only without KittenTTS
  -h, --help               Show this help message and exit
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -p|--port)
      [[ $# -ge 2 ]] || { echo "Error: $1 requires a value." >&2; exit 1; }
      PORT="$2"
      shift 2
      ;;
    -H|--host)
      [[ $# -ge 2 ]] || { echo "Error: $1 requires a value." >&2; exit 1; }
      HOST="$2"
      shift 2
      ;;
    -m|--model)
      [[ $# -ge 2 ]] || { echo "Error: $1 requires a value." >&2; exit 1; }
      TTS_MODEL="$2"
      shift 2
      ;;
    --install-tts-deps)
      INSTALL_TTS_DEPS=1
      shift
      ;;
    --preload)
      PRELOAD=1
      shift
      ;;
    --skip-tts)
      SKIP_TTS=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

find_python() {
  local candidates=(
    "$ROOT_DIR/.venv/bin/python3"
    "$ROOT_DIR/.venv/bin/python"
    "$ROOT_DIR/venv/bin/python3"
    "$ROOT_DIR/venv/bin/python"
  )
  for cand in "${candidates[@]}"; do
    if [[ -x "$cand" ]]; then
      printf '%s\n' "$cand"
      return 0
    fi
  done

  if command -v python3 >/dev/null 2>&1; then
    command -v python3
    return 0
  fi
  if command -v python >/dev/null 2>&1; then
    command -v python
    return 0
  fi

  return 1
}

if ! PYTHON_BIN="$(find_python)"; then
  echo "Error: Python 3 was not found on this system." >&2
  echo "Install Python 3 (e.g., 'sudo apt install python3 python3-venv') and try again." >&2
  exit 1
fi

if [[ "$INSTALL_TTS_DEPS" -eq 1 ]]; then
  if [[ ! -d "$ROOT_DIR/.venv" && ! -d "$ROOT_DIR/venv" ]]; then
    echo "Creating virtual environment at $ROOT_DIR/.venv..."
    "$PYTHON_BIN" -m venv "$ROOT_DIR/.venv"
    PYTHON_BIN="$ROOT_DIR/.venv/bin/python3"
  fi
  if [[ -f "$ROOT_DIR/requirements-tts.txt" ]]; then
    echo "Installing KittenTTS dependencies from requirements-tts.txt..."
    "$PYTHON_BIN" -m pip install -r "$ROOT_DIR/requirements-tts.txt"
  else
    echo "Warning: requirements-tts.txt not found; skipping dependency install." >&2
  fi
fi

if [[ "$SKIP_TTS" -eq 0 && -f "$ROOT_DIR/tts_server.py" ]]; then
  ARGS=("$ROOT_DIR/tts_server.py" "--serve-static" "--host" "$HOST" "--port" "$PORT")
  if [[ -n "$TTS_MODEL" ]]; then
    ARGS+=("--model" "$TTS_MODEL")
  fi
  if [[ "$PRELOAD" -eq 1 ]]; then
    ARGS+=("--preload")
  fi
  echo "Starting VSTEP MindMap Studio + KittenTTS on http://$HOST:$PORT ..."
  exec "$PYTHON_BIN" "${ARGS[@]}"
fi

echo "Starting VSTEP MindMap Studio (static only) on http://$HOST:$PORT ..."
exec "$PYTHON_BIN" -m http.server "$PORT" --bind "$HOST" --directory "$ROOT_DIR"
