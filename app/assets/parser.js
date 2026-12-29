/*!
 * 刷题小栈 (Quiz Study App)
 * Copyright (c) 2026 天窗tianchuang. All rights reserved.
 * Licensed under PolyForm Noncommercial 1.0.0 - personal non-commercial use only.
 * 源码公开，仅供个人学习，禁止商用；详见根目录 LICENSE 与 NOTICE。
 */
/* 题库解析器：把 Word(.docx) 提取出的纯文本解析为结构化题目
 * 纯 JS，无任何依赖，可直接在浏览器 / WebView / Node 中运行
 */
(function (root) {
  'use strict';

  var TYPE_NAMES = { single: '单选题', multi: '多选题', judge: '判断题', short: '简答题', calc: '计算题' };
  var TYPE_SHORT = { single: '单选', multi: '多选', judge: '判断', short: '简答', calc: '计算' };

  function normalizeText(raw) {
    return String(raw || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/[\u200b-\u200d\ufeff]/g, '')
      .replace(/[\uff21-\uff3a]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); })
      .replace(/[\uff41-\uff5a]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); })
      .replace(/[\uff10-\uff19]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); });
  }

  // ---------- 大题（题型）标题识别 ----------
  var SECTION_PATTERNS = [
    { type: 'multi', re: /^(?:多|多项|不定项)(?:项)?(?:选(?:择)?)?题?$/ },
    { type: 'single', re: /^(?:单|单项|单选)?(?:项)?(?:选(?:择)?)?题?$/ },
    { type: 'judge', re: /^(?:判断|是非)题?$/ },
    { type: 'calc', re: /^(?:计算(?:与|及|分析)?|综合计算|计算分析)题?$/ },
    { type: 'short', re: /^(?:简答|问答|论述|名词解释|分析|材料分析|案例分析|填空|辨析|主观)题?$/ }
  ];

  function detectSectionType(line) {
    var s = line.trim();
    if (!s || s.length > 60) return null;
    if (/[（(]\s*[)）]/.test(s)) return null;        // 带括号空格的更像题干
    if (/[?？]\s*$/.test(s)) return null;
    if (/答\s*案\s*[:：]/.test(s)) return null;
    var rest = s
      .replace(/^[（(]?\s*(?:[一二三四五六七八九十百]+|\d+)\s*[)）]?\s*[、.．:：]\s*/, '')
      .replace(/^第\s*[一二三四五六七八九十百\d]+\s*(?:部分|大题|类)\s*[、.．:：]?\s*/, '');
    if (!rest) return null;
    // 去掉题型后的题量/分值说明，如“单选题，共301道题”“判断题（共20题，每题1分）”
    rest = rest
      .replace(/[（(【\[][^）)】\]]*(?:题|分)[^）)】\]]*[）)】\]]/g, ' ')
      .replace(/[，,、;；\s]*(?:共计?|共)\s*\d+\s*(?:道|个|小)?\s*题.*$/, '')
      .trim();
    if (!rest) return null;
    var core = rest.replace(/[（(【\[][^）)】\]]*[）)】\]]/g, '').replace(/[\s:：,，。.、]/g, '');
    if (!core || core.length > 16) return null;
    for (var i = 0; i < SECTION_PATTERNS.length; i++) {
      if (SECTION_PATTERNS[i].re.test(core)) return SECTION_PATTERNS[i].type;
    }
    return null;
  }

  // ---------- 章节标题识别 ----------
  var CHAPTER_RE = /^(?:第\s*[一二三四五六七八九十百零\d]+\s*[章节篇单元讲课]|Chapter\s*\d+|模块\s*[一二三四五六七八九十\d]+|专题\s*[一二三四五六七八九十\d]+)/i;
  function detectChapter(line) {
    var s = line.trim();
    if (!s || s.length > 60) return null;
    if (/[?？]\s*$/.test(s) || /[（(]\s*[)）]/.test(s)) return null;
    if (CHAPTER_RE.test(s)) return s.replace(/\s+/g, ' ').trim();
    return null;
  }

  var QSTART_RE = /^(\d{1,4})\s*[.．、)）]\s*(?!\d)\s*/;
  var QSTART_RE2 = /^第\s*(\d{1,4})\s*题\s*[.．、:：]?\s*/;
  // 题干以小数开头（如“35.0 K 时……”）：仅当编号正好等于期望题号且上一题已结束（已有答案）时才认作新题
  // 编号后无分隔符（如 279“一国两制”…）或紧跟数字（小数题干）的宽松写法
  var QSTART_LOOSE_RE = /^(\d{1,4})\s*(?:[.．、]\s*)?(\S[\s\S]*)$/;

  // ---------- 选项提取 ----------
  function extractOptions(body) {
    var re = /(^|[\n \t；;，,])([A-H])[ \t]*([.．、:：)）])[ \t]*/g;
    var m, ms = [];
    while ((m = re.exec(body))) {
      // "A）"这种右括号写法只在行首/换行后才算选项，避免把题干里的"（ A ）"误当成选项
      if ((m[3] === ')' || m[3] === '）') && m[1] !== '\n' && m.index !== 0) continue;
      ms.push({ letter: m[2], start: m.index + m[1].length, contentStart: m.index + m[0].length });
    }
    if (!ms.length) return null;
    var startIdx = -1;
    for (var i = 0; i < ms.length; i++) { if (ms[i].letter === 'A') { startIdx = i; break; } }
    if (startIdx < 0) return null;
    var chain = [];
    var expectCode = 65;
    for (var j = startIdx; j < ms.length; j++) {
      var code = ms[j].letter.charCodeAt(0);
      if (code === expectCode) { chain.push(ms[j]); expectCode++; }
      else if (code > expectCode) break;
    }
    if (chain.length < 2) return null;
    var stem = body.slice(0, chain[0].start).trim();
    var opts = [];
    for (var k = 0; k < chain.length; k++) {
      var end = k + 1 < chain.length ? chain[k + 1].start : body.length;
      var t = body.slice(chain[k].contentStart, end)
        .replace(/[ \t]*\n[ \t]*/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim();
      opts.push({ k: chain[k].letter, t: t });
    }
    // 至少两个选项有内容才算有效选项
    var nonEmpty = 0;
    for (var q = 0; q < opts.length; q++) { if (opts[q].t) nonEmpty++; }
    if (nonEmpty < 2) return null;
    return { stem: stem, opts: opts };
  }

  // ---------- 选择题答案字母解析 ----------
  function parseChoiceLetters(raw, opts) {
    if (!raw) return null;
    var keys = (opts || []).map(function (o) { return o.k; });
    var firstLine = '';
    var ls = String(raw).split('\n');
    for (var i = 0; i < ls.length; i++) { if (ls[i].trim()) { firstLine = ls[i].trim(); break; } }
    if (!firstLine) return null;
    var s = firstLine
      .replace(/^(?:【[^】]*】)/, '')
      .replace(/^(?:参考)?答案\s*[:：]?/, '')
      .replace(/^(?:应?选|选择|答案是|答案为|为)\s*/, '')
      .trim();
    var cand = s.replace(/[选答案是为：:。.、，,;；\/\\|和与及\s]/g, '');
    var letters = null;
    if (/^[A-Ha-h]+$/.test(cand)) {
      letters = cand.toUpperCase().split('');
    } else {
      var lm = /^([A-Ha-h]{1,4})(?![A-Za-z])/.exec(s);
      if (lm) letters = lm[1].toUpperCase().split('');
    }
    if (!letters) return null;
    var uniq = [];
    for (var j = 0; j < letters.length; j++) { if (uniq.indexOf(letters[j]) < 0) uniq.push(letters[j]); }
    if (keys.length) {
      for (var k = 0; k < uniq.length; k++) { if (keys.indexOf(uniq[k]) < 0) return null; }
    }
    uniq.sort();
    return uniq;
  }

  // ---------- 判断题答案解析 ----------
  // 答案是否严格就是“正确/错误”这类判断答案（用于把此类题归为判断题）
  function strictJudgeAnswer(raw) {
    if (!raw) return null;
    var first = '';
    var ls = String(raw).split('\n');
    for (var i = 0; i < ls.length; i++) { if (ls[i].trim()) { first = ls[i].trim(); break; } }
    var t = first.replace(/^【[^】]*】/, '').replace(/^(?:参考|正确)?答案\s*[:：]?/, '').replace(/[\s。.，,：:；;]/g, '');
    if (!t) return null;
    if (/^(正确|对|是|√|✓|✔|T|True|Y|Yes)$/i.test(t)) return 'T';
    if (/^(错误|错|否|×|✗|✘|X|F|False|N|No)$/i.test(t)) return 'F';
    return null;
  }

  function parseJudge(raw, opts) {
    if (!raw) return null;
    var first = '';
    var ls = String(raw).split('\n');
    for (var i = 0; i < ls.length; i++) { if (ls[i].trim()) { first = ls[i].trim(); break; } }
    if (!first || first.length > 16) {
      // 太长的话只取前几个字符判断
    }
    var t = first.replace(/^【[^】]*】/, '').replace(/^(?:参考)?答案\s*[:：]?/, '').replace(/[\s。.，,：:]/g, '');
    if (!t) return null;
    if (/^(正确|对|是|√|✓|✔|T|True|Y|Yes)$/i.test(t)) return 'T';
    if (/^(错误|错|否|×|✗|✘|X|F|False|N|No)$/i.test(t)) return 'F';
    if (/^(√|✓|✔)/.test(t)) return 'T';
    if (/^(×|✗|✘)/.test(t)) return 'F';
    if (/^(正确|对)/.test(t)) return 'T';
    if (/^(错误|错)/.test(t)) return 'F';
    // 可能是字母 A / B
    var letters = parseChoiceLetters(raw, opts && opts.length >= 2 ? opts : [{ k: 'A' }, { k: 'B' }]);
    if (letters && letters.length === 1) {
      var L = letters[0];
      if (opts && opts.length >= 2) {
        var o = null;
        for (var j = 0; j < opts.length; j++) { if (opts[j].k === L) o = opts[j]; }
        if (o) {
          var ot = o.t.replace(/[\s。.（）()]/g, '');
          if (/^(正确|对|是|√|✓|T|True)$/i.test(ot)) return 'T';
          if (/^(错误|错|否|×|✗|×|F|False)$/i.test(ot)) return 'F';
        }
      }
      if (L === 'A') return 'T';
      if (L === 'B') return 'F';
    }
    return null;
  }

  function guessSubjective(stem) {
    if (/计算|已知|求解|试求|求[：:]|等于多少|列式|方程式|摩尔|浓度|质量分数/.test(stem)) return 'calc';
    return 'short';
  }

  function isJudgePair(opts) {
    if (!opts || opts.length !== 2) return false;
    return opts.every(function (o) {
      return /^(正确|对|错误|错|是|否|true|false)$/i.test(o.t.replace(/[\s。.（）()]/g, ''));
    });
  }

  // ---------- 单个题块解析 ----------
  function parseBlock(b) {
    var text = b.lines.join('\n').trim();
    if (!text) return null;
    var explicitType = null;

    // 题干里自带的题型标签，如【单选题】【多选】
    var tagRe = /[【\[（(]\s*(单项选择|多项选择|不定项选择|单选|多选|多项选择|判断|简答|计算|问答|论述|填空)\s*题?\s*[】\]）)]/;
    var nl = text.indexOf('\n');
    var firstLine = nl < 0 ? text : text.slice(0, nl);
    var tm = tagRe.exec(firstLine);
    if (tm) {
      var k = tm[1];
      if (/多|不定项/.test(k)) explicitType = 'multi';
      else if (/单/.test(k)) explicitType = 'single';
      else if (/判断/.test(k)) explicitType = 'judge';
      else if (/计算/.test(k)) explicitType = 'calc';
      else explicitType = 'short';
      text = text.replace(tagRe, ' ').trim();
    }
    // 题首的前缀标签，如 "判断：……" "简答题：……" "多选：……"
    if (!explicitType) {
      var ptagRe = /^(单项选择|多项选择|不定项选择|单选|多选|判断|简答|计算|问答|论述|填空)\s*题?\s*[:：]\s*/;
      var pm = ptagRe.exec(text);
      if (pm) {
        var pk = pm[1];
        if (/多|不定项/.test(pk)) explicitType = 'multi';
        else if (/单/.test(pk)) explicitType = 'single';
        else if (/判断/.test(pk)) explicitType = 'judge';
        else if (/计算/.test(pk)) explicitType = 'calc';
        else explicitType = 'short';
        text = text.slice(pm[0].length).trim();
      }
    }

    var sectionType = b.type || null;
    var judgeLikeSection = explicitType === 'judge' || sectionType === 'judge';
    var subjectiveHint = explicitType === 'short' || explicitType === 'calc' || sectionType === 'short' || sectionType === 'calc';

    // ---- 切出 题干/选项、答案、解析 ----
    var ANS_RE = /(?:【\s*(?:参考|正确)?\s*答案\s*】|(?:参考|正确)?答案\s*[:：])/;
    var ANA_RE = /(?:【\s*(?:解析|分析|详解|解答|点评)\s*】|(?:解析|分析|详解|点评)\s*[:：])/;

    var ansIdx = -1, ansLen = 0;
    var am = ANS_RE.exec(text);
    if (am) { ansIdx = am.index; ansLen = am[0].length; }
    if (ansIdx < 0 && subjectiveHint) {
      var re2 = /(?:^|\n)[ \t]*(?:参考(?:答案)?|答|解|解答)[ \t]*[:：][ \t]*/g;
      var mm;
      while ((mm = re2.exec(text))) {
        var idx = mm.index + (mm[0].charAt(0) === '\n' ? 1 : 0);
        if (idx > 0) { ansIdx = idx; ansLen = (mm.index + mm[0].length) - idx; break; }
      }
    }

    var body, answerRaw = '', analysis = '';
    if (ansIdx >= 0) {
      body = text.slice(0, ansIdx).trim();
      var tail = text.slice(ansIdx + ansLen);
      var tam = ANA_RE.exec(tail);
      if (tam) { answerRaw = tail.slice(0, tam.index).trim(); analysis = tail.slice(tam.index + tam[0].length).trim(); }
      else { answerRaw = tail.trim(); }
    } else {
      var bam = ANA_RE.exec(text);
      if (bam) { body = text.slice(0, bam.index).trim(); analysis = text.slice(bam.index + bam[0].length).trim(); }
      else { body = text; }
    }

    // 表格版式：答案单独占一行（如 "B" / "正确"），把它从正文里拆出来当答案
    if (!answerRaw && body) {
      var bLines = body.split('\n');
      if (bLines.length >= 2) {
        var lastLine = bLines[bLines.length - 1].trim();
        if (/^(?:[A-H]{1,4}|[√✓✔×✗✘]|对|错|正确|错误|T|F)$/i.test(lastLine)) {
          answerRaw = lastLine;
          body = bLines.slice(0, -1).join('\n').trim();
        }
      }
    }

    // ---- 选项 ----
    var opts = null, stem = body;
    var allowOpts = !explicitType || explicitType === 'single' || explicitType === 'multi' || explicitType === 'judge';
    if (allowOpts) {
      var o = extractOptions(body);
      if (o) { stem = o.stem; opts = o.opts; }
    }
    if (!stem) stem = body;

    // ---- 题型判定 ----
    var type = explicitType || sectionType || null;
    var strictJ = strictJudgeAnswer(answerRaw);
    var hasRealOpts = !!(opts && opts.length >= 2 && !isJudgePair(opts));
    var judgeCandidate = judgeLikeSection || isJudgePair(opts) || (opts && opts.length === 2 && isJudgePair(opts));
    // 答案只有“正确/错误”（且没有 A/B/C/D 之类实质选项）时，一律视为判断题
    if (strictJ && !hasRealOpts && (type === 'short' || type === 'calc')) type = 'judge';
    if (!type) {
      if (strictJ && !hasRealOpts) type = 'judge';
      else if (judgeCandidate && (isJudgePair(opts) || /^[√✓✔×✗✘对错TF]$/i.test(answerRaw.trim()))) type = 'judge';
      else if (opts && opts.length >= 2 && !isJudgePair(opts)) {
        var l0 = parseChoiceLetters(answerRaw, opts);
        type = (l0 && l0.length > 1) ? 'multi' : 'single';
      } else if (/^[√✓✔×✗✘对错√]$/.test(answerRaw.trim())) {
        type = 'judge';
      } else {
        type = guessSubjective(stem);
      }
    }
    // 若题型说判断，但选项并不是"正确/错误"这一对，且答案像多选字母，则按选择题处理
    if ((type === 'single' || type === 'multi') && opts && isJudgePair(opts) === false && opts.length < 2) opts = null;
    if (type === 'judge' && opts && !isJudgePair(opts)) {
      // 判断题解析出了普通选项多半是误判，放弃选项
      opts = null;
    }
    if ((type === 'single' || type === 'multi') && (!opts || opts.length < 2)) {
      type = guessSubjective(stem);
    }

    // ---- 答案 ----
    var answer = null, hasAnswer = false;
    if (type === 'judge') {
      var j = parseJudge(answerRaw, opts);
      if (j) { answer = j; hasAnswer = true; }
      if (!hasAnswer) {
        var je = /[（(]\s*([√✓✔×✗✘])\s*[)）]/.exec(stem);
        if (je) { answer = /[√✓✔]/.test(je[1]) ? 'T' : 'F'; hasAnswer = true; stem = stem.replace(je[0], '（　　）'); }
      }
      opts = []; // 判断题统一用"正确/错误"按钮作答
    } else if (type === 'single' || type === 'multi') {
      var letters = parseChoiceLetters(answerRaw, opts);
      if (letters && letters.length) {
        answer = letters; hasAnswer = true;
        if (letters.length > 1) type = 'multi';
        else if (type === 'multi' && letters.length === 1) { /* 尊重原文标注的多选，单答案多选也保留 */ }
      }
      if (!hasAnswer) {
        var em = /[（(]\s*([A-H]{1,4})\s*[)）]/.exec(stem);
        if (em) {
          var L = em[1].split('');
          var ok = L.every(function (x) { return opts.some(function (o2) { return o2.k === x; }); });
          if (ok) {
            L = L.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
            answer = L; hasAnswer = true;
            stem = stem.replace(em[0], '（　　）');
            if (L.length > 1) type = 'multi';
          }
        }
      }
    } else {
      answer = answerRaw || '';
      hasAnswer = !!answerRaw;
    }

    stem = stem.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!stem) return null;
    if (analysis) analysis = analysis.replace(/\n{3,}/g, '\n\n').trim();

    return {
      type: type,
      chapter: b.chapter || '',
      stem: stem,
      options: (type === 'single' || type === 'multi') ? (opts || []) : [],
      answer: hasAnswer ? answer : (type === 'short' || type === 'calc' ? '' : null),
      analysis: analysis,
      hasAnswer: hasAnswer
    };
  }

  function simpleHash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) | 0; }
    return (h >>> 0).toString(36);
  }

  function parseText(rawText) {
    var text = normalizeText(rawText);
    var rawLines = text.split('\n');
    var lines = [];
    for (var i = 0; i < rawLines.length; i++) {
      var l = rawLines[i].replace(/^[\s\u3000]+/, '').replace(/\s+$/, '');
      if (l) lines.push(l);
    }

    var chapter = '', sectionType = null, sectionFill = false, expected = 1;
    var current = null;
    var blocks = [];

    function flush() { if (current) { blocks.push(current); current = null; } }
    function start(num, rest) {
      flush();
      current = { num: num, lines: rest ? [rest] : [], type: sectionType, chapter: chapter, fill: sectionFill };
      expected = num + 1;
    }
    function currentHasAnswer() {
      if (!current) return false;
      var t = current.lines.join('\n');
      return ANS_RE_G.test(t) || (current.type === 'short' || current.type === 'calc' ? false : false);
    }
    var ANS_RE_G = /(?:【\s*(?:参考|正确)?\s*答案\s*】|(?:参考|正确)?答案\s*[:：])/;

    for (var li = 0; li < lines.length; li++) {
      var line = lines[li];
      var st = detectSectionType(line);
      if (st) { flush(); sectionType = st; sectionFill = (st === 'short' && /填空/.test(line)); expected = 1; continue; }
      var ch = detectChapter(line);
      if (ch) { flush(); chapter = ch; expected = 1; continue; }
      var m = QSTART_RE.exec(line) || QSTART_RE2.exec(line);
      var restOverride = null;
      if (!m) {
        var lm = QSTART_LOOSE_RE.exec(line);
        if (lm && current && parseInt(lm[1], 10) === expected && currentHasAnswer()) { m = lm; restOverride = lm[2]; }
      }
      if (m) {
        var num = parseInt(m[1], 10);
        var rest = (restOverride !== null) ? restOverride : line.slice(m[0].length);
        if (!current) { start(num, rest); continue; }
        var isNew = (num === expected) ||
                    (num === 1 && expected > 2 && currentHasAnswer()) ||
                    (num > expected && num <= expected + 3);
        if (isNew) { start(num, rest); }
        else { current.lines.push(line); }
      } else {
        if (current) current.lines.push(line);
      }
    }
    flush();

    var questions = [];
    var warnNoAnswer = 0;
    var counter = {};
    for (var bi = 0; bi < blocks.length; bi++) {
      var q;
      try { q = parseBlock(blocks[bi]); } catch (e) { q = null; }
      if (!q) continue;
      if (!q.stem) continue;
      if (blocks[bi].fill && q.type === 'short') q.fill = true;
      var base = simpleHash(q.type + '|' + q.stem);
      counter[base] = (counter[base] || 0) + 1;
      q.id = 'q' + base + (counter[base] > 1 ? '_' + counter[base] : '');
      if (q.answer === null || q.answer === '' || (Array.isArray(q.answer) && !q.answer.length)) {
        q.hasAnswer = false;
        warnNoAnswer++;
      }
      questions.push(q);
    }

    var counts = { single: 0, multi: 0, judge: 0, short: 0, calc: 0, total: questions.length };
    for (var qi = 0; qi < questions.length; qi++) counts[questions[qi].type]++;

    return { questions: questions, counts: counts, warnNoAnswer: warnNoAnswer };
  }

  root.QSParser = {
    parseText: parseText,
    normalizeText: normalizeText,
    TYPE_NAMES: TYPE_NAMES,
    TYPE_SHORT: TYPE_SHORT
  };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined' && module.exports) { module.exports = globalThis.QSParser; }