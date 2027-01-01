/* A doctor account must never sit in the patient portal.
   The app is right to refuse the wrong portal; what was wrong is showing the refusal with
   patient content underneath it. This sends a doctor to his own portal instead, and clears
   any patient-only block that another script injected into the page. */
(function(){
  var DOCTOR_LABEL = 'بوابة الدكتور';
  function refusalText(){
    var el = document.querySelector('.portal-access');
    return el ? (el.innerText || '') : '';
  }
  function assignedIsDoctor(){
    var t = refusalText();
    if (!t) return false;
    if (t.indexOf('هذه البوابة غير متاحة لحسابك') < 0) return false;
    return t.indexOf(DOCTOR_LABEL) >= 0;
  }
  var PATIENT_LABELS = ['احجز موعدًا', 'احجز موعد', 'حجوزاتي'];
  function isPatientEntry(el){
    var txt = (el.textContent || '').trim();
    var href = el.getAttribute && (el.getAttribute('href') || '');
    if (href && (href.indexOf('#/patient') === 0 || href.indexOf('book.html') >= 0)) return true;
    for (var i = 0; i < PATIENT_LABELS.length; i++) if (txt === PATIENT_LABELS[i]) return true;
    return false;
  }
  /* A doctor's menu carries only what a doctor can use: his dashboard, his queue, his files.
     Patient entries are hidden on doctor routes rather than leading him into a patient screen. */
  function hidePatientEntries(){
    var nodes = document.querySelectorAll('a,button,[role="button"]');
    for (var i = 0; i < nodes.length; i++){
      var el = nodes[i];
      if (el.getAttribute('data-doc-hidden') === '1') continue;
      if (!isPatientEntry(el)) continue;
      el.setAttribute('data-doc-hidden', '1');
      el.style.setProperty('display', 'none', 'important');
    }
  }
  function clearPatientBlocks(){
    var rx = document.getElementById('pf-patient-rx');
    if (rx && rx.parentNode) rx.parentNode.removeChild(rx);
  }
  function run(){
    var hash = location.hash || '';
    if (assignedIsDoctor() && hash.indexOf('#/patient') === 0){
      clearPatientBlocks();
      location.hash = '#/doctor';
      return;
    }
    if (hash.indexOf('#/doctor') === 0) { clearPatientBlocks(); hidePatientEntries(); }
  }
  window.addEventListener('hashchange', run);
  document.addEventListener('DOMContentLoaded', run);
  setInterval(run, 250);
})();
