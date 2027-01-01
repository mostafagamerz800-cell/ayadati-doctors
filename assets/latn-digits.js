/* Western digits everywhere.

   The rule on this site is Western digits on every surface, but some strings are static text inside
   the app bundle («جولة سريعة · ١ من ٧», the demo numbers on the landing page, the step markers) and
   never pass through a formatter. Rather than hunt each one, every text node on the page is
   normalised as it appears, and again whenever the app redraws. */
(function () {
  if (window.__ayaLatn) return;
  window.__ayaLatn = 1;
  var AR = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
  function fix(node) {
    if (node.nodeType === 3) {
      var v = node.nodeValue;
      if (v && /[\u0660-\u0669]/.test(v)) {
        node.nodeValue = v.replace(/[\u0660-\u0669]/g, function (c) { return String(AR.indexOf(c)); });
      }
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'OPTION') return;
    for (var c = node.firstChild; c; c = c.nextSibling) fix(c);
  }
  function run() { if (document.body) fix(document.body); }
  run();
  document.addEventListener('DOMContentLoaded', run);
  var t = null;
  try {
    new MutationObserver(function () {
      if (t) return;
      t = setTimeout(function () { t = null; run(); }, 250);
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  } catch (e) {}
})();
