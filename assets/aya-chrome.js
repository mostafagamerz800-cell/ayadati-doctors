/* aya-chrome.js - one header + one nav for the visitor pages */
(function () {
  var LINKS = [
    ['/', 'دليل الأطباء'],
    ['/book.html', 'احجز موعدًا'],
    ['/doctors/', 'عيادتي حالًا للدكاترة'],
    ['/#/patient', 'حجوزاتي'],
    ['/#/join', 'تسجيل الدخول']
  ];
  function build() {
    var host = document.getElementById('aya-chrome');
    if (!host || host.getAttribute('data-ready') === '1') return;
    host.setAttribute('data-ready', '1');
    var items = LINKS.map(function (p) {
      return '<a href="' + p[0] + '">' + p[1] + '</a>';
    }).join('');
    host.innerHTML =
      '<header class="aya-bar">' +
        '<a class="aya-brand" href="/"><span>عيادتي حالًا</span><small>دليل الأطباء</small></a>' +
        '<div class="aya-actions">' +
          '<button type="button" class="aya-icon" id="aya-menu-btn" aria-label="القائمة" aria-expanded="false">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/></svg>' +
          '</button>' +
        '</div>' +
      '</header>' +
      '<nav class="aya-sheet" id="aya-sheet" hidden>' + items + '</nav>';
    var btn = document.getElementById('aya-menu-btn');
    var sheet = document.getElementById('aya-sheet');
    if (!btn || !sheet) return;
    btn.addEventListener('click', function () {
      var open = sheet.hidden;
      sheet.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (!sheet.hidden && !sheet.contains(e.target) && !btn.contains(e.target)) {
        sheet.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }
  function skeleton(host, n) {
    if (!host) return;
    var one = '<div class="aya-skel"><div class="aya-skel-line w1"></div><div class="aya-skel-line w2"></div><div class="aya-skel-line w3"></div></div>';
    host.innerHTML = new Array((n || 3) + 1).join(one);
  }
  window.AyaChrome = { skeleton: skeleton, mount: build };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
