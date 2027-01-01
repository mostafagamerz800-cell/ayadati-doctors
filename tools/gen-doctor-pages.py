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
def esc(s): return html.escape(str(s or ''),quote=True)
def page(d, slug):
    name=d.get('doctorName') or d.get('clinicName') or ''
    spec=SPEC.get(d.get('specialtyId',''), d.get('specialtyCustom','') or '')
    price=int(d.get('pricePiastres') or 0)//100
    addr=d.get('address','') or ''
    hours=f"{d.get('openFrom','')} – {d.get('openTo','')}" if d.get('openFrom') else ''
    clinic=d.get('clinicId','')
    url=f"{SITE}/d/{slug}/"
    ld={
      "@context":"https://schema.org","@type":"Physician",
      "name":"د. "+name,
      "url":url,
      "medicalSpecialty":spec,
      "address":{"@type":"PostalAddress","streetAddress":addr,"addressCountry":"EG"},
      "areaServed":"مصر",
      "priceRange":(f"{price} ج.م" if price else ""),
      "availableService":{"@type":"MedicalProcedure","name":"كشف"}
    }
    if d.get('mapsUrl'): ld["hasMap"]=d['mapsUrl']
    ld=json.dumps({k:v for k,v in ld.items() if v},ensure_ascii=False)
    title=f"د. {name} — {spec} في {addr.split('،')[0] if addr else 'مصر'} | عيادتي حالًا"
    desc=f"احجز مع د. {name}" + (f"، {spec}" if spec else "") + (f"، {addr}" if addr else "") + f". سعر الكشف {price} جنيه، والمواعيد {hours}. الحجز من غير حساب."
    return f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="profile">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:locale" content="ar_EG">
<link rel="preload" href="/assets/fonts/tajawal-400-arabic.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{{font-family:Tajawal;font-style:normal;font-display:swap;font-weight:400;src:url(/assets/fonts/tajawal-400-arabic.woff2) format("woff2")}}
@font-face{{font-family:Tajawal;font-style:normal;font-display:swap;font-weight:700;src:url(/assets/fonts/tajawal-700-arabic.woff2) format("woff2")}}
:root{{--ink:#173B36;--gold:#ae8735;--gold-l:#e5bc62;--paper:#fbfaf6;--line:#e6e2d6;--muted:#7C8C85}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--paper);color:var(--ink);font-family:Tajawal,Tahoma,Arial,sans-serif;line-height:1.7}}
header{{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid var(--line);background:#fff}}
header a{{color:var(--ink);text-decoration:none;font-weight:700}}
main{{max-width:640px;margin:0 auto;padding:18px 16px 40px}}
.crumb{{font-size:.82rem;color:var(--muted);margin:0 0 10px}}
.crumb a{{color:var(--muted)}}
h1{{font-size:1.5rem;margin:0 0 2px}}
.spec{{color:var(--muted);margin:0 0 14px}}
.card{{background:#fff;border:1px solid var(--line);border-radius:20px;padding:16px 16px 18px;box-shadow:0 8px 24px rgba(23,59,54,.06)}}
.row{{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px dashed var(--line);font-size:.95rem}}
.row:last-of-type{{border-bottom:0}}
.row dt{{color:var(--muted);margin:0}}
.row dd{{margin:0;font-weight:700}}
.price{{display:inline-block;background:#fdf3dc;color:#8a6a1f;border-radius:999px;padding:3px 12px;font-weight:700;font-size:.9rem;margin:10px 0 0}}
.cta{{display:block;text-align:center;background:var(--gold-l);color:#10221f;text-decoration:none;font-weight:700;border-radius:14px;padding:14px;margin-top:16px}}
.cta:hover{{background:#d9ae4e}}
.note{{font-size:.8rem;color:var(--muted);text-align:center;margin-top:10px}}
footer{{border-top:1px solid var(--line);padding:16px;text-align:center;font-size:.8rem;color:var(--muted)}}
footer a{{color:var(--muted)}}
</style>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<header><a href="/">عيادتي حالًا</a><a href="/doctors/" style="font-weight:400;font-size:.9rem">دليل الأطباء</a></header>
<main>
<p class="crumb"><a href="/">الرئيسية</a> › <a href="/doctors/">دليل الأطباء</a> › د. {esc(name)}</p>
<h1>د. {esc(name)}</h1>
<p class="spec">{esc(spec)}</p>
<div class="card">
<dl style="margin:0">
{'<div class="row"><dt>العنوان</dt><dd>'+esc(addr)+'</dd></div>' if addr else ''}
{'<div class="row"><dt>المواعيد</dt><dd dir="ltr">'+esc(hours)+'</dd></div>' if hours else ''}
{'<div class="row"><dt>مدة الكشف</dt><dd>'+esc(d.get("slotMinutes",""))+' دقيقة</dd></div>' if d.get('slotMinutes') else ''}
</dl>
{f'<span class="price">الكشف {price} جنيه</span>' if price else ''}
<a class="cta" href="/book.html?clinic={esc(clinic)}">احجز مع الطبيب</a>
<p class="note">الحجز من غير حساب. تعرف دورك وموعدك من أي جهاز.</p>
</div>
</main>
<footer>عيادتي حالًا — <a href="/doctors/">دليل الأطباء</a> · <a href="/">الرئيسية</a></footer>
</body>
</html>"""

OVERRIDES={}
try:
    import json as _j
    OVERRIDES=_j.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'doctor-slugs.json'),encoding='utf-8'))
except Exception:
    OVERRIDES={}
docs=get('doctorDirectory')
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
urls=['/','/doctors/','/book.html']+[f'/d/{s}/' for s in out]
today=datetime.date.today().isoformat()
sm=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u in urls:
    sm.append(f"<url><loc>{SITE}{u}</loc><lastmod>{today}</lastmod></url>")
sm.append('</urlset>')
open(os.path.join(root,'sitemap.xml'),'w',encoding='utf-8').write('\n'.join(sm))
print('sitemap urls',len(urls))
