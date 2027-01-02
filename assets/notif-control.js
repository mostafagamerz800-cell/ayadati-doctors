/* The notifications control, on the notifications page itself.
   One card: what the state is, and one button that turns booking notifications on or off.
   It talks to the same documents the app writes (devices/{uid}/tokens/{device}), using the
   account's own session, so the sender sees exactly what the app would have written. */
(function () {
  if (window.__ayaNotifControl) return;
  window.__ayaNotifControl = 1;
  var VAPID = 'BJxYJGw9BRHAFC2zXb1ErqFE74Cy9XrijoDS-yt3ZgLAm0H0OYT2KKPCQUbydgYANrtXwx0_B_uzvFsrzN5ZgCI';
  var KEY = (window.PF_ENV && window.PF_ENV.key) || 'AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo';
  var DB = 'ayadati-halan-site';
  var REST = 'https://firestore.googleapis.com/v1/projects/' + DB + '/databases/(default)/documents';

  function deviceId() {
    try {
      var k = 'ayaDeviceId', v = localStorage.getItem(k);
      if (!v) {
        v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)).replace(/-/g, '');
        localStorage.setItem(k, v);
      }
      return v;
    } catch (e) { return 'dev'; }
  }

  function session() {
    return new Promise(function (resolve) {
      try {
        var r = indexedDB.open('firebaseLocalStorageDb');
        r.onerror = function () { resolve(null); };
        r.onsuccess = function () {
          var db = r.result;
          try {
            var tx = db.transaction('firebaseLocalStorage', 'readonly');
            var all = tx.objectStore('firebaseLocalStorage').getAll();
            all.onsuccess = function () {
              var uid = '', tok = '';
              (all.result || []).forEach(function (row) {
                var v = row && row.value;
                if (v && v.stsTokenManager && v.stsTokenManager.accessToken) { uid = v.uid; tok = v.stsTokenManager.accessToken; }
              });
              try { db.close(); } catch (e) {}
              resolve(uid && tok ? { uid: uid, tok: tok } : null);
            };
            all.onerror = function () { try { db.close(); } catch (e) {} resolve(null); };
          } catch (e) { resolve(null); }
        };
      } catch (e) { resolve(null); }
    });
  }

  function keyBytes() {
    var s = (VAPID + '=').replace(/-/g, '+').replace(/_/g, '/');
    var raw = atob(s), a = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
    return a;
  }

  function api(path, method, body, tok, mask) {
    var url = REST + '/' + path + (mask ? '?' + mask : '?') + (mask ? '&' : '') + 'key=' + KEY;
    return fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
      body: body ? JSON.stringify(body) : undefined
    });
  }

  async function turnOn() {
    if (typeof Notification === 'undefined') return { ok: false, msg: 'هذا المتصفح لا يدعم إشعارات الويب.' };
    var perm = Notification.permission;
    if (perm !== 'granted') {
      try { perm = await Notification.requestPermission(); } catch (e) {}
    }
    if (perm !== 'granted') {
      return { ok: false, msg: perm === 'denied'
        ? 'المتصفح رفض الإشعارات لهذا الموقع. اضغط رمز القفل بجانب العنوان، ثم الإشعارات، ثم اسمح بها.'
        : 'لم يُمنح إذن الإشعارات.' };
    }
    var s = await session();
    if (!s) return { ok: false, msg: 'سجّل الدخول أولًا لتربط الإشعارات بحسابك.' };
    var reg;
    try { reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; }
    catch (e) { return { ok: false, msg: 'تعذّر تجهيز خدمة الإشعارات في هذا المتصفح.' }; }
    var sub;
    try { sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes() }); }
    catch (e) { return { ok: false, msg: 'لم يُنشئ المتصفح اشتراك إشعارات.' }; }
    var did = deviceId(), now = Date.now();
    try {
      var r1 = await api('devices/' + s.uid + '/tokens/' + did, 'PATCH', { fields: {
        token: { stringValue: JSON.stringify(sub) },
        platform: { stringValue: 'web' },
        role: { stringValue: 'patient' },
        updatedAt: { integerValue: String(now) }
      } }, s.tok, 'updateMask.fieldPaths=token&updateMask.fieldPaths=platform&updateMask.fieldPaths=role&updateMask.fieldPaths=updatedAt');
      if (!r1.ok) return { ok: false, msg: 'تعذّر حفظ الإشعارات على حسابك.' };
      var ids = {}; ids[did] = { integerValue: String(now) };
      await api('devices/' + s.uid, 'PATCH', { fields: { ids: { mapValue: { fields: ids } }, updatedAt: { integerValue: String(now) } } }, s.tok,
        'updateMask.fieldPaths=ids.' + did + '&updateMask.fieldPaths=updatedAt');
      return { ok: true, msg: 'تم تفعيل الإشعارات.' };
    } catch (e) { return { ok: false, msg: 'تعذّر حفظ الإشعارات على حسابك.' }; }
  }

  async function turnOff() {
    var s = await session();
    try {
      if (navigator.serviceWorker) {
        var reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.pushManager) {
          var sub = await reg.pushManager.getSubscription();
          if (sub) await sub.unsubscribe();
        }
      }
    } catch (e) {}
    if (s) {
      try { await api('devices/' + s.uid + '/tokens/' + deviceId(), 'DELETE', null, s.tok); } catch (e) {}
    }
    return { ok: true, msg: 'تم إيقاف الإشعارات على هذا الجهاز.' };
  }

  function state() {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    return 'ready';
  }

  function build() {
    var screen = document.getElementById('notifications-screen');
    if (!screen || document.getElementById('aya-notif-card')) return;
    var st = state();
    var card = document.createElement('section');
    card.id = 'aya-notif-card';
    card.setAttribute('dir', 'rtl');
    card.setAttribute('style', 'margin:14px 0 18px;padding:18px;border-radius:20px;background:linear-gradient(135deg,#f7f4ea,#eef6f1);border:1px solid #e3ece5;box-shadow:0 10px 26px rgba(16,57,49,.07);display:flex;gap:14px;align-items:center;flex-wrap:wrap');
    var icon = '<span style="flex:0 0 46px;width:46px;height:46px;border-radius:14px;background:#fdf6e3;border:1px solid #e4d6ac;color:#8a6a1f;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(174,135,53,.12)">'
      + '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></span>';
    var title = st === 'blocked' ? 'الإشعارات موقوفة لهذا الموقع'
      : st === 'unsupported' ? 'هذا المتصفح لا يدعم الإشعارات'
      : 'إشعارات الحجوزات';
    var sub = st === 'blocked' ? 'لتشغيلها: اضغط رمز القفل بجانب عنوان الموقع، ثم الإشعارات، ثم اسمح بها.'
      : st === 'unsupported' ? 'افتح الموقع من متصفح حديث على الهاتف لتصلك إشعارات الحجوزات.'
      : 'يصلك تنبيه على هذا الجهاز عند كل حجز جديد، وقبل الموعد.';
    card.innerHTML = icon
      + '<div style="flex:1 1 190px;min-width:170px">'
      + '<strong style="display:block;font-size:1.02rem;color:#103931;margin-bottom:4px">' + title + '</strong>'
      + '<span style="display:block;font-size:.85rem;line-height:1.8;color:#5b7268">' + sub + '</span>'
      + '</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"></div>';
    var actions = card.lastChild;
    var stateNote = document.createElement('span');
    stateNote.setAttribute('style', 'font-size:.8rem;color:#5b7268;min-width:70px;text-align:center');
    stateNote.textContent = '';
    if (st === 'ready') {
      var on = document.createElement('button');
      on.type = 'button';
      on.setAttribute('style', 'min-height:44px;padding:0 22px;border:1px solid #e4d6ac;border-radius:999px;background:#fdf6e3;color:#7a5a13;font:700 .92rem Tajawal,system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 16px rgba(174,135,53,.16)');
      on.textContent = 'فعّل الإشعارات';
      var off = document.createElement('button');
      off.type = 'button';
      off.setAttribute('style', 'min-height:44px;padding:0 18px;border:1px solid #e2e8e2;border-radius:999px;background:#ffffff;color:#5b7268;font:700 .88rem Tajawal,system-ui,sans-serif;cursor:pointer');
      off.textContent = 'إيقاف';
      off.style.display = 'none';
      on.onclick = async function () {
        on.disabled = true; on.textContent = 'جارٍ التفعيل…'; stateNote.textContent = '';
        var r = await turnOn();
        on.disabled = false;
        if (r.ok) {
          on.style.display = 'none'; off.style.display = '';
          stateNote.textContent = 'مفعّلة على هذا الجهاز';
          stateNote.setAttribute('style', 'font-size:.8rem;color:#1c6b4f;font-weight:700;min-width:70px;text-align:center');
        } else {
          on.textContent = 'فعّل الإشعارات';
          stateNote.textContent = r.msg || '';
          stateNote.setAttribute('style', 'font-size:.8rem;color:#8a3b2f;min-width:70px;text-align:center;flex:1 1 100%');
        }
      };
      off.onclick = async function () {
        off.disabled = true; off.textContent = 'جارٍ الإيقاف…';
        var r = await turnOff();
        off.disabled = false; off.textContent = 'إيقاف';
        off.style.display = 'none'; on.style.display = '';
        stateNote.textContent = r.msg || '';
        stateNote.setAttribute('style', 'font-size:.8rem;color:#5b7268;min-width:70px;text-align:center');
      };
      actions.appendChild(on);
      actions.appendChild(off);
      actions.appendChild(stateNote);
      // If this device already holds a subscription, the card opens in its on state.
      (async function () {
        try {
          if (Notification.permission !== 'granted') return;
          var reg = await navigator.serviceWorker.getRegistration();
          var sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
          if (!sub) return;
          on.style.display = 'none'; off.style.display = '';
          stateNote.textContent = 'مفعّلة على هذا الجهاز';
          stateNote.setAttribute('style', 'font-size:.8rem;color:#1c6b4f;font-weight:700;min-width:70px;text-align:center');
        } catch (e) {}
      })();
    }
    var head = screen.querySelector('.clinic-profile-head');
    if (head && head.nextSibling) screen.insertBefore(card, head.nextSibling);
    else screen.insertBefore(card, screen.firstChild);
  }

  function tick() {
    if ((location.hash || '').indexOf('#/notifications') !== 0) return;
    /* The page around the card is part of the same brand: cream ground, the site's green for
       the title with its gold rule, and the back button in the cream-and-gold pair. */
    if (!document.getElementById('aya-notif-brand')) {
      var st = document.createElement('style');
      st.id = 'aya-notif-brand';
      st.textContent = ''
        + 'main.notifications{background:#f6f7f0!important;min-height:100vh}'
        + 'main.notifications .clinic-profile-head{background:#fffdf6;border:1px solid #e8e3d3;border-radius:18px;padding:16px 18px;margin-bottom:16px;box-shadow:0 8px 22px rgba(16,57,49,.05)}'
        + 'main.notifications .clinic-profile-head h1{color:#103931;font-size:1.35rem;font-weight:800;margin:0;line-height:1.5}'
        + 'main.notifications .clinic-profile-head h1:after{content:"";display:block;width:46px;height:3px;border-radius:99px;background:#d3a63a;margin-top:9px}'
        + 'main.notifications .clinic-profile-head p{color:#5b7268;margin:8px 0 0;font-size:.92rem;line-height:1.8}'
        + 'main.notifications button.portal-button{border:1px solid #e4d6ac!important;background:#fdf6e3!important;color:#7a5a13!important;border-radius:999px!important;padding:8px 20px!important;font-weight:700!important;box-shadow:0 4px 12px rgba(174,135,53,.14)}'
        + 'main.notifications button.portal-button:hover{background:#f8eed3!important}'
        + 'main.notifications .clinic-profile-body,main.notifications .notif-list{background:transparent}'
        + 'main.notifications .notif-empty,main.notifications p.empty{color:#5b7268}';
      document.head.appendChild(st);
    }
    build();
  }
  setInterval(tick, 1200);
  window.addEventListener('hashchange', function () { setTimeout(tick, 300); });
  tick();
})();
