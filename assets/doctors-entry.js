/* doctors.ayadatihalan.com is the doctors site.
   It opens on its own page and stays there: the app is only ever the doctor portal on this host,
   so a patient route is sent to the portal instead of opening the patient booking.
   It runs once per page load: a timer here would reload in a loop whenever the app clears the
   hash, which is exactly the "stuck on the splash" failure. */
(function(){
  var host = location.hostname || '';
  if (host.indexOf('doctors.') !== 0) return;
  var hash = location.hash || '';
  if (hash === '' || hash === '#/') return;                       /* the doctors page itself */
  if (hash.indexOf('#/doctor') === 0 || hash.indexOf('#/dashboard') === 0
      || hash.indexOf('#/notifications') === 0 || hash.indexOf('#/portal') === 0) return;
  try {
    if (sessionStorage.getItem('aya-doctors-entry') === '1') return;
    sessionStorage.setItem('aya-doctors-entry', '1');
  } catch (e) {}
  location.replace(location.pathname + location.search + '#/doctor');
})();
