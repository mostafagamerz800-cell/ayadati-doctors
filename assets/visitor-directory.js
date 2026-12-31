/* A visitor gets the doctors directory from one read, without waiting for the app.
   The app opens dozens of live listeners before it draws anything, and on a slow line that is
   a blank screen for a minute. This reads the public directory once, draws it, and steps aside
   the moment the app draws a screen of its own. */
(function () {
  if (window.__ayaVisitorDirectory) return;
  window.__ayaVisitorDirectory = 1;

  var KEY = 'AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo';
  var DB = 'ayadati-halan-site';
  var URL = 'https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/clinicDirectory?pageSize=100&key=' + KEY;
  var panel = null, rows = [], loaded = false;

  function onDirectoryRoute() {
    var h = location.hash || '';
    return h === '' || h === '#' || h === '#/' || h.indexOf('#/directory') === 0;
  }

  function appDrawn() {
    var root = document.getElementById('root');
    if (!root || root.hidden) return false;
    return (root.innerText || '').replace(/\s+/g, '').length > 60;
  }

  var SPECIALTY = {
    'internal-medicine': 'باطنة', 'allergy-immunology': 'حساسية ومناعة', 'pediatrics': 'أطفال',
    'dermatology': 'جلدية', 'cardiology': 'قلب', 'orthopedics': 'عظام', 'ophthalmology': 'رمد',
    'ent': 'أنف وأذن', 'dentistry': 'أسنان', 'gynecology': 'نساء وتوليد', 'neurology': 'مخ وأعصاب',
    'psychiatry': 'نفسية', 'urology': 'مسالك', 'gastroenterology': 'جهاز هضمي', 'endocrinology': 'غدد',
    'chest': 'صدر', 'surgery': 'جراحة', 'family-medicine': 'طب أسرة', 'other': 'تخصص آخر'
  };

  function val(f) {
    if (!f) return '';
    if (f.stringValue != null) return f.stringValue;
    if (f.integerValue != null) return f.integerValue;
    if (f.doubleValue != null) return f.doubleValue;
    if (f.booleanValue != null) return f.booleanValue;
    return '';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function cardHtml(r) {
    var price = r.pricePiastres ? '<span class="vd-price">' + Math.round(r.pricePiastres / 100) + ' ج.م</span>' : '';
    var spec = r.specialtyCustom || SPECIALTY[r.specialtyId] || '';
    var hours = (r.openFrom && r.openTo) ? r.openFrom + ' – ' + r.openTo : '';
    return '<article class="vd-card" data-id="' + esc(r.id) + '">'
      + '<div class="vd-card-top"><span class="vd-avatar">' + esc((r.name || '?').slice(0, 1)) + '</span>'
      + '<div><h3>د. ' + esc(r.name) + '</h3>' + (spec ? '<p class="vd-spec">' + esc(spec) + '</p>' : '') + '</div>' + price + '</div>'
      + (r.address ? '<p class="vd-addr">' + esc(r.address) + '</p>' : '')
      + (hours ? '<p class="vd-hours">' + esc(hours) + '</p>' : '')
      + '<div class="vd-actions"><a class="vd-book" href="book.html?clinic=' + encodeURIComponent(r.id) + '">احجز دلوقتي</a>'
      + '<a class="vd-more" href="#/directory/' + encodeURIComponent(r.id) + '">الملف</a></div>'
      + '</article>';
  }

  function render(filter) {
    var q = (filter || '').trim();
    var list = rows.filter(function (r) {
      if (!q) return true;
      var hay = (r.name + ' ' + (r.specialtyCustom || '') + ' ' + (r.specialtyId || '') + ' ' + (r.address || '')).toLowerCase();
      return hay.indexOf(q.toLowerCase()) !== -1;
    });
    var box = panel.querySelector('#vd-list');
    if (!list.length) {
      box.innerHTML = '<p class="vd-empty">' + (rows.length ? 'مفيش طبيب بالاسم ده.' : 'مفيش أطباء مسجّلين لسه.') + '</p>';
      return;
    }
    box.innerHTML = list.map(cardHtml).join('');
  }

  function build() {
    panel = document.createElement('div');
    panel.id = 'aya-visitor-directory';
    panel.setAttribute('dir', 'rtl');
    panel.innerHTML = '<div class="vd-shell">'
      + '<header class="vd-head"><div><p class="vd-kicker">دليل الأطباء</p><h2>اعثر على طبيبك</h2></div>'
      + '<button type="button" class="vd-close" aria-label="فتح التطبيق">فتح التطبيق</button></header>'
      + '<div class="vd-search"><input id="vd-q" type="search" placeholder="اسم الطبيب أو المنطقة" aria-label="ابحث عن طبيب"></div>'
      + '<div id="vd-list" class="vd-list"><p class="vd-empty">بنجيب الأطباء…</p></div>'
      + '</div>';
    document.body.appendChild(panel);
    panel.querySelector('#vd-q').addEventListener('input', function (e) { render(e.target.value); });
    panel.querySelector('.vd-close').addEventListener('click', function () {
      hide();
      location.hash = '#/';
      if (window.__ayaVisitorDismissed !== undefined) return;
      window.__ayaVisitorDismissed = true;
    });
  }

  function show() {
    if (appDrawn()) { hide(); return; }
    if (!onDirectoryRoute()) { hide(); return; }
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
    fetch(URL).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http')); }).then(function (d) {
      rows = (d.documents || []).map(function (doc) {
        var f = doc.fields || {};
        return {
          id: val(f.id) || (doc.name || '').split('/').pop(),
          name: val(f.name), address: val(f.address),
          specialtyId: val(f.specialtyId), specialtyCustom: val(f.specialtyCustom),
          openFrom: val(f.openFrom), openTo: val(f.openTo),
          pricePiastres: Number(val(f.pricePiastres) || 0)
        };
      }).filter(function (r) { return r.name; });
      if (panel) render(panel.querySelector('#vd-q').value);
    }).catch(function () {
      loaded = false;
      if (panel) panel.querySelector('#vd-list').innerHTML = '<p class="vd-empty">تعذّر تحميل الدليل. جرّب تحديث الصفحة.</p>';
    });
  }

  var css = document.createElement('style');
  css.textContent = ''
    + '#aya-visitor-directory{position:fixed;inset:0;z-index:9997;background:#f3f2ea;overflow:auto;display:none;font-family:Tajawal,system-ui,-apple-system,sans-serif;color:#16322c}'
    + '#aya-visitor-directory .vd-shell{max-width:960px;margin:0 auto;padding:18px 16px 40px}'
    + '#aya-visitor-directory .vd-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:6px 0 16px}'
    + '#aya-visitor-directory .vd-kicker{margin:0;color:#0f7b4f;font-weight:800;font-size:.8rem;letter-spacing:.02em}'
    + '#aya-visitor-directory h2{margin:4px 0 0;font-size:1.35rem;line-height:1.35;color:#103931}'
    + '#aya-visitor-directory .vd-close{flex:0 0 auto;border:0;border-radius:999px;background:#103931;color:#fff;font:inherit;font-weight:700;padding:9px 16px;cursor:pointer}'
    + '#aya-visitor-directory .vd-search input{width:100%;box-sizing:border-box;border:1px solid #e2e7e0;border-radius:14px;background:#fff;padding:12px 16px;font:inherit;color:#16322c}'
    + '#aya-visitor-directory .vd-list{display:grid;gap:12px;margin-top:14px}'
    + '@media(min-width:760px){#aya-visitor-directory .vd-list{grid-template-columns:1fr 1fr}}'
    + '#aya-visitor-directory .vd-card{background:#fff;border:1px solid #e6ebe4;border-radius:18px;padding:14px 16px}'
    + '#aya-visitor-directory .vd-card-top{display:flex;align-items:center;gap:10px}'
    + '#aya-visitor-directory .vd-avatar{width:44px;height:44px;border-radius:14px;background:#e8f5ee;color:#0f7b4f;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.2rem}'
    + '#aya-visitor-directory h3{margin:0;font-size:1.05rem;color:#103931}'
    + '#aya-visitor-directory .vd-spec{margin:2px 0 0;font-size:.82rem;color:#5b6b66}'
    + '#aya-visitor-directory .vd-price{margin-inline-start:auto;background:#fdf6e3;color:#8a5a00;border-radius:999px;padding:5px 12px;font-weight:800;font-size:.85rem}'
    + '#aya-visitor-directory .vd-addr,#aya-visitor-directory .vd-hours{margin:10px 0 0;font-size:.86rem;color:#5b6b66}'
    + '#aya-visitor-directory .vd-actions{display:flex;gap:10px;margin-top:12px}'
    + '#aya-visitor-directory .vd-book{flex:1;text-align:center;background:#103931;color:#fff;text-decoration:none;border-radius:12px;padding:11px;font-weight:800}'
    + '#aya-visitor-directory .vd-more{text-align:center;border:1px solid #d7ded6;color:#10352c;text-decoration:none;border-radius:12px;padding:11px 16px;font-weight:700}'
    + '#aya-visitor-directory .vd-empty{color:#5b6b66;font-size:.9rem}';
  document.head.appendChild(css);

  function tick() {
    if (appDrawn()) { hide(); return; }
    if (onDirectoryRoute()) { show(); load(); }
    else hide();
  }
  window.addEventListener('hashchange', function () { setTimeout(tick, 120); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { tick(); setTimeout(tick, 900); });
  else { tick(); setTimeout(tick, 900); }
  setInterval(tick, 2000);
})();
