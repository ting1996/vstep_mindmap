/* ==========================================================================
   VSTEP & English Learning Mind Map Dataset (js/data.js)
   Implements Mandatory Topic Mind Map Hierarchy:
   Topic
   ├── Advantages (minimum 3)
   │   ├── Advantage 1..N -> [Claim, Why, Example, Result]
   └── Disadvantages (minimum 3)
       └── Disadvantage 1..N -> [Claim, Why, Example, Result]
   Includes rich Vietnamese translations, collocations, IPA pronunciation,
   CEFR A1-C2 metadata, structural validation, and VSTEP strategy resources.
   ========================================================================== */

(function (global) {
  'use strict';

  const REQUIRED_CHILD_TYPES = ['claim', 'why', 'example', 'result'];

  const STEP_META = {
    claim: { type: 'claim', label: 'Claim', viLabel: 'Luận điểm', icon: '📌' },
    why: { type: 'why', label: 'Why', viLabel: 'Lý do / Giải thích', icon: '💡' },
    example: { type: 'example', label: 'Example', viLabel: 'Ví dụ thực tế', icon: '📖' },
    result: { type: 'result', label: 'Result', viLabel: 'Hệ quả / Tác động', icon: '🎯' }
  };

  function makeSrs() {
    return {
      interval: 0,
      repetition: 0,
      efactor: 2.5,
      dueDate: null,
      lastReviewed: null,
      history: []
    };
  }

  function buildVocabEntries(collocations, ipa, vi, pos) {
    const list = Array.isArray(collocations) ? collocations.filter(Boolean) : [];
    return list.map((term, idx) => ({
      term: String(term).trim(),
      ipa: idx === 0 ? (ipa || '') : '',
      vi: idx === 0 ? (vi || '') : '',
      pos: pos || 'collocation'
    }));
  }

  function buildCwerChildren(argId, branchGroup, tone, level, cwerSpec) {
    return REQUIRED_CHILD_TYPES.map(step => {
      const meta = STEP_META[step];
      const spec = cwerSpec[step] || {};
      const collocs = Array.isArray(spec.collocations) && spec.collocations.length
        ? spec.collocations
        : [spec.keyTerm || spec.title || meta.label];
      const ipa = spec.ipa || '/ˈɪŋɡlɪʃ/';
      const vocabEntries = Array.isArray(spec.vocabEntries) && spec.vocabEntries.length
        ? spec.vocabEntries
        : buildVocabEntries(collocs, ipa, spec.vocabVi || spec.vi || '', spec.pos || 'collocation');

      return {
        id: `${argId}-${step}`,
        title: spec.title || '',
        vi: spec.vi || '',
        ipa: ipa,
        pos: spec.pos || (step === 'claim' ? 'statement' : step === 'why' ? 'explanation' : step === 'example' ? 'illustration' : 'consequence'),
        level: spec.level || level || 'B2',
        tag: branchGroup === 'advantages' ? 'pro' : 'con',
        tone: tone,
        nodeType: step,
        branchGroup: branchGroup,
        stepLabel: meta.label,
        icon: meta.icon,
        note: spec.note || `${meta.label} (${meta.viLabel}): ${spec.title || ''}`,
        examples: Array.isArray(spec.examples) && spec.examples.length
          ? spec.examples
          : (spec.title ? [{ en: spec.title, vi: spec.vi || '' }] : []),
        synonyms: Array.isArray(spec.synonyms) ? spec.synonyms : [],
        antonyms: Array.isArray(spec.antonyms) ? spec.antonyms : [],
        collocations: collocs,
        vocabEntries: vocabEntries,
        grammar: spec.grammar || '',
        children: []
      };
    });
  }

  function buildArgumentNode(argSpec, branchGroup, tone, index) {
    const prefix = branchGroup === 'advantages' ? 'adv' : 'dis';
    const argId = argSpec.id || `${prefix}-${index + 1}-${Math.random().toString(36).slice(2, 6)}`;
    const level = argSpec.level || 'B2';
    const collocs = Array.isArray(argSpec.collocations) && argSpec.collocations.length
      ? argSpec.collocations
      : (argSpec.claim && Array.isArray(argSpec.claim.collocations) ? argSpec.claim.collocations : [argSpec.title]);
    const ipa = argSpec.ipa || (argSpec.claim && argSpec.claim.ipa) || '/ˈɑːɡjumənt/';
    const children = buildCwerChildren(argId, branchGroup, tone, level, {
      claim: argSpec.claim,
      why: argSpec.why,
      example: argSpec.example,
      result: argSpec.result
    });

    const combinedExamples = [];
    if (argSpec.example && argSpec.example.title) {
      combinedExamples.push({ en: argSpec.example.title, vi: argSpec.example.vi || '' });
    }
    if (argSpec.claim && argSpec.claim.title) {
      combinedExamples.push({ en: argSpec.claim.title, vi: argSpec.claim.vi || '' });
    }

    return {
      id: argId,
      title: argSpec.title,
      vi: argSpec.vi,
      ipa: ipa,
      pos: argSpec.pos || 'collocation',
      level: level,
      tag: branchGroup === 'advantages' ? 'pro' : 'con',
      tone: tone,
      nodeType: 'argument',
      role: branchGroup === 'advantages' ? 'advantage' : 'disadvantage',
      branchGroup: branchGroup,
      icon: branchGroup === 'advantages' ? '✅' : '⚠️',
      note: argSpec.note || (argSpec.claim ? argSpec.claim.title : ''),
      examples: Array.isArray(argSpec.examples) && argSpec.examples.length ? argSpec.examples : combinedExamples,
      synonyms: Array.isArray(argSpec.synonyms) ? argSpec.synonyms : [],
      antonyms: Array.isArray(argSpec.antonyms) ? argSpec.antonyms : [],
      collocations: collocs,
      vocabEntries: Array.isArray(argSpec.vocabEntries) && argSpec.vocabEntries.length
        ? argSpec.vocabEntries
        : buildVocabEntries(collocs, ipa, argSpec.vi, 'collocation'),
      grammar: argSpec.grammar || '',
      children: children
    };
  }

  function buildMandatoryTopic(spec) {
    const level = spec.level || 'B2';
    const advBranchId = spec.advId || `${spec.id}-adv`;
    const disBranchId = spec.disId || `${spec.id}-dis`;

    const advChildren = (spec.advantages || []).map((a, idx) =>
      buildArgumentNode(a, 'advantages', 'mint', idx)
    );
    const disChildren = (spec.disadvantages || []).map((d, idx) =>
      buildArgumentNode(d, 'disadvantages', 'coral', idx)
    );

    const topicObj = {
      id: spec.id,
      name: spec.name,
      viName: spec.viName,
      icon: spec.icon || '🗺️',
      category: spec.category || 'vocab',
      level: level,
      description: spec.description || '',
      connections: Array.isArray(spec.connections) ? spec.connections : [],
      root: {
        id: spec.rootId || `${spec.id}-root`,
        title: spec.rootTitle || spec.name,
        vi: spec.rootVi || spec.viName,
        ipa: spec.rootIpa || '/ˈtɒpɪk/',
        pos: 'topic',
        level: level,
        tone: 'blue',
        nodeType: 'topic',
        icon: spec.icon || '🎯',
        note: spec.description || spec.rootNote || '',
        collocations: Array.isArray(spec.rootCollocations) ? spec.rootCollocations : [spec.rootTitle || spec.name],
        vocabEntries: buildVocabEntries(spec.rootCollocations || [spec.rootTitle || spec.name], spec.rootIpa || '/ˈtɒpɪk/', spec.rootVi || spec.viName, 'noun'),
        children: [
          {
            id: advBranchId,
            title: spec.advTitle || 'Advantages',
            vi: spec.advVi || 'Ưu điểm & Lợi ích',
            ipa: '/ədˈvɑːntɪdʒɪz/',
            pos: 'category',
            level: level,
            tone: 'mint',
            tag: 'pro',
            nodeType: 'advantages',
            branchGroup: 'advantages',
            icon: '🟢',
            note: spec.advNote || `Key benefits and positive impacts of ${spec.name}.`,
            collocations: ['significant advantages', 'key benefits'],
            vocabEntries: buildVocabEntries(['significant advantages', 'key benefits'], '/ədˈvɑːntɪdʒɪz/', 'ưu điểm nổi bật', 'collocation'),
            children: advChildren
          },
          {
            id: disBranchId,
            title: spec.disTitle || 'Disadvantages',
            vi: spec.disVi || 'Nhược điểm & Bất lợi',
            ipa: '/ˌdɪsədˈvɑːntɪdʒɪz/',
            pos: 'category',
            level: level,
            tone: 'coral',
            tag: 'con',
            nodeType: 'disadvantages',
            branchGroup: 'disadvantages',
            icon: '🔴',
            note: spec.disNote || `Key drawbacks and challenges of ${spec.name}.`,
            collocations: ['major drawbacks', 'potential challenges'],
            vocabEntries: buildVocabEntries(['major drawbacks', 'potential challenges'], '/ˌdɪsədˈvɑːntɪdʒɪz/', 'nhược điểm chính', 'collocation'),
            children: disChildren
          }
        ]
      }
    };

    return topicObj;
  }

  /* ==========================================================================
     Structural Validation Engine
     ========================================================================== */
  const STOPWORDS = new Set([
    'about', 'after', 'again', 'against', 'almost', 'alone', 'along', 'already', 'also',
    'although', 'always', 'among', 'another', 'around', 'because', 'become', 'before',
    'being', 'below', 'between', 'could', 'during', 'every', 'first', 'found', 'great',
    'having', 'however', 'including', 'instead', 'into', 'large', 'little', 'making',
    'might', 'never', 'other', 'others', 'people', 'quite', 'rather', 'really', 'several',
    'should', 'since', 'small', 'some', 'someone', 'something', 'still', 'such', 'their',
    'there', 'these', 'thing', 'things', 'think', 'those', 'though', 'through', 'today',
    'under', 'until', 'using', 'very', 'where', 'which', 'while', 'without', 'would',
    'therefore', 'consequently', 'furthermore', 'moreover', 'result', 'causes', 'leads'
  ]);

  function normalizeTextForComparison(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractContentWords(text) {
    return normalizeTextForComparison(text)
      .split(' ')
      .filter(w => w.length >= 4 && !STOPWORDS.has(w));
  }

  function isResultRepeatingClaim(claimText, resultText) {
    const normClaim = normalizeTextForComparison(claimText);
    const normResult = normalizeTextForComparison(resultText);
    if (!normClaim || !normResult) return false;
    if (normClaim === normResult) return true;
    if (normResult.includes(normClaim) && normResult.length <= normClaim.length + 18) return true;
    if (normClaim.includes(normResult) && normClaim.length <= normResult.length + 18) return true;

    const claimWords = new Set(extractContentWords(claimText));
    const resultWords = extractContentWords(resultText);
    if (resultWords.length >= 3 && claimWords.size >= 3) {
      let overlap = 0;
      resultWords.forEach(w => {
        if (claimWords.has(w)) overlap++;
      });
      const ratio = overlap / Math.max(resultWords.length, claimWords.size);
      if (ratio >= 0.8) return true;
    }
    return false;
  }

  function isVagueExample(exampleText) {
    const norm = normalizeTextForComparison(exampleText);
    if (norm.length < 18) return true;
    const genericPatterns = [
      /^for example$/,
      /^this is an example$/,
      /^example here$/,
      /^many people do this$/,
      /^something good happens$/,
      /^things get better$/
    ];
    return genericPatterns.some(rx => rx.test(norm));
  }

  function identifyMainBranch(node) {
    if (!node) return null;
    if (node.nodeType === 'advantages' || node.branchGroup === 'advantages') return 'advantages';
    if (node.nodeType === 'disadvantages' || node.branchGroup === 'disadvantages') return 'disadvantages';
    const t = String(node.title || '').toLowerCase();
    if (/\bdisadvantage|drawback|cons?\b/.test(t)) return 'disadvantages';
    if (/\badvantage|benefit|pros?\b/.test(t)) return 'advantages';
    return null;
  }

  function identifyStepType(node, index) {
    if (!node) return null;
    const raw = String(node.nodeType || node.stepLabel || '').toLowerCase().trim();
    if (REQUIRED_CHILD_TYPES.includes(raw)) return raw;
    const titleLower = String(node.title || '').toLowerCase();
    for (let i = 0; i < REQUIRED_CHILD_TYPES.length; i++) {
      const s = REQUIRED_CHILD_TYPES[i];
      if (titleLower.startsWith(s + ':') || titleLower.startsWith(s + ' —')) return s;
    }
    return null;
  }

  function validateTopicMindMap(topic) {
    const errors = [];
    const missingSections = [];
    const stats = {
      hasCentralTopic: false,
      hasAdvantagesBranch: false,
      hasDisadvantagesBranch: false,
      advantagesCount: 0,
      disadvantagesCount: 0,
      totalArguments: 0,
      totalCwerNodes: 0,
      missingSections
    };

    if (!topic || !topic.root) {
      errors.push('Topic is missing a central topic node.');
      missingSections.push('central-topic');
      return { valid: false, status: 'incomplete', errors, stats };
    }

    const root = topic.root;
    if (!String(root.title || '').trim() || !String(root.vi || '').trim()) {
      errors.push('Central topic node must contain non-empty English and Vietnamese text.');
      missingSections.push('central-topic-text');
    } else {
      stats.hasCentralTopic = true;
    }

    const topBranches = Array.isArray(root.children) ? root.children : [];
    const advBranch = topBranches.find(b => identifyMainBranch(b) === 'advantages');
    const disBranch = topBranches.find(b => identifyMainBranch(b) === 'disadvantages');

    if (!advBranch) {
      errors.push('Missing required "Advantages" branch.');
      missingSections.push('advantages-branch');
    } else {
      stats.hasAdvantagesBranch = true;
      if (!String(advBranch.title || '').trim() || !String(advBranch.vi || '').trim()) {
        errors.push('Advantages branch must have non-empty English and Vietnamese labels.');
      }
    }

    if (!disBranch) {
      errors.push('Missing required "Disadvantages" branch.');
      missingSections.push('disadvantages-branch');
    } else {
      stats.hasDisadvantagesBranch = true;
      if (!String(disBranch.title || '').trim() || !String(disBranch.vi || '').trim()) {
        errors.push('Disadvantages branch must have non-empty English and Vietnamese labels.');
      }
    }

    const seenIdeas = new Set();

    function validateBranch(branch, branchName, minCount) {
      if (!branch) return 0;
      const args = Array.isArray(branch.children) ? branch.children : [];
      if (args.length < minCount) {
        errors.push(`${branchName} branch must contain at least ${minCount} distinct arguments (found ${args.length}).`);
        missingSections.push(`${branchName.toLowerCase()}-count`);
      }

      args.forEach((arg, idx) => {
        const argLabel = `${branchName} ${idx + 1}`;
        if (!String(arg.title || '').trim()) {
          errors.push(`${argLabel} is missing English text.`);
          missingSections.push(`arg-title:${arg.id || argLabel}`);
        }
        if (!String(arg.vi || '').trim()) {
          errors.push(`${argLabel} is missing Vietnamese translation.`);
          missingSections.push(`arg-vi:${arg.id || argLabel}`);
        }
        if (!String(arg.ipa || '').trim()) {
          errors.push(`${argLabel} is missing IPA pronunciation.`);
          missingSections.push(`arg-ipa:${arg.id || argLabel}`);
        }
        if (!Array.isArray(arg.collocations) || arg.collocations.length === 0) {
          errors.push(`${argLabel} must highlight vocabulary/collocations.`);
          missingSections.push(`arg-colloc:${arg.id || argLabel}`);
        }

        const normArg = normalizeTextForComparison(arg.title);
        if (normArg) {
          if (seenIdeas.has(normArg)) {
            errors.push(`${argLabel} duplicates another argument idea ("${arg.title}").`);
          }
          seenIdeas.add(normArg);
        }

        const kids = Array.isArray(arg.children) ? arg.children : [];
        const stepMap = {};
        REQUIRED_CHILD_TYPES.forEach((reqType, sIdx) => {
          const matched = kids.find(k => identifyStepType(k) === reqType) || (kids[sIdx] && !identifyStepType(kids[sIdx]) ? null : null);
          if (matched) {
            stepMap[reqType] = matched;
            stats.totalCwerNodes++;
          } else {
            errors.push(`${argLabel} is missing required child node "${STEP_META[reqType].label}".`);
            missingSections.push(`cwer-missing:${arg.id || argLabel}:${reqType}`);
          }
        });

        // Validate order & content of each present C/W/E/R node
        const stepTexts = [];
        REQUIRED_CHILD_TYPES.forEach((reqType, sIdx) => {
          const child = stepMap[reqType];
          if (!child) return;
          const posIdx = kids.indexOf(child);
          if (posIdx !== sIdx && kids.length >= 4) {
            errors.push(`${argLabel} has child "${STEP_META[reqType].label}" out of Claim → Why → Example → Result order.`);
          }
          if (!String(child.title || '').trim()) {
            errors.push(`${argLabel} → ${STEP_META[reqType].label} cannot have empty English text.`);
            missingSections.push(`cwer-empty-en:${arg.id || argLabel}:${reqType}`);
          }
          if (!String(child.vi || '').trim()) {
            errors.push(`${argLabel} → ${STEP_META[reqType].label} is missing Vietnamese translation.`);
            missingSections.push(`cwer-empty-vi:${arg.id || argLabel}:${reqType}`);
          }
          if (!String(child.ipa || '').trim()) {
            errors.push(`${argLabel} → ${STEP_META[reqType].label} is missing IPA pronunciation.`);
            missingSections.push(`cwer-ipa:${arg.id || argLabel}:${reqType}`);
          }
          if (!Array.isArray(child.collocations) || child.collocations.length === 0) {
            errors.push(`${argLabel} → ${STEP_META[reqType].label} is missing highlighted vocabulary/collocations.`);
            missingSections.push(`cwer-colloc:${arg.id || argLabel}:${reqType}`);
          }
          stepTexts.push({ type: reqType, norm: normalizeTextForComparison(child.title) });
        });

        // Logical coherence checks across the 4 child nodes
        for (let i = 0; i < stepTexts.length; i++) {
          for (let j = i + 1; j < stepTexts.length; j++) {
            if (stepTexts[i].norm && stepTexts[i].norm === stepTexts[j].norm) {
              errors.push(`${argLabel}: ${stepTexts[i].type} and ${stepTexts[j].type} must not have identical text.`);
            }
          }
        }

        if (stepMap.claim && stepMap.result) {
          if (isResultRepeatingClaim(stepMap.claim.title, stepMap.result.title)) {
            errors.push(`${argLabel}: Result must describe a consequence rather than simply repeating the Claim.`);
            missingSections.push(`cwer-result-repeat:${arg.id || argLabel}`);
          }
        }

        if (stepMap.example && String(stepMap.example.title || '').trim()) {
          if (isVagueExample(stepMap.example.title)) {
            errors.push(`${argLabel}: Example must be specific and realistic rather than vague.`);
            missingSections.push(`cwer-vague-example:${arg.id || argLabel}`);
          }
        }
      });

      return args.length;
    }

    stats.advantagesCount = validateBranch(advBranch, 'Advantages', 3);
    stats.disadvantagesCount = validateBranch(disBranch, 'Disadvantages', 3);
    stats.totalArguments = stats.advantagesCount + stats.disadvantagesCount;

    const valid = errors.length === 0 && stats.totalArguments >= 6 && stats.totalCwerNodes >= 24;
    const status = valid ? 'complete' : 'incomplete';
    topic.status = status;
    topic.validation = { valid, status, errors, stats };

    return { valid, status, errors, stats };
  }

  /* ==========================================================================
     Mandatory Topics Library (All Topics Follow Strict 4-Level Hierarchy)
     ========================================================================== */
  const RAW_MANDATORY_TOPICS = [
    buildMandatoryTopic({
      id: 'topic-transport',
      name: 'Transport & Commuting',
      viName: 'Giao thông & Đi lại',
      icon: '🚍',
      category: 'vocab',
      level: 'B2',
      description: 'Public transport, daily commuting, traffic congestion, and urban infrastructure arguments.',
      rootId: 'tr-root',
      rootTitle: 'Transport & Commuting',
      rootVi: 'Giao thông & Đi lại',
      rootIpa: '/ˈtrænspɔːt ænd kəˈmjuːtɪŋ/',
      rootCollocations: ['public transport', 'daily commute'],
      advantages: [
        {
          id: 'tr-adv-1',
          title: 'reliable public transport reduces traffic',
          vi: 'giao thông công cộng đáng tin cậy giúp giảm ùn tắc',
          ipa: '/rɪˈlaɪəbl ˈpʌblɪk ˈtrænspɔːt/',
          level: 'B2',
          collocations: ['reliable public transport', 'traffic congestion'],
          synonyms: ['mass transit', 'public transit'],
          antonyms: ['private vehicles'],
          grammar: '"Transport" is uncountable in British English (not "transports").',
          claim: {
            title: 'Expanding reliable public transport helps alleviate severe urban traffic congestion.',
            vi: 'Mở rộng hệ thống giao thông công cộng đáng tin cậy giúp giảm bớt tình trạng ùn tắc giao thông đô thị nghiêm trọng.',
            ipa: '/əˈliːvieɪt ˈtræfɪk kənˈdʒestʃən/',
            collocations: ['reliable public transport', 'alleviate', 'traffic congestion']
          },
          why: {
            title: 'One modern bus or metro train replaces dozens of private cars on narrow city roads.',
            vi: 'Một chuyến xe buýt hoặc tàu điện hiện đại có thể thay thế hàng chục ô tô cá nhân trên các tuyến đường thành phố chật hẹp.',
            ipa: '/ˈpraɪvət kɑːz/',
            collocations: ['metro train', 'private cars']
          },
          example: {
            title: 'In Singapore, the MRT network carries over three million commuters daily across the island.',
            vi: 'Tại Singapore, mạng lưới tàu điện ngầm MRT chuyên chở hơn ba triệu người đi làm mỗi ngày trên toàn đảo.',
            ipa: '/kəˈmjuːtəz/',
            collocations: ['MRT network', 'daily commuters']
          },
          result: {
            title: 'Consequently, urban air quality improves and rush-hour travel becomes noticeably faster for everyone.',
            vi: 'Nhờ đó, chất lượng không khí đô thị được cải thiện và việc di chuyển giờ cao điểm trở nên nhanh chóng rõ rệt cho mọi người.',
            ipa: '/ˈɜːbən eə ˈkwɒləti/',
            collocations: ['urban air quality', 'rush-hour travel']
          }
        },
        {
          id: 'tr-adv-2',
          title: 'save commuting time and travel costs',
          vi: 'tiết kiệm thời gian đi lại và chi phí di chuyển',
          ipa: '/seɪv kəˈmjuːtɪŋ taɪm/',
          level: 'B2',
          collocations: ['save commuting time', 'dedicated bus lanes'],
          synonyms: ['cut travel expenses'],
          claim: {
            title: 'Using city buses and trains allows daily commuters to save commuting time and money.',
            vi: 'Sử dụng xe buýt và tàu thành phố giúp người đi làm hằng ngày tiết kiệm thời gian đi lại và tiền bạc.',
            ipa: '/ˈdeɪli kəˈmjuːtəz/',
            collocations: ['save commuting time', 'daily commuters']
          },
          why: {
            title: 'Monthly transit passes cost far less than fuel, parking fees, and car maintenance, while dedicated lanes bypass jams.',
            vi: 'Vé tháng công cộng rẻ hơn nhiều so với tiền xăng, phí gửi xe và bảo dưỡng ô tô, trong khi làn đường riêng tránh được kẹt xe.',
            ipa: '/ˈdedɪkeɪtɪd leɪnz/',
            collocations: ['monthly transit passes', 'dedicated lanes', 'parking fees']
          },
          example: {
            title: 'An office worker in Hanoi buying a 200,000-VND bus pass spends a fraction of motorbike fuel expenses.',
            vi: 'Một nhân viên văn phòng ở Hà Nội mua vé xe buýt 200.000 đồng chỉ tốn một phần nhỏ so với chi phí xăng xe máy.',
            ipa: '/fjuːəl ɪkˈspensɪz/',
            collocations: ['bus pass', 'fuel expenses']
          },
          result: {
            title: 'As a result, households enjoy higher disposable income and arrive at work less stressed.',
            vi: 'Kết quả là các hộ gia đình có thêm thu nhập khả dụng và đến nơi làm việc với ít căng thẳng hơn.',
            ipa: '/dɪˈspəʊzəbl ˈɪnkʌm/',
            collocations: ['disposable income', 'arrive at work']
          }
        },
        {
          id: 'tr-adv-3',
          title: 'shelter from bad weather and accidents',
          vi: 'tránh thời tiết xấu và giảm tai nạn giao thông',
          ipa: '/ˈʃeltə frɒm bæd ˈweðə/',
          level: 'B1',
          collocations: ['shelter from bad weather', 'road safety'],
          synonyms: ['travel in comfort'],
          claim: {
            title: 'Public transit offers passengers shelter from bad weather and enhances overall road safety.',
            vi: 'Phương tiện công cộng giúp hành khách tránh thời tiết xấu và nâng cao an toàn giao thông nói chung.',
            ipa: '/rəʊd ˈseɪfti/',
            collocations: ['shelter from bad weather', 'road safety']
          },
          why: {
            title: 'Professional drivers operate air-conditioned vehicles under strict schedules and traffic regulations.',
            vi: 'Các tài xế chuyên nghiệp điều khiển phương tiện có máy lạnh theo lịch trình và quy định giao thông nghiêm ngặt.',
            ipa: '/prəˈfeʃənl ˈdraɪvəz/',
            collocations: ['professional drivers', 'strict schedules']
          },
          example: {
            title: 'During tropical monsoon storms, students riding enclosed buses stay dry instead of slipping on flooded streets.',
            vi: 'Trong những cơn bão nhiệt đới, học sinh đi xe buýt kín không bị ướt thay vì trượt ngã trên đường ngập.',
            ipa: '/ˈflʌdɪd striːts/',
            collocations: ['monsoon storms', 'flooded streets']
          },
          result: {
            title: 'Therefore, seasonal traffic injuries drop and commuters can read or rest safely during their journey.',
            vi: 'Do đó, thương tích giao thông theo mùa giảm xuống và hành khách có thể đọc sách hoặc nghỉ ngơi an toàn suốt hành trình.',
            ipa: '/ˈtræfɪk ˈɪndʒəriz/',
            collocations: ['traffic injuries', 'during their journey']
          }
        }
      ],
      disadvantages: [
        {
          id: 'tr-dis-1',
          title: 'crowded at rush hours',
          vi: 'đông đúc quá tải vào giờ cao điểm',
          ipa: '/ˈkraʊdɪd æt rʌʃ ˈaʊəz/',
          level: 'B1',
          collocations: ['crowded at rush hours', 'peak travel times'],
          synonyms: ['overcrowded carriages'],
          claim: {
            title: 'Public buses and trains often become uncomfortably crowded at rush hours.',
            vi: 'Xe buýt và tàu thường trở nên đông đúc khó chịu vào giờ cao điểm.',
            ipa: '/ˈʌnkʌmftəbli ˈkraʊdɪd/',
            collocations: ['crowded at rush hours', 'public buses']
          },
          why: {
            title: 'Most offices and schools start and finish at the same hours, creating sudden passenger surges.',
            vi: 'Hầu hết công sở và trường học bắt đầu và kết thúc cùng khung giờ, tạo ra lượng hành khách tăng vọt.',
            ipa: '/ˈpæsɪndʒə sɜːdʒɪz/',
            collocations: ['passenger surges', 'same hours']
          },
          example: {
            title: 'Between 7:30 and 8:30 a.m. in Ho Chi Minh City, passengers on Route 150 frequently have to stand shoulder to shoulder.',
            vi: 'Từ 7 giờ 30 đến 8 giờ 30 sáng tại TP.HCM, hành khách trên tuyến buýt 150 thường phải đứng chen chúc sát vai nhau.',
            ipa: '/ˈʃəʊldə tə ˈʃəʊldə/',
            collocations: ['stand shoulder to shoulder', 'passengers']
          },
          result: {
            title: 'This overcrowding discourages office workers from abandoning private motorbikes and increases pickpocketing risks.',
            vi: 'Tình trạng quá tải này khiến nhân viên văn phòng ngại từ bỏ xe máy cá nhân và làm tăng nguy cơ móc túi.',
            ipa: '/ˌəʊvəˈkraʊdɪŋ/',
            collocations: ['overcrowding', 'discourages']
          }
        },
        {
          id: 'tr-dis-2',
          title: 'poor infrastructure and schedule delays',
          vi: 'cơ sở hạ tầng xuống cấp và chậm trễ lịch trình',
          ipa: '/pɔːr ˈɪnfrəstrʌktʃə/',
          level: 'B2',
          collocations: ['poor infrastructure', 'schedule delays'],
          synonyms: ['outdated facilities'],
          claim: {
            title: 'Poor infrastructure leads to frequent delays and limited route coverage in developing cities.',
            vi: 'Cơ sở hạ tầng kém dẫn đến việc chậm chuyến thường xuyên và phạm vi tuyến đường hạn chế ở các đô thị đang phát triển.',
            ipa: '/ˈfriːkwənt dɪˈleɪz/',
            collocations: ['poor infrastructure', 'frequent delays', 'route coverage']
          },
          why: {
            title: 'Insufficient public funding delays road maintenance, dedicated bus lanes, and real-time tracking upgrades.',
            vi: 'Nguồn ngân sách công hạn chế làm chậm trễ việc bảo trì đường sá, xây làn xe buýt riêng và nâng cấp hệ thống theo dõi thời gian thực.',
            ipa: '/ˈpʌblɪk ˈfʌndɪŋ/',
            collocations: ['public funding', 'road maintenance']
          },
          example: {
            title: 'Suburban residents living ten kilometers outside the center often walk twenty minutes just to reach the nearest bus stop.',
            vi: 'Cư dân ngoại ô sống cách trung tâm mười cây số thường phải đi bộ hai mươi phút chỉ để tới trạm xe buýt gần nhất.',
            ipa: '/səˈbɜːbən ˈrezɪdənts/',
            collocations: ['suburban residents', 'bus stop']
          },
          result: {
            title: 'Consequently, people miss important meetings and remain heavily dependent on private cars or motorbikes.',
            vi: 'Hệ quả là người dân bị trễ các cuộc họp quan trọng và tiếp tục phụ thuộc nặng nề vào ô tô hoặc xe máy cá nhân.',
            ipa: '/dɪˈpendənt ɒn/',
            collocations: ['miss important meetings', 'dependent on']
          }
        },
        {
          id: 'tr-dis-3',
          title: 'lack of privacy and route flexibility',
          vi: 'thiếu sự riêng tư và linh hoạt về lộ trình',
          ipa: '/læk ɒv ˈprɪvəsi/',
          level: 'B2',
          collocations: ['lack of privacy', 'route flexibility'],
          synonyms: ['fixed timetables'],
          claim: {
            title: 'Fixed public transit timetables restrict personal flexibility and reduce privacy during travel.',
            vi: 'Lịch trình giao thông công cộng cố định hạn chế sự linh hoạt cá nhân và làm giảm sự riêng tư khi di chuyển.',
            ipa: '/fɪkst ˈtaɪmteɪblz/',
            collocations: ['fixed timetables', 'personal flexibility']
          },
          why: {
            title: 'Buses and trains follow predetermined stops and shared seating rather than door-to-door routes.',
            vi: 'Xe buýt và tàu chạy theo các điểm dừng định sẵn và ghế ngồi chung thay vì đưa đón tận cửa.',
            ipa: '/ˌpriːdɪˈtɜːmɪnd stɒps/',
            collocations: ['door-to-door routes', 'shared seating']
          },
          example: {
            title: 'A nurse finishing a hospital shift at midnight cannot rely on standard daytime bus lines to get home.',
            vi: 'Một y tá tan ca bệnh viện lúc nửa đêm không thể trông cậy vào các tuyến xe buýt ban ngày thông thường để về nhà.',
            ipa: '/ˈhɒspɪtl ʃɪft/',
            collocations: ['hospital shift', 'bus lines']
          },
          result: {
            title: 'As a result, night-shift workers and parents with young children face extra costs paying for taxis or ride-hailing apps.',
            vi: 'Kết quả là người làm ca đêm và phụ huynh có con nhỏ phải tốn thêm chi phí gọi taxi hoặc xe công nghệ.',
            ipa: '/ˈraɪd ˌheɪlɪŋ æps/',
            collocations: ['night-shift workers', 'ride-hailing apps']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-city-country',
      name: 'City vs. Countryside',
      viName: 'Đô thị & Nông thôn',
      icon: '🏙️',
      category: 'vocab',
      level: 'B2',
      description: 'Urban career opportunities, modern facilities, cost of living, and rural quality of life.',
      rootId: 'cc-root',
      rootTitle: 'City & Countryside Living',
      rootVi: 'Cuộc sống Thành thị & Nông thôn',
      rootIpa: '/ˈsɪti ænd ˈkʌntrisaɪd/',
      rootCollocations: ['urban living', 'rural tranquility'],
      advantages: [
        {
          id: 'cc-adv-1',
          title: 'career opportunities and higher incomes',
          vi: 'cơ hội nghề nghiệp rộng mở và thu nhập cao hơn',
          ipa: '/kəˈrɪər ˌɒpəˈtjuːnətiz/',
          level: 'B2',
          collocations: ['career opportunities', 'higher salaries'],
          claim: {
            title: 'Major cities provide diverse career opportunities and significantly higher earning potential.',
            vi: 'Các thành phố lớn mang lại cơ hội nghề nghiệp đa dạng và tiềm năng thu nhập cao hơn đáng kể.',
            ipa: '/ˈɜːnɪŋ pəˈtenʃl/',
            collocations: ['career opportunities', 'earning potential']
          },
          why: {
            title: 'Multinational corporations, startups, and government agencies concentrate their offices in metropolitan centers.',
            vi: 'Các tập đoàn đa quốc gia, công ty khởi nghiệp và cơ quan nhà nước tập trung trụ sở tại các trung tâm đô thị.',
            ipa: '/ˌmʌltiˈnæʃnəl ˌkɔːpəˈreɪʃnz/',
            collocations: ['multinational corporations', 'metropolitan centers']
          },
          example: {
            title: 'Software engineers graduating in Da Nang or Ho Chi Minh City can choose from hundreds of tech firms offering training.',
            vi: 'Các kỹ sư phần mềm tốt nghiệp tại Đà Nẵng hoặc TP.HCM có thể lựa chọn trong hàng trăm công ty công nghệ có chương trình đào tạo.',
            ipa: '/ˈsɒftweər ˌendʒɪˈnɪəz/',
            collocations: ['tech firms', 'software engineers']
          },
          result: {
            title: 'Consequently, ambitious graduates achieve faster professional advancement and greater financial independence.',
            vi: 'Nhờ đó, sinh viên tốt nghiệp có hoài bão đạt được thăng tiến nghề nghiệp nhanh hơn và tự chủ tài chính tốt hơn.',
            ipa: '/prəˈfeʃənl ədˈvɑːnsmənt/',
            collocations: ['professional advancement', 'financial independence']
          }
        },
        {
          id: 'cc-adv-2',
          title: 'well-developed healthcare and education facilities',
          vi: 'tiện ích y tế và giáo dục phát triển hiện đại',
          ipa: '/wel dɪˈveləpt fəˈsɪlətiz/',
          level: 'B2',
          collocations: ['well-developed facilities', 'quality healthcare'],
          claim: {
            title: 'Urban residents benefit from well-developed facilities in healthcare, education, and entertainment.',
            vi: 'Cư dân đô thị được hưởng lợi từ cơ sở vật chất phát triển đồng bộ về y tế, giáo dục và giải trí.',
            ipa: '/ˈɜːbən ˈrezɪdənts/',
            collocations: ['well-developed facilities', 'urban residents']
          },
          why: {
            title: 'High population density justifies public and private investment in specialized hospitals and top universities.',
            vi: 'Mật độ dân số cao thúc đẩy đầu tư công và tư vào các bệnh viện chuyên khoa và trường đại học hàng đầu.',
            ipa: '/ˌpɒpjuˈleɪʃn ˈdensəti/',
            collocations: ['population density', 'specialized hospitals']
          },
          example: {
            title: 'Families in central Hanoi can reach specialized pediatric clinics, bilingual schools, and public libraries within fifteen minutes.',
            vi: 'Các gia đình ở trung tâm Hà Nội có thể tiếp cận phòng khám nhi chuyên khoa, trường song ngữ và thư viện công cộng trong vòng 15 phút.',
            ipa: '/ˌpiːdiˈætrɪk ˈklɪnɪks/',
            collocations: ['bilingual schools', 'public libraries']
          },
          result: {
            title: 'As a result, citizens receive timely medical treatment and children gain stronger academic preparation.',
            vi: 'Kết quả là người dân được điều trị y tế kịp thời và trẻ em có nền tảng học thuật vững chắc hơn.',
            ipa: '/ˈtaɪmli ˈmedɪkl ˈtriːtmənt/',
            collocations: ['medical treatment', 'academic preparation']
          }
        },
        {
          id: 'cc-adv-3',
          title: 'peaceful atmosphere in the countryside',
          vi: 'không khí yên bình và gắn kết cộng đồng ở nông thôn',
          ipa: '/ˈpiːsfl ˈætməsfɪə/',
          level: 'B1',
          collocations: ['peaceful atmosphere', 'close-knit community'],
          claim: {
            title: 'Countryside living offers a peaceful atmosphere with cleaner air and close-knit neighborhood bonds.',
            vi: 'Cuộc sống nông thôn mang lại bầu không khí yên bình với không khí trong lành hơn và tình làng nghĩa xóm gắn bó.',
            ipa: '/ˈkləʊs nɪt kəˈmjuːnəti/',
            collocations: ['peaceful atmosphere', 'neighborhood bonds']
          },
          why: {
            title: 'Abundant greenery, low traffic volume, and smaller communities reduce daily noise and social isolation.',
            vi: 'Nhiều cây xanh, mật độ xe cộ thấp và cộng đồng nhỏ giúp giảm tiếng ồn hằng ngày và sự cô lập xã hội.',
            ipa: '/ˈsəʊʃl ˌaɪsəˈleɪʃn/',
            collocations: ['social isolation', 'daily noise']
          },
          example: {
            title: 'In rural villages in the Mekong Delta, neighbors regularly share home-grown fruit and watch over each other’s children.',
            vi: 'Tại các làng quê ở Đồng bằng sông Cửu Long, hàng xóm thường xuyên chia sẻ trái cây nhà trồng và trông nom con cái giúp nhau.',
            ipa: '/ˈhəʊm ɡrəʊn fruːt/',
            collocations: ['rural villages', 'home-grown fruit']
          },
          result: {
            title: 'Therefore, rural inhabitants often experience lower chronic stress and stronger emotional support.',
            vi: 'Do đó, người dân nông thôn thường ít bị căng thẳng mãn tính hơn và nhận được sự hỗ trợ tinh thần mạnh mẽ hơn.',
            ipa: '/ˈkrɒnɪk stres/',
            collocations: ['chronic stress', 'emotional support']
          }
        }
      ],
      disadvantages: [
        {
          id: 'cc-dis-1',
          title: 'high cost of living in cities',
          vi: 'chi phí sinh hoạt đắt đỏ tại thành phố',
          ipa: '/haɪ kɒst ɒv ˈlɪvɪŋ/',
          level: 'B2',
          collocations: ['high cost of living', 'skyrocketing rent'],
          claim: {
            title: 'The high cost of living in big cities creates severe financial pressure on young workers and families.',
            vi: 'Chi phí sinh hoạt đắt đỏ ở các thành phố lớn tạo ra áp lực tài chính nặng nề lên người lao động và gia đình trẻ.',
            ipa: '/faɪˈnænʃl ˈpreʃə/',
            collocations: ['high cost of living', 'financial pressure']
          },
          why: {
            title: 'Intense housing demand and commercial rents drive up prices for apartments, childcare, and everyday groceries.',
            vi: 'Nhu cầu nhà ở cao và giá thuê mặt bằng đẩy chi phí căn hộ, trông trẻ và thực phẩm hằng ngày tăng vọt.',
            ipa: '/ˈhaʊzɪŋ dɪˈmɑːnd/',
            collocations: ['housing demand', 'everyday groceries']
          },
          example: {
            title: 'A young couple earning 25 million VND per month in central Ho Chi Minh City may spend half their income on a tiny flat.',
            vi: 'Một cặp vợ chồng trẻ kiếm 25 triệu đồng mỗi tháng ở trung tâm TP.HCM có thể phải chi một nửa thu nhập cho một căn hộ nhỏ.',
            ipa: '/ˈtaɪni flæt/',
            collocations: ['half their income', 'tiny flat']
          },
          result: {
            title: 'Consequently, many urban workers struggle to save money for emergencies or work excessive overtime.',
            vi: 'Hệ quả là nhiều lao động đô thị chật vật tiết kiệm cho tình huống khẩn cấp hoặc phải làm thêm giờ quá mức.',
            ipa: '/ɪkˈsesɪv ˈəʊvətaɪm/',
            collocations: ['save money', 'work excessive overtime']
          }
        },
        {
          id: 'cc-dis-2',
          title: 'heavily polluted urban environment',
          vi: 'môi trường đô thị ô nhiễm nặng nề',
          ipa: '/ˈhevɪli pəˈluːtɪd/',
          level: 'B2',
          collocations: ['heavily polluted', 'air and noise pollution'],
          claim: {
            title: 'Rapid urbanization leaves many metropolitan areas with a heavily polluted environment.',
            vi: 'Đô thị hóa nhanh khiến nhiều khu vực đô thị lớn rơi vào tình trạng môi trường ô nhiễm nặng nề.',
            ipa: '/ˈræpɪd ˌɜːbənaɪˈzeɪʃn/',
            collocations: ['heavily polluted', 'rapid urbanization']
          },
          why: {
            title: 'Construction dust, industrial zones, and millions of exhaust pipes continuously release fine particulate matter.',
            vi: 'Bụi công trình, khu công nghiệp và hàng triệu ống xả xe cộ liên tục thải ra bụi mịn.',
            ipa: '/pɑːˈtɪkjələt ˈmætə/',
            collocations: ['construction dust', 'fine particulate matter']
          },
          example: {
            title: 'During winter mornings in Hanoi, the Air Quality Index frequently climbs into unhealthy purple levels.',
            vi: 'Vào những buổi sáng mùa đông ở Hà Nội, chỉ số chất lượng không khí thường xuyên tăng lên mức tím gây hại sức khỏe.',
            ipa: '/eə ˈkwɒləti ˈɪndeks/',
            collocations: ['Air Quality Index', 'unhealthy levels']
          },
          result: {
            title: 'As a result, urban children and elderly people suffer higher rates of asthma and respiratory illnesses.',
            vi: 'Kết quả là trẻ em và người cao tuổi ở thành thị mắc các bệnh hen suyễn và hô hấp với tỷ lệ cao hơn.',
            ipa: '/ˈrespərətri ˈɪlnəsɪz/',
            collocations: ['respiratory illnesses', 'higher rates']
          }
        },
        {
          id: 'cc-dis-3',
          title: 'limited rural jobs and amenities',
          vi: 'cơ hội việc làm và tiện ích hạn chế ở nông thôn',
          ipa: '/ˈlɪmɪtɪd əˈmiːnətiz/',
          level: 'B2',
          collocations: ['limited employment options', 'lack of amenities'],
          claim: {
            title: 'Rural regions often suffer from scarce skilled jobs and limited modern amenities.',
            vi: 'Các vùng nông thôn thường thiếu việc làm chuyên môn cao và hạn chế các tiện nghi hiện đại.',
            ipa: '/skeəs skɪld dʒɒbz/',
            collocations: ['skilled jobs', 'modern amenities']
          },
          why: {
            title: 'Local economies rely mainly on agriculture and small trade, offering few career paths for university graduates.',
            vi: 'Kinh tế địa phương chủ yếu dựa vào nông nghiệp và buôn bán nhỏ, ít có lộ trình nghề nghiệp cho sinh viên đại học.',
            ipa: '/ˈləʊkl iˈkɒnəmiz/',
            collocations: ['local economies', 'career paths']
          },
          example: {
            title: 'A finance graduate returning to a remote highland district may find no banking offices or cultural centers nearby.',
            vi: 'Một sinh viên ngành tài chính trở về huyện miền núi xa xôi có thể không tìm thấy văn phòng ngân hàng hay trung tâm văn hóa nào gần đó.',
            ipa: '/ˈfaɪnæns ˈɡrædʒuət/',
            collocations: ['remote district', 'cultural centers']
          },
          result: {
            title: 'This imbalance triggers youth migration to big cities, leaving elderly parents behind in aging villages.',
            vi: 'Sự mất cân đối này thúc đẩy làn sóng di cư của giới trẻ lên thành phố lớn, để lại cha mẹ già ở những ngôi làng đang già hóa.',
            ipa: '/juːθ maɪˈɡreɪʃn/',
            collocations: ['youth migration', 'aging villages']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-health-food',
      name: 'Health, Lifestyle & Food',
      viName: 'Sức khỏe, Lối sống & Ẩm thực',
      icon: '🥗',
      category: 'vocab',
      level: 'B2',
      description: 'Nutritious balanced diets, physical exercise, regular medical screening, and fast-food health risks.',
      rootId: 'hf-root',
      rootTitle: 'Health & Eating Habits',
      rootVi: 'Sức khỏe & Thói quen ăn uống',
      rootIpa: '/helθ ænd ˈiːtɪŋ ˈhæbɪts/',
      rootCollocations: ['nutritious diet', 'healthy lifestyle'],
      advantages: [
        {
          id: 'hf-adv-1',
          title: 'nutritious and balanced diet',
          vi: 'chế độ ăn giàu dinh dưỡng và cân bằng',
          ipa: '/njuˈtrɪʃəs ˈdaɪət/',
          level: 'B2',
          collocations: ['nutritious and balanced diet', 'immune system'],
          claim: {
            title: 'Eating a nutritious and balanced diet strengthens physical immunity and sustains daily energy.',
            vi: 'Ăn theo chế độ dinh dưỡng cân bằng giúp củng cố hệ miễn dịch thể chất và duy trì năng lượng hằng ngày.',
            ipa: '/ˈfɪzɪkl ɪˈmjuːnəti/',
            collocations: ['nutritious and balanced diet', 'daily energy']
          },
          why: {
            title: 'Fresh vegetables, whole grains, and lean proteins supply essential vitamins and steady blood glucose.',
            vi: 'Rau củ tươi, ngũ cốc nguyên hạt và đạm nạc cung cấp vitamin thiết yếu và giữ đường huyết ổn định.',
            ipa: '/həʊl ɡreɪnz/',
            collocations: ['whole grains', 'lean proteins']
          },
          example: {
            title: 'Preparing home-cooked meals with steamed fish, brown rice, and leafy greens avoids hidden trans fats.',
            vi: 'Chuẩn bị bữa cơm nhà với cá hấp, gạo lứt và rau xanh giúp tránh các chất béo chuyển hóa ẩn giấu.',
            ipa: '/ˈhəʊm kʊkt miːlz/',
            collocations: ['home-cooked meals', 'leafy greens']
          },
          result: {
            title: 'Consequently, people concentrate better during study hours and recover more quickly from seasonal colds.',
            vi: 'Nhờ vậy, mọi người tập trung tốt hơn trong giờ học và hồi phục nhanh hơn sau các cơn cảm cúm theo mùa.',
            ipa: '/ˈsiːzənl kəʊldz/',
            collocations: ['concentrate better', 'recover more quickly']
          }
        },
        {
          id: 'hf-adv-2',
          title: 'regular exercise keeps fit and relieves stress',
          vi: 'tập thể dục đều đặn giúp giữ dáng và giảm căng thẳng',
          ipa: '/rɪˈliːv stres/',
          level: 'B1',
          collocations: ['keep fit', 'relieve stress'],
          claim: {
            title: 'Regular physical exercise helps individuals keep fit and effectively relieve stress.',
            vi: 'Vận động thể chất đều đặn giúp mỗi cá nhân giữ dáng và giải tỏa căng thẳng hiệu quả.',
            ipa: '/ˈfɪzɪkl ˈeksəsaɪz/',
            collocations: ['physical exercise', 'keep fit', 'relieve stress']
          },
          why: {
            title: 'Aerobic movement stimulates endorphin release while burning excess calories and strengthening the heart.',
            vi: 'Vận động nhịp điệu kích thích tiết endorphin đồng thời đốt cháy calo dư thừa và tăng cường sức khỏe tim mạch.',
            ipa: '/enˈdɔːfɪn rɪˈliːs/',
            collocations: ['excess calories', 'strengthening the heart']
          },
          example: {
            title: 'Jogging or playing badminton for thirty minutes after work breaks the sedentary rhythm of office sitting.',
            vi: 'Chạy bộ hoặc chơi cầu lông 30 phút sau giờ làm giúp phá vỡ nhịp sống ít vận động khi ngồi văn phòng.',
            ipa: '/ˈsedntri ˈrɪðəm/',
            collocations: ['playing badminton', 'sedentary rhythm']
          },
          result: {
            title: 'As a result, adults enjoy deeper sleep at night and lower their risk of cardiovascular disease.',
            vi: 'Kết quả là người trưởng thành ngủ sâu hơn vào ban đêm và giảm nguy cơ mắc bệnh tim mạch.',
            ipa: '/ˌkɑːdiəʊˈvæskjələ dɪˈziːz/',
            collocations: ['deeper sleep', 'cardiovascular disease']
          }
        },
        {
          id: 'hf-adv-3',
          title: 'regular health check-up detects illness early',
          vi: 'khám sức khỏe định kỳ giúp phát hiện bệnh sớm',
          ipa: '/ˈreɡjələ helθ ˈtʃek ʌp/',
          level: 'B2',
          collocations: ['regular health check-up', 'early detection'],
          claim: {
            title: 'Scheduling a regular health check-up enables early detection and prevention of serious illnesses.',
            vi: 'Đặt lịch khám sức khỏe định kỳ giúp phát hiện sớm và phòng ngừa các bệnh lý nghiêm trọng.',
            ipa: '/ˈɜːli dɪˈtekʃn/',
            collocations: ['regular health check-up', 'early detection']
          },
          why: {
            title: 'Blood tests and medical screenings reveal silent issues such as high cholesterol before symptoms escalate.',
            vi: 'Xét nghiệm máu và tầm soát y tế phát hiện các vấn đề âm thầm như cholesterol cao trước khi triệu chứng trở nặng.',
            ipa: '/ˈmedɪkl ˈskriːnɪŋz/',
            collocations: ['medical screenings', 'high cholesterol']
          },
          example: {
            title: 'An annual workplace check-up often catches elevated blood pressure early enough to treat through diet alone.',
            vi: 'Buổi khám định kỳ hằng năm tại công ty thường phát hiện huyết áp tăng sớm để điều chỉnh kịp thời chỉ qua ăn uống.',
            ipa: '/ˈelɪveɪtɪd blʌd ˈpreʃə/',
            collocations: ['annual check-up', 'blood pressure']
          },
          result: {
            title: 'Therefore, patients avoid painful emergency hospitalizations and save substantial long-term medical expenses.',
            vi: 'Do đó, người bệnh tránh được việc nhập viện cấp cứu đau đớn và tiết kiệm đáng kể chi phí y tế dài hạn.',
            ipa: '/ˈmedɪkl ɪkˈspensɪz/',
            collocations: ['emergency hospitalizations', 'medical expenses']
          }
        }
      ],
      disadvantages: [
        {
          id: 'hf-dis-1',
          title: 'excessive fast food consumption causes obesity',
          vi: 'tiêu thụ quá nhiều đồ ăn nhanh gây béo phì',
          ipa: '/dʒʌŋk fuːd kənˈsʌmpʃn/',
          level: 'B2',
          collocations: ['fast food consumption', 'chronic diseases'],
          claim: {
            title: 'Frequent fast food consumption triggers obesity and life-threatening chronic diseases.',
            vi: 'Việc tiêu thụ đồ ăn nhanh thường xuyên gây ra béo phì và các bệnh mãn tính nguy hiểm.',
            ipa: '/əʊˈbiːsəti/',
            collocations: ['fast food consumption', 'chronic diseases']
          },
          why: {
            title: 'Processed meals contain excessive sodium, refined sugar, and saturated fats with minimal dietary fiber.',
            vi: 'Đồ ăn chế biến sẵn chứa quá nhiều muối, đường tinh luyện và chất béo bão hòa nhưng rất ít chất xơ.',
            ipa: '/ˈsætʃəreɪtɪd fæts/',
            collocations: ['refined sugar', 'saturated fats']
          },
          example: {
            title: 'Students grabbing fried chicken and sugary milk tea every afternoon quickly exceed daily calorie limits.',
            vi: 'Học sinh ăn gà rán và uống trà sữa nhiều đường mỗi buổi chiều sẽ nhanh chóng vượt quá giới hạn calo hằng ngày.',
            ipa: '/ˈkæləri ˈlɪmɪts/',
            collocations: ['fried chicken', 'calorie limits']
          },
          result: {
            title: 'Consequently, rates of type 2 diabetes and hypertension rise sharply even among young adults.',
            vi: 'Hệ quả là tỷ lệ mắc tiểu đường tuýp 2 và tăng huyết áp tăng vọt ngay cả ở nhóm người trẻ tuổi.',
            ipa: '/ˌhaɪpəˈtenʃn/',
            collocations: ['type 2 diabetes', 'rise sharply']
          }
        },
        {
          id: 'hf-dis-2',
          title: 'sedentary lifestyle from prolonged screen time',
          vi: 'lối sống ít vận động do dùng màn hình kéo dài',
          ipa: '/ˈsedntri ˈlaɪfstaɪl/',
          level: 'B2',
          collocations: ['sedentary lifestyle', 'screen time'],
          claim: {
            title: 'A sedentary lifestyle driven by long desk hours weakens posture and metabolic health.',
            vi: 'Lối sống ít vận động do ngồi bàn làm việc nhiều giờ làm suy yếu tư thế và sức khỏe chuyển hóa.',
            ipa: '/ˌmetəˈbɒlɪk helθ/',
            collocations: ['sedentary lifestyle', 'metabolic health']
          },
          why: {
            title: 'Sitting motionless for eight to ten hours slows blood circulation and stiffens neck and back muscles.',
            vi: 'Ngồi bất động từ tám đến mười tiếng làm chậm tuần hoàn máu và gây căng cứng cơ cổ và lưng.',
            ipa: '/blʌd ˌsɜːkjəˈleɪʃn/',
            collocations: ['blood circulation', 'back muscles']
          },
          example: {
            title: 'Remote designers who skip lunch walks and spend evenings scrolling smartphones rarely reach 3,000 daily steps.',
            vi: 'Những nhà thiết kế làm việc từ xa bỏ qua việc đi bộ buổi trưa và lướt điện thoại buổi tối hiếm khi đạt 3.000 bước mỗi ngày.',
            ipa: '/ˈdeɪli steps/',
            collocations: ['scrolling smartphones', 'daily steps']
          },
          result: {
            title: 'As a result, chronic lower-back pain and daytime fatigue reduce workplace productivity.',
            vi: 'Kết quả là đau lưng dưới mãn tính và mệt mỏi ban ngày làm giảm năng suất lao động.',
            ipa: '/ˈdeɪtaɪm fəˈtiːɡ/',
            collocations: ['lower-back pain', 'workplace productivity']
          }
        },
        {
          id: 'hf-dis-3',
          title: 'sleep deprivation from irregular schedules',
          vi: 'thiếu ngủ do lịch sinh hoạt thất thường',
          ipa: '/sliːp ˌdeprɪˈveɪʃn/',
          level: 'B2',
          collocations: ['sleep deprivation', 'irregular schedules'],
          claim: {
            title: 'Chronic sleep deprivation impairs memory consolidation and emotional resilience.',
            vi: 'Tình trạng thiếu ngủ kéo dài làm suy giảm khả năng ghi nhớ và sức chịu đựng cảm xúc.',
            ipa: '/ˈmeməri kənˌsɒlɪˈdeɪʃn/',
            collocations: ['sleep deprivation', 'memory consolidation']
          },
          why: {
            title: 'Late-night caffeine and blue light suppress melatonin production needed for restorative deep sleep.',
            vi: 'Caffeine vào tối muộn và ánh sáng xanh ức chế sản sinh melatonin cần thiết cho giấc ngủ sâu phục hồi.',
            ipa: '/ˈbluː laɪt/',
            collocations: ['blue light', 'deep sleep']
          },
          example: {
            title: 'University students cramming until 2 a.m. before exams often forget key vocabulary the next morning.',
            vi: 'Sinh viên đại học thức khuya ôn thi đến 2 giờ sáng thường quên mất các từ vựng quan trọng vào sáng hôm sau.',
            ipa: '/kɪ ˈvəʊkæbjələri/',
            collocations: ['cramming before exams', 'key vocabulary']
          },
          result: {
            title: 'Therefore, academic performance declines and irritability strains relationships with classmates and family.',
            vi: 'Do đó, kết quả học tập giảm sút và sự cáu gắt làm căng thẳng các mối quan hệ với bạn học và gia đình.',
            ipa: '/ˌækəˈdemɪk pəˈfɔːməns/',
            collocations: ['academic performance', 'strains relationships']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-environment',
      name: 'Environment & Clean Energy',
      viName: 'Môi trường & Năng lượng sạch',
      icon: '🌱',
      category: 'vocab',
      level: 'B2',
      description: 'Recycling habits, renewable energy transition, greenhouse gas emissions, and resource conservation.',
      rootId: 'env-root',
      rootTitle: 'Environment & Sustainability',
      rootVi: 'Môi trường & Phát triển bền vững',
      rootIpa: '/ɪnˈvaɪrənmənt ænd səˌsteɪnəˈbɪləti/',
      rootCollocations: ['renewable energy', 'protect ecosystems'],
      advantages: [
        {
          id: 'env-adv-1',
          title: 'renewable energy lowers carbon emissions',
          vi: 'năng lượng tái tạo giảm lượng khí thải carbon',
          ipa: '/rɪˈnjuːəbl ˈenədʒi/',
          level: 'B2',
          collocations: ['renewable energy', 'carbon emissions'],
          claim: {
            title: 'Transitioning to renewable energy significantly lowers harmful greenhouse gas emissions.',
            vi: 'Chuyển đổi sang năng lượng tái tạo làm giảm đáng kể lượng khí thải nhà kính gây hại.',
            ipa: '/ˈɡriːnhaʊs ɡæs ɪˈmɪʃnz/',
            collocations: ['renewable energy', 'greenhouse gas emissions']
          },
          why: {
            title: 'Solar panels and wind turbines generate electricity without burning coal, oil, or natural gas.',
            vi: 'Tấm pin mặt trời và tua-bin gió tạo ra điện mà không cần đốt than đá, dầu mỏ hay khí tự nhiên.',
            ipa: '/ˈsəʊlə ˈpænlz/',
            collocations: ['solar panels', 'wind turbines']
          },
          example: {
            title: 'Coastal wind farms in Ninh Thuan supply clean power to hundreds of thousands of Vietnamese homes.',
            vi: 'Các trang trại điện gió ven biển ở Ninh Thuận cung cấp điện sạch cho hàng trăm nghìn hộ gia đình Việt Nam.',
            ipa: '/wɪnd fɑːmz/',
            collocations: ['wind farms', 'clean power']
          },
          result: {
            title: 'Consequently, nations slow global warming and build long-term energy security independent of imported fuel.',
            vi: 'Nhờ đó, các quốc gia làm chậm sự nóng lên toàn cầu và xây dựng an ninh năng lượng dài hạn không phụ thuộc nhiên liệu nhập khẩu.',
            ipa: '/ˈenədʒi sɪˈkjʊərəti/',
            collocations: ['global warming', 'energy security']
          }
        },
        {
          id: 'env-adv-2',
          title: 'sort trash & use reusable products',
          vi: 'phân loại rác và dùng sản phẩm tái sử dụng',
          ipa: '/sɔːt træʃ/',
          level: 'B1',
          collocations: ['sort trash', 'reusable products'],
          claim: {
            title: 'Encouraging citizens to sort trash & use reusable products sharply reduces landfill plastic waste.',
            vi: 'Khuyến khích người dân phân loại rác và dùng sản phẩm tái sử dụng giúp giảm mạnh rác thải nhựa chôn lấp.',
            ipa: '/ˈlændfɪl weɪst/',
            collocations: ['sort trash', 'reusable products', 'plastic waste']
          },
          why: {
            title: 'Separating clean paper, glass, and aluminum allows recycling plants to recover raw materials efficiently.',
            vi: 'Việc tách riêng giấy sạch, thủy tinh và nhôm giúp các nhà máy tái chế thu hồi nguyên liệu thô hiệu quả.',
            ipa: '/riːˈsaɪklɪŋ plɑːnts/',
            collocations: ['recycling plants', 'raw materials']
          },
          example: {
            title: 'Shoppers bringing cloth tote bags and stainless steel bottles to supermarkets eliminate dozens of single-use plastics weekly.',
            vi: 'Người đi chợ mang túi vải và bình thép không gỉ đến siêu thị loại bỏ hàng chục đồ nhựa dùng một lần mỗi tuần.',
            ipa: '/ˈsɪŋɡl juːs ˈplæstɪks/',
            collocations: ['tote bags', 'single-use plastics']
          },
          result: {
            title: 'As a result, rivers stay cleaner and marine animals avoid swallowing toxic microplastics.',
            vi: 'Kết quả là sông ngòi sạch hơn và sinh vật biển tránh nuốt phải hạt vi nhựa độc hại.',
            ipa: '/məˈriːn ˈænɪmlz/',
            collocations: ['marine animals', 'toxic microplastics']
          }
        },
        {
          id: 'env-adv-3',
          title: 'conserve natural resources and biodiversity',
          vi: 'bảo tồn tài nguyên thiên nhiên và đa dạng sinh học',
          ipa: '/kənˈsɜːv ˈnætʃrəl rɪˈsɔːsɪz/',
          level: 'B2',
          collocations: ['conserve natural resources', 'biodiversity'],
          claim: {
            title: 'Protecting forests and wetlands helps conserve natural resources and safeguard biodiversity.',
            vi: 'Bảo vệ rừng và vùng đất ngập nước giúp bảo tồn tài nguyên thiên nhiên và giữ gìn đa dạng sinh học.',
            ipa: '/ˌbaɪəʊdaɪˈvɜːsəti/',
            collocations: ['conserve natural resources', 'safeguard biodiversity']
          },
          why: {
            title: 'Healthy ecosystems purify drinking water, prevent soil erosion, and shelter endangered wildlife.',
            vi: 'Hệ sinh thái khỏe mạnh lọc sạch nước uống, ngăn xói mòn đất và che chở động vật hoang dã có nguy cơ tuyệt chủng.',
            ipa: '/ˈiːkəʊsɪstəmz/',
            collocations: ['purify drinking water', 'soil erosion']
          },
          example: {
            title: 'Restoring mangrove forests along coastal provinces buffers fishing villages from destructive typhoon storm surges.',
            vi: 'Phục hồi rừng ngập mặn dọc các tỉnh ven biển giúp che chắn các làng chài khỏi triều cường bão tàn phá.',
            ipa: '/ˈmæŋɡrəʊv ˈfɒrɪsts/',
            collocations: ['mangrove forests', 'storm surges']
          },
          result: {
            title: 'Therefore, rural livelihoods remain resilient against climate disasters for future generations.',
            vi: 'Do đó, sinh kế vùng nông thôn duy trì khả năng chống chịu trước thiên tai khí hậu cho các thế hệ tương lai.',
            ipa: '/ˈfjuːtʃə ˌdʒenəˈreɪʃnz/',
            collocations: ['rural livelihoods', 'future generations']
          }
        }
      ],
      disadvantages: [
        {
          id: 'env-dis-1',
          title: 'high upfront installation costs',
          vi: 'chi phí lắp đặt ban đầu cao',
          ipa: '/ˈʌpfrʌnt ˌɪnstəˈleɪʃn kɒsts/',
          level: 'B2',
          collocations: ['upfront costs', 'clean technology'],
          claim: {
            title: 'Clean energy infrastructure requires substantial upfront installation costs for families and governments.',
            vi: 'Hạ tầng năng lượng sạch đòi hỏi chi phí lắp đặt ban đầu rất lớn đối với hộ gia đình và chính phủ.',
            ipa: '/ˈɪnfrəstrʌktʃə/',
            collocations: ['upfront installation costs', 'clean energy']
          },
          why: {
            title: 'Solar storage batteries, grid upgrades, and offshore turbines involve expensive specialized engineering.',
            vi: 'Pin lưu trữ điện mặt trời, nâng cấp lưới điện và tua-bin ngoài khơi đòi hỏi kỹ thuật chuyên sâu đắt đỏ.',
            ipa: '/ˈstɔːrɪdʒ ˈbætəriz/',
            collocations: ['storage batteries', 'grid upgrades']
          },
          example: {
            title: 'A low-income household wanting rooftop solar panels must pay tens of millions of VND before seeing lower electric bills.',
            vi: 'Một hộ thu nhập thấp muốn lắp điện mặt trời áp mái phải trả hàng chục triệu đồng trước khi thấy hóa đơn điện giảm.',
            ipa: '/ˈruːftɒp ˈsəʊlə/',
            collocations: ['low-income household', 'electric bills']
          },
          result: {
            title: 'Consequently, poorer communities may struggle to adopt green technology without government subsidies.',
            vi: 'Hệ quả là các cộng đồng nghèo hơn có thể chật vật tiếp cận công nghệ xanh nếu thiếu trợ cấp từ nhà nước.',
            ipa: '/ˈɡʌvənmənt ˈsʌbsədiz/',
            collocations: ['green technology', 'government subsidies']
          }
        },
        {
          id: 'env-dis-2',
          title: 'weather-dependent intermittent power supply',
          vi: 'nguồn điện gián đoạn phụ thuộc thời tiết',
          ipa: '/ˌɪntəˈmɪtənt ˈpaʊə səˈplaɪ/',
          level: 'C1',
          collocations: ['intermittent power supply', 'energy storage'],
          claim: {
            title: 'Solar and wind power suffer from weather-dependent fluctuations that challenge grid stability.',
            vi: 'Điện mặt trời và điện gió chịu biến động phụ thuộc thời tiết gây thách thức cho sự ổn định lưới điện.',
            ipa: '/ɡrɪd stəˈbɪləti/',
            collocations: ['grid stability', 'wind power']
          },
          why: {
            title: 'Electricity generation drops sharply during cloudy weeks, nighttime hours, or calm windless seasons.',
            vi: 'Sản lượng điện giảm mạnh trong những tuần nhiều mây, ban đêm hoặc mùa lặng gió.',
            ipa: '/ɪˌlekˈtrɪsəti/',
            collocations: ['electricity generation', 'cloudy weeks']
          },
          example: {
            title: 'Factories operating 24-hour assembly lines cannot rely solely on afternoon solar power without large battery reserves.',
            vi: 'Các nhà máy vận hành dây chuyền lắp ráp 24 giờ không thể chỉ dựa vào điện mặt trời buổi chiều nếu thiếu hệ thống pin dự trữ lớn.',
            ipa: '/əˈsembli laɪnz/',
            collocations: ['assembly lines', 'battery reserves']
          },
          result: {
            title: 'As a result, utility operators must keep backup power plants ready, raising overall system management costs.',
            vi: 'Kết quả là các đơn vị vận hành điện lực phải duy trì nhà máy dự phòng, làm tăng chi phí quản lý toàn hệ thống.',
            ipa: '/ˈbækʌp ˈpaʊə plɑːnts/',
            collocations: ['backup power plants', 'management costs']
          }
        },
        {
          id: 'env-dis-3',
          title: 'over-exploitation of resources for profit',
          vi: 'khai thác quá mức tài nguyên vì lợi nhuận ngắn hạn',
          ipa: '/ˌəʊvər ˌeksplɔɪˈteɪʃn/',
          level: 'B2',
          collocations: ['over-exploit natural resources', 'short-term profit'],
          claim: {
            title: 'Weak environmental enforcement allows industries to over-exploit natural resources for short-term profit.',
            vi: 'Việc thực thi luật môi trường lỏng lẻo khiến nhiều ngành công nghiệp khai thác cạn kiệt tài nguyên vì lợi nhuận ngắn hạn.',
            ipa: '/ɪnˈfɔːsmənt/',
            collocations: ['over-exploit natural resources', 'short-term profit']
          },
          why: {
            title: 'Illegal logging, unregulated mining, and untreated factory waste often appear cheaper than sustainable practices.',
            vi: 'Khai thác gỗ lậu, khai khoáng không kiểm soát và xả thải chưa xử lý thường có chi phí trước mắt rẻ hơn sản xuất bền vững.',
            ipa: '/ɪˈliːɡl ˈlɒɡɪŋ/',
            collocations: ['illegal logging', 'untreated waste']
          },
          example: {
            title: 'Clearing hillside forests for quick timber sales leaves bare slopes exposed to heavy seasonal rainfall.',
            vi: 'Phá rừng đồi để bán gỗ nhanh chóng khiến các sườn dốc trơ trụi trước những trận mưa lớn theo mùa.',
            ipa: '/ˈtɪmbə seɪlz/',
            collocations: ['hillside forests', 'seasonal rainfall']
          },
          result: {
            title: 'Therefore, severe flash floods and landslides destroy downstream farmland and displace local families.',
            vi: 'Do đó, lũ quét và sạt lở đất nghiêm trọng tàn phá đất nông nghiệp hạ lưu và làm mất nhà cửa của các gia đình địa phương.',
            ipa: '/flæʃ flʌdz/',
            collocations: ['flash floods', 'landslides']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-hobbies-media',
      name: 'Hobbies, Sports & Entertainment',
      viName: 'Sở thích, Thể thao & Giải trí',
      icon: '🎸',
      category: 'vocab',
      level: 'B1',
      description: 'Team sports, reading, films, music, digital gaming benefits, and screen-addiction risks.',
      rootId: 'hb-root',
      rootTitle: 'Hobbies, Sports & Media',
      rootVi: 'Sở thích, Thể thao & Giải trí',
      rootIpa: '/ˈhɒbiz ænd ˈpɑːstaɪmz/',
      rootCollocations: ['leisure activities', 'team sports'],
      advantages: [
        {
          id: 'hb-adv-1',
          title: 'strengthen teamwork spirit through sports',
          vi: 'rèn luyện tinh thần đồng đội qua thể thao',
          ipa: '/ˈstreŋθn ˈtiːmwɜːk ˈspɪrɪt/',
          level: 'B2',
          collocations: ['strengthen teamwork spirit', 'play ball games'],
          claim: {
            title: 'Playing team sports helps students strengthen teamwork spirit and social communication.',
            vi: 'Chơi thể thao đồng đội giúp học sinh tăng cường tinh thần đồng đội và kỹ năng giao tiếp xã hội.',
            ipa: '/tiːm spɔːts/',
            collocations: ['team sports', 'strengthen teamwork spirit']
          },
          why: {
            title: 'Players must pass, coordinate tactics, and encourage teammates under fast-paced match pressure.',
            vi: 'Người chơi phải chuyền bóng, phối hợp chiến thuật và động viên đồng đội dưới áp lực trận đấu nhanh.',
            ipa: '/kəʊˈɔːdɪneɪt ˈtæktɪks/',
            collocations: ['coordinate tactics', 'encourage teammates']
          },
          example: {
            title: 'University students joining weekend football or badminton clubs quickly build friendships across different faculties.',
            vi: 'Sinh viên đại học tham gia câu lạc bộ bóng đá hoặc cầu lông cuối tuần nhanh chóng kết bạn với sinh viên nhiều khoa khác.',
            ipa: '/ˈbædmɪntən klʌbz/',
            collocations: ['badminton clubs', 'build friendships']
          },
          result: {
            title: 'Consequently, young people develop stronger leadership and cooperation skills valuable in future workplaces.',
            vi: 'Nhờ đó, người trẻ phát triển kỹ năng lãnh đạo và hợp tác vững vàng hơn cho môi trường làm việc tương lai.',
            ipa: '/kəʊˌɒpəˈreɪʃn skɪlz/',
            collocations: ['leadership', 'cooperation skills']
          }
        },
        {
          id: 'hb-adv-2',
          title: 'broaden horizons via books and films',
          vi: 'mở rộng tầm nhìn qua sách và phim ảnh',
          ipa: '/ˈbrɔːdn həˈraɪznz/',
          level: 'B2',
          collocations: ['broaden horizons', 'subtitled films'],
          claim: {
            title: 'Reading books and watching subtitled films broaden horizons and naturally improve language skills.',
            vi: 'Đọc sách và xem phim có phụ đề giúp mở rộng tầm nhìn và cải thiện kỹ năng ngôn ngữ một cách tự nhiên.',
            ipa: '/ˈsʌbtaɪtld fɪlmz/',
            collocations: ['subtitled films', 'broaden horizons']
          },
          why: {
            title: 'Authentic stories expose learners to cultural perspectives, natural idioms, and real conversational rhythm.',
            vi: 'Những câu chuyện chân thực giúp người học tiếp xúc với góc nhìn văn hóa, thành ngữ tự nhiên và nhịp điệu hội thoại thực tế.',
            ipa: '/ˈnætʃrəl ˈɪdiəmz/',
            collocations: ['cultural perspectives', 'natural idioms']
          },
          example: {
            title: 'Watching English documentaries with English subtitles teaches learners pronunciation and topic vocabulary simultaneously.',
            vi: 'Xem phim tài liệu tiếng Anh kèm phụ đề tiếng Anh giúp người học nắm cả phát âm lẫn từ vựng theo chủ đề cùng lúc.',
            ipa: '/ˌdɒkjuˈmentriz/',
            collocations: ['English documentaries', 'topic vocabulary']
          },
          result: {
            title: 'As a result, learners express ideas more fluently and develop greater empathy toward diverse cultures.',
            vi: 'Kết quả là người học diễn đạt ý tưởng trôi chảy hơn và nuôi dưỡng sự đồng cảm sâu sắc hơn với các nền văn hóa đa dạng.',
            ipa: '/ˈempəθi/',
            collocations: ['diverse cultures', 'express ideas']
          }
        },
        {
          id: 'hb-adv-3',
          title: 'recharge mental energy and creativity',
          vi: 'tái tạo năng lượng tinh thần và sáng tạo',
          ipa: '/riːˈtʃɑːdʒ ˈmentl ˈenədʒi/',
          level: 'B1',
          collocations: ['mental energy', 'creative hobbies'],
          claim: {
            title: 'Creative hobbies such as playing music or painting help workers recharge mental energy.',
            vi: 'Các sở thích sáng tạo như chơi nhạc cụ hay vẽ tranh giúp người lao động tái tạo năng lượng tinh thần.',
            ipa: '/kriˈeɪtɪv ˈhɒbiz/',
            collocations: ['creative hobbies', 'mental energy']
          },
          why: {
            title: 'Focusing on rhythm, melody, or visual design shifts the brain away from repetitive work deadlines.',
            vi: 'Tập trung vào nhịp điệu, giai điệu hoặc thiết kế hình ảnh giúp não bộ thoát khỏi áp lực hạn chót công việc lặp đi lặp lại.',
            ipa: '/ˈmelədi/',
            collocations: ['work deadlines', 'visual design']
          },
          example: {
            title: 'Practicing acoustic guitar for twenty minutes after dinner helps an accountant unwind without looking at spreadsheets.',
            vi: 'Tập đàn guitar thùng 20 phút sau bữa tối giúp một nhân viên kế toán thư giãn mà không phải nhìn vào bảng tính.',
            ipa: '/əˈkuːstɪk ɡɪˈtɑː/',
            collocations: ['acoustic guitar', 'unwind']
          },
          result: {
            title: 'Therefore, individuals return to study or office tasks feeling refreshed and more inventive.',
            vi: 'Do đó, mọi người quay lại học tập hoặc công việc văn phòng với tinh thần sảng khoái và sáng tạo hơn.',
            ipa: '/rɪˈfreʃt/',
            collocations: ['feeling refreshed', 'office tasks']
          }
        }
      ],
      disadvantages: [
        {
          id: 'hb-dis-1',
          title: 'excessive gaming causes school distraction',
          vi: 'chơi game quá mức gây xao nhãng học tập',
          ipa: '/ɪkˈsesɪv ˈɡeɪmɪŋ/',
          level: 'B2',
          collocations: ['excessive gaming', 'distract students'],
          claim: {
            title: 'Excessive video gaming can distract students from academic responsibilities and daily routines.',
            vi: 'Chơi trò chơi điện tử quá mức có thể làm học sinh xao nhãng trách nhiệm học tập và nhịp sinh hoạt hằng ngày.',
            ipa: '/dɪˈstrækt ˈstjuːdnts/',
            collocations: ['excessive gaming', 'academic responsibilities']
          },
          why: {
            title: 'Reward loops and endless multiplayer matches encourage players to ignore homework and bedtime limits.',
            vi: 'Vòng lặp phần thưởng và các trận đấu trực tuyến liên tục khiến người chơi bỏ qua bài tập về nhà và giờ đi ngủ.',
            ipa: '/ˈmʌltipleɪə ˈmætʃɪz/',
            collocations: ['multiplayer matches', 'bedtime limits']
          },
          example: {
            title: 'Teenagers playing mobile battle games until 1 a.m. often fall asleep during morning mathematics lectures.',
            vi: 'Thanh thiếu niên chơi game chiến đấu trên điện thoại tới 1 giờ sáng thường ngủ gật trong tiết toán buổi sáng.',
            ipa: '/ˈmɔːnɪŋ ˈlektʃəz/',
            collocations: ['mobile games', 'fall asleep']
          },
          result: {
            title: 'Consequently, exam grades drop sharply and conflicts intensify between teenagers and concerned parents.',
            vi: 'Hệ quả là điểm thi giảm mạnh và mâu thuẫn gia tăng giữa thanh thiếu niên với phụ huynh.',
            ipa: '/ɪɡˈzæm ɡreɪdz/',
            collocations: ['exam grades', 'concerned parents']
          }
        },
        {
          id: 'hb-dis-2',
          title: 'violent media desensitizes young viewers',
          vi: 'nội dung bạo lực làm giảm sự nhạy cảm ở người trẻ',
          ipa: '/ˈvaɪələnt ˈmiːdiə/',
          level: 'B2',
          collocations: ['violent content', 'age-appropriate'],
          claim: {
            title: 'Unfiltered exposure to violent games and movies can encourage aggressive behavior among children.',
            vi: 'Tiếp xúc không kiểm soát với game và phim bạo lực có thể kích thích hành vi hung hăng ở trẻ em.',
            ipa: '/əˈɡresɪv bɪˈheɪvjə/',
            collocations: ['violent games', 'aggressive behavior']
          },
          why: {
            title: 'Young viewers imitate dramatic actions without fully distinguishing fictional entertainment from real-life harm.',
            vi: 'Người xem nhỏ tuổi dễ bắt chước các hành động kịch tính mà chưa phân biệt rõ giải trí hư cấu với tổn hại ngoài đời thật.',
            ipa: '/ˈfɪkʃənl ˌentəˈteɪnmənt/',
            collocations: ['young viewers', 'real-life harm']
          },
          example: {
            title: 'Primary school pupils watching unrated action clips online sometimes copy rough fighting moves during recess.',
            vi: 'Học sinh tiểu học xem các đoạn phim hành động không kiểm duyệt trên mạng đôi khi bắt chước các đòn đánh nhau trong giờ ra chơi.',
            ipa: '/ˈpraɪməri skuːl/',
            collocations: ['action clips', 'primary school']
          },
          result: {
            title: 'As a result, schoolyard bullying increases unless parents enforce strict age-appropriate viewing filters.',
            vi: 'Kết quả là tình trạng bắt nạt học đường gia tăng nếu phụ huynh không áp dụng bộ lọc nội dung phù hợp lứa tuổi.',
            ipa: '/ˈskuːljɑːd ˈbʊliɪŋ/',
            collocations: ['schoolyard bullying', 'age-appropriate']
          }
        },
        {
          id: 'hb-dis-3',
          title: 'passive entertainment reduces real socializing',
          vi: 'giải trí thụ động làm giảm giao tiếp trực tiếp',
          ipa: '/ˈpæsɪv ˌentəˈteɪnmənt/',
          level: 'B2',
          collocations: ['passive entertainment', 'face-to-face interaction'],
          claim: {
            title: 'Overusing solitary digital entertainment weakens real-world friendships and family conversations.',
            vi: 'Lạm dụng giải trí số đơn lẻ làm suy yếu tình bạn ngoài đời thật và các cuộc trò chuyện gia đình.',
            ipa: '/ˈsɒlətri ˈdɪdʒɪtl/',
            collocations: ['digital entertainment', 'family conversations']
          },
          why: {
            title: 'Personalized video feeds keep family members glued to separate screens instead of sharing activities.',
            vi: 'Nguồn cấp video cá nhân hóa khiến các thành viên gia đình dán mắt vào màn hình riêng thay vì cùng hoạt động.',
            ipa: '/ˈseprət skriːnz/',
            collocations: ['video feeds', 'separate screens']
          },
          example: {
            title: 'During weekend family dinners, children watching short video reels on tablets barely talk with their grandparents.',
            vi: 'Trong bữa tối gia đình cuối tuần, trẻ nhỏ xem video ngắn trên máy tính bảng hầu như không trò chuyện với ông bà.',
            ipa: '/ˈʃɔːt ˈvɪdiəʊ riːlz/',
            collocations: ['family dinners', 'short video reels']
          },
          result: {
            title: 'Therefore, intergenerational bonds weaken and young people feel lonelier despite constant online activity.',
            vi: 'Do đó, sự gắn kết giữa các thế hệ phai nhạt dần và người trẻ cảm thấy cô đơn hơn dù hoạt động trực tuyến liên tục.',
            ipa: '/ˌɪntəˌdʒenəˈreɪʃənl bɒndz/',
            collocations: ['intergenerational bonds', 'feel lonelier']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-work-study',
      name: 'Job, Study & Foreign Languages',
      viName: 'Công việc, Học tập & Ngoại ngữ',
      icon: '💼',
      category: 'vocab',
      level: 'B2',
      description: 'Workplace collaboration, foreign language fluency, heavy workloads, and work-life balance.',
      rootId: 'ws-root',
      rootTitle: 'Career, Study & Languages',
      rootVi: 'Sự nghiệp, Học tập & Ngoại ngữ',
      rootIpa: '/kəˈrɪər ænd ˈstʌdi/',
      rootCollocations: ['foreign languages', 'work-life balance'],
      advantages: [
        {
          id: 'ws-adv-1',
          title: 'foreign languages unlock global careers',
          vi: 'ngoại ngữ mở ra cơ hội nghề nghiệp toàn cầu',
          ipa: '/ˈfɒrən ˈlæŋɡwɪdʒɪz/',
          level: 'B2',
          collocations: ['foreign languages', 'without an interpreter'],
          claim: {
            title: 'Mastering English allows professionals to negotiate and do business without an interpreter.',
            vi: 'Thành thạo tiếng Anh giúp người đi làm đàm phán và kinh doanh mà không cần phiên dịch viên.',
            ipa: '/ɪnˈtɜːprɪtə/',
            collocations: ['mastering English', 'without an interpreter']
          },
          why: {
            title: 'Direct communication eliminates translation misunderstandings and builds immediate trust with international partners.',
            vi: 'Giao tiếp trực tiếp loại bỏ hiểu lầm do dịch thuật và tạo dựng niềm tin tức thì với đối tác quốc tế.',
            ipa: '/daɪˈrekt kəˌmjuːnɪˈkeɪʃn/',
            collocations: ['direct communication', 'international partners']
          },
          example: {
            title: 'A Vietnamese marketing specialist fluent in English can pitch campaigns directly to regional clients in Singapore.',
            vi: 'Một chuyên viên tiếp thị Việt Nam thông thạo tiếng Anh có thể thuyết trình chiến dịch trực tiếp với khách hàng khu vực tại Singapore.',
            ipa: '/pɪtʃ kæmˈpeɪnz/',
            collocations: ['fluent in English', 'regional clients']
          },
          result: {
            title: 'Consequently, bilingual employees earn faster promotions and command significantly higher salary packages.',
            vi: 'Nhờ đó, nhân sự song ngữ được thăng tiến nhanh hơn và nhận mức đãi ngộ lương thưởng cao hơn hẳn.',
            ipa: '/baɪˈlɪŋɡwəl ˌemplɔɪˈiːz/',
            collocations: ['bilingual employees', 'higher salary']
          }
        },
        {
          id: 'ws-adv-2',
          title: 'collaborating at work builds people skills',
          vi: 'hợp tác tại nơi làm việc phát triển kỹ năng mềm',
          ipa: '/kəˈlæbəreɪt/',
          level: 'B2',
          collocations: ['in charge of', 'people skills'],
          claim: {
            title: 'Taking charge of team projects helps employees collaborate smoothly and sharpen people skills.',
            vi: 'Đảm nhận các dự án nhóm giúp nhân viên phối hợp nhịp nhàng và mài giũa kỹ năng giao tiếp ứng xử.',
            ipa: '/ˈpiːpl skɪlz/',
            collocations: ['in charge of', 'people skills']
          },
          why: {
            title: 'Cross-departmental teamwork requires active listening, clear task delegation, and constructive feedback.',
            vi: 'Làm việc liên phòng ban đòi hỏi lắng nghe chủ động, phân công nhiệm vụ rõ ràng và góp ý mang tính xây dựng.',
            ipa: '/tɑːsk ˌdelɪˈɡeɪʃn/',
            collocations: ['active listening', 'constructive feedback']
          },
          example: {
            title: 'When a project leader coordinates designers and engineers for a product launch, everyone learns shared accountability.',
            vi: 'Khi trưởng dự án điều phối đội ngũ thiết kế và kỹ sư cho đợt ra mắt sản phẩm, mọi thành viên học được trách nhiệm chung.',
            ipa: '/ˈprɒdʌkt lɔːntʃ/',
            collocations: ['product launch', 'shared accountability']
          },
          result: {
            title: 'As a result, workplace morale improves and employees expand a supportive professional network.',
            vi: 'Kết quả là tinh thần nơi công sở được nâng cao và nhân viên mở rộng mạng lưới đồng nghiệp hỗ trợ lẫn nhau.',
            ipa: '/prəˈfeʃənl ˈnetwɜːk/',
            collocations: ['workplace morale', 'professional network']
          }
        },
        {
          id: 'ws-adv-3',
          title: 'lifelong study fuels career adaptability',
          vi: 'học tập suốt đời giúp thích nghi nghề nghiệp',
          ipa: '/ˈlaɪflɒŋ ˈstʌdi/',
          level: 'B2',
          collocations: ['lifelong learning', 'vocational skills'],
          claim: {
            title: 'Continuous professional study keeps workers adaptable in rapidly evolving industries.',
            vi: 'Việc học tập chuyên môn liên tục giúp người lao động thích nghi tốt trong các ngành nghề biến đổi nhanh.',
            ipa: '/əˈdæptəbl/',
            collocations: ['professional study', 'evolving industries']
          },
          why: {
            title: 'Short certification courses update technical knowledge that traditional university degrees no longer cover.',
            vi: 'Các khóa chứng chỉ ngắn hạn cập nhật kiến thức kỹ thuật mà bằng đại học truyền thống chưa kịp bao phủ.',
            ipa: '/ˌsɜːtɪfɪˈkeɪʃn kɔːsɪz/',
            collocations: ['certification courses', 'technical knowledge']
          },
          example: {
            title: 'An experienced teacher completing a weekend digital-assessment workshop smoothly integrates interactive quizzes into class.',
            vi: 'Một giáo viên giàu kinh nghiệm hoàn thành hội thảo cuối tuần về đánh giá số sẽ dễ dàng đưa bài kiểm tra tương tác vào lớp học.',
            ipa: '/ˌɪntərˈæktɪv ˈkwɪzɪz/',
            collocations: ['interactive quizzes', 'digital assessment']
          },
          result: {
            title: 'Therefore, lifelong learners remain employable throughout economic shifts and gain confidence in new roles.',
            vi: 'Do đó, người học suốt đời luôn giữ vững cơ hội việc làm trước biến động kinh tế và tự tin đảm nhận vai trò mới.',
            ipa: '/ɪmˈplɔɪəbl/',
            collocations: ['lifelong learners', 'economic shifts']
          }
        }
      ],
      disadvantages: [
        {
          id: 'ws-dis-1',
          title: 'heavy workload and working overtime',
          vi: 'khối lượng công việc nặng và làm thêm giờ',
          ipa: '/ˈhevi ˈwɜːkləʊd/',
          level: 'B2',
          collocations: ['heavy workload', 'work overtime'],
          claim: {
            title: 'A heavy workload forcing employees to work overtime steadily leads to occupational burnout.',
            vi: 'Khối lượng công việc quá tải buộc nhân viên làm thêm giờ liên tục dẫn đến kiệt sức nghề nghiệp.',
            ipa: '/ˈbɜːnaʊt/',
            collocations: ['heavy workload', 'work overtime', 'burnout']
          },
          why: {
            title: 'Excessive daily hours leave insufficient rest for cognitive recovery and personal family life.',
            vi: 'Thời gian làm việc quá dài mỗi ngày không chừa đủ thời gian nghỉ ngơi để phục hồi trí óc và chăm lo gia đình.',
            ipa: '/ˈkɒɡnətɪv rɪˈkʌvəri/',
            collocations: ['cognitive recovery', 'family life']
          },
          example: {
            title: 'Junior auditors working until 10 p.m. throughout tax season frequently suffer exhaustion and frequent headaches.',
            vi: 'Kiểm toán viên trẻ làm việc đến 10 giờ đêm suốt mùa quyết toán thuế thường xuyên bị kiệt sức và đau đầu.',
            ipa: '/ɪɡˈzɔːstʃən/',
            collocations: ['tax season', 'suffer exhaustion']
          },
          result: {
            title: 'Consequently, error rates rise, job satisfaction plunges, and companies face costly staff turnover.',
            vi: 'Hệ quả là tỷ lệ sai sót tăng, sự hài lòng công việc lao dốc và doanh nghiệp đối mặt với tình trạng nghỉ việc tốn kém.',
            ipa: '/stɑːf ˈtɜːnəʊvə/',
            collocations: ['job satisfaction', 'staff turnover']
          }
        },
        {
          id: 'ws-dis-2',
          title: 'language learning anxiety and high costs',
          vi: 'áp lực tâm lý và chi phí cao khi học ngoại ngữ',
          ipa: '/ˈlæŋɡwɪdʒ æŋˈzaɪəti/',
          level: 'B2',
          collocations: ['language barrier', 'speaking anxiety'],
          claim: {
            title: 'Intensive foreign language requirements can create speaking anxiety and financial strain for learners.',
            vi: 'Yêu cầu ngoại ngữ khắt khe có thể gây lo âu khi giao tiếp và áp lực tài chính cho người học.',
            ipa: '/faɪˈnænʃl streɪn/',
            collocations: ['speaking anxiety', 'financial strain']
          },
          why: {
            title: 'Quality bilingual courses and international exam fees remain expensive, while fear of grammar errors inhibits speaking.',
            vi: 'Các khóa học chất lượng và lệ phí thi quốc tế còn đắt đỏ, trong khi nỗi sợ sai ngữ pháp cản trở việc nói.',
            ipa: '/ɪɡˈzæm fiːz/',
            collocations: ['exam fees', 'grammar errors']
          },
          example: {
            title: 'Many capable engineering students delay graduation because they struggle to afford repeated B2 certification attempts.',
            vi: 'Nhiều sinh viên kỹ thuật giỏi bị chậm tốt nghiệp vì chật vật chi trả cho nhiều lần thi lại chứng chỉ B2.',
            ipa: '/ˌsɜːtɪfɪˈkeɪʃn/',
            collocations: ['delay graduation', 'certification attempts']
          },
          result: {
            title: 'As a result, talented candidates from modest backgrounds miss out on qualified domestic jobs.',
            vi: 'Kết quả là những ứng viên tài năng có hoàn cảnh khiêm tốn bị lỡ mất các cơ hội việc làm phù hợp trong nước.',
            ipa: '/ˈmɒdɪst ˈbækɡraʊndz/',
            collocations: ['talented candidates', 'modest backgrounds']
          }
        },
        {
          id: 'ws-dis-3',
          title: 'skills mismatch between school and work',
          vi: 'lệch pha kỹ năng giữa nhà trường và doanh nghiệp',
          ipa: '/skɪlz ˈmɪsmætʃ/',
          level: 'C1',
          collocations: ['skills mismatch', 'practical experience'],
          claim: {
            title: 'Overly theoretical university curricula often create a frustrating skills mismatch upon graduation.',
            vi: 'Chương trình đại học thiên về lý thuyết thường tạo ra sự lệch pha kỹ năng đáng tiếc khi sinh viên tốt nghiệp.',
            ipa: '/θɪəˈretɪkl kəˈrɪkjələ/',
            collocations: ['skills mismatch', 'university curricula']
          },
          why: {
            title: 'Memorizing textbook definitions without real internships leaves students unprepared for workplace problem-solving.',
            vi: 'Học thuộc định nghĩa sách giáo khoa mà thiếu thực tập thực tế khiến sinh viên lúng túng trước các vấn đề công việc.',
            ipa: '/ˈɪntɜːnʃɪps/',
            collocations: ['real internships', 'problem-solving']
          },
          example: {
            title: 'A business graduate who never analyzed live sales data requires months of onboarding before handling client reports.',
            vi: 'Một sinh viên kinh doanh chưa từng phân tích dữ liệu bán hàng thực tế cần nhiều tháng đào tạo lại trước khi xử lý báo cáo khách hàng.',
            ipa: '/ˈɒnbɔːdɪŋ/',
            collocations: ['sales data', 'client reports']
          },
          result: {
            title: 'Therefore, young graduates face prolonged job-hunting periods while employers struggle to fill vacant roles.',
            vi: 'Do đó, sinh viên mới ra trường đối mặt thời gian tìm việc kéo dài trong khi nhà tuyển dụng chật vật tìm người đáp ứng vị trí.',
            ipa: '/ˈveɪkənt rəʊlz/',
            collocations: ['job-hunting periods', 'vacant roles']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-family-home-shopping',
      name: 'Family, House & Shopping',
      viName: 'Gia đình, Nhà ở & Mua sắm',
      icon: '🏡',
      category: 'vocab',
      level: 'B1',
      description: 'Extended vs. nuclear families, comfortable housing, and convenient vs. impulsive shopping.',
      rootId: 'fhs-root',
      rootTitle: 'Family, Home & Shopping',
      rootVi: 'Gia đình, Nhà ở & Mua sắm',
      rootIpa: '/ˈfæməli ænd həʊm/',
      rootCollocations: ['extended family', 'daily necessities'],
      advantages: [
        {
          id: 'fhs-adv-1',
          title: 'extended family provides mutual support',
          vi: 'gia đình nhiều thế hệ mang lại sự hỗ trợ lẫn nhau',
          ipa: '/ɪkˈstendɪd ˈfæməli/',
          level: 'B2',
          collocations: ['extended family', 'mutual support'],
          claim: {
            title: 'Living in a close-knit extended family provides valuable childcare and emotional support across generations.',
            vi: 'Sống trong gia đình nhiều thế hệ gắn bó mang lại sự hỗ trợ quý giá về chăm sóc trẻ nhỏ và tinh thần giữa các thế hệ.',
            ipa: '/ˈkləʊs nɪt/',
            collocations: ['extended family', 'emotional support']
          },
          why: {
            title: 'Grandparents, parents, and relatives share household duties, cooking, and life wisdom under one roof.',
            vi: 'Ông bà, cha mẹ và người thân chia sẻ việc nhà, nấu nướng và kinh nghiệm sống dưới một mái nhà.',
            ipa: '/ˈhaʊshəʊld ˈdjuːtiz/',
            collocations: ['household duties', 'life wisdom']
          },
          example: {
            title: 'Working parents in Vietnam often rely on grandparents to pick up toddlers from kindergarten safely.',
            vi: 'Các bậc cha mẹ đi làm ở Việt Nam thường nhờ ông bà đón trẻ mẫu giáo an toàn mỗi chiều.',
            ipa: '/ˈkɪndəɡɑːtn/',
            collocations: ['working parents', 'pick up toddlers']
          },
          result: {
            title: 'Consequently, families save substantial babysitting expenses and children grow up feeling deeply cared for.',
            vi: 'Nhờ đó, gia đình tiết kiệm đáng kể chi phí thuê người trông trẻ và trẻ em lớn lên trong tình yêu thương sâu sắc.',
            ipa: '/ˈbeɪbisɪtɪŋ ɪkˈspensɪz/',
            collocations: ['babysitting expenses', 'deeply cared for']
          }
        },
        {
          id: 'fhs-adv-2',
          title: 'spacious bright home boosts daily comfort',
          vi: 'ngôi nhà rộng rãi thoáng sáng nâng cao sự thoải mái',
          ipa: '/ˈspeɪʃəs həʊm/',
          level: 'B2',
          collocations: ['bright and spacious', 'daily comfort'],
          claim: {
            title: 'A bright and spacious home with good ventilation significantly enhances family comfort and focus.',
            vi: 'Một ngôi nhà sáng sủa, rộng rãi và thông thoáng nâng cao đáng kể sự thoải mái và tập trung của gia đình.',
            ipa: '/ˌventɪˈleɪʃn/',
            collocations: ['bright and spacious', 'family comfort']
          },
          why: {
            title: 'Natural sunlight and separate study corners allow family members to relax or concentrate without noise interference.',
            vi: 'Ánh sáng tự nhiên và góc học tập riêng biệt giúp các thành viên thư giãn hoặc tập trung mà không bị nhiễu ồn.',
            ipa: '/ˈnætʃrəl ˈsʌnlaɪt/',
            collocations: ['natural sunlight', 'study corners']
          },
          example: {
            title: 'An apartment with large balcony windows and a dedicated desk room lets teenagers prepare for exams peacefully.',
            vi: 'Một căn hộ có cửa sổ ban công lớn và phòng bàn học riêng giúp thanh thiếu niên ôn thi yên tĩnh.',
            ipa: '/ˈbælkəni ˈwɪndəʊz/',
            collocations: ['balcony windows', 'prepare for exams']
          },
          result: {
            title: 'As a result, household arguments decrease and everyone sleeps better in a calm environment.',
            vi: 'Kết quả là tranh cãi trong nhà giảm đi và mọi người ngủ ngon hơn trong không gian yên tĩnh.',
            ipa: '/kɑːm ɪnˈvaɪrənmənt/',
            collocations: ['household arguments', 'calm environment']
          }
        },
        {
          id: 'fhs-adv-3',
          title: 'online shopping simplifies daily necessities',
          vi: 'mua sắm trực tuyến đơn giản hóa nhu yếu phẩm hằng ngày',
          ipa: '/ˈdeɪli nəˈsesətiz/',
          level: 'B1',
          collocations: ['online shopping', 'daily necessities'],
          claim: {
            title: 'Online shopping lets busy households compare prices and order daily necessities effortlessly.',
            vi: 'Mua sắm trực tuyến giúp các gia đình bận rộn so sánh giá cả và đặt mua nhu yếu phẩm hằng ngày dễ dàng.',
            ipa: '/kəmˈpeə ˈpraɪsɪz/',
            collocations: ['online shopping', 'daily necessities']
          },
          why: {
            title: 'Digital platforms display verified reviews, discount vouchers, and doorstep delivery within hours.',
            vi: 'Các nền tảng số hiển thị đánh giá xác thực, mã giảm giá và giao hàng tận cửa chỉ trong vài giờ.',
            ipa: '/ˈdɔːstep dɪˈlɪvəri/',
            collocations: ['discount vouchers', 'doorstep delivery']
          },
          example: {
            title: 'A busy mother ordering laundry detergent, rice, and fresh fruit via a grocery app saves an hour on Sunday.',
            vi: 'Một người mẹ bận rộn đặt mua bột giặt, gạo và trái cây tươi qua ứng dụng đi chợ tiết kiệm được cả tiếng đồng hồ vào Chủ nhật.',
            ipa: '/ˈɡrəʊsəri æp/',
            collocations: ['grocery app', 'saves an hour']
          },
          result: {
            title: 'Therefore, parents gain extra free time to spend playing or reading with their children at weekends.',
            vi: 'Do đó, cha mẹ có thêm thời gian rảnh để vui chơi hoặc đọc sách cùng con vào cuối tuần.',
            ipa: '/ˈekstrə friː taɪm/',
            collocations: ['free time', 'at weekends']
          }
        }
      ],
      disadvantages: [
        {
          id: 'fhs-dis-1',
          title: 'generation gap in extended households',
          vi: 'khoảng cách thế hệ trong gia đình nhiều thế hệ',
          ipa: '/ˌdʒenəˈreɪʃn ɡæp/',
          level: 'B2',
          collocations: ['generation gap', 'lack of privacy'],
          claim: {
            title: 'Multigenerational homes often experience tension due to a widening generation gap and reduced privacy.',
            vi: 'Gia đình nhiều thế hệ sống chung thường gặp căng thẳng do khoảng cách thế hệ và sự thiếu riêng tư.',
            ipa: '/ˈprɪvəsi/',
            collocations: ['generation gap', 'reduced privacy']
          },
          why: {
            title: 'Older and younger relatives frequently hold contrasting views on parenting, spending, and daily schedules.',
            vi: 'Người lớn tuổi và người trẻ thường có quan điểm trái ngược về cách nuôi dạy con, chi tiêu và giờ giấc sinh hoạt.',
            ipa: '/kənˈtrɑːstɪŋ vjuːz/',
            collocations: ['contrasting views', 'daily schedules']
          },
          example: {
            title: 'Young couples wanting late-night quiet or modern baby diets may clash politely with traditional grandparents.',
            vi: 'Các cặp vợ chồng trẻ muốn giữ yên tĩnh ban đêm hoặc cho con ăn dặm hiện đại dễ nảy sinh bất đồng với ông bà truyền thống.',
            ipa: '/ˈpɛərəntɪŋ/',
            collocations: ['young couples', 'traditional grandparents']
          },
          result: {
            title: 'Consequently, small disagreements accumulate into emotional stress unless family boundaries are respected.',
            vi: 'Hệ quả là những bất đồng nhỏ tích tụ thành căng thẳng tinh thần nếu ranh giới riêng tư không được tôn trọng.',
            ipa: '/ˈfæməli ˈbaʊndriz/',
            collocations: ['emotional stress', 'family boundaries']
          }
        },
        {
          id: 'fhs-dis-2',
          title: 'cramped and stuffy rental flats',
          vi: 'căn hộ thuê chật chội và ngột ngạt',
          ipa: '/kræmpt ænd ˈstʌfi/',
          level: 'B2',
          collocations: ['cramped and stuffy', 'skyrocketing rent'],
          claim: {
            title: 'High housing prices force many urban migrants into cramped and stuffy rented rooms.',
            vi: 'Giá nhà cao buộc nhiều người nhập cư đô thị phải sống trong các phòng trọ chật chội và ngột ngạt.',
            ipa: '/ˈrentɪd ruːmz/',
            collocations: ['cramped and stuffy', 'housing prices']
          },
          why: {
            title: 'Budget apartments maximize room counts by sacrificing window airflow, storage space, and soundproofing.',
            vi: 'Các khu trọ giá rẻ tăng số lượng phòng bằng cách cắt giảm cửa sổ thông gió, chỗ chứa đồ và cách âm.',
            ipa: '/ˈsaʊndpruːfɪŋ/',
            collocations: ['window airflow', 'storage space']
          },
          example: {
            title: 'Two students sharing a 15-square-meter room near campus often struggle with summer heat and corridor noise.',
            vi: 'Hai sinh viên ở chung phòng 15 mét vuông gần trường đại học thường phải chịu nóng bức mùa hè và tiếng ồn hành lang.',
            ipa: '/ˈkɒrɪdɔː nɔɪz/',
            collocations: ['summer heat', 'corridor noise']
          },
          result: {
            title: 'As a result, poor indoor air quality and noisy neighbors disrupt study focus and physical rest.',
            vi: 'Kết quả là không khí bí bách và hàng xóm ồn ào làm gián đoạn việc học tập lẫn giấc ngủ nghỉ ngơi.',
            ipa: '/ɪndɔː eə ˈkwɒləti/',
            collocations: ['study focus', 'physical rest']
          }
        },
        {
          id: 'fhs-dis-3',
          title: 'impulsive shopping and household debt',
          vi: 'mua sắm bốc đồng và nợ nần chi tiêu',
          ipa: '/ɪmˈpʌlsɪv ˈʃɒpɪŋ/',
          level: 'B2',
          collocations: ['impulsive shopping', 'make ends meet'],
          claim: {
            title: 'Flash sales and targeted ads fuel impulsive shopping habits among young consumers.',
            vi: 'Các đợt giảm giá chớp nhoáng và quảng cáo nhắm mục tiêu thúc đẩy thói quen mua sắm bốc đồng ở người tiêu dùng trẻ.',
            ipa: '/ˈtɑːɡɪtɪd ædz/',
            collocations: ['impulsive shopping', 'flash sales']
          },
          why: {
            title: 'One-click checkout and buy-now-pay-later tools remove the psychological pause of counting physical cash.',
            vi: 'Thanh toán một chạm và dịch vụ mua trước trả sau xóa bỏ khoảng dừng cân nhắc như khi đếm tiền mặt.',
            ipa: '/ˈsaɪkəˌlɒdʒɪkl pɔːz/',
            collocations: ['one-click checkout', 'buy-now-pay-later']
          },
          example: {
            title: 'Shopaholics scrolling midnight livestream sales frequently buy trendy clothes that remain unworn in closets.',
            vi: 'Những người nghiện mua sắm xem livestream nửa đêm thường đặt mua quần áo hợp mốt nhưng rồi treo nguyên trong tủ không mặc.',
            ipa: '/ˌʃɒpəˈhɒlɪks/',
            collocations: ['livestream sales', 'trendy clothes']
          },
          result: {
            title: 'Therefore, monthly credit bills pile up and households struggle to make ends meet during emergencies.',
            vi: 'Do đó, hóa đơn tín dụng hằng tháng chồng chất và các gia đình chật vật xoay xở khi có việc khẩn cấp.',
            ipa: '/meɪk endz miːt/',
            collocations: ['credit bills', 'make ends meet']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-tech-crime',
      name: 'Technology, Machines & Crime',
      viName: 'Công nghệ, Máy móc & Tội phạm',
      icon: '💻',
      category: 'vocab',
      level: 'B2',
      description: 'Automation efficiency, vocational rehabilitation, over-dependence on machines, and root causes of crime.',
      rootId: 'tc-root',
      rootTitle: 'Technology & Social Issues',
      rootVi: 'Công nghệ & Vấn đề xã hội',
      rootIpa: '/tekˈnɒlədʒi ænd ˈsəʊʃl ˈɪʃuːz/',
      rootCollocations: ['modern technology', 'social issues'],
      advantages: [
        {
          id: 'tc-adv-1',
          title: 'work faster and more efficiently',
          vi: 'làm việc nhanh chóng và hiệu quả hơn',
          ipa: '/ɪˈfɪʃntli/',
          level: 'B1',
          collocations: ['work more efficiently', 'boost productivity'],
          claim: {
            title: 'Modern computers and automation enable employees to work faster and more efficiently.',
            vi: 'Máy tính hiện đại và tự động hóa giúp nhân viên làm việc nhanh hơn và hiệu quả hơn.',
            ipa: '/ˌɔːtəˈmeɪʃn/',
            collocations: ['work faster and more efficiently', 'automation']
          },
          why: {
            title: 'Digital software automates repetitive data sorting, error checking, and instant report distribution.',
            vi: 'Phần mềm số tự động hóa việc sắp xếp dữ liệu lặp lại, kiểm tra lỗi và gửi báo cáo tức thì.',
            ipa: '/rɪˈpetətɪv ˈdeɪtə/',
            collocations: ['error checking', 'digital software']
          },
          example: {
            title: 'Hospital pharmacies using automated barcode scanners dispense prescriptions in seconds with near-zero dosage errors.',
            vi: 'Nhà thuốc bệnh viện dùng máy quét mã vạch tự động cấp phát đơn thuốc trong vài giây với sai số liều lượng gần như bằng không.',
            ipa: '/ˈbɑːkəʊd ˈskænəz/',
            collocations: ['barcode scanners', 'dosage errors']
          },
          result: {
            title: 'Consequently, organizations cut operational waste and staff gain time for creative problem-solving.',
            vi: 'Nhờ đó, các tổ chức cắt giảm lãng phí vận hành và nhân viên có thêm thời gian giải quyết các vấn đề sáng tạo.',
            ipa: '/ˌɒpəˈreɪʃənl weɪst/',
            collocations: ['operational waste', 'problem-solving']
          }
        },
        {
          id: 'tc-adv-2',
          title: 'digital policing strengthens crime prevention',
          vi: 'công nghệ số hỗ trợ phòng chống tội phạm',
          ipa: '/kraɪm prɪˈvenʃn/',
          level: 'B2',
          collocations: ['crime prevention', 'digital literacy'],
          claim: {
            title: 'Surveillance networks and digital forensics significantly strengthen urban crime prevention.',
            vi: 'Mạng lưới giám sát và pháp y số góp phần tăng cường đáng kể công tác phòng chống tội phạm đô thị.',
            ipa: '/fəˈrenzɪks/',
            collocations: ['crime prevention', 'digital forensics']
          },
          why: {
            title: 'High-resolution cameras and fraud-detection algorithms help police trace suspicious transactions quickly.',
            vi: 'Camera độ phân giải cao và thuật toán phát hiện gian lận giúp cảnh sát truy vết giao dịch đáng ngờ nhanh chóng.',
            ipa: '/frɔːd dɪˈtekʃn/',
            collocations: ['fraud-detection', 'suspicious transactions']
          },
          example: {
            title: 'Banking apps that require biometric verification block unauthorized transfers before scammers can drain accounts.',
            vi: 'Các ứng dụng ngân hàng yêu cầu xác thực sinh trắc học chặn đứng giao dịch trái phép trước khi kẻ lừa đảo rút sạch tiền.',
            ipa: '/ˌbaɪəʊˈmetrɪk/',
            collocations: ['biometric verification', 'unauthorized transfers']
          },
          result: {
            title: 'As a result, citizens feel safer using digital commerce and street theft declines in monitored zones.',
            vi: 'Kết quả là người dân an tâm hơn khi giao dịch số và nạn trộm cắp đường phố giảm tại các khu vực được giám sát.',
            ipa: '/ˈdɪdʒɪtl ˈkɒmɜːs/',
            collocations: ['digital commerce', 'street theft']
          }
        },
        {
          id: 'tc-adv-3',
          title: 'rehabilitation and vocational training cut reoffending',
          vi: 'cải tạo và đào tạo nghề giảm tỷ lệ tái phạm',
          ipa: '/ˌriːəˌbɪlɪˈteɪʃn/',
          level: 'B2',
          collocations: ['vocational training', 'prevent reoffending'],
          claim: {
            title: 'Offering rehabilitation and vocational training helps former offenders reintegrate safely into society.',
            vi: 'Cung cấp chương trình cải tạo và đào tạo nghề giúp người từng phạm tội tái hòa nhập xã hội an toàn.',
            ipa: '/ˌriːɪntɪˈɡreɪt/',
            collocations: ['vocational training', 'reintegrate into society']
          },
          why: {
            title: 'Practical trade skills give released individuals a realistic way to earn an honest living instead of returning to crime.',
            vi: 'Kỹ năng nghề thực tế giúp người mãn hạn tù có cách kiếm sống lương thiện thay vì quay lại con đường phạm pháp.',
            ipa: '/ˈɒnɪst ˈlɪvɪŋ/',
            collocations: ['trade skills', 'honest living']
          },
          example: {
            title: 'Community carpentry and IT repair workshops train ex-prisoners and connect them directly with local employers.',
            vi: 'Các xưởng dạy nghề mộc và sửa chữa máy tính cộng đồng đào tạo người từng phạm tội và kết nối trực tiếp họ với nhà tuyển dụng địa phương.',
            ipa: '/ˈkɑːpəntri/',
            collocations: ['repair workshops', 'local employers']
          },
          result: {
            title: 'Therefore, national reoffending rates drop and neighborhoods become safer and more cohesive over time.',
            vi: 'Do đó, tỷ lệ tái phạm tội toàn quốc giảm xuống và các khu dân cư trở nên an toàn, gắn kết hơn theo thời gian.',
            ipa: '/ˌriːəˈfendɪŋ reɪts/',
            collocations: ['reoffending rates', 'safer neighborhoods']
          }
        }
      ],
      disadvantages: [
        {
          id: 'tc-dis-1',
          title: 'over-dependence on machines causes job losses',
          vi: 'phụ thuộc quá mức vào máy móc gây mất việc làm',
          ipa: '/ˌəʊvədɪˈpendəns/',
          level: 'B2',
          collocations: ['over-dependence on machines', 'unemployment rate'],
          claim: {
            title: 'Over-dependence on machines threatens low-skilled employment and weakens basic human skills.',
            vi: 'Sự phụ thuộc quá mức vào máy móc đe dọa việc làm phổ thông và làm mai một các kỹ năng cơ bản của con người.',
            ipa: '/ləʊ skɪld/',
            collocations: ['over-dependence on machines', 'human skills']
          },
          why: {
            title: 'Automated kiosks and industrial robots perform routine assembly and checkout faster and cheaper than humans.',
            vi: 'Quầy tự phục vụ và robot công nghiệp thực hiện lắp ráp, thanh toán thường nhật nhanh và rẻ hơn con người.',
            ipa: '/ˈɔːtəmeɪtɪd ˈkiːɒsks/',
            collocations: ['industrial robots', 'routine assembly']
          },
          example: {
            title: 'Supermarkets replacing traditional cashiers with self-checkout machines reduce entry-level jobs for part-time students.',
            vi: 'Các siêu thị thay thế thu ngân truyền thống bằng máy tự thanh toán làm giảm việc làm bán thời gian cho sinh viên.',
            ipa: '/self ˈtʃekaʊt/',
            collocations: ['self-checkout machines', 'entry-level jobs']
          },
          result: {
            title: 'Consequently, displaced workers struggle with long-term unemployment unless governments fund retraining programs.',
            vi: 'Hệ quả là lao động bị thay thế gặp khó khăn với thất nghiệp dài hạn nếu chính phủ không tài trợ đào tạo lại nghề.',
            ipa: '/ˌʌnɪmˈplɔɪmənt/',
            collocations: ['long-term unemployment', 'retraining programs']
          }
        },
        {
          id: 'tc-dis-2',
          title: 'cybercrime and personal data leaks',
          vi: 'tội phạm mạng và rò rỉ dữ liệu cá nhân',
          ipa: '/ˈsaɪbəkraɪm/',
          level: 'B2',
          collocations: ['cybercrime', 'data privacy'],
          claim: {
            title: 'Widespread digital connectivity exposes citizens to sophisticated cybercrime and data privacy breaches.',
            vi: 'Kết nối số rộng khắp khiến người dân đối mặt với tội phạm mạng tinh vi và rò rỉ quyền riêng tư dữ liệu.',
            ipa: '/ˈdeɪtə ˈprɪvəsi/',
            collocations: ['cybercrime', 'data privacy']
          },
          why: {
            title: 'Hackers exploit weak passwords and phishing links to steal identity numbers and financial details.',
            vi: 'Tin tặc lợi dụng mật khẩu yếu và đường link giả mạo để đánh cắp số định danh và thông tin tài chính.',
            ipa: '/ˈfɪʃɪŋ lɪŋks/',
            collocations: ['phishing links', 'financial details']
          },
          example: {
            title: 'Elderly residents clicking fake utility-bill messages on smartphones sometimes lose life savings within minutes.',
            vi: 'Người cao tuổi bấm vào tin nhắn giả mạo hóa đơn tiền điện trên điện thoại đôi khi mất sạch tiền tiết kiệm chỉ trong vài phút.',
            ipa: '/laɪf ˈseɪvɪŋz/',
            collocations: ['fake messages', 'life savings']
          },
          result: {
            title: 'As a result, public trust in online services erodes and victims endure severe financial and emotional harm.',
            vi: 'Kết quả là niềm tin công chúng vào dịch vụ trực tuyến bị xói mòn và nạn nhân chịu tổn thất nặng nề cả vật chất lẫn tinh thần.',
            ipa: '/ˈpʌblɪk trʌst/',
            collocations: ['public trust', 'financial harm']
          }
        },
        {
          id: 'tc-dis-3',
          title: 'poverty and lack of parental guidance fuel crime',
          vi: 'nghèo đói và thiếu định hướng gia đình dẫn tới tội phạm',
          ipa: '/ˈpɒvəti/',
          level: 'B2',
          collocations: ['poverty', 'parental guidance'],
          claim: {
            title: 'Poverty and lack of parental guidance leave vulnerable youths at greater risk of committing crimes.',
            vi: 'Nghèo đói và thiếu sự quan tâm định hướng của cha mẹ khiến thanh thiếu niên dễ tổn thương có nguy cơ cao sa vào tội phạm.',
            ipa: '/pəˈrentl ˈɡaɪdns/',
            collocations: ['poverty', 'parental guidance', 'committing crimes']
          },
          why: {
            title: 'Without financial stability or positive adult mentorship, teenagers are easily lured by street gangs or online scams.',
            vi: 'Thiếu ổn định tài chính và sự dẫn dắt tích cực từ người lớn, thanh thiếu niên dễ bị băng nhóm hoặc lừa đảo mạng lôi kéo.',
            ipa: '/ˈmentɔːʃɪp/',
            collocations: ['financial stability', 'street gangs']
          },
          example: {
            title: 'School dropouts unsupervised while parents migrate for factory shifts may drift into petty theft or cyber fraud.',
            vi: 'Học sinh bỏ học thiếu người giám sát khi cha mẹ đi làm ăn xa dễ sa vào trộm cắp vặt hoặc lừa đảo trực tuyến.',
            ipa: '/ˈdrɒpaʊts/',
            collocations: ['school dropouts', 'petty theft']
          },
          result: {
            title: 'Therefore, communities suffer higher youth delinquency rates and lose productive future citizens.',
            vi: 'Do đó, cộng đồng gánh chịu tỷ lệ phạm pháp vị thành niên tăng cao và đánh mất những công dân trẻ có ích.',
            ipa: '/dɪˈlɪŋkwənsi/',
            collocations: ['youth delinquency', 'productive citizens']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-education-learning',
      name: 'Education & Lifelong Learning',
      viName: 'Giáo dục & Học tập suốt đời',
      icon: '🎓',
      category: 'vocab',
      level: 'B2',
      description: 'Online courses, critical thinking curricula, exam pressure, and unequal digital access.',
      rootId: 'edu-root',
      rootTitle: 'Education & Online Learning',
      rootVi: 'Giáo dục & Học tập trực tuyến',
      rootIpa: '/ˌedʒuˈkeɪʃn/',
      rootCollocations: ['critical thinking', 'online learning'],
      advantages: [
        {
          id: 'edu-adv-1',
          title: 'online platforms bridge the educational gap',
          vi: 'nền tảng trực tuyến thu hẹp khoảng cách giáo dục',
          ipa: '/brɪdʒ ðə ˈedʒukeɪʃənl ɡæp/',
          level: 'B2',
          collocations: ['bridge the educational gap', 'remote learners'],
          claim: {
            title: 'Digital learning platforms help bridge the educational gap between urban and rural students.',
            vi: 'Các nền tảng học tập số giúp thu hẹp khoảng cách giáo dục giữa học sinh thành thị và nông thôn.',
            ipa: '/ˈdɪdʒɪtl ˈlɜːnɪŋ/',
            collocations: ['bridge the educational gap', 'rural students']
          },
          why: {
            title: 'Recorded video lectures and open exercises let learners study expert lessons regardless of geographic location.',
            vi: 'Bài giảng ghi hình và bài tập mở giúp người học tiếp cận bài dạy chất lượng bất kể vị trí địa lý.',
            ipa: '/ˌdʒiːəˈɡræfɪk/',
            collocations: ['video lectures', 'geographic location']
          },
          example: {
            title: 'High schoolers in mountainous Lao Cai can join live IELTS and VSTEP preparation classes taught from Hanoi.',
            vi: 'Học sinh trung học ở vùng núi Lào Cai có thể tham gia lớp luyện thi IELTS và VSTEP trực tiếp do giáo viên Hà Nội giảng dạy.',
            ipa: '/ˌprepəˈreɪʃn ˈklɑːsɪz/',
            collocations: ['high schoolers', 'preparation classes']
          },
          result: {
            title: 'Consequently, talented students in remote provinces gain fairer admission chances at leading universities.',
            vi: 'Nhờ đó, học sinh giỏi ở các tỉnh xa có cơ hội trúng tuyển công bằng hơn vào các trường đại học hàng đầu.',
            ipa: '/ədˈmɪʃn ˈtʃɑːnsɪz/',
            collocations: ['remote provinces', 'leading universities']
          }
        },
        {
          id: 'edu-adv-2',
          title: 'foster critical thinking and problem solving',
          vi: 'nuôi dưỡng tư duy phản biện và giải quyết vấn đề',
          ipa: '/ˈkrɪtɪkl ˈθɪŋkɪŋ/',
          level: 'B2',
          collocations: ['critical thinking', 'modern curriculum'],
          claim: {
            title: 'Project-based curricula foster critical thinking rather than passive memorization.',
            vi: 'Chương trình học dựa trên dự án nuôi dưỡng tư duy phản biện thay vì học vẹt thụ động.',
            ipa: '/ˈprɒdʒekt beɪst/',
            collocations: ['critical thinking', 'project-based curricula']
          },
          why: {
            title: 'Analyzing case studies and debating real issues train learners to evaluate evidence independently.',
            vi: 'Phân tích tình huống thực tế và tranh biện giúp người học rèn luyện khả năng đánh giá bằng chứng độc lập.',
            ipa: '/ˈevɪdəns/',
            collocations: ['case studies', 'evaluate evidence']
          },
          example: {
            title: 'Students designing a local recycling campaign must interview shopkeepers, budget materials, and defend proposals.',
            vi: 'Học sinh thiết kế chiến dịch tái chế địa phương phải phỏng vấn chủ cửa hàng, lập ngân sách vật liệu và bảo vệ đề xuất.',
            ipa: '/ˈprəʊpəʊzlz/',
            collocations: ['recycling campaign', 'defend proposals']
          },
          result: {
            title: 'As a result, graduates enter modern careers equipped with independent judgment and persuasive communication.',
            vi: 'Kết quả là sinh viên tốt nghiệp bước vào nghề nghiệp hiện đại với khả năng phán đoán độc lập và giao tiếp thuyết phục.',
            ipa: '/pəˈsweɪsɪv/',
            collocations: ['independent judgment', 'persuasive communication']
          }
        },
        {
          id: 'edu-adv-3',
          title: 'extracurricular activities build soft skills',
          vi: 'hoạt động ngoại khóa rèn luyện kỹ năng mềm',
          ipa: '/ˌekstrəkəˈrɪkjələr ækˈtɪvətiz/',
          level: 'B1',
          collocations: ['extracurricular activities', 'soft skills'],
          claim: {
            title: 'Participating in extracurricular activities helps students develop essential soft skills and resilience.',
            vi: 'Tham gia các hoạt động ngoại khóa giúp học sinh phát triển kỹ năng mềm thiết yếu và bản lĩnh vững vàng.',
            ipa: '/ˈsɒft skɪlz/',
            collocations: ['extracurricular activities', 'soft skills']
          },
          why: {
            title: 'Student clubs and volunteering events require time management, empathy, and teamwork outside classrooms.',
            vi: 'Các câu lạc bộ sinh viên và hoạt động tình nguyện đòi hỏi quản lý thời gian, sự đồng cảm và làm việc nhóm ngoài lớp học.',
            ipa: '/ˌvɒlənˈtɪərɪŋ/',
            collocations: ['student clubs', 'time management']
          },
          example: {
            title: 'Sophomores organizing an annual university charity fair coordinate sponsors, volunteers, and public schedules.',
            vi: 'Sinh viên năm hai tổ chức hội chợ từ thiện thường niên tại trường phối hợp với nhà tài trợ, tình nguyện viên và lịch trình công khai.',
            ipa: '/ˈtʃærəti feə/',
            collocations: ['charity fair', 'coordinate sponsors']
          },
          result: {
            title: 'Therefore, participants build impressive portfolios and adapt more smoothly during job interviews.',
            vi: 'Do đó, người tham gia xây dựng được hồ sơ năng lực ấn tượng và ứng biến tự tin hơn trong phỏng vấn xin việc.',
            ipa: '/pɔːtˈfəʊliəʊz/',
            collocations: ['impressive portfolios', 'job interviews']
          }
        }
      ],
      disadvantages: [
        {
          id: 'edu-dis-1',
          title: 'digital divide creates unequal learning access',
          vi: 'khoảng cách số tạo ra bất bình đẳng tiếp cận học tập',
          ipa: '/ˈdɪdʒɪtl dɪˈvaɪd/',
          level: 'C1',
          collocations: ['digital divide', 'unequal access'],
          claim: {
            title: 'The widening digital divide prevents disadvantaged students from benefiting equally from e-learning.',
            vi: 'Khoảng cách số ngày càng rộng khiến học sinh có hoàn cảnh khó khăn không được hưởng lợi công bằng từ học trực tuyến.',
            ipa: '/ˌdɪsədˈvɑːntɪdʒd/',
            collocations: ['digital divide', 'disadvantaged students']
          },
          why: {
            title: 'Reliable high-speed broadband and personal laptops remain unaffordable for many rural households.',
            vi: 'Đường truyền internet tốc độ cao ổn định và máy tính xách tay cá nhân vẫn ngoài tầm với của nhiều hộ gia đình nông thôn.',
            ipa: '/ˈbrɔːdbænd/',
            collocations: ['high-speed broadband', 'personal laptops']
          },
          example: {
            title: 'Three siblings sharing one cracked smartphone on weak mobile data often drop out of live video tutorials.',
            vi: 'Ba anh chị em dùng chung một chiếc điện thoại màn hình nứt trên mạng dữ liệu yếu thường xuyên bị rớt khỏi buổi học video.',
            ipa: '/ˈməʊbaɪl ˈdeɪtə/',
            collocations: ['mobile data', 'video tutorials']
          },
          result: {
            title: 'Consequently, achievement gaps widen further between affluent urban youths and low-income learners.',
            vi: 'Hệ quả là khoảng cách thành tích càng nới rộng giữa thanh thiếu niên thành thị khá giả và người học thu nhập thấp.',
            ipa: '/əˈtʃiːvmənt ɡæps/',
            collocations: ['achievement gaps', 'low-income learners']
          }
        },
        {
          id: 'edu-dis-2',
          title: 'rising tuition fees burden families',
          vi: 'học phí tăng cao tạo gánh nặng cho gia đình',
          ipa: '/tjuˈɪʃn fiːz/',
          level: 'B2',
          collocations: ['tuition fees', 'student debt'],
          claim: {
            title: 'Rising university tuition fees create heavy financial burdens and exclude lower-income applicants.',
            vi: 'Học phí đại học tăng cao tạo ra gánh nặng tài chính lớn và hạn chế cơ hội của thí sinh thu nhập thấp.',
            ipa: '/faɪˈnænʃl ˈbɜːdnz/',
            collocations: ['tuition fees', 'financial burdens']
          },
          why: {
            title: 'Reduced public education subsidies push colleges to charge higher annual fees for facilities and salaries.',
            vi: 'Việc giảm trợ cấp công buộc các trường đại học thu mức học phí hằng năm cao hơn cho cơ sở vật chất và giảng viên.',
            ipa: '/ˈænjuəl fiːz/',
            collocations: ['education subsidies', 'annual fees']
          },
          example: {
            title: 'Students without scholarships may work thirty hours a week at cafes just to pay semester tuition.',
            vi: 'Sinh viên không có học bổng có thể phải làm thêm ba mươi giờ mỗi tuần tại quán cà phê chỉ để đóng học phí học kỳ.',
            ipa: '/ˈskɒləʃɪps/',
            collocations: ['without scholarships', 'semester tuition']
          },
          result: {
            title: 'As a result, exhausted working students score lower grades or abandon higher education prematurely.',
            vi: 'Kết quả là sinh viên đi làm quá sức đạt điểm số thấp hơn hoặc phải bỏ dở bậc học đại học giữa chừng.',
            ipa: '/ˈhaɪər ˌedʒuˈkeɪʃn/',
            collocations: ['lower grades', 'higher education']
          }
        },
        {
          id: 'edu-dis-3',
          title: 'exam-oriented teaching triggers academic burnout',
          vi: 'dạy học nặng thi cử gây kiệt sức học đường',
          ipa: '/ɪɡˈzæm ˈɔːrientɪd/',
          level: 'B2',
          collocations: ['exam-oriented', 'academic pressure'],
          claim: {
            title: 'Overly exam-oriented schooling puts intense psychological pressure on teenagers.',
            vi: 'Nền giáo dục quá đặt nặng thi cử gây ra áp lực tâm lý nặng nề cho thanh thiếu niên.',
            ipa: '/ˌsaɪkəˈlɒdʒɪkl ˈpreʃə/',
            collocations: ['exam-oriented', 'psychological pressure']
          },
          why: {
            title: 'Ranking students solely by test scores forces pupils into late-night cram schools and rote drills.',
            vi: 'Việc xếp hạng học sinh chỉ qua điểm thi buộc học trò phải đi học thêm đến khuya và làm bài tập máy móc.',
            ipa: '/rəʊt drɪlz/',
            collocations: ['test scores', 'cram schools']
          },
          example: {
            title: 'Twelfth-grade students attending extra tutoring every evening rarely have time for sports or family meals.',
            vi: 'Học sinh lớp 12 đi học thêm mỗi tối hầu như không còn thời gian chơi thể thao hoặc ăn cơm cùng gia đình.',
            ipa: '/ˈekstrə ˈtjuːtərɪŋ/',
            collocations: ['extra tutoring', 'family meals']
          },
          result: {
            title: 'Therefore, genuine curiosity fades and teen anxiety disorders become increasingly common.',
            vi: 'Do đó, niềm say mê khám phá thực sự phai nhạt và rối loạn lo âu ở tuổi teen ngày càng phổ biến.',
            ipa: '/æŋˈzaɪəti dɪsˈɔːdəz/',
            collocations: ['genuine curiosity', 'anxiety disorders']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'topic-sustainable-tourism',
      name: 'Sustainable Tourism & Culture',
      viName: 'Du lịch bền vững & Văn hóa',
      icon: '✈️',
      category: 'vocab',
      level: 'B2',
      description: 'Ecotourism, cultural heritage preservation, local jobs, and over-commercialisation risks.',
      rootId: 'tour-root',
      rootTitle: 'Sustainable Tourism & Culture',
      rootVi: 'Du lịch bền vững & Văn hóa',
      rootIpa: '/səˈsteɪnəbl ˈtʊərɪzəm/',
      rootCollocations: ['sustainable tourism', 'cultural heritage'],
      advantages: [
        {
          id: 'tour-adv-1',
          title: 'boost the local economy and create jobs',
          vi: 'thúc đẩy kinh tế địa phương và tạo việc làm',
          ipa: '/buːst ðə ˈləʊkl iˈkɒnəmi/',
          level: 'B2',
          collocations: ['boost the local economy', 'create jobs'],
          claim: {
            title: 'Developing responsible tourism boosts the local economy and generates stable community jobs.',
            vi: 'Phát triển du lịch có trách nhiệm thúc đẩy kinh tế địa phương và tạo ra việc làm ổn định cho cộng đồng.',
            ipa: '/rɪˈspɒnsəbl ˈtʊərɪzəm/',
            collocations: ['boost the local economy', 'community jobs']
          },
          why: {
            title: 'Visitors spend money on family homestays, traditional handicrafts, local cuisine, and guided excursions.',
            vi: 'Du khách chi tiêu cho nhà dân bản địa, đồ thủ công truyền thống, ẩm thực địa phương và các chuyến tham quan có hướng dẫn.',
            ipa: '/ˈləʊkl kwɪˈziːn/',
            collocations: ['local cuisine', 'traditional handicrafts']
          },
          example: {
            title: 'Homestay owners and ethnic guides in Sapa earn steady year-round income hosting eco-trekking travelers.',
            vi: 'Các chủ homestay và hướng dẫn viên người dân tộc tại Sa Pa có thu nhập ổn định quanh năm nhờ đón du khách đi bộ sinh thái.',
            ipa: '/ˈhəʊmsteɪ ˈəʊnəz/',
            collocations: ['homestay owners', 'year-round income']
          },
          result: {
            title: 'Consequently, rural residents avoid migrating to overcrowded industrial cities to support their families.',
            vi: 'Nhờ đó, người dân nông thôn không cần di cư lên các thành phố công nghiệp quá tải để mưu sinh nuôi gia đình.',
            ipa: '/ɪnˈdʌstriəl ˈsɪtiz/',
            collocations: ['rural residents', 'industrial cities']
          }
        },
        {
          id: 'tour-adv-2',
          title: 'fund preservation of cultural heritage',
          vi: 'tạo kinh phí bảo tồn di sản văn hóa',
          ipa: '/ˈkʌltʃərəl ˈherɪtɪdʒ/',
          level: 'B2',
          collocations: ['cultural heritage', 'preserve heritage sites'],
          claim: {
            title: 'Ticket revenues from ecotourism help preserve cultural heritage and historic monuments.',
            vi: 'Doanh thu bán vé từ du lịch sinh thái giúp bảo tồn di sản văn hóa và các di tích lịch sử.',
            ipa: '/hɪˈstɒrɪk ˈmɒnjumənts/',
            collocations: ['cultural heritage', 'historic monuments']
          },
          why: {
            title: 'Entry fees provide municipalities with dedicated funds to restore ancient temples and traditional festivals.',
            vi: 'Phí tham quan mang lại nguồn quỹ chuyên biệt để chính quyền địa phương trùng tu đền cổ và duy trì lễ hội truyền thống.',
            ipa: '/ˈentri fiːz/',
            collocations: ['entry fees', 'restore ancient temples']
          },
          example: {
            title: 'Hoi An Ancient Town invests heritage ticket sales into repairing wooden shophouses and lantern crafts.',
            vi: 'Phố cổ Hội An đầu tư tiền bán vé tham quan di sản vào việc sửa chữa nhà cổ bằng gỗ và nghề làm đèn lồng.',
            ipa: '/ˈeɪnʃənt taʊn/',
            collocations: ['heritage ticket', 'wooden shophouses']
          },
          result: {
            title: 'As a result, younger generations take pride in preserving ancestral traditions rather than abandoning them.',
            vi: 'Kết quả là thế hệ trẻ tự hào gìn giữ các truyền thống cha ông thay vì để chúng mai một.',
            ipa: '/ænˈsestrəl trəˈdɪʃnz/',
            collocations: ['younger generations', 'ancestral traditions']
          }
        },
        {
          id: 'tour-adv-3',
          title: 'promote cross-cultural understanding',
          vi: 'thúc đẩy sự thấu hiểu đa văn hóa',
          ipa: '/krɒs ˈkʌltʃərəl/',
          level: 'B2',
          collocations: ['cross-cultural understanding', 'breathtaking scenery'],
          claim: {
            title: 'International travel promotes cross-cultural understanding and breaks down stereotypes.',
            vi: 'Du lịch quốc tế thúc đẩy sự thấu hiểu đa văn hóa và xóa bỏ các định kiến.',
            ipa: '/ˈsteriətaɪps/',
            collocations: ['cross-cultural understanding', 'break down stereotypes']
          },
          why: {
            title: 'Sharing meals and conversations with hosts reveals shared human values beneath surface differences.',
            vi: 'Cùng dùng bữa và trò chuyện với người bản địa giúp nhận ra những giá trị nhân văn chung đằng sau khác biệt bề ngoài.',
            ipa: '/ˈhjuːmən ˈvæljuːz/',
            collocations: ['shared values', 'surface differences']
          },
          example: {
            title: 'Travelers learning how to wrap banh chung with a Hue host family gain genuine appreciation for Vietnamese hospitality.',
            vi: 'Du khách học gói bánh chưng cùng một gia đình chủ nhà ở Huế cảm nhận sâu sắc lòng hiếu khách của người Việt.',
            ipa: '/ˌhɒspɪˈtæləti/',
            collocations: ['host family', 'genuine appreciation']
          },
          result: {
            title: 'Therefore, both visitors and locals develop lasting mutual respect across national borders.',
            vi: 'Do đó, cả du khách lẫn người dân địa phương đều nuôi dưỡng sự tôn trọng lẫn nhau lâu dài vượt qua biên giới quốc gia.',
            ipa: '/ˈmjuːtʃuəl rɪˈspekt/',
            collocations: ['mutual respect', 'national borders']
          }
        }
      ],
      disadvantages: [
        {
          id: 'tour-dis-1',
          title: 'over-commercialisation erodes local authenticity',
          vi: 'thương mại hóa quá mức làm mất tính nguyên bản',
          ipa: '/ˌəʊvəkəˌmɜːʃəlaɪˈzeɪʃn/',
          level: 'C1',
          collocations: ['over-commercialisation', 'cultural authenticity'],
          claim: {
            title: 'Unchecked mass tourism risks the over-commercialisation of indigenous culture and erodes authenticity.',
            vi: 'Du lịch đại chúng thiếu kiểm soát dễ dẫn đến thương mại hóa quá mức văn hóa bản địa và làm xói mòn tính nguyên bản.',
            ipa: '/ɔːθenˈtɪsəti/',
            collocations: ['over-commercialisation', 'erodes authenticity']
          },
          why: {
            title: 'Businesses often alter sacred rituals and local streets into staged shows purely to maximize souvenir profits.',
            vi: 'Doanh nghiệp thường biến đổi các nghi lễ thiêng liêng và phố cổ thành màn trình diễn sắp đặt chỉ để tối đa hóa lợi nhuận quà lưu niệm.',
            ipa: '/ˌsuːvəˈnɪəz/',
            collocations: ['sacred rituals', 'souvenir profits']
          },
          example: {
            title: 'Historic market alleys lined only with identical mass-produced plastic trinkets push away traditional tailors and bakers.',
            vi: 'Những con hẻm chợ cổ chỉ toàn bày đồ lưu niệm nhựa sản xuất hàng loạt giống hệt nhau khiến thợ may và thợ bánh truyền thống rời đi.',
            ipa: '/ˈmæs prəˈdjuːst/',
            collocations: ['mass-produced', 'historic alleys']
          },
          result: {
            title: 'Consequently, destinations lose their unique charm and eventually become less attractive even to tourists.',
            vi: 'Hệ quả là điểm đến đánh mất nét quyến rũ riêng biệt và dần trở nên kém hấp dẫn ngay cả với du khách.',
            ipa: '/juːˈniːk tʃɑːm/',
            collocations: ['unique charm', 'less attractive']
          }
        },
        {
          id: 'tour-dis-2',
          title: 'environmental strain from tourist overcrowding',
          vi: 'áp lực môi trường do quá tải khách du lịch',
          ipa: '/ˌtuərɪst ˌəʊvəˈkraʊdɪŋ/',
          level: 'B2',
          collocations: ['environmental strain', 'coral reefs'],
          claim: {
            title: 'Seasonal overcrowding puts fragile natural habitats under severe environmental strain.',
            vi: 'Tình trạng quá tải khách theo mùa đặt các môi trường sống tự nhiên mong manh dưới áp lực môi trường nghiêm trọng.',
            ipa: '/ˈfrædʒaɪl ˈhæbɪtæts/',
            collocations: ['environmental strain', 'fragile habitats']
          },
          why: {
            title: 'Cruise boats, hotel wastewater, and plastic litter exceed what small islands and mountain trails can absorb.',
            vi: 'Tàu du lịch, nước thải khách sạn và rác nhựa vượt quá khả năng tiếp nhận của các đảo nhỏ và đường mòn núi.',
            ipa: '/ˈweɪstwɔːtə/',
            collocations: ['hotel wastewater', 'plastic litter']
          },
          example: {
            title: 'Thousands of daily snorkelers kicking fragile coral reefs in Nha Trang Bay bleach marine ecosystems rapidly.',
            vi: 'Hàng nghìn người lặn ngắm san hô mỗi ngày giẫm chạm lên rạn san hô mong manh ở vịnh Nha Trang làm tẩy trắng hệ sinh thái biển nhanh chóng.',
            ipa: '/ˈkɒrəl riːfs/',
            collocations: ['coral reefs', 'marine ecosystems']
          },
          result: {
            title: 'As a result, pristine beaches degrade and local fishermen suffer declining coastal fish stocks.',
            vi: 'Kết quả là bãi biển hoang sơ bị suy thoái và ngư dân địa phương gánh chịu sự suy giảm nguồn lợi thủy sản ven bờ.',
            ipa: '/ˈprɪstiːn ˈbiːtʃɪz/',
            collocations: ['pristine beaches', 'fish stocks']
          }
        },
        {
          id: 'tour-dis-3',
          title: 'inflated local housing and food prices',
          vi: 'đẩy giá nhà ở và thực phẩm địa phương tăng cao',
          ipa: '/ɪnˈfleɪtɪd ˈpraɪsɪz/',
          level: 'B2',
          collocations: ['inflated prices', 'local residents'],
          claim: {
            title: 'Booming short-term holiday rentals inflate living costs for permanent local residents.',
            vi: 'Sự bùng nổ dịch vụ cho thuê nghỉ dưỡng ngắn hạn đẩy chi phí sinh hoạt tăng cao đối với cư dân bản địa.',
            ipa: '/ˈhɒlədeɪ ˈrentlz/',
            collocations: ['holiday rentals', 'living costs']
          },
          why: {
            title: 'Landlords convert affordable family apartments into tourist rooms priced for wealthier foreign visitors.',
            vi: 'Chủ nhà chuyển đổi căn hộ gia đình giá phải chăng thành phòng du lịch định giá theo mức chi tiêu của khách nước ngoài.',
            ipa: '/ˈlændlɔːdz/',
            collocations: ['family apartments', 'foreign visitors']
          },
          example: {
            title: 'Teachers and nurses working in Da Lat resort quarters struggle to afford rising neighborhood rents and groceries.',
            vi: 'Giáo viên và y tá làm việc tại các khu du lịch Đà Lạt chật vật chi trả tiền thuê nhà và thực phẩm tăng giá.',
            ipa: '/rɪˈzɔːt ˈkwɔːtəz/',
            collocations: ['neighborhood rents', 'resort quarters']
          },
          result: {
            title: 'Therefore, essential workers are priced out of town centers, creating resentment toward unchecked tourism growth.',
            vi: 'Do đó, người lao động thiết yếu bị đẩy ra khỏi trung tâm thị trấn, gây tâm lý bất bình trước tăng trưởng du lịch thiếu kiểm soát.',
            ipa: '/rɪˈzentmənt/',
            collocations: ['essential workers', 'priced out']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'vstep-speaking-map',
      name: 'VSTEP Speaking Strategy (Parts 1–3)',
      viName: 'Chiến lược Nói VSTEP (Phần 1–3)',
      icon: '🎙️',
      category: 'strategy',
      level: 'B2',
      description: 'Exam strategies for Social Interaction, Solution Discussion, and Topic Development using Claim-Why-Example-Result.',
      rootId: 'speak',
      rootTitle: 'SPEAKING · Parts 1–3',
      rootVi: 'Chiến lược Nói VSTEP',
      rootIpa: '/ˈspiːkɪŋ ˈstrætədʒi/',
      rootCollocations: ['topic development', 'solution discussion'],
      advantages: [
        {
          id: 'sp-adv-1',
          title: 'Claim-Why-Example-Result builds B2 fluency',
          vi: 'khung Luận điểm-Lý do-Ví dụ-Hệ quả tạo độ trôi chảy B2',
          ipa: '/ˈfluːənsi/',
          level: 'B2',
          collocations: ['logical structure', 'fluency and coherence'],
          claim: {
            title: 'Using the Claim-Why-Example-Result structure improves fluency and coherence in Speaking Part 3.',
            vi: 'Áp dụng khung Luận điểm-Lý do-Ví dụ-Hệ quả giúp nâng cao độ trôi chảy và mạch lạc ở Phần 3 kỹ năng Nói.',
            ipa: '/kəʊˈhɪərəns/',
            collocations: ['fluency and coherence', 'Speaking Part 3']
          },
          why: {
            title: 'A predictable four-step roadmap prevents candidates from freezing mid-sentence or repeating one basic idea.',
            vi: 'Lộ trình bốn bước rõ ràng giúp thí sinh không bị đứng hình giữa câu hoặc lặp đi lặp lại một ý đơn giản.',
            ipa: '/ˈrəʊdmæp/',
            collocations: ['four-step roadmap', 'mid-sentence']
          },
          example: {
            title: 'On the topic of online shopping, a candidate states convenience, explains 24/7 access, cites grocery apps, and notes time saved.',
            vi: 'Với chủ đề mua sắm trực tuyến, thí sinh nêu tính tiện lợi, giải thích truy cập 24/7, dẫn chứng ứng dụng đi chợ và nêu kết quả tiết kiệm thời gian.',
            ipa: '/ˈkændɪdət/',
            collocations: ['online shopping', 'time saved']
          },
          result: {
            title: 'Consequently, examiners hear well-developed reasoning and award higher scores for Discourse Management.',
            vi: 'Nhờ đó, giám khảo nghe được lập luận phát triển đầy đủ và chấm điểm cao hơn cho tiêu chí Tổ chức diễn ngôn.',
            ipa: '/ˈdɪskɔːs ˈmænɪdʒmənt/',
            collocations: ['well-developed reasoning', 'higher scores']
          }
        },
        {
          id: 'sp-adv-2',
          title: 'criteria comparison defends Part 2 choices',
          vi: 'so sánh tiêu chí giúp bảo vệ lựa chọn Phần 2',
          ipa: '/kraɪˈtɪəriə/',
          level: 'B2',
          collocations: ['solution discussion', 'weigh trade-offs'],
          claim: {
            title: 'Comparing all three options against clear criteria strengthens Part 2 Solution Discussion answers.',
            vi: 'So sánh cả ba lựa chọn theo tiêu chí rõ ràng giúp bài nói Thảo luận giải pháp Phần 2 thuyết phục hơn.',
            ipa: '/səˈluːʃn dɪˈskʌʃn/',
            collocations: ['clear criteria', 'Solution Discussion']
          },
          why: {
            title: 'Evaluating cost, convenience, and suitability proves analytical thinking rather than picking an option randomly.',
            vi: 'Đánh giá chi phí, sự tiện lợi và tính phù hợp chứng tỏ tư duy phân tích thay vì chọn ngẫu nhiên một phương án.',
            ipa: '/ˌænəˈlɪtɪkl ˈθɪŋkɪŋ/',
            collocations: ['analytical thinking', 'cost and convenience']
          },
          example: {
            title: 'When choosing a weekend trip for elderly parents, a speaker rejects mountain climbing due to safety and picks a resort.',
            vi: 'Khi chọn chuyến đi cuối tuần cho cha mẹ lớn tuổi, thí sinh loại phương án leo núi vì lý do an toàn và chọn khu nghỉ dưỡng.',
            ipa: '/ˈseɪfti/',
            collocations: ['weekend trip', 'rejects an option']
          },
          result: {
            title: 'As a result, the recommendation sounds persuasive, balanced, and tailored to the prompt situation.',
            vi: 'Kết quả là lời đề xuất nghe thuyết phục, cân bằng và bám sát hoàn toàn tình huống đề bài.',
            ipa: '/ˌrekəmenˈdeɪʃn/',
            collocations: ['persuasive', 'prompt situation']
          }
        },
        {
          id: 'sp-adv-3',
          title: 'personal details enrich Part 1 interaction',
          vi: 'chi tiết cá nhân làm phong phú Phần 1 giao tiếp',
          ipa: '/ˈpɜːsnl ˈdiːteɪlz/',
          level: 'B1',
          collocations: ['direct answer', 'personal detail'],
          claim: {
            title: 'Adding one specific personal detail makes Part 1 Social Interaction sound natural and engaging.',
            vi: 'Thêm một chi tiết cá nhân cụ thể giúp phần Giao tiếp xã hội Phần 1 tự nhiên và lôi cuốn hơn.',
            ipa: '/ɪnˈɡeɪdʒɪŋ/',
            collocations: ['personal detail', 'Social Interaction']
          },
          why: {
            title: 'Concrete names, times, and habits show genuine spontaneous English rather than robotic textbook lines.',
            vi: 'Tên gọi, thời gian và thói quen cụ thể thể hiện tiếng Anh giao tiếp tự nhiên thay vì câu văn sách giáo khoa rập khuôn.',
            ipa: '/spɒnˈteɪniəs/',
            collocations: ['spontaneous English', 'concrete times']
          },
          example: {
            title: 'Instead of saying "I like music", a speaker explains listening to acoustic Vietnamese ballads while jogging at 6 a.m.',
            vi: 'Thay vì nói "Tôi thích âm nhạc", thí sinh giải thích mình nghe nhạc acoustic Việt Nam khi chạy bộ lúc 6 giờ sáng.',
            ipa: '/ˈbælədz/',
            collocations: ['acoustic ballads', 'jogging at 6 a.m.']
          },
          result: {
            title: 'Therefore, the opening minutes create a confident first impression and smooth transition into harder parts.',
            vi: 'Do đó, những phút mở đầu tạo ấn tượng tự tin và bước chuyển mượt mà sang các phần thi khó hơn.',
            ipa: '/ˈkɒnfɪdənt ɪmˈpreʃn/',
            collocations: ['first impression', 'smooth transition']
          }
        }
      ],
      disadvantages: [
        {
          id: 'sp-dis-1',
          title: 'memorized scripts sound unnatural to examiners',
          vi: 'học thuộc bài mẫu nghe thiếu tự nhiên với giám khảo',
          ipa: '/ˈmeməraɪzd skrɪpts/',
          level: 'B2',
          collocations: ['memorized scripts', 'unnatural delivery'],
          claim: {
            title: 'Relying on memorized template speeches damages pronunciation naturalness and topic relevance.',
            vi: 'Phụ thuộc vào bài văn mẫu học thuộc làm mất đi sự tự nhiên trong phát âm và tính sát đề.',
            ipa: '/ˈreləvəns/',
            collocations: ['memorized scripts', 'topic relevance']
          },
          why: {
            title: 'Recited paragraphs often miss specific prompt keywords and force flat, rushed intonation.',
            vi: 'Đoạn văn đọc thuộc lòng thường bỏ sót từ khóa đề bài và khiến ngữ điệu trở nên đều đều, vội vã.',
            ipa: '/ˌɪntəˈneɪʃn/',
            collocations: ['prompt keywords', 'flat intonation']
          },
          example: {
            title: 'A candidate asked about favorite childhood games who recites a generic smartphone essay goes completely off-topic.',
            vi: 'Thí sinh được hỏi về trò chơi tuổi thơ yêu thích nhưng lại đọc thuộc bài văn mẫu về điện thoại thông minh sẽ bị lạc đề hoàn toàn.',
            ipa: '/ɒf ˈtɒpɪk/',
            collocations: ['childhood games', 'off-topic']
          },
          result: {
            title: 'Consequently, examiners downgrade Task Fulfillment and fail to trust the speaker’s real proficiency.',
            vi: 'Hệ quả là giám khảo trừ điểm Mức độ hoàn thành yêu cầu và không đánh giá cao năng lực thực tế của thí sinh.',
            ipa: '/prəˈfɪʃnsi/',
            collocations: ['Task Fulfillment', 'real proficiency']
          }
        },
        {
          id: 'sp-dis-2',
          title: 'repeating vague ideas wastes speaking time',
          vi: 'lặp lại ý chung chung gây lãng phí thời gian nói',
          ipa: '/veɪɡ aɪˈdɪəz/',
          level: 'B2',
          collocations: ['vague ideas', 'wasted time'],
          claim: {
            title: 'Giving vague unsupported statements leaves answers too short and repetitive under test timing.',
            vi: 'Đưa ra các nhận định chung chung thiếu dẫn chứng khiến câu trả lời quá ngắn và lặp ý trong giờ thi.',
            ipa: '/rɪˈpetətɪv/',
            collocations: ['vague statements', 'test timing']
          },
          why: {
            title: 'Without concrete examples or clear consequences, speakers run out of content after twenty seconds.',
            vi: 'Không có ví dụ cụ thể hay hệ quả rõ ràng, người nói sẽ cạn ý chỉ sau hai mươi giây.',
            ipa: '/ˈkɒnkriːt ɪɡˈzɑːmplz/',
            collocations: ['concrete examples', 'clear consequences']
          },
          example: {
            title: 'Saying "Technology is good because it helps life and makes everything good" offers zero specific vocabulary.',
            vi: 'Nói "Công nghệ tốt vì giúp ích cuộc sống và làm mọi thứ tốt đẹp" hoàn toàn không có từ vựng chuyên biệt nào.',
            ipa: '/spəˈsɪfɪk vəˈkæbjələri/',
            collocations: ['specific vocabulary', 'unsupported claim']
          },
          result: {
            title: 'As a result, candidates struggle to fill the three-minute Part 3 slot and remain stuck below B2.',
            vi: 'Kết quả là thí sinh chật vật lấp đầy khung ba phút Phần 3 và bị kẹt dưới trình độ B2.',
            ipa: '/bɪˈləʊ biː tuː/',
            collocations: ['three-minute slot', 'stuck below B2']
          }
        },
        {
          id: 'sp-dis-3',
          title: 'ignoring preparation notes causes disorganization',
          vi: 'bỏ qua ghi chú chuẩn bị khiến bài nói lộn xộn',
          ipa: '/ˌdɪsɔːɡənaɪˈzeɪʃn/',
          level: 'B2',
          collocations: ['preparation time', 'structured notes'],
          claim: {
            title: 'Skipping quick keyword notes during the one-minute preparation window leads to disorganized arguments.',
            vi: 'Bỏ qua bước ghi chú từ khóa trong một phút chuẩn bị dẫn đến lập luận thiếu trật tự.',
            ipa: '/ˈkiːwɜːd nəʊts/',
            collocations: ['keyword notes', 'disorganized arguments']
          },
          why: {
            title: 'Improvising complex points from scratch increases hesitation pauses and tangled grammar clauses.',
            vi: 'Ứng biến các ý phức tạp từ đầu làm tăng khoảng ngập ngừng và các mệnh đề ngữ pháp rối rắm.',
            ipa: '/ˌhezɪˈteɪʃn ˈpɔːzɪz/',
            collocations: ['hesitation pauses', 'grammar clauses']
          },
          example: {
            title: 'Speakers who spend the entire prep minute reading the card silently often jump randomly between unrelated examples.',
            vi: 'Người thi dành trọn một phút chuẩn bị chỉ để đọc thầm đề bài thường nhảy cóc ngẫu nhiên giữa các ví dụ không liên quan.',
            ipa: '/ˈrændəmli/',
            collocations: ['prep minute', 'unrelated examples']
          },
          result: {
            title: 'Therefore, listeners lose track of the main stance and fluency drops under unnecessary stress.',
            vi: 'Do đó, người nghe mất dấu quan điểm chính và độ trôi chảy giảm sút vì căng thẳng không đáng có.',
            ipa: '/meɪn stɑːns/',
            collocations: ['main stance', 'unnecessary stress']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'vstep-writing-map',
      name: 'VSTEP Writing Strategy (Tasks 1–2)',
      viName: 'Chiến lược Viết VSTEP (Bài 1–2)',
      icon: '✍️',
      category: 'strategy',
      level: 'B2',
      description: 'Tone matching for Task 1 emails/letters and PEEL/Claim-Why-Example-Result paragraph mastery for Task 2 essays.',
      rootId: 'write',
      rootTitle: 'WRITING · Tasks 1–2',
      rootVi: 'Chiến lược Viết VSTEP',
      rootIpa: '/ˈraɪtɪŋ ˈstrætədʒi/',
      rootCollocations: ['Task 1 tone', 'PEEL paragraph'],
      advantages: [
        {
          id: 'wr-adv-1',
          title: 'PEEL paragraphs ensure coherent Task 2 essays',
          vi: 'đoạn văn PEEL giúp bài luận Bài 2 mạch lạc',
          ipa: '/ˈpærəɡrɑːf/',
          level: 'B2',
          collocations: ['PEEL structure', 'topic sentence'],
          claim: {
            title: 'Organizing body paragraphs with PEEL ensures crystal-clear progression in Task 2 essays.',
            vi: 'Sắp xếp đoạn thân bài theo khung PEEL đảm bảo mạch lập luận rõ ràng trong bài luận Task 2.',
            ipa: '/prəˈɡreʃn/',
            collocations: ['body paragraphs', 'clear progression']
          },
          why: {
            title: 'Dedicated steps for Point, Explain, Example, and Link keep every paragraph focused on one central argument.',
            vi: 'Các bước Luận điểm, Giải thích, Ví dụ và Liên kết giữ cho mỗi đoạn văn tập trung vào một ý chính duy nhất.',
            ipa: '/ˈsentrəl ˈɑːɡjumənt/',
            collocations: ['central argument', 'focused paragraph']
          },
          example: {
            title: 'An essay on remote work opens with cost savings, explains office rent reduction, cites tech startups, and links to profit.',
            vi: 'Một bài luận về làm việc từ xa mở đầu bằng tiết kiệm chi phí, giải thích giảm tiền thuê văn phòng, dẫn chứng công ty công nghệ và kết nối lợi nhuận.',
            ipa: '/rɪˈməʊt wɜːk/',
            collocations: ['remote work', 'cost savings']
          },
          result: {
            title: 'Consequently, essays meet the 250-word target effortlessly and score high in Cohesion and Coherence.',
            vi: 'Nhờ đó, bài luận đạt mốc 250 từ dễ dàng và đạt điểm cao ở tiêu chí Mạch lạc và Liên kết.',
            ipa: '/kəʊˈhiːʒn/',
            collocations: ['250-word target', 'Cohesion and Coherence']
          }
        },
        {
          id: 'wr-adv-2',
          title: 'register matching elevates Task 1 letters',
          vi: 'chọn đúng văn phong nâng điểm thư Bài 1',
          ipa: '/ˈredʒɪstə ˈmætʃɪŋ/',
          level: 'B2',
          collocations: ['formal tone', 'semi-formal register'],
          claim: {
            title: 'Matching greetings, contractions, and sign-offs to the target reader earns strong Task 1 marks.',
            vi: 'Điều chỉnh lời chào, từ viết tắt và lời kết phù hợp với người nhận giúp đạt điểm cao ở Task 1.',
            ipa: '/ˈtɑːɡɪt ˈriːdə/',
            collocations: ['target reader', 'sign-offs']
          },
          why: {
            title: 'Formal complaints and friendly invitations demand distinct lexical politeness and grammatical distance.',
            vi: 'Thư phàn nàn trang trọng và thư mời bạn bè đòi hỏi mức độ lịch sự từ vựng và cấu trúc ngữ pháp khác nhau.',
            ipa: '/pəˈlaɪtnəs/',
            collocations: ['formal complaints', 'friendly invitations']
          },
          example: {
            title: 'Writing "Dear Sir or Madam" and "Yours faithfully" to an unknown course coordinator fits formal exam conventions.',
            vi: 'Viết "Dear Sir or Madam" và "Yours faithfully" gửi điều phối viên khóa học chưa biết tên đúng chuẩn quy ước trang trọng.',
            ipa: '/ˈfɔːml kənˈvenʃnz/',
            collocations: ['Yours faithfully', 'exam conventions']
          },
          result: {
            title: 'As a result, candidates avoid register penalties and address every bullet point politely and clearly.',
            vi: 'Kết quả là thí sinh tránh bị trừ điểm văn phong và giải quyết mọi gạch đầu dòng lịch sự, rõ ràng.',
            ipa: '/ˈpenltiz/',
            collocations: ['bullet point', 'register penalties']
          }
        },
        {
          id: 'wr-adv-3',
          title: 'cohesive linkers connect complex ideas smoothly',
          vi: 'từ nối mạch lạc gắn kết các ý phức tạp',
          ipa: '/kəʊˈhiːsɪv ˈlɪŋkəz/',
          level: 'B2',
          collocations: ['cohesive linkers', 'concession clauses'],
          claim: {
            title: 'Using accurate cohesive linkers and concession clauses improves essay flow without mechanical listing.',
            vi: 'Sử dụng chính xác từ nối mạch lạc và mệnh đề nhượng bộ giúp bài viết trôi chảy mà không bị liệt kê máy móc.',
            ipa: '/kənˈseʃn klɔːzɪz/',
            collocations: ['cohesive linkers', 'concession clauses']
          },
          why: {
            title: 'Signal phrases like "Admittedly" and "Consequently" explicitly show logical contrast or cause-and-effect.',
            vi: 'Các cụm từ dẫn như "Admittedly" hay "Consequently" chỉ rõ mối quan hệ tương phản hoặc nhân quả.',
            ipa: '/kɔːz ænd ɪˈfekt/',
            collocations: ['logical contrast', 'cause-and-effect']
          },
          example: {
            title: 'Writing "Admittedly, solar panels are costly initially; however, long-term savings outweigh expenses" demonstrates balanced nuance.',
            vi: 'Viết "Thừa nhận rằng pin mặt trời đắt lúc đầu; tuy nhiên khoản tiết kiệm dài hạn vượt trội chi phí" thể hiện sự lập luận cân bằng tinh tế.',
            ipa: '/ˈnjuːɑːns/',
            collocations: ['balanced nuance', 'outweigh expenses']
          },
          result: {
            title: 'Therefore, examiners recognize B2–C1 grammatical control and award higher Lexical and Grammar bands.',
            vi: 'Do đó, giám khảo ghi nhận khả năng làm chủ ngữ pháp B2–C1 và chấm band điểm cao hơn cho Từ vựng và Ngữ pháp.',
            ipa: '/ˈleksɪkl/',
            collocations: ['grammatical control', 'higher bands']
          }
        }
      ],
      disadvantages: [
        {
          id: 'wr-dis-1',
          title: 'mixing formal and informal tones loses points',
          vi: 'trộn lẫn văn phong trang trọng và thân mật gây mất điểm',
          ipa: '/mɪkst ˈredʒɪstə/',
          level: 'B2',
          collocations: ['mixed tone', 'casual contractions'],
          claim: {
            title: 'Mixing slang or casual contractions inside formal Task 1 letters causes avoidable score deductions.',
            vi: 'Trộn lẫn tiếng lóng hoặc viết tắt thân mật vào thư Task 1 trang trọng gây mất điểm đáng tiếc.',
            ipa: '/dɪˈdʌkʃnz/',
            collocations: ['casual contractions', 'score deductions']
          },
          why: {
            title: 'Inconsistent tone signals weak awareness of audience and professional writing conventions.',
            vi: 'Văn phong thiếu nhất quán cho thấy nhận thức yếu về đối tượng đọc và quy chuẩn viết chuyên nghiệp.',
            ipa: '/ˌɪnkənˈsɪstənt təʊn/',
            collocations: ['inconsistent tone', 'writing conventions']
          },
          example: {
            title: 'Ending a letter addressed to a hotel manager with "Gotta go, cheers!" instead of "Yours sincerely" jars the reader.',
            vi: 'Kết thúc một bức thư gửi quản lý khách sạn bằng "Gotta go, cheers!" thay vì "Yours sincerely" gây phản cảm cho người đọc.',
            ipa: '/ˈmænɪdʒə/',
            collocations: ['hotel manager', 'Yours sincerely']
          },
          result: {
            title: 'Consequently, Task Achievement scores drop even when the letter answers every factual question.',
            vi: 'Hệ quả là điểm Hoàn thành nhiệm vụ giảm xuống dù bức thư đã trả lời đủ các thông tin thực tế.',
            ipa: '/tɑːsk əˈtʃiːvmənt/',
            collocations: ['Task Achievement', 'factual question']
          }
        },
        {
          id: 'wr-dis-2',
          title: 'skipping essay planning causes off-topic drift',
          vi: 'bỏ qua bước lập dàn ý dễ khiến bài viết lạc đề',
          ipa: '/ɒf ˈtɒpɪk drɪft/',
          level: 'B2',
          collocations: ['essay planning', 'off-topic drift'],
          claim: {
            title: 'Writing immediately without a five-minute outline leads to repetitive paragraphs and off-topic drift.',
            vi: 'Bắt tay viết ngay mà không lập dàn ý năm phút dẫn đến đoạn văn lặp ý và lệch trọng tâm đề bài.',
            ipa: '/ˈaʊtlaɪn/',
            collocations: ['five-minute outline', 'off-topic drift']
          },
          why: {
            title: 'Without planned topic sentences, writers introduce unrelated ideas midway and run out of time to proofread.',
            vi: 'Thiếu câu chủ đề định sẵn, người viết dễ chèn ý không liên quan giữa chừng và hết giờ soát lỗi.',
            ipa: '/ˈpruːfriːd/',
            collocations: ['topic sentences', 'run out of time']
          },
          example: {
            title: 'An essay prompted to discuss solutions to traffic jams that spends two pages listing air pollution causes misses the prompt.',
            vi: 'Bài luận yêu cầu bàn về giải pháp ùn tắc giao thông nhưng lại dành hai trang kể nguyên nhân ô nhiễm không khí sẽ trượt yêu cầu đề.',
            ipa: '/ˈtræfɪk dʒæmz/',
            collocations: ['solutions to traffic', 'misses the prompt']
          },
          result: {
            title: 'As a result, grammatical errors remain uncorrected and the conclusion fails to answer the original question.',
            vi: 'Kết quả là lỗi ngữ pháp không được sửa và phần kết bài không trả lời đúng câu hỏi ban đầu.',
            ipa: '/ɡrəˈmætɪkl ˈerəz/',
            collocations: ['grammatical errors', 'original question']
          }
        },
        {
          id: 'wr-dis-3',
          title: 'overusing rare idioms creates awkward sentences',
          vi: 'lạm dụng thành ngữ hiếm khiến câu văn gượng ép',
          ipa: '/ˈɔːkwəd ˈsentənsɪz/',
          level: 'C1',
          collocations: ['forced idioms', 'natural collocations'],
          claim: {
            title: 'Forcing memorized rare idioms into formal essays often produces unnatural and inaccurate phrasing.',
            vi: 'Nhồi nhét các thành ngữ hiếm học thuộc vào bài luận trang trọng thường tạo ra cách diễn đạt gượng gạo và sai ngữ cảnh.',
            ipa: '/ˈfreɪzɪŋ/',
            collocations: ['rare idioms', 'inaccurate phrasing']
          },
          why: {
            title: 'Academic Task 2 essays reward precise topic collocations rather than conversational proverbs.',
            vi: 'Bài luận học thuật Task 2 đánh giá cao các cụm từ chuyên đề chính xác hơn là tục ngữ khẩu ngữ.',
            ipa: '/ˈtɒpɪk ˌkɒləˈkeɪʃnz/',
            collocations: ['topic collocations', 'academic essays']
          },
          example: {
            title: 'Writing "Every coin has two sides" or "a double-edged sword" in every single essay makes arguments feel clichéd.',
            vi: 'Viết "Đồng xu nào cũng có hai mặt" hay "con dao hai lưỡi" trong mọi bài luận khiến lập luận trở nên sáo rỗng.',
            ipa: '/ˈkliːʃeɪd/',
            collocations: ['double-edged sword', 'feel clichéd']
          },
          result: {
            title: 'Therefore, examiners lower Lexical Resource scores whenever misused idioms obscure the writer’s intended point.',
            vi: 'Do đó, giám khảo hạ điểm Tiêu chí Từ vựng khi thành ngữ dùng sai làm tối nghĩa ý định của người viết.',
            ipa: '/ˈleksɪkl rɪˈzɔːs/',
            collocations: ['Lexical Resource', 'intended point']
          }
        }
      ]
    }),

    buildMandatoryTopic({
      id: 'vstep-idea-bank',
      name: 'Balanced Idea Bank (Cross-Theme Pros & Cons)',
      viName: 'Ngân hàng Ý tưởng Phản biện Đa chủ đề',
      icon: '💡',
      category: 'strategy',
      level: 'B2',
      description: 'Ready-to-use Advantages & Disadvantages across Work, AI, and Globalization with full Claim-Why-Example-Result chains.',
      rootId: 'ideas',
      rootTitle: 'IDEA BANK · Balanced Arguments',
      rootVi: 'Ngân hàng Lập luận Đa chiều',
      rootIpa: '/ˈbælənst ˈɑːɡjumənts/',
      rootCollocations: ['balanced arguments', 'critical evaluation'],
      advantages: [
        {
          id: 'ib-adv-1',
          title: 'flexible remote work boosts work-life balance',
          vi: 'làm việc từ xa linh hoạt cải thiện cân bằng cuộc sống',
          ipa: '/ˈfleksəbl wɜːk/',
          level: 'B2',
          collocations: ['remote work', 'work-life balance'],
          claim: {
            title: 'Flexible remote work empowers employees to achieve healthier work-life balance.',
            vi: 'Làm việc từ xa linh hoạt trao quyền cho nhân viên đạt được sự cân bằng công việc-cuộc sống lành mạnh hơn.',
            ipa: '/ˈwɜːk laɪf ˈbæləns/',
            collocations: ['remote work', 'work-life balance']
          },
          why: {
            title: 'Eliminating daily highway commutes frees up hours for exercise, family meals, and focused deep work.',
            vi: 'Loại bỏ quãng đường đi làm hằng ngày giải phóng nhiều giờ cho tập thể dục, bữa cơm gia đình và công việc tập trung sâu.',
            ipa: '/ˈhaɪweɪ kəˈmjuːts/',
            collocations: ['daily commutes', 'deep work']
          },
          example: {
            title: 'Software testers working from home twice a week drop children off at school without rushing through morning traffic.',
            vi: 'Nhân viên kiểm thử phần mềm làm việc tại nhà hai ngày mỗi tuần có thể đưa con đi học mà không phải vội vã trong dòng xe buổi sáng.',
            ipa: '/ˈsɒftweə ˈtestəz/',
            collocations: ['working from home', 'morning traffic']
          },
          result: {
            title: 'Consequently, employee retention improves and companies maintain high productivity with lower office overheads.',
            vi: 'Nhờ đó, tỷ lệ giữ chân nhân viên tăng và doanh nghiệp duy trì năng suất cao với chi phí mặt bằng thấp hơn.',
            ipa: '/ɪmˈplɔɪiː rɪˈtenʃn/',
            collocations: ['employee retention', 'office overheads']
          }
        },
        {
          id: 'ib-adv-2',
          title: 'cashless payments streamline daily commerce',
          vi: 'thanh toán không tiền mặt tối ưu giao dịch hằng ngày',
          ipa: '/ˈkæʃləs ˈpeɪmənts/',
          level: 'B1',
          collocations: ['cashless payments', 'mobile wallet'],
          claim: {
            title: 'Widespread cashless payments via mobile wallets make daily transactions faster and more transparent.',
            vi: 'Thanh toán không tiền mặt rộng rãi qua ví điện tử giúp giao dịch hằng ngày nhanh chóng và minh bạch hơn.',
            ipa: '/trænˈzækʃnz/',
            collocations: ['cashless payments', 'mobile wallets']
          },
          why: {
            title: 'QR codes settle exact amounts instantaneously without counting paper change or carrying bulky wallets.',
            vi: 'Mã QR thanh toán chính xác số tiền ngay lập tức mà không cần thối tiền lẻ hay mang ví tiền dày cộm.',
            ipa: '/kjuː ɑː kəʊdz/',
            collocations: ['QR codes', 'instantaneously']
          },
          example: {
            title: 'Street food vendors and morning coffee stalls across Vietnam now display laminated QR codes for five-second checkouts.',
            vi: 'Các quầy đồ ăn đường phố và cà phê sáng khắp Việt Nam hiện đặt bảng mã QR ép nhựa để thanh toán chỉ trong năm giây.',
            ipa: '/striːt fuːd ˈvendəz/',
            collocations: ['street food vendors', 'five-second checkouts']
          },
          result: {
            title: 'As a result, small businesses track sales automatically and reduce counterfeit banknote risks.',
            vi: 'Kết quả là các hộ kinh doanh nhỏ theo dõi doanh thu tự động và giảm thiểu rủi ro tiền giả.',
            ipa: '/ˈkaʊntəfɪt ˈbæŋknəʊts/',
            collocations: ['track sales', 'counterfeit banknotes']
          }
        },
        {
          id: 'ib-adv-3',
          title: 'cultural exchange enriches creative innovation',
          vi: 'giao lưu văn hóa làm giàu sáng tạo và đổi mới',
          ipa: '/ˈkʌltʃərəl ɪksˈtʃeɪndʒ/',
          level: 'B2',
          collocations: ['cultural exchange', 'creative innovation'],
          claim: {
            title: 'Global cultural exchange sparks creative innovation across cuisine, design, and technology.',
            vi: 'Giao lưu văn hóa toàn cầu khơi nguồn sáng tạo đổi mới trong ẩm thực, thiết kế và công nghệ.',
            ipa: '/ˌɪnəˈveɪʃn/',
            collocations: ['cultural exchange', 'creative innovation']
          },
          why: {
            title: 'Combining diverse traditions inspires fresh solutions and widens audiences for local artists.',
            vi: 'Kết hợp các truyền thống đa dạng truyền cảm hứng cho giải pháp mới và mở rộng công chúng cho nghệ sĩ bản địa.',
            ipa: '/daɪˈvɜːs trəˈdɪʃnz/',
            collocations: ['diverse traditions', 'local artists']
          },
          example: {
            title: 'Vietnamese fashion designers blending traditional hand-dyed indigo hemp with modern silhouettes earn global acclaim.',
            vi: 'Các nhà thiết kế thời trang Việt Nam kết hợp vải lanh nhuộm chàm thủ công truyền thống với phom dáng hiện đại nhận được đánh giá cao toàn cầu.',
            ipa: '/ˈɡləʊbl əˈkleɪm/',
            collocations: ['fashion designers', 'global acclaim']
          },
          result: {
            title: 'Therefore, heritage crafts gain profitable modern markets while sharing national identity worldwide.',
            vi: 'Do đó, nghề thủ công di sản tìm được thị trường hiện đại sinh lời đồng thời lan tỏa bản sắc dân tộc ra thế giới.',
            ipa: '/ˈnæʃnəl aɪˈdentəti/',
            collocations: ['heritage crafts', 'national identity']
          }
        }
      ],
      disadvantages: [
        {
          id: 'ib-dis-1',
          title: 'algorithmic bias and AI misinformation',
          vi: 'thiên kiến thuật toán và tin giả do AI tạo ra',
          ipa: '/ˌælɡəˈrɪðmɪk ˈbaɪəs/',
          level: 'C1',
          collocations: ['algorithmic bias', 'misinformation'],
          claim: {
            title: 'Unregulated artificial intelligence amplifies algorithmic bias and persuasive online misinformation.',
            vi: 'Trí tuệ nhân tạo thiếu kiểm soát khuếch đại thiên kiến thuật toán và thông tin sai lệch đầy thuyết phục trên mạng.',
            ipa: '/ˌmɪsɪnfəˈmeɪʃn/',
            collocations: ['algorithmic bias', 'online misinformation']
          },
          why: {
            title: 'Automated systems learn historical prejudices from flawed datasets and generate realistic synthetic media rapidly.',
            vi: 'Hệ thống tự động học lại các định kiến lịch sử từ bộ dữ liệu sai lệch và tạo ra nội dung giả mạo chân thực nhanh chóng.',
            ipa: '/sɪnˈθetɪk ˈmiːdiə/',
            collocations: ['flawed datasets', 'synthetic media']
          },
          example: {
            title: 'Deepfake voice calls imitating relatives in trouble have tricked vulnerable consumers into wiring emergency money.',
            vi: 'Các cuộc gọi giả mạo giọng nói người thân gặp nạn bằng công nghệ deepfake đã lừa nhiều người chuyển tiền khẩn cấp.',
            ipa: '/ˈdiːpfeɪk vɔɪs/',
            collocations: ['deepfake voice', 'vulnerable consumers']
          },
          result: {
            title: 'Consequently, societies face severe digital fraud losses and require strict AI transparency legislation.',
            vi: 'Hệ quả là xã hội gánh chịu thiệt hại lớn do lừa đảo số và cần luật pháp minh bạch AI nghiêm ngặt.',
            ipa: '/ˌledʒɪsˈleɪʃn/',
            collocations: ['digital fraud', 'transparency legislation']
          }
        },
        {
          id: 'ib-dis-2',
          title: 'social isolation behind remote work convenience',
          vi: 'sự cô lập xã hội đằng sau tiện lợi làm việc từ xa',
          ipa: '/ˈsəʊʃl ˌaɪsəˈleɪʃn/',
          level: 'B2',
          collocations: ['social isolation', 'blurred boundaries'],
          claim: {
            title: 'Full-time remote work can trigger social isolation and blur personal rest boundaries.',
            vi: 'Làm việc từ xa toàn thời gian có thể gây cô lập xã hội và làm mờ ranh giới nghỉ ngơi cá nhân.',
            ipa: '/blɜːd ˈbaʊndriz/',
            collocations: ['social isolation', 'personal boundaries']
          },
          why: {
            title: 'Working alone in bedrooms removes spontaneous hallway mentoring and encourages checking work messages at night.',
            vi: 'Làm việc một mình trong phòng ngủ làm mất đi sự hướng dẫn tự nhiên tại công sở và khiến nhân viên kiểm tra tin nhắn việc vào ban đêm.',
            ipa: '/ˈmentərɪŋ/',
            collocations: ['hallway mentoring', 'work messages']
          },
          example: {
            title: 'New hires who have never met teammates in person often hesitate to ask quick questions during onboarding.',
            vi: 'Nhân viên mới chưa từng gặp đồng đội trực tiếp thường ngại đặt câu hỏi nhanh trong quá trình làm quen công việc.',
            ipa: '/njuː haɪəz/',
            collocations: ['new hires', 'in person']
          },
          result: {
            title: 'As a result, younger staff experience higher loneliness and weaker loyalty toward their organizations.',
            vi: 'Kết quả là nhân sự trẻ cảm thấy cô đơn hơn và giảm sự gắn bó lâu dài với tổ chức.',
            ipa: '/ˈlɔɪəlti/',
            collocations: ['higher loneliness', 'weaker loyalty']
          }
        },
        {
          id: 'ib-dis-3',
          title: 'cultural homogenization threatens minority languages',
          vi: 'đồng hóa văn hóa đe dọa các ngôn ngữ thiểu số',
          ipa: '/həˌmɒdʒənaɪˈzeɪʃn/',
          level: 'C1',
          collocations: ['cultural homogenization', 'minority languages'],
          claim: {
            title: 'Global media dominance accelerates cultural homogenization and endangers minority languages.',
            vi: 'Sự thống trị của truyền thông toàn cầu đẩy nhanh quá trình đồng hóa văn hóa và đe dọa các ngôn ngữ thiểu số.',
            ipa: '/ɪnˈdeɪndʒəz/',
            collocations: ['cultural homogenization', 'minority languages']
          },
          why: {
            title: 'Youths gravitate toward uniform global pop trends while ancestral dialects receive little digital media funding.',
            vi: 'Giới trẻ bị thu hút bởi các xu hướng giải trí toàn cầu đồng nhất trong khi tiếng nói bản địa ít được đầu tư trên truyền thông số.',
            ipa: '/ˈɡrævɪteɪt/',
            collocations: ['global pop trends', 'ancestral dialects']
          },
          example: {
            title: 'Younger villagers often prefer streaming international pop music rather than learning traditional folk storytelling.',
            vi: 'Thanh niên ở các bản làng thường thích nghe nhạc pop quốc tế trực tuyến hơn là học hát kể chuyện dân gian truyền thống.',
            ipa: '/ˈfəʊk ˈstɔːritelɪŋ/',
            collocations: ['folk storytelling', 'international pop']
          },
          result: {
            title: 'Therefore, communities risk losing irreplaceable oral histories within a single generation.',
            vi: 'Do đó, các cộng đồng đứng trước nguy cơ đánh mất kho tàng lịch sử truyền miệng không thể thay thế chỉ trong một thế hệ.',
            ipa: '/ˌɪrɪˈpleɪsəbl/',
            collocations: ['oral histories', 'single generation']
          }
        }
      ]
    })
  ];

  /* Recursively normalize every node in the tree */
  function normalizeNode(node, inheritedTone, depth, inheritedGroup) {
    const tone = node.tone || inheritedTone || 'blue';
    const branchGroup = node.branchGroup || identifyMainBranch(node) || inheritedGroup || null;
    let nodeType = node.nodeType || null;
    if (!nodeType) {
      if (depth === 0) nodeType = 'topic';
      else if (depth === 1 && branchGroup) nodeType = branchGroup;
      else if (depth === 2) nodeType = 'argument';
      else nodeType = identifyStepType(node) || 'vocab';
    }
    const stepMeta = STEP_META[nodeType] || null;
    const collocs = Array.isArray(node.collocations) ? node.collocations : [];
    const ipa = node.ipa || '';

    return {
      id: node.id || ('n_' + Math.random().toString(36).slice(2, 9)),
      title: node.title || 'Untitled node',
      vi: node.vi || '',
      ipa: ipa,
      pos: node.pos || (depth === 0 ? 'topic' : depth === 1 ? 'category' : 'phrase'),
      level: node.level || 'B2',
      tag: node.tag || (branchGroup === 'advantages' ? 'pro' : branchGroup === 'disadvantages' ? 'con' : 'vocab'),
      tone: branchGroup === 'advantages' ? 'mint' : (branchGroup === 'disadvantages' ? 'coral' : tone),
      nodeType: nodeType,
      role: node.role || (nodeType === 'argument' ? (branchGroup === 'advantages' ? 'advantage' : 'disadvantage') : null),
      branchGroup: branchGroup,
      stepLabel: node.stepLabel || (stepMeta ? stepMeta.label : ''),
      icon: node.icon || (stepMeta ? stepMeta.icon : (nodeType === 'advantages' ? '🟢' : nodeType === 'disadvantages' ? '🔴' : '')),
      note: node.note || node.definition || '',
      examples: Array.isArray(node.examples) ? node.examples : [],
      synonyms: Array.isArray(node.synonyms) ? node.synonyms : [],
      antonyms: Array.isArray(node.antonyms) ? node.antonyms : [],
      collocations: collocs,
      vocabEntries: Array.isArray(node.vocabEntries) && node.vocabEntries.length
        ? node.vocabEntries
        : buildVocabEntries(collocs, ipa, node.vi || '', node.pos || 'collocation'),
      related: Array.isArray(node.related) ? node.related : [],
      grammar: node.grammar || '',
      personalNotes: node.personalNotes || '',
      savedAsFlashcard: Boolean(node.savedAsFlashcard),
      status: node.status || 'new',
      srs: node.srs ? Object.assign(makeSrs(), node.srs) : makeSrs(),
      x: typeof node.x === 'number' ? node.x : null,
      y: typeof node.y === 'number' ? node.y : null,
      collapsed: Boolean(node.collapsed),
      children: Array.isArray(node.children || node.items)
        ? (node.children || node.items).map(c => normalizeNode(c, tone, depth + 1, branchGroup))
        : []
    };
  }

  function normalizeTopics(rawTopics) {
    return (Array.isArray(rawTopics) ? rawTopics : []).map(t => {
      const normalized = {
        id: t.id || ('topic_' + Math.random().toString(36).slice(2, 9)),
        name: t.name || t.root?.title || 'Untitled Topic',
        viName: t.viName || t.root?.vi || '',
        icon: t.icon || '🗺️',
        category: t.category || 'vocab',
        level: t.level || 'B2',
        description: t.description || '',
        connections: Array.isArray(t.connections) ? t.connections : [],
        root: normalizeNode(t.root || t, t.root?.tone || 'blue', 0, null)
      };
      validateTopicMindMap(normalized);
      return normalized;
    });
  }

  /* VSTEP 14-Day B2 Study Plan */
  const PLAN_DAYS = [
    ['Day 1 · Baseline', 'Try one timed task in Listening, Reading, Writing Task 1, Writing Task 2, and Speaking Parts 1–3. Note your main gaps: timing, vocabulary, grammar, understanding, or developing ideas.'],
    ['Day 2 · Speaking Part 1', 'Answer 8–10 questions aloud using answer → reason → personal detail → result. Record one set and note pauses or unclear sentences; finish with a short Listening practice.'],
    ['Day 3 · Reading', 'Complete one timed Reading test. For each wrong answer, find the evidence and write why your choice was incorrect. Review useful words in context.'],
    ['Day 4 · Writing Task 1', 'Write one email or letter. Identify reader and tone, answer every bullet, and add a reason or detail. Then speak for two minutes about the same topic.'],
    ['Day 5 · Listening', 'Complete one timed Listening practice. Replay difficult sections and label the cause: speed, vocabulary, or missed detail. Summarize one section in your own words.'],
    ['Day 6 · Speaking Part 2', 'Practise three option-choice prompts. Compare options against the goal, recommend one, and acknowledge a drawback. Use Idea Bank cues to inspire your own examples.'],
    ['Day 7 · Review + recovery', 'Review mistakes from Days 1–6, rewrite one weak paragraph, and redo five missed questions. Keep this day lighter and avoid cramming new topics.'],
    ['Day 8 · Writing Task 2', 'Write one timed essay. State your position, develop two points with claim → why → example → result, and address another view when the question asks for balance.'],
    ['Day 9 · Speaking Part 3', 'Practise three topic prompts. Give two developed reasons, include examples, and respond fairly to another view. Record one answer and improve its linking and clarity.'],
    ['Day 10 · Reading', 'Complete a different timed Reading test. Review every incorrect answer; practise skimming for the main idea and scanning for evidence.'],
    ['Day 11 · Writing Task 1 styles', 'Write two short responses: one formal or semi-formal and one informal. Check greeting, tone, connected sentences, all bullet points, and sign-off.'],
    ['Day 12 · Listening + speaking', 'Complete one Listening practice, then give a short spoken summary. Practise follow-up questions by answering directly, explaining why, and adding an example.'],
    ['Day 13 · Timed mixed practice', 'Do one timed task for each skill using fresh prompts. Follow the timing shown in your current practice materials and self-check your answers.'],
    ['Day 14 · Mock + next steps', 'Complete a full practice set if available. Compare it with Day 1, note which errors decreased, and choose the biggest gaps for your next two weeks.']
  ];

  /* VSTEP Fill-in-the-blank Outlines */
  const OUTLINE_SETS = {
    speaking: {
      p1: {
        title: 'Part 1 · Social interaction',
        sub: 'Give a direct answer, explain why, and make it personal with a specific detail.',
        route: 'ANSWER → REASON → EXAMPLE → RESULT',
        fields: [
          ['answer', 'Direct answer', 'I would say that _____, mainly because _____.'],
          ['reason', 'Develop the reason', 'This matters to me because _____.'],
          ['detail', 'Specific example or detail', 'For example, _____, which helps me to _____.'],
          ['close', 'Result / short wrap-up', 'As a result, _____. That is why _____.']
        ]
      },
      p2: {
        title: 'Part 2 · Choose the best solution',
        sub: 'Compare every option against the goal, explain the trade-offs, then defend your recommendation.',
        route: 'GOAL → COMPARE → CHOOSE → QUALIFY',
        fields: [
          ['situation', 'Situation / goal', 'The main aim is to _____, so the most important factors are _____ and _____.'],
          ['optionA', 'Option A · benefit, reason, limit', 'Option A could be effective because _____. For example, _____. However, _____.'],
          ['optionB', 'Option B · benefit, reason, limit', 'By comparison, option B would _____, which means _____. Its main limitation is _____.'],
          ['optionC', 'Option C · benefit, reason, limit', 'The final option may _____; this is useful because _____, although _____.'],
          ['criteria', 'Compare the options', 'While _____ is better for _____, _____ is more suitable for _____; overall, _____.'],
          ['choice', 'Choice + developed reason', 'I would recommend _____ because it best meets the goal of _____. In particular, _____.'],
          ['tradeoff', 'Acknowledge / manage drawback', 'Admittedly, _____ could be a disadvantage. Nevertheless, it could be reduced by _____.']
        ]
      },
      p3: {
        title: 'Part 3 · Topic development',
        sub: 'Build two clear ideas with explanations and examples; acknowledge another view and reach a reasoned conclusion.',
        route: 'POSITION → WHY → EXAMPLE → COUNTERPOINT → CONCLUDE',
        fields: [
          ['position', 'Opening · answer the topic', 'In my view, _____, largely because _____.'],
          ['point1', 'Point 1 · claim + explanation', 'To begin with, _____. This is because _____, which means _____.'],
          ['example1', 'Example / evidence', 'A good example is _____. This illustrates how _____.'],
          ['point2', 'Point 2 · second reason or effect', 'Furthermore, _____. As a result, _____; this can be particularly important when _____.'],
          ['other', 'Other side · fair concession', 'It is true that some people believe _____. Their main concern is that _____.'],
          ['response', 'Your response + conclusion', 'Even so, _____. On balance, I would argue that _____ because _____.'],
          ['followup', 'Possible follow-up answer', 'For instance, if _____, then _____. This would be beneficial because _____.']
        ]
      }
    },
    writing: {
      t1: {
        title: 'Task 1 · Email / letter',
        sub: 'Identify the reader and purpose, match the tone, answer every bullet with a reason or detail, and close appropriately.',
        route: 'READER + TONE → PURPOSE → BULLETS + DETAILS → ACTION → SIGN-OFF',
        fields: [
          ['reader', 'Reader + tone', 'I am writing to _____ (purpose). As the reader is _____, I will use a _____ tone.'],
          ['opening', 'Opening + context', 'Thank you for _____. I am writing because _____, and I would like to _____.'],
          ['point1', 'Prompt point 1 · explain', 'First, _____. This is important because _____.'],
          ['point2', 'Prompt point 2 · give detail', 'In addition, _____. For example / As a result, _____.'],
          ['point3', 'Prompt point 3 · if given', 'Finally, I would be grateful if you could _____. This would allow me to _____.'],
          ['close', 'Action + polite closing', 'I would appreciate it if _____. Thank you for your time, and I look forward to hearing from you.']
        ],
        examples: [
          ['Formal · organisation or unknown reader', 'Dear Sir or Madam, I am writing to enquire about the evening English course advertised on your website. Could you please tell me when the next course begins and whether the fee includes learning materials? I would also be grateful if you could explain how I can register. Thank you for your assistance. I look forward to hearing from you. Yours faithfully, Minh'],
          ['Semi-formal · teacher, manager, or familiar professional', 'Dear Ms Brown, I am writing to ask whether I could have an extra day to submit the project. I have completed most of the research, but I need more time to check the sources carefully. I could send it by Friday afternoon, which would help me ensure the work is accurate. Thank you for considering my request. Kind regards, Linh'],
          ['Informal · friend or relative', 'Hi Alex, Thanks for inviting me to your birthday party. I would love to come because it will be great to catch up with everyone. I can bring a dessert, and I will arrive at about seven if that suits you. Let me know if you need anything else. See you soon, Mai']
        ]
      },
      t2: {
        title: 'Task 2 · Essay outline',
        sub: 'Answer the exact question, develop each main point with explanation and a concrete example, and adapt the balance to the essay type.',
        route: 'QUESTION → THESIS → CLAIM → EXPLAIN → EXAMPLE → RESULT → CONCLUDE',
        fields: [
          ['type', 'Question type + position', 'The question asks whether / why / how _____. My clear answer is _____ because _____.'],
          ['intro', 'Introduction · context + thesis', 'Although _____ is widely discussed, I believe _____. This essay will explain _____ and _____ (and, where needed, consider ____).'],
          ['body1', 'Body 1 · claim + why', 'To begin with, _____ is a significant point because _____. This can lead to _____.'],
          ['example1', 'Concrete example + link', 'For example, _____. This illustrates that _____ and therefore supports the view that _____.'],
          ['body2', 'Body 2 · second point / opposing view', 'Furthermore / On the other hand, _____. The reason for this is _____, which may result in _____.'],
          ['example2', 'Evidence + evaluation', 'A clear example is _____. Although this shows _____, it does not necessarily mean _____ because _____.'],
          ['ending', 'Conclusion · answer + implication', 'In conclusion, while _____, I would argue that _____. Therefore, _____ should _____.']
        ]
      }
    }
  };

  const exported = {
    REQUIRED_CHILD_TYPES,
    STEP_META,
    STARTER_TOPICS: normalizeTopics(RAW_MANDATORY_TOPICS),
    PLAN_DAYS,
    OUTLINE_SETS,
    makeSrs,
    buildCwerChildren,
    buildArgumentNode,
    buildMandatoryTopic,
    normalizeNode,
    normalizeTopics,
    validateTopicMindMap,
    validateTopicStructure: validateTopicMindMap,
    isResultRepeatingClaim,
    isVagueExample
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  global.MMData = exported;
})(typeof window !== 'undefined' ? window : globalThis);
