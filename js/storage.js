/* =====================================================================
   storage.js — 데이터 저장소 (LocalStorage)
   - 구절(passages), 편지(letters), 임시저장(draft), 설정(settings)을
     브라우저 LocalStorage에 저장하고 불러옵니다.
   - 다른 파일들은 모두 window.Pilsa 라는 하나의 이름표 안에 모입니다.
   ===================================================================== */
(function () {
  'use strict';
  var Pilsa = (window.Pilsa = window.Pilsa || {});

  /* ---------- 고정 목록 ---------- */
  Pilsa.CATEGORIES = [
    { id: 'love', label: '사랑' },
    { id: 'longing', label: '그리움·이별' },
    { id: 'comfort', label: '위로' },
    { id: 'thanks', label: '고마움' },
    { id: 'dream', label: '꿈·응원' }
  ];

  Pilsa.RECIPIENTS = [
    { id: 'family', label: '가족' },
    { id: 'friend', label: '친구' },
    { id: 'lover', label: '연인' },
    { id: 'elder', label: '선생님·어른' },
    { id: 'self', label: '나 자신' },
    { id: 'custom', label: '직접 입력' }
  ];

  Pilsa.categoryLabel = function (id) {
    var c = Pilsa.CATEGORIES.find(function (x) { return x.id === id; });
    return c ? c.label : '';
  };
  Pilsa.recipientLabel = function (id) {
    var r = Pilsa.RECIPIENTS.find(function (x) { return x.id === id; });
    return r ? r.label : '';
  };
  // 편지에 표시할 "받는 사람" (이름을 적었으면 이름, 아니면 대상 이름)
  Pilsa.recipientDisplay = function (letter) {
    var name = (letter.recipientName || '').trim();
    return name || Pilsa.recipientLabel(letter.recipientType) || '';
  };

  /* ---------- 작은 도구들 ---------- */
  Pilsa.newId = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // 오늘 날짜를 'YYYY-MM-DD' (내 기기 시간 기준)로
  Pilsa.todayStr = function () {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };

  // '2026-12-11' 또는 ISO 시간 → '2026년 12월 11일'
  Pilsa.formatDate = function (s) {
    if (!s) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[1] + '년 ' + Number(m[2]) + '월 ' + Number(m[3]) + '일';
    var d = new Date(s);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  };

  function str(v) { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }

  /* ---------- LocalStorage 읽기/쓰기 ---------- */
  var KEYS = {
    passages: 'pilsa.passages.v1',
    letters: 'pilsa.letters.v1',
    draft: 'pilsa.letterDraft.v1',
    settings: 'pilsa.settings.v1'
  };
  Pilsa.KEYS = KEYS;

  var memory = {}; // LocalStorage를 쓸 수 없을 때를 위한 임시 보관소

  Pilsa.storageOk = (function () {
    try {
      var k = '__pilsa_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  })();

  function read(key, fallback) {
    if (!Pilsa.storageOk) return key in memory ? JSON.parse(memory[key]) : fallback;
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function write(key, value) {
    var json = JSON.stringify(value);
    if (!Pilsa.storageOk) { memory[key] = json; return; }
    try {
      localStorage.setItem(key, json);
    } catch (e) {
      throw new Error('저장 공간이 부족하거나 저장이 막혀 있어요.');
    }
  }

  function remove(key) {
    if (!Pilsa.storageOk) { delete memory[key]; return; }
    try { localStorage.removeItem(key); } catch (e) { /* 무시 */ }
  }

  /* ---------- 구절/편지 공통 저장 함수 ---------- */
  function collection(key) {
    var api = {
      all: function () {
        var v = read(key, []);
        return Array.isArray(v) ? v : [];
      },
      get: function (id) {
        return api.all().find(function (x) { return x.id === id; }) || null;
      },
      add: function (data) {
        var list = api.all();
        var now = new Date().toISOString();
        var rec = Object.assign({}, data, { id: Pilsa.newId(), createdAt: now, updatedAt: now });
        list.push(rec);
        write(key, list);
        return rec;
      },
      update: function (id, patch) {
        var list = api.all();
        var i = list.findIndex(function (x) { return x.id === id; });
        if (i < 0) return null;
        list[i] = Object.assign({}, list[i], patch, { id: id, updatedAt: new Date().toISOString() });
        write(key, list);
        return list[i];
      },
      remove: function (id) {
        var list = api.all().filter(function (x) { return x.id !== id; });
        write(key, list);
      },
      replaceAll: function (list) { write(key, list); }
    };
    return api;
  }

  Pilsa.passages = collection(KEYS.passages);
  Pilsa.letters = collection(KEYS.letters);

  /* ---------- 편지 임시저장 ---------- */
  Pilsa.draft = {
    get: function () { return read(KEYS.draft, null); },
    set: function (d) { try { write(KEYS.draft, d); } catch (e) { /* 임시저장 실패는 조용히 */ } },
    clear: function () { remove(KEYS.draft); }
  };

  /* ---------- 설정 (카드 옵션, 마지막 보내는 사람 이름, 마지막 백업 시각) ---------- */
  var DEFAULT_SETTINGS = { cardRatio: 'portrait', cardMode: 'split', senderName: '', lastBackupAt: null };
  Pilsa.settings = {
    get: function () {
      var s = read(KEYS.settings, {});
      return Object.assign({}, DEFAULT_SETTINGS, s && typeof s === 'object' ? s : {});
    },
    set: function (patch) {
      var next = Object.assign(Pilsa.settings.get(), patch);
      try { write(KEYS.settings, next); } catch (e) { /* 설정 저장 실패는 조용히 */ }
      return next;
    }
  };

  // 전체 삭제 (백업 화면의 '모든 데이터 지우기')
  Pilsa.clearAll = function () {
    Object.keys(KEYS).forEach(function (k) { remove(KEYS[k]); });
  };

  // 저장된 데이터의 대략적인 크기(KB)
  Pilsa.usageKB = function () {
    var total = 0;
    [KEYS.passages, KEYS.letters].forEach(function (k) {
      var raw = Pilsa.storageOk ? localStorage.getItem(k) : memory[k];
      if (raw) total += raw.length * 2; // 글자당 약 2바이트
    });
    return Math.round(total / 102.4) / 10;
  };

  /* ---------- 데이터 검사/정리 (가져오기, 기본 구절에 사용) ---------- */
  Pilsa.sanitizePassage = function (p) {
    if (!p || typeof p !== 'object') return null;
    var text = str(p.text).trim();
    var author = str(p.author).trim();
    var work = str(p.work).trim();
    var category = Pilsa.CATEGORIES.some(function (c) { return c.id === p.category; }) ? p.category : '';
    if (!text || !author || !work || !category) return null;
    var now = new Date().toISOString();
    var out = {
      id: str(p.id) || Pilsa.newId(),
      text: text, author: author, work: work, category: category,
      source: str(p.source).trim(),
      note: str(p.note).trim(),
      createdAt: str(p.createdAt) || now,
      updatedAt: str(p.updatedAt) || str(p.createdAt) || now
    };
    if (p.fromBuiltin) out.fromBuiltin = str(p.fromBuiltin);
    return out;
  };

  Pilsa.sanitizeLetter = function (l) {
    if (!l || typeof l !== 'object') return null;
    var body = str(l.body).replace(/\s+$/, '');
    if (!body.trim()) return null;
    var now = new Date().toISOString();
    var type = Pilsa.RECIPIENTS.some(function (r) { return r.id === l.recipientType; }) ? l.recipientType : 'custom';
    return {
      id: str(l.id) || Pilsa.newId(),
      recipientType: type,
      recipientName: str(l.recipientName).trim(),
      title: str(l.title).trim(),
      body: body,
      psText: str(l.psText).trim(),
      senderName: str(l.senderName).trim(),
      date: str(l.date),
      createdAt: str(l.createdAt) || now,
      updatedAt: str(l.updatedAt) || str(l.createdAt) || now
    };
  };

  /* ---------- 기본 제공 구절 (data/builtin-passages.js) ---------- */
  Pilsa.builtinPassages = function () {
    var src = window.PILSA_BUILTIN_PASSAGES;
    var raw = [];
    if (Array.isArray(src)) {
      raw = src; // 예전 방식(목록)도 그대로 읽어요
    } else if (src && typeof src === 'object') {
      // 카테고리별 1칸: { love: {...}, longing: {...}, ... }
      Pilsa.CATEGORIES.forEach(function (c) {
        var item = src[c.id];
        if (!item || typeof item !== 'object') return;
        var blank = !str(item.text).trim() && !str(item.author).trim() && !str(item.work).trim();
        if (blank) return; // 비어 있는 칸은 조용히 건너뜀
        var copy = {};
        Object.keys(item).forEach(function (k) { copy[k] = item[k]; });
        copy.id = c.id;        // 칸 이름이 곧 id (교체해도 id가 유지돼요)
        copy.category = c.id;  // 칸 이름이 곧 카테고리
        raw.push(copy);
      });
    }
    var seen = {};
    var out = [];
    raw.forEach(function (p, i) {
      var s = Pilsa.sanitizePassage(p);
      if (!s) {
        console.warn('[필사 편지] 기본 구절 ' + (i + 1) + '번째 항목이 비어 있거나 필수 항목(text, author, work, category)이 빠져 건너뛰었어요.');
        return;
      }
      var bid = 'builtin:' + (p && p.id != null ? String(p.id) : String(i));
      if (seen[bid]) {
        console.warn('[필사 편지] 기본 구절의 id가 겹쳐서 건너뛰었어요: ' + bid);
        return;
      }
      seen[bid] = true;
      s.id = bid;
      s.builtin = true;
      out.push(s);
    });
    return out;
  };

  /* ---------- P.S.에 넣을 문장 모양 ---------- */
  //  “구절”
  //  — 작가, 『작품』 (출처)
  Pilsa.formatForPS = function (p, opt) {
    opt = opt || {};
    var s = '“' + p.text + '”';
    var who = p.author + ', 『' + p.work + '』';
    if (opt.source && p.source) who += ' (' + p.source + ')';
    s += '\n— ' + who;
    if (opt.note && p.note) s += '\n' + p.note;
    return s;
  };
})();
