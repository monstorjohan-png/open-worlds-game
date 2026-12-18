# 01 — تحسينات الصفحة الرئيسية (Landing) | عالم الألعاب المفتوح

> **النطاق:** الصفحة الرئيسية فقط — الـ Hero (أسطر 212–227)، بطاقات العوالم (235–289)، الهيدر (197–208)، وقسم CSS الخاص بالـ Landing (أسطر 43–111) في `index.html`.
> **طريقة الدمج:** كل مقتطفات CSS أدناه **طبقة تجاوزية (Override)** تُلصق في نهاية كتلة `<style>` الحالية (قبل `</style>` مباشرة، ~السطر 189)، فتعمل فوق القواعد الموجودة دون حذف أي سطر. مقتطفات HTML/JS مُعلَّمة صراحةً أين تذهب. لا تُغيّر أسماء الكلاسات الحالية (`.card`, `.playBtn[data-play]`…) حتى لا ينكسر منطق اللعبة.
> **مرتبة من الأكثر تأثيرًا بصريًا إلى الأقل.**

| # | التحسين | الجهد | الملفات المعدّلة |
|---|---------|-------|------------------|
| 1 | سكريم سينمائي + توهّج Aurora خلف الـ Hero | CSS فقط | CSS |
| 2 | عنوان Hero بتدرّج متحرك لامع وحجم أجرأ | CSS فقط | CSS (+ خط 600 اختياري) |
| 3 | بطاقات: إطار متدرّج لكل عالم + زوم غلاف + لمعة + تلاشٍ سفلي | CSS فقط | CSS |
| 4 | ميلان ثلاثي الأبعاد (3D Tilt) + Spotlight يتبع المؤشر | CSS + JS | CSS + سكربت مجمّع (ذيل الملف) |
| 5 | ظهور تدريجي عند التمرير (Staggered Reveal) | CSS + JS | CSS + سكربت مجمّع |
| 6 | أزرار Premium: لمعة مسحية + تدرّج حيّ + Focus مرئي | CSS فقط | CSS |
| 7 | زجاجيات أنقى (Blur + Saturate + حدّ داخلي لامع) | CSS فقط | CSS |
| 8 | عدّادات إحصاءات متحركة في الـ Hero | CSS + JS + HTML خفيف | الثلاثة |
| 9 | عناوين أقسام بكلمة شبحية ضخمة وخطوط تدرّجية | CSS + HTML | CSS + 3 أسطر HTML |
| 10 | الهيدر الذكي + شريط تقدّم التمرير + إطار CTA دوّار | CSS + JS + HTML خفيف | الثلاثة |

---

## 1) سكريم سينمائي + توهّج Aurora خلف الـ Hero — أعلى تأثير فوري

**المشكلة الحالية:** الخلفية ثلاثية الأبعاد مشرقة وقت النهار (سماء `#79bfe8` في `#bg3d`)، بينما طبقة `.bgShade` الحالية (سطر 24) شاحبة في الوسط، فيبدو النص الأبيض أحيانًا منخفض التباين فوق المباني الفاتحة، ولا يوجد أي «هالة» بصرية تركّز العين على العنوان.

**الحل:** تدرّج أعمق متعدد الطبقات + توهّجان ملوّنان (ذهبي/سماوي) ضبابيان يتحركان ببطء خلف الـ Hero (خلف النص بـ `z-index:-1` مع `isolation`).

