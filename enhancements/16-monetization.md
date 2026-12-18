# 16 — خطة الربح المستقبلية من AdSense | عالم الألعاب المفتوح

> **النطاق:** مراجعة بنية `index.html` الحالية (الرأس 287–299، أقسام الواجهة `#games` 320–381، `#features` 383–397، `#how` 399–422، والتذييل 425–431، وشاشة اللعب `#gameUI` 434–480 والنوافذ المنبثقة 483–512) ثم إعداد خطة ربح مستقبلية كاملة: أماكن آمنة، حاويات جاهزة، `ads.txt`، سياسة خصوصية، شروط AdSense، وقائمة تحقق قبل التقديم.
> **لم يُعدَّل `index.html`.** كل ما هنا مقترحات جاهزة للدمج لاحقًا، وأرقام الأسطر حسب الملف اليوم.
> **لا يوجد أي إعلان فعلي الآن:** لا سكربت AdSense، ولا `<ins>`، ولا استدعاء لشبكة إعلانية — فقط حاويات فارغة معلَّمة (Placeholders) يمكن لصق كود AdSense داخلها لاحقًا.

| # | المكوّن | الحالة الآن | متى يُستخدم |
|---|---------|-------------|-------------|
| 1 | Leaderboard قبل التذييل | حاوية فارغة | بعد القبول |
| 2 | Sidebar في أقسام المحتوى (سطح المكتب) | حاوية فارغة | بعد القبول |
| 3 | إعلان بين البطاقات (In-feed) | حاوية فارغة | بعد القبول |
| 4 | `ads.txt` | ملف نموذجي | يُنشر بعد استلام معرّف الناشر |
| 5 | سياسة الخصوصية | صفحة HTML كاملة | **قبل** التقديم — إلزامية |
| 6 | شروط AdSense | مرجع تشغيلي | دائمًا |
| 7 | Checklist التقديم | قائمة | عند التقديم |

---

## 1) الخلاصة والقرار

- **الربح ليس هدف المرحلة الحالية:** الموقع يجب أن يكتمل كمحتوى وخدمة أولًا (نطاق خاص، صفحات قانونية، نصوص وصفية للعوالم) ثم يُقدَّم لـ AdSense.
- **الإعلانات حول اللعب لا داخله:** أي إعلان يظهر أثناء اللعب أو فوق النافذة المنبثقة أو يغطي لوحة التحكم = رفض/تحذير من AdSense + تجربة سيئة. كل الحاويات هنا تعيش داخل صفحة الهبوط (أو قبل التذييل) وتختفي تلقائيًا أثناء اللعب.
- **مساحات محجوزة بلا قفزة تصميم (CLS):** كل حاوية لها `min-height` محدد مسبقًا؛ عند التفعيل لاحقًا تُملأ دون تحريك المحتوى.
- **محتوى أصلي:** محرك اللعبة مكتوب من الصفر بـ Three.js، والنصوص من كتابة الموقع، والعوالم الأربعة من إنتاجنا — وهذا أقوى بند لصالح القبول.
- **الحد الأقصى المعقول الآن:** 3 حاويات فقط (Leaderboard + Sidebar + In-feed). لا نملأ الشاشة، لأن «الإعلانات يجب ألا تفوق المحتوى» قاعدة أساسية.

---

## 2) المبدأ الحاكم: اللعب أولًا

1. **صفر إعلانات في `#gameUI` وما فوقها:** شاشة اللعب 434–480 والنوافذ 483–512 تبقى نظيفة تمامًا.
2. **صفر إعلانات في الـ Hero:** أول شاشة (303–318) تبقى تعريفًا خالصًا باللعبة؛ لا شريط إعلاني فوقها أو تحتها مباشرة.
3. **الإعلان جزء من تدفق الصفحة:** لا Popup، لا Interstitial، لا إعلان عائم فوق الكانفس `#bg3d`، ولا Anchor Ad.
4. **الوسم واضح:** كل حاوية تحمل كلمة «إعلان» — لا تمويه بأزرار اللعب.
5. **مسافة أمان:** لا حاوية إعلانية ملاصقة لزر «العب» أو أي عنصر تفاعلي (منع النقرات العَرَضية)؛ أقل مسافة عملية: 150px أفقيًا/عموديًا قدر الإمكان.
6. **الاحترام للخصوصية:** لا تحميل أي شبكة إعلانية قبل موافقة المستخدم حيث تلزم (EEA/UK/CH) عبر CMP معتمد من Google.

