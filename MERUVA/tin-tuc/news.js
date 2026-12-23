/* ════════════════════════════════════════════════════════════════
   MERUVA · Tin tức — news.js
   Danh sách bài đã được build.js vẽ sẵn trong HTML (không chờ JS,
   không xô lệch bố cục). File này chỉ lo:
     1) bộ lọc theo mảng (ẩn/hiện thẻ có sẵn)
     2) link cũ /tin-tuc/#id → trang riêng của bài
   ════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var list = document.getElementById('nwList');
  var feat = document.getElementById('nwFeat');
  var bar = document.getElementById('nwBar');
  if (!list) return;
  var cards = [].slice.call(list.querySelectorAll('.entry'));
  var empty = list.querySelector('.nw-empty');

  function apply(f) {
    var shown = 0;
    cards.forEach(function (c) {
      var on = f === 'all' ? !c.classList.contains('is-first') : c.getAttribute('data-g') === f;
      c.hidden = !on; if (on) shown++;
    });
    if (feat) feat.hidden = f !== 'all';
    if (empty) empty.hidden = shown > 0 || f === 'all';
  }
  if (bar) bar.addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    bar.querySelectorAll('.chip').forEach(function (c) {
      c.classList.toggle('on', c === b);
      c.setAttribute('aria-pressed', c === b ? 'true' : 'false');
    });
    apply(b.getAttribute('data-f'));
  });

  /* link cũ /tin-tuc/#id: id là phần cuối đường dẫn của bài */
  function fromHash() {
    var id = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    if (!id) return;
    var links = document.querySelectorAll('#nwFeat a, #nwList a');
    for (var i = 0; i < links.length; i++) {
      var h = links[i].getAttribute('href') || '';
      if (h.split('/').filter(Boolean).pop() === id || h.indexOf('/' + id + '/') >= 0) { location.replace(h); return; }
    }
  }
  fromHash();
  addEventListener('hashchange', fromHash);
})();
