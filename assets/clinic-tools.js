/* Clinic tools: a discreet way into the screen controller from the pages a clinic uses.
   Loaded after the app. It only adds one small button on the doctor, dashboard and reception
   routes, and it removes the language pill wherever the app puts it. Nothing else is touched,
   and deleting this file and its tag puts the app back exactly as it was. */
(function () {
  var CONTROLLER = '/preview/controller.html';
  var ROUTES = ['#/doctor', '#/dashboard', '#/reception'];
  var BTN_ID = 'clinic-screen-tools';

  function route() {
    var h = location.hash || '';
    for (var i = 0; i < ROUTES.length; i++) {
      if (h.indexOf(ROUTES[i]) === 0) return ROUTES[i];
    }
    return '';
  }

  function killLang() {
    var el = document.getElementById('pf-lang-toggle');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    var others = document.querySelectorAll('[data-lang-toggle]');
    for (var i = 0; i < others.length; i++) {
      if (others[i].parentNode) others[i].parentNode.removeChild(others[i]);
    }
  }

  function removeButton() {
    var b = document.getElementById(BTN_ID);
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  function addButton() {
    if (!route() || document.getElementById(BTN_ID)) return;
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
    if (route()) addButton(); else removeButton();
  }

  var last = '';
  function onHash() {
    if (location.hash === last) return;
    last = location.hash;
    setTimeout(sync, 60);
  }

  window.addEventListener('hashchange', onHash);
  document.addEventListener('DOMContentLoaded', function () { setTimeout(sync, 400); });
  setTimeout(sync, 1200);

  // The app renders its own bits as it goes, so keep the pill dead and the button present.
  var obs = new MutationObserver(function () {
    killLang();
    if (route() && !document.getElementById(BTN_ID)) addButton();
    if (!route() && document.getElementById(BTN_ID)) removeButton();
  });
  obs.observe(document.body, { childList: true, subtree: true });
})();
