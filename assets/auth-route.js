/* One way in. The portal chooser is gone: a person signs in with one form and the app
   opens the door their account belongs to. Signing out lands on the doctor directory.
   The chooser URL still exists for old links; it forwards to the single form. */
(function(){
  var SIGNED_OUT_FLAG = 'aya-just-signed-out';
  function isPortal(hash){ return hash.indexOf('#/portal') === 0; }
  function forwardFromChooser(){
    if (!isPortal(location.hash)) return;
    location.hash = '#/doctor';
  }
  function tidy(){
    var nodes = document.querySelectorAll('button,a,[role="button"]');
    for (var i = 0; i < nodes.length; i++){
      var el = nodes[i];
      var txt = (el.textContent || '').trim();
      if (/^تغيير البوابة$/.test(txt)) el.style.setProperty('display','none','important');
      if (/^دخول الأطباء$/.test(txt)) el.textContent = 'تسجيل الدخول';
    }
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('button,a,[role="button"]') : null;
    if (!el) return;
    if (/تسجيل الخروج|تسجيل خروج/.test(el.textContent || '')) {
      try { sessionStorage.setItem(SIGNED_OUT_FLAG, '1'); } catch (err) {}
    }
  }, true);
  function afterSignOut(){
    var flagged = false;
    try { flagged = sessionStorage.getItem(SIGNED_OUT_FLAG) === '1'; } catch (e) {}
    if (!flagged) return;
    var hash = location.hash || '';
    if (isPortal(hash) || hash === '' || hash === '#/'){
      try { sessionStorage.removeItem(SIGNED_OUT_FLAG); } catch (e) {}
      location.hash = '#/directory';
    }
  }
  function run(){ forwardFromChooser(); tidy(); afterSignOut(); }
  window.addEventListener('hashchange', run);
  document.addEventListener('DOMContentLoaded', run);
  setInterval(run, 250);
})();
