/* =====================================================================
   backup.js — 데이터 백업(내보내기) / 가져오기 / 전체 삭제
   - 백업 파일은 JSON 형식이며, 내 기기에 저장됩니다. (서버·외부 API 없음)
   ===================================================================== */
(function () {
  'use strict';
  var P = window.Pilsa;
  var esc = P.esc;

  var APP_ID = 'pilsa-letter';

  function stamp() {
    return P.todayStr().replace(/-/g, '');
  }

  function exportData() {
    var payload = {
      app: APP_ID,
      version: 1,
      exportedAt: new Date().toISOString(),
      passages: P.passages.all(),
      letters: P.letters.all()
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    P.downloadBlob(blob, '필사편지_백업_' + stamp() + '.json');
    P.settings.set({ lastBackupAt: new Date().toISOString() });
    return payload;
  }

  /* 파일 내용을 검사해서 쓸 수 있는 데이터만 골라냄 */
  function parseBackup(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error('올바른 백업 파일이 아니에요. (JSON을 읽을 수 없어요)'); }
    if (!obj || typeof obj !== 'object' || obj.app !== APP_ID) {
      throw new Error('필사 편지에서 만든 백업 파일이 아니에요.');
    }
    var rawP = Array.isArray(obj.passages) ? obj.passages : [];
    var rawL = Array.isArray(obj.letters) ? obj.letters : [];
    var passages = rawP.map(P.sanitizePassage).filter(Boolean);
    var letters = rawL.map(P.sanitizeLetter).filter(Boolean);
    return {
      passages: passages,
      letters: letters,
      skipped: (rawP.length - passages.length) + (rawL.length - letters.length)
    };
  }

  function mergeList(current, incoming) {
    var map = {};
    current.forEach(function (x) { map[x.id] = x; });
    var added = 0, updated = 0;
    incoming.forEach(function (x) {
      var ex = map[x.id];
      if (!ex) { map[x.id] = x; added++; }
      else if ((x.updatedAt || '') > (ex.updatedAt || '')) { map[x.id] = x; updated++; }
    });
    return { list: Object.keys(map).map(function (k) { return map[k]; }), added: added, updated: updated };
  }

  function askImport(data) {
    return new Promise(function (resolve) {
      var cur = { p: P.passages.all().length, l: P.letters.all().length };
      P.openModal(
        '<h3 class="modal-title">백업 파일을 가져올까요?</h3>' +
        '<p class="modal-text">파일 안에는 구절 <b>' + data.passages.length + '</b>개, 편지 <b>' + data.letters.length + '</b>통이 있어요.' +
        (data.skipped ? '<br>(형식이 맞지 않는 ' + data.skipped + '개는 제외했어요.)' : '') + '<br>' +
        '지금 이 기기에는 구절 ' + cur.p + '개, 편지 ' + cur.l + '통이 있어요.</p>' +
        '<div class="import-choices">' +
        '<button type="button" class="choice" data-close="merge"><b>합치기 (추천)</b><span>지금 있는 기록은 그대로 두고, 파일의 기록을 더해요. 같은 기록이면 더 최근에 고친 쪽을 남겨요.</span></button>' +
        '<button type="button" class="choice" data-close="replace"><b>덮어쓰기</b><span>지금 기록을 모두 지우고 파일의 기록으로 바꿔요.</span></button>' +
        '</div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close="cancel">취소</button></div>',
        { className: 'modal-sm', onClose: function (r) { resolve(r === 'merge' || r === 'replace' ? r : null); } }
      );
    });
  }

  function doImport(data, how) {
    var msg;
    if (how === 'replace') {
      P.passages.replaceAll(data.passages);
      P.letters.replaceAll(data.letters);
      msg = '구절 ' + data.passages.length + '개, 편지 ' + data.letters.length + '통으로 바꿨어요';
    } else {
      var mp = mergeList(P.passages.all(), data.passages);
      var ml = mergeList(P.letters.all(), data.letters);
      P.passages.replaceAll(mp.list);
      P.letters.replaceAll(ml.list);
      msg = '새 구절 ' + mp.added + '개, 새 편지 ' + ml.added + '통을 더했어요';
    }
    return msg;
  }

  P.views.backup = function (app) {
    var np = P.passages.all().length, nl = P.letters.all().length;
    var last = P.settings.get().lastBackupAt;

    app.innerHTML =
      '<section class="container narrow">' +
      '<header class="page-head single"><div><p class="eyebrow">BACKUP</p><h1 class="page-title">백업과 가져오기</h1>' +
      '<p class="page-lead">필사 편지의 기록은 이 기기의 브라우저에만 저장돼요.<br>소중한 기록을 잃지 않도록 가끔 파일로 내려받아 두세요.</p></div></header>' +

      '<div class="stat-row">' +
      '<div class="stat"><b>' + np + '</b><span>수집한 구절</span></div>' +
      '<div class="stat"><b>' + nl + '</b><span>보관한 편지</span></div>' +
      '<div class="stat"><b>' + P.usageKB() + '<small>KB</small></b><span>사용 중인 저장 공간</span></div>' +
      '</div>' +

      '<div class="panel"><h2 class="panel-title">백업 파일 만들기</h2>' +
      '<p class="panel-text">구절과 편지를 하나의 파일(.json)로 저장해요. 파일은 내 기기의 다운로드 폴더에 저장돼요.' +
      '<br><span class="muted">' + (last ? '마지막 백업: ' + esc(P.formatDate(last)) : '아직 백업한 적이 없어요.') + '</span></p>' +
      '<button type="button" class="btn btn-primary" id="bk-export"' + (np + nl ? '' : ' disabled') + '>백업 파일 내려받기</button>' +
      (np + nl ? '' : '<p class="hint">백업할 기록이 아직 없어요.</p>') + '</div>' +

      '<div class="panel"><h2 class="panel-title">백업 파일 가져오기</h2>' +
      '<p class="panel-text">이전에 내려받은 백업 파일을 불러와요. 휴대폰과 PC 사이에 기록을 옮길 때도 쓸 수 있어요.</p>' +
      '<label class="btn btn-soft file-btn">백업 파일 선택<input type="file" id="bk-file" accept=".json,application/json" hidden></label></div>' +

      '<div class="panel danger-zone"><h2 class="panel-title">모든 기록 지우기</h2>' +
      '<p class="panel-text">구절, 편지, 임시 저장을 모두 삭제해요. 되돌릴 수 없으니 먼저 백업해 두세요.</p>' +
      '<button type="button" class="btn btn-ghost btn-quiet-danger" id="bk-clear">모든 기록 지우기</button></div>' +

      '<div class="panel plain"><h2 class="panel-title">알아 두면 좋아요</h2>' +
      '<ul class="tip-list">' +
      '<li>브라우저의 방문 기록·사이트 데이터를 지우면 이 기록도 함께 사라질 수 있어요.</li>' +
      '<li>휴대폰과 PC는 각각 따로 저장돼요. 옮기려면 백업 파일을 사용하세요.</li>' +
      '<li>서버나 회원가입이 없어서, 내 기록이 다른 곳으로 전송되지 않아요.</li></ul></div>' +
      '</section>';

    var root = app.firstElementChild;

    root.querySelector('#bk-export').addEventListener('click', function () {
      exportData();
      P.toast('백업 파일을 내려받았어요');
      P.views.backup(app);
    });

    root.querySelector('#bk-file').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var data;
        try { data = parseBackup(String(reader.result)); }
        catch (err) { P.toast(err.message); return; }
        if (!data.passages.length && !data.letters.length) { P.toast('파일 안에 가져올 기록이 없어요.'); return; }
        askImport(data).then(function (how) {
          if (!how) return;
          try {
            var msg = doImport(data, how);
            P.toast(msg);
            P.views.backup(app);
          } catch (err) { P.toast(err.message); }
        });
      };
      reader.onerror = function () { P.toast('파일을 읽지 못했어요.'); };
      reader.readAsText(file, 'utf-8');
    });

    root.querySelector('#bk-clear').addEventListener('click', function () {
      P.confirm({
        title: '모든 기록을 지울까요?', message: '구절 ' + np + '개와 편지 ' + nl + '통이 모두 삭제돼요. 되돌릴 수 없어요.',
        okText: '모두 지우기', danger: true
      }).then(function (ok) {
        if (!ok) return;
        return P.confirm({
          title: '정말 지울까요?', message: '마지막 확인이에요. 백업하지 않았다면 복구할 수 없어요.',
          okText: '네, 지울게요', danger: true
        }).then(function (ok2) {
          if (!ok2) return;
          P.clearAll();
          P.toast('모든 기록을 지웠어요');
          P.views.backup(app);
        });
      });
    });
  };
})();