---

## 3) خريطة الأماكن الإعلانية الآمنة

### 3.1 الأماكن المعتمدة (وحدها)

| المعرف | المكان الدقيق | الصيغة المقترحة | المقاسات | الظهور |
|--------|---------------|-----------------|----------|--------|
| `leaderboard` | **قبل التذييل** بعد إغلاق `</main>` (سطر 423) وقبل `<footer>` (425) | Display / Responsive | 970×90 سطح المكتب، 320×100 موبايل | دائم في الهبوط، مخفي أثناء اللعب |
| `sidebar-features` | **جانب قسم المميزات** `#features` (383–397) عند تحويله لعمودين على الشاشات ≥1080px | Display عمودي | 300×600 أو 300×250 متكيّف | سطح المكتب فقط |
| `sidebar-how` | **جانب قسم طريقة اللعب** `#how` (399–422) — اختياري, يمكن إبقاء واحد فقط من الـ Sidebar في كل صفحة | Display عمودي | 300×600 | سطح المكتب فقط |
| `infeed` | **بين البطاقات** داخل `.gamesGrid` (326–380) بعد البطاقة الثانية (بعد سطر 352) ويمتد على كامل عرض الشبكة | In-feed / Fluid | عرض كامل، ارتفاع ~120–160px | في الهبوط فقط |

> **قاعدة اختيار:** ابدأ بـ `leaderboard` + `infeed` فقط. أضف الـ Sidebar بعد أسبوعين من القياس إن لم تتأثر جلسات اللعب.

### 3.2 الأماكن الممنوعة (وأين في الكود)

| المكان | مرجع الكود | السبب |
|--------|------------|--------|
| داخل `#gameUI` أو فوق الكانفس أثناء اللعب | 434–480 | تغطية اللعب = مخالفة صريحة وتجربة كارثية |
| داخل `#loading` / `#pauseMenu` / `#winMenu` | 483–512 | شاشات وظيفية ضيقة المحتوى؛ النقر العَرَضي مرجّح |
| ملاصق لأزرار «العب» في البطاقات | 337، 350، 363، 376 | خطر نقر مستخدم يريد اللعب = نقرات غير صالحة |
| فوق أول شاشة (Hero) | 303–318 | يفقد الزائر الثقة قبل أن يرى اللعبة |
| إعلان يغطي شريط الـ Header الثابت | 287–299 | يحجب التنقل |
| داخل `.modal` أيًا كان | 182–192 | لا محتوى محيطي كافٍ |
| Anchor / Vignette / Interstitial | — | ممنوعة عمليًا على صفحات ألعاب، وتضر الجلسة |

### 3.3 حدّ التكرار

- 3 حاويات كحد أقصى في الصفحة الواحدة، وبينها محتوى حقيقي على الأقل بشاشة كاملة.
- لا حاويتان متجاورتان بلا فاصل محتوى.
- على الموبايل: `leaderboard` فقط + `infeed` اختياري (أخف من الـ Sidebar المخفي أصلًا).

---

## 4) الحاويات الجاهزة الآن (HTML/CSS)

> أضف الـ CSS إلى نهاية `<style>` (قبل 279)، والـ HTML في المواضع المذكورة. كل الحاويات فارغة عمدًا ولا تحمّل أي شيء.

### 4.1 CSS — يُلحق بنهاية `<style>`

```css
/* ===== Ad containers (agent 16) — فارغة الآن، تُملأ لاحقًا ===== */
.adSlot{
  position:relative;width:100%;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  background:linear-gradient(145deg,rgba(255,255,255,.045),rgba(255,255,255,.012));
  border:1px dashed rgba(174,185,212,.32);border-radius:16px;
  color:var(--muted);font-weight:700;font-size:.8rem;text-align:center;
  padding:18px 14px;overflow:hidden;contain:layout style paint;
}
.adSlot .adTag{
  background:rgba(255,255,255,.07);border:1px solid var(--line);
  border-radius:999px;padding:2px 12px;
  font-size:.66rem;font-weight:900;letter-spacing:.04em;color:#d7e1f8;
}
.adSlot .adHint{font-size:.72rem;opacity:.65;line-height:1.7}
/* Leaderboard قبل التذييل */
.adWrap{max-width:1240px;margin:22px auto 0;padding:0 20px}
.adLeaderboard{min-height:120px}
/* In-feed بين بطاقات الألعاب */
.adInfeed{grid-column:1/-1;min-height:140px}
/* Sidebar داخل أقسام المحتوى */
.sectionSplit{display:grid;grid-template-columns:minmax(0,1fr) 316px;gap:26px;align-items:start}
.sectionSplit>div:first-child{min-width:0}
.adSidebar{min-height:600px;position:sticky;top:96px}
/* لا إعلانات أثناء اللعب أبدًا */
body.playing .adSlot,body.playing .adWrap{display:none!important}
/* موبايل: تبسيط */
@media(max-width:1079px){
  .sectionSplit{grid-template-columns:1fr}
  .adSidebar{display:none} /* يبقى الـ Leaderboard والـ In-feed فقط */
}
@media(max-width:640px){
  .adLeaderboard{min-height:100px}
  .adInfeed{min-height:120px}
  .adSlot{padding:14px 10px}
}
```

