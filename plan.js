/* plan.html：沒有 #p= 時是「開立」編輯畫面；有 #p= 時是對方看到的菜單。 */
(function () {
  'use strict';
  var MOVES = {}, VIDEOS = {}, MUS = window.STRENGTH_MUSCLES || {};
  (window.STRENGTH_MOVES || []).forEach(function (m) { MOVES[m.id] = m; });
  (window.STRENGTH_VIDEOS || []).forEach(function (v) { VIDEOS[v.id] = v; });
  var $ = function (id) { return document.getElementById(id); };
  var DEF_T = '居家肌力運動菜單', DEF_F = '每週 2–3 天，同一部位隔一天再練';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function mimg(id, k) {
    var mv = (window.STRENGTH_MOVES || []).filter(function (x) { return x.id === id; })[0];
    return 'img/' + encodeURIComponent(id) + (k === 'gif' ? '.gif' : '-' + k + '.jpg') + (mv && mv.rev ? '?r=' + mv.rev : '');
  }
  function vimg(v) { return 'https://i.ytimg.com/vi/' + v.id + '/' + (v.short ? 'hqdefault' : 'mqdefault') + '.jpg'; }
  function known(it) { return it.k === 'm' ? MOVES[it.id] : VIDEOS[it.id]; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  // ═══ 檢視 ═══
  function showView(p) {
    var items = (p.i || []).map(function (a) { return { k: a[0], id: a[1], d: a[2] || '', n: a[3] || '' }; }).filter(known);
    document.title = (p.t || DEF_T) + '｜運動菜單';
    $('p-tabs').hidden = true;
    $('v-title').textContent = p.t || DEF_T;
    $('v-eyebrow').textContent = p.to ? '給 ' + p.to + ' 的運動菜單' : '我的運動菜單';
    var meta = [];
    if (p.by) meta.push('提供者：' + p.by);
    if (p.d) meta.push(p.d.replace(/-/g, '/') + ' 開立');
    meta.push('共 ' + items.length + ' 項');
    $('v-meta').textContent = meta.join('　·　');
    $('v-freq').hidden = false; $('v-freq').querySelector('span').textContent = p.f || DEF_F;
    if (p.n) { $('v-note').hidden = false; $('v-note').querySelector('span').textContent = p.n; }
    $('v-items').innerHTML = items.map(function (it, x) { return it.k === 'm' ? moveView(MOVES[it.id], it, x) : videoView(VIDEOS[it.id], it, x); }).join('');
    $('view').hidden = false;
    $('v-print').addEventListener('click', function () { print(); });
    $('v-items').addEventListener('click', function (e) {
      var b = e.target.closest('[data-play]');
      if (b) {
        var v = VIDEOS[b.getAttribute('data-play')];
        b.outerHTML = '<iframe title="' + esc(v.clean || v.title) + '" src="https://www.youtube.com/embed/' + v.id +
          '?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
        return;
      }
      var f = e.target.closest('[data-frame]');
      if (f) {
        var box = f.closest('.v-item'), id = box.getAttribute('data-id'), k = f.getAttribute('data-frame');
        box.querySelector('.v-anim img').src = mimg(id, k);
        [].forEach.call(box.querySelectorAll('[data-frame]'), function (o) { o.setAttribute('aria-pressed', o === f); });
      }
    });
  }
  function moveView(m, it, x) {
    var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    return '<li class="v-item" data-id="' + esc(m.id) + '">' +
      '<div class="v-anim"><img alt="' + esc(m.zh) + '的動作示意圖" src="' + mimg(m.id, calm ? 2 : 'gif') + '" loading="' + (x < 2 ? 'eager' : 'lazy') + '">' +
        '<div class="frames"><button type="button" class="btn" data-frame="gif" aria-pressed="' + !calm + '">動圖</button>' +
        '<button type="button" class="btn" data-frame="0" aria-pressed="false">起始</button>' +
        '<button type="button" class="btn" data-frame="1" aria-pressed="false">終點</button></div></div>' +
      '<div class="v-body"><h2><i>' + (x + 1) + '</i>' + esc(m.zh) + '</h2>' +
        '<p class="v-dose"><b>做多少</b>' + esc(it.d || m.dose) + '</p>' +
        (it.n ? '<p class="v-my"><b>給你的提醒</b>' + esc(it.n) + '</p>' : '') +
        '<ol class="m-steps">' + m.steps.map(function (s) { return '<li><span>' + esc(s) + '</span></li>'; }).join('') + '</ol>' +
        '<p class="m-tip"><b>提醒　</b>' + esc(m.tip) + '</p>' +
        '<p class="m-avoid"><b>注意　</b>' + esc(m.avoid) + '</p>' +
        '<details class="v-more"><summary>太難或太簡單怎麼辦？</summary>' +
          '<p><b>太難：</b>' + esc(m.easier) + '</p><p><b>太簡單：</b>' + esc(m.harder) + '</p>' +
          '<p><b>練到：</b>' + esc(m.pri.concat(m.sec).map(function (k) { return MUS[k]; }).join('、')) + '</p></details>' +
      '</div></li>';
  }
  function videoView(v, it, x) {
    return '<li class="v-item video' + (v.short ? ' short' : '') + '" data-id="' + esc(v.id) + '">' +
      '<div class="v-player"><button type="button" data-play="' + esc(v.id) + '" aria-label="播放影片：' + esc(v.clean || v.title) + '">' +
        '<img alt="" src="' + vimg(v) + '" loading="lazy"><span class="playico" aria-hidden="true"></span></button></div>' +
      '<div class="v-body"><h2><i>' + (x + 1) + '</i>' + esc(v.clean || v.title) + '</h2>' +
        '<p class="v-ch">影片　·　' + esc(v.channel) + '</p>' +
        (it.d ? '<p class="v-dose"><b>做多少</b>' + esc(it.d) + '</p>' : '') +
        (it.n ? '<p class="v-my"><b>給你的提醒</b>' + esc(it.n) + '</p>' : '') +
        (v.note ? '<p class="v-vnote">' + esc(v.note) + '</p>' : '') +
        '<p><a class="btn" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=' + esc(v.id) + '">在 YouTube 開啟</a></p>' +
      '</div></li>';
  }

  // ═══ 編輯 ═══
  var plan;
  function showEdit() {
    plan = RX.load();
    plan.i = plan.i.filter(known);
    ['t', 'to', 'by', 'f', 'n'].forEach(function (k) {
      var el = $('e-' + k);
      el.addEventListener('input', function () { plan[k] = el.value; RX.save(plan); share(); renderLib(); });
    });
    $('edit').hidden = false;
    fill();
    $('e-save').addEventListener('click', function () { RX.keep(false); fill(); toast('已存檔：「' + RX.label(plan) + '」，之後的修改會自動存'); });
    $('e-saveas').addEventListener('click', function () {
      RX.keep(true); fill();
      toast('已另存成新的一份，請改「給誰」');
      $('e-to').focus(); $('e-to').select();
    });
    $('e-new').addEventListener('click', clearAll);
    $('e-saved').addEventListener('click', function (e) {
      var b = e.target.closest('[data-lib]');
      if (!b) return;
      var id = b.closest('li').getAttribute('data-id'), act = b.getAttribute('data-lib');
      var it = RX.lib().filter(function (x) { return x.id === id; })[0];
      if (!it) { renderLib(); return; }
      if (act === 'del') {
        if (!confirm('要刪除「' + RX.label(it.p) + '」這份存檔嗎？刪掉就找不回來了。')) return;
        RX.drop(id); fill(); toast('已刪除存檔');
        return;
      }
      if (!plan.sid && RX.filled(plan) && !confirm('目前這份菜單還沒存檔，開啟別份會把它蓋掉。要繼續嗎？')) return;
      RX.open(id);
      if (act === 'copy') { RX.keep(true); fill(); toast('已複製一份，請改「給誰」'); $('e-to').focus(); $('e-to').select(); }
      else { fill(); toast('已開啟「' + RX.label(plan) + '」'); }
    });
    $('e-items').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var x = +b.closest('li').getAttribute('data-x'), act = b.getAttribute('data-act');
      if (act === 'del') plan.i.splice(x, 1);
      else {
        var y = act === 'up' ? x - 1 : x + 1;
        if (y < 0 || y >= plan.i.length) return;
        var tmp = plan.i[x]; plan.i[x] = plan.i[y]; plan.i[y] = tmp;
      }
      RX.save(plan); renderItems();
      var again = $('e-items').querySelector('li[data-x="' + (act === 'del' ? Math.min(x, plan.i.length - 1) : (act === 'up' ? x - 1 : x + 1)) + '"] [data-act="' + act + '"]');
      if (again) again.focus();
    });
    $('e-items').addEventListener('input', function (e) {
      var f = e.target.getAttribute('data-f');
      if (!f) return;
      plan.i[+e.target.closest('li').getAttribute('data-x')][f] = e.target.value;
      RX.save(plan); share();
    });
    $('e-clear').addEventListener('click', clearAll);
    $('e-copy').addEventListener('click', function () {
      var url = $('e-url').value, ok = function () { toast('連結已複製，貼到 LINE 就能傳'); };
      var fallback = function () { $('e-url').select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('複製失敗，請長按連結手動複製'); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, fallback); else fallback();
    });
    $('e-url').addEventListener('focus', function () { this.select(); });
    if (navigator.share) {
      $('e-native').hidden = false;
      $('e-native').addEventListener('click', function () {
        navigator.share({ title: plan.t || DEF_T, text: shareText(), url: $('e-url').value }).catch(function () { /* 使用者取消 */ });
      });
    }
  }
  function clearAll() {
    if (!RX.askFresh()) return;
    fill(); toast('已換成一份空白的新菜單');
  }
  // 把目前的草稿（可能剛換成另一份存檔）重新畫到畫面上
  function fill() {
    plan = RX.load();
    plan.i = plan.i.filter(known);
    ['t', 'to', 'by', 'f', 'n'].forEach(function (k) { $('e-' + k).value = plan[k] || ''; });
    renderItems();
    renderLib();
  }
  function renderLib() {
    var list = RX.lib(), cur = plan.sid, on = RX.filled(plan);
    $('e-now').textContent = cur
      ? '正在編輯：「' + RX.label(plan) + '」。這份已存檔，之後的修改會自動存。'
      : (on ? '這份菜單還沒存檔。按「儲存這份菜單」，下次就能直接開來改，不用重排。' : '目前是一份空白的新菜單。排好後可以存起來，下次直接開來改。');
    $('e-save').hidden = !!cur; $('e-save').disabled = !on;
    $('e-saveas').hidden = !cur;
    $('e-new').hidden = !on && !cur;
    $('e-saved').innerHTML = list.map(function (e) {
      var d = new Date(e.at), n = (e.p.i || []).length, me = e.id === cur;
      return '<li data-id="' + esc(e.id) + '"' + (me ? ' class="cur"' : '') + '>' +
        '<div class="p-sname"><b>' + esc(RX.label(e.p)) + '</b>' + (me ? '<em>編輯中</em>' : '') +
          '<small>' + esc((e.p.to || '').trim() && (e.p.t || '').trim() ? e.p.t.trim() + '　·　' : '') + '共 ' + n + ' 項　·　' + (d.getMonth() + 1) + '/' + d.getDate() + ' 更新</small></div>' +
        '<div class="p-sctl">' + (me ? '' : '<button type="button" class="btn" data-lib="open">開啟</button>') +
          '<button type="button" class="btn" data-lib="copy">複製一份</button>' +
          '<button type="button" class="btn danger" data-lib="del">刪除</button></div></li>';
    }).join('');
    $('e-saved').hidden = list.length === 0;
  }
  function renderItems() {
    var n = plan.i.length;
    $('e-items').innerHTML = plan.i.map(function (it, x) {
      var m = known(it), isM = it.k === 'm';
      return '<li data-x="' + x + '">' +
        '<img class="p-thumb" alt="" loading="lazy" src="' + (isM ? mimg(m.id, 1) : vimg(m)) + '">' +
        '<div class="p-main"><h3><i>' + (x + 1) + '</i>' + esc(isM ? m.zh : (m.clean || m.title)) + '<small>' + (isM ? '動作　·　' + esc(m.pose) + '・' + esc(m.level) : '影片　·　' + esc(m.channel)) + '</small></h3>' +
          '<label>做多少<input type="text" data-f="d" maxlength="60" value="' + esc(it.d) + '" placeholder="' + esc(isM ? m.dose : '例：跟著做一遍，每週 3 次') + '"></label>' +
          '<label>給對方的提醒<input type="text" data-f="n" maxlength="120" value="' + esc(it.n) + '" placeholder="可不填，例：右膝不舒服時只蹲一半"></label></div>' +
        '<div class="p-ctl"><button type="button" class="btn" data-act="up" aria-label="往上移"' + (x === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" class="btn" data-act="down" aria-label="往下移"' + (x === n - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button type="button" class="btn danger" data-act="del" aria-label="移除">移除</button></div></li>';
    }).join('');
    $('e-count').textContent = n ? '共 ' + n + ' 項' : '';
    $('e-empty').hidden = n > 0;
    $('e-clear').hidden = n === 0;
    share();
    renderLib();
  }
  function shareText() {
    return (plan.to ? '給 ' + plan.to + ' 的' : '') + (plan.t || DEF_T) + '（共 ' + plan.i.length + ' 項，點開就能看動圖和做法）';
  }
  function share() {
    var n = plan.i.length;
    $('e-share').hidden = n === 0; $('e-share-off').hidden = n > 0;
    if (!n) return;
    var obj = { v: 1, d: today(), i: plan.i.map(function (it) { var a = [it.k, it.id]; if (it.d || it.n) a.push(it.d || ''); if (it.n) a.push(it.n); return a; }) };
    ['t', 'to', 'by', 'f', 'n'].forEach(function (k) { if (plan[k] && plan[k].trim()) obj[k] = plan[k].trim(); });
    var url = location.href.split('#')[0].split('?')[0] + '#p=' + RX.encode(obj);
    $('e-url').value = url;
    $('e-preview').href = url;
    $('e-line').href = 'https://line.me/R/share?text=' + encodeURIComponent(shareText() + '\n' + url);
  }

  // ═══ 進入點 ═══
  function route() {
    var m = /[#&]p=([^&]+)/.exec(location.hash);
    if (!m) { showEdit(); return; }
    var p = null;
    try { p = RX.decode(m[1]); } catch (e) { p = null; }
    if (!p || !Array.isArray(p.i)) { $('bad').hidden = false; return; }
    showView(p);
  }
  route();
  addEventListener('hashchange', function () { location.reload(); });
})();
