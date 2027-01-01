/* doctors.ayadatihalan.com is the doctor door. On that host the app opens the doctor
   portal directly instead of the patient landing page. The build is identical on both
   sites; only this entry differs, and it decides by hostname.
   It runs once per page load: a timer here would reload in a loop whenever the app
   clears the hash, which is exactly the "stuck on the splash" failure. */
(function(){
  var host = location.hostname || '';
  if (host.indexOf('doctors.') !== 0) return;
  var hash = location.hash || '';
  if (hash !== '' && hash !== '#/' && hash.indexOf('#/portal') !== 0) return;
  try {
    if (sessionStorage.getItem('aya-doctors-entry') === '1') return;
    sessionStorage.setItem('aya-doctors-entry', '1');
  } catch (e) {}
  location.replace(location.pathname + location.search + '#/doctor');
})();