```css
/* [1] Hero ambience — الصق في نهاية <style> */
.hero{position:relative;isolation:isolate;overflow:clip;
  box-shadow:inset 0 -130px 120px -70px rgba(5,7,15,.95)}
.hero::before{content:'';position:absolute;inset:-12% -20% auto;height:75%;z-index:-1;
  pointer-events:none;filter:blur(12px);
  background:
    radial-gradient(ellipse 55% 65% at 28% 42%, rgba(245,185,66,.26), transparent 60%),
    radial-gradient(ellipse 55% 65% at 74% 38%, rgba(34,211,238,.22), transparent 60%),
    radial-gradient(ellipse 80% 55% at 50% 10%, rgba(244,114,182,.10), transparent 65%);
  animation:heroGlow 9s ease-in-out infinite alternate}
@keyframes heroGlow{from{opacity:.55;transform:scale(1) translateY(0)}
  to{opacity:1;transform:scale(1.07) translateY(14px)}}
.bgShade{background:
  radial-gradient(ellipse 85% 52% at 50% 0%, transparent 42%, rgba(3,6,14,.38) 100%),
  linear-gradient(180deg, rgba(3,6,14,.64) 0%, rgba(3,6,14,.16) 30%,
    rgba(3,6,14,.42) 56%, rgba(5,7,15,.9) 82%, #05070f 100%)}
```

**لماذا يعمل:** التوهّج يوجّه العين لمركز الـ Hero، والسكريم الأعمق عند الحواف يرفع تباين كل النصوص فوق أي مشهد 3D مهما تغيّرت إضاءته (نهار/ليل). `overflow:clip` يمنع أي تمرير أفقي بسبب التوهّج الممتد.

---

## 2) عنوان Hero بتدرّج متحرك لامع وحجم أجرأ

**المشكلة الحالية:** التدرّج في `.hero h1 .grad` (سطر 51) ثابت، والعنوان بحجم `clamp(2.6rem,8vw,5.6rem)` «مهذّب» أكثر من اللازم لصفحة ألعاب مفترض أن تصدم العين. كما أن سطر الفقرة (`line-height` افتراضي) ضيّق على العربية.

**الحل:** تكبير العنوان، تدرّج خماسي الألوان ينساب باستمرار، و`drop-shadow` يتبع شكل الحروف (يعمل مع النص الشفاف المتدرّج)، وتباعد أسطر مريح للعربية.

```css
/* [2] Hero title */
.hero h1{font-size:clamp(2.9rem,9vw,6.4rem);line-height:1.14;text-wrap:balance;
  text-shadow:0 18px 60px rgba(0,0,0,.65),0 3px 0 rgba(0,0,0,.14)}
.hero h1 .grad{
  background:linear-gradient(90deg,#ffdf8a,#f5b942,#ff7a3c,#22d3ee,#ffdf8a);
  background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
  animation:gradShift 7s linear infinite;
  filter:drop-shadow(0 10px 30px rgba(245,165,50,.30))}
@keyframes gradShift{to{background-position:300% 50%}}
.hero p{line-height:1.95;text-shadow:0 2px 14px rgba(0,0,0,.85),0 4px 34px rgba(0,0,0,.55)}
```

> ⚠️ **ملحوظة عربية جوهرية:** لا تضف `letter-spacing` موجبًا أو سالبًا على النص العربي أبدًا — في كثير من المتصفحات يفصل الحروف المتصلة ويُفسد الرسم. التحكم في الحجم يكون بـ `font-size`/`font-weight` فقط.
>
> **تحسين خط صغير (اختياري):** رابط Google Fonts (سطر 9) يحمّل أوزان `500;700;800;900` فقط بينما CSS يستخدم `font-weight:600` في الفقرات — فيلجأ المتصفح لتخليق الوزن (Faux Bold). أضف `600` للرابط: `family=Cairo:wght@500;600;700;800;900`.

---

## 3) بطاقات العوالم: إطار متدرّج لكل عالم + زوم الغلاف + لمعة + تلاشٍ سفلي

**المشكلة الحالية:** البطاقات الأربع توأمية المظهر (إطار ذهبي واحد عند الـ Hover)، وغلاف الـ SVG ثابت بلا حركة، ولا يوجد تدرّج يدمج الغلاف بجسم البطاقة — تظهر «قصّة» حادة بين الصورة والنص.