> ملاحظة: `.adSidebar{position:sticky}` لا تفعّل إلا إذا كان القسم أطول من الإعلان؛ وإذا أزعجت القراءة على شاشات متوسطة أزل `sticky`.

### 4.2 HTML — Leaderboard قبل التذييل

يُدرج بين `</main>` (سطر 423) و`<footer>` (425):

```html
<!-- Leaderboard ad — حاوية فارغة الآن (تُفعَّل بعد قبول AdSense) -->
<div class="adWrap">
  <div class="adSlot adLeaderboard" data-ad-slot="leaderboard" role="complementary" aria-label="مساحة إعلانية">
    <span class="adTag">إعلان</span>
    <span class="adHint">هذه المساحة مخصّصة لإعلان لاحقًا — لن تظهر أثناء اللعب</span>
  </div>
</div>
```

### 4.3 HTML — إعلان بين البطاقات (In-feed)

يُدرج داخل `.gamesGrid` بعد البطاقة الثانية (بعد سطر 352 مباشرة، قبل البطاقة الثالثة في 354):

```html
<!-- In-feed ad — بين البطاقات، يمتد على كامل الصف -->
<div class="adSlot adInfeed" data-ad-slot="infeed" role="complementary" aria-label="مساحة إعلانية">
  <span class="adTag">إعلان</span>
  <span class="adHint">مساحة إعلانية بين الألعاب — جاهزة للتفعيل لاحقًا</span>
</div>
```

### 4.4 HTML — Sidebar في أقسام المحتوى

عند التحويل لاحقًا، يُلَفّ محتوى القسم في `.sectionSplit` (مثلًا `#features`):

```html
<section class="section wrap" id="features">
  <div class="secHead" data-ghost="المميزات">…</div>
  <div class="sectionSplit">
    <div>
      <div class="featGrid">…المميزات الحالية كما هي…</div>
    </div>
    <aside class="adSlot adSidebar" data-ad-slot="sidebar-features" aria-label="مساحة إعلانية جانبية">
      <span class="adTag">إعلان</span>
      <span class="adHint">مساحة إعلانية جانبية — سطح المكتب فقط</span>
    </aside>
  </div>
</section>
```

> لا تُعِد بناء القسم كله الآن؛ التغيير المقترح بسيط: تغليف `featGrid` بغلاف + `aside`، مع إبقاء `secHead` خارج الشبكة.

### 4.5 ماذا يحدث عند اللعب

- كل ما داخل `#landing` يختفي تلقائيًا بفضل `body.playing #landing{display:none!important}` (سطر 26) — أي الـ In-feed والـ Sidebars.
- الـ Leaderboard خارج `main` قبل التذييل، لذلك أضفنا `body.playing .adWrap{display:none!important}` في CSS أعلاه كي لا يبقى وحده فوق الكانفس أثناء اللعب.
- **لا حاجة لأي JavaScript** لإخفاء الإعلانات أثناء اللعب.

### 4.6 كود التفعيل لاحقًا (لا يُضاف الآن)

> يُضاف فقط بعد قبول الموقع واستلام `ca-pub-…`. السكربت مرة واحدة في `<head>`، وكل حاوية تتحول إلى `<ins>`.

```html
<!-- (لاحقًا فقط) سكربت AdSense في <head> -->
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>
```

