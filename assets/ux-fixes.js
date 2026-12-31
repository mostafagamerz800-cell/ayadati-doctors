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

  function boot() {
    dropLanguageSwitch();
    setInterval(dropLanguageSwitch, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