**الحل:** ثلاث طبقات فوق البطاقة — (أ) إطار متدرّج بلوني كل عالم عبر تقنية `mask`، (ب) تلاشٍ سفلي يذيب الغلاف في لون البطاقة، (ج) زوم بطيء فاخر ولمعة مسحية عند التمرير. كل عالم يأخذ لونه الخاص: الشمس=ذهبي/برتقالي، النيون=سماوي/وردي، الجزيرة=تركوازي/سماوي، الصحراء=عنبري/أحمر.

```css
/* [3] Cards — per-world accents + cover life */
.gamesGrid{perspective:1200px}
.card{--a1:var(--gold);--a2:#ff7a3c;position:relative}
.card:nth-child(2){--a1:#22d3ee;--a2:#f472b6}   /* مدينة النيون */
.card:nth-child(3){--a1:#2dd4bf;--a2:#4fc3f7}   /* جزيرة النخيل */
.card:nth-child(4){--a1:#fb923c;--a2:#e11d48}   /* واحة الصحراء */
/* إطار متدرّج رفيع حول البطاقة */
.card::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;z-index:3;
  pointer-events:none;opacity:.5;transition:opacity .35s;
  background:linear-gradient(140deg,var(--a1),transparent 38%,transparent 62%,var(--a2));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  -webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  mask-composite:exclude}
.card:hover{transform:translateY(-7px);border-color:transparent;
  box-shadow:0 30px 70px rgba(0,0,0,.55),
    0 0 0 1px var(--a1),                                   /* fallback آمن */
    0 18px 55px -12px color-mix(in srgb,var(--a1) 45%,transparent)}
.card:hover::before{opacity:1}
/* الغلاف: تلاشٍ سفلي + زوم + لمعة */
.cardCover svg{transition:transform .9s cubic-bezier(.22,1,.36,1)}
.card:hover .cardCover svg{transform:scale(1.09)}
.cardCover::after{content:'';position:absolute;left:0;right:0;bottom:0;height:74px;z-index:2;
  pointer-events:none;background:linear-gradient(180deg,transparent,rgba(10,16,30,.92))}
.cardCover::before{content:'';position:absolute;top:0;bottom:0;left:-80%;width:55%;z-index:2;
  pointer-events:none;transform:skewX(-20deg);transition:left .75s ease;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent)}
.card:hover .cardCover::before{left:130%}
.cardCover .qTag,.cardCover .freeTag{z-index:3}
/* زر اللعب يتلوّن بلون عالمه */
.playBtn{background:linear-gradient(135deg,var(--a1),var(--a2));
  box-shadow:0 10px 26px -6px color-mix(in srgb,var(--a1) 55%,transparent)}
```

**ملحوظات:** الـ `::before` الخاص باللمعة يستخدم `left` فيزيائيًا (لا `inset-inline-start`) حتى تعمل الحركة بنفس الاتجاه بصريًا في RTL. لون النص الداكن `#241300` الحالي على زر اللعب يبقى مقبول التباين فوق كل هذه التدرجات.

---

## 4) ميلان ثلاثي الأبعاد للبطاقات + Spotlight يتبع المؤشر

**المشكلة الحالية:** حركة البطاقات مسطّحة (`translateY` فقط). اللمسة التي تميّز صفحات Awwwards: البطاقة تميل مع المؤشر وتُضاء من موضعه.

**الحل:** CSS للـ Spotlight (هالة ضوئية عند `--mx/--my`) + جزء JS في السكربت المجمّع بالأسفل (المقطع [4]). يُعطَّل تلقائيًا على اللمس.

```css
/* [4] Tilt + spotlight (CSS part) */
.card{transform-style:preserve-3d;transition:transform .18s ease-out,box-shadow .3s,border-color .3s}
.card::after{content:'';position:absolute;inset:0;border-radius:inherit;z-index:2;pointer-events:none;
  opacity:0;transition:opacity .3s;
  background:radial-gradient(340px circle at var(--mx,50%) var(--my,50%),
    rgba(255,255,255,.14),transparent 46%)}
.card:hover::after{opacity:1}
```

