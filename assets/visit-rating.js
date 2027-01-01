/* The visit rating, as a small card over whatever screen the patient is on.

   It rides on the booking, not the account: it appears only when the app itself shows that this
   patient's visit has been examined («تم الكشف»), once per booking, and never for a visitor who
   has not been seen. Closing it, or sending it, remembers that booking and it does not come back. */
(function () {
  if (window.__ayaVisitRating) return;
  window.__ayaVisitRating = 1;

  var KEY = (window.PF_ENV && window.PF_ENV.key) || 'AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo';
  var DB = (window.PF_ENV && window.PF_ENV.project) || 'ayadati-halan-site';
  var DONE = /تم الكشف|الكشف تم/;
  var shown = null;

  function seen(key) { try { return localStorage.getItem('aya-rated:' + key) === '1'; } catch (e) { return false; } }
  function remember(key) { try { localStorage.setItem('aya-rated:' + key, '1'); } catch (e) {} }

  function token() {
    return new Promise(function (res) {
      setTimeout(function () { res(null); }, 4000);
      var rq;
      try { rq = indexedDB.open('firebaseLocalStorageDb'); } catch (e) { return res(null); }
      rq.onerror = function () { res(null); };
      rq.onsuccess = function () {
        try {
          var g = rq.result.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').getAll();
          g.onsuccess = function () {
            var rows = g.result || [];
            for (var i = 0; i < rows.length; i++) {
              var v = rows[i] && rows[i].value;
              if (v && v.stsTokenManager && v.stsTokenManager.accessToken) { res({ t: v.stsTokenManager.accessToken, uid: v.uid }); return; }
            }
            res(null);
          };
          g.onerror = function () { res(null); };
        } catch (e) { res(null); }
      };
    });
  }

  // The patient's own booking card, as the app itself draws it: <article data-booking-id="...">
  // inside the patient's booking list. Keyed by that id, never by the wording of the row, and
  // never on a clinic-side screen (a doctor's queue is a different container).
  // The patient's own list only. The clinic queue draws the same article[data-booking-id] rows
  // inside the same .portal-booking-list container, so the container alone does not identify whose
  // screen this is: the patient's list is the one headed «حجوزاتي», and the route is #/patient.
  function patientRoute() {
    return /^#\/patient(\/|$|\?)/.test(location.hash || '');
  }

  function examinedRow() {
    if (!patientRoute()) return null;
    var cards = document.querySelectorAll('article[data-booking-id]');
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      var id = el.getAttribute('data-booking-id') || '';
      if (!id) continue;
      var t = (el.innerText || '').trim();
      if (!DONE.test(t)) continue;
      var list = el.closest('.portal-booking-list');
      if (!list) continue;
      var box = list.closest('section') || list.parentElement;
      var head = box ? (box.innerText || '') : '';
      if (head.indexOf('حجوزاتي') === -1) continue;
      if (head.indexOf('واجهة العيادة') !== -1) continue;
      var r = el.getBoundingClientRect();
      if (!r.height) continue;
      return { el: el, id: id };
    }
    return null;
  }

  function clinicId() {
    var m = (location.hash || '').match(/#\/directory\/([A-Za-z0-9_-]+)/);
    return m ? m[1] : '';
  }

  function card(onSend, onClose) {
    var back = document.createElement('div');
    back.id = 'aya-visit-rating';
    back.setAttribute('style', 'position:fixed;inset:0;z-index:9000;background:rgba(16,40,34,.35);display:flex;justify-content:center;align-items:center;padding:18px');
    back.innerHTML = '<div dir="rtl" style="width:100%;max-width:420px;background:#fff;border-radius:22px;padding:16px 18px 18px;box-shadow:0 18px 40px rgba(16,57,49,.3);font-family:Tajawal,system-ui,-apple-system,sans-serif;color:#16322c">'
      + '<div style="display:flex;align-items:flex-start;gap:10px">'
      + '<div><h3 style="margin:0;font-size:1.12rem;font-weight:800;color:#103931">آراء العملاء</h3>'
      + '<p style="margin:2px 0 0;font-size:.85rem;color:#5b6b66">شاركنا رأيك في زيارتك</p></div>'
      + '<button type="button" id="aya-vr-close" aria-label="إغلاق" style="margin-inline-start:auto;border:0;background:#f2f4ef;color:#5b6b66;width:34px;height:34px;border-radius:50%;font:inherit;font-size:1.1rem;line-height:1;cursor:pointer">×</button></div>'
      + '<div style="margin:16px 0 0;background:#fbf1dc;border:1px solid rgba(174,135,53,.36);border-radius:16px;padding:6px 6px;display:flex;justify-content:center">'
      + '<div id="aya-vr-stars" dir="ltr" style="display:flex;justify-content:center;align-items:center"></div></div>'
      + '<div id="aya-vr-lbl" style="text-align:center;color:#5b6b66;font-size:.9rem;font-weight:700;min-height:1.5em;margin-top:8px"></div>'
      + '<input id="aya-vr-name" type="text" maxlength="40" placeholder="اسمك (اختياري)" style="width:100%;margin-top:12px;border:1px solid #e2e7e0;border-radius:14px;background:#fbfcf9;padding:11px 14px;font:inherit;font-size:.95rem;color:#16322c">'
      + '<textarea id="aya-vr-note" maxlength="300" placeholder="ملاحظة (اختياري)" style="width:100%;margin-top:10px;border:1px solid #e2e7e0;border-radius:14px;background:#fbfcf9;padding:12px 14px;font:inherit;font-size:.95rem;color:#16322c;resize:none;min-height:70px"></textarea>'
      + '<div id="aya-vr-state" role="status" style="min-height:20px;margin-top:8px;font-size:.85rem;color:#8a5a00"></div>'
      + '<button type="button" id="aya-vr-send" disabled style="width:100%;border:0;border-radius:14px;background:#103931;color:#fff;padding:13px;font:inherit;font-weight:800;cursor:pointer;opacity:.55">أرسل رأيك</button>'
      + '</div>';
    document.body.appendChild(back);

    var stars = 0;
    var names = ['ضعيف', 'مقبول', 'جيد', 'جيد جدًا', 'ممتاز'];
    var row = back.querySelector('#aya-vr-stars');
    for (var i = 1; i <= 5; i++) {
      (function (n) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', names[n - 1]);
        // 34 px star inside a 44 px tap target, targets overlapping 4 px so the visible gap is 6 px.
        b.setAttribute('style', 'border:0;background:none;padding:0;cursor:pointer;line-height:1;width:44px;height:44px;font-size:34px;margin:0 -2px;color:#e8d9b4;background-image:none;-webkit-text-fill-color:#e8d9b4');
        b.textContent = '★';
        b.addEventListener('click', function () {
          stars = n;
          var all = row.querySelectorAll('button');
          for (var k = 0; k < all.length; k++) {
            var on = k < n;
            all[k].style.color = on ? '#c9a227' : '#e8d9b4';
            all[k].style.backgroundImage = on ? 'linear-gradient(180deg,#e7c766 0%,#c9a227 55%,#a8851f 100%)' : 'none';
            all[k].style.webkitTextFillColor = on ? 'transparent' : '#e8d9b4';
            all[k].style.backgroundClip = on ? 'text' : 'border-box';
            all[k].style.webkitBackgroundClip = on ? 'text' : 'border-box';
          }
          back.querySelector('#aya-vr-lbl').textContent = names[n - 1];
          var send = back.querySelector('#aya-vr-send');
          send.disabled = false; send.style.opacity = '1';
        });
        row.appendChild(b);
      })(i);
    }
    back.querySelector('#aya-vr-close').addEventListener('click', function () { back.remove(); onClose(); });
    back.querySelector('#aya-vr-send').addEventListener('click', function () {
      var send = back.querySelector('#aya-vr-send');
      send.disabled = true;
      back.querySelector('#aya-vr-state').textContent = 'جارٍ الإرسال…';
      onSend({
        stars: stars,
        name: String(back.querySelector('#aya-vr-name').value || '').trim().slice(0, 40),
        note: String(back.querySelector('#aya-vr-note').value || '').trim().slice(0, 300)
      }).then(function (ok) {
        if (ok) { back.remove(); onClose(); }
        else { back.querySelector('#aya-vr-state').textContent = 'تعذّر الإرسال. حاول مرة أخرى.'; send.disabled = false; }
      });
    });
    return back;
  }

  /* The card is drawn on #/patient, where the hash carries no clinic. The patient's own booking
     document names the clinic it belongs to, so read it from there rather than from the route. */
  function clinicFromBooking(s, bookingKey) {
    return fetch('https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/bookings/'
      + encodeURIComponent(bookingKey) + '?key=' + KEY, { headers: { Authorization: 'Bearer ' + s.t } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var f = d && d.fields && d.fields.clinicId;
        return f && f.stringValue ? f.stringValue : '';
      })
      .catch(function () { return ''; });
  }

  function send(bookingKey, payload) {
    return token().then(function (s) {
      if (!s) return false;
      var direct = clinicId();
      return (direct ? Promise.resolve(direct) : clinicFromBooking(s, bookingKey)).then(function (clinic) {
      if (!clinic) return false;
      var url = 'https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents/clinics/'
        + encodeURIComponent(clinic) + '/ratings/' + encodeURIComponent(bookingKey) + '?key=' + KEY;
      var body = { fields: { stars: { integerValue: String(payload.stars) }, at: { integerValue: String(Date.now()) } } };
      if (payload.note) body.fields.note = { stringValue: payload.note };
      return fetch(url, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + s.t, 'content-type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
      });
    });
  }

  // A doctor or a receptionist must never get the patient's rating card: their own queue is full
  // of rows marked «تم الكشف». Staff chrome carries «واجهة العيادة»; a patient's does not.
  var staff = null;
  function isStaff() {
    if (staff !== null) return staff;
    var t = document.body ? (document.body.innerText || '') : '';
    staff = t.indexOf('واجهة العيادة') !== -1 || t.indexOf('لوحة الإدارة') !== -1;
    return staff;
  }

  // The app has to have drawn a real screen: no card over a splash, a skeleton or a loading panel.
  function appDrawn() {
    if (document.getElementById('aya-boot-guard')) return false;
    // The page's own boot shell covers the app until it has drawn; nothing of ours goes over it.
    var shell = document.getElementById('aya-boot-static');
    if (shell && shell.offsetParent !== null) return false;
    var root = document.getElementById('root');
    if (!root) return false;
    var t = (root.innerText || '').replace(/\s+/g, '');
    return t.length > 40;
  }

  function drop() {
    var el = document.getElementById('aya-visit-rating');
    if (el) el.remove();
    shown = null;
  }

  // A row has to survive two ticks (about 1.2 s apart) before the card opens: a screen that is
  // still settling, or one the app redraws as it loads, never gets a card over it.
  var candidate = null;

  function tick() {
    if (!appDrawn()) { if (document.getElementById('aya-visit-rating')) drop(); candidate = null; return; }
    if (shown) return;
    if (isStaff()) { candidate = null; return; }
    var row = examinedRow();
    if (!row) { candidate = null; return; }
    var key = clinicId() + '|' + row.id;
    if (seen(key)) return;
    var now = Date.now();
    if (!candidate || candidate.key !== key) { candidate = { key: key, at: now }; return; }
    if (now - candidate.at < 1200) return;
    shown = key;
    card(function (payload) { return send(key, payload); }, function () { remember(key); shown = null; });
  }

  setInterval(tick, 1200);
  window.addEventListener('hashchange', function () { shown = null; staff = null; });
})();
