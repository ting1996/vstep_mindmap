/* ==========================================================================
   Automated Unit & End-to-End (E2E) Test Runner (tests/run-all-tests.js)
   Verifies all learning logic and critical user journeys in Node.js v24+
   ========================================================================== */

'use strict';

const fs = require('fs');
const path = require('path');

// Load core modules
const MMData = require('../js/data.js');
const MMSrs = require('../js/srs.js');
const MMShadowing = require('../js/shadowing.js');
const MMTts = require('../js/tts.js');
const MMCanvas = require('../js/mindmap.js');
const MMAi = require('../js/ai.js');

global.MMData = MMData;
global.MMSrs = MMSrs;
global.MMShadowing = MMShadowing;
global.MMTts = MMTts;
global.MMCanvas = MMCanvas;
global.MMAi = MMAi;

const { runAllTests } = require('./learning.test.js');

console.log('==============================================================');
console.log(' 1. Running Unit Tests (Learning Logic, SRS, Quiz, Validation)');
console.log('==============================================================');

const unitResults = runAllTests();
let failedCount = 0;

unitResults.forEach(r => {
  if (r.passed) {
    console.log(`  [PASS] ${r.name}`);
  } else {
    failedCount++;
    console.error(`  [FAIL] ${r.name}: ${r.error}`);
  }
});

console.log('\n==============================================================');
console.log(' 2. Running End-to-End (E2E) Critical User Journey Tests');
console.log('==============================================================');

const pendingTests = [];

function e2eTest(name, fn) {
  const run = (async () => {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
    } catch (err) {
      failedCount++;
      console.error(`  [FAIL] ${name}: ${err.message}`);
    }
  })();
  pendingTests.push(run);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Verify HTML structure & script references
e2eTest('E2E Journey 1: index.html contains all required layout landmarks, views, and modals', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  const requiredIds = [
    'leftSidebar', 'vocabTopicList', 'strategyTopicList', 'mmViewport',
    'mmSvgLayer', 'mmNodesLayer', 'rightInspector', 'inspectorContent',
    'flashcardsStudioView', 'quizStudioView', 'shadowingStudioView', 'srsStudioView',
    'outlinesStudioView', 'planStudioView', 'nodeModalBackdrop',
    'aiModalBackdrop', 'answerGenModalBackdrop', 'globalSearchInput',
    'layoutModeSelect', 'langModeSelect', 'topicCefrSelect',
    'topicValidationBadge', 'openAnswerGenBtn', 'cwerModalSection',
    'undoBtn', 'redoBtn', 'exportJsonBtn', 'exportPngBtn', 'exportPdfBtn'
  ];
  requiredIds.forEach(id => {
    assert(html.includes(`id="${id}"`), `Missing required element id="${id}" in index.html`);
  });

  // Verify every static document.getElementById('...') in js/app.js exists in index.html or app.js templates
  const idRx = /document\.getElementById\(['"]([A-Za-z0-9_-]+)['"]\)/g;
  let match;
  while ((match = idRx.exec(appJs)) !== null) {
    const id = match[1];
    assert(
      html.includes(`id="${id}"`) || appJs.includes(`id="${id}"`),
      `app.js references missing element id="${id}"`
    );
  }
});

// E2E Journey 2: Create topic, add vocabulary node, persist, and restore after refresh
e2eTest('E2E Journey 2: Create topic, add vocabulary node, save to storage, and restore on reload', () => {
  const topics = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS));
  const initialCount = topics.length;
  assert(initialCount >= 9, 'Should start with at least 9 comprehensive VSTEP topics');

  // Add a custom topic
  const customTopic = MMData.normalizeTopics([{
    id: 'topic-custom-e2e',
    name: 'Global Warming & Climate Action',
    viName: 'Biến đổi khí hậu',
    icon: '🌍',
    level: 'B2',
    root: {
      id: 'cw-root',
      title: 'Climate Action',
      vi: 'Hành động vì khí hậu',
      children: [
        {
          id: 'cw-node-1',
          title: 'carbon neutrality',
          vi: 'trung hòa carbon',
          ipa: '/ˈkɑːbən njuːˈtræləti/',
          pos: 'noun',
          level: 'C1',
          note: 'Achieving net-zero carbon dioxide emissions.',
          examples: [{ en: 'Many countries pledged to achieve carbon neutrality by 2050.', vi: 'Nhiều quốc gia cam kết đạt trung hòa carbon vào năm 2050.' }],
          synonyms: ['net-zero emissions'],
          collocations: ['achieve carbon neutrality']
        }
      ]
    }
  }])[0];

  topics.unshift(customTopic);
  MMCanvas.computeAutoLayout(customTopic.root, 'mindmap', true);

  // Simulate saving to localStorage and restoring via validateImportedJson
  const serialized = JSON.stringify({ topics, outlines: { 'speaking.p1.answer': 'Test outline' }, planDone: { '0': true } });
  const restored = MMSrs.validateImportedJson(serialized);
  assert(restored.valid === true, 'Saved workspace state must pass validation on restore');
  assert(restored.data.topics.length === initialCount + 1, 'Restored topic count must match');
  assert(restored.data.topics[0].root.children[0].title === 'carbon neutrality', 'Custom vocabulary node must persist intact');
  assert(restored.data.outlines['speaking.p1.answer'] === 'Test outline', 'Saved VSTEP outline must persist');
});

