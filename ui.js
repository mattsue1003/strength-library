// 兩頁共用的操作介面：部位圖卡、常用捷徑、已選條件、手機篩選抽屜、回頂端、視窗左右滑。
// 不碰資料與篩選邏輯：一律去「按」篩選區裡對應的 chip，再從 chip 的狀態同步回來。
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var filters = document.querySelector('.filters');
  var frows = document.querySelector('.frows');
  if (!filters || !frows) return;
  var U = document.body.dataset.u || '個';        // 量詞：支／個
  var UNIT = document.body.dataset.unit || '結果'; // 支影片／個動作

  function chipOf(facet, val) {
    var list = frows.querySelectorAll('.chip[data-facet="' + facet + '"]');
    for (var i = 0; i < list.length; i++) if (list[i].dataset.val === val) return list[i];
    return null;
  }
  function press(facet, val) {
    var c = chipOf(facet, val);
    if (c) c.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return !!c;
  }
  function isOn(c) { return !!c && c.getAttribute('aria-pressed') === 'true'; }

    // 部位圖卡牆：每個部位一張色塊示意圖（build.py 由動作示意圖裁出），點了就篩選
  var TILES = [['全身', 'whole'], ['大腿', 'thigh'], ['臀部', 'hip'], ['小腿腳踝', 'calf'],
    ['核心', 'core'], ['背部', 'back'], ['胸肩', 'chest'], ['手臂握力', 'arm']];
  var bm = $('bodymap');
  var HINT = '點圖片，直接篩選部位';
  if (bm) {
    bm.innerHTML = '<div class="tiles">' + TILES.map(function (t) {
      return '<button type="button" class="bp tile" data-part="' + t[0] + '" aria-pressed="false">' +
        '<img src="img/part-' + t[1] + '.jpg?v=2" alt="" width="520" height="520"><span class="tl">' + t[0] + '</span></button>';
    }).join('') + '</div><p class="bm-cap" id="bm-cap" aria-live="polite"></p>';
    var hover = function (e) {
      var g = e.target.closest && e.target.closest('.bp');
      if (!g) return;
      var c = chipOf('parts', g.dataset.part), small = c && c.querySelector('small');
      $('bm-cap').innerHTML = g.dataset.part + '<small>' + (small ? small.textContent + ' ' + U : '目前條件下沒有') + '</small>';
    };
    bm.addEventListener('mouseover', hover);
    bm.addEventListener('focusin', hover);
    bm.addEventListener('mouseleave', caption);
    bm.addEventListener('focusout', caption);
    var act = function (g) { if (press('parts', g.dataset.part)) toResults(); };
    bm.addEventListener('click', function (e) { var g = e.target.closest('.bp'); if (g) act(g); });
    bm.addEventListener('keydown', function (e) {
      var g = e.target.closest('.bp');
      if (g && g.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(g); }
    });
  }
  function caption() {
    if (!bm) return;
    var on = [].map.call(frows.querySelectorAll('.chip[data-facet="parts"][aria-pressed="true"]'), function (c) { return c.dataset.val; });
    $('bm-cap').textContent = on.length ? '已選：' + on.join('、') : HINT;
  }

  // 在 hero 裡選了條件，結果在下面看不到時，捲到結果
  function toResults() {
    var bar = document.querySelector('.bar');
    if (!bar || bar.getBoundingClientRect().top < innerHeight * 0.45) return;
    var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    scrollTo({ top: bar.getBoundingClientRect().top + scrollY, behavior: calm ? 'auto' : 'smooth' });
  }

  // ── 常用捷徑（hero 裡的 .pick）
  document.addEventListener('click', function (e) {
    var p = e.target.closest('.pick');
    if (p && press(p.dataset.facet, p.dataset.val)) toResults();
    var a = e.target.closest('.apill');
    if (a) press(a.dataset.facet, a.dataset.val);
  });

  // ── 手機篩選抽屜
  var mq = matchMedia('(max-width:940px)');
  var open = false, opener = null;
  function setSheet(on) {
    open = on;
    document.body.classList.toggle('sheet-open', on);
    filters.inert = mq.matches && !on;
    if (mq.matches || !on) document.body.style.overflow = on ? 'hidden' : '';
    if (on) { opener = document.activeElement; $('sheetClose').focus(); }
    else if (opener && document.contains(opener)) { opener.focus(); opener = null; }
  }
  var onMq = function () { if (!mq.matches && open) setSheet(false); else filters.inert = mq.matches && !open; };
  if (mq.addEventListener) mq.addEventListener('change', onMq); else mq.addListener(onMq);
  onMq();
  $('filterBtn').addEventListener('click', function () { setSheet(true); });
  $('sheetClose').addEventListener('click', function () { setSheet(false); });
  $('sheetDone').addEventListener('click', function () { setSheet(false); });
  $('scrim').addEventListener('click', function () { setSheet(false); });
  $('sheetClear').addEventListener('click', function () { $('clear').click(); });

  // ── 從 chip 的狀態同步其他控制項
  function sync() {
    var on = frows.querySelectorAll('.chip[aria-pressed="true"]');
    [].forEach.call(document.querySelectorAll('.bp'), function (g) {
      var c = chipOf('parts', g.dataset.part);
      g.setAttribute('aria-pressed', isOn(c));
      if (c) g.removeAttribute('aria-disabled'); else g.setAttribute('aria-disabled', 'true');
    });
    [].forEach.call(document.querySelectorAll('.pick'), function (p) {
      var c = chipOf(p.dataset.facet, p.dataset.val);
      p.setAttribute('aria-pressed', isOn(c));
      p.disabled = !c;
      p.style.opacity = c ? '' : '.4';
    });
    if (bm) bm.classList.toggle('has-sel', !!frows.querySelector('.chip[data-facet="parts"][aria-pressed="true"]'));
    $('active').innerHTML = [].map.call(on, function (c) {
      var v = c.dataset.val.replace(/[&<>"]/g, '');
      return '<button type="button" class="apill" data-facet="' + c.dataset.facet + '" data-val="' + v + '" aria-label="移除 ' + v + '">' + v + '<span aria-hidden="true">×</span></button>';
    }).join('');
    $('filterN').textContent = on.length || '';
    $('sheetDone').textContent = '看 ' + document.querySelectorAll('#grid .card').length + ' ' + UNIT;
    caption();
  }
  new MutationObserver(sync).observe(frows, { childList: true, subtree: true });
  sync();

  // ── 回頂端
  var top = document.createElement('button');
  top.type = 'button'; top.className = 'totop'; top.setAttribute('aria-label', '回到最上面'); top.textContent = '↑';
  document.body.appendChild(top);
  top.addEventListener('click', function () {
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  });
  addEventListener('scroll', function () { top.classList.toggle('on', scrollY > 900); }, { passive: true });

  // ── 鍵盤：/ 跳到搜尋；Esc 關抽屜
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && open) { setSheet(false); return; }
    if (e.key === '/' && $('modal').hidden && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault(); $('q').focus();
    }
  });

  // ── 視窗內左右滑＝上一個／下一個（影片播放器上不攔）
  var sx = 0, sy = 0, ok = false;
  $('m-box').addEventListener('touchstart', function (e) {
    ok = e.touches.length === 1 && !e.target.closest('.player');
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  $('m-box').addEventListener('touchend', function (e) {
    if (!ok) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    var b = $(dx < 0 ? 'm-next' : 'm-prev');
    if (!b.disabled) b.click();
  }, { passive: true });
})();
