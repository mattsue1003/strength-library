/* 運動選單（開立用）：把動作／影片加進草稿，存在這台裝置的 localStorage。
   影片庫、動作圖鑑、plan.html 共用。卡片與視窗上的 [data-rx="m:ID"｜"v:ID"] 按鈕都由這裡處理。 */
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
    if (mem.sid) {                                   // 這份草稿來自某一份存檔：修改直接寫回那一份
      var a = lib(), hit = false;
      a.forEach(function (e) { if (e.id === mem.sid) { e.p = snap(mem); e.at = Date.now(); hit = true; } });
      if (hit) setLib(a); else delete mem.sid;
    }
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* 無痕模式：只留在這次瀏覽 */ }
    sync();
  }

  // ── 存檔：依個案存多份選單，同樣只存在這台裝置
  var LKEY = 'strength-library-plans';
  function snap(p) { var c = JSON.parse(JSON.stringify(p)); delete c.sid; return c; }
  function lib() {
    try { var a = JSON.parse(localStorage.getItem(LKEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function setLib(a) { try { localStorage.setItem(LKEY, JSON.stringify(a)); } catch (e) { /* 無痕模式 */ } }
  function label(p) { return (p.to || '').trim() || (p.t || '').trim() || '未命名選單'; }
  function filled(p) { return p.i.length > 0 || ['t', 'to', 'by', 'f', 'n'].some(function (k) { return (p[k] || '').trim(); }); }
  function keep(asNew) {
    var p = load(), a = lib();
    if (asNew || !p.sid || !a.some(function (e) { return e.id === p.sid; })) {
      p.sid = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      a.unshift({ id: p.sid, at: Date.now(), p: snap(p) });
      setLib(a);
    }
    save(p);
    return p.sid;
  }
  function open(id) {
    var e = lib().filter(function (x) { return x.id === id; })[0];
    if (!e) return false;
    mem = snap(e.p); mem.sid = id;
    if (!Array.isArray(mem.i)) mem.i = [];
    save(mem);
    return true;
  }
  function drop(id) {
    setLib(lib().filter(function (e) { return e.id !== id; }));
    var p = load();
    if (p.sid === id) { delete p.sid; save(p); }
  }
  function fresh() { mem = blank(); save(mem); }
  // 全部清空、重新開始：已存檔的那一份會留著，只是換成一份空白的新選單
  function askFresh() {
    var p = load();
    if (!filled(p) && !p.sid) return false;
    var msg = p.sid
      ? '要換成一份空白的新選單嗎？\n「' + label(p) + '」已經存檔，不會被刪掉，之後可以在「運動選單」頁再開啟。'
      : '要全部清空、重新開始嗎？\n這份選單還沒存檔，基本說明和所有項目都會移除。';
    if (!confirm(msg)) return false;
    fresh();
    return true;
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

  // ── 畫面同步：按鈕狀態＋右下角的「運動選單」浮動鈕
  var fab = null;
  function sync() {
    var p = load();
    [].forEach.call(document.querySelectorAll('[data-rx]'), function (b) {
      var on = find(b.getAttribute('data-rx')) >= 0;
      b.setAttribute('aria-pressed', on);
      if (b.classList.contains('addrx')) {
        b.textContent = on ? '✓' : '＋';
        b.setAttribute('aria-label', on ? '從運動選單移除' : '加入運動選單');
        b.title = on ? '已在運動選單，點一下移除' : '加入運動選單';
      } else {
        b.textContent = on ? '✓ 已在運動選單' : '＋ 加入運動選單';
      }
    });
    var clr = document.getElementById('rxclear');
    if (clr) { clr.hidden = p.i.length === 0; clr.textContent = '全部清空（已選 ' + p.i.length + ' 項），重新挑'; }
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
    fab.innerHTML = '<span>運動選單</span><b>0</b>';
    fab.setAttribute('aria-label', '開啟運動選單，產生給個案的分享網頁');
    document.body.appendChild(fab);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rx]');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var added = toggle(b.getAttribute('data-rx'));
      var t = document.getElementById('toast');
      if (t) {
        t.textContent = added ? '已加入運動選單（共 ' + load().i.length + ' 項）' : '已從運動選單移除';
        t.hidden = false;
        clearTimeout(init.timer);
        init.timer = setTimeout(function () { t.hidden = true; }, 2000);
      }
    }, true);
    var clr = document.getElementById('rxclear');
    if (clr) clr.addEventListener('click', function () {
      if (!askFresh()) return;
      var t = document.getElementById('toast');
      if (t) { t.textContent = '運動選單已清空'; t.hidden = false; clearTimeout(init.timer); init.timer = setTimeout(function () { t.hidden = true; }, 2000); }
    });
    var grid = document.getElementById('grid');
    if (grid && window.MutationObserver) new MutationObserver(sync).observe(grid, { childList: true });
    addEventListener('storage', function (e) { if (e.key === KEY || e.key === LKEY) { mem = null; sync(); } });
    addEventListener('pageshow', function () { mem = null; sync(); });
    sync();
  }

  window.RX = { load: load, save: save, find: find, toggle: toggle, encode: encode, decode: decode, sync: sync, blank: blank,
    lib: lib, label: label, filled: filled, keep: keep, open: open, drop: drop, fresh: fresh, askFresh: askFresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
