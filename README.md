# VSTEP & English MindMap Studio

[![CI](https://github.com/ting1996/vstep_mindmap/actions/workflows/ci.yml/badge.svg)](https://github.com/ting1996/vstep_mindmap/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/ting1996/vstep_mindmap/actions/workflows/pages.yml/badge.svg)](https://github.com/ting1996/vstep_mindmap/actions/workflows/pages.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

An interactive web-based **VSTEP & English MindMap Studio** for learning vocabulary, speaking, and writing visually in context with audio pronunciation, flashcards, quizzes, shadowing & dictation, and SM-2 spaced repetition.

**Live Web Demo:** https://ting1996.github.io/vstep_mindmap/

---

## Features

- **Interactive Mind Maps**: Three layout modes (`mindmap`, `tree`, `vertical`) with SVG Bezier connectors, pan/zoom, undo/redo, and C/W/E/R argument structure validation & auto-repair.
- **Bilingual (EN / VI) & CEFR A1–C2**: Starter VSTEP topics plus AI-assisted / curriculum draft generation across all CEFR levels (`A1`–`C2`).
- **Study Modes**:
  - **Flashcards Studio** with saved-card filtering and active recall
  - **Quiz Mode** with multiple-choice questions and EN/VI matching pairs
  - **Shadowing & Dictation** with LCS word-level diff scoring and hints
  - **Spaced Repetition (SM-2)** scheduling and due-card tracking
  - **Speaking & Writing Outlines** and **Answer Generator**
  - **14-Day Study Plan**
- **Audio Pronunciation (TTS)**: Connects to a local **KittenTTS** Python server (`/api/tts/*`) with automatic fallback to the browser's Web Speech API (used automatically on GitHub Pages).
- **Import / Export & Themes**: Export/import JSON backups, export Mind Maps as PNG or PDF, and toggle Light / Dark themes.

---

## Getting Started (Local Server)

The app can be opened via GitHub Pages or run locally on Linux, macOS, or Windows.

### Linux / macOS

```bash
chmod +x server.sh
./server.sh
```

Then open http://127.0.0.1:8090 in your browser.

Common options for `server.sh`:
```bash
./server.sh --port 8090                # Custom port (default: 8090)
./server.sh --host 0.0.0.0             # Bind host (default: 127.0.0.1)
./server.sh --install-tts-deps         # Create .venv and install KittenTTS dependencies
./server.sh --preload                  # Eagerly load KittenTTS weights on startup
./server.sh --skip-tts                 # Static web server only (no KittenTTS)
./server.sh --help                     # Show all options
```

### Windows (PowerShell)

```powershell
.\server.ps1
```

Common options for `server.ps1`:
```powershell
.\server.ps1 -Port 8090
.\server.ps1 -InstallTtsDeps
.\server.ps1 -SkipTts
```

### Direct Python

```bash
python3 tts_server.py --serve-static --host 127.0.0.1 --port 8090
```

---

## Project Structure

```text
.
├── index.html                  # Main application entry point
├── css/styles.css              # Light/dark themes and responsive layout styles
├── js/
│   ├── data.js                 # Starter topics, vocabulary, and validation/repair
│   ├── srs.js                  # SM-2 spaced repetition algorithm
│   ├── shadowing.js            # Shadowing & dictation evaluation (LCS)
│   ├── tts.js                  # KittenTTS client + Web Speech API fallback
│   ├── mindmap.js              # Mind map auto-layout & SVG Bezier rendering
│   ├── ai.js                   # Curriculum & answer generation logic
│   └── app.js                  # Main UI controller and persistence
├── assets/                     # Reference VSTEP PDF materials
├── tests/
│   ├── learning.test.js        # Unit tests
│   ├── run-all-tests.js        # Node.js unit, E2E, and acceptance test runner
│   └── test-suite.html         # Browser-based test runner
├── tts_server.py               # Local KittenTTS HTTP server + static file server
├── requirements-tts.txt        # Optional KittenTTS Python dependencies
├── server.sh                   # Linux/macOS startup script
├── server.ps1                  # Windows PowerShell startup script
└── .github/workflows/
    ├── ci.yml                  # Automated tests & syntax validation
    └── pages.yml               # GitHub Pages deployment
```

---

## Running Tests

Requires **Node.js 24+** (tested on Node 24/26):

```bash
node tests/run-all-tests.js
```

You can also open `tests/test-suite.html` in a browser when serving the project locally.

---

## CI/CD & GitHub Pages

- **CI (`.github/workflows/ci.yml`)**: Runs `node tests/run-all-tests.js`, `python -m py_compile tts_server.py`, `bash -n server.sh`, and asset checks on every push and pull request.
- **GitHub Pages (`.github/workflows/pages.yml`)**: Runs the test suite and deploys `index.html`, `css/`, `js/`, and `assets/` to GitHub Pages on every push to `main`.

---

## License

This project is licensed under the **GNU General Public License v3.0** — see the [LICENSE](LICENSE) file for details.