// E2E Journey 3: Study flashcards & quizzes and verify Spaced Repetition progress tracking
e2eTest('E2E Journey 3: Flashcard & Quiz reviews update SM-2 intervals and mastery statistics', () => {
  const topics = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS));
  const statsBefore = MMSrs.getLearningStats(topics);
  assert(statsBefore.total >= 35, `Expected at least 35 studyable nodes, found ${statsBefore.total}`);
  assert(statsBefore.known === 0, 'Initially 0 known nodes');

  const deck = MMSrs.collectNodes(topics, { topicId: 'topic-transport' });
  assert(deck.length >= 6, 'Transport topic should have at least 6 vocabulary nodes');

  // Simulate user reviewing 3 cards twice with "Good" (3) and 1 card with "Again" (1)
  for (let i = 0; i < 3; i++) {
    MMSrs.reviewNode(deck[i].node, 3, Date.now());
    MMSrs.reviewNode(deck[i].node, 3, Date.now() + 86400000);
  }
  MMSrs.reviewNode(deck[3].node, 1, Date.now());

  const statsAfter = MMSrs.getLearningStats(topics, Date.now() + 20 * 60 * 1000);
  assert(statsAfter.known === 3, `Expected 3 known words, got ${statsAfter.known}`);
  assert(statsAfter.difficult === 1, `Expected 1 difficult word, got ${statsAfter.difficult}`);
  assert(statsAfter.dueCount >= 1, 'Difficult word should appear in due review queue');
  assert(statsAfter.totalReviews === 7, 'Should record 7 total review events in history');
});

// E2E Journey 4: AI / Curriculum Generator & A1-C2 Difficulty Adjustment with Pre-Save Validation
e2eTest('E2E Journey 4: Curriculum & AI Assistant generates A1-C2 drafts and validates before saving', async () => {
  const c1Res = await MMAi.generateAssistance({
    action: 'generate-topic',
    topicPrompt: 'Education',
    level: 'C1'
  });
  assert(c1Res.payload.nodes.length >= 2, 'Should generate curated C1 vocabulary nodes for Education');

  const firstNodeCheck = MMAi.validateGeneratedNode(c1Res.payload.nodes[0]);
  assert(firstNodeCheck.valid === true, 'Generated node must pass schema validation');

  const enrichRes = await MMAi.generateAssistance({
    action: 'enrich-node',
    level: 'B2',
    node: { title: 'renewable energy', vi: 'năng lượng tái tạo' }
  });
  const enrichCheck = MMAi.validateGeneratedNode(enrichRes.payload);
  assert(enrichCheck.valid === true, 'Enriched node must pass schema validation');
  assert(enrichCheck.sanitized.examples.length >= 1, 'Enriched node must contain example sentences with translations');
});

