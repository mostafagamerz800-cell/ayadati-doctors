/* Clinic tools: a discreet way into the screen controller from the pages a clinic uses,
   and the removal of the Arabic/English pill.

   The button only appears for a signed-in account that belongs to a clinic, and only on
   #/doctor, #/dashboard and #/reception. On a sign-in screen, for a patient, or anywhere else
   it is not there at all. Loaded after the app; deleting this file and its tag puts the app
   back exactly as it was. */
(function () {
  var CONTROLLER = '/preview/controller.html';
  var PROJECT = 'ayadati-halan-site';
  var ROUTES = ['#/doctor', '#/dashboard', '#/reception'];
  var BTN_ID = 'clinic-screen-tools';
  var clinicCache = {};   // uid -> true / false / 'unknown'

  function route() {
    var h = location.hash || '';
    for (var i = 0; i < ROUTES.length; i++) if (h.indexOf(ROUTES[i]) === 0) return ROUTES[i];
    return '';
  }

  // The app keeps its session in Firebase's own localStorage entry. Reading it tells us whether
  // somebody is signed in, and gives us the token to ask whether that account has a clinic.
  function session() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('firebase:authUser:') !== 0) continue;
        var v = JSON.parse(localStorage.getItem(k) || 'null');
        if (!v || !v.uid) return null;
        var sts = v.stsTokenManager || {};
        if (sts.expirationTime && Number(sts.expirationTime) < Date.now()) return null;
        return { uid: v.uid, token: sts.accessToken || '' };
      }
    } catch (e) {}
    return null;
  }

  function hasClinic(s, done) {
    if (clinicCache[s.uid] === true || clinicCache[s.uid] === false) return done(clinicCache[s.uid]);
    if (!s.token) return done(true);              // signed in, cannot ask: leave it to the route
    var url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT +
      '/databases/(default)/documents/users/' + encodeURIComponent(s.uid);
    fetch(url, { headers: { Authorization: 'Bearer ' + s.token } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (doc) {
        var id = doc && doc.fields && doc.fields.clinicId && doc.fields.clinicId.stringValue;
        clinicCache[s.uid] = id ? true : false;
        done(!!id);
      })
      .catch(function () { clinicCache[s.uid] = 'unknown'; done(true); });
  }

  function killLang() {
    var el = document.getElementById('pf-lang-toggle');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    var others = document.querySelectorAll('[data-lang-toggle]');
    for (var i = 0; i < others.length; i++) if (others[i].parentNode) others[i].parentNode.removeChild(others[i]);
  }

  function removeButton() {
    var b = document.getElementById(BTN_ID);
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  function addButton() {
    if (document.getElementById(BTN_ID)) return;
    var a = document.createElement('a');
    a.id = BTN_ID;
    a.href = CONTROLLER;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'شاشة العيادة';
    a.setAttribute('dir', 'rtl');
    a.setAttribute('style', [
      'position:fixed', 'inset-inline-start:14px', 'bottom:96px', 'z-index:8400',
      'display:inline-flex', 'align-items:center', 'gap:6px',
      'padding:10px 14px', 'border-radius:999px',
      'background:#103931', 'color:#f4efe2', 'text-decoration:none',
      'font-family:"IBM Plex Sans Arabic","Segoe UI",Tahoma,sans-serif',
      'font-size:.82rem', 'font-weight:600', 'box-shadow:0 6px 18px rgba(16,57,49,.28)'
    ].join(';'));
    document.body.appendChild(a);
  }

  function sync() {
    killLang();
    if (!route()) { removeButton(); return; }
    var s = session();
    if (!s) { removeButton(); return; }          // signed out: never on a sign-in screen
    hasClinic(s, function (ok) { if (ok) addButton(); else removeButton(); });
  }

  window.addEventListener('hashchange', function () { setTimeout(sync, 60); });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(sync, 400); });
  setTimeout(sync, 1200);
  setInterval(sync, 2500);                        // sign-in happens without a route change

  var obs = new MutationObserver(function () {
    killLang();
    if (!route() || !session()) { if (document.getElementById(BTN_ID)) removeButton(); }
  });
  obs.observe(document.body, { childList: true, subtree: true });
})();
