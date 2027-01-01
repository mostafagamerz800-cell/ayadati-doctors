/* A door, not a dead end.
   If the app has not drawn six seconds after load - a signed-out visitor on a deep link, or a
   device where the app cannot start - this puts one button under the progress line that goes to
   the visitor directory at the site root. It removes itself the moment the app draws its own
   screen, so a doctor on a slow line never sees it. */
(function () {
  if (window.__ayaBootDoor) return;
  window.__ayaBootDoor = 1;
  var ID = 'aya-dir-door';
  var timer = null, watch = null;

  function appDrawn() {
    if (document.getElementById('loading-screen')) return false;
    var root = document.getElementById('root');
    if (!root || root.hidden) return false;
    var shell = document.getElementById('clinic-boot');
    if (shell && !shell.hidden) return false;
    var staticBoot = document.getElementById('aya-boot-static');
    if (staticBoot && staticBoot.offsetParent !== null) return false;
    var screen = root.querySelector('header, nav, main, section, .app-menu-button, .portal, .page, .wrap');
    if (!screen) return false;
    var r = screen.getBoundingClientRect();
    return r.width >= 40 && r.height >= 40;
  }

  function hideShell() {
    var s = document.getElementById('aya-boot-static');
    if (s) { s.hidden = true; s.style.display = 'none'; }
  }

  function remove() {
    var el = document.getElementById(ID);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    if (watch) { clearInterval(watch); watch = null; }
    if (timer) { clearTimeout(timer); timer = null; }
  }

  function show() {
    // The public directory is a finished page, not a stuck app: the door must not sit over a card.
    var vd = document.getElementById('aya-visitor-directory');
    if (vd && vd.offsetParent !== null) { remove(); return; }
    /* The doctor's landing is a finished page too. A floating door over its hero and its
       pricing is clutter, not help. */
    var mk = document.getElementById('marketing-site');
    if (mk && mk.offsetParent !== null) { remove(); return; }
    if (appDrawn() || document.getElementById(ID)) return;
    var a = document.createElement('a');
    a.id = ID;
    a.href = '/#/directory';
    a.textContent = 'تصفح دليل الأطباء';
    a.setAttribute('dir', 'rtl');
    a.setAttribute('style', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(150px + env(safe-area-inset-bottom));z-index:2147483000;'
      + 'display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:14px;'
      + 'background:#103931;color:#fffefa;font-family:Tajawal,Tahoma,Arial,sans-serif;font-weight:700;font-size:.95rem;'
      + 'text-decoration:none;box-shadow:0 10px 26px rgba(16,57,49,.22)');
    document.documentElement.appendChild(a);
    watch = setInterval(function () {
      if (appDrawn()) { remove(); hideShell(); }
    }, 800);
    // The page's own boot shell hides itself only when the app calls appReady(); on a route
    // where that never comes, the app can already be drawn behind it. If it is, lift the shell.
    var shellWatch = setInterval(function () {
      if (appDrawn()) { hideShell(); clearInterval(shellWatch); }
    }, 800);
  }

  timer = setTimeout(show, 6000);
  setInterval(function () { if (appDrawn()) hideShell(); }, 800);
  // The public directory draws its own page without the app: as soon as it is there, the door
  // has nothing to offer and must not sit over a doctor card.
  setInterval(function () { if (document.getElementById('aya-visitor-directory')) remove(); }, 700);
  window.addEventListener('hashchange', function () { if (appDrawn()) remove(); });
})();
