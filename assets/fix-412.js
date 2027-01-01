/* Phone-width fixes, applied directly so nothing in the cascade can undo them:
   1. the doctor's metrics row fits the screen (two cards per row, never off-edge);
   2. the clinic switch and the «شاشة العيادة» chip sit in the page flow, inside the
      page's own padding, so neither is clipped at the edge;
   3. the queue heading wraps instead of stacking its button and count on top of
      the follow-ups block. */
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
  function wrapHeadings(){
    var narrow = window.innerWidth <= 600;
    var heads = document.querySelectorAll('.portal-section-heading');
    for (var i=0;i<heads.length;i++){
      var h = heads[i];
      if (narrow){
        h.style.setProperty('flex-wrap','wrap','important');
        h.style.setProperty('gap','8px','important');
        h.style.setProperty('align-items','center','important');
        for (var c=0;c<h.children.length;c++) h.children[c].style.setProperty('min-width','0','important');
      } else {
        ['flex-wrap','gap','align-items'].forEach(function(p){ h.style.removeProperty(p); });
        for (var d=0;d<h.children.length;d++) h.children[d].style.removeProperty('min-width');
      }
    }
  }
  function toFlow(el, host){
    if(!el||!host) return;
    if(!host.contains(el)) host.insertBefore(el, host.firstChild);
    el.style.setProperty('position','static','important');
    el.style.setProperty('inset','auto','important');
    el.style.setProperty('z-index','auto','important');
    el.style.setProperty('max-width','calc(100% - 2px)','important');
    el.style.setProperty('margin','0 0 12px','important');
  }
  function placeChips(){
    var host = document.querySelector('main.portal-workspace') || document.querySelector('.portal-workspace');
    if(!host) return;
    toFlow(document.querySelector('.clinic-switch'), host);
    var chips = document.querySelectorAll('a,button');
    for (var i=0;i<chips.length;i++){
      if (/^شاشة العيادة$/.test((chips[i].textContent||'').trim())) toFlow(chips[i], host);
    }
  }
  function run(){ fitMetrics(); wrapHeadings(); placeChips(); }
  if(document.readyState!=='loading') run();
  document.addEventListener('DOMContentLoaded',run);
  window.addEventListener('resize',run);
  window.addEventListener('orientationchange',run);
  setInterval(run,700);
})();
