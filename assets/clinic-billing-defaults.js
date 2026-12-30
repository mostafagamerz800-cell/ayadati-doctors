/* Clinic billing defaults.
   A clinic's price lives in one document, clinics/{id}/content/billing, and the subscription
   screen reads it as subscriptionPiastres / commissionPiastres. A clinic created by the app's
   sign-up form does not get that document, so the doctor would open «اشتراكك» and see 0 ج.م.

   This pass writes the agreed defaults the first time it sees an owned clinic without one:
   245 ج.م a month (24500 piastres) and 10 ج.م a directory visit (1000 piastres).

   It is create-only: it reads the document first and never touches one that exists, so a price
   changed later by hand is never overwritten. It runs once per page load, quietly, and does
   nothing for a visitor who is not a signed-in clinic owner. */
(function () {
  if (window.__ayaBillingDefaultsLoaded) return;
  window.__ayaBillingDefaultsLoaded = 1;

  var ENV = window.PF_ENV || {}, live = ENV.live || {};
  var OVERRIDE = window.__AYA_BILLING_ENV || null;
  var PROJECT = (OVERRIDE && OVERRIDE.project) || live.project || ENV.project || 'ayadati-halan-site';
  var DBID = (OVERRIDE && OVERRIDE.db) || null;
  var KEY = (OVERRIDE && OVERRIDE.key) || live.key || ENV.key || '';
  var BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/' +
    (DBID ? encodeURIComponent(DBID) : '(default)') + '/documents';

  var SUBSCRIPTION_PIASTRES = 24500;
  var COMMISSION_PIASTRES = 1000;

  window.__ayaBillingDefaults = {ran: false, wrote: [], skipped: [], failed: []};

  function session() {
    if (window.__DEMO_SESSION) return Promise.resolve(window.__DEMO_SESSION);
    return new Promise(function (res, rej) {
      var rq = indexedDB.open('firebaseLocalStorageDb');
      rq.onerror = function () { rej(new Error('idb')); };
      rq.onsuccess = function () {
        try {
          var g = rq.result.transaction('firebaseLocalStorage', 'readonly')
            .objectStore('firebaseLocalStorage').getAll();
          g.onsuccess = function () {
            var rows = g.result || [];
            for (var i = 0; i < rows.length; i++) {
              var v = rows[i] && rows[i].value;
              var t = v && v.stsTokenManager && v.stsTokenManager.accessToken;
              if (t) { res({token: t, uid: v.uid}); return; }
            }
            rej(new Error('no-session'));
          };
          g.onerror = function () { rej(new Error('idb-read')); };
        } catch (e) { rej(e); }
      };
    });
  }

  function ownedClinics(uid, token) {
    return fetch(BASE + ':runQuery?key=' + KEY, {
      method: 'POST',
      headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
      body: JSON.stringify({structuredQuery: {
        from: [{collectionId: 'clinics'}],
        where: {fieldFilter: {field: {fieldPath: 'ownerUid'}, op: 'EQUAL', value: {stringValue: uid}}},
        limit: 10
      }})
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      return (rows || []).filter(function (x) { return x.document; }).map(function (x) {
        return x.document.name.split('/').pop();
      });
    });
  }

  function hasBilling(clinicId, token) {
    return fetch(BASE + '/clinics/' + clinicId + '/content/billing?key=' + KEY, {
      headers: {Authorization: 'Bearer ' + token}
    }).then(function (r) { return r.ok; });
  }

  function writeBilling(clinicId, token) {
    return fetch(BASE + '/clinics/' + clinicId + '/content/billing?key=' + KEY, {
      method: 'PATCH',
      headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
      body: JSON.stringify({fields: {
        subscriptionPiastres: {integerValue: String(SUBSCRIPTION_PIASTRES)},
        commissionPiastres: {integerValue: String(COMMISSION_PIASTRES)},
        updatedAt: {integerValue: String(Date.now())},
        defaultsVersion: {integerValue: '1'},
        defaultsSource: {stringValue: 'clinic-created'}
      }})
    });
  }

  function run() {
    return session().then(function (s) {
      if (!s || !s.uid || !s.token) return;
      return ownedClinics(s.uid, s.token).then(function (ids) {
        return ids.reduce(function (chain, id) {
          return chain.then(function () {
            return hasBilling(id, s.token).then(function (exists) {
              if (exists) { window.__ayaBillingDefaults.skipped.push(id); return; }
              return writeBilling(id, s.token).then(function (r) {
                if (r.ok) window.__ayaBillingDefaults.wrote.push(id);
                else window.__ayaBillingDefaults.failed.push(id + ':' + r.status);
              });
            });
          });
        }, Promise.resolve());
      });
    }).then(function () {
      window.__ayaBillingDefaults.ran = true;
    }).catch(function () {
      // silent: a visitor, or a session that is not ready yet
    });
  }

  function boot() { run(); setTimeout(run, 4000); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
