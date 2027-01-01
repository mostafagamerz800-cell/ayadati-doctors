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
    if (hash.indexOf('#/doctor') === 0) clearPatientBlocks();
  }
  window.addEventListener('hashchange', run);
  document.addEventListener('DOMContentLoaded', run);
  setInterval(run, 250);
})();
