/* A visitor gets the doctors directory from one read, without waiting for the app.
   The app opens dozens of live listeners before it draws anything, and on a slow line that is a
   blank screen for a minute. This draws the app's own directory — same header, same hero, same
   controls and cards, using the app's class names and its exact values — and steps aside the
   moment the app draws a screen of its own. */
(function () {
  if (window.__ayaVisitorDirectory) return;
  window.__ayaVisitorDirectory = 1;

  var KEY = 'AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo';
  var DB = 'ayadati-halan-site';
  var URL = 'https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/clinicDirectory?pageSize=100&key=' + KEY;
  /* the price lives on the doctor document, which is public: the same source book.html reads */
  var DOCS_URL = 'https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/doctorDirectory?pageSize=200&key=' + KEY;
  var panel = null, rows = [], loaded = false, menuOpen = false;
  var ratings = {};   /* clinicId -> {count, avg} */

  function loadRatings(id) {
    if (ratings[id]) return;
    ratings[id] = { count: 0, avg: 0 };
    fetch('https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/clinics/'
      + encodeURIComponent(id) + '/ratings?key=' + KEY + '&pageSize=100')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var docs = (d && d.documents) || [];
        var sum = 0, n = 0;
        docs.forEach(function (doc) {
          var v = Number((doc.fields && doc.fields.stars && doc.fields.stars.integerValue) || 0);
          if (v > 0) { sum += v; n++; }
        });
        ratings[id] = { count: n, avg: n ? sum / n : 0 };
        if (panel) render(panel.querySelector('#vd-q').value);
      }).catch(function () {});
  }

  var SPECIALTY = {
    'internal-medicine': 'باطنة', 'allergy-immunology': 'حساسية ومناعة', 'pediatrics': 'أطفال',
    'dermatology': 'جلدية', 'cardiology': 'قلب', 'orthopedics': 'عظام', 'ophthalmology': 'رمد',
    'ent': 'أنف وأذن', 'dentistry': 'أسنان', 'gynecology': 'نساء وتوليد', 'neurology': 'مخ وأعصاب',
    'psychiatry': 'نفسية', 'urology': 'مسالك', 'gastroenterology': 'جهاز هضمي', 'endocrinology': 'غدد',
    'chest': 'صدر', 'surgery': 'جراحة', 'family-medicine': 'طب أسرة', 'other': 'تخصص آخر'
  };

  function onDirectoryRoute() {
    var path = location.pathname;
    if (path !== '/' && path !== '/index.html') return false; /* the visitor directory lives at the site root only */
    var h = location.hash || '';
    /* The site root is the doctor's front page: how it works, pricing, the FAQ, the footer.
       It must stay readable. The directory has its own route and never covers the landing. */
    return h.indexOf('#/directory') === 0;
  }

  /* The overlay must not step aside until the app has drawn a screen of its own. A character
     count in #root is not that: a half-drawn app passes it and the person sees a blank or
     broken screen in the gap. The app's own boot shell is the honest signal - it hides itself
     only from show(), which runs when the app has mounted and its styles are ready. */
  function appDrawn() {
    var root = document.getElementById('root');
    if (!root || root.hidden) return false;
    var shell = document.getElementById('clinic-boot');
    if (shell && !shell.hidden) return false;            /* the app is still on its boot screen */
    var staticBoot = document.getElementById('aya-boot-static');
    if (staticBoot && staticBoot.offsetParent !== null) return false;
    if ((root.innerText || '').replace(/\s+/g, '').length < 60) return false;
    /* a real screen has visible structure, not just text */
    var screen = root.querySelector('header, nav, main, section, .app-menu-button, .portal, .page, .wrap');
    if (!screen) return false;
    var r = screen.getBoundingClientRect();
    return r.width >= 40 && r.height >= 40;
  }

  function val(f) {
    if (!f) return '';
    if (f.stringValue != null) return f.stringValue;
    if (f.integerValue != null) return f.integerValue;
    if (f.doubleValue != null) return f.doubleValue;
    return '';
  }

  // Western digits everywhere: an address typed as «شارع ١٠» prints as «شارع 10».
  function latnDigits(s) {
    return String(s == null ? '' : s).replace(/[\u0660-\u0669]/g, function (c) {
      return String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(c));
    });
  }
  function esc(s) {
    return latnDigits(String(s == null ? '' : s)).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function starsHtml(id) {
    var r = ratings[id] || { count: 0, avg: 0 };
    // No rating line on a listing until there is a rating. Once a doctor has one, the approved
    // capsule renders in its place - the capsule is the only thing that ever shows here.
    if (!r.count) return '';
    // «الختم الرقيق»: a cream capsule with a hairline gold border, one gold star, the score and a
    // hairline divider, then the count. 22 px tall, 3x8 padding, radius 999.
    var star = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" style="display:block"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" fill="#d3a63a" stroke="#ae8735" stroke-width="1.1"/></svg>';
    return '<p class="vd-capsule"><span class="vd-cap-star">' + star + '</span>'
      + '<b>' + r.avg.toFixed(1) + '</b><i></i>'
      + '<span class="vd-cap-count">' + window.__ar(r.count) + ' تقييم</span></p>';
  }

  function nearestSlot(r) {
    if (!r.openFrom || !r.openTo) return '';
    var now = new Date();
    var step = Number(r.slotMinutes || 20);
    function mins(t) { var p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
    var open = mins(r.openFrom), close = mins(r.openTo);
    var cur = now.getHours() * 60 + now.getMinutes();
    var start = Math.max(open, Math.ceil((cur + 5) / step) * step);
    if (start + step <= close) return 'أقرب موعد اليوم ' + pad(Math.floor(start / 60)) + ':' + pad(start % 60);
    return 'أقرب موعد غدًا ' + pad(Math.floor(open / 60)) + ':' + pad(open % 60);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // The verification claim is the badge and its date, never the syndicate number.
  function verifiedBadge(r) {
    if (!r.verified) return '';
    var label = 'موثّق — تحققنا من قيد النقابة';
    if (r.verifiedAt > 0) {
      try {
        label += ' · ' + new Date(r.verifiedAt).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
      } catch (e) {}
    }
    return '<span class="aya-verified-badge" style="display:inline-flex;align-items:center;gap:4px;margin-inline-start:6px;padding:1px 9px;border-radius:999px;background:#f4ecd6;color:#7a5a13;border:1px solid #e4d6ac;font:700 11px/1.9 Tajawal,system-ui,sans-serif;vertical-align:middle;white-space:nowrap">' + esc(label) + '</span>';
  }

  function cardHtml(r) {
    var spec = r.specialtyCustom || SPECIALTY[r.specialtyId] || '';
    var hours = (r.openFrom && r.openTo) ? r.openFrom + ' – ' + r.openTo : '';
    var slot = nearestSlot(r);
    var price = r.pricePiastres ? '<span class="vd-price">الكشف ' + Math.round(r.pricePiastres / 100) + ' ج.م</span>' : '';
    var initial = (r.name || '?').trim().slice(0, 1);
    return '<article class="clinic-card directory-card">'
      + '<a class="vd-card-link" href="book.html?clinic=' + encodeURIComponent(r.id) + '">'
      + '<div class="aya-card-top">'
      + '<span class="aya-avatar">' + esc(initial) + '</span>'
      + '<div class="aya-card-title"><h2>د. ' + esc(r.name) + verifiedBadge(r) + '</h2>'
      + (spec ? '<p>' + esc(spec) + '</p>' : '') + '</div>'
      + '</div>'
      + price
      + '<dl class="aya-card-facts">'
      + (r.address ? '<div><dt>العنوان</dt><dd>' + esc(r.address) + '</dd></div>' : '')
      + (hours ? '<div><dt>المواعيد</dt><dd class="ltr">' + esc(hours) + '</dd></div>' : '')
      + (slot ? '<div><dt>الحجز</dt><dd>' + esc(slot) + '</dd></div>' : '')
      + '</dl>'
      + '</a>'
      + '<div class="directory-actions">'
      + '<a class="clinic-button primary" href="book.html?clinic=' + encodeURIComponent(r.id) + '">احجز مع الطبيب</a>'
      + ((window.__AYA_DOCTOR_SLUGS || {})[r.id] ? '<a class="clinic-button secondary" href="/d/' + (window.__AYA_DOCTOR_SLUGS || {})[r.id] + '/">صفحة الطبيب</a>' : '')
      + '</div>'
      + '</article>';
  }

  function render(filter) {
    var q = (filter || '').trim();
    var list = rows.filter(function (r) {
      if (!q) return true;
      var hay = (r.name + ' ' + (SPECIALTY[r.specialtyId] || '') + ' ' + (r.specialtyCustom || '') + ' ' + (r.address || '')).toLowerCase();
      return hay.indexOf(q.toLowerCase()) !== -1;
    });
    var box = panel.querySelector('#vd-list');
    box.innerHTML = list.length
      ? list.map(cardHtml).join('')
      : '<p class="directory-empty">' + (rows.length ? 'لا يوجد طبيب بهذا الاسم.' : 'لا يوجد أطباء مسجّلون حتى الآن.') + '</p>';
    var count = panel.querySelector('#vd-count');
    if (count) count.textContent = list.length ? list.length + ' طبيب' : '';
  }

  function build() {
    panel = document.createElement('div');
    panel.id = 'aya-visitor-directory';
    panel.setAttribute('dir', 'rtl');
    panel.innerHTML = ''
      + '<header class="vd-appbar">'
      +   '<a class="vd-brand" href="#/directory"><img src="/assets/wordmark.svg" alt="عيادتي حالًا" width="118" height="30" style="display:block"><small>دليل الأطباء</small></a>'
      +   '<div class="vd-actions">'
      +     '<button type="button" class="vd-icon" id="vd-menu" aria-label="القائمة" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/></svg></button>'
      +     '<button type="button" class="vd-icon" id="vd-moon" aria-label="الوضع الليلي"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg></button>'
      +     '<button type="button" class="vd-icon" id="vd-bell" aria-label="الإشعارات"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg></button>'
      +   '</div>'
      + '</header>'
      + '<nav class="vd-sheet" id="vd-sheet" hidden>'
      +   '<a href="#/patient">فتح التطبيق</a>'
      +   '<a href="#/directory">دليل الأطباء</a>'
      +   '<a href="#/join">سجّل عيادتك</a>'
      +   '<a href="#/portal">دخول الأطباء</a>'
      + '</nav>'
      + '<div class="aya-directory"><div class="directory-container">'
      +   '<section class="aya-directory-hero">'
      +     '<span class="directory-eyebrow">دليل الأطباء</span>'
      +     '<h1>اعثر على طبيبك</h1>'
      +     '<p>اختر التخصص أو اكتب اسم الطبيب أو المنطقة، واحجز في الصفحة نفسها.</p>'
      +     '<div class="vd-hero-actions">'
      +       '<button type="button" class="vd-cta" id="vd-find">اعثر على طبيب واحجز</button>'
      +       '<a class="vd-ghost" href="#/patient">افتح التطبيق</a>'
      +     '</div>'
      +     '<div class="vd-hero-controls">'
      +       '<label class="vd-search"><input id="vd-q" type="search" placeholder="اسم الطبيب أو المنطقة" aria-label="ابحث عن طبيب"><span class="vd-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg></span></label>'
      +       '<div class="vd-select-wrap"><select id="vd-spec" aria-label="التخصص">'
      +         '<option value="">كل التخصصات</option>'
      +         '<option value="internal-medicine">باطنة</option>'
      +         '<option value="pediatrics">أطفال</option>'
      +         '<option value="dermatology">جلدية</option>'
      +         '<option value="dentistry">أسنان</option>'
      +         '<option value="allergy-immunology">حساسية ومناعة</option>'
      +         '<option value="cardiology">قلب</option>'
      +         '<option value="orthopedics">عظام</option>'
      +         '<option value="ophthalmology">رمد</option>'
      +         '<option value="ent">أنف وأذن</option>'
      +         '<option value="gynecology">نساء وتوليد</option>'
      +         '<option value="other">تخصص آخر</option>'
      +       '</select></div>'
      +     '</div>'
      +     '<button type="button" class="vd-open-chip" id="vd-open" aria-pressed="false">مفتوح الآن</button>'
      +   '</section>'
      +   '<p class="directory-count" id="vd-count"></p>'
      +   '<div class="aya-doctor-grid" id="vd-list"><p class="directory-empty">جارٍ تحميل قائمة الأطباء…</p></div>'
      + '</div></div>';
    document.body.appendChild(panel);

    panel.querySelector('#vd-q').addEventListener('input', function (e) { render(e.target.value); });
    panel.querySelector('#vd-menu').addEventListener('click', function () {
      menuOpen = !menuOpen;
      var sheet = panel.querySelector('#vd-sheet');
      sheet.hidden = !menuOpen;
      this.setAttribute('aria-expanded', menuOpen ? 'true' : 'false');
    });
    panel.querySelector('#vd-find').addEventListener('click', function () {
      var q = panel.querySelector('#vd-q');
      if (q) q.focus();
      var list = panel.querySelector('#vd-list');
      if (list) list.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    panel.querySelector('#vd-spec').addEventListener('change', function (e) {
      panel.querySelector('#vd-q').value = '';
      rowsFilter(e.target.value, openOnly);
    });
    panel.querySelector('#vd-open').addEventListener('click', function () {
      var on = this.getAttribute('aria-pressed') === 'true';
      this.setAttribute('aria-pressed', on ? 'false' : 'true');
      rowsFilter(panel.querySelector('#vd-spec').value, !on);
    });
    /* The bell is a real door: it opens the notifications screen, which is part of the app.
       The app is not loaded on the directory route, so the click is what fetches it. */
    var bell = panel.querySelector('#vd-bell');
    if (bell) bell.addEventListener('click', function () { location.hash = '#/notifications'; });
  }

  var specFilter = '', openOnly = false;
  function isOpenNow(r) {
    if (!r.openFrom || !r.openTo) return true;
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    function toMin(t) { var p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
    return mins >= toMin(r.openFrom) && mins <= toMin(r.openTo);
  }
  function rowsFilter(spec, open) {
    specFilter = spec; openOnly = !!open;
    var list = rows.filter(function (r) {
      if (spec && r.specialtyId !== spec) return false;
      if (openOnly && !isOpenNow(r)) return false;
      return true;
    });
    var box = panel.querySelector('#vd-list');
    box.innerHTML = list.length ? list.map(cardHtml).join('') : '<p class="directory-empty">لا يوجد أطباء في هذا التخصص حتى الآن.</p>';
    var count = panel.querySelector('#vd-count');
    if (count) count.textContent = list.length ? list.length + ' طبيب' : '';
  }

  function show() {
    if (!window.__vdOpen && (appDrawn() || !onDirectoryRoute())) { hide(); return; }
    if (!panel) build();
    panel.style.display = 'block';
    var boot = document.getElementById('aya-boot-static');
    if (boot) boot.hidden = true;
  }

  function hide() {
    if (panel) panel.style.display = 'none';
  }

  function load() {
    if (loaded) return;
    loaded = true;
    var prices = {};
    var pricesReady = fetch(DOCS_URL).then(function (r) { return r.ok ? r.json() : { documents: [] }; }).then(function (d) {
      (d.documents || []).forEach(function (doc) {
        var f = doc.fields || {};
        var cid = val(f.clinicId);
        var p = f.pricePiastres && f.pricePiastres.integerValue != null ? Number(f.pricePiastres.integerValue)
          : (f.pricePiastres && f.pricePiastres.doubleValue != null ? Number(f.pricePiastres.doubleValue) : null);
        if (cid && p != null && !prices[cid]) prices[cid] = p;
      });
    }).catch(function () {});
    Promise.all([fetch(URL).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http')); }), pricesReady]).then(function (res) {
      var d = res[0];
      rows = (d.documents || []).map(function (doc) {
        var f = doc.fields || {};
        var id = val(f.id) || (doc.name || '').split('/').pop();
        return {
          id: id,
          name: val(f.name), address: val(f.address),
          specialtyId: val(f.specialtyId), specialtyCustom: val(f.specialtyCustom),
          openFrom: val(f.openFrom), openTo: val(f.openTo),
          pricePiastres: prices[id] || null,
          verified: !!(f.verified && f.verified.booleanValue === true),
          verifiedAt: (f.verifiedAt && f.verifiedAt.integerValue != null) ? Number(f.verifiedAt.integerValue) : 0,
          test: !!(f.test && f.test.booleanValue === true) || !!(f.hidden && f.hidden.booleanValue === true)
        };
      }).filter(function (r) { return r.name && !r.test; });
      if (panel) { if (specFilter || openOnly) rowsFilter(specFilter, openOnly); else render(panel.querySelector('#vd-q').value); }
    }).catch(function () {
      loaded = false;
      if (panel) panel.querySelector('#vd-list').innerHTML = '<p class="directory-empty">تعذّر تحميل الدليل. يُرجى تحديث الصفحة.</p>';
    });
  }

  var css = document.createElement('style');
  css.textContent = ''
    + '#aya-visitor-directory{position:fixed;inset:0;z-index:9997;background:#f5f7f2;overflow:auto;display:none;font-family:Tajawal,system-ui,-apple-system,sans-serif;color:#173c34}'
    /* header — same shape as the app's: white bar, hairline bottom, brand on the right, actions on the left */
    + '#aya-visitor-directory .vd-appbar{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:14px 5%;background:#fffefa;border-bottom:1px solid #dbe6dc;position:sticky;top:0;z-index:2}'
    + '#aya-visitor-directory .vd-brand{display:flex;flex-direction:column;text-decoration:none;color:#173c34;font-weight:700;font-size:20px;line-height:1.25}'
    + '#aya-visitor-directory .vd-brand small{font-weight:700;font-size:12px;color:#48635a}'
    + '#aya-visitor-directory .vd-actions{display:flex;align-items:center;gap:10px}'
    + '#aya-visitor-directory .vd-icon{width:40px;height:40px;border-radius:12px;border:1px solid #dbe6dc;background:#f5f7f2;color:#173c34;font:inherit;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center}'
    + '#aya-visitor-directory .vd-sheet{position:absolute;top:64px;left:5%;z-index:3;background:#fffefa;border:1px solid #dbe6dc;border-radius:18px;box-shadow:0 18px 40px rgba(16,57,49,.12);padding:8px;min-width:200px}'
    + '#aya-visitor-directory .vd-sheet a{display:block;padding:11px 14px;border-radius:12px;color:#173c34;text-decoration:none;font-weight:700}'
    + '#aya-visitor-directory .vd-sheet a:hover{background:#f5f7f2}'
    /* the app's directory: same container, hero, controls, grid */
    + '#aya-visitor-directory .directory-container{width:min(100% - 32px,1150px);max-width:1150px;margin-inline:auto;padding:0}'
    + '#aya-visitor-directory .aya-directory-hero{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:11px;min-height:180px;margin-top:16px;padding:clamp(21px,4vw,48px);border-radius:32px;background:linear-gradient(125deg,#103931,#1e5f50);color:#fffefa;position:relative;overflow:hidden}'
    + '#aya-visitor-directory .aya-directory-hero h1{margin:8px 0 7px;font-size:clamp(2rem,5.4vw,4rem);font-weight:700;line-height:1.14;color:inherit}'
    + '#aya-visitor-directory .aya-directory-hero p{margin:0;color:#e4efe5}'
    + '#aya-visitor-directory .directory-eyebrow{display:inline-flex;align-items:center;margin:0 0 7px;padding:3px 10px;border-radius:999px;background:#e5efe3;color:#246353;font-size:.76rem;font-weight:700}'
    + '#aya-visitor-directory .vd-hero-controls{display:flex;flex-wrap:wrap;gap:10px;width:100%;margin-top:14px}'
    + '#aya-visitor-directory .vd-search{position:relative;display:block;flex:1 1 260px;min-width:0;margin:0}'
    + '#aya-visitor-directory .vd-select-wrap{flex:0 1 220px;min-width:0}'
    + '#aya-visitor-directory .vd-select-wrap select{width:100%;box-sizing:border-box;min-height:48px;border:1px solid #dfe6e1;border-radius:16px;background:#fff;color:#173c34;font:inherit;font-size:.95rem;font-weight:700;padding:0 14px;appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'16\' height=\'16\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2348635a\' stroke-width=\'2\' stroke-linecap=\'round\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:left 14px center}'
    + '#aya-visitor-directory .vd-hero-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}'
    + '#aya-visitor-directory .vd-cta{min-height:48px;border:0;border-radius:14px;background:#e5bc62;color:#10221f;font:inherit;font-weight:800;padding:0 22px;cursor:pointer}'
    + '#aya-visitor-directory .vd-ghost{display:inline-flex;align-items:center;min-height:48px;border-radius:14px;padding:0 20px;color:#fffefa;text-decoration:none;font-weight:700;border:1px solid rgba(255,255,255,.45)}'
    + '#aya-visitor-directory .vd-price{display:inline-block;width:max-content;align-self:flex-start;margin-top:10px;background:#fdf6e3;color:#8a5a00;border-radius:999px;padding:5px 12px;font-weight:800;font-size:.85rem}'
    + '#aya-visitor-directory .vd-rating{margin:8px 0 0;font-size:.84rem;color:#48635a}'
    + '#aya-visitor-directory .vd-rating span span{color:#d8cfba}'
    + '#aya-visitor-directory .vd-rating span span svg{width:14px;height:14px;display:inline-block;vertical-align:-2px}'
    + '#aya-visitor-directory .vd-rating span span.on svg{fill:currentColor}'
    + '#aya-visitor-directory .vd-rating span span.on{color:#e5bc62}'
    + '#aya-visitor-directory .vd-rating-empty{font-size:.8rem}'
    + '#aya-visitor-directory .vd-open-chip{align-self:flex-start;min-height:44px;border:1px solid rgba(255,255,255,.45);background:rgba(255,255,255,.12);color:#fffefa;border-radius:999px;padding:0 18px;font:inherit;font-weight:700;cursor:pointer;margin-top:10px}'
    + '#aya-visitor-directory .vd-open-chip[aria-pressed="true"]{background:#e5bc62;border-color:#e5bc62;color:#10221f}'
    + '#aya-visitor-directory .vd-search-icon{position:absolute;inset-inline-start:14px;top:50%;transform:translateY(-50%);color:#48635a;display:flex}'
    + '#aya-visitor-directory .vd-search input{border:1px solid #dfe6e1;border-radius:16px;padding:14px 16px;padding-inline-start:44px;font:inherit;font-size:.95rem;background:#fff;width:100%;box-sizing:border-box;color:#173c34}'
        + '#aya-visitor-directory .directory-count{font-size:.8rem;margin:14px 0 10px;color:#48635a}'
    + '#aya-visitor-directory .aya-doctor-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));justify-content:stretch;gap:12px;margin:0 0 40px}'
    + '#aya-visitor-directory .vd-card-link{display:block;color:inherit;text-decoration:none}'
    + '#aya-visitor-directory .directory-card{background:#fffefa;border:0;border-radius:24px;box-shadow:0 8px 28px #214f4510;padding:16px 15px 15px}'
    + '#aya-visitor-directory .aya-card-top{display:flex;align-items:center;gap:11px}'
    + '#aya-visitor-directory .aya-avatar{width:44px;height:44px;border-radius:14px;background:#e5efe3;color:#246353;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.2rem;flex:0 0 auto}'
    + '#aya-visitor-directory .aya-card-title h2{margin:2px 0 0;font-size:1.06rem;line-height:1.35;color:#173c34}'
    + '#aya-visitor-directory .aya-card-title p{margin:1px 0 0;font-size:.85rem;color:#48635a}'
    + '#aya-visitor-directory .aya-card-facts{display:grid;gap:5px;margin:10px 0 0;padding-top:10px;border-top:1px solid #dbe6dc}'
    + '#aya-visitor-directory .aya-card-facts div{display:flex;justify-content:space-between;gap:10px}'
    + '#aya-visitor-directory .aya-card-facts dt{color:#48635a;font-size:.8rem}'
    + '#aya-visitor-directory .aya-card-facts dd{margin:0;font-size:.86rem;color:#173c34;text-align:left}'
    + '#aya-visitor-directory .aya-card-facts .ltr{direction:ltr;unicode-bidi:isolate}'
    + '#aya-visitor-directory .directory-card p.vd-capsule{display:inline-flex;width:auto;max-width:100%;align-self:flex-start;justify-self:start;align-items:center;gap:6px;height:22px;box-sizing:border-box;padding:3px 8px;border-radius:999px;border:1px solid rgba(174,135,53,.36);background:#fdf8ec;margin:7px 0 0;line-height:1}'
    + '#aya-visitor-directory .vd-capsule b{font-size:12px;font-weight:700;color:#173B36;line-height:1}'
    + '#aya-visitor-directory .vd-capsule i{display:block;width:1px;height:8px;background:rgba(174,135,53,.42)}'
    + '#aya-visitor-directory .vd-capsule .vd-cap-count{font-size:9.5px;font-weight:600;color:#7C8C85;line-height:1}'
    + '#aya-visitor-directory .vd-cap-star{display:flex;align-items:center}'
    + '#aya-visitor-directory .directory-actions{display:flex;gap:8px;margin-top:12px}'
    + '#aya-visitor-directory .clinic-button{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-height:46px;border-radius:14px;padding:0 16px;text-decoration:none;font-weight:700;border:1px solid #dbe6dc;background:#fffefa;color:#173c34}'
    + '#aya-visitor-directory .clinic-button.primary{flex:1;background:#e5bc62;border-color:#e5bc62;color:#10221f}'
    + '#aya-visitor-directory .directory-empty{margin:6px 0 40px;color:#48635a;font-size:.92rem}'
    + '@media(max-width:600px){#aya-visitor-directory .aya-directory-hero{border-radius:20px;gap:0;min-height:0;padding:13px 15px 15px;margin-top:12px}'
    + '#aya-visitor-directory .aya-directory-hero h1{margin:4px 0 0;font-size:1.62rem}'
    + '#aya-visitor-directory .aya-directory-hero p{margin-top:4px;font-size:.84rem;line-height:1.35}'
    + '#aya-visitor-directory .directory-container{width:calc(100% - 24px)}}';
  document.head.appendChild(css);

  /* The doctor's landing is a finished page, not a stuck app. Nothing may sit over it:
     not the directory, and not the app's own boot screen, which only the app can dismiss. */
  function marketingShown() {
    var mk = document.getElementById('marketing-site');
    return !!(mk && mk.offsetParent !== null);
  }
  /* The patient door on the front page opens the directory in place. It does not use the hash:
     the app loads on the landing too, and it normalises an unknown route back to the root,
     which would throw the visitor out of the directory the moment they opened it. */
  /* The boot screen belongs to the app. On the directory route the app is not loaded at all,
     so nothing else would ever dismiss it: the directory does it as soon as it draws. */
  function hideBoot() {
    var b = document.getElementById('aya-boot-static');
    if (b && !b.hidden) { b.hidden = true; b.style.display = 'none'; }
  }
  window.__ayaOpenDirectory = function () {
    window.__vdOpen = 1;
    show(); load();
    return false;
  };
  function tick() {
    if (window.__vdOpen) { show(); load(); hideBoot(); return; }
    if (appDrawn()) { hide(); return; }
    if (onDirectoryRoute()) { show(); load(); hideBoot(); return; }
    hide();
    if (marketingShown()) {
      var boot = document.getElementById('aya-boot-static');
      if (boot && !boot.hidden) boot.hidden = true;
    }
  }
  window.addEventListener('hashchange', function () { setTimeout(tick, 120); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { tick(); setTimeout(tick, 900); });
  else { tick(); setTimeout(tick, 900); }
  setInterval(tick, 2000);
})();