```html
<!-- (لاحقًا فقط) نموذج الحاوية المفعّلة -->
<ins class="adsbygoogle"
     style="display:block"
     data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
     data-ad-slot="0000000000"
     data-ad-format="auto"
     data-full-width-responsive="true"></ins>
<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
```

قواعد التفعيل عندها:
- احذف نص الـ Placeholder داخل الحاوية، وأبقِ `min-height` حتى أول تعبئة (منع CLS).
- `data-ad-slot` يأتي من لوحة AdSense لكل وحدة.
- لا تعدّل كود الإعلان بعد لصقه إلا بما تسمح به Google.
- اختبر على نطاق فرعي/مخفيات أولًا، ولا تنقر إعلاناتك إطلاقًا.

---

## 5) `ads.txt` النموذجي

يُنشر على جذر النطاق: `https://example.com/ads.txt` (نص عادي، بدون HTML). بعد القبول استبدل المعرّف بمعرّف الناشر الحقيقي:

```text
# ads.txt — عالم الألعاب المفتوح
# استبدل pub-0000000000000000 بمعرّف ناشر AdSense الحقيقي بعد القبول.
# يجب أن يُقدَّم الملف من جذر النطاق كمحتوى نصي (text/plain).
google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0
```

- `f08c47fec0942fa0` هو معرّف المصدّر (Certification Authority ID) الخاص بـ Google ولا يتغير.
- إن استخدمت لاحقًا وسيطًا/شبكة أخرى تضيف سطرًا مستقلًا لكل بائع.
- تحقّق من صحته عبر لوحة AdSense (قسم Sites → ads.txt) أو أداة الفحص الرسمية.

---

## 6) سياسة الخصوصية — صفحة كاملة جاهزة للنشر

