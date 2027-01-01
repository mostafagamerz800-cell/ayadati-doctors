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
  /* One label per destination.
     - the settings quick-link list never offers the page you are standing on;
     - «بيانات العيادة» lives in the ☰ menu only, not again in settings;
     - the landing keeps one patient entry (the directory search) and one doctor entry. */
  /* The menu never offers the page the person is standing on: it lists the other pages.
     Marks what it hides, so a move to another page puts the old entry back. */
  function hideCurrentPage(){
    var hash = (location.hash || '#/').replace(/\/+$/, '') || '#/';
    var links = document.querySelectorAll('.aya-app-nav a[href^="#/"], .settings-link[href^="#/"]');
    for (var i = 0; i < links.length; i++) {
      var el = links[i];
      var href = (el.getAttribute('href') || '').replace(/\/+$/, '') || '#/';
      var here = href === hash;
      if (here) {
        if (el.getAttribute('data-aya-current') !== '1') {
          el.setAttribute('data-aya-current', '1');
          el.style.setProperty('display', 'none', 'important');
        }
      } else if (el.getAttribute('data-aya-current') === '1') {
        el.removeAttribute('data-aya-current');
        el.style.removeProperty('display');
      }
    }
  }
  /* A patient's account is a patient's account: the doctor's subscription, the clinic screen
     and the platform's admin pages are not theirs to see. The rail names the account's role,
     so the menu follows that rather than guessing. */
  var PATIENT_HIDDEN = /^(اشتراكك|واجهة العيادة|لوحة الإدارة|محاسبة المنصة|الحسابات|الفريق|الاستقبال)$/;
  function hideRoleItems(){
    var rail = document.querySelector('.aya-rail-user');
    if (!rail) return;
    var role = (rail.querySelector('small') ? rail.querySelector('small').textContent : '').trim();
    if (role.indexOf('المريض') < 0) return;
    var items = document.querySelectorAll('.aya-app-nav a, .aya-app-nav button');
    for (var i = 0; i < items.length; i++) {
      var label = (items[i].textContent || '').trim();
      if (!PATIENT_HIDDEN.test(label)) continue;
      if (items[i].getAttribute('data-aya-role-hidden') !== '1') {
        items[i].setAttribute('data-aya-role-hidden', '1');
        items[i].style.setProperty('display', 'none', 'important');
      }
    }
  }
  /* «حجوزاتي» is its own page: a patient sees his bookings there, on the site's own design,
     instead of the account screen the app draws. */
  function routeBookingsToPage(){
    var links = document.querySelectorAll('.aya-app-nav a[href="#/patient"], .aya-app-nav a[href="#/bookings"], .settings-link[href="#/patient"]');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('href') !== '/bookings.html') links[i].setAttribute('href', '/bookings.html');
    }
  }
  /* Two doors, two sites. The patient site never offers a doctor signup or the doctor portal,
     and the doctors site never offers the patient's sign-in or booking. */
  var DOCTOR_DOOR = /^(سجّل عيادتك|سجل عيادتك|سجّل عيادتك وافتح بوابة الدكتور|دخول الأطباء|بوابة الدكتور|إنشاء حساب عيادة)$/;
  var PATIENT_DOOR = /^(احجز مع دكتور|حجوزاتي|بوابة المريض|تسجيل دخول المريض)$/;
  function separateDoors(){
    var doctors = (location.hostname || '').indexOf('doctors.') === 0;
    var rule = doctors ? PATIENT_DOOR : DOCTOR_DOOR;
    var nodes = document.querySelectorAll('button, a, [role="button"]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.closest && el.closest('.aya-app-nav')) continue;      /* the menu has its own rules */
      var t = (el.textContent || '').trim();
      if (!t || t.length > 42 || !rule.test(t)) continue;
      if (el.getAttribute('data-aya-door-hidden') !== '1') {
        el.setAttribute('data-aya-door-hidden', '1');
        el.style.setProperty('display', 'none', 'important');
      }
    }
  }
  /* The doctors' door lives on the doctors' site. On the patient site a doctor route sends the
     person to doctors.ayadatihalan.com instead of drawing the clinic inside the patient site. */
  function patientHostKeepsDoctorsOut(){
    var host = location.hostname || '';
    if (host.indexOf('doctors.') === 0) return;
    var hash = location.hash || '';
    if (hash.indexOf('#/doctor') !== 0 && hash.indexOf('#/dashboard') !== 0 && hash.indexOf('#/portal') !== 0) return;
    try {
      if (sessionStorage.getItem('aya-to-doctors-site') === '1') return;
      sessionStorage.setItem('aya-to-doctors-site', '1');
    } catch (e) { return; }
    location.replace('https://doctors.ayadatihalan.com/');
  }
  function tidyNav(){
    var hash = location.hash || '';
    var links = document.querySelectorAll('.settings-link');
    for (var i = 0; i < links.length; i++){
      var el = links[i];
      var href = el.getAttribute('href') || '';
      var label = (el.textContent || '').trim();
      if (href && href === hash) { el.style.setProperty('display','none','important'); continue; }
      if (label === 'بيانات العيادة') el.style.setProperty('display','none','important');
    }
    var nodes = document.querySelectorAll('button,a,[role="button"]');
    for (var k = 0; k < nodes.length; k++){
      var t = (nodes[k].textContent || '').trim();
      /* The patient half of the front page: the hero's own «احجز مع دكتور», wired to the
         directory route. It was hidden when the directory lived at the root; now that the
         directory has its own route, the button is the way in and stays. */
      if (/^احجز مع دكتور/.test(t)) {
        var el2 = nodes[k];
        if (el2.tagName === 'A') {
          if (el2.getAttribute('href') !== '#/directory') el2.setAttribute('href', '#/directory');
          if (el2.getAttribute('data-vd-door') !== '1') {
            el2.setAttribute('data-vd-door', '1');
            el2.addEventListener('click', function (ev) {
              if (typeof window.__ayaOpenDirectory === 'function') {
                ev.preventDefault(); ev.stopPropagation(); window.__ayaOpenDirectory();
              }
            }, true);
          }
        } else if (el2.getAttribute('data-vd-door') !== '1') {
          el2.setAttribute('data-vd-door', '1');
          el2.addEventListener('click', function (ev) {
            ev.preventDefault(); ev.stopPropagation();
            location.hash = '#/directory';
          }, true);
        }
        continue;
      }
      /* The sign-in form's own doctor line stays, worded for the moment: someone already at the form. */
      if (t === 'سجّل عيادتك وافتح بوابة الدكتور') nodes[k].textContent = 'ليس لديك حساب؟ سجّل عيادتك';
    }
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
  /* One form, and the app opens the door the account belongs to.
     When the app refuses the portal we asked for, it says which portal the account really has;
     take the person there instead of leaving them on a refusal wall. */
  var ROUTES = { 'بوابة المريض': '#/patient', 'بوابة الدكتور': '#/doctor', 'بوابة الاستقبال': '#/reception' };
  var bounced = false;
  function openOwnDoor(){
    if (bounced) return;
    var el = document.querySelector('.portal-access');
    if (!el) return;
    var t = el.innerText || '';
    if (t.indexOf('هذه البوابة غير متاحة لحسابك') < 0) return;
    var m = t.match(/الصلاحية الحالية لحسابك هي\s*([^\n.]+)/);
    if (!m) return;
    var target = ROUTES[(m[1] || '').trim()];
    if (!target || location.hash === target) return;
    bounced = true;
    /* One redirect per browser session. Without this, a page that lands on a refusal again
       reloads forever, and the person sees a splash that never ends. */
    try {
      if (sessionStorage.getItem('aya-own-door-done') === '1') return;
      sessionStorage.setItem('aya-own-door-done', target);
    } catch (e) {}
    location.replace(location.pathname + location.search + target);
    location.reload();
  }
  /* Each step isolated: a DOM change the app re-renders over must not stop the others,
     and the door a signed-in account belongs to is the first thing we settle. */
  function run(){
    try { openOwnDoor(); } catch (e) {}
    try { forwardFromChooser(); } catch (e) {}
    try { afterSignOut(); } catch (e) {}
    try { tidy(); } catch (e) {}
    try { tidyNav(); } catch (e) {}
    try { hideCurrentPage(); } catch (e) {}
    try { hideRoleItems(); } catch (e) {}
    try { routeBookingsToPage(); } catch (e) {}
    try { separateDoors(); } catch (e) {}
    try { patientHostKeepsDoctorsOut(); } catch (e) {}
  }
  window.addEventListener('hashchange', run);
  document.addEventListener('DOMContentLoaded', run);
  setInterval(run, 250);
})();
