/* ════════════════════════════════════════════════════════════════
   MERUVA · Tin tức — news.js
   Đọc bài từ kho tĩnh #posts (build.js sinh) → vẽ:
     1) bài mới nhất · 2) bộ lọc theo mảng · 3) lưới bài
     Mỗi thẻ là link thật tới trang riêng của bài (/tin-tuc/<id>/).
     Link cũ dạng /tin-tuc/#id được chuyển sang trang riêng.
   Khung trang (header, menu, hiện dần) do /assets/site.js lo.
   Màu theo mảng: class .ac-<accent> trong /assets/site.css.
   ════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var store = document.getElementById('posts');
  var list = document.getElementById('nwList');
  var feat = document.getElementById('nwFeat');
  var bar = document.getElementById('nwBar');
  if (!store || !list) return;

  var UI = {};
  try { UI = JSON.parse(document.getElementById('news-ui').textContent) || {}; } catch (e) {}
  var LANG = document.documentElement.getAttribute('lang') || 'vi';
  function t(k, d) { return UI[k] || d; }

  /* accent trong bài → mảng để lọc. Bài của các nhánh đã đóng (3D, Card)
     vẫn giữ trong kho và gom vào "Khác". */
  var GROUP = {
    coffee: 'cafe', bakery: 'cafe', kitchen: 'cafe', cafe: 'cafe',
    stay: 'stay',
    service: 'consult', consult: 'consult', news: 'consult', promo: 'consult'
  };
  var ORDER = ['consult', 'cafe', 'stay', 'other'];
  var DOT = { consult: 'service', cafe: 'coffee', stay: 'stay', other: 'card' };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function acc(a) { return /^[\w-]+$/.test(a) ? a : 'news'; }

  var POSTS = [].map.call(store.querySelectorAll('.post'), function (el) {
    var d = el.dataset;
    var p = {
      id: el.id, accent: acc(d.accent || 'news'),
      brand: d.brand || 'MERUVA', brandSub: d.brandsub || '',
      date: d.date || '', week: d.week || '', dateISO: d.dateiso || '',
      tag: d.tag || '', url: d.url || '', min: parseInt(d.min, 10) || 1,
      image: d.image || '', imageAlt: d.imagealt || '',
      title: (el.querySelector('.post-title') || {}).textContent || '',
      excerpt: (el.querySelector('.post-excerpt') || {}).textContent || ''
    };
    p.group = GROUP[p.accent] || 'other';
    return p;
  });

  /* ── 1 · Bài mới nhất ── */
  function renderFeat() {
    if (!feat) return;
    var a = POSTS[0];
    if (!a) { feat.hidden = true; return; }
    feat.innerHTML =
      '<a class="nw-feat-in ac-' + a.accent + (a.image ? ' has-img' : '') + '" href="' + esc(a.url) + '">' +
        (a.image ? '<img class="nw-feat-img" src="' + esc(a.image) + '" alt="' + esc(a.imageAlt) + '" loading="lazy">' : '') +
        '<span class="nw-feat-txt">' +
          '<span class="nw-feat-k"><span class="nw-new">' + esc(t('latest', 'Mới nhất')) + '</span>' +
            '<span class="nw-br" style="color:var(--nw)">' + esc(a.brand) + '</span>' +
            '<time datetime="' + esc(a.dateISO) + '">' + esc(a.date) + '</time></span>' +
          '<span class="nw-feat-t">' + esc(a.title) + '</span>' +
          '<span class="nw-feat-x">' + esc(a.excerpt) + '</span>' +
          '<span class="nw-feat-go">' + esc(t('read', 'Đọc bài')) + ' · ' + a.min + ' ' + esc(t('min', 'phút đọc')) + ' →</span>' +
        '</span>' +
      '</a>';
  }

  /* ── 2 · Bộ lọc ── */
  var cur = 'all';
  function renderBar() {
    if (!bar) return;
    var B = UI.branches || {}, cnt = {};
    POSTS.forEach(function (p) { cnt[p.group] = (cnt[p.group] || 0) + 1; });
    var html = '<button class="chip on" type="button" data-f="all" aria-pressed="true">' + esc(t('all', 'Tất cả')) + '<b>' + POSTS.length + '</b></button>';
    ORDER.forEach(function (g) {
      if (!cnt[g]) return;
      html += '<button class="chip" type="button" data-f="' + g + '" aria-pressed="false"><i class="dot ac-' + DOT[g] + '" aria-hidden="true"></i>' +
        esc(B[g] || g) + '<b>' + cnt[g] + '</b></button>';
    });
    bar.innerHTML = html;
    bar.setAttribute('aria-label', t('filterAria', 'Lọc bài'));
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      cur = b.dataset.f;
      bar.querySelectorAll('.chip').forEach(function (c) {
        c.classList.toggle('on', c === b);
        c.setAttribute('aria-pressed', c === b ? 'true' : 'false');
      });
      renderList();
    });
  }

  /* ── 3 · Lưới bài ── */
  function renderList() {
    var items = POSTS.filter(function (p, i) {
      if (cur === 'all') return i > 0;          /* bài đầu đã nằm ở khối lớn */
      return p.group === cur;
    });
    if (feat) feat.hidden = cur !== 'all';
    if (!items.length) { list.innerHTML = '<p class="nw-empty">' + esc(t('empty', 'Chưa có bài.')) + '</p>'; return; }
    list.innerHTML = items.map(function (a) {
      return '<a class="entry ac-' + a.accent + '" href="' + esc(a.url) + '">' +
        (a.image ? '<img class="thumb" src="' + esc(a.image) + '" alt="" loading="lazy">' : '') +
        '<span class="in">' +
          '<span class="meta"><span class="nw-br">' + esc(a.brand) + '</span><time datetime="' + esc(a.dateISO) + '">' + esc(a.date) + '</time></span>' +
          (a.tag ? '<span class="tag">' + esc(a.tag) + '</span>' : '') +
          '<span class="et">' + esc(a.title) + '</span>' +
          '<span class="ex">' + esc(a.excerpt) + '</span>' +
          '<span class="mn">' + esc(t('read', 'Đọc bài')) + ' · ' + a.min + ' ' + esc(t('min', 'phút đọc')) + ' →</span>' +
        '</span></a>';
    }).join('');
  }

  renderFeat(); renderBar(); renderList();

  /* ── 4 · Link cũ /tin-tuc/#id → trang riêng của bài ── */
  function fromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    for (var i = 0; i < POSTS.length; i++) {
      if (POSTS[i].id === id && POSTS[i].url) { location.replace(POSTS[i].url); return; }
    }
  }
  fromHash();
  addEventListener('hashchange', fromHash);
})();
