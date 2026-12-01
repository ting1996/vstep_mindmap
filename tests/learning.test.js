/* ==========================================================================
   Unit & Integration Tests for Learning Logic, SRS, Quiz, Layout & Validation
   (tests/learning.test.js)
   ========================================================================== */

(function (global) {
  'use strict';

  function runAllTests() {
    const results = [];

    function assert(condition, message) {
      if (!condition) {
        throw new Error('Assertion failed: ' + message);
      }
    }

    function test(name, fn) {
      try {
        fn();
        results.push({ name, passed: true });
      } catch (err) {
        results.push({ name, passed: false, error: err.message });
      }
    }

    // 1. SM-2 Spaced Repetition Progression
    test('SM-2 schedules first Good (3) review to 1 day and second Good review to 3 days', () => {
      const now = 1700000000000;
      const initial = MMData.makeSrs();
      const first = MMSrs.calculateSM2(initial, 3, now);
      assert(first.srs.interval === 1, 'First Good interval should be 1 day');
      assert(first.srs.repetition === 1, 'First repetition should be 1');
      assert(first.status === 'learning', 'Status after 1st review should be learning');

      const second = MMSrs.calculateSM2(first.srs, 3, now + 86400000);
      assert(second.srs.interval === 3, 'Second Good interval should be 3 days');
      assert(second.srs.repetition === 2, 'Second repetition should be 2');
      assert(second.status === 'known', 'Status after 2 consecutive Good reviews should be known');
    });

    // 2. SM-2 Again (1) Failure Reset
    test('SM-2 resets repetition to 0 and marks status as difficult when rated Again (1)', () => {
      const now = 1700000000000;
      const prior = { interval: 7, repetition: 3, efactor: 2.5, history: [] };
      const failed = MMSrs.calculateSM2(prior, 1, now);
      assert(failed.srs.repetition === 0, 'Repetition must reset to 0 on failure');
      assert(failed.srs.interval === 1, 'Interval must reset to 1');
      assert(failed.status === 'difficult', 'Status must become difficult');
      assert(MMSrs.isNodeDue({ status: failed.status, srs: failed.srs }, now + 1000), 'Difficult node should be immediately due');
    });

    // 3. Context Fill-in-the-Blank Sentence Masking
    test('maskSentence masks target phrase or main keyword accurately', () => {
      const res1 = MMSrs.maskSentence(
        'Heavy traffic congestion is a major issue in big cities.',
        'traffic congestion'
      );
      assert(res1.masked.includes('_______'), 'Sentence should contain blank placeholder');
      assert(res1.answer.toLowerCase() === 'traffic congestion', 'Extracted answer should match target phrase');

      const res2 = MMSrs.maskSentence(
        'Households should sort trash and carry reusable bags.',
        'sort trash & use reusable products'
      );
      assert(res2.masked.includes('_______'), 'Partial keyword in compound title should still be masked');
    });

    // 4. Quiz Generation (MCQ, Fill-in-Blank, Listening)
    test('generateQuizQuestions produces valid questions with choices and explanations', () => {
      const questions = MMSrs.generateQuizQuestions(MMData.STARTER_TOPICS, {
        count: 6,
        questionType: 'mixed'
      });
      assert(questions.length === 6, 'Should generate 6 quiz questions');
      questions.forEach((q, idx) => {
        assert(Boolean(q.nodeId && q.correctAnswer && q.explanation), `Question ${idx} missing core fields`);
        if (q.type.startsWith('mcq') || q.type === 'listening') {
          assert(Array.isArray(q.choices) && q.choices.includes(q.correctAnswer), `Question ${idx} choices must include correctAnswer`);
        }
      });
    });

    // 5. Word Matching Exercise Pair Generator
    test('generateMatchingPairs creates balanced English and Vietnamese tiles', () => {
      const round = MMSrs.generateMatchingPairs(MMData.STARTER_TOPICS, { count: 5 });
      assert(round.pairCount === 5, 'Should create 5 pairs');
      assert(round.tiles.length === 10, 'Should create 10 tiles (5 EN + 5 VI)');
      const enCount = round.tiles.filter(t => t.lang === 'en').length;
      const viCount = round.tiles.filter(t => t.lang === 'vi').length;
      assert(enCount === 5 && viCount === 5, 'Must have 5 English and 5 Vietnamese tiles');
    });

    // 6. Safe JSON Import Validation
    test('validateImportedJson safely rejects malformed or empty files and accepts valid backups', () => {
      const emptyCheck = MMSrs.validateImportedJson('');
      assert(emptyCheck.valid === false, 'Empty string must be invalid');

      const badSyntax = MMSrs.validateImportedJson('{broken json');
      assert(badSyntax.valid === false, 'Malformed JSON must be rejected');

      const missingRoot = MMSrs.validateImportedJson(JSON.stringify([{ foo: 'bar' }]));
      assert(missingRoot.valid === false, 'Topic without title/root must be rejected');

      const validBackup = MMSrs.validateImportedJson(JSON.stringify({
        topics: MMData.STARTER_TOPICS
      }));
      assert(validBackup.valid === true, 'Starter topics backup must validate as true');
      assert(validBackup.data.topics.length >= 9, 'All starter topics should be preserved');
    });

    // 7. Mind Map Auto-Layout Coordinate Calculation
    test('computeAutoLayout assigns numeric (x, y) coordinates to root and child branches', () => {
      const sample = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS[0]));
      MMCanvas.computeAutoLayout(sample.root, 'mindmap', true);
      assert(typeof sample.root.x === 'number' && typeof sample.root.y === 'number', 'Root must have numeric x, y');
      sample.root.children.forEach(branch => {
        assert(typeof branch.x === 'number' && typeof branch.y === 'number', 'Branch must have numeric x, y');
      });
    });

    // 8. AI / Curriculum Pre-Save Validation
    test('validateGeneratedNode enforces required English and Vietnamese fields and sanitizes level', () => {
      const invalid = MMAi.validateGeneratedNode({ title: '', vi: '' });
      assert(invalid.valid === false && invalid.errors.length >= 2, 'Empty node must fail validation');

      const valid = MMAi.validateGeneratedNode({
        title: 'sustainable development',
        vi: 'phát triển bền vững',
        level: 'B2',
        examples: [{ en: 'We need sustainable development.', vi: 'Chúng ta cần phát triển bền vững.' }]
      });
      assert(valid.valid === true, 'Complete node must pass validation');
      assert(valid.sanitized.level === 'B2', 'Level must be B2');
    });

    // 9. Mandatory Hierarchy Validation on Starter Topics
    test('All starter topics satisfy mandatory Advantage/Disadvantage (3+) and C/W/E/R (24+) structure', () => {
      assert(MMData.STARTER_TOPICS.length >= 9, 'Should include at least 9 starter topics');
      MMData.STARTER_TOPICS.forEach(topic => {
        const res = MMData.validateTopicMindMap(topic);
        assert(res.valid === true, `${topic.id} failed validation: ${res.errors.join('; ')}`);
        assert(res.status === 'complete', `${topic.id} status must be complete`);
        assert(res.stats.advantagesCount >= 3, `${topic.id} needs >= 3 advantages`);
        assert(res.stats.disadvantagesCount >= 3, `${topic.id} needs >= 3 disadvantages`);
        assert(res.stats.totalArguments >= 6, `${topic.id} needs >= 6 arguments`);
        assert(res.stats.totalCwerNodes >= 24, `${topic.id} needs >= 24 Claim/Why/Example/Result nodes`);
      });
    });

    // 10. Incomplete Status Detection & Auto-Repair
    test('validateTopicMindMap flags incomplete maps on violations and autoRepairTopicMindMap repairs them', () => {
      const copy = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS[0]));
      // Violation 1: delete an advantage (leaves 2)
      copy.root.children[0].children.pop();
      // Violation 2: delete Result child from Disadvantage 1
      copy.root.children[1].children[0].children.pop();
      // Violation 3: make Disadvantage 2 Result repeat Claim
      const dis2 = copy.root.children[1].children[1];
      dis2.children[3].title = dis2.children[0].title;

      const brokenRes = MMData.validateTopicMindMap(copy);
      assert(brokenRes.valid === false, 'Violated topic must fail validation');
      assert(brokenRes.status === 'incomplete', 'Violated topic must be marked incomplete');

      const repaired = MMAi.autoRepairTopicMindMap(copy, { level: 'B2', topicPrompt: copy.name });
      const repairedRes = MMData.validateTopicMindMap(repaired);
      assert(repairedRes.valid === true, 'Repaired topic must pass validation: ' + repairedRes.errors.join('; '));
      assert(repairedRes.status === 'complete', 'Repaired topic status must be complete');
      assert(repairedRes.stats.totalArguments >= 6 && repairedRes.stats.totalCwerNodes >= 24, 'Repaired counts must meet minimums');
    });

    // 11. Zero-Overlap Auto-Layout Check
    test('computeAutoLayout prevents bounding-box overlaps across all 33 nodes in all modes', () => {
      ['mindmap', 'tree', 'vertical'].forEach(mode => {
        const sample = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS[0]));
        MMCanvas.computeAutoLayout(sample.root, mode, true);
        const boxes = [];
        function collect(node, depth) {
          const dim = MMCanvas.getNodeDimensions(node, depth);
          boxes.push({ id: node.id, x: node.x, y: node.y, w: dim.w, h: dim.h });
          (node.children || []).forEach(c => collect(c, depth + 1));
        }
        collect(sample.root, 0);
        assert(boxes.length >= 33, `Expected >= 33 nodes, found ${boxes.length}`);
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i];
            const b = boxes[j];
            const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            assert(!(ox > 0 && oy > 0), `Overlap detected in ${mode} between ${a.id} and ${b.id}`);
          }
        }
      });
    });

    // 12. Flashcard Saving & Speaking/Writing Answer Generation
    test('Saved flashcard filtering and Speaking/Writing answer synthesis work from selected branches', () => {
      const topics = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS));
      const targetArg = topics[0].root.children[0].children[0];
      targetArg.savedAsFlashcard = true;

      const savedDeck = MMSrs.collectNodes(topics, { status: 'saved' });
      assert(savedDeck.length === 1 && savedDeck[0].node.id === targetArg.id, 'Saved flashcard filter must return saved node');

      const answers = MMAi.generateSpeakingAndWritingAnswers(topics[0], {
        selectedArgumentIds: [targetArg.id, topics[0].root.children[1].children[0].id],
        level: 'B2'
      });
      assert(answers.selectedCount === 2, 'Should synthesize from 2 selected arguments');
      assert(answers.speaking.en.length > 100 && answers.speaking.vi.length > 80, 'Speaking answer must include EN and VI');
      assert(answers.writing.wordCount >= 60 && answers.writing.vi.length > 80, 'Writing essay must include EN and VI');
      assert(answers.speaking.vocabList.length > 0, 'Answer must list used vocabulary/collocations');
    });

    // 13. Shadowing & Dictation Engine
    test('MMShadowing.collectPracticeItems extracts sentences & vocab from mindmap topics and deduplicates', () => {
      const topics = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS));
      const sentences = MMShadowing.collectPracticeItems(topics, { topicId: 'topic-transport', contentType: 'sentences' });
      const vocab = MMShadowing.collectPracticeItems(topics, { topicId: 'topic-transport', contentType: 'vocab' });
      const both = MMShadowing.collectPracticeItems(topics, { topicId: 'topic-transport', contentType: 'all' });

      assert(sentences.length >= 10, `Expected at least 10 context sentences, got ${sentences.length}`);
      assert(vocab.length >= 4, `Expected at least 4 vocabulary/collocation items, got ${vocab.length}`);
      assert(both.length >= sentences.length, 'Combined mode must include at least all sentences');
      assert(sentences.every(it => it.topicId === 'topic-transport' && it.text.length >= 2), 'All items must belong to selected topic');
    });

    test('MMShadowing.evaluateDictation scores exact matches 100% and detects missing/extra words via LCS', () => {
      const exact = MMShadowing.evaluateDictation(
        "Reliable public transport doesn't pollute cities.",
        'reliable public transport doesnt pollute cities'
      );
      assert(exact.accuracy === 100 && exact.passed === true, `Expected 100% accuracy, got ${exact.accuracy}%`);
      assert(exact.ratingSuggestion === 4, 'Exact match should suggest Easy (4)');

      const partial = MMShadowing.evaluateDictation(
        'Reliable public transport reduces urban congestion',
        'Reliable transport reduces heavy congestion'
      );
      assert(partial.matchedCount === 4, `Expected 4 matched words, got ${partial.matchedCount}`);
      assert(partial.diff.some(d => d.word === 'public' && d.status === 'missing'), 'Missing word "public" must be flagged');
      assert(partial.diff.some(d => d.word === 'urban' && d.status === 'missing'), 'Missing word "urban" must be flagged');
      assert(partial.diff.some(d => d.word === 'heavy' && d.status === 'extra'), 'Extra word "heavy" must be flagged');
      assert(partial.accuracy < 100 && partial.accuracy > 0, 'Partial match accuracy must be between 0 and 100');
    });

    test('MMShadowing.evaluateShadowing and getDictationHint work accurately', () => {
      const shad = MMShadowing.evaluateShadowing('Expand green public spaces', 'Expand green public spaces');
      assert(shad.accuracy === 100 && shad.feedback.includes('Excellent'), 'Exact shadowing should return 100% and positive feedback');

      const hint = MMShadowing.getDictationHint('Reliable public transport.', '', 1);
      assert(hint.revealedWords === 1 && hint.totalWords === 3, 'Hint should reveal 1 of 3 words');
      assert(hint.hintText.startsWith('Reliable p_____ t________.'), `Unexpected hint text: ${hint.hintText}`);
    });

    // 14. KittenTTS Client Helpers
    test('MMTts exposes built-in KittenTTS voices, deterministic cache keys, and endpoint resolution', () => {
      assert(Array.isArray(MMTts.KITTEN_VOICES) && MMTts.KITTEN_VOICES.length === 8, 'Should expose 8 built-in KittenTTS voices');
      const k1 = MMTts.buildCacheKey('  Hello world  ', 'Bella', 0.95);
      const k2 = MMTts.buildCacheKey('Hello world', 'Bella', 0.95);
      const k3 = MMTts.buildCacheKey('Hello world', 'Bruno', 0.95);
      assert(k1 === k2 && k1 !== k3, 'Cache key must normalize whitespace and distinguish voices');
      assert(MMTts.resolveEndpoint('/api/tts/speak', 'http://127.0.0.1:8091/') === 'http://127.0.0.1:8091/api/tts/speak', 'Custom baseUrl must trim trailing slash');
      assert(MMTts.resolveEndpoint('/api/tts/status') === 'http://127.0.0.1:8091/api/tts/status', 'Non-browser fallback must target default local KittenTTS port');
    });

    return results;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { runAllTests };
  }
  global.MMTests = { runAllTests };
})(typeof window !== 'undefined' ? window : globalThis);
