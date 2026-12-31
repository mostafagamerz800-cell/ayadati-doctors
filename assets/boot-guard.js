/* Never a blank screen.
   The app draws nothing until its data arrives, and on a slow line that is a white page with a
   logo for many seconds. This puts a real screen up at once, says what is happening, and if the
   app has not drawn by 8 s it says so and offers a way out instead of leaving the person staring
   at nothing. It removes itself the moment the app draws. */
(function () {
  if (window.__ayaBootGuard) return;
  window.__ayaBootGuard = 1;
  /* The page carries its own boot screen now (it appears before any downloaded script runs);
     this file only stays as the fallback for a page that does not have it. */
  if (document.getElementById('aya-boot-static')) return;

  var started = Date.now();
  var panel = null;

  function drawn() {
    var root = document.getElementById('root');
    if (!root) return false;
    var t = (root.innerText || '').replace(/\s+/g, '');
    return t.length > 40;
  }

  function show(state) {
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'aya-boot-guard';
      panel.setAttribute('dir', 'rtl');
      panel.setAttribute('style', 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#f3f2ea;font-family:Tajawal,system-ui,-apple-system,sans-serif;color:#16322c;padding:20px');
      document.documentElement.appendChild(panel);
    }
    var slow = state === 'slow';
    panel.innerHTML = '<div style="max-width:360px;text-align:center">'
      + '<div style="font-size:1.25rem;font-weight:800;color:#103931;margin-bottom:6px">عيادتي حالًا</div>'
      + '<div style="font-size:.95rem;color:#5b6b66;line-height:1.7">'
      + (slow ? 'التحميل يستغرق وقتًا أطول من المعتاد. قد يكون الاتصال بطيئًا أو الخدمة لا تستجيب.'
              : 'جارٍ فتح التطبيق… لحظات.')
      + '</div>'
      + '<div style="margin-top:16px;height:4px;border-radius:99px;background:#e2e7e0;overflow:hidden">'
      + '<div style="height:100%;width:35%;background:#103931;border-radius:99px;animation:aya-boot 1.1s ease-in-out infinite alternate"></div></div>'
      + (slow ? '<button type="button" id="aya-boot-retry" style="margin-top:18px;border:0;border-radius:14px;background:#103931;color:#fff;padding:12px 26px;font:inherit;font-weight:800;cursor:pointer">إعادة المحاولة</button>' : '')
      + '</div>';
    var r = panel.querySelector('#aya-boot-retry');
    if (r) r.addEventListener('click', function () { location.reload(); });
  }

  function style() {
    if (document.getElementById('aya-boot-style')) return;
    var s = document.createElement('style');
    s.id = 'aya-boot-style';
    s.textContent = '@keyframes aya-boot{from{transform:translateX(0)}to{transform:translateX(180%)}}';
    document.head.appendChild(s);
  }

  // The marketing page is not the app: it must never be covered by this panel.
  function onLanding() {
    if (document.getElementById('aya-boot-guard-landing')) return true;
    var b = document.body;
    if (!b) return false;
    var t = b.innerText || '';
    if (t.indexOf('افتح التطبيق') !== -1) { var m = document.createElement('i'); m.id = 'aya-boot-guard-landing'; m.style.display = 'none'; b.appendChild(m); return true; }
    return false;
  }

  function tick() {
    if (onLanding()) {
      if (panel) { panel.remove(); panel = null; }
      return true;
    }
    if (drawn()) {
      if (panel) { panel.remove(); panel = null; }
      return true;
    }
    var age = Date.now() - started;
    if (age > 8000) show('slow');
    return false;
  }

  function start() {
    style();
    setTimeout(function () { if (!tick()) show('open'); }, 400);
    var iv = setInterval(function () { if (tick()) clearInterval(iv); }, 600);
    setTimeout(function () { if (tick()) return; show('slow'); }, 8200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
