/* =====================================================================
   card.js — 편지 카드 이미지 만들기 (브라우저 Canvas 사용, 외부 도구 없음)
   - 편지 본문을 요약하지 않고 전부 담습니다.
   - 모양: 세로형(1080×1920) / 정사각형(1080×1080)
   - 글이 길면:  ① 여러 장으로 나누기   ② 한 장으로 길게(이미지 길이 늘리기)
   ===================================================================== */
(function () {
  'use strict';
  var P = window.Pilsa;

  var W = 1080;
  var FONT = '"Batang","바탕","AppleMyungjo","Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo","Source Han Serif K",serif';
  var C = {
    outer: '#E9DBC1', paper: '#FBF6EA', frame: '#CDB896',
    ink: '#3E3126', body: '#4A3B2D', muted: '#8B7863', accent: '#9A6B47', rule: 'rgba(170,140,100,0.22)'
  };
  // top: 글이 시작되는 높이, bottom: 아래쪽 비워 둘 높이
  var GEO = {
    portrait: { H: 1920, top: 250, bottom: 210, brandY: 150, pageY: 1800 },
    square: { H: 1080, top: 200, bottom: 170, brandY: 118, pageY: 990 }
  };
  var PAD_X = 150;
  var CONTENT_W = W - PAD_X * 2;
  var MAX_LONG_H = 12000; // 한 장으로 길게 만들 수 있는 최대 높이

  var scratch = document.createElement('canvas').getContext('2d');

  function font(size, weight) {
    return (weight || 'normal') + ' ' + Math.round(size) + 'px ' + FONT;
  }

  /* ---------- 글 줄바꿈 (어절 단위, 너무 긴 낱말은 글자 단위) ---------- */
  function wrap(ctx, text, maxW) {
    var out = [];
    String(text).replace(/\r\n?/g, '\n').split('\n').forEach(function (para) {
      if (para === '') { out.push(''); return; }
      var line = '';
      para.split(' ').forEach(function (word) {
        var test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width <= maxW) { line = test; return; }
        if (line) { out.push(line); line = ''; }
        if (ctx.measureText(word).width <= maxW) { line = word; return; }
        Array.from(word).forEach(function (ch) {
          if (ctx.measureText(line + ch).width <= maxW) line += ch;
          else { out.push(line); line = ch; }
        });
      });
      out.push(line);
    });
    return out;
  }

  /* ---------- 편지를 '줄 단위 조각'으로 나누기 ---------- */
  function buildItems(letter, s) {
    var items = [];
    var ctx = scratch;

    function addText(text, size, o) {
      o = o || {};
      var weight = o.weight || 'normal';
      ctx.font = font(size, weight);
      var lines = wrap(ctx, text, CONTENT_W);
      var lh = Math.round(size * (o.lh || 1.8));
      lines.forEach(function (ln, i) {
        items.push({
          kind: 'text', text: ln, font: font(size, weight), size: size,
          color: o.color || C.body, align: o.align || 'left',
          h: lh, before: i === 0 ? Math.round(o.before || 0) : 0,
          ruled: !!o.ruled, spacing: o.spacing || 0,
          keepNext: !!o.keepNext && i === lines.length - 1
        });
      });
    }
    function addDivider(before, kind, keepNext) {
      items.push({ kind: 'divider', style: kind, h: 4, before: Math.round(before), keepNext: !!keepNext });
    }

    addText('To. ' + P.recipientDisplay(letter), 36 * s, { color: C.accent, weight: 'bold', lh: 1.6, keepNext: true });
    if (letter.title) addText(letter.title, 52 * s, { weight: 'bold', color: C.ink, lh: 1.45, before: 24 * s, keepNext: true });
    addDivider(34 * s, 'short', true);
    addText(letter.body, 36 * s, { before: 26 * s, lh: 1.95, ruled: true });

    if (letter.psText) {
      addDivider(52 * s, 'full', true);
      addText('P.S.', 32 * s, { weight: 'bold', color: C.accent, before: 22 * s, lh: 1.6, spacing: 6, keepNext: true });
      addText(letter.psText, 33 * s, { before: 8 * s, lh: 1.9 });
    }
    if (letter.senderName) {
      addText('From. ' + letter.senderName, 36 * s, { align: 'right', weight: 'bold', color: C.ink, before: 56 * s, lh: 1.6, keepNext: !!letter.date });
      if (letter.date) addText(P.formatDate(letter.date), 29 * s, { align: 'right', color: C.muted, before: 2 * s, lh: 1.6 });
    } else if (letter.date) {
      addText(P.formatDate(letter.date), 29 * s, { align: 'right', color: C.muted, before: 56 * s, lh: 1.6 });
    }
    return items;
  }

  /* ---------- 쪽 나누기 ---------- */
  function paginate(items, usableH) {
    var pages = [{ entries: [], used: 0 }];
    var page = pages[0];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var gap = page.entries.length ? it.before : 0;
      // '같이 붙어 있어야 하는' 조각들(제목-본문 등)이 쪽 끝에서 끊기지 않도록 함께 계산
      var chain = gap + it.h, j = i;
      while (items[j].keepNext && j + 1 < items.length) { j++; chain += items[j].before + items[j].h; }
      var need = (chain - gap <= usableH) ? chain : gap + it.h;

      if (page.entries.length && page.used + need > usableH) {
        page = { entries: [], used: 0 };
        pages.push(page);
        gap = 0;
        if (it.kind === 'text' && it.text === '') continue; // 새 쪽 맨 위의 빈 줄은 버림
      }
      page.entries.push({ it: it, y: page.used + gap });
      page.used += gap + it.h;
    }
    return pages;
  }

  /* ---------- 그리기 ---------- */
  function drawSpaced(ctx, text, x, y, spacing, align) {
    var chars = Array.from(text);
    var widths = chars.map(function (c) { return ctx.measureText(c).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + spacing * (chars.length - 1);
    var cur = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    ctx.textAlign = 'left';
    chars.forEach(function (c, i) { ctx.fillText(c, cur, y); cur += widths[i] + spacing; });
  }

  function diamond(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
  }

  function drawPage(page, idx, total, geo, H) {
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = C.outer; ctx.fillRect(0, 0, W, H);
    // 종이
    var m = 40;
    ctx.save();
    ctx.shadowColor = 'rgba(90,64,38,0.28)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 6;
    ctx.fillStyle = C.paper; ctx.fillRect(m, m, W - m * 2, H - m * 2);
    ctx.restore();
    // 안쪽 테두리
    ctx.strokeStyle = C.frame; ctx.lineWidth = 2;
    ctx.strokeRect(m + 28, m + 28, W - (m + 28) * 2, H - (m + 28) * 2);

    // 위쪽 이름표
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.accent; ctx.font = font(30, 'bold');
    drawSpaced(ctx, '필사 편지', W / 2, geo.brandY, 14, 'center');
    ctx.fillStyle = C.frame;
    diamond(ctx, W / 2, geo.brandY + 46, 5);
    ctx.fillRect(W / 2 - 70, geo.brandY + 45, 48, 2);
    ctx.fillRect(W / 2 + 22, geo.brandY + 45, 48, 2);

    // 본문 조각들
    page.entries.forEach(function (en) {
      var it = en.it;
      var y = geo.top + en.y;
      if (it.kind === 'text') {
        ctx.textBaseline = 'middle';
        if (it.ruled) {
          ctx.fillStyle = C.rule;
          ctx.fillRect(PAD_X, Math.round(y + it.h / 2 + it.size * 0.64), CONTENT_W, 2);
        }
        if (!it.text) return;
        ctx.font = it.font; ctx.fillStyle = it.color;
        var x = it.align === 'right' ? W - PAD_X : PAD_X;
        if (it.spacing) {
          drawSpaced(ctx, it.text, x, y + it.h / 2, it.spacing, it.align);
        } else {
          ctx.textAlign = it.align;
          ctx.fillText(it.text, x, y + it.h / 2);
        }
        ctx.textAlign = 'left';
      } else if (it.kind === 'divider') {
        ctx.fillStyle = C.frame;
        if (it.style === 'short') {
          ctx.fillRect(PAD_X, y, 90, 3);
        } else {
          ctx.fillRect(PAD_X, y, CONTENT_W / 2 - 24, 2);
          ctx.fillRect(W / 2 + 24, y, CONTENT_W / 2 - 24, 2);
          diamond(ctx, W / 2, y + 1, 6);
        }
      }
    });

    // 아래쪽 쪽수
    var pageY = H - (geo.H - geo.pageY);
    ctx.textBaseline = 'middle'; ctx.fillStyle = C.muted;
    if (total > 1) {
      ctx.font = font(26);
      drawSpaced(ctx, (idx + 1) + ' / ' + total, W / 2, pageY, 4, 'center');
    } else {
      ctx.fillStyle = C.frame; diamond(ctx, W / 2, pageY, 5);
    }
    return canvas;
  }

  /* ---------- 카드 만들기 (글 전체를 담음) ---------- */
  function generate(letter, ratio, mode) {
    var geo = GEO[ratio] || GEO.portrait;
    var usable = geo.H - geo.top - geo.bottom;
    var note = '';
    var prepared = Object.assign({}, letter, { body: String(letter.body || '').replace(/\r\n?/g, '\n').replace(/\s+$/, '') });

    if (mode === 'long') {
      var pg = paginate(buildItems(prepared, 1), Infinity);
      var H = Math.max(geo.H, geo.top + pg[0].used + geo.bottom);
      if (H <= MAX_LONG_H) {
        return { canvases: [drawPage(pg[0], 0, 1, geo, H)], note: H > geo.H ? '글이 길어서 이미지 길이를 늘려 한 장에 담았어요.' : '' };
      }
      note = '글이 너무 길어 한 장으로 만들 수 없어서 여러 장으로 나누었어요.';
    }

    // 여러 장으로 나누기: 살짝 줄이면 한 장에 들어갈 때는 글자 크기를 조금 줄여 한 장으로
    var pages = paginate(buildItems(prepared, 1), usable);
    if (pages.length > 1 && mode !== 'long') {
      var tries = [0.92, 0.85];
      for (var k = 0; k < tries.length; k++) {
        var tryPages = paginate(buildItems(prepared, tries[k]), usable);
        if (tryPages.length === 1) { pages = tryPages; break; }
      }
    }
    var canvases = pages.map(function (pg2, i) { return drawPage(pg2, i, pages.length, geo, geo.H); });
    if (!note && pages.length > 1) note = '글이 길어서 ' + pages.length + '장으로 나누었어요.';
    return { canvases: canvases, note: note };
  }

  function toBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('이미지를 만들지 못했어요.')); }, 'image/png');
    });
  }

  /* ---------- 팝업창 ---------- */
  P.Card = {
    open: function (letter) {
      var set = P.settings.get();
      var opt = { ratio: set.cardRatio === 'square' ? 'square' : 'portrait', mode: set.cardMode === 'long' ? 'long' : 'split' };
      var urls = [];
      var results = []; // [{blob, name}]
      var token = 0;

      var baseName = '필사편지_' + (P.safeFileName(letter.title) || P.safeFileName(P.recipientDisplay(letter)) || '편지');

      function seg(name, value, label, checked) {
        return '<label class="seg"><input type="radio" name="' + name + '" value="' + value + '"' + (checked ? ' checked' : '') + '><span>' + label + '</span></label>';
      }

      var m = P.openModal(
        '<div class="picker-head"><h3 class="modal-title">카드 이미지로 저장</h3>' +
        '<button type="button" class="icon-btn" data-close="x" aria-label="닫기">×</button></div>' +
        '<div class="card-opts">' +
        '<div class="opt-row"><span class="opt-name">모양</span><div class="segmented">' +
        seg('ratio', 'portrait', '세로형 <small>9:16</small>', opt.ratio === 'portrait') +
        seg('ratio', 'square', '정사각형 <small>1:1</small>', opt.ratio === 'square') + '</div></div>' +
        '<div class="opt-row"><span class="opt-name">긴 글</span><div class="segmented">' +
        seg('mode', 'split', '여러 장으로 나누기', opt.mode === 'split') +
        seg('mode', 'long', '한 장으로 길게', opt.mode === 'long') + '</div></div>' +
        '</div>' +
        '<p class="card-note" id="card-note"></p>' +
        '<div class="card-previews" id="card-previews"></div>' +
        '<div class="modal-actions card-actions-bar">' +
        '<button type="button" class="btn btn-ghost" data-close="x">닫기</button>' +
        '<button type="button" class="btn btn-soft" id="card-share" hidden>공유 · 사진첩에 저장</button>' +
        '<button type="button" class="btn btn-primary" id="card-all" disabled>이미지 저장</button>' +
        '</div>',
        {
          className: 'modal-wide card-modal',
          onClose: function () { token++; urls.forEach(function (u) { URL.revokeObjectURL(u); }); }
        });

      var el = m.el;
      var previews = el.querySelector('#card-previews');
      var noteEl = el.querySelector('#card-note');
      var allBtn = el.querySelector('#card-all');
      var shareBtn = el.querySelector('#card-share');

      function refresh() {
        var my = ++token;
        urls.forEach(function (u) { URL.revokeObjectURL(u); });
        urls = []; results = [];
        allBtn.disabled = true; shareBtn.hidden = true;
        previews.innerHTML = '<p class="card-loading">카드를 만드는 중이에요…</p>';
        noteEl.textContent = '';

        setTimeout(function () {
          if (my !== token) return;
          var gen;
          try { gen = generate(letter, opt.ratio, opt.mode); }
          catch (err) { previews.innerHTML = '<p class="card-loading">카드를 만들지 못했어요. 다시 시도해 주세요.</p>'; return; }

          Promise.all(gen.canvases.map(toBlob)).then(function (blobs) {
            if (my !== token) return;
            var total = blobs.length;
            results = blobs.map(function (b, i) {
              return { blob: b, name: baseName + (total > 1 ? '_' + (i + 1) : '') + '.png' };
            });
            urls = blobs.map(function (b) { return URL.createObjectURL(b); });
            noteEl.textContent = gen.note || '';
            previews.innerHTML = results.map(function (r, i) {
              return '<figure class="card-preview ' + opt.ratio + '">' +
                '<img src="' + urls[i] + '" alt="편지 카드 ' + (i + 1) + '번째 이미지">' +
                '<figcaption><span>' + (total > 1 ? (i + 1) + ' / ' + total : '1장') + '</span>' +
                '<button type="button" class="btn btn-soft btn-sm" data-save="' + i + '">이 장 저장</button></figcaption></figure>';
            }).join('');
            allBtn.textContent = total > 1 ? '전체 ' + total + '장 저장' : '이미지 저장';
            allBtn.disabled = false;

            if (navigator.canShare && typeof File === 'function') {
              try {
                var files = results.map(function (r) { return new File([r.blob], r.name, { type: 'image/png' }); });
                if (navigator.canShare({ files: files })) shareBtn.hidden = false;
              } catch (e) { /* 공유 불가 */ }
            }
          }).catch(function (err) {
            previews.innerHTML = '<p class="card-loading">' + P.esc(err.message) + '</p>';
          });
        }, 40);
      }

      el.addEventListener('change', function (e) {
        if (e.target.name === 'ratio') opt.ratio = e.target.value;
        if (e.target.name === 'mode') opt.mode = e.target.value;
        P.settings.set({ cardRatio: opt.ratio, cardMode: opt.mode });
        refresh();
      });

      el.addEventListener('click', function (e) {
        var s = e.target.closest('[data-save]');
        if (s) {
          var r = results[Number(s.dataset.save)];
          if (r) P.downloadBlob(r.blob, r.name);
        }
      });

      allBtn.addEventListener('click', function () {
        results.forEach(function (r, i) {
          setTimeout(function () { P.downloadBlob(r.blob, r.name); }, i * 450);
        });
        P.toast(results.length > 1 ? results.length + '장을 저장하고 있어요' : '이미지를 저장했어요');
      });

      shareBtn.addEventListener('click', function () {
        var files = results.map(function (r) { return new File([r.blob], r.name, { type: 'image/png' }); });
        navigator.share({ files: files, title: '필사 편지' }).catch(function () { /* 취소 */ });
      });

      refresh();
    }
  };
})();