> **إلزامية قبل التقديم.** احفظها كـ `privacy.html` بجانب `index.html`، واربطها من التذييل (سطر 425–431) ومن صفحة الشروط.
> استبدل `[البريد الإلكتروني للتواصل]` و`[اسم المالك/الجهة]` قبل النشر. امسح التعليقات التي تبدأ بـ `<!-- TODO`.

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>سياسة الخصوصية | عالم الألعاب المفتوح</title>
<meta name="description" content="سياسة خصوصية عالم الألعاب المفتوح: ما نجمعه (لا شيء تقريبًا)، التخزين المحلي، ملفات تعريف الارتباط والإعلانات، وحقوقك.">
<meta name="robots" content="index,follow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;600;700;800;900&display=swap" rel="stylesheet">
<style>
:root{
  --gold:#f5b942;--gold2:#ffdf8a;--cyan:#22d3ee;--ink:#070b16;
  --panel:rgba(10,16,30,.82);--line:rgba(255,255,255,.14);
  --txt:#f5f7ff;--muted:#aeb9d4;--radius:20px;
}
*{margin:0;padding:0;box-sizing:border-box}
body{
  font-family:'Cairo','Segoe UI',Tahoma,Arial,sans-serif;
  background:
    radial-gradient(ellipse 70% 40% at 50% 0%, rgba(34,211,238,.10), transparent 60%),
    radial-gradient(ellipse 60% 45% at 85% 15%, rgba(245,185,66,.10), transparent 65%),
    #05070f;
  color:var(--txt);line-height:1.9;min-height:100vh;
}
a{color:var(--cyan)}
header{position:relative;border-bottom:1px solid var(--line);background:rgba(6,10,20,.6);backdrop-filter:blur(14px)}
.headerIn{max-width:1000px;margin:auto;display:flex;align-items:center;gap:12px;padding:14px 20px;flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--txt)}
.logoMark{width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,var(--gold),#ff7a3c);display:grid;place-items:center;flex:none}
.logoMark svg{width:23px;height:23px}
.logoTxt b{display:block;font-size:1.05rem;font-weight:900;line-height:1.1;background:linear-gradient(90deg,var(--gold2),#fff,var(--cyan));-webkit-background-clip:text;background-clip:text;color:transparent}
.logoTxt span{display:block;font-size:.58rem;letter-spacing:.3em;color:var(--muted);font-weight:700}
.backLink{margin-inline-start:auto;text-decoration:none;color:var(--muted);font-weight:800;font-size:.9rem;border:1px solid var(--line);border-radius:999px;padding:8px 16px;transition:.25s}
.backLink:hover{color:#fff;background:rgba(255,255,255,.08)}
main{max-width:900px;margin:auto;padding:48px 20px 70px}
h1{font-size:clamp(1.7rem,4.5vw,2.5rem);font-weight:900;margin-bottom:8px}
.updated{color:var(--muted);font-weight:700;font-size:.88rem;margin-bottom:30px}
h2{font-size:1.2rem;font-weight:900;margin:32px 0 10px;padding-inline-start:12px;border-inline-start:4px solid var(--gold)}
p,li{color:#dbe4f7;font-weight:600;font-size:.98rem}
p{margin-bottom:10px}
ul{padding-inline-start:22px;margin:8px 0 12px}
li{margin-bottom:6px}
.note{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin:14px 0;font-size:.92rem;color:var(--muted)}
table{width:100%;border-collapse:collapse;margin:12px 0 18px;font-size:.9rem}
th,td{border:1px solid var(--line);padding:9px 12px;text-align:start;vertical-align:top}
th{background:rgba(255,255,255,.06);font-weight:900;color:#fff}
td{color:#dbe4f7;font-weight:600}
footer{border-top:1px solid var(--line);background:rgba(5,8,16,.88)}
.footIn{max-width:1000px;margin:auto;padding:26px 20px;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;color:var(--muted);font-weight:700;font-size:.85rem}
.footIn b{color:#fff}
.footLinks{display:flex;gap:14px;flex-wrap:wrap}
.footLinks a{color:var(--muted);text-decoration:none}
.footLinks a:hover{color:#fff}
</style>
</head>
<body>

<header>
  <div class="headerIn">
    <a class="logo" href="index.html">
      <span class="logoMark"><svg viewBox="0 0 24 24" fill="none" stroke="#241300" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/></svg></span>
      <span class="logoTxt"><b>عالم الألعاب المفتوح</b><span>OPEN WORLD GAMES</span></span>
    </a>
    <a class="backLink" href="index.html">← العودة للعبة</a>
  </div>
</header>

<main>
  <h1>سياسة الخصوصية</h1>
  <p class="updated">آخر تحديث: 18 ديسمبر 2026 <!-- TODO: حدّث التاريخ عند أي تعديل --></p>

  <p>نلتزم في «عالم الألعاب المفتوح» بحماية خصوصيتك. توضح هذه السياسة ما نجمعه (ونحن لا نجمع شيئًا تقريبًا)، وكيف تُستخدم ملفات تعريف الارتباط، وحقوقك. باستخدامك الموقع فإنك توافق على الممارسات الموضحة هنا.</p>

  <h2>1) من نحن</h2>
  <p>«عالم الألعاب المفتوح» (Open World Games) موقع ألعاب ويب مجانية يعمل مباشرة في المتصفح بدون تسجيل وبدون تحميل. مالك الموقع وجهة الاتصال: [اسم المالك/الجهة]، والبريد: [البريد الإلكتروني للتواصل].</p>

  <h2>2) المعلومات التي نجمعها</h2>
  <p><b>لا نطلب منك أي بيانات شخصية للعب:</b> لا حسابات، لا أسماء، لا بريد إلكتروني، ولا زر «تسجيل الدخول».</p>
  <ul>
    <li><b>التخزين المحلي (Local Storage):</b> نحفظ أفضل نتائجك وأفضل جوهرة في مفاتيح مثل <code>owg_best_city</code> داخل متصفحك فقط. تبقى هذه البيانات على جهازك، ولا تُرسل إلى خوادمنا، ويمكنك حذفها من إعدادات المتصفح.</li>
    <li><b>سجلات الخادم:</b> مزوّد الاستضافة قد يسجل تلقائيًا بيانات تقنية قياسية (عنوان IP، نوع المتصفح، الجهاز، وقت الزيارة) لأغراض الأمان والاستقرار وتشخيص الأعطال، وفق مدد الاحتفاظ الخاصة به.</li>
    <li><b>الإعلانات (عند تفعيلها):</b> يعتمد الموقع لاحقًا على Google AdSense لعرض الإعلانات؛ وشركة Google وشركاؤها قد يجمعون بيانات عبر ملفات تعريف الارتباط كما هو موضح أدناه.</li>
  </ul>

  <h2>3) ملفات تعريف الارتباط (Cookies) والإعلانات</h2>
  <p>الموقع نفسه لا يضع ملفات تعريف ارتباط للعب. عند تفعيل الإعلانات، قد تستخدم Google وشركاؤها المعلنون ملفات تعريف الارتباط لعرض إعلانات مناسبة لك بناءً على زيارتك لهذا الموقع أو مواقع أخرى.</p>
  <ul>
    <li>تستخدم Google ملفات تعريف الارتباط لإعلاناتها، ومنها ملف DoubleClick DART Cookie.</li>
    <li>تمكّن هذه الملفات Google وشركاءها من عرض إعلانات لك بناءً على زيارتك لهذا الموقع و/أو مواقع أخرى على الإنترنت.</li>
    <li>يمكنك إلغاء الاشتراك في الإعلانات المخصصة من <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">إعدادات إعلانات Google</a>.</li>
    <li>يمكنك إلغاء استخدام ملفات تعريف الارتباط للتخصيص لدى بعض الموردين الآخرين عبر <a href="https://www.aboutads.info" target="_blank" rel="noopener noreferrer">www.aboutads.info</a>.</li>
    <li>لمزيد من التفاصيل راجع <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">سياسة Google للإعلانات</a> و<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">سياسة خصوصية Google</a>.</li>
  </ul>
  <div class="note">إذا كنت في الاتحاد الأوروبي أو المملكة المتحدة أو سويسرا، سيُطلب منك اختيار تفضيلاتك عبر شاشة موافقة (CMP) قبل تحميل أي إعلان، ويمكنك تغييرها أو سحبها في أي وقت.</div>

  <h2>4) خدمات خارجية نستخدمها</h2>
  <table>
    <thead><tr><th>الخدمة</th><th>الغرض</th><th>البيانات المحتملة</th></tr></thead>
    <tbody>
      <tr><td>Google Fonts (خط Cairo)</td><td>عرض الخطوط</td><td>عنوان IP ونوع المتصفح عند طلب الخط</td></tr>
      <tr><td>jsDelivr CDN (مكتبة Three.js)</td><td>تحميل محرك العرض ثلاثي الأبعاد</td><td>عنوان IP وبيانات الطلب القياسية</td></tr>
      <tr><td>Google AdSense (لاحقًا)</td><td>عرض الإعلانات</td><td>ملفات تعريف الارتباط، معرّفات الجهاز، بيانات الاستخدام</td></tr>
      <tr><td>مزوّد الاستضافة</td><td>تقديم الموقع</td><td>سجلات الوصول القياسية</td></tr>
    </tbody>
  </table>

  <h2>5) حقوقك (GDPR / CCPA وما شابهها)</h2>
  <p>حسب مكان إقامتك قد يكون لك الحق في: الوصول إلى بياناتك وتصحيحها أو حذفها، تقييد المعالجة أو الاعتراض عليها، نقلها، سحب الموافقة في أي وقت، وتقديم شكوى لدى السلطة الإدارية المختصة. للتواصل: [البريد الإلكتروني للتواصل].</p>
  <p>بالنسبة لبيانات التخزين المحلي، تحكّمك المباشر عبر إعدادات المتصفح (مسح بيانات الموقع) هو أسرع الطرق وأكملها.</p>

  <h2>6) الأطفال</h2>
  <p>الموقع مناسب لجمهور عام ولا يستهدف الأطفال دون 13 عامًا عن قصد، ولا نجمع بياناتهم عن قصد. إذا كنت في سن أقل من السن القانوني في بلدك فاستخدم الموقع بإشراف والديك. لأي طلب حذف بيانات مرتبطة بطفل راسلنا على [البريد الإلكتروني للتواصل].</p>

  <h2>7) أمان البيانات والاحتفاظ</h2>
  <p>نتيجة اللعبة محفوظة على جهازك فقط، ونحن لا نملك قاعدة بيانات مستخدمين. البيانات التقنية لدى مزودي الخدمة تُحفظ وفق مددهم وسياساتهم الخاصة.</p>

  <h2>8) روابط خارجية</h2>
  <p>قد تحتوي الصفحة روابط لمواقع أخرى (مثل سياسات Google). لسنا مسؤولين عن محتوى تلك المواقع أو ممارساتها، وننصح بمراجعة سياساتها.</p>

  <h2>9) تغييرات على السياسة</h2>
  <p>قد نحدّث هذه السياسة من وقت لآخر وسنغيّر تاريخ «آخر تحديث» أعلاه. استمرارك في استخدام الموقع بعد التغييرات يعني موافقتك على النسخة المحدّثة.</p>

  <h2>10) التواصل</h2>
  <p>لأي سؤال حول الخصوصية: [البريد الإلكتروني للتواصل] <!-- TODO: ضع بريدًا حقيقيًا يعمل --></p>
