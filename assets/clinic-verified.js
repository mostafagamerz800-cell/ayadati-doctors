/* «موثّق» and the syndicate number, on the directory card and on the clinic's own page.
   Both read clinicDirectory, the public copy of a clinic, so a visitor sees them with no account.
   Nothing is shown for a clinic the reviewer has not approved. */
(function () {
  if (window.__ayaVerified) return;
  window.__ayaVerified = 1;
  var KEY = (window.PF_ENV && window.PF_ENV.key) || 'AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo';
  var DB = 'ayadati-halan-site';
  var cache = {};

  function doc(id) {
    if (!cache[id]) {
      cache[id] = fetch('https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/clinicDirectory/' + encodeURIComponent(id) + '?key=' + KEY)
        .then(function (r) { return r.json(); })
        .then(function (j) { return j && j.fields ? j.fields : null; })
        .catch(function () { return null; });
    }
    return cache[id];
  }
  function isVerified(f) { return !!(f && f.verified && f.verified.booleanValue === true); }
  function regNumber(f) { return (f && f.regNumber && f.regNumber.stringValue) || ''; }

  // The badge is the whole public claim: verified, and when. The syndicate number itself is
  // never printed on a public page.
  function badge(f) {
    var b = document.createElement('span');
    b.className = 'aya-verified-badge';
    b.setAttribute('style', 'display:inline-flex;align-items:center;gap:4px;margin-inline-start:6px;padding:1px 9px;border-radius:999px;background:#f4ecd6;color:#7a5a13;border:1px solid #e4d6ac;font:700 11.5px/1.9 Tajawal,system-ui,sans-serif;vertical-align:middle;white-space:nowrap');
    var when = 0;
    try { when = Number((f && f.verifiedAt && f.verifiedAt.integerValue) || 0); } catch (e) { when = 0; }
    var label = 'موثّق — تحققنا من قيد النقابة';
    if (when > 0) {
      try { label += ' · ' + new Date(when).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) {}
    }
    b.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg><span></span>';
    b.lastChild.textContent = label;
    return b;
  }


  // The site tells a doctor his name will read «د. فلان». Cards and the clinic page print the
  // stored name as it is, so the honorific is added here, and only where it is missing and the
  // name is a person's rather than a clinic's.
  function honorific(el) {
    if (!el) return;
    var t = String(el.textContent || '').trim();
    if (!t || /^د\.?\s/.test(t)) return;
    if (/عيادة|مركز|مستشفى|معمل|صيدلية/.test(t)) return;
    el.textContent = 'د. ' + t;
  }

  function clinicPage(id) {
    doc(id).then(function (f) {
      var host = document.querySelector('.aya-profile-top');
      if (!host || !f) return;
      if (isVerified(f) && !host.querySelector('.aya-verified-badge')) {
        var cat = host.querySelector('.aya-profile-specialty');
        if (cat) cat.appendChild(badge(f));
      }
      honorific(host.querySelector('h1'));
    });
  }

  function directory() {
    var cards = document.querySelectorAll('article.directory-card');
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        var stars = card.querySelector('[id^="stars-"]');
        if (!stars) return;
        var id = String(stars.id).slice(6).split('__')[0];
        if (!id) return;
        doc(id).then(function (f) {
          if (!f) return;
          honorific(card.querySelector('h2'));
          var cat = card.querySelector('.aya-card-category');
          if (isVerified(f) && cat && !cat.querySelector('.aya-verified-badge')) cat.appendChild(badge(f));
        });
      })(cards[i]);
    }
  }

  function run() {
    var hash = location.hash || '';
    var m = /^#\/directory\/([A-Za-z0-9_-]+)/.exec(hash);
    if (m) { clinicPage(m[1]); return; }
    if (/^#\/directory\b/.test(hash)) directory();
  }
  setInterval(run, 1200);
  window.addEventListener('hashchange', function () { setTimeout(run, 300); });
  run();
})();
