/* ==========================================================================
   Main Application Controller (js/app.js)
   Connects Mind Map Canvas, Vocabulary Inspector, Flashcards, Quiz Studio,
   Spaced Repetition Dashboard, VSTEP Outlines, 14-Day Study Plan, and AI Tools.
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    TOPICS: 'vstep-mm-topics-v3',
    OUTLINES: 'vstep-outlines-v1',
    PLAN: 'vstep-b2-plan-done-v1',
    THEME: 'vstep-theme-v1',
    LANG_MODE: 'vstep-lang-mode-v1'
  };

  const state = {
    topics: [],
    activeTopicId: null,
    selectedNodeId: null,
    activeView: 'mindmap', // 'mindmap' | 'flashcards' | 'quiz' | 'srs' | 'outlines' | 'plan'
    layoutMode: 'mindmap', // 'mindmap' | 'tree' | 'vertical'
    languageMode: 'both', // 'both' | 'en' | 'vi'
    searchQuery: '',
    // Viewport Transform
    panX: 0,
    panY: 0,
    zoom: 1,
    // Connect mode
    connectingFromId: null,
    // Undo / Redo Stacks
    undoStack: [],
    redoStack: [],
    // Flashcards state
    fcDeck: [],
    fcIndex: 0,
    fcFlipped: false,
    fcTopicFilter: 'all',
    fcStatusFilter: 'all',
    fcDirection: 'en-vi',
    // Quiz state
    quizMode: 'mixed', // 'mixed' | 'mcq-en-vi' | 'mcq-vi-en' | 'fill-blank' | 'listening' | 'matching'
    quizTopicFilter: 'all',
    quizBranchFilter: null,
    quizQuestions: [],
    quizIndex: 0,
    quizScore: 0,
    quizAnswered: false,
    matchingRound: null,
    matchingSelectedTile: null,
    matchingMatchedIds: [],
    // VSTEP Outlines & Plan
    outlineSkill: 'speaking',
    outlinePart: 'p1',
    outlineValues: {},
    planDone: {},
    // Speaking & Writing Generator state
    answerGenTab: 'speaking',
    answerGenResult: null,
    // Shadowing & Dictation state
    sdMode: 'shadowing', // 'shadowing' | 'dictation'
    sdTopicFilter: 'all',
    sdContentType: 'sentences', // 'sentences' | 'vocab' | 'all'
    sdStatusFilter: 'all',
    sdSpeed: 0.95,
    sdAccent: 'en-US',
    sdItems: [],
    sdIndex: 0,
    sdShowScript: true,
    sdShowVi: true,
    sdAutoLoop: false,
    sdLoopTimer: null,
    sdIsSpeaking: false,
    sdReplayCount: 0,
    sdDictationInput: '',
    sdDictationHintLevel: 0,
    sdDictationRevealed: false,
    sdLastResult: null,
    sdTranscript: '',
    sdIsListening: false,
    sdRecognition: null,
    sdIsRecording: false,
    sdMediaRecorder: null,
    sdRecordedChunks: [],
    sdRecordedAudioUrl: null,
    sdSessionScores: [],
    // KittenTTS state
    sdTtsEngine: 'auto', // 'auto' | 'kitten' | 'browser'
    sdKittenVoice: 'Bella',
    sdKittenStatus: 'checking', // 'checking' | 'online' | 'offline'
    sdKittenModel: '',
    sdKittenVoices: [],
    sdKittenBaseUrl: '',
    sdKittenError: '',
    sdShowTtsSetup: false,
    sdIsLoadingAudio: false
  };

  /* Utility Helpers */
  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function highlightTextWithCollocations(text, collocations) {
    const raw = String(text || '');
    if (!raw) return '';
    const terms = Array.isArray(collocations)
      ? collocations.map(c => String(c || '').trim()).filter(c => c.length >= 3)
      : [];
    if (!terms.length) return esc(raw);

    const uniqueTerms = Array.from(new Set(terms)).sort((a, b) => b.length - a.length);
    const escapedTerms = uniqueTerms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const rx = new RegExp(`(${escapedTerms.join('|')})`, 'gi');

    let out = '';
    let lastIndex = 0;
    let match;
    while ((match = rx.exec(raw)) !== null) {
      if (match.index > lastIndex) {
        out += esc(raw.slice(lastIndex, match.index));
      }
      out += `<mark class="mm-vocab-highlight">${esc(match[0])}</mark>`;
      lastIndex = match.index + match[0].length;
      if (match[0].length === 0) break;
    }
    if (lastIndex < raw.length) {
      out += esc(raw.slice(lastIndex));
    }
    return out;
  }

  function uid(prefix) {
    return (prefix || 'n') + '_' + Math.random().toString(36).slice(2, 9);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* Audio Pronunciation (Web Speech API) */
  function speakText(text, lang, options) {
    if (!text) return;
    const opts = options || {};
    const clean = String(text).replace(/[＋−+·]/g, ' ').trim();
    if (!('speechSynthesis' in window)) {
      showToast('Audio speech synthesis is not supported in this browser.');
      if (typeof opts.onError === 'function') opts.onError();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      const targetLang = lang || 'en-US';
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
    } catch (e) {
      showToast('Could not play pronunciation audio.');
      if (typeof opts.onError === 'function') opts.onError(e);
    }
  }

  /* Data Loading & Persistence */
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.TOPICS));
      if (Array.isArray(saved) && saved.length > 0) {
        state.topics = MMData.normalizeTopics(saved);
      } else {
        state.topics = clone(MMData.STARTER_TOPICS);
      }
    } catch (_) {
      state.topics = clone(MMData.STARTER_TOPICS);
    }

    try {
      state.outlineValues = JSON.parse(localStorage.getItem(STORAGE_KEYS.OUTLINES)) || {};
    } catch (_) {
      state.outlineValues = {};
    }

    try {
      state.planDone = JSON.parse(localStorage.getItem(STORAGE_KEYS.PLAN)) || {};
    } catch (_) {
      state.planDone = {};
    }

    try {
      const savedLang = localStorage.getItem(STORAGE_KEYS.LANG_MODE);
      if (['both', 'en', 'vi'].includes(savedLang)) {
        state.languageMode = savedLang;
      }
    } catch (_) {}

    state.activeTopicId = state.topics[0]?.id || null;
    const activeTopic = getActiveTopic();
    if (activeTopic) {
      MMCanvas.computeAutoLayout(activeTopic.root, state.layoutMode, true);
      state.selectedNodeId = activeTopic.root.id;
    }
  }

  function saveTopics(statusLabel) {
    try {
      localStorage.setItem(STORAGE_KEYS.TOPICS, JSON.stringify(state.topics));
      const badge = document.getElementById('saveStatusBadge');
      if (badge) {
        badge.textContent = statusLabel || 'Saved';
        setTimeout(() => { badge.textContent = 'Auto-saved'; }, 1200);
      }
    } catch (_) {
      showToast('Warning: Local storage is full or restricted.');
    }
    updateGlobalBadges();
  }

  function pushUndoSnapshot(label) {
    state.undoStack.push({
      label: label || 'Edit',
      topics: clone(state.topics),
      activeTopicId: state.activeTopicId,
      selectedNodeId: state.selectedNodeId
    });
    if (state.undoStack.length > 35) state.undoStack.shift();
    state.redoStack = [];
    updateUndoRedoButtons();
  }

  function undo() {
    if (!state.undoStack.length) return;
    state.redoStack.push({
      topics: clone(state.topics),
      activeTopicId: state.activeTopicId,
      selectedNodeId: state.selectedNodeId
    });
    const snap = state.undoStack.pop();
    state.topics = snap.topics;
    state.activeTopicId = snap.activeTopicId;
    state.selectedNodeId = snap.selectedNodeId;
    saveTopics('Undone');
    updateUndoRedoButtons();
    renderAll();
    showToast('Undo applied');
  }

  function redo() {
    if (!state.redoStack.length) return;
    state.undoStack.push({
      topics: clone(state.topics),
      activeTopicId: state.activeTopicId,
      selectedNodeId: state.selectedNodeId
    });
    const snap = state.redoStack.pop();
    state.topics = snap.topics;
    state.activeTopicId = snap.activeTopicId;
    state.selectedNodeId = snap.selectedNodeId;
    saveTopics('Redone');
    updateUndoRedoButtons();
    renderAll();
    showToast('Redo applied');
  }

  function updateUndoRedoButtons() {
    const uBtn = document.getElementById('undoBtn');
    const rBtn = document.getElementById('redoBtn');
    if (uBtn) uBtn.disabled = state.undoStack.length === 0;
    if (rBtn) rBtn.disabled = state.redoStack.length === 0;
  }

  /* Topic & Node Lookup Helpers */
  function getActiveTopic() {
    return state.topics.find(t => t.id === state.activeTopicId) || state.topics[0] || null;
  }

  function findNodeInTree(root, nodeId, parent) {
    if (!root) return null;
    if (root.id === nodeId) return { node: root, parent: parent || null };
    const kids = root.children || [];
    for (let i = 0; i < kids.length; i++) {
      const found = findNodeInTree(kids[i], nodeId, root);
      if (found) return found;
    }
    return null;
  }

  function findNodeAcrossTopics(nodeId) {
    for (let i = 0; i < state.topics.length; i++) {
      const t = state.topics[i];
      const res = findNodeInTree(t.root, nodeId, null);
      if (res) return { node: res.node, parent: res.parent, topic: t };
    }
    return null;
  }

  /* ========================================================================
     Left Sidebar Rendering (Topics & Overall Progress)
     ======================================================================== */
  function renderSidebar() {
    const vocabListEl = document.getElementById('vocabTopicList');
    const strategyListEl = document.getElementById('strategyTopicList');
    if (!vocabListEl || !strategyListEl) return;

    const vocabTopics = state.topics.filter(t => t.category !== 'strategy');
    const strategyTopics = state.topics.filter(t => t.category === 'strategy');

    function topicButtonHtml(t) {
      const isActive = t.id === state.activeTopicId;
      const stats = MMSrs.getLearningStats([t]);
      const val = MMData.validateTopicMindMap(t);
      return `
        <div class="topic-item ${isActive ? 'active' : ''}" data-select-topic="${esc(t.id)}" role="button" tabindex="0" aria-current="${isActive ? 'true' : 'false'}">
          <span class="topic-icon">${esc(t.icon || '🗺️')}</span>
          <div class="topic-info">
            <span class="topic-name">${esc(t.name)}</span>
            <span class="topic-meta">
              <span>${esc(t.level || 'B2')}</span>
              <span>· ${stats.total} nodes</span>
              <span class="topic-status-pill ${val.status}" style="padding:0 5px;font-size:9px">${val.valid ? '✓' : '⚠ Incomplete'}</span>
            </span>
          </div>
          <div class="topic-actions-mini">
            <button class="mm-quick-btn" data-delete-topic="${esc(t.id)}" title="Delete topic" aria-label="Delete topic">×</button>
          </div>
        </div>
      `;
    }

    vocabListEl.innerHTML = vocabTopics.map(topicButtonHtml).join('');
    strategyListEl.innerHTML = strategyTopics.map(topicButtonHtml).join('');

    document.querySelectorAll('[data-select-topic]').forEach(el => {
      const handler = (e) => {
        if (e.target.closest('[data-delete-topic]')) return;
        const tId = el.getAttribute('data-select-topic');
        selectTopic(tId);
      };
      el.onclick = handler;
      el.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handler(e);
        }
      };
    });

    document.querySelectorAll('[data-delete-topic]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const tId = btn.getAttribute('data-delete-topic');
        deleteTopic(tId);
      };
    });

    updateGlobalBadges();
  }

  function updateGlobalBadges() {
    const stats = MMSrs.getLearningStats(state.topics);
    const dueBadge = document.getElementById('navDueBadge');
    if (dueBadge) {
      dueBadge.textContent = stats.dueCount;
      dueBadge.style.display = stats.dueCount > 0 ? 'inline-block' : 'none';
    }

    const footerStats = document.getElementById('sidebarProgressSummary');
    if (footerStats) {
      const total = Math.max(1, stats.total);
      const kPct = Math.round((stats.known / total) * 100);
      const lPct = Math.round((stats.learning / total) * 100);
      const dPct = Math.round((stats.difficult / total) * 100);
      footerStats.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700">
          <span>Vocabulary Mastery</span>
          <span style="color:var(--accent-mint)">${stats.masteryPercent}% (${stats.known}/${stats.total})</span>
        </div>
        <div class="progress-mini-bar" title="${stats.known} known, ${stats.learning} learning, ${stats.difficult} difficult">
          <span class="progress-seg-known" style="width:${kPct}%"></span>
          <span class="progress-seg-learning" style="width:${lPct}%"></span>
          <span class="progress-seg-difficult" style="width:${dPct}%"></span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--ink-muted)">
          <span>🟢 ${stats.known} Known</span>
          <span>🟡 ${stats.learning} Learning</span>
          <span>🔴 ${stats.difficult} Hard</span>
        </div>
      `;
    }
  }

  function selectTopic(topicId) {
    const topic = state.topics.find(t => t.id === topicId);
    if (!topic) return;
    state.activeTopicId = topic.id;
    MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
    state.selectedNodeId = topic.root.id;
    if (state.activeView !== 'mindmap') {
      switchView('mindmap');
    }
    fitCanvasToViewport();
    renderAll();
  }

  function saveNodeAsFlashcard(nodeId, forceState) {
    const found = findNodeAcrossTopics(nodeId);
    if (!found) return;
    const nextSaved = typeof forceState === 'boolean' ? forceState : !found.node.savedAsFlashcard;
    found.node.savedAsFlashcard = nextSaved;
    if (nextSaved && (found.node.status || 'new') === 'new') {
      found.node.status = 'learning';
    }
    saveTopics(nextSaved ? 'Flashcard saved' : 'Flashcard removed');
    renderMindMapCanvas();
    renderInspector();
    showToast(nextSaved ? `★ Saved "${found.node.title}" as flashcard!` : 'Removed from saved flashcards');
  }

  function handleTopicRepair() {
    const topic = getActiveTopic();
    if (!topic) return;
    pushUndoSnapshot('Auto-repair mind map');
    const repaired = MMAi.autoRepairTopicMindMap(topic, { level: topic.level || 'B2', topicPrompt: topic.name });
    const idx = state.topics.findIndex(t => t.id === topic.id);
    if (idx !== -1) state.topics[idx] = repaired;
    MMCanvas.computeAutoLayout(repaired.root, state.layoutMode, true);
    state.selectedNodeId = repaired.root.id;
    saveTopics('Repaired');
    fitCanvasToViewport();
    renderAll();
    showToast('✓ Repaired missing sections & verified complete structure!');
  }

  function deleteTopic(topicId) {
    if (state.topics.length <= 1) {
      showToast('At least one topic must remain in your workspace.');
      return;
    }
    const t = state.topics.find(x => x.id === topicId);
    if (!t || !confirm(`Delete topic "${t.name}" and all its branches?`)) return;
    pushUndoSnapshot('Delete topic');
    state.topics = state.topics.filter(x => x.id !== topicId);
    if (state.activeTopicId === topicId) {
      state.activeTopicId = state.topics[0].id;
      state.selectedNodeId = state.topics[0].root.id;
    }
    saveTopics();
    renderAll();
    showToast('Topic deleted');
  }

  /* ========================================================================
     Interactive Mind Map Canvas Rendering & Drag/Pan/Zoom
     ======================================================================== */
  function applyViewportTransform() {
    const layer = document.getElementById('mmTransformLayer');
    const zoomLabel = document.getElementById('zoomPercentLabel');
    if (layer) {
      layer.style.transform = `translate(${Math.round(state.panX)}px, ${Math.round(state.panY)}px) scale(${state.zoom.toFixed(3)})`;
    }
    if (zoomLabel) {
      zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
    }
  }

  function fitCanvasToViewport() {
    const viewport = document.getElementById('mmViewport');
    const topic = getActiveTopic();
    if (!viewport || !topic || !topic.root) return;

    const vw = viewport.clientWidth || 800;
    const vh = viewport.clientHeight || 600;
    const rx = typeof topic.root.x === 'number' ? topic.root.x : (MMCanvas.CANVAS_CENTER_X - MMCanvas.ROOT_W / 2);
    const ry = typeof topic.root.y === 'number' ? topic.root.y : (MMCanvas.CANVAS_CENTER_Y - MMCanvas.NODE_H_EST / 2);

    state.zoom = 0.92;
    state.panX = (vw / 2) - (rx + MMCanvas.ROOT_W / 2) * state.zoom;
    state.panY = (vh / 2) - (ry + MMCanvas.NODE_H_EST / 2) * state.zoom;
    applyViewportTransform();
  }

  function focusNodeOnCanvas(nodeId) {
    const found = findNodeAcrossTopics(nodeId);
    if (!found) return;
    if (found.topic.id !== state.activeTopicId) {
      state.activeTopicId = found.topic.id;
    }
    // Expand any collapsed ancestors
    function expandAncestors(curr, targetId) {
      if (!curr) return false;
      if (curr.id === targetId) return true;
      for (const child of (curr.children || [])) {
        if (expandAncestors(child, targetId)) {
          curr.collapsed = false;
          return true;
        }
      }
      return false;
    }
    expandAncestors(found.topic.root, nodeId);
    MMCanvas.computeAutoLayout(found.topic.root, state.layoutMode, false);

    state.selectedNodeId = nodeId;
    if (state.activeView !== 'mindmap') {
      switchView('mindmap');
    }

    const viewport = document.getElementById('mmViewport');
    if (viewport && typeof found.node.x === 'number') {
      const vw = viewport.clientWidth || 800;
      const vh = viewport.clientHeight || 600;
      state.panX = (vw / 2) - (found.node.x + MMCanvas.NODE_W / 2) * state.zoom;
      state.panY = (vh / 2) - (found.node.y + MMCanvas.NODE_H_EST / 2) * state.zoom;
      applyViewportTransform();
    }
    renderAll();
  }

  function renderMindMapCanvas() {
    const topic = getActiveTopic();
    const nodesLayer = document.getElementById('mmNodesLayer');
    const svgLayer = document.getElementById('mmSvgLayer');
    const banner = document.getElementById('connectModeBanner');
    if (!topic || !nodesLayer || !svgLayer) return;

    const validation = MMData.validateTopicMindMap(topic);
    const valBadge = document.getElementById('topicValidationBadge');
    if (valBadge) {
      valBadge.className = `topic-status-pill ${validation.status}`;
      valBadge.textContent = validation.valid
        ? `✓ Complete (${validation.stats.totalArguments} args · ${validation.stats.totalCwerNodes} nodes)`
        : `⚠ Incomplete (${validation.errors.length} issue${validation.errors.length === 1 ? '' : 's'}) · Repair`;
      valBadge.title = validation.valid
        ? 'All mandatory Advantage/Disadvantage & Claim/Why/Example/Result checks pass.'
        : validation.errors.join(' | ');
      valBadge.style.cursor = validation.valid ? 'default' : 'pointer';
      valBadge.onclick = validation.valid ? null : handleTopicRepair;
    }

    const cefrSel = document.getElementById('topicCefrSelect');
    if (cefrSel && MMAi.CEFR_LEVELS.includes(topic.level)) {
      cefrSel.value = topic.level;
    }
    const langSel = document.getElementById('langModeSelect');
    if (langSel) {
      langSel.value = state.languageMode;
    }

    // Ensure coordinates exist
    if (typeof topic.root.x !== 'number' || typeof topic.root.y !== 'number') {
      MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
    }

    if (banner) {
      banner.classList.toggle('active', Boolean(state.connectingFromId));
    }

    const visibleNodes = [];
    const visibleEdges = [];
    const boxMap = {};

    function walk(node, depth) {
      const dim = MMCanvas.getNodeDimensions(node, depth);
      const w = dim.w;
      const h = dim.h;
      const x = typeof node.x === 'number' ? node.x : MMCanvas.CANVAS_CENTER_X;
      const y = typeof node.y === 'number' ? node.y : MMCanvas.CANVAS_CENTER_Y;
      const box = { id: node.id, node, depth, x, y, w, h };
      visibleNodes.push(box);
      boxMap[node.id] = box;

      if (!node.collapsed && Array.isArray(node.children)) {
        for (let i = 0; i < node.children.length; i++) {
          const child = node.children[i];
          walk(child, depth + 1);
          if (boxMap[child.id]) {
            const edgeTone = child.branchGroup === 'advantages'
              ? 'mint'
              : (child.branchGroup === 'disadvantages' ? 'coral' : (child.tone || node.tone || 'blue'));
            visibleEdges.push({
              from: box,
              to: boxMap[child.id],
              tone: edgeTone
            });
          }
        }
      }
    }

    walk(topic.root, 0);

    // Render SVG Bezier Connectors + Custom Cross-Links
    let svgHtml = '';
    for (let i = 0; i < visibleEdges.length; i++) {
      const edge = visibleEdges[i];
      const pathD = MMCanvas.buildBezierPath(edge.from, edge.to, state.layoutMode);
      svgHtml += `<path class="mm-edge" data-tone="${esc(edge.tone)}" d="${pathD}" />`;
    }

    const conns = topic.connections || [];
    for (let i = 0; i < conns.length; i++) {
      const c = conns[i];
      const a = boxMap[c.from];
      const b = boxMap[c.to];
      if (!a || !b) continue;
      const ax = a.x + a.w / 2;
      const ay = a.y + a.h / 2;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2 - 14;
      const d = `M ${ax} ${ay} Q ${mx} ${my}, ${bx} ${by}`;
      svgHtml += `
        <g data-conn-id="${esc(c.id)}">
          <path class="mm-cross-link" d="${d}" title="Click to remove connection" />
          <text class="mm-cross-label" x="${mx}" y="${my}" text-anchor="middle">${esc(c.label || 'related')}</text>
        </g>
      `;
    }
    svgLayer.innerHTML = svgHtml;

    svgLayer.querySelectorAll('[data-conn-id]').forEach(g => {
      g.onclick = (e) => {
        e.stopPropagation();
        const cid = g.getAttribute('data-conn-id');
        if (confirm('Remove this cross-connection between nodes?')) {
          pushUndoSnapshot('Remove connection');
          topic.connections = (topic.connections || []).filter(x => x.id !== cid);
          saveTopics();
          renderMindMapCanvas();
          renderInspector();
        }
      };
    });

    // Render HTML Node Cards
    const q = state.searchQuery.toLowerCase().trim();
    const showEn = state.languageMode === 'both' || state.languageMode === 'en';
    const showVi = state.languageMode === 'both' || state.languageMode === 'vi';
    let nodesHtml = '';
    for (let i = 0; i < visibleNodes.length; i++) {
      const b = visibleNodes[i];
      const n = b.node;
      const isSelected = n.id === state.selectedNodeId;
      const isRoot = b.depth === 0;
      const isDepth1 = b.depth === 1;
      const isMatch = q.length > 0 && (
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.vi && n.vi.toLowerCase().includes(q)) ||
        (n.note && n.note.toLowerCase().includes(q))
      );

      const hasKids = Array.isArray(n.children) && n.children.length > 0;
      const foldSymbol = n.collapsed ? `+${n.children.length}` : '−';
      const collocs = Array.isArray(n.collocations) ? n.collocations : [];
      const enHtml = highlightTextWithCollocations(n.title, collocs);
      const isStep = ['claim', 'why', 'example', 'result'].includes(n.nodeType);

      nodesHtml += `
        <article
          class="mm-node ${isRoot ? 'is-root' : ''} ${isDepth1 ? 'depth-1' : ''} ${isSelected ? 'selected' : ''} ${isMatch ? 'search-match' : ''}"
          data-node-id="${esc(n.id)}"
          data-tone="${esc(n.tone || 'blue')}"
          data-node-type="${esc(n.nodeType || 'vocab')}"
          data-branch-group="${esc(n.branchGroup || '')}"
          style="left:${b.x}px;top:${b.y}px;width:${b.w}px"
          tabindex="0"
          role="treeitem"
          aria-selected="${isSelected ? 'true' : 'false'}"
        >
          <div class="mm-node-quick">
            <button class="mm-quick-btn" data-node-audio="${esc(n.id)}" title="Pronounce (Audio)" aria-label="Pronounce">🔊</button>
            <button class="mm-quick-btn ${n.savedAsFlashcard ? 'saved-fc' : ''}" data-node-save-fc="${esc(n.id)}" title="Save vocabulary as flashcard" aria-label="Save Flashcard">${n.savedAsFlashcard ? '★' : '☆'}</button>
            <button class="mm-quick-btn" data-node-add="${esc(n.id)}" title="Add child node" aria-label="Add child">＋</button>
            <button class="mm-quick-btn" data-node-edit="${esc(n.id)}" title="Edit node" aria-label="Edit">✎</button>
            <button class="mm-quick-btn" data-node-connect="${esc(n.id)}" title="Connect to another node" aria-label="Connect">🔗</button>
            ${!isRoot ? `<button class="mm-quick-btn" data-node-dup="${esc(n.id)}" title="Duplicate node" aria-label="Duplicate">⧉</button>` : ''}
            ${!isRoot ? `<button class="mm-quick-btn" data-node-del="${esc(n.id)}" title="Delete node" aria-label="Delete">×</button>` : ''}
          </div>
          ${isStep ? `
            <div class="mm-step-row">
              <span class="mm-step-badge" data-step="${esc(n.nodeType)}">${esc(n.icon || '')} ${esc(n.stepLabel || n.nodeType)}</span>
              <span class="mm-node-badges">
                ${n.level ? `<span class="mm-level-tag">${esc(n.level)}</span>` : ''}
                <span class="mm-status-dot" data-status="${esc(n.status || 'new')}" title="Status: ${esc(n.status || 'new')}"></span>
              </span>
            </div>
          ` : ''}
          <div class="mm-node-top">
            <span class="mm-node-word">${showEn ? `${(!isStep && n.icon) ? esc(n.icon) + ' ' : ''}${enHtml}` : esc(n.vi || n.title)}</span>
            ${!isStep ? `
              <span class="mm-node-badges">
                ${n.level ? `<span class="mm-level-tag">${esc(n.level)}</span>` : ''}
                <span class="mm-status-dot" data-status="${esc(n.status || 'new')}" title="Status: ${esc(n.status || 'new')}"></span>
              </span>
            ` : ''}
          </div>
          ${(showEn && showVi && n.vi) ? `<div class="mm-node-vi">${esc(n.vi)}</div>` : ''}
          ${(n.ipa || n.pos) ? `<div class="mm-node-ipa"><span>${esc(n.ipa)}</span>${n.pos ? `<span class="mm-pos-tag">${esc(n.pos)}</span>` : ''}</div>` : ''}
          ${collocs.length ? `<div class="mm-colloc-bar">${collocs.slice(0, 2).map(c => `<span class="mm-colloc-pill">${esc(c)}</span>`).join('')}</div>` : ''}
          ${hasKids ? `<button class="mm-fold-btn" data-node-fold="${esc(n.id)}" title="${n.collapsed ? 'Expand branch' : 'Collapse branch'}" aria-expanded="${!n.collapsed}">${foldSymbol}</button>` : ''}
        </article>
      `;
    }

    nodesLayer.innerHTML = nodesHtml;
    bindCanvasNodeEvents();
  }

  /* Bind Node Click, Quick Actions & Smooth Drag-and-Drop */
  function bindCanvasNodeEvents() {
    const nodesLayer = document.getElementById('mmNodesLayer');
    if (!nodesLayer) return;

    // Quick Action Buttons
    nodesLayer.querySelectorAll('[data-node-audio]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const found = findNodeAcrossTopics(btn.getAttribute('data-node-audio'));
        if (found) speakText(found.node.title, 'en-US');
      };
    });

    nodesLayer.querySelectorAll('[data-node-save-fc]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        saveNodeAsFlashcard(btn.getAttribute('data-node-save-fc'));
      };
    });

    nodesLayer.querySelectorAll('[data-node-add]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openNodeModal('add', btn.getAttribute('data-node-add'));
      };
    });

    nodesLayer.querySelectorAll('[data-node-edit]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openNodeModal('edit', btn.getAttribute('data-node-edit'));
      };
    });

    nodesLayer.querySelectorAll('[data-node-connect]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        startConnectionMode(btn.getAttribute('data-node-connect'));
      };
    });

    nodesLayer.querySelectorAll('[data-node-dup]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        duplicateNode(btn.getAttribute('data-node-dup'));
      };
    });

    nodesLayer.querySelectorAll('[data-node-del]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        deleteNode(btn.getAttribute('data-node-del'));
      };
    });

    nodesLayer.querySelectorAll('[data-node-fold]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        toggleNodeCollapse(btn.getAttribute('data-node-fold'));
      };
    });

    // Node Selection & Drag-and-Drop Positioning
    nodesLayer.querySelectorAll('.mm-node').forEach(card => {
      const nodeId = card.getAttribute('data-node-id');

      card.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          openNodeModal('edit', nodeId);
        } else if (e.key === 'Insert' || (e.key === 'Tab' && !e.shiftKey)) {
          e.preventDefault();
          openNodeModal('add', nodeId);
        } else if (e.key === 'Delete') {
          e.preventDefault();
          deleteNode(nodeId);
        }
      };

      card.onpointerdown = (e) => {
        if (e.target.closest('button')) return;
        e.stopPropagation();

        // If we are in connection mode, complete the cross-link!
        if (state.connectingFromId) {
          finishConnectionMode(nodeId);
          return;
        }

        state.selectedNodeId = nodeId;
        document.getElementById('rightInspector')?.classList.remove('collapsed');
        renderInspector();
        document.querySelectorAll('.mm-node.selected').forEach(el => el.classList.remove('selected'));
        card.classList.add('selected');

        const topic = getActiveTopic();
        const found = findNodeInTree(topic.root, nodeId, null);
        if (!found) return;

        const startClientX = e.clientX;
        const startClientY = e.clientY;
        let hasDragged = false;

        // Collect node and its descendants so dragging moves subtree smoothly (unless Alt key is held)
        const dragTargets = [];
        function collectDragSubtree(n) {
          dragTargets.push({ node: n, origX: n.x || 0, origY: n.y || 0 });
          if (!e.altKey && Array.isArray(n.children)) {
            n.children.forEach(collectDragSubtree);
          }
        }
        collectDragSubtree(found.node);

        card.setPointerCapture(e.pointerId);

        const onPointerMove = (moveEv) => {
          const dx = (moveEv.clientX - startClientX) / state.zoom;
          const dy = (moveEv.clientY - startClientY) / state.zoom;
          if (!hasDragged && Math.hypot(dx, dy) > 4) {
            hasDragged = true;
            pushUndoSnapshot('Move node');
            card.classList.add('dragging');
          }
          if (hasDragged) {
            dragTargets.forEach(t => {
              t.node.x = Math.round(t.origX + dx);
              t.node.y = Math.round(t.origY + dy);
            });
            renderMindMapCanvas();
          }
        };

        const onPointerUp = () => {
          card.removeEventListener('pointermove', onPointerMove);
          card.removeEventListener('pointerup', onPointerUp);
          card.classList.remove('dragging');
          if (hasDragged) {
            saveTopics('Position saved');
          }
        };

        card.addEventListener('pointermove', onPointerMove);
        card.addEventListener('pointerup', onPointerUp);
      };
    });
  }

  /* Viewport Pan and Wheel Zoom Initialization */
  function initCanvasViewportEvents() {
    const viewport = document.getElementById('mmViewport');
    if (!viewport) return;

    viewport.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.mm-node') || e.target.closest('.canvas-pill')) return;
      if (state.connectingFromId) {
        state.connectingFromId = null;
        renderMindMapCanvas();
        return;
      }

      viewport.classList.add('panning');
      const startX = e.clientX;
      const startY = e.clientY;
      const origPanX = state.panX;
      const origPanY = state.panY;

      const onMove = (me) => {
        state.panX = origPanX + (me.clientX - startX);
        state.panY = origPanY + (me.clientY - startY);
        applyViewportTransform();
      };

      const onUp = () => {
        viewport.classList.remove('panning');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      const newZoom = Math.min(2.4, Math.max(0.25, state.zoom * zoomFactor));

      // Zoom around cursor position
      state.panX = mouseX - ((mouseX - state.panX) / state.zoom) * newZoom;
      state.panY = mouseY - ((mouseY - state.panY) / state.zoom) * newZoom;
      state.zoom = newZoom;
      applyViewportTransform();
    }, { passive: false });
  }

  /* Node Operations: Collapse, Add, Edit, Duplicate, Delete, Connect */
  function toggleNodeCollapse(nodeId) {
    const topic = getActiveTopic();
    const found = findNodeInTree(topic?.root, nodeId, null);
    if (!found) return;
    found.node.collapsed = !found.node.collapsed;
    MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
    saveTopics();
    renderMindMapCanvas();
  }

  function setAllCollapsed(collapsed) {
    const topic = getActiveTopic();
    if (!topic) return;
    function walk(n, depth) {
      if (depth > 0 && n.children && n.children.length > 0) {
        n.collapsed = collapsed;
      }
      (n.children || []).forEach(c => walk(c, depth + 1));
    }
    walk(topic.root, 0);
    MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
    saveTopics();
    renderMindMapCanvas();
    showToast(collapsed ? 'Branches collapsed' : 'All branches expanded');
  }

  function duplicateNode(nodeId) {
    const topic = getActiveTopic();
    const found = findNodeInTree(topic?.root, nodeId, null);
    if (!found || !found.parent) {
      showToast('The central root node cannot be duplicated.');
      return;
    }
    pushUndoSnapshot('Duplicate node');
    function cloneWithFreshIds(n) {
      const copy = clone(n);
      copy.id = uid('n');
      copy.x = typeof n.x === 'number' ? n.x + 28 : null;
      copy.y = typeof n.y === 'number' ? n.y + 42 : null;
      copy.children = (copy.children || []).map(cloneWithFreshIds);
      return copy;
    }
    const duplicated = cloneWithFreshIds(found.node);
    duplicated.title = duplicated.title + ' (copy)';
    const idx = found.parent.children.findIndex(c => c.id === nodeId);
    found.parent.children.splice(idx + 1, 0, duplicated);
    MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
    state.selectedNodeId = duplicated.id;
    saveTopics();
    renderAll();
    showToast('Node duplicated');
  }

  function deleteNode(nodeId) {
    const topic = getActiveTopic();
    const found = findNodeInTree(topic?.root, nodeId, null);
    if (!found) return;
    if (!found.parent) {
      showToast('Cannot delete the central root topic node.');
      return;
    }
    const isRequiredStep = ['claim', 'why', 'example', 'result'].includes(found.node.nodeType);
    const confirmMsg = isRequiredStep
      ? `Delete required "${found.node.stepLabel || found.node.title}" node? Deleting a mandatory step will mark this mind map as Incomplete.`
      : `Delete "${found.node.title}" and any child nodes?`;
    if (!confirm(confirmMsg)) return;
    pushUndoSnapshot('Delete node');
    found.parent.children = found.parent.children.filter(c => c.id !== nodeId);
    topic.connections = (topic.connections || []).filter(c => c.from !== nodeId && c.to !== nodeId);
    state.selectedNodeId = found.parent.id;
    MMData.validateTopicMindMap(topic);
    MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
    saveTopics();
    renderAll();
    showToast(topic.status === 'incomplete' ? 'Node deleted — map marked Incomplete' : 'Node deleted');
  }

  function startConnectionMode(nodeId) {
    state.connectingFromId = nodeId;
    document.getElementById('mmViewport')?.classList.add('connecting');
    renderMindMapCanvas();
    showToast('Click any target node on the mind map to create a relationship link.');
  }

  function finishConnectionMode(targetId) {
    const fromId = state.connectingFromId;
    state.connectingFromId = null;
    document.getElementById('mmViewport')?.classList.remove('connecting');

    if (!fromId || fromId === targetId) {
      renderMindMapCanvas();
      return;
    }
    const topic = getActiveTopic();
    if (!topic) return;
    const label = prompt('Enter relationship label (e.g., "causes", "synonym of", "solved by", "contrasts with"):', 'related to');
    if (label === null) {
      renderMindMapCanvas();
      return;
    }
    pushUndoSnapshot('Connect nodes');
    topic.connections = topic.connections || [];
    topic.connections.push({
      id: uid('conn'),
      from: fromId,
      to: targetId,
      label: label.trim() || 'related to'
    });
    saveTopics();
    renderMindMapCanvas();
    renderInspector();
    showToast('Nodes connected!');
  }

  /* ========================================================================
     Right Panel: Vocabulary & Argument Detail Inspector
     ======================================================================== */
  function findArgumentContext(topic, found) {
    if (!topic || !found || !found.node) return null;
    const n = found.node;
    if (n.nodeType === 'argument') return n;
    if (['claim', 'why', 'example', 'result'].includes(n.nodeType) && found.parent && found.parent.nodeType === 'argument') {
      return found.parent;
    }
    return null;
  }

  function renderInspector() {
    const host = document.getElementById('inspectorContent');
    if (!host) return;

    const topic = getActiveTopic();
    const found = findNodeInTree(topic?.root, state.selectedNodeId, null) || (topic ? { node: topic.root, parent: null } : null);
    if (!found || !found.node) {
      host.innerHTML = `<div class="inspector-card" style="text-align:center;color:var(--ink-muted)">Click any node on the mind map to inspect its vocabulary details, pronunciation, examples, and learning progress.</div>`;
      return;
    }

    const validation = MMData.validateTopicMindMap(topic);
    const n = found.node;
    const isRoot = !found.parent;
    const examples = Array.isArray(n.examples) ? n.examples : [];
    const synonyms = Array.isArray(n.synonyms) ? n.synonyms : [];
    const antonyms = Array.isArray(n.antonyms) ? n.antonyms : [];
    const collocations = Array.isArray(n.collocations) ? n.collocations : [];
    const vocabEntries = Array.isArray(n.vocabEntries) && n.vocabEntries.length
      ? n.vocabEntries
      : collocations.map((c, idx) => ({ term: c, ipa: idx === 0 ? (n.ipa || '') : '', vi: idx === 0 ? (n.vi || '') : '' }));
    const srs = n.srs || {};
    const status = n.status || 'new';
    const relatedLinks = (topic.connections || []).filter(c => c.from === n.id || c.to === n.id);
    const argNode = findArgumentContext(topic, found);
    const isBranchOrTopic = ['topic', 'advantages', 'disadvantages'].includes(n.nodeType);

    const showEn = state.languageMode === 'both' || state.languageMode === 'en';
    const showVi = state.languageMode === 'both' || state.languageMode === 'vi';

    host.innerHTML = `
      ${!validation.valid ? `
        <div class="inspector-card" style="border-left:4px solid var(--accent-coral);background:var(--accent-coral-soft)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <strong style="color:var(--cat-coral-ink);font-size:12px">⚠️ Mind Map Incomplete (${validation.errors.length} issue${validation.errors.length === 1 ? '' : 's'})</strong>
            <button type="button" class="btn btn-sm btn-primary" id="inspRepairTopicBtn" style="height:26px;font-size:11px">🔧 Auto-Repair</button>
          </div>
          <ul style="margin:6px 0 0;padding-left:16px;font-size:11.5px;color:var(--cat-coral-ink)">
            ${validation.errors.slice(0, 4).map(err => `<li>${esc(err)}</li>`).join('')}
          </ul>
        </div>
      ` : `
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--ink-muted)">
          <span class="topic-status-pill complete">✓ Valid Structure (${validation.stats.advantagesCount} Pros · ${validation.stats.disadvantagesCount} Cons · ${validation.stats.totalCwerNodes} Steps)</span>
        </div>
      `}

      <div class="vocab-hero">
        <div class="vocab-hero-top">
          <div>
            ${n.stepLabel ? `<div style="margin-bottom:5px"><span class="mm-step-badge" data-step="${esc(n.nodeType)}">${esc(n.icon || '')} ${esc(n.stepLabel)}</span></div>` : ''}
            <h3 class="vocab-title">${showEn ? highlightTextWithCollocations(n.title, collocations) : esc(n.vi || n.title)}</h3>
            ${(showEn && showVi && n.vi) ? `<p class="vocab-vi">${esc(n.vi)}</p>` : ''}
            ${(!showEn && n.title) ? `<p class="vocab-vi" style="color:var(--ink-muted);font-size:12px">${esc(n.title)}</p>` : ''}
          </div>
          <span class="mm-level-tag" style="font-size:11.5px;padding:3px 8px">${esc(n.level || 'B2')}</span>
        </div>
        <div class="vocab-phonetics">
          ${n.ipa ? `<span class="ipa-pill">${esc(n.ipa)}</span>` : ''}
          ${n.pos ? `<span class="mm-pos-tag" style="font-size:11px;padding:3px 7px">${esc(n.pos)}</span>` : ''}
          <button class="audio-btn" id="inspectorSpeakBtn" type="button">🔊 Pronounce</button>
          <button class="btn btn-sm ${n.savedAsFlashcard ? 'btn-mint' : ''}" id="inspSaveFcBtn" type="button" style="height:28px;border-radius:99px">
            ${n.savedAsFlashcard ? '★ Saved Card' : '☆ Save Flashcard'}
          </button>
        </div>
      </div>

      ${argNode ? `
        <div class="inspector-section">
          <span class="inspector-label">
            <span>4-Step Logical Argument</span>
            <button type="button" class="btn btn-sm" id="inspSpeakArgBtn" style="height:22px;font-size:10.5px;padding:0 7px">🔊 Speak Chain</button>
          </span>
          <div class="cwer-chain-card">
            ${(argNode.children || []).map(step => `
              <div class="cwer-step-item" data-step="${esc(step.nodeType)}" data-jump-node="${esc(step.id)}" style="cursor:pointer">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">
                  <span class="mm-step-badge" data-step="${esc(step.nodeType)}">${esc(step.icon || '')} ${esc(step.stepLabel || step.nodeType)}</span>
                  <span style="font-size:10.5px;color:var(--ink-muted)">${esc(step.ipa || '')}</span>
                </div>
                <div style="font-size:12.5px;font-weight:650">${highlightTextWithCollocations(step.title, step.collocations)}</div>
                ${step.vi ? `<div style="font-size:11.5px;color:var(--accent-mint);margin-top:2px">${esc(step.vi)}</div>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div class="inspector-section">
        <span class="inspector-label">Learning Status & Spaced Repetition</span>
        <div class="status-selector" role="group" aria-label="Learning status">
          ${['new', 'learning', 'known', 'difficult'].map(st => `
            <button type="button" class="status-opt ${status === st ? 'active' : ''}" data-set-status="${st}" data-status="${st}">
              ${st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          `).join('')}
        </div>
        <div style="font-size:11px;color:var(--ink-muted);display:flex;justify-content:space-between;margin-top:4px">
          <span>Interval: <b>${srs.interval || 0}d</b> · Reps: <b>${srs.repetition || 0}</b></span>
          <span>Due: <b>${srs.dueDate ? new Date(srs.dueDate).toLocaleDateString() : 'Now'}</b></span>
        </div>
      </div>

      <div class="inspector-actions-grid">
        <button class="btn btn-sm" id="inspAddChildBtn">${isBranchOrTopic ? '＋ Add Argument' : '＋ Add Child'}</button>
        <button class="btn btn-sm" id="inspEditNodeBtn">✎ Edit Details</button>
        <button class="btn btn-sm btn-primary" id="inspAnswerGenBtn">🎙️✍️ Speaking & Writing</button>
        <button class="btn btn-sm" id="inspAiEnrichBtn">✨ Enrich / Level (A1–C2)</button>
        <button class="btn btn-sm" id="inspPracticeFcBtn">🗂️ Flashcards</button>
        <button class="btn btn-sm btn-mint" id="inspQuizBranchBtn">🎯 Quiz This Branch</button>
      </div>

      ${vocabEntries.length ? `
        <div class="inspector-section">
          <span class="inspector-label">Highlighted Vocabulary & Collocations (${vocabEntries.length})</span>
          ${vocabEntries.map((ve, idx) => `
            <div class="example-item" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div>
                <div style="font-weight:750;font-size:12.5px">📌 ${esc(ve.term)} ${ve.ipa ? `<span style="font-weight:500;color:var(--ink-muted)">${esc(ve.ipa)}</span>` : ''}</div>
                ${ve.vi ? `<div class="example-vi">${esc(ve.vi)}</div>` : ''}
              </div>
              <div style="display:flex;gap:4px">
                <button type="button" class="mm-quick-btn" data-speak-vocab="${idx}" title="Pronounce phrase">🔊</button>
                <button type="button" class="mm-quick-btn ${n.savedAsFlashcard ? 'saved-fc' : ''}" data-save-vocab-fc="${idx}" title="Save to flashcards">★</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${n.note ? `
        <div class="inspector-section">
          <span class="inspector-label">Definition & Context Note</span>
          <div class="inspector-card">${esc(n.note)}</div>
        </div>
      ` : ''}

      <div class="inspector-section">
        <span class="inspector-label">
          <span>Example Sentences (${examples.length})</span>
        </span>
        ${examples.length ? examples.map((ex, idx) => `
          <div class="example-item">
            <div style="display:flex;justify-content:space-between;gap:6px;align-items:flex-start">
              <div class="example-en">${highlightTextWithCollocations(ex.en, collocations)}</div>
              <button class="mm-quick-btn" data-speak-example="${idx}" title="Listen to sentence">🔊</button>
            </div>
            ${ex.vi ? `<div class="example-vi">${esc(ex.vi)}</div>` : ''}
          </div>
        `).join('') : `<div class="inspector-card" style="color:var(--ink-muted);font-size:12px">No example sentences yet. Click "Edit Details" or "✨ Enrich / Level" to add context examples.</div>`}
      </div>

      ${(synonyms.length || antonyms.length) ? `
        <div class="inspector-section">
          <span class="inspector-label">Synonyms & Antonyms</span>
          <div class="chip-list">
            ${synonyms.map(s => `<span class="vocab-chip syn" title="Synonym">≈ ${esc(s)}</span>`).join('')}
            ${antonyms.map(a => `<span class="vocab-chip ant" title="Antonym">≠ ${esc(a)}</span>`).join('')}
          </div>
        </div>
      ` : ''}

      ${n.grammar ? `
        <div class="inspector-section">
          <span class="inspector-label">Grammar & Common Mistakes</span>
          <div class="inspector-card" style="border-left:3px solid var(--accent-gold)">${esc(n.grammar)}</div>
        </div>
      ` : ''}

      ${relatedLinks.length ? `
        <div class="inspector-section">
          <span class="inspector-label">Connected Nodes</span>
          <div class="chip-list">
            ${relatedLinks.map(c => {
              const otherId = c.from === n.id ? c.to : c.from;
              const other = findNodeInTree(topic.root, otherId, null);
              return other ? `<button type="button" class="vocab-chip" data-jump-node="${esc(otherId)}">🔗 ${esc(c.label)}: <b>${esc(other.node.title)}</b></button>` : '';
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="inspector-section">
        <label class="inspector-label" for="inspPersonalNotes">Personal Notes</label>
        <textarea id="inspPersonalNotes" class="form-control" rows="2" placeholder="Write your own mnemonic, VSTEP speaking hook, or reminder…">${esc(n.personalNotes || '')}</textarea>
      </div>

      ${!isRoot ? `
        <div style="display:flex;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px solid var(--border-subtle)">
          <button type="button" class="btn btn-sm" id="inspConnectBtn">🔗 Connect</button>
          <button type="button" class="btn btn-sm" id="inspDupBtn">⧉ Duplicate</button>
          <button type="button" class="btn btn-sm btn-danger" id="inspDelBtn">🗑️ Delete</button>
        </div>
      ` : ''}
    `;

    // Bind Inspector Events
    const repairBtn = document.getElementById('inspRepairTopicBtn');
    if (repairBtn) repairBtn.onclick = handleTopicRepair;

    document.getElementById('inspectorSpeakBtn').onclick = () => speakText(n.title, 'en-US');
    document.getElementById('inspSaveFcBtn').onclick = () => saveNodeAsFlashcard(n.id);

    const speakArgBtn = document.getElementById('inspSpeakArgBtn');
    if (speakArgBtn && argNode) {
      speakArgBtn.onclick = () => {
        const text = (argNode.children || []).map(s => s.title).join('. ');
        speakText(text, 'en-US');
      };
    }

    host.querySelectorAll('[data-speak-vocab]').forEach(btn => {
      btn.onclick = () => {
        const ve = vocabEntries[Number(btn.getAttribute('data-speak-vocab'))];
        if (ve) speakText(ve.term, 'en-US');
      };
    });

    host.querySelectorAll('[data-save-vocab-fc]').forEach(btn => {
      btn.onclick = () => saveNodeAsFlashcard(n.id, true);
    });

    host.querySelectorAll('[data-speak-example]').forEach(btn => {
      btn.onclick = () => {
        const ex = examples[Number(btn.getAttribute('data-speak-example'))];
        if (ex) speakText(ex.en, 'en-US');
      };
    });

    host.querySelectorAll('[data-set-status]').forEach(btn => {
      btn.onclick = () => {
        const st = btn.getAttribute('data-set-status');
        const qMap = { difficult: 1, learning: 2, known: 4, new: 3 };
        if (st === 'new') {
          n.status = 'new';
        } else {
          MMSrs.reviewNode(n, qMap[st] || 3);
          n.status = st;
        }
        saveTopics('Status updated');
        renderMindMapCanvas();
        renderInspector();
      };
    });

    host.querySelectorAll('[data-jump-node]').forEach(btn => {
      btn.onclick = () => focusNodeOnCanvas(btn.getAttribute('data-jump-node'));
    });

    document.getElementById('inspAddChildBtn').onclick = () => openNodeModal('add', n.id);
    document.getElementById('inspEditNodeBtn').onclick = () => openNodeModal('edit', n.id);
    const connBtn = document.getElementById('inspConnectBtn');
    if (connBtn) connBtn.onclick = () => startConnectionMode(n.id);
    document.getElementById('inspAnswerGenBtn').onclick = () => openAnswerGeneratorModal(argNode ? argNode.id : n.id);
    document.getElementById('inspAiEnrichBtn').onclick = () => openAiModal('enrich-node', n);

    document.getElementById('inspPracticeFcBtn').onclick = () => {
      state.fcTopicFilter = topic.id;
      switchView('flashcards');
    };

    document.getElementById('inspQuizBranchBtn').onclick = () => {
      state.quizTopicFilter = topic.id;
      state.quizBranchFilter = n.id;
      switchView('quiz');
      startNewQuiz();
    };

    const notesArea = document.getElementById('inspPersonalNotes');
    if (notesArea) {
      notesArea.oninput = () => {
        n.personalNotes = notesArea.value;
        saveTopics('Note saved');
      };
    }

    const dupBtn = document.getElementById('inspDupBtn');
    if (dupBtn) dupBtn.onclick = () => duplicateNode(n.id);
    const delBtn = document.getElementById('inspDelBtn');
    if (delBtn) delBtn.onclick = () => deleteNode(n.id);
  }

  /* ========================================================================
     Add / Edit Vocabulary & 4-Node Argument Modal (Structure-Preserving)
     ======================================================================== */
  let modalTarget = null;

  function openNodeModal(action, targetNodeId) {
    const topic = getActiveTopic();
    const found = findNodeInTree(topic?.root, targetNodeId, null);
    const targetNode = found ? found.node : null;
    const n = action === 'edit' ? targetNode : null;

    const isArgAdd = action === 'add' && targetNode && (targetNode.nodeType === 'advantages' || targetNode.nodeType === 'disadvantages');
    const isArgEdit = action === 'edit' && n && n.nodeType === 'argument';
    const isArgumentForm = Boolean(isArgAdd || isArgEdit);
    const branchGroup = isArgAdd
      ? targetNode.branchGroup
      : (n ? n.branchGroup : (targetNode ? targetNode.branchGroup : null));

    modalTarget = { action, targetNodeId, isArgumentForm, branchGroup };

    document.getElementById('nodeModalTitle').textContent = isArgAdd
      ? `Add ${branchGroup === 'disadvantages' ? 'Disadvantage' : 'Advantage'} Argument (4-Node Structure)`
      : (isArgEdit ? 'Edit Argument & 4-Node Structure' : (action === 'edit' ? 'Edit Node Details' : 'Add Child Vocabulary Node'));

    document.getElementById('fNodeTitle').value = n ? n.title : '';
    document.getElementById('fNodeVi').value = n ? (n.vi || '') : '';
    document.getElementById('fNodeIpa').value = n ? (n.ipa || '') : '';
    document.getElementById('fNodePos').value = n ? (n.pos || 'phrase') : (isArgumentForm ? 'collocation' : 'phrase');
    document.getElementById('fNodeLevel').value = n ? (n.level || topic?.level || 'B2') : (topic?.level || 'B2');
    document.getElementById('fNodeTone').value = branchGroup === 'advantages' ? 'mint' : (branchGroup === 'disadvantages' ? 'coral' : (n?.tone || targetNode?.tone || 'blue'));
    document.getElementById('fNodeTag').value = branchGroup === 'advantages' ? 'pro' : (branchGroup === 'disadvantages' ? 'con' : (n?.tag || 'vocab'));
    document.getElementById('fNodeNote').value = n ? (n.note || '') : '';
    document.getElementById('fNodeGrammar').value = n ? (n.grammar || '') : '';

    const ex1 = n && n.examples && n.examples[0] ? n.examples[0] : { en: '', vi: '' };
    document.getElementById('fNodeExEn').value = ex1.en || '';
    document.getElementById('fNodeExVi').value = ex1.vi || '';

    document.getElementById('fNodeColloc').value = n && Array.isArray(n.collocations) ? n.collocations.join(', ') : '';
    document.getElementById('fNodeSyn').value = n && Array.isArray(n.synonyms) ? n.synonyms.join(', ') : '';
    document.getElementById('fNodeAnt').value = n && Array.isArray(n.antonyms) ? n.antonyms.join(', ') : '';

    const cwerSection = document.getElementById('cwerModalSection');
    if (cwerSection) {
      cwerSection.style.display = isArgumentForm ? 'flex' : 'none';
      const kids = isArgEdit && Array.isArray(n.children) ? n.children : [];
      const getStep = (type) => kids.find(k => k.nodeType === type) || {};
      document.getElementById('fCwerClaimEn').value = getStep('claim').title || '';
      document.getElementById('fCwerClaimVi').value = getStep('claim').vi || '';
      document.getElementById('fCwerWhyEn').value = getStep('why').title || '';
      document.getElementById('fCwerWhyVi').value = getStep('why').vi || '';
      document.getElementById('fCwerExampleEn').value = getStep('example').title || '';
      document.getElementById('fCwerExampleVi').value = getStep('example').vi || '';
      document.getElementById('fCwerResultEn').value = getStep('result').title || '';
      document.getElementById('fCwerResultVi').value = getStep('result').vi || '';
    }

    document.getElementById('nodeModalError').textContent = '';
    document.getElementById('nodeModalBackdrop').classList.add('open');
    document.getElementById('fNodeTitle').focus();
  }

  function autoFillCwerFields() {
    if (!modalTarget) return;
    const topic = getActiveTopic();
    const argTitle = document.getElementById('fNodeTitle').value.trim();
    const argVi = document.getElementById('fNodeVi').value.trim();
    const level = document.getElementById('fNodeLevel').value || 'B2';
    const errEl = document.getElementById('nodeModalError');
    if (!argTitle) {
      errEl.textContent = 'Enter the Argument English phrase first before auto-filling Claim/Why/Example/Result.';
      return;
    }
    errEl.textContent = '';
    const draft = MMAi.generateArgumentCwerDraft(argTitle, argVi || argTitle, modalTarget.branchGroup || 'advantages', level, topic?.name || 'English Topic');
    if (!document.getElementById('fNodeIpa').value.trim()) {
      document.getElementById('fNodeIpa').value = draft.claim.ipa || '/ˈɑːɡjumənt/';
    }
    if (!document.getElementById('fNodeColloc').value.trim()) {
      document.getElementById('fNodeColloc').value = argTitle;
    }
    document.getElementById('fCwerClaimEn').value = draft.claim.title;
    document.getElementById('fCwerClaimVi').value = draft.claim.vi;
    document.getElementById('fCwerWhyEn').value = draft.why.title;
    document.getElementById('fCwerWhyVi').value = draft.why.vi;
    document.getElementById('fCwerExampleEn').value = draft.example.title;
    document.getElementById('fCwerExampleVi').value = draft.example.vi;
    document.getElementById('fCwerResultEn').value = draft.result.title;
    document.getElementById('fCwerResultVi').value = draft.result.vi;
  }

  function closeNodeModal() {
    document.getElementById('nodeModalBackdrop').classList.remove('open');
    modalTarget = null;
  }

  function handleNodeFormSubmit(e) {
    e.preventDefault();
    if (!modalTarget) return;

    const title = document.getElementById('fNodeTitle').value.trim();
    const vi = document.getElementById('fNodeVi').value.trim();
    const errEl = document.getElementById('nodeModalError');

    if (!title) {
      errEl.textContent = 'Please enter an English word, phrase, or statement.';
      return;
    }

    const topic = getActiveTopic();
    const found = findNodeInTree(topic?.root, modalTarget.targetNodeId, null);
    if (!found) return;

    const exEn = document.getElementById('fNodeExEn').value.trim();
    const exVi = document.getElementById('fNodeExVi').value.trim();
    const examples = exEn ? [{ en: exEn, vi: exVi }] : [];
    const parseCsv = (val) => val.split(',').map(s => s.trim()).filter(Boolean);
    const collocations = parseCsv(document.getElementById('fNodeColloc').value);
    const level = document.getElementById('fNodeLevel').value;
    const ipa = document.getElementById('fNodeIpa').value.trim() || '/ˈɪŋɡlɪʃ/';

    if (modalTarget.isArgumentForm) {
      if (!vi) {
        errEl.textContent = 'Vietnamese translation is required for every argument.';
        return;
      }
      const cwerVals = {
        claim: { en: document.getElementById('fCwerClaimEn').value.trim(), vi: document.getElementById('fCwerClaimVi').value.trim() },
        why: { en: document.getElementById('fCwerWhyEn').value.trim(), vi: document.getElementById('fCwerWhyVi').value.trim() },
        example: { en: document.getElementById('fCwerExampleEn').value.trim(), vi: document.getElementById('fCwerExampleVi').value.trim() },
        result: { en: document.getElementById('fCwerResultEn').value.trim(), vi: document.getElementById('fCwerResultVi').value.trim() }
      };

      for (const step of MMData.REQUIRED_CHILD_TYPES) {
        if (!cwerVals[step].en || !cwerVals[step].vi) {
          errEl.textContent = `Mandatory 4-node structure requires non-empty English and Vietnamese text for "${MMData.STEP_META[step].label}".`;
          return;
        }
      }
      if (MMData.isResultRepeatingClaim(cwerVals.claim.en, cwerVals.result.en)) {
        errEl.textContent = 'The Result node must describe a consequence or impact, not repeat the Claim.';
        return;
      }
      if (MMData.isVagueExample(cwerVals.example.en)) {
        errEl.textContent = 'Please provide a specific, realistic Example sentence (at least 18 characters).';
        return;
      }

      pushUndoSnapshot(modalTarget.action === 'edit' ? 'Edit argument' : 'Add argument');
      const group = modalTarget.branchGroup || 'advantages';
      const tone = group === 'disadvantages' ? 'coral' : 'mint';
      const argCollocs = collocations.length ? collocations : [title];

      if (modalTarget.action === 'edit') {
        const argNode = found.node;
        argNode.title = title;
        argNode.vi = vi;
        argNode.ipa = ipa;
        argNode.level = level;
        argNode.collocations = argCollocs;
        argNode.note = document.getElementById('fNodeNote').value.trim() || cwerVals.claim.en;
        argNode.grammar = document.getElementById('fNodeGrammar').value.trim();

        const existingKids = Array.isArray(argNode.children) ? argNode.children : [];
        argNode.children = MMData.REQUIRED_CHILD_TYPES.map(step => {
          const prev = existingKids.find(k => k.nodeType === step);
          const meta = MMData.STEP_META[step];
          return MMData.normalizeNode(Object.assign({}, prev || {}, {
            id: (prev && prev.id) || `${argNode.id}-${step}`,
            title: cwerVals[step].en,
            vi: cwerVals[step].vi,
            ipa: (prev && prev.ipa) || ipa,
            level,
            tone,
            nodeType: step,
            branchGroup: group,
            stepLabel: meta.label,
            icon: meta.icon,
            collocations: (prev && prev.collocations && prev.collocations.length) ? prev.collocations : argCollocs,
            examples: [{ en: cwerVals[step].en, vi: cwerVals[step].vi }]
          }), tone, 3, group);
        });
        state.selectedNodeId = argNode.id;
      } else {
        const newArg = MMData.buildArgumentNode({
          id: uid(group === 'disadvantages' ? 'dis' : 'adv'),
          title,
          vi,
          ipa,
          level,
          collocations: argCollocs,
          note: document.getElementById('fNodeNote').value.trim() || cwerVals.claim.en,
          grammar: document.getElementById('fNodeGrammar').value.trim(),
          claim: { title: cwerVals.claim.en, vi: cwerVals.claim.vi, ipa, collocations: argCollocs },
          why: { title: cwerVals.why.en, vi: cwerVals.why.vi, ipa, collocations: argCollocs },
          example: { title: cwerVals.example.en, vi: cwerVals.example.vi, ipa, collocations: argCollocs },
          result: { title: cwerVals.result.en, vi: cwerVals.result.vi, ipa, collocations: argCollocs }
        }, group, tone, (found.node.children || []).length);
        found.node.collapsed = false;
        found.node.children = found.node.children || [];
        found.node.children.push(MMData.normalizeNode(newArg, tone, 2, group));
        state.selectedNodeId = newArg.id;
      }

      MMData.validateTopicMindMap(topic);
      MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
      saveTopics();
      closeNodeModal();
      renderAll();
      showToast(modalTarget.action === 'edit' ? 'Argument & 4-node structure updated' : 'Argument added with 4-node structure');
      return;
    }

    // Standard single-node edit (preserves nodeType/stepLabel when editing Claim/Why/Example/Result)
    if (modalTarget.action === 'edit' && found.node.nodeType === 'result' && found.parent) {
      const siblingClaim = (found.parent.children || []).find(k => k.nodeType === 'claim');
      if (siblingClaim && MMData.isResultRepeatingClaim(siblingClaim.title, title)) {
        errEl.textContent = 'The Result node must describe a consequence, not simply repeat the Claim.';
        return;
      }
    }

    const fields = {
      title,
      vi,
      ipa,
      pos: document.getElementById('fNodePos').value,
      level,
      tone: document.getElementById('fNodeTone').value,
      tag: document.getElementById('fNodeTag').value,
      note: document.getElementById('fNodeNote').value.trim(),
      grammar: document.getElementById('fNodeGrammar').value.trim(),
      collocations: collocations.length ? collocations : [title],
      synonyms: parseCsv(document.getElementById('fNodeSyn').value),
      antonyms: parseCsv(document.getElementById('fNodeAnt').value)
    };

    pushUndoSnapshot(modalTarget.action === 'edit' ? 'Edit node' : 'Add node');

    if (modalTarget.action === 'edit') {
      Object.assign(found.node, fields);
      if (examples.length > 0) {
        found.node.examples = examples.concat((found.node.examples || []).slice(1));
      } else if (['claim', 'why', 'example', 'result'].includes(found.node.nodeType)) {
        found.node.examples = [{ en: title, vi }];
      }
      state.selectedNodeId = found.node.id;
    } else {
      const newNode = MMData.normalizeNode(Object.assign({
        id: uid('n'),
        examples,
        children: []
      }, fields), fields.tone, 2, found.node.branchGroup);
      found.node.collapsed = false;
      found.node.children = found.node.children || [];
      found.node.children.push(newNode);
      state.selectedNodeId = newNode.id;
    }

    MMData.validateTopicMindMap(topic);
    MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
    saveTopics();
    closeNodeModal();
    renderAll();
    showToast(modalTarget.action === 'edit' ? 'Node updated' : 'Child node added');
  }

  /* ========================================================================
     AI Assistance & CEFR Curriculum Generator Modal (with Validation)
     ======================================================================== */
  let aiDraftPayload = null;
  let aiContext = null;

  async function openAiModal(mode, targetNode) {
    aiContext = { mode, targetNode };
    aiDraftPayload = null;

    const status = await MMAi.checkServerAiStatus();
    const statusBanner = document.getElementById('aiStatusBanner');
    if (statusBanner) {
      statusBanner.textContent = status.message;
      statusBanner.style.background = status.available ? 'var(--accent-mint-soft)' : 'var(--accent-gold-soft)';
      statusBanner.style.color = status.available ? 'var(--cat-mint-ink)' : 'var(--cat-gold-ink)';
    }

    document.getElementById('aiActionSelect').value = mode || 'enrich-node';
    document.getElementById('aiTopicInput').value = mode === 'generate-topic' ? '' : (targetNode?.title || getActiveTopic()?.name || '');
    document.getElementById('aiLevelSelect').value = targetNode?.level || 'B2';
    document.getElementById('aiPreviewBox').style.display = 'none';
    document.getElementById('aiApproveBtn').disabled = true;
    document.getElementById('aiModalError').textContent = '';

    document.getElementById('aiModalBackdrop').classList.add('open');
  }

  async function runAiGeneration() {
    const action = document.getElementById('aiActionSelect').value;
    const topicPrompt = document.getElementById('aiTopicInput').value.trim();
    const level = document.getElementById('aiLevelSelect').value;
    const errEl = document.getElementById('aiModalError');
    errEl.textContent = '';

    if (!topicPrompt) {
      errEl.textContent = 'Please enter a topic or English expression first.';
      return;
    }

    try {
      const result = await MMAi.generateAssistance({
        action,
        topicPrompt,
        level,
        node: aiContext?.targetNode || { title: topicPrompt }
      });

      aiDraftPayload = { action, level, data: result.payload, source: result.source };
      const previewBox = document.getElementById('aiPreviewBox');
      previewBox.style.display = 'block';

      if (action === 'enrich-node') {
        const p = result.payload;
        document.getElementById('aiPreviewTitle').value = p.title || topicPrompt;
        document.getElementById('aiPreviewVi').value = p.vi || '';
        document.getElementById('aiPreviewIpa').value = p.ipa || '';
        document.getElementById('aiPreviewNote').value = p.note || '';
        document.getElementById('aiPreviewExEn').value = (p.examples && p.examples[0]?.en) || '';
        document.getElementById('aiPreviewExVi').value = (p.examples && p.examples[0]?.vi) || '';
        document.getElementById('aiPreviewGrammar').value = p.grammar || '';
      } else {
        const p = result.payload;
        const val = p.validation || MMData.validateTopicMindMap(p.topic);
        const advArgs = p.topic?.root?.children?.[0]?.children || [];
        const disArgs = p.topic?.root?.children?.[1]?.children || [];
        document.getElementById('aiValidationHeader').textContent = val.valid
          ? `✓ Validated Mandatory Structure: ${val.stats.advantagesCount} Advantages · ${val.stats.disadvantagesCount} Disadvantages · ${val.stats.totalCwerNodes} Claim/Why/Example/Result Nodes`
          : `⚠️ Validation issues detected — auto-repair required`;
        document.getElementById('aiPreviewTitle').value = p.topicName || topicPrompt;
        document.getElementById('aiPreviewVi').value = p.viName || 'Chủ đề từ vựng tiếng Anh';
        document.getElementById('aiPreviewIpa').value = `${val.stats.totalArguments} arguments · ${val.stats.totalCwerNodes} C/W/E/R nodes · CEFR ${level}`;
        document.getElementById('aiPreviewNote').value =
          `Advantages: ${advArgs.map(a => a.title).join(' | ')}\nDisadvantages: ${disArgs.map(d => d.title).join(' | ')}`;
        document.getElementById('aiPreviewExEn').value = advArgs[0]?.children?.[0]?.title || '';
        document.getElementById('aiPreviewExVi').value = advArgs[0]?.children?.[0]?.vi || '';
        document.getElementById('aiPreviewGrammar').value = val.valid
          ? 'All 6 arguments & 24 Claim/Why/Example/Result nodes verified coherent.'
          : val.errors.join(' ');
      }

      document.getElementById('aiApproveBtn').disabled = false;
    } catch (err) {
      errEl.textContent = 'Generation error: ' + err.message;
    }
  }

  function approveAndSaveAiDraft() {
    if (!aiDraftPayload) return;
    const errEl = document.getElementById('aiModalError');
    const title = document.getElementById('aiPreviewTitle').value.trim();
    const vi = document.getElementById('aiPreviewVi').value.trim();
    const ipa = document.getElementById('aiPreviewIpa').value.trim();
    const note = document.getElementById('aiPreviewNote').value.trim();
    const exEn = document.getElementById('aiPreviewExEn').value.trim();
    const exVi = document.getElementById('aiPreviewExVi').value.trim();
    const grammar = document.getElementById('aiPreviewGrammar').value.trim();

    if (aiDraftPayload.action === 'enrich-node') {
      const candidate = Object.assign({}, aiDraftPayload.data, {
        title,
        vi,
        ipa,
        level: aiDraftPayload.level,
        note,
        grammar,
        examples: exEn ? [{ en: exEn, vi: exVi }] : []
      });

      const validation = MMAi.validateGeneratedNode(candidate);
      if (!validation.valid) {
        errEl.textContent = validation.errors.join(' ');
        return;
      }

      pushUndoSnapshot('Apply curriculum enrichment');
      const topic = getActiveTopic();
      const target = aiContext?.targetNode || topic?.root;
      if (target) {
        Object.assign(target, validation.sanitized);
      }
      MMData.validateTopicMindMap(topic);
      saveTopics();
      document.getElementById('aiModalBackdrop').classList.remove('open');
      renderAll();
      showToast('Validated & saved to mind map node!');
    } else if (aiDraftPayload.action === 'generate-topic') {
      if (!title || !vi) {
        errEl.textContent = 'Topic name and Vietnamese title are required before saving.';
        return;
      }
      pushUndoSnapshot('Create generated topic');
      let candidateTopic = aiDraftPayload.data.topic
        ? clone(aiDraftPayload.data.topic)
        : MMAi.buildValidatedTopicMindMap({ topicPrompt: title, level: aiDraftPayload.level }).topic;

      candidateTopic.name = title;
      candidateTopic.viName = vi;
      candidateTopic.root.title = title.replace(/\s*\([A-C][12]\)$/, '');
      candidateTopic.root.vi = vi;

      let check = MMData.validateTopicMindMap(candidateTopic);
      if (!check.valid) {
        candidateTopic = MMAi.autoRepairTopicMindMap(candidateTopic, {
          level: aiDraftPayload.level,
          topicPrompt: title
        });
        check = MMData.validateTopicMindMap(candidateTopic);
      }

      if (!check.valid) {
        errEl.textContent = 'Structural validation failed: ' + check.errors.join(' ');
        return;
      }

      MMCanvas.computeAutoLayout(candidateTopic.root, state.layoutMode, true);
      state.topics.unshift(candidateTopic);
      state.activeTopicId = candidateTopic.id;
      state.selectedNodeId = candidateTopic.root.id;
      saveTopics();
      document.getElementById('aiModalBackdrop').classList.remove('open');
      fitCanvasToViewport();
      renderAll();
      showToast(`✓ Validated & created "${title}" (${check.stats.totalArguments} args · ${check.stats.totalCwerNodes} nodes)!`);
    }
  }

  /* ========================================================================
     Speaking & Writing Answer Generator Modal Controller
     ======================================================================== */
  function openAnswerGeneratorModal(preselectArgId) {
    const topic = getActiveTopic();
    if (!topic || !topic.root) return;

    const modal = document.getElementById('answerGenModalBackdrop');
    if (!modal) return;

    const levelSel = document.getElementById('answerGenLevelSelect');
    if (levelSel && MMAi.CEFR_LEVELS.includes(topic.level)) {
      levelSel.value = topic.level;
    }
    const filterSel = document.getElementById('answerGenBranchFilter');
    if (filterSel) filterSel.value = 'both';

    renderAnswerGenChecklist(topic, preselectArgId);
    runAnswerGeneration();
    modal.classList.add('open');
  }

  function renderAnswerGenChecklist(topic, preselectArgId) {
    const listEl = document.getElementById('answerGenArgList');
    if (!listEl || !topic || !topic.root) return;

    const branchFilter = document.getElementById('answerGenBranchFilter')?.value || 'both';
    const advBranch = (topic.root.children || []).find(b => b.branchGroup === 'advantages');
    const disBranch = (topic.root.children || []).find(b => b.branchGroup === 'disadvantages');

    const items = [];
    if (advBranch && (branchFilter === 'both' || branchFilter === 'advantages')) {
      (advBranch.children || []).forEach((arg, idx) => items.push({ arg, group: 'adv', label: `Adv ${idx + 1}` }));
    }
    if (disBranch && (branchFilter === 'both' || branchFilter === 'disadvantages')) {
      (disBranch.children || []).forEach((arg, idx) => items.push({ arg, group: 'dis', label: `Dis ${idx + 1}` }));
    }

    const useSinglePreselect = Boolean(preselectArgId && items.some(it => it.arg.id === preselectArgId));
    listEl.innerHTML = items.map(it => {
      const checked = useSinglePreselect ? (it.arg.id === preselectArgId) : true;
      return `
        <label class="arg-check-item ${it.group}">
          <input type="checkbox" data-answer-arg-id="${esc(it.arg.id)}" ${checked ? 'checked' : ''} />
          <span>
            <b>${esc(it.label)}:</b> ${esc(it.arg.title)}
            <span style="display:block;font-size:11px;color:var(--accent-mint)">${esc(it.arg.vi || '')}</span>
          </span>
        </label>
      `;
    }).join('') || '<div style="color:var(--ink-muted);font-size:12px">No arguments available in this branch.</div>';

    listEl.querySelectorAll('[data-answer-arg-id]').forEach(cb => {
      cb.onchange = runAnswerGeneration;
    });
  }

  function runAnswerGeneration() {
    const topic = getActiveTopic();
    if (!topic) return;
    const level = document.getElementById('answerGenLevelSelect')?.value || topic.level || 'B2';
    const branchFilter = document.getElementById('answerGenBranchFilter')?.value || 'both';
    const checkedIds = Array.from(document.querySelectorAll('#answerGenArgList [data-answer-arg-id]:checked'))
      .map(cb => cb.getAttribute('data-answer-arg-id'));

    state.answerGenResult = MMAi.generateSpeakingAndWritingAnswers(topic, {
      selectedArgumentIds: checkedIds,
      branchFilter,
      level
    });
    renderAnswerGenOutput();
  }

  function renderAnswerGenOutput() {
    const res = state.answerGenResult;
    if (!res) return;
    const isSpeaking = state.answerGenTab === 'speaking';
    const activeData = isSpeaking ? res.speaking : res.writing;

    const spBtn = document.getElementById('answerGenTabSpeaking');
    const wrBtn = document.getElementById('answerGenTabWriting');
    if (spBtn) spBtn.classList.toggle('btn-primary', isSpeaking);
    if (wrBtn) wrBtn.classList.toggle('btn-primary', !isSpeaking);

    const metaEl = document.getElementById('answerGenMeta');
    if (metaEl) {
      metaEl.textContent = isSpeaking
        ? `${activeData.title} · ${res.selectedCount} argument(s) selected`
        : `${activeData.title} · ${activeData.wordCount} words · ${res.selectedCount} argument(s) selected`;
    }

    const enEl = document.getElementById('answerGenOutputEn');
    const viEl = document.getElementById('answerGenOutputVi');
    if (enEl) enEl.textContent = activeData.en || 'Select at least one argument above to generate an answer.';
    if (viEl) viEl.textContent = activeData.vi || '';

    const vocabEl = document.getElementById('answerGenVocabList');
    if (vocabEl) {
      vocabEl.innerHTML = (activeData.vocabList || []).slice(0, 14).map(v => `
        <button type="button" class="vocab-chip colloc" data-speak-gen-vocab="${esc(v.term)}" title="Click to hear pronunciation">
          🔊 ${esc(v.term)} ${v.ipa ? `(${esc(v.ipa)})` : ''}
        </button>
      `).join('');
      vocabEl.querySelectorAll('[data-speak-gen-vocab]').forEach(btn => {
        btn.onclick = () => speakText(btn.getAttribute('data-speak-gen-vocab'), 'en-US');
      });
    }
  }

  /* ========================================================================
     Flashcards View Controller
     ======================================================================== */
  function buildAndRenderFlashcards() {
    const items = MMSrs.collectNodes(state.topics, {
      topicId: state.fcTopicFilter,
      status: state.fcStatusFilter
    });
    state.fcDeck = items;
    if (state.fcIndex >= state.fcDeck.length) state.fcIndex = 0;
    state.fcFlipped = false;
    renderFlashcardUI();
  }

  function renderFlashcardUI() {
    const host = document.getElementById('flashcardsViewContent');
    if (!host) return;

    const topicOptions = `<option value="all">All Topics (${state.topics.length})</option>` +
      state.topics.map(t => `<option value="${esc(t.id)}" ${state.fcTopicFilter === t.id ? 'selected' : ''}>${esc(t.icon)} ${esc(t.name)}</option>`).join('');

    const current = state.fcDeck[state.fcIndex];
    const isEnToVi = state.fcDirection === 'en-vi';

    let cardHtml = '';
    if (!current) {
      cardHtml = `
        <div class="quiz-card" style="text-align:center;padding:44px 24px">
          <h3 style="margin:0 0 8px">No flashcards match this filter</h3>
          <p style="color:var(--ink-muted);margin:0 0 16px">Try switching the status filter to "All Statuses" or selecting another topic.</p>
          <button class="btn btn-primary" id="fcResetFilterBtn">Show All Cards</button>
        </div>
      `;
    } else {
      const n = current.node;
      const frontMain = isEnToVi ? n.title : (n.vi || n.title);
      const frontSub = isEnToVi ? `${n.ipa || ''} ${n.pos ? '[' + n.pos + ']' : ''}` : `Translate to English (${n.pos || 'phrase'})`;
      const backMain = isEnToVi ? (n.vi || n.note) : n.title;
      const ex = (n.examples && n.examples[0]) ? n.examples[0] : null;

      cardHtml = `
        <div class="flashcard-stage">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:var(--ink-muted);font-weight:700">
            <span>${esc(current.topicName)} › ${esc(current.path)}</span>
            <span>Card ${state.fcIndex + 1} of ${state.fcDeck.length}</span>
          </div>

          <div class="flashcard-box ${state.fcFlipped ? 'flipped' : ''}" id="fcFlipBox" tabindex="0" role="button" aria-label="Flashcard. Press Space to flip.">
            <div class="flashcard-inner">
              <div class="flashcard-face flashcard-front">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <div style="display:flex;gap:6px;align-items:center">
                    <span class="mm-level-tag">${esc(n.level || 'B2')}</span>
                    ${n.savedAsFlashcard ? '<span class="vocab-chip" style="background:#fef3c7;color:#b45309;border-color:#fde68a">★ Saved</span>' : ''}
                  </div>
                  <button type="button" class="audio-btn" id="fcFrontSpeakBtn">🔊 Audio</button>
                </div>
                <div class="fc-word-main">${esc(frontMain)}</div>
                <div class="fc-phonetic-center">${esc(frontSub)}</div>
                <div style="text-align:center;font-size:11.5px;color:var(--ink-muted)">Click card or press <b>Space</b> to flip</div>
              </div>

              <div class="flashcard-face flashcard-back">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span class="vocab-chip syn">${esc(n.status || 'new')}</span>
                  <button type="button" class="audio-btn" id="fcBackSpeakBtn">🔊 Pronounce</button>
                </div>
                <div>
                  <div style="font-size:24px;font-weight:850;color:var(--accent-mint);text-align:center">${esc(backMain)}</div>
                  ${!isEnToVi && n.ipa ? `<div style="text-align:center;color:var(--ink-muted);margin-top:4px">${esc(n.ipa)}</div>` : ''}
                  ${n.note ? `<p style="text-align:center;font-size:13px;color:var(--ink-secondary);margin:10px 0">${esc(n.note)}</p>` : ''}
                  ${ex ? `<div class="example-item" style="margin-top:10px"><div class="example-en">${esc(ex.en)}</div><div class="example-vi">${esc(ex.vi)}</div></div>` : ''}
                </div>
                <div style="text-align:center;font-size:11px;color:var(--ink-muted)">Rate your recall below to schedule next Spaced Repetition review</div>
              </div>
            </div>
          </div>

          <div class="srs-rating-bar">
            <button type="button" class="srs-btn again" data-fc-rate="1"><span>1 · Again</span><small>&lt; 10 mins</small></button>
            <button type="button" class="srs-btn hard" data-fc-rate="2"><span>2 · Hard</span><small>1 day</small></button>
            <button type="button" class="srs-btn good" data-fc-rate="3"><span>3 · Good</span><small>3+ days</small></button>
            <button type="button" class="srs-btn easy" data-fc-rate="4"><span>4 · Easy</span><small>5+ days</small></button>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center">
            <button type="button" class="btn" id="fcPrevBtn" ${state.fcIndex === 0 ? 'disabled' : ''}>← Previous</button>
            <button type="button" class="btn" id="fcJumpMapBtn">🗺️ View in Mind Map</button>
            <button type="button" class="btn" id="fcNextBtn" ${state.fcIndex >= state.fcDeck.length - 1 ? 'disabled' : ''}>Next →</button>
          </div>
        </div>
      `;
    }

    host.innerHTML = `
      <div class="studio-container">
        <div class="studio-header">
          <div>
            <h1>Interactive Flashcards</h1>
            <p>Practice English ↔ Vietnamese recall and update your Spaced Repetition schedule automatically.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select class="form-control" id="fcTopicSelect" aria-label="Filter flashcards by topic">${topicOptions}</select>
            <select class="form-control" id="fcStatusSelect" aria-label="Filter flashcards by learning status">
              <option value="all" ${state.fcStatusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="saved" ${state.fcStatusFilter === 'saved' ? 'selected' : ''}>★ Saved Flashcards</option>
              <option value="due" ${state.fcStatusFilter === 'due' ? 'selected' : ''}>⏰ Due for Review</option>
              <option value="new" ${state.fcStatusFilter === 'new' ? 'selected' : ''}>New</option>
              <option value="learning" ${state.fcStatusFilter === 'learning' ? 'selected' : ''}>Learning</option>
              <option value="difficult" ${state.fcStatusFilter === 'difficult' ? 'selected' : ''}>Difficult</option>
              <option value="known" ${state.fcStatusFilter === 'known' ? 'selected' : ''}>Known</option>
            </select>
            <select class="form-control" id="fcDirSelect" aria-label="Flashcard direction">
              <option value="en-vi" ${state.fcDirection === 'en-vi' ? 'selected' : ''}>🇬🇧 English → 🇻🇳 Vietnamese</option>
              <option value="vi-en" ${state.fcDirection === 'vi-en' ? 'selected' : ''}>🇻🇳 Vietnamese → 🇬🇧 English</option>
            </select>
          </div>
        </div>
        ${cardHtml}
      </div>
    `;

    // Bind Flashcard Controls
    document.getElementById('fcTopicSelect').onchange = (e) => {
      state.fcTopicFilter = e.target.value;
      state.fcIndex = 0;
      buildAndRenderFlashcards();
    };
    document.getElementById('fcStatusSelect').onchange = (e) => {
      state.fcStatusFilter = e.target.value;
      state.fcIndex = 0;
      buildAndRenderFlashcards();
    };
    document.getElementById('fcDirSelect').onchange = (e) => {
      state.fcDirection = e.target.value;
      state.fcFlipped = false;
      renderFlashcardUI();
    };

    const resetBtn = document.getElementById('fcResetFilterBtn');
    if (resetBtn) {
      resetBtn.onclick = () => {
        state.fcStatusFilter = 'all';
        state.fcTopicFilter = 'all';
        buildAndRenderFlashcards();
      };
    }

    const flipBox = document.getElementById('fcFlipBox');
    if (flipBox) {
      flipBox.onclick = (e) => {
        if (e.target.closest('button')) return;
        state.fcFlipped = !state.fcFlipped;
        flipBox.classList.toggle('flipped', state.fcFlipped);
      };
    }

    const frontSpeak = document.getElementById('fcFrontSpeakBtn');
    if (frontSpeak && current) frontSpeak.onclick = () => speakText(current.node.title, 'en-US');
    const backSpeak = document.getElementById('fcBackSpeakBtn');
    if (backSpeak && current) backSpeak.onclick = () => speakText(current.node.title, 'en-US');

    host.querySelectorAll('[data-fc-rate]').forEach(btn => {
      btn.onclick = () => {
        if (!current) return;
        const rating = Number(btn.getAttribute('data-fc-rate'));
        const res = MMSrs.reviewNode(current.node, rating);
        saveTopics('SRS updated');
        showToast(`Marked "${current.node.title}" as ${res.status} (next review in ${res.srs.interval}d)`);
        if (state.fcIndex < state.fcDeck.length - 1) {
          state.fcIndex++;
          state.fcFlipped = false;
          renderFlashcardUI();
        } else {
          buildAndRenderFlashcards();
        }
      };
    });

    const prevBtn = document.getElementById('fcPrevBtn');
    if (prevBtn) prevBtn.onclick = () => { state.fcIndex = Math.max(0, state.fcIndex - 1); state.fcFlipped = false; renderFlashcardUI(); };
    const nextBtn = document.getElementById('fcNextBtn');
    if (nextBtn) nextBtn.onclick = () => { state.fcIndex = Math.min(state.fcDeck.length - 1, state.fcIndex + 1); state.fcFlipped = false; renderFlashcardUI(); };
    const jumpBtn = document.getElementById('fcJumpMapBtn');
    if (jumpBtn && current) jumpBtn.onclick = () => focusNodeOnCanvas(current.node.id);
  }

  /* ========================================================================
     Quiz Studio Controller (MCQ, Fill-in-Blank, Word Matching, Listening)
     ======================================================================== */
  function startNewQuiz() {
    if (state.quizMode === 'matching') {
      state.matchingRound = MMSrs.generateMatchingPairs(state.topics, {
        topicId: state.quizTopicFilter,
        count: 6
      });
      state.matchingSelectedTile = null;
      state.matchingMatchedIds = [];
      renderQuizUI();
      return;
    }

    state.quizQuestions = MMSrs.generateQuizQuestions(state.topics, {
      topicId: state.quizTopicFilter,
      branchId: state.quizBranchFilter,
      questionType: state.quizMode,
      count: 8
    });
    state.quizIndex = 0;
    state.quizScore = 0;
    state.quizAnswered = false;
    renderQuizUI();
  }

  function renderQuizUI() {
    const host = document.getElementById('quizViewContent');
    if (!host) return;

    const topicOptions = `<option value="all">All Topics</option>` +
      state.topics.map(t => `<option value="${esc(t.id)}" ${state.quizTopicFilter === t.id ? 'selected' : ''}>${esc(t.icon)} ${esc(t.name)}</option>`).join('');

    let bodyHtml = '';

    if (state.quizMode === 'matching') {
      const round = state.matchingRound || MMSrs.generateMatchingPairs(state.topics, { topicId: state.quizTopicFilter, count: 6 });
      state.matchingRound = round;
      const allMatched = state.matchingMatchedIds.length === round.pairCount && round.pairCount > 0;

      bodyHtml = `
        <div class="quiz-card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3 style="margin:0">Word Matching Exercise</h3>
            <span class="badge-count mint">${state.matchingMatchedIds.length} / ${round.pairCount} Pairs Matched</span>
          </div>
          <p style="color:var(--ink-muted);font-size:13px;margin:6px 0 14px">Click an English phrase and then click its matching Vietnamese meaning.</p>
          ${allMatched ? `
            <div style="text-align:center;padding:24px;background:var(--accent-mint-soft);border-radius:var(--radius-md);margin-bottom:14px">
              <h3 style="margin:0 0 6px;color:var(--cat-mint-ink)">🎉 Excellent! All pairs matched!</h3>
              <button class="btn btn-mint" id="quizRestartBtn">Play Another Round</button>
            </div>
          ` : ''}
          <div class="matching-grid">
            ${round.tiles.map(tile => {
              const isMatched = state.matchingMatchedIds.includes(tile.pairId);
              const isSelected = state.matchingSelectedTile && state.matchingSelectedTile.id === tile.id;
              return `
                <button
                  type="button"
                  class="match-tile ${isMatched ? 'matched' : ''} ${isSelected ? 'selected' : ''}"
                  data-match-tile="${esc(tile.id)}"
                  ${isMatched ? 'disabled' : ''}
                >
                  <span style="font-size:10px;text-transform:uppercase;color:var(--ink-muted);display:block">${tile.lang === 'en' ? 'English' : 'Vietnamese'}</span>
                  ${esc(tile.text)}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (!state.quizQuestions.length) {
      bodyHtml = `
        <div class="quiz-card" style="text-align:center">
          <h3>Ready to test your vocabulary?</h3>
          <p style="color:var(--ink-muted)">Click "New Quiz" to generate questions from your mind maps.</p>
          <button class="btn btn-primary" id="quizRestartBtn">Start Quiz</button>
        </div>
      `;
    } else if (state.quizIndex >= state.quizQuestions.length) {
      const pct = Math.round((state.quizScore / state.quizQuestions.length) * 100);
      bodyHtml = `
        <div class="quiz-card" style="text-align:center;padding:36px 24px">
          <div style="font-size:42px;margin-bottom:8px">${pct >= 80 ? '🏆' : pct >= 50 ? '👍' : '💪'}</div>
          <h2 style="margin:0 0 6px">Quiz Complete · ${state.quizScore} / ${state.quizQuestions.length} (${pct}%)</h2>
          <p style="color:var(--ink-muted);margin:0 0 20px">Your Spaced Repetition intervals have been updated based on your answers.</p>
          <div style="display:flex;justify-content:center;gap:10px">
            <button class="btn btn-primary" id="quizRestartBtn">↻ Practice Again</button>
            <button class="btn" id="quizToSrsBtn">📊 View SRS Progress</button>
          </div>
        </div>
      `;
    } else {
      const q = state.quizQuestions[state.quizIndex];
      bodyHtml = `
        <div class="quiz-card">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--ink-muted);font-weight:700;margin-bottom:10px">
            <span>Question ${state.quizIndex + 1} of ${state.quizQuestions.length} · ${esc(q.topicName)}</span>
            <span>Score: ${state.quizScore}</span>
          </div>

          <h3 style="margin:0 0 10px;font-size:18px">${esc(q.prompt)}</h3>

          ${q.type === 'listening' ? `
            <div style="display:flex;align-items:center;gap:10px;margin:14px 0;padding:14px;background:var(--bg-subtle);border-radius:var(--radius-md)">
              <button type="button" class="btn btn-primary" id="quizPlayAudioBtn">🔊 Play Audio Prompt</button>
              <button type="button" class="btn" id="quizSpeakCheckBtn">🎙️ Speak to Answer</button>
              <span id="quizSpeechResult" style="font-size:12px;color:var(--ink-muted)">Meaning hint: <b>${esc(q.vi)}</b></span>
            </div>
          ` : ''}

          ${q.type === 'fill-blank' ? `
            <div class="example-item" style="margin:14px 0;font-size:15px">
              <div class="example-en">${esc(q.sentence)}</div>
              <div class="example-vi">${esc(q.viTranslation)}</div>
            </div>
            <div style="font-size:12px;color:var(--ink-muted);margin-bottom:10px">Hint: ${esc(q.hint)}</div>
            <form id="quizFillForm" style="display:flex;gap:8px">
              <input type="text" class="form-control" id="quizFillInput" style="flex:1" placeholder="Type the missing English word or phrase…" autocomplete="off" ${state.quizAnswered ? 'disabled' : ''} />
              <button type="submit" class="btn btn-primary" ${state.quizAnswered ? 'disabled' : ''}>Check Answer</button>
            </form>
          ` : `
            <div class="quiz-options-grid">
              ${(q.choices || []).map(choice => `
                <button type="button" class="quiz-option" data-quiz-choice="${esc(choice)}" ${state.quizAnswered ? 'disabled' : ''}>
                  <span>${esc(choice)}</span>
                </button>
              `).join('')}
            </div>
          `}

          <div id="quizFeedbackBox" style="display:none;margin-top:16px;padding:14px;border-radius:var(--radius-md)"></div>

          <div style="display:flex;justify-content:flex-end;margin-top:16px">
            <button type="button" class="btn btn-primary" id="quizNextBtn" style="display:none">Next Question →</button>
          </div>
        </div>
      `;
    }

    host.innerHTML = `
      <div class="studio-container">
        <div class="studio-header">
          <div>
            <h1>Vocabulary & Context Quiz Studio</h1>
            <p>Multiple-choice, context fill-in-the-blank, word matching, and listening/pronunciation practice.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select class="form-control" id="quizTopicSelect" aria-label="Quiz topic">${topicOptions}</select>
            <select class="form-control" id="quizModeSelect" aria-label="Quiz type">
              <option value="mixed" ${state.quizMode === 'mixed' ? 'selected' : ''}>🎲 Mixed Exercises</option>
              <option value="mcq-en-vi" ${state.quizMode === 'mcq-en-vi' ? 'selected' : ''}>Multiple Choice (EN → VI)</option>
              <option value="mcq-vi-en" ${state.quizMode === 'mcq-vi-en' ? 'selected' : ''}>Multiple Choice (VI → EN)</option>
              <option value="fill-blank" ${state.quizMode === 'fill-blank' ? 'selected' : ''}>✍️ Fill-in-the-Blank</option>
              <option value="matching" ${state.quizMode === 'matching' ? 'selected' : ''}>🧩 Word Matching</option>
              <option value="listening" ${state.quizMode === 'listening' ? 'selected' : ''}>🔊 Listening & Speaking</option>
            </select>
            <button type="button" class="btn btn-primary" id="quizNewSetBtn">↻ New Quiz</button>
          </div>
        </div>
        ${bodyHtml}
      </div>
    `;

    // Bind Quiz Events
    document.getElementById('quizTopicSelect').onchange = (e) => {
      state.quizTopicFilter = e.target.value;
      state.quizBranchFilter = null;
      startNewQuiz();
    };
    document.getElementById('quizModeSelect').onchange = (e) => {
      state.quizMode = e.target.value;
      startNewQuiz();
    };
    document.getElementById('quizNewSetBtn').onclick = () => {
      state.quizBranchFilter = null;
      startNewQuiz();
    };

    const restartBtn = document.getElementById('quizRestartBtn');
    if (restartBtn) restartBtn.onclick = () => startNewQuiz();

    const toSrsBtn = document.getElementById('quizToSrsBtn');
    if (toSrsBtn) toSrsBtn.onclick = () => switchView('srs');

    // Word Matching tile click logic
    host.querySelectorAll('[data-match-tile]').forEach(btn => {
      btn.onclick = () => {
        const tileId = btn.getAttribute('data-match-tile');
        const tile = state.matchingRound.tiles.find(t => t.id === tileId);
        if (!tile) return;

        if (!state.matchingSelectedTile) {
          state.matchingSelectedTile = tile;
          renderQuizUI();
          return;
        }

        if (state.matchingSelectedTile.id === tile.id) {
          state.matchingSelectedTile = null;
          renderQuizUI();
          return;
        }

        if (state.matchingSelectedTile.pairId === tile.pairId && state.matchingSelectedTile.lang !== tile.lang) {
          state.matchingMatchedIds.push(tile.pairId);
          const found = findNodeAcrossTopics(tile.pairId);
          if (found) {
            MMSrs.reviewNode(found.node, 3);
            saveTopics();
          }
          state.matchingSelectedTile = null;
          showToast('Correct match!');
          renderQuizUI();
        } else {
          state.matchingSelectedTile = null;
          showToast('Not a match — try again!');
          renderQuizUI();
        }
      };
    });

    // Standard Quiz Question handlers
    const currentQ = state.quizQuestions[state.quizIndex];
    if (!currentQ) return;

    const playAudioBtn = document.getElementById('quizPlayAudioBtn');
    if (playAudioBtn) {
      playAudioBtn.onclick = () => speakText(currentQ.word, 'en-US');
    }

    const speakCheckBtn = document.getElementById('quizSpeakCheckBtn');
    if (speakCheckBtn) {
      speakCheckBtn.onclick = () => {
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        const resSpan = document.getElementById('quizSpeechResult');
        if (!SpeechRec) {
          if (resSpan) resSpan.textContent = 'Speech recognition is not supported in this browser; please select the matching option below.';
          return;
        }
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        if (resSpan) resSpan.textContent = '🎙️ Listening… please speak clearly.';
        rec.onresult = (ev) => {
          const transcript = ev.results[0][0].transcript || '';
          if (resSpan) resSpan.textContent = `Heard: "${transcript}"`;
          const cleanHeard = transcript.toLowerCase().trim();
          const cleanTarget = currentQ.word.toLowerCase().trim();
          if (cleanTarget.includes(cleanHeard) || cleanHeard.includes(cleanTarget)) {
            evaluateQuizAnswer(currentQ.correctAnswer, null);
          }
        };
        rec.onerror = () => {
          if (resSpan) resSpan.textContent = 'Could not capture microphone audio. Select an option below.';
        };
        rec.start();
      };
    }

    function evaluateQuizAnswer(userAns, clickedButton) {
      if (state.quizAnswered) return;
      state.quizAnswered = true;

      const normUser = String(userAns || '').trim().toLowerCase();
      const normCorrect = String(currentQ.correctAnswer || '').trim().toLowerCase();
      const normAlt = String(currentQ.altAnswer || '').trim().toLowerCase();

      const isCorrect = normUser === normCorrect || (normAlt && normUser === normAlt);
      if (isCorrect) state.quizScore++;

      // Update SRS for node
      const found = findNodeAcrossTopics(currentQ.nodeId);
      if (found) {
        MMSrs.reviewNode(found.node, isCorrect ? 3 : 1);
        saveTopics();
      }

      // Highlight MCQ choices
      host.querySelectorAll('[data-quiz-choice]').forEach(btn => {
        btn.disabled = true;
        const val = btn.getAttribute('data-quiz-choice').trim().toLowerCase();
        if (val === normCorrect) btn.classList.add('correct');
        else if (btn === clickedButton && !isCorrect) btn.classList.add('wrong');
      });

      const fb = document.getElementById('quizFeedbackBox');
      if (fb) {
        fb.style.display = 'block';
        fb.style.background = isCorrect ? 'var(--accent-mint-soft)' : 'var(--accent-coral-soft)';
        fb.style.color = isCorrect ? 'var(--cat-mint-ink)' : 'var(--cat-coral-ink)';
        fb.innerHTML = `
          <strong>${isCorrect ? '✓ Correct!' : `✗ Not quite. Correct answer: "${esc(currentQ.correctAnswer)}"`}</strong>
          <div style="margin-top:4px;font-size:12.5px">${esc(currentQ.explanation)}</div>
        `;
      }

      const nextBtn = document.getElementById('quizNextBtn');
      if (nextBtn) {
        nextBtn.style.display = 'inline-flex';
        nextBtn.onclick = () => {
          state.quizIndex++;
          state.quizAnswered = false;
          renderQuizUI();
        };
      }
    }

    host.querySelectorAll('[data-quiz-choice]').forEach(btn => {
      btn.onclick = () => evaluateQuizAnswer(btn.getAttribute('data-quiz-choice'), btn);
    });

    const fillForm = document.getElementById('quizFillForm');
    if (fillForm) {
      fillForm.onsubmit = (e) => {
        e.preventDefault();
        const val = document.getElementById('quizFillInput').value;
        evaluateQuizAnswer(val, null);
      };
    }
  }

  /* ========================================================================
     Shadowing & Dictation Studio Controller
     ======================================================================== */
  function revokeRecordedAudio() {
    if (state.sdRecordedAudioUrl) {
      try { URL.revokeObjectURL(state.sdRecordedAudioUrl); } catch (_) {}
      state.sdRecordedAudioUrl = null;
    }
  }

  function stopShadowingMedia() {
    clearTimeout(state.sdLoopTimer);
    state.sdLoopTimer = null;

    if (global.MMTts && typeof global.MMTts.stop === 'function') {
      global.MMTts.stop();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    state.sdIsSpeaking = false;
    state.sdIsLoadingAudio = false;

    if (state.sdRecognition) {
      try { state.sdRecognition.stop(); } catch (_) {}
      state.sdRecognition = null;
    }
    state.sdIsListening = false;

    if (state.sdMediaRecorder && state.sdMediaRecorder.state !== 'inactive') {
      try { state.sdMediaRecorder.stop(); } catch (_) {}
    }
    state.sdMediaRecorder = null;
    state.sdIsRecording = false;
  }

  async function refreshKittenTtsStatus() {
    if (!global.MMTts || typeof global.MMTts.checkKittenStatus !== 'function') return;
    state.sdKittenStatus = 'checking';
    if (state.activeView === 'shadowing') renderShadowingUI();
    const res = await global.MMTts.checkKittenStatus(state.sdKittenBaseUrl);
    state.sdKittenStatus = res.available ? 'online' : 'offline';
    state.sdKittenModel = res.model || '';
    state.sdKittenVoices = Array.isArray(res.voices) ? res.voices : [];
    if (res.available && res.baseUrl) state.sdKittenBaseUrl = res.baseUrl;
    state.sdKittenError = res.error || '';
    if (state.sdKittenVoices.length && !state.sdKittenVoices.includes(state.sdKittenVoice)) {
      state.sdKittenVoice = state.sdKittenVoices[0];
    }
    if (state.activeView === 'shadowing') renderShadowingUI();
  }

  function resetShadowingItemState() {
    stopShadowingMedia();
    revokeRecordedAudio();
    state.sdReplayCount = 0;
    state.sdDictationInput = '';
    state.sdDictationHintLevel = 0;
    state.sdDictationRevealed = false;
    state.sdLastResult = null;
    state.sdTranscript = '';
  }

  function buildAndRenderShadowing(shouldShuffle) {
    resetShadowingItemState();
    state.sdItems = MMShadowing.collectPracticeItems(state.topics, {
      topicId: state.sdTopicFilter,
      contentType: state.sdContentType,
      status: state.sdStatusFilter,
      shuffle: Boolean(shouldShuffle)
    });
    state.sdIndex = 0;
    state.sdSessionScores = [];
    renderShadowingUI();
  }

  function playShadowingAudio(item, overrideRate) {
    if (!item) return;
    clearTimeout(state.sdLoopTimer);
    state.sdLoopTimer = null;

    const rate = typeof overrideRate === 'number' ? overrideRate : state.sdSpeed;
    state.sdReplayCount += 1;

    const replayBadge = document.getElementById('sdReplayBadge');
    if (replayBadge) replayBadge.textContent = `Replays: ${state.sdReplayCount}`;

    const setPlayBtn = (label) => {
      const btn = document.getElementById('sdPlayBtn');
      if (btn) btn.textContent = label;
    };

    const handleEnd = () => {
      state.sdIsSpeaking = false;
      state.sdIsLoadingAudio = false;
      setPlayBtn('🔊 Play Audio');
      if (state.sdMode === 'shadowing' && state.sdAutoLoop && state.activeView === 'shadowing') {
        state.sdLoopTimer = setTimeout(() => {
          const current = state.sdItems[state.sdIndex];
          if (current && current.id === item.id && state.sdAutoLoop && state.activeView === 'shadowing') {
            playShadowingAudio(current);
          }
        }, 1200);
      }
    };

    if (global.MMTts && typeof global.MMTts.speak === 'function') {
      global.MMTts.speak(item.text, {
        engine: state.sdTtsEngine,
        voice: state.sdKittenVoice,
        accent: state.sdAccent,
        rate,
        baseUrl: state.sdKittenBaseUrl,
        onLoading: (loading) => {
          state.sdIsLoadingAudio = Boolean(loading);
          if (loading) setPlayBtn('⏳ Generating…');
        },
        onStart: () => {
          state.sdIsLoadingAudio = false;
          state.sdIsSpeaking = true;
          setPlayBtn('⏹ Stop Audio');
        },
        onEnd: handleEnd,
        onFallback: () => {
          if (state.sdKittenStatus !== 'offline') {
            state.sdKittenStatus = 'offline';
            showToast('KittenTTS offline — using browser voice');
          }
          state.sdIsSpeaking = true;
          setPlayBtn('⏹ Stop Audio');
        },
        onError: (err) => {
          state.sdIsSpeaking = false;
          state.sdIsLoadingAudio = false;
          setPlayBtn('🔊 Play Audio');
          showToast(err && err.message ? err.message : 'Could not play KittenTTS audio.');
        }
      });
      return;
    }

    state.sdIsSpeaking = true;
    setPlayBtn('⏹ Stop Audio');
    speakText(item.text, state.sdAccent, {
      rate,
      onEnd: handleEnd,
      onError: () => {
        state.sdIsSpeaking = false;
        setPlayBtn('🔊 Play Audio');
      }
    });
  }

  function renderShadowingDiffHtml(result) {
    if (!result || !Array.isArray(result.diff)) return '';
    const color = result.accuracy >= 80
      ? 'var(--cat-mint-ink, #0b6e61)'
      : result.accuracy >= 55
        ? 'var(--accent-gold)'
        : 'var(--accent-coral)';

    return `
      <div class="sd-diff-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <strong style="font-size:15px;color:${color}">Accuracy: ${result.accuracy}% (${result.matchedCount}/${result.totalExpected} words)</strong>
          <span style="font-size:12.5px;color:var(--ink-muted)">${esc(result.feedback)}</span>
        </div>
        <div class="sd-diff-words">
          ${result.diff.map(d => `<span class="sd-word ${esc(d.status)}" title="${d.status === 'correct' ? 'Matched' : d.status === 'missing' ? 'Missing word' : 'Extra word'}">${esc(d.word)}</span>`).join('')}
        </div>
        <div style="display:flex;gap:12px;margin-top:10px;font-size:11px;color:var(--ink-muted)">
          <span>🟩 Matched</span>
          <span>🟥 Missing</span>
          <span>🟨 Extra</span>
        </div>
      </div>
    `;
  }

  function renderShadowingUI() {
    const host = document.getElementById('shadowingViewContent');
    if (!host) return;

    const topicOptions = `<option value="all">All Topics</option>` +
      state.topics.map(t => `<option value="${esc(t.id)}" ${state.sdTopicFilter === t.id ? 'selected' : ''}>${esc(t.icon)} ${esc(t.name)}</option>`).join('');

    const total = state.sdItems.length;
    const avgAccuracy = state.sdSessionScores.length
      ? Math.round(state.sdSessionScores.reduce((a, b) => a + b, 0) / state.sdSessionScores.length)
      : null;

    let bodyHtml = '';

    if (total === 0) {
      bodyHtml = `
        <div class="sd-card" style="text-align:center;padding:36px 24px">
          <h3 style="margin:0 0 8px">No practice items match your filters</h3>
          <p style="color:var(--ink-muted);margin:0 0 16px">Try switching to All Topics, Context + Vocab, or resetting your status filter.</p>
          <button type="button" class="btn btn-primary" id="sdResetFiltersBtn">Reset Filters</button>
        </div>
      `;
    } else if (state.sdIndex >= total) {
      const displayAvg = avgAccuracy !== null ? avgAccuracy : 100;
      bodyHtml = `
        <div class="sd-card" style="text-align:center;padding:36px 24px">
          <div style="font-size:42px;margin-bottom:8px">${displayAvg >= 80 ? '🏆' : '🎧'}</div>
          <h2 style="margin:0 0 6px">Session Complete · ${total} Items Practiced</h2>
          <p style="color:var(--ink-muted);margin:0 0 20px">
            ${avgAccuracy !== null ? `Average Accuracy: <strong>${avgAccuracy}%</strong> across ${state.sdSessionScores.length} checked items.` : 'Your shadowing & dictation practice session is complete.'}
          </p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" id="sdRestartSessionBtn">↻ Practice Again</button>
            <button type="button" class="btn" id="sdShuffleSessionBtn">🔀 Shuffle & Restart</button>
            <button type="button" class="btn" id="sdToSrsBtn">📊 View SRS Progress</button>
          </div>
        </div>
      `;
    } else {
      const item = state.sdItems[state.sdIndex];
      const pct = Math.round(((state.sdIndex + 1) / total) * 100);
      const highlightedScript = highlightTextWithCollocations(item.text, item.targetVocab);
      const suggestedRating = state.sdLastResult ? state.sdLastResult.ratingSuggestion : null;

      const srsButtonsHtml = `
        <div style="margin-top:16px">
          <div style="font-size:11.5px;font-weight:700;color:var(--ink-muted);margin-bottom:8px">
            Rate recall to update Spaced Repetition (SM-2)${suggestedRating ? ' · Suggested rating highlighted' : ''}:
          </div>
          <div class="srs-rating-bar">
            <button type="button" class="srs-btn again ${suggestedRating === 1 ? 'sd-srs-suggested' : ''}" data-sd-rate="1">Again<small>10 min</small></button>
            <button type="button" class="srs-btn hard ${suggestedRating === 2 ? 'sd-srs-suggested' : ''}" data-sd-rate="2">Hard<small>Soon</small></button>
            <button type="button" class="srs-btn good ${suggestedRating === 3 ? 'sd-srs-suggested' : ''}" data-sd-rate="3">Good<small>1–3 days</small></button>
            <button type="button" class="srs-btn easy ${suggestedRating === 4 ? 'sd-srs-suggested' : ''}" data-sd-rate="4">Easy<small>Longer</small></button>
          </div>
        </div>
      `;

      const navFooterHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px;padding-top:14px;border-top:1px solid var(--border-subtle)">
          <button type="button" class="btn" id="sdPrevBtn" ${state.sdIndex === 0 ? 'disabled' : ''}>← Previous</button>
          <button type="button" class="btn btn-sm" id="sdJumpMapBtn">🗺️ View on Mind Map</button>
          <button type="button" class="btn btn-primary" id="sdNextBtn">${state.sdIndex + 1 >= total ? 'Finish Session →' : 'Next Item →'}</button>
        </div>
      `;

      const kittenVoiceList = state.sdKittenVoices.length
        ? state.sdKittenVoices
        : (global.MMTts ? global.MMTts.KITTEN_VOICES.map(v => v.id) : ['Bella', 'Luna', 'Rosie', 'Kiki', 'Bruno', 'Hugo', 'Jasper', 'Leo']);

      const voiceLabelMap = {};
      if (global.MMTts && Array.isArray(global.MMTts.KITTEN_VOICES)) {
        global.MMTts.KITTEN_VOICES.forEach(v => { voiceLabelMap[v.id] = v.label; });
      }

      const statusPillHtml = state.sdKittenStatus === 'online'
        ? `<span class="sd-status-pill online">🐱 KittenTTS Online${state.sdKittenModel ? ` · ${esc(state.sdKittenModel)}` : ''}</span>`
        : state.sdKittenStatus === 'checking'
          ? `<span class="sd-status-pill offline">⏳ Checking KittenTTS…</span>`
          : `<span class="sd-status-pill offline">🐱 KittenTTS Offline (Browser Fallback)</span>`;

      const ttsStatusBarHtml = `
        <div class="sd-tts-bar">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            ${statusPillHtml}
            ${state.sdKittenStatus === 'offline' && state.sdKittenError ? `<span style="color:var(--ink-muted)">${esc(state.sdKittenError)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <button type="button" class="btn btn-sm" id="sdRetryKittenBtn">↻ Check</button>
            <button type="button" class="btn btn-sm" id="sdToggleTtsSetupBtn">${state.sdShowTtsSetup ? 'Hide Setup' : '⚙ KittenTTS Setup'}</button>
          </div>
        </div>
        ${state.sdShowTtsSetup ? `
          <div class="sd-setup-box">
            <strong>Run KittenTTS locally (<a href="https://github.com/KittenML/KittenTTS" target="_blank" rel="noopener">KittenML/KittenTTS</a>):</strong>
            <pre>pip install -r requirements-tts.txt
python tts_server.py</pre>
            <span style="color:var(--ink-muted)">Server listens on <code>http://127.0.0.1:8091</code> (or pass <code>--serve-static --port 8090</code> to serve both app and TTS together). Note: <code>onnxruntime</code> wheels typically target Python 3.10–3.12.</span>
          </div>
        ` : ''}
      `;

      const audioBarHtml = `
        ${ttsStatusBarHtml}
        <div class="sd-audio-bar">
          <button type="button" class="btn btn-primary" id="sdPlayBtn">${state.sdIsLoadingAudio ? '⏳ Generating…' : (state.sdIsSpeaking ? '⏹ Stop Audio' : '🔊 Play Audio')}</button>
          <button type="button" class="btn" id="sdSlowPlayBtn" title="Play at 0.75x speed">🐢 Slow (0.75x)</button>
          <select class="form-control" id="sdTtsEngineSelect" aria-label="TTS Engine" style="width:auto;height:34px;font-size:12px">
            <option value="auto" ${state.sdTtsEngine === 'auto' ? 'selected' : ''}>🐱 KittenTTS (Auto)</option>
            <option value="kitten" ${state.sdTtsEngine === 'kitten' ? 'selected' : ''}>🐱 KittenTTS Only</option>
            <option value="browser" ${state.sdTtsEngine === 'browser' ? 'selected' : ''}>🌐 Browser TTS</option>
          </select>
          ${state.sdTtsEngine !== 'browser' ? `
            <select class="form-control" id="sdKittenVoiceSelect" aria-label="KittenTTS Voice" style="width:auto;height:34px;font-size:12px">
              ${kittenVoiceList.map(v => `<option value="${esc(v)}" ${state.sdKittenVoice === v ? 'selected' : ''}>🎙 ${esc(voiceLabelMap[v] || v)}</option>`).join('')}
            </select>
          ` : `
            <select class="form-control" id="sdAccentSelect" aria-label="Voice accent" style="width:auto;height:34px;font-size:12px">
              <option value="en-US" ${state.sdAccent === 'en-US' ? 'selected' : ''}>🇺🇸 US</option>
              <option value="en-GB" ${state.sdAccent === 'en-GB' ? 'selected' : ''}>🇬🇧 UK</option>
            </select>
          `}
          <select class="form-control" id="sdSpeedSelect" aria-label="Playback speed" style="width:auto;height:34px;font-size:12px">
            <option value="0.75" ${state.sdSpeed === 0.75 ? 'selected' : ''}>0.75x</option>
            <option value="0.95" ${state.sdSpeed === 0.95 ? 'selected' : ''}>0.95x</option>
            <option value="1.0" ${state.sdSpeed === 1.0 ? 'selected' : ''}>1.0x</option>
            <option value="1.15" ${state.sdSpeed === 1.15 ? 'selected' : ''}>1.15x</option>
          </select>
          ${state.sdMode === 'shadowing' ? `
            <button type="button" class="btn btn-sm ${state.sdAutoLoop ? 'btn-mint' : ''}" id="sdAutoLoopBtn">🔁 Loop: ${state.sdAutoLoop ? 'ON' : 'OFF'}</button>
          ` : ''}
          <span class="badge-count" id="sdReplayBadge" style="margin-left:auto">Replays: ${state.sdReplayCount}</span>
        </div>
      `;

      const itemMetaHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
            <span class="badge-count">${esc(item.topicName)}</span>
            <span class="badge-count mint">${esc(item.stepLabel)}</span>
            <span class="badge-count">${esc(item.level)}</span>
          </div>
          <span style="font-size:11.5px;color:var(--ink-muted)">${esc(item.path)}</span>
        </div>
      `;

      if (state.sdMode === 'shadowing') {
        bodyHtml = `
          <div class="sd-progress-wrap">
            <div class="sd-progress-meta">
              <span>Item ${state.sdIndex + 1} of ${total}</span>
              <span>${avgAccuracy !== null ? `Session Avg: ${avgAccuracy}%` : 'Shadowing Mode'}</span>
            </div>
            <div class="sd-progress-track"><div class="sd-progress-fill" style="width:${pct}%"></div></div>
          </div>

          <div class="sd-card">
            ${itemMetaHtml}
            ${audioBarHtml}

            <div class="sd-script-box">
              <div class="sd-script-text ${state.sdShowScript ? '' : 'sd-script-blurred'}" id="sdScriptTextBox" title="${state.sdShowScript ? '' : 'Click to reveal text'}">
                ${highlightedScript}
              </div>
              ${item.ipa ? `<div style="font-size:13px;color:var(--accent-primary);font-family:ui-monospace,monospace">${esc(item.ipa)}</div>` : ''}
              ${state.sdShowVi && item.vi ? `<div class="sd-script-vi">🇻🇳 ${esc(item.vi)}</div>` : ''}
            </div>

            ${item.targetVocab.length ? `
              <div class="chip-list" style="margin-bottom:14px">
                ${item.targetVocab.map(v => `<span class="chip">${esc(v)}</span>`).join('')}
              </div>
            ` : ''}

            <div class="sd-controls-row">
              <button type="button" class="btn btn-sm" id="sdToggleScriptBtn">${state.sdShowScript ? '🙈 Hide Text (Blind)' : '👁 Show Text'}</button>
              <button type="button" class="btn btn-sm" id="sdToggleViBtn">${state.sdShowVi ? '🇻🇳 Hide Meaning' : '🇻🇳 Show Meaning'}</button>
              <button type="button" class="btn btn-sm ${state.sdIsListening ? 'btn-primary' : ''}" id="sdSpeechCheckBtn">
                ${state.sdIsListening ? '<span class="sd-recording-pulse"></span>Listening… Stop' : '🎙️ Shadow & Check'}
              </button>
              <button type="button" class="btn btn-sm ${state.sdIsRecording ? 'btn-primary' : ''}" id="sdRecordBtn">
                ${state.sdIsRecording ? '<span class="sd-recording-pulse"></span>Stop Recording' : '⏺ Record Voice'}
              </button>
            </div>

            ${state.sdTranscript ? `
              <div style="font-size:12.5px;color:var(--ink-muted);margin-bottom:8px">
                <strong>Recognized Speech:</strong> "${esc(state.sdTranscript)}"
              </div>
            ` : ''}

            ${state.sdRecordedAudioUrl ? `
              <div style="margin:10px 0;padding:10px 12px;background:var(--bg-subtle);border-radius:var(--radius-sm)">
                <div style="font-size:11.5px;font-weight:700;color:var(--ink-muted);margin-bottom:6px">Your Recorded Shadowing:</div>
                <audio controls src="${esc(state.sdRecordedAudioUrl)}" style="width:100%;height:34px"></audio>
              </div>
            ` : ''}

            ${state.sdLastResult ? renderShadowingDiffHtml(state.sdLastResult) : ''}
            ${srsButtonsHtml}
            ${navFooterHtml}
          </div>
        `;
      } else {
        const hintObj = state.sdDictationHintLevel > 0
          ? MMShadowing.getDictationHint(item.text, state.sdDictationInput, state.sdDictationHintLevel - 1)
          : null;
        const showFullReveal = state.sdDictationRevealed || Boolean(state.sdLastResult);

        bodyHtml = `
          <div class="sd-progress-wrap">
            <div class="sd-progress-meta">
              <span>Item ${state.sdIndex + 1} of ${total}</span>
              <span>${avgAccuracy !== null ? `Session Avg: ${avgAccuracy}%` : 'Dictation Mode'}</span>
            </div>
            <div class="sd-progress-track"><div class="sd-progress-fill" style="width:${pct}%"></div></div>
          </div>

          <div class="sd-card">
            ${itemMetaHtml}
            ${audioBarHtml}

            <div class="sd-controls-row">
              <button type="button" class="btn btn-sm" id="sdToggleViBtn">${state.sdShowVi ? '🇻🇳 Hide Meaning Clue' : '🇻🇳 Show Meaning Clue'}</button>
              <span style="font-size:11.5px;color:var(--ink-muted)">Shortcuts: Ctrl+Space to replay · Ctrl+Enter to check</span>
            </div>

            ${state.sdShowVi && item.vi ? `
              <div class="sd-script-vi" style="margin-bottom:12px;padding:10px 12px;background:var(--bg-subtle);border-radius:var(--radius-sm)">
                🇻🇳 <strong>Meaning Clue:</strong> ${esc(item.vi)}
              </div>
            ` : ''}

            ${hintObj ? `
              <div class="sd-hint-box">
                <strong>Hint (${hintObj.revealedWords}/${hintObj.totalWords} words):</strong><br/>
                ${esc(hintObj.hintText)}
              </div>
            ` : ''}

            <textarea
              id="sdDictationInput"
              class="sd-dictation-textarea"
              placeholder="Listen to the audio and type the exact English sentence or vocabulary phrase here…"
              autocomplete="off"
              spellcheck="false"
            >${esc(state.sdDictationInput)}</textarea>

            <div class="sd-controls-row" style="margin-top:12px">
              <button type="button" class="btn btn-primary" id="sdCheckDictationBtn">✓ Check Answer</button>
              <button type="button" class="btn" id="sdHintBtn">💡 Hint</button>
              <button type="button" class="btn" id="sdRevealBtn">👀 Reveal Answer</button>
              <button type="button" class="btn" id="sdClearDictationBtn">↻ Clear</button>
            </div>

            ${state.sdLastResult ? renderShadowingDiffHtml(state.sdLastResult) : ''}

            ${showFullReveal ? `
              <div class="sd-script-box" style="margin-top:14px">
                <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:var(--ink-muted);margin-bottom:6px">Correct Transcript & Mind Map Vocabulary</div>
                <div class="sd-script-text" style="font-size:17px">${highlightedScript}</div>
                ${item.ipa ? `<div style="font-size:12.5px;color:var(--accent-primary);font-family:ui-monospace,monospace">${esc(item.ipa)}</div>` : ''}
                ${item.vi ? `<div class="sd-script-vi">🇻🇳 ${esc(item.vi)}</div>` : ''}
              </div>
            ` : ''}

            ${srsButtonsHtml}
            ${navFooterHtml}
          </div>
        `;
      }
    }

    host.innerHTML = `
      <div class="studio-container">
        <div class="studio-header">
          <div>
            <h1>Shadowing & Dictation Studio</h1>
            <p>Train pronunciation, fluency, and listening accuracy using vocabulary and sentences from your mind maps.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select class="form-control" id="sdTopicSelect" aria-label="Filter by topic">${topicOptions}</select>
            <select class="form-control" id="sdContentTypeSelect" aria-label="Content type">
              <option value="sentences" ${state.sdContentType === 'sentences' ? 'selected' : ''}>📖 Context Sentences</option>
              <option value="vocab" ${state.sdContentType === 'vocab' ? 'selected' : ''}>🔤 Vocabulary & Collocations</option>
              <option value="all" ${state.sdContentType === 'all' ? 'selected' : ''}>✨ Both Sentences & Vocab</option>
            </select>
            <select class="form-control" id="sdStatusSelect" aria-label="Filter by status">
              <option value="all" ${state.sdStatusFilter === 'all' ? 'selected' : ''}>All Progress</option>
              <option value="due" ${state.sdStatusFilter === 'due' ? 'selected' : ''}>Due for Review</option>
              <option value="learning" ${state.sdStatusFilter === 'learning' ? 'selected' : ''}>Learning</option>
              <option value="difficult" ${state.sdStatusFilter === 'difficult' ? 'selected' : ''}>Difficult</option>
              <option value="known" ${state.sdStatusFilter === 'known' ? 'selected' : ''}>Known</option>
            </select>
            <button type="button" class="btn" id="sdShuffleBtn">🔀 Shuffle</button>
          </div>
        </div>

        <div style="display:flex;justify-content:center">
          <div class="sd-mode-tabs" role="tablist" aria-label="Practice Mode">
            <button type="button" class="sd-mode-tab ${state.sdMode === 'shadowing' ? 'active' : ''}" id="sdTabShadowing" role="tab" aria-selected="${state.sdMode === 'shadowing'}">🎙️ Shadowing</button>
            <button type="button" class="sd-mode-tab ${state.sdMode === 'dictation' ? 'active' : ''}" id="sdTabDictation" role="tab" aria-selected="${state.sdMode === 'dictation'}">✍️ Dictation</button>
          </div>
        </div>

        ${bodyHtml}
      </div>
    `;

    // Bind Header & Mode Events
    document.getElementById('sdTopicSelect').onchange = (e) => {
      state.sdTopicFilter = e.target.value;
      buildAndRenderShadowing(false);
    };
    document.getElementById('sdContentTypeSelect').onchange = (e) => {
      state.sdContentType = e.target.value;
      buildAndRenderShadowing(false);
    };
    document.getElementById('sdStatusSelect').onchange = (e) => {
      state.sdStatusFilter = e.target.value;
      buildAndRenderShadowing(false);
    };
    document.getElementById('sdShuffleBtn').onclick = () => buildAndRenderShadowing(true);

    document.getElementById('sdTabShadowing').onclick = () => {
      if (state.sdMode === 'shadowing') return;
      stopShadowingMedia();
      state.sdMode = 'shadowing';
      state.sdLastResult = null;
      renderShadowingUI();
    };
    document.getElementById('sdTabDictation').onclick = () => {
      if (state.sdMode === 'dictation') return;
      stopShadowingMedia();
      state.sdMode = 'dictation';
      state.sdLastResult = null;
      renderShadowingUI();
    };

    const resetBtn = document.getElementById('sdResetFiltersBtn');
    if (resetBtn) {
      resetBtn.onclick = () => {
        state.sdTopicFilter = 'all';
        state.sdContentType = 'sentences';
        state.sdStatusFilter = 'all';
        buildAndRenderShadowing(false);
      };
    }

    const restartBtn = document.getElementById('sdRestartSessionBtn');
    if (restartBtn) restartBtn.onclick = () => buildAndRenderShadowing(false);

    const shuffleSessionBtn = document.getElementById('sdShuffleSessionBtn');
    if (shuffleSessionBtn) shuffleSessionBtn.onclick = () => buildAndRenderShadowing(true);

    const toSrsBtn = document.getElementById('sdToSrsBtn');
    if (toSrsBtn) toSrsBtn.onclick = () => switchView('srs');

    const currentItem = state.sdItems[state.sdIndex];
    if (!currentItem) return;

    // Audio Controls
    const retryKittenBtn = document.getElementById('sdRetryKittenBtn');
    if (retryKittenBtn) retryKittenBtn.onclick = () => refreshKittenTtsStatus();

    const toggleSetupBtn = document.getElementById('sdToggleTtsSetupBtn');
    if (toggleSetupBtn) {
      toggleSetupBtn.onclick = () => {
        state.sdShowTtsSetup = !state.sdShowTtsSetup;
        renderShadowingUI();
      };
    }

    const engineSel = document.getElementById('sdTtsEngineSelect');
    if (engineSel) {
      engineSel.onchange = (e) => {
        state.sdTtsEngine = e.target.value || 'auto';
        stopShadowingMedia();
        renderShadowingUI();
      };
    }

    const kittenVoiceSel = document.getElementById('sdKittenVoiceSelect');
    if (kittenVoiceSel) {
      kittenVoiceSel.onchange = (e) => {
        state.sdKittenVoice = e.target.value || 'Bella';
      };
    }

    const playBtn = document.getElementById('sdPlayBtn');
    if (playBtn) {
      playBtn.onclick = () => {
        if (state.sdIsSpeaking || state.sdIsLoadingAudio) {
          stopShadowingMedia();
          playBtn.textContent = '🔊 Play Audio';
        } else {
          playShadowingAudio(currentItem);
        }
      };
    }

    const slowBtn = document.getElementById('sdSlowPlayBtn');
    if (slowBtn) slowBtn.onclick = () => playShadowingAudio(currentItem, 0.75);

    const speedSel = document.getElementById('sdSpeedSelect');
    if (speedSel) {
      speedSel.onchange = (e) => {
        state.sdSpeed = Number(e.target.value) || 0.95;
      };
    }

    const accentSel = document.getElementById('sdAccentSelect');
    if (accentSel) {
      accentSel.onchange = (e) => {
        state.sdAccent = e.target.value || 'en-US';
      };
    }

    const loopBtn = document.getElementById('sdAutoLoopBtn');
    if (loopBtn) {
      loopBtn.onclick = () => {
        state.sdAutoLoop = !state.sdAutoLoop;
        if (!state.sdAutoLoop) clearTimeout(state.sdLoopTimer);
        renderShadowingUI();
      };
    }

    // Script & Meaning Toggles
    const toggleScriptBtn = document.getElementById('sdToggleScriptBtn');
    if (toggleScriptBtn) {
      toggleScriptBtn.onclick = () => {
        state.sdShowScript = !state.sdShowScript;
        renderShadowingUI();
      };
    }

    const scriptBox = document.getElementById('sdScriptTextBox');
    if (scriptBox && !state.sdShowScript) {
      scriptBox.onclick = () => {
        state.sdShowScript = true;
        renderShadowingUI();
      };
    }

    const toggleViBtn = document.getElementById('sdToggleViBtn');
    if (toggleViBtn) {
      toggleViBtn.onclick = () => {
        state.sdShowVi = !state.sdShowVi;
        renderShadowingUI();
      };
    }

    // Speech Recognition (Shadow & Check)
    const speechCheckBtn = document.getElementById('sdSpeechCheckBtn');
    if (speechCheckBtn) {
      speechCheckBtn.onclick = () => {
        if (state.sdIsListening) {
          stopShadowingMedia();
          renderShadowingUI();
          return;
        }
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
          showToast('Speech recognition is not supported in this browser.');
          return;
        }
        stopShadowingMedia();
        const rec = new SpeechRec();
        rec.lang = state.sdAccent || 'en-US';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        state.sdRecognition = rec;
        state.sdIsListening = true;
        renderShadowingUI();

        rec.onresult = (ev) => {
          const transcript = (ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || '';
          state.sdTranscript = transcript;
          state.sdLastResult = MMShadowing.evaluateShadowing(currentItem.text, transcript);
          state.sdSessionScores.push(state.sdLastResult.accuracy);
          state.sdIsListening = false;
          state.sdRecognition = null;
          renderShadowingUI();
        };
        rec.onerror = () => {
          state.sdIsListening = false;
          state.sdRecognition = null;
          showToast('Could not capture microphone speech. Please check mic permissions.');
          renderShadowingUI();
        };
        rec.onend = () => {
          state.sdIsListening = false;
          state.sdRecognition = null;
        };
        rec.start();
      };
    }

    // Voice Recorder (Self-Playback)
    const recordBtn = document.getElementById('sdRecordBtn');
    if (recordBtn) {
      recordBtn.onclick = async () => {
        if (state.sdIsRecording && state.sdMediaRecorder) {
          state.sdMediaRecorder.stop();
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder === 'undefined') {
          showToast('Voice recording is not supported in this browser.');
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          revokeRecordedAudio();
          state.sdRecordedChunks = [];
          const mr = new window.MediaRecorder(stream);
          state.sdMediaRecorder = mr;
          state.sdIsRecording = true;

          mr.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) state.sdRecordedChunks.push(ev.data);
          };
          mr.onstop = () => {
            stream.getTracks().forEach(t => t.stop());
            const blob = new Blob(state.sdRecordedChunks, { type: mr.mimeType || 'audio/webm' });
            state.sdRecordedAudioUrl = URL.createObjectURL(blob);
            state.sdIsRecording = false;
            state.sdMediaRecorder = null;
            renderShadowingUI();
          };
          mr.start();
          renderShadowingUI();
        } catch (err) {
          state.sdIsRecording = false;
          showToast('Microphone access was denied or unavailable.');
        }
      };
    }

    // Dictation Input & Check
    const dictInput = document.getElementById('sdDictationInput');
    if (dictInput) {
      dictInput.oninput = (e) => {
        state.sdDictationInput = e.target.value;
      };
      dictInput.onkeydown = (e) => {
        if (e.ctrlKey && e.code === 'Space') {
          e.preventDefault();
          playShadowingAudio(currentItem);
        } else if (e.ctrlKey && e.key === 'Enter') {
          e.preventDefault();
          const btn = document.getElementById('sdCheckDictationBtn');
          if (btn) btn.click();
        }
      };
    }

    const checkDictBtn = document.getElementById('sdCheckDictationBtn');
    if (checkDictBtn) {
      checkDictBtn.onclick = () => {
        const res = MMShadowing.evaluateDictation(currentItem.text, state.sdDictationInput);
        state.sdLastResult = res;
        state.sdSessionScores.push(res.accuracy);
        renderShadowingUI();
      };
    }

    const hintBtn = document.getElementById('sdHintBtn');
    if (hintBtn) {
      hintBtn.onclick = () => {
        const totalWords = MMShadowing.splitDisplayWords(currentItem.text).length;
        if (state.sdDictationHintLevel <= totalWords) {
          state.sdDictationHintLevel += 1;
        }
        renderShadowingUI();
      };
    }

    const revealBtn = document.getElementById('sdRevealBtn');
    if (revealBtn) {
      revealBtn.onclick = () => {
        state.sdDictationRevealed = true;
        renderShadowingUI();
      };
    }

    const clearBtn = document.getElementById('sdClearDictationBtn');
    if (clearBtn) {
      clearBtn.onclick = () => {
        state.sdDictationInput = '';
        state.sdDictationHintLevel = 0;
        state.sdDictationRevealed = false;
        state.sdLastResult = null;
        renderShadowingUI();
      };
    }

    // SRS Rating Buttons
    host.querySelectorAll('[data-sd-rate]').forEach(btn => {
      btn.onclick = () => {
        const rating = Number(btn.getAttribute('data-sd-rate'));
        const res = MMSrs.reviewNode(currentItem.node, rating);
        saveTopics('SRS updated');
        showToast(`Marked "${currentItem.node.title}" as ${res.status} (next review in ${res.srs.interval}d)`);
        resetShadowingItemState();
        state.sdIndex += 1;
        renderShadowingUI();
      };
    });

    // Item Navigation
    const prevBtn = document.getElementById('sdPrevBtn');
    if (prevBtn) {
      prevBtn.onclick = () => {
        if (state.sdIndex > 0) {
          resetShadowingItemState();
          state.sdIndex -= 1;
          renderShadowingUI();
        }
      };
    }

    const nextBtn = document.getElementById('sdNextBtn');
    if (nextBtn) {
      nextBtn.onclick = () => {
        resetShadowingItemState();
        state.sdIndex += 1;
        renderShadowingUI();
      };
    }

    const jumpBtn = document.getElementById('sdJumpMapBtn');
    if (jumpBtn) {
      jumpBtn.onclick = () => focusNodeOnCanvas(currentItem.nodeId);
    }
  }

  /* ========================================================================
     Spaced Repetition (SRS) & Learning Progress Dashboard View
     ======================================================================== */
  function renderSrsDashboard() {
    const host = document.getElementById('srsViewContent');
    if (!host) return;

    const stats = MMSrs.getLearningStats(state.topics);
    const allItems = MMSrs.collectNodes(state.topics);
    const dueItems = MMSrs.collectNodes(state.topics, { status: 'due' });

    host.innerHTML = `
      <div class="studio-container">
        <div class="studio-header">
          <div>
            <h1>Spaced Repetition & Learning Progress</h1>
            <p>Track known, learning, and difficult vocabulary across all VSTEP mind maps.</p>
          </div>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-primary" id="srsStartDueBtn">
              ⏰ Practice Due Words (${stats.dueCount})
            </button>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">Overall Mastery</div>
            <div class="stat-value" style="color:var(--accent-primary)">${stats.masteryPercent}%</div>
            <div style="font-size:11.5px;color:var(--ink-muted);margin-top:4px">${stats.total} total vocabulary nodes</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Due for Review Today</div>
            <div class="stat-value" style="color:var(--accent-coral)">${stats.dueCount}</div>
            <div style="font-size:11.5px;color:var(--ink-muted);margin-top:4px">${stats.totalReviews} lifetime reviews completed</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Known Words</div>
            <div class="stat-value" style="color:var(--accent-mint)">${stats.known}</div>
            <div style="font-size:11.5px;color:var(--ink-muted);margin-top:4px">Interval ≥ 3 days</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Learning / Difficult</div>
            <div class="stat-value" style="color:var(--accent-gold)">${stats.learning} / ${stats.difficult}</div>
            <div style="font-size:11.5px;color:var(--ink-muted);margin-top:4px">Scheduled for active recall</div>
          </div>
        </div>

        ${dueItems.length > 0 ? `
          <div class="outline-card" style="margin-bottom:20px">
            <h3 style="margin:0 0 10px">Daily Review Queue (${dueItems.length})</h3>
            <div class="chip-list">
              ${dueItems.map(item => `
                <button type="button" class="vocab-chip" data-srs-jump="${esc(item.node.id)}">
                  <span class="mm-status-dot" data-status="${esc(item.node.status || 'learning')}" style="display:inline-block;margin-right:4px"></span>
                  <b>${esc(item.node.title)}</b> — ${esc(item.node.vi)}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="outline-card">
          <h3 style="margin:0 0 12px">All Vocabulary & Expressions (${allItems.length})</h3>
          <div style="overflow-x:auto">
            <table style="width:100%;border-collapse:collapse;font-size:12.5px">
              <thead>
                <tr style="border-bottom:1px solid var(--border-subtle);text-align:left;color:var(--ink-muted)">
                  <th style="padding:8px">Word / Phrase</th>
                  <th style="padding:8px">Vietnamese</th>
                  <th style="padding:8px">Topic</th>
                  <th style="padding:8px">Level</th>
                  <th style="padding:8px">Status</th>
                  <th style="padding:8px">Interval</th>
                  <th style="padding:8px">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${allItems.slice(0, 80).map(item => `
                  <tr style="border-bottom:1px solid var(--border-subtle)">
                    <td style="padding:8px;font-weight:700">${esc(item.node.title)}</td>
                    <td style="padding:8px;color:var(--accent-mint)">${esc(item.node.vi)}</td>
                    <td style="padding:8px;color:var(--ink-muted)">${esc(item.topicName)}</td>
                    <td style="padding:8px"><span class="mm-level-tag">${esc(item.node.level || 'B2')}</span></td>
                    <td style="padding:8px"><span class="vocab-chip">${esc(item.node.status || 'new')}</span></td>
                    <td style="padding:8px">${item.node.srs?.interval || 0}d</td>
                    <td style="padding:8px">
                      <button type="button" class="btn btn-sm" data-srs-jump="${esc(item.node.id)}">View</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('srsStartDueBtn').onclick = () => {
      state.fcStatusFilter = stats.dueCount > 0 ? 'due' : 'all';
      state.fcTopicFilter = 'all';
      switchView('flashcards');
    };

    host.querySelectorAll('[data-srs-jump]').forEach(btn => {
      btn.onclick = () => focusNodeOnCanvas(btn.getAttribute('data-srs-jump'));
    });
  }

  /* ========================================================================
     VSTEP Blank Outlines & 14-Day B2 Study Plan Views
     ======================================================================== */
  function renderOutlinesView() {
    const host = document.getElementById('outlinesViewContent');
    if (!host) return;

    const sets = MMData.OUTLINE_SETS[state.outlineSkill];
    const keys = Object.keys(sets);
    const active = sets[state.outlinePart] ? state.outlinePart : keys[0];
    state.outlinePart = active;
    const currentSet = sets[active];
    const examples = currentSet.examples || [];

    host.innerHTML = `
      <div class="studio-container">
        <div class="studio-header">
          <div>
            <h1>VSTEP Speaking & Writing Answer Outlines</h1>
            <p>Plan your answer with keywords before you speak or write. Automatically saved on this device.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn ${state.outlineSkill === 'speaking' ? 'btn-primary' : ''}" data-outline-skill="speaking">🎙️ Speaking · Parts 1–3</button>
            <button type="button" class="btn ${state.outlineSkill === 'writing' ? 'btn-primary' : ''}" data-outline-skill="writing">✍️ Writing · Tasks 1–2</button>
          </div>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap">
          ${keys.map(k => `
            <button type="button" class="btn ${active === k ? 'btn-primary' : ''}" data-outline-part="${k}">
              ${state.outlineSkill === 'speaking' ? 'Part ' + k.slice(1) : (k === 't1' ? 'Task 1 · Email / Letter' : 'Task 2 · Essay')}
            </button>
          `).join('')}
        </div>

        <section class="outline-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
            <div>
              <h2 style="margin:0 0 4px">${esc(currentSet.title)}</h2>
              <p style="margin:0;color:var(--ink-muted);font-size:13px">${esc(currentSet.sub)}</p>
            </div>
            <span class="vocab-chip syn">Route: ${esc(currentSet.route)}</span>
          </div>

          <div class="outline-fields">
            ${currentSet.fields.map(([key, label, placeholder]) => `
              <div class="outline-field">
                <label for="of-${key}">${esc(label)}</label>
                <textarea id="of-${key}" data-outline-field="${state.outlineSkill}.${active}.${key}" placeholder="${esc(placeholder)}">${esc(state.outlineValues[`${state.outlineSkill}.${active}.${key}`] || '')}</textarea>
              </div>
            `).join('')}
          </div>

          <div class="inspector-card" style="margin-top:16px;border-left:3px solid var(--accent-mint)">
            <strong>B2 Self-Check Before You Finish</strong>
            <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:4px">
              Have I answered every part of the prompt? Have I explained why, added a specific example or detail, and shown the result? Are my ideas connected with clear linkers?
            </div>
          </div>

          ${examples.length ? `
            <div style="margin-top:16px">
              <h4 style="margin:0 0 8px">Task 1 · Complete Tone Examples</h4>
              ${examples.map(([label, sample]) => `
                <details style="padding:8px 0;border-top:1px solid var(--border-subtle)">
                  <summary style="cursor:pointer;font-weight:700">${esc(label)}</summary>
                  <p style="margin:8px 0 0;padding:10px;background:var(--bg-subtle);border-radius:var(--radius-sm);font-size:12.5px">${esc(sample)}</p>
                </details>
              `).join('')}
            </div>
          ` : ''}

          <div style="display:flex;justify-content:flex-end;margin-top:14px">
            <button type="button" class="btn btn-danger btn-sm" id="clearOutlineBtn">Clear This Outline</button>
          </div>
        </section>
      </div>
    `;

    host.querySelectorAll('[data-outline-skill]').forEach(btn => {
      btn.onclick = () => {
        state.outlineSkill = btn.getAttribute('data-outline-skill');
        state.outlinePart = Object.keys(MMData.OUTLINE_SETS[state.outlineSkill])[0];
        renderOutlinesView();
      };
    });

    host.querySelectorAll('[data-outline-part]').forEach(btn => {
      btn.onclick = () => {
        state.outlinePart = btn.getAttribute('data-outline-part');
        renderOutlinesView();
      };
    });

    host.querySelectorAll('[data-outline-field]').forEach(area => {
      area.oninput = () => {
        state.outlineValues[area.getAttribute('data-outline-field')] = area.value;
        localStorage.setItem(STORAGE_KEYS.OUTLINES, JSON.stringify(state.outlineValues));
      };
    });

    document.getElementById('clearOutlineBtn').onclick = () => {
      currentSet.fields.forEach(([key]) => delete state.outlineValues[`${state.outlineSkill}.${active}.${key}`]);
      localStorage.setItem(STORAGE_KEYS.OUTLINES, JSON.stringify(state.outlineValues));
      renderOutlinesView();
      showToast('Outline cleared');
    };
  }

  function renderPlanView() {
    const host = document.getElementById('planViewContent');
    if (!host) return;

    const days = MMData.PLAN_DAYS;
    const completed = days.filter((_, i) => state.planDone[i]).length;
    const pct = Math.round((completed / days.length) * 100);

    host.innerHTML = `
      <div class="studio-container">
        <div class="studio-header">
          <div>
            <h1>14-Day VSTEP B2 Study Plan</h1>
            <p>Suggested workload: about 2 hours a day. Tick each day as you complete its timed practice.</p>
          </div>
          <div style="min-width:200px;text-align:right">
            <div style="font-size:12.5px;font-weight:800">${completed} of ${days.length} days complete (${pct}%)</div>
            <div class="progress-mini-bar" style="margin-top:6px;height:8px">
              <span class="progress-seg-known" style="width:${pct}%"></span>
            </div>
          </div>
        </div>

        <div class="plan-grid">
          ${days.map(([title, task], i) => `
            <label class="plan-day ${state.planDone[i] ? 'done' : ''}">
              <input type="checkbox" data-plan-idx="${i}" ${state.planDone[i] ? 'checked' : ''} style="width:17px;height:17px;accent-color:var(--accent-mint)" />
              <div>
                <strong style="font-size:13.5px">${esc(title)}</strong>
                <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-secondary)">${esc(task)}</p>
              </div>
            </label>
          `).join('')}
        </div>
      </div>
    `;

    host.querySelectorAll('[data-plan-idx]').forEach(box => {
      box.onchange = () => {
        state.planDone[box.getAttribute('data-plan-idx')] = box.checked;
        localStorage.setItem(STORAGE_KEYS.PLAN, JSON.stringify(state.planDone));
        renderPlanView();
      };
    });
  }

  /* ========================================================================
     Search Dropdown & Global Navigation
     ======================================================================== */
  function handleSearchInput(query) {
    state.searchQuery = query;
    const clearBtn = document.getElementById('searchClearBtn');
    const dropdown = document.getElementById('searchDropdown');
    if (clearBtn) clearBtn.classList.toggle('visible', query.trim().length > 0);

    renderMindMapCanvas();

    const q = query.toLowerCase().trim();
    if (!q || !dropdown) {
      if (dropdown) dropdown.classList.remove('open');
      return;
    }

    const matches = [];
    state.topics.forEach(t => {
      function walk(node, path) {
        const hay = `${node.title} ${node.vi || ''} ${node.note || ''} ${(node.synonyms || []).join(' ')}`.toLowerCase();
        if (hay.includes(q)) {
          matches.push({ node, topic: t, path: path.join(' › ') });
        }
        (node.children || []).forEach(c => walk(c, path.concat(node.title)));
      }
      walk(t.root, [t.name]);
    });

    if (!matches.length) {
      dropdown.innerHTML = `<div style="padding:12px;color:var(--ink-muted);font-size:12.5px">No matching vocabulary nodes found.</div>`;
    } else {
      dropdown.innerHTML = matches.slice(0, 15).map(m => `
        <button type="button" class="search-result-item" data-search-jump="${esc(m.node.id)}">
          <div class="search-result-top">
            <span class="search-result-word">${esc(m.node.title)}</span>
            <span class="search-result-vi">${esc(m.node.vi)}</span>
          </div>
          <div class="search-result-path">${esc(m.path)}</div>
        </button>
      `).join('');

      dropdown.querySelectorAll('[data-search-jump]').forEach(btn => {
        btn.onclick = () => {
          dropdown.classList.remove('open');
          focusNodeOnCanvas(btn.getAttribute('data-search-jump'));
        };
      });
    }
    dropdown.classList.add('open');
  }

  /* ========================================================================
     Import & Export (JSON, PNG, PDF)
     ======================================================================== */
  function exportJsonBackup() {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      topics: state.topics,
      outlines: state.outlineValues,
      planDone: state.planDone
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vstep-mindmap-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported JSON mind map backup');
  }

  function handleImportJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const check = MMSrs.validateImportedJson(String(reader.result || ''));
      if (!check.valid) {
        alert('Import Failed: ' + check.error);
        showToast('Invalid JSON file rejected safely');
        return;
      }
      pushUndoSnapshot('Import JSON');
      state.topics = MMData.normalizeTopics(check.data.topics);
      if (check.data.outlines) {
        state.outlineValues = check.data.outlines;
        localStorage.setItem(STORAGE_KEYS.OUTLINES, JSON.stringify(state.outlineValues));
      }
      if (check.data.planDone) {
        state.planDone = check.data.planDone;
        localStorage.setItem(STORAGE_KEYS.PLAN, JSON.stringify(state.planDone));
      }
      state.activeTopicId = state.topics[0].id;
      state.selectedNodeId = state.topics[0].root.id;
      MMCanvas.computeAutoLayout(state.topics[0].root, state.layoutMode, false);
      saveTopics('Imported');
      fitCanvasToViewport();
      renderAll();
      showToast(`Successfully imported ${state.topics.length} mind map topics!`);
    };
    reader.readAsText(file);
  }

  function exportPngImage() {
    const topic = getActiveTopic();
    if (!topic) return;
    MMCanvas.exportMindMapToPng(topic, state.layoutMode, (blob, dataUrl) => {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${topic.id || 'mindmap'}.png`;
      a.click();
      showToast('Downloaded high-resolution PNG mind map!');
    });
  }

  function exportPdfDocument() {
    const topic = getActiveTopic();
    if (!topic) return;
    MMCanvas.exportMindMapToPng(topic, state.layoutMode, (blob, dataUrl) => {
      const win = window.open('', '_blank');
      if (!win) {
        window.print();
        return;
      }
      const nodes = MMSrs.collectNodes([topic]);
      win.document.write(`
        <!doctype html>
        <html>
        <head>
          <title>${esc(topic.name)} - VSTEP Mind Map PDF</title>
          <style>
            body { font-family: Inter, Segoe UI, sans-serif; padding: 24px; color: #162338; }
            h1 { margin: 0 0 4px; font-size: 22px; }
            p { margin: 0 0 16px; color: #556; font-size: 13px; }
            img { max-width: 100%; border: 1px solid #dde3ed; border-radius: 12px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #dde3ed; padding: 7px 9px; text-align: left; }
            th { background: #f4f6fb; }
          </style>
        </head>
        <body>
          <h1>${esc(topic.name)} (${esc(topic.viName)})</h1>
          <p>${esc(topic.description || 'VSTEP English Learning Mind Map & Vocabulary Summary')}</p>
          <img src="${dataUrl}" alt="Mind Map Visual" />
          <h3>Vocabulary & Structure Breakdown (${nodes.length} items)</h3>
          <table>
            <thead><tr><th>English Expression</th><th>Vietnamese</th><th>IPA / POS</th><th>Context Note & Example</th></tr></thead>
            <tbody>
              ${nodes.map(item => `
                <tr>
                  <td><b>${esc(item.node.title)}</b></td>
                  <td>${esc(item.node.vi)}</td>
                  <td>${esc(item.node.ipa)} ${esc(item.node.pos ? '[' + item.node.pos + ']' : '')}</td>
                  <td>${esc(item.node.note)} ${item.node.examples?.[0] ? `<br><i>e.g. ${esc(item.node.examples[0].en)}</i>` : ''}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <script>window.onload = () => { setTimeout(() => window.print(), 350); };<\/script>
        </body>
        </html>
      `);
      win.document.close();
      showToast('Opened print-ready PDF view');
    });
  }

  /* ========================================================================
     View Switching & Master Render
     ======================================================================== */
  function switchView(viewName) {
    if (state.activeView === 'shadowing' && viewName !== 'shadowing') {
      stopShadowingMedia();
    }
    state.activeView = viewName;
    document.querySelectorAll('[data-nav-view]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-nav-view') === viewName);
    });

    const mmStage = document.getElementById('mindmapStageView');
    if (mmStage) mmStage.style.display = viewName === 'mindmap' ? 'flex' : 'none';

    const views = {
      flashcards: 'flashcardsStudioView',
      quiz: 'quizStudioView',
      shadowing: 'shadowingStudioView',
      srs: 'srsStudioView',
      outlines: 'outlinesStudioView',
      plan: 'planStudioView'
    };

    Object.keys(views).forEach(k => {
      const el = document.getElementById(views[k]);
      if (el) el.classList.toggle('active', k === viewName);
    });

    if (viewName === 'flashcards') buildAndRenderFlashcards();
    else if (viewName === 'quiz') {
      if (!state.quizQuestions.length) startNewQuiz();
      else renderQuizUI();
    }
    else if (viewName === 'shadowing') {
      if (state.sdKittenStatus === 'checking') refreshKittenTtsStatus();
      if (!state.sdItems.length) buildAndRenderShadowing(false);
      else renderShadowingUI();
    }
    else if (viewName === 'srs') renderSrsDashboard();
    else if (viewName === 'outlines') renderOutlinesView();
    else if (viewName === 'plan') renderPlanView();
    else if (viewName === 'mindmap') {
      renderMindMapCanvas();
      renderInspector();
    }
  }

  function renderAll() {
    renderSidebar();
    if (state.activeView === 'mindmap') {
      renderMindMapCanvas();
      renderInspector();
    } else {
      switchView(state.activeView);
    }
  }

  /* Theme Management */
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      btn.textContent = isDark ? '☀ Light' : '☾ Dark';
      btn.setAttribute('aria-pressed', String(isDark));
    }
  }

  /* Initialize Application */
  function initApp() {
    loadState();
    applyTheme(localStorage.getItem(STORAGE_KEYS.THEME) || 'light');
    initCanvasViewportEvents();

    // Top Navigation Modes
    document.querySelectorAll('[data-nav-view]').forEach(btn => {
      btn.onclick = () => switchView(btn.getAttribute('data-nav-view'));
    });

    // Sidebar Toggles
    document.getElementById('toggleSidebarBtn').onclick = () => {
      document.getElementById('leftSidebar').classList.toggle('collapsed');
    };
    document.getElementById('toggleInspectorBtn').onclick = () => {
      document.getElementById('rightInspector').classList.toggle('collapsed');
    };

    // Add New Topic Button (Always creates valid mandatory 4-level structure)
    document.getElementById('newTopicBtn').onclick = () => {
      const name = prompt('Enter new Mind Map Topic name (English):', 'Media & Communication');
      if (!name || !name.trim()) return;
      const viName = prompt('Enter Vietnamese topic translation:', 'Truyền thông & Giao tiếp') || '';
      pushUndoSnapshot('Create new topic');
      const built = MMAi.buildValidatedTopicMindMap({ topicPrompt: name.trim(), level: 'B2' });
      const newTopic = built.topic;
      newTopic.name = name.trim();
      if (viName.trim()) {
        newTopic.viName = viName.trim();
        newTopic.root.vi = viName.trim();
      }
      MMData.validateTopicMindMap(newTopic);
      MMCanvas.computeAutoLayout(newTopic.root, state.layoutMode, true);
      state.topics.unshift(newTopic);
      state.activeTopicId = newTopic.id;
      state.selectedNodeId = newTopic.root.id;
      saveTopics();
      switchView('mindmap');
      fitCanvasToViewport();
      renderAll();
      showToast('✓ New topic created with full Advantages & Disadvantages structure!');
    };

    // Language Mode & CEFR Level Switchers + Speaking/Writing Answer Generator
    const langSel = document.getElementById('langModeSelect');
    if (langSel) {
      langSel.value = state.languageMode;
      langSel.onchange = (e) => {
        state.languageMode = e.target.value;
        localStorage.setItem(STORAGE_KEYS.LANG_MODE, state.languageMode);
        renderMindMapCanvas();
        renderInspector();
        showToast(state.languageMode === 'both' ? 'Showing English + Vietnamese' : (state.languageMode === 'en' ? 'Showing English only' : 'Showing Vietnamese only'));
      };
    }

    const cefrSel = document.getElementById('topicCefrSelect');
    if (cefrSel) {
      cefrSel.onchange = (e) => {
        const topic = getActiveTopic();
        if (!topic) return;
        const targetLevel = e.target.value;
        pushUndoSnapshot(`Adapt CEFR ${targetLevel}`);
        const adapted = MMAi.adaptTopicToCefr(topic, targetLevel);
        const idx = state.topics.findIndex(t => t.id === topic.id);
        if (idx !== -1) state.topics[idx] = adapted;
        MMCanvas.computeAutoLayout(adapted.root, state.layoutMode, true);
        saveTopics(`CEFR ${targetLevel}`);
        renderAll();
        showToast(`Adapted topic difficulty to CEFR ${targetLevel}`);
      };
    }

    const openAnswerBtn = document.getElementById('openAnswerGenBtn');
    if (openAnswerBtn) {
      openAnswerBtn.onclick = () => openAnswerGeneratorModal(state.selectedNodeId);
    }

    // AI / Curriculum Generator Button
    document.getElementById('openAiGeneratorBtn').onclick = () => {
      openAiModal('generate-topic', null);
    };

    // Search Box
    const searchInput = document.getElementById('globalSearchInput');
    searchInput.oninput = (e) => handleSearchInput(e.target.value);
    document.getElementById('searchClearBtn').onclick = () => {
      searchInput.value = '';
      handleSearchInput('');
    };
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) {
        document.getElementById('searchDropdown')?.classList.remove('open');
      }
    });

    // Canvas Controls: Undo, Redo, Zoom, Layout, Expand/Collapse, Focus Mode
    document.getElementById('undoBtn').onclick = undo;
    document.getElementById('redoBtn').onclick = redo;
    document.getElementById('zoomInBtn').onclick = () => {
      state.zoom = Math.min(2.4, state.zoom * 1.15);
      applyViewportTransform();
    };
    document.getElementById('zoomOutBtn').onclick = () => {
      state.zoom = Math.max(0.25, state.zoom / 1.15);
      applyViewportTransform();
    };
    document.getElementById('zoomFitBtn').onclick = fitCanvasToViewport;

    document.getElementById('layoutModeSelect').onchange = (e) => {
      state.layoutMode = e.target.value;
      const topic = getActiveTopic();
      if (topic) {
        pushUndoSnapshot('Auto layout');
        MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
        saveTopics();
        fitCanvasToViewport();
        renderMindMapCanvas();
        showToast(`Applied ${state.layoutMode} layout`);
      }
    };

    document.getElementById('autoLayoutBtn').onclick = () => {
      const topic = getActiveTopic();
      if (topic) {
        pushUndoSnapshot('Tidy layout');
        MMCanvas.computeAutoLayout(topic.root, state.layoutMode, true);
        saveTopics();
        fitCanvasToViewport();
        renderMindMapCanvas();
        showToast('Mind map layout tidied');
      }
    };

    document.getElementById('expandAllBtn').onclick = () => setAllCollapsed(false);
    document.getElementById('collapseAllBtn').onclick = () => setAllCollapsed(true);

    document.getElementById('cancelConnectBtn').onclick = () => {
      state.connectingFromId = null;
      document.getElementById('mmViewport')?.classList.remove('connecting');
      renderMindMapCanvas();
    };

    document.getElementById('focusModeBtn').onclick = () => {
      document.body.classList.toggle('focus-mode');
      showToast(document.body.classList.contains('focus-mode') ? 'Focus mode enabled (press Esc to exit)' : 'Focus mode exited');
    };

    // Export / Import Menu Controls
    document.getElementById('exportJsonBtn').onclick = exportJsonBackup;
    document.getElementById('exportPngBtn').onclick = exportPngImage;
    document.getElementById('exportPdfBtn').onclick = exportPdfDocument;
    document.getElementById('importJsonBtn').onclick = () => document.getElementById('importFileInput').click();
    document.getElementById('importFileInput').onchange = (e) => {
      if (e.target.files && e.target.files[0]) {
        handleImportJsonFile(e.target.files[0]);
        e.target.value = '';
      }
    };

    document.getElementById('resetStarterBtn').onclick = () => {
      if (confirm('Restore all starter VSTEP vocabulary & strategy mind maps?')) {
        pushUndoSnapshot('Reset to starter maps');
        state.topics = clone(MMData.STARTER_TOPICS);
        state.activeTopicId = state.topics[0].id;
        state.selectedNodeId = state.topics[0].root.id;
        MMCanvas.computeAutoLayout(state.topics[0].root, state.layoutMode, true);
        saveTopics('Restored');
        fitCanvasToViewport();
        renderAll();
        showToast('Starter VSTEP maps restored');
      }
    };

    document.getElementById('themeToggleBtn').onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    };

    // Node Modal Events
    document.getElementById('nodeForm').onsubmit = handleNodeFormSubmit;
    document.getElementById('cancelNodeModalBtn').onclick = closeNodeModal;
    document.getElementById('autoFillCwerBtn').onclick = autoFillCwerFields;
    document.getElementById('nodeModalBackdrop').onclick = (e) => {
      if (e.target.id === 'nodeModalBackdrop') closeNodeModal();
    };

    // AI Modal Events
    document.getElementById('aiRunBtn').onclick = runAiGeneration;
    document.getElementById('aiApproveBtn').onclick = approveAndSaveAiDraft;
    document.getElementById('aiCancelBtn').onclick = () => document.getElementById('aiModalBackdrop').classList.remove('open');
    document.getElementById('aiModalBackdrop').onclick = (e) => {
      if (e.target.id === 'aiModalBackdrop') document.getElementById('aiModalBackdrop').classList.remove('open');
    };

    // Speaking & Writing Answer Generator Modal Events
    const closeAnswerModal = () => document.getElementById('answerGenModalBackdrop')?.classList.remove('open');
    document.getElementById('answerGenCloseBtn').onclick = closeAnswerModal;
    document.getElementById('answerGenCloseTopBtn').onclick = closeAnswerModal;
    document.getElementById('answerGenModalBackdrop').onclick = (e) => {
      if (e.target.id === 'answerGenModalBackdrop') closeAnswerModal();
    };
    document.getElementById('answerGenBranchFilter').onchange = () => {
      const topic = getActiveTopic();
      if (topic) renderAnswerGenChecklist(topic, null);
      runAnswerGeneration();
    };
    document.getElementById('answerGenLevelSelect').onchange = runAnswerGeneration;
    document.getElementById('answerGenRunBtn').onclick = runAnswerGeneration;
    document.getElementById('answerGenTabSpeaking').onclick = () => {
      state.answerGenTab = 'speaking';
      renderAnswerGenOutput();
    };
    document.getElementById('answerGenTabWriting').onclick = () => {
      state.answerGenTab = 'writing';
      renderAnswerGenOutput();
    };
    document.getElementById('answerGenSpeakBtn').onclick = () => {
      const res = state.answerGenResult;
      if (!res) return;
      const text = state.answerGenTab === 'speaking' ? res.speaking.en : res.writing.en;
      speakText(text, 'en-US');
    };
    document.getElementById('answerGenCopyBtn').onclick = () => {
      const res = state.answerGenResult;
      if (!res) return;
      const text = state.answerGenTab === 'speaking' ? res.speaking.en : res.writing.en;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast('Copied answer to clipboard!')).catch(() => showToast('Copy unavailable'));
      } else {
        showToast('Clipboard API unavailable in this context');
      }
    };
    document.getElementById('answerGenSaveOutlineBtn').onclick = () => {
      const res = state.answerGenResult;
      if (!res) return;
      if (state.answerGenTab === 'speaking') {
        state.outlineSkill = 'speaking';
        state.outlinePart = 'p3';
        state.outlineValues['speaking.p3.point1'] = res.speaking.en;
      } else {
        state.outlineSkill = 'writing';
        state.outlinePart = 't2';
        state.outlineValues['writing.t2.body1'] = res.writing.en;
      }
      localStorage.setItem(STORAGE_KEYS.OUTLINES, JSON.stringify(state.outlineValues));
      closeAnswerModal();
      switchView('outlines');
      showToast('Saved generated draft to VSTEP Outlines!');
    };

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (e.key === 'Escape') {
        closeNodeModal();
        document.getElementById('aiModalBackdrop')?.classList.remove('open');
        document.getElementById('answerGenModalBackdrop')?.classList.remove('open');
        if (state.connectingFromId) {
          state.connectingFromId = null;
          renderMindMapCanvas();
        }
        if (document.body.classList.contains('focus-mode')) {
          document.body.classList.remove('focus-mode');
        }
      }
      if (!inInput && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (!inInput && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (!inInput && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput.focus();
      } else if (!inInput && state.activeView === 'flashcards') {
        if (e.key === ' ') {
          e.preventDefault();
          document.getElementById('fcFlipBox')?.click();
        } else if (['1', '2', '3', '4'].includes(e.key)) {
          const btn = document.querySelector(`[data-fc-rate="${e.key}"]`);
          if (btn) btn.click();
        }
      }
    });

    renderAll();
    setTimeout(fitCanvasToViewport, 60);
    MMAi.checkServerAiStatus();
  }

  global.MMApp = {
    state,
    initApp,
    selectTopic,
    focusNodeOnCanvas,
    switchView,
    undo,
    redo
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
