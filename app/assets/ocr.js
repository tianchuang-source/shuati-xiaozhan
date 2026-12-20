/*!
 * 刷题小栈 (Quiz Study App) - 离线图片识别模块
 * Copyright (c) 2026 天窗tianchuang. All rights reserved.
 * Licensed under PolyForm Noncommercial 1.0.0 - personal non-commercial use only.
 * 源码公开，仅供个人学习，禁止商用；详见根目录 LICENSE 与 NOTICE。
 *
 * 依赖：vendor/tesseract（Tesseract.js，Apache-2.0）与 parser.js。
 * 功能：离线 OCR 识别图片文字 → 清洗排版 → 判断「完整题目」或「题目配图」→ 解析成题目结构。
 */
(function (root) {
  'use strict';

  var worker = null;
  var workerPromise = null;
  var progressCb = null;

  // ---------- 文本清洗 ----------
  function normalize(raw) {
    if (raw == null) return '';
    var s = String(raw).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
    s = s.replace(/[\u200b-\u200d\ufeff]/g, '');

    // 去掉中文字符/全角标点之间的多余空格（OCR 常把汉字逐字分开）
    var prev;
    var cjk = '\\u4e00-\\u9fff\\u3000-\\u303f\\uff00-\\uffef';
    var reCjkSpace = new RegExp('([' + cjk + '])[ \\t]+(?=[' + cjk + '])', 'g');
    do { prev = s; s = s.replace(reCjkSpace, '$1'); } while (s !== prev);

    // 标点两侧不留空格
    s = s.replace(/[ \t]*([，。；！？、：（）【】《》“”‘’])[ \t]*/g, '$1');
    s = s.replace(/[ \t]*([:：])[ \t]*/g, '：');
    // 句号/逗号等中英文混排常见间隔
    s = s.replace(/([。！？；：，、])(?=[^\s\n])/g, '$1');
    // 逐行处理
    var lines = s.split('\n');
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/^[\s\u3000]+/, '').replace(/\s+$/, '');
      if (!line) continue;
      // 【单选题】2. xxx → 2. 【单选题】xxx（便于原有解析器识别题号）
      line = line.replace(/^【\s*(单项选择|多项选择|不定项选择|单选|多选|判断|简答|计算|问答|论述|填空)\s*题?\s*】\s*(\d{1,4})\s*[.．、)）]\s*/, '$2. 【$1】 ');
      // 修复 OCR 漏掉选项字母后的点： "A 锂硫电池" → "A. 锂硫电池"
      line = line.replace(/^([A-H])[ \t]+(?=[\u4e00-\u9fff【（(])/, '$1. ');
      // 字母与中文紧贴且后面至少还有两个汉字： "A锂硫电池" → "A. 锂硫电池"
      line = line.replace(/^([A-H])(?=[\u4e00-\u9fff])/, function (m, letter, offset, str) {
        var rest = str.slice(1);
        return rest.length >= 2 ? letter + '. ' : m;
      });
      // 题号与后面的点之间有多余空格："1 . " → "1. "
      line = line.replace(/^(\d{1,4})\s+[.．、)）]\s*/, '$1. ');
      line = line.replace(/[ \t]{2,}/g, ' ').trim();
      if (line) out.push(line);
    }
    return out.join('\n').trim();
  }

  // 更保守的选项排版修复：只整理行首的 A. B. C. D.
  function polishOptionLines(text) {
    return String(text || '').split('\n').map(function (line) {
      var t = line.trim();
      // "A 氧化反应"（字母后空格 + 中文）→ "A. 氧化反应"
      var m = /^([A-H])\s*([.．、:：)）])?\s*(.+)$/.exec(t);
      if (m && m[3] && !/[=＝<>≤≥+\-*\/^]/.test(m[3].charAt(0))) {
        var body = m[3];
        // 避免把 "A 类物质..." 这类普通英文词误判：后面至少 2 个字符才补点
        if (body.length >= 2 && (/[\u4e00-\u9fff]/.test(body) || m[2])) {
          return m[1] + '. ' + body;
        }
      }
      return t;
    }).join('\n');
  }

  // ---------- 单题兜底解析（没有题号 / 解析器未识别时） ----------
  function fallbackParse(norm) {
    var lines = String(norm || '').split('\n').filter(function (l) { return l.trim(); });
    if (!lines.length) return null;
    // 去掉题号前缀与题型标签
    var first = lines[0]
      .replace(/^(\d{1,4})\s*[.．、)）]\s*/, '')
      .replace(/^【\s*(单项选择|多项选择|不定项选择|单选|多选|判断|简答|计算|问答|论述|填空)\s*题?\s*】\s*/, '');
    var explicitType = null;
    var tm = /【\s*(单项选择|多项选择|不定项选择|单选|多选|判断|简答|计算|问答|论述|填空)\s*题?\s*】/.exec(lines[0]);
    if (tm) {
      var k = tm[1];
      if (/多|不定项/.test(k)) explicitType = 'multi';
      else if (/单/.test(k)) explicitType = 'single';
      else if (/判断/.test(k)) explicitType = 'judge';
      else if (/计算/.test(k)) explicitType = 'calc';
      else explicitType = 'short';
    }
    lines[0] = first;

    var answerRaw = '', analysis = '';
    var clean = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^\s*(?:【\s*解析\s*】|解析\s*[:：])/.test(line)) {
        analysis = line.replace(/^\s*(?:【\s*解析\s*】|解析\s*[:：])\s*/, '');
        if (i + 1 < lines.length) analysis += (analysis ? '\n' : '') + lines.slice(i + 1).join('\n');
        break;
      }
      if (/^\s*(?:【\s*(?:参考|正确)?\s*答案\s*】|(?:参考|正确)?答案\s*[:：])/.test(line)) {
        answerRaw = line.replace(/^\s*(?:【\s*(?:参考|正确)?\s*答案\s*】|(?:参考|正确)?答案\s*[:：])\s*/, '');
        // 答案可能跨行，遇到解析前都算答案
        var rest = [];
        for (var j = i + 1; j < lines.length; j++) {
          if (/^\s*(?:【\s*解析\s*】|解析\s*[:：])/.test(lines[j])) {
            analysis = lines[j].replace(/^\s*(?:【\s*解析\s*】|解析\s*[:：])\s*/, '') + (j + 1 < lines.length ? '\n' + lines.slice(j + 1).join('\n') : '');
            break;
          }
          rest.push(lines[j]);
        }
        if (rest.length) answerRaw += (answerRaw ? '\n' : '') + rest.join('\n');
        break;
      }
      clean.push(line);
    }

    var stemLines = [], opts = [];
    for (var li = 0; li < clean.length; li++) {
      var ln = clean[li];
      var om = /^([A-H])[.．、:：)）]\s*(.*)$/.exec(ln);
      if (om) {
        var expect = String.fromCharCode(65 + opts.length);
        if (opts.length === 0 ? om[1] === 'A' : om[1] === expect) {
          opts.push({ k: om[1], t: om[2] });
          continue;
        }
      }
      if (opts.length) opts[opts.length - 1].t += ' ' + ln;
      else stemLines.push(ln);
    }
    var stem = stemLines.join('\n').trim();
    if (!stem) return null;
    var type, answer = null, hasAnswer = false, options = [];
    var ansFirst = answerRaw.split('\n')[0] || '';
    if (opts.length >= 2) {
      var letters = ansFirst.replace(/[^A-Ha-h]/g, '').toUpperCase().split('');
      var validKeys = opts.map(function (o) { return o.k; });
      letters = letters.filter(function (x, idx, arr) { return validKeys.indexOf(x) >= 0 && arr.indexOf(x) === idx; }).sort();
      type = explicitType === 'multi' || letters.length > 1 ? 'multi' : 'single';
      if (explicitType === 'single' && letters.length > 1) letters = [letters[0]];
      options = opts.map(function (o) { return { k: o.k, t: String(o.t || '').trim() }; });
      if (letters.length) { answer = letters; hasAnswer = true; }
    } else if (explicitType === 'judge' || /^(正确|错误|对|错|√|×|T|F)$/i.test(ansFirst.trim())) {
      type = 'judge';
      if (/^(正确|对|√|T|true)$/i.test(ansFirst.trim())) { answer = 'T'; hasAnswer = true; }
      else if (/^(错误|错|×|F|false)$/i.test(ansFirst.trim())) { answer = 'F'; hasAnswer = true; }
    } else if (explicitType === 'single' || explicitType === 'multi') {
      // 选项没识别出来，但明确是选择题，仍保留为简答以免丢题
      type = 'short';
    } else {
      type = /计算|求解|试求|求[：:]|已知/.test(stem) ? 'calc' : 'short';
    }
    if (type !== 'single' && type !== 'multi') options = [];
    if (type === 'single' || type === 'multi') {
      if (!hasAnswer) { answer = []; hasAnswer = false; }
    } else if (type === 'judge') {
      // 答案可能写在题干括号里
      if (!hasAnswer) {
        var jm = /[（(]\s*([√✓✔×✗✘])\s*[)）]/.exec(stem);
        if (jm) { answer = /[√✓✔]/.test(jm[1]) ? 'T' : 'F'; hasAnswer = true; stem = stem.replace(jm[0], '（　　）'); }
      }
    } else {
      answer = answerRaw.trim();
      hasAnswer = !!answer;
    }
    return {
      type: type, chapter: '', stem: stem, options: options,
      answer: hasAnswer ? answer : (type === 'short' || type === 'calc' ? '' : null),
      analysis: (analysis || '').trim(), hasAnswer: hasAnswer
    };
  }

  function parseQuestionsFromText(text) {
    var norm = polishOptionLines(normalize(text));
    var Parser = root.QSParser;
    var qs = [];
    if (Parser && typeof Parser.parseText === 'function') {
      try {
        var res = Parser.parseText(norm);
        if (res && res.questions && res.questions.length) qs = res.questions;
      } catch (e) { qs = []; }
    }
    if (!qs.length) {
      // 没有数字题号时，给首行补一个题号再交给解析器
      var lines = norm.split('\n').filter(function (l) { return l.trim(); });
      if (lines.length) {
        var first = lines[0];
        if (!/^\d{1,4}\s*[.．、)）]/.test(first) && !/^【.*】\s*\d/.test(first)) {
          if (/^【\s*(单项选择|多项选择|不定项选择|单选|多选|判断|简答|计算|问答|论述|填空)\s*题?\s*】/.test(first)) {
            var mtag = /^【\s*(单项选择|多项选择|不定项选择|单选|多选|判断|简答|计算|问答|论述|填空)\s*题?\s*】\s*/.exec(first);
            lines[0] = '1. ' + mtag[0].trim() + ' ' + first.slice(mtag[0].length);
          } else {
            lines[0] = '1. ' + first;
          }
          if (Parser && typeof Parser.parseText === 'function') {
            try {
              var res2 = Parser.parseText(lines.join('\n'));
              if (res2 && res2.questions && res2.questions.length) qs = res2.questions;
            } catch (e2) { qs = []; }
          }
        }
      }
    }
    if (!qs.length) {
      var fb = fallbackParse(norm);
      if (fb && fb.stem) {
        fb.id = 'qocr' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
        qs = [fb];
      }
    }
    return { normalized: norm, questions: qs };
  }

  // ---------- 题目 vs 配图 判定 ----------
  function analyze(rawText) {
    var parsed = parseQuestionsFromText(rawText);
    var norm = parsed.normalized;
    var questions = parsed.questions;
    var lines = norm.split('\n').filter(function (l) { return l.trim(); });
    var meaningful = norm.replace(/\s/g, '').length;

    var optionLines = 0, optionContent = 0;
    for (var i = 0; i < lines.length; i++) {
      var om = /^([A-H])[.．、:：)）]\s*(.+)$/.exec(lines[i]);
      if (om && om[2].trim().length >= 1) { optionLines++; optionContent += om[2].replace(/\s/g, '').length; }
    }
    var qnum = /(?:^|\n)\s*(?:第\s*)?\d{1,4}\s*[.．、)）]\s*\S/.test(norm) || /(?:^|\n)\s*第\s*\d{1,4}\s*题/.test(norm);
    var tag = /【\s*(?:单项选择|多项选择|不定项选择|单选|多选|判断|简答|计算|问答|论述|填空)\s*题?\s*】|(?:^|\n)\s*(?:单项选择|多项选择|单选题|多选题|判断题|简答题|计算题)\s*[:：]/.test(norm);
    var ans = /(?:【\s*(?:参考|正确)?\s*答案\s*】|(?:参考|正确)?\s*答案\s*[:：])/.test(norm);
    var ana = /(?:【\s*(?:解析|分析|详解|解答|点评)\s*】|(?:解析|分析|详解|解答|点评)\s*[:：])/.test(norm);
    var bracket = /[（(]\s{0,3}[)）]/.test(norm);
    var cueRe = /(下列|以下|关于|正确的是|错误的是|不正确的是|不属于|属于|说法|描述|叙述|如图|图中|所示|简述|论述|试述|说明|解释|为什么|什么|是否|试求|求解|证明|计算|比较|判断下列|哪一?项|哪一?个)/;
    var strongCueRe = /(下列|以下|正确的是|错误的是|不正确的是|不属于|简述|论述|试述|为什么|是否|试求|求解|证明|计算|比较|判断下列|哪一?项|哪一?个)/;
    var cue = cueRe.test(norm);
    var strongCue = strongCueRe.test(norm);
    var qmark = /[?？]/.test(norm);
    var figCaption = /(?:图|Fig\.?|Figure)\s*([0-9]+|[一二三四五六七八九十]+)/i.exec(norm);
    var figLabel = null;
    if (figCaption) figLabel = '图' + figCaption[1];
    // 图片里去掉图注后剩下的标签文字
    var bodyWithoutCaption = norm.replace(/(?:图|Fig\.?|Figure)\s*[0-9一二三四五六七八九十]+[^\n]*/ig, '').replace(/\s/g, '');

    var reasons = [];
    var optionOk = optionLines >= 2 && optionContent >= 2;
    if (optionOk) reasons.push('检测到 ' + optionLines + ' 个选项');
    if (ans || ana) reasons.push('检测到答案/解析');
    if (qnum) reasons.push('检测到题号');
    if (tag) reasons.push('检测到题型标签');
    if (bracket) reasons.push('检测到答题括号');
    if (cue) reasons.push('检测到题干用语');
    if (figLabel && !optionOk && !ans && !qnum) reasons.push('检测到图题/图注');

    var isQuestion = false;
    if (optionOk) {
      // 有 2 个以上规范选项：只有同时存在题目特征或选项文字足够丰富，才判为题目
      if (cue || ans || ana || qnum || tag || bracket || optionContent >= 10 || questions.length) isQuestion = true;
    }
    if (!isQuestion && (ans || ana) && (qnum || tag || cue || bracket || optionOk)) isQuestion = true;
    if (!isQuestion && tag && (qnum || cue || bracket || optionOk || meaningful >= 8)) isQuestion = true;
    if (!isQuestion && qnum && (cue || optionOk || ans || ana || bracket || qmark || meaningful >= 12)) isQuestion = true;
    if (!isQuestion && cue && (qmark || bracket || meaningful >= 10)) isQuestion = true;
    if (!isQuestion && questions.length && !figCaption) {
      // 解析器产出了带选项/答案的完整题目时，才作为正向证据
      var q0 = questions[0];
      if ((q0.options && q0.options.length >= 2) || q0.hasAnswer) {
        isQuestion = true;
        reasons.push('可解析为完整题目');
      }
    }
    // 只有图注/标签、且没有明确题目特征 → 配图
    if (figCaption && !optionOk && !ans && !ana && !qnum && !tag && !bracket) {
      if (!strongCue && !qmark) isQuestion = false;
      else if (bodyWithoutCaption.length < 2) isQuestion = false;
    }

    var kind = isQuestion ? 'question' : 'figure';
    var confidence;
    if (kind === 'question') {
      var sc = 0.55 + (optionOk ? 0.14 : 0) + (ans ? 0.1 : 0) + (qnum ? 0.06 : 0) + (tag ? 0.06 : 0) + (cue ? 0.05 : 0);
      if (questions.length) sc += 0.06;
      confidence = Math.max(0.6, Math.min(0.99, sc));
    } else {
      confidence = Math.max(0.65, Math.min(0.96, 0.9 - (optionOk ? 0.2 : 0) + (figCaption ? 0.04 : 0)));
    }

    return {
      kind: kind,
      confidence: confidence,
      reasons: reasons,
      figureLabel: figLabel,
      normalized: norm,
      questions: questions,
      stats: { optionLines: optionLines, meaningful: meaningful, hasAnswer: ans || ana }
    };
  }

  // 判断题目文字中是否引用了某张图（如“如图1”“图2所示”“Fig. 1”）
  function figureMentionRegex(figureLabel, rawText) {
    var num = '';
    var m = /([0-9]+|[一二三四五六七八九十]+)/.exec(figureLabel || '');
    if (m) num = m[1];
    if (!num) {
      var mr = /(?:图|Fig\.?|Figure)\s*([0-9]+)/i.exec(rawText || '');
      if (mr) num = mr[1];
    }
    if (!num) return null;
    return new RegExp('(?:图|Fig\\.?|Figure)\\s*0?' + num + '(?![0-9])', 'i');
  }

  function figureMatchesQuestion(figureLabel, rawText, q) {
    var re = figureMentionRegex(figureLabel, rawText);
    if (!re || !q) return false;
    var hay = [q.stem || '', (q.options || []).map(function (o) { return o.t || ''; }).join(' '), q.analysis || ''].join(' ');
    return re.test(hay);
  }

  // ---------- OCR 引擎（Tesseract.js 离线版） ----------
  function workerBaseUrl() {
    try {
      var href = (root.location && root.location.href) || '';
      if (/^https?:/i.test(href)) {
        return href.replace(/[?#].*$/, '').replace(/[^\/]*$/, '') + 'vendor/tesseract';
      }
    } catch (e) { /* ignore */ }
    return 'vendor/tesseract';
  }

  function ensureWorker() {
    if (worker) return Promise.resolve(worker);
    if (workerPromise) return workerPromise;
    if (typeof root.Tesseract === 'undefined') return Promise.reject(new Error('OCR 引擎未加载'));
    var base = workerBaseUrl();
    workerPromise = root.Tesseract.createWorker('chi_sim+eng', 1, {
      workerPath: base + '/worker.min.js',
      corePath: base + '/core',
      langPath: base + '/lang',
      gzip: true,
      logger: function (m) {
        if (progressCb) { try { progressCb(m); } catch (e) {} }
      }
    }).then(function (w) {
      worker = w;
      return w;
    }).catch(function (err) {
      workerPromise = null;
      throw err;
    });
    return workerPromise;
  }

  // 压缩图片：最长边不超过 maxSide，输出 JPEG data URL（用于 OCR 前处理、配图保存）
  function shrinkImage(dataUrl, maxSide, quality) {
    return new Promise(function (resolve) {
      if (!dataUrl || typeof document === 'undefined') { resolve(dataUrl); return; }
      quality = quality || 0.92;
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h || Math.max(w, h) <= maxSide) { resolve(dataUrl); return; }
          var sc = maxSide / Math.max(w, h);
          var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
          var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          resolve(cv.toDataURL('image/jpeg', quality));
        } catch (e) { resolve(dataUrl); }
      };
      img.onerror = function () { resolve(dataUrl); };
      img.src = dataUrl;
    });
  }

  function shrinkForOcr(dataUrl, maxSide) {
    return shrinkImage(dataUrl, maxSide, 0.92);
  }

  function recognize(dataUrl, onProgress) {
    progressCb = onProgress || null;
    return shrinkForOcr(dataUrl, 2000).then(function (ready) {
      return ensureWorker().then(function (w) {
        return w.recognize(ready, {}, { text: true, blocks: false });
      });
    }).then(function (res) {
      return (res && res.data && res.data.text) ? res.data.text : '';
    }).then(function (text) {
      progressCb = null;
      return text;
    }, function (err) {
      progressCb = null;
      throw err;
    });
  }

  root.QSOcr = {
    normalize: normalize,
    analyze: analyze,
    parseQuestionsFromText: parseQuestionsFromText,
    figureMatchesQuestion: figureMatchesQuestion,
    recognize: recognize,
    shrinkForOcr: shrinkForOcr,
    shrinkImage: shrinkImage,
    isWorkerReady: function () { return !!worker; }
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = root.QSOcr; }
})(typeof window !== 'undefined' ? window : globalThis);