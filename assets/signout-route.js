/* Signing out lands on the doctor directory, not on the portal chooser.
   The chooser is a place you pass through when you sign in, never a stop on the way out. */
(function(){
  var FLAG = 'aya-just-signed-out';
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('button,a,[role="button"]') : null;
    if (!el) return;
    if (/تسجيل الخروج|تسجيل خروج/.test(el.textContent || '')) {
      try { sessionStorage.setItem(FLAG, '1'); } catch (err) {}
    }
  }, true);
  function run(){
    var flagged = false;
    try { flagged = sessionStorage.getItem(FLAG) === '1'; } catch (e) {}
    if (!flagged) return;
    var hash = location.hash || '';
    if (hash.indexOf('#/portal') === 0 || hash === '' || hash === '#/'){
      try { sessionStorage.removeItem(FLAG); } catch (e) {}
      location.hash = '#/directory';
    }
  }
  window.addEventListener('hashchange', run);
  setInterval(run, 250);
})();
