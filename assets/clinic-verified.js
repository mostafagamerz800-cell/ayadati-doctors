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

  function badge() {
    var b = document.createElement('span');
    b.className = 'aya-verified-badge';
    b.setAttribute('style', 'display:inline-flex;align-items:center;gap:4px;margin-inline-start:6px;padding:1px 9px;border-radius:999px;background:#f4ecd6;color:#7a5a13;border:1px solid #e4d6ac;font:700 11.5px/1.9 Tajawal,system-ui,sans-serif;vertical-align:middle;white-space:nowrap');
    b.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg><span>موثّق</span>';
    return b;
  }
  function syndicate(reg, light) {
    var p = document.createElement('p');
    p.className = 'aya-syndicate-number';
    p.setAttribute('style', 'margin:6px 0 0;font:500 12.5px/1.8 Tajawal,system-ui,sans-serif;color:' + (light ? '#cfe0d8' : '#5c6f66'));
    p.textContent = 'رقم القيد بالنقابة: ' + reg;
    return p;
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
        if (cat) cat.appendChild(badge());
      }
      var reg = regNumber(f);
      if (reg && !document.querySelector('.aya-syndicate-number')) {
        var h1 = host.querySelector('h1');
        if (h1) h1.insertAdjacentElement('afterend', syndicate(reg, true));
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
          if (isVerified(f) && cat && !cat.querySelector('.aya-verified-badge')) cat.appendChild(badge());
          var reg = regNumber(f);
          if (reg && !card.querySelector('.aya-syndicate-number')) {
            var top = card.querySelector('.aya-card-top');
            if (top) top.insertAdjacentElement('afterend', syndicate(reg));
          }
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