**ملحوظات:** الـ JS يكتب `transform` مباشرة (يتغلب على قاعدة `:hover`) ويصفّره عند `pointerleave` فتعود حركة CSS في [3]. الـ `transition` بقصر 0.18s هنا مقصود لتخفيف التقطّع أثناء تتبع المؤشر. لا `will-change` جماعي — يستهلك ذاكرة كثيرة مع 4 بطاقات + تأثيرات أخرى.

---

## 5) ظهور تدريجي عند التمرير مع تدرّج متعاقب (Staggered Reveal)

**المشكلة الحالية:** كل الأقسام تظهر دفعة واحدة صلبة عند التمرير — لا إحساس سينمائي بالصفحة.

**الحل:** أنيميشن `rvUp` يُفعَّل بـ IntersectionObserver (المقطع [5] في JS المجمّع) مع تأخير متدرّج حسب ترتيب العنصر بين إخوته. استُخدم `animation ... backwards` عمدًا: بعد انتهاء الأنيميشن يعود العنصر لستايله الطبيعي، فلا يتعارض مع Hover/tilt البطاقات إطلاقًا. ولأن الإخفاء يأتي من JS فقط، لن يبقى المحتوى مخفيًا لو تعطّل JS.

```css
/* [5] Scroll reveal */
body.anim .rv.rv-in{animation:rvUp .85s cubic-bezier(.22,1,.36,1) backwards}
@keyframes rvUp{from{opacity:0;transform:translateY(34px)}to{opacity:1;transform:none}}
```

الـ JS يضيف كلاس `rv` إلى: `.secHead, .card, .feat, .howBox, .cta, .stat`، ويحسب `animationDelay` من موقع العنصر بين إخوته (`index * 90ms`).

---

## 6) أزرار Premium: لمعة مسحية + تدرّج حيّ + تركيز مرئي واضح

**المشكلة الحالية:** أزرار `.btnGold` ذات تدرّج ساكن ولمعة غائبة، ولا يوجد أي ستايل `:focus-visible` — مستخدم لوحة المفاتيح لا يرى أين هو التركيز (مشكلة وصول Accessibility حقيقية).

**الحل:**

```css
/* [6] Buttons */
.btn,.playBtn{position:relative;overflow:hidden}
.btn::after,.playBtn::after{content:'';position:absolute;top:0;bottom:0;left:-80%;width:45%;
  pointer-events:none;transform:skewX(-20deg);transition:left .65s ease;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.5),transparent)}
.btn:hover::after,.playBtn:hover::after{left:135%}
.btnGold{background:linear-gradient(120deg,#ffdf8a,#f5b942 38%,#ff8a3c 62%,#f5b942);
  background-size:210% 100%}
.btnGold:hover{background-position:95% 0;transform:translateY(-3px) scale(1.02);
  box-shadow:0 24px 52px rgba(245,165,50,.55)}
.btn:active,.playBtn:active{transform:scale(.97)}
.btn:focus-visible,.playBtn:focus-visible,.navLinks a:focus-visible,.iconBtn:focus-visible{
  outline:3px solid rgba(34,211,238,.95);outline-offset:3px}
```

**ملحوظة:** `overflow:hidden` على الأزرار آمن هنا لأن محتواها نص + SVG فقط. اللمعة فوق النص (لا تحته) هي المقصودة بصريًا.

---

## 7) زجاجيات أنقى: تشبّع أعلى + لمعة حدّ داخلية

**المشكلة الحالية:** خلفيات البطاقات والهيدر زجاجية لكن باهتة (`blur` بلا `saturate`)، فيبدو المشهد الثلاثي الملوّن خلفها ميتًا. كما تفتقد الحواف العلوية اللمعة الداخلية التي تبيع إحساس «الزجاج الحقيقي».

**الحل:** طبقة موحّدة لكل الأسطح الزجاجية في الـ Landing:

