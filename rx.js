/* 運動菜單（開立用）：把動作／影片加進草稿，存在這台裝置的 localStorage。
   影片庫、動作圖鑑、plan.html 共用。卡片與視窗上的 [data-rx="m:ID"｜"v:ID"] 按鈕都由這裡處理。 */
/* 重畫過的動作圖：加版本號，讓已經看過舊圖的瀏覽器重新抓 */
window.STRENGTH_IMGREV = { band_overhead_press: 2 };
(function () {
  'use strict';
  var KEY = 'strength-library-plan';
  var mem = null;

  function blank() { return { t: '', to: '', by: '', f: '', n: '', i: [] }; }
  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { mem = blank(); }
    if (!Array.isArray(mem.i)) mem.i = [];
    return mem;
  }
  function save(p) {
    mem = p || load();
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* 無痕模式：只留在這次瀏覽 */ }
    sync();
  }
  function find(key) {
    var k = key.split(':'), list = load().i;
    for (var x = 0; x < list.length; x++) if (list[x].k === k[0] && list[x].id === k[1]) return x;
    return -1;
  }
  function toggle(key) {
    var p = load(), at = find(key), k = key.split(':');
    if (at >= 0) p.i.splice(at, 1); else p.i.push({ k: k[0], id: k[1], d: '', n: '' });
    save(p);
    return at < 0;
  }

  // ── 分享連結的編碼：JSON → UTF-8 → base64url，放在 # 後面（不會送到伺服器）
  function encode(obj) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return JSON.parse(decodeURIComponent(escape(atob(s))));
  }

  // ── 畫面同步：按鈕狀態＋右下角的「運動菜單」浮動鈕
  var fab = null;
  function sync() {
    var p = load();
    [].forEach.call(document.querySelectorAll('[data-rx]'), function (b) {
      var on = find(b.getAttribute('data-rx')) >= 0;
      b.setAttribute('aria-pressed', on);
      if (b.classList.contains('addrx')) {
        b.textContent = on ? '✓' : '＋';
        b.setAttribute('aria-label', on ? '從運動菜單移除' : '加入運動菜單');
        b.title = on ? '已在運動菜單，點一下移除' : '加入運動菜單';
      } else {
        b.textContent = on ? '✓ 已在運動菜單' : '＋ 加入運動菜單';
      }
    });
    if (fab) {
      fab.querySelector('b').textContent = p.i.length;
      fab.classList.toggle('has', p.i.length > 0);
    }
  }

  function init() {
    if (document.body.hasAttribute('data-plan')) return;      // plan.html 自己處理畫面
    fab = document.createElement('a');
    fab.className = 'rxfab';
    fab.href = 'plan.html';
    fab.innerHTML = '<span>運動菜單</span><b>0</b>';
    fab.setAttribute('aria-label', '開啟運動菜單，產生給個案的分享網頁');
    document.body.appendChild(fab);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rx]');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var added = toggle(b.getAttribute('data-rx'));
      var t = document.getElementById('toast');
      if (t) {
        t.textContent = added ? '已加入運動菜單（共 ' + load().i.length + ' 項）' : '已從運動菜單移除';
        t.hidden = false;
        clearTimeout(init.timer);
        init.timer = setTimeout(function () { t.hidden = true; }, 2000);
      }
    }, true);
    var grid = document.getElementById('grid');
    if (grid && window.MutationObserver) new MutationObserver(sync).observe(grid, { childList: true });
    addEventListener('storage', function (e) { if (e.key === KEY) { mem = null; sync(); } });
    addEventListener('pageshow', function () { mem = null; sync(); });
    sync();
  }

  window.RX = { load: load, save: save, find: find, toggle: toggle, encode: encode, decode: decode, sync: sync, blank: blank };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
