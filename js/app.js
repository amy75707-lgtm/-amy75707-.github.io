/* =====================================================================
   app.js — 화면 전환(주소 #/...)과 홈 화면
   ===================================================================== */
(function () {
  'use strict';
  var P = window.Pilsa;
  var esc = P.esc;
  var app = document.getElementById('app');

  /* ---------- 홈 화면 ---------- */
  P.views.home = function (app) {
    var passages = P.passages.all().slice().sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    var letters = P.letters.all().slice().sort(function (a, b) {
      var da = a.date || a.createdAt, db = b.date || b.createdAt;
      return da < db ? 1 : -1;
    });

    var recentP = passages.length
      ? '<div class="passage-grid">' + passages.slice(0, 3).map(function (p) {
        return P.passageCardHTML(p, { noActions: true });
      }).join('') + '</div>'
      : '<div class="empty small"><p class="empty-text">아직 필사한 구절이 없어요. 마음에 남은 문장부터 옮겨 적어 볼까요?</p><a class="btn btn-soft" href="#/passage/new">구절 필사하기</a></div>';

    var recentL = letters.length
      ? '<div class="letter-grid">' + letters.slice(0, 3).map(P.letterCardHTML).join('') + '</div>'
      : '<div class="empty small"><p class="empty-text">아직 보관한 편지가 없어요. 소중한 사람에게 첫 편지를 써 보세요.</p><a class="btn btn-soft" href="#/letter/new">편지 쓰기</a></div>';

    app.innerHTML = '<div class="home-root">' +
      '<section class="hero"><div class="container hero-inner">' +
      '<div class="hero-copy">' +
      '<p class="eyebrow">PILSA LETTER</p>' +
      '<h1 class="hero-title">마음에 남은 문장을<br>옮겨 적고,<br>그 문장으로 마음을 전해봐요</h1>' +
      '<p class="hero-lead">좋아하는 문학 구절을 직접 필사해 모아 두었다가,<br class="pc-br"> 소중한 사람에게 보내는 편지의 P.S.로 건네 보세요.</p>' +
      '<div class="hero-actions"><a class="btn btn-primary btn-lg" href="#/passage/new">구절 필사하기</a>' +
      '<a class="btn btn-ghost btn-lg" href="#/letter/new">편지 쓰기</a></div></div>' +
      '<div class="hero-art" aria-hidden="true">' +
      '<div class="sample-card"><p class="s-to">To. 소중한 사람에게</p>' +
      '<div class="s-lines"><i></i><i></i><i></i><i></i></div>' +
      '<p class="s-ps"><b>P.S.</b> 마음에 남은 문장을 여기에 건네요.</p></div>' +
      '</div></div></section>' +

      '<section class="container steps-wrap"><ol class="steps">' +
      '<li><span class="step-no">01</span><b>필사하기</b><span>마음에 남은 문장을 직접 옮겨 적어요.</span></li>' +
      '<li><span class="step-no">02</span><b>모아 두기</b><span>사랑, 위로, 고마움… 분류해 수집함에 쌓아요.</span></li>' +
      '<li><span class="step-no">03</span><b>편지 쓰기</b><span>받는 사람을 고르고, 마지막 P.S.에 구절을 건네요.</span></li>' +
      '<li><span class="step-no">04</span><b>카드로 간직하기</b><span>완성한 편지를 이미지 카드로 저장해요.</span></li>' +
      '</ol></section>' +

      '<section class="container home-section">' +
      '<div class="section-head"><h2>최근 필사한 구절</h2><a class="more" href="#/passages">수집함 전체 보기 <em>' + passages.length + '</em></a></div>' +
      recentP + '</section>' +

      '<section class="container home-section">' +
      '<div class="section-head"><h2>최근 쓴 편지</h2><a class="more" href="#/letters">보관함 전체 보기 <em>' + letters.length + '</em></a></div>' +
      recentL + '</section></div>';

    // 홈의 편지 카드 버튼(카드 이미지/삭제) 동작
    var home = app.firstElementChild;
    home.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]');
      if (!t || !home.contains(t)) return;
      var id = t.dataset.id;
      if (t.dataset.act === 'card') {
        var l = P.letters.get(id);
        if (l) P.Card.open(l);
      } else if (t.dataset.act === 'del') {
        P.confirm({ title: '이 편지를 삭제할까요?', message: '삭제하면 되돌릴 수 없어요.', okText: '삭제', danger: true })
          .then(function (ok) {
            if (!ok) return;
            P.letters.remove(id);
            P.toast('편지를 삭제했어요');
            P.views.home(app);
          });
      }
    });
  };

  /* ---------- 화면 전환 ---------- */
  function route() {
    var seg = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    var a = seg[0], b = seg[1], c = seg[2];

    // 이전 화면 정리
    if (P.currentCleanup) { try { P.currentCleanup(); } catch (e) { /* 무시 */ } P.currentCleanup = null; }
    P.closeAllModals();

    var nav = 'home', title = '필사 편지';
    try {
      if (!a || a === 'home') {
        P.views.home(app);
      } else if (a === 'passages') {
        nav = 'passages'; title = '구절 수집함';
        P.views.passages(app);
      } else if (a === 'passage' && b === 'new') {
        nav = 'passages'; title = '구절 필사하기';
        P.views.passageForm(app, null, c || null);
      } else if (a === 'passage' && b === 'edit' && c) {
        nav = 'passages'; title = '구절 수정';
        P.views.passageForm(app, c);
      } else if (a === 'letters') {
        nav = 'letters'; title = '편지 보관함';
        P.views.letters(app);
      } else if (a === 'letter' && b === 'new') {
        nav = 'write'; title = '편지 쓰기';
        P.views.letterForm(app, null);
      } else if (a === 'letter' && b === 'edit' && c) {
        nav = 'letters'; title = '편지 수정';
        P.views.letterForm(app, c);
      } else if (a === 'letter' && b) {
        nav = 'letters'; title = '편지 보기';
        P.views.letterDetail(app, b);
      } else if (a === 'backup') {
        nav = 'backup'; title = '백업과 가져오기';
        P.views.backup(app);
      } else {
        location.replace('#/home');
        return;
      }
    } catch (err) {
      console.error(err);
      app.innerHTML = '<section class="container narrow"><div class="empty"><p class="empty-title">화면을 불러오지 못했어요</p>' +
        '<p class="empty-text">잠시 후 다시 시도해 주세요.</p><a class="btn btn-primary" href="#/home">홈으로</a></div></section>';
    }

    document.querySelectorAll('[data-nav]').forEach(function (el) {
      if (el.getAttribute('data-nav') === nav) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    document.title = (title === '필사 편지' ? title : title + ' · 필사 편지');
    window.scrollTo(0, 0);
  }

  // 새로고침/탭 닫기 직전에도 쓰던 편지가 사라지지 않도록
  window.addEventListener('pagehide', function () {
    if (P.currentCleanup) { try { P.currentCleanup(); } catch (e) { /* 무시 */ } }
  });
  window.addEventListener('hashchange', route);

  if (!P.storageOk) document.getElementById('storage-warning').hidden = false;
  route();
})();
