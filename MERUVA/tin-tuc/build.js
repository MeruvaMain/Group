/* ════════════════════════════════════════════════════════════════
   MERUVA NEWS · BUILD  (thuần Node — không cần cài thư viện)
   ────────────────────────────────────────────────────────────────
   Chạy:   node build.js
   Sinh ra: với mỗi "bảng tin" trong  content/<slug>/  →  HTML tĩnh
            cho từng ngôn ngữ (vi / en / ja), chuẩn SEO + hreflang:
              • trang danh sách  tin-tuc/index(.en|.ja).html
              • mỗi bài một trang riêng  tin-tuc/<id>/index(.en|.ja).html
              • các bài được ghi vào /sitemap.xml

   THÊM BÀI :  tạo file  content/<slug>/posts/ten-bai.post
   THÊM BẢNG TIN :  tạo thư mục  content/<slug-moi>/  (board.json + posts/)
   ════════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT       = __dirname;
const CONTENT    = path.join(ROOT, 'content');
const TEMPLATE   = path.join(ROOT, '_template.html');

/* ── Supabase: đọc bài ĐÃ XUẤT BẢN từ bảng posts ───────────────
   Publishable key an toàn để nằm trong code (giống các trang web) —
   RLS chỉ cho đọc bài published = true, bài nháp vẫn kín.        */
const SB_URL = 'https://ztqyojsyafhpkmhrawtd.supabase.co';
const SB_KEY = 'sb_publishable_fDQp-ygVduxkor0ocVqQLQ_flK6v-qv';

function fetchDbPosts(){
  return new Promise(function(resolve){
    const url = SB_URL + '/rest/v1/posts?select=*&published=eq.true&order=date_iso.desc';
    const req = https.get(url, {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY },
      timeout: 15000
    }, function(res){
      let data = '';
      res.on('data', function(c){ data += c; });
      res.on('end', function(){
        try {
          const rows = JSON.parse(data);
          if (!Array.isArray(rows)){
            console.log('⚠ Supabase báo lỗi — build chỉ với bài .post local: ' + data.slice(0, 140));
            return resolve([]);
          }
          resolve(rows);
        } catch(e){
          console.log('⚠ Không đọc được phản hồi Supabase — build chỉ với bài .post local');
          resolve([]);
        }
      });
    });
    req.on('error', function(e){
      console.log('⚠ Không kết nối được Supabase (' + e.message + ') — build chỉ với bài .post local');
      resolve([]);
    });
    req.on('timeout', function(){ req.destroy(new Error('timeout')); });
  });
}

/* Số tuần ISO — khớp cách admin.html tính (Tuần N / Week N / 第N週) */
function isoWeek(d){
  const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt - y0) / 86400000 + 1) / 7);
}

/* Ảnh trong body: đổi src= → data-src= để lazy-load (bài DB do admin
   dán HTML thường dùng src trực tiếp; bài .post đã viết data-src sẵn) */
function lazyImgs(html){
  return String(html == null ? '' : html).replace(/<img\b([^>]*?)\ssrc=/gi, function(m, pre){
    return /data-src=/i.test(m) ? m : '<img' + pre + ' data-src=';
  });
}

/* ── đổi 1 dòng bảng posts (Supabase) → cấu trúc bài như .post ── */
function dbRowToPost(row){
  const d = row.date_iso ? new Date(row.date_iso + 'T00:00:00') : new Date();
  const pad = function(n){ return String(n).padStart(2, '0'); };
  const dateDisplay = pad(d.getDate()) + ' · ' + pad(d.getMonth() + 1) + ' · ' + d.getFullYear();
  const w = isoWeek(d);
  const week = { vi: 'Tuần ' + w, en: 'Week ' + w, ja: '第' + w + '週' };

  const langs = {};
  ['vi', 'en', 'ja'].forEach(function(l){
    const L = row[l];
    if (!L || !L.title) return;
    langs[l] = {
      fields: { title: L.title, excerpt: L.excerpt || '', week: week[l] },
      body: lazyImgs(L.body)
    };
  });

  return {
    meta: {
      id:       row.slug,
      accent:   row.accent || 'news',
      date:     dateDisplay,
      dateiso:  row.date_iso || '',
      brand:    row.brand || 'MERUVA',
      brandsub: row.brand_sub || '',
      tag:      row.tag || '',
      link:     row.link || '',
      image:    row.image_url || '',
      imagealt: row.image_alt || ''
    },
    langs
  };
}

const CRUMB = {
  vi: { home: 'Trang chủ', news: 'Báo' },
  en: { home: 'Home',      news: 'News' },
  ja: { home: 'ホーム',     news: 'ニュース' }
};

/* ── tiện ích ──────────────────────────────────────────────── */
function esc(s){ return String(s==null?'':s)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function replaceAll(str, find, val){ return str.split(find).join(val); }
function fileFor(board, lang){ return board.outBase + (lang==='vi'?'':'.'+lang) + '.html'; }
function urlFor(board, lang){
  const f = fileFor(board, lang);
  return board.baseUrl + (f === 'index.html' ? '' : f);
}

/* ── trang riêng của từng bài ─────────────────────────────────
   URL:  /tin-tuc/<id>/  (vi) · /tin-tuc/<id>/index.en.html · …ja.html
   <id> lấy từ "id" (.post) hoặc "slug" (database), đổi về chữ thường
   không dấu để làm tên thư mục an toàn.                              */
const RESERVED = new Set(['content', 'images']);
function slugify(id){
  return String(id == null ? '' : id).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 80);
}
function postFile(lang){ return lang === 'vi' ? 'index.html' : 'index.' + lang + '.html'; }
function postUrl(board, p, lang){
  return board.baseUrl + p.meta.slug + '/' + (lang === 'vi' ? '' : postFile(lang));
}
function sitePath(u){ try { return new URL(u).pathname; } catch(e){ return u; } }