</main>

<footer>
  <div class="footIn">
    <span><b>عالم الألعاب المفتوح</b> — Open World Games</span>
    <span class="footLinks">
      <a href="index.html">الرئيسية</a>
      <a href="terms.html">شروط الاستخدام</a>
      <a href="privacy.html">سياسة الخصوصية</a>
    </span>
    <span>© 2026 عالم الألعاب المفتوح</span>
  </div>
</footer>

</body>
</html>
```

---

## 7) شروط AdSense المهمة (مرجع تشغيلي دائم)

### 7.1 يُمنع منعًا صريحًا

| المخالفة | مثال يجب تجنّبه | البديل الصحيح |
|-----------|------------------|----------------|
| **تحفيز على النقر** | «اضغط على الإعلان لتحصل على جواهر / نيترو مجاني» | دع الإعلان يظهر سياقيًا، بلا وعود |
| **إعلانات داخل نافذة اللعب** | `<ins>` داخل `#gameUI` أو فوق الكانفس | إعلانات الهبوط فقط |
| **تمويه الإعلان** | زر بلون «العب» فوق الإعلان | وسم «إعلان» واضح + مسافة |
| **نقر قسري للنقر** | طبقة شفافة فوق الإعلان تجُرّ النقر | لا طبقات فوق `<ins>` |
| **تحديث تلقائي للإعلان** | إعادة تحميل الوحدة كل ثانية | الإعلانات المدمجة بإعادة تحميل الصفحة الطبيعية |
| **إعلانات على صفحة بلا محتوى** | صفحة فارغة أو صفحة خطأ | محتوى حقيقي حول كل وحدة |
| **إعلانات Popup / Anchor** | تغطية الشاشة عند فتح اللعبة | تفضيل Display/In-feed فقط |
| **النقر على إعلاناتك** | أنت أو أصدقاؤك تنقرون للتجربة | استخدام أدوات Google الرسمية للمعاينة |
| **حركة وهمية** | بوتات أو شراء زيارات | نمو عضوي حقيقي |

