/* =====================================================================
   ui.js — 공통 화면 도구 (글자 안전 처리, 알림, 팝업창, 파일 저장)
   ===================================================================== */
(function () {
  'use strict';
  var P = window.Pilsa;

  P.views = {}; // 각 화면 그리는 함수가 여기에 모입니다.

  /* 사용자가 쓴 글을 HTML에 넣을 때 꼭 거치는 안전 처리 */
  P.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* 아래쪽에 잠깐 뜨는 알림 */
  P.toast = function (message) {
    var root = document.getElementById('toast-root');
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    root.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.remove(); }, 300);
    }, 2400);
  };

  /* 팝업창 (겹쳐서 여러 개 열 수 있어요) */
  var stack = [];

  P.openModal = function (html, opts) {
    opts = opts || {};
    var root = document.getElementById('modal-root');
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal ' + (opts.className || '') + '" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div>';
    root.appendChild(overlay);
    document.body.classList.add('modal-open');
    var modal = overlay.firstElementChild;
    var closed = false;

    var handle = {
      el: modal,
      close: function (result) {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        var i = stack.indexOf(handle);
        if (i >= 0) stack.splice(i, 1);
        if (!stack.length) document.body.classList.remove('modal-open');
        if (opts.onClose) opts.onClose(result);
      }
    };

    function onKey(e) {
      if (e.key === 'Escape' && stack[stack.length - 1] === handle) handle.close();
    }

    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) handle.close(); });
    overlay.addEventListener('click', function (e) {
      var c = e.target.closest('[data-close]');
      if (c && overlay.contains(c)) handle.close(c.getAttribute('data-close'));
    });
    document.addEventListener('keydown', onKey);
    stack.push(handle);
    modal.focus();
    return handle;
  };

  P.closeAllModals = function () {
    stack.slice().reverse().forEach(function (h) { h.close(); });
  };

  /* "정말 지울까요?" 같은 확인창. 결과는 true/false */
  P.confirm = function (o) {
    return new Promise(function (resolve) {
      P.openModal(
        '<h3 class="modal-title">' + P.esc(o.title) + '</h3>' +
        '<p class="modal-text">' + P.esc(o.message || '') + '</p>' +
        '<div class="modal-actions">' +
        '<button type="button" class="btn btn-ghost" data-close="no">' + P.esc(o.cancelText || '취소') + '</button>' +
        '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-close="yes">' + P.esc(o.okText || '확인') + '</button>' +
        '</div>',
        { className: 'modal-sm', onClose: function (r) { resolve(r === 'yes'); } }
      );
    });
  };

  /* 글상자가 글 길이에 맞게 늘어나도록 */
  P.autosize = function (ta) {
    ta.style.height = 'auto';
    ta.style.height = (ta.scrollHeight + 2) + 'px';
  };

  /* 파일로 내려받기 */
  P.downloadBlob = function (blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };

  /* 파일 이름에 쓸 수 없는 글자 제거 */
  P.safeFileName = function (s) {
    return String(s || '').replace(/[\\/:*?"<>|\r\n\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  };

  /* 찾을 수 없는 화면 */
  P.renderNotFound = function (app, what) {
    app.innerHTML =
      '<section class="container narrow"><div class="empty">' +
      '<p class="empty-title">' + P.esc(what) + '을(를) 찾을 수 없어요</p>' +
      '<p class="empty-text">이미 삭제되었거나 주소가 바뀌었을 수 있어요.</p>' +
      '<a class="btn btn-primary" href="#/home">홈으로 가기</a></div></section>';
  };

  /* 모든 화면에서 쓰는 카테고리 이름표 */
  P.categoryTag = function (id) {
    return '<span class="tag" data-cat="' + P.esc(id) + '">' + P.esc(P.categoryLabel(id)) + '</span>';
  };
})();