```css
/* [7] Glass upgrade */
:is(.livePill,.stat,.card,.feat,.howBox,#siteHeader){
  background:linear-gradient(145deg,rgba(255,255,255,.10),rgba(255,255,255,.035) 45%,rgba(255,255,255,.06));
  -webkit-backdrop-filter:blur(18px) saturate(165%);backdrop-filter:blur(18px) saturate(165%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.17),inset 0 -1px 0 rgba(255,255,255,.05),0 24px 60px rgba(0,0,0,.38)}
.stat{transition:transform .3s,border-color .3s}
.stat:hover{transform:translateY(-3px);border-color:rgba(245,185,66,.5)}
.stat b{background:linear-gradient(135deg,var(--gold2),var(--gold));
  -webkit-background-clip:text;background-clip:text;color:transparent}
```

> ⚠️ **أداء:** لا تضف `backdrop-filter` إضافيًا إلى عناصر أصغر (Tags مثلًا) — كل طبقة Blur فوق خلفية WebGL متحركة تكلّف GPU. الوصفة أعلاه تستبدل القيم الحالية بنفس عدد الطبقات تقريبًا.

---

## 8) عدّادات إحصاءات متحركة (Count-Up) في الـ Hero

**المشكلة الحالية:** أرقام `.stat` ساكنة تمامًا — فرصة مجانية لإضفاء حياة عند أول تحميل.

**الحل:** (أ) HTML — أضف `data-count` (و`data-suffix` عند الحاجة) لرقمي `4` و`100%` فقط؛ الرقم `0` والرمز `∞` يبقيان ثابتين عمدًا (الصفر نفسه رسالة تسويقية: «صفر تحميل»). (ب) CSS — شريط تدرّجي أعلى كل بطاقة إحصاء. (ج) JS — المقطع [8] يعدّ بـ easing من 0 للهدف خلال 1.3 ثانية عند ظهور الـ Hero.

```html
<!-- [8] HTML: استبدل محتوى .heroStats الحالي بهذا -->
<div class="heroStats">
  <div class="stat"><b data-count="4">0</b><span>عوالم مفتوحة</span></div>
  <div class="stat"><b data-count="100" data-suffix="%">0%</b><span>نسبة جرافيك عالية</span></div>
  <div class="stat"><b>0</b><span>تسجيل أو تحميل</span></div>
  <div class="stat"><b>∞</b><span>استكشاف ومهمات</span></div>
</div>
```
```css
/* [8] CSS */
.stat{position:relative;overflow:hidden}
.stat::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;
  background:linear-gradient(90deg,var(--gold),var(--cyan))}
```

---

## 9) عناوين الأقسام: كلمة شبحية ضخمة + خطوط جانبية متدرّجة

**المشكلة الحالية:** رؤوس الأقسام (`.secHead`) بسيطة: kicker صغير بلا زخرفة وعنوان أبيض عادٍ. على مستوى Awwwards الرقمية، العنصر الأقوى هنا هو «الكلمة الشبحية» (Ghost Word) خلف العنوان.

**الحل:** (أ) HTML — أضف `data-ghost` لثلاثة عناصر `.secHead` واحذف الشرطتين `—` من نصوص الـ kicker (الخطوط ستأتي من CSS): (ب) CSS:

```html
<!-- [9] HTML -->
<div class="secHead" data-ghost="العوالم">
  <div class="kicker">اختر مغامرتك</div> ...
<div class="secHead" data-ghost="المميزات">
  <div class="kicker">لماذا عالم الألعاب المفتوح؟</div> ...
<div class="secHead" data-ghost="الطريقة">
  <div class="kicker">ابدأ في ١٠ ثوانٍ</div> ...
```
```css
/* [9] Section headings */
.secHead{position:relative;overflow:hidden;padding-top:14px}
.secHead>*{position:relative;z-index:1}
.secHead::before{content:attr(data-ghost);position:absolute;top:-.38em;left:50%;
  transform:translateX(-50%);z-index:0;white-space:nowrap;pointer-events:none;
  font-size:clamp(4.2rem,15vw,10rem);font-weight:900;line-height:1;color:transparent;
  -webkit-text-stroke:1px rgba(255,255,255,.10)}
.kicker{display:inline-flex;align-items:center;justify-content:center;gap:12px}
.kicker::before,.kicker::after{content:'';width:38px;height:2px;border-radius:99px}
.kicker::before{background:linear-gradient(90deg,transparent,var(--cyan))}
.kicker::after{background:linear-gradient(90deg,var(--cyan),transparent)}
.secHead h2{text-shadow:0 10px 40px rgba(0,0,0,.55)}
```

