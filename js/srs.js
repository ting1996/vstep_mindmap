/* ==========================================================================
   Learning Engine: Spaced Repetition (SM-2), Flashcards, Quiz & Validation
   (js/srs.js)
   ========================================================================== */

(function (global) {
  'use strict';

  const DAY_MS = 24 * 60 * 60 * 1000;

  /**
   * SuperMemo SM-2 Spaced Repetition Algorithm
   * @param {Object} currentSrs - { interval, repetition, efactor, dueDate, lastReviewed, history }
   * @param {number} quality - Recall rating: 1 (Again/Fail), 2 (Hard), 3 (Good), 4 (Easy)
   * @param {number} [nowMs] - Timestamp in ms
   * @returns {Object} Updated SRS state and recommended learning status
   */
  function calculateSM2(currentSrs, quality, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const prev = Object.assign({
      interval: 0,
      repetition: 0,
      efactor: 2.5,
      dueDate: null,
      lastReviewed: null,
      history: []
    }, currentSrs || {});

    // Map 1..4 button rating to SM-2 0..5 scale (1->1, 2->3, 3->4, 4->5)
    const qMap = { 1: 1, 2: 3, 3: 4, 4: 5 };
    const q = qMap[quality] !== undefined ? qMap[quality] : 3;

    let repetition = prev.repetition;
    let interval = prev.interval;
    let efactor = prev.efactor;

    if (q < 3) {
      repetition = 0;
      interval = 1;
    } else {
      if (repetition === 0) {
        interval = 1;
      } else if (repetition === 1) {
        interval = 3;
      } else {
        interval = Math.max(1, Math.round(interval * efactor));
      }
      if (quality === 4) {
        interval = Math.round(interval * 1.3);
      }
      repetition += 1;
    }

    efactor = efactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    if (efactor < 1.3) efactor = 1.3;
    efactor = Math.round(efactor * 100) / 100;

    // If rated "Again" (1), due in 10 minutes (same day review); otherwise interval days
    const dueOffsetMs = quality === 1 ? (10 * 60 * 1000) : (interval * DAY_MS);
    const dueDate = new Date(now + dueOffsetMs).toISOString();
    const lastReviewed = new Date(now).toISOString();

    const history = Array.isArray(prev.history) ? prev.history.slice(-29) : [];
    history.push({
      date: lastReviewed,
      quality: quality,
      interval: interval
    });

    let status = 'learning';
    if (quality === 1) {
      status = 'difficult';
    } else if (quality === 2) {
      status = repetition >= 3 ? 'learning' : 'difficult';
    } else if (repetition >= 2 && quality >= 3) {
      status = 'known';
    }

    return {
      srs: {
        interval,
        repetition,
        efactor,
        dueDate,
        lastReviewed,
        history
      },
      status
    };
  }

  /**
   * Apply a review rating directly to a vocabulary node
   */
  function reviewNode(node, quality, nowMs) {
    if (!node) return null;
    const result = calculateSM2(node.srs, quality, nowMs);
    node.srs = result.srs;
    node.status = result.status;
    return result;
  }

  /**
   * Check whether a node is due for review
   */
  function isNodeDue(node, nowMs) {
    if (!node) return false;
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (node.status === 'difficult') return true;
    if (!node.srs || !node.srs.dueDate) {
      return node.status === 'learning';
    }
    const dueTime = Date.parse(node.srs.dueDate);
    if (Number.isNaN(dueTime)) return false;
    return dueTime <= now;
  }

  /**
   * Traverse topics and collect studyable vocabulary/structure nodes
   */
  function collectNodes(topics, options) {
    const opts = options || {};
    const list = [];
    const topicArr = Array.isArray(topics) ? topics : [];

    function walk(node, topic, path, depth) {
      if (!node) return;
      const isRoot = depth === 0;
      const hasStudyContent = Boolean(node.vi || node.note || (node.examples && node.examples.length));
      if (!isRoot && hasStudyContent) {
        if (!opts.branchId || path.some(p => p.id === opts.branchId) || node.id === opts.branchId) {
          list.push({
            node,
            topicId: topic.id,
            topicName: topic.name,
            path: path.map(p => p.title).join(' › '),
            depth
          });
        }
      }
      const kids = node.children || [];
      const nextPath = path.concat(node);
      for (let i = 0; i < kids.length; i++) {
        walk(kids[i], topic, nextPath, depth + 1);
      }
    }

    for (let i = 0; i < topicArr.length; i++) {
      const t = topicArr[i];
      if (opts.topicId && opts.topicId !== 'all' && t.id !== opts.topicId) continue;
      walk(t.root, t, [], 0);
    }

    let filtered = list;
    if (opts.status && opts.status !== 'all') {
      if (opts.status === 'due') {
        filtered = filtered.filter(item => isNodeDue(item.node, opts.nowMs));
      } else if (opts.status === 'saved') {
        filtered = filtered.filter(item => Boolean(item.node.savedAsFlashcard));
      } else {
        filtered = filtered.filter(item => (item.node.status || 'new') === opts.status);
      }
    }

    if (opts.level && opts.level !== 'all') {
      filtered = filtered.filter(item => item.node.level === opts.level);
    }

    return filtered;
  }

  /**
   * Compute overall learning progress and SRS statistics
   */
  function getLearningStats(topics, nowMs) {
    const all = collectNodes(topics);
    let known = 0;
    let learning = 0;
    let difficult = 0;
    let newCount = 0;
    let dueCount = 0;
    let totalReviews = 0;

    for (let i = 0; i < all.length; i++) {
      const n = all[i].node;
      const st = n.status || 'new';
      if (st === 'known') known++;
      else if (st === 'learning') learning++;
      else if (st === 'difficult') difficult++;
      else newCount++;

      if (isNodeDue(n, nowMs)) dueCount++;
      if (n.srs && Array.isArray(n.srs.history)) {
        totalReviews += n.srs.history.length;
      }
    }

    const total = all.length;
    const masteryPercent = total > 0 ? Math.round(((known + learning * 0.5) / total) * 100) : 0;

    return {
      total,
      known,
      learning,
      difficult,
      newCount,
      dueCount,
      totalReviews,
      masteryPercent
    };
  }

  /**
   * Mask a target word or phrase inside an example sentence for fill-in-the-blank
   */
  function maskSentence(sentence, targetWord) {
    if (!sentence || !targetWord) return { masked: sentence || '', answer: targetWord || '' };
    // Try full phrase or main keyword (longer than 3 chars)
    const cleanTarget = targetWord.replace(/[＋−+]/g, '').trim();
    const escaped = cleanTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const fullRegex = new RegExp(escaped, 'i');
    if (fullRegex.test(sentence)) {
      const match = sentence.match(fullRegex)[0];
      return {
        masked: sentence.replace(fullRegex, '_______'),
        answer: match
      };
    }

    // Fallback: pick the longest content word (>= 4 letters) from targetWord that appears in sentence
    const parts = cleanTarget.split(/[\s/,&-]+/).filter(w => w.length >= 4).sort((a, b) => b.length - a.length);
    for (let i = 0; i < parts.length; i++) {
      const partEsc = parts[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const partRegex = new RegExp('\\b' + partEsc + '\\w*\\b', 'i');
      if (partRegex.test(sentence)) {
        const match = sentence.match(partRegex)[0];
        return {
          masked: sentence.replace(partRegex, '_______'),
          answer: match
        };
      }
    }

    return {
      masked: sentence + ' (Target: _______)',
      answer: cleanTarget
    };
  }

  /**
   * Generate interactive quiz questions from mind map nodes
   * Question types: 'mcq-en-vi', 'mcq-vi-en', 'fill-blank', 'listening'
   */
  function generateQuizQuestions(topics, options) {
    const opts = options || {};
    const pool = collectNodes(topics, {
      topicId: opts.topicId,
      branchId: opts.branchId
    }).filter(item => item.node.vi && item.node.title);

    if (pool.length === 0) return [];

    // Deterministic or random shuffle
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    const count = Math.min(opts.count || 8, shuffled.length);
    const selected = shuffled.slice(0, count);
    const allPool = collectNodes(topics).filter(item => item.node.vi && item.node.title);

    const questions = [];
    const allowedTypes = opts.questionType && opts.questionType !== 'mixed'
      ? [opts.questionType]
      : ['mcq-en-vi', 'mcq-vi-en', 'fill-blank', 'listening'];

    for (let i = 0; i < selected.length; i++) {
      const item = selected[i];
      const n = item.node;
      let qType = allowedTypes[i % allowedTypes.length];

      // Fall back to mcq-en-vi if fill-blank is selected but node has no examples
      if (qType === 'fill-blank' && (!n.examples || !n.examples.length)) {
        qType = 'mcq-en-vi';
      }

      // Pick 3 distractors
      const distractors = allPool
        .filter(other => other.node.id !== n.id && other.node.vi !== n.vi)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);

      if (qType === 'mcq-en-vi') {
        const choices = distractors.map(d => d.node.vi).concat(n.vi).sort(() => Math.random() - 0.5);
        questions.push({
          id: 'q_' + i + '_' + n.id,
          type: 'mcq-en-vi',
          nodeId: n.id,
          topicName: item.topicName,
          prompt: `What is the Vietnamese meaning of “${n.title}”?`,
          word: n.title,
          ipa: n.ipa || '',
          hint: n.note || '',
          choices,
          correctAnswer: n.vi,
          explanation: `${n.title} (${n.pos || 'phrase'}) means “${n.vi}”. ${n.note || ''}`
        });
      } else if (qType === 'mcq-vi-en') {
        const choices = distractors.map(d => d.node.title).concat(n.title).sort(() => Math.random() - 0.5);
        questions.push({
          id: 'q_' + i + '_' + n.id,
          type: 'mcq-vi-en',
          nodeId: n.id,
          topicName: item.topicName,
          prompt: `Which English word or phrase matches “${n.vi}”?`,
          word: n.title,
          ipa: n.ipa || '',
          hint: n.note || '',
          choices,
          correctAnswer: n.title,
          explanation: `“${n.vi}” translates to “${n.title}” ${n.ipa ? '(' + n.ipa + ')' : ''}.`
        });
      } else if (qType === 'fill-blank') {
        const ex = n.examples[0];
        const maskedObj = maskSentence(ex.en, n.title);
        questions.push({
          id: 'q_' + i + '_' + n.id,
          type: 'fill-blank',
          nodeId: n.id,
          topicName: item.topicName,
          prompt: 'Complete the sentence in context:',
          sentence: maskedObj.masked,
          viTranslation: ex.vi,
          word: n.title,
          hint: `Meaning: ${n.vi} (${n.answer || maskedObj.answer[0] + '...'})`,
          correctAnswer: maskedObj.answer,
          altAnswer: n.title,
          explanation: `Full sentence: “${ex.en}” — (${ex.vi})`
        });
      } else if (qType === 'listening') {
        const choices = distractors.map(d => d.node.title).concat(n.title).sort(() => Math.random() - 0.5);
        questions.push({
          id: 'q_' + i + '_' + n.id,
          type: 'listening',
          nodeId: n.id,
          topicName: item.topicName,
          prompt: 'Listen to the pronunciation and select or speak the matching expression:',
          word: n.title,
          vi: n.vi,
          ipa: n.ipa || '',
          choices,
          correctAnswer: n.title,
          explanation: `${n.title} ${n.ipa || ''} — ${n.vi}. ${n.note || ''}`
        });
      }
    }

    return questions;
  }

  /**
   * Generate word-matching pairs for the Matching Exercise game
   */
  function generateMatchingPairs(topics, options) {
    const opts = options || {};
    const pool = collectNodes(topics, { topicId: opts.topicId })
      .filter(item => item.node.title && item.node.vi);
    const selected = pool.slice().sort(() => Math.random() - 0.5).slice(0, opts.count || 6);

    const tiles = [];
    selected.forEach(item => {
      tiles.push({
        id: 'en_' + item.node.id,
        pairId: item.node.id,
        lang: 'en',
        text: item.node.title
      });
      tiles.push({
        id: 'vi_' + item.node.id,
        pairId: item.node.id,
        lang: 'vi',
        text: item.node.vi
      });
    });

    return {
      pairCount: selected.length,
      tiles: tiles.sort(() => Math.random() - 0.5)
    };
  }

  /**
   * Validate and sanitize imported JSON mind map backups safely
   * @param {string} rawJson
   * @returns {{ valid: boolean, error?: string, data?: Object }}
   */
  function validateImportedJson(rawJson) {
    if (typeof rawJson !== 'string' || !rawJson.trim()) {
      return { valid: false, error: 'The imported file is empty.' };
    }
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch (err) {
      return { valid: false, error: 'Invalid JSON syntax: ' + err.message };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'JSON root must be an object or array of mind map topics.' };
    }

    // Support either { topics: [...], outlines: {...}, planDone: {...} } or a direct array of topics
    const rawTopics = Array.isArray(parsed) ? parsed : parsed.topics;
    if (!Array.isArray(rawTopics) || rawTopics.length === 0) {
      return { valid: false, error: 'No valid mind map topics array found in the file.' };
    }

    // Verify each topic has a title/name and root or items
    for (let i = 0; i < rawTopics.length; i++) {
      const t = rawTopics[i];
      if (!t || typeof t !== 'object') {
        return { valid: false, error: `Topic at index ${i} is malformed.` };
      }
      const hasRoot = (t.root && typeof t.root.title === 'string') || typeof t.title === 'string' || typeof t.name === 'string';
      if (!hasRoot) {
        return { valid: false, error: `Topic at index ${i} is missing a title or root node.` };
      }
    }

    return {
      valid: true,
      data: {
        topics: rawTopics,
        outlines: (parsed.outlines && typeof parsed.outlines === 'object') ? parsed.outlines : null,
        planDone: (parsed.planDone && typeof parsed.planDone === 'object') ? parsed.planDone : null
      }
    };
  }

  const exported = {
    calculateSM2,
    reviewNode,
    isNodeDue,
    collectNodes,
    getLearningStats,
    maskSentence,
    generateQuizQuestions,
    generateMatchingPairs,
    validateImportedJson
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  global.MMSrs = exported;
})(typeof window !== 'undefined' ? window : globalThis);