/* link cũ trong bài (../MeruvaKitchen/…) → trang mới (giống news.js trước đây) */
function fixLink(u){
  if (!u) return '';
  if (/MeruvaKitchen|MeruvaCoffee|MeruvaBakery/i.test(u)) return '/cafe/';
  if (/MeruvaStay/i.test(u)) return '/nha-o/';
  if (/Meruva3D|MeruvaCard|MeruvaB2B|MeruvaService|index\.html$/i.test(u)) return '/';
  return u;
}

/* Bài viết dùng đường dẫn tương đối theo /tin-tuc/ (vd images/a.webp).
   Trang bài nằm sâu hơn một cấp → đổi thành đường dẫn tuyệt đối.       */
function rebase(html, basePath){
  return String(html == null ? '' : html).replace(
    /(\s(?:src|data-src|href))="(?!https?:|\/|#|mailto:|tel:|data:)([^"]+)"/gi,
    function(m, attr, u){ return attr + '="' + basePath + u + '"'; });
}
/* Trang bài không có news.js: data-src → src + loading="lazy" */
function eagerImgs(html){
  return html.replace(/<img\b([^>]*?)\sdata-src=/gi, '<img loading="lazy"$1 src=');
}

/* số phút đọc (tiếng Nhật đếm ký tự) */
function readMin(html, lang){
  const txt = String(html || '').replace(/<[^>]+>/g, ' ');
  const n = lang === 'ja' ? txt.replace(/\s+/g, '').length / 500
                          : txt.split(/\s+/).filter(Boolean).length / 200;
  return Math.max(1, Math.round(n));
}

/* accent → mảng (để gợi ý "bài khác" cùng mảng) */
const GROUP = { coffee:'cafe', bakery:'cafe', kitchen:'cafe', cafe:'cafe', stay:'stay',
  service:'consult', consult:'consult', news:'consult', promo:'consult' };
const MORE = { vi:'Bài khác', en:'More stories', ja:'その他の記事' };

/* ── parse 1 file .post ────────────────────────────────────── */
function parsePost(raw){
  const sections = {};
  let cur = null;
  raw.split(/\r?\n/).forEach(line => {
    const m = line.match(/^===\s*(.+?)\s*===\s*$/);
    if (m){ cur = m[1].toUpperCase(); sections[cur] = []; return; }
    if (cur) sections[cur].push(line);
  });

  const meta = {};
  (sections.META || []).forEach(l => {
    const m = l.match(/^([A-Za-z][\w-]*):\s?(.*)$/);
    if (m) meta[m[1].toLowerCase()] = m[2].trim();
  });

  const langs = {};
  ['VI','EN','JA'].forEach(code => {
    if (!sections[code]) return;
    const fields = {}; const bodyLines = []; let inBody = false;
    sections[code].forEach(l => {
      if (inBody){ bodyLines.push(l); return; }
      const mb = l.match(/^BODY:\s?(.*)$/);
      if (mb){ inBody = true; if (mb[1].trim()) bodyLines.push(mb[1]); return; }
      const m = l.match(/^([A-Za-z][\w-]*):\s?(.*)$/);
      if (m) fields[m[1].toLowerCase()] = m[2].trim();
    });
    langs[code.toLowerCase()] = { fields, body: bodyLines.join('\n').trim() };
  });

  return { meta, langs };
}

/* ── lấy nội dung 1 bài theo ngôn ngữ (fallback về vi) ─────── */
function pick(post, lang){
  const vi = post.langs.vi || { fields:{}, body:'' };
  const L  = post.langs[lang] || vi;
  const f = L.fields, vf = vi.fields;
  return {
    title:   f.title   || vf.title   || '',
    excerpt: f.excerpt || vf.excerpt || '',
    body:    L.body    || vi.body    || '',
    week:    f.week    || post.meta.week || '',
    tag:     f.tag     || post.meta.tag  || '',
    missing: !post.langs[lang]
  };
}

/* ── DANH SÁCH BÀI (vẽ sẵn lúc build, không chờ JavaScript) ────
   Bài mới nhất ở khối lớn, rồi bộ lọc theo mảng, rồi lưới bài.
   news.js chỉ ẩn/hiện thẻ khi khách bấm bộ lọc.                     */
const GROUP_ORDER = ['consult', 'cafe', 'stay', 'other'];
const GROUP_DOT = { consult:'service', cafe:'coffee', stay:'stay', other:'card' };
function accOf(m){ return /^[\w-]+$/.test(m.accent || '') ? m.accent : 'news'; }
function groupOf(m){ return GROUP[m.accent] || 'other'; }

function buildFeat(board, posts, lang){
  const a = posts[0]; if (!a) return '';
  const ui = board.i18n[lang].ui || {}, d = pick(a, lang), m = a.meta;
  const base = sitePath(board.baseUrl);
  const img = m.image ? '<img class="nw-feat-img"'+rebase(' src="'+esc(m.image)+'"', base)+' alt="'+esc(m.imagealt || '')+'" width="1200" height="675">' : '';
  return '<a class="nw-feat-in ac-'+esc(accOf(m))+(m.image ? ' has-img' : '')+'" href="'+esc(sitePath(postUrl(board, a, lang)))+'">' + img +
    '<span class="nw-feat-txt"><span class="nw-feat-k"><span class="nw-new">'+esc(ui.latest || 'Latest')+'</span>' +
    '<span class="nw-br">'+esc(m.brand || 'MERUVA')+'</span><time datetime="'+esc(m.dateiso || '')+'">'+esc(m.date || '')+'</time></span>' +
    '<span class="nw-feat-t">'+esc(d.title)+'</span><span class="nw-feat-x">'+esc(d.excerpt)+'</span>' +
    '<span class="nw-feat-go">'+esc(ui.read || 'Read')+' · '+readMin(d.body, lang)+' '+esc(ui.min || 'min')+' →</span></span></a>';
}

