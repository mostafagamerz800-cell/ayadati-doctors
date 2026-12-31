/* Two corrections the app does not make for itself.
   1. Signing out must land on the public doctors directory, as a visitor — not on a
      "create an account" screen.
   2. There is no English interface: the EN switch is removed. */
(function () {
  if (window.__ayaUxFixes) return;
  window.__ayaUxFixes = 1;

  var LOGGED_OUT = /^(#\/join|#\/signup|#\/login|#\/start|)$/;

  function dropLanguageSwitch() {
    var els = document.querySelectorAll('button,a,span,div');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.children.length) continue;
      var t = (el.textContent || '').trim();
      if (t === 'EN' || t === 'English' || t === 'en') {
        var box = el.closest('[class*="lang"],[class*="locale"]') || el;
        if (box && box.parentNode) box.parentNode.removeChild(box);
      }
    }
    document.documentElement.setAttribute('lang', 'ar');
    document.documentElement.setAttribute('dir', 'rtl');
  }

  function toDirectory() {
    if (location.hash === '#/directory') return;
    location.hash = '#/directory';
  }

  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document.body) {
      var t = (el.textContent || '').trim();
      if (t && t.length < 30 && t.indexOf('تسجيل الخروج') !== -1) {
        setTimeout(function () {
          var h = location.hash || '';
          if (LOGGED_OUT.test(h)) toDirectory();
          else setTimeout(function () { if (LOGGED_OUT.test(location.hash || '')) toDirectory(); }, 900);
        }, 500);
        return;
      }
      el = el.parentNode;
    }
  }, true);


  /* The app's home for a visitor used to be a logo and the feedback card — nothing to do there,
     and it reads as a screen that never finished loading. A visitor goes to the doctors
     directory instead, and the feedback card is taken off that empty screen. */
  function signedIn() {
    if (document.querySelector('.aya-rail-signout, #app-sheet .app-sheet-signout')) return true;
    var t = document.body ? (document.body.innerText || '') : '';
    return /تسجيل الخروج/.test(t);
  }

  function homeIsEmpty() {
    var root = document.getElementById('root');
    if (!root) return false;
    var t = (root.innerText || '').replace(/\s+/g, '');
    return t.length < 120;
  }

  /* Was: force a signed-out visitor from the marketing surface to #/directory 700 ms after
     launch. That is what made the installed app open on one page and then jump to another.
     A visitor now keeps whatever the app drew for him; the directory is one tap away and is
     still the site root's own screen for anyone who lands on it. */
  function routeVisitorHome() { return; }

  function dropEmptyFeedback() {
    if (location.hash !== '' && location.hash !== '#' && location.hash !== '#/') return;
    if (!homeIsEmpty()) return;
    var all = document.querySelectorAll('div,section,form');
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      var t = (e.innerText || '').replace(/\s+/g, ' ');
      if (t.indexOf('آراء العملاء') !== -1 && t.length < 260 && e.children.length <= 3 && e.parentNode) {
        e.parentNode.removeChild(e);
      }
    }
  }

  function watchHome() {
    routeVisitorHome();
    dropEmptyFeedback();
  }

  function boot() {
    dropLanguageSwitch();
    window.addEventListener('hashchange', function () { setTimeout(watchHome, 400); });
    setTimeout(watchHome, 800);
    setInterval(dropLanguageSwitch, 2500);
    setInterval(watchHome, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
