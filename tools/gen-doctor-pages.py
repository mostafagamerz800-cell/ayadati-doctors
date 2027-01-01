import json,urllib.request,os,re,html,datetime
KEY='AIzaSyD8ugMGKT2g-Z2tOBvIKHim7R-FwLaU0Xo'
B='https://firestore.googleapis.com/v1/projects/ayadati-halan-site/databases/(default)/documents'
def get(coll):
    with urllib.request.urlopen(B+'/'+coll+'?key='+KEY+'&pageSize=200') as r:
        d=json.load(r)
    out=[]
    for doc in d.get('documents',[]):
        out.append({k:list(v.values())[0] for k,v in doc.get('fields',{}).items()})
    return out
# Governorate and center names for the two shapes the data comes in: codes (EG19, EG1903) on the
# older clinics, plain names on clinics created by the current join form. The public page prints
# the governorate and the city only; the street address and the map link are never on it.
_GOV=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'gov-centers.json'),encoding='utf-8'))
def place(d):
    g=str(d.get('governorate') or '').strip()
    c=str(d.get('center') or '').strip()
    g=_GOV['governorates'].get(g,g)
    c=_GOV['centers'].get(c,c)
    parts=[x for x in (g,c) if x]
    if parts: return ' — '.join(parts)
    # Nothing structured: fall back to the first segment of the address, never the full street.
    addr=str(d.get('address') or '')
    return addr.split('،')[0].strip()

TR={'ا':'a','أ':'a','إ':'i','آ':'a','ب':'b','ت':'t','ث':'th','ج':'j','ح':'h','خ':'kh','د':'d','ذ':'dh','ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','و':'w','ي':'y','ى':'a','ة':'a','ء':'','ؤ':'o','ئ':'e','ً':'','ٌ':'','ٍ':'','َ':'','ُ':'','ِ':'','ّ':'','ْ':'','ـ':''}
def slugify(name):
    name=re.sub(r'^(د\.?|dr\.?)\s*','',name.strip(),flags=re.I)
    s=''.join(TR.get(ch,ch) for ch in name)
    s=re.sub(r'[^A-Za-z0-9]+','-',s).strip('-').lower()
    # Arabic writes no short vowels, so a raw letter map leaves clusters like "mstf". Break runs of
    # three or more consonants with a vowel so the slug is pronounceable; the doctor can still
    # correct it once in his profile.
    def vowels(m):
        w=m.group(0); n=len(w)
        if n<3: return w
        if n==3: return w[0]+'a'+w[1:]
        # n>=4: first vowel after the first letter, then one more between the remaining pairs
        out=w[0]+('u' if n>=4 else 'a')
        for i,ch in enumerate(w[1:],1):
            out+=ch
            if i==2 and n>=5: out+='a'
        return out
    s=re.sub(r'[bcdfghjklmnpqrstvwxyz]{3,}', vowels, s)
    s=re.sub(r'-{2,}','-',s)
    return s or 'doctor'
SPEC={'general':'طب عام','family':'طب الأسرة','internal-medicine':'باطنة','pediatrics':'أطفال','cardiology':'قلب','dermatology':'جلدية','orthopedics':'عظام','ophthalmology':'عيون','ent':'أنف وأذن وحنجرة','dentistry':'أسنان','neurology':'مخ وأعصاب','psychiatry':'طب نفسي','urology':'مسالك بولية','nephrology':'كلى','gastroenterology':'جهاز هضمي وكبد','endocrinology':'غدد صماء وسكر','pulmonology':'صدر','rheumatology':'روماتيزم','vascular':'أوعية دموية','general-surgery':'جراحة عامة','plastic-surgery':'تجميل','oncology':'أورام','hematology':'دم','allergy-immunology':'حساسية ومناعة','other':'تخصص آخر'}
SITE='https://ayadatihalan.com'
# The doctor pages stay out of Google until the owner has approved the design. Flip to True only
# after he has seen a page and said yes: that drops the noindex tag and puts the pages back in the
# sitemap.
INDEX_DOCTORS=True
_AR='\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'
def latn(s):
    return ''.join(str(_AR.index(ch)) if ch in _AR else ch for ch in str(s or ''))