function buildBar(board, posts, lang){
  const ui = board.i18n[lang].ui || {}, B = ui.branches || {}, cnt = {};
  posts.forEach(p => { const g = groupOf(p.meta); cnt[g] = (cnt[g] || 0) + 1; });
  let html = '<button class="chip on" type="button" data-f="all" aria-pressed="true">'+esc(ui.all || 'All')+'<b>'+posts.length+'</b></button>';
  GROUP_ORDER.forEach(g => {
    if (!cnt[g]) return;
    html += '<button class="chip" type="button" data-f="'+g+'" aria-pressed="false"><i class="dot ac-'+GROUP_DOT[g]+'" aria-hidden="true"></i>' +
      esc(B[g] || g)+'<b>'+cnt[g]+'</b></button>';
  });
  return html;
}

function buildList(board, posts, lang){
  const ui = board.i18n[lang].ui || {}, base = sitePath(board.baseUrl);
  return posts.map((a, i) => {
    const d = pick(a, lang), m = a.meta;
    const img = m.image ? '<img class="thumb"'+rebase(' src="'+esc(m.image)+'"', base)+' alt="" loading="lazy" width="640" height="360">' : '';
    return '<a class="entry ac-'+esc(accOf(m))+(i === 0 ? ' is-first' : '')+'" data-g="'+groupOf(m)+'" href="'+esc(sitePath(postUrl(board, a, lang)))+'"'+(i === 0 ? ' hidden' : '')+'>' + img +
      '<span class="in"><span class="meta"><span class="nw-br">'+esc(m.brand || 'MERUVA')+'</span><time datetime="'+esc(m.dateiso || '')+'">'+esc(m.date || '')+'</time></span>' +
      (d.tag ? '<span class="tag">'+esc(d.tag)+'</span>' : '') +
      '<span class="et">'+esc(d.title)+'</span><span class="ex">'+esc(d.excerpt)+'</span>' +
      '<span class="mn">'+esc(ui.read || 'Read')+' · '+readMin(d.body, lang)+' '+esc(ui.min || 'min')+' →</span></span></a>';
  }).join('\n') + '\n<p class="nw-empty" hidden>'+esc(ui.empty || '')+'</p>';
}

/* ── khối hreflang ─────────────────────────────────────────── */
function buildHreflang(board){
  const links = board.languages.map(l =>
    '<link rel="alternate" hreflang="'+l+'" href="'+urlFor(board,l)+'">');
  links.push('<link rel="alternate" hreflang="x-default" href="'+urlFor(board,'en')+'">');
  return links.join('\n');
}

/* ── bộ chuyển ngôn ngữ (điều hướng giữa các file) ─────────
   Mỗi ngôn ngữ là một trang riêng nên nút là <a> thật — Google đi
   theo được, và không cần JS. Class lang-btn/lang-active khớp
   /assets/site.css. */
function buildLangSwitcher(board, current){
  const label = { vi:'VI', en:'EN', ja:'JA' };
  return board.languages.map(l => {
    const active = l===current ? ' lang-active' : '';
    return '        <a class="lang-btn'+active+'" data-lang="'+l+'" hreflang="'+l+
      '" href="'+fileFor(board,l)+'"'+(l===current?' aria-current="page"':'')+'>'+label[l]+'</a>';
  }).join('\n');
}

/* ── JSON-LD tĩnh (Blog + từng BlogPosting + Breadcrumb) ───── */
function absUrl(u, base){
  if (!u) return u;
  try { return new URL(u, base).href; } catch(e){ return u; }
}
function buildJsonLd(board, lang, posts){
  const I = board.i18n[lang], url = urlFor(board, lang), cb = CRUMB[lang] || CRUMB.vi;
  const blogPost = posts.map(p => {
    const d = pick(p, lang);
    return { '@type':'BlogPosting', headline:d.title, datePublished:p.meta.dateiso,
      description:d.excerpt, inLanguage:lang, url:postUrl(board, p, lang),
      image: absUrl(p.meta.image, board.baseUrl) || board.ogImage,
      author:{ '@type':'Person', name:'Phạm Duy Kha (Bin)' },
      publisher:{ '@type':'Organization', name:'MERUVA',
        logo:{ '@type':'ImageObject', url:'https://meruva.vn/logo-full.png' } } };
  });
  const blog = { '@context':'https://schema.org', '@type':'Blog', name:I.blogName,
    description:I.blogDesc, url, inLanguage:lang, blogPost };
  const crumb = { '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement:[
    { '@type':'ListItem', position:1, name:cb.home, item:'https://meruva.vn' + mainPath(lang, '') },
    { '@type':'ListItem', position:2, name:cb.news, item:url } ] };
  return '<script type="application/ld+json">\n'+JSON.stringify(blog)+'\n</script>\n' +
         '<script type="application/ld+json">\n'+JSON.stringify(crumb)+'\n</script>';
}

