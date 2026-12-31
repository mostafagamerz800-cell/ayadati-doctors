/* ---- id="aya-portal-ar-js" ---- */
(function(){
  function inPortal(){ try { return !!(document.querySelector('main.admin-app, .portal-layout, .aya-rail-signout')); } catch(e){ return false; } }
  function stored(){ try { return localStorage.getItem('pf-lang'); } catch(e){ return null; } }
  var done = false;
  function run(){
    if (done || !inPortal() || stored() !== 'en') return;
    done = true;
    try { if (sessionStorage.getItem('aya-portal-ar') === '1') return; sessionStorage.setItem('aya-portal-ar','1'); } catch(e){}
    try { localStorage.setItem('pf-lang','ar'); } catch(e){}
    location.reload();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(run, 500); });
  else setTimeout(run, 500);
  try { new MutationObserver(function(){ setTimeout(run, 500); }).observe(document.documentElement,{childList:true,subtree:true}); } catch(e){}
})();
;
/* ---- id="pf-success" ---- */
/* Every action that works should say so. This is the shared confirmation line for the flows that
   finish by changing the page under the person's hands: signing in, and creating an account. */
(function(){
  function lang(){ try { return localStorage.getItem('pf-lang') === 'en' ? 'en' : 'ar'; } catch(e){ return 'ar'; } }
  function toast(msg){
    var t = document.getElementById('pf-toast');
    if (!t){
      t = document.createElement('div');
      t.id = 'pf-toast';
      t.setAttribute('role','status');
      t.setAttribute('aria-live','polite');
      t.setAttribute('style','position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483003;max-width:calc(100vw - 32px);background:#123f35;color:#fff;padding:12px 20px;border-radius:999px;font:inherit;font-size:14px;font-weight:700;line-height:1.4;text-align:center;box-shadow:0 10px 30px rgba(16,57,49,.28);opacity:0;transition:opacity .18s ease;pointer-events:none');
      document.body.appendChild(t);
    }
    if (toast.__said) return;   /* one confirmation per page load, never a stuck banner */
    toast.__said = true;
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(t.__pfh);
    t.__pfh = setTimeout(function(){ t.style.opacity = '0'; setTimeout(function(){ if (t.parentNode) t.parentNode.removeChild(t); }, 400); }, 5000);
  }
  function signedIn(){
    return !!(document.querySelector('.aya-rail-signout') ||
              document.querySelector('#app-sheet .app-sheet-signout') ||
              document.querySelector('.portal-layout .portal-button'));
  }
  function atVerifyGate(){
    var b = document.body ? document.body.innerText : '';
    return /حسابك في انتظار تأكيد البريد|waiting for email confirmation/i.test(b || '');
  }
  var wasIn = null, sawGate = false, pending = false;
  try { pending = sessionStorage.getItem('pf-signin-pending') === '1'; } catch(e) {}
  document.addEventListener('click', function(ev){
    var el = ev.target && ev.target.closest ? ev.target.closest('button,a') : null;
    if (!el) return;
    var txt = (el.textContent || '') + ' ' + (el.getAttribute('aria-label') || '');
    var inTabs = !!(el.closest && el.closest('[role="tablist"]'));
    if (!inTabs && /تسجيل الدخول|Sign in/i.test(txt) && !/Google/i.test(txt)){
      try { sessionStorage.setItem('pf-signin-pending','1'); } catch(e) {}
      pending = true;
    }
  }, true);
  function tick(){
    if (!document.body) return;
    var now = signedIn();
    if (wasIn === null) { wasIn = now; }
    else if (!wasIn && now){
      toast(lang() === 'en' ? 'You are signed in.' : 'تم تسجيل الدخول.');
      wasIn = now;
    } else {
      wasIn = now;
    }
    if (pending && now){
      try { sessionStorage.removeItem('pf-signin-pending'); } catch(e) {}
      pending = false;
      toast(lang() === 'en' ? 'You are signed in.' : 'تم تسجيل الدخول.');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  function start(){ setTimeout(tick, 1500); setInterval(tick, 700); }
})();
;
/* ---- id="pf-billing-sync" ---- */
/* The doctor-invoices list used to live only in this browser, so a phone and a laptop showed
   different bills. It now belongs to the clinic: clinics/{c}/content/billing, one document,
   the whole list as JSON, and the browser copy is only a cache for the first paint. */
(function(){
  var KEY = 'ayadati_billing_v2', DOC = 'billing', FLAG = 'pf-billing-synced';
  function env(){ return window.PF_ENV || {}; }
  function base(){ var e = env(); return 'https://firestore.googleapis.com/v1/projects/' + e.project + '/databases/' + encodeURIComponent(e.db) + '/documents'; }
  function clinicId(){ try { var s = window.__clinicState ? window.__clinicState() : null; return s && s.id ? s.id : ''; } catch(e){ return ''; } }
  function nativeSet(k, v){ try { Storage.prototype.setItem.call(localStorage, k, v); } catch(e){} }
  function onBilling(){ return /^#\/billing/.test(location.hash || ''); }
  var pushTimer = null, pushing = false;
  function push(raw){
    var c = clinicId(); if (!c) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(async function(){
      if (pushing) return; pushing = true;
      try {
        var tok = window.__idToken ? await window.__idToken() : '';
        if (!tok) return;
        var body = { fields: { updatedAt: { integerValue: String(Date.now()) }, data: { stringValue: raw } } };
        await fetch(base() + '/clinics/' + c + '/content/' + DOC + '?updateMask.fieldPaths=updatedAt&updateMask.fieldPaths=data', {
          method: 'PATCH',
          headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      } catch(e){} finally { pushing = false; }
    }, 400);
  }
  /* Every save the screen makes passes through here, so the database follows the browser. */
  var orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function(k, v){
    orig.call(this, k, v);
    if (k === KEY) { try { push(v); } catch(e){} }
  };
  async function pull(){
    var c = clinicId(); if (!c) return;
    var tok = '';
    try { tok = window.__idToken ? await window.__idToken() : ''; } catch(e){ return; }
    if (!tok) return;
    try {
      var r = await fetch(base() + '/clinics/' + c + '/content/' + DOC, { headers: { Authorization: 'Bearer ' + tok } });
      if (r.status === 404){
        /* Nothing stored yet: the list in this browser becomes the clinic's list. */
        var local = null; try { local = localStorage.getItem(KEY); } catch(e){}
        if (local) push(local);
        return;
      }
      if (!r.ok) return;
      var j = await r.json();
      var raw = j && j.fields && j.fields.data && j.fields.data.stringValue ? j.fields.data.stringValue : '';
      if (!raw) return;
      var localRaw = null; try { localRaw = localStorage.getItem(KEY); } catch(e){}
      if (localRaw === raw) { try { sessionStorage.removeItem(FLAG); } catch(e){} return; }
      nativeSet(KEY, raw);
      /* The screen reads the browser copy when it mounts; if it is already showing the old
         list, one reload puts the clinic's numbers on screen. Once per page load only. */
      if (onBilling()){
        var done = false; try { done = sessionStorage.getItem(FLAG) === '1'; } catch(e){}
        if (!done){ try { sessionStorage.setItem(FLAG, '1'); } catch(e){} location.reload(); }
      }
    } catch(e){}
  }
  function tick(){
    if (!document.body) return;
    if (onBilling()) pull();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  function start(){ setTimeout(tick, 1200); setInterval(tick, 4000); }
})();
;
/* ---- id="pf-lang" ---- */
(function(){
  var KEY='pf-lang';
  var DBG = (location.search.match(/pfdebug=([a-z,]+)/) || [])[1] || '';
  var NO_DIR = DBG.indexOf('nodir') >= 0;
  var NO_OBS = DBG.indexOf('noobs') >= 0;
  try {
    var _NF = Intl.NumberFormat;
    var forceLatn = function(loc){ return (typeof loc === 'string' && loc.indexOf('-u-nu-') < 0) ? loc + '-u-nu-latn' : loc; };
    var NF = function(loc, opts){ return new _NF(forceLatn(loc), opts); };
    NF.prototype = _NF.prototype;
    NF.supportedLocalesOf = _NF.supportedLocalesOf;
    Intl.NumberFormat = NF;
    var _DTF = Intl.DateTimeFormat;
    var DTF = function(loc, opts){ return new _DTF(forceLatn(loc), opts); };
    DTF.prototype = _DTF.prototype;
    DTF.supportedLocalesOf = _DTF.supportedLocalesOf;
    Intl.DateTimeFormat = DTF;
    ['toLocaleString','toLocaleDateString','toLocaleTimeString'].forEach(function(m){
      var orig = Date.prototype[m];
      Date.prototype[m] = function(loc, opts){ return orig.call(this, forceLatn(loc || 'ar-EG'), opts); };
    });
    var _num = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function(loc, opts){ return _num.call(this, forceLatn(loc || 'ar-EG'), opts); };
  } catch (e) {}

  var DICT={
    "يومك":"Today","الطابور":"Queue","لوحة العيادة":"Clinic dashboard","الرسائل":"Messages",
    "الحسابات والأدوات":"Accounts & tools","الإعلانات":"Announcements","عياداتك":"Your clinics",
    "فريق الاستقبال":"Reception team","محاسبة العيادة":"Clinic accounting","فواتير الأطباء":"Doctor invoices",
    "واجهة العيادة":"Clinic page","الإعدادات":"Settings","بيانات العيادة":"Clinic details",
    "تسجيل الخروج":"Sign out","رجوع":"Back","إغلاق":"Close","المزيد":"More","تم":"Done",
    "متابعة":"Continue","اعتماد":"Approve","رفض":"Reject","متابعة من غير تأكيد الآن":"Continue without verifying",
    "تحقّقت من بريدي":"I verified my email","إعادة إرسال الرسالة":"Resend the email",
    "عيادتي حالًا":"Ayadati Halan","بوابة المريض":"Patient portal","المريض":"Patient","الطبيب":"Doctor",
    "مريض جديد؟ أنشئ حساباً":"New patient? Create an account","دخول بوابة المريض":"Patient portal sign-in",
    "دخول بوابة الاستقبال":"Reception sign-in","دخول بوابة الدكتور":"Doctor sign-in",
    "تسجيل الدخول":"Sign in","البريد الإلكتروني":"Email","كلمة المرور":"Password",
    "نسيت كلمة المرور؟":"Forgot your password?","المتابعة باستخدام Google":"Continue with Google",
    "احجز مع دكتور":"Book with a doctor","سجّل عيادتك":"Register your clinic",
    "حجوزاتي":"My bookings","الأطباء":"Doctors","التخصص":"Specialty","المحافظة":"Governorate",
    "اختر المحافظة أولًا":"Choose a governorate first","العنوان":"Address",
    "سعر الكشف (جنيه)":"Consultation fee (EGP)","المواعيد":"Appointments","احجز":"Book",
    "تأكيد الحجز":"Confirm booking","الاسم":"Name","الموبايل":"Mobile","رأيك":"Your feedback",
    "أرسل رأيك":"Send your feedback","الوضع الداكن":"Dark mode","الوضع الفاتح":"Light mode",
    "التبديل إلى الوضع الداكن":"Switch to dark mode","التبديل إلى الوضع الفاتح":"Switch to light mode",
    "جارٍ التحميل":"Loading…","جارٍ الحفظ…":"Saving…","تم ✓":"Done ✓","خطأ غير معروف":"Unknown error",
    "مريض":"Patient","طبيب":"Doctor","استقبال":"Reception","الحسابات":"Accounts",
    "مساحة بسيطة، لرعاية أفضل.":"Simple space, better care.",
    "كل واحد في مكانه":"Everyone in their place",
    "مرحبًا بك في عيادتك.":"Welcome to your clinic.",
    "اختر بوابتك، ثم سجّل الدخول إلى حسابك.":"Choose your portal, then sign in to your account.",
    "لديك عيادة؟ سجّل عيادتك":"Have a clinic? Register your clinic",
    "حساب المريض الجديد يفتح بوابة المريض مباشرة. حساب العيادة يفتح بوابة الطبيب بعد تسجيل العيادة.":"A new patient account opens the patient portal directly. A clinic account opens the doctor portal after you register the clinic.",
    "حجزك، رقم دورك، ومتابعة طلبك.":"Your booking, your queue number, and your request status.",
    "بوابة الاستقبال":"Reception portal",
    "طلبات الحجز، وتنظيم الوصول.":"Booking requests and arrival check-in.",
    "بوابة الدكتور":"Doctor portal",
    "طابور الكشف، والحالة الموجودة في الغرفة.":"The queue and who is in the room.",
    "دخول بوابة المريض":"Enter the patient portal",
    "دخول بوابة الاستقبال":"Enter the reception portal",
    "دخول بوابة الدكتور":"Enter the doctor portal",
    "دخول":"Enter ",
    "طلبات الحجز، التأكيد، وتنظيم الوصول.":"Booking requests, confirmations, and arrival check-in.",
    "طابور الكشف والحالة الموجودة في الغرفة.":"The consultation queue and who is in the room.",
    "للحسابات المصرح لها فقط":"For authorised accounts only",
    "تعذّر فتح الصفحة":"Couldn't open the page",
    "أعد المحاولة لفتح الصفحة.":"Try opening the page again.",
    "إعادة المحاولة":"Try again",
    "رعاية أقرب. يوم أهدى.":"Closer care. A calmer day.",
    "مساحة بسيطة،":"A simple space,",
    "لرعاية أفضل.":"for better care.",
    "عيادتك ومواعيدك في مكان واحد.":"Your clinic and your appointments in one place.",
    "من الحجز الأول إلى متابعة دورك.":"From your first booking to tracking your turn.",
    "تفاصيل أقل.":"Fewer details.",
    "اهتمام أكبر.":"More attention.",
    "تغيير البوابة":"Change portal",
    "حساب جديد":"New account",
    "أهلًا بك في عيادتي حالًا":"Welcome to Ayadati Halan",
    "ادخل إلى حسابك وأكمل يومك.":"Sign in to your account and get on with your day.",
    "المتابعة باستخدام":"Continue with ",
    "أو بالبريد الإلكتروني":"or with email",
    "ليس لديك حساب؟":"No account yet?",
    "أنشئ حسابًا جديدًا":"Create a new account",
    "اهتمام بك في كل خطوة.":"Care at every step.",
    "فعّل الإشعارات ليصلك موعدك":"Turn on notifications to get your appointment",
    "فعّل الإشعارات":"Turn on notifications",
    "لاحقًا":"Later",
    "دليل الأطباء":"Doctor directory",
    "اعثر على طبيبك":"Find your doctor",
    "ابحث بالاسم، بالتخصص أو بالمنطقة.":"Search by name, specialty or area.",
    "كل التخصصات":"All specialties",
    "مفتوح الآن":"Open now",
    "أي تقييم":"Any rating",
    "٤ نجوم أو أكثر":"4 stars or more",
    "٣ نجوم أو أكثر":"3 stars or more",
    "استخدم موقعي":"Use my location",
    "لا توجد عيادات معروضة الآن":"No clinics listed yet",
    "أول عيادة معتمدة تظهر هنا.":"The first approved clinic shows up here.",
    "حدّث الدليل":"Refresh the directory",
    "الأطباء المسجّلون":"Registered doctors",
    "نتيجة":"results",
    "جديد":"New",
    "الموقع على الخريطة":"Location on the map",
    "احجز مع الطبيب":"Book with this doctor",
    "الزجازيج":"El Zagazig",
    "اسم الطبيب أو المنطقة":"Doctor name or area",
    "باطنة":"Internal medicine",
    "كل الأطباء":"All doctors",
    "دقيقة":"min",
    "ساعة":"hour",
    "المواعيد المتاحة":"Available appointments",
    "جارٍ تحميل المواعيد المتاحة…":"Loading available appointments…",
    "اختر الموعد أولاً.":"Choose a time first.",
    "أكد الحجز":"Confirm the booking",
    "تأكيد الحجز":"Confirm booking",
    "تم حفظ حجزك":"Your booking is saved",
    "الحجز باسم حسابك":"The booking is under your account",
    "إلغاء الموعد":"Cancel the appointment",
    "تغيير الموعد":"Change the appointment",
    "الموعد القادم":"Next appointment",
    "انتهى وقت الحجز":"The booking window has closed",
    "حالة الحجز اتغيّرت. حدّث الصفحة قبل المحاولة.":"The booking changed. Refresh the page and try again.",
    "رقم الدور":"Queue number",
    "تسجيل الوصول":"Check in",
    "تأكيد الاستقبال":"Reception confirmation",
    "انتهاء الزيارة":"Visit ended",
    "اكتب رسالتك عن الموعد…":"Write your message about the appointment…",
    "إلغاء":"Cancel",
    "المواعيد":"Appointments",
    "اختر اليوم والوقت":"Choose a day and time",
    "السبت":"Saturday",
    "الأحد":"Sunday",
    "الاثنين":"Monday",
    "الثلاثاء":"Tuesday",
    "الأربعاء":"Wednesday",
    "الخميس":"Thursday",
    "الجمعة":"Friday",
    "تاريخ آخر":"Other date",
    "عرض باقي المواعيد":"Show more times",
    "راجع بيانات الحجز":"Review your booking",
    "رقم المحمول":"Mobile number",
    "بعد اختيار الوقت ستظهر بيانات تأكيد الحجز.":"The booking details appear once you pick a time.",
    "لمحة عن الطبيب":"About the doctor",
    "مواعيد العمل":"Working hours",
    "احجز في هذه العيادة":"Book at this clinic",
    "سجّل الدخول للحجز":"Sign in to book",
    "ستعود إلى صفحة الطبيب لاختيار الموعد بعد تسجيل الدخول.":"You'll come back to the doctor's page to pick a time after signing in.",
    "انتقل إلى بوابة المريض":"Go to the patient portal",
    "حجزك، رقم دورك":"Your booking and queue number",
    /* the public landing page, in the same register as the Arabic */
    "للأطباء وأصحاب العيادات في مصر":"For doctors and clinic owners in Egypt", "من الحجز إلى الكشف":"From booking to consultation",
    "نظّم مواعيد عيادتك":"Appointments in order,", "ودور كل مريض.":"every patient in turn.",
    "يحجز المريض إلكترونيًا ويعرف رقم دوره. يسجّل الاستقبال وصوله، وتتابع أنت تحديث الطابور من شاشة العيادة.":"Patients book online and know their place in the queue. Reception marks them arrived, and you move the queue on from the clinic screen.", "افتح التطبيق":"Open the app",
    "شاشة العيادة":"Clinic screen",
    "مباشر":"Live", "الدور الحالي":"Now serving",
    "١٢":"12", "في الكشف: ١":"In consultation: 1",
    "في الانتظار: ٢":"Waiting: 2", "الدور التالي: ١٣":"Next in line: 13",
    "حجز منظّم، وطابور واضح.":"Ordered bookings. A queue everyone can see.", "وضوح":"Clarity",
    "الطابور أمامك مباشرة، لا على الورق.":"The queue in front of you, not on paper.", "بساطة":"Simplicity",
    "يسجّل الاستقبال الوصول، وينادي الطبيب الرقم.":"Reception marks arrivals; the doctor calls the number.", "صراحة":"Honesty",
    "ما يظهر في هذه الصفحة هو ما في التطبيق.":"What this page shows is what the app does.", "الطابور خطوة بخطوة":"The queue, step by step",
    "شاهد الطابور يتحرك":"Watch the queue move", "ثلاث خطوات تُحدّث الشاشة نفسها: يحجز المريض، ويسجّل الاستقبال وصوله، وينادي الطبيب الرقم.":"Three steps update the same screen: the patient books, reception marks them arrived, and the doctor calls the number.",
    "١":"1", "المريض يحجز":"The patient books",
    "يُقفل الموعد باسمه، ولا يظهر لغيره.":"The slot is held under their name and is no longer offered to anyone else.", "٢":"2",
    "الاستقبال يسجّل الوصول":"Reception marks the arrival", "يدخل المريض الطابور برقمه، ويظهر الانتظار للعيادة كاملة.":"The patient joins the queue with their number, and the whole clinic sees the wait.",
    "٣":"3", "الطبيب ينادي الدور":"The doctor calls the turn",
    "يتقدّم الرقم، ويصبح التالي جاهزًا.":"The number moves on and the next patient is ready.", "طابور العيادة":"Clinic queue",
    "مثال توضيحي":"Illustrative example", "مريم س.":"Mariam S.",
    "محجوز":"Booked", "تم الوصول":"Arrived",
    "في الكشف":"In consultation", "١٣":"13",
    "أحمد ع.":"Ahmed A.", "١٤":"14",
    "سارة م.":"Sara M.", "نادى الطبيب ١٢. الدور التالي: ١٣.":"The doctor called 12. Next in line: 13.",
    "ما الذي تستطيع فعله؟":"What you can do", "حجز إلكتروني":"Online booking",
    "يختار المريض من مواعيدك المتاحة، ولا يظهر الموعد المحجوز لغيره.":"Patients pick from the slots you have open, and a booked slot is no longer offered to anyone else.", "شاشة للاستقبال وطابور مباشر":"A screen for reception and a live queue",
    "تضيف فريق الاستقبال إلى عيادتك، ويدخل كل موظف بحسابه. يُحدَّث الوصول والدور في الطابور نفسه.":"Add your reception team to the clinic, each signing in with their own account. Arrivals and turns update on the same queue.", "الإلغاء وعدم الحضور":"Cancellations and no-shows",
    "يُتاح الموعد إذا أُلغي، أو أكّد الاستقبال الوصول، أو انقضى وقته. ويُسجَّل عدم الحضور بشكل منفصل.":"A slot is released when it is cancelled, when reception confirms the visit, or when its time has passed. A no-show is recorded separately.", "أكثر من عيادة من حساب واحد":"More than one clinic from a single account",
    "تنتقل بين فروعك دون تسجيل خروج ودخول. لكل فرع طابوره واستقباله، وتظهر الإجماليات معًا.":"Move between your branches without signing out and back in. Each branch has its own queue and reception, and the totals appear together.", "بعد التوثيق":"After verification",
    "تظهر عيادتك في دليل المرضى":"Your clinic appears in the patient directory", "سجّل عيادتك، ووثّقها برقم القيد في النقابة وصورة الكارنيه، وبعد الموافقة تظهر في دليل الأطباء. يفتح المريض الدليل دون حساب، ويبحث بالاسم أو التخصص أو المنطقة، ويطّلع على التخصص والعنوان والمواعيد، ويحجز من البطاقة نفسها.":"Register your clinic and verify it with your syndicate registration number and a photo of your membership card; once approved, it appears in the doctor directory. Patients open the directory without an account, search by name, specialty or area, read the specialty, address and open times, and book from the card itself.",
    "ليس وعدًا بالمرضى. الوعد أن تظهر عيادتك في الدليل، والدليل ما زال في بدايته.":"This is not a promise of patients. The promise is that your clinic appears in the directory, and the directory is still in its early days.", "أ":"A",
    "د. أحمد سامي":"Dr. Ahmed Samy", "عيادة النور":"Al Noor Clinic",
    "لا يوجد تقييم بعد":"No ratings yet", "المهندسين، الجيزة":"Mohandessin, Giza",
    "٩:٠٠ - ٥:٠٠":"9:00 - 5:00", "· الكشف ٢٠ دقيقة":"· 20-minute visit",
    "قبل التسجيل":"Before you register", "لماذا تثق بنا":"Why trust us",
    "نحن منتج صغير عربي في بدايته. وبدلًا من أرقام، نوضّح ما يحدث بدقة.":"We're a small, Arabic-first product that's just getting started. Instead of numbers, we tell you exactly how it works.", "من يطّلع على بيانات المريض":"Who sees patient data",
    "يظهر الموعد للعيادة التي حُجز فيها فقط. يدخل كل موظف استقبال بحسابه، ويُسجَّل كل وصول أو كشف في سجل الزيارة باسم من نفّذه.":"An appointment is visible only to the clinic it was booked with. Each receptionist signs in with their own account, and every arrival or consultation is recorded in the visit log under the name of whoever did it.", "بيانات عيادتك تبقى في عيادتك":"Your clinic's data stays in your clinic",
    "المواعيد والطابور وسجل الزيارة ملك لك ولفريقك، ولا تظهر لعيادة أخرى.":"Appointments, the queue and the visit log belong to you and your team, and are not shown to any other clinic.", "نسخة مبكرة، ونعمل معك مباشرة":"An early version, and we build it with you",
    "نحن في بداية الطريق ونعمل مع أوائل العيادات بشكل مباشر. يُنفَّذ ما يُطلب، وتصلنا الملاحظات دون وسطاء.":"We're just getting started, and we work directly with the first clinics. What you ask for gets built, and feedback reaches us without middlemen.", "مصري وعربي من البداية":"Egyptian and Arabic from day one",
    "الواجهة والنصوص بالعربية، ومبنية لعيادات في مصر: مواعيد، واستقبال، وطابور.":"The interface and the copy are in Arabic, built for clinics in Egypt: appointments, reception and a queue.", "أسئلة الأطباء":"Doctors' questions",
    "أسئلة تُطرح قبل التجربة، وإجاباتها مأخوذة مما ينفّذه التطبيق فعلًا.":"The questions doctors ask before trying it, answered from what the app actually does.", "كيف أبدأ؟":"How do I start?",
    "افتح التطبيق وأنشئ حسابًا، ثم أدخل بيانات العيادة والتخصص والعنوان. بعد ذلك حدّد مواعيد العمل، ويحجز المرضى من المواعيد المتاحة.":"Open the app and create an account, then enter the clinic details, specialty and address. Then set your working hours, and patients book from the open slots.",
    "هل يوجد عقد أو التزام؟":"Is there a contract or a commitment?", "لا يوجد عقد ولا التزام، ولا يُخصم أي مبلغ من بطاقتك. الاشتراك والعمولة يتفق عليهما معك قبل التشغيل، وتظهر تفاصيلهما داخل حساب عيادتك.":"No contract and no commitment, and nothing is taken from your card. The subscription and the commission are agreed with you before the clinic goes live, and their details appear inside your clinic account.", "يفتح المريض دليل الأطباء دون حساب، ويبحث بالاسم أو التخصص أو المنطقة، ثم يفتح بطاقة العيادة ويختار من المواعيد المتاحة. عند الحجز يُنشئ حسابًا مبسطًا، وبعدها يظهر الموعد عند الاستقبال وفي الطابور.":"A patient opens the doctor directory without an account and searches by name, specialty or area, then opens the clinic card and picks from the open slots. Booking creates a simple account, and the appointment then shows at reception and in the queue.",
    "إذا ألغى المريض الحجز، يعود الموعد متاحًا؟":"If a patient cancels, does the slot open up again?", "نعم. يُحرَّر الموعد ويعود إلى المواعيد المتاحة، ويمكن لشخص آخر حجزه.":"Yes. The slot is released and returns to the open slots, and someone else can book it.",
    "وإذا لم يحضر المريض؟":"And if the patient does not turn up?", "يسجّل الاستقبال عدم الحضور بسبب مكتوب، وتُسجَّل الحالة منفصلة عن الإلغاء. انقضاء وقت الموعد وحده لا يُعدّ عدم حضور.":"Reception records the no-show with a written reason, and it is recorded separately from a cancellation. A slot's time passing on its own is not a no-show.",
    "هل لفريق الاستقبال حسابات مستقلة؟":"Does the reception team get separate accounts?", "نعم. يضيف صاحب العيادة موظفي الاستقبال، ويدخل كل منهم بحسابه، ويُسجَّل كل وصول أو كشف في سجل الزيارة باسمه.":"Yes. The clinic owner adds reception staff, each signs in with their own account, and every arrival or consultation is recorded in the visit log under their name.",
    "هل يمكنني إدارة أكثر من فرع من الحساب نفسه؟":"Can I manage more than one branch from the same account?", "نعم. تنتقل بين الفروع دون تسجيل خروج ودخول. لكل فرع طابوره واستقباله، وتظهر الإجماليات معًا.":"Yes. Move between branches without signing out. Each branch has its own queue and reception, and the totals appear together.",
    "هل تظهر بيانات المرضى لعيادة أخرى؟":"Is patient data visible to another clinic?", "لا. يظهر الموعد للعيادة التي حُجز فيها فقط، ولا يظهر لعيادة أخرى.":"No. An appointment is visible only to the clinic it was booked with.",
    "هل أحتاج إلى إنترنت في العيادة؟ وماذا يحدث عند انقطاعه؟":"Do I need internet in the clinic, and what happens when it drops?", "نعم، يعمل التطبيق من المتصفح ويحتاج اتصالًا بالإنترنت. عند الانقطاع تتوقف الشاشات عن التحديث ويتوقف الحجز، ويعود تلقائيًا عند عودة الاتصال. لا توجد نسخة تعمل دون إنترنت.":"Yes. The app runs in the browser and needs a connection. When the connection drops the screens stop updating and booking stops, and it picks up again on its own when the connection returns. There is no offline version.",
    "هل أحتاج إلى تحميل تطبيق؟":"Do I need to download an app?", "لا. يعمل من المتصفح على الهاتف والحاسب.":"No. It runs in the browser on phone and computer.",
    "آراء العملاء":"Patient reviews", "شاركنا رأيك في عيادتي حالًا.":"Tell us what you think of Ayadati Halan.",
    "التقييم":"Rating", "١ من ٥":"1 out of 5",
    "٢ من ٥":"2 out of 5", "٣ من ٥":"3 out of 5",
    "٤ من ٥":"4 out of 5", "٥ من ٥":"5 out of 5",
    "اسمك (اختياري)":"Your name (optional)", "ما أعجبك أو ما أزعجك":"What you liked, or what got in the way",
    "لوحة الإدارة":"Admin dashboard",
    "محاسبة المنصة":"Platform accounting",
    "التنبيهات":"Notifications",
    "التنقل":"Navigation",
    "القائمة":"Menu",
    "الحساب الحالي":"Current account",
    "عيادتي حالًا، الرئيسية":"Ayadati Halan, home",
    "التبديل إلى الوضع الداكن":"Switch to dark mode",
    "تسجيل الخروج":"Sign out",
    "بوابة الطبيب":"Doctor portal",
    "خروج":"Sign out",
    "مرحبًا,":"Hello,",
    "تابع مواعيدك ورقم دورك وحالة الزيارة.":"Track your appointments, your queue number and your visit status.",
    "لا توجد حجوزات بعد.":"No bookings yet.",
    "تصفّح الأطباء في الدليل":"Browse the doctors in the directory",
    "روشتاتي":"My prescriptions",
    "الروشتات التي كتبها الطبيب في زياراتك.":"The prescriptions your doctor wrote during your visits.",
    "لا توجد روشتات بعد. تظهر هنا بعد أول زيارة يكتب فيها الطبيب الروشتة.":"No prescriptions yet. They show up here after the first visit where the doctor writes one.",
    "جارٍ تحميل بوابتك من صلاحيات العيادة…":"Loading your portal from the clinic's permissions…",
    "جارٍ التحميل…":"Loading…",
    "جارٍ تحميل المحادثات…":"Loading conversations…",
    "صلاحيات الحساب":"Account permissions",
    "هذه البوابة غير متاحة لحسابك.":"This portal isn't available to your account.",
    "حاولت فتح":"You tried to open",
    ". الصلاحية الحالية لحسابك هي":". Your account's current role is",
    "تغيير الرابط أو اختيار بوابة أخرى لا يمنح صلاحيات الموظفين.":"Changing the link or picking another portal doesn't grant staff permissions.",
    "افتح":"Open",
    "هذه الصفحة لأصحاب العيادات وفريقها فقط.":"This page is for clinic owners and their team only.",
    "الفروع لحساب صاحب العيادة فقط.":"Branches are for the clinic owner's account only.",
    "إدارة فريق الاستقبال لصاحب العيادة فقط.":"Reception team management is for the clinic owner only.",
    "إعلانات العيادة متاحة لحساب الطبيب أو الاستقبال فقط.":"Clinic announcements are for doctor or reception accounts only.",
    "سجّل الدخول من حساب العيادة أولًا.":"Sign in with the clinic account first.",
    "الإعلانات تحتاج حساب العيادة.":"Announcements need a clinic account.",
    "رسائل العيادة":"Clinic messages",
    "محادثاتي مع العيادات":"My conversations with clinics",
    "لأسئلة المواعيد والعنوان وترتيبات الزيارة, وليس للحالات العاجلة.":"For questions about appointments, the address and visit arrangements, not for emergencies.",
    "المحادثات":"Conversations",
    "لا توجد محادثات بعد":"No conversations yet",
    "ابدأ محادثة مع عيادة حجزت لديها, أو عد إلى دليل الأطباء.":"Start a conversation with a clinic you booked with, or go back to the doctor directory.",
    "اختر محادثة":"Choose a conversation",
    "تظهر الرسائل وتفاصيل الموعد هنا.":"Messages and appointment details show up here.",
    "قائمة المحادثات":"Conversations list",
    "لا توجد محادثات بهذا الاسم.":"No conversations with that name.",
    "رأيك في الموقع":"Your feedback on the site",
    "رأيك يهمّنا: اذكر التقييم, وما أزعجك أو أعجبك. لا يلزم اسمك ولا رقمك, وكل حقل اختياري غير التقييم أو التعليق (واحد منهم على الأقل)":"Your feedback matters: give the rating, and say what got in your way or what you liked. Your name and number aren't needed, and every field is optional except the rating or the comment (at least one of them).",
    "تعليقك":"Your comment",
    "هل ترغب في أن نتواصل معك؟ (اختياري)":"Would you like us to get back to you? (optional)",
    "عن أي شاشة تتحدث؟":"Which screen are you talking about?",
    "دليل العيادات":"Clinic directory",
    "مكان آخر":"Somewhere else",
    "موبايل أو إيميل":"Mobile or email",
    "مثال: الحجز سهل، لكن أريد رؤية الموعد المتاح بسرعة أكبر.":"Example: booking is easy, but I want to see the open slot faster.",
    "حسابك, والوصول السريع لباقي الصفحات.":"Your account, and quick access to the rest of the pages.",
    "الحساب":"Account",
    "مسجل بحساب":"Signed in with",
    "نوع الحساب":"Account type",
    "روابط":"Links",
    "كل ما جرى في حسابك يمكنك الرجوع إليه في أي وقت.":"Everything that happened on your account, to look back on at any time.",
    "لا توجد تنبيهات بعد. ستجد هنا أول حجز أو زيارة.":"No notifications yet. Your first booking or visit shows up here.",
    "بعد التسجيل يمكنك فتح بوابة الطبيب مباشرة, دون انتظار موافقة.":"After you sign up you can open the doctor portal straight away, with no approval wait.",
    "اسم العيادة (اختياري)":"Clinic name (optional)",
    "اسم الدكتور":"Doctor name",
    "اختر التخصص":"Choose the specialty",
    "اختر المحافظة":"Choose the governorate",
    "المركز":"District",
    "عنوان العيادة":"Clinic address",
    "رابط العيادة على خرائط جوجل":"The clinic's link on Google Maps",
    "افتح المكان على خرائط جوجل, اضغط مشاركة, وألصق الرابط هنا.":"Open the place on Google Maps, tap Share, and paste the link here.",
    "رقم الموبايل":"Mobile number",
    "افتح عيادتي":"Open my clinic",
    "رجوع للبوابات":"Back to the portals",
    "طب عام":"General practice",
    "طب الأسرة":"Family medicine",
    "أطفال":"Pediatrics",
    "قلب":"Cardiology",
    "جلدية":"Dermatology",
    "عظام":"Orthopedics",
    "نساء وتوليد":"Obstetrics & gynecology",
    "عيون":"Ophthalmology",
    "أنف وأذن وحنجرة":"ENT",
    "أسنان":"Dentistry",
    "مخ وأعصاب":"Neurology",
    "طب نفسي":"Psychiatry",
    "مسالك بولية":"Urology",
    "كلى":"Nephrology",
    "جهاز هضمي وكبد":"Gastroenterology & hepatology",
    "غدد صماء وسكر":"Endocrinology & diabetes",
    "صدر":"Pulmonology",
    "روماتيزم":"Rheumatology",
    "أوعية دموية":"Vascular medicine",
    "جراحة عامة":"General surgery",
    "جراحة مخ وأعصاب":"Neurosurgery",
    "تجميل":"Cosmetic surgery",
    "أورام":"Oncology",
    "دم":"Hematology",
    "حساسية ومناعة":"Allergy & immunology",
    "علاج طبيعي":"Physiotherapy",
    "تخاطب":"Speech therapy",
    "تغذية":"Nutrition",
    "ذكورة":"Andrology",
    "مسنين":"Geriatrics",
    "علاج الألم":"Pain management",
    "تخصص آخر":"Other specialty",
    "أسوان":"Aswan",
    "اسوان":"Aswan",
    "أسيوط":"Asyut",
    "الإسماعيلية":"Ismailia",
    "الاسكندرية":"Alexandria",
    "البحر الأحمر":"Red Sea",
    "البحيرة":"Beheira",
    "الجيزة":"Giza",
    "الدقهلية":"Dakahlia",
    "السويس":"Suez",
    "الشرقية":"Sharqia",
    "الغربية":"Gharbia",
    "الفيوم":"Fayoum",
    "القاهرة":"Cairo",
    "القليوبية":"Qalyubia",
    "المنوفية":"Menoufia",
    "المنيا":"Minya",
    "الوادى الجديد":"New Valley",
    "بنى سويف":"Beni Suef",
    "بورسعيد":"Port Said",
    "جنوب سيناء":"South Sinai",
    "دمياط":"Damietta",
    "سوهاج":"Sohag",
    "شمال سيناء":"North Sinai",
    "قنا":"Qena",
    "كفر الشيخ":"Kafr El Sheikh",
    "مدينة الأقصر":"Luxor",
    "مطروح":"Matrouh",
    "الإدارة":"Admin",
    "إدارة عيادتي حالًا":"Ayadati Halan admin",
    "لوحة تشغيل عيادتي حالًا":"Ayadati Halan operations dashboard",
    "تابع الحجوزات والعيادات وحركة الموقع, وادعم الحسابات من غير الاطلاع على الملفات الطبية.":"Follow bookings, clinics and site activity, and support accounts without seeing medical files.",
    "التقييمات":"Ratings",
    "طلبات التوثيق":"Verification requests",
    "البوابات":"Portals",
    "جلسات على الموقع الآن":"Sessions on the site right now",
    "غير متاح":"Not available",
    "نبضة خلال آخر 3 دقائق. تقدير للجلسات المفتوحة, وليس للأشخاص; جهازان يُحسبان مرتين.":"A heartbeat within the last 3 minutes. An estimate of open sessions, not people; two devices count twice.",
    "عيادات نشطة الآن":"Clinics active right now",
    "العيادات بحالة نشطة في سجلات المنصة.":"Clinics in an active state in the platform records.",
    "حجوزات الشهر الحالي":"This month's bookings",
    "من عدّاد الحجوزات للعيادات التي رُصدت في هذا الشهر.":"From the bookings counter for clinics seen this month.",
    "تقارير التشغيل":"Operations reports",
    "الأرقام خلال فترة":"The numbers over a period",
    "قارن كل فترة بالفترة السابقة بنفس عدد الأيام. المواعيد بتوقيت القاهرة.":"Each period is compared with the one before it over the same number of days. Times are Cairo time.",
    "عرض التقرير":"Show the report",
    "نزّل CSV":"Download CSV",
    "دعم الحسابات":"Account support",
    "من":"From",
    "إلى":"To",
    "1 من 5":"1 of 5",
    "2 من 5":"2 of 5",
    "3 من 5":"3 of 5",
    "4 من 5":"4 of 5",
    "5 من 5":"5 of 5",
    "ابحث عن طبيب":"Search for a doctor",
    "اسم الطبيب أو المنطقة":"Doctor name or area",
    "عيادة النيل":"Nile Clinic",
    "أحمد سامي":"Ahmed Samy",
    "مثال: 150":"e.g. 150",
    "مثال: 12 شارع التحرير، الدقي، الجيزة":"e.g. 12 Tahrir St, Dokki, Giza",
    "جارٍ التحميل":"Loading",
    "تثبيت التطبيق":"Install the app",
    "التخصص":"Specialty",
    "التقييم":"Rating",
    "الاسم دون لقب. يضيف الموقع «د.» تلقائيًا, ويُعرض كـ «":"Just the name, no title. The site adds \"Dr.\" and shows it as «",
    "مثال: ١٥٠":"e.g. 150",
    "مثال: ١٢ شارع التحرير، الدقي، الجيزة":"e.g. 12 Tahrir St, Dokki, Giza",
    "الدخول مرتبط بعضوية فريق العيادة. اختيار البوابة أو إنشاء حساب مريض لا يمنح صلاحية ":"Signing in is tied to clinic staff membership. Choosing a portal or creating a patient account does not grant ",
    " الوصول إلى بوابة الاستقبال يكون برابط دعوة من العيادة: افتح الرابط وسجّل بالبريد الذي أُرسلت إليه الدعوة.":" Reception access is by an invite link from the clinic: open the link and sign in with the email the invite went to.",
    "طبيب":"doctor",
    "استقبال":"reception",
    "الدخول مرتبط بعضوية فريق العيادة. اختيار البوابة أو إنشاء حساب مريض لا يمنح صلاحية طبيب.":"Signing in is tied to clinic staff membership. Choosing a portal or creating a patient account does not grant doctor access.",
    "الدخول مرتبط بعضوية فريق العيادة. اختيار البوابة أو إنشاء حساب مريض لا يمنح صلاحية استقبال.":"Signing in is tied to clinic staff membership. Choosing a portal or creating a patient account does not grant reception access.",
    "ليس لديك عيادة مسجّلة؟":"No clinic registered yet?",
    "سجّل عيادتك وافتح بوابة الدكتور":"Register your clinic and open the doctor portal",
    "فعّل الإشعارات ليصلك كل حجز جديد":"Turn on notifications so every new booking reaches you",
    "نبدأ بخطوة بسيطة.":"Let's start with one simple step.",
    "أدخل بياناتك لإنشاء حساب مريض.":"Enter your details to create a patient account.",
    "الاسم الكامل":"Full name",
    "اختياري":"Optional",
    "6 أحرف على الأقل":"At least 6 characters",
    "إنشاء حساب":"Create an account",
    "لديك حساب بالفعل؟":"Already have an account?",
    "سجّل الدخول":"Sign in",
    "اسمك الكامل":"Your full name",
    "الدخول إلى عيادتي حالًا":"Sign in to Ayadati Halan",
    "نوع الدخول":"Sign-in type",
    "إظهار كلمة المرور":"Show password",
    "تفعيل الإشعارات":"Turn on notifications",
    "أدخل بريدك الإلكتروني":"Enter your email",
    "بريدك الإلكتروني":"Your email",
    "كلمة المرور (6 أحرف على الأقل)":"Password (at least 6 characters)",
    "حسابك في انتظار تأكيد البريد":"Your account is waiting for email confirmation",
    "أرسلنا رسالة تأكيد إلى":"We sent a confirmation email to",
    "هذا البريد مسجل بالفعل. سجّل الدخول به, أو استخدم بريدًا آخر.":"That email is already registered. Sign in with it, or use another email.",
    "اكتب كلمة مرور من 6 أحرف على الأقل.":"Use a password of at least 6 characters.",
    "ادخل بريدك الإلكتروني":"Enter your email",
    "تحقّقت من بريدي":"I verified my email",
    "إعادة إرسال الرسالة":"Resend the email",
    "متابعة من غير تأكيد الآن":"Continue without verifying",
    "المتابعة باستخدام Google":"Continue with Google",
    "اسمك بالكامل":"Your full name",
    "كلمة المرور":"Password",
    "نسيت كلمة المرور؟":"Forgot your password?",
    "اختر المحافظة والمركز الذي تقع فيهما العيادة.":"Choose the governorate and the district the clinic is in.",
    "عيادة الاختبار":"Test clinic",
  };
  var NORM={};
  for (var _k in DICT) { if (Object.prototype.hasOwnProperty.call(DICT,_k)) NORM[_k.trim().replace(/[.،]$/,'')] = DICT[_k]; }
  function lookup(t){
    var k = t.trim().replace(/[.،]$/,'');
    if (NORM[k]) return NORM[k];
    var kc = k.replace(/,/g,'\u060C');
    if (kc !== k && NORM[kc]) return NORM[kc];
    var ka = k.replace(/\u060C/g,',');
    if (ka !== k && NORM[ka]) return NORM[ka];
    var kd = k.replace(/[\u0660-\u0669]/g, function(d){ return String(d.charCodeAt(0)-0x0660); });
    if (kd !== k && NORM[kd]) return NORM[kd];
    for (var i=0;i<PRE.length;i++){
      if (k.indexOf(PRE[i][0]) === 0) return PRE[i][1] + k.slice(PRE[i][0].length);
    }
    return null;
  }
  var PRE=[["سعر الكشف ","Consultation fee "],["· مدة الكشف ","· Visit length "],["مدة الكشف ","Visit length "]];
  var SUF=[[" ج.م"," EGP"],[" دقيقة"," min"],[" ساعة"," hour"]];
  var LATIN_DIGITS = false;
  var TOK={"يناير":"January","فبراير":"February","مارس":"March","أبريل":"April","مايو":"May","يونيو":"June","يوليو":"July","أغسطس":"August","سبتمبر":"September","أكتوبر":"October","نوفمبر":"November","ديسمبر":"December","السبت":"Saturday","الأحد":"Sunday","الاثنين":"Monday","الثلاثاء":"Tuesday","الأربعاء":"Wednesday","الخميس":"Thursday","الجمعة":"Friday"};
  function tokReplace(s){ return s.replace(/[\u0621-\u064A]+/g, function(w){ return TOK[w] || w; }); }
  function hasMonth(s){ for (var k in TOK) { if (s.indexOf(k) >= 0) return true; } return false; }
  var AR='٠١٢٣٤٥٦٧٨٩', EN='0123456789';
  function toLatin(s){ return s.replace(/[٠-٩]/g, function(d){ return EN.charAt(AR.indexOf(d)); }); }
  function toArabic(s){ return s.replace(/[0-9]/g, function(d){ return AR.charAt(EN.indexOf(d)); }); }

  function trNode(n){
    if (n.__pfAr === undefined ||
        (n.__pfOut !== undefined && n.nodeValue !== n.__pfOut)) {
      n.__pfAr = n.nodeValue;
    }
    var base = n.__pfAr;
    if (!base || !base.trim()) return;
    if (lang === 'en') {
      var k = base.trim();
      var hit = lookup(k);
      if (!hit && !/[\u0621-\u064A]/.test(base)) return;
      var want;
      if (hit) { want = toLatin(hit); }
      else if (k.indexOf(' — ') >= 0) {
        var parts = k.split(' — ');
        var left = lookup(parts[0]) || parts[0];
        var right = parts.slice(1).join(' — ');
        if (hasMonth(right)) right = tokReplace(right);
        want = toLatin(left + ' — ' + right);
      }
      else { want = toLatin(hasMonth(base) ? tokReplace(base) : base); }
      if (hit) { for (var si=0; si<SUF.length; si++) { want = want.split(SUF[si][0]).join(SUF[si][1]); } }
      want = want.replace(/\u060C/g, ',').replace(/\u061B/g, ';');
      if (n.nodeValue !== want) n.nodeValue = want;
      n.__pfOut = want;
      if (hit) setDir(n.parentElement, true);
    } else {
      var wantAr = toLatin(base);
      if (n.nodeValue !== wantAr) n.nodeValue = wantAr;
      n.__pfOut = wantAr;
      setDir(n.parentElement, false);
    }
  }
  function trAttrs(root){
    var els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[aria-label],[title]') : [];
    for (var i=0;i<els.length;i++){
      var el = els[i];
      if (!el.__pfArA) el.__pfArA = {};
      ['placeholder','aria-label','title'].forEach(function(a){
        var v = el.getAttribute(a);
        if (v === null) return;
        if (el.__pfArA[a] === undefined) el.__pfArA[a] = v;
        var base = el.__pfArA[a];
        if (lang === 'en') {
          var k = base.trim(); var hit = lookup(k);
          var want;
      if (hit) { want = toLatin(hit); }
      else if (k.indexOf(' — ') >= 0) {
        var parts = k.split(' — ');
        var left = lookup(parts[0]) || parts[0];
        var right = parts.slice(1).join(' — ');
        if (hasMonth(right)) right = tokReplace(right);
        want = toLatin(left + ' — ' + right);
      }
      else { want = toLatin(hasMonth(base) ? tokReplace(base) : base); }
          if (el.getAttribute(a) !== want) el.setAttribute(a, want);
        } else if (el.getAttribute(a) !== base) {
          el.setAttribute(a, base);
        }
      });
    }
  }
  function setDir(el, ltr){
    if (!el || el.nodeType !== 1) return;
    if (ltr) {
      if (el.__pfDir === undefined) { el.__pfDir = el.getAttribute('dir'); el.setAttribute('dir','ltr'); }
    } else if (el.__pfDir !== undefined) {
      if (el.__pfDir === null) el.removeAttribute('dir'); else el.setAttribute('dir', el.__pfDir);
      el.__pfDir = undefined;
    }
  }
  function flipDirs(on, root){
    var st = document.getElementById('pf-ltr-style');
    if (on) {
      if (!st) {
        st = document.createElement('style');
        st.id = 'pf-ltr-style';
        st.textContent = 'html[dir="ltr"] [dir="rtl"]{direction:ltr !important}' + 'html[dir="ltr"] .marketing-cta span[aria-hidden="true"]{display:inline-block;transform:scaleX(-1)}';
        (document.head || document.documentElement).appendChild(st);
      }
    } else if (st) {
      st.remove();
    }
  }  var _q=null, _qt=null;
  function queue(node){
    if (!_q) _q=[];
    if (_q.length < 4000) _q.push(node);
    if (_qt) return;
    _qt = setTimeout(function(){
      _qt=null; var batch=_q||[]; _q=null; var i=0;
      function step(){
        var end = Math.min(i+100, batch.length);
        for (; i<end; i++){
          var n = batch[i];
          if (n.nodeType===3) trNode(n); else if (n.nodeType===1) walk(n);
        }
        if (i < batch.length) setTimeout(step, 16);
      }
      step();
    }, 180);
  }
  function walk(root){
    if (!root) return;
    if (root.nodeType === 3) { trNode(root); return; }
    if (root.nodeType === 1 && root.matches && root.matches('[placeholder],[aria-label],[title]')) trAttrs(root.parentElement || root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      var pe = n.parentElement;
      if (pe && pe.closest && pe.closest('#pf-lang-toggle, #pf-install-bar')) continue;
      trNode(n);
    }
    trAttrs(root);
  }
  var lang = 'ar';
  try { lang = localStorage.getItem(KEY) || 'ar'; } catch(e) { lang = 'ar'; }
  var obs = null;

  function apply(){
    document.documentElement.lang = (lang === 'en' ? 'en' : 'ar');
    document.documentElement.dir = (lang === 'en' ? 'ltr' : 'rtl');
    if (!NO_DIR) flipDirs(lang === 'en');
    walk(document.body);
    if (obs) obs.disconnect();
    obs = (lang !== 'en' || NO_OBS) ? null : new MutationObserver(function(muts){
      for (var i=0;i<muts.length;i++){
        var m = muts[i];
        if (m.type === 'characterData') { if (m.target.nodeType===3) queue(m.target); continue; }
        if (m.type === 'attributes') { if (m.target && m.target.nodeType===1) queue(m.target.parentElement || m.target); continue; }
        for (var j=0;j<m.addedNodes.length;j++){
          var n = m.addedNodes[j];
          if (n.nodeType === 3 || n.nodeType === 1) queue(n);
        }
      }
    });
    if (obs) obs.observe(document.body, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['placeholder','aria-label','title']});
    /* Tell the rest of the page which language is now showing. */
    try { document.dispatchEvent(new CustomEvent('pf-lang-change', {detail:{lang: lang}})); } catch(e) {}
  }

  function dateFieldStyle(){
    if (document.getElementById('pf-datefield-style')) return;
    var st = document.createElement('style');
    st.id = 'pf-datefield-style';
    st.textContent = 'label.aya-native-day{position:relative}' +
      'label.aya-native-day #booking-day{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0;margin:0}' +
      'label.aya-native-day #booking-day::-webkit-calendar-picker-indicator{width:100%;height:100%;position:absolute;inset:0;cursor:pointer}';
    (document.head || document.documentElement).appendChild(st);
  }
  function pill(){
    var b = document.createElement('button');
    b.id = 'pf-lang-toggle';
    b.type = 'button';
    /* It sits in the header, in the gap the theme button leaves, and it is fixed so scrolling
       never moves it. Its place is measured from the theme button itself, because that button
       moves with the breakpoint: on a phone it is the 44px circle at the top-left, on a desktop
       it is the smaller one further in. If a page has no theme button, it falls back to the
       top-left corner of the page, never over the logo on the other side. */
    b.setAttribute('style','position:fixed;z-index:99998;display:none;gap:6px;align-items:center;justify-content:center;padding:0 11px;height:32px;min-width:44px;border-radius:999px;border:1px solid var(--polish-line,#d9e2db);background:var(--polish-surface,rgba(255,255,255,.94));color:var(--polish-ink,#123f35);font:inherit;font-size:12.5px;font-weight:700;line-height:1;cursor:pointer;box-shadow:0 2px 8px rgba(16,57,49,.10);right:14px;bottom:76px;left:auto;top:auto');
    function paint(){ b.textContent = (lang === 'en' ? 'عربي' : 'EN'); b.setAttribute('aria-label', lang === 'en' ? 'التبديل إلى العربية' : 'Switch to English'); }
    /* One spot, on every page and at every width: fixed to the bottom-right corner, above any
       bottom bar, never measured against the header. It stays put while the page scrolls, and it
       is not drawn at all while the app is still on its loading screen. */
    /* Nothing may sit on top of it. Bottom banners come and go (the install bar, the notifications
       prompt, and sometimes both stacked), so the pill measures what is actually covering it and
       steps up until it is clear, then keeps that offset while the banners stay. */
    /* The top of any bar docked to the bottom of the screen that shares the pill's column, so the
       pill can sit above the whole stack instead of behind it. */
    function clearBottom(){
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var r = b.getBoundingClientRect();
      if (!r.width || !r.height) return 0;
      var list = document.body.getElementsByTagName('*'), top = vh;
      for (var i=0;i<list.length;i++){
        var el = list[i];
        if (el === b || b.contains(el)) continue;
        var rr = el.getBoundingClientRect();
        if (rr.height < 20 || rr.width < 60) continue;
        if (rr.bottom < vh * 0.55) continue;
        if (rr.right < r.left + 4 || rr.left > r.right - 4) continue;
        var st = getComputedStyle(el);
        if (st.position !== 'fixed' && st.position !== 'sticky') continue;
        if (st.display === 'none' || st.visibility === 'hidden') continue;
        if (rr.top < top) top = rr.top;
      }
      if (top >= vh) return 0;
      return Math.max(0, Math.round(vh - top) + 12);
    }
    var BASE_BOTTOM = 76;
    /* On a phone the pill docks into the header row, beside the theme button, instead of floating
       over the page: a fixed control over a scrolling card covers real content at the bottom of
       every screen. Wide screens keep it in the bottom corner where nothing sits under it. */
    function dockInHeader(){
      if ((window.innerWidth || 0) > 640) return false;
      var tb = document.querySelector('.theme-toggle');
      if (!tb) return false;
      var tr = tb.getBoundingClientRect();
      if (!tr.width || !tr.height || tr.top > 140) return false;
      b.classList.add('aya-docked');
      b.style.bottom = 'auto';
      b.style.top = Math.round(tr.top + (tr.height - 30) / 2) + 'px';
      b.style.right = 'auto';
      b.style.left = Math.round(tr.right + 8) + 'px';
      return true;
    }
    function place(){
      var bootEl = document.getElementById('boot-title');
      var loadEl = document.querySelector('.clinic-loading');
      var loading = (!!bootEl && bootEl.getClientRects().length > 0) || (!!loadEl && loadEl.getClientRects().length > 0);
      if (loading){ b.style.display = 'none'; return; }
      b.style.display = 'inline-flex';
      if (dockInHeader()) return;
      b.classList.remove('aya-docked');
      b.style.top = 'auto';
      b.style.left = 'auto';
      b.style.right = '14px';
      b.style.bottom = BASE_BOTTOM + 'px';
      var clear = clearBottom();
      if (clear && clear < (window.innerHeight || 600) * 0.7) b.style.bottom = Math.max(BASE_BOTTOM, clear) + 'px';
    }
    b.addEventListener('click', function(){
      lang = (lang === 'en' ? 'ar' : 'en');
      try { localStorage.setItem(KEY, lang); } catch(e) {}
      paint(); apply(); place();
    });
    paint();
    document.body.appendChild(b);
    place();
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', place);
    window.addEventListener('scroll', place, {passive:true});
    setInterval(place, 1200);
    var bootPoll = setInterval(place, 120); setTimeout(function(){ clearInterval(bootPoll); }, 12000);
  }

  function boot(){
    if (!document.body) { setTimeout(boot, 50); return; }
    dateFieldStyle();
    pill();
    setTimeout(apply, lang === 'en' ? 1200 : 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
;
/* ---- id="ui-verify-handler" ---- */
(function(){
  function q(n){
    var m=new RegExp('[?&]'+n+'=([^&#]*)').exec(location.search||'');
    if(m) return decodeURIComponent(m[1].replace(/\+/g,' '));
    var h=location.hash||''; var i=h.indexOf('?');
    if(i>=0){ var m2=new RegExp('[?&]'+n+'=([^&#]*)').exec(h.slice(i)); if(m2) return decodeURIComponent(m2[1].replace(/\+/g,' ')); }
    return '';
  }
  var code=q('oobCode'), mode=q('mode');
  if(!code) return;
  if(mode && mode!=='verifyEmail') return;
  function card(){
    if(document.getElementById('vf-veil')) return;
    var v=document.createElement('section'); v.id='vf-veil';
    v.setAttribute('style','position:fixed;inset:0;z-index:9999;background:#f7f4ec;display:flex;align-items:center;justify-content:center;padding:22px;font:400 15px/1.9 "Tajawal",system-ui,-apple-system,sans-serif;color:#123f35');
    v.innerHTML='<div style="width:100%;max-width:420px;background:#fff;border:1px solid #e6e0d2;border-radius:24px;padding:28px 22px;text-align:center">'
      +'<div style="font-weight:700;font-size:12.5px;letter-spacing:1px;color:#7d9188">عيادتي حالًا</div>'
      +'<h1 id="vf-title" style="margin:10px 0 0;font-size:21px;line-height:1.5">جارٍ تأكيد بريدك…</h1>'
      +'<p id="vf-msg" style="margin:12px 0 0;font-size:14.5px;color:#40584f">لحظة واحدة.</p>'
      +'<button id="vf-go" type="button" style="display:none;margin-top:18px;width:100%;min-height:48px;border:0;border-radius:999px;background:#123f35;color:#fff;font:600 15px/1 system-ui">الدخول إلى التطبيق</button>'
      +'</div>';
    document.body.appendChild(v);
    document.getElementById('vf-go').addEventListener('click',function(){
      v.remove();
      try{ location.replace('/#/patient'); }catch(e){ location.hash='#/patient'; }
      setTimeout(function(){ location.reload(); },60);
    });
  }
  function say(t,m){ var a=document.getElementById('vf-title'), b=document.getElementById('vf-msg'), g=document.getElementById('vf-go'); if(a)a.textContent=t; if(b)b.textContent=m; if(g)g.style.display='block'; }
  if(document.body) card(); else document.addEventListener('DOMContentLoaded',card);
  var key=(window.PF_ENV&&window.PF_ENV.key)||'AIzaSyD8ugMGKT2gZ-2tOBvIKHim7R-FwLaU0Xo';
  fetch('https://identitytoolkit.googleapis.com/v1/accounts:update?key='+key,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({oobCode:code})})
    .then(function(r){return r.json()})
    .then(function(j){
      if(j&&j.email){ say('تم تأكيد بريدك','حسابك جاهز. اضغط للدخول وحجز موعدك.'); }
      else {
        var e=String((j&&j.error&&j.error.message)||'');
        if(/EXPIRED|INVALID_OOB_CODE|ALREADY/.test(e)) say('الرابط مستخدم قبل كده أو انتهت صلاحيته','سجّل الدخول من التطبيق، ثم اضغط «إعادة إرسال الرسالة» لتصلك رسالة جديدة.');
        else say('تعذّر تأكيد البريد','حاول مرة أخرى، أو أعد إرسال الرسالة من التطبيق.');
      }
    }).catch(function(){ say('تعذّر تأكيد البريد','تحقّق من الاتصال ثم أعد المحاولة.'); });
})();
;
/* ---- id="ui-subscription" ---- */
(function(){
  if (window.__ayaSub) return; window.__ayaSub = 1;
  var DB='ayadati-halan-site', KEY='AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo', HOST='https://firestore.googleapis.com/v1/projects/'+DB+'/databases/(default)/documents/';
  var ALPHA='23456789ABCDEFGHJKMNPQRSTVWXYZ', INSTAPAY='01111610342';
  function fnv(s){var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h>>>0;}
  function code(c,p){var a=fnv(c+'|'+p),b=fnv(p+'|'+c+'#'),v=((a^((b>>>3)>>>0))>>>0),o='';for(var i=0;i<6;i++){o+=ALPHA.charAt(v%ALPHA.length);v=Math.floor(v/ALPHA.length);}return o.slice(0,3)+'-'+o.slice(3);}
  function period(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);}
  function idb(){return new Promise(function(res,rej){var r=indexedDB.open('firebaseLocalStorageDb');r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});}
  function session(){return idb().then(function(db){return new Promise(function(res,rej){var q=db.transaction('firebaseLocalStorage','readonly').objectStore('firebaseLocalStorage').getAll();q.onsuccess=function(){res(q.result||[]);};q.onerror=function(){rej(q.error);};});}).then(function(all){
    for(var i=0;i<all.length;i++){var v=all[i]&&all[i].value;if(v&&v.stsTokenManager&&v.stsTokenManager.accessToken){return {token:v.stsTokenManager.accessToken,uid:v.uid,email:v.email};}}
    throw new Error('no-session');
  });}
  function fs(v){ if(v==null) return {nullValue:null};
    if(typeof v==='string') return {stringValue:v};
    if(typeof v==='boolean') return {booleanValue:v};
    if(typeof v==='number') return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
    if(Array.isArray(v)) return {arrayValue:{values:v.map(fs)}};
    var f={};Object.keys(v).forEach(function(k){f[k]=fs(v[k]);});return {mapValue:{fields:f}};}
  function js(v){ if(!v) return null;
    if('stringValue' in v) return v.stringValue; if('booleanValue' in v) return v.booleanValue;
    if('integerValue' in v) return parseInt(v.integerValue,10); if('doubleValue' in v) return v.doubleValue;
    if('nullValue' in v) return null; if('timestampValue' in v) return Date.parse(v.timestampValue);
    if('arrayValue' in v) return (v.arrayValue.values||[]).map(js);
    if('mapValue' in v){var o={};var ff=v.mapValue.fields||{};Object.keys(ff).forEach(function(k){o[k]=js(ff[k]);});return o;}
    return null;}
  function doc(o){var f={};Object.keys(o).forEach(function(k){f[k]=fs(o[k]);});return {fields:f};}
  function get(path,tok){return fetch(HOST+path+'?key='+KEY,{headers:{Authorization:'Bearer '+tok}}).then(function(r){return r.ok?r.json():null;});}
  function monthBookings(cid,p,tok){
    var from=p+'-01', to=p+'-31';
    return fetch(HOST+'clinics/'+cid+':runQuery?key='+KEY,{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},
      body:JSON.stringify({structuredQuery:{from:[{collectionId:'bookings'}],where:{fieldFilter:{field:{fieldPath:'date'},op:'GREATER_THAN_OR_EQUAL',value:{stringValue:from}}},limit:500}})})
      .then(function(r){return r.json();}).then(function(rows){
        return (rows||[]).filter(function(x){return x.document;}).map(function(x){var f=x.document.fields||{},o={};Object.keys(f).forEach(function(k){o[k]=js(f[k]);});return o;})
          .filter(function(b){return String(b.date||'')<=to;});
      });
  }
  function commissionOf(books){var n=0;for(var i=0;i<books.length;i++){var b=books[i];if(b.commissionSource==='directory'&&['arrived','in-consult','done'].indexOf(b.status)>=0)n++;}return n;}
  function queryClinic(uid,tok){
    return fetch(HOST+':runQuery?key='+KEY,{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},
      body:JSON.stringify({structuredQuery:{from:[{collectionId:'clinics'}],where:{fieldFilter:{field:{fieldPath:'ownerUid'},op:'EQUAL',value:{stringValue:uid}}},limit:1}})})
      .then(function(r){return r.json();}).then(function(rows){
        var hit=(rows||[]).filter(function(x){return x.document;})[0];
        if(!hit) return null;
        var f=hit.document.fields||{},o={id:hit.document.name.split('/').pop()};
        Object.keys(f).forEach(function(k){o[k]=js(f[k]);});
        return o;
      });
  }
  function put(path,obj,tok){return fetch(HOST+path+'?key='+KEY,{method:'PATCH',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(doc(obj))}).then(function(r){if(!r.ok)return r.text().then(function(t){throw new Error(t);});return r.json();});}
  var CSS='#aya-sub{position:fixed;inset:0;z-index:9000;background:var(--aya-paper,#f7f6f2);overflow:auto;font-family:Tajawal,Tahoma,Arial,sans-serif;direction:rtl;color:#16322c}'
   +'#aya-sub .wrap{max-width:820px;margin:0 auto;padding:18px 16px 120px}'
   +'#aya-sub .top{display:flex;align-items:center;gap:10px;margin:6px 0 18px}'
   +'#aya-sub h1{font-size:1.35rem;margin:0;font-weight:700}'
   +'#aya-sub .back{margin-inline-start:auto;background:#fff;border:1px solid #dcd9d0;border-radius:12px;padding:8px 14px;font:inherit;cursor:pointer;color:#16322c}'
   +'#aya-sub .card{background:#fff;border:1px solid #e3e0d7;border-radius:18px;padding:18px;margin-bottom:14px;box-shadow:0 2px 14px rgba(22,59,50,.05)}'
   +'#aya-sub .state{font-size:1.5rem;font-weight:700;line-height:1.3}'
   +'#aya-sub .sub{color:#5b6b66;font-size:.95rem;margin-top:6px}'
   +'#aya-sub .lbl{font-size:.85rem;color:#5b6b66;margin-bottom:6px}'
   +'#aya-sub .code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:2.1rem;letter-spacing:.16em;font-weight:700;direction:ltr;text-align:center;padding:10px 0}'
   +'#aya-sub .num{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:1.6rem;letter-spacing:.08em;font-weight:700;direction:ltr;text-align:center;padding:6px 0}'
   +'#aya-sub .row{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap}'
   +'#aya-sub button.act{background:#0f6b58;color:#fff;border:0;border-radius:12px;padding:10px 16px;font:inherit;font-weight:600;cursor:pointer}'
   +'#aya-sub button.ghost{background:#fff;color:#0f6b58;border:1px solid #0f6b58}'
   +'#aya-sub input{flex:1;min-width:180px;border:1px solid #dcd9d0;border-radius:12px;padding:12px 14px;font:inherit;direction:ltr;text-align:left}'
   +'#aya-sub .ok{background:#e9f7f1;border:1px solid #bfe6d6;color:#0b5a49;border-radius:14px;padding:14px;margin-top:12px}'
   +'#aya-sub .paid{display:flex;align-items:center;gap:10px;font-size:1.3rem;font-weight:700;color:#0b5a49}'
   +'#aya-sub .kv{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px dashed #e3e0d7;font-size:.98rem}'
   +'#aya-sub .kv:last-child{border-bottom:0}'
   +'#aya-sub .kv b{font-weight:600}'
   +'#aya-sub .note{font-size:.85rem;color:#7a8781;margin-top:10px}'
   +'#aya-sub .spinner{color:#5b6b66;padding:30px 0;text-align:center}';
  function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;}
  function copy(text,btn){var done=function(){var t=btn.textContent;btn.textContent='تم النسخ';setTimeout(function(){btn.textContent=t;},1400);};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){});return;}
    var ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done();}catch(e){}document.body.removeChild(ta);}
  function money(p){return (p/100).toLocaleString('en-EG');}
  function arDate(ms){try{return new Date(ms).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'});}catch(e){return new Date(ms).toLocaleDateString();}}
  function render(host,s){
    host.innerHTML='';
    var wrap=el('div','wrap');
    var top=el('div','top');
    top.appendChild(el('h1',null,'اشتراكك'));
    var back=el('button','back','رجوع'); back.onclick=function(){location.hash='#/clinic/home';};
    top.appendChild(back); wrap.appendChild(top);
    if(!s.clinic){ wrap.appendChild(el('div','card','<div class="state">مفيش عيادة مرتبطة بحسابك</div><div class="sub">سجّل عيادتك الأول وبعدها هتلاقي اشتراكك هنا.</div>')); host.appendChild(wrap); return; }
    var p=s.period, c=s.clinic.id, cd=code(c,p), sub=s.sub||{}, claim=s.claim||{};
    var B=s.billing||{};
    var AMOUNT=Number(B.subscriptionPiastres||0), PER=Number(B.commissionPiastres||0);
    window.__AYA_P={m:AMOUNT,v:PER};
    var freeUntil=(function(m){if(typeof m==='number'&&m>0)return m;var c0=s.clinic.createdAt;if(typeof c0!=='number'||!(c0>0))return 0;var d=new Date(c0+30*86400000);d.setHours(24,0,0,0);return d.getTime();})(s.clinic.freeUntil), inFree=freeUntil>Date.now();
    var st=sub.status||'due', paid=st==='paid';
    var state=el('div','card');
    if(paid){
      var booksP=s.books||[], commNP=commissionOf(booksP), commPP=commNP*PER, sysPP=(inFree?0:AMOUNT);
      var paidTotal=(typeof sub.amountPiastres==='number'?sub.amountPiastres:(sysPP+commPP));
      state.innerHTML='<div class="paid">✓ تم الدفع</div><div class="sub">إيصال رقم '+cd+'</div>'
        +'<div class="kv"><span>اشتراك النظام</span><b>'+(inFree?'مجاني':money(AMOUNT)+' ج.م')+'</b></div>'
        +'<div class="kv"><span>عمولة الدليل · '+commNP+' زيارة تمت من الدليل × '+money(PER)+'</span><b>'+money(commPP)+' ج.م</b></div>'
        +'<div class="kv"><span><b>الإجمالي المدفوع</b></span><b>'+money(paidTotal)+' ج.م</b></div>';
      var kv=el('div',null,'');
      kv.innerHTML='<div class="kv"><span>رقم الإيصال</span><b style="direction:ltr">'+cd+'</b></div>'
        +'<div class="kv"><span>الشهر</span><b>'+p+'</b></div>'
        +'<div class="kv"><span>المبلغ</span><b>'+money(sub.amountPiastres||AMOUNT)+' ج.م</b></div>'
        +'<div class="kv"><span>التاريخ</span><b>'+(sub.paidAt?arDate(sub.paidAt):'—')+'</b></div>';
      state.appendChild(kv);
      wrap.appendChild(state); host.appendChild(wrap); return;
    }
    if(inFree){ state.innerHTML='<div class="state">شهرك الأول مجاني</div><div class="sub">بينتهي في '+arDate(freeUntil)+'</div>'; }
    else { state.innerHTML='<div class="state">اشتراك هذا الشهر '+money(AMOUNT)+' ج.م</div><div class="sub">الشهر '+p+'</div>'; }
    wrap.appendChild(state);
    var books=s.books||[], commN=commissionOf(books), commPiastres=commN*PER, sysPiastres=(inFree?0:AMOUNT);
    var stmt=el('div','card','');
    stmt.appendChild(el('div','lbl','قيمة الشهر'));
    var l1=el('div','kv'); l1.innerHTML='<span>اشتراك النظام</span><b>'+(inFree?'مجاني':money(AMOUNT)+' ج.م')+'</b>';
    var l2=el('div','kv'); l2.innerHTML='<span>عمولة الدليل · '+commN+' زيارة تمت من الدليل × '+money(PER)+'</span><b>'+money(commPiastres)+' ج.م</b>';
    var l3=el('div','kv'); l3.innerHTML='<span><b>الإجمالي</b></span><b>'+money(sysPiastres+commPiastres)+' ج.م</b>';
    stmt.appendChild(l1); stmt.appendChild(l2); stmt.appendChild(l3);
    if(AMOUNT>0||PER>0){stmt.appendChild(el('div','note','الشهر الأول مجاني، ثم '+money(AMOUNT)+' في الشهر، و'+money(PER)+' عن كل زيارة تمت من حجز الدليل. لا شرائح ولا رسوم إضافية، ودليل الأطباء مجاني.'));}
    stmt.appendChild(el('div','note','دفعة واحدة بالكود اللي تحت، والشهر الأول مجاني بالكامل.'));
    wrap.appendChild(stmt);
    var codeCard=el('div','card','');
    codeCard.appendChild(el('div','lbl','كود الدفع بتاعك'));
    codeCard.appendChild(el('div','code',cd));
    var cr=el('div','row'); var cb=el('button','act ghost','نسخ الكود'); cb.onclick=function(){copy(cd,cb);}; cr.appendChild(cb); codeCard.appendChild(cr);
    codeCard.appendChild(el('div','note','اكتب الكود ده في خانة الملاحظات في تحويل انستا باي'));
    wrap.appendChild(codeCard);
    var pay=el('div','card','');
    pay.appendChild(el('div','lbl','حوّل على انستا باي'));
    var maskNum=function(v){return String(v).slice(0,-4).replace(/[0-9]/g,'\u2022')+String(v).slice(-4);};
    var numEl=el('div','num',maskNum(INSTAPAY));
    numEl.setAttribute('aria-label','رقم انستا باي مخفي');
    var pr=el('div','row'); var pb=el('button','act ghost','نسخ الرقم'); pb.onclick=function(){copy(INSTAPAY,pb);}; pr.appendChild(pb); pay.appendChild(numEl); pay.appendChild(pr);
    wrap.appendChild(pay);
    var refCard=el('div','card','');
    refCard.appendChild(el('div','lbl','رقم العملية'));
    var row=el('div','row');
    var inp=el('input'); inp.placeholder='اكتب رقم العملية من تطبيق البنك'; inp.value=claim.reference||''; inp.maxLength=64;
    var save=el('button','act','حفظ'); row.appendChild(inp); row.appendChild(save); refCard.appendChild(row);
    if(claim.reference){ refCard.appendChild(el('div','ok','وصلنا طلبك، هنأكده ونبعتلك الإيصال')); }
    var msg=el('div',null,''); refCard.appendChild(msg);
    save.onclick=function(){
      var v=(inp.value||'').trim();
      if(v.length<3){ msg.innerHTML='<div class="sub" style="color:#b42318">اكتب رقم العملية الأول</div>'; return; }
      save.disabled=true; save.textContent='جاري الحفظ';
      put('clinics/'+c+'/subscriptionClaims/'+p,{clinicId:c,period:p,reference:v,declaredAt:Date.now()},s.token).then(function(){
        save.textContent='تم الحفظ'; refCard.appendChild(el('div','ok','وصلنا طلبك، هنأكده ونبعتلك الإيصال'));
        setTimeout(function(){save.disabled=false;save.textContent='حفظ';},1200);
      }).catch(function(e){ save.disabled=false; save.textContent='حفظ'; msg.innerHTML='<div class="sub" style="color:#b42318">مقدرناش نحفظ، جرّب تاني</div>'; });
    };
    wrap.appendChild(refCard);
    host.appendChild(wrap);
  }
  function open(){
    var old=document.getElementById('aya-sub'); if(old) old.remove();
    var host=el('div',null,''); host.id='aya-sub';
    var st=document.createElement('style'); st.id='aya-sub-css'; st.textContent=CSS;
    host.appendChild(st);
    var body=el('div',null,'<div class="wrap"><div class="spinner">بنجهّز صفحة الاشتراك…</div></div>'); host.appendChild(body);
    document.body.appendChild(host);
    session().then(function(s){
      var p=period();
      return queryClinic(s.uid,s.token).then(function(clinic){
        if(!clinic) return {clinic:null,period:p,token:s.token};
        return Promise.all([get('clinics/'+clinic.id+'/subscriptions/'+p,s.token),get('clinics/'+clinic.id+'/subscriptionClaims/'+p,s.token),monthBookings(clinic.id,p,s.token),get('clinics/'+clinic.id+'/content/billing',s.token)]).then(function(r){
          var sub=null,claim=null,billing=null;
          if(r[0]&&r[0].fields){sub={};Object.keys(r[0].fields).forEach(function(k){sub[k]=js(r[0].fields[k]);});}
          if(r[1]&&r[1].fields){claim={};Object.keys(r[1].fields).forEach(function(k){claim[k]=js(r[1].fields[k]);});}
          if(r[3]&&r[3].fields){billing={};Object.keys(r[3].fields).forEach(function(k){billing[k]=js(r[3].fields[k]);});}
          return {clinic:clinic,period:p,token:s.token,sub:sub,claim:claim,books:(r[2]||[]),billing:billing};
        });
      });
    }).then(function(state){ render(body,state); })
      .catch(function(e){ body.innerHTML='<div class="wrap"><div class="card"><div class="state">تعذّر فتح الصفحة</div><div class="sub">جرّب تحديث الصفحة، ولو المشكلة كملت كلّمنا.</div></div></div>'; });
  }
  function close(){ var e=document.getElementById('aya-sub'); if(e) e.remove(); }
  function nav(){
    var main=document.querySelector('.aya-app-nav .aya-nav-main'); if(!main) return;
    if(main.querySelector('[data-aya-sub]')) return;
    var ref=main.querySelector('a,button'); if(!ref) return;
    var a=document.createElement('a');
    a.setAttribute('data-aya-sub','1'); a.href='#/subscription';
    a.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2.5" y="5" width="19" height="14" rx="3"></rect><path d="M2.5 9.5h19"></path><path d="M6 15h4"></path></svg><span>اشتراكك</span>';
    a.style.cssText='width:auto;min-width:0;height:auto;min-height:51px;color:var(--aya-muted);box-shadow:none;font:inherit;text-align:center;cursor:pointer;background:0 0;border:1px solid #0000;border-radius:14px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;padding:5px 2px;font-size:clamp(.64rem,2.1vw,.76rem);font-weight:500;line-height:1.25;text-decoration:none';
    a.addEventListener('click',function(ev){ev.preventDefault();location.hash='#/subscription';});
    main.appendChild(a);
  }
  function route(){ if(location.hash.indexOf('#/subscription')===0){ open(); } else { close(); } }
  window.addEventListener('hashchange',route);
  new MutationObserver(function(){ nav(); }).observe(document.documentElement,{childList:true,subtree:true});
  setInterval(nav,2500);
  if(document.readyState!=='loading'){ nav(); route(); } else { document.addEventListener('DOMContentLoaded',function(){ nav(); route(); }); }
})();
;
/* ---- id="ui-admin-subs" ---- */
(function(){
  if (window.__ayaSubs) return; window.__ayaSubs = 1;
  var DB='ayadati-halan-site', KEY='AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo', HOST='https://firestore.googleapis.com/v1/projects/'+DB+'/databases/(default)/documents/';
  var ALPHA='23456789ABCDEFGHJKMNPQRSTVWXYZ';
  function fnv(s){var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h>>>0;}
  function code(c,p){var a=fnv(c+'|'+p),b=fnv(p+'|'+c+'#'),v=((a^((b>>>3)>>>0))>>>0),o='';for(var i=0;i<6;i++){o+=ALPHA.charAt(v%ALPHA.length);v=Math.floor(v/ALPHA.length);}return o.slice(0,3)+'-'+o.slice(3);}
  function period(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);}
  function idb(){return new Promise(function(res,rej){var r=indexedDB.open('firebaseLocalStorageDb');r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});}
  function session(){return idb().then(function(db){return new Promise(function(res,rej){var q=db.transaction('firebaseLocalStorage','readonly').objectStore('firebaseLocalStorage').getAll();q.onsuccess=function(){res(q.result||[]);};q.onerror=function(){rej(q.error);};});}).then(function(all){
    for(var i=0;i<all.length;i++){var v=all[i]&&all[i].value;if(v&&v.stsTokenManager&&v.stsTokenManager.accessToken){return {token:v.stsTokenManager.accessToken,uid:v.uid,email:v.email};}}
    throw new Error('no-session');
  });}
  function js(v){ if(!v) return null;
    if('stringValue' in v) return v.stringValue; if('booleanValue' in v) return v.booleanValue;
    if('integerValue' in v) return parseInt(v.integerValue,10); if('doubleValue' in v) return v.doubleValue;
    if('nullValue' in v) return null; if('timestampValue' in v) return Date.parse(v.timestampValue);
    if('arrayValue' in v) return (v.arrayValue.values||[]).map(js);
    if('mapValue' in v){var o={};var ff=v.mapValue.fields||{};Object.keys(ff).forEach(function(k){o[k]=js(ff[k]);});return o;}
    return null;}
  function fs(v){ if(v==null) return {nullValue:null};
    if(typeof v==='string') return {stringValue:v};
    if(typeof v==='boolean') return {booleanValue:v};
    if(typeof v==='number') return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
    if(Array.isArray(v)) return {arrayValue:{values:v.map(fs)}};
    var f={};Object.keys(v).forEach(function(k){f[k]=fs(v[k]);});return {mapValue:{fields:f}};}
  function doc(o){var f={};Object.keys(o).forEach(function(k){f[k]=fs(o[k]);});return {fields:f};}
  function get(path,tok){return fetch(HOST+path+'?key='+KEY,{headers:{Authorization:'Bearer '+tok}}).then(function(r){return r.ok?r.json():null;});}
  function put(path,obj,tok){return fetch(HOST+path+'?key='+KEY,{method:'PATCH',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(doc(obj))}).then(function(r){if(!r.ok)return r.text().then(function(t){throw new Error(t);});return r.json();});}
  function list(path,tok){return fetch(HOST+path+'?pageSize=200&key='+KEY,{headers:{Authorization:'Bearer '+tok}}).then(function(r){return r.ok?r.json():null;}).then(function(j){return (j&&j.documents)||[];});}
  function money(p){return (p/100).toLocaleString('en-EG');}
  function arDate(ms){try{return new Date(ms).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'});}catch(e){return new Date(ms).toLocaleDateString();}}
  function monthBookings(cid,p,tok){
    var from=p+'-01', to=p+'-31';
    return fetch(HOST+'clinics/'+cid+':runQuery?key='+KEY,{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},
      body:JSON.stringify({structuredQuery:{from:[{collectionId:'bookings'}],where:{fieldFilter:{field:{fieldPath:'date'},op:'GREATER_THAN_OR_EQUAL',value:{stringValue:from}}},limit:500}})})
      .then(function(r){return r.json();}).then(function(rows){
        return (rows||[]).filter(function(x){return x.document;}).map(function(x){var f=x.document.fields||{},o={};Object.keys(f).forEach(function(k){o[k]=js(f[k]);});return o;})
          .filter(function(b){return String(b.date||'')<=to;});
      });
  }
  function commissionOf(books){var n=0;for(var i=0;i<books.length;i++){var b=books[i];if(b.commissionSource==='directory'&&['arrived','in-consult','done'].indexOf(b.status)>=0)n++;}return n;}
  function freeUntilOf(c){ if(typeof c.freeUntil==='number'&&c.freeUntil>0) return c.freeUntil; var c0=c.createdAt; if(typeof c0!=='number'||!(c0>0)) return 0; var d=new Date(c0+30*86400000); d.setHours(24,0,0,0); return d.getTime(); }
  function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;}
  var CSS='#aya-subs{position:fixed;inset:0;z-index:9100;background:var(--aya-paper,#f7f6f2);overflow:auto;font-family:Tajawal,Tahoma,Arial,sans-serif;direction:rtl;color:#16322c}'
   +'#aya-subs .wrap{max-width:980px;margin:0 auto;padding:18px 16px 120px}'
   +'#aya-subs .top{display:flex;align-items:center;gap:10px;margin:6px 0 18px}'
   +'#aya-subs h1{font-size:1.35rem;margin:0;font-weight:700}'
   +'#aya-subs .back{margin-inline-start:auto;background:#fff;border:1px solid #dcd9d0;border-radius:12px;padding:8px 14px;font:inherit;cursor:pointer;color:#16322c}'
   +'#aya-subs .card{background:#fff;border:1px solid #e3e0d7;border-radius:16px;padding:16px;margin-bottom:12px;box-shadow:0 2px 14px rgba(22,59,50,.05)}'
   +'#aya-subs .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}'
   +'#aya-subs .name{font-weight:700;font-size:1.05rem}'
   +'#aya-subs .mut{color:#5b6b66;font-size:.9rem}'
   +'#aya-subs .kv{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px dashed #e3e0d7;font-size:.95rem}'
   +'#aya-subs .kv:last-child{border-bottom:0}'
   +'#aya-subs .chip{border-radius:999px;padding:3px 10px;font-size:.82rem;font-weight:600}'
   +'#aya-subs .due{background:#fdf0e3;color:#8a4b12}'
   +'#aya-subs .paid{background:#e9f7f1;color:#0b5a49}'
   +'#aya-subs .free{background:#eef1fb;color:#33408a}'
   +'#aya-subs .code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:1.05rem;letter-spacing:.1em;direction:ltr;background:#f6f5f0;border-radius:8px;padding:4px 8px}'
   +'#aya-subs input{border:1px solid #dcd9d0;border-radius:10px;padding:9px 12px;font:inherit;width:120px}'
   +'#aya-subs input.wide{width:280px;direction:ltr;text-align:left}'
   +'#aya-subs button.act{background:#0f6b58;color:#fff;border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:600;cursor:pointer}'
   +'#aya-subs button.ghost{background:#fff;color:#0f6b58;border:1px solid #0f6b58}'
   +'#aya-subs .msg{font-size:.9rem;margin-top:8px}'
   +'#aya-subs .err{color:#b42318}'
   +'#aya-subs .ok{color:#0b5a49}'
   +'#aya-subs .spinner{color:#5b6b66;padding:30px 0;text-align:center}';
  function render(host,st){
    host.innerHTML='';
    var wrap=el('div','wrap');
    var top=el('div','top');
    top.appendChild(el('h1',null,'الاشتراكات'));
    var back=el('button','back','رجوع'); back.onclick=close; top.appendChild(back);
    wrap.appendChild(top);
    wrap.appendChild(el('div','card','<div class="mut">شهر '+st.period+' · مبالغ الاشتراك والعمولة من سجل كل عيادة · أول شهر مجاني · الإيصال يظهر عند الطبيب فور التسجيل</div>'));
    if(!st.clinics.length) wrap.appendChild(el('div','card','<div class="mut">مفيش عيادات مسجّلة.</div>'));
    st.clinics.forEach(function(c){
      var card=el('div','card','');
      var head=el('div','row','');
      head.appendChild(el('span','name',c.name||c.id));
      head.appendChild(el('span','mut',c.id));
      card.appendChild(head);
      var fu=freeUntilOf(c);
      var freeMonth = fu && Date.parse(st.period+'-01T00:00:00') < fu;
      var sub=c.sub||{}, claim=c.claim||{};
      var status=sub.status||(freeMonth?'free':'due');
      var stopped=(c.stopped===true || c.status==='suspended');
      var stopNote=el('div','note','الإيقاف والتفعيل من لوحة «العيادات». '+(stopped?'العيادة موقوفة دلوقتي.':'العيادة ظاهرة في الدليل.'));
      card.appendChild(stopNote);
      var chip=el('span','chip '+(status==='paid'?'paid':(status==='free'?'free':'due')),
        status==='paid'?'مدفوع':(status==='free'?'شهر مجاني':'مستحق'));
      var line=el('div','row',''); line.appendChild(chip);
      line.appendChild(el('span','code',code(c.id,st.period)));
      if(stopped) line.appendChild(el('span','chip due','موقوفة'));
      if(claim.reference) line.appendChild(el('span','mut','رقم العملية من العيادة: '+claim.reference));
      var cAmt=Number(c.subscriptionPiastres||0), cPer=Number(c.commissionPiastres||0);
      if(status==='paid') line.appendChild(el('span','mut','استُلم '+money(sub.amountPiastres||cAmt)+' ج.م في '+arDate(sub.paidAt||Date.now())));
      card.appendChild(line);
      if(status==='paid'){
        var undo=el('button','act ghost','إرجاع إلى غير مدفوع');
        var msg=el('div','msg','');
        undo.onclick=function(){
          if(!confirm('إرجاع الشهر إلى غير مدفوع؟')) return;
          undo.disabled=true;
          put('clinics/'+c.id+'/subscriptions/'+st.period,{clinicId:c.id,period:st.period,amountPiastres:sub.amountPiastres||cAmt,dueAt:sub.dueAt||Date.parse(st.period+'-01T00:00:00'),status:'due',updatedAt:Date.now()},st.token)
            .then(function(){ open(); })
            .catch(function(e){ undo.disabled=false; msg.className='msg err'; msg.textContent='تعذّر الإرجاع.'; });
        };
        card.appendChild(undo); card.appendChild(msg);
      } else if(freeMonth){
        card.appendChild(el('div','mut','شهره الأول مجاني، مش محتاج دفعة.'));
      } else {
        var commN=commissionOf(c.books||[]), total=cAmt+commN*cPer;
        var lines=el('div',null,'<div class="kv"><span>اشتراك النظام</span><b>'+money(cAmt)+' ج.م</b></div>'
          +'<div class="kv"><span>عمولة الدليل · '+commN+' زيارة × '+money(cPer)+'</span><b>'+money(commN*cPer)+' ج.م</b></div>'
          +'<div class="kv"><span><b>الإجمالي</b></span><b>'+money(total)+' ج.م</b></div>');
        card.appendChild(lines);
        var amt=el('input'); amt.type='text'; amt.value=money(total); amt.setAttribute('inputmode','decimal');
        var note=el('input'); note.className='wide'; note.placeholder='ملاحظة (رقم العملية)'; note.value=claim.reference||'';
        var go=el('button','act','تأكيد استلام الدفع');
        var msg=el('div','msg','');
        go.onclick=function(){
          var v=parseFloat(String(amt.value).replace(/[^0-9.]/g,''));
          if(!(v>=0)){ msg.className='msg err'; msg.textContent='اكتب المبلغ المستلم.'; return; }
          go.disabled=true; go.textContent='جاري التسجيل';
          var body={clinicId:c.id,period:st.period,amountPiastres:Math.round(v*100),dueAt:Date.parse(st.period+'-01T00:00:00'),status:'paid',paidAt:Date.now(),markedBy:st.uid,updatedAt:Date.now(),code:code(c.id,st.period)};
          var n=(note.value||'').trim(); if(n) body.note=n.slice(0,200);
          put('clinics/'+c.id+'/subscriptions/'+st.period,body,st.token)
            .then(function(){ open(); })
            .catch(function(e){ go.disabled=false; go.textContent='تأكيد استلام الدفع'; msg.className='msg err'; msg.textContent='تعذّر التسجيل: الصلاحية أو شكل المستند.'; });
        };
        var form=el('div','row',''); form.appendChild(amt); form.appendChild(note); form.appendChild(go);
        card.appendChild(form); card.appendChild(msg);
      }
      wrap.appendChild(card);
    });
    host.appendChild(wrap);
  }
  function open(){
    var old=document.getElementById('aya-subs'); if(old) old.remove();
    var host=el('div',null,''); host.id='aya-subs';
    var st=document.createElement('style'); st.textContent=CSS; host.appendChild(st);
    var body=el('div',null,'<div class="wrap"><div class="spinner">بنجهّب الاشتراكات…</div></div>'); host.appendChild(body);
    document.body.appendChild(host);
    session().then(function(s){
      return get('admins/'+s.uid,s.token).then(function(a){
        if(!a||!a.fields) throw new Error('not-admin');
        var p=period();
        return list('clinics',s.token).then(function(docs){
          return Promise.all(docs.map(function(d){
            var c={id:d.name.split('/').pop()}; var f=d.fields||{}; Object.keys(f).forEach(function(k){c[k]=js(f[k]);});
            return Promise.all([get('clinics/'+c.id+'/subscriptions/'+p,s.token),get('clinics/'+c.id+'/subscriptionClaims/'+p,s.token),monthBookings(c.id,p,s.token)]).then(function(r){
              var sub=null,claim=null;
              if(r[0]&&r[0].fields){sub={};Object.keys(r[0].fields).forEach(function(k){sub[k]=js(r[0].fields[k]);});}
              if(r[1]&&r[1].fields){claim={};Object.keys(r[1].fields).forEach(function(k){claim[k]=js(r[1].fields[k]);});}
              var row={id:c.id,name:c.name,createdAt:c.createdAt,freeUntil:c.freeUntil,sub:sub,claim:claim,books:(r[2]||[]),stopped:c.stopped,address:c.address,center:c.center,governorate:c.governorate,mapsUrl:c.mapsUrl,specialtyId:c.specialtyId,specialtyCustom:c.specialtyCustom,bio:c.bio,slotMinutes:c.slotMinutes,openFrom:c.openFrom,openTo:c.openTo,status:c.status,ownerUid:c.ownerUid,phone:c.phone,doctorName:c.doctorName,pricePiastres:c.pricePiastres,monthKey:c.monthKey,monthCount:c.monthCount,verificationStatus:c.verificationStatus,verified:c.verified};
              return row;
            });
          })).then(function(rows){ return {period:p,token:s.token,uid:s.uid,clinics:rows}; });
        });
      });
    }).then(function(state){ render(body,state); })
      .catch(function(e){ body.innerHTML='<div class="wrap"><div class="card"><div class="mut">'+(String(e&&e.message)==='not-admin'?'الصفحة دي للإدارة بس.':'تعذّر فتح الصفحة، جرّب تحديثها.')+'</div></div></div>'; });
  }
  function close(){ var e=document.getElementById('aya-subs'); if(e) e.remove(); }
  function nav(){
    var ref=document.getElementById('admin-tab-accounting'); if(!ref||!ref.parentNode) return;
    if(document.getElementById('admin-tab-subs')) return;
    var b=document.createElement('button');
    b.className='portal-button'; b.id='admin-tab-subs'; b.textContent='الاشتراكات';
    b.addEventListener('click',function(ev){ ev.preventDefault(); open(); });
    ref.parentNode.insertBefore(b,ref.nextSibling);
  }
  new MutationObserver(function(){ nav(); }).observe(document.documentElement,{childList:true,subtree:true});
  setInterval(nav,2000);
  if(document.readyState!=='loading') nav(); else document.addEventListener('DOMContentLoaded',nav);
})();
;
/* ---- id="ui-reschedule" ---- */
(function(){
  if(window.__ayaReschedLoaded) return; window.__ayaReschedLoaded=1;
  var ENV=window.PF_ENV||{}, live=ENV.live||{};
  var PROJECT=live.project||ENV.project||'ayadati-halan-site', KEY=live.key||ENV.key||'';
  var BASE='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents';

  function token(){
    return new Promise(function(res,rej){
      var rq=indexedDB.open('firebaseLocalStorageDb');
      rq.onerror=function(){rej(new Error('idb'));};
      rq.onsuccess=function(){
        var db=rq.result;
        try{
          var tx=db.transaction('firebaseLocalStorage','readonly');
          var g=tx.objectStore('firebaseLocalStorage').getAll();
          g.onsuccess=function(){
            var rows=g.result||[], tok=null, uid=null;
            for(var i=0;i<rows.length;i++){var v=rows[i]&&rows[i].value;var t=v&&v.stsTokenManager&&v.stsTokenManager.accessToken;if(t){tok=t;uid=v.uid;}}
            if(tok) res({tok:tok,uid:uid}); else rej(new Error('no-session'));
          };
          g.onerror=function(){rej(new Error('idb-read'));};
        }catch(e){rej(e);}
      };
    });
  }
  var TOK='';
  function q(body){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('POST','https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents:runQuery?key='+KEY);x.setRequestHeader('Content-Type','application/json');if(TOK)x.setRequestHeader('Authorization','Bearer '+TOK);x.onload=function(){try{res(JSON.parse(x.responseText));}catch(e){rej(e);}};x.onerror=function(){rej(new Error('net'));};x.send(JSON.stringify(body));});}
  function get(path){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('GET',BASE+'/'+path+'?key='+KEY);if(TOK)x.setRequestHeader('Authorization','Bearer '+TOK);x.onload=function(){try{res(x.status===200?JSON.parse(x.responseText):null);}catch(e){rej(e);}};x.onerror=function(){rej(new Error('net'));};x.send();});}

  function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
  function toast(txt,ok){
    var d=el('div',null,txt);
    d.setAttribute('style','position:fixed;left:14px;right:14px;bottom:18px;z-index:10002;margin:0 auto;max-width:430px;background:'+(ok?'#123f35':'#8a2b2b')+';color:#fff;border-radius:16px;padding:13px 16px;font:600 14px/1.7 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 16px 40px rgba(16,57,49,.3)');
    document.body.appendChild(d); setTimeout(function(){d.remove();},5200);
  }
  function pad(n){return String(n).padStart(2,'0');}
  function slotIdOf(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());}
  function timeAr(hhmm){
    var p=hhmm.split(':'),h=+p[0],m=+p[1];
    var ap=h<12?'ص':'م'; var h12=h%12; if(h12===0)h12=12;
    return h12+':'+pad(m)+' '+ap;
  }
  function dayAr(d){
    try{return d.toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'});}catch(e){return d.toDateString();}
  }

  async function myBookings(uid,tok){
    var body={structuredQuery:{from:[{collectionId:'bookings',allDescendants:true}],where:{fieldFilter:{field:{fieldPath:'patientUid'},op:'EQUAL',value:{stringValue:uid}}},limit:50}};
    var rows=await q(body);
    var out=[];
    (rows||[]).forEach(function(r){
      if(!r.document) return;
      var name=r.document.name, f=r.document.fields||{};
      var parts=name.split('/documents/')[1].split('/');
      if(parts.length<4) return;
      out.push({clinicId:parts[1], id:parts[3],
        status:(f.status||{}).stringValue||'',
        slotId:(f.slotId||{}).stringValue||'',
        slotAt:Number((f.slotAt||{}).integerValue||0),
        date:(f.date||{}).stringValue||'',
        doctorId:(f.doctorId||{}).stringValue||'',
        name:(f.name||{}).stringValue||''});
    });
    return out;
  }

  async function freeSlots(bk){
    var dir=await get('clinicDirectory/'+bk.clinicId);
    var openFrom='09:00', openTo='17:00', step=20;
    if(dir&&dir.fields){
      openFrom=(dir.fields.openFrom||{}).stringValue||openFrom;
      openTo=(dir.fields.openTo||{}).stringValue||openTo;
      step=Number((dir.fields.slotMinutes||{}).integerValue||step);
    }
    var takenBody={structuredQuery:{from:[{collectionId:'slots'}],limit:400}};
    var res=await q({structuredQuery:{from:[{collectionId:'slots',allDescendants:false}],limit:1}}).catch(function(){return null;});
    var taken={};
    try{
      var rows=await q({structuredQuery:{from:[{collectionId:'slots'}],parent:'projects/'+PROJECT+'/databases/(default)/documents/clinics/'+bk.clinicId,limit:400}});
      (rows||[]).forEach(function(r){ if(r.document){ var id=r.document.name.split('/').pop(); taken[id]=1; } });
    }catch(e){}
    var out=[], now=Date.now();
    var start=new Date(); start.setHours(0,0,0,0);
    for(var day=0; day<8; day++){
      var d=new Date(start.getTime()+day*86400000);
      var [fh,fm]=openFrom.split(':').map(Number), [th,tm]=openTo.split(':').map(Number);
      var cur=new Date(d.getTime()+fh*3600000+fm*60000);
      var end=new Date(d.getTime()+th*3600000+tm*60000);
      var list=[];
      while(cur<end){
        var sid=slotIdOf(cur), at=cur.getTime();
        var docKey=sid, docKey2=bk.doctorId+'__'+sid;
        if(at>now && !taken[docKey] && !taken[docKey2] && sid!==bk.slotId) list.push({id:sid,at:at,label:timeAr(pad(cur.getHours())+':'+pad(cur.getMinutes()))});
        cur=new Date(cur.getTime()+step*60000);
      }
      if(list.length) out.push({day:d,label:dayAr(d),slots:list});
      if(out.length>=3) break;
    }
    return out;
  }

  function commitMove(tok,bk,newSlot){
    var root='projects/'+PROJECT+'/databases/(default)/documents/clinics/'+bk.clinicId;
    var writes=[];
    var now=Date.now();
    if(bk.slotId && bk.doctorId){
      // Only the doctor-scoped lock exists: <doctorId>__<time>. A plain /slots/<time>
      // document is never written, and deleting one the rules cannot see fails the batch.
      writes.push({delete:root+'/slots/'+bk.doctorId+'__'+bk.slotId});
    }
    var slotDoc={fields:{bookingId:{stringValue:bk.id},slotAt:{integerValue:String(newSlot.at)},createdAt:{integerValue:String(now)},doctorId:{stringValue:bk.doctorId},slotId:{stringValue:newSlot.id}}};
    writes.push({update:{name:root+'/slots/'+bk.doctorId+'__'+newSlot.id,fields:slotDoc.fields},currentDocument:{exists:false}});
    var uid='';
    try{ uid=JSON.parse(atob(tok.split('.')[1])).user_id||''; }catch(e){}
    writes.push({update:{name:root+'/bookings/'+bk.id,fields:{slotId:{stringValue:newSlot.id},slotAt:{integerValue:String(newSlot.at)},date:{stringValue:newSlot.id.slice(0,10)},updatedAt:{integerValue:String(now)}}},updateMask:{fieldPaths:['slotId','slotAt','date','updatedAt']},currentDocument:{exists:true}});
    // The rules pin the trail to the change: one history entry, id = the new updatedAt,
    // written in this same commit.
    writes.push({update:{name:root+'/bookings/'+bk.id+'/history/'+now,fields:{at:{integerValue:String(now)},actor:{stringValue:uid},actorRole:{stringValue:'patient'},from:{stringValue:'confirmed'},to:{stringValue:'confirmed'},turn:{nullValue:null}}},currentDocument:{exists:false}});
    return new Promise(function(res,rej){
      var x=new XMLHttpRequest();
      x.open('POST',BASE+':commit?key='+KEY);
      x.setRequestHeader('Content-Type','application/json');
      x.setRequestHeader('Authorization','Bearer '+tok);
      x.onload=function(){ if(x.status===200) res(JSON.parse(x.responseText)); else rej(new Error('HTTP '+x.status+' · '+String(x.responseText).slice(0,200))); };
      x.onerror=function(){rej(new Error('net'));};
      x.send(JSON.stringify({writes:writes}));
    });
  }

  function modal(bk,days,onPick){
    var back=el('div');
    back.setAttribute('style','position:fixed;inset:0;z-index:10001;background:rgba(16,40,34,.45);display:flex;align-items:flex-end;justify-content:center;');
    var box=el('div');
    box.dir='rtl';
    box.setAttribute('style','background:#fff;border-radius:18px 18px 0 0;width:100%;max-width:520px;padding:16px 16px 22px;max-height:82vh;overflow:auto;font:600 15px/1.7 system-ui,-apple-system,"Segoe UI",sans-serif;color:#16322c');
    var head=el('div',null,'غيّر موعد الحجز');
    head.setAttribute('style','font-size:1.1rem;font-weight:800;margin-bottom:4px');
    box.appendChild(head);
    var sub=el('div',null,'الموعد الحالي: '+(bk.slotId?bk.slotId.replace('T',' · '):'—'));
    sub.setAttribute('style','color:#5b6b66;font-size:.9rem;margin-bottom:10px');
    box.appendChild(sub);
    if(!days.length){ box.appendChild(el('div',null,'لا مواعيد متاحة في الأيام القادمة.')); }
    days.forEach(function(d){
      var t=el('div',null,d.label);
      t.setAttribute('style','margin:12px 0 6px;font-weight:800');
      box.appendChild(t);
      var wrap=el('div');
      wrap.setAttribute('style','display:flex;flex-wrap:wrap;gap:8px');
      d.slots.forEach(function(s){
        var b=el('button',null,s.label);
        b.type='button';
        b.setAttribute('style','border:1px solid #cfd8d3;background:#fff;color:#16322c;border-radius:12px;padding:9px 13px;font:inherit;cursor:pointer');
        b.onclick=function(){ onPick(s,b); };
        wrap.appendChild(b);
      });
      box.appendChild(wrap);
    });
    var cancel=el('button',null,'رجوع'); cancel.type='button';
    cancel.setAttribute('style','margin-top:16px;width:100%;border:1px solid #dcd9d0;background:#f7f6f2;border-radius:14px;padding:12px;font:inherit;cursor:pointer');
    cancel.onclick=function(){ back.remove(); };
    box.appendChild(cancel);
    back.appendChild(box); document.body.appendChild(back);
  }

  async function open(bkId,btn){
    try{
      var s=await token(); TOK=s.tok;
      var rem=await get('reminders/'+bkId);
      var clinicId=(rem&&rem.fields&&rem.fields.clinicId||{}).stringValue;
      if(!clinicId) return toast('لم أجد العيادة لهذا الحجز.',false);
      var doc=await get('clinics/'+clinicId+'/bookings/'+bkId);
      if(!doc||!doc.fields) return toast('لم أجد الحجز. حدّث الصفحة.',false);
      var f=doc.fields;
      var bk={clinicId:clinicId,id:bkId,
        status:(f.status||{}).stringValue||'',
        slotId:(f.slotId||{}).stringValue||'',
        slotAt:Number((f.slotAt||{}).integerValue||0),
        date:(f.date||{}).stringValue||'',
        doctorId:(f.doctorId||{}).stringValue||''};
      if(bk.status!=='confirmed') return toast('الحجز مش مؤكد، مفيش تغيير موعد.',false);
      var days=await freeSlots(bk);
      btn.disabled=true;
      modal(bk,days,async function(slot,slotBtn){
        slotBtn.disabled=true; slotBtn.textContent='جارٍ التحويل…';
        try{
          await commitMove(s.tok,bk,slot);
          toast('تم تغيير الموعد إلى '+slot.label+'.',true);
          setTimeout(function(){ location.reload(); },1200);
        }catch(err){
          slotBtn.disabled=false; slotBtn.textContent=slot.label;
          toast('الموعد ده اتحجز في اللحظة الأخيرة. حجزك زي ما هو. اختر موعدًا آخر. ['+String((err&&err.message)||err||'').slice(0,160)+']',false);
        }
      });
      btn.disabled=false;
    }catch(e){ toast('تعذّر فتح المواعيد. جرّب تحديث الصفحة. ['+String((e&&e.message)||e||'').slice(0,160)+']',false); }
  }

  function decorate(){
    if(!/^#\/patient/.test(location.hash||'')) return;
    var cards=[].slice.call(document.querySelectorAll('article[data-booking-id]'));
    cards.forEach(function(card){
      if(card.dataset.ayaMove) return;
      var id=card.getAttribute('data-booking-id'); if(!id) return;
      card.dataset.ayaMove='1';
      var btn=el('button',null,'تغيير الموعد'); btn.type='button';
      btn.setAttribute('style','margin:8px 6px 0 0;border:1px solid #cfd8d3;background:#fff;color:#16322c;border-radius:12px;padding:8px 14px;font:600 14px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer');
      btn.onclick=function(){ open(id,btn); };
      card.appendChild(btn);
    });
  }
  function boot(){
    var mo=new MutationObserver(function(){ try{decorate();}catch(e){} });
    mo.observe(document.body,{childList:true,subtree:true});
    window.addEventListener('hashchange',function(){ setTimeout(decorate,900); });
    setTimeout(decorate,1500);
  }
  window.__ayaReschedule=open;
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
;
/* ---- id="ui-multiclinic" ---- */
(function(){
  if(window.__ayaMultiLoaded) return; window.__ayaMultiLoaded=1;
  var ENV=window.PF_ENV||{}, live=ENV.live||{};
  var PROJECT=live.project||ENV.project||'ayadati-halan-site', KEY=live.key||ENV.key||'';
  var BASE='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents';
  var LSK='ayadati.clinicRequest';
  var TOK='', UID='', OWNED=null;

  function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
  function toast(txt,ok){
    var d=el('div',null,txt);
    d.setAttribute('style','position:fixed;left:14px;right:14px;bottom:18px;z-index:10003;margin:0 auto;max-width:430px;background:'+(ok?'#123f35':'#8a2b2b')+';color:#fff;border-radius:16px;padding:13px 16px;font:600 14px/1.7 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 16px 40px rgba(16,57,49,.3)');
    document.body.appendChild(d); setTimeout(function(){d.remove();},6000);
  }
  function token(){
    return new Promise(function(res,rej){
      var rq=indexedDB.open('firebaseLocalStorageDb');
      rq.onerror=function(){rej(new Error('idb'));};
      rq.onsuccess=function(){
        var db=rq.result;
        try{
          var g=db.transaction('firebaseLocalStorage','readonly').objectStore('firebaseLocalStorage').getAll();
          g.onsuccess=function(){
            var rows=g.result||[], tok=null, uid=null;
            for(var i=0;i<rows.length;i++){var v=rows[i]&&rows[i].value;var t=v&&v.stsTokenManager&&v.stsTokenManager.accessToken;if(t){tok=t;uid=v.uid;}}
            if(tok) res({tok:tok,uid:uid}); else rej(new Error('no-session'));
          };
          g.onerror=function(){rej(new Error('idb-read'));};
        }catch(e){rej(e);}
      };
    });
  }
  function xhr(method,url,body){
    return new Promise(function(res,rej){
      var x=new XMLHttpRequest();
      x.open(method,url);
      x.setRequestHeader('Content-Type','application/json');
      if(TOK) x.setRequestHeader('Authorization','Bearer '+TOK);
      x.onload=function(){
        var j=null; try{ j=JSON.parse(x.responseText); }catch(e){}
        if(x.status>=200&&x.status<300) res(j||{}); else rej(new Error('HTTP '+x.status+' · '+String(x.responseText).slice(0,160)));
      };
      x.onerror=function(){rej(new Error('net'));};
      x.send(body?JSON.stringify(body):undefined);
    });
  }
  function query(body){ return xhr('POST','https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents:runQuery?key='+KEY,body); }
  function get(path){ return xhr('GET',BASE+'/'+path+'?key='+KEY); }
  function commit(writes){ return xhr('POST',BASE+':commit?key='+KEY,{writes:writes}); }
  function docPath(coll,id){ return 'projects/'+PROJECT+'/databases/(default)/documents/'+coll+'/'+id; }
  function setDoc(coll,id,fields){ return {update:{name:docPath(coll,id),fields:fields}}; }

  function ownedClinics(){
    return query({structuredQuery:{from:[{collectionId:'clinics'}],where:{fieldFilter:{field:{fieldPath:'ownerUid'},op:'EQUAL',value:{stringValue:UID}}},limit:20}}).then(function(rows){
      var out=[];
      (rows||[]).forEach(function(r){
        if(!r.document) return;
        var f=r.document.fields||{};
        out.push({id:r.document.name.split('/').pop(), name:(f.name||{}).stringValue||'', status:(f.status||{}).stringValue||''});
      });
      OWNED=out;
      return out;
    });
  }
  function activeId(){ return window.localStorage.getItem(LSK)||''; }

  function switchTo(cid){
    var now=Date.now();
    // The pointer rule pins users/{uid}.clinicId to a clinic whose member row names the same
    // role, so the member row is written in the same commit. That also covers a clinic created
    // before that rule existed, which has no member row at all.
    // Two writes, in this order. Sent as one commit the pair is refused, because the pointer
    // rule reads the member row through getAfter and a member row created in the same commit
    // does not satisfy it; separately, each one is accepted.
    return commit([ setDoc('clinics/'+cid+'/members',UID,{role:{stringValue:'doctor'}}) ])
      .then(function(){ return commit([ setDoc('users',UID,{clinicId:{stringValue:cid},role:{stringValue:'doctor'},updatedAt:{integerValue:String(now)}}) ]); })
      .then(function(){ window.localStorage.setItem(LSK,cid); location.reload(); });
  }

  function renderBar(){
    if(!OWNED||OWNED.length<2) return;
    var old=document.getElementById('aya-multi-bar'); if(old) old.remove();
    var bar=el('div');
    bar.id='aya-multi-bar';
    bar.dir='rtl';
    bar.setAttribute('style','position:fixed;top:0;left:0;right:0;z-index:10000;display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;padding:8px 12px;background:#0f3d33;color:#fff;font:600 13px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 6px 18px rgba(16,57,49,.25)');
    var lab=el('span',null,'عياداتك:');
    lab.setAttribute('style','opacity:.85');
    bar.appendChild(lab);
    var act=activeId();
    OWNED.forEach(function(c){
      var b=el('button',null,c.name||c.id);
      b.type='button';
      var on=(c.id===act);
      b.setAttribute('style','border:1px solid '+(on?'#fff':'rgba(255,255,255,.45)')+';background:'+(on?'#fff':'transparent')+';color:'+(on?'#0f3d33':'#fff')+';border-radius:999px;padding:5px 12px;font:inherit;cursor:pointer');
      if(!on) b.onclick=function(){ b.disabled=true; b.textContent='جارٍ التحويل…'; switchTo(c.id).catch(function(e){ b.disabled=false; b.textContent=c.name||c.id; toast('تعذّر التحويل بين العيادات. ['+String((e&&e.message)||e).slice(0,120)+']',false); }); };
      bar.appendChild(b);
    });
    document.body.appendChild(bar);
    document.body.style.paddingTop=Math.max(parseInt(document.body.style.paddingTop||'0',10),44)+'px';
  }

  function newClinicId(){
    var base='clinic-'+String(UID).slice(0,10).toLowerCase();
    return get('clinics/'+base).then(function(){
      // the id derived from the uid is already taken: this is the second clinic
      return 'clinic-'+Math.random().toString(36).slice(2,11);
    }).catch(function(){ return base; });
  }

  function createClinic(form){
    var now=Date.now();
    return newClinicId().then(function(cid){
      var clinicFields={
        id:{stringValue:cid}, name:{stringValue:form.name}, doctorName:{stringValue:form.doctorName},
        phone:{stringValue:form.phone}, status:{stringValue:'active'}, ownerUid:{stringValue:UID},
        createdAt:{integerValue:String(now)}, updatedAt:{integerValue:String(now)},
        slotMinutes:{integerValue:'30'}, openFrom:{stringValue:'09:00'}, openTo:{stringValue:'21:00'},
        pricePiastres:{integerValue:String(form.price)}
      };
      return commit([
        setDoc('clinics',cid,clinicFields),
        setDoc('clinics/'+cid+'/doctors',UID,{id:{stringValue:UID},name:{stringValue:form.doctorName},openFrom:{stringValue:'09:00'},openTo:{stringValue:'21:00'},slotMinutes:{integerValue:'30'},active:{booleanValue:true},createdAt:{integerValue:String(now)},updatedAt:{integerValue:String(now)},pricePiastres:{integerValue:String(form.price)}})
      ]).then(function(){
        return commit([
          setDoc('clinics/'+cid+'/members',UID,{role:{stringValue:'doctor'}}),
          setDoc('clinicDirectory',cid,{id:{stringValue:cid},name:{stringValue:form.name},slotMinutes:{integerValue:'30'},openFrom:{stringValue:'09:00'},openTo:{stringValue:'21:00'},pricePiastres:{integerValue:String(form.price)},updatedAt:{integerValue:String(now)}}),
          setDoc('doctorDirectory',cid+'__'+UID,{id:{stringValue:cid+'__'+UID},doctorId:{stringValue:UID},clinicId:{stringValue:cid},doctorName:{stringValue:form.doctorName},clinicName:{stringValue:form.name},openFrom:{stringValue:'09:00'},openTo:{stringValue:'21:00'},slotMinutes:{integerValue:'30'},updatedAt:{integerValue:String(now)},pricePiastres:{integerValue:String(form.price)}})
        ]);
      }).then(function(){
        return commit([ setDoc('users',UID,{clinicId:{stringValue:cid},role:{stringValue:'doctor'},updatedAt:{integerValue:String(now)}}) ]);
      }).then(function(){
        window.localStorage.setItem(LSK,cid);
        toast('تم إنشاء العيادة والتحويل إليها.',true);
        setTimeout(function(){ location.reload(); },1000);
      });
    });
  }

  function openForm(){
    var back=el('div');
    back.setAttribute('style','position:fixed;inset:0;z-index:10001;background:rgba(16,40,34,.45);display:flex;align-items:flex-end;justify-content:center;');
    var box=el('div'); box.dir='rtl';
    box.setAttribute('style','background:#fff;border-radius:18px 18px 0 0;width:100%;max-width:520px;padding:16px 16px 22px;max-height:82vh;overflow:auto;font:600 15px/1.7 system-ui,-apple-system,"Segoe UI",sans-serif;color:#16322c');
    var h=el('div',null,'عيادة تانية'); h.setAttribute('style','font-size:1.1rem;font-weight:800;margin-bottom:10px'); box.appendChild(h);
    function field(label,ph,type){
      var w=el('label',null,label); w.setAttribute('style','display:block;margin:10px 0 4px;font-size:.9rem;color:#4b5b55');
      var i=el('input'); i.type=type||'text'; i.placeholder=ph||'';
      i.setAttribute('style','width:100%;box-sizing:border-box;border:1px solid #cfd8d3;border-radius:12px;padding:11px 12px;font:inherit;color:#16322c');
      w.appendChild(i); box.appendChild(w); return i;
    }
    var name=field('اسم العيادة','مثال: عيادة النور');
    var doctor=field('اسم الطبيب','بدون لقب');
    var phone=field('رقم الموبايل','01xxxxxxxxx');
    var price=field('سعر الكشف بالجنيه','200','number');
    var err=el('div'); err.setAttribute('style','color:#8a2b2b;font-size:.85rem;min-height:18px;margin-top:8px'); box.appendChild(err);
    var go=el('button',null,'إنشاء العيادة'); go.type='button';
    go.setAttribute('style','margin-top:8px;width:100%;border:0;background:#0f3d33;color:#fff;border-radius:14px;padding:13px;font:inherit;cursor:pointer');
    var cancel=el('button',null,'رجوع'); cancel.type='button';
    cancel.setAttribute('style','margin-top:8px;width:100%;border:1px solid #dcd9d0;background:#f7f6f2;color:#16322c;border-radius:14px;padding:12px;font:inherit;cursor:pointer');
    cancel.onclick=function(){ back.remove(); };
    go.onclick=function(){
      err.textContent='';
      var n=name.value.trim(), d=doctor.value.trim(), p=phone.value.trim(), pr=Number(price.value||0);
      if(!n){ err.textContent='اسم العيادة مطلوب.'; return; }
      if(!d){ err.textContent='اسم الطبيب مطلوب.'; return; }
      if(!/^01[0-9]{9}$/.test(p.replace(/[\s-]/g,''))){ err.textContent='رقم الموبايل لازم يكون رقم مصري صحيح.'; return; }
      if(!(pr>0)){ err.textContent='سعر الكشف لازم يكون أكبر من صفر.'; return; }
      go.disabled=true; go.textContent='جارٍ الإنشاء…';
      createClinic({name:n.slice(0,100),doctorName:d.slice(0,100),phone:'+2'+p.replace(/[\s-]/g,'').replace(/^0/,'0'),price:Math.round(pr*100)}).catch(function(e){
        go.disabled=false; go.textContent='إنشاء العيادة';
        err.textContent='تعذّر إنشاء العيادة. ['+String((e&&e.message)||e).slice(0,160)+']';
      });
    };
    box.appendChild(go); box.appendChild(cancel);
    back.appendChild(box); document.body.appendChild(back);
  }

  function pad2(n){ return (n<10?'0':'')+n; }
  function accRange(){
    var d=new Date(), y=d.getFullYear(), m=d.getMonth()+1;
    var last=new Date(y,m,0).getDate();
    return {from:y+'-'+pad2(m)+'-01', to:y+'-'+pad2(m)+'-'+pad2(last)};
  }
  function fetchColl(path){
    // A subcollection query runs against the parent document's own runQuery endpoint; the
    // parent is a path segment there, not a field inside structuredQuery.
    var parts=path.split('/');
    var parentPath=parts.slice(0,-1).join('/');
    return xhr('POST',BASE+'/'+parentPath+':runQuery?key='+KEY,{structuredQuery:{from:[{collectionId:parts[parts.length-1]}],limit:500}}).then(function(rows){
      return (rows||[]).filter(function(r){return !!r.document;}).map(function(r){
        var f=r.document.fields||{}, o={};
        Object.keys(f).forEach(function(k){
          var v=f[k];
          if(v.integerValue!==undefined) o[k]=Number(v.integerValue);
          else if(v.stringValue!==undefined) o[k]=v.stringValue;
          else if(v.booleanValue!==undefined) o[k]=v.booleanValue;
          else o[k]=null;
        });
        return o;
      });
    });
  }
  function money(p){ return (Math.round(Number(p||0))/100).toLocaleString('ar-EG')+' ج.م'; }

  function accRender(){
    var old=document.getElementById('aya-acc-total'); if(old) old.remove();
    if(!OWNED||OWNED.length<2) return;
    if(!/^#\/accounting/.test(location.hash||'')) return;
    // The accounting screen's <main> can be a zero-height wrapper, which would render the row
    // nowhere. Anchor to the screen's own heading and step up to a container that is actually
    // laid out; fall back to the page body only if that fails.
    var hostEl=null;
    var heads=[].slice.call(document.querySelectorAll('h1,h2,h3,div,span')).filter(function(e){
      return e.children.length===0 && /الإيراد والمصاريف والصافي/.test(e.textContent||'');
    });
    if(heads.length){
      var n=heads[0];
      for(var i=0;i<6&&n;i++){
        var r=n.getBoundingClientRect();
        if(r.height>100 && r.width>200){ hostEl=n; break; }
        n=n.parentElement;
      }
    }
    if(!hostEl){ hostEl=document.body; }
    if(typeof window.__ayaAccFn!=='function'){
      var warn=el('div',null,'تعذّر حساب الإجمالي: دالة المحاسبة غير متاحة في هذه النسخة.');
      warn.id='aya-acc-total';
      warn.setAttribute('style','margin:12px;padding:12px;border-radius:14px;background:#fdecec;color:#8a2b2b;font:600 14px/1.7 system-ui,sans-serif');
      hostEl.insertBefore(warn,hostEl.firstChild);
      return;
    }
    var r=accRange();
    var card=el('div'); card.id='aya-acc-total'; card.dir='rtl';
    card.setAttribute('style','margin:12px;padding:14px;border-radius:16px;border:1px solid #cfd8d3;background:#fff;font:600 14px/1.7 system-ui,-apple-system,"Segoe UI",sans-serif;color:#16322c');
    var h=el('div',null,'محاسبة عياداتك · '+r.from+' إلى '+r.to);
    h.setAttribute('style','font-weight:800;margin-bottom:8px');
    card.appendChild(h);
    var list=el('div',null,'جارٍ حساب الإجمالي…'); card.appendChild(list);
    hostEl.insertBefore(card,hostEl.firstChild);
    Promise.all(OWNED.map(function(c){
      return Promise.all([fetchColl('clinics/'+c.id+'/bookings'), fetchColl('clinics/'+c.id+'/expenses')]).then(function(pair){
        var sm=window.__ayaAccFn({bookings:pair[0],expenses:pair[1],from:r.from,to:r.to,doctorId:'all'});
        return {id:c.id,name:c.name||c.id,revenue:Number(sm.revenuePiastres||0),expenses:Number(sm.expenseTotalPiastres||0),net:Number(sm.netPiastres||0)};
      }).catch(function(e){ return {id:c.id,name:c.name||c.id,error:String((e&&e.message)||e).slice(0,90)}; });
    })).then(function(rows){
      list.textContent='';
      var tr=0,te=0,tn=0,bad=0;
      rows.forEach(function(x){
        var line=el('div');
        line.setAttribute('style','display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #eef2f0');
        var n=el('span',null,x.name);
        var v=el('span',null, x.error? ('تعذّر: '+x.error) : (money(x.revenue)+' · صافي '+money(x.net)));
        if(x.error){ bad++; v.setAttribute('style','color:#8a2b2b'); } else { tr+=x.revenue; te+=x.expenses; tn+=x.net; }
        line.appendChild(n); line.appendChild(v); list.appendChild(line);
      });
      var tot=el('div');
      tot.setAttribute('style','display:flex;justify-content:space-between;gap:10px;padding:10px 0 2px;font-weight:800');
      tot.appendChild(el('span',null,'الإجمالي ('+rows.length+' عيادة)'));
      tot.appendChild(el('span',null, bad? 'ناقص '+bad+' عيادة تعذّر حسابها' : (money(tr)+' · صافي '+money(tn))));
      list.appendChild(tot);
    });
  }

  function decorate(){
    var hash=location.hash||'';
    if(!/^#\/clinic\//.test(hash)) return;
    if(document.getElementById('aya-add-clinic')) return;
    var host=document.querySelector('main')||document.body;
    var btn=el('button',null,'إضافة عيادة تانية'); btn.id='aya-add-clinic'; btn.type='button';
    btn.setAttribute('style','margin:12px 12px 0;border:1px dashed #9fb3aa;background:#f4f8f6;color:#0f3d33;border-radius:14px;padding:11px 16px;font:600 14px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer');
    btn.onclick=openForm;
    host.insertBefore(btn, host.firstChild);
  }

  function boot(){
    token().then(function(s){
      TOK=s.tok; UID=s.uid;
      return ownedClinics();
    }).then(function(list){
      renderBar();
      decorate();
      accRender();
      new MutationObserver(function(){ try{ decorate(); }catch(e){} }).observe(document.body,{childList:true,subtree:true});
      window.addEventListener('hashchange',function(){ setTimeout(function(){ renderBar(); decorate(); accRender(); },700); });
    }).catch(function(e){
      // silent on pages where the account is not a clinic owner
    });
  }
  window.__ayaMulti={owned:function(){return OWNED;}, switchTo:switchTo, create:createClinic, openForm:openForm};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
;
