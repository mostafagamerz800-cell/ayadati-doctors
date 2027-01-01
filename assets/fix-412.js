/* Move the clinic switch out of its fixed corner and into the page flow, so it stops sitting over content. */
(function(){
  function place(){
    var s=document.querySelector('.clinic-switch');
    var host=document.querySelector('.portal-workspace')||document.querySelector('main');
    if(s&&host&&!host.contains(s)){ host.insertBefore(s,host.firstChild); }
  }
  if(document.readyState!=='loading') place();
  document.addEventListener('DOMContentLoaded',place);
  setInterval(place,900);
})();