**ملحوظات RTL:** الخط الأيمن (قبل النص في RTL) يتلاشى نحو الخارج والخط الأيسر نحو الخارج أيضًا — التدرجان أعلاه مصمّمان لذلك. `-webkit-text-stroke` يعمل في Chrome/Safari/Firefox الحديث. `overflow:hidden` على `.secHead` يمنع الكلمة الشبحية من غزو البطاقات التالية.

---

## 10) الهيدر الذكي + شريط تقدّم التمرير + إطار CTA دوّار

**المشكلة الحالية:** الهيدر ثابت الستايل مهما نزلت؛ قسم الـ CTA (نهاية الصفحة) بتدرّج ساكن باهت رغم أنه لحظة التحويل الأهم (`data-play="night"`).

**الحل:**

```html
<!-- [10] HTML: أضف هذا السطر داخل <header id="siteHeader"> قبل </header> -->
<span id="scrollProgress"></span>
```
```css
/* [10] CSS */
#siteHeader{transition:background .35s,box-shadow .35s}
.headerIn{transition:padding .35s}
#siteHeader.scrolled{background:rgba(5,8,16,.84);box-shadow:0 14px 44px rgba(0,0,0,.5)}
#siteHeader.scrolled .headerIn{padding-top:8px;padding-bottom:8px}
#scrollProgress{position:absolute;inset-block-end:0;inset-inline-start:0;height:2px;width:0%;
  background:linear-gradient(90deg,var(--cyan),var(--gold))}
@property --angle{syntax:'<angle>';initial-value:0deg;inherits:false}
.cta{border:1px solid rgba(245,185,66,.4);
  background:linear-gradient(135deg,rgba(245,185,66,.16),rgba(34,211,238,.12)); /* fallback */
  background:
    linear-gradient(rgba(9,14,28,.72),rgba(9,14,28,.72)) padding-box,
    conic-gradient(from var(--angle),rgba(245,185,66,.75),rgba(34,211,238,.55),
      rgba(244,114,182,.5),rgba(245,185,66,.75)) border-box;
  animation:ctaSpin 7s linear infinite}
@keyframes ctaSpin{to{--angle:360deg}}
```

**ملحوظات:** شريط التقدم بـ `inset-inline-start:0` ينمو من اليمين لليسار في RTL — الاتجاه الصحيح للقراءة العربية. قاعدة `@property` غير مدعومة في Firefox الأقدم؛ حينها يسقط التدرّج المتقدم ويبقى الـ fallback الأول معلّنًا قبله (لذلك ترتيب التعريفين مقصود).

---

## قطعة JS المجمّعة (التحسينات 4 + 5 + 8 + 10)

الصق **مرة واحدة** قبل `</body>` وبعد سكربت اللعبة الرئيسي، كسكريت كلاسيكي عادي. كل مقطع مستقل ومعلّم برقمه، ويمكن حذف أيٍّ منها دون كسر الباقي.

