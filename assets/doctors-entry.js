/* doctors.ayadatihalan.com is the doctor door. On that host the app opens the doctor
   portal directly instead of the patient landing page. The build is identical on both
   sites; only this entry differs, and it decides by hostname. */
(function(){
  var host = location.hostname || '';
  if (host.indexOf('doctors.') !== 0) return;
  function go(){
    var hash = location.hash || '';
    if (hash === '' || hash === '#/' || hash.indexOf('#/portal') === 0){
      location.replace(location.pathname + location.search + '#/doctor');
    }
  }
  go();
  window.addEventListener('DOMContentLoaded', go);
  setInterval(go, 400);
})();
