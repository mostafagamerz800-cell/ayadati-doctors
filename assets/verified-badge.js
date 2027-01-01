/* «موثّق» on a doctor's static page (/d/<slug>/).
   The page is generated HTML with no app around it, so the badge is fetched from the same public
   card the directory reads. The clinic id is taken from the booking link the page already carries.
   Nothing is shown for a clinic the reviewer has not approved, and the syndicate number is never
   printed here. */
(function () {
  if (window.__ayaBadgePage) return;
  window.__ayaBadgePage = 1;
  var KEY = (window.PF_ENV && window.PF_ENV.key) || 'AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo';
  var DB = 'ayadati-halan-site';

  function clinicId() {
    var a = document.querySelector('a[href*="book.html?clinic="]');
    if (!a) return '';
    var m = /[?&]clinic=([^&]+)/.exec(a.getAttribute('href') || '');
    return m ? decodeURIComponent(m[1]) : '';
  }

  function label(when) {
    var t = 'موثّق — تحققنا من قيد النقابة';
    if (when > 0) {
      try { t += ' · ' + new Date(when).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) {}
    }
    return t;
  }

  function place(when) {
    if (document.querySelector('.aya-verified-badge')) return;
    var host = document.querySelector('h1') || document.querySelector('header h2');
    if (!host) return;
    var sp = document.createElement('span');
    sp.className = 'aya-verified-badge';
    sp.textContent = label(when);
    sp.setAttribute('style', 'display:inline-flex;align-items:center;gap:4px;margin-inline-start:8px;padding:2px 10px;border-radius:999px;background:#f4ecd6;color:#7a5a13;border:1px solid #e4d6ac;font:700 11.5px/1.9 Tajawal,system-ui,sans-serif;vertical-align:middle;white-space:nowrap');
    host.appendChild(sp);
  }

  var id = clinicId();
  if (!id) return;
  fetch('https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/clinicDirectory/' + encodeURIComponent(id) + '?key=' + KEY)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      var f = (j && j.fields) || null;
      if (!f || !f.verified || f.verified.booleanValue !== true) return;
      var when = (f.verifiedAt && f.verifiedAt.integerValue != null) ? Number(f.verifiedAt.integerValue) : 0;
      place(when);
    })
    .catch(function () {});
})();