// E2E Journey 5: All Auto-Layout Modes & Bezier Path Generation
e2eTest('E2E Journey 5: Mind Map layouts (mindmap, tree, vertical) and SVG Bezier connectors render cleanly', () => {
  const topic = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS[0]));
  ['mindmap', 'tree', 'vertical'].forEach(mode => {
    MMCanvas.computeAutoLayout(topic.root, mode, true);
    const r = topic.root;
    const c = r.children[0];
    assert(typeof r.x === 'number' && typeof c.x === 'number', `Coordinates missing for layout mode ${mode}`);
    const pathD = MMCanvas.buildBezierPath(
      { x: r.x, y: r.y, w: 260, h: 92 },
      { x: c.x, y: c.y, w: 240, h: 92 },
      mode
    );
    assert(pathD.startsWith('M ') && pathD.includes(' C '), `Invalid SVG Bezier path for mode ${mode}`);
  });
});

// E2E Journey 6: Syntax & Controller Integrity Check across all JS files
e2eTest('E2E Journey 6: All application JavaScript modules parse and compile cleanly without syntax errors', () => {
  const vm = require('vm');
  ['../js/data.js', '../js/srs.js', '../js/shadowing.js', '../js/tts.js', '../js/mindmap.js', '../js/ai.js', '../js/app.js'].forEach(rel => {
    const code = fs.readFileSync(path.join(__dirname, rel), 'utf8');
    new vm.Script(code, { filename: rel });
  });
});

console.log('\n==============================================================');
console.log(' 3. Running Mandatory Mind Map Acceptance Tests (A1–C2 & Persistence)');
console.log('==============================================================');

e2eTest('Acceptance 1 & 2: Generated topics across all CEFR A1-C2 levels contain >= 6 arguments, >= 24 C/W/E/R nodes, VI translations & coherent reasoning', async () => {
  const prompts = ['Education', 'Sustainable Tourism', 'Artificial Intelligence', 'Remote Work'];
  for (let i = 0; i < MMAi.CEFR_LEVELS.length; i++) {
    const level = MMAi.CEFR_LEVELS[i];
    const topicPrompt = prompts[i % prompts.length];
    const res = await MMAi.generateAssistance({
      action: 'generate-topic',
      topicPrompt,
      level
    });
    const topic = res.payload.topic;
    assert(Boolean(topic && topic.root), `Missing generated topic for ${level}`);
    const check = MMData.validateTopicMindMap(topic);
    assert(check.valid === true, `Validation failed at ${level}: ${check.errors.join('; ')}`);
    assert(topic.status === 'complete', `Generated topic at ${level} must be marked complete`);
    assert(check.stats.totalArguments >= 6, `Expected >= 6 arguments at ${level}`);
    assert(check.stats.totalCwerNodes >= 24, `Expected >= 24 C/W/E/R nodes at ${level}`);

    // Verify Green Advantages vs Red Disadvantages grouping & consistent icons
    const advBranch = topic.root.children[0];
    const disBranch = topic.root.children[1];
    assert(advBranch.branchGroup === 'advantages' && advBranch.tone === 'mint', 'Advantages must be grouped in green/mint');
    assert(disBranch.branchGroup === 'disadvantages' && disBranch.tone === 'coral', 'Disadvantages must be grouped in red/coral');
    advBranch.children.forEach(arg => {
      assert(arg.children.map(c => c.nodeType).join(',') === 'claim,why,example,result', 'Must preserve Claim,Why,Example,Result order');
      assert(arg.children.map(c => c.icon).join(',') === '📌,💡,📖,🎯', 'Must use consistent Claim/Why/Example/Result icons');
    });
  }
});

