/*!
 * 刷题小栈 (Quiz Study App)
 * Copyright (c) 2026 天窗tianchuang. All rights reserved.
 * Licensed under PolyForm Noncommercial 1.0.0 - personal non-commercial use only.
 * 源码公开，仅供个人学习，禁止商用；详见根目录 LICENSE 与 NOTICE。
 */
/* 刷题小栈 App 主逻辑（纯前端，数据保存在本机） */
(function () {
  'use strict';

  var Android = window.Android || null;
  var Parser = window.QSParser;
  var QSOcr = window.QSOcr || null;
  var PDFJS = window.pdfjsLib || null;
  var PDF_BASE = '';
  try { PDF_BASE = new URL('./vendor/pdfjs/', window.location.href).href; } catch (e) { PDF_BASE = 'vendor/pdfjs/'; }
  if (PDFJS && PDFJS.GlobalWorkerOptions) PDFJS.GlobalWorkerOptions.workerSrc = PDF_BASE + 'pdf.worker.min.js';
  var TYPE_NAMES = Parser.TYPE_NAMES;
  var TYPE_SHORT = Parser.TYPE_SHORT;
  var TYPE_ORDER = ['single', 'multi', 'judge', 'short', 'calc'];

  var appEl = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var modalRoot = document.getElementById('modal-root');

  // ================= 工具函数 =================
  function $(sel, el) { return (el || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(ts) { var d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function fmtTime(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtClock(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + ':' + pad2(m) + ':' + pad2(s);
    return pad2(m) + ':' + pad2(s);
  }
  function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m >= 60) return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分钟';
    if (m > 0) return m + ' 分 ' + s + ' 秒';
    return s + ' 秒';
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
  }

  // ================= 图标 =================
  var ICONS = {
    back: '<polyline points="15 18 9 12 15 6"/>',
    right: '<polyline points="9 18 15 12 9 6"/>',
    down: '<polyline points="6 9 12 15 18 9"/>',
    book: '<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    exam: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><polyline points="8 13 10.5 15.5 16 10"/><line x1="8" y1="18" x2="13" y2="18"/>',
    xCircle: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    note: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    order: '<line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><polyline points="4 5 4 15 7 12"/><polyline points="4 15 1 12" transform="translate(3 0)"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    starFill: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    sheet: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    palette: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.75 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-5.5-4.5-10-10-10z"/>',
    font: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
    play: '<polygon points="5 3 19 12 5 21 5 3"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>'
  };
  function icon(name, cls) {
    var fill = (name === 'starFill' || name === 'play') ? ' fill' : '';
    return '<svg class="ic' + (cls ? ' ' + cls : '') + fill + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  // ================= 存储 =================
  var Store = {
    get: function (key) {
      try {
        if (Android && Android.getStore) { var s = Android.getStore(key); return s ? JSON.parse(s) : null; }
        var ls = localStorage.getItem('qs_' + key); return ls ? JSON.parse(ls) : null;
      } catch (e) { return null; }
    },
    set: function (key, val) {
      try {
        var s = JSON.stringify(val);
        if (Android && Android.putStore) { if (Android.putStore(key, s) === false) throw new Error('write failed'); }
        else localStorage.setItem('qs_' + key, s);
        return true;
      } catch (e) { toast('保存失败：存储空间不足'); return false; }
    },
    del: function (key) {
      try {
        if (Android && Android.putStore) { Android.putStore(key, 'null'); }
        else localStorage.removeItem('qs_' + key);
        return true;
      } catch (e) { return false; }
    }
  };

  // 题目配图单独存入 img_ 前缀的存储键，db 只保存图片 ID，避免每次保存题库都重写大段图片数据
  function newImageId() {
    return 'img' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  }
  function saveImageData(dataUrl) {
    if (!dataUrl || dataUrl.indexOf('data:image/') !== 0) return '';
    var id = newImageId();
    if (!Store.set('img_' + id, dataUrl)) return '';
    return id;
  }
  function imageSrc(id) {
    if (!id) return '';
    if (String(id).indexOf('data:image/') === 0) return String(id);
    var s = Store.get('img_' + id);
    return (typeof s === 'string' && s.indexOf('data:image/') === 0) ? s : '';
  }
  function collectImageIds() {
    var set = {};
    db.banks.forEach(function (b) {
      (b.questions || []).forEach(function (q) {
        if (Array.isArray(q.images)) q.images.forEach(function (id) { if (id && String(id).indexOf('data:') !== 0) set[id] = 1; });
      });
    });
    return set;
  }
  // 清理已经不存在的题目所引用的图片文件，释放本机空间
  function pruneImages(oldIds) {
    if (!oldIds) return;
    var now = collectImageIds();
    for (var id in oldIds) { if (!now[id]) Store.del('img_' + id); }
  }
  function exportPayload() {
    var images = {}, seen = {};
    db.banks.forEach(function (b) {
      (b.questions || []).forEach(function (q) {
        if (!Array.isArray(q.images)) return;
        q.images.forEach(function (id) {
          if (!id || seen[id] || String(id).indexOf('data:') === 0) return;
          seen[id] = 1;
          var d = Store.get('img_' + id);
          if (typeof d === 'string' && d.indexOf('data:image/') === 0) images[id] = d;
        });
      });
    });
    return JSON.stringify({ app: '刷题小栈', version: 1, banks: db.banks, images: images });
  }

  // 启动时校验本机数据：旧数据/异常数据自动补齐必要字段，避免个别损坏导致页面报错
  var VALID_TYPES = ['single', 'multi', 'judge', 'short', 'calc'];
  function normalizeLoadedDb(raw) {
    var out = { banks: [] };
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.banks)) return out;
    var stamp = Date.now().toString(36);
    raw.banks.forEach(function (b, bi) {
      if (!b || typeof b !== 'object' || !Array.isArray(b.questions)) return;
      if (!b.id) b.id = 'b' + stamp + '_' + bi;
      if (typeof b.name !== 'string' || !b.name) b.name = '未命名题库';
      var qs = [];
      b.questions.forEach(function (q, qi) {
        if (!q || typeof q !== 'object') return;
        if (!q.id) q.id = 'q' + stamp + '_' + bi + '_' + qi;
        if (VALID_TYPES.indexOf(q.type) < 0) q.type = 'single';
        if (!Array.isArray(q.options)) q.options = [];
        if (typeof q.stem !== 'string') q.stem = q.stem == null ? '' : String(q.stem);
        if (typeof q.analysis !== 'string') q.analysis = q.analysis == null ? '' : String(q.analysis);
        if (!Array.isArray(q.images)) q.images = [];
        qs.push(q);
      });
      b.questions = qs;
      out.banks.push(b);
    });
    return out;
  }
  var db = normalizeLoadedDb(Store.get('db'));
  var defaultSettings = { color: 'blue', dark: false, fontScale: 1, autoNext: false, examAutoNext: true, nextBtnSize: 56, navMode: 'both', studyMode: 'answer', examCfg: null, shuffleOpts: false, bgImage: '', bgDim: 0.72, autoUpdate: true };
  var savedSettings = Store.get('settings');
  if (!savedSettings || typeof savedSettings !== 'object' || Array.isArray(savedSettings)) savedSettings = {};
  var settings = Object.assign({}, defaultSettings, savedSettings);
  db.banks.forEach(ensureProgress);

  var saveTimer = null;
  function saveDB() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { Store.set('db', db); }, 120);
  }
  function saveDBNow() { clearTimeout(saveTimer); Store.set('db', db); }

  function emptyProgress() { return { done: {}, right: {}, wrong: {}, wrongTimes: {}, mastered: {}, fav: {}, notes: {}, exams: [] }; }
  function ensureProgress(bank) {
    if (!bank.progress || typeof bank.progress !== 'object') bank.progress = emptyProgress();
    var p = bank.progress;
    ['done', 'right', 'wrong', 'wrongTimes', 'mastered', 'fav', 'notes'].forEach(function (k) { if (!p[k] || typeof p[k] !== 'object') p[k] = {}; });
    if (!Array.isArray(p.exams)) p.exams = [];
    // 旧数据兼容：v1.0 之前只在 wrong 中记 1，没有累计次数；迁移为至少错 1 次
    Object.keys(p.wrong).forEach(function (qid) {
      if (!(parseInt(p.wrongTimes[qid], 10) > 0)) p.wrongTimes[qid] = 1;
    });
    return p;
  }
  function bumpWrongTimes(p, qid) {
    if (!p.wrongTimes || typeof p.wrongTimes !== 'object') p.wrongTimes = {};
    var cur = parseInt(p.wrongTimes[qid], 10);
    p.wrongTimes[qid] = (cur > 0 ? cur : 0) + 1;
    return p.wrongTimes[qid];
  }
  function wrongTimesOf(p, qid) {
    var n = p && p.wrongTimes ? parseInt(p.wrongTimes[qid], 10) : 0;
    return n > 0 ? n : 0;
  }
  function getBank(id) { for (var i = 0; i < db.banks.length; i++) if (db.banks[i].id === id) return db.banks[i]; return null; }
  function getQ(bank, qid) { for (var i = 0; i < bank.questions.length; i++) if (bank.questions[i].id === qid) return bank.questions[i]; return null; }
  function qTypeLabel(q) { return (q && q.fill) ? '填空题' : TYPE_NAMES[q ? q.type : 'single']; }
  function pctOf(bank) {
    var total = bank.questions.length; if (!total) return 0;
    var done = 0, p = bank.progress;
    for (var i = 0; i < bank.questions.length; i++) if (p.done[bank.questions[i].id]) done++;
    return Math.round(done / total * 100);
  }
  function countValid(bank, map) {
    var n = 0; for (var i = 0; i < bank.questions.length; i++) if (map[bank.questions[i].id]) n++; return n;
  }
  function countNotes(bank) {
    var n = 0, p = bank.progress; for (var k in p.notes) if (p.notes[k] && String(p.notes[k]).trim()) n++; return n;
  }
  function chaptersOf(bank) {
    var list = [], seen = {};
    bank.questions.forEach(function (q) { if (q.chapter && !seen[q.chapter]) { seen[q.chapter] = 1; list.push(q.chapter); } });
    return list;
  }
  function typeCounts(bank) {
    var c = { single: 0, multi: 0, judge: 0, short: 0, calc: 0 };
    bank.questions.forEach(function (q) { c[q.type] = (c[q.type] || 0) + 1; });
    return c;
  }

  function normNextBtnSize(v) {
    v = parseFloat(v);
    if (!(v > 0)) v = 56;
    return Math.min(76, Math.max(40, Math.round(v / 2) * 2));
  }

  function normNavMode(v) {
    return (v === 'button' || v === 'swipe') ? v : 'both';
  }

  function normStudyMode(v) {
    return v === 'recite' ? 'recite' : 'answer';
  }
  function isReciteSession() {
    return !!(session && !session.exam && normStudyMode(session.studyMode) === 'recite');
  }

  function applySettings() {
    document.body.dataset.color = settings.color || 'blue';
    document.body.dataset.dark = settings.dark ? '1' : '0';
    document.documentElement.style.fontSize = (16 * (settings.fontScale || 1)) + 'px';
    // 下一题按钮大小
    var nbs = normNextBtnSize(settings.nextBtnSize);
    document.documentElement.style.setProperty('--next-btn-h', nbs + 'px');
    document.documentElement.style.setProperty('--next-btn-fs', (Math.round(nbs * 0.31 * 10) / 10) + 'px');
    // 切题方式：按钮 / 滑动 / 两者
    document.body.dataset.navmode = normNavMode(settings.navMode);
    // 自定义背景图片 + 遮罩浓淡
    var bg = typeof settings.bgImage === 'string' ? settings.bgImage : '';
    document.body.dataset.bgimg = bg ? '1' : '0';
    var dim = parseFloat(settings.bgDim);
    if (!(dim > 0)) dim = 0.72;
    dim = Math.min(0.95, Math.max(0.3, dim));
    document.documentElement.style.setProperty('--bg-dim', String(dim));
    if (bg) document.documentElement.style.setProperty('--bg-img', 'url("' + bg.replace(/"/g, '%22') + '")');
    else document.documentElement.style.removeProperty('--bg-img');
  }
  applySettings();

  var PRIMARY_HEX = { blue: '#4C7DF6', teal: '#14B8A6', green: '#2EB36B', orange: '#F58B2D', purple: '#7C62F6', pink: '#EF5A8E', cyan: '#0A8FB0', indigo: '#4F46E5', red: '#E5484D', amber: '#D99516', brown: '#A0673F', slate: '#64748B' };

  // ================= 导航 =================
  var navStack = [{ name: 'home' }];
  var session = null;
  var lastResult = null;
  var lastScroll = { key: null, top: 0 };
  var timerId = null;
  var examAutoNextTimer = null;
  var confirmCb = null;
  var editing = null;      // 纠错编辑状态
  
  function currentRoute() { return navStack[navStack.length - 1]; }
  function go(route, replace) {
    if (replace) navStack[navStack.length - 1] = route; else navStack.push(route);
    render();
  }
  function back() {
    if (navStack.length > 1) { navStack.pop(); render(); return true; }
    return false;
  }

  // ================= 弹窗 =================
  var modalOpen = false;
  function openModal(inner, opts) {
    opts = opts || {};
    modalRoot.innerHTML = '<div class="modal-mask" data-act="close-modal" data-mask="' + (opts.maskClose === false ? '0' : '1') + '"></div>' + inner;
    modalRoot.classList.add('open');
    modalOpen = true;
    var body = modalRoot.querySelector('.modal-body');
    if (body) body.scrollTop = 0;
  }
  function closeModal() {
    if (modalRoot.querySelector && modalRoot.querySelector('.img-import-box')) imgImport = null;
    modalRoot.classList.remove('open');
    modalRoot.innerHTML = '';
    modalOpen = false;
    confirmCb = null;
  }
  function modalBox(title, body, opts) {
    opts = opts || {};
    return '<div class="modal-box ' + (opts.sheet ? 'sheet' : '') + '">' +
      (title ? '<div class="modal-title"><span>' + esc(title) + '</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' : '') +
      '<div class="modal-body ' + (opts.pad0 ? 'pad0' : '') + '">' + body + '</div>' +
      (opts.foot || '') + '</div>';
  }
  function openConfirm(title, msg, okText, cancelText, onOk, danger) {
    confirmCb = onOk;
    openModal(modalBox(title,
      '<div style="line-height:1.7">' + esc(msg) + '</div>' +
      '<div style="display:flex;gap:10px;margin-top:18px">' +
      '<button class="btn light" style="flex:1" data-act="close-modal">' + esc(cancelText || '取消') + '</button>' +
      '<button class="btn ' + (danger ? 'danger' : 'primary') + '" style="flex:1" data-act="confirm-ok">' + esc(okText || '确定') + '</button></div>',
      { maskClose: true }));
  }

  // ================= 全局渲染 =================
  function updateStatusBar() {
    if (!Android || !Android.setStatusBar) return;
    var r = currentRoute();
    if (r.name === 'home' || r.name === 'detail') {
      Android.setStatusBar(PRIMARY_HEX[settings.color || 'blue'] || '#4C7DF6', false);
    } else {
      Android.setStatusBar(settings.dark ? '#11131A' : '#FFFFFF', !settings.dark);
    }
  }

  function render(keepScroll) {
    // 重建页面前清理未完成的滑动动画/回弹定时器，避免旧回调作用到新页面或新题目
    clearSwipeTimers();
    swipeTracking = false; swipeDir = 0; swipeStage = null; swipeAnimating = false;
    cancelExamAutoNext();
    var oldEl = appEl.querySelector('.scroll-root');
    if (oldEl) lastScroll = { key: oldEl.dataset.scrollkey || '', top: oldEl.scrollTop };
    var route = currentRoute();
    var html = '';
    try {
      if (route.name === 'home') html = viewHome();
      else if (route.name === 'detail') html = viewDetail(route);
      else if (route.name === 'quiz') html = viewQuiz(route);
      else if (route.name === 'result') html = viewResult(route);
      else if (route.name === 'fav') html = viewFav(route);
      else if (route.name === 'notes') html = viewNotes(route);
      else if (route.name === 'search') html = viewSearch(route);
      else if (route.name === 'settings') html = viewSettings();
      else html = viewHome();
    } catch (err) {
      html = '<div class="page"><div class="page-scroll scroll-root"><div class="empty"><div class="e-title">页面出错了</div><div class="e-desc">' + esc(err && err.message) + '</div><br><button class="btn primary" data-act="go-home">返回首页</button></div></div></div>';
    }
    appEl.innerHTML = html;
    var newEl = appEl.querySelector('.scroll-root');
    if (newEl && keepScroll && newEl.dataset.scrollkey === lastScroll.key) newEl.scrollTop = lastScroll.top;
    updateStatusBar();
    // 计时器
    if (route.name === 'quiz' && session && session.exam && !session.review && !session.submitted) {
      ensureExamTimer();
    } else if (route.name !== 'quiz') {
      stopTimerTick();
    }
  }

  // ================= 首页 =================
  function viewHome() {
    var totalBanks = db.banks.length, totalQ = 0, doneQ = 0;
    db.banks.forEach(function (b) {
      totalQ += b.questions.length;
      for (var i = 0; i < b.questions.length; i++) if (b.progress.done[b.questions[i].id]) doneQ++;
    });
    var cards = '';
    if (!totalBanks) {
      cards = '<div class="empty">' +
        '<div class="e-ico">' + icon('book') + '</div>' +
        '<div class="e-title">还没有题库</div>' +
        '<div class="e-desc">点击上方「导入 Word / PDF 题库」选择 .docx / .pdf 文件，或点「图片识别导入」选择题目截图；自动识别题目、答案和解析，整理成单选、多选、判断、简答、计算五类题。</div>' +
        '</div>';
    } else {
      db.banks.forEach(function (b) {
        var c = typeCounts(b), pct = pctOf(b);
        var chips = '';
        TYPE_ORDER.forEach(function (t) { if (c[t]) chips += '<span class="chip">' + TYPE_SHORT[t] + ' ' + c[t] + '</span>'; });
        cards += '<div class="bank-card" data-act="open-bank" data-id="' + esc(b.id) + '">' +
          '<div class="bank-ico">' + icon('book') + '</div>' +
          '<div class="bank-main">' +
            '<div class="bank-name">' + esc(b.name) + '</div>' +
            '<div class="bank-meta">更新 ' + fmtDate(b.updatedAt || b.createdAt) + ' · 共 ' + b.questions.length + ' 题 · 已学 ' + pct + '%</div>' +
            '<div class="chips">' + chips + '</div>' +
            '<div class="mini-bar"><i style="width:' + pct + '%"></i></div>' +
          '</div>' +
          '<button class="bank-menu" data-act="bank-menu" data-id="' + esc(b.id) + '">⋯</button>' +
          '</div>';
      });
      cards = '<div class="bank-list">' + cards + '</div>';
    }
    return '<div class="page home">' +
      '<div class="scroll-root" data-scrollkey="home" style="flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch">' +
        '<div class="home-hero">' +
          '<div class="hero-top">' +
            '<div><div class="hero-title">刷题小栈</div><div class="hero-sub">导入 Word / PDF / 图片题库 · 自动整理 · 考前高效刷题</div></div>' +
            '<button class="hero-gear" data-act="open-settings">' + icon('gear') + '</button>' +
          '</div>' +
          '<div class="hero-stats">' +
            '<div class="hero-stat"><b>' + totalBanks + '</b><span>题库数</span></div>' +
            '<div class="hero-stat"><b>' + totalQ + '</b><span>题目总数</span></div>' +
            '<div class="hero-stat"><b>' + doneQ + '</b><span>已练题数</span></div>' +
          '</div>' +
          '<div class="import-row">' +
            '<button class="import-btn" data-act="import">' + icon('plus') + ' 导入 Word / PDF 题库</button>' +
            '<button class="import-btn alt" data-act="import-images">' + icon('image') + ' 图片识别导入</button>' +
          '</div>' +
        '</div>' +
        '<div class="home-body">' +
          '<div class="sec-title">我的题库 <small>' + (totalBanks ? '共 ' + totalBanks + ' 个' : '') + '</small></div>' +
          cards +
          '<div class="tips-card" data-act="show-help">' +
            '<div class="t-ico">' + icon('bulb') + '</div>' +
            '<div style="flex:1"><b style="color:var(--text)">题库怎么导入？图片也能识别吗？</b><br>查看 Word / PDF 格式说明与图片识别导入方法</div>' +
            '<div class="t-arrow">' + icon('right') + '</div>' +
          '</div>' +
          '<div class="home-foot">所有数据仅保存在本机，离线可用<br>支持 .docx / .pdf 题库与题目截图识别，配图自动挂到对应题目</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // ================= 题库详情 =================
  function viewDetail(route) {
    var bank = getBank(route.bankId);
    if (!bank) { return '<div class="page"><div class="page-scroll scroll-root"><div class="empty"><div class="e-title">题库不存在</div></div></div></div>'; }
    var p = ensureProgress(bank);
    var total = bank.questions.length;
    var done = countValid(bank, p.done);
    var pct = total ? Math.round(done / total * 100) : 0;
    var wrongN = countValid(bank, p.wrong), masterN = countValid(bank, p.mastered), favN = countValid(bank, p.fav), noteN = countNotes(bank);
    var chs = chaptersOf(bank);
    var C = 2 * Math.PI * 38;
    var off = C * (1 - pct / 100);

    return '<div class="page with-tabbar detail-page">' +
      '<div class="scroll-root" data-scrollkey="detail:' + esc(bank.id) + '" style="flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch">' +
        '<div class="detail-hero">' +
          '<div class="hero-bar">' +
            '<button class="hero-back" data-act="back">' + icon('back') + '</button>' +
            '<div class="hero-bar-title">题库详情</div>' +
            '<div style="width:38px"></div>' +
          '</div>' +
          '<div class="detail-head">' +
            '<div class="detail-head-left">' +
              '<div class="detail-name"><span class="dn-ico">' + icon('book') + '</span><span>' + esc(bank.name) + '</span></div>' +
              '<div class="detail-time">更新时间:' + fmtDate(bank.updatedAt || bank.createdAt) + '</div>' +
            '</div>' +
            '<div class="ring">' +
              '<svg viewBox="0 0 94 94">' +
                '<circle class="ring-track" cx="47" cy="47" r="38" fill="none" stroke-width="9"/>' +
                '<circle class="ring-bar" cx="47" cy="47" r="38" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 47 47)"/>' +
              '</svg>' +
              '<div class="ring-text"><b>' + pct + '%</b><span>学习进度</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="detail-sheet">' +
          '<div class="searchbar">' +
            '<div class="search-input">' + icon('search') + '<input id="searchInput" type="search" placeholder="请输入题干关键词" autocomplete="off"></div>' +
            '<button class="search-btn" data-act="search-detail">搜索</button>' +
          '</div>' +
          '<button class="img-import-entry" data-act="import-images" data-bank="' + esc(bank.id) + '">' +
            '<span class="iie-ico">' + icon('image') + '</span>' +
            '<span class="iie-main"><b>图片识别导入</b><small>题目截图自动转文字，配图自动挂到对应题目</small></span>' +
            '<span class="iie-arrow">' + icon('right') + '</span>' +
          '</button>' +
          '<div class="grid4">' +
            '<button class="gcard gc-exam" data-act="start-mode" data-mode="exam"><span class="gc-ic">' + icon('exam') + '</span><h3>模拟考试</h3></button>' +
            '<button class="gcard gc-wrong" data-act="start-mode" data-mode="wrong"><span class="gc-ic">' + icon('xCircle') + '</span><h3>错题本</h3><span class="gc-sub">' + wrongN + ' 道</span></button>' +
            '<button class="gcard gc-master" data-act="start-mode" data-mode="mastered"><span class="gc-ic">' + icon('zap') + '</span><h3>斩题本</h3><span class="gc-sub">' + masterN + ' 道</span></button>' +
            '<button class="gcard gc-note" data-act="open-notes" data-id="' + esc(bank.id) + '"><span class="gc-ic">' + icon('note') + '</span><h3>笔记本</h3><span class="gc-sub">' + noteN + ' 条</span></button>' +
          '</div>' +
          '<div class="mode-panel">' +
            modeRow('order', '顺序练习', '<b>' + done + '</b> /' + total + ' 已学 · 按题库顺序刷题') +
            modeRow('type', '题型练习', '按题型专项突破（' + typeSummary(bank) + '）') +
            modeRow('random', '随机练习', '优先未答 / 错题 · <b>' + done + '</b> /' + total + ' 已学') +
            modeRow('chapter', '章节练习', chs.length ? chs.length + ' 个章节 · 按章节刷题' : '未识别到章节，将按全部题目练习') +
            modeRow('fav', '收藏练习', '<b>' + favN + '</b> 道 · 你收藏的题目') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="tabbar">' +
        '<button class="tab-item" data-act="open-settings">' + icon('sliders') + '<span>设置与主题</span></button>' +
        '<button class="tab-item" data-act="open-fav" data-id="' + esc(bank.id) + '">' + icon('star') + '<span>收藏</span></button>' +
      '</div>' +
    '</div>';
  }
  function modeRow(mode, name, sub) {
    var ic = { order: 'order', type: 'grid', random: 'shuffle', chapter: 'layers', fav: 'star' }[mode];
    return '<div class="mode-row" data-act="start-mode" data-mode="' + mode + '">' +
      '<div class="mode-ico">' + icon(ic) + '</div>' +
      '<div class="mode-info"><div class="mode-name">' + name + '</div><div class="mode-sub">' + sub + '</div></div>' +
      '<button class="mode-go">开始 ' + icon('right') + '</button>' +
      '</div>';
  }
  function typeSummary(bank) {
    var c = typeCounts(bank), parts = [];
    TYPE_ORDER.forEach(function (t) { if (c[t]) parts.push(TYPE_SHORT[t] + c[t]); });
    return parts.join(' · ');
  }

  // ================= 开始练习 =================
  // 随机练习“记忆”出题：优先未作答和曾答错的题，其次已答对题；每一档内部随机打乱
  function randomPracticePool(bank) {
    var p = ensureProgress(bank), priority = [], rest = [];
    bank.questions.forEach(function (q) {
      if (p.mastered[q.id]) return;
      var unanswered = !p.done[q.id];
      var wrongBefore = !!p.wrong[q.id] || wrongTimesOf(p, q.id) > 0;
      if (unanswered || wrongBefore) priority.push(q);
      else rest.push(q);
    });
    return shuffle(priority).concat(shuffle(rest));
  }
  function poolByMode(bank, mode) {
    var p = bank.progress;
    var all = bank.questions;
    if (mode === 'order') return all.filter(function (q) { return !p.mastered[q.id]; });
    if (mode === 'random') return randomPracticePool(bank);
    if (mode === 'wrong') return all.filter(function (q) { return !!p.wrong[q.id]; });
    if (mode === 'mastered') return all.filter(function (q) { return !!p.mastered[q.id]; });
    if (mode === 'fav') return all.filter(function (q) { return !!p.fav[q.id]; });
    if (mode === 'note') return all.filter(function (q) { return p.notes[q.id] && String(p.notes[q.id]).trim(); });
    return [];
  }
  var MODE_TITLE = { order: '顺序练习', random: '随机练习', wrong: '错题本', mastered: '斩题本', fav: '收藏练习', note: '笔记本' };

  function startSession(bank, qids, opt) {
    opt = opt || {};
    if (!qids || !qids.length) { toast('没有可练习的题目'); return; }
    // 普通练习：若设置中开启了“选择题选项乱序”，为单选/多选题生成乱序副本并重映射答案
    var overrides = opt.qOverrides || null;
    if (!opt.exam && !overrides && settings.shuffleOpts) {
      var ov = {};
      qids.forEach(function (qid) {
        var oq = getQ(bank, qid);
        if (oq && (oq.type === 'single' || oq.type === 'multi') && oq.options && oq.options.length > 1) {
          ov[qid] = shuffledOptionQuestion(oq);
        }
      });
      if (Object.keys(ov).length) overrides = ov;
    }
    session = {
      key: 's' + Date.now() + Math.floor(Math.random() * 1000),
      bankId: bank.id,
      source: opt.source || 'custom',
      title: opt.title || '练习',
      qids: qids.slice(),
      idx: opt.idx || 0,
      exam: !!opt.exam,
      review: false,
      studyMode: normStudyMode(opt.studyMode || settings.studyMode),
      lockMode: !!opt.lockMode,
      fromResult: !!opt.fromResult,
      timeLimit: opt.timeLimit || 0,
      endAt: opt.exam ? (Date.now() + (opt.timeLimit || 0) * 1000) : 0,
      startTime: Date.now(),
      answers: {},
      submitted: false,
      config: opt.config || null,
      qOverrides: overrides
    };
    if (session.idx < 0) session.idx = 0;
    go({ name: 'quiz' });
  }

  function wrongBucketCounts(bank) {
    var p = ensureProgress(bank), map = {}, max = 0, total = 0;
    bank.questions.forEach(function (q) {
      var n = wrongTimesOf(p, q.id);
      if (n > 0) { map[n] = (map[n] || 0) + 1; total++; if (n > max) max = n; }
    });
    return { map: map, max: max, total: total };
  }

  function wrongEmptyTip() { toast('错题本是空的，去练习中答错的题会自动收录到这里'); }

  function openWrongBookSheet(bank) {
    if (!bank) return;
    var p = ensureProgress(bank);
    var activeN = poolByMode(bank, 'wrong').length;
    var bk = wrongBucketCounts(bank);
    var topN = Math.max(4, bk.max);
    var cells = '';
    for (var n = 1; n <= topN; n++) {
      var cnt = bk.map[n] || 0;
      cells += '<button class="wb-count-btn' + (cnt ? '' : ' empty') + '" data-act="wrong-times-go" data-n="' + n + '">' +
        '<b>错' + n + '次</b><span>' + (cnt ? cnt + ' 道题' : '暂无') + '</span></button>';
    }
    var inner = '<div class="modal-box sheet wb-sheet">' +
      '<div class="modal-title"><span>错题本</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
      '<div class="modal-body wb-body">' +
        '<div class="wb-summary">当前错题本共 <b>' + activeN + '</b> 道错题' +
          (bk.total > activeN ? ' · 累计错题 <b>' + bk.total + '</b> 道' : '') + '</div>' +
        '<div class="wb-choice-row">' +
          '<button class="wb-choice wb-recite" data-act="wrong-choice" data-v="recite">' + icon('eye') + '<b>背题模式</b><span>直接看答案和解析</span></button>' +
          '<button class="wb-choice wb-answer" data-act="wrong-choice" data-v="answer">' + icon('checkCircle') + '<b>答题模式</b><span>作答后判对错</span></button>' +
          '<button class="wb-choice wb-times on" data-act="wrong-times" data-v="times">' + icon('grid') + '<b>错题次数</b><span>按累计错误次数分组</span></button>' +
        '</div>' +
        '<div class="wb-times-head"><b>' + icon('xCircle') + ' 错题次数</b><span>点击「错N次」开始练习，进入后可切换背题 / 答题模式</span></div>' +
        '<div class="wb-count-grid">' + cells + '</div>' +
        '<div class="wb-times-note">' + icon('info') + ' 每答错一次记 1 次（练习与考试均计入）；答对后会移出错题本，但历史错误次数仍保留。</div>' +
      '</div></div>';
    openModal(inner, { maskClose: true });
  }

  function handleStartMode(bank, mode) {
    if (mode === 'type') { openTypeSheet(bank); return; }
    if (mode === 'chapter') { openChapterSheet(bank); return; }
    if (mode === 'exam') { openExamCfg(bank); return; }
    if (mode === 'wrong') { openWrongBookSheet(bank); return; }
    var qs = poolByMode(bank, mode).map(function (q) { return q.id; });
    if (!qs.length) {
      var tips = { wrong: '错题本是空的，去练习中答错的题会自动收录到这里', mastered: '斩题本是空的，刷题时点「斩题」即可把已掌握的题收录到这里', fav: '还没有收藏题目，刷题时点「收藏」即可加入', note: '还没有笔记，刷题时点「笔记」记录易错点' };
      toast(tips[mode] || '没有可练习的题目');
      return;
    }
    startSession(bank, qs, { source: mode, title: MODE_TITLE[mode] });
  }

  function openTypeSheet(bank) {
    var c = typeCounts(bank), p = bank.progress;
    var body = '<div class="modal-title"><span>题型练习</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div><div class="modal-body pad0" style="padding-top:0">';
    TYPE_ORDER.forEach(function (t) {
      var list = bank.questions.filter(function (q) { return q.type === t && !p.mastered[q.id]; });
      var doneN = 0; list.forEach(function (q) { if (p.done[q.id]) doneN++; });
      var icons = { single: 'checkCircle', multi: 'grid', judge: 'shield', short: 'note', calc: 'sliders' };
      body += '<button class="sheet-row ' + (c[t] ? '' : 'disabled') + '" data-act="type-go" data-type="' + t + '">' +
        '<div class="sr-ico">' + icon(icons[t]) + '</div>' +
        '<div class="sr-main"><div class="sr-title">' + TYPE_NAMES[t] + '</div><div class="sr-sub">已练 ' + doneN + ' / ' + (list.length || c[t]) + ' 题</div></div>' +
        '<span class="sr-count">' + c[t] + ' 题</span><span class="sr-arrow">' + icon('right') + '</span></button>';
    });
    body += '</div>';
    openModal('<div class="modal-box sheet">' + body + '</div>', { maskClose: true });
  }

  function openChapterSheet(bank) {
    var chs = chaptersOf(bank), p = bank.progress;
    var body = '<div class="modal-title"><span>章节练习</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div><div class="modal-body pad0">';
    var hasEmpty = bank.questions.some(function (q) { return !q.chapter; });
    var all = chs.slice(); if (hasEmpty) all.push('');
    all.forEach(function (ch) {
      var list = bank.questions.filter(function (q) { return (q.chapter || '') === ch && !p.mastered[q.id]; });
      var doneN = 0; list.forEach(function (q) { if (p.done[q.id]) doneN++; });
      body += '<button class="sheet-row" data-act="chapter-go" data-chapter="' + esc(ch) + '">' +
        '<div class="sr-ico">' + icon('layers') + '</div>' +
        '<div class="sr-main"><div class="sr-title">' + esc(ch || '未分章节') + '</div><div class="sr-sub">已练 ' + doneN + ' / ' + list.length + ' 题</div></div>' +
        '<span class="sr-count">' + list.length + '</span><span class="sr-arrow">' + icon('right') + '</span></button>';
    });
    if (!all.length) body += '<div class="empty" style="padding:30px"><div class="e-desc">题库中没有题目</div></div>';
    body += '</div>';
    openModal('<div class="modal-box sheet">' + body + '</div>', { maskClose: true });
  }

  // ================= 自定义考试（自选题型 / 题量 / 分值 / 时长 / 选项乱序） =================
  var examDraft = null;
  var examSelectedPlanId = '';
  var examPlanNaming = false;
  var examPlanNameVal = '';
  var EXAM_MAX_PLANS = 20;
  var EXAM_DEFAULT_SCORES = { single: 2, multi: 3, judge: 1, short: 10, calc: 10 };
  function normExamScore(v, t) {
    var n = parseFloat(v);
    if (!(n > 0)) n = EXAM_DEFAULT_SCORES[t] || 2;
    return Math.min(100, Math.max(0.5, Math.round(n * 10) / 10));
  }
  function normalizeExamScores(raw, legacyPer) {
    var out = {}, lp = parseFloat(legacyPer);
    TYPE_ORDER.forEach(function (t) {
      var hasRaw = raw && typeof raw === 'object' && typeof raw[t] !== 'undefined';
      var v = hasRaw ? raw[t] : ((lp > 0) ? lp : EXAM_DEFAULT_SCORES[t]);
      out[t] = normExamScore(v, t);
    });
    return out;
  }
  function applyExamCfgToDraft(raw, bank) {
    raw = (raw && typeof raw === 'object') ? raw : {};
    var c = typeCounts(bank);
    var counts = {};
    TYPE_ORDER.forEach(function (t) {
      var avail = c[t] || 0;
      var v = (raw.counts && typeof raw.counts[t] === 'number') ? raw.counts[t] : avail;
      v = Math.round(v);
      if (!(v >= 0)) v = 0;
      counts[t] = Math.min(avail, v);
    });
    var scores = {};
    TYPE_ORDER.forEach(function (t) {
      var sv = (raw.scores && typeof raw.scores === 'object' && typeof raw.scores[t] !== 'undefined') ? raw.scores[t] : EXAM_DEFAULT_SCORES[t];
      scores[t] = normExamScore(sv, t);
    });
    var minutes = parseInt(raw.minutes, 10);
    if (!(minutes > 0)) minutes = 60;
    minutes = Math.min(300, Math.max(1, minutes));
    return { counts: counts, scores: scores, minutes: minutes, shuffleOpts: raw.shuffleOpts !== false };
  }
  function examSnapshot() {
    var counts = {}, scores = {};
    TYPE_ORDER.forEach(function (t) { counts[t] = examDraft.counts[t] || 0; scores[t] = examDraft.scores[t]; });
    return { counts: counts, scores: scores, minutes: examDraft.minutes, shuffleOpts: !!examDraft.shuffleOpts };
  }
  function examPlans() {
    if (!Array.isArray(settings.examPlans)) settings.examPlans = [];
    return settings.examPlans;
  }
  function findExamPlan(id) {
    if (!id) return null;
    var ps = examPlans();
    for (var i = 0; i < ps.length; i++) if (ps[i] && ps[i].id === id) return ps[i];
    return null;
  }
  function sameExamCfg(a, b) {
    if (!a || !b) return false;
    if ((a.shuffleOpts !== false) !== (b.shuffleOpts !== false)) return false;
    if ((parseInt(a.minutes, 10) || 0) !== (parseInt(b.minutes, 10) || 0)) return false;
    for (var i = 0; i < TYPE_ORDER.length; i++) {
      var t = TYPE_ORDER[i];
      var ac = (a.counts && typeof a.counts[t] === 'number') ? a.counts[t] : 0;
      var bc = (b.counts && typeof b.counts[t] === 'number') ? b.counts[t] : 0;
      if (ac !== bc) return false;
      if (Math.abs(normExamScore(a.scores ? a.scores[t] : null, t) - normExamScore(b.scores ? b.scores[t] : null, t)) > 1e-6) return false;
    }
    return true;
  }
  function loadExamDraft(bank) {
    // 下次考试默认沿用「上次考试时的方案」；没有考试记录时再用上次草稿/默认配置
    var saved = (settings.examLastCfg && typeof settings.examLastCfg === 'object') ? settings.examLastCfg
      : ((settings.examCfg && typeof settings.examCfg === 'object') ? settings.examCfg : {});
    examDraft = applyExamCfgToDraft(saved, bank);
    examPlanNaming = false;
    examPlanNameVal = '';
    examSelectedPlanId = '';
    var ps = examPlans();
    for (var i = 0; i < ps.length; i++) {
      if (ps[i] && sameExamCfg(ps[i], examDraft)) { examSelectedPlanId = ps[i].id; break; }
    }
    return examDraft;
  }
  function examDraftTotal() {
    var n = 0; TYPE_ORDER.forEach(function (t) { n += examDraft.counts[t] || 0; });
    return n;
  }
  function saveExamDraft() {
    examPlanNaming = false;
    settings.examCfg = examSnapshot();
    Store.set('settings', settings);
  }
  function fmtScoreNum(x) { return (Math.round(x * 10) / 10).toString(); }
  function examSumHtml() {
    var n = examDraftTotal();
    if (!n) return '<div class="exam-sum-main warn">请至少选择一种题型和题量</div>';
    var totalScore = 0, parts = [];
    TYPE_ORDER.forEach(function (t) {
      var cnt = examDraft.counts[t] || 0;
      if (cnt > 0) {
        totalScore += cnt * examDraft.scores[t];
        parts.push(TYPE_SHORT[t] + ' ' + cnt + '×' + fmtScoreNum(examDraft.scores[t]) + '分');
      }
    });
    return '<div class="exam-sum-main">共 <b>' + n + '</b> 题 · 满分 <b>' + fmtScoreNum(totalScore) + '</b> 分 · 限时 <b>' + examDraft.minutes + '</b> 分钟' + (examDraft.shuffleOpts ? ' · 选项乱序' : '') + '</div>' +
      '<div class="exam-sum-sub">' + parts.join(' · ') + '</div>';
  }
  function updateExamSum() {
    var el = document.getElementById('examSum');
    if (el && examDraft) el.innerHTML = examSumHtml();
  }

  function openExamCfg(bank) {
    loadExamDraft(bank);
    renderExamCfg(bank);
  }
  function examPlanSectionHtml() {
    var ps = examPlans();
    var sel = findExamPlan(examSelectedPlanId);
    var dirty = sel && !sameExamCfg(sel, examDraft);
    var html = '<div class="cfg-card cfg-plan-card">';
    if (!ps.length) {
      html += '<div class="plan-empty">还没有保存的方案。设置好题量、分值后，点右上角「＋ 保存为方案」。</div>';
    } else {
      html += '<div class="plan-chips">' + ps.map(function (p) {
        return '<button class="plan-chip' + (p.id === examSelectedPlanId ? ' on' : '') + '" data-act="exam-plan-pick" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>';
      }).join('') + '</div>';
    }
    if (examPlanNaming) {
      html += '<div class="plan-name-row">' +
        '<input id="examPlanName" class="plan-name-input" type="text" maxlength="16" placeholder="方案名称（最多16字）" value="' + esc(examPlanNameVal) + '">' +
        '<button class="cfg-mini on" data-act="exam-plan-confirm">保存</button>' +
        '<button class="cfg-mini" data-act="exam-plan-cancel">取消</button>' +
      '</div><div class="plan-note">同名方案会被覆盖；保存后可在下次考试直接选择。</div>';
    } else if (sel) {
      html += '<div class="plan-cur"><span>当前方案：<b>' + esc(sel.name) + '</b>' + (dirty ? ' <em>已调整，未更新</em>' : '') + '</span>' +
        '<span class="plan-cur-btns">' +
          (dirty ? '<button class="cfg-mini on" data-act="exam-plan-update">更新方案</button>' : '') +
          '<button class="cfg-mini plan-del" data-act="exam-plan-del">删除</button>' +
        '</span></div>';
    } else if (ps.length) {
      html += '<div class="plan-note">点选上面的方案可一键载入；也可以保存当前设置为新方案。</div>';
    }
    html += '</div>';
    return html;
  }
  function renderExamCfg(bank) {
    var c = typeCounts(bank), d = examDraft;
    var icons = { single: 'checkCircle', multi: 'grid', judge: 'shield', short: 'note', calc: 'sliders' };
    var rows = '<div class="cfg-score-head"><span>题目类型</span><span>题数</span><span>单题分数</span></div>';
    TYPE_ORDER.forEach(function (t) {
      var avail = c[t] || 0, v = d.counts[t] || 0, sv = d.scores[t];
      rows += '<div class="cfg-row cfg-score-row' + (avail ? '' : ' disabled') + '">' +
        '<div class="cfg-name">' + icon(icons[t]) + '<span>' + TYPE_NAMES[t] + '<small>题库 ' + avail + ' 题</small></span></div>' +
        '<input class="cfg-num cfg-num-cell" type="number" inputmode="numeric" min="0" max="' + avail + '" value="' + v + '" data-examcfg="count" data-type="' + t + '"' + (avail ? '' : ' disabled') + '>' +
        '<input class="cfg-num cfg-num-cell" type="number" inputmode="decimal" min="0.5" max="100" step="0.5" value="' + fmtScoreNum(sv) + '" data-examcfg="score" data-type="' + t + '"' + (avail ? '' : ' disabled') + '>' +
      '</div>';
    });
    var inner = '<div class="modal-box sheet exam-cfg-box">' +
      '<div class="modal-title"><span>自定义考试</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
      '<div class="modal-body exam-cfg-body">' +
        '<div class="cfg-sec-title">考试方案<span class="cfg-mini-btns"><button class="cfg-mini" data-act="exam-plan-save">＋ 保存为方案</button></span></div>' +
        examPlanSectionHtml() +
        '<div class="cfg-sec-title">题型、题量与分值<span class="cfg-mini-btns"><button class="cfg-mini" data-act="exam-cfg-all">全选</button><button class="cfg-mini" data-act="exam-cfg-none">清空</button></span></div>' +
        '<div class="cfg-card cfg-score-card">' + rows + '</div>' +
        '<div class="cfg-tip">每种题型可分别设置「单题分数」；满分 = 各题型 题数 × 单题分数 之和，答对一题得该题型对应的分值。</div>' +
        '<div class="cfg-sec-title">时间</div>' +
        '<div class="cfg-card"><div class="cfg-row">' +
          '<div class="cfg-name">' + icon('clock') + '<span>考试时长<small>倒计时结束自动交卷</small></span></div>' +
          '<div class="cfg-step"><button class="cfg-btn" data-act="exam-cfg-field-dec" data-field="minutes">−</button>' +
            '<input class="cfg-num cfg-num-wide" type="number" inputmode="numeric" min="1" max="300" value="' + d.minutes + '" data-examcfg="minutes">' +
            '<button class="cfg-btn" data-act="exam-cfg-field-inc" data-field="minutes">+</button><span class="cfg-unit">分钟</span></div>' +
        '</div>' +
        '<div class="cfg-chips">' + [30, 60, 90, 120].map(function (m) { return '<button class="ans-chip ' + (d.minutes === m ? 'on' : '') + '" data-act="exam-cfg-min" data-v="' + m + '">' + m + ' 分钟</button>'; }).join('') + '</div></div>' +
        '<div class="cfg-sec-title">选项乱序</div>' +
        '<div class="cfg-card"><div class="cfg-row">' +
          '<div class="cfg-name">' + icon('shuffle') + '<span>打乱选项顺序<small>仅打乱单选题、多选题的选项（A/B/C/D 重新编号），每次考试顺序不同；题干顺序本身随机组卷</small></span></div>' +
          '<button class="switch ' + (d.shuffleOpts ? 'on' : '') + '" data-act="exam-cfg-shuffle"></button>' +
        '</div></div>' +
        '<div class="exam-sum" id="examSum">' + examSumHtml() + '</div>' +
        '<button class="btn primary block" style="margin-top:12px" data-act="exam-go">开始考试</button>' +
      '</div></div>';
    openModal(inner, { maskClose: true });
  }

  // 生成“选项乱序”后的题目副本：重新编号 A/B/C/D，并把答案映射到新编号
  function shuffledOptionQuestion(q) {
    var n = q.options.length;
    var order = [];
    for (var i = 0; i < n; i++) order.push(i);
    order = shuffle(order);
    var same = true;
    for (i = 0; i < n; i++) if (order[i] !== i) { same = false; break; }
    if (same) order = order.slice(1).concat(order[0]);
    var map = {}, opts = [];
    for (i = 0; i < n; i++) {
      var orig = q.options[order[i]];
      var nk = String.fromCharCode(65 + i);
      map[orig.k] = nk;
      opts.push({ k: nk, t: orig.t });
    }
    var ans;
    if (Array.isArray(q.answer)) ans = q.answer.map(function (k) { return map[k]; }).filter(Boolean).sort();
    else ans = map[q.answer] || q.answer;
    return { id: q.id, type: q.type, chapter: q.chapter, stem: q.stem, options: opts, answer: ans, hasAnswer: q.hasAnswer, analysis: q.analysis, fill: q.fill, images: q.images };
  }

  function startExam(bank, cfg) {
    cfg = cfg || {};
    var scores = normalizeExamScores(cfg.scores, cfg.perScore);
    var minutes = parseInt(cfg.minutes, 10);
    if (!(minutes > 0)) minutes = 60;
    minutes = Math.min(300, Math.max(1, minutes));
    var shuffleOpts = cfg.shuffleOpts !== false;
    var qids = [];
    if (cfg.counts && typeof cfg.counts === 'object') {
      TYPE_ORDER.forEach(function (t) {
        var want = cfg.counts[t] || 0;
        if (!(want > 0)) return;
        var pool = bank.questions.filter(function (q) { return q.type === t; }).map(function (q) { return q.id; });
        qids = qids.concat(shuffle(pool).slice(0, want));
      });
      // 按题型顺序出题：单选 → 多选 → 判断 → 简答 → 计算（同一题型内部仍随机抽题）
    } else {
      // 兼容旧配置：随机抽题后按题型顺序排列
      var total = bank.questions.length;
      var n = cfg.count === 'all' ? total : Math.min(+cfg.count || total, total);
      qids = shuffle(bank.questions.map(function (q) { return q.id; })).slice(0, n);
      qids.sort(function (a, b) {
        var qa = getQ(bank, a), qb = getQ(bank, b);
        return TYPE_ORDER.indexOf(qa ? qa.type : '') - TYPE_ORDER.indexOf(qb ? qb.type : '');
      });
    }
    if (!qids.length) { toast('没有可考试的题目'); return; }
    var overrides = null;
    if (shuffleOpts) {
      overrides = {};
      qids.forEach(function (qid) {
        var q = getQ(bank, qid);
        if (q && (q.type === 'single' || q.type === 'multi') && q.options && q.options.length > 1) {
          overrides[qid] = shuffledOptionQuestion(q);
        }
      });
      if (!Object.keys(overrides).length) overrides = null;
    }
    startSession(bank, qids, {
      exam: true, title: '自定义考试', source: 'exam', timeLimit: minutes * 60,
      qOverrides: overrides,
      config: { custom: true, scores: scores, minutes: minutes, shuffleOpts: shuffleOpts, counts: cfg.counts || null }
    });
  }

  // ================= 会话辅助 =================
  function curBank() { return session ? getBank(session.bankId) : null; }
  function sessionQ(qid) {
    var b = curBank(); if (!b) return null;
    if (session && session.qOverrides && session.qOverrides[qid]) return session.qOverrides[qid];
    return getQ(b, qid);
  }
  function curQ() { return session ? sessionQ(session.qids[session.idx]) : null; }
  function ensureAns(qid) {
    if (!session.answers[qid]) session.answers[qid] = { sel: null, submitted: false, correct: null, revealed: false, draft: '' };
    var a = session.answers[qid];
    if (a.revealed === undefined) a.revealed = false;
    if (a.draft === undefined) a.draft = '';
    return a;
  }
  function gradeChoice(q, sel) {
    if (q.type === 'judge') { if (!q.answer) return null; if (!sel) return false; return sel === q.answer; }
    if (!q.answer || !q.answer.length) return null;
    if (!sel || !sel.length) return false;
    var a = sel.slice().sort().join(''), b = q.answer.slice().sort().join('');
    return a === b;
  }
  function answerText(q) {
    if (Array.isArray(q.answer)) return q.answer.join('') || '—';
    if (q.type === 'judge') return q.answer === 'T' ? '正确' : q.answer === 'F' ? '错误' : '—';
    return q.answer || '';
  }
  function userAnswerText(q, ans) {
    if (q.type === 'judge') return ans.sel === 'T' ? '正确' : ans.sel === 'F' ? '错误' : '';
    if (q.type === 'single' || q.type === 'multi') return (ans.sel || []).join('');
    return '';
  }
  function recordResult(q, correct) {
    if (correct === null || correct === undefined) return;
    var bank = curBank(); if (!bank) return;
    var p = ensureProgress(bank);
    p.done[q.id] = 1;
    if (correct) {
      p.right[q.id] = 1;
      delete p.wrong[q.id];
    } else {
      delete p.right[q.id];
      p.wrong[q.id] = 1;
      bumpWrongTimes(p, q.id);
      if (session && session.source === 'mastered') delete p.mastered[q.id];
    }
    saveDB();
  }
  function maybeAutoNext() {
    if (!settings.autoNext || !session || session.exam || session.review || isReciteSession()) return;
    var key = session.key, idx = session.idx;
    setTimeout(function () {
      if (session && session.key === key && session.idx === idx && !session.review && !session.exam) {
        var q = curQ(); if (!q) return;
        var a = session.answers[q.id];
        if (a && a.correct === true) nextQuestion();
      }
    }, 520);
  }
  function cancelExamAutoNext() {
    if (examAutoNextTimer) { clearTimeout(examAutoNextTimer); examAutoNextTimer = null; }
  }
  // 模拟考试：单选题、判断题答完自动跳下一题（仅考试中且设置开启时生效）
  function maybeExamAutoNext() {
    if (settings.examAutoNext === false) return;
    if (!session || !session.exam || session.review) return;
    var q = curQ(); if (!q) return;
    if (q.type !== 'single' && q.type !== 'judge') return;
    var a = session.answers[q.id];
    if (!a) return;
    if (q.type === 'single' && !(a.sel && a.sel.length)) return;
    if (q.type === 'judge' && !a.sel) return;
    cancelExamAutoNext();
    var key = session.key, idx = session.idx;
    examAutoNextTimer = setTimeout(function () {
      examAutoNextTimer = null;
      if (!session || session.key !== key || session.idx !== idx || session.review || !session.exam) return;
      if (settings.examAutoNext === false) return;
      // 最后一题不自动跳（避免直接弹出交卷确认）
      if (idx < session.qids.length - 1) { session.idx++; render(false); }
    }, 420);
  }
  function prevQuestion() {
    if (!session) return;
    cancelExamAutoNext();
    if (session.idx > 0) { session.idx--; render(false); }
  }

  function nextQuestion() {
    if (!session) return;
    cancelExamAutoNext();
    if (session.idx < session.qids.length - 1) { session.idx++; render(false); return; }
    if (session.source === 'examwrong') {
      if (!back()) { navStack = [{ name: 'home' }, { name: 'result' }]; render(); }
      return;
    }
    if (session.review) { back(); return; }
    if (session.exam) { openExamConfirm(); return; }
    finishPractice();
  }

  // ================= 计时器 =================
  function stopTimerTick() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function ensureExamTimer() {
    if (!session || !session.exam || session.submitted) return;
    if (!session.endAt) session.endAt = Date.now() + (session.timeLimit || 0) * 1000;
    var el = document.getElementById('examTimer');
    if (el) { var r0 = Math.max(0, Math.round((session.endAt - Date.now()) / 1000)); el.textContent = fmtClock(r0); el.style.color = r0 <= 60 ? 'var(--err)' : ''; }
    if (timerId) return;
    timerId = setInterval(function () {
      if (!session || !session.exam || session.submitted) { stopTimerTick(); return; }
      var rem = Math.max(0, Math.round((session.endAt - Date.now()) / 1000));
      var e2 = document.getElementById('examTimer');
      if (e2) { e2.textContent = fmtClock(rem); e2.style.color = rem <= 60 ? 'var(--err)' : ''; }
      if (rem <= 0) { stopTimerTick(); submitExam(true); }
    }, 500);
  }

  // ================= 练习页 =================
  // 生成指定题号（idx）的题卡内部 HTML，供当前题与左右相邻题共用
  function quizCardInner(bank, idx) {
    var n = session.qids.length;
    var q = sessionQ(session.qids[idx]);
    if (!q) return '';
    var ans = ensureAns(q.id);
    var p = ensureProgress(bank);
    var isExam = session.exam && !session.review;
    var isRecite = !isExam && normStudyMode(session.studyMode) === 'recite';
    var graded = session.review || (!isExam && (ans.submitted || isRecite));
    var hasAns = !!q.hasAnswer;
    var bodyHtml = '';

    if (q.type === 'single' || q.type === 'multi') {
      var correctKeys = Array.isArray(q.answer) ? q.answer : [];
      var sel = ans.sel || [];
      bodyHtml += '<div class="options">';
      q.options.forEach(function (o) {
        var isSel = sel.indexOf(o.k) >= 0;
        var isCorrect = correctKeys.indexOf(o.k) >= 0;
        var cls = '';
        if (graded && hasAns) {
          if (isRecite) {
            cls = isCorrect ? 'correct' : 'dim';
          } else {
            if (isCorrect) cls = 'correct';
            else if (isSel) cls = 'wrong';
            else cls = 'dim';
          }
        } else if (isSel) cls = 'selected';
        var interactive = !graded;
        var actAttr = interactive ? ' data-act="select-opt" data-k="' + o.k + '"' : '';
        var mark = '';
        if (cls === 'correct') mark = icon('check');
        else if (cls === 'wrong') mark = icon('x');
        bodyHtml += '<div class="opt ' + cls + '"' + actAttr + '>' +
          '<span class="opt-key">' + o.k + '</span>' +
          '<span class="opt-text">' + esc(o.t) + '</span>' +
          '<span class="opt-mark">' + mark + '</span></div>';
      });
      bodyHtml += '</div>';
      if (!graded && !isExam && q.type === 'multi') {
        var canSubmit = sel.length > 0;
        bodyHtml += '<button class="btn primary block" style="margin-top:14px" data-act="submit-multi" ' + (canSubmit ? '' : 'disabled') + '>提交答案</button>';
      }
    } else if (q.type === 'judge') {
      var jc = graded && hasAns ? (q.answer === 'T' ? 't' : q.answer === 'F' ? 'f' : '') : '';
      function judgeCls(v) {
        var base = '';
        var isSel = ans.sel === v;
        if (graded && hasAns) {
          if (isRecite) {
            base = q.answer === v ? 'correct' : 'dim';
          } else {
            if (q.answer === v) base = 'correct';
            else if (isSel) base = 'wrong';
            else base = 'dim';
          }
        } else if (isSel) base = 'selected ' + (v === 'T' ? 't' : 'f');
        return base + (isExam ? ' ' + (v === 'T' ? 't' : 'f') : '');
      }
      var interact = (isExam || (!graded));
      bodyHtml += '<div class="judge-btns">' +
        '<button class="judge-btn ' + judgeCls('T') + '" ' + (interact ? 'data-act="judge-tap" data-v="T"' : '') + '>' + icon('check') + ' 正确</button>' +
        '<button class="judge-btn ' + judgeCls('F') + '" ' + (interact ? 'data-act="judge-tap" data-v="F"' : '') + '>' + icon('x') + ' 错误</button>' +
        '</div>';
    } else {
      // 简答 / 计算
      bodyHtml += '<div class="subj-area">';
      if (isExam) {
        bodyHtml += '<textarea data-draft="1" placeholder="在这里作答（简答/计算题可写出关键步骤，交卷后对照参考答案自评）">' + esc(ans.draft || '') + '</textarea>';
        bodyHtml += '<div class="subj-tip">本题为' + qTypeLabel(q) + '，交卷后对照参考答案自评得分</div>';
      } else if (session.review) {
        if (ans.draft && ans.draft.trim()) {
          bodyHtml += '<div class="analysis" style="margin-top:12px"><div class="ana-title">我的作答</div><div class="ana-body">' + esc(ans.draft) + '</div></div>';
        }
        if (!ans.submitted) bodyHtml += '<div class="subj-tip" style="margin-top:8px">本题为主观题，请在成绩页完成自评</div>';
      } else if (isRecite) {
        // 背题模式：直接展示参考答案，无需作答
      } else if (!ans.revealed && !ans.submitted) {
        bodyHtml += '<textarea data-draft="1" placeholder="可以先在心里或纸上作答，再查看参考答案（输入内容仅作记录，不参与判分）">' + esc(ans.draft || '') + '</textarea>';
        bodyHtml += '<div class="subj-tip">简答/计算题不自动判分，请对照参考答案自评</div>';
        bodyHtml += '<div class="subj-actions"><button class="btn primary block" data-act="reveal-answer">查看参考答案</button></div>';
      }
      if (!isExam && (session.review || ans.revealed || ans.submitted || isRecite)) {
        // 答案解析区（已揭示 / 已提交 / 回看 / 背题模式）
        bodyHtml += '<div class="answer-box ' + (hasAns ? '' : 'missing') + '">' +
          '<div class="ab-title">' + icon(hasAns ? 'checkCircle' : 'info') + (hasAns ? '参考答案' : '未识别到参考答案') + '</div>' +
          '<div class="ab-body">' + (hasAns ? esc(q.answer) : '本题库文档中未找到这道题的答案，可点击下方「纠错」手动补充。') + '</div></div>';
        if (hasAns && !ans.submitted && !session.review && !isRecite) {
          bodyHtml += '<div class="subj-tip" style="text-align:center;margin-top:12px">对照参考答案，你的作答是否正确？</div>' +
            '<div class="subj-actions">' +
            '<button class="btn ghost" data-act="self-grade" data-ok="0">' + icon('x') + ' 我答错了</button>' +
            '<button class="btn primary" data-act="self-grade" data-ok="1">' + icon('check') + ' 我答对了</button>' +
            '</div>';
        }
      }
      bodyHtml += '</div>';
    }

    // 反馈与解析
    if (!isExam) {
      if (isRecite) {
        // 背题模式：直接展示正确答案与解析，不判对错、不计入答题记录
        if (q.type !== 'short' && q.type !== 'calc') {
          if (!hasAns) {
            bodyHtml += '<div class="feedback info"><div class="fb-ic">' + icon('info') + '</div><div class="fb-main"><div class="fb-title">本题库未提供答案</div><div class="fb-line">可点击下方「纠错」补充答案，本题不计入对错统计</div></div></div>';
          } else {
            bodyHtml += '<div class="answer-box"><div class="ab-title">' + icon('checkCircle') + '正确答案</div><div class="ab-body">' + esc(answerText(q)) + '</div></div>';
          }
        }
        if (q.analysis) {
          bodyHtml += '<div class="analysis"><div class="ana-title">答案解析</div><div class="ana-body">' + esc(q.analysis) + '</div></div>';
        }
      } else if (graded) {
        var fbCls, fbTitle, fbIc, fbLine = '';
        if (q.type === 'short' || q.type === 'calc') {
          if (ans.correct === true) { fbCls = 'ok'; fbTitle = '自评：答对了'; fbIc = 'checkCircle'; }
          else if (ans.correct === false) { fbCls = 'bad'; fbTitle = '自评：答错了'; fbIc = 'xCircle'; }
          else { fbCls = ''; fbTitle = ''; }
          if (fbTitle) bodyHtml += '<div class="feedback ' + fbCls + '"><div class="fb-ic">' + icon(fbIc) + '</div><div class="fb-main"><div class="fb-title">' + fbTitle + '</div></div></div>';
        } else if (!hasAns) {
          bodyHtml += '<div class="feedback info"><div class="fb-ic">' + icon('info') + '</div><div class="fb-main"><div class="fb-title">本题库未提供答案</div><div class="fb-line">可点击下方「纠错」补充答案，本题不计入对错统计</div></div></div>';
        } else {
          var ok = ans.correct === true;
          var ua = userAnswerText(q, ans), ra = answerText(q);
          fbLine = '正确答案：<span class="ans-ok">' + esc(ra) + '</span>' + (ua ? ' &nbsp;·&nbsp; 你的答案：<span class="' + (ok ? 'ans-ok' : 'ans-bad') + '">' + esc(ua) + '</span>' : ' &nbsp;·&nbsp; <span class="ans-bad">未作答</span>');
          bodyHtml += '<div class="feedback ' + (ok ? 'ok' : 'bad') + '"><div class="fb-ic">' + icon(ok ? 'checkCircle' : 'xCircle') + '</div>' +
            '<div class="fb-main"><div class="fb-title">' + (ok ? '回答正确' : '回答错误') + '</div><div class="fb-line">' + fbLine + '</div></div></div>';
        }
        if (q.analysis) {
          bodyHtml += '<div class="analysis"><div class="ana-title">答案解析</div><div class="ana-body">' + esc(q.analysis) + '</div></div>';
        }
      }
    }

    // 工具行（考试中不显示）
    if (!isExam) {
      var isFav = !!p.fav[q.id], isMaster = !!p.mastered[q.id], hasNote = !!(p.notes[q.id] && String(p.notes[q.id]).trim());
      bodyHtml += '<div class="q-tools">' +
        '<button class="q-tool star ' + (isFav ? 'on' : '') + '" data-act="toggle-fav">' + icon(isFav ? 'starFill' : 'star') + ' ' + (isFav ? '已收藏' : '收藏') + '</button>' +
        '<button class="q-tool ' + (hasNote ? 'on' : '') + '" data-act="open-note">' + icon('note') + ' 笔记</button>' +
        '<button class="q-tool ' + (isMaster ? 'on' : '') + '" data-act="toggle-master">' + icon('zap') + ' ' + (isMaster ? '已斩' : '斩题') + '</button>' +
        '<button class="q-tool" data-act="open-edit">' + icon('wrench') + ' 纠错</button>' +
        '</div>';
    }

    return '<div class="q-head">' +
      '<span class="badge b-' + q.type + '">' + qTypeLabel(q) + '</span>' +
      '<span class="q-index">第 ' + (idx + 1) + ' 题 / 共 ' + n + ' 题</span>' +
      (!isExam && wrongTimesOf(p, q.id) > 0 ? '<span class="q-wrongtimes">' + icon('xCircle') + ' 累计错 ' + wrongTimesOf(p, q.id) + ' 次</span>' : '') +
      (q.chapter ? '<span class="q-chapter">' + esc(q.chapter) + '</span>' : '') +
      '</div>' +
      '<div class="q-stem">' + esc(q.stem) + '</div>' +
      qFiguresHtml(q) +
      bodyHtml;
  }

  // 题卡配图（点击可放大查看）
  function qFiguresHtml(q) {
    if (!q || !Array.isArray(q.images) || !q.images.length) return '';
    var imgs = [];
    for (var i = 0; i < q.images.length; i++) {
      var src = imageSrc(q.images[i]);
      if (src) imgs.push(src);
    }
    if (!imgs.length) return '';
    var html = '<div class="q-figures">';
    for (var j = 0; j < imgs.length; j++) {
      html += '<button class="q-figure" data-act="zoom-fig" data-idx="' + j + '" aria-label="查看题目配图 ' + (j + 1) + '">' +
        '<img src="' + esc(imgs[j]) + '" alt="题目配图 ' + (j + 1) + '"></button>';
    }
    return html + '</div>';
  }

  function viewQuiz(route) {
    if (!session) return '<div class="page"><div class="page-scroll scroll-root"><div class="empty"><div class="e-title">没有进行中的练习</div></div></div></div>';
    var bank = curBank();
    if (!bank) return '<div class="page"><div class="page-scroll scroll-root"><div class="empty"><div class="e-title">题库已被删除</div></div></div></div>';
    var q = curQ();
    if (!q) return '<div class="page"><div class="page-scroll scroll-root"><div class="empty"><div class="e-title">题目不存在</div></div></div></div>';
    var isExam = session.exam && !session.review;
    var n = session.qids.length, idx = session.idx;
    var pctW = Math.round((idx + 1) / n * 100);

    var topRight;
    if (isExam) {
      topRight = '<div class="quiz-right"><span id="examTimer">' + fmtClock(Math.max(0, Math.round((session.endAt - Date.now()) / 1000))) + '</span><button class="exam-submit" data-act="exam-submit">交卷</button></div>';
    } else {
      topRight = '<div class="quiz-right">' + (idx + 1) + ' / ' + n + '</div>';
    }

    var isLast = idx === n - 1;
    var nextLabel = isLast ? (session.source === 'examwrong' ? '返回成绩' : ((session.exam && !session.review) ? '交卷' : (session.review ? '完成回看' : '完成练习'))) : '下一题';
    var nextAct = isLast ? ((session.exam && !session.review) ? 'exam-submit' : 'next-q') : 'next-q';

    var recite = isReciteSession();
    var modeBar = '';
    if (!isExam) {
      if (session.lockMode) {
        modeBar = '<div class="study-mode-bar"><span class="study-mode-lock">' + icon('eye') + ' 背题模式</span></div>';
      } else {
        modeBar = '<div class="study-mode-bar"><div class="study-switch">' +
          '<button class="' + (recite ? 'on' : '') + '" data-act="set-study-mode" data-v="recite">背题模式</button>' +
          '<button class="' + (!recite ? 'on' : '') + '" data-act="set-study-mode" data-v="answer">答题模式</button>' +
          '</div></div>';
      }
    }

    return '<div class="page quiz-page">' +
      '<div class="quiz-top">' +
        '<button class="icon-btn" data-act="back">' + icon('back') + '</button>' +
        '<div class="quiz-title">' + esc(session.title) + '</div>' +
        topRight +
      '</div>' +
      modeBar +
      '<div class="quiz-progress"><i style="width:' + pctW + '%"></i></div>' +
      '<div class="quiz-scroll scroll-root" data-scrollkey="quiz:' + session.key + ':' + idx + '">' +
        '<div class="quiz-stage">' +
          '<div class="q-card">' + quizCardInner(bank, idx) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="quiz-bar">' +
        '<button class="qnav" data-act="prev-q" ' + (idx === 0 ? 'disabled' : '') + '>' + icon('back') + ' 上一题</button>' +
        '<button class="qsheet-btn" data-act="open-sheet">' + icon('grid') + ' 答题卡</button>' +
        '<button class="qnav next" data-act="' + nextAct + '">' + nextLabel + ' ' + icon('right') + '</button>' +
      '</div>' +
    '</div>';
  }

  // ================= 答题操作 =================
  function afterAnswerRender() { render(true); }

  function handleSelectOpt(k) {
    if (!session || isReciteSession()) return;
    var q = curQ(); if (!q) return;
    var isExam = session.exam && !session.review;
    var ans = ensureAns(q.id);
    if (session.review) return;
    if (q.type === 'single') {
      if (isExam) { ans.sel = [k]; render(true); maybeExamAutoNext(); return; }
      if (ans.submitted) return;
      ans.sel = [k];
      ans.submitted = true;
      ans.correct = gradeChoice(q, ans.sel);
      recordResult(q, ans.correct);
      afterAnswerRender();
      maybeAutoNext();
    } else if (q.type === 'multi') {
      var sel = ans.sel || [];
      var i = sel.indexOf(k);
      if (i >= 0) sel.splice(i, 1); else sel.push(k);
      sel.sort();
      ans.sel = sel;
      render(true);
    }
  }
  function handleSubmitMulti() {
    var q = curQ(); if (!q || !session || isReciteSession()) return;
    var ans = ensureAns(q.id);
    if (ans.submitted || session.exam || session.review) return;
    if (!ans.sel || !ans.sel.length) { toast('请先选择答案'); return; }
    ans.submitted = true;
    ans.correct = gradeChoice(q, ans.sel);
    recordResult(q, ans.correct);
    afterAnswerRender();
    maybeAutoNext();
  }
  function handleJudgeTap(v) {
    if (!session || isReciteSession()) return;
    var q = curQ(); if (!q) return;
    var ans = ensureAns(q.id);
    if (session.review) return;
    if (session.exam) { ans.sel = v; render(true); maybeExamAutoNext(); return; }
    if (ans.submitted) return;
    ans.sel = v;
    ans.submitted = true;
    ans.correct = gradeChoice(q, ans.sel);
    recordResult(q, ans.correct);
    afterAnswerRender();
    maybeAutoNext();
  }
  function openAnswerSheet() {
    if (!session) return;
    cancelExamAutoNext();
    var isExam = session.exam && !session.review;
    var recite = isReciteSession();
    var cells = '';
    for (var i = 0; i < session.qids.length; i++) {
      var qid = session.qids[i], a = session.answers[qid], cls = '';
      if (recite) {
        cls = 'done';
      } else if (a) {
        if (session.review || (!isExam && a.submitted)) {
          if (a.correct === true) cls = 'right';
          else if (a.correct === false) cls = 'wrong';
          else if (a.submitted || a.revealed) cls = 'done';
        } else if ((a.sel && (Array.isArray(a.sel) ? a.sel.length : a.sel)) || (a.draft && a.draft.trim()) || a.revealed) {
          cls = 'done';
        }
      }
      if (i === session.idx) cls += ' cur';
      cells += '<button class="sheet-num ' + cls + '" data-act="jump" data-i="' + i + '">' + (i + 1) + '</button>';
    }
    var legend = recite
      ? '<div class="sheet-legend"><span>背题模式 · 点击题号可跳转</span></div>'
      : '<div class="sheet-legend"><span><i style="background:var(--ok)"></i>答对</span><span><i style="background:var(--err)"></i>答错</span><span><i style="background:var(--primary-l)"></i>已答</span><span><i style="background:var(--panel)"></i>未答</span></div>';
    var inner = '<div class="modal-box sheet">' +
      '<div class="modal-title"><span>答题卡</span><span style="font-size:12.5px;color:var(--sub);font-weight:400;margin-right:6px">' + (recite ? '背题模式 · 共 ' + session.qids.length + ' 题' : '已答 ' + answeredCount() + ' / ' + session.qids.length) + '</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
      '<div class="modal-body" style="padding-top:0">' + legend + '<div class="sheet-grid">' + cells + '</div></div></div>';
    openModal(inner, { maskClose: true });
  }
  function answeredCount() {
    if (!session) return 0;
    var isExam = session.exam && !session.review, n = 0;
    session.qids.forEach(function (qid) {
      var a = session.answers[qid]; if (!a) return;
      if (session.review || (!isExam && a.submitted)) { n++; return; }
      if ((a.sel && (Array.isArray(a.sel) ? a.sel.length : a.sel)) || (a.draft && a.draft.trim()) || a.revealed) n++;
    });
    return n;
  }

  // ================= 考试交卷与成绩 =================
  function openExamConfirm() {
    cancelExamAutoNext();
    var un = session.qids.length - answeredCount();
    var msg = un > 0 ? ('还有 ' + un + ' 题未作答，未作答将按错误计分。确定交卷吗？') : '确定交卷吗？交卷后客观题自动判分，主观题对照参考答案自评。';
    confirmCb = function () { doSubmitExam(false); };
    openModal(modalBox('交卷确认', '<div style="line-height:1.7">' + esc(msg) + '</div><div style="display:flex;gap:10px;margin-top:18px"><button class="btn light" style="flex:1" data-act="close-modal">继续答题</button><button class="btn primary" style="flex:1" data-act="confirm-ok">确定交卷</button></div>', { maskClose: true }));
  }
  function submitExam(auto) { doSubmitExam(auto); }

  function doSubmitExam(auto) {
    if (!session || session.submitted) return;
    stopTimerTick();
    var bank = curBank(); if (!bank) return;
    var p = ensureProgress(bank);
    var lr = {
      bankId: bank.id, total: session.qids.length, qids: session.qids.slice(),
      correctObj: 0, wrongObj: 0, unanswered: 0, noAnswerCount: 0,
      pendingSubj: [], selfGrades: {}, usedSec: Math.max(1, Math.round((Date.now() - session.startTime) / 1000)),
      auto: !!auto, config: session.config || { count: 'all' }, time: Date.now(), answers: session.answers,
      qOverrides: session.qOverrides || null, examSession: session
    };
    session.qids.forEach(function (qid) {
      var q = sessionQ(qid); if (!q) return;
      var ans = session.answers[qid] || { sel: null, submitted: false, correct: null, revealed: false, draft: '' };
      session.answers[qid] = ans;
      if (q.type === 'short' || q.type === 'calc') {
        lr.pendingSubj.push(qid);
        ans.submitted = false; ans.correct = null;
      } else {
        if (!q.hasAnswer) { lr.noAnswerCount++; ans.submitted = true; ans.correct = null; return; }
        var hasSel = q.type === 'judge' ? !!ans.sel : (ans.sel && ans.sel.length > 0);
        if (!hasSel) { lr.unanswered++; ans.submitted = true; ans.correct = false; ans.unansweredFlag = true; return; }
        ans.submitted = true;
        ans.correct = gradeChoice(q, ans.sel);
        if (ans.correct) lr.correctObj++; else lr.wrongObj++;
        recordResult(q, ans.correct);
      }
    });
    session.submitted = true;
    session.review = true;
    lastResult = lr;
    saveDB();
    navStack.pop(); // 移除练习页
    go({ name: 'result' });
  }

  function examWrongIds(lr) {
    if (!lr || !Array.isArray(lr.qids)) return [];
    var bank = getBank(lr.bankId);
    if (!bank) return [];
    var out = [];
    lr.qids.forEach(function (qid) {
      var q = getQ(bank, qid); if (!q) return;
      if (q.type === 'short' || q.type === 'calc') {
        if (lr.selfGrades && lr.selfGrades[qid] === false) out.push(qid);
      } else {
        if (!q.hasAnswer) return;
        var a = lr.answers && lr.answers[qid];
        if (a && a.correct === false) out.push(qid);
      }
    });
    return out;
  }

  function resultCounts(lr) {
    var selfRight = 0, selfBad = 0, pending = 0;
    lr.pendingSubj.forEach(function (qid) {
      var g = lr.selfGrades[qid];
      if (g === true) selfRight++; else if (g === false) selfBad++; else pending++;
    });
    var countable = lr.total - lr.noAnswerCount;
    var correct = lr.correctObj + selfRight;
    var cfg = lr.config || {};
    if (cfg.custom && cfg.scores && typeof cfg.scores === 'object') {
      var bank = getBank(lr.bankId);
      var fullScore = 0, rawScore = 0, present = {};
      lr.qids.forEach(function (qid) {
        var q = bank ? getQ(bank, qid) : null; if (!q) return;
        var isSubj = (q.type === 'short' || q.type === 'calc');
        if (!isSubj && !q.hasAnswer) return; // 题库未提供答案的客观题不计入满分
        var s = normExamScore(cfg.scores[q.type], q.type);
        fullScore += s;
        present[q.type] = (present[q.type] || 0) + 1;
        var got = false;
        if (isSubj) got = (lr.selfGrades[qid] === true);
        else { var aa = lr.answers && lr.answers[qid]; got = !!(aa && aa.correct === true); }
        if (got) rawScore += s;
      });
      fullScore = Math.round(fullScore * 10) / 10;
      rawScore = Math.round(rawScore * 10) / 10;
      var detail = [];
      TYPE_ORDER.forEach(function (t) { if (present[t]) detail.push(TYPE_SHORT[t] + ' ' + fmtScoreNum(normExamScore(cfg.scores[t], t)) + ' 分/题'); });
      var pct = fullScore > 0 ? Math.round(rawScore / fullScore * 100) : 0;
      return { selfRight: selfRight, selfBad: selfBad, pending: pending, countable: countable, correct: correct, score: rawScore, fullScore: fullScore, pct: pct, custom: true, scores: cfg.scores, scoreDetail: detail.join(' · ') };
    }
    var per = parseFloat(cfg.perScore);
    if (cfg.custom && per > 0) {
      var fullScore = Math.round(countable * per * 10) / 10;
      var rawScore = Math.round(correct * per * 10) / 10;
      var pct = fullScore > 0 ? Math.round(rawScore / fullScore * 100) : 0;
      return { selfRight: selfRight, selfBad: selfBad, pending: pending, countable: countable, correct: correct, score: rawScore, fullScore: fullScore, pct: pct, custom: true, perScore: per };
    }
    var score = countable > 0 ? Math.round(correct / countable * 100) : 0;
    return { selfRight: selfRight, selfBad: selfBad, pending: pending, countable: countable, correct: correct, score: score, fullScore: 100, pct: score, custom: false };
  }

  function viewResult(route) {
    if (!lastResult) return '<div class="page"><div class="page-scroll scroll-root"><div class="empty"><div class="e-title">暂无成绩</div></div></div></div>';
    var bank = getBank(lastResult.bankId); if (!bank) return viewHome();
    var lr = lastResult;
    var rc = resultCounts(lr);
    var wrongIds = examWrongIds(lr);
    var wrongTotal = lr.wrongObj + rc.selfBad + lr.unanswered;
    var C = 2 * Math.PI * 54;
    var off = C * (1 - (rc.pct || 0) / 100);
    var tip, tipSub;
    if (rc.pct >= 90) { tip = '太棒了，稳过！'; tipSub = '保持手感，考前再刷一遍错题'; }
    else if (rc.pct >= 75) { tip = '不错，再接再厉！'; tipSub = '把错题弄懂，分数还能再提一提'; }
    else if (rc.pct >= 60) { tip = '及格边缘，加把劲！'; tipSub = '重点复习错题和薄弱题型'; }
    else { tip = '还需努力，别灰心！'; tipSub = '先把错题本刷几遍，再战一次'; }

    var html = '<div class="page"><div class="quiz-top"><button class="icon-btn" data-act="back-detail">' + icon('back') + '</button><div class="quiz-title">考试成绩</div><div style="width:38px"></div></div>' +
      '<div class="quiz-scroll scroll-root" data-scrollkey="result:' + lr.time + '">' +
      '<div class="result-wrap">' +
        '<div class="result-card">' +
          '<div class="score-ring">' +
            '<svg viewBox="0 0 120 120"><circle class="sr-track" cx="60" cy="60" r="54" fill="none" stroke-width="9"/>' +
            '<circle class="sr-bar" cx="60" cy="60" r="54" fill="none" stroke-width="9" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 60 60)"/></svg>' +
            '<div class="sr-text"><b>' + rc.score + '</b><span>分</span></div>' +
          '</div>' +
          (rc.custom ? '<div class="result-full">满分 ' + rc.fullScore + ' 分' + (rc.scoreDetail ? ' · ' + rc.scoreDetail : (rc.perScore ? ' · 每题 ' + rc.perScore + ' 分' : '')) + '</div>' : '') +
          '<div class="result-tip">' + tip + '</div>' +
          '<div class="result-tip-sub">' + tipSub + (lr.auto ? ' · 时间到已自动交卷' : '') + '</div>' +
          '<div class="result-stats">' +
            '<div class="rs-item g"><b>' + rc.correct + '</b><span>答对</span></div>' +
            '<div class="rs-item r"><b>' + wrongTotal + '</b><span>答错</span></div>' +
            '<div class="rs-item"><b>' + lr.unanswered + '</b><span>未答</span></div>' +
            '<div class="rs-item"><b>' + fmtClock(lr.usedSec) + '</b><span>用时</span></div>' +
          '</div>' +
          (lr.noAnswerCount ? '<div style="font-size:12px;color:var(--sub);margin-top:10px">另有 ' + lr.noAnswerCount + ' 题因题库未提供答案，不计入得分</div>' : '') +
          (rc.pending ? '<div style="font-size:12.5px;color:var(--warn);margin-top:10px;font-weight:600">还有 ' + rc.pending + ' 道主观题待自评，自评后计入得分</div>' : '') +
        '</div>' +
        '<div class="result-actions">' +
          (wrongIds.length ? '<button class="btn primary full" data-act="review-wrong">' + icon('xCircle') + ' 查看本次错题（' + wrongIds.length + ' 题）</button>' : '') +
          '<button class="btn ' + (wrongIds.length ? 'ghost' : 'primary') + '" data-act="review">' + icon('eye') + ' 查看全部解析</button>' +
          '<button class="btn ghost" data-act="retry-exam">' + icon('refresh') + ' 再考一次</button>' +
          '<button class="btn light full" data-act="back-detail">返回题库</button>' +
        '</div>';

    if (lr.pendingSubj.length) {
      html += '<div class="self-grade-card"><div class="sg-head">' + icon('note') + ' 主观题自评（对照参考答案）</div>';
      lr.pendingSubj.forEach(function (qid) {
        var q = getQ(bank, qid); if (!q) return;
        var g = lr.selfGrades[qid];
        var ansText = q.hasAnswer ? q.answer : '（本题库未提供参考答案）';
        var sgImg = '';
        if (Array.isArray(q.images)) {
          for (var qi2 = 0; qi2 < q.images.length; qi2++) {
            var sgi = imageSrc(q.images[qi2]);
            if (sgi) { sgImg += '<div class="sg-fig"><img src="' + esc(sgi) + '" alt="题目配图"></div>'; }
          }
        }
        html += '<div class="sg-item">' +
          '<div class="sg-stem">' + esc(q.stem.length > 110 ? q.stem.slice(0, 110) + '…' : q.stem) + '</div>' +
          sgImg +
          '<div class="sg-ans"><b>参考答案：</b>' + esc(ansText) + '</div>' +
          '<div class="sg-btns">' +
            '<button class="ok ' + (g === true ? 'on' : '') + '" data-act="result-self" data-qid="' + esc(qid) + '" data-ok="1">' + icon('check') + ' 自评正确</button>' +
            '<button class="bad ' + (g === false ? 'on' : '') + '" data-act="result-self" data-qid="' + esc(qid) + '" data-ok="0">' + icon('x') + ' 自评错误</button>' +
          '</div></div>';
      });
      html += '</div>';
    }
    html += '</div></div></div>';
    return html;
  }

  // ================= 收藏 / 笔记 / 搜索 =================
  function viewFav(route) {
    var bank = getBank(route.bankId);
    if (!bank) return viewHome();
    var p = ensureProgress(bank);
    var list = bank.questions.filter(function (q) { return !!p.fav[q.id]; });
    var inner = '';
    if (!list.length) {
      inner = '<div class="empty"><div class="e-ico">' + icon('star') + '</div><div class="e-title">还没有收藏题目</div><div class="e-desc">刷题时点击题卡下方的「收藏」，就能把重点题保存到这里，随时回来复习。</div></div>';
    } else {
      inner = '<div class="sec-h">共 ' + list.length + ' 道收藏 <small>点击题目开始练习</small></div>';
      list.forEach(function (q, i) {
        inner += '<div class="qlist-item" data-act="fav-open" data-i="' + i + '">' +
          '<div class="ql-head"><span class="badge b-' + q.type + '">' + TYPE_SHORT[q.type] + '</span><span class="ql-chapter">' + esc(q.chapter || '') + '</span>' + (q.hasAnswer ? '<span class="ql-ans">答案 ' + esc(answerText(q).length > 14 ? answerText(q).slice(0, 14) + '…' : answerText(q)) + '</span>' : '') + '</div>' +
          '<div class="ql-stem">' + esc(q.stem) + '</div>' +
          '<div class="ql-foot"><span>' + (p.done[q.id] ? (p.right[q.id] ? '已答对' : '曾答错') : '未作答') + '</span><button class="ql-star" data-act="fav-remove" data-qid="' + esc(q.id) + '">' + icon('starFill') + '</button></div>' +
          '</div>';
      });
    }
    return '<div class="page"><div class="sub-header"><button class="icon-btn" data-act="back">' + icon('back') + '</button><div class="sh-title">我的收藏</div></div>' +
      '<div class="page-scroll scroll-root list-wrap" data-scrollkey="fav:' + bank.id + '">' + inner + '</div></div>';
  }

  function viewNotes(route) {
    var bank = getBank(route.bankId);
    if (!bank) return viewHome();
    var p = ensureProgress(bank);
    var list = bank.questions.filter(function (q) { return p.notes[q.id] && String(p.notes[q.id]).trim(); });
    var inner = '';
    if (!list.length) {
      inner = '<div class="empty"><div class="e-ico">' + icon('note') + '</div><div class="e-title">还没有笔记</div><div class="e-desc">刷题时点击「笔记」，记下易错点、口诀和解题思路，考前翻一翻特别有用。</div></div>';
    } else {
      inner = '<div class="sec-h">共 ' + list.length + ' 条笔记 <small>点击题目开始练习</small></div>';
      list.forEach(function (q, i) {
        inner += '<div class="qlist-item" data-act="note-open" data-i="' + i + '">' +
          '<div class="ql-head"><span class="badge b-' + q.type + '">' + TYPE_SHORT[q.type] + '</span><span class="ql-chapter">' + esc(q.chapter || '') + '</span></div>' +
          '<div class="ql-stem">' + esc(q.stem) + '</div>' +
          '<div class="ql-note">' + esc(p.notes[q.id]) + '</div>' +
          '<div class="ql-foot"><span>' + fmtDate(bank.updatedAt) + '</span><button class="q-tool" style="height:28px;padding:0 10px" data-act="note-edit" data-qid="' + esc(q.id) + '">编辑</button></div>' +
          '</div>';
      });
    }
    return '<div class="page"><div class="sub-header"><button class="icon-btn" data-act="back">' + icon('back') + '</button><div class="sh-title">笔记本</div></div>' +
      '<div class="page-scroll scroll-root list-wrap" data-scrollkey="notes:' + bank.id + '">' + inner + '</div></div>';
  }

  function doSearch(bank, kw) {
    kw = (kw || '').trim();
    if (!kw) { toast('请输入搜索关键词'); return; }
    var low = kw.toLowerCase();
    var results = bank.questions.filter(function (q) {
      var hay = q.stem + ' ' + q.options.map(function (o) { return o.t; }).join(' ') + ' ' + (q.analysis || '') + ' ' + q.chapter;
      return hay.toLowerCase().indexOf(low) >= 0;
    });
    if (!results.length) { toast('没有找到包含「' + kw + '」的题目'); return; }
    go({ name: 'search', bankId: bank.id, kw: kw });
  }

  function viewSearch(route) {
    var bank = getBank(route.bankId);
    if (!bank) return viewHome();
    var kw = route.kw || '';
    var low = kw.toLowerCase();
    var p = ensureProgress(bank);
    var results = bank.questions.filter(function (q) {
      var hay = q.stem + ' ' + q.options.map(function (o) { return o.t; }).join(' ') + ' ' + (q.analysis || '') + ' ' + q.chapter;
      return hay.toLowerCase().indexOf(low) >= 0;
    });
    var inner = '<div class="sec-h">找到 ' + results.length + ' 道相关题目 <small>点击开始练习</small></div>';
    results.forEach(function (q, i) {
      inner += '<div class="qlist-item" data-act="search-open" data-i="' + i + '">' +
        '<div class="ql-head"><span class="badge b-' + q.type + '">' + TYPE_SHORT[q.type] + '</span><span class="ql-chapter">' + esc(q.chapter || '') + '</span>' +
        (q.hasAnswer ? '<span class="ql-ans">答案 ' + esc(answerText(q).length > 14 ? answerText(q).slice(0, 14) + '…' : answerText(q)) + '</span>' : '') + '</div>' +
        '<div class="ql-stem">' + esc(q.stem) + '</div>' +
        '</div>';
    });
    return '<div class="page">' +
      '<div class="sub-header"><button class="icon-btn" data-act="back">' + icon('back') + '</button><div class="sh-title">搜索题目</div></div>' +
      '<div style="padding:0 14px 8px;display:flex;gap:10px;align-items:center">' +
        '<div class="search-input" style="flex:1">' + icon('search') + '<input id="searchInput2" type="search" placeholder="请输入题干关键词" value="' + esc(kw) + '" autocomplete="off"></div>' +
        '<button class="search-btn" data-act="search-again">搜索</button>' +
      '</div>' +
      '<div class="page-scroll scroll-root list-wrap" data-scrollkey="search:' + bank.id + ':' + esc(kw) + '" style="padding-top:0">' + inner + '</div></div>';
  }

  // ================= 版本更新检查 =================
  var APP_VERSION_NAME = '1.4';
  var APP_VERSION_CODE = 0; // 启动后由原生端 __setAppVersion 注入
  var UPDATE_CHECK_INTERVAL = 12 * 60 * 60 * 1000;
  var updateChecking = false, updateCheckManual = false, updateInfo = null;

  function appVersionText() {
    return 'v' + APP_VERSION_NAME + (APP_VERSION_CODE ? '（版本号 ' + APP_VERSION_CODE + '）' : '');
  }
  window.__setAppVersion = function (raw) {
    try {
      var v = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (v && v.name) APP_VERSION_NAME = String(v.name);
      if (v && parseInt(v.code, 10) > 0) APP_VERSION_CODE = parseInt(v.code, 10);
    } catch (e) {}
  };
  function compareVersionNames(a, b) {
    var pa = String(a || '').replace(/^v/i, '').split('.'), pb = String(b || '').replace(/^v/i, '').split('.');
    var n = Math.max(pa.length, pb.length);
    for (var i = 0; i < n; i++) {
      var x = parseInt(pa[i], 10) || 0, y = parseInt(pb[i], 10) || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function isNewerUpdate(info) {
    if (!info) return false;
    var latest = parseInt(info.versionCode, 10) || 0;
    var cur = parseInt(info.currentCode, 10) || APP_VERSION_CODE || 0;
    if (latest > 0 && cur > 0) return latest > cur;
    return compareVersionNames(info.versionName || info.tag, info.currentName || APP_VERSION_NAME) > 0;
  }
  function readUpdateMeta() {
    var m = Store.get('updateMeta');
    return (m && typeof m === 'object') ? m : {};
  }
  function writeUpdateMeta(m) { Store.set('updateMeta', m || {}); }
  function updateNotesText(notes) {
    return String(notes || '').replace(/\r/g, '')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\*\*/g, '').replace(/`/g, '')
      .replace(/^>\s?/gm, '')
      .trim();
  }
  function setUpdateBtnBusy(busy) {
    var btn = document.getElementById('checkUpdateBtn');
    if (!btn) return;
    btn.disabled = !!busy;
    var lab = btn.querySelector('.sa-ico');
    if (lab) lab.innerHTML = icon(busy ? 'refresh' : 'download') + ' ' + (busy ? '检查中…' : '检查更新');
  }
  function requestUpdateCheck(manual) {
    if (updateChecking) { if (manual) toast('正在检查更新，请稍候…'); return; }
    if (!Android || !Android.checkUpdate) { if (manual) toast('当前环境不支持检查更新，请在手机 App 内使用'); return; }
    updateChecking = true;
    updateCheckManual = !!manual;
    if (manual) { toast('正在检查更新…'); setUpdateBtnBusy(true); }
    try { Android.checkUpdate(); } catch (e) {
      updateChecking = false; updateCheckManual = false;
      if (manual) { setUpdateBtnBusy(false); toast('检查更新失败，请稍后重试'); }
    }
  }
  function openUpdateDialog(info) {
    if (!info) return;
    var notes = updateNotesText(info.notes);
    if (notes.length > 2200) notes = notes.slice(0, 2200) + '\n…';
    notes = esc(notes).replace(/\n/g, '<br>');
    var curCode = parseInt(info.currentCode, 10) || 0;
    var newCode = parseInt(info.versionCode, 10) || 0;
    var cur = 'v' + (info.currentName || APP_VERSION_NAME) + (curCode ? ' · 版本号 ' + curCode : '');
    var latestName = info.versionName ? 'v' + info.versionName : (info.tag || '新版本');
    var latest = latestName + (newCode ? ' · 版本号 ' + newCode : '');
    var bytes = parseInt(info.apkSize, 10) || 0;
    var size = bytes > 0 ? (bytes / 1048576).toFixed(2) + ' MB' : '';
    var hasApk = !!info.apkUrl, hasPage = !!info.pageUrl;
    var dlText = hasApk ? '前往下载' : (hasPage ? '打开发布页' : '关闭');
    var inner = '<div class="modal-box upd-box">' +
      '<div class="modal-title"><span>发现新版本</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
      '<div class="modal-body">' +
        '<div class="upd-hero"><div class="upd-ico">' + icon('zap') + '</div><div><b>' + esc(latestName) + '</b><span>当前 ' + esc(cur) + '</span></div></div>' +
        '<div class="upd-meta">新版本 ' + esc(latest) + (size ? ' · 安装包 ' + esc(size) : '') + '</div>' +
        (notes ? '<div class="upd-notes">' + notes + '</div>' : '') +
        '<div class="upd-hint">' + icon('shield') + ' 将打开系统浏览器从 GitHub 下载 APK，下载完成后点击安装即可，本机题库和进度不会丢失。</div>' +
        '<div class="upd-btns">' +
          '<button class="btn light" style="flex:1" data-act="close-modal">稍后再说</button>' +
          ((hasApk || hasPage) ? '<button class="btn primary" style="flex:1" data-act="download-update">' + dlText + '</button>' : '') +
        '</div>' +
      '</div></div>';
    openModal(inner, { maskClose: true });
  }
  function openUpdateDownload() {
    if (!updateInfo) return;
    var url = updateInfo.apkUrl || updateInfo.pageUrl;
    if (!url) { toast('没有找到可下载的安装包'); return; }
    if (Android && Android.openExternal) { try { Android.openExternal(url); return; } catch (e) {} }
    try { window.open(url, '_blank', 'noopener'); toast('已在新窗口打开下载页面'); } catch (e2) { toast('无法打开浏览器，请手动访问 GitHub Releases'); }
  }
  window.__onExternalOpened = function (ok) {
    if (ok) { closeModal(); toast('已打开浏览器，下载完成后点击安装即可'); }
    else toast('无法打开浏览器，请手动访问 GitHub Releases 下载');
  };
  window.__onUpdateResult = function (raw) {
    var manual = updateCheckManual;
    updateChecking = false; updateCheckManual = false;
    if (manual) setUpdateBtnBusy(false);
    var res = null;
    try { res = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { res = null; }
    var meta = readUpdateMeta();
    meta.lastCheck = Date.now();
    writeUpdateMeta(meta);
    if (!res || !res.ok) {
      if (manual) toast('检查更新失败，请检查网络后重试');
      return;
    }
    if (res.currentName) APP_VERSION_NAME = String(res.currentName);
    if (parseInt(res.currentCode, 10) > 0) APP_VERSION_CODE = parseInt(res.currentCode, 10);
    updateInfo = res;
    if (isNewerUpdate(res)) {
      if (manual || (!modalOpen && currentRoute().name !== 'quiz')) openUpdateDialog(res);
    } else if (manual) {
      toast('已是最新版本 ' + appVersionText());
    }
  };
  function maybeAutoCheckUpdate() {
    if (!Android || !Android.checkUpdate || settings.autoUpdate === false) return;
    var meta = readUpdateMeta();
    var last = parseInt(meta.lastCheck, 10) || 0;
    if (last > 0 && Date.now() - last < UPDATE_CHECK_INTERVAL) return;
    setTimeout(function () {
      if (updateChecking || modalOpen || (session && currentRoute().name === 'quiz')) return;
      requestUpdateCheck(false);
    }, 1600);
  }

  // ================= 设置页 =================
  function viewSettings() {
    var colors = [
      ['blue', '#4C7DF6', '经典蓝'], ['teal', '#14B8A6', '青绿'], ['green', '#2EB36B', '翠绿'], ['orange', '#F58B2D', '活力橙'],
      ['purple', '#7C62F6', '罗兰紫'], ['pink', '#EF5A8E', '樱花粉'], ['cyan', '#0A8FB0', '湖蓝'], ['indigo', '#4F46E5', '靛蓝'],
      ['red', '#E5484D', '赤红'], ['amber', '#D99516', '琥珀金'], ['brown', '#A0673F', '摩卡棕'], ['slate', '#64748B', '石墨灰']
    ];
    var curColorName = '';
    var dots = '';
    colors.forEach(function (c) {
      if (settings.color === c[0]) curColorName = c[2];
      dots += '<button class="theme-dot ' + (settings.color === c[0] ? 'on' : '') + '" style="background:' + c[1] + '" title="' + c[2] + '" aria-label="' + c[2] + '" data-act="set-color" data-v="' + c[0] + '">' + (settings.color === c[0] ? icon('check') : '') + '</button>';
    });
    if (!curColorName) curColorName = '经典蓝';
    var fonts = [[0.92, '小'], [1, '标准'], [1.12, '大'], [1.25, '特大']];
    var seg = '';
    fonts.forEach(function (f) {
      seg += '<button class="' + (Math.abs(settings.fontScale - f[0]) < 0.01 ? 'on' : '') + '" data-act="set-font" data-v="' + f[0] + '">' + f[1] + '</button>';
    });
    var bg = typeof settings.bgImage === 'string' ? settings.bgImage : '';
    var dim = parseFloat(settings.bgDim); if (!(dim > 0)) dim = 0.72;
    var dimPct = Math.round(Math.min(0.95, Math.max(0.3, dim)) * 100);
    var bgHtml = '<div class="set-row bg-row" style="flex-direction:column;align-items:stretch">' +
        '<div class="set-label">' + icon('image') + ' 自定义背景图片</div>' +
        '<div class="bg-pick">' +
          '<div class="bg-thumb ' + (bg ? 'has' : '') + '"' + (bg ? ' style="background-image:url(\'' + bg + '\')"' : '') + '>' + (bg ? '' : icon('image')) + '</div>' +
          '<div class="bg-actions">' +
            '<div class="bg-btns">' +
              '<button class="btn ghost sm" data-act="pick-bg-img">' + icon('image') + ' ' + (bg ? '更换图片' : '选择图片') + '</button>' +
              (bg ? '<button class="btn light sm" data-act="clear-bg-img">移除</button>' : '') +
            '</div>' +
            '<div class="set-desc">' + (bg ? '已设置自定义背景（图片自动压缩，仅保存在本机）' : '从相册选一张图片作为刷题背景，自动压缩保存在本机') + '</div>' +
          '</div>' +
        '</div>' +
        (bg ? '<div class="bg-dim-row"><span>背景遮罩</span><input type="range" id="bgDimRange" min="30" max="95" step="1" value="' + dimPct + '"><b id="bgDimVal">' + dimPct + '%</b></div>' : '') +
      '</div>';
    return '<div class="page settings-page">' +
      '<div class="sub-header"><button class="icon-btn" data-act="back">' + icon('back') + '</button><div class="sh-title">设置与主题</div></div>' +
      '<div class="page-scroll scroll-root" data-scrollkey="settings">' +
        '<div class="set-block-title" style="padding-left:18px">外观</div>' +
        '<div class="set-group">' +
          '<div class="set-row" style="flex-direction:column;align-items:stretch"><div class="set-label">' + icon('palette') + ' 主题颜色<span class="set-hint">' + curColorName + '</span></div><div class="theme-dots">' + dots + '</div></div>' +
          bgHtml +
          '<div class="set-row"><div class="set-label">' + icon('moon') + ' 深色模式<div class="set-desc">夜间刷题更护眼</div></div><button class="switch ' + (settings.dark ? 'on' : '') + '" data-act="toggle-dark"></button></div>' +
          '<div class="set-row"><div class="set-label">' + icon('font') + ' 字体大小</div><div class="seg">' + seg + '</div></div>' +
        '</div>' +
        '<input type="file" id="bgFileInput" accept="image/*" style="display:none">' +
        '<div class="set-block-title" style="padding-left:18px">答题</div>' +
        '<div class="set-group">' +
          '<div class="set-row" style="flex-direction:column;align-items:stretch"><div class="set-label">' + icon('right') + '<span class="set-label-txt">切题方式<span class="set-desc">选择点击底部按钮、左右滑动屏幕切题（滑动超过页面宽度 50% 或快速轻扫 ≥55px 松手切换，否则自动回弹），或两种方式同时使用</span></span></div><div class="seg" style="align-self:flex-start;margin-top:10px">' +
            '<button class="' + (normNavMode(settings.navMode) === 'button' ? 'on' : '') + '" data-act="set-navmode" data-v="button">仅按钮</button>' +
            '<button class="' + (normNavMode(settings.navMode) === 'swipe' ? 'on' : '') + '" data-act="set-navmode" data-v="swipe">仅滑动</button>' +
            '<button class="' + (normNavMode(settings.navMode) === 'both' ? 'on' : '') + '" data-act="set-navmode" data-v="both">按钮+滑动</button>' +
          '</div></div>' +
          '<div class="set-row"><div class="set-label">' + icon('shuffle') + '<span class="set-label-txt">选择题选项乱序<span class="set-desc">顺序 / 随机 / 题型等练习中打乱单选题、多选题的选项顺序，判分自动对应</span></span></div><button class="switch ' + (settings.shuffleOpts ? 'on' : '') + '" data-act="toggle-shuffleopts"></button></div>' +
          '<div class="set-row"><div class="set-label">' + icon('zap') + '<span class="set-label-txt">答对自动下一题<span class="set-desc">练习模式中客观题答对后自动跳到下一题</span></span></div><button class="switch ' + (settings.autoNext ? 'on' : '') + '" data-act="toggle-autonext"></button></div>' +
          '<div class="set-row"><div class="set-label">' + icon('exam') + '<span class="set-label-txt">考试答完自动下一题<span class="set-desc">模拟考试中单选题、判断题选完答案自动跳到下一题（仅这两类题型生效，不论对错）</span></span></div><button class="switch ' + (settings.examAutoNext !== false ? 'on' : '') + '" data-act="toggle-exam-autonext"></button></div>' +
          '<div class="set-row next-size-set" style="flex-direction:column;align-items:stretch"><div class="set-label">' + icon('right') + '<span class="set-label-txt">下一题按钮大小<span class="set-desc">调节刷题页底部「下一题」按钮的大小，拖动后立即生效并自动记住</span></span></div><div class="bg-dim-row"><span>小</span><input type="range" id="nextBtnSizeRange" min="40" max="76" step="2" value="' + normNextBtnSize(settings.nextBtnSize) + '"><b id="nextBtnSizeVal">' + normNextBtnSize(settings.nextBtnSize) + ' px</b></div></div>' +
        '</div>' +
        '<div class="set-block-title" style="padding-left:18px">数据管理</div>' +
        '<div class="set-group">' +
          '<button class="set-action" data-act="export-data"><span class="sa-ico">' + icon('download') + ' 导出备份</span><span class="sa-arrow">' + icon('right') + '</span></button>' +
          '<button class="set-action" data-act="import-data"><span class="sa-ico">' + icon('upload') + ' 导入备份</span><span class="sa-arrow">' + icon('right') + '</span></button>' +
          '<button class="set-action" data-act="reset-all-progress"><span class="sa-ico">' + icon('refresh') + ' 重置所有练习进度</span><span class="sa-arrow">' + icon('right') + '</span></button>' +
          '<button class="set-action danger" data-act="clear-all"><span class="sa-ico">' + icon('trash') + ' 清空所有题库和数据</span><span class="sa-arrow">' + icon('right') + '</span></button>' +
        '</div>' +
        '<div class="set-block-title" style="padding-left:18px">帮助</div>' +
        '<div class="set-group">' +
          '<button class="set-action" data-act="show-help"><span class="sa-ico">' + icon('help') + ' 题库格式与图片识别说明</span><span class="sa-arrow">' + icon('right') + '</span></button>' +
        '</div>' +
        '<div class="set-block-title" style="padding-left:18px">版本更新</div>' +
        '<div class="set-group">' +
          '<div class="set-row"><div class="set-label">' + icon('refresh') + '<span class="set-label-txt">启动时自动检查更新<span class="set-desc">每 12 小时最多检查一次 GitHub Releases，发现新版本时提示下载；只获取版本信息，不上传任何数据</span></span></div><button class="switch ' + (settings.autoUpdate !== false ? 'on' : '') + '" data-act="toggle-autoupdate"></button></div>' +
          '<button class="set-action" id="checkUpdateBtn" data-act="check-update"><span class="sa-ico">' + icon('download') + ' 检查更新</span><span class="sa-arrow upd-cur">当前 ' + esc(appVersionText()) + ' ' + icon('right') + '</span></button>' +
        '</div>' +
        '<div class="about-box">' +
          '<div class="app-logo">' + icon('book') + '</div>' +
          '<b>刷题小栈 ' + esc('v' + APP_VERSION_NAME) + '</b>' +
          '核心功能纯离线运行 · 题库与成绩仅保存在本机<br>仅检查更新时联网访问 GitHub，不上传任何个人数据<br>支持导入 Word(.docx)、PDF 与图片识别，自动整理成五类题型<br>错题本支持背题模式、答题模式与按错题次数练习' +
          '<div class="about-copy">© 2026 天窗tianchuang · 保留所有权利<br>源码公开，仅供个人学习，禁止商用<br>PolyForm Noncommercial License 1.0.0</div>' +
        '</div>' +
      '</div></div>';
  }

  // 背景图片：压缩到最长边 1400 的 JPEG 后保存，避免占用过多空间
  function setBgImage(dataUrl) {
    if (!dataUrl) return;
    settings.bgImage = dataUrl;
    var d = parseFloat(settings.bgDim); if (!(d > 0)) settings.bgDim = 0.72;
    try { Store.set('settings', settings); } catch (e) { toast('背景保存失败，图片可能过大'); return; }
    applySettings();
    render(true);
    toast('背景图片已设置');
  }
  function handleBgFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name || '')) { toast('请选择图片文件'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var maxSide = 1400;
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) { toast('图片读取失败'); return; }
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
          var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          var data = cv.toDataURL('image/jpeg', 0.82);
          if (!data || data.length < 100) { toast('图片处理失败'); return; }
          setBgImage(data);
        } catch (err) { toast('图片处理失败，请换一张试试'); }
      };
      img.onerror = function () { toast('无法读取这张图片，请换一张试试'); };
      img.src = rd.result;
    };
    rd.onerror = function () { toast('读取图片失败'); };
    rd.readAsDataURL(file);
  }
  window.__onBgPicked = function (ok) {
    if (!ok) return;
    var data = '';
    try { if (Android && Android.getBgImage) data = Android.getBgImage(); } catch (e) { data = ''; }
    if (!data || data.indexOf('data:image/') !== 0) { toast('读取图片失败，请重试'); return; }
    setBgImage(data);
  };

  // ================= 图片识别导入（离线 OCR + 题目/配图自动分类） =================
  var IMG_MAX_FILES = 9;
  var imagePickPurpose = '';   // 'import' 图片导入 / 'edit' 纠错编辑添加配图
  var imageImportBankId = '';  // 从题库详情进入时默认导入到该题库
  var imgImport = null;        // 当前图片导入预览状态
  var ocrRunId = 0;            // 识别批次编号：新批次开始后旧批次回调自动失效，避免结果串入新批次

  function startImageImport(bankId) {
    if (!QSOcr || typeof window.Tesseract === 'undefined') { toast('图片识别模块未加载，请更新 App 后重试'); return; }
    imagePickPurpose = 'import';
    imageImportBankId = bankId || '';
    if (Android && Android.pickImages) { Android.pickImages(); return; }
    var inp = document.getElementById('imageImportInput');
    if (inp) { inp.value = ''; inp.click(); return; }
    toast('当前环境无法选择图片');
  }

  // 浏览器端 / 预览模式：把选中的 File 读成 data URL
  function readImageFiles(files, cb) {
    var arr = [];
    if (!files || !files.length) { cb([]); return; }
    var list = Array.prototype.slice.call(files, 0, IMG_MAX_FILES);
    if (files.length > IMG_MAX_FILES) toast('一次最多识别 ' + IMG_MAX_FILES + ' 张，已取前 ' + IMG_MAX_FILES + ' 张');
    var result = new Array(list.length), left = list.length;
    function done() { left--; if (left <= 0) { for (var i = 0; i < result.length; i++) if (result[i]) arr.push(result[i]); cb(arr); } }
    list.forEach(function (f, i) {
      if (!/^image\//.test(f.type || '') && !/\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || '')) { done(); return; }
      var rd = new FileReader();
      rd.onload = function () { result[i] = { name: f.name || ('图片' + (i + 1)), data: String(rd.result || '') }; done(); };
      rd.onerror = function () { done(); };
      rd.readAsDataURL(f);
    });
  }

  function showOcrProgressModal() {
    var inner = '<div class="modal-box ocr-prog-box">' +
      '<div class="ocr-prog">' +
        '<div class="ocr-prog-ico">' + icon('image') + '</div>' +
        '<div class="ocr-prog-title" id="ocrProgTitle">正在准备离线识别引擎…</div>' +
        '<div class="ocr-prog-sub" id="ocrProgSub">首次识别需加载中英文模型（约 2~5 秒），之后会更快</div>' +
        '<div class="ocr-prog-track"><i id="ocrProgBar" style="width:6%"></i></div>' +
        '<div class="ocr-prog-tip">' + icon('shield') + ' 纯离线识别，图片不会上传到网络</div>' +
      '</div></div>';
    openModal(inner, { maskClose: false });
  }
  function setOcrProgress(frac, title, sub) {
    var bar = document.getElementById('ocrProgBar');
    var t = document.getElementById('ocrProgTitle');
    var s = document.getElementById('ocrProgSub');
    if (bar) bar.style.width = Math.max(4, Math.min(100, Math.round((frac || 0) * 100))) + '%';
    if (t && title) t.textContent = title;
    if (s && sub) s.textContent = sub;
  }

  function handlePickedImages(list, bankId) {
    if (!QSOcr) { toast('图片识别模块未加载'); return; }
    var arr = [];
    if (list && list.length) {
      for (var i = 0; i < list.length && i < IMG_MAX_FILES; i++) {
        var o = list[i];
        if (o && typeof o.data === 'string' && o.data.indexOf('data:image/') === 0) arr.push({ name: String(o.name || ('图片' + (i + 1))), data: o.data });
      }
    }
    if (!arr.length) { toast('没有可识别的图片'); return; }
    var total = arr.length;
    var runId = ++ocrRunId;
    showOcrProgressModal();
    var items = [], idx = 0;
    function step() {
      if (runId !== ocrRunId) return;
      if (idx >= total) {
        var okItems = items.filter(function (x) { return x.kind !== 'error'; });
        var errCount = items.length - okItems.length;
        if (!okItems.length) { closeModal(); toast('图片识别失败，请换一张清晰的图片重试'); return; }
        imgImport = {
          items: okItems,
          targetBankId: (bankId && getBank(bankId)) ? bankId : '',
          defaultNewName: '图片题库 ' + fmtDate(Date.now()) + ' ' + fmtTime(Date.now())
        };
        autoAssignFigures(imgImport);
        closeModal();
        if (errCount) toast('有 ' + errCount + ' 张图片识别失败，已跳过');
        renderImageImportPreview();
        return;
      }
      var cur = arr[idx];
      setOcrProgress(Math.max(0.04, idx / total), '正在识别第 ' + (idx + 1) + ' / ' + total + ' 张…', cur.name);
      QSOcr.recognize(cur.data, function (m) {
        if (runId !== ocrRunId) return;
        if (m && m.status === 'recognizing text') {
          var frac = (idx + (m.progress || 0)) / total;
          setOcrProgress(frac, '正在识别第 ' + (idx + 1) + ' / ' + total + ' 张（' + Math.round((m.progress || 0) * 100) + '%）', cur.name);
        } else if (m && m.status) {
          var map = { 'loading tesseract core': '正在加载识别核心…', 'initializing tesseract': '正在初始化识别引擎…', 'loading language traineddata': '正在加载中英文语言模型…', 'initializing api': '正在准备识别…' };
          setOcrProgress(Math.max(0.04, idx / total), map[m.status] || '正在加载离线识别引擎…', '首次识别约 2~5 秒，之后会更快');
        }
      }).then(function (rawText) {
        if (runId !== ocrRunId) return;
        var a = QSOcr.analyze(rawText);
        var kind = a.kind, questions = a.questions || [], ocrText = a.normalized || '';
        if (kind === 'question' && !questions.length) { kind = 'figure'; questions = []; }
        if (!ocrText) { kind = 'figure'; questions = []; }
        items.push({
          id: 'ii' + Date.now().toString(36) + '_' + idx + '_' + Math.floor(Math.random() * 1000).toString(36),
          name: cur.name, data: cur.data, kind: kind, ocrText: ocrText, questions: questions,
          confidence: a.confidence || 0.7, reasons: a.reasons || [], figureLabel: a.figureLabel || null,
          targetKey: '', autoTarget: '', qKeys: [], error: ''
        });
        idx++;
        setTimeout(step, 20);
      }).catch(function (err) {
        if (runId !== ocrRunId) return;
        items.push({
          id: 'ii' + Date.now().toString(36) + '_' + idx + '_' + Math.floor(Math.random() * 1000).toString(36),
          name: cur.name, data: cur.data, kind: 'error', ocrText: '', questions: [], confidence: 0,
          reasons: [], figureLabel: null, targetKey: '', autoTarget: '', qKeys: [],
          error: (err && err.message) ? err.message : '识别失败'
        });
        idx++;
        setTimeout(step, 20);
      });
    }
    setTimeout(step, 60);
  }

  // 原生端回调：返回用户选择/拍摄的图片（data URL 列表）
  window.__onImagesPicked = function () {
    var purpose = imagePickPurpose; imagePickPurpose = '';
    var bankId = imageImportBankId; imageImportBankId = '';
    var list = [], err = '';
    try {
      if (Android) {
        err = Android.getPickedImagesError ? (Android.getPickedImagesError() || '') : '';
        var s = Android.getPickedImages ? (Android.getPickedImages() || '[]') : '[]';
        try { list = JSON.parse(s) || []; } catch (e2) { list = []; }
      }
    } catch (e) { list = []; err = '读取图片失败'; }
    if (purpose === 'edit') {
      if (!list.length) { if (err) toast(err); return; }
      handleEditImagePicked(list[0]);
      return;
    }
    if (err) { toast(err); return; }
    if (!list.length) return; // 用户取消选择
    handlePickedImages(list, bankId);
  };

  function handleEditImagePicked(item) {
    if (!item || !editing || !item.data) return;
    if (!Array.isArray(editing.images)) editing.images = [];
    if (editing.images.length >= 4) { toast('最多添加 4 张配图'); return; }
    readEditForm();
    QSOcr.shrinkImage(item.data, 1200, 0.8).then(function (compressed) {
      var id = saveImageData(compressed);
      if (!id) { toast('图片保存失败，可能本机存储空间不足'); return; }
      if (!editing) return;
      if (!Array.isArray(editing.images)) editing.images = [];
      editing.images.push(id);
      renderEditModal();
      toast('配图已添加，记得点「保存修改」');
    }, function () { toast('图片处理失败，请换一张试试'); });
  }

  // 给识别出的题目分配临时键，供配图关联选择
  function tempQuestionMap(st) {
    var map = [];
    st.items.forEach(function (it) {
      it.qKeys = [];
      if (it.kind !== 'question') return;
      (it.questions || []).forEach(function (q, qi) {
        var key = it.id + '_q' + qi;
        it.qKeys.push(key);
        var stem = String((q && q.stem) || '').replace(/\s+/g, ' ');
        map.push({ key: key, itemId: it.id, qi: qi, q: q, label: '本题第 ' + (qi + 1) + ' 题：' + (stem.length > 24 ? stem.slice(0, 24) + '…' : stem) });
      });
    });
    return map;
  }

  function autoAssignFigures(st) {
    var map = tempQuestionMap(st);
    var bank = st.targetBankId ? getBank(st.targetBankId) : null;
    st.items.forEach(function (it, i) {
      if (it.kind !== 'figure') { it.targetKey = ''; return; }
      var target = '';
      // 1) 图注编号匹配本次识别出的题目（如 配图“图1” → 题干含“如图1/图1”的题）
      if (it.figureLabel && QSOcr) {
        for (var m = 0; m < map.length; m++) {
          if (QSOcr.figureMatchesQuestion(it.figureLabel, it.ocrText, map[m].q)) { target = map[m].key; break; }
        }
      }
      // 2) 匹配目标题库中已有题目
      if (!target && it.figureLabel && bank && QSOcr) {
        for (var b = 0; b < bank.questions.length; b++) {
          if (QSOcr.figureMatchesQuestion(it.figureLabel, it.ocrText, bank.questions[b])) { target = 'bk:' + bank.questions[b].id; break; }
        }
      }
      // 3) 同批次中前面最近的题目
      if (!target) {
        for (var p = i - 1; p >= 0; p--) {
          var pv = st.items[p];
          if (pv.kind === 'question' && pv.qKeys && pv.qKeys.length) { target = pv.qKeys[pv.qKeys.length - 1]; break; }
        }
      }
      // 4) 同批次中后面最近的题目
      if (!target) {
        for (var n = i + 1; n < st.items.length; n++) {
          var nx = st.items[n];
          if (nx.kind === 'question' && nx.qKeys && nx.qKeys.length) { target = nx.qKeys[0]; break; }
        }
      }
      it.targetKey = target || '';
      it.autoTarget = target || '';
    });
  }

  function findImgItem(id) {
    if (!imgImport) return null;
    for (var i = 0; i < imgImport.items.length; i++) if (imgImport.items[i].id === id) return imgImport.items[i];
    return null;
  }

  // 把预览弹窗里用户修改过的文字、目标题库、关联题目同步回 imgImport
  function readImageImportPreview() {
    if (!imgImport) return;
    var sel = document.getElementById('imgImportBankSel');
    if (sel) imgImport.targetBankId = sel.value || '';
    var body = document.getElementById('imgImportBody');
    if (!body) return;
    imgImport.items.forEach(function (it) {
      var ta = body.querySelector('[data-img-text="' + it.id + '"]');
      if (ta) it.ocrText = ta.value;
      var ts = body.querySelector('[data-img-target="' + it.id + '"]');
      if (ts) it.targetKey = ts.value || '';
    });
  }

  function targetOptionsHtml(st, it, map, bank) {
    var html = '<option value="">请选择要挂载的题目…</option>';
    if (map.length) {
      html += '<optgroup label="本次识别出的题目">';
      map.forEach(function (m) {
        html += '<option value="' + esc(m.key) + '"' + (it.targetKey === m.key ? ' selected' : '') + '>' + esc(m.label) + '</option>';
      });
      html += '</optgroup>';
    }
    if (bank && bank.questions.length) {
      html += '<optgroup label="已有题库「' + esc(bank.name.slice(0, 14)) + '」">';
      bank.questions.forEach(function (q, qi) {
        var key = 'bk:' + q.id;
        var stem = String(q.stem || '').replace(/\s+/g, ' ');
        html += '<option value="' + esc(key) + '"' + (it.targetKey === key ? ' selected' : '') + '>第 ' + (qi + 1) + ' 题：' + esc(stem.length > 24 ? stem.slice(0, 24) + '…' : stem) + '</option>';
      });
      html += '</optgroup>';
    }
    return html;
  }

  function renderImageImportPreview() {
    var st = imgImport;
    if (!st) { closeModal(); return; }
    var map = tempQuestionMap(st);
    var bank = st.targetBankId ? getBank(st.targetBankId) : null;
    var qCount = 0, fCount = 0;
    st.items.forEach(function (it) { if (it.kind === 'question') qCount += (it.questions || []).length; else if (it.kind === 'figure') fCount++; });

    var bankOpts = '<option value=""' + (!st.targetBankId ? ' selected' : '') + '>新建题库：' + esc(st.defaultNewName) + '</option>';
    db.banks.forEach(function (b) {
      bankOpts += '<option value="' + esc(b.id) + '"' + (st.targetBankId === b.id ? ' selected' : '') + '>导入到已有题库：' + esc(b.name.slice(0, 20)) + '（' + b.questions.length + ' 题）</option>';
    });

    var cards = '';
    st.items.forEach(function (it, idx) {
      var num = idx + 1;
      if (it.kind === 'question') {
        var qs = it.questions || [];
        var tc = { single: 0, multi: 0, judge: 0, short: 0, calc: 0 };
        qs.forEach(function (q) { tc[q.type] = (tc[q.type] || 0) + 1; });
        var parts = [];
        TYPE_ORDER.forEach(function (t) { if (tc[t]) parts.push(TYPE_SHORT[t] + ' ' + tc[t]); });
        cards += '<div class="img-item-card is-question">' +
          '<div class="ii-head">' +
            '<span class="ii-kind ii-q">' + icon('exam') + ' 完整题目</span>' +
            '<span class="ii-conf">置信度 ' + Math.round((it.confidence || 0.8) * 100) + '%</span>' +
            '<span class="ii-no">图片 ' + num + '</span>' +
          '</div>' +
          '<div class="ii-body">' +
            '<img class="ii-thumb" src="' + esc(it.data) + '" alt="识别图片">' +
            '<div class="ii-info">' +
              '<div class="ii-name">' + esc(it.name) + '</div>' +
              '<div class="ii-meta">将导入为 <b>' + qs.length + '</b> 道题' + (parts.length ? '（' + esc(parts.join(' · ')) + '）' : '') + '</div>' +
              (qs.length ? '<div class="ii-preview">' + esc(qs[0].stem.slice(0, 70)) + '</div>' : '<div class="ii-warn">没有解析出题目，请检查下方文字或改为配图</div>') +
            '</div>' +
          '</div>' +
          '<label class="ii-label">识别文字（可直接修改校对）</label>' +
          '<textarea class="input ii-text" data-img-text="' + esc(it.id) + '" rows="6">' + esc(it.ocrText) + '</textarea>' +
          '<div class="ii-actions">' +
            '<button class="btn ghost sm" data-act="img-toggle-kind" data-id="' + esc(it.id) + '">' + icon('image') + ' 改为配图</button>' +
            '<button class="btn light sm" data-act="img-remove-item" data-id="' + esc(it.id) + '">移除</button>' +
          '</div>' +
        '</div>';
      } else {
        cards += '<div class="img-item-card is-figure">' +
          '<div class="ii-head">' +
            '<span class="ii-kind ii-f">' + icon('image') + ' 题目配图</span>' +
            '<span class="ii-conf">置信度 ' + Math.round((it.confidence || 0.9) * 100) + '%</span>' +
            '<span class="ii-no">图片 ' + num + '</span>' +
          '</div>' +
          '<div class="ii-body">' +
            '<img class="ii-thumb" src="' + esc(it.data) + '" alt="识别配图">' +
            '<div class="ii-info">' +
              '<div class="ii-name">' + esc(it.name) + '</div>' +
              '<div class="ii-meta">' + (it.figureLabel ? '检测到图注 <b>' + esc(it.figureLabel) + '</b> · ' : '') + '将作为配图挂到下方所选题目</div>' +
              '<div class="ii-preview">' + esc((it.ocrText || '纯图形/图表（未识别到文字）').replace(/\n/g, ' ').slice(0, 70)) + '</div>' +
            '</div>' +
          '</div>' +
          '<label class="ii-label">关联到哪道题目？</label>' +
          '<select class="input ii-target" data-img-target="' + esc(it.id) + '">' + targetOptionsHtml(st, it, map, bank) + '</select>' +
          '<div class="ii-target-note' + (it.targetKey ? '' : ' warn') + '">' + (it.targetKey ? '已自动关联，可手动更换' : '未自动找到对应题目，请手动选择（或移除）') + '</div>' +
          '<div class="ii-actions">' +
            '<button class="btn ghost sm" data-act="img-toggle-kind" data-id="' + esc(it.id) + '">' + icon('exam') + ' 改为题目</button>' +
            '<button class="btn light sm" data-act="img-remove-item" data-id="' + esc(it.id) + '">移除</button>' +
          '</div>' +
        '</div>';
      }
    });

    var body = '<div class="img-import-sum">识别完成：<b>' + qCount + ' 道题</b> · <b>' + fCount + ' 张配图</b>。请核对识别结果，确认后导入。</div>' +
      '<div class="field img-bank-field"><label>导入到哪个题库</label><select class="input" id="imgImportBankSel">' + bankOpts + '</select></div>' +
      '<div class="img-item-list">' + cards + '</div>' +
      '<div class="img-import-hint">' + icon('bulb') + ' 配图会自动挂到题干写有对应「图1」等编号的题目，或同批次相邻题目；也可以在播放题时点「纠错」继续增删配图。</div>';

    var inner = '<div class="modal-box img-import-box">' +
      '<div class="modal-title"><span>图片识别结果</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
      '<div class="modal-body" id="imgImportBody">' + body + '</div>' +
      '<div class="img-import-foot">' +
        '<button class="btn light" style="flex:1" data-act="close-modal">取消</button>' +
        '<button class="btn primary" style="flex:1.5" data-act="img-confirm-import">确认导入</button>' +
      '</div>' +
    '</div>';
    openModal(inner, { maskClose: false });
  }

  function onImageTextChanged(id) {
    if (!imgImport) return;
    readImageImportPreview();
    var it = findImgItem(id); if (!it || it.kind !== 'question') return;
    var a = QSOcr.analyze(it.ocrText);
    it.questions = a.questions || [];
    if (a.figureLabel) it.figureLabel = a.figureLabel;
    autoAssignFigures(imgImport);
    renderImageImportPreview();
    if (!it.questions.length) toast('没有解析出题目，请检查文字内容或改为配图');
  }

  function toggleImageItemKind(id) {
    if (!imgImport) return;
    readImageImportPreview();
    var it = findImgItem(id); if (!it) return;
    if (it.kind === 'question') {
      var a1 = QSOcr.analyze(it.ocrText);
      it.kind = 'figure';
      it.questions = [];
      it.qKeys = [];
      it.figureLabel = a1.figureLabel || it.figureLabel || null;
    } else {
      var a2 = QSOcr.analyze(it.ocrText);
      var qs = a2.questions || [];
      if (!qs.length) { toast('识别文字不足以组成题目，请先选中文字检查或直接移除'); return; }
      it.kind = 'question';
      it.questions = qs;
      if (a2.normalized) it.ocrText = a2.normalized;
      it.targetKey = '';
    }
    autoAssignFigures(imgImport);
    renderImageImportPreview();
  }

  function removeImageItem(id) {
    if (!imgImport) return;
    readImageImportPreview();
    imgImport.items = imgImport.items.filter(function (it) { return it.id !== id; });
    if (!imgImport.items.length) { imgImport = null; closeModal(); toast('已取消本次图片导入'); return; }
    autoAssignFigures(imgImport);
    renderImageImportPreview();
  }

  function uniqueQid(used, base) {
    var id = base || ('q' + Date.now().toString(36));
    if (!used[id]) return id;
    var n = 2;
    while (used[id + '_' + n]) n++;
    return id + '_' + n;
  }

  function confirmImageImport() {
    if (!imgImport) return;
    readImageImportPreview();
    var st = imgImport;
    var targetBankId = st.targetBankId || '';
    var bank = targetBankId ? getBank(targetBankId) : null;
    if (targetBankId && !bank) { toast('目标题库不存在，请重新选择'); return; }
    var qItems = st.items.filter(function (it) { return it.kind === 'question'; });
    var fItems = st.items.filter(function (it) { return it.kind === 'figure'; });
    if (!qItems.length && !fItems.length) { toast('没有可导入的内容'); return; }

    // 1) 解析题目并分配不重复的题目 ID
    var tempMap = {}, newQs = [], used = {};
    if (bank) bank.questions.forEach(function (q) { used[q.id] = 1; });
    var badQuestion = false;
    qItems.forEach(function (it) {
      var a = QSOcr.analyze(it.ocrText);
      var qs = a.questions || [];
      if (!qs.length) { badQuestion = true; return; }
      it.qKeys = [];
      qs.forEach(function (q, qi) {
        var key = it.id + '_q' + qi;
        it.qKeys.push(key);
        var qid = uniqueQid(used, q.id || ('q' + Date.now().toString(36)));
        used[qid] = 1;
        q.id = qid;
        q.chapter = q.chapter || '';
        tempMap[key] = q;
        newQs.push(q);
      });
    });
    if (badQuestion) { toast('有图片没有解析出题目，请检查文字或改为配图'); return; }

    // 2) 校验所有配图的关联题目
    var figPlan = [], badFig = false;
    fItems.forEach(function (fig) {
      var key = fig.targetKey || '', target = null;
      if (key && tempMap[key]) target = tempMap[key];
      else if (key && key.indexOf('bk:') === 0 && bank) target = getQ(bank, key.slice(3));
      if (!target) { badFig = true; return; }
      figPlan.push({ fig: fig, target: target });
    });
    if (badFig) { toast('有配图还没有选择关联题目，请先选择或移除该配图'); return; }
    if (!newQs.length && !figPlan.length) { toast('没有可导入的内容'); return; }

    var oldIds = collectImageIds();
    var idx = 0;
    function saveNextFigure() {
      if (idx >= figPlan.length) { applyImport(); return; }
      var plan = figPlan[idx];
      QSOcr.shrinkImage(plan.fig.data, 1200, 0.8).then(function (compressed) {
        var id = saveImageData(compressed);
        if (!id) throw new Error('配图保存失败，可能本机存储空间不足');
        plan.imageId = id;
        idx++;
        saveNextFigure();
      }).catch(function (err) {
        toast((err && err.message) ? err.message : '配图保存失败');
      });
    }
    function applyImport() {
      var targetBank = bank;
      var createdNew = false;
      if (!targetBank) {
        targetBank = {
          id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36),
          name: st.defaultNewName, createdAt: Date.now(), updatedAt: Date.now(),
          questions: [], progress: emptyProgress()
        };
        db.banks.unshift(targetBank);
        createdNew = true;
      }
      newQs.forEach(function (q) { targetBank.questions.push(q); });
      figPlan.forEach(function (plan) {
        if (!Array.isArray(plan.target.images)) plan.target.images = [];
        if (plan.target.images.indexOf(plan.imageId) < 0) plan.target.images.push(plan.imageId);
      });
      targetBank.updatedAt = Date.now();
      ensureProgress(targetBank);
      saveDBNow();
      pruneImages(oldIds);
      var addedQ = newQs.length, addedF = figPlan.length;
      imgImport = null;
      closeModal();
      toast(addedQ ? ('已导入 ' + addedQ + ' 道题' + (addedF ? '、' + addedF + ' 张配图' : '')) : ('已添加 ' + addedF + ' 张配图'));
      navStack = [{ name: 'home' }, { name: 'detail', bankId: targetBank.id }];
      render();
    }
    if (figPlan.length) saveNextFigure(); else applyImport();
  }

  // 供调试 / 自动化测试：直接以 data URL 列表走完整识别导入流程
  window.__imageImportFromData = function (list, bankId) { handlePickedImages(list, bankId || ''); };
  window.__getImageImportState = function () { return imgImport; };

  // ================= 格式说明 =================
  function openHelp() {
    var ex = '一、单项选择题（每题2分）\n1. 习近平新时代中国特色社会主义思想的核心内容是（ ）。\nA. 十个明确  B. 八个明确  C. 十四个坚持  D. 两个确立\n答案：A\n解析：……\n\n二、多项选择题\n1. 新发展理念包括（ ）。\nA. 创新 B. 协调 C. 绿色 D. 开放 E. 共享\n答案：ABCDE\n\n三、判断题\n1. 依法治国是基本方略。（ ）\n答案：√\n\n四、简答题\n1. 简述社会主义核心价值观。\n答：……\n\n五、计算题\n1. 已知……求……\n解：……';
    var body =
      '<div class="help-step"><div class="help-num">1</div><div class="help-txt">把题目整理成 <b>Word 文档（.docx）</b>或<b>文字版 PDF</b>；旧版 .doc 请先另存为 .docx，扫描版/图片版 PDF 请改用「图片识别导入」。</div></div>' +
      '<div class="help-step"><div class="help-num">2</div><div class="help-txt">每道题以 <b>数字序号</b> 开头（如 <b>1.</b> <b>1、</b>），选项写成 <b>A. B. C. D.</b>，答案用 <b>答案：A</b> 或 <b>【答案】A</b>，解析用 <b>解析：</b> 或 <b>【解析】</b>。简答/计算题答案可用 <b>答：</b> <b>解：</b> <b>参考答案：</b>。</div></div>' +
      '<div class="help-step"><div class="help-num">3</div><div class="help-txt">在大题标题里写清题型，如 <b>一、单项选择题</b>、<b>二、多选题</b>、<b>三、判断题</b>、<b>四、简答题</b>、<b>五、计算题</b>；章节标题写成 <b>第一章 XXX</b> 即可支持章节练习。单题也可在题干前加 <b>【单选】【多选】【判断】【简答】【计算】</b> 或 <b>判断：</b> 等前缀。</div></div>' +
      '<div class="help-step"><div class="help-num">4</div><div class="help-txt">也支持答案嵌在题干括号里的写法，如 <b>（ A ）</b>、<b>（ √ ）</b>，以及「题目 | 答案」两列表格。识别不准确的题可在刷题时点「纠错」手动修改。</div></div>' +
      '<div class="help-step"><div class="help-num">5</div><div class="help-txt"><b>图片识别导入：</b>在首页或题库详情点「图片识别导入」，选择题目截图或配图（一次最多 9 张）。识别为<b>完整题目</b>的图片会自动提取文字并整理成题目；识别为<b>配图</b>的图片会自动挂到同批次相邻题目，或题干中写有「如图1」「图1」的对应题目。导入前可在预览中核对文字、改为配图/题目、手动选择关联题目。</div></div>' +
      '<div class="help-step"><div class="help-num">6</div><div class="help-txt"><b>错题本与错题次数：</b>题库详情页点「错题本」后，可选<b>背题模式</b>、<b>答题模式</b>或<b>错题次数</b>。错题次数按每道题累计答错的次数分成「错1次」「错2次」「错3次」…，点击任一档开始练习，题内仍可随时切换背题 / 答题模式；每答错一次记 1 次，答对后移出错题本但保留历史错误次数。</div></div>' +
      '<div class="help-step"><div class="help-num">7</div><div class="help-txt"><b>随机练习记忆：</b>随机练习会记住每道题的作答情况，下一轮出题时<b>优先安排未作答和答错过的题目</b>，已答对的题排在后面；每一档内部仍然随机打乱，避免每次都是同一顺序。</div></div>' +
      '<div class="help-txt" style="margin-bottom:4px"><b>示例：</b></div>' +
      '<div class="help-example">' + esc(ex).replace(/^(一、.*|二、.*|三、.*|四、.*|五、.*)$/gm, '<b>$1</b>') + '</div>' +
      '<button class="btn primary block" style="margin-top:10px" data-act="close-modal">我知道了</button>';
    openModal(modalBox('题库格式与图片识别说明', body, { maskClose: true }));
  }

  function openImportFail(name) {
    var body = '<div class="help-txt">没有从 <b>' + esc(name) + '</b> 中识别出题目，可能是文档格式不符合常见试卷排版。请检查：</div>' +
      '<div class="help-step" style="margin-top:10px"><div class="help-num">1</div><div class="help-txt">题目是否以数字序号开头（如 <b>1.</b> 或 <b>1、</b>）？</div></div>' +
      '<div class="help-step"><div class="help-num">2</div><div class="help-txt">文件是否为真正的 <b>.docx / .pdf</b>（不是改了后缀名的 .doc、加密 PDF 或扫描图片版文档）？</div></div>' +
      '<div class="help-step"><div class="help-num">3</div><div class="help-txt">题目文字是否在图片里？扫描版文档请使用「图片识别导入」；文本型 Word/PDF 建议使用普通段落和表格排版。</div></div>' +
      '<div style="display:flex;gap:10px;margin-top:14px"><button class="btn light" style="flex:1" data-act="close-modal">关闭</button><button class="btn primary" style="flex:1" data-act="show-help">查看格式说明</button></div>';
    openModal(modalBox('未识别到题目', body, { maskClose: true }));
  }

  // ================= 导入题库 =================
  function importFromDocxText(name, text) {
    var res;
    try { res = Parser.parseText(text); } catch (e) { res = { questions: [], counts: {}, warnNoAnswer: 0 }; }
    if (!res.questions || !res.questions.length) { openImportFail(name); return; }
    var fileName = /\.(docx|pdf|txt|md)$/i.test(name) ? name : (name.replace(/\.[^.]+$/, '') + '.docx');
    var existIdx = -1;
    for (var i = 0; i < db.banks.length; i++) if (db.banks[i].name === fileName) { existIdx = i; break; }
    var apply = function (overwrite) {
      var oldIds = collectImageIds();
      var bank = {
        id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36),
        name: fileName, createdAt: Date.now(), updatedAt: Date.now(),
        questions: res.questions, progress: emptyProgress()
      };
      if (overwrite && existIdx >= 0) { bank.id = db.banks[existIdx].id; db.banks[existIdx] = bank; }
      else { db.banks.unshift(bank); }
      saveDBNow();
      pruneImages(oldIds);
      showImportSummary(bank, res);
    };
    if (existIdx >= 0) {
      openConfirm('已存在同名题库', '「' + fileName + '」已存在，是否覆盖原题库？覆盖后该题库的刷题记录将被清空。', '覆盖导入', '取消', function () { apply(true); });
    } else {
      apply(false);
    }
  }

  // ================= PDF 导入（离线 pdf.js 提取文字） =================
  var pdfParsing = false;
  function base64ToBytes(b64) {
    var bin = atob(b64 || '');
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function pdfPageText(items) {
    var lines = [], line = '', lastY = null, lastX = null, lastH = 10;
    function flush() {
      var t = line.replace(/[ \t]+$/, '').replace(/^[ \t]+/, '');
      if (t.trim()) lines.push(t);
      line = '';
    }
    for (var i = 0; i < items.length; i++) {
      var it = items[i], str = it.str || '';
      if (!str) { if (it.hasEOL) flush(); continue; }
      var tr = it.transform || [1, 0, 0, 1, 0, 0];
      var x = tr[4] || 0, y = tr[5] || 0, h = Math.abs(tr[3]) || it.height || 10;
      if (lastY === null) {
        line = str;
      } else if (Math.abs(y - lastY) > Math.max(h, lastH) * 0.55) {
        flush(); line = str;
      } else {
        var gap = x - lastX;
        var prevCh = line ? line.charAt(line.length - 1) : '';
        var nextCh = str.charAt(0);
        var cjk = /[\u3000-\u9fff\uff00-\uffef\u2e80-\u2eff]/;
        if (gap > h * 1.4 || (gap > h * 0.55 && !(cjk.test(prevCh) && cjk.test(nextCh)))) line += ' ';
        line += str;
      }
      lastY = y; lastX = x + (it.width || 0); lastH = h;
      if (it.hasEOL) flush();
    }
    flush();
    return lines.join('\n');
  }
  function cleanPdfText(raw) {
    var out = [];
    String(raw || '').replace(/\r/g, '').split('\n').forEach(function (line) {
      line = line.replace(/[ \t]+/g, ' ').trim();
      if (!line) return;
      if (/^(?:第\s*\d+\s*页(?:\s*[/，,]?\s*共\s*\d+\s*页)?|[-—–]\s*\d+\s*[-—–]|\d{1,4}\s*\/\s*\d{1,4}|\d{1,4})$/.test(line)) return;
      out.push(line);
    });
    return out.join('\n');
  }
  function extractPdfTextFromBytes(bytes) {
    if (!PDFJS) return Promise.reject(new Error('PDF 解析组件未加载'));
    return PDFJS.getDocument({
      data: bytes,
      cMapUrl: PDF_BASE + 'cmaps/',
      cMapPacked: true,
      standardFontDataUrl: PDF_BASE + 'standard_fonts/'
    }).promise.then(function (pdf) {
      var pages = [], chain = Promise.resolve();
      for (var p = 1; p <= pdf.numPages; p++) {
        chain = chain.then(function (pageNo) {
          return function () {
            return pdf.getPage(pageNo).then(function (page) {
              return page.getTextContent({ normalizeWhitespace: false }).then(function (tc) {
                pages.push(pdfPageText(tc.items || []));
                try { page.cleanup(); } catch (e) {}
              });
            });
          };
        }(p));
      }
      return chain.then(function () {
        try { pdf.destroy(); } catch (e) {}
        return cleanPdfText(pages.join('\n'));
      });
    });
  }
  function importPdfBase64(name, b64) {
    if (pdfParsing) { toast('正在解析 PDF，请稍候…'); return Promise.resolve(); }
    if (!PDFJS) { toast('PDF 解析组件未加载，请更新 App 后重试'); return Promise.resolve(); }
    if (!b64) { toast('未能读取 PDF 文件'); return Promise.resolve(); }
    pdfParsing = true;
    toast('正在解析 PDF…');
    var bytes;
    try { bytes = base64ToBytes(b64); } catch (e) { pdfParsing = false; toast('PDF 文件读取失败'); return Promise.resolve(); }
    return extractPdfTextFromBytes(bytes).then(function (text) {
      pdfParsing = false;
      if (!text || !text.trim()) { toast('PDF 未提取到文字，可能是扫描版/图片版，请改用「图片识别导入」'); return; }
      importFromDocxText(name || '题库.pdf', text);
    }).catch(function (e) {
      pdfParsing = false;
      var msg = e && e.message ? e.message : '无法解析该 PDF';
      toast('PDF 解析失败：' + msg + '（加密或损坏的 PDF 暂不支持）');
    });
  }

  function showImportSummary(bank, res) {
    var c = res.counts;
    var chips = '';
    TYPE_ORDER.forEach(function (t) { chips += '<span class="stat-chip">' + TYPE_NAMES[t] + ' <b>' + (c[t] || 0) + '</b></span>'; });
    var body = '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px"><div style="width:42px;height:42px;border-radius:13px;background:var(--ok-bg);color:var(--ok);display:flex;align-items:center;justify-content:center;font-size:24px;flex:none">' + icon('checkCircle') + '</div>' +
      '<div style="min-width:0"><div style="font-size:15.5px;font-weight:700;color:var(--text);word-break:break-all">' + esc(bank.name) + '</div><div style="font-size:12.5px;color:var(--sub);margin-top:2px">共识别出 ' + res.questions.length + ' 道题</div></div></div>' +
      '<div class="stat-chips">' + chips + '</div>' +
      (res.warnNoAnswer ? '<div style="margin-top:12px;background:var(--warn-bg);color:#A86512;border-radius:10px;padding:9px 11px;font-size:12.5px;line-height:1.6">提示：有 ' + res.warnNoAnswer + ' 道题未识别到答案（不影响刷题，可在题卡下方点「纠错」补充）。</div>' : '') +
      '<div style="display:flex;gap:10px;margin-top:16px">' +
      '<button class="btn light" style="flex:1" data-act="close-modal">留在首页</button>' +
      '<button class="btn primary" style="flex:1.4" data-act="goto-bank" data-id="' + esc(bank.id) + '">进入题库刷题</button></div>';
    openModal(modalBox('导入成功', body, { maskClose: true }));
  }

  // 供调试 / 预览使用：直接以文本导入题库
  window.__importText = function (name, text) { importFromDocxText(name || '题库.docx', text || ''); };
  window.__importPdfBase64 = function (name, b64) { return importPdfBase64(name || '题库.pdf', b64 || ''); };
  window.__onDocxReady = function () {
    try {
      if (!Android) return;
      var err = Android.getLastError();
      if (err) { toast(err); return; }
      var name = Android.getLastFileName() || '题库.docx';
      var fileType = Android.getLastFileType ? (Android.getLastFileType() || 'text') : 'text';
      if (fileType === 'pdf') {
        var b64 = Android.getLastPdfBase64 ? (Android.getLastPdfBase64() || '') : '';
        if (!b64) { toast('未能读取 PDF 文件'); return; }
        importPdfBase64(name, b64);
        return;
      }
      var text = Android.getLastText() || '';
      if (!text.trim()) { openImportFail(name); return; }
      importFromDocxText(name, text);
    } catch (e) { toast('导入出错：' + (e && e.message)); }
  };

  // ================= 备份导出 / 导入 =================
  window.__onBackupSaved = function (ok, path) {
    if (ok) toast('备份已导出' + (path ? '：' + path : ''));
    else toast('已取消导出');
  };
  window.__onBackupReady = function () {
    try {
      if (!Android) return;
      var err = Android.getLastError();
      if (err) { toast(err); return; }
      var s = Android.getLastImport() || '';
      var data = JSON.parse(s);
      if (!data || !Array.isArray(data.banks)) { toast('备份文件格式不正确'); return; }
      askImportData(data);
    } catch (e) { toast('备份文件读取失败'); }
  };
  function askImportData(data) {
    var qCount = 0; data.banks.forEach(function (b) { qCount += (b.questions || []).length; });
    var imgCount = data.images && typeof data.images === 'object' ? Object.keys(data.images).length : 0;
    openConfirm('导入备份', '备份中包含 ' + data.banks.length + ' 个题库、' + qCount + ' 道题' + (imgCount ? '、' + imgCount + ' 张配图' : '') + '。导入后将覆盖当前全部数据，确定继续吗？', '覆盖导入', '取消', function () {
      var oldIds = collectImageIds();
      if (data.images && typeof data.images === 'object') {
        for (var imgId in data.images) {
          var d = data.images[imgId];
          if (d && typeof d === 'string' && d.indexOf('data:image/') === 0) Store.set('img_' + imgId, d);
        }
      }
      data.banks.forEach(function (b) { b.progress = b.progress || emptyProgress(); ensureProgress(b); });
      db = { banks: data.banks };
      saveDBNow();
      pruneImages(oldIds);
      navStack = [{ name: 'home' }];
      render();
      toast('备份导入成功');
    }, true);
  }
  function doExportFallback() {
    try {
      var blob = new Blob([exportPayload()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '刷题备份_' + fmtDate(Date.now()).replace(/-/g, '') + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    } catch (e) { toast('导出失败'); }
  }

  // ================= 纠错编辑 =================
  function openEditModal(q) {
    var isChoice = (q.type === 'single' || q.type === 'multi');
    var opts = (q.options || []).map(function (o) { return { k: o.k, t: o.t }; });
    if (isChoice && opts.length < 2) {
      opts = [{ k: 'A', t: '' }, { k: 'B', t: '' }, { k: 'C', t: '' }, { k: 'D', t: '' }];
    }
    var answer;
    if (isChoice) answer = Array.isArray(q.answer) ? q.answer.slice() : [];
    else if (q.type === 'judge') answer = q.answer || '';
    else answer = q.answer || '';
    editing = { qid: q.id, type: q.type, chapter: q.chapter || '', stem: q.stem || '', analysis: q.analysis || '', options: opts, answer: answer, images: Array.isArray(q.images) ? q.images.slice() : [] };
    renderEditModal();
  }
  function readEditForm() {
    if (!editing) return;
    var stem = $('#editStem'); if (stem) editing.stem = stem.value;
    var ana = $('#editAna'); if (ana) editing.analysis = ana.value;
    var ch = $('#editChapter'); if (ch) editing.chapter = ch.value;
    var optInputs = modalRoot.querySelectorAll('[data-opt-idx]');
    if (optInputs.length) {
      editing.options = [];
      for (var i = 0; i < optInputs.length; i++) {
        var el = optInputs[i];
        editing.options.push({ k: String.fromCharCode(65 + editing.options.length), t: el.value });
      }
    }
    var ansArea = $('#editSubjAns'); if (ansArea) editing.answer = ansArea.value;
  }
  function renderEditModal() {
    var e = editing; if (!e) return;
    var isChoice = (e.type === 'single' || e.type === 'multi');
    var typeSeg = TYPE_ORDER.map(function (t) {
      return '<button class="ans-chip ' + (e.type === t ? 'on' : '') + '" data-act="edit-set-type" data-v="' + t + '">' + TYPE_SHORT[t] + '</button>';
    }).join('');
    var html = '<div class="field"><label>题型</label><div class="ans-chips">' + typeSeg + '</div></div>' +
      '<div class="field"><label>所属章节（可留空）</label><input class="input" id="editChapter" value="' + esc(e.chapter) + '" placeholder="如：第一章 绪论"></div>' +
      '<div class="field"><label>题干</label><textarea class="input" id="editStem" style="min-height:92px">' + esc(e.stem) + '</textarea></div>';
    // 题目配图（可移除、可追加，最多 4 张）
    var eImgs = [];
    if (Array.isArray(e.images)) {
      e.images.forEach(function (id, idx) { var s = imageSrc(id); if (s) eImgs.push({ idx: idx, src: s }); });
    }
    html += '<div class="field"><label>题目配图（可选，最多 4 张）</label>';
    if (eImgs.length) {
      html += '<div class="edit-figs">';
      eImgs.forEach(function (x) {
        html += '<div class="edit-fig"><img src="' + esc(x.src) + '" alt="题目配图"><button class="edit-fig-del" data-act="edit-del-image" data-i="' + x.idx + '" aria-label="移除配图">' + icon('x') + '</button></div>';
      });
      html += '</div>';
    }
    html += '<button class="btn ghost sm" data-act="edit-add-image">' + icon('image') + ' ' + (eImgs.length ? '继续添加配图' : '添加配图') + '</button>' +
      '<div class="set-desc" style="margin-top:6px">可从相册选图或截取题目配图，自动压缩后仅保存在本机</div></div>';
    if (isChoice) {
      html += '<div class="field"><label>选项（至少 2 个）</label><div id="editOpts">';
      e.options.forEach(function (o, i) {
        html += '<div class="opt-edit-row"><span class="opt-edit-key">' + String.fromCharCode(65 + i) + '</span>' +
          '<input class="input" data-opt-idx="' + i + '" value="' + esc(o.t) + '" placeholder="选项内容">' +
          (e.options.length > 2 ? '<button class="opt-edit-del" data-act="edit-del-opt" data-i="' + i + '">' + icon('x') + '</button>' : '') +
          '</div>';
      });
      html += '</div><button class="btn sm ghost" data-act="edit-add-opt">' + icon('plus') + ' 添加选项</button></div>';
      html += '<div class="field"><label>正确答案（多选可多选）</label><div class="ans-chips">';
      e.options.forEach(function (o, i) {
        var k = String.fromCharCode(65 + i);
        var on = Array.isArray(e.answer) && e.answer.indexOf(k) >= 0;
        html += '<button class="ans-chip ' + (on ? 'on' : '') + '" data-act="edit-toggle-ans" data-k="' + k + '">' + k + '</button>';
      });
      html += '</div></div>';
    } else if (e.type === 'judge') {
      html += '<div class="field"><label>正确答案</label><div class="ans-chips">' +
        '<button class="ans-chip ' + (e.answer === 'T' ? 'on' : '') + '" data-act="edit-set-ans" data-v="T">正确</button>' +
        '<button class="ans-chip ' + (e.answer === 'F' ? 'on' : '') + '" data-act="edit-set-ans" data-v="F">错误</button>' +
        '</div></div>';
    } else {
      html += '<div class="field"><label>参考答案</label><textarea class="input" id="editSubjAns" style="min-height:100px">' + esc(e.answer) + '</textarea></div>';
    }
    html += '<div class="field"><label>解析（可留空）</label><textarea class="input" id="editAna" style="min-height:80px">' + esc(e.analysis) + '</textarea></div>';
    html += '<div style="display:flex;gap:10px;margin-top:6px"><button class="btn light" style="flex:1" data-act="close-modal">取消</button><button class="btn primary" style="flex:1.3" data-act="save-edit">保存修改</button></div>';

    var inner = '<div class="modal-box" style="width:min(92%,430px)">' +
      '<div class="modal-title"><span>纠错 · 编辑题目</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
      '<div class="modal-body" id="editModalBody">' + html + '</div></div>';
    var bodyEl = $('#editModalBody');
    if (bodyEl) { bodyEl.innerHTML = html; }
    else openModal(inner, { maskClose: false });
  }
  function saveEdit() {
    readEditForm();
    var e = editing; if (!e) return;
    if (!e.stem || !e.stem.trim()) { toast('题干不能为空'); return; }
    var bank = curBank() || (lastResult ? getBank(lastResult.bankId) : null);
    var qid = e.qid;
    var q = bank ? getQ(bank, qid) : null;
    if (!q) {
      // 可能从收藏/笔记页进入：全局查找
      for (var i = 0; i < db.banks.length && !q; i++) q = getQ(db.banks[i], qid);
      bank = q ? (bank || null) : null;
    }
    if (!q) { toast('找不到该题目'); return; }
    var isChoice = (e.type === 'single' || e.type === 'multi');
    var newQ = { type: e.type, chapter: (e.chapter || '').trim(), stem: e.stem.trim(), analysis: (e.analysis || '').trim() };
    if (isChoice) {
      var opts = [];
      e.options.forEach(function (o, i) { if (String(o.t || '').trim()) opts.push({ k: String.fromCharCode(65 + opts.length), t: String(o.t).trim() }); });
      if (opts.length < 2) { toast('选项至少需要 2 个'); return; }
      var keys = opts.map(function (o) { return o.k; });
      var ans = (e.answer || []).filter(function (k) { return keys.indexOf(k) >= 0; }).sort();
      if (e.type === 'single' && ans.length > 1) ans = [ans[0]];
      newQ.options = opts;
      newQ.answer = ans;
      newQ.hasAnswer = ans.length > 0;
    } else if (e.type === 'judge') {
      newQ.options = [];
      newQ.answer = (e.answer === 'T' || e.answer === 'F') ? e.answer : '';
      newQ.hasAnswer = !!newQ.answer;
    } else {
      newQ.options = [];
      newQ.answer = String(e.answer || '').trim();
      newQ.hasAnswer = !!newQ.answer;
    }
    var oldIds = collectImageIds();
    q.type = newQ.type; q.chapter = newQ.chapter; q.stem = newQ.stem; q.analysis = newQ.analysis;
    q.options = newQ.options; q.answer = newQ.answer; q.hasAnswer = newQ.hasAnswer;
    var keepImages = (e.images || []).filter(function (id) { return id && imageSrc(id); });
    if (keepImages.length) q.images = keepImages; else delete q.images;
    saveDBNow();
    pruneImages(oldIds);
    editing = null;
    closeModal();
    toast('已保存修改');
    render(true);
  }

  // ================= 笔记 =================
  function openNoteModal(q) {
    var bank = curBank() || (lastResult ? getBank(lastResult.bankId) : null);
    if (!bank) { for (var i = 0; i < db.banks.length; i++) { var qq = getQ(db.banks[i], q.id); if (qq) { bank = db.banks[i]; break; } } }
    if (!bank) return;
    var p = ensureProgress(bank);
    var cur = p.notes[q.id] || '';
    var body = '<div style="font-size:13px;color:var(--sub);line-height:1.6;margin-bottom:10px;max-height:70px;overflow:hidden">' + esc(q.stem.slice(0, 90)) + (q.stem.length > 90 ? '…' : '') + '</div>' +
      '<textarea class="input" id="noteInput" style="min-height:130px" placeholder="写下这道题的易错点、记忆口诀或解题思路…">' + esc(cur) + '</textarea>' +
      '<div style="display:flex;gap:10px;margin-top:12px"><button class="btn light" style="flex:1" data-act="close-modal">取消</button><button class="btn primary" style="flex:1.3" data-act="save-note" data-qid="' + esc(q.id) + '">保存笔记</button></div>';
    openModal(modalBox('笔记', body, { maskClose: true }));
  }

  // ================= 练习结束弹窗 =================
  function finishPractice() {
    if (!session) return;
    var bank = curBank(); if (!bank) return;
    var right = 0, wrong = 0, undone = 0, wrongIds = [];
    session.qids.forEach(function (qid) {
      var a = session.answers[qid];
      if (!a) { undone++; return; }
      if (a.correct === true) right++;
      else if (a.correct === false) { wrong++; wrongIds.push(qid); }
      else if (a.revealed || a.submitted) { /* 未判分 */ }
      else undone++;
    });
    var used = Math.round((Date.now() - session.startTime) / 1000);
    var recite = isReciteSession();
    var statsHtml = recite
      ? '<div class="result-stats" style="border-top:none;padding-top:12px;margin-top:12px">' +
          '<div class="rs-item g"><b>' + session.qids.length + '</b><span>已背题数</span></div>' +
          '<div class="rs-item"><b>' + fmtClock(used) + '</b><span>用时</span></div>' +
        '</div>'
      : '<div class="result-stats" style="border-top:none;padding-top:12px;margin-top:12px">' +
        '<div class="rs-item g"><b>' + right + '</b><span>答对</span></div>' +
        '<div class="rs-item r"><b>' + wrong + '</b><span>答错</span></div>' +
        '<div class="rs-item"><b>' + undone + '</b><span>未作答</span></div>' +
        '<div class="rs-item"><b>' + session.qids.length + '</b><span>总题数</span></div>' +
      '</div>';
    var body = '<div style="text-align:center;padding:6px 0 2px">' +
      '<div style="font-size:44px;color:var(--primary);margin-bottom:4px">' + icon('flag') + '</div>' +
      '<div style="font-size:18px;font-weight:700;color:var(--text)">' + (recite ? '本轮背题完成！' : '本轮练习完成！') + '</div>' +
      '<div style="font-size:12.5px;color:var(--sub);margin-top:4px">' + MAX_TITLE(session.title) + ' · 用时 ' + fmtDur(used) + '</div>' +
      statsHtml + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:10px;margin-top:18px">' +
      '<button class="btn primary block" data-act="finish-close">继续看题 / 答题卡</button>' +
      (!recite && wrongIds.length ? '<button class="btn ghost block" data-act="finish-redo" data-ids="' + wrongIds.join(',') + '">立即巩固这 ' + wrongIds.length + ' 道错题</button>' : '') +
      '<button class="btn light block" data-act="finish-back">返回题库</button>' +
      '</div>';
    openModal(modalBox('', body, { maskClose: true }).replace('<div class="modal-body ">', '<div class="modal-body">'), { maskClose: true });
  }
  function MAX_TITLE(t) { return esc(t || ''); }

  // ================= 事件分发 =================
  var acts = {
    'close-modal': function (el) {
      if (el.classList.contains('modal-mask') && el.dataset.mask === '0') return;
      closeModal();
    },
    'confirm-ok': function () {
      var cb = confirmCb; confirmCb = null; closeModal();
      if (cb) cb();
    },
    'go-home': function () { navStack = [{ name: 'home' }]; render(); },
    'back': function () {
      var r = currentRoute();
      if (r.name === 'quiz' && session && session.exam && !session.review && !session.submitted) { openExitConfirm(); return; }
      back();
    },
    'import': function () {
      if (Android && Android.pickDocx) { Android.pickDocx(); return; }
      toast('请在手机 App 内导入 .docx / .pdf 文件（当前为预览模式）');
    },
    'import-images': function (el) {
      startImageImport((el && el.dataset && el.dataset.bank) || '');
    },
    'zoom-fig': function (el) {
      var q = curQ(); if (!q || !Array.isArray(q.images)) return;
      var imgs = [];
      for (var i = 0; i < q.images.length; i++) { var s = imageSrc(q.images[i]); if (s) imgs.push(s); }
      var idx = parseInt(el.dataset.idx, 10); if (isNaN(idx)) idx = 0;
      var src = imgs[idx]; if (!src) return;
      var inner = '<div class="modal-box fig-zoom-box">' +
        '<div class="fig-zoom-head"><span>题目配图' + (imgs.length > 1 ? '（' + (idx + 1) + '/' + imgs.length + '）' : '') + '</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
        '<div class="fig-zoom-body"><img src="' + esc(src) + '" alt="题目配图"></div>' +
      '</div>';
      openModal(inner, { maskClose: true });
    },
    'img-toggle-kind': function (el) { toggleImageItemKind(el.dataset.id); },
    'img-remove-item': function (el) { removeImageItem(el.dataset.id); },
    'img-confirm-import': function () { confirmImageImport(); },
    'open-bank': function (el) { go({ name: 'detail', bankId: el.dataset.id }); },
    'bank-menu': function (el, e) {
      e.stopPropagation();
      var bank = getBank(el.dataset.id); if (!bank) return;
      var inner = '<div class="modal-box sheet">' +
        '<div class="modal-title"><span style="font-size:15px;word-break:break-all">' + esc(bank.name) + '</span><button class="m-close" data-act="close-modal">' + icon('x') + '</button></div>' +
        '<div class="modal-body pad0">' +
        '<button class="sheet-row" data-act="rename-bank" data-id="' + esc(bank.id) + '"><div class="sr-ico">' + icon('note') + '</div><div class="sr-main"><div class="sr-title">重命名题库</div></div></button>' +
        '<button class="sheet-row" data-act="reset-bank-progress" data-id="' + esc(bank.id) + '"><div class="sr-ico">' + icon('refresh') + '</div><div class="sr-main"><div class="sr-title">重置刷题进度</div><div class="sr-sub">保留题目，清空对错、收藏、笔记记录</div></div></button>' +
        '<button class="sheet-row" data-act="delete-bank" data-id="' + esc(bank.id) + '"><div class="sr-ico" style="background:var(--err-bg);color:var(--err)">' + icon('trash') + '</div><div class="sr-main"><div class="sr-title" style="color:var(--err)">删除题库</div></div></button>' +
        '<button class="sheet-row" data-act="close-modal"><div class="sr-main" style="text-align:center;color:var(--sub)">取消</div></button>' +
        '</div></div>';
      openModal(inner, { maskClose: true });
    },
    'rename-bank': function (el) {
      var bank = getBank(el.dataset.id); if (!bank) return;
      var body = '<div class="field"><label>题库名称</label><input class="input" id="renameInput" value="' + esc(bank.name) + '"></div>' +
        '<div style="display:flex;gap:10px;margin-top:8px"><button class="btn light" style="flex:1" data-act="close-modal">取消</button><button class="btn primary" style="flex:1.2" data-act="do-rename" data-id="' + esc(bank.id) + '">保存</button></div>';
      openModal(modalBox('重命名题库', body, { maskClose: true }));
    },
    'do-rename': function (el) {
      var bank = getBank(el.dataset.id); if (!bank) return;
      var v = ($('#renameInput') || {}).value || '';
      v = v.trim();
      if (!v) { toast('名称不能为空'); return; }
      bank.name = v; saveDBNow(); closeModal(); render(true); toast('已重命名');
    },
    'delete-bank': function (el) {
      var id = el.dataset.id; var bank = getBank(id); if (!bank) return;
      openConfirm('删除题库', '确定删除「' + bank.name + '」吗？题目和刷题记录将被永久删除。', '删除', '取消', function () {
        var oldIds = collectImageIds();
        db.banks = db.banks.filter(function (b) { return b.id !== id; });
        saveDBNow();
        pruneImages(oldIds);
        if (session && session.bankId === id) { session = null; stopTimerTick(); }
        navStack = [{ name: 'home' }];
        render();
        toast('已删除');
      }, true);
    },
    'reset-bank-progress': function (el) {
      var bank = getBank(el.dataset.id); if (!bank) return;
      openConfirm('重置刷题进度', '将清空该题库的对错记录、收藏、笔记和成绩记录（题目保留）。确定重置吗？', '重置', '取消', function () {
        bank.progress = emptyProgress(); saveDBNow(); render(true); toast('已重置进度');
      }, true);
    },
    'start-mode': function (el) {
      var bank = curBankForDetail(); if (!bank) return;
      var mode = el.dataset.mode;
      // 详情页里的行：使用 detail 路由的 bankId
      var r = currentRoute();
      if (r.name === 'detail') bank = getBank(r.bankId);
      handleStartMode(bank, mode);
    },
    'wrong-choice': function (el) {
      var r = currentRoute(); var bank = r && r.bankId ? getBank(r.bankId) : null; if (!bank) return;
      var v = el.dataset.v === 'recite' ? 'recite' : 'answer';
      var qs = poolByMode(bank, 'wrong').map(function (q) { return q.id; });
      if (!qs.length) { wrongEmptyTip(); return; }
      closeModal();
      startSession(bank, qs, { source: 'wrong', title: '错题本', studyMode: v, lockMode: false });
    },
    'wrong-times': function (el) { /* 错题次数面板已在弹窗中直接展示，点击仅保持选中状态 */ },
    'wrong-times-go': function (el) {
      var r = currentRoute(); var bank = r && r.bankId ? getBank(r.bankId) : null; if (!bank) return;
      var n = parseInt(el.dataset.n, 10) || 0;
      var p = ensureProgress(bank);
      var qs = bank.questions.filter(function (q) { return wrongTimesOf(p, q.id) === n; }).map(function (q) { return q.id; });
      if (!qs.length) { toast('还没有错过 ' + n + ' 次的题目'); return; }
      closeModal();
      startSession(bank, qs, { source: 'wrongcnt', title: '错题本 · 错' + n + '次' });
    },
    'type-go': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var type = el.dataset.type, p = bank.progress;
      var qs = bank.questions.filter(function (q) { return q.type === type && !p.mastered[q.id]; }).map(function (q) { return q.id; });
      closeModal();
      if (!qs.length) { toast('该题型暂无可练题目'); return; }
      startSession(bank, qs, { source: 'type', title: TYPE_NAMES[type] + '练习' });
    },
    'chapter-go': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var ch = el.dataset.chapter || '', p = bank.progress;
      var qs = bank.questions.filter(function (q) { return (q.chapter || '') === ch && !p.mastered[q.id]; }).map(function (q) { return q.id; });
      closeModal();
      if (!qs.length) { toast('该章节暂无可练题目'); return; }
      startSession(bank, qs, { source: 'chapter', title: (ch || '未分章节').slice(0, 14) });
    },
    'exam-plan-pick': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var p = findExamPlan(el.dataset.id); if (!p) { toast('方案不存在'); return; }
      examDraft = applyExamCfgToDraft(p, bank);
      examSelectedPlanId = p.id;
      examPlanNaming = false;
      saveExamDraft();
      renderExamCfg(bank);
      toast('已载入方案「' + p.name + '」');
    },
    'exam-plan-save': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var ps = examPlans();
      if (ps.length >= EXAM_MAX_PLANS) { toast('最多保存 ' + EXAM_MAX_PLANS + ' 个方案'); return; }
      examPlanNaming = true;
      var n = ps.length + 1;
      examPlanNameVal = '方案' + n;
      renderExamCfg(bank);
      var inp = document.getElementById('examPlanName');
      if (inp) { try { inp.focus(); inp.select(); } catch (e) {} }
    },
    'exam-plan-cancel': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      examPlanNaming = false; renderExamCfg(bank);
    },
    'exam-plan-confirm': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var inp = document.getElementById('examPlanName');
      var name = (inp ? inp.value : examPlanNameVal || '').trim().slice(0, 16);
      if (!name) { toast('请输入方案名称'); if (inp) { try { inp.focus(); } catch (e) {} } return; }
      if (!examDraftTotal()) { toast('请至少选择一种题型和题量'); return; }
      var ps = examPlans();
      var exist = null;
      ps.forEach(function (p) { if (p && p.name === name) exist = p; });
      var snap = examSnapshot();
      if (exist) {
        exist.counts = snap.counts; exist.scores = snap.scores; exist.minutes = snap.minutes; exist.shuffleOpts = snap.shuffleOpts; exist.updatedAt = Date.now();
        examSelectedPlanId = exist.id;
        toast('已更新方案「' + name + '」');
      } else {
        if (ps.length >= EXAM_MAX_PLANS) { toast('最多保存 ' + EXAM_MAX_PLANS + ' 个方案'); return; }
        var np = { id: 'plan_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name, counts: snap.counts, scores: snap.scores, minutes: snap.minutes, shuffleOpts: snap.shuffleOpts, updatedAt: Date.now() };
        ps.push(np);
        examSelectedPlanId = np.id;
        toast('已保存方案「' + name + '」');
      }
      examPlanNaming = false;
      saveExamDraft();
      renderExamCfg(bank);
    },
    'exam-plan-update': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var p = findExamPlan(examSelectedPlanId); if (!p) { toast('请先选择或保存方案'); return; }
      var snap = examSnapshot();
      p.counts = snap.counts; p.scores = snap.scores; p.minutes = snap.minutes; p.shuffleOpts = snap.shuffleOpts; p.updatedAt = Date.now();
      saveExamDraft();
      renderExamCfg(bank);
      toast('已更新方案「' + p.name + '」');
    },
    'exam-plan-del': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var p = findExamPlan(examSelectedPlanId); if (!p) return;
      settings.examPlans = examPlans().filter(function (x) { return x && x.id !== p.id; });
      examSelectedPlanId = '';
      saveExamDraft();
      renderExamCfg(bank);
      toast('已删除方案「' + p.name + '」');
    },
    'exam-cfg-inc': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var t = el.dataset.type, max = typeCounts(bank)[t] || 0;
      var v = examDraft.counts[t] || 0;
      if (v >= max) return;
      examDraft.counts[t] = v + 1; saveExamDraft(); renderExamCfg(bank);
    },
    'exam-cfg-dec': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var t = el.dataset.type;
      var v = examDraft.counts[t] || 0;
      if (v <= 0) return;
      examDraft.counts[t] = v - 1; saveExamDraft(); renderExamCfg(bank);
    },
    'exam-cfg-all': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var c = typeCounts(bank);
      TYPE_ORDER.forEach(function (t) { examDraft.counts[t] = c[t] || 0; });
      saveExamDraft(); renderExamCfg(bank);
    },
    'exam-cfg-none': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      TYPE_ORDER.forEach(function (t) { examDraft.counts[t] = 0; });
      saveExamDraft(); renderExamCfg(bank);
    },
    'exam-cfg-field-inc': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var f = el.dataset.field;
      if (f === 'minutes') examDraft.minutes = Math.min(300, examDraft.minutes + 5);
      saveExamDraft(); renderExamCfg(bank);
    },
    'exam-cfg-field-dec': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var f = el.dataset.field;
      if (f === 'minutes') examDraft.minutes = Math.max(1, examDraft.minutes - 5);
      saveExamDraft(); renderExamCfg(bank);
    },
    'exam-cfg-min': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      var m = parseInt(el.dataset.v, 10); if (!(m > 0)) return;
      examDraft.minutes = m; saveExamDraft(); renderExamCfg(bank);
    },
    'exam-cfg-shuffle': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      examDraft.shuffleOpts = !examDraft.shuffleOpts; saveExamDraft(); renderExamCfg(bank);
    },
    'exam-go': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank || !examDraft) return;
      if (!examDraftTotal()) { toast('请至少选择 1 道题'); return; }
      var snap = examSnapshot();
      var curPlan = findExamPlan(examSelectedPlanId);
      if (curPlan) {
        curPlan.counts = snap.counts; curPlan.scores = snap.scores; curPlan.minutes = snap.minutes; curPlan.shuffleOpts = snap.shuffleOpts; curPlan.updatedAt = Date.now();
      }
      saveExamDraft();
      settings.examLastCfg = snap;
      Store.set('settings', settings);
      var cfg = { counts: snap.counts, scores: snap.scores, minutes: snap.minutes, shuffleOpts: snap.shuffleOpts };
      closeModal();
      startExam(bank, cfg);
    },
    'search-detail': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var inp = $('#searchInput'); doSearch(bank, inp ? inp.value : '');
    },
    'search-again': function () {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var inp = $('#searchInput2'); var kw = inp ? inp.value.trim() : '';
      if (!kw) { toast('请输入搜索关键词'); return; }
      var low = kw.toLowerCase();
      var results = bank.questions.filter(function (q) {
        var hay = q.stem + ' ' + q.options.map(function (o) { return o.t; }).join(' ') + ' ' + (q.analysis || '') + ' ' + q.chapter;
        return hay.toLowerCase().indexOf(low) >= 0;
      });
      if (!results.length) { toast('没有找到包含「' + kw + '」的题目'); return; }
      navStack[navStack.length - 1] = { name: 'search', bankId: bank.id, kw: kw };
      render(false);
    },
    'search-open': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var kw = r.kw || '', low = kw.toLowerCase();
      var results = bank.questions.filter(function (q) {
        var hay = q.stem + ' ' + q.options.map(function (o) { return o.t; }).join(' ') + ' ' + (q.analysis || '') + ' ' + q.chapter;
        return hay.toLowerCase().indexOf(low) >= 0;
      }).map(function (q) { return q.id; });
      startSession(bank, results, { source: 'search', title: '搜索：' + kw.slice(0, 10), idx: parseInt(el.dataset.i, 10) || 0 });
    },
    'open-settings': function () { go({ name: 'settings' }); },
    'open-fav': function (el) {
      var r = currentRoute();
      var id = el.dataset.id || (r && r.bankId);
      if (!id) return;
      go({ name: 'fav', bankId: id });
    },
    'open-notes': function (el) {
      var id = el.dataset.id || (currentRoute() && currentRoute().bankId);
      if (!id) return;
      go({ name: 'notes', bankId: id });
    },
    // —— 答题 ——
    'select-opt': function (el) { handleSelectOpt(el.dataset.k); },
    'submit-multi': function () { handleSubmitMulti(); },
    'judge-tap': function (el) { handleJudgeTap(el.dataset.v); },
    'reveal-answer': function () {
      var q = curQ(); if (!q || !session) return;
      var ans = ensureAns(q.id); ans.revealed = true; render(true);
    },
    'self-grade': function (el) {
      var q = curQ(); if (!q || !session) return;
      var ans = ensureAns(q.id);
      if (ans.submitted) return;
      ans.revealed = true; ans.submitted = true;
      ans.correct = el.dataset.ok === '1';
      recordResult(q, ans.correct);
      render(true);
    },
    'next-q': function () { nextQuestion(); },
    'prev-q': function () { prevQuestion(); },
    'open-sheet': function () { openAnswerSheet(); },
    'set-study-mode': function (el) {
      if (!session || session.exam || session.lockMode) return;
      var m = normStudyMode(el.dataset.v);
      if (normStudyMode(session.studyMode) === m) return;
      session.studyMode = m;
      settings.studyMode = m; Store.set('settings', settings);
      cancelExamAutoNext();
      render(false);
      toast(m === 'recite' ? '已切换到背题模式' : '已切换到答题模式');
    },
    'jump': function (el) {
      if (!session) return;
      session.idx = parseInt(el.dataset.i, 10) || 0;
      closeModal(); render(false);
    },
    'toggle-fav': function () {
      var q = curQ(); var bank = curBank(); if (!q || !bank) return;
      var p = ensureProgress(bank);
      if (p.fav[q.id]) { delete p.fav[q.id]; toast('已取消收藏'); }
      else { p.fav[q.id] = 1; toast('已收藏'); }
      saveDB(); render(true);
    },
    'toggle-master': function () {
      var q = curQ(); var bank = curBank(); if (!q || !bank) return;
      var p = ensureProgress(bank);
      if (p.mastered[q.id]) { delete p.mastered[q.id]; toast('已移出斩题本'); }
      else { p.mastered[q.id] = 1; toast('已斩题，移入斩题本'); }
      saveDB(); render(true);
    },
    'open-note': function () { var q = curQ(); if (q) openNoteModal(q); },
    'save-note': function (el) {
      var qid = el.dataset.qid;
      var inp = $('#noteInput'); var v = inp ? inp.value.trim() : '';
      var bank = curBank();
      if (!bank) { for (var i = 0; i < db.banks.length && !bank; i++) if (getQ(db.banks[i], qid)) bank = db.banks[i]; }
      if (!bank) return;
      var p = ensureProgress(bank);
      if (v) p.notes[qid] = v; else delete p.notes[qid];
      saveDBNow();
      closeModal();
      toast(v ? '笔记已保存' : '笔记已清空');
      render(true);
    },
    'open-edit': function () { var q = curQ(); if (q) openEditModal(q); },
    // —— 纠错编辑 ——
    'edit-set-type': function (el) { readEditForm(); var t = el.dataset.v; if (!t) return; if (editing.type !== t) { editing.type = t; if ((t === 'single' || t === 'multi') && editing.options.length < 2) { editing.options = [{ k: 'A', t: '' }, { k: 'B', t: '' }, { k: 'C', t: '' }, { k: 'D', t: '' }]; } if (t === 'judge') { editing.answer = (editing.answer === 'T' || editing.answer === 'F') ? editing.answer : ''; } else if (t === 'single' || t === 'multi') { editing.answer = Array.isArray(editing.answer) ? editing.answer : []; } else { editing.answer = typeof editing.answer === 'string' ? editing.answer : ''; } } renderEditModal(); },
    'edit-add-opt': function () { readEditForm(); if (editing.options.length >= 8) { toast('最多 8 个选项'); return; } editing.options.push({ k: String.fromCharCode(65 + editing.options.length), t: '' }); renderEditModal(); },
    'edit-del-opt': function (el) {
      readEditForm();
      var i = parseInt(el.dataset.i, 10);
      if (editing.options.length <= 2) return;
      editing.options.splice(i, 1);
      // 重新编号答案
      editing.answer = [];
      renderEditModal();
    },
    'edit-toggle-ans': function (el) {
      readEditForm();
      var k = el.dataset.k;
      var arr = Array.isArray(editing.answer) ? editing.answer.slice() : [];
      var i = arr.indexOf(k);
      if (i >= 0) arr.splice(i, 1); else { arr.push(k); if (editing.type === 'single') arr = [k]; }
      editing.answer = arr;
      renderEditModal();
    },
    'edit-set-ans': function (el) { readEditForm(); editing.answer = el.dataset.v; renderEditModal(); },
    'edit-add-image': function () {
      if (!editing) return;
      readEditForm();
      if (!Array.isArray(editing.images)) editing.images = [];
      if (editing.images.length >= 4) { toast('最多添加 4 张配图'); return; }
      imagePickPurpose = 'edit';
      if (Android && Android.pickImages) { Android.pickImages(); return; }
      var inp = document.getElementById('editImageInput');
      if (inp) { inp.value = ''; inp.click(); return; }
      toast('当前环境无法选择图片');
    },
    'edit-del-image': function (el) {
      if (!editing || !Array.isArray(editing.images)) return;
      readEditForm();
      var idx = parseInt(el.dataset.i, 10);
      if (idx >= 0 && idx < editing.images.length) editing.images.splice(idx, 1);
      renderEditModal();
    },
    'save-edit': function () { saveEdit(); },
    // —— 考试 ——
    'exam-submit': function () {
      if (!session) return;
      if (session.idx < session.qids.length - 1 && !session.review) {
        // 不是最后一题时，交卷前确认
      }
      openExamConfirm();
    },
    'exam-exit': function () {
      closeModal(); stopTimerTick();
      var key = session && session.key;
      session = null;
      back();
    },
    'review': function () {
      if (!lastResult) return;
      if (lastResult.examSession) {
        session = lastResult.examSession;
        session.review = true; session.idx = 0;
        go({ name: 'quiz' });
        return;
      }
      if (!session) return;
      session.review = true; session.idx = 0;
      go({ name: 'quiz' });
    },
    'review-wrong': function () {
      if (!lastResult) return;
      var bank = getBank(lastResult.bankId); if (!bank) return;
      var ids = examWrongIds(lastResult);
      if (!ids.length) { toast('本次考试没有错题'); return; }
      startSession(bank, ids, {
        source: 'examwrong', title: '本次错题', idx: 0,
        studyMode: 'recite', lockMode: true, fromResult: true,
        qOverrides: lastResult.qOverrides || null
      });
    },
    'retry-exam': function () {
      if (!lastResult) return;
      var bank = getBank(lastResult.bankId); if (!bank) return;
      var cfg = lastResult.config || { count: 'all' };
      navStack.pop();
      startExam(bank, cfg);
    },
    'back-detail': function () {
      var bankId = lastResult ? lastResult.bankId : (session && session.bankId);
      if (bankId && getBank(bankId)) { navStack = [{ name: 'home' }, { name: 'detail', bankId: bankId }]; render(); }
      else { navStack = [{ name: 'home' }]; render(); }
    },
    'result-self': function (el) {
      if (!lastResult) return;
      var qid = el.dataset.qid, ok = el.dataset.ok === '1';
      var prev = lastResult.selfGrades[qid];
      if (prev === ok) { delete lastResult.selfGrades[qid]; toast('已取消自评'); }
      else { lastResult.selfGrades[qid] = ok; }
      var bank = getBank(lastResult.bankId);
      var q = bank ? getQ(bank, qid) : null;
      if (q) {
        var p = ensureProgress(bank);
        p.done[qid] = 1;
        if (lastResult.selfGrades[qid] === true) { p.right[qid] = 1; delete p.wrong[qid]; }
        else if (lastResult.selfGrades[qid] === false) {
          delete p.right[qid]; p.wrong[qid] = 1;
          if (prev !== false) bumpWrongTimes(p, qid);
        }
        // 同步到回看
        var a = lastResult.answers[qid] || (lastResult.answers[qid] = {});
        a.submitted = (lastResult.selfGrades[qid] !== undefined);
        a.correct = lastResult.selfGrades[qid] === undefined ? null : lastResult.selfGrades[qid];
      }
      saveDB(); render(true);
    },
    // —— 收藏/笔记列表 ——
    'fav-open': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var p = ensureProgress(bank);
      var qs = bank.questions.filter(function (q) { return !!p.fav[q.id]; }).map(function (q) { return q.id; });
      startSession(bank, qs, { source: 'fav', title: '收藏练习', idx: parseInt(el.dataset.i, 10) || 0 });
    },
    'fav-remove': function (el, e) {
      e.stopPropagation();
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var p = ensureProgress(bank); delete p.fav[el.dataset.qid]; saveDB(); render(true); toast('已取消收藏');
    },
    'note-open': function (el) {
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var p = ensureProgress(bank);
      var qs = bank.questions.filter(function (q) { return p.notes[q.id] && String(p.notes[q.id]).trim(); }).map(function (q) { return q.id; });
      startSession(bank, qs, { source: 'note', title: '笔记练习', idx: parseInt(el.dataset.i, 10) || 0 });
    },
    'note-edit': function (el, e) {
      e.stopPropagation();
      var r = currentRoute(); var bank = getBank(r.bankId); if (!bank) return;
      var q = getQ(bank, el.dataset.qid); if (q) openNoteModalFrom(bank, q);
    },
    // —— 设置 ——
    'set-color': function (el) { settings.color = el.dataset.v; Store.set('settings', settings); applySettings(); render(true); },
    'toggle-dark': function () { settings.dark = !settings.dark; Store.set('settings', settings); applySettings(); render(true); },
    'set-font': function (el) { settings.fontScale = parseFloat(el.dataset.v) || 1; Store.set('settings', settings); applySettings(); render(true); },
    'set-navmode': function (el) { settings.navMode = normNavMode(el.dataset.v); Store.set('settings', settings); applySettings(); render(true); toast('切题方式已切换：' + (settings.navMode === 'button' ? '仅按钮' : (settings.navMode === 'swipe' ? '仅滑动' : '按钮+滑动'))); },
    'toggle-autonext': function () { settings.autoNext = !settings.autoNext; Store.set('settings', settings); render(true); },
    'toggle-exam-autonext': function () {
      settings.examAutoNext = (settings.examAutoNext === false);
      Store.set('settings', settings); render(true);
      toast(settings.examAutoNext ? '已开启考试自动下一题（单选/判断）' : '已关闭考试自动下一题');
    },
    'toggle-shuffleopts': function () {
      settings.shuffleOpts = !settings.shuffleOpts; Store.set('settings', settings); render(true);
      toast(settings.shuffleOpts ? '已开启选项乱序，新开始的练习生效' : '已关闭选项乱序');
    },
    'pick-bg-img': function () {
      if (Android && Android.pickBgImage) { Android.pickBgImage(); return; }
      var inp = $('#bgFileInput'); if (inp) { inp.value = ''; inp.click(); }
    },
    'clear-bg-img': function () {
      settings.bgImage = ''; Store.set('settings', settings); applySettings(); render(true); toast('已移除背景图片');
    },
    'export-data': function () {
      if (Android && Android.saveBackup) { Android.saveBackup(exportPayload(), '刷题备份_' + fmtDate(Date.now()).replace(/-/g, '') + '.json'); }
      else { doExportFallback(); toast('备份已导出'); }
    },
    'import-data': function () {
      if (Android && Android.pickBackup) { Android.pickBackup(); return; }
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { try { var data = JSON.parse(rd.result); if (!data.banks) throw 0; askImportData(data); } catch (e) { toast('备份文件格式不正确'); } };
        rd.readAsText(f);
      };
      inp.click();
    },
    'reset-all-progress': function () {
      openConfirm('重置所有练习进度', '将清空所有题库的对错记录、收藏、笔记和成绩（题目保留）。确定重置吗？', '重置', '取消', function () {
        db.banks.forEach(function (b) { b.progress = emptyProgress(); });
        saveDBNow(); render(true); toast('已重置所有进度');
      }, true);
    },
    'clear-all': function () {
      openConfirm('清空所有数据', '将删除全部题库、刷题记录、收藏、笔记和配图，且无法恢复。确定清空吗？', '全部清空', '取消', function () {
        var oldIds = collectImageIds();
        db = { banks: [] }; saveDBNow(); pruneImages(oldIds); session = null; stopTimerTick();
        navStack = [{ name: 'home' }]; render(); toast('已清空');
      }, true);
    },
    'toggle-autoupdate': function () {
      settings.autoUpdate = !(settings.autoUpdate !== false);
      Store.set('settings', settings); render(true);
      toast(settings.autoUpdate ? '已开启启动时自动检查更新' : '已关闭启动时自动检查更新');
    },
    'check-update': function () { requestUpdateCheck(true); },
    'download-update': function () { openUpdateDownload(); },
    'show-help': function () { openHelp(); },
    'goto-bank': function (el) {
      var id = el.dataset.id; closeModal();
      navStack.push({ name: 'detail', bankId: id }); render();
    },
    'finish-close': function () { closeModal(); },
    'finish-back': function () { closeModal(); var id = session ? session.bankId : null; if (id && getBank(id)) { navStack = [{ name: 'home' }, { name: 'detail', bankId: id }]; render(); } },
    'finish-redo': function (el) {
      var ids = (el.dataset.ids || '').split(',').filter(Boolean);
      var bank = curBank();
      closeModal();
      if (!bank || !ids.length) return;
      startSession(bank, ids, { source: 'wrong', title: '错题巩固', idx: 0 });
    }
  };

  var curBankForDetail = function () { var r = currentRoute(); return r && r.bankId ? getBank(r.bankId) : null; };

  // 收藏/笔记列表里直接打开笔记（无需 session）
  function openNoteModalFrom(bank, q) {
    var p = ensureProgress(bank);
    var cur = p.notes[q.id] || '';
    var body = '<div style="font-size:13px;color:var(--sub);line-height:1.6;margin-bottom:10px;max-height:70px;overflow:hidden">' + esc(q.stem.slice(0, 90)) + (q.stem.length > 90 ? '…' : '') + '</div>' +
      '<textarea class="input" id="noteInput" style="min-height:130px">' + esc(cur) + '</textarea>' +
      '<div style="display:flex;gap:10px;margin-top:12px"><button class="btn light" style="flex:1" data-act="close-modal">取消</button><button class="btn primary" style="flex:1.3" data-act="save-note-2" data-bank="' + esc(bank.id) + '" data-qid="' + esc(q.id) + '">保存笔记</button></div>';
    openModal(modalBox('笔记', body, { maskClose: true }));
  }
  acts['save-note-2'] = function (el) {
    var bank = getBank(el.dataset.bank); if (!bank) return;
    var p = ensureProgress(bank); var qid = el.dataset.qid;
    var inp = $('#noteInput'); var v = inp ? inp.value.trim() : '';
    if (v) p.notes[qid] = v; else delete p.notes[qid];
    saveDBNow(); closeModal(); toast(v ? '笔记已保存' : '笔记已清空'); render(true);
  };

  function openExitConfirm() {
    openModal(modalBox('退出考试', '<div style="line-height:1.7">考试还未交卷，退出后本次答题记录不会保存。确定退出吗？</div>' +
      '<div style="display:flex;gap:10px;margin-top:18px"><button class="btn light" style="flex:1" data-act="close-modal">继续答题</button><button class="btn danger" style="flex:1" data-act="exam-exit">退出考试</button></div>', { maskClose: true }));
  }

  // 全局点击委托
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;
    var fn = acts[act];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  // 输入监听：保存草稿
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.dataset && t.dataset.draft && session) {
      var q = curQ(); if (q) { var ans = ensureAns(q.id); ans.draft = t.value; }
    }
  });
  // 回车搜索
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var t = e.target;
    if (t && t.id === 'searchInput') { e.preventDefault(); acts['search-detail'](); }
    if (t && t.id === 'searchInput2') { e.preventDefault(); acts['search-again'](); }
    if (t && t.id === 'examPlanName') { e.preventDefault(); acts['exam-plan-confirm'](); }
  });

  // 自定义考试：输入框实时更新摘要，失焦时归一化并重绘
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.id === 'examPlanName') { examPlanNameVal = t.value; return; }
    if (!t || !t.dataset || !t.dataset.examcfg || !examDraft) return;
    var kind = t.dataset.examcfg;
    if (kind === 'count') {
      var v = parseInt(t.value, 10); if (isNaN(v) || v < 0) v = 0;
      examDraft.counts[t.dataset.type] = v;
      updateExamSum();
    } else if (kind === 'score') {
      var p = parseFloat(t.value); if (!isNaN(p) && p > 0) { examDraft.scores[t.dataset.type] = Math.min(100, p); updateExamSum(); }
    } else if (kind === 'minutes') {
      var m = parseInt(t.value, 10); if (!isNaN(m) && m > 0) { examDraft.minutes = Math.min(300, m); updateExamSum(); }
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.dataset || !t.dataset.examcfg || !examDraft) return;
    var r = currentRoute(); var bank = (r && r.name === 'detail') ? getBank(r.bankId) : null;
    if (!bank) return;
    var kind = t.dataset.examcfg;
    if (kind === 'count') {
      var c = typeCounts(bank)[t.dataset.type] || 0;
      var v = parseInt(t.value, 10); if (isNaN(v) || v < 0) v = 0;
      examDraft.counts[t.dataset.type] = Math.min(c, v);
    } else if (kind === 'score') {
      var ty = t.dataset.type;
      var p = parseFloat(t.value); if (!(p > 0)) p = EXAM_DEFAULT_SCORES[ty] || 2;
      examDraft.scores[ty] = normExamScore(p, ty);
    } else if (kind === 'minutes') {
      var m = parseInt(t.value, 10); if (!(m > 0)) m = 60;
      examDraft.minutes = Math.min(300, Math.max(1, m));
    }
    saveExamDraft(); renderExamCfg(bank);
  });

  // 下一题按钮大小滑块
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || t.id !== 'nextBtnSizeRange') return;
    var v = normNextBtnSize(t.value);
    document.documentElement.style.setProperty('--next-btn-h', v + 'px');
    document.documentElement.style.setProperty('--next-btn-fs', (Math.round(v * 0.31 * 10) / 10) + 'px');
    var lb = $('#nextBtnSizeVal'); if (lb) lb.textContent = v + ' px';
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.id !== 'nextBtnSizeRange') return;
    var v = normNextBtnSize(t.value);
    settings.nextBtnSize = v;
    Store.set('settings', settings);
  });

  // 背景遮罩滑块 & Web 端背景图片选择
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || t.id !== 'bgDimRange') return;
    var v = parseInt(t.value, 10); if (isNaN(v)) return;
    document.documentElement.style.setProperty('--bg-dim', String(v / 100));
    var lb = $('#bgDimVal'); if (lb) lb.textContent = v + '%';
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'bgDimRange') {
      var v = parseInt(t.value, 10); if (isNaN(v)) return;
      settings.bgDim = Math.min(0.95, Math.max(0.3, v / 100));
      Store.set('settings', settings);
      return;
    }
    if (t.id === 'bgFileInput') { handleBgFile(t.files && t.files[0]); return; }
  });

  // 图片导入 / 编辑配图：浏览器端文件选择（App 内走原生相册选择）
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'imageImportInput') {
      // 浏览器/预览模式下保留 targetBankId，连续从同一题库入口导入时仍默认进入该题库；每次点击入口时由 startImageImport 重置
      var bankId = imageImportBankId; imagePickPurpose = '';
      readImageFiles(t.files, function (list) { if (list.length) handlePickedImages(list, bankId); });
      return;
    }
    if (t.id === 'editImageInput') {
      imagePickPurpose = '';
      readImageFiles(t.files, function (list) { if (list.length) handleEditImagePicked(list[0]); });
      return;
    }
    // 图片导入预览：切换目标题库
    if (t.id === 'imgImportBankSel' && imgImport) {
      readImageImportPreview();
      imgImport.targetBankId = t.value || '';
      autoAssignFigures(imgImport);
      renderImageImportPreview();
      return;
    }
    // 图片导入预览：切换某张配图关联的题目
    if (t.dataset && t.dataset.imgTarget && imgImport) {
      readImageImportPreview();
      var it = findImgItem(t.dataset.imgTarget);
      var note = t.parentNode ? t.parentNode.querySelector('.ii-target-note') : null;
      if (note && it) {
        note.className = 'ii-target-note' + (it.targetKey ? '' : ' warn');
        note.textContent = it.targetKey ? '已选择关联题目，可点击「确认导入」' : '未选择关联题目，请选择或移除该配图';
      }
      return;
    }
    // 图片导入预览：修改识别文字后重新解析
    if (t.dataset && t.dataset.imgText && imgImport) {
      onImageTextChanged(t.dataset.imgText);
      return;
    }
  });

  // 刷题页左滑下一题 / 右滑上一题（相邻题卡同屏跟手的横向轮播效果）
  var swipeStartX = 0, swipeStartY = 0, swipeStartTime = 0, swipeTracking = false, swipeDir = 0;
  var swipeStage = null, swipeAnimating = false, swipeAnimTimer = null, swipeSnapTimer = null;
  function swipeAllowed() {
    var r = currentRoute();
    return !!(session && r && r.name === 'quiz' && !modalOpen && normNavMode(settings.navMode) !== 'button');
  }
  function clearSwipeTimers() {
    if (swipeAnimTimer) { clearTimeout(swipeAnimTimer); swipeAnimTimer = null; }
    if (swipeSnapTimer) { clearTimeout(swipeSnapTimer); swipeSnapTimer = null; }
  }
  function resetSwipeStage(stage) {
    if (!stage) return;
    stage.style.transition = '';
    stage.style.transform = '';
    if (stage.classList) stage.classList.remove('swipe-dragging');
  }
  function clearSwipeNeighbors() {
    var stage = document.querySelector('.quiz-stage');
    if (!stage) return;
    var ns = stage.querySelectorAll('.quiz-neighbor');
    for (var i = 0; i < ns.length; i++) { if (ns[i].parentNode) ns[i].parentNode.removeChild(ns[i]); }
  }
  function ensureSwipeNeighbors() {
    if (!session) return;
    var bank = curBank(); if (!bank) return;
    var stage = document.querySelector('.quiz-stage'); if (!stage) return;
    var idx = session.idx, n = session.qids.length;
    if (idx < n - 1 && !stage.querySelector('.quiz-neighbor.next')) {
      var nextInner = quizCardInner(bank, idx + 1);
      if (nextInner) {
        var nEl = document.createElement('div');
        nEl.className = 'quiz-neighbor next';
        nEl.setAttribute('aria-hidden', 'true');
        nEl.innerHTML = '<div class="neighbor-card">' + nextInner + '</div>';
        stage.appendChild(nEl);
      }
    }
    if (idx > 0 && !stage.querySelector('.quiz-neighbor.prev')) {
      var prevInner = quizCardInner(bank, idx - 1);
      if (prevInner) {
        var pEl = document.createElement('div');
        pEl.className = 'quiz-neighbor prev';
        pEl.setAttribute('aria-hidden', 'true');
        pEl.innerHTML = '<div class="neighbor-card">' + prevInner + '</div>';
        stage.appendChild(pEl);
      }
    }
  }
  function snapBackSwipeStage(stage, ms) {
    if (!stage) return;
    if (stage.classList) stage.classList.remove('swipe-dragging');
    var dur = Math.max(140, Math.min(280, Math.round(ms || 260)));
    stage.style.transition = 'transform ' + dur + 'ms cubic-bezier(.22,.8,.26,1)';
    stage.style.transform = 'translate3d(0,0,0)';
    swipeSnapTimer = setTimeout(function () {
      swipeSnapTimer = null;
      resetSwipeStage(stage);
      clearSwipeNeighbors();
    }, dur + 20);
  }
  document.addEventListener('touchstart', function (e) {
    swipeTracking = false;
    if (swipeAnimating || !swipeAllowed() || !e.touches || e.touches.length !== 1) return;
    var tgt = e.target;
    if (tgt && tgt.closest && tgt.closest('textarea, input, select')) return;
    var stage = document.querySelector('.quiz-stage');
    if (!stage) return;
    cancelExamAutoNext();
    clearSwipeTimers();
    resetSwipeStage(stage);
    clearSwipeNeighbors();
    swipeStage = stage; swipeDir = 0;
    var t = e.touches[0];
    swipeStartX = t.clientX; swipeStartY = t.clientY; swipeStartTime = Date.now(); swipeTracking = true;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!swipeTracking || !e.touches || e.touches.length !== 1) return;
    var t = e.touches[0];
    var dx = t.clientX - swipeStartX, dy = t.clientY - swipeStartY;
    if (!swipeDir) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        swipeDir = dx < 0 ? -1 : 1;
        ensureSwipeNeighbors();
        if (swipeStage && swipeStage.classList) swipeStage.classList.add('swipe-dragging');
      } else if (Math.abs(dy) > 12) {
        swipeTracking = false;
        var st0 = swipeStage; swipeStage = null;
        resetSwipeStage(st0);
        clearSwipeNeighbors();
        return;
      }
    }
    if (swipeDir) {
      // 锁定为横向滑动后阻止浏览器默认的横滑返回/前进手势，也不触发选项点击
      if (e.cancelable) e.preventDefault();
      var moveDx = dx;
      var hasNext = session && session.idx < session.qids.length - 1;
      var hasPrev = session && session.idx > 0;
      var w = (swipeStage && swipeStage.offsetWidth) || 340;
      var shift = w + 14;
      if (moveDx > 0 && !hasPrev) moveDx = Math.min(90, moveDx * 0.28);
      else if (moveDx < 0 && !hasNext) moveDx = Math.max(-90, moveDx * 0.28);
      else if (moveDx < -shift) moveDx = -shift + (moveDx + shift) * 0.25;
      else if (moveDx > shift) moveDx = shift + (moveDx - shift) * 0.25;
      if (swipeStage) swipeStage.style.transform = 'translate3d(' + moveDx.toFixed(1) + 'px,0,0)';
    }
  }, { passive: false });
  document.addEventListener('touchend', function (e) {
    if (!swipeTracking) return;
    swipeTracking = false;
    var stage = swipeStage; swipeStage = null;
    var dir = swipeDir; swipeDir = 0;
    var rawDx = 0, dy = 0, dt = Date.now() - swipeStartTime;
    if (e.changedTouches && e.changedTouches.length) {
      rawDx = e.changedTouches[0].clientX - swipeStartX;
      dy = e.changedTouches[0].clientY - swipeStartY;
    }
    if (!stage) return;
    if (stage.classList) stage.classList.remove('swipe-dragging');
    if (!swipeAllowed() || !e.changedTouches || !e.changedTouches.length) {
      resetSwipeStage(stage); clearSwipeNeighbors(); return;
    }
    var w = stage.offsetWidth || 340;
    var absDx = Math.abs(rawDx);
    var horizontal = absDx > Math.abs(dy) * 1.2;
    // 两种触发方式：① 横向滑动距离超过页面宽度 50%；② 快速轻扫（≤300ms）且横向距离 ≥ 55px
    var passedHalf = absDx > w * 0.5 && horizontal;
    var fastFlick = dt <= 300 && absDx >= 55 && horizontal;
    var fire = dir !== 0 && (passedHalf || fastFlick);
    if (!fire || (rawDx > 0 && session.idx === 0)) {
      // 既不满足「超过 50%」也不满足「快速轻扫 ≥55px」或已在第一题：按当前位置平滑回弹
      snapBackSwipeStage(stage, 170 + Math.abs(rawDx) / w * 110);
      return;
    }
    var goNext = rawDx < 0;
    var hasNext = session.idx < session.qids.length - 1;
    var hasPrev = session.idx > 0;
    if ((goNext && hasNext) || (!goNext && hasPrev)) {
      // 相邻题卡已在同屏候场：整条轨道平滑滑到相邻题卡的位置，随后无缝切换
      var shift = w + 14;
      var remain = Math.max(0, shift - Math.abs(rawDx));
      var dur = Math.max(140, Math.min(260, Math.round(140 + remain / shift * 120)));
      var startSession = session, startIdx = session.idx;
      swipeAnimating = true;
      stage.style.transition = 'transform ' + dur + 'ms cubic-bezier(.22,.8,.26,1)';
      stage.style.transform = 'translate3d(' + (goNext ? -shift : shift) + 'px,0,0)';
      swipeAnimTimer = setTimeout(function () {
        swipeAnimTimer = null;
        swipeAnimating = false;
        // 动画期间若已离开刷题页、切题、打开弹层或切换了题库，则放弃本次切题并复位轨道
        if (!swipeAllowed() || session !== startSession || !session || session.idx !== startIdx) {
          var st0 = document.querySelector('.quiz-stage');
          if (st0) { resetSwipeStage(st0); clearSwipeNeighbors(); }
          return;
        }
        if (goNext) nextQuestion(); else prevQuestion();
      }, dur + 5);
    } else {
      // 边界（最后一题继续左滑）：滑出后交卷/完成练习
      var startSession2 = session, startIdx2 = session.idx;
      swipeAnimating = true;
      stage.style.transition = 'transform .18s cubic-bezier(.4,0,.7,.4)';
      stage.style.transform = 'translate3d(' + (goNext ? -Math.round(w * 0.55) : Math.round(w * 0.55)) + 'px,0,0)';
      swipeAnimTimer = setTimeout(function () {
        swipeAnimTimer = null;
        swipeAnimating = false;
        if (!swipeAllowed() || session !== startSession2 || !session || session.idx !== startIdx2) {
          var st1 = document.querySelector('.quiz-stage');
          if (st1) { resetSwipeStage(st1); clearSwipeNeighbors(); }
          return;
        }
        if (goNext) nextQuestion(); else prevQuestion();
        var st = document.querySelector('.quiz-stage');
        if (st && !swipeAllowed()) { resetSwipeStage(st); clearSwipeNeighbors(); }
      }, 175);
    }
  }, { passive: true });
  document.addEventListener('touchcancel', function () {
    if (!swipeTracking) return;
    swipeTracking = false; swipeDir = 0;
    var stage = swipeStage; swipeStage = null;
    if (stage) snapBackSwipeStage(stage);
  }, { passive: true });

  // 供原生端退出前强制落盘
  window.__flush = function () { clearTimeout(saveTimer); Store.set('db', db); Store.set('settings', settings); return 'ok'; };

  // 系统返回键
  window.__handleBack = function () {
    if (modalOpen) { closeModal(); return true; }
    var r = currentRoute();
    if (r.name === 'quiz' && session && session.exam && !session.review && !session.submitted) { openExitConfirm(); return true; }
    if (navStack.length > 1) { navStack.pop(); render(); return true; }
    return false;
  };

  // 授权之外的兜底：防止 Android 端保存失败静默
  window.addEventListener('beforeunload', function () { clearTimeout(saveTimer); Store.set('db', db); Store.set('settings', settings); });

  // 初次渲染
  render();
  maybeAutoCheckUpdate();
})();