### 7.2 شروط المحتوى والحساب

- **محتوى أصلي وقيّم:** المحرك والنصوص والعوالم من إنتاجنا؛ لا أصول مسروقة أو مقلّدة، ولا صفحات منسوخة.
- **سياسات المحتوى:** لا محتوى للبالغين، عنف مفرط، قرصنة، أو احتيال. ألعاب سباق/استكشاف عائلية آمنة.
- **الموقع مملوك ومُدار:** نطاق خاص (أفضل من نطاق فرعي مجاني)، وHTTPS، وسياسة خصوصية منشورة ومرتبطة.
- **حساب واحد حقيقي:** بيانات دفع وعنوان صحيح، والسن 18+، وبلدي/عنواني صحيح لأن الإعلانات العربية تتأثر بالموقع الجغرافي.
- **الموقع الواحد في مراجعة واحدة:** أضف نطاقك في AdSense وتحقّق منه (كود أو ads.txt).
- **مراقبة Policy Center:** أي تحذير يُعالج فورًا قبل التمادي.
- **الشفافية مع المستخدمين:** هذه الصفحة (سياسة الخصوصية) + شروط الاستخدام + صفحة «عن الموقع» + «تواصل».
- **EEA/UK/CH:** شاشة موافقة معتمدة من Google قبل أي إعلان مخصص.

---

## 8) خطة التفعيل على مراحل

| المرحلة | المدة المقترحة | المهام | معيار الانتقال |
|---------|----------------|--------|-----------------|
| **0 — الآن** | أسبوع | حاويات فارغة فقط + هذه السياسة + شروط استخدام + About/Contact | لا سكربت إعلاني إطلاقًا |
| **1 — جاهزية المحتوى** | 1–2 أسابيع | نطاق خاص + HTTPS + نصوص وصفية لكل عالم + صفحة عن وتواصل + فحص الروابط + موبايل | Checklist §9 كامل |
| **2 — التقديم** | — | حساب AdSense → إضافة الموقع → التحقق → إرسال للمراجعة | قبول |
| **3 — التفعيل الحذر** | أول شهر | Leaderboard فقط → ثم In-feed → ثم Sidebar اختياري | لا تراجع في جلسات اللعب وCore Web Vitals |
| **4 — التحسين** | مستمر | مقارنة الصيغ، مراقبة RPM وViewability وCTR دون تضحية بالتجربة | أقصى ربح مع أقصى لعب |