/* ── build 1 bảng tin ──────────────────────────────────────── */
function buildBoard(slug, template, dbPosts){
  const dir = path.join(CONTENT, slug);
  const board = JSON.parse(fs.readFileSync(path.join(dir, 'board.json'), 'utf8'));
  const postsDir = path.join(dir, 'posts');
  const files = fs.readdirSync(postsDir).filter(f => f.endsWith('.post'));

  /* Gộp bài .post local + bài đã xuất bản từ database.
     Trùng slug/id → bài database thắng (nguồn mới nhất). */
  const byId = new Map();
  files.forEach(f => {
    const p = parsePost(fs.readFileSync(path.join(postsDir, f), 'utf8'));
    byId.set(p.meta.id, p);
  });
  let fromDb = 0;
  (dbPosts || []).forEach(row => {
    if ((row.board || 'tin-tong-hop') !== slug) return;
    if (!row.slug) return;
    byId.set(row.slug, dbRowToPost(row));
    fromDb++;
  });

  const slugs = new Set();
  const posts = Array.from(byId.values())
    .sort((a, b) => (b.meta.dateiso || '').localeCompare(a.meta.dateiso || ''))
    .filter(p => {
      let s = slugify(p.meta.id);
      if (!s || RESERVED.has(s)){ console.log('   ⚠ bỏ qua bài có id không dùng được: "'+p.meta.id+'"'); return false; }
      while (slugs.has(s)) s += '-2';
      slugs.add(s); p.meta.slug = s;
      return true;
    });

  const outDir = path.resolve(ROOT, board.outDir || '.');
  console.log('\n📰 Bảng tin: '+slug+'  ('+posts.length+' bài · '+fromDb+' từ database)');

  board.languages.forEach(lang => {
    const I = board.i18n[lang];
    if (!I){ console.log('   ⚠ thiếu cấu hình i18n cho "'+lang+'" trong board.json'); return; }

    let html = template;
    const map = {
      '%LANG%':          lang,
      '%OG_LOCALE%':     I.ogLocale,
      '%PAGE_TITLE%':    esc(I.pageTitle),
      '%META_DESC%':     esc(I.metaDesc),
      '%OG_DESC%':       esc(I.ogDesc || I.metaDesc),
      '%OG_IMAGE%':      board.ogImage,
      '%CANONICAL%':     urlFor(board, lang),
      '%HREFLANG%':      buildHreflang(board),
      '%JSONLD%':        buildJsonLd(board, lang, posts),
      '%KICKER%':        I.kicker,
      '%TITLE_HTML%':    I.titleHtml,
      '%INTRO_HTML%':    I.introHtml,
      '%BACK_LABEL%':    I.backLabel,
      '%FOOTER_HTML%':   I.footerHtml,
      '%CLOSE_LABEL%':   esc(I.closeLabel),
      '%LANG_SWITCHER%': buildLangSwitcher(board, lang),
      '%FEAT%':          buildFeat(board, posts, lang),
      '%BAR%':           buildBar(board, posts, lang),
      '%LIST%':          buildList(board, posts, lang),
      '%FILTER_ARIA%':   esc((I.ui || {}).filterAria || 'Filter'),
      '%OG_TYPE%':       'website',
      '%UI_JSON%':       JSON.stringify(I.ui || {}).replace(/</g, '\\u003c'),
      '%NAV_ALL%':       esc((I.ui || {}).navAll || 'News'),
      '%NAV_HOME%':      esc((I.ui || {}).navHome || 'Home'),
      '%BRAND_SUB%':     esc((I.ui || {}).brandSub || 'News')
    };
    Object.keys(map).forEach(k => { html = replaceAll(html, k, map[k]); });

    if (lang !== 'vi') html = localizeLinks(html, lang, board);
    const outPath = path.join(outDir, fileFor(board, lang));
    fs.writeFileSync(outPath, html, 'utf8');

    const missing = posts.filter(p => pick(p, lang).missing).length;
    const note = missing ? '  ⚠ '+missing+' bài chưa dịch (tạm dùng tiếng Việt)' : '';
    console.log('   ✓ '+path.relative(ROOT, outPath)+note);
  });

  buildPostPages(board, posts, template, outDir);
  return { slug, board, posts };
}

/* ── TRANG RIÊNG CỦA TỪNG BÀI ─────────────────────────────────
   Dùng lại _template.html (head, header, footer), thay phần giữa
   <!-- PAGE:START --> … <!-- PAGE:END --> bằng nội dung bài và bỏ
   news.js. Thư mục bài cũ không còn trong danh sách thì bị xoá.      */
const POST_MARK = '<!-- meruva:post-page -->';

function cut(html, a, b, val){
  const i = html.indexOf(a), j = html.indexOf(b);
  if (i < 0 || j < i) throw new Error('_template.html thiếu mốc ' + a + ' / ' + b);
  return html.slice(0, i) + val + html.slice(j + b.length);
}

function postHreflang(board, p){
  const links = board.languages.map(l =>
    '<link rel="alternate" hreflang="'+l+'" href="'+postUrl(board, p, l)+'">');
  links.push('<link rel="alternate" hreflang="x-default" href="'+postUrl(board, p, 'en')+'">');
  return links.join('\n');
}

function postSwitcher(board, current){
  const label = { vi:'VI', en:'EN', ja:'JA' };
  return board.languages.map(l => {
    const active = l===current ? ' lang-active' : '';
    return '        <a class="lang-btn'+active+'" data-lang="'+l+'" hreflang="'+l+
      '" href="'+postFile(l)+'"'+(l===current?' aria-current="page"':'')+'>'+label[l]+'</a>';
  }).join('\n');
}

function postJsonLd(board, p, lang, d){
  const I = board.i18n[lang], url = postUrl(board, p, lang), cb = CRUMB[lang] || CRUMB.vi;
  const art = { '@context':'https://schema.org', '@type':'BlogPosting', headline:d.title,
    description:d.excerpt, datePublished:p.meta.dateiso, dateModified:p.meta.dateiso,
    inLanguage:lang, url, mainEntityOfPage:url,
    image: absUrl(p.meta.image, board.baseUrl) || board.ogImage,
    author:{ '@type':'Person', name:'Phạm Duy Kha (Bin)' },
    publisher:{ '@type':'Organization', name:'MERUVA',
      logo:{ '@type':'ImageObject', url:'https://meruva.vn/logo-full.png' } },
    isPartOf:{ '@type':'Blog', name:I.blogName, url:urlFor(board, lang) } };
  const crumb = { '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement:[
    { '@type':'ListItem', position:1, name:cb.home, item:'https://meruva.vn' + mainPath(lang, '') },
    { '@type':'ListItem', position:2, name:cb.news, item:urlFor(board, lang) },
    { '@type':'ListItem', position:3, name:d.title, item:url } ] };
  const j = o => JSON.stringify(o).replace(/</g, '\\u003c');
  return '<script type="application/ld+json">\n'+j(art)+'\n</script>\n' +
         '<script type="application/ld+json">\n'+j(crumb)+'\n</script>';
}

