/* =====================================================================
   letters.js — 편지 (작성/수정, 받는 대상 선택, P.S. 구절 삽입, 보관함, 보기)
   ===================================================================== */
(function () {
  'use strict';
  var P = window.Pilsa;
  var esc = P.esc;

  var listState = { rec: 'all', q: '' };

  function excerpt(text, n) {
    var t = String(text).replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n) + '…' : t;
  }

  function recTag(type) {
    return '<span class="rec-tag" data-rec="' + esc(type) + '">' + esc(P.recipientLabel(type)) + '</span>';
  }

  /* ---------- 편지 보관함 ---------- */
  P.letterCardHTML = function (l) {
    var title = l.title || 'To. ' + P.recipientDisplay(l);
    return '<article class="letter-card">' +
      '<a class="letter-card-link" href="#/letter/' + esc(l.id) + '">' +
      '<div class="letter-card-head">' + recTag(l.recipientType) + '<time>' + esc(P.formatDate(l.date || l.createdAt)) + '</time></div>' +
      '<h3 class="letter-card-title">' + esc(title) + '</h3>' +
      (l.title ? '<p class="letter-card-to">To. ' + esc(P.recipientDisplay(l)) + '</p>' : '') +
      '<p class="letter-card-excerpt">' + esc(excerpt(l.body, 110)) + '</p>' +
      (l.psText ? '<span class="ps-badge">P.S.</span>' : '') +
      '</a>' +
      '<div class="card-actions">' +
      '<button type="button" class="btn btn-soft btn-sm" data-act="card" data-id="' + esc(l.id) + '">카드 이미지</button>' +
      '<a class="btn btn-ghost btn-sm" href="#/letter/edit/' + esc(l.id) + '">수정</a>' +
      '<button type="button" class="btn btn-ghost btn-sm btn-quiet-danger" data-act="del" data-id="' + esc(l.id) + '">삭제</button>' +
      '</div></article>';
  };

  P.views.letters = function (app) {
    app.innerHTML =
      '<section class="container">' +
      '<header class="page-head">' +
      '<div><p class="eyebrow">LETTERS</p><h1 class="page-title">편지 보관함</h1>' +
      '<p class="page-lead">써 둔 편지를 다시 읽고, 고치고, 카드로 간직해요.</p></div>' +
      '<a class="btn btn-primary" href="#/letter/new">+ 편지 쓰기</a>' +
      '</header>' +
      '<div class="toolbar"><input type="search" id="l-q" class="input" placeholder="제목, 받는 사람, 내용으로 찾기" value="' + esc(listState.q) + '" aria-label="편지 검색"></div>' +
      '<div class="chips" id="l-recs" role="group" aria-label="받는 대상"></div>' +
      '<p class="result-count" id="l-count"></p>' +
      '<div id="l-results"></div></section>';

    var root = app.firstElementChild;

    function refresh() {
      var all = P.letters.all();
      var counts = { all: all.length };
      P.RECIPIENTS.forEach(function (r) { counts[r.id] = 0; });
      all.forEach(function (l) { counts[l.recipientType] = (counts[l.recipientType] || 0) + 1; });
      var chips = '<button type="button" class="chip-btn' + (listState.rec === 'all' ? ' is-on' : '') + '" data-rec="all">전체 <em>' + counts.all + '</em></button>';
      P.RECIPIENTS.forEach(function (r) {
        chips += '<button type="button" class="chip-btn' + (listState.rec === r.id ? ' is-on' : '') + '" data-rec="' + r.id + '">' + esc(r.label) + ' <em>' + counts[r.id] + '</em></button>';
      });
      root.querySelector('#l-recs').innerHTML = chips;

      var q = listState.q.toLowerCase();
      var list = all.filter(function (l) {
        if (listState.rec !== 'all' && l.recipientType !== listState.rec) return false;
        if (!q) return true;
        return [l.title, l.body, l.psText, l.recipientName, l.senderName].join(' ').toLowerCase().indexOf(q) >= 0;
      });
      list.sort(function (a, b) {
        var da = a.date || a.createdAt, db = b.date || b.createdAt;
        return da < db ? 1 : da > db ? -1 : (a.createdAt < b.createdAt ? 1 : -1);
      });

      root.querySelector('#l-count').textContent = list.length ? list.length + '통의 편지' : '';
      var out = root.querySelector('#l-results');
      if (!list.length) {
        out.innerHTML = all.length
          ? '<div class="empty"><p class="empty-title">조건에 맞는 편지가 없어요</p><p class="empty-text">검색어나 받는 대상을 바꿔 보세요.</p></div>'
          : '<div class="empty"><p class="empty-title">아직 보관한 편지가 없어요</p>' +
            '<p class="empty-text">소중한 사람을 떠올리며 첫 편지를 써 보세요.<br>수집한 구절은 편지의 P.S.로 건넬 수 있어요.</p>' +
            '<a class="btn btn-primary" href="#/letter/new">첫 편지 쓰기</a></div>';
        return;
      }
      out.innerHTML = '<div class="letter-grid">' + list.map(P.letterCardHTML).join('') + '</div>';
    }

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-rec],[data-act]');
      if (!t || !root.contains(t)) return;
      if (t.dataset.rec) { listState.rec = t.dataset.rec; refresh(); return; }
      var id = t.dataset.id;
      if (t.dataset.act === 'del') {
        P.confirm({
          title: '이 편지를 삭제할까요?', message: '삭제하면 되돌릴 수 없어요.', okText: '삭제', danger: true
        }).then(function (ok) {
          if (!ok) return;
          P.letters.remove(id);
          P.toast('편지를 삭제했어요');
          refresh();
        });
      } else if (t.dataset.act === 'card') {
        var l = P.letters.get(id);
        if (l) P.Card.open(l);
      }
    });
    root.querySelector('#l-q').addEventListener('input', function (e) { listState.q = e.target.value.trim(); refresh(); });
    refresh();
  };

  /* ---------- 편지 보기 ---------- */
  P.views.letterDetail = function (app, id) {
    var l = P.letters.get(id);
    if (!l) { P.renderNotFound(app, '편지'); return; }
    app.innerHTML =
      '<section class="container narrow">' +
      '<a class="back-link" href="#/letters">← 편지 보관함</a>' +
      '<article class="letter-sheet">' +
      '<div class="sheet-meta">' + recTag(l.recipientType) + '<time>' + esc(P.formatDate(l.date || l.createdAt)) + '</time></div>' +
      '<p class="sheet-to">To. ' + esc(P.recipientDisplay(l)) + '</p>' +
      (l.title ? '<h1 class="sheet-title">' + esc(l.title) + '</h1>' : '') +
      '<div class="sheet-body">' + esc(l.body) + '</div>' +
      (l.psText ? '<div class="sheet-ps"><span class="ps-label">P.S.</span><div class="ps-text">' + esc(l.psText) + '</div></div>' : '') +
      (l.senderName ? '<p class="sheet-from">From. ' + esc(l.senderName) + '</p>' : '') +
      '</article>' +
      '<div class="detail-actions">' +
      '<button type="button" class="btn btn-primary" data-act="card">카드 이미지로 저장</button>' +
      '<a class="btn btn-soft" href="#/letter/edit/' + esc(l.id) + '">수정</a>' +
      '<button type="button" class="btn btn-ghost btn-quiet-danger" data-act="del">삭제</button>' +
      '</div></section>';

    app.firstElementChild.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]');
      if (!t) return;
      if (t.dataset.act === 'card') P.Card.open(l);
      if (t.dataset.act === 'del') {
        P.confirm({ title: '이 편지를 삭제할까요?', message: '삭제하면 되돌릴 수 없어요.', okText: '삭제', danger: true })
          .then(function (ok) {
            if (!ok) return;
            P.letters.remove(l.id);
            P.toast('편지를 삭제했어요');
            location.hash = '#/letters';
          });
      }
    });
  };

  /* ---------- P.S.에 넣을 구절 고르는 창 ---------- */
  function openPicker(onInsert) {
    var mine = P.passages.all().slice().sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    // P.S.에는 사용자가 직접 필사해 저장한 구절만 넣을 수 있어요 (예시 구절은 제외)
    var all = mine;
    var st = { cat: 'all', q: '', source: false, note: false };

    if (!all.length) {
      P.openModal(
        '<h3 class="modal-title">나의 구절 수집함이 비어 있어요</h3>' +
        '<p class="modal-text">마음에 드는 문장을 필사하고 편지에 담아보세요.<br>쓰던 편지는 자동으로 임시 저장돼요.</p>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close="x">닫기</button>' +
        '<a class="btn btn-primary" href="#/passage/new" data-close="go">필사하기</a></div>',
        { className: 'modal-sm' });
      return;
    }

    var m = P.openModal(
      '<div class="picker-head"><h3 class="modal-title">나의 구절 수집함에서 고르기</h3>' +
      '<button type="button" class="icon-btn" data-close="x" aria-label="닫기">×</button></div>' +
      '<p class="hint">내가 직접 필사해 저장한 구절만 P.S.에 넣을 수 있어요.</p>' +
      '<input type="search" class="input" id="pk-q" placeholder="구절, 작가, 작품으로 찾기" aria-label="구절 검색">' +
      '<div class="chips small" id="pk-cats"></div>' +
      '<div class="pk-opts"><label class="check"><input type="checkbox" id="pk-source"><span>출처도 함께</span></label>' +
      '<label class="check"><input type="checkbox" id="pk-note"><span>내 감상도 함께</span></label></div>' +
      '<div class="pk-list" id="pk-list"></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-primary" data-close="done">완료</button></div>',
      { className: 'modal-wide picker' });

    var el = m.el;
    var inserted = {};

    function render() {
      var chips = '<button type="button" class="chip-btn' + (st.cat === 'all' ? ' is-on' : '') + '" data-cat="all">전체</button>';
      P.CATEGORIES.forEach(function (c) {
        chips += '<button type="button" class="chip-btn' + (st.cat === c.id ? ' is-on' : '') + '" data-cat="' + c.id + '" data-tone="' + c.id + '">' + esc(c.label) + '</button>';
      });
      el.querySelector('#pk-cats').innerHTML = chips;

      var q = st.q.toLowerCase();
      var list = all.filter(function (p) {
        return (st.cat === 'all' || p.category === st.cat) &&
          (!q || [p.text, p.author, p.work].join(' ').toLowerCase().indexOf(q) >= 0);
      });
      el.querySelector('#pk-list').innerHTML = list.length ? list.map(function (p) {
        return '<div class="pk-item' + (inserted[p.id] ? ' is-inserted' : '') + '" data-cat="' + esc(p.category) + '">' +
          '<div class="pk-item-top">' + P.categoryTag(p.category) + P.originBadge(p) + '</div>' +
          '<p class="pk-text">' + esc(p.text) + '</p>' +
          '<p class="pk-meta">' + esc(p.author) + ' · 『' + esc(p.work) + '』</p>' +
          '<button type="button" class="btn btn-soft btn-sm" data-ins="' + esc(p.id) + '">' + (inserted[p.id] ? '✓ 넣었어요 · 한 번 더' : 'P.S.에 넣기') + '</button>' +
          '</div>';
      }).join('') : '<p class="pk-empty">조건에 맞는 구절이 없어요.</p>';
    }

    el.addEventListener('click', function (e) {
      var c = e.target.closest('[data-cat]');
      if (c && c.matches('.chip-btn')) { st.cat = c.dataset.cat; render(); return; }
      var b = e.target.closest('[data-ins]');
      if (b) {
        var p = all.find(function (x) { return x.id === b.dataset.ins; });
        if (!p) return;
        onInsert(P.formatForPS(p, { source: st.source, note: st.note }));
        inserted[p.id] = true;
        P.toast('P.S.에 넣었어요');
        var top = el.querySelector('#pk-list').scrollTop;
        render();
        el.querySelector('#pk-list').scrollTop = top;
      }
    });
    el.querySelector('#pk-q').addEventListener('input', function (e) { st.q = e.target.value.trim(); render(); });
    el.querySelector('#pk-source').addEventListener('change', function (e) { st.source = e.target.checked; });
    el.querySelector('#pk-note').addEventListener('change', function (e) { st.note = e.target.checked; });
    render();
  }

  /* ---------- 편지 작성/수정 ---------- */
  function hasContent(d) {
    return !!(d && (d.body || d.title || d.recipientName || d.psText));
  }

  P.views.letterForm = function (app, id) {
    var editing = id ? P.letters.get(id) : null;
    if (id && !editing) { P.renderNotFound(app, '편지'); return; }

    var data, restored = false;
    if (editing) {
      data = editing;
    } else {
      var draft = P.draft.get();
      if (hasContent(draft)) { data = draft; restored = true; }
      else data = { recipientType: '', recipientName: '', title: '', body: '', psText: '', senderName: P.settings.get().senderName || '', date: P.todayStr() };
    }

    var recChips = P.RECIPIENTS.map(function (r) {
      return '<label class="chip"><input type="radio" name="rtype" value="' + r.id + '"' + (data.recipientType === r.id ? ' checked' : '') + '><span>' + esc(r.label) + '</span></label>';
    }).join('');

    app.innerHTML =
      '<section class="container narrow">' +
      '<header class="page-head single"><div><p class="eyebrow">' + (editing ? 'EDIT LETTER' : 'WRITE') + '</p>' +
      '<h1 class="page-title">' + (editing ? '편지 수정' : '편지 쓰기') + '</h1>' +
      '<p class="page-lead">천천히, 마음이 닿는 만큼만 적어 보세요. <span class="req-note"><em class="req">*</em> 표시는 꼭 적어야 해요.</span></p></div></header>' +
      (restored ? '<div class="notice" id="draft-note"><span>작성 중이던 편지를 불러왔어요.</span><button type="button" class="link-btn" id="draft-reset">새로 쓰기</button></div>' : '') +
      '<form id="l-form" class="paper-form letter-paper-form" novalidate>' +

      '<div class="field"><span class="label" id="rt-label">누구에게 보내는 편지인가요? <em class="req">*</em></span>' +
      '<div class="chips" role="radiogroup" aria-labelledby="rt-label">' + recChips + '</div>' +
      '<p class="error" data-for="rtype" hidden></p></div>' +

      '<div class="field"><label for="f-name" id="name-label">받는 사람 <span class="opt" id="name-opt">선택</span></label>' +
      '<input id="f-name" class="input" type="text" value="' + esc(data.recipientName) + '" placeholder="이름이나 호칭 (예: 소중한 사람)" autocomplete="off">' +
      '<p class="error" data-for="name" hidden></p></div>' +

      '<div class="field"><label for="f-title">편지 제목 <span class="opt">선택</span></label>' +
      '<input id="f-title" class="input" type="text" value="' + esc(data.title) + '" placeholder="제목을 붙이고 싶다면 적어 주세요" autocomplete="off"></div>' +

      '<div class="field"><label for="f-body">편지 내용 <em class="req">*</em></label>' +
      '<textarea id="f-body" class="input letter-body" rows="10" placeholder="하고 싶은 말을 편하게 적어 보세요">' + esc(data.body) + '</textarea>' +
      '<p class="error" data-for="body" hidden></p></div>' +

      '<div class="field ps-field"><div class="ps-head"><label for="f-ps">P.S. <span class="opt">선택</span></label>' +
      '<div class="ps-tools"><button type="button" class="btn btn-soft btn-sm" id="ps-pick">나의 구절 수집함에서 넣기</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="ps-clear">비우기</button></div></div>' +
      '<textarea id="f-ps" class="input" rows="4" placeholder="내가 필사한 구절을 넣거나, 마지막 한마디를 직접 적을 수 있어요">' + esc(data.psText) + '</textarea>' +
      '<p class="hint">구절을 넣은 뒤에도 자유롭게 고칠 수 있어요. 여러 구절을 차례로 넣을 수도 있어요.</p></div>' +

      '<div class="field-row">' +
      '<div class="field"><label for="f-sender">보내는 사람 <span class="opt">선택</span></label>' +
      '<input id="f-sender" class="input" type="text" value="' + esc(data.senderName) + '" placeholder="내 이름" autocomplete="off"></div>' +
      '<div class="field"><label for="f-date">날짜</label>' +
      '<input id="f-date" class="input" type="date" value="' + esc(data.date) + '"></div></div>' +

      '<div class="form-actions">' +
      '<button type="submit" class="btn btn-primary">' + (editing ? '수정 완료' : '편지 보관함에 저장') + '</button>' +
      '<a class="btn btn-ghost" href="' + (editing ? '#/letter/' + esc(editing.id) : '#/letters') + '">취소</a>' +
      (editing ? '' : '<span class="autosave-note" id="autosave-note">쓰는 동안 자동으로 임시 저장돼요</span>') +
      '</div></form></section>';

    var form = app.querySelector('#l-form');
    var f = {
      name: form.querySelector('#f-name'),
      title: form.querySelector('#f-title'),
      body: form.querySelector('#f-body'),
      ps: form.querySelector('#f-ps'),
      sender: form.querySelector('#f-sender'),
      date: form.querySelector('#f-date')
    };

    function readForm() {
      var r = form.querySelector('input[name="rtype"]:checked');
      return {
        recipientType: r ? r.value : '',
        recipientName: f.name.value.trim(),
        title: f.title.value.trim(),
        body: f.body.value.replace(/\s+$/, ''),
        psText: f.ps.value.trim(),
        senderName: f.sender.value.trim(),
        date: f.date.value
      };
    }

    function setError(name, msg) {
      var el = form.querySelector('.error[data-for="' + name + '"]');
      if (el) { el.textContent = msg || ''; el.hidden = !msg; }
      var input = { name: f.name, body: f.body }[name];
      if (input) input.classList.toggle('is-error', !!msg);
    }

    function updateNameLabel() {
      var r = form.querySelector('input[name="rtype"]:checked');
      var custom = r && r.value === 'custom';
      var opt = form.querySelector('#name-opt');
      opt.className = custom ? 'req-inline' : 'opt';
      opt.textContent = custom ? '필수' : '선택';
      f.name.placeholder = custom ? '받는 사람을 직접 적어 주세요' : '이름이나 호칭 (예: 소중한 사람)';
    }

    ['body', 'ps'].forEach(function (k) { P.autosize(f[k]); });

    /* 임시 저장 (새 편지일 때만) */
    var timer = null;
    function saveDraftNow() { if (!editing) P.draft.set(readForm()); }
    function scheduleDraft() {
      if (editing) return;
      clearTimeout(timer);
      timer = setTimeout(saveDraftNow, 500);
    }
    if (!editing) {
      P.currentCleanup = function () { clearTimeout(timer); saveDraftNow(); };
    }

    form.addEventListener('input', function (e) {
      if (e.target === f.body || e.target === f.ps) P.autosize(e.target);
      if (e.target === f.body) setError('body', '');
      if (e.target === f.name) setError('name', '');
      scheduleDraft();
    });
    form.addEventListener('change', function (e) {
      if (e.target.name === 'rtype') { setError('rtype', ''); updateNameLabel(); }
      scheduleDraft();
    });
    updateNameLabel();

    var resetBtn = app.querySelector('#draft-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        P.confirm({ title: '새로 쓸까요?', message: '임시 저장된 내용이 지워져요.', okText: '새로 쓰기', danger: true })
          .then(function (ok) {
            if (!ok) return;
            clearTimeout(timer);
            P.draft.clear();
            P.currentCleanup = null;
            P.views.letterForm(app, null);
          });
      });
    }

    /* P.S. 구절 넣기 */
    form.querySelector('#ps-pick').addEventListener('click', function () {
      saveDraftNow();
      openPicker(function (text) {
        var cur = f.ps.value.replace(/\s+$/, '');
        f.ps.value = cur ? cur + '\n\n' + text : text;
        P.autosize(f.ps);
        scheduleDraft();
      });
    });
    form.querySelector('#ps-clear').addEventListener('click', function () {
      if (!f.ps.value.trim()) return;
      f.ps.value = '';
      P.autosize(f.ps);
      scheduleDraft();
    });

    /* 저장 */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = readForm();
      var first = null;
      function check(name, bad, msg, el) {
        setError(name, bad ? msg : '');
        if (bad && !first) first = el;
      }
      check('rtype', !d.recipientType, '받는 대상을 하나 선택해 주세요.', form.querySelector('.chips'));
      check('name', d.recipientType === 'custom' && !d.recipientName, '받는 사람을 직접 적어 주세요.', f.name);
      check('body', !d.body.trim(), '편지 내용을 입력해 주세요.', f.body);
      if (first) {
        first.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (first.tagName !== 'DIV') first.focus({ preventScroll: true });
        return;
      }
      if (!d.date) d.date = P.todayStr();
      try {
        var saved = editing ? P.letters.update(editing.id, d) : P.letters.add(d);
        clearTimeout(timer);
        P.currentCleanup = null;
        if (!editing) P.draft.clear();
        P.settings.set({ senderName: d.senderName });
        P.toast(editing ? '편지를 수정했어요' : '편지를 보관함에 저장했어요');
        location.hash = '#/letter/' + saved.id;
      } catch (err) {
        P.toast(err.message);
      }
    });
  };
})();
