#!/usr/bin/env python3
"""
Local KittenTTS HTTP Server for VSTEP MindMap Studio (tts_server.py)
- Wraps https://github.com/KittenML/KittenTTS with lazy model loading and LRU WAV cache
- Exposes GET /api/tts/status and POST /api/tts/speak (returns audio/wav)
- Optional --serve-static flag to serve the web app on the same port
"""

import argparse
import io
import json
import mimetypes
import os
import struct
import threading
import wave
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

DEFAULT_MODEL = os.environ.get("KITTEN_TTS_MODEL", "KittenML/kitten-tts-mini-0.8")
DEFAULT_VOICES = ["Bella", "Jasper", "Luna", "Bruno", "Rosie", "Hugo", "Kiki", "Leo"]
MAX_CACHE_ENTRIES = 64
MAX_TEXT_LENGTH = 1000

_ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
_MODEL_LOCK = threading.Lock()
_CACHE_LOCK = threading.Lock()
_TTS_MODEL = None
_TTS_ERROR = None
_AUDIO_CACHE = OrderedDict()


def _import_kittentts():
    """Import KittenTTS from either kittenml or kittentts package."""
    try:
        from kittenml import KittenTTS  # type: ignore
        return KittenTTS
    except ImportError:
        from kittentts import KittenTTS  # type: ignore
        return KittenTTS


def get_tts_model(model_name):
    """Lazily load and cache the KittenTTS model instance."""
    global _TTS_MODEL, _TTS_ERROR
    if _TTS_MODEL is not None:
        return _TTS_MODEL, None
    with _MODEL_LOCK:
        if _TTS_MODEL is not None:
            return _TTS_MODEL, None
        try:
            cls = _import_kittentts()
            _TTS_MODEL = cls(model_name)
            _TTS_ERROR = None
            return _TTS_MODEL, None
        except Exception as exc:
            _TTS_ERROR = f"{type(exc).__name__}: {exc}"
            return None, _TTS_ERROR


def check_kittentts_available(model_name, eager_load=False):
    """Check whether KittenTTS is importable/loaded without crashing."""
    if _TTS_MODEL is not None:
        voices = list(getattr(_TTS_MODEL, "available_voices", DEFAULT_VOICES) or DEFAULT_VOICES)
        sample_rate = int(getattr(_TTS_MODEL, "sample_rate", 24000) or 24000)
        return True, voices, sample_rate, None

    if eager_load:
        model, err = get_tts_model(model_name)
        if model is not None:
            voices = list(getattr(model, "available_voices", DEFAULT_VOICES) or DEFAULT_VOICES)
            sample_rate = int(getattr(model, "sample_rate", 24000) or 24000)
            return True, voices, sample_rate, None
        return False, DEFAULT_VOICES, 24000, err

    try:
        _import_kittentts()
        return True, DEFAULT_VOICES, 24000, None
    except Exception as exc:
        return False, DEFAULT_VOICES, 24000, f"{type(exc).__name__}: {exc}"


def _encode_wav_bytes(audio, sample_rate):
    """Encode audio samples (numpy array or float sequence) to 16-bit PCM WAV bytes."""
    buf = io.BytesIO()
    try:
        import soundfile as sf  # type: ignore
        sf.write(buf, audio, sample_rate, format="WAV", subtype="PCM_16")
        return buf.getvalue()
    except ImportError:
        pass

    # Pure stdlib fallback using wave + struct
    samples = audio.tolist() if hasattr(audio, "tolist") else list(audio)
    pcm_frames = bytearray()
    for s in samples:
        if isinstance(s, (list, tuple)):
            s = s[0]
        val = float(s)
        if val > 1.0:
            val = 1.0
        elif val < -1.0:
            val = -1.0
        pcm_frames.extend(struct.pack("<h", int(val * 32767.0)))

    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(pcm_frames))
    return buf.getvalue()


def synthesize_wav(model_name, text, voice, speed):
    """Synthesize text to WAV bytes with LRU caching."""
    clean_text = str(text or "").strip()
    if not clean_text:
        raise ValueError("Text must not be empty.")
    if len(clean_text) > MAX_TEXT_LENGTH:
        clean_text = clean_text[:MAX_TEXT_LENGTH]

    clean_voice = str(voice or "Bella").strip() or "Bella"
    try:
        clamped_speed = max(0.5, min(1.5, float(speed if speed is not None else 1.0)))
    except (TypeError, ValueError):
        clamped_speed = 1.0
    clamped_speed = round(clamped_speed, 2)

    cache_key = (model_name, clean_text, clean_voice, clamped_speed)
    with _CACHE_LOCK:
        if cache_key in _AUDIO_CACHE:
            _AUDIO_CACHE.move_to_end(cache_key)
            return _AUDIO_CACHE[cache_key]

    model, err = get_tts_model(model_name)
    if model is None:
        raise RuntimeError(err or "KittenTTS model could not be loaded.")

    voices = list(getattr(model, "available_voices", DEFAULT_VOICES) or DEFAULT_VOICES)
    if clean_voice not in voices and voices:
        clean_voice = voices[0]

    try:
        audio = model.generate(clean_text, voice=clean_voice, speed=clamped_speed)
    except TypeError:
        audio = model.generate(clean_text, voice=clean_voice)

    sample_rate = int(getattr(model, "sample_rate", 24000) or 24000)
    wav_bytes = _encode_wav_bytes(audio, sample_rate)

    with _CACHE_LOCK:
        _AUDIO_CACHE[cache_key] = wav_bytes
        if len(_AUDIO_CACHE) > MAX_CACHE_ENTRIES:
            _AUDIO_CACHE.popitem(last=False)

    return wav_bytes


