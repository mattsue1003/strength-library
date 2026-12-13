(function () {
  'use strict';
  var MOVES = window.STRENGTH_MOVES || [];
  var MUS = window.STRENGTH_MUSCLES || {};
  var BODY = window.STRENGTH_BODY || {};
  var FAV_KEY = 'strength-library-move-fav';
  var $ = function (id) { return document.getElementById(id); };

  var FACETS = [
    { key: 'parts', el: 'f-parts', order: ['全身', '大腿', '臀部', '小腿腳踝', '核心', '背部', '胸肩', '手臂握力'], get: function (m) { return m.parts; } },
    { key: 'pose', el: 'f-pose', order: ['坐椅子', '站姿', '地板'], get: function (m) { return [m.pose]; } },
    { key: 'level', el: 'f-level', order: ['入門', '中等', '進階'], get: function (m) { return [m.level]; } },
    { key: 'gear', el: 'f-gear', order: ['徒手', '椅子', '牆面', '彈力帶', '水瓶', '毛巾', '台階'], get: function (m) { return [m.gear]; } },
    { key: 'muscle', el: 'f-muscle', order: Object.keys(MUS).map(function (k) { return MUS[k]; }), get: function (m) { return m.pri.map(function (k) { return MUS[k]; }); } }
  ];
  var state = { q: '', favOnly: false, parts: {}, pose: {}, level: {}, gear: {}, muscle: {} };
  var favs = loadFavs();
  var shown = [], current = -1, lastFocus = null, frame = 'gif';
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  function loadFavs() { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || {}; } catch (e) { return {}; } }
  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) { /* 無痕模式：收藏只留在這次瀏覽 */ } }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function img(m, k) { return 'img/' + encodeURIComponent(m.id) + (k === 'gif' ? '.gif' : '-' + k + '.jpg') + (m.rev ? '?r=' + m.rev : '')   /* rev：圖重畫過就在 moves.json 加一號，讓瀏覽器重新抓 */; }
  function names(keys) { return keys.map(function (k) { return MUS[k]; }); }

  MOVES.forEach(function (m) {
    m.hay = [m.zh, m.en, m.pose, m.gear, m.level, m.tip, m.avoid, m.also || '', m.easier, m.harder]
      .concat(m.parts, m.steps, names(m.pri), names(m.sec)).join(' ').toLowerCase();
  });

  function selected(key) { return Object.keys(state[key]).filter(function (k) { return state[key][k]; }); }
  function matches(m, skipKey) {
    if (state.favOnly && !favs[m.id]) return false;
    if (state.q) {
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (m.hay.indexOf(words[i]) < 0) return false;
    }
    for (var f = 0; f < FACETS.length; f++) {
      var F = FACETS[f];
      if (F.key === skipKey) continue;
      var sel = selected(F.key);
      if (!sel.length) continue;
      var vals = F.get(m), hit = false;
      for (var j = 0; j < sel.length; j++) if (vals.indexOf(sel[j]) >= 0) { hit = true; break; }
      if (!hit) return false;
    }
    return true;
  }

  function renderChips() {
    FACETS.forEach(function (F) {
      var pool = MOVES.filter(function (m) { return matches(m, F.key); });
      $(F.el).innerHTML = F.order.map(function (name) {
        var n = pool.filter(function (m) { return F.get(m).indexOf(name) >= 0; }).length;
        var on = !!state[F.key][name];
        if (!n && !on) return '';
        return '<button type="button" class="chip" data-facet="' + F.key + '" data-val="' + esc(name) +
          '" aria-pressed="' + on + '">' + esc(name) + '<small>' + n + '</small></button>';
      }).join('');
    });
  }

  function cardHtml(m, i) {
    var fav = !!favs[m.id];
    return '<article class="card">' +
      '<button type="button" class="star" data-fav="' + esc(m.id) + '" aria-pressed="' + fav + '" aria-label="' +
        (fav ? '從我的最愛移除' : '加入我的最愛') + '">' + (fav ? '★' : '☆') + '</button>' +
      '<button type="button" class="addrx" data-rx="m:' + esc(m.id) + '" aria-pressed="false" aria-label="加入運動菜單">＋</button>' +
      '<button type="button" class="cardbtn" data-open="' + i + '" data-mid="' + esc(m.id) + '">' +
        '<div class="thumb"><img loading="lazy" alt="" src="' + img(m, 2) + '" data-still="' + img(m, 2) + '" data-gif="' + img(m, 'gif') + '">' +
        '<span class="badge" data-p="' + esc(m.parts[0]) + '">' + esc(m.parts[0]) + '</span><span class="badge gif">GIF</span></div>' +
        '<div class="cbody"><h3 class="ctitle">' + esc(m.zh) + '</h3>' +
        '<div class="cmus">' + esc(names(m.pri).join('、')) + '</div>' +
        '<div class="cdose">' + esc(m.dose) + '</div>' +
        '<div class="ctags"><span class="tag k">' + esc(m.pose) + '</span><span class="tag lv" data-lv="' + esc(m.level) + '">' + esc(m.level) + '</span>' +
          (m.gear !== '徒手' && m.gear !== '椅子' ? '<span class="tag">' + esc(m.gear) + '</span>' : '') +
        '</div></div>' +
      '</button></article>';
  }

  function render() {
    shown = MOVES.filter(function (m) { return matches(m); });
    renderChips();
    // 沒選部位時依部位分區；選了部位或在搜尋時直接排成一區
    var html = '';
    if (!selected('parts').length && !state.q) {
      var idx = 0, ordered = [];
      FACETS[0].order.forEach(function (p) {
        var g = shown.filter(function (m) { return m.parts[0] === p; });
        if (!g.length) return;
        html += '<h2 class="sec" data-p="' + esc(p) + '">' + esc(p) + '<small>' + g.length + '</small></h2><div class="grid moves">' +
          g.map(function (m) { return cardHtml(m, idx++); }).join('') + '</div>';
        ordered = ordered.concat(g);
      });
      shown = ordered;
    } else if (shown.length) {
      html = '<div class="grid moves" style="margin-top:14px">' + shown.map(cardHtml).join('') + '</div>';
    }
    $('grid').innerHTML = html;
    $('empty').hidden = shown.length > 0;
    $('empty').textContent = state.favOnly && !Object.keys(favs).length
      ? '我的最愛還是空的。點動作右上角的 ☆ 就能收藏到我的最愛；要傳給個案的請點 ＋ 加入運動菜單。'
      : '找不到符合的動作，換個關鍵字或清除篩選試試。';
    var filtered = state.q || state.favOnly || FACETS.some(function (F) { return selected(F.key).length; });
    $('count').textContent = filtered ? '符合 ' + shown.length + ' 個（共 ' + MOVES.length + ' 個）' : '全部 ' + MOVES.length + ' 個，依主要部位排列';
    $('clear').hidden = !filtered;
    var nFav = Object.keys(favs).length;
    $('favCount').textContent = nFav ? '(' + nFav + ')' : '';
    $('copyFav').hidden = !nFav;
    $('favOnly').setAttribute('aria-pressed', state.favOnly);
  }

  function toggleFav(id) { if (favs[id]) delete favs[id]; else favs[id] = 1; saveFavs(); }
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
  function textOf(m) {
    return m.zh + '（' + m.pose + '・' + m.level + (m.gear !== '徒手' ? '・' + m.gear : '') + '）\n' +
      '練到：' + names(m.pri).join('、') + (m.sec.length ? '；輔助：' + names(m.sec).join('、') : '') + '\n' +
      m.steps.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n') +
      '\n做多少：' + m.dose + '（每週 2–3 天）\n太難：' + m.easier + '\n太簡單：' + m.harder + '\n提醒：' + m.tip + '\n注意：' + m.avoid;
  }

  // ── 肌肉圖：同一張人體圖，依動作的主要／輔助肌群上色
  var NOT_MUSCLE = { head: 1, hair: 1, neck: 1, hands: 1, feet: 1, knees: 1, ankles: 1 };
  function bodySvg(side, m) {
    var B = BODY[side];
    if (!B) return '';
    var h = '<svg viewBox="' + B.vb + '" role="img" aria-label="' + (side === 'front' ? '正面' : '背面') + '肌肉圖"><path class="b-out" d="' + B.outline + '"/>';
    Object.keys(B.parts).forEach(function (slug) {
      var cls = NOT_MUSCLE[slug] ? 'b-x' : 'b-p' + (m.pri.indexOf(slug) >= 0 ? ' pri' : m.sec.indexOf(slug) >= 0 ? ' sec' : '');
      h += '<g class="' + cls + '" data-m="' + slug + '">' + B.parts[slug].map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</g>';
    });
    return h + '</svg>';
  }

  function setFrame(k) {
    var m = shown[current];
    if (!m) return;
    frame = k;
    $('m-anim').src = img(m, k);
    $('m-anim').alt = m.zh + (k === 'gif' ? '：起始到終點的連續動作' : k === 0 ? '：起始姿勢' : '：終點姿勢');
    $('m-cap').textContent = k === 'gif' ? '起始 ⇄ 終點' : k === 0 ? '起始' : '終點';
    [].forEach.call(document.querySelectorAll('.frames button'), function (b) { b.setAttribute('aria-pressed', b.dataset.frame === String(k)); });
  }

  function openAt(i) {
    var m = shown[i];
    if (!m) return;
    if ($('modal').hidden) lastFocus = document.activeElement;
    current = i;
    setFrame(calm ? 1 : 'gif');
    $('m-front').innerHTML = bodySvg('front', m);
    $('m-back').innerHTML = bodySvg('back', m);
    $('m-title').textContent = m.zh;
    $('m-en').textContent = m.en;
    $('m-steps').innerHTML = m.steps.map(function (s) { return '<li><span>' + esc(s) + '</span></li>'; }).join('');
    $('m-dose').innerHTML = esc(m.dose) + '<small>每週 2–3 天，同一部位隔一天再練；做到最後兩三下覺得吃力、但姿勢還穩。</small>';
    $('m-pri').innerHTML = names(m.pri).map(function (n) { return '<span class="mus">' + esc(n) + '</span>'; }).join('');
    $('m-sec').innerHTML = names(m.sec).map(function (n) { return '<span class="mus s">' + esc(n) + '</span>'; }).join('') +
      (m.also ? '<span class="mus o">' + esc(m.also) + '</span>' : '') || '—';
    $('m-easier').textContent = m.easier;
    $('m-harder').textContent = m.harder;
    $('m-tip').textContent = m.tip;
    $('m-avoid').textContent = m.avoid;
    $('m-tags').innerHTML = '<span class="tag k">' + esc(m.pose) + '</span><span class="tag lv" data-lv="' + esc(m.level) + '">' + esc(m.level) + '</span>' +
      m.parts.concat([m.gear]).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    $('m-video').href = 'videos.html?part=' + encodeURIComponent(m.parts[0]);
    $('m-video').textContent = '看「' + m.parts[0] + '」的影片';
    $('m-pos').textContent = (i + 1) + ' / ' + shown.length;
    $('m-prev').disabled = i === 0;
    $('m-next').disabled = i === shown.length - 1;
    syncModalFav();
    $('m-rx').setAttribute('data-rx', 'm:' + m.id); if (window.RX) RX.sync();
    $('modal').hidden = false;
    $('modal').scrollTop = 0;
    document.body.style.overflow = 'hidden';
    if (location.hash !== '#m=' + m.id) history.replaceState(null, '', '#m=' + m.id);
    $('m-close').focus();
  }
  function syncModalFav() {
    var m = shown[current];
    if (!m) return;
    $('m-fav').textContent = favs[m.id] ? '★ 已在我的最愛' : '☆ 加入我的最愛';
    $('m-fav').setAttribute('aria-pressed', !!favs[m.id]);
  }
  function closeModal() {
    if ($('modal').hidden) return;
    var id = shown[current] && shown[current].id;
    $('modal').hidden = true;
    $('m-anim').removeAttribute('src');
    document.body.style.overflow = '';
    history.replaceState(null, '', location.pathname + location.search);
    current = -1;
    render();
    var back = id && document.querySelector('[data-open][data-mid="' + id + '"]');
    if (back) back.focus(); else if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  $('q').addEventListener('input', function (e) { state.q = e.target.value.trim(); render(); });
  $('favOnly').addEventListener('click', function () { state.favOnly = !state.favOnly; render(); });
  $('clear').addEventListener('click', function () {
    state.q = ''; state.favOnly = false;
    FACETS.forEach(function (F) { state[F.key] = {}; });
    $('q').value = ''; render();
  });
  $('copyFav').addEventListener('click', function () {
    var list = MOVES.filter(function (m) { return favs[m.id]; });
    copy('居家肌力訓練動作清單（' + list.length + ' 個）\n\n' + list.map(textOf).join('\n\n'), '已複製 ' + list.length + ' 個動作的說明');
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
  // 滑鼠移到卡片上（或鍵盤聚焦）時，縮圖換成動圖
  function play(e, on) {
    var c = e.target.closest && e.target.closest('.cardbtn');
    var im = c && c.querySelector('img[data-gif]');
    if (!im || calm) return;
    im.src = on ? im.dataset.gif : im.dataset.still;
    im.classList.toggle('playing', on);
  }
  if (matchMedia('(hover:hover)').matches) {
    $('grid').addEventListener('mouseover', function (e) { play(e, true); });
    $('grid').addEventListener('mouseout', function (e) {
      var c = e.target.closest('.cardbtn');
      if (c && !c.contains(e.relatedTarget)) play(e, false);
    });
  }
  document.querySelector('.frames').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) setFrame(b.dataset.frame === 'gif' ? 'gif' : +b.dataset.frame);
  });
  $('m-close').addEventListener('click', closeModal);
  $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
  $('m-prev').addEventListener('click', function () { openAt(current - 1); });
  $('m-next').addEventListener('click', function () { openAt(current + 1); });
  $('m-fav').addEventListener('click', function () { toggleFav(shown[current].id); syncModalFav(); });
  $('m-copy').addEventListener('click', function () { copy(textOf(shown[current]), '已複製動作說明'); });
  document.addEventListener('keydown', function (e) {
    if ($('modal').hidden) return;
    if (e.key === 'Escape') closeModal();
    else if (e.key === 'ArrowLeft' && current > 0) openAt(current - 1);
    else if (e.key === 'ArrowRight' && current < shown.length - 1) openAt(current + 1);
  });

  $('total').textContent = MOVES.length;
  $('s-chair').textContent = MOVES.filter(function (m) { return m.pose === '坐椅子'; }).length;
  $('s-easy').textContent = MOVES.filter(function (m) { return m.level === '入門'; }).length;
  $('s-mus').textContent = Object.keys(MUS).length;
  [].forEach.call(document.querySelectorAll('.n-moves'), function (el) { el.textContent = MOVES.length; });
  render();

  // 分享連結 #m=動作ID 直接開啟
  var h = /^#m=(.+)$/.exec(location.hash);
  if (h) {
    var want = decodeURIComponent(h[1]);
    for (var i = 0; i < shown.length; i++) if (shown[i].id === want) { openAt(i); break; }
  }
})();