e2eTest('Acceptance 3: Manually edited incomplete maps show incomplete status and auto-repair restores complete status', () => {
  const topic = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS[1]));
  // Empty a Vietnamese translation and remove an argument
  topic.root.children[0].children[0].children[2].vi = '';
  topic.root.children[1].children.pop();
  const invalidCheck = MMData.validateTopicMindMap(topic);
  assert(invalidCheck.valid === false && topic.status === 'incomplete', 'Broken manual map must show incomplete status');

  const repaired = MMAi.autoRepairTopicMindMap(topic, { level: 'B2', topicPrompt: topic.name });
  const repairedCheck = MMData.validateTopicMindMap(repaired);
  assert(repairedCheck.valid === true && repaired.status === 'complete', 'Auto-repaired map must pass all checks');
});

e2eTest('Acceptance 4: CEFR level adaptation updates topic level & persists cleanly after simulated refresh', () => {
  const baseTopic = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS[0]));
  const adaptedC1 = MMAi.adaptTopicToCefr(baseTopic, 'C1');
  adaptedC1.root.children[0].children[0].savedAsFlashcard = true;

  const checkBeforeSave = MMData.validateTopicMindMap(adaptedC1);
  assert(checkBeforeSave.valid === true && adaptedC1.status === 'complete', 'Adapted C1 topic must remain valid and complete');

  // Simulate refresh via localStorage serialization -> import validation -> normalization
  const persistedJson = JSON.stringify({ topics: [adaptedC1], outlines: {}, planDone: {} });
  const imported = MMSrs.validateImportedJson(persistedJson);
  assert(imported.valid === true, 'Persisted JSON must pass validation');
  const restoredTopics = MMData.normalizeTopics(imported.data.topics);
  const restored = restoredTopics[0];
  const checkAfterRefresh = MMData.validateTopicMindMap(restored);

  assert(restored.level === 'C1', 'CEFR level must persist after refresh');
  assert(checkAfterRefresh.valid === true && restored.status === 'complete', 'Complete validation status must persist after refresh');
  assert(checkAfterRefresh.stats.totalArguments >= 6 && checkAfterRefresh.stats.totalCwerNodes >= 24, 'All 6+ arguments & 24+ nodes must persist');
  assert(restored.root.children[0].children[0].savedAsFlashcard === true, 'Saved flashcard flag must persist after refresh');
});

e2eTest('E2E Journey 7: Shadowing & Dictation collects mindmap items, evaluates input, and updates SRS on underlying node', () => {
  const topics = JSON.parse(JSON.stringify(MMData.STARTER_TOPICS));
  const items = MMShadowing.collectPracticeItems(topics, { topicId: 'topic-transport', contentType: 'all' });
  assert(items.length >= 10, 'Should collect shadowing/dictation items from mindmap');

  const first = items[0];
  const evalRes = MMShadowing.evaluateDictation(first.text, first.text);
  assert(evalRes.accuracy === 100 && evalRes.ratingSuggestion === 4, 'Exact dictation must score 100% and suggest Easy (4)');

  const srsRes = MMSrs.reviewNode(first.node, evalRes.ratingSuggestion, Date.now());
  assert(srsRes.srs.repetition === 1 && srsRes.srs.interval >= 1, 'Reviewing shadowing item must update SM-2 state on mindmap node');
});

e2eTest('E2E Journey 8: MMTts.checkKittenStatus handles offline server gracefully without throwing', async () => {
  const status = await MMTts.checkKittenStatus('http://127.0.0.1:19999');
  assert(status.available === false, 'Unreachable KittenTTS port must report available: false');
  assert(Array.isArray(status.voices) && status.voices.length === 8, 'Offline status must still return default KittenTTS voice list');
});

Promise.all(pendingTests).then(() => {
  console.log('\n==============================================================');
  if (failedCount === 0) {
    console.log(' ALL UNIT & E2E TESTS PASSED SUCCESSFULLY!');
    console.log('==============================================================');
    process.exit(0);
  } else {
    console.error(` ${failedCount} TEST(S) FAILED.`);
    console.log('==============================================================');
    process.exit(1);
  }
});
