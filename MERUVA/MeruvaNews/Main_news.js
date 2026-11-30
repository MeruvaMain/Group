/* ════════════════════════════════════════════════════════════════
   MERUVA NEWS · Main_news.js
   Đọc bài từ kho tĩnh #posts (build.js sinh) → vẽ:
     1) bài mới nhất (khối lớn đầu danh sách)
     2) thanh lọc theo nhánh
     3) danh sách nhóm theo ngày
     4) hộp đọc bài + thanh tiến độ đọc + chia sẻ + deep-link #id

   Khung trang (đầu trang, menu di động, thanh cuộn, hiện dần) do
   ../meruva.js lo — file này chỉ lo phần riêng của trang Báo.

   MÀU NHÁNH: chỉ khai MỘT nơi — class .ac-<accent> trong meruva.css.
   File này không giữ mã màu nào, chỉ gắn class. (Trước đây màu khai
   ở cả CSS lẫn JS và đã lệch nhau.)
   ════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var store = document.getElementById('posts');
  var list = document.getElementById('jrTimeline');
  var feat = document.getElementById('nwFeat');
  var bar = document.getElementById('nwBar');
  if (!store || !list) return;

  var UI = {};
  try { UI = JSON.parse(document.getElementById('news-ui').textContent) || {}; } catch (e) {}
  var LANG = document.documentElement.lang || 'vi';
  function t(k, d) { return UI[k] || d; }

  /* accent trong file .post → nhóm nhánh để lọc */
  var GROUP = {
    coffee: 'kitchen', bakery: 'kitchen', kitchen: 'kitchen',
    '3d': 'design', design: 'design',
    stay: 'stay', card: 'card',
    service: 'consult', consult: 'consult', news: 'consult', promo: 'consult'
  };
  var ORDER = ['kitchen', 'design', 'stay', 'card', 'consult'];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function acc(a) { return /^[\w-]+$/.test(a) ? a : 'news'; }

  function readMin(html) {
    var txt = String(html).replace(/<[^>]+>/g, ' ');
    var n = LANG === 'ja' ? txt.replace(/\s+/g, '').length / 500
                          : txt.split(/\s+/).filter(Boolean).length / 200;
    return Math.max(1, Math.round(n));
  }

  var POSTS = [].map.call(store.querySelectorAll('.post'), function (el) {
    var d = el.dataset, body = el.querySelector('.post-body');
    var p = {
      id: el.id, accent: acc(d.accent || 'news'),
      brand: d.brand || 'MERUVA', brandSub: d.brandsub || '',
      date: d.date || '', week: d.week || '', dateISO: d.dateiso || '',
      tag: d.tag || '', link: d.link || '',
      image: d.image || '', imageAlt: d.imagealt || '',
      title: (el.querySelector('.post-title') || {}).textContent || '',
      excerpt: (el.querySelector('.post-excerpt') || {}).textContent || '',
      body: body ? body.innerHTML : ''
    };
    p.group = GROUP[p.accent] || 'consult';
    p.min = readMin(p.body);
    return p;
  });

  /* ── 1 · Bài mới nhất ─────────────────────────────── */
  function renderFeat() {
    if (!feat) return;
    var a = POSTS[0];
    if (!a) { feat.hidden = true; return; }
    feat.innerHTML =
      '<button class="nw-feat-in ac-' + a.accent + (a.image ? ' has-img' : '') + '" type="button" data-id="' + esc(a.id) + '">' +
        (a.image ? '<img class="nw-feat-img" src="' + esc(a.image) + '" alt="' + esc(a.imageAlt) + '" loading="lazy">' : '') +
        '<span class="nw-feat-txt">' +
          '<span class="nw-feat-k"><span class="nw-new">' + esc(t('latest', 'Mới nhất')) + '</span>' +
            '<span class="nw-br">' + esc(a.brand) + '</span>' +
            '<time datetime="' + esc(a.dateISO) + '">' + esc(a.date) + '</time></span>' +
          '<span class="nw-feat-t">' + esc(a.title) + '</span>' +
          '<span class="nw-feat-x">' + esc(a.excerpt) + '</span>' +
          '<span class="nw-feat-go">' + esc(t('read', 'Đọc bài')) + ' · ' + a.min + ' ' + esc(t('min', 'phút đọc')) + ' <b>→</b></span>' +
        '</span>' +
      '</button>';
  }

  /* ── 2 · Thanh lọc ────────────────────────────────── */
  var cur = 'all';
  function renderBar() {
    if (!bar) return;
    var B = UI.branches || {}, cnt = {};
    POSTS.forEach(function (p) { cnt[p.group] = (cnt[p.group] || 0) + 1; });
    var html = '<button class="qb-chip on" type="button" data-f="all">' + esc(t('all', 'Tất cả')) +
      '<b>' + POSTS.length + '</b></button>';
    ORDER.forEach(function (g) {
      if (!cnt[g]) return;
      html += '<button class="qb-chip" type="button" data-f="' + g + '"><i class="nw-dot ac-' +
        ({ kitchen: 'coffee', design: '3d', stay: 'stay', card: 'card', consult: 'service' })[g] +
        '" aria-hidden="true"></i>' + esc(B[g] || g) + '<b>' + cnt[g] + '</b></button>';
    });
    bar.innerHTML = html;
    bar.setAttribute('aria-label', t('filterAria', 'Lọc bài'));
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('.qb-chip'); if (!b) return;
      cur = b.dataset.f;
      bar.querySelectorAll('.qb-chip').forEach(function (c) {
        c.classList.toggle('on', c === b);
        c.setAttribute('aria-pressed', c === b ? 'true' : 'false');
      });
      renderList();
    });
  }

  /* ── 3 · Danh sách theo ngày ──────────────────────── */
  function renderList() {
    var items = POSTS.filter(function (p, i) {
      if (cur === 'all') return i > 0;          /* bài đầu đã nằm ở khối lớn */
      return p.group === cur;
    });
    if (feat) feat.hidden = cur !== 'all';
    if (!items.length) {
      list.innerHTML = '<p class="nw-empty">' + esc(t('empty', 'Chưa có bài.')) + '</p>';
      return;
    }
    var html = '', last = null;
    items.forEach(function (a) {
      if (a.date !== last) {
        if (last !== null) html += '</div>';
        html += '<div class="date-group"><div class="date-bar"><span class="d">' + esc(a.date) + '</span>' +
          (a.week ? '<span class="w">' + esc(a.week) + '</span>' : '') + '</div>';
        last = a.date;
      }
      html +=
        '<button class="entry ac-' + a.accent + (a.image ? ' has-thumb' : '') + '" type="button" data-id="' + esc(a.id) + '"' +
          ' aria-label="' + esc(t('open', 'Mở bài')) + ': ' + esc(a.title) + '">' +
          '<span class="ent-br">' + esc(a.brand) + (a.brandSub ? '<small>' + esc(a.brandSub) + '</small>' : '') + '</span>' +
          '<span class="body">' +
            (a.tag ? '<span class="tag">' + esc(a.tag) + '</span>' : '') +
            '<span class="et">' + esc(a.title) + '</span>' +
            '<span class="ex">' + esc(a.excerpt) + '</span>' +
            '<span class="mn">' + a.min + ' ' + esc(t('min', 'phút đọc')) + '</span>' +
          '</span>' +
          (a.image ? '<img class="thumb" src="' + esc(a.image) + '" alt="" loading="lazy">' : '') +
          '<span class="go" aria-hidden="true">→</span>' +
        '</button>';
    });
    html += '</div>';
    list.innerHTML = html;
  }

  renderFeat(); renderBar(); renderList();

  /* ── 4 · Hộp đọc bài ──────────────────────────────── */
  var ov = document.getElementById('article-overlay');
  if (!ov) return;
  var modal = ov.querySelector('.art-modal'),
      elK = document.getElementById('artKicker'), elT = document.getElementById('artTitle'),
      elC = document.getElementById('artContent'), elF = document.getElementById('artFoot'),
      elP = document.getElementById('artProg'), btnX = ov.querySelector('.art-close'),
      scroller = ov.querySelector('.art-scroll'), lastFocus = null;

  function byId(id) { for (var i = 0; i < POSTS.length; i++) if (POSTS[i].id === id) return POSTS[i]; return null; }

  function open(id, push) {
    var a = byId(id); if (!a) return;
    modal.className = 'art-modal ac-' + a.accent;
    elK.innerHTML = '<span class="nw-br">' + esc(a.brand) + '</span> · ' + esc(a.date) +
      (a.week ? ' · ' + esc(a.week) : '') + ' · ' + a.min + ' ' + esc(t('min', 'phút đọc'));
    elT.textContent = a.title;
    elC.innerHTML = a.body;
    elC.querySelectorAll('img[data-src]').forEach(function (img) { img.src = img.dataset.src; });
    elF.innerHTML =
      (a.link ? '<a class="btn btn-sm btn-ink" href="' + esc(a.link) + '">' + esc(t('explore', 'Khám phá')) + ' ' + esc(a.brand) + ' →</a>' : '') +
      '<button class="btn btn-sm" type="button" data-share>' + esc(t('share', 'Chia sẻ bài này')) + '</button>';

    lastFocus = document.activeElement;
    ov.classList.add('open'); ov.setAttribute('aria-hidden', 'false');
    document.body.classList.add('art-lock');
    scroller.scrollTop = 0; prog();
    btnX.focus();
    if (push !== false && location.hash !== '#' + a.id) history.replaceState(null, '', '#' + a.id);
    if (typeof gtag === 'function') gtag('event', 'select_content', { content_type: 'news', item_id: a.id });
  }

  function close() {
    if (!ov.classList.contains('open')) return;
    ov.classList.remove('open'); ov.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('art-lock');
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* thanh tiến độ đọc — theo vùng cuộn của bài, không phải của trang */
  function prog() {
    var max = scroller.scrollHeight - scroller.clientHeight;
    elP.style.width = (max > 0 ? scroller.scrollTop / max * 100 : 100) + '%';
  }
  scroller.addEventListener('scroll', prog, { passive: true });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-id]');
    if (b && (list.contains(b) || (feat && feat.contains(b)))) open(b.dataset.id);
  });
  btnX.addEventListener('click', close);
  ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
  document.addEventListener('keydown', function (e) {
    if (!ov.classList.contains('open')) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'Tab') {                     /* giữ phím Tab trong hộp đọc */
      var f = modal.querySelectorAll('a[href],button');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  elF.addEventListener('click', function (e) {
    var b = e.target.closest('[data-share]'); if (!b) return;
    var url = location.href;
    if (navigator.share) navigator.share({ title: elT.textContent, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () {
      b.textContent = t('copied', 'Đã copy link ✓');
      setTimeout(function () { b.textContent = t('share', 'Chia sẻ bài này'); }, 1800);
    });
  });

  /* deep-link: link từ trang chủ (Main_news.html#id) mở thẳng bài */
  function fromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (id && byId(id)) open(id, false);
  }
  fromHash();
  addEventListener('hashchange', fromHash);
})();
