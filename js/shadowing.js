/* ==========================================================================
   Shadowing & Dictation Practice Engine (js/shadowing.js)
   Collects mindmap vocabulary & context sentences, computes word-level LCS
   diff/accuracy for Dictation & Shadowing, and provides progressive hints.
   ========================================================================== */

(function (global) {
  'use strict';

  const CWER_TYPES = new Set(['claim', 'why', 'example', 'result']);

  /**
   * Normalize a single word token for comparison:
   * - Lowercase
   * - Strip surrounding punctuation and symbols
   * - Remove internal apostrophes so contractions (don't / dont) compare cleanly
   */
  function normalizeToken(word) {
    return String(word || '')
      .toLowerCase()
      .replace(/^[\s.,!?;:"'()[\]{}—–\-…]+|[\s.,!?;:"'()[\]{}—–\-…]+$/g, '')
      .replace(/['’]/g, '');
  }

  /**
   * Normalize full text for deduplication
   */
  function normalizeText(text) {
    return tokenizeWords(text).join(' ');
  }

  /**
   * Split text into displayable whitespace-delimited tokens
   */
  function splitDisplayWords(text) {
    return String(text || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  /**
   * Extract normalized comparable word tokens from text
   */
  function tokenizeWords(text) {
    const raw = splitDisplayWords(text);
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const norm = normalizeToken(raw[i]);
      if (norm) out.push(norm);
    }
    return out;
  }

  /**
   * Fallback node traversal if MMSrs is not loaded
   */
  function fallbackCollectNodes(topics, opts) {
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
    return list;
  }

  function cleanUniqueTerms(terms) {
    const seen = new Set();
    const out = [];
    (terms || []).forEach(t => {
      const s = String(t || '').trim();
      const key = s.toLowerCase();
      if (s.length >= 2 && !seen.has(key)) {
        seen.add(key);
        out.push(s);
      }
    });
    return out;
  }

  /**
   * Collect Shadowing & Dictation practice items from mindmap topics
   * @param {Array} topics
   * @param {Object} [options] - { topicId, branchId, status, contentType: 'sentences'|'vocab'|'all', shuffle, nowMs }
   */
  function collectPracticeItems(topics, options) {
    const opts = options || {};
    const contentType = opts.contentType || 'sentences';
    const collector = (global.MMSrs && typeof global.MMSrs.collectNodes === 'function')
      ? global.MMSrs.collectNodes
      : fallbackCollectNodes;

    const entries = collector(topics, {
      topicId: opts.topicId || 'all',
      branchId: opts.branchId || null,
      status: opts.status || 'all',
      nowMs: opts.nowMs
    });

    const items = [];
    const seenTexts = new Set();

    function pushItem(entry, kind, text, vi, ipa, targetVocab, idx) {
      const cleanText = String(text || '').trim();
      if (cleanText.length < 2) return;
      const dedupeKey = normalizeText(cleanText);
      if (!dedupeKey || seenTexts.has(dedupeKey)) return;
      seenTexts.add(dedupeKey);

      const node = entry.node;
      items.push({
        id: `${node.id}_${kind}_${idx}`,
        nodeId: node.id,
        node: node,
        topicId: entry.topicId,
        topicName: entry.topicName,
        path: entry.path,
        kind: kind,
        text: cleanText,
        vi: String(vi || '').trim(),
        ipa: String(ipa || '').trim(),
        level: node.level || 'B2',
        stepLabel: node.stepLabel || (kind === 'vocab' ? 'Vocabulary' : 'Context Sentence'),
        targetVocab: cleanUniqueTerms(targetVocab)
      });
    }

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const node = entry.node;
      const isCwer = CWER_TYPES.has(node.nodeType);

      if (contentType === 'sentences' || contentType === 'all') {
        if (isCwer) {
          const collocs = Array.isArray(node.collocations) ? node.collocations : [];
          pushItem(entry, 'sentence', node.title, node.vi, node.ipa, collocs, 0);
        } else if (Array.isArray(node.examples) && node.examples.length > 0 && node.examples[0].en) {
          const ex = node.examples[0];
          const targets = [node.title].concat(Array.isArray(node.collocations) ? node.collocations : []);
          pushItem(entry, 'sentence', ex.en, ex.vi || node.vi, node.ipa, targets, 0);
        }
      }

      if (contentType === 'vocab' || contentType === 'all') {
        if (!isCwer) {
          pushItem(entry, 'vocab', node.title, node.vi, node.ipa, [node.title], 1);
        } else {
          // Extract collocations / vocabEntries from C/W/E/R nodes, skipping long full sentences
          const vocabList = Array.isArray(node.vocabEntries) && node.vocabEntries.length
            ? node.vocabEntries
            : (Array.isArray(node.collocations) ? node.collocations.map(c => ({ term: c, ipa: '', vi: '' })) : []);

          for (let j = 0; j < vocabList.length; j++) {
            const v = vocabList[j];
            const term = String(v.term || '').trim();
            const wordCount = splitDisplayWords(term).length;
            if (!term || wordCount > 6 || normalizeText(term) === normalizeText(node.title)) continue;
            pushItem(
              entry,
              'vocab',
              term,
              v.vi || node.vi,
              v.ipa || node.ipa,
              [term],
              j + 2
            );
          }
        }
      }
    }

    if (opts.shuffle) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = items[i];
        items[i] = items[j];
        items[j] = tmp;
      }
    }

    return items;
  }

  /**
   * Compute word-level LCS alignment and evaluate a dictation or shadowing attempt
   */
  function evaluateDictation(expectedText, userText) {
    const expDisplay = splitDisplayWords(expectedText);
    const expEntries = [];
    for (let i = 0; i < expDisplay.length; i++) {
      const norm = normalizeToken(expDisplay[i]);
      if (norm) expEntries.push({ display: expDisplay[i], norm });
    }

    const usrDisplay = splitDisplayWords(userText);
    const usrEntries = [];
    for (let i = 0; i < usrDisplay.length; i++) {
      const norm = normalizeToken(usrDisplay[i]);
      if (norm) usrEntries.push({ display: usrDisplay[i], norm });
    }

    const m = expEntries.length;
    const n = usrEntries.length;

    // Build LCS DP table
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (expEntries[i].norm === usrEntries[j].norm) {
          dp[i][j] = 1 + dp[i + 1][j + 1];
        } else {
          dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    // Reconstruct word-by-word diff
    const diff = [];
    let i = 0;
    let j = 0;
    let matchedCount = 0;
    let extraCount = 0;

    while (i < m && j < n) {
      if (expEntries[i].norm === usrEntries[j].norm) {
        diff.push({ word: expEntries[i].display, status: 'correct' });
        matchedCount++;
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        diff.push({ word: expEntries[i].display, status: 'missing' });
        i++;
      } else {
        diff.push({ word: usrEntries[j].display, status: 'extra' });
        extraCount++;
        j++;
      }
    }
    while (i < m) {
      diff.push({ word: expEntries[i].display, status: 'missing' });
      i++;
    }
    while (j < n) {
      diff.push({ word: usrEntries[j].display, status: 'extra' });
      extraCount++;
      j++;
    }

    let accuracy = 0;
    if (m > 0) {
      if (matchedCount === m && extraCount === 0) {
        accuracy = 100;
      } else {
        const rawScore = ((matchedCount - extraCount * 0.25) / m) * 100;
        accuracy = Math.max(0, Math.min(100, Math.round(rawScore)));
      }
    }

    const passed = accuracy >= 80;
    let ratingSuggestion = 1;
    if (accuracy >= 95) ratingSuggestion = 4;
    else if (accuracy >= 80) ratingSuggestion = 3;
    else if (accuracy >= 55) ratingSuggestion = 2;

    let feedback = 'Listen carefully and try again — focus on the missing words.';
    if (accuracy === 100) {
      feedback = 'Perfect! Every word matched accurately.';
    } else if (accuracy >= 80) {
      feedback = 'Great job! Minor differences are highlighted below.';
    } else if (accuracy >= 55) {
      feedback = 'Good effort! Replay at 0.75x speed and check the highlighted gaps.';
    }

    return {
      accuracy,
      matchedCount,
      totalExpected: m,
      extraCount,
      passed,
      ratingSuggestion,
      diff,
      feedback
    };
  }

  /**
   * Evaluate a spoken shadowing transcript against the expected English text
   */
  function evaluateShadowing(expectedText, spokenTranscript) {
    const res = evaluateDictation(expectedText, spokenTranscript);
    let feedback = 'Try listening once more at 0.75x speed and shadow again.';
    if (res.accuracy >= 95) {
      feedback = 'Excellent fluency & pronunciation!';
    } else if (res.accuracy >= 80) {
      feedback = 'Good shadowing — watch the highlighted words.';
    } else if (res.accuracy >= 55) {
      feedback = 'Getting close! Focus on stress and the missing words.';
    }
    return Object.assign({}, res, { feedback });
  }

  /**
   * Generate progressive letter-skeleton hint for Dictation mode
   */
  function getDictationHint(expectedText, userText, revealCount) {
    const words = splitDisplayWords(expectedText);
    const totalWords = words.length;
    const revealedWords = Math.max(0, Math.min(totalWords, Number(revealCount) || 0));

    const masked = words.map((w, idx) => {
      if (idx < revealedWords) return w;
      const match = w.match(/^([^A-Za-z0-9]*)([A-Za-z0-9])([A-Za-z0-9'’-]*)([^A-Za-z0-9]*)$/);
      if (!match) return w;
      const lead = match[1];
      const first = match[2];
      const rest = match[3];
      const trail = match[4];
      const underscores = rest.replace(/[A-Za-z0-9]/g, '_');
      return `${lead}${first}${underscores}${trail}`;
    });

    return {
      hintText: masked.join(' '),
      revealedWords,
      totalWords
    };
  }

  const api = {
    normalizeToken,
    normalizeText,
    splitDisplayWords,
    tokenizeWords,
    collectPracticeItems,
    evaluateDictation,
    evaluateShadowing,
    getDictationHint
  };

  global.MMShadowing = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : global);
