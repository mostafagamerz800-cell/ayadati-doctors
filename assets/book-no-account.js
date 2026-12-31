/* Booking without an account.
   The app asks a visitor to sign in before it shows a clinic's times. This sends that visitor to
   the standalone booking page instead — doctor, days, times, name and phone, then the turn — and
   leaves a signed-in patient exactly where they are, on the path they already use.

   It only acts for a visitor with no Firebase session: the moment there is one, this script does
   nothing at all. */
(function () {
  if (window.__ayaBookNoAccount) return;
  window.__ayaBookNoAccount = 1;

  var CTA = /احجز مع الطبيب|احجز في هذه العيادة|سجّل الدخول للحجز|سجل الدخول للحجز/;
  var signedIn = false;

  function hasSession() {
    return new Promise(function (res) {
      try {
        var rq = indexedDB.open('firebaseLocalStorageDb');
        rq.onerror = function () { res(false); };
        rq.onsuccess = function () {
          try {
            var g = rq.result.transaction('firebaseLocalStorage', 'readonly')
              .objectStore('firebaseLocalStorage').getAll();
            g.onsuccess = function () {
              var rows = g.result || [];
              for (var i = 0; i < rows.length; i++) {
                var v = rows[i] && rows[i].value;
                if (v && v.stsTokenManager && v.stsTokenManager.accessToken) { res(true); return; }
              }
              res(false);
            };
            g.onerror = function () { res(false); };
          } catch (e) { res(false); }
        };
      } catch (e) { res(false); }
    });
  }

  // #/directory/<clinicId>?doctor=<doctorId>
  function idsFrom(text) {
    var m = String(text || '').match(/#\/directory\/([A-Za-z0-9_-]{3,})[^#]*?(?:\?|&)doctor=([A-Za-z0-9_-]{3,})/);
    if (m) return {clinic: m[1], doctor: m[2]};
    m = String(text || '').match(/#\/directory\/([A-Za-z0-9_-]{3,})/);
    if (m) return {clinic: m[1], doctor: ''};
    return null;
  }

  function go(ids) {
    if (!ids) return false;
    var q = '/book.html?clinic=' + encodeURIComponent(ids.clinic);
    if (ids.doctor) q += '&doctor=' + encodeURIComponent(ids.doctor);
    location.assign(q);
    return true;
  }

  document.addEventListener('click', function (e) {
    if (signedIn) return;
    var node = e.target;
    var cta = null;
    for (var i = 0; node && i < 6; i++, node = node.parentNode) {
      if (node.nodeType !== 1) continue;
      if (CTA.test(node.textContent || '') && (node.tagName === 'BUTTON' || node.tagName === 'A' || node.getAttribute('role') === 'button')) {
        cta = node; break;
      }
    }
    if (!cta) return;
    // the card's own link carries the ids; the clinic page carries them in the hash
    var a = cta.closest ? cta.closest('a[href*="/directory/"]') : null;
    var ids = idsFrom(a ? a.getAttribute('href') : '') || idsFrom(location.hash);
    if (!ids) return; // not a clinic we can resolve: let the app do what it does
    e.preventDefault();
    e.stopPropagation();
    go(ids);
  }, true);

  // On a clinic page, put a real booking button in front of the sign-in line.
  function paint() {
    if (signedIn) return;
    var ids = idsFrom(location.hash);
    if (!ids) return;
    if (document.getElementById('aya-book-now')) return;
    var nodes = document.querySelectorAll('button, a, div, p');
    var anchor = null;
    for (var i = 0; i < nodes.length; i++) {
      var t = (nodes[i].textContent || '').trim();
      if (t && t.length < 60 && /سجّل الدخول للحجز|سجل الدخول للحجز/.test(t)) { anchor = nodes[i]; break; }
    }
    if (!anchor) return;
    var btn = document.createElement('button');
    btn.id = 'aya-book-now';
    btn.type = 'button';
    btn.textContent = 'احجز دلوقتي — من غير حساب';
    btn.setAttribute('style', 'display:block;width:100%;margin:10px 0 4px;padding:14px 16px;border:0;border-radius:14px;background:#103931;color:#fff;font:700 16px/1.4 Tajawal,system-ui,sans-serif;cursor:pointer;box-shadow:0 10px 24px rgba(16,57,49,.18)');
    btn.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); go(ids); });
    anchor.parentNode.insertBefore(btn, anchor);
  }

  hasSession().then(function (yes) {
    signedIn = yes;
    if (yes) return;
    setInterval(paint, 900);
    setTimeout(paint, 400);
    var mo = null;
    try {
      mo = new MutationObserver(function () { setTimeout(paint, 200); });
      mo.observe(document.documentElement, {childList: true, subtree: true});
    } catch (e) {}
  });
})();