function relatedPosts(posts, p){
  const g = GROUP[p.meta.accent] || 'other';
  const others = posts.filter(q => q !== p);
  const same = others.filter(q => (GROUP[q.meta.accent] || 'other') === g);
  return same.concat(others.filter(q => same.indexOf(q) < 0)).slice(0, 3);
}

function postMain(board, posts, p, lang, d){
  const I = board.i18n[lang], ui = I.ui || {}, m = p.meta;
  const base = sitePath(board.baseUrl);
  /* trong trang bài, h1 là tiêu đề → mục trong bài bắt đầu từ h2 */
  let body = eagerImgs(rebase(d.body, base))
    .replace(/<(\/?)h3\b/gi, '<$1h2').replace(/<(\/?)h4\b/gi, '<$1h3');
  /* mục lục: gắn id cho từng h2, đủ 2 mục trở lên mới hiện */
  const toc = []; const used = {};
  body = body.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi, (all, attrs, inner) => {
    const label = inner.replace(/<[^>]+>/g, '').trim();
    let id = (attrs.match(/\sid="([^"]+)"/) || [])[1] || slugify(label) || 'muc';
    if (used[id]) id += '-' + (++used[id]); else used[id] = 1;
    toc.push({ id, label });
    return /\sid="/.test(attrs) ? all : '<h2 id="'+id+'"'+attrs+'>'+inner+'</h2>';
  });
  const T = POST_UI[lang] || POST_UI.en;
  const tocHtml = toc.length >= 2 ? '      <nav class="post-toc" aria-label="'+esc(T.toc)+'"><b>'+esc(T.toc)+'</b><ol>' +
    toc.map(t => '<li><a href="#'+esc(t.id)+'">'+esc(t.label)+'</a></li>').join('') + '</ol></nav>\n' : '';
  const shareUrl = 'https://meruva.vn' + sitePath(postUrl(board, p, lang));
  const shareHtml = '      <div class="post-share"><span>'+esc(T.share)+'</span>' +
    '<button type="button" class="chip" data-copy="'+esc(shareUrl)+'" data-done="'+esc(T.copied)+'">'+esc(T.copy)+'</button>' +
    '<a class="chip" href="https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareUrl)+'" target="_blank" rel="noopener">Facebook</a>' +
    '<a class="chip" href="mailto:?subject='+encodeURIComponent(d.title)+'&amp;body='+encodeURIComponent(shareUrl)+'">Email</a></div>\n';
  const img = m.image ? rebase(' src="'+esc(m.image)+'"', base) : '';
  const link = fixLink(m.link);
  const acc = /^[\w-]+$/.test(m.accent || '') ? m.accent : 'news';
  const more = relatedPosts(posts, p).map(q => {
    const e = pick(q, lang);
    return '        <a class="nw-card ac-'+esc(/^[\w-]+$/.test(q.meta.accent||'') ? q.meta.accent : 'news')+'" href="'+esc(sitePath(postUrl(board, q, lang)))+'">\n' +
      '          <span class="nw-meta"><span class="nw-br">'+esc(q.meta.brand || 'MERUVA')+'</span>' +
        '<time datetime="'+esc(q.meta.dateiso || '')+'">'+esc(q.meta.date || '')+'</time></span>\n' +
      '          <span class="nw-t">'+esc(e.title)+'</span>\n' +
      '          <span class="nw-x">'+esc(e.excerpt)+'</span>\n' +
      '        </a>';
  }).join('\n');
  return POST_MARK + '\n' +
    '<main id="main">\n' +
    '  <article class="sec post-page ac-'+esc(acc)+'">\n' +
    '    <div class="wrap post-wrap">\n' +
    '      <a class="post-back" href="'+esc(sitePath(urlFor(board, lang)))+'">← '+esc(ui.navAll || 'News')+'</a>\n' +
    '      <p class="post-k"><span class="nw-br">'+esc(m.brand || 'MERUVA')+'</span>' +
      (m.brandsub ? ' · '+esc(m.brandsub) : '') +
      ' · <time datetime="'+esc(m.dateiso || '')+'">'+esc(m.date || '')+'</time>' +
      ' · '+readMin(d.body, lang)+' '+esc(ui.min || 'min')+'</p>\n' +
    '      <h1 class="post-h1">'+esc(d.title)+'</h1>\n' +
    '      <p class="lead post-lead">'+esc(d.excerpt)+'</p>\n' +
    (img ? '      <img class="post-cover"'+img+' alt="'+esc(m.imagealt || d.title)+'">\n' : '') +
    tocHtml +
    '      <div class="art-content">\n'+body+'\n      </div>\n' +
    shareHtml +
    (link ? '      <p class="post-cta"><a class="btn btn-primary" href="'+esc(link)+'">'+esc(ui.explore || 'Explore')+' '+esc(m.brand || 'MERUVA')+' →</a></p>\n' : '') +
    '    </div>\n' +
    '  </article>\n' +
    (more ? '  <section class="sec post-more">\n    <div class="wrap">\n      <h2>'+esc(MORE[lang] || MORE.en)+'</h2>\n      <div class="nw-grid">\n'+more+'\n      </div>\n    </div>\n  </section>\n' : '') +
    '</main>';
}

