(function () {
  'use strict';
  var VIDEOS = window.STRENGTH_VIDEOS || [];
  var FAV_KEY = 'strength-library-fav';
  var $ = function (id) { return document.getElementById(id); };

  var LANG_NAME = { zh: '中文', en: '英文', ja: '日文', ko: '韓文', es: '西班牙文' };
  var LEN = { s: '短影音', m: '長影片・10 分鐘內', l: '長影片・10 分鐘以上' };
  function lenOf(v) { return v.short ? LEN.s : (v.seconds && v.seconds >= 600 ? LEN.l : LEN.m); }
  function langOf(v) { return LANG_NAME[v.lang || 'zh'] || '其他語言'; }

  var FACETS = [
    { key: 'parts', el: 'f-parts', order: ['全身', '大腿', '臀部', '小腿腳踝', '核心', '背部', '胸肩', '手臂握力'], get: function (v) { return v.parts; } },
    { key: 'pose', el: 'f-pose', order: ['坐椅子', '站姿', '地板', '綜合'], get: function (v) { return [v.pose]; } },
    { key: 'level', el: 'f-level', order: ['入門', '中等', '進階'], get: function (v) { return [v.level]; } },
    { key: 'aud', el: 'f-aud', order: ['銀髮', '中高齡', '初學者', '衰弱或久坐', '團體帶領'], get: function (v) { return v.aud; } },
    { key: 'gear', el: 'f-gear', order: ['徒手', '椅子', '牆面', '彈力帶', '水瓶或啞鈴', '毛巾'], get: function (v) { return v.gear; } },
    { key: 'len', el: 'f-len', order: [LEN.s, LEN.m, LEN.l], get: function (v) { return [lenOf(v)]; } },
    { key: 'lang', el: 'f-lang', order: ['中文', '英文', '日文', '韓文', '西班牙文', '其他語言'], get: function (v) { return [langOf(v)]; } }
  ];

  var state = { q: '', favOnly: false, sort: 'views', parts: {}, pose: {}, level: {}, aud: {}, gear: {}, len: {}, lang: {} };
  var favs = loadFavs();
  var shown = [];      // 目前篩選後、畫面上的順序（長影片在前、短影音在後）
  var current = -1;    // 播放視窗正在播的 shown 索引
  var lastFocus = null;

  function loadFavs() {
    try { return JSON.parse(localStorage.getItem(FAV_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) { /* 無痕模式等：收藏只留在這次瀏覽 */ }
  }

  // 卡片上的標題：結尾一串 hashtag 整個拿掉；句子中間的 hashtag 只去掉 # 保留字
  function cleanTitle(v) {
    var t = v.title.replace(/(\s*#[^\s#]+)+\s*$/, '').replace(/\s*#\s*/g, ' ').replace(/\s+/g, ' ')
      .replace(/(\s@\S+)+\s*$/, '').replace(/[\s｜|\-–—【（(]+$/, '').trim();
    return t.length >= 4 ? t : v.note.replace(/。$/, '');
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ytUrl(v) { return v.short ? 'https://www.youtube.com/shorts/' + v.id : 'https://www.youtube.com/watch?v=' + v.id; }
  function fmtCount(n) {
    if (n == null) return '';
    if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + ' 億';
    if (n >= 1e4) return (n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + ' 萬';
    return String(n);
  }
  function fmtDur(s) {
    if (!s) return '';
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }
  function statHtml(v) {
    var a = [];
    if (v.views != null) a.push('觀看 ' + fmtCount(v.views));
    if (v.likes != null) a.push('讚 ' + fmtCount(v.likes));
    return a.map(function (x) { return '<span>' + x + '</span>'; }).join('');
  }

  VIDEOS.forEach(function (v) {
    if (v.short == null) v.short = true;
    v.clean = cleanTitle(v);
    v.hay = [v.title, v.channel, v.note, v.pose, v.level, lenOf(v), langOf(v)].concat(v.parts, v.aud, v.gear, v.tags).join(' ').toLowerCase();
  });

  function selected(key) { return Object.keys(state[key]).filter(function (k) { return state[key][k]; }); }

  function matches(v, skipKey) {
    if (state.favOnly && !favs[v.id]) return false;
    if (state.q) {
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (v.hay.indexOf(words[i]) < 0) return false;
    }
    for (var f = 0; f < FACETS.length; f++) {
      var F = FACETS[f];
      if (F.key === skipKey) continue;
      var sel = selected(F.key);
      if (!sel.length) continue;
      var vals = F.get(v), hit = false;
      for (var j = 0; j < sel.length; j++) if (vals.indexOf(sel[j]) >= 0) { hit = true; break; }
      if (!hit) return false;
    }
    return true;
  }

  var SORTS = {
    views: function (a, b) { return (b.views == null ? -1 : b.views) - (a.views == null ? -1 : a.views); },
    likes: function (a, b) { return (b.likes == null ? -1 : b.likes) - (a.likes == null ? -1 : a.likes); },
    short: function (a, b) { return (a.seconds || 1e9) - (b.seconds || 1e9); }
  };

  function renderChips() {
    FACETS.forEach(function (F) {
      // 數字＝在其他條件不變下，點這個選項會看到幾支
      var pool = VIDEOS.filter(function (v) { return matches(v, F.key); });
      $(F.el).innerHTML = F.order.map(function (name) {
        var n = pool.filter(function (v) { return F.get(v).indexOf(name) >= 0; }).length;
        var on = !!state[F.key][name];
        if (!n && !on) return '';
        return '<button type="button" class="chip" data-facet="' + F.key + '" data-val="' + esc(name) +
          '" aria-pressed="' + on + '">' + esc(name) + '<small>' + n + '</small></button>';
      }).join('');
    });
  }

  function cardHtml(v, i) {
    var fav = !!favs[v.id];
    var img = v.short && v.vthumb !== false ? 'oar2' : (v.short ? 'hqdefault' : 'mqdefault');
    return '<article class="card">' +
      '<button type="button" class="star" data-fav="' + v.id + '" aria-pressed="' + fav + '" aria-label="' +
        (fav ? '從我的最愛移除' : '加入我的最愛') + '">' + (fav ? '★' : '☆') + '</button>' +
      '<button type="button" class="addrx" data-rx="v:' + v.id + '" aria-pressed="false" aria-label="加入運動選單">＋</button>' +
      '<button type="button" class="cardbtn" data-open="' + i + '" data-vid="' + v.id + '">' +
        '<div class="thumb"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + v.id + '/' + img + '.jpg" data-id="' + v.id + '">' +
        '<span class="badge" data-p="' + esc(v.parts[0]) + '">' + esc(v.parts[0]) + '</span>' +
        (v.seconds ? '<span class="dur">' + fmtDur(v.seconds) + '</span>' : '') + '</div>' +
        '<div class="cbody"><h3 class="ctitle">' + esc(v.clean) + '</h3>' +
        '<div class="cmeta">' + esc(v.channel) + '</div>' +
        '<div class="cstat">' + statHtml(v) + '</div>' +
        '<div class="ctags"><span class="tag k">' + esc(v.pose) + '</span><span class="tag lv" data-lv="' + esc(v.level) + '">' + esc(v.level) + '</span>' +
          (v.lang && v.lang !== 'zh' ? '<span class="tag">' + esc(langOf(v)) + '</span>' : '') +
          v.tags.slice(0, 1).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') +
        '</div></div>' +
      '</button></article>';
  }

  function render() {
    var list = VIDEOS.filter(function (v) { return matches(v); }).sort(SORTS[state.sort]);
    var longs = list.filter(function (v) { return !v.short; }), shorts = list.filter(function (v) { return v.short; });
    shown = longs.concat(shorts);
    renderChips();
    var html = '';
    if (longs.length) {
      html += '<h2 class="sec">長影片<small>' + longs.length + '</small></h2><div class="grid long">' +
        longs.map(function (v, i) { return cardHtml(v, i); }).join('') + '</div>';
    }
    if (shorts.length) {
      html += '<h2 class="sec">短影音<small>' + shorts.length + '</small></h2><div class="grid short">' +
        shorts.map(function (v, i) { return cardHtml(v, longs.length + i); }).join('') + '</div>';
    }
    $('grid').innerHTML = html;
    $('empty').hidden = shown.length > 0;
    $('empty').textContent = state.favOnly && !Object.keys(favs).length
      ? '我的最愛還是空的。點影片右上角的 ☆ 就能收藏到我的最愛；要傳給個案的請點 ＋ 加入運動選單。'
      : '找不到符合的影片，換個關鍵字或清除篩選試試。';
    var filtered = state.q || state.favOnly || FACETS.some(function (F) { return selected(F.key).length; });
    $('count').textContent = filtered ? '符合 ' + shown.length + ' 支（共 ' + VIDEOS.length + ' 支）' : '全部 ' + VIDEOS.length + ' 支';
    $('clear').hidden = !filtered;
    var nFav = Object.keys(favs).length;
    $('favCount').textContent = nFav ? '(' + nFav + ')' : '';
    $('copyFav').hidden = !nFav;
    $('favOnly').setAttribute('aria-pressed', state.favOnly);
  }

  // 縮圖不存在時退回一般縮圖
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (img.tagName === 'IMG' && img.dataset.id && !img.dataset.fb) {
      img.dataset.fb = '1';
      img.src = 'https://i.ytimg.com/vi/' + img.dataset.id + '/hqdefault.jpg';
    }
  }, true);

  function toggleFav(id) {
    if (favs[id]) delete favs[id]; else favs[id] = 1;
    saveFavs();
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function copy(text, ok) {
    var done = function () { toast(ok); };
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('複製失敗，請手動複製'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  // ── 播放視窗
  function openAt(i) {
    var v = shown[i];
    if (!v) return;
    if ($('modal').hidden) lastFocus = document.activeElement;
    current = i;
    $('m-box').className = 'modal-box ' + (v.short ? 'short' : 'long');
    $('m-frame').innerHTML = '<iframe title="' + esc(v.clean) + '" src="https://www.youtube.com/embed/' + v.id +
      '?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; compute-pressure" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    $('m-title').textContent = v.clean;
    $('m-note').textContent = v.note;
    $('m-channel').textContent = v.channel;
    $('m-channel').href = v.channelUrl;
    $('m-stats').innerHTML = (v.seconds ? '<span>片長 ' + fmtDur(v.seconds) + '</span>　' : '') + statHtml(v).replace(/<\/span><span>/g, '</span>　<span>');
    $('m-yt').href = ytUrl(v);
    $('m-tags').innerHTML = '<span class="tag k">' + esc(v.pose) + '</span><span class="tag lv" data-lv="' + esc(v.level) + '">' + esc(v.level) + '</span>' +
      v.parts.concat(v.aud, v.gear, v.lang && v.lang !== 'zh' ? [langOf(v)] : [], v.tags).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    $('m-pos').textContent = (i + 1) + ' / ' + shown.length;
    $('m-prev').disabled = i === 0;
    $('m-next').disabled = i === shown.length - 1;
    syncModalFav();
    $('m-rx').setAttribute('data-rx', 'v:' + v.id); if (window.RX) RX.sync();
    $('modal').hidden = false;
    $('modal').scrollTop = 0;
    document.body.style.overflow = 'hidden';
    if (location.hash !== '#v=' + v.id) history.replaceState(null, '', '#v=' + v.id);
    $('m-close').focus();
  }
  function syncModalFav() {
    var v = shown[current];
    if (!v) return;
    $('m-fav').textContent = favs[v.id] ? '★ 已在我的最愛' : '☆ 加入我的最愛';
    $('m-fav').setAttribute('aria-pressed', !!favs[v.id]);
  }
  function closeModal() {
    if ($('modal').hidden) return;
    var id = shown[current] && shown[current].id;
    $('modal').hidden = true;
    $('m-frame').innerHTML = '';
    document.body.style.overflow = '';
    history.replaceState(null, '', location.pathname + location.search);
    current = -1;
    render(); // 收藏狀態可能在播放視窗裡改過
    var back = id && document.querySelector('[data-open][data-vid="' + id + '"]');
    if (back) back.focus(); else if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  // ── 事件
  $('q').addEventListener('input', function (e) { state.q = e.target.value.trim(); render(); });
  $('favOnly').addEventListener('click', function () { state.favOnly = !state.favOnly; render(); });
  $('sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
  $('clear').addEventListener('click', function () {
    state.q = ''; state.favOnly = false;
    FACETS.forEach(function (F) { state[F.key] = {}; });
    $('q').value = ''; render();
  });
  $('copyFav').addEventListener('click', function () {
    var list = VIDEOS.filter(function (v) { return favs[v.id]; });
    var text = '居家肌力訓練影片清單（' + list.length + ' 支）\n\n' + list.map(function (v, i) {
      return (i + 1) + '. ' + v.clean + '｜' + v.channel + '\n' + ytUrl(v);
    }).join('\n\n');
    copy(text, '已複製 ' + list.length + ' 支我的最愛清單');
  });
  document.querySelector('.filters').addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    var f = b.dataset.facet, val = b.dataset.val;
    state[f][val] = !state[f][val];
    render();
    var again = document.querySelector('.chip[data-facet="' + f + '"][data-val="' + val + '"]');
    if (again && e.isTrusted) again.focus();
  });
  $('grid').addEventListener('click', function (e) {
    var s = e.target.closest('[data-fav]');
    if (s) {
      toggleFav(s.dataset.fav);
      if (state.favOnly) { render(); return; }
      var on = !!favs[s.dataset.fav];
      s.setAttribute('aria-pressed', on);
      s.setAttribute('aria-label', on ? '從我的最愛移除' : '加入我的最愛');
      s.textContent = on ? '★' : '☆';
      var n = Object.keys(favs).length;
      $('favCount').textContent = n ? '(' + n + ')' : '';
      $('copyFav').hidden = !n;
      return;
    }
    var o = e.target.closest('[data-open]');
    if (o) openAt(+o.dataset.open);
  });
  $('m-close').addEventListener('click', closeModal);
  $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
  $('m-prev').addEventListener('click', function () { openAt(current - 1); });
  $('m-next').addEventListener('click', function () { openAt(current + 1); });
  $('m-fav').addEventListener('click', function () { toggleFav(shown[current].id); syncModalFav(); });
  $('m-copy').addEventListener('click', function () { copy(ytUrl(shown[current]), '已複製影片連結'); });
  document.addEventListener('keydown', function (e) {
    if ($('modal').hidden) return;
    if (e.key === 'Escape') closeModal();
    else if (e.key === 'ArrowLeft' && current > 0) openAt(current - 1);
    else if (e.key === 'ArrowRight' && current < shown.length - 1) openAt(current + 1);
  });

  var langs = {};
  VIDEOS.forEach(function (v) { langs[v.lang || 'zh'] = 1; });
  $('total').textContent = VIDEOS.length;
  $('s-long').textContent = VIDEOS.filter(function (v) { return !v.short; }).length;
  $('s-short').textContent = VIDEOS.filter(function (v) { return v.short; }).length;
  $('s-lang').textContent = Object.keys(langs).length;
  $('updated').textContent = window.STRENGTH_UPDATED || '';
  var pre = new URLSearchParams(location.search).get('part');
  if (pre && FACETS[0].order.indexOf(pre) >= 0) state.parts[pre] = true;
  render();

  // 分享連結 #v=影片ID 直接開啟
  var m = /^#v=([\w-]{11})$/.exec(location.hash);
  if (m) {
    for (var i = 0; i < shown.length; i++) if (shown[i].id === m[1]) { openAt(i); break; }
  }
})();
