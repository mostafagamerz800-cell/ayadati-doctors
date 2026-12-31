/* Booking without an account.
   The app asks a visitor to sign in before it shows a clinic's times. This sends that visitor to
   the standalone booking page instead — doctor, days, times, name and phone, then the turn — and
   leaves a signed-in patient exactly where they are, on the path they already use.

   It keys off what the app itself renders, not off a guess about the session: the sign-in line
   «سجّل الدخول للحجز» only appears for a visitor the app considers signed out. When that line is
   on screen, tapping «احجز مع الطبيب» goes straight to the booking page; when it is not, this
   script does nothing at all. */
(function () {
  if (window.__ayaBookNoAccount) return;
  window.__ayaBookNoAccount = 1;

  var CTA = /احجز مع الطبيب|احجز في هذه العيادة/;
  var WALL = /سجّل الدخول للحجز|سجل الدخول للحجز/;
  var pending = 0;

  // #/directory/<clinicId>?doctor=<doctorId>
  function idsFrom(text) {
    var m = String(text || '').match(/#\/directory\/([A-Za-z0-9_-]{3,})[^#]*?[?&]doctor=([A-Za-z0-9_-]{3,})/);
    if (m) return {clinic: m[1], doctor: m[2]};
    m = String(text || '').match(/#\/directory\/([A-Za-z0-9_-]{3,})/);
    if (m) return {clinic: m[1], doctor: ''};
    return null;
  }

  function wallOnScreen() {
    var nodes = document.querySelectorAll('strong,b,em,h1,h2,h3,h4,p,div,span,a,button');
    for (var i = 0; i < nodes.length; i++) {
      var t = (nodes[i].textContent || '').trim();
      if (t && t.length < 40 && WALL.test(t)) return nodes[i];
    }
    return null;
  }

  function go(ids) {
    if (!ids) return false;
    var q = '/book.html?clinic=' + encodeURIComponent(ids.clinic);
    if (ids.doctor) q += '&doctor=' + encodeURIComponent(ids.doctor);
    location.assign(q);
    return true;
  }

  // The clinic page's booking panel asks a visitor to sign in. Replace that ask with the booking
  // itself: the panel keeps its title and the visit price, and the sign-in line and the portal
  // button give way to one button that opens the booking page for this doctor.
  function button(ids) {
    var wall = wallOnScreen();
    if (!wall) return;
    var host = wall.closest ? wall.closest('.aya-empty') : null;
    if (!host) host = wall.parentNode || wall;
    if (!document.getElementById('aya-book-now')) {
      var b = document.createElement('button');
      b.id = 'aya-book-now';
      b.type = 'button';
      b.textContent = 'احجز دلوقتي — من غير حساب';
      b.setAttribute('style', 'display:block;width:100%;margin:2px 0 0;padding:14px 16px;border:0;border-radius:14px;background:#103931;color:#fff;font:700 16px/1.4 Tajawal,system-ui,sans-serif;cursor:pointer;box-shadow:0 10px 24px rgba(16,57,49,.18)');
      b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); go(ids); });
      host.appendChild(b);
    }
    // everything the panel said about signing in goes quiet, including the portal button
    var kids = host.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].id === 'aya-book-now') continue;
      kids[i].style.display = 'none';
    }
  }

  document.addEventListener('click', function (e) {
    var node = e.target;
    for (var i = 0; node && i < 5; i++, node = node.parentNode) {
      if (node.nodeType !== 1) continue;
      if ((node.tagName === 'BUTTON' || node.tagName === 'A') && CTA.test((node.textContent || '').trim())) {
        // The card does not carry the ids; the clinic page it opens does. Remember the tap and
        // follow the app there, then hand the visitor to the booking page.
        pending = Date.now();
        return;
      }
      if (WALL.test((node.textContent || '').trim()) && (node.textContent || '').trim().length < 40) {
        if (go(idsFrom(location.hash))) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
    }
  }, true);

  var seen = 0;

  function tick() {
    var ids = idsFrom(location.hash);
    if (!ids) { pending = 0; seen = 0; return; }
    if (!wallOnScreen()) { pending = 0; seen = 0; return; }
    // The app shows the sign-in line while it is still working out who is looking, then swaps in
    // the times for a signed-in patient. Only act once the ask has stayed on screen for a moment,
    // so a patient on a slow connection is never interrupted mid-load.
    seen++;
    if (seen < 3) return;
    if (pending && Date.now() - pending < 8000) {
      pending = 0;
      go(ids);
      return;
    }
    button(ids);
  }

  setInterval(tick, 700);
  setTimeout(tick, 400);
  window.addEventListener('hashchange', function () { seen = 0; setTimeout(tick, 300); });
})();