def esc(s): return html.escape(latn(s),quote=True)
def page(d, slug):
    name=d.get('doctorName') or d.get('clinicName') or ''
    clinic_name=d.get('clinicName') or ('عيادة د. '+name)
    spec=SPEC.get(d.get('specialtyId',''), d.get('specialtyCustom','') or '')
    price=int(d.get('pricePiastres') or 0)//100
    addr=place(d)
    hours=f"{d.get('openFrom','')} – {d.get('openTo','')}" if d.get('openFrom') else ''
    slot=d.get('slotMinutes','') or ''
    clinic=d.get('clinicId','')
    maps=''
    initial=(name or '?').strip()[:1]
    rating=d.get('ratingAvg'), d.get('ratingCount')
    url=f"{SITE}/d/{slug}/"
    ld={"@context":"https://schema.org","@type":"Physician","name":"د. "+name,"url":url,
        "medicalSpecialty":spec,"address":{"@type":"PostalAddress","streetAddress":addr,"addressCountry":"EG"},
        "areaServed":"مصر","priceRange":(f"{price} ج.م" if price else ""),
        "availableService":{"@type":"MedicalProcedure","name":"كشف"}}
    if maps: ld["hasMap"]=maps
    ld=json.dumps({k:v for k,v in ld.items() if v},ensure_ascii=False)
    title=f"د. {name} — {spec} في {addr.split('،')[0] if addr else 'مصر'} | عيادتي حالًا"
    desc=f"احجز مع د. {name}" + (f"، {spec}" if spec else "") + (f"، {addr}" if addr else "") + (f". سعر الكشف {price} جنيه، والمواعيد {hours}. الحجز من غير حساب.")
    star='<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" style="display:block"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" fill="#d3a63a" stroke="#ae8735" stroke-width="1.1"/></svg>'
    capsule='<p class="vd-capsule"><span class="vd-cap-star">'+star+'</span><b>'+rating[0].toFixed(1)+'</b><i></i><span class="vd-cap-count">'+str(rating[1])+' تقييم</span></p>' if (rating[1] and rating[0]) else ''  # no rating: no line at all. A display page never promises a rating is coming.
    return f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
{"" if INDEX_DOCTORS else '<meta name="robots" content="noindex,follow">'}
<meta property="og:type" content="profile">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:locale" content="ar_EG">
<link rel="preload" href="/assets/fonts/tajawal-400-arabic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/tajawal-700-arabic.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{{font-family:Tajawal;font-style:normal;font-display:swap;font-weight:400;src:url(/assets/fonts/tajawal-400-arabic.woff2) format("woff2")}}
@font-face{{font-family:Tajawal;font-style:normal;font-display:swap;font-weight:700;src:url(/assets/fonts/tajawal-700-arabic.woff2) format("woff2")}}
:root{{--ink:#173B36;--gold:#ae8735;--gold-l:#e5bc62;--paper:#fbfaf6;--line:#e6e2d6;--muted:#7C8C85;--card:#fffefa}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--paper);color:var(--ink);font-family:Tajawal,Tahoma,Arial,sans-serif;line-height:1.75}}
a{{color:inherit}}
header{{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid var(--line);background:#fff}}
header .brand{{font-weight:700;text-decoration:none;font-size:1.05rem}}
header .dir{{text-decoration:none;font-size:.9rem;color:var(--muted)}}
main{{max-width:660px;margin:0 auto;padding:16px 16px 44px}}
.crumb{{font-size:.82rem;color:var(--muted);margin:0 0 12px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:21px;box-shadow:0 8px 24px rgba(23,59,54,.06);padding:16px 15px 15px}}
.top{{display:flex;align-items:center;gap:11px}}
.aya-avatar{{color:#214a40;background:linear-gradient(140deg,#d0e5d7,#e9f2e4);border-radius:18px;flex:none;place-items:center;width:54px;height:54px;font-size:1.15rem;font-weight:700;display:grid;overflow:hidden}}
.t h1{{font-size:1.2rem;line-height:1.35;margin:0}}
.t p{{color:var(--muted);font-size:.9rem;margin:2px 0 0}}
.price{{display:inline-block;background:#fdf3dc;color:#8a6a1f;border-radius:999px;padding:4px 13px;font-weight:700;font-size:.9rem;margin:12px 0 0}}
.facts{{border-top:1px solid var(--line);margin-top:12px;padding-top:12px;display:grid;gap:8px}}
.row{{display:flex;justify-content:space-between;gap:14px;font-size:.93rem}}
.row dt{{color:var(--muted);margin:0}}
.row dd{{margin:0;font-weight:700;text-align:left}}
.vd-capsule{{display:inline-flex;align-items:center;gap:6px;height:22px;box-sizing:border-box;padding:3px 8px;border-radius:999px;border:1px solid rgba(174,135,53,.36);background:#fdf8ec;margin:4px 0 0}}
.vd-capsule b{{font-size:12px;font-weight:700;color:#173B36;line-height:1}}
.vd-capsule i{{display:block;width:1px;height:8px;background:rgba(174,135,53,.42)}}
.vd-capsule .vd-cap-count{{font-size:9.5px;font-weight:600;color:#7C8C85;line-height:1}}
.vd-cap-star{{display:flex;align-items:center}}
.vd-rating-empty{{font-size:.82rem;color:var(--muted);margin:6px 0 0}}
.cta{{display:block;text-align:center;background:var(--gold-l);color:#10221f;text-decoration:none;font-weight:700;border-radius:14px;padding:14px;margin-top:14px}}
.cta:active{{transform:scale(.985)}}
.note{{font-size:.78rem;color:var(--muted);text-align:center;margin:8px 0 0}}
h2.sec{{font-size:1.05rem;margin:26px 0 10px}}
.clinic{{background:var(--card);border:1px solid var(--line);border-radius:21px;padding:14px 15px}}
.clinic h3{{margin:0;font-size:1rem}}
.clinic p{{margin:4px 0 0;color:var(--muted);font-size:.9rem}}
.maplink{{display:inline-flex;align-items:center;gap:6px;margin-top:10px;color:#8a6a1f;text-decoration:none;font-weight:700;font-size:.88rem;border:1px solid rgba(174,135,53,.4);border-radius:999px;padding:5px 12px}}
.steps{{display:grid;gap:10px;counter-reset:s}}
.step{{display:flex;gap:11px;align-items:flex-start;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px}}
.step b{{flex:none;width:24px;height:24px;border-radius:999px;background:#e4f0e6;color:#214a40;display:grid;place-items:center;font-size:.85rem}}
.step span{{font-size:.92rem}}
.hours{{background:var(--card);border:1px solid var(--line);border-radius:21px;padding:6px 15px}}
.hours .row{{border-bottom:1px dashed var(--line);padding:9px 0}}
.hours .row:last-child{{border-bottom:0}}
footer{{border-top:1px solid var(--line);padding:16px;text-align:center;font-size:.8rem;color:var(--muted)}}
footer a{{text-decoration:none}}
</style>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<header><a class="brand" href="/">عيادتي حالًا</a><a class="dir" href="/doctors/">دليل الأطباء</a></header>
<main>
<p class="crumb"><a href="/">الرئيسية</a> › <a href="/doctors/">دليل الأطباء</a> › د. {esc(name)}</p>
<section class="card">
<div class="top"><span class="aya-avatar">{esc(initial)}</span><div class="t"><h1>د. {esc(name)}</h1><p>{esc(spec)}</p></div></div>
{f'<span class="price">الكشف {price} جنيه</span>' if price else ''}
<div class="facts">
{'<div class="row"><dt>العنوان</dt><dd>'+esc(addr)+'</dd></div>' if addr else ''}
{'<div class="row"><dt>المواعيد</dt><dd dir="ltr">'+esc(hours)+'</dd></div>' if hours else ''}
{'<div class="row"><dt>مدة الكشف</dt><dd>'+esc(slot)+' دقيقة</dd></div>' if slot else ''}
<div class="row"><dt>الحجز</dt><dd>من غير حساب</dd></div>
</div>
{capsule}
<a class="cta" href="/book.html?clinic={esc(clinic)}">احجز مع الطبيب</a>
<p class="note">تعرف دورك وموعدك من أي جهاز.</p>
</section>

<h2 class="sec">العيادة</h2>
<section class="clinic">
<h3>{esc(clinic_name)}</h3>
<p>{esc(addr)}</p>
{f'<a class="maplink" href="{esc(maps)}" target="_blank" rel="noopener">الموقع على الخريطة ←</a>' if maps else ''}
</section>

<h2 class="sec">كيف تحجز</h2>
<section class="steps">
<div class="step"><b>1</b><span>اختر الميعاد المناسب من مواعيد العيادة.</span></div>
<div class="step"><b>2</b><span>اكتب اسمك ورقم موبايلك، ويصلك رقم دورك في العيادة.</span></div>
<div class="step"><b>3</b><span>تابع دورك من أي جهاز بالرابط الخاص الذي يصلك، من غير حساب.</span></div>
</section>

<h2 class="sec">المواعيد</h2>
<section class="hours">
<div class="row"><dt>أيام العمل</dt><dd>يوميًا</dd></div>
<div class="row"><dt>من</dt><dd dir="ltr">{esc(d.get('openFrom','') or '—')}</dd></div>
<div class="row"><dt>إلى</dt><dd dir="ltr">{esc(d.get('openTo','') or '—')}</dd></div>
{f'<div class="row"><dt>مدة الكشف</dt><dd>'+esc(slot)+' دقيقة</dd></div>' if slot else ''}
</section>
</main>
<footer>عيادتي حالًا — <a href="/doctors/">دليل الأطباء</a> · <a href="/">الرئيسية</a></footer>
<script src="/assets/verified-badge.js?v=1" defer></script>
</body>
</html>"""

OVERRIDES={}
try:
    import json as _j
    OVERRIDES=_j.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'doctor-slugs.json'),encoding='utf-8'))
except Exception:
    OVERRIDES={}

docs=get('doctorDirectory')
# A test or hidden clinic is never given a public page: its rows are skipped here, and the
# directory skips the same flag, so the two surfaces cannot disagree.
docs=[d for d in docs if not (d.get('test') is True or d.get('hidden') is True)]
out={}
for d in docs:
    slug=OVERRIDES.get(d.get('doctorId','')) or slugify(d.get('doctorName') or d.get('clinicName') or '')
    base=slug; i=2
    while slug in out: slug=f"{base}-{i}"; i+=1
    out[slug]=d
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for slug,d in out.items():
    p=os.path.join(root,'d',slug)
    os.makedirs(p,exist_ok=True)
    open(os.path.join(p,'index.html'),'w',encoding='utf-8').write(page(d,slug))
    print(slug,'->',d.get('doctorName'))
# sitemap
urls=['/','/doctors/','/book.html']+([f'/d/{s}/' for s in out] if INDEX_DOCTORS else [])
today=datetime.date.today().isoformat()
sm=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u in urls:
    sm.append(f"<url><loc>{SITE}{u}</loc><lastmod>{today}</lastmod></url>")
sm.append('</urlset>')
open(os.path.join(root,'sitemap.xml'),'w',encoding='utf-8').write('\n'.join(sm))
print('sitemap urls',len(urls))
