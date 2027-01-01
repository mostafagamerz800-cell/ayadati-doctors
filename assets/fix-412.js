/* Two things this page needs on a phone, applied directly so nothing in the
   cascade can override them:
   1. the doctor's metrics row fits the screen (two cards per row, never off-edge);
   2. the clinic switch leaves its fixed corner and sits in the page flow. */
(function(){
  var NARROW=900;
  function fitMetrics(){
    var narrow = window.innerWidth <= NARROW;
    var rows = document.querySelectorAll('.portal-metrics');
    for (var i=0;i<rows.length;i++){
      var m = rows[i];
      if (narrow){
        m.style.setProperty('display','grid','important');
        m.style.setProperty('grid-template-columns','repeat(2,minmax(0,1fr))','important');
        m.style.setProperty('gap','10px','important');
        m.style.setProperty('overflow','visible','important');
        var kids = m.children;
        for (var k=0;k<kids.length;k++){
          kids[k].style.setProperty('min-width','0','important');
          kids[k].style.setProperty('width','auto','important');
          kids[k].style.setProperty('max-width','none','important');
        }
      } else {
        ['display','grid-template-columns','gap','overflow'].forEach(function(p){ m.style.removeProperty(p); });
        var ks = m.children;
        for (var j=0;j<ks.length;j++){
          ['min-width','width','max-width'].forEach(function(p){ ks[j].style.removeProperty(p); });
        }
      }
    }
  }
  function placeSwitch(){
    var s=document.querySelector('.clinic-switch');
    var host=document.querySelector('.portal-workspace')||document.querySelector('main');
    if(s&&host&&!host.contains(s)){ host.insertBefore(s,host.firstChild); }
  }
  function run(){ fitMetrics(); placeSwitch(); }
  if(document.readyState!=='loading') run();
  document.addEventListener('DOMContentLoaded',run);
  window.addEventListener('resize',fitMetrics);
  window.addEventListener('orientationchange',fitMetrics);
  setInterval(run,700);
})();
