/* =====================================================================
   passages.js — 구절 수집함 (필사 작성/수정, 목록, 분류, 삭제)
   ===================================================================== */
(function () {
  'use strict';
  var P = window.Pilsa;
  var esc = P.esc;

  // 목록 화면의 필터 상태 (화면을 오가도 유지)
  var state = { tab: 'mine', cat: 'all', q: '', sort: 'new' };

  // 구절의 출처 표시: 예시 구절 / 예시를 보고 필사 / 내가 필사
  P.originBadge = function (p) {
    if (p.builtin) return '<span class="origin-badge is-builtin">예시 구절</span>';
    if (p.fromBuiltin) return '<span class="origin-badge is-adopted">예시를 보고 필사</span>';
    return '<span class="origin-badge is-mine">내가 필사</span>';
  };

  /* ---------- 구절 카드 모양 ---------- */
  P.passageCardHTML = function (p, opts) {
    opts = opts || {};
    var meta = '<span class="p-author">' + esc(p.author) + '</span>' +
      '<span class="p-work">『' + esc(p.work) + '』</span>' +
      (p.source ? '<span class="p-source">' + esc(p.source) + '</span>' : '');
    var note = p.note
      ? '<p class="passage-note"><span class="note-label">감상</span>' + esc(p.note) + '</p>'
      : '';
    var actions;
    if (opts.noActions) {
      actions = '';
    } else if (opts.builtin) {
      actions = (opts.added ? '<span class="added-badge">✓ 직접 필사해 저장했어요</span>' : '') +
        '<a class="btn btn-soft btn-sm" href="#/passage/new/' + encodeURIComponent(p.id) + '">' +
        (opts.added ? '다시 필사해 보기' : '이 문장 필사해 보기') + '</a>';
    } else {
      actions =
        '<a class="btn btn-ghost btn-sm" href="#/passage/edit/' + esc(p.id) + '">수정</a>' +
        '<button type="button" class="btn btn-ghost btn-sm btn-quiet-danger" data-act="del" data-id="' + esc(p.id) + '">삭제</button>';
    }
    return '<article class="passage-card" data-cat="' + esc(p.category) + '">' +
      '<div class="passage-top">' + P.categoryTag(p.category) + P.originBadge(p) + '</div>' +
      '<blockquote class="passage-text">' + esc(p.text) + '</blockquote>' +
      '<p class="passage-meta">' + meta + '</p>' + note +
      (actions ? '<div class="card-actions">' + actions + '</div>' : '') +
      '</article>';
  };

  function matches(p, q) {
    if (!q) return true;
    var hay = [p.text, p.author, p.work, p.source, p.note].join(' ').toLowerCase();
    return hay.indexOf(q.toLowerCase()) >= 0;
  }

  function sortList(list, sort, builtin) {
    var l = list.slice();
    if (sort === 'author') {
      l.sort(function (a, b) { return a.author.localeCompare(b.author, 'ko') || a.work.localeCompare(b.work, 'ko'); });
    } else if (!builtin) {
      l.sort(function (a, b) { return (a.createdAt < b.createdAt ? 1 : -1) * (sort === 'old' ? -1 : 1); });
    }
    return l;
  }

  /* ---------- 수집함 목록 화면 ---------- */
  P.views.passages = function (app) {
    var builtins = P.builtinPassages();
    if (!builtins.length) state.tab = 'mine';

    app.innerHTML =
      '<section class="container">' +
      '<header class="page-head">' +
      '<div><p class="eyebrow">COLLECTION</p><h1 class="page-title">구절 수집함</h1>' +
      '<p class="page-lead">마음에 남아 직접 옮겨 적은 문장들이 이곳에 쌓여요.</p></div>' +
      '<a class="btn btn-primary" href="#/passage/new">+ 구절 필사하기</a>' +
      '</header>' +
      (builtins.length ? '<div class="tabs" role="tablist" id="p-tabs"></div>' : '') +
      '<div class="toolbar">' +
      '<input type="search" id="p-q" class="input" placeholder="구절, 작가, 작품, 감상으로 찾기" value="' + esc(state.q) + '" aria-label="구절 검색">' +
      '<select id="p-sort" class="input select" aria-label="정렬">' +
      '<option value="new">최신순</option><option value="old">오래된순</option><option value="author">작가명순</option>' +
      '</select></div>' +
      '<p class="tab-note" id="p-note"></p>' +
      '<div class="chips" id="p-cats" role="group" aria-label="분류"></div>' +
      '<p class="result-count" id="p-count"></p>' +
      '<div id="p-results"></div>' +
      '</section>';

    app.querySelector('#p-sort').value = state.sort;

    function renderTabs() {
      var el = app.querySelector('#p-tabs');
      if (!el) return;
      el.innerHTML =
        '<button type="button" role="tab" class="tab' + (state.tab === 'mine' ? ' is-on' : '') + '" data-tab="mine">나의 구절 수집함 <em>' + P.passages.all().length + '</em></button>' +
        '<button type="button" role="tab" class="tab' + (state.tab === 'builtin' ? ' is-on' : '') + '" data-tab="builtin">예시 구절 <em>' + builtins.length + '</em></button>';
    }

    function renderCats(list) {
      var counts = { all: list.length };
      P.CATEGORIES.forEach(function (c) { counts[c.id] = 0; });
      list.forEach(function (p) { counts[p.category]++; });
      var html = '<button type="button" class="chip-btn' + (state.cat === 'all' ? ' is-on' : '') + '" data-cat="all">전체 <em>' + counts.all + '</em></button>';
      P.CATEGORIES.forEach(function (c) {
        html += '<button type="button" class="chip-btn' + (state.cat === c.id ? ' is-on' : '') + '" data-cat="' + c.id + '" data-tone="' + c.id + '">' + esc(c.label) + ' <em>' + counts[c.id] + '</em></button>';
      });
      app.querySelector('#p-cats').innerHTML = html;
    }

    function refresh() {
      var builtin = state.tab === 'builtin';
      var base = builtin ? builtins : P.passages.all();
      renderTabs();
      var noteEl = app.querySelector('#p-note');
      noteEl.textContent = builtin
        ? '구절을 어떻게 수집하고 분류하는지 보여 주는 참고용 예시예요. 편지의 P.S.에는 직접 필사해 \'나의 구절 수집함\'에 저장한 구절만 넣을 수 있어요.'
        : '';
      noteEl.hidden = !builtin;
      renderCats(base);
      var adoptedIds = {};
      P.passages.all().forEach(function (p) { if (p.fromBuiltin) adoptedIds[p.fromBuiltin] = true; });

      var list = base.filter(function (p) {
        return (state.cat === 'all' || p.category === state.cat) && matches(p, state.q);
      });
      list = sortList(list, state.sort, builtin);

      var out = app.querySelector('#p-results');
      var count = app.querySelector('#p-count');
      count.textContent = list.length ? list.length + '개의 구절' : '';

      if (!list.length) {
        if (!base.length) {
          out.innerHTML =
            '<div class="empty"><p class="empty-title">아직 필사한 구절이 없어요</p>' +
            '<p class="empty-text">마음에 드는 문장을 필사하고 편지에 담아보세요.<br>직접 옮겨 적은 문장이 이곳에 차곡차곡 모여요.</p>' +
            '<a class="btn btn-primary" href="#/passage/new">필사하기</a></div>';
        } else {
          out.innerHTML = '<div class="empty"><p class="empty-title">조건에 맞는 구절이 없어요</p><p class="empty-text">검색어나 분류를 바꿔 보세요.</p></div>';
        }
        return;
      }
      out.innerHTML = '<div class="passage-grid">' + list.map(function (p) {
        return P.passageCardHTML(p, { builtin: builtin, added: builtin && adoptedIds[p.id] });
      }).join('') + '</div>';
    }

    // 화면(section)마다 새로 만들어지므로, 화면을 벗어나면 이벤트도 함께 사라져요.
    var root = app.firstElementChild;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-tab],[data-cat],[data-act]');
      if (!t || !root.contains(t)) return;
      if (t.dataset.tab) { state.tab = t.dataset.tab; state.cat = 'all'; refresh(); return; }
      if (t.matches('.chip-btn')) { state.cat = t.dataset.cat; refresh(); return; }
      var act = t.dataset.act;
      if (act === 'del') {
        var id = t.dataset.id;
        P.confirm({
          title: '이 구절을 삭제할까요?',
          message: '삭제하면 되돌릴 수 없어요. 이미 쓴 편지의 P.S.에는 영향이 없어요.',
          okText: '삭제', danger: true
        }).then(function (ok) {
          if (!ok) return;
          P.passages.remove(id);
          P.toast('구절을 삭제했어요');
          refresh();
        });
      }
    });
    app.querySelector('#p-q').addEventListener('input', function (e) { state.q = e.target.value.trim(); refresh(); });
    app.querySelector('#p-sort').addEventListener('change', function (e) { state.sort = e.target.value; refresh(); });

    refresh();
  };

  /* ---------- 구절 필사 작성/수정 화면 ---------- */
  P.views.passageForm = function (app, id, exampleId) {
    var editing = id ? P.passages.get(id) : null;
    if (id && !editing) { P.renderNotFound(app, '구절'); return; }
    // 예시 구절을 보고 필사하는 경우: 문장은 비워 두고, 작가·작품·분류만 미리 채워요
    var example = (!editing && exampleId)
      ? P.builtinPassages().find(function (x) { return x.id === exampleId; }) || null
      : null;
    var d = editing || (example
      ? { text: '', author: example.author, work: example.work, category: example.category, source: example.source || '', note: '' }
      : { text: '', author: '', work: '', category: '', source: '', note: '' });
    var exampleHTML = example
      ? '<aside class="example-ref"><p class="example-ref-label">예시 구절 · ' + esc(P.categoryLabel(example.category)) + '</p>' +
        '<blockquote class="example-ref-text">' + esc(example.text) + '</blockquote>' +
        '<p class="example-ref-meta">' + esc(example.author) + ' · 『' + esc(example.work) + '』</p>' +
        '<p class="example-ref-hint">이 문장을 보며 아래 칸에 직접 옮겨 적어 보세요. 저장하면 \'나의 구절 수집함\'에 쌓이고, 편지의 P.S.에 넣을 수 있어요.</p></aside>'
      : '';

    var catChips = P.CATEGORIES.map(function (c) {
      return '<label class="chip" data-tone="' + c.id + '"><input type="radio" name="category" value="' + c.id + '"' + (d.category === c.id ? ' checked' : '') + '><span>' + esc(c.label) + '</span></label>';
    }).join('');

    app.innerHTML =
      '<section class="container narrow">' +
      '<header class="page-head single"><div><p class="eyebrow">' + (editing ? 'EDIT' : 'TRANSCRIBE') + '</p>' +
      '<h1 class="page-title">' + (editing ? '구절 수정' : '구절 필사하기') + '</h1>' +
      '<p class="page-lead">좋아하는 문장을 천천히 옮겨 적어 보세요. <span class="req-note"><em class="req">*</em> 표시는 꼭 적어야 해요.</span></p></div></header>' +
      exampleHTML +
      '<form id="p-form" class="paper-form" novalidate>' +

      '<div class="field"><label for="f-text">필사한 구절 <em class="req">*</em></label>' +
      '<textarea id="f-text" class="input transcribe" rows="5" placeholder="마음에 남은 문장을 그대로 옮겨 적어 주세요">' + esc(d.text) + '</textarea>' +
      '<p class="error" data-for="text" hidden></p></div>' +

      '<div class="field-row">' +
      '<div class="field"><label for="f-author">작가명 <em class="req">*</em></label>' +
      '<input id="f-author" class="input" type="text" value="' + esc(d.author) + '" placeholder="작가 이름" autocomplete="off">' +
      '<p class="error" data-for="author" hidden></p></div>' +
      '<div class="field"><label for="f-work">작품명 <em class="req">*</em></label>' +
      '<input id="f-work" class="input" type="text" value="' + esc(d.work) + '" placeholder="작품 제목" autocomplete="off">' +
      '<p class="error" data-for="work" hidden></p></div></div>' +

      '<div class="field"><span class="label" id="cat-label">분류 <em class="req">*</em></span>' +
      '<div class="chips" role="radiogroup" aria-labelledby="cat-label">' + catChips + '</div>' +
      '<p class="error" data-for="category" hidden></p></div>' +

      '<div class="field"><label for="f-source">출처 <span class="opt">선택</span></label>' +
      '<input id="f-source" class="input" type="text" value="' + esc(d.source) + '" placeholder="출판사, 수록된 책, 쪽수 등 (선택)" autocomplete="off"></div>' +

      '<div class="field"><label for="f-note">나의 감상 <span class="opt">선택</span></label>' +
      '<textarea id="f-note" class="input" rows="4" placeholder="이 문장을 왜 옮겨 적고 싶었는지 남겨 보세요 (선택)">' + esc(d.note) + '</textarea></div>' +

      '<div class="form-actions">' +
      '<button type="submit" class="btn btn-primary" data-continue="0">' + (editing ? '수정 완료' : '수집함에 저장') + '</button>' +
      (editing ? '' : '<button type="submit" class="btn btn-soft" data-continue="1">저장하고 하나 더 필사</button>') +
      '<a class="btn btn-ghost" href="#/passages">취소</a>' +
      '</div></form></section>';

    var form = app.querySelector('#p-form');
    var fields = {
      text: form.querySelector('#f-text'),
      author: form.querySelector('#f-author'),
      work: form.querySelector('#f-work'),
      note: form.querySelector('#f-note'),
      source: form.querySelector('#f-source')
    };
    P.autosize(fields.text);
    fields.text.addEventListener('input', function () { P.autosize(fields.text); });

    function setError(name, msg) {
      var el = form.querySelector('.error[data-for="' + name + '"]');
      if (!el) return;
      el.textContent = msg || '';
      el.hidden = !msg;
      var input = fields[name];
      if (input) input.classList.toggle('is-error', !!msg);
    }
    ['text', 'author', 'work'].forEach(function (n) {
      fields[n].addEventListener('input', function () { setError(n, ''); });
    });
    form.addEventListener('change', function (e) { if (e.target.name === 'category') setError('category', ''); });

    var cont = false;
    form.addEventListener('click', function (e) {
      var b = e.target.closest('button[type="submit"]');
      if (b) cont = b.dataset.continue === '1';
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var catEl = form.querySelector('input[name="category"]:checked');
      var data = {
        text: fields.text.value.trim(),
        author: fields.author.value.trim(),
        work: fields.work.value.trim(),
        category: catEl ? catEl.value : '',
        source: fields.source.value.trim(),
        note: fields.note.value.trim()
      };
      if (example) data.fromBuiltin = example.id;
      var first = null;
      function check(name, bad, msg, el) {
        setError(name, bad ? msg : '');
        if (bad && !first) first = el;
      }
      check('text', !data.text, '필사한 구절을 입력해 주세요.', fields.text);
      check('author', !data.author, '작가명을 입력해 주세요.', fields.author);
      check('work', !data.work, '작품명을 입력해 주세요.', fields.work);
      check('category', !data.category, '분류를 하나 선택해 주세요.', form.querySelector('.chips'));
      if (first) {
        first.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (first.focus && first.tagName !== 'DIV') first.focus({ preventScroll: true });
        return;
      }
      try {
        if (editing) {
          P.passages.update(editing.id, data);
          P.toast('구절을 수정했어요');
          location.hash = '#/passages';
        } else {
          P.passages.add(data);
          if (cont) {
            P.toast('저장했어요. 다음 구절을 적어 보세요');
            P.views.passageForm(app, null);
            window.scrollTo(0, 0);
            app.querySelector('#f-text').focus();
          } else {
            P.toast('수집함에 저장했어요');
            state.cat = 'all'; state.q = ''; state.tab = 'mine';
            location.hash = '#/passages';
          }
        }
      } catch (err) {
        P.toast(err.message);
      }
    });
  };
})();