const POST_UI = {
  vi: { toc:'Trong bài này', share:'Chia sẻ', copy:'Sao chép link', copied:'Đã chép ✓' },
  en: { toc:'In this article', share:'Share', copy:'Copy link', copied:'Copied ✓' },
  ja: { toc:'この記事の内容', share:'共有', copy:'リンクをコピー', copied:'コピーしました ✓' }
};

function buildPostPages(board, posts, template, outDir){
  const keep = new Set(posts.map(p => p.meta.slug));
  fs.readdirSync(outDir, { withFileTypes:true }).forEach(e => {
    if (!e.isDirectory() || keep.has(e.name) || RESERVED.has(e.name)) return;
    const f = path.join(outDir, e.name, 'index.html');
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8').indexOf(POST_MARK) >= 0){
      fs.rmSync(path.join(outDir, e.name), { recursive:true, force:true });
      console.log('   🗑 xoá trang bài cũ: '+e.name+'/');
    }
  });

  posts.forEach(p => {
    const dir = path.join(outDir, p.meta.slug);
    fs.mkdirSync(dir, { recursive:true });
    board.languages.forEach(lang => {
      const I = board.i18n[lang]; if (!I) return;
      const d = pick(p, lang);
      let html = cut(template, '<!-- PAGE:START -->', '<!-- PAGE:END -->', postMain(board, posts, p, lang, d));
      html = cut(html, '<!-- NEWSJS:START -->', '<!-- NEWSJS:END -->', '');
      html = cut(html, '<!-- NEWSJS2:START -->', '<!-- NEWSJS2:END -->', '');
      const title = d.title + ' · MERUVA';
      const ogImg = absUrl(p.meta.image, board.baseUrl) || board.ogImage;
      const map = {
        '%LANG%':          lang,
        '%OG_LOCALE%':     I.ogLocale,
        '%OG_TYPE%':       'article',
        '%PAGE_TITLE%':    esc(title),
        '%META_DESC%':     esc(d.excerpt),
        '%OG_DESC%':       esc(d.excerpt),
        '%OG_IMAGE%':      esc(ogImg),
        '%CANONICAL%':     postUrl(board, p, lang),
        '%HREFLANG%':      postHreflang(board, p),
        '%JSONLD%':        postJsonLd(board, p, lang, d),
        '%FOOTER_HTML%':   I.footerHtml,
        '%LANG_SWITCHER%': postSwitcher(board, lang),
        '%NAV_HOME%':      esc((I.ui || {}).navHome || 'Home'),
        '%BRAND_SUB%':     esc((I.ui || {}).brandSub || 'News')
      };
      Object.keys(map).forEach(k => { html = replaceAll(html, k, map[k]); });
      if (lang !== 'vi') html = localizeLinks(html, lang, board);
      fs.writeFileSync(path.join(dir, postFile(lang)), html, 'utf8');
    });
  });
  console.log('   ✓ '+posts.length+' trang bài riêng (× '+board.languages.length+' ngôn ngữ)');
}

/* ── SITEMAP: ghi các trang bài vào /sitemap.xml ──────────────
   Thay phần giữa <!-- POSTS:START --> … <!-- POSTS:END -->.        */
const SITEMAP_FILE = path.join(ROOT, '..', 'sitemap.xml');
function injectSitemap(results){
  if (!fs.existsSync(SITEMAP_FILE)) return;
  let xml = fs.readFileSync(SITEMAP_FILE, 'utf8');
  const A = '<!-- POSTS:START -->', B = '<!-- POSTS:END -->';
  const a = xml.indexOf(A), b = xml.indexOf(B);
  if (a < 0 || b < a){ console.log('⚠ sitemap.xml thiếu mốc POSTS:START/END — bỏ qua'); return; }
  const out = [];
  results.forEach(r => r.posts.forEach(p => {
    const alt = r.board.languages.map(l =>
      '    <xhtml:link rel="alternate" hreflang="'+l+'" href="'+postUrl(r.board, p, l)+'"/>')
      .concat('    <xhtml:link rel="alternate" hreflang="x-default" href="'+postUrl(r.board, p, 'en')+'"/>').join('\n');
    r.board.languages.forEach(l => {
      out.push('  <url>\n    <loc>'+postUrl(r.board, p, l)+'</loc>' +
        (p.meta.dateiso ? '<lastmod>'+esc(p.meta.dateiso)+'</lastmod>' : '') +
        '<priority>'+(l === 'vi' ? '0.7' : '0.5')+'</priority>\n'+alt+'\n  </url>');
    });
  }));
  xml = xml.slice(0, a) + A + '\n' + out.join('\n') + '\n  ' + B + xml.slice(b + B.length);
  fs.writeFileSync(SITEMAP_FILE, xml, 'utf8');
  console.log('\n🗺  sitemap.xml: '+out.length+' URL bài viết');
}

/* ── TIN MỚI TRÊN TRANG CHỦ ────────────────────────────────────
   Lấy HOME_COUNT bài mới nhất của bảng tin chính, chèn vào index.html
   giữa hai mốc <!-- NEWS:START --> … <!-- NEWS:END -->:
     • thẻ bài tĩnh tiếng Việt  → Google đọc được, chạy cả khi tắt JS
     • khối JSON 3 ngôn ngữ      → /assets/site.js vẽ lại khi khách đổi ngôn ngữ
   Netlify chạy build.js mỗi lần deploy nên trang chủ luôn khớp bài mới. */
const HOME_FILE  = path.join(ROOT, '..', 'index.html');
const HOME_BOARD = 'tin-tong-hop';
const HOME_COUNT = 3;