```html
<script>
/* Landing enhancements — 01-landing.md ([4] tilt, [5] reveal, [8] counters, [10] header/progress) */
(function(){
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* [8] Count-up لعدّادات الـ Hero */
  function countUp(el){
    var target = parseFloat(el.dataset.count), suffix = el.dataset.suffix || '';
    if(reduceMotion || !target){ el.textContent = target + suffix; return; }
    var t0 = performance.now(), dur = 1300;
    (function tick(t){
      var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e) + suffix;
      if(p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  var stats = document.querySelector('.heroStats');
  if(stats){
    var done = false, io = new IntersectionObserver(function(es){
      es.forEach(function(en){
        if(en.isIntersecting && !done){ done = true;
          stats.querySelectorAll('[data-count]').forEach(countUp); io.disconnect(); }
      });
    }, {threshold:.4});
    io.observe(stats);
  }

  /* [5] Reveal عند التمرير بتدرّج متعاقب */
  if(!reduceMotion && 'IntersectionObserver' in window){
    document.body.classList.add('anim');
    var targets = document.querySelectorAll('.secHead,.card,.feat,.howBox,.cta,.stat');
    targets.forEach(function(el){
      el.classList.add('rv');
      var sibs = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.animationDelay = (Math.min(sibs, 6) * 90) + 'ms';
    });
    var io2 = new IntersectionObserver(function(es){
      es.forEach(function(en){
        if(en.isIntersecting){ en.target.classList.add('rv-in'); io2.unobserve(en.target); }
      });
    }, {threshold:.12, rootMargin:'0px 0px -40px 0px'});
    targets.forEach(function(el){ io2.observe(el); });
  }

  /* [4] Tilt ثلاثي الأبعاد + Spotlight — للكمبيوتر فقط */
  if(matchMedia('(hover:hover) and (pointer:fine)').matches && !reduceMotion){
    document.querySelectorAll('.card').forEach(function(card){
      card.addEventListener('pointermove', function(e){
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', (x * 100) + '%');
        card.style.setProperty('--my', (y * 100) + '%');
        card.style.transform = 'translateY(-7px) perspective(950px)' +
          ' rotateY(' + ((x - .5) * 7).toFixed(2) + 'deg)' +
          ' rotateX(' + ((.5 - y) * 7).toFixed(2) + 'deg)';
      });
      card.addEventListener('pointerleave', function(){ card.style.transform = ''; });
    });
  }

  /* [10] هيدر ذكي + شريط تقدّم التمرير */
  var hdr = document.querySelector('#siteHeader'), prog = document.querySelector('#scrollProgress');
  function onScroll(){
    hdr.classList.toggle('scrolled', scrollY > 40);
    var max = document.documentElement.scrollHeight - innerHeight;
    if(prog) prog.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + '%';
  }
  addEventListener('scroll', onScroll, {passive:true}); onScroll();
})();
</script>
```

---

## احترام `prefers-reduced-motion` (ألصق أخيرًا في `<style>`)

```css
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;
    transition-duration:.01ms!important;scroll-behavior:auto!important}
}
```

---

## قائمة تحقق بعد الدمج

1. **التباين:** مرّر أعلى/أسفل الـ Hero فوق عالم النيون الليلي والمدينة النهارية — النص واضح في الحالتين، والزر الذهبي لا يذوب في التوهّج.
2. **RTL:** شريط التقدم ينمو من اليمين؛ خطّا الـ kicker متماثلان؛ لمعة الأزرار تسير من اليمين لليسار بصريًا.
3. **الجوال (360px):** لا تمرير أفقي (توهّج `overflow:clip`)، العنوان لا يتجاوز العرض، وtilt معطّل (لا hover).
4. **الوظائف:** أزرار «العب» الأربعة وزر الـ CTA تعمل كما قبل (`data-play` لم يُمسّ)، و`pointerleave` يعيد البطاقة لوضعها.
5. **لوحة المفاتيح:** Tab يمرّ على الروابط والأزرار بحلقة Focus سماوية واضحة؛ و`prefers-reduced-motion` يوقف كل الحركات والعدّادات.
6. **الأداء:** لا طبقات Blur جديدة فوق WebGL غير المستبدَلة أصلًا؛ الأنيميشنات كلها على `transform/opacity` (+ `background-position` للتدرّج فقط).