def make_handler(model_name, serve_static):
    class KittenTtsHandler(BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            # Concise server logging
            print(f"[KittenTTS] {self.address_string()} - {format % args}")

        def _send_cors_headers(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

        def _send_json(self, status_code, payload):
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status_code)
            self._send_cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(body)

        def do_OPTIONS(self):
            self.send_response(204)
            self._send_cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            parsed = urlparse(self.path)
            path = parsed.path

            if path == "/api/tts/status":
                avail, voices, sample_rate, err = check_kittentts_available(model_name, eager_load=False)
                self._send_json(200, {
                    "available": avail,
                    "engine": "KittenTTS",
                    "model": model_name,
                    "voices": voices,
                    "sampleRate": sample_rate,
                    "error": err,
                })
                return

            if path == "/api/ai/status" and serve_static:
                has_gemini = bool(os.environ.get("GEMINI_API_KEY", "").strip())
                has_openai = bool(os.environ.get("OPENAI_API_KEY", "").strip())
                provider = "Gemini (Server Proxy)" if has_gemini else ("OpenAI (Server Proxy)" if has_openai else None)
                self._send_json(200, {"available": bool(provider), "provider": provider})
                return

            if serve_static:
                rel = "index.html" if path == "/" else path.lstrip("/")
                full_path = os.path.abspath(os.path.join(_ROOT_DIR, rel))
                if full_path.startswith(_ROOT_DIR) and os.path.isfile(full_path):
                    ctype, _ = mimetypes.guess_type(full_path)
                    with open(full_path, "rb") as f:
                        data = f.read()
                    self.send_response(200)
                    self._send_cors_headers()
                    self.send_header("Content-Type", ctype or "application/octet-stream")
                    self.send_header("Content-Length", str(len(data)))
                    self.send_header("Cache-Control", "no-cache")
                    self.end_headers()
                    self.wfile.write(data)
                    return

            self._send_json(404, {"error": f"Not found: {path}"})

        def do_POST(self):
            parsed = urlparse(self.path)
            if parsed.path != "/api/tts/speak":
                self._send_json(404, {"error": f"Not found: {parsed.path}"})
                return

            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                length = 0

            raw_body = self.rfile.read(length) if length > 0 else b"{}"
            try:
                payload = json.loads(raw_body.decode("utf-8"))
            except Exception:
                self._send_json(400, {"error": "Invalid JSON body."})
                return

            text = payload.get("text", "")
            voice = payload.get("voice", "Bella")
            speed = payload.get("speed", 1.0)

            try:
                wav_bytes = synthesize_wav(model_name, text, voice, speed)
            except ValueError as exc:
                self._send_json(400, {"error": str(exc)})
                return
            except Exception as exc:
                self._send_json(503, {"error": str(exc)})
                return

            self.send_response(200)
            self._send_cors_headers()
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(wav_bytes)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(wav_bytes)

    return KittenTtsHandler


def main():
    parser = argparse.ArgumentParser(description="Local KittenTTS Server for VSTEP MindMap Studio")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8091, help="Bind port (default: 8091)")
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"KittenTTS model ID (default: {DEFAULT_MODEL})")
    parser.add_argument("--serve-static", action="store_true", help="Also serve the MindMap web app static files")
    parser.add_argument("--preload", action="store_true", help="Eagerly load KittenTTS weights on startup")
    args = parser.parse_args()

    if args.preload:
        print(f"Preloading KittenTTS model '{args.model}'...")
        _, err = get_tts_model(args.model)
        if err:
            print(f"Warning: Could not preload KittenTTS ({err}). Will report offline until installed.")

    server = ThreadingHTTPServer((args.host, args.port), make_handler(args.model, args.serve_static))
    print(f"KittenTTS server listening on http://{args.host}:{args.port} (model: {args.model})")
    if args.serve_static:
        print(f"Serving web app from {_ROOT_DIR} at http://{args.host}:{args.port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down KittenTTS server.")
        server.server_close()


if __name__ == "__main__":
    main()