function homeItems(res, lang){
  return res.posts.slice(0, HOME_COUNT).map(p => {
    const d = pick(p, lang), m = p.meta;
    return { id: m.id, title: d.title, excerpt: d.excerpt, date: m.date || '',
      dateISO: m.dateiso || '', brand: m.brand || 'MERUVA', accent: m.accent || 'news',
      tag: d.tag || '', url: sitePath(postUrl(res.board, p, lang)) };
  });
}

function homeCard(it, i){
  return '        <a class="nw-card'+(i===0?' nw-lead':'')+' ac-'+esc(it.accent)+'" href="'+esc(it.url)+'">\n' +
    '          <span class="nw-meta"><span class="nw-br">'+esc(it.brand)+'</span>' +
      '<time datetime="'+esc(it.dateISO)+'">'+esc(it.date)+'</time></span>\n' +
    '          <span class="nw-t">'+esc(it.title)+'</span>\n' +
    '          <span class="nw-x">'+esc(it.excerpt)+'</span>\n' +
    '        </a>';
}

function injectHome(res){
  if (!res || !fs.existsSync(HOME_FILE)) return;
  let html = fs.readFileSync(HOME_FILE, 'utf8');
  const A = '<!-- NEWS:START -->', B = '<!-- NEWS:END -->';
  const a = html.indexOf(A), b = html.indexOf(B);
  if (a < 0 || b < a){ console.log('⚠ index.html thiếu mốc NEWS:START/END — bỏ qua tin trang chủ'); return; }
  const nl = html.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
  const data = {};
  res.board.languages.forEach(l => { data[l] = homeItems(res, l); });
  const block = [
    A,
    '      <script type="application/json" id="news-data">' +
      JSON.stringify(data).replace(/</g, '\\u003c') + '</script>',
    '      <div class="nw-grid" id="newsGrid">',
    homeItems(res, 'vi').map(homeCard).join('\n'),
    '      </div>',
    '      ' + B
  ].join('\n').split('\n').join(nl);
  html = html.slice(0, a) + block + html.slice(b + B.length);
  fs.writeFileSync(HOME_FILE, html, 'utf8');
  console.log('\n🏠 Trang chủ: đã cập nhật ' + data.vi.length + ' tin mới nhất');
}


/* ── TRANG CHÍNH EN / JA TĨNH ───────────────────────────────────
   Từ bản tiếng Việt (/, /cafe/, /nha-o/) sinh /en/… và /ja/…:
   thay nội dung [data-i18n] và thuộc tính [data-i18n-attr] bằng bản
   dịch trong assets/i18n/<trang>.js + chuỗi chung trong site.js.
   Google đọc được cả 3 ngôn ngữ; khách không phải chờ JS dịch.
   Đồng thời sinh lại dữ liệu FAQPage từ câu hỏi đang hiển thị.     */
const vm = require('vm');
const SITE = path.join(ROOT, '..');
const MAIN_PAGES = [
  { file: 'index.html',       sub: '',       dict: 'home.js'  },
  { file: 'cafe/index.html',  sub: 'cafe/',  dict: 'cafe.js'  },
  { file: 'nha-o/index.html', sub: 'nha-o/', dict: 'nha-o.js' }
];
const MAIN_LANGS = ['vi', 'en', 'ja'];
const OG_LOCALE = { vi: 'vi_VN', en: 'en_US', ja: 'ja_JP' };
function mainPath(lang, sub){ return (lang === 'vi' ? '/' : '/' + lang + '/') + sub; }

function loadCommon(){
  const js = fs.readFileSync(path.join(SITE, 'assets', 'site.js'), 'utf8');
  const m = js.match(/var COMMON = (\{[\s\S]*?\n  \});/);
  if (!m) throw new Error('site.js: không tìm thấy COMMON');
  return vm.runInNewContext('(' + m[1] + ')');
}
function loadPageDict(file){
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(SITE, 'assets', 'i18n', file), 'utf8'), ctx);
  return ctx.window.I18N_PAGE || {};
}

/* vị trí thẻ đóng khớp với thẻ mở (đếm thẻ cùng tên lồng nhau) */
function matchClose(html, tag, from){
  const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'gi');
  re.lastIndex = from; let depth = 1, m;
  while ((m = re.exec(html))){
    if (m[1]) { if (--depth === 0) return m.index; }
    else if (!/\/>$/.test(m[0])) depth++;
  }
  return -1;
}

function translateHtml(html, d){
  /* thuộc tính */
  html = html.replace(/<[a-zA-Z][^>]*\sdata-i18n-attr="([^"]+)"[^>]*>/g, (tagStr, spec) => {
    let t = tagStr;
    spec.split(';').forEach(pair => {
      const i = pair.indexOf(':'); if (i < 0) return;
      const attr = pair.slice(0, i).trim(), key = pair.slice(i + 1).trim();
      if (!attr || d[key] == null) return;
      const val = String(d[key]).replace(/"/g, '&quot;');
      const re = new RegExp('(\\s' + attr + '=")[^"]*(")');
      t = re.test(t) ? t.replace(re, (_, a, b) => a + val + b) : t.replace(/\s*>$/, ' ' + attr + '="' + val + '">');
    });
    return t;
  });
  /* nội dung */
  const open = /<([a-zA-Z][\w-]*)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>/g;
  let out = '', pos = 0, m;
  while ((m = open.exec(html))){
    const tag = m[1], key = m[2], start = m.index + m[0].length;
    const end = matchClose(html, tag, start);
    if (end < 0) continue;
    if (d[key] == null) continue;
    out += html.slice(pos, start) + d[key];
    pos = end; open.lastIndex = end;
  }
  return out + html.slice(pos);
}