**مؤشرات القياس:** RPM، الإيراد اليومي، Active View (نسبة الظهور)، CTR، مدة الجلسة، وجلسات اللعب/زيارة. **حرّاس الجودة:** LCP < 2.5s، CLS < 0.1، INP < 200ms، ولا انخفاض في عدد جلسات اللعب.

> لا تعتمد على أرقام أرباح مقدّمة: الدخل يعتمد على حركة المرور والبلد والقطاع وموسم الإعلانات.

---

## 9) Checklist قبل التقديم

### المحتوى والتجربة
- [ ] العوالم الأربعة تعمل بلا أخطاء (فحص كل زر «العب») على الكمبيوتر والموبايل.
- [ ] نص وافٍ حول كل لعبة (وصف مميزات وتحكم ومهام) — لا تعتمد على الكانفس وحده.
- [ ] صفحات: «عن الموقع»، «تواصل»، «شروط الاستخدام»، «سياسة الخصوصية».
- [ ] شروط الاستخدام منشورة ومرتبطة من التذييل.
- [ ] سياسة الخصوصية منشورة ومرتبطة من التذييل والرأس.
- [ ] بريد تواصل حقيقي يعمل.
- [ ] لا صفحات «قيد الإنشاء» ولا روابط مكسورة.

### التقنية
- [ ] نطاق خاص مع HTTPS وشهادة سارية.
- [ ] `robots.txt` + `sitemap.xml`.
- [ ] سرعة جيدة وCore Web Vitals مقبولة.
- [ ] تصميم متجاوب (الموقع RTL أصلاً).
- [ ] لا أخطاء في console عند فتح الصفحة واللعب.
- [ ] لا إعلانات مفعّلة قبل الموافقة.
- [ ] الحاويات الفارغة لا تُحدث قفزة تصميم.

### الحساب والامتثال
- [ ] حساب AdSense واحد، عمرك 18+، وبياناتك صحيحة.
- [ ] الموقع مُضاف ومُتحقق منه في AdSense.
- [ ] الموقع يمثّل ملكيتك للمحتوى (لا محتوى منسوخ).
- [ ] لا تحفيز على النقر ولا إعلانات داخل اللعب.
- [ ] صفحة الخصوصية تذكر Google وCookies والإلغاء من adssettings.
- [ ] خطة CMP للاتحاد الأوروبي/المملكة المتحدة إن كان لديك زوار من هناك.
- [ ] بعد القبول: `ads.txt` منشور في الجذر، ويُراقَب أسبوعيًا.

### بعد القبول
- [ ] لصق سكربت AdSense مرة واحدة في `<head>`.
- [ ] تفعيل Leaderboard أولًا ومراقبته أسبوعًا.
- [ ] ثم In-feed، ثم Sidebar (اختياري).
- [ ] عدم النقر على إعلاناتك أبدًا (ولا من أصدقائك أو جهازك المشترك).
- [ ] مراجعة Policy Center وPerformance أسبوعيًا.

---

## 10) الملفات التي ستُنشأ لاحقًا

| الملف | الغرض | الحالة |
|-------|-------|--------|
| `privacy.html` | سياسة الخصوصية (الموجودة في §6) | جاهزة — تحتاج بريدًا حقيقيًا |
| `terms.html` | شروط الاستخدام | لاحقًا قبل التقديم |
| `about.html` | عن الموقع والمطوّر | لاحقًا قبل التقديم |
| `contact.html` | نموذج/بريد تواصل | لاحقًا قبل التقديم |
| `ads.txt` | إعلان الناشرين المعتمدين | بعد استلام pub-ID |
| `robots.txt` + `sitemap.xml` | الفهرسة | عند نشر النطاق |

---

### ملاحظة ختامية للوكيل التالي

هذه الوثيقة **إعدادية فقط**: لا تُضاف حاويات إعلانية إلى `index.html` إلا بطلب صريح، ولا يُضاف سكربت AdSense نهائيًا قبل قبول الموقع. عند التنفيذ، ابدأ بـ CSS §4.1 ثم Leaderboard §4.2 (أبسط وأقل المواضع خطورة)، واختبر على الموبايل أن `body.playing` يخفي كل شيء أثناء اللعب.
