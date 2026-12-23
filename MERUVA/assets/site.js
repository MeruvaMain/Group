/* ═══════════════════════════════════════════════════════════════
   MERUVA · SCRIPT CHUNG cho cả 4 trang
   ───────────────────────────────────────────────────────────────
   • Ngôn ngữ EN / VI / JA (mặc định EN): tiếng Việt viết thẳng trong HTML; bản
     EN / JA nằm trong assets/i18n/<trang>.js (window.I18N_PAGE).
     Gắn data-i18n="khoá" để dịch nội dung, data-i18n-attr="attr:khoá"
     để dịch thuộc tính (placeholder, aria-label, content…).
   • Header, menu di động, hiện dần, tab, câu hỏi chọn được.
   • Form khách hàng → Supabase, bảng appointments (admin đọc bảng này).
   • Tin mới trên trang chủ: vẽ lại theo ngôn ngữ từ #news-data.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');

  /* ── chuỗi dùng chung cho mọi trang ─────────────── */
  var COMMON = {
    en: {
      to_top: 'Back to top',
      nav_consult: 'AI Consulting', nav_cafe: 'Café', nav_stay: 'Living', nav_news: 'News',
      nav_book: 'Book a call', brand_sub_home: 'AI &amp; Systems Consulting',
      brand_sub_cafe: 'Coffee &amp; Bakery', brand_sub_stay: 'Studios for rent',
      ftr_tag: 'From the summit, we serve. Consulting, coffee and living spaces in Ho Chi Minh City.',
      ftr_pages: 'Pages', ftr_contact: 'Contact', ftr_hours: 'Every day · 7:00 – 22:00',
      ftr_area: 'Ho Chi Minh City · online nationwide', ftr_copy: '© 2026 MERUVA. All rights reserved.',
      skip: 'Skip to content', aria_menu: 'Open menu',
      f_sending: 'Sending…', f_err: 'Something went wrong. Please try again or email us.',
      f_neterr: 'Could not send. Check your connection and try again.',
      f_need: 'Please enter your name and phone number.',
      ftr_order: 'Order coffee &amp; pastries', ftr_view: 'View a studio',
      c_area_k: 'Area', c_hours_k: 'Response hours'
    },
    ja: {
      to_top: 'ページの先頭へ',
      nav_consult: 'AIコンサル', nav_cafe: 'カフェ', nav_stay: '住まい', nav_news: 'ニュース',
      nav_book: '相談を予約', brand_sub_home: 'AI・業務システム コンサルティング',
      brand_sub_cafe: 'コーヒー＆ベーカリー', brand_sub_stay: '賃貸スタジオ',
      ftr_tag: '頂から、仕える。ホーチミン市でコンサルティング、コーヒー、住まいを。',
      ftr_pages: 'ページ', ftr_contact: 'お問い合わせ', ftr_hours: '毎日 · 7:00 – 22:00',
      ftr_area: 'ホーチミン市 · 全国オンライン対応', ftr_copy: '© 2026 MERUVA. All rights reserved.',
      skip: '本文へ移動', aria_menu: 'メニューを開く',
      f_sending: '送信中…', f_err: 'エラーが発生しました。もう一度お試しいただくか、メールでご連絡ください。',
      f_neterr: '送信できませんでした。接続を確認して再度お試しください。',
      f_need: 'お名前と電話番号をご入力ください。',
      ftr_order: 'コーヒー・パンのご注文', ftr_view: 'スタジオの内見',
      c_area_k: 'エリア', c_hours_k: '対応時間'
    },
    vi: {
      to_top: 'Lên đầu trang',
      f_sending: 'Đang gửi…', f_err: 'Có lỗi xảy ra. Vui lòng thử lại hoặc gửi email cho MERUVA.',
      f_neterr: 'Không gửi được. Kiểm tra kết nối và thử lại.',
      f_need: 'Vui lòng nhập tên và số điện thoại.'
    }
  };
  var PAGE = window.I18N_PAGE || {};
  var LANGS = ['en', 'vi', 'ja'];

  function dict(lang) {
    var d = {}, k;
    var c = COMMON[lang] || {}, p = PAGE[lang] || {};
    for (k in c) d[k] = c[k];
    for (k in p) d[k] = p[k];
    return d;
  }

  /* Khách chưa chọn ngôn ngữ: mặc định tiếng Anh. Máy tìm kiếm vẫn đọc bản
     tiếng Việt viết trong HTML. */
  var BOT = /bot|crawl|spider|slurp|facebookexternalhit|zalo/i.test(navigator.userAgent);
  /* Trang có data-i18n-static đã được build sẵn cho từng ngôn ngữ
     (/, /en/, /ja/…): dùng đúng ngôn ngữ của trang, không dịch tại chỗ. */
  var STATIC = doc.hasAttribute('data-i18n-static');
  var lang = BOT ? 'vi' : 'en';
  try {
    var q = new URLSearchParams(location.search).get('lang');
    lang = LANGS.indexOf(q) > -1 ? q : (localStorage.getItem('meruva_lang') || lang);
  } catch (e) {}
  if (STATIC) lang = doc.lang;
  if (LANGS.indexOf(lang) < 0) lang = 'en';

  /* Bản tiếng Việt là chính nội dung HTML: lưu lại lần đầu để trả về */
  var origHTML = new WeakMap(), origAttr = new WeakMap();

  function t(key) {
    var d = dict(lang);
    return d[key] != null ? d[key] : (dict('vi')[key] || '');
  }

  /* keepDom: trang tĩnh đã có sẵn chữ đúng ngôn ngữ → không ghi lại DOM
     (tránh tính lại bố cục toàn trang lúc tải) */
  function applyLang(next, keepDom) {
    lang = next;
    var d = dict(lang);
    doc.lang = lang;
    if (!keepDom) document.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (!origHTML.has(el)) origHTML.set(el, el.innerHTML);
      var k = el.getAttribute('data-i18n');
      el.innerHTML = (lang !== 'vi' && d[k] != null) ? d[k] : origHTML.get(el);
    });
    if (!keepDom) document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      var saved = origAttr.get(el) || {};
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var p = pair.split(':'), attr = p[0].trim(), k = (p[1] || '').trim();
        if (!attr || !k) return;
        if (!(attr in saved)) saved[attr] = el.getAttribute(attr) || '';
        el.setAttribute(attr, (lang !== 'vi' && d[k] != null) ? d[k] : saved[attr]);
      });
      origAttr.set(el, saved);
    });
    document.querySelectorAll('.lang-btn').forEach(function (b) {
      var on = b.getAttribute('data-lang') === lang;
      b.classList.toggle('on', on);
      if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', on ? 'true' : 'false');
      else if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (keepDom) {}
    else if (d.page_title) document.title = d.page_title;
    else if (lang === 'vi' && origTitle) document.title = origTitle;
    try { localStorage.setItem('meruva_lang', lang); } catch (e) {}
    document.dispatchEvent(new CustomEvent('meruva:lang', { detail: { lang: lang } }));
    doc.classList.remove('i18n-wait');
  }
  var origTitle = document.title;
  window.setLang = applyLang;

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button.lang-btn[data-lang]');
    if (b) applyLang(b.getAttribute('data-lang'));
    /* nút là link tới trang ngôn ngữ khác: lưu lựa chọn rồi để trình duyệt chuyển trang */
    var a = e.target.closest('a.lang-btn[data-lang]');
    if (a) try { localStorage.setItem('meruva_lang', a.getAttribute('data-lang')); } catch (_) {}
  });


  /* ── Tiện ích: thanh đặt lịch trên điện thoại, nút lên đầu trang, chép link ── */
  (function () {
    var bar = document.querySelector('.mbar'), top = document.querySelector('.totop');
    var hero = document.querySelector('.hero, .post-page, .nw-head');
    var form = bar && document.querySelector(bar.getAttribute('data-target'));
    var pastHero = false, atForm = false;
    function sync() {
      if (bar) bar.classList.toggle('show', pastHero && !atForm);
      if (top) top.classList.toggle('show', pastHero);
    }
    if ('IntersectionObserver' in window) {
      if (hero) new IntersectionObserver(function (es) { pastHero = !es[0].isIntersecting; sync(); }).observe(hero);
      if (form) new IntersectionObserver(function (es) { atForm = es[0].isIntersecting; sync(); }, { rootMargin: '0px 0px -20% 0px' }).observe(form);
    }
    document.addEventListener('click', function (e) {
      var c = e.target.closest('[data-copy]'); if (!c) return;
      var url = c.getAttribute('data-copy'), done = c.getAttribute('data-done'), old = c.textContent;
      function ok() { c.textContent = done; setTimeout(function () { c.textContent = old; }, 1800); }
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) { navigator.share({ url: url, title: document.title }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, function () { prompt('', url); });
      else prompt('', url);
    });
  })();

  /* ── Supabase: chỉ nạp khi thật sự cần ─────────── */
  var SB_URL = 'https://ztqyojsyafhpkmhrawtd.supabase.co';
  var SB_KEY = 'sb_publishable_fDQp-ygVduxkor0ocVqQLQ_flK6v-qv';
  var sbPromise = null;
  function supa() {
    if (sbPromise) return sbPromise;
    sbPromise = new Promise(function (res, rej) {
      if (window.supabase) return res();
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.110.2';
      s.onload = res; s.onerror = function (err) { sbPromise = null; rej(err); };
      document.head.appendChild(s);
    }).then(function () { return window.supabase.createClient(SB_URL, SB_KEY); });
    return sbPromise;
  }

  window.MERUVA = {
    get lang() { return lang; },
    t: t, supa: supa, setLang: applyLang
  };

  /* ── header + menu di động ─────────────────────── */
  var hdr = document.querySelector('.hdr');
  function onScroll() { if (hdr) hdr.classList.toggle('scrolled', scrollY > 8); }
  addEventListener('scroll', onScroll, { passive: true });
  /* đọc scrollY sau khung hình đầu để không ép tính bố cục khi đang tải */
  requestAnimationFrame(function () { requestAnimationFrame(onScroll); });

  var burger = document.querySelector('.burger'), nav = document.getElementById('nav');
  function setNav(open) {
    if (!burger || !nav) return;
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('nav-lock', open);
  }
  if (burger && nav) {
    burger.addEventListener('click', function () { setNav(!nav.classList.contains('open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });
    addEventListener('resize', function () { if (innerWidth > 900) setNav(false); });
  }

  /* ── hiện dần ──────────────────────────────────── */
  function initReveal() {
    var els = document.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: .08, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ── tab: [role=tablist] > [role=tab][aria-controls] ── */
  function initTabs() {
    document.querySelectorAll('[role="tablist"]:not([data-manual])').forEach(function (list) {
      var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
      function sel(tab) {
        tabs.forEach(function (x) {
          var on = x === tab;
          x.setAttribute('aria-selected', on ? 'true' : 'false');
          x.tabIndex = on ? 0 : -1;
          var p = document.getElementById(x.getAttribute('aria-controls'));
          if (p) p.hidden = !on;
        });
        list.dispatchEvent(new CustomEvent('tabchange', { detail: { tab: tab } }));
      }
      tabs.forEach(function (x, i) {
        x.addEventListener('click', function () { sel(x); });
        x.addEventListener('keydown', function (e) {
          var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
          if (j === null) return;
          var n = tabs[(j + tabs.length) % tabs.length]; n.focus(); sel(n);
        });
      });
    });
  }

  /* ── thẻ chọn được (dấu hiệu) ──────────────────── */
  function initToggles() {
    document.querySelectorAll('[data-toggle-group]').forEach(function (g) {
      var out = document.getElementById(g.getAttribute('data-toggle-group'));
      function upd() {
        var n = g.querySelectorAll('[aria-pressed="true"]').length;
        if (out) out.textContent = n;
      }
      g.addEventListener('click', function (e) {
        var b = e.target.closest('[aria-pressed]'); if (!b) return;
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        upd();
      });
      upd();
    });
  }

  /* ── form khách hàng → Supabase.appointments ──────
     <form data-lead-form data-service="…" data-ga="…">
       name, phone (bắt buộc) · service (select, tuỳ chọn) · appt_date
       note (textarea) · ô có data-note="Nhãn" được gộp vào note dạng
       "Nhãn: giá trị · …" — đúng định dạng admin.html đang đọc. */
  function initForms() {
    document.querySelectorAll('form[data-lead-form]').forEach(function (form) {
      var btn = form.querySelector('[type="submit"]');
      var err = form.querySelector('.form-err');
      var label = btn ? btn.innerHTML : '';
      form.addEventListener('focusin', function () { supa().catch(function () {}); }, { once: true });

      function fail(msg) {
        if (err) { err.textContent = msg; err.style.display = 'block'; } else alert(msg);
        if (btn) { btn.disabled = false; btn.innerHTML = label; }
      }
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (err) err.style.display = 'none';
        var hp = form.querySelector('[name="website"]');
        if (hp && hp.value) return;                       /* bẫy bot */
        var f = function (n) { return form.querySelector('[name="' + n + '"]'); };
        var name = f('name'), phone = f('phone');
        [name, phone].forEach(function (x) { if (x) x.removeAttribute('aria-invalid'); });
        if (name && !name.value.trim()) { name.setAttribute('aria-invalid', 'true'); name.focus(); return; }
        if (phone && !phone.value.trim()) { phone.setAttribute('aria-invalid', 'true'); phone.focus(); return; }

        var sel = f('service'), dt = f('appt_date'), note = f('note');
        var prefix = form.getAttribute('data-service-prefix') || '';
        var service = sel && sel.value ? prefix + sel.value : (form.getAttribute('data-service') || 'Liên hệ');
        var parts = [];
        form.querySelectorAll('[data-note]').forEach(function (x) {
          var v = (x.value || '').trim();
          if (v) parts.push(x.getAttribute('data-note') + ': ' + v);
        });
        if (note && note.value.trim()) parts.push(note.value.trim());

        if (btn) { btn.disabled = true; btn.textContent = t('f_sending'); }
        supa().then(function (sb) {
          return sb.from('appointments').insert({
            name: name.value.trim(),
            phone: phone.value.trim(),
            service: service,
            appt_date: (dt && dt.value) || new Date().toISOString().slice(0, 10),
            note: parts.join(' · ') || '—',
            status: 'pending'
          });
        }).then(function (res) {
          if (res && !res.error) {
            if (typeof gtag === 'function') gtag('event', 'generate_lead', { form_location: form.getAttribute('data-ga') || 'form' });
            form.reset();
            form.classList.add('sent');
            var ok = form.querySelector('.form-ok'); if (ok) ok.setAttribute('tabindex', '-1'), ok.focus();
          } else fail(t('f_err'));
        }).catch(function () { fail(t('f_neterr')); });
      });
    });

    /* nút "chọn gói / chọn món / chọn phòng": điền sẵn vào form */
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-pick]'); if (!a) return;
      var s = document.querySelector(a.getAttribute('data-pick-target') || 'form[data-lead-form] [name="service"]');
      if (s) s.value = a.getAttribute('data-pick');
    });
  }

  /* ── sản phẩm đã dựng: iframe thu nhỏ, chỉ tải khi gần màn hình ── */
  function initWorks() {
    var frames = document.querySelectorAll('.work-frame[data-src]');
    if (!frames.length) return;
    function fit(fr) {
      var ifr = fr.querySelector('iframe'); if (!ifr) return;
      ifr.style.transform = 'scale(' + (fr.clientWidth / +fr.getAttribute('data-w')) + ')';
    }
    function mount(fr) {
      if (fr.querySelector('iframe')) return;
      var ifr = document.createElement('iframe');
      ifr.setAttribute('loading', 'lazy'); ifr.setAttribute('tabindex', '-1');
      ifr.setAttribute('aria-hidden', 'true'); ifr.setAttribute('scrolling', 'no');
      ifr.title = '';
      ifr.style.width = fr.getAttribute('data-w') + 'px';
      ifr.style.height = fr.getAttribute('data-h') + 'px';
      ifr.src = fr.getAttribute('data-src');
      ifr.addEventListener('load', function () { fr.classList.add('on'); });
      fr.insertBefore(ifr, fr.firstChild);
      fit(fr);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { mount(en.target); io.unobserve(en.target); } });
      }, { rootMargin: '300px' });
      frames.forEach(function (fr) { io.observe(fr); });
    } else frames.forEach(mount);
    addEventListener('resize', function () { frames.forEach(fit); });
  }

  /* ── tin mới trên trang chủ (build.js chèn #news-data) ── */
  function initNews() {
    var data = document.getElementById('news-data'), grid = document.getElementById('newsGrid');
    if (!data || !grid) return;
    var all; try { all = JSON.parse(data.textContent); } catch (e) { return; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function draw(l) {
      var items = all[l] || all.vi || [];
      grid.innerHTML = items.map(function (it, i) {
        return '<a class="nw-card' + (i === 0 ? ' nw-lead' : '') + ' ac-' + esc(it.accent) + '" href="' + esc(it.url) + '">' +
          '<span class="nw-meta"><span class="nw-br">' + esc(it.brand) + '</span><time datetime="' + esc(it.dateISO) + '">' + esc(it.date) + '</time></span>' +
          '<span class="nw-t">' + esc(it.title) + '</span><span class="nw-x">' + esc(it.excerpt) + '</span></a>';
      }).join('');
    }
    document.addEventListener('meruva:lang', function (e) { draw(e.detail.lang); });
    if (lang !== 'vi' && !STATIC) draw(lang);
  }

  /* ── so sánh trước / sau: kéo trên khung hoặc dùng thanh trượt ── */
  function initCompare() {
    document.querySelectorAll('[data-cmp]').forEach(function (box) {
      var range = box.parentNode.querySelector('[data-cmp-range]'), drag = false;
      function set(v) { v = Math.max(0, Math.min(100, Math.round(v))); box.style.setProperty('--split', v + '%'); if (range) range.value = v; }
      function fromX(x) { var r = box.getBoundingClientRect(); set((x - r.left) / r.width * 100); }
      if (range) range.addEventListener('input', function () { set(+range.value); });
      box.addEventListener('pointerdown', function (e) { drag = true; try { box.setPointerCapture(e.pointerId); } catch (_) {} fromX(e.clientX); });
      box.addEventListener('pointermove', function (e) { if (drag) fromX(e.clientX); });
      box.addEventListener('pointerup', function () { drag = false; });
      box.addEventListener('pointercancel', function () { drag = false; });
      set(range ? +range.value : 40);
    });
  }

  function boot() {
    initTabs(); initToggles(); initForms(); initWorks(); initNews(); initCompare();
    applyLang(lang, STATIC);
    initReveal();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
