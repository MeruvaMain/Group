/* ═══════════════════════════════════════════════════════════════
   MERUVA Stay (/nha-o/) — phần riêng của trang
   • Giá + tình trạng phòng thật từ bảng rooms (Supabase), cùng bảng
     admin.html cập nhật. Lỗi mạng → giữ giá dự phòng trong HTML.
   • Sơ đồ tầng: chọn tầng → danh sách phòng + còn trống / đã thuê.
   • Tính giá thử: thời hạn hợp đồng + kỳ thanh toán.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var M = window.MERUVA; if (!M) return;
  var t = M.t;

  /* giá mặc định theo diện tích — khớp bảng giá công bố */
  var PRICE = { 17: 6000000, 21: 7000000, 24: 8000000 };
  /* phòng theo tầng (số tầng = lầu; 0 = tầng trệt) */
  var FLOORS = {
    3: [{ id: '301', area: 21 }, { id: '302', area: 17 }, { id: '303', area: 24 }],
    2: [{ id: '201', area: 21 }, { id: '202', area: 17 }, { id: '203', area: 24 }],
    1: [{ id: '101', area: 21 }, { id: '102', area: 17 }, { id: '103', area: 24 }],
    0: []
  };
  var live = {};          /* { '301': { free: true, price: 7000000 } } */
  var curFloor = 3;

  function num(v) { var n = parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10); return n > 0 ? n : 0; }
  function fmt(n) {
    var s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, M.lang === 'vi' ? '.' : ',');
    return s + '₫';
  }
  function short(n) {
    if (M.lang === 'ja') return (n / 1e4).toLocaleString('ja-JP') + '万₫';
    var m = n / 1e6, v = m % 1 === 0 ? m : m.toFixed(1);
    return M.lang === 'en' ? v + 'M' : v + 'tr';
  }

  /* ── giá hiển thị ở bảng giá và thẻ loại phòng ── */
  function paintPrices() {
    document.querySelectorAll('[data-area]').forEach(function (el) {
      var p = PRICE[+el.getAttribute('data-area')]; if (!p) return;
      var s = el.querySelector('.js-short'), f = el.querySelector('.js-full');
      if (s) s.textContent = short(p);
      if (f) f.textContent = fmt(p);
    });
    var f4 = document.querySelector('[data-i18n="f4_v"]');
    if (f4) f4.textContent = short(Math.min(PRICE[17], PRICE[21], PRICE[24]));
  }

  /* ── sơ đồ tầng ── */
  var fTitle = document.getElementById('fTitle'), fDesc = document.getElementById('fDesc'), fRooms = document.getElementById('fRooms');
  function paintFloor() {
    if (!fRooms) return;
    fTitle.innerHTML = t('fl' + curFloor);
    fDesc.innerHTML = t('fd' + curFloor);
    if (curFloor === 0) {
      fRooms.innerHTML =
        '<div class="room"><b>' + t('g_park') + '</b><span>' + t('g_park_d') + '</span></div>' +
        '<div class="room"><b>' + t('g_door') + '</b><span>654A Quang Trung · Gò Vấp</span></div>';
      return;
    }
    fRooms.innerHTML = FLOORS[curFloor].map(function (r) {
      var rec = live[r.id], price = (rec && rec.price) || PRICE[r.area];
      var st = rec ? (rec.free ? '<span class="badge ok">' + t('st_free') + '</span>' : '<span class="badge gray">' + t('st_occ') + '</span>')
                   : '<span class="badge gold">' + t('st_pre') + '</span>';
      return '<div class="room"><b>' + t('room') + ' ' + r.id + ' · ' + r.area + 'm²</b>' +
        '<span>' + fmt(price) + ' ' + t('per_mo_t') + '</span>' + st + '</div>';
    }).join('');
  }
  document.querySelectorAll('.fbtn').forEach(function (b, i, all) {
    b.addEventListener('click', function () {
      curFloor = +b.getAttribute('data-floor');
      all.forEach(function (x) { var on = x === b; x.setAttribute('aria-selected', on ? 'true' : 'false'); x.tabIndex = on ? 0 : -1; });
      paintFloor();
    });
    b.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return; e.preventDefault();
      var n = all[(i + d + all.length) % all.length]; n.focus(); n.click();
    });
  });

  /* ── tính giá thử ── */
  var TERM_OFF = { 3: 0, 6: .03, 12: .05 }, PAY_OFF = { 1: 0, 3: .03, 12: .05 };
  var term = 3, pay = 1;
  var cRoom = document.getElementById('cRoom');
  function seg(id, cb) {
    var g = document.getElementById(id); if (!g) return;
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b || b.disabled) return;
      g.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      cb(+b.getAttribute('data-v'));
    });
  }
  function setPay(v) {
    pay = v;
    document.querySelectorAll('#cPay button').forEach(function (x) { x.setAttribute('aria-pressed', +x.getAttribute('data-v') === v ? 'true' : 'false'); });
  }
  seg('cTerm', function (v) {
    term = v;
    /* trả theo năm chỉ áp dụng cho hợp đồng 1 năm */
    var yr = document.querySelector('#cPay button[data-v="12"]');
    if (yr) yr.disabled = term < 12;
    if (term < 12 && pay === 12) setPay(3);
    calc();
  });
  seg('cPay', function (v) { pay = v; calc(); });
  if (cRoom) cRoom.addEventListener('change', calc);

  function calc() {
    if (!cRoom) return;
    var base = PRICE[+cRoom.value];
    var afterTerm = base * (1 - TERM_OFF[term]);
    var month = afterTerm * (1 - PAY_OFF[pay]);
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('bBase', fmt(base));
    set('bTerm', TERM_OFF[term] ? '−' + fmt(base - afterTerm) + ' (' + TERM_OFF[term] * 100 + '%)' : '—');
    set('bPay', PAY_OFF[pay] ? '−' + fmt(afterTerm - month) + ' (' + PAY_OFF[pay] * 100 + '%)' : '—');
    set('bMonth', fmt(month));
    set('bDep', fmt(base));
    set('bFirst', fmt(month * pay) + ' / ' + t('pay_' + pay));
  }
  var yr0 = document.querySelector('#cPay button[data-v="12"]'); if (yr0) yr0.disabled = true;

  /* "Giữ chỗ với lựa chọn này" → điền sẵn loại phòng + ghi chú tính giá vào form */
  var cBook = document.getElementById('cBook');
  if (cBook) cBook.addEventListener('click', function () {
    var map = { 17: 'Phòng A · 17m²', 21: 'Phòng B · 21m²', 24: 'Phòng C · 24m²' };
    var s = document.getElementById('s-room'); if (s) s.value = map[+cRoom.value];
    var p = document.getElementById('s-plan');
    if (p) p.value = 'HĐ ' + term + ' tháng, trả ' + ({ 1: 'theo tháng', 3: 'theo quý', 12: 'theo năm' })[pay] +
      ', ~' + document.getElementById('bMonth').textContent + '/tháng';
  });

  /* ── dữ liệu thật từ Supabase ── */
  M.supa().then(function (sb) { return sb.from('rooms').select('*'); }).then(function (res) {
    if (!res || res.error) return;
    var byArea = {};
    (res.data || []).forEach(function (r) {
      var p = num(r.price);
      live[String(r.id)] = { free: !!r.is_free, price: p };
      if (r.area && p) byArea[+r.area] = p;
    });
    Object.keys(byArea).forEach(function (a) { if (PRICE[a]) PRICE[a] = byArea[a]; });
    paintPrices(); paintFloor(); calc();
  }).catch(function () {});

  function all() { paintPrices(); paintFloor(); calc(); }
  document.addEventListener('meruva:lang', all);
  all();
})();
