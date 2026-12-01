/* ==========================================================================
   KittenTTS Frontend Client & Fallback Manager (js/tts.js)
   Connects to local KittenTTS server (/api/tts/* or http://127.0.0.1:8091),
   caches generated WAV ObjectURLs, and falls back to browser Web Speech API.
   ========================================================================== */

(function (global) {
  'use strict';

  const DEFAULT_BASE_URL = 'http://127.0.0.1:8091';
  const MAX_CACHE = 40;

  const KITTEN_VOICES = [
    { id: 'Bella', label: 'Bella (Female)' },
    { id: 'Luna', label: 'Luna (Female)' },
    { id: 'Rosie', label: 'Rosie (Female)' },
    { id: 'Kiki', label: 'Kiki (Female)' },
    { id: 'Bruno', label: 'Bruno (Male)' },
    { id: 'Hugo', label: 'Hugo (Male)' },
    { id: 'Jasper', label: 'Jasper (Male)' },
    { id: 'Leo', label: 'Leo (Male)' }
  ];

  const audioCache = new Map();
  let activeAudio = null;
  let activeAbortController = null;
  let resolvedBaseUrl = null;
  let lastAvailable = null;

  function buildCacheKey(text, voice, speed) {
    const cleanText = String(text || '').trim();
    const cleanVoice = String(voice || 'Bella').trim() || 'Bella';
    const cleanSpeed = Number.isFinite(Number(speed)) ? Number(speed).toFixed(2) : '1.00';
    return `${cleanVoice}|${cleanSpeed}|${cleanText}`;
  }

  function isHttpOrigin() {
    return typeof window !== 'undefined' &&
      window.location &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:');
  }

  function resolveEndpoint(path, customBaseUrl) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const custom = String(customBaseUrl || '').trim().replace(/\/+$/, '');
    if (custom) return custom + cleanPath;
    if (resolvedBaseUrl !== null) {
      return resolvedBaseUrl ? resolvedBaseUrl + cleanPath : cleanPath;
    }
    if (isHttpOrigin()) return cleanPath;
    return DEFAULT_BASE_URL + cleanPath;
  }

  async function fetchWithTimeout(url, init, timeoutMs) {
    if (typeof fetch !== 'function') {
      throw new Error('Fetch API is not available.');
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 2500);
    const merged = Object.assign({}, init || {}, { signal: ctrl.signal });
    try {
      return await fetch(url, merged);
    } finally {
      clearTimeout(timer);
    }
  }

  async function probeStatusUrl(url) {
    const res = await fetchWithTimeout(url, { method: 'GET' }, 2500);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return {
      available: Boolean(data && data.available),
      model: (data && data.model) || 'KittenML/kitten-tts-mini-0.8',
      voices: Array.isArray(data && data.voices) && data.voices.length
        ? data.voices
        : KITTEN_VOICES.map(v => v.id),
      error: (data && data.error) || ''
    };
  }

  async function checkKittenStatus(customBaseUrl) {
    const custom = String(customBaseUrl || '').trim().replace(/\/+$/, '');
    const candidates = [];
    if (custom) {
      candidates.push({ base: custom, url: `${custom}/api/tts/status` });
    } else if (isHttpOrigin()) {
      candidates.push({ base: '', url: '/api/tts/status' });
      candidates.push({ base: DEFAULT_BASE_URL, url: `${DEFAULT_BASE_URL}/api/tts/status` });
    } else {
      candidates.push({ base: DEFAULT_BASE_URL, url: `${DEFAULT_BASE_URL}/api/tts/status` });
    }

    let lastErr = '';
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      try {
        const status = await probeStatusUrl(cand.url);
        if (status.available) {
          resolvedBaseUrl = cand.base;
          lastAvailable = true;
          return Object.assign({}, status, { baseUrl: cand.base });
        }
        lastErr = status.error || 'KittenTTS model not loaded';
      } catch (err) {
        lastErr = err && err.message ? err.message : 'KittenTTS server unreachable';
      }
    }

    lastAvailable = false;
    return {
      available: false,
      model: '',
      voices: KITTEN_VOICES.map(v => v.id),
      baseUrl: custom || (isHttpOrigin() ? '' : DEFAULT_BASE_URL),
      error: lastErr || 'KittenTTS server offline'
    };
  }

  function clearCache() {
    audioCache.forEach(url => {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }
    });
    audioCache.clear();
  }

  async function synthesizeKitten(text, options) {
    const opts = options || {};
    const cleanText = String(text || '').trim();
    if (!cleanText) throw new Error('Empty text');

    const voice = String(opts.voice || 'Bella').trim() || 'Bella';
    const speed = typeof opts.rate === 'number' ? opts.rate : 1.0;
    const key = buildCacheKey(cleanText, voice, speed);

    if (audioCache.has(key)) {
      const existing = audioCache.get(key);
      audioCache.delete(key);
      audioCache.set(key, existing);
      return { audioUrl: existing, cached: true };
    }

    if (activeAbortController) {
      try { activeAbortController.abort(); } catch (_) {}
    }
    activeAbortController = new AbortController();
    const signal = activeAbortController.signal;

    const endpoint = resolveEndpoint('/api/tts/speak', opts.baseUrl);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, voice, speed }),
      signal
    });

    if (!res.ok) {
      let msg = `KittenTTS HTTP ${res.status}`;
      try {
        const errData = await res.json();
        if (errData && errData.error) msg = errData.error;
      } catch (_) {}
      throw new Error(msg);
    }

    const blob = await res.blob();
    const audioUrl = URL.createObjectURL(blob);

    if (audioCache.size >= MAX_CACHE) {
      const oldestKey = audioCache.keys().next().value;
      const oldestUrl = audioCache.get(oldestKey);
      audioCache.delete(oldestKey);
      if (oldestUrl && typeof URL.revokeObjectURL === 'function') {
        try { URL.revokeObjectURL(oldestUrl); } catch (_) {}
      }
    }
    audioCache.set(key, audioUrl);
    lastAvailable = true;

    return { audioUrl, cached: false };
  }

  function stop() {
    if (activeAbortController) {
      try { activeAbortController.abort(); } catch (_) {}
      activeAbortController = null;
    }
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch (_) {}
      activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function speakWithBrowser(text, opts) {
    const clean = String(text || '').replace(/[＋−+·]/g, ' ').trim();
    if (!clean) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (typeof opts.onError === 'function') opts.onError(new Error('Web Speech API unavailable'));
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      const targetLang = opts.accent || 'en-US';
      utter.lang = targetLang;
      utter.rate = typeof opts.rate === 'number' ? opts.rate : 0.95;

      const voices = typeof window.speechSynthesis.getVoices === 'function'
        ? window.speechSynthesis.getVoices()
        : [];
      if (voices && voices.length) {
        const exact = voices.find(v => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase());
        const prefix = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(targetLang.slice(0, 2).toLowerCase()));
        if (exact) utter.voice = exact;
        else if (prefix) utter.voice = prefix;
      }

      if (typeof opts.onStart === 'function') utter.onstart = opts.onStart;
      if (typeof opts.onEnd === 'function') utter.onend = opts.onEnd;
      if (typeof opts.onError === 'function') utter.onerror = opts.onError;

      window.speechSynthesis.speak(utter);
    } catch (err) {
      if (typeof opts.onError === 'function') opts.onError(err);
    }
  }

  async function speak(text, options) {
    const opts = options || {};
    const engine = opts.engine || 'auto';
    stop();

    const shouldTryKitten = engine === 'kitten' || (engine === 'auto' && lastAvailable !== false);
    if (!shouldTryKitten) {
      speakWithBrowser(text, opts);
      return { engine: 'browser' };
    }

    if (typeof opts.onLoading === 'function') opts.onLoading(true);
    try {
      const { audioUrl } = await synthesizeKitten(text, opts);
      if (typeof opts.onLoading === 'function') opts.onLoading(false);

      const audio = new Audio(audioUrl);
      activeAudio = audio;
      audio.onplay = () => {
        if (typeof opts.onStart === 'function') opts.onStart();
      };
      audio.onended = () => {
        if (activeAudio === audio) activeAudio = null;
        if (typeof opts.onEnd === 'function') opts.onEnd();
      };
      audio.onerror = (err) => {
        if (activeAudio === audio) activeAudio = null;
        if (typeof opts.onError === 'function') opts.onError(err);
      };
      await audio.play();
      return { engine: 'kitten' };
    } catch (err) {
      if (typeof opts.onLoading === 'function') opts.onLoading(false);
      if (err && err.name === 'AbortError') {
        return { engine: 'aborted' };
      }
      lastAvailable = false;
      if (engine === 'auto') {
        if (typeof opts.onFallback === 'function') opts.onFallback(err);
        speakWithBrowser(text, opts);
        return { engine: 'browser' };
      }
      if (typeof opts.onError === 'function') opts.onError(err);
      return { engine: 'error' };
    }
  }

  const api = {
    DEFAULT_BASE_URL,
    KITTEN_VOICES,
    buildCacheKey,
    resolveEndpoint,
    checkKittenStatus,
    synthesizeKitten,
    speak,
    stop,
    clearCache
  };

  global.MMTts = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : global);