function faqJsonLd(html){
  const qa = [];
  const re = /<details>\s*<summary[^>]*>([\s\S]*?)<\/summary>\s*<div class="ans"[^>]*>([\s\S]*?)<\/div>\s*<\/details>/g;
  let m;
  const txt = h => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  while ((m = re.exec(html))) qa.push({ '@type':'Question', name: txt(m[1]),
    acceptedAnswer: { '@type':'Answer', text: txt(m[2]) } });
  if (!qa.length) return '';
  return '<script type="application/ld+json" id="ld-faq">' +
    JSON.stringify({ '@context':'https://schema.org', '@type':'FAQPage', mainEntity: qa }).replace(/</g, '\\u003c') +
    '</script>';
}
function setFaq(html){
  /* bỏ khối FAQPage cũ (viết tay hoặc lần build trước), chèn khối mới trước </head> */
  html = html.replace(/<script type="application\/ld\+json"[^>]*>\s*\{"@context":"https:\/\/schema\.org","@type":"FAQPage"[\s\S]*?<\/script>\n?/g, '');
  const ld = faqJsonLd(html);
  return ld ? html.replace('</head>', ld + '\n</head>') : html;
}

/* link nội bộ trong bản EN/JA trỏ sang trang cùng ngôn ngữ */
function localizeLinks(html, lang, newsBoard){
  return html.replace(/<a\b[^>]*>/g, tagStr => {
    if (/class="[^"]*lang-btn/.test(tagStr)) return tagStr;
    return tagStr.replace(/\shref="(\/[^"]*)"/, (all, u) => {
      const hash = u.indexOf('#') >= 0 ? u.slice(u.indexOf('#')) : '', p = u.replace(/#.*$/, '');
      let n = null;
      if (p === '/' || p === '') n = mainPath(lang, '');
      else if (p === '/cafe/' || p === '/nha-o/') n = mainPath(lang, p.slice(1));
      else if (p === '/tin-tuc/') n = sitePath(urlFor(newsBoard, lang));
      else if (/^\/tin-tuc\/[a-z0-9-]+\/$/.test(p)) n = p + postFile(lang);
      return n ? ' href="' + n + hash + '"' : all;
    });
  });
}

function buildMainPages(newsRes){
  const common = loadCommon();
  MAIN_PAGES.forEach(pg => {
    const srcPath = path.join(SITE, pg.file);
    let vi = fs.readFileSync(srcPath, 'utf8');
    vi = setFaq(vi);
    fs.writeFileSync(srcPath, vi, 'utf8');
    const page = loadPageDict(pg.dict);
    MAIN_LANGS.filter(l => l !== 'vi').forEach(lang => {
      const d = Object.assign({}, common[lang] || {}, page[lang] || {});
      let html = translateHtml(vi, d);
      const url = 'https://meruva.vn' + mainPath(lang, pg.sub);
      html = html.replace('<html lang="vi"', '<html lang="' + lang + '"')
        .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + url + '">')
        .replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + url + '">')
        .replace(/<meta property="og:locale" content="[^"]*">/, '<meta property="og:locale" content="' + OG_LOCALE[lang] + '">');
      if (d.page_title) {
        html = html.replace(/<title>[^<]*<\/title>/, '<title>' + d.page_title.replace(/&(?!amp;)/g, '&amp;') + '</title>')
          .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(d.page_title.replace(/&amp;/g, '&')) + '">');
      }
      if (d.meta_desc) html = html.replace(/<meta property="og:description" content="[^"]*">/,
        '<meta property="og:description" content="' + esc(d.meta_desc.replace(/&amp;/g, '&')) + '">');
      /* tin mới trên trang chủ: thẻ theo ngôn ngữ */
      if (newsRes && pg.file === 'index.html') {
        html = html.replace(/(<div class="nw-grid" id="newsGrid">)[\s\S]*?(\n\s*<\/div>\s*\n\s*<!-- NEWS:END -->)/,
          (_, a, b) => a + '\n' + homeItems(newsRes, lang).map(homeCard).join('\n') + b);
      }
      /* mô tả trong JSON-LD (Organization / LocalBusiness…) theo ngôn ngữ trang */
      if (d.meta_desc) html = html.replace(/(<script type="application\/ld\+json">[\s\S]*?"description":")[^"]*(")/,
        (_, a, b) => a + d.meta_desc.replace(/&amp;/g, '&').replace(/"/g, '\\"') + b);
      html = localizeLinks(html, lang, newsRes.board);
      html = setFaq(html);
      html = html.replace(/(<a class="lang-btn) ?(on)?("[^>]*data-lang="(\w+)"[^>]*)>/g, (all, a, _on, rest, l) =>
        a + (l === lang ? ' on' : '') + rest.replace(/\saria-current="page"/, '') + (l === lang ? ' aria-current="page"' : '') + '>');
      const out = path.join(SITE, lang, pg.sub, 'index.html');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, html, 'utf8');
    });
  });
  console.log('\n🌐 Trang chính: đã sinh ' + MAIN_PAGES.length * (MAIN_LANGS.length - 1) + ' trang EN/JA tĩnh (/en/, /ja/)');
}

/* ── chạy toàn bộ ──────────────────────────────────────────── */
async function main(){
  const template = fs.readFileSync(TEMPLATE, 'utf8');
  const boards = fs.readdirSync(CONTENT, { withFileTypes:true })
    .filter(d => d.isDirectory())
    .map(d => d.name);
  if (!boards.length){ console.log('Không tìm thấy bảng tin nào trong content/'); return; }
  const dbPosts = await fetchDbPosts();
  console.log('☁ Bài đã xuất bản từ database: ' + dbPosts.length);
  const results = boards.map(slug => buildBoard(slug, template, dbPosts));
  injectHome(results.find(r => r && r.slug === HOME_BOARD));
  injectSitemap(results.filter(Boolean));
  buildMainPages(results.find(r => r && r.slug === HOME_BOARD));
  console.log('\n✅ Xong. Đã sinh HTML tĩnh cho '+boards.length+' bảng tin.\n');
}
main();
