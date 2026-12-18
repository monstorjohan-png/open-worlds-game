# 14 — الشخصيات الخارقة: الهوية والمظهر والقدرات | العوالم المفتوحة

> **وكيل 4/10** — وثيقة مقترحات فقط. **لا تعدّل `index.html` من هذه الوثيقة مباشرة**؛ كل المقتطفات أدناه إضافية (additive) مصمّمة لتُدمج يدويًا فوق الكود الحالي دون حذف أو إعادة تسمية أي دالة.
>
> **مهم:** `index.html` يُعدَّل حاليًا من عدة وكلاء في نفس الوقت، لذلك **أرقام الأسطر تتغير باستمرار**. اعتمد دائمًا على **أسماء الدوال والمقاطع** (`function updatePlayerFoot`، `/* ----- player ----- */`، `renderCharacters`…) وابحث عنها بـ `Ctrl+F` قبل الدمج.
>
> **الحالة الأساسية المقروءة:** يوجد بالفعل كائن `CHARACTERS` بست شخصيات، وقسم `#characters` في الصفحة الرئيسية مع `#charGrid` و`renderCharacters()`، وحفظ الاختيار في `localStorage['owg_char']`، وربط جزئي للقدرات في `updatePlayerFoot` و`updateCarDrive` و`updateGems` و`updateSky`. هذه الوثيقة **ترفع** ذلك المستوى: هوية خارقة أوضح لكل بطل، مظهر يميّزها بصريًا، قدرات مربوطة فعليًا بالحركة والقيادة، وحماية كاملة للسلوك الحالي.
>
> **مرتبة من الأكثر أثرًا إلى الأقل.**

| # | التحسين | الأثر | الجهد | المخاطرة |
|---|---|---|---|---|
| 1 | بطاقات أبطال غنية (Avatar + إحصاءات + حالة اختبار + زر لعب) | 5 | S | صفر |
| 2 | بيانات `CHARACTERS` v2: هوية + معاملات سيارة/حركة لكل بطل | 5 | S | منخفضة |
| 3 | ربط القيادة: تسارع/نيترو/تماسك/تصادم لكل بطل | 5 | S | منخفضة |
| 4 | مظهر مميز لكل بطل في `makeHumanoid` extras | 4 | M | منخفضة |
| 5 | القفزة المزدوجة والانزلاق والتوازن بمعاملات قابلة للضبط | 4 | S | منخفضة |
| 6 | المغناطيس: نصف قطر + جمع أوسع في السيارة + نافذة كومبو | 4 | S | منخفضة |
| 7 | الرؤية الليلية: تعريض + ضباب + هالة HUD | 3 | S | منخفضة |
| 8 | معاينة فورية للبطل في مشهد القائمة (اختياري) | 3 | M | متوسطة |
| 9 | لمسات جويسي: شقلبة القفزة الثانية، أثر الانزلاق، خطوط السرعة | 2 | S | منخفضة |
| 10 | مزامنة الاختيار مع نموذج إنشاء العالم وباقي الواجهة | 2 | S | صفر |

---

## 0) خط الأساس الحالي (متحقق من الكود)

| النظام | الوضع الحالي | المرتكز (ابحث عنه) |
|---|---|---|
| بيانات الأبطال | 6 مفاتيح: `hero, runner, acrobat, magnet, flyer, night` — كل واحدة: اسم، وصف، `abilityName`، ألوان، `speedMul`, `jumpMul`, `ability` (+`carMul` للبرق فقط) | `const CHARACTERS` |
| واجهة الاختيار | قسم `#characters` → بطاقات نصية فقط تُبنى في `renderCharacters()` (اسم + وصف + شارة قدرة) | `renderCharacters`, `#charGrid` |
| الحفظ | `localStorage['owg_char']` عند النقر، ويُستعاد قبل `buildWorld('city')` | `renderCharacters`, `Init` |
| تطبيق الاختيار | `state.character=key; state.forceRebuild=true` → يُعاد بناء العالم في `playWorld` التالي | `renderCharacters`, `playWorld` |
| سرعة القدم | `speedBase=(sprint?9.6:5.2)*(ch.speedMul||1)` | `updatePlayerFoot` |
| قفزة مزدوجة | `spacePressed && (P.grounded || (ch.ability==='doublejump' && P.jumps<2))` | `updatePlayerFoot` |
| انزلاق | `ch.ability==='glide' && spaceDown && P.vy<-1.7` → تثبيت `-1.7` ودفع `6.5` | `updatePlayerFoot` |
| مغناطيس | سحب فقط إن `state.character==='magnet'`، نصف قطر فعلي 9، صيغة `(10-md)*1.5` | `updateGems` |
| رؤية ليلية | `renderer.toneMappingExposure = state.character==='night' ? 1.12+night*0.45 : 1.12` | `updateSky` |
| مظهر اللاعب | سلسلة `if/else` داخل كتلة `/* ----- player ----- */`: عباءة للطائر، حقيبة+هوائي للمغناطيس، عصابة رأس للبرق، حقيبة+كرات للبهلوان، عيون+وشاح لساهر، حقيبة للحكيم | `buildWorld` قسم player |
| السيارة | `carMul` يضرب **التسارع فقط** | `updateCarDrive` |
| جمع الجواهر | نصف قطر `3.1` سيارة / `2.1` قدمًا، ونافذة كومبو ثابتة `7` ثوانٍ | `updateGems`, `collectGem` |
| إنشاء عالم مخصص | `#cwChar` يعبئ خيارات من `CHARACTERS` وقت الفتح فقط | `openCreateMenu` |

**الخلاصة التشخيصية:** القدرات موجودة لكن معظمها «مضاعفات صامتة» لا تُحسّ؛ لا يوجد تمييز بصري كافٍ بين الأبطال، والبرق هو الوحيد الذي يملك هوية قيادة، والرؤية الليلية مجرد رفع تعريض بسيط، والمغناطيس لا يعمل على نطاق السيارة. الأهم: البطاقات لا تُخبر اللاعب بما سيتغير، ولا يوجد أي ربط بين «توازن» و«الحكيم» أصلًا (`ability:'none'`).

---

## 1) مبادئ التصميم الستة

1. **بطل = هوية واحدة تُقرأ من كلمة واحدة.** «سرعة، قفز، جذب، طيران، رؤية، توازن» — لا خلط.
2. **القدرة تُحسّ في المشي والسيارة معًا.** حتى القفزة المزدوجة تُترجم في السيارة إلى رشاقة، والتوازن إلى تماسك.
3. **الفرق يُرى قبل أن يُقرأ.** لون + شكل + إكسسوار مميز على النموذج ثلاثي الأبعاد، وعلى البطاقة.
4. **الافتراضي آمن.** أي حقل جديد غائب = القيمة القديمة حرفيًا (`|| 1`, `?? -0.32`, `?? 9`…). حذف الحقل يعيد السلوك الأصلي 100%.
5. **لا قدرة سلبية.** كل بطل يضيف شيئًا، لكن الحكيم وحده «لا نقطة ضعف» بدل «لا ميزة».
6. **بلا محتوى مقفول.** كل الأبطال متاحون دائمًا، والاختيار يُحفظ محليًا فقط، بلا حسابات.

---

## 2) الأولويات وخريطة الدمج

| # | العمل | يلمس | الأثر | الكلفة | المرحلة |
|---|---|---|---|---|---|
| 1 | بطاقات الأبطال الغنية | CSS + JS (`renderCharacters`) | 5 | S | 1 |
| 2 | `CHARACTERS` v2 | بيانات فقط | 5 | S | 1 |
| 3 | مزامنة `#cwChar` والواجهة مع الاختيار | JS | 3 | S | 1 |
| 4 | القفزة المزدوجة والانزلاق والتوازن | `updatePlayerFoot` | 4 | S | 2 |
| 5 | المغناطيس والجمع والكومبو | `updateGems`, `collectGem` | 4 | S | 2 |
| 6 | القيادة لكل بطل | `updateCarDrive` | 5 | S | 2 |
| 7 | الرؤية الليلية + الهالة | `updateSky` + CSS/HTML | 3 | S | 2 |
| 8 | مظهر الأبطال | كتلة `/* ----- player ----- */` | 4 | M | 3 |
| 9 | معاينة فورية في القائمة | استخراج `rebuildPlayerModel` | 3 | M | 4 (اختياري) |
| 10 | الجويسي والأصوات | `updatePlayerFoot`, CSS | 2 | S | 4 (اختياري) |

**حزمة «أعلى أثر في أقل وقت»:** (1) + (2) + (3) + (6) + (7) — لا تحتاج لمس النموذج ثلاثي الأبعاد إطلاقًا.

---

## 3) الأبطال الستة

| المفتاح | الاسم | القدرة على الأقدام | القدرة في السيارة | اللون |
|---|---|---|---|---|
| `hero` | **الحكيم** | توازن: جاذبية أنعم، تحكم أدق | تماسك أعلى، نيترو يتجدد أسرع، تصادم أخف | ذهبي |
| `runner` | **البرق** | سرعة خارقة | تسارع وسرعة قصوى أعلى، نيترو أرخص | أخضر |
| `acrobat` | **قافز السحاب** | قفزة مزدوجة وارتفاع أعلى | فرملة يدوية أقوى وتوجيه أرشق | وردي |
| `magnet` | **القطب** | جذب الجواهر من 11م | مدى جمع أوسع بالسيارة + كومبو أطول | أزرق/سماوي |
| `flyer` | **شاهين** | انزلاق/طيران عند إمساك القفز | مقاومة هواء أقل (سرعة أعلى) | أحمر/برتقالي |
| `night` | **ساهر** | رؤية ليلية: إضاءة أوضح وضباب أبعد | مدى رؤية أطول أثناء القيادة ليلًا | سماوي داكن |

### 3.1 استبدال كائن `CHARACTERS` (نفس المفاتيح الستة)

```js
/* ============================================================
   الأبطال الستة v2 — المفايتح القديمة نفسها حتى لا ينكسر أي كود
   يفحص state.character بالاسم (magnet / night / flyer ...).
   كل حقل جديد يُقرأ لاحقًا بـ || أو ?? مع القيمة القديمة حرفيًا.
============================================================ */
const CHARACTERS = {
  hero:{ // «الحكيم»: لا يتفوّق في شيء… ولا يفشل في شيء
    name:'الحكيم', desc:'توازن مثالي: تحكم أنعم، نيترو أسرع، تصادم أخف',
    abilityName:'توازن مثالي',
    shirt:0xe0544b, pants:0x2b3444, cap:0xf5b942, ability:'balance',
    speedMul:1.04, jumpMul:1.06,
    carMul:1.05, gripMul:1.15, nitroRegenMul:1.45, nitroDrainMul:0.9,
    gravityMul:0.92, wallBounce:-0.22, carCrashKeep:0.5,
    accent:0xf5b942, accent2:0xff7a3c
  },
  runner:{ // «البرق»: أسرع عدّاء وأسرع سائق
    name:'البرق', desc:'سرعة خارقة على الأقدام وفي السيارة',
    abilityName:'سرعة خارقة',
    shirt:0x22c55e, pants:0x14532d, cap:0x22c55e, ability:'speed',
    speedMul:1.42, jumpMul:1,
    carMul:1.34, maxSpeedMul:1.06, nitroDrainMul:0.85,
    accent:0x22c55e, accent2:0xbef264
  },
  acrobat:{ // «قافز السحاب»: قفزة ثانية في الهواء وقفزات أعلى
    name:'قافز السحاب', desc:'قفزة مزدوجة وقفزات عالية جدًا',
    abilityName:'قفزة مزدوجة',
    shirt:0xec4899, pants:0x7e22ce, cap:0xfacc15, ability:'doublejump',
    speedMul:1.06, jumpMul:1.42,
    gripMul:1.12, handbrakeMul:1.2,
    accent:0xec4899, accent2:0xa855f7
  },
  magnet:{ // «القطب»: يسحب الجواهر إليه دون أن يلمسها
    name:'القطب', desc:'يجذب الجواهر من مسافة بعيدة',
    abilityName:'مغناطيس الجواهر',
    shirt:0x3b82f6, pants:0x1e3a8a, cap:0x22d3ee, ability:'magnet',
    speedMul:1, jumpMul:1,
    magnetR:11, carCollectBonus:1.2, comboWindow:9,
    accent:0x3b82f6, accent2:0x22d3ee
  },
  flyer:{ // «شاهين»: عباءة تمنحه هبوطًا منزلقًا وطيرانًا مسطحًا
    name:'شاهين', desc:'ينزلق ويحلّق في الهواء بعباءته (امسك القفز)',
    abilityName:'انزلاق هوائي',
    shirt:0xdc2626, pants:0x111827, cap:0xdc2626, ability:'glide',
    speedMul:1.12, jumpMul:1.18,
    glideSpeed:7.6, glideFall:-1.5, dragMul:0.85,
    accent:0xdc2626, accent2:0xf97316
  },
  night:{ // «ساهر»: يرى ما لا يراه الآخرون في الظلام
    name:'ساهر', desc:'يرى بوضوح في الظلام الدامس',
    abilityName:'رؤية ليلية',
    shirt:0x1f2937, pants:0x111827, cap:0x0f172a, ability:'nightvision',
    speedMul:1.1, jumpMul:1,
    nightExposure:0.55, nightFog:340, lightMul:1.15,
    accent:0x38bdf8, accent2:0x818cf8
  },
};
```

> **ملاحظة توافق واحدة يجب الانتباه لها:** `hero.ability` تتغير من `'none'` إلى `'balance'`. لا يوجد في الكود الحالي أي فحص لـ `'none'` (الفحوص الموجودة فقط لـ `'doublejump'` و`'glide'`، والمغناطيس بالاسم). إن أردت **صفر مخاطرة مطلقة**، أبقِ `'none'` وفعّل مزايا الحكيم عبر الحقول الرقمية فقط (`gravityMul`, `gripMul`…) — كلها تُقرأ بـ `||` فلا تحتاج قيمة `ability` أصلًا.

### 3.2 مساعدة موحّدة تُضاف بعد `CHARACTERS`

```js
/* مساعدة واحدة تُستخدم في كل مكان: لا تنهار لو كانت الشخصية غير معروفة */
function charCfg(){ return CHARACTERS[state.character]||CHARACTERS.hero; }
```

---

## 4) عقد الدمج والافتراضات الآمنة

كل حقل جديد ومعناه، والقيمة القديمة التي يعود إليها الكود عند غيابه:

| الحقل | المعنى | الافتراضي القديم |
|---|---|---|
| `speedMul` | مضاعف سرعة المشي/الجري | `1` |
| `jumpMul` | مضاعف قوة القفز | `1` |
| `carMul` | مضاعف تسارع السيارة | `1` |
| `maxSpeedMul` | مضاعف السرعة القصوى للسيارة | `1` |
| `gripMul` | مضاعف حدة التوجيه | `1` |
| `handbrakeMul` | قوة فرامل اليد | `1` |
| `dragMul` | مقاومة الهواء (أقل = أسرع) | `1` |
| `nitroDrainMul` | استهلاك النيترو (أقل = يدوم أطول) | `1` |
| `nitroRegenMul` | تجدد النيترو | `1` |
| `gravityMul` | مضاعف جاذبية السقوط | `1` |
| `wallBounce` | معامل الارتداد بعد اصطدام مبنى | `-0.32` |
| `carCrashKeep` | نسبة السرعة الباقية بعد اصطدام سيارة | `0.35` |
| `magnetR` | نصف قطر سحب الجواهر | `9` |
| `carCollectBonus` | زيادة نصف قطر الجمع في السيارة | `0` |
| `comboWindow` | نافذة الكومبو بالثواني | `7` |
| `glideSpeed` | دفع الانزلاق الأمامي | `6.5` |
| `glideFall` | أقصى سرعة سقوط أثناء الانزلاق | `-1.7` |
| `nightExposure` | زيادة التعريض ليلًا | `0.45` (القيمة القديمة) |
| `nightFog` | أدنى مدى ضباب ليلًا | القيمة الحالية |

> القاعدة الذهبية: **لا تكتب رقمًا جديدًا بدل رقم قديم بدون `||` أو `??`**. مثال: `car.speed*=-0.32` تصبح `car.speed*=(ch.wallBounce??-0.32)`.

---

## 5) قسم اختيار الشخصية في الصفحة الرئيسية

القسم موجود بالفعل (`#characters` → `#charGrid` → `renderCharacters`). التالي يرقّيه دون تغيير أي `id` مستخدم في الكود.

### 5.1 HTML — استبدل محتوى قسم `#characters` الحالي بهذا

```html
<!-- ===== الأبطال: نفس المعرفات القديمة #charGrid و #charNote ===== -->
<section class="section wrap" id="characters">
  <div class="secHead" data-ghost="الشخصيات">
    <div class="kicker">اختر شخصيتك الخارقة</div>
    <h2>ست شخصيات… ستة أساليب لعب</h2>
    <p>كل بطل يغيّر مشيك وقيادتك وجمعك للجواهر. التغيير يُحفظ تلقائيًا، ويُطبَّق فور بدء العالم التالي.</p>
  </div>
  <div class="charGrid" id="charGrid" role="listbox" aria-label="اختيار الشخصية الخارقة"></div>
  <div class="charActions">
    <button class="btn btnGold" id="charPlayBtn" type="button">العب بالشخصية المختارة</button>
    <button class="btn btnGhost" id="charRandomBtn" type="button">شخصية عشوائية</button>
  </div>
  <p class="charNote" id="charNote">اختر شخصية ثم ابدأ أي عالم.</p>
</section>
```

### 5.2 CSS — الصق في نهاية كتلة `<style>` الحالية

```css
/* ===== [14] بطاقات الأبطال ===== */
.charGrid{grid-template-columns:repeat(auto-fit,minmax(232px,1fr));gap:16px}
.charCard{--c1:#f5b942;--c2:#ff7a3c;position:relative;overflow:hidden;
  text-align:start;padding:20px 18px 16px;display:flex;flex-direction:column;gap:6px;cursor:pointer}
.charCard::before{content:'';position:absolute;inset:-40% -20% auto;height:70%;pointer-events:none;
  background:radial-gradient(ellipse at 30% 0%,color-mix(in srgb,var(--c1) 30%,transparent),transparent 65%);
  opacity:.55;transition:opacity .3s}
.charCard:hover::before,.charCard.active::before{opacity:1}
.charCard:hover{transform:translateY(-5px);border-color:color-mix(in srgb,var(--c1) 60%,transparent)}
.charCard.active{border-color:var(--c1);
  background:linear-gradient(145deg,color-mix(in srgb,var(--c1) 18%,rgba(10,16,30,.9)),rgba(10,16,30,.9));
  box-shadow:0 0 0 1px var(--c1),0 20px 46px -16px color-mix(in srgb,var(--c1) 60%,transparent)}
.charCard:focus-visible{outline:3px solid rgba(34,211,238,.9);outline-offset:3px}
/* الصورة الرمزية */
.charAvatar{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;
  background:linear-gradient(135deg,var(--c1),var(--c2));color:#08101f;margin-bottom:6px;
  box-shadow:0 10px 24px -8px color-mix(in srgb,var(--c1) 70%,transparent);
  transition:transform .3s}
.charCard:hover .charAvatar{transform:rotate(-6deg) scale(1.08)}
.charAvatar svg{width:28px;height:28px;display:block}
/* النصوص */
.charCard b{font-size:1.14rem}
.charCard .charDesc{min-height:2.6em}
.charCard em{color:color-mix(in srgb,var(--c1) 70%,#fff);
  background:color-mix(in srgb,var(--c1) 14%,transparent);
  border-color:color-mix(in srgb,var(--c1) 40%,transparent)}
/* أشرطة الإحصاءات */
.charStats{display:grid;gap:6px;margin-top:10px}
.charStats div{display:grid;grid-template-columns:3.4em 1fr;align-items:center;gap:8px}
.charStats i{font-style:normal;font-size:.7rem;font-weight:900;color:var(--muted)}
.charStats u{display:block;height:6px;border-radius:99px;background:rgba(255,255,255,.12);
  text-decoration:none;overflow:hidden;position:relative}
.charStats u::after{content:'';position:absolute;inset-block:0;inset-inline-start:0;width:var(--v,50%);
  border-radius:inherit;background:linear-gradient(90deg,var(--c1),var(--c2))}
/* شارة الاختيار */
.charPick{position:absolute;top:14px;inset-inline-end:14px;font-size:.68rem;font-weight:900;
  color:#08101f;background:var(--c1);border-radius:999px;padding:3px 9px;
  opacity:0;transform:scale(.7);transition:.25s}
.charCard.active .charPick{opacity:1;transform:none}
/* الأزرار والملاحظة */
.charActions{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:22px}
.charActions .btn{padding:12px 24px;font-size:.98rem}
.charNote{margin-top:14px}
/* الموبايل */
@media(max-width:520px){
  .charGrid{grid-template-columns:1fr 1fr;gap:10px}
  .charCard{padding:14px 12px}
  .charAvatar{width:42px;height:42px;border-radius:13px}
  .charCard b{font-size:1rem}
  .charCard .charDesc{font-size:.76rem;min-height:3.2em}
  .charStats div{grid-template-columns:2.8em 1fr}
}
@media(max-width:400px){.charGrid{grid-template-columns:1fr}}
```

### 5.3 JS — استبدل `renderCharacters` الحالية بهذا الكتلة

```js
/* ============================================================
   [14] بطاقات الأبطال: أيقونة + إحصاءات عرض + اختيار محفوظ
   الإحصاءات للعرض فقط ولا تدخل في حسابات اللعب إطلاقًا.
============================================================ */
const CHAR_ICONS={
  hero:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M5 7h14M7 7l-2.5 5.5a2.8 2.8 0 005 0L7 7zM17 7l-2.5 5.5a2.8 2.8 0 005 0L17 7z"/></svg>',
  runner:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2 5 13.5h5.6L9 22l9-12h-5.8z"/></svg>',
  acrobat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12l6-6 6 6M6 19l6-6 6 6"/></svg>',
  magnet:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 4v8a6 6 0 0012 0V4M6 4h4M14 4h4M6 9h4M14 9h4"/></svg>',
  flyer:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15c6.5 0 10.5-3.2 13.5-9.5C18 10 17 15.5 11 18.5L4 21l2-4.5z"/></svg>',
  night:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.5A8.5 8.5 0 019.5 3.5a8.5 8.5 0 1011 11z"/><path d="M17 5l.8 1.7 1.7.8-1.7.8L17 10l-.8-1.7-1.7-.8 1.7-.8z"/></svg>',
};
const CHAR_STATS={ // عرض فقط: سرعة / قفز / قدرة
  hero:{speed:60,jump:60,power:70},
  runner:{speed:95,jump:45,power:60},
  acrobat:{speed:60,jump:95,power:70},
  magnet:{speed:50,jump:50,power:85},
  flyer:{speed:65,jump:80,power:80},
  night:{speed:55,jump:50,power:75},
};
/* تُبقي الواجهة المتقدمة (هالة الليل مثلًا) متزامنة مع الاختيار */
function syncCharacterClass(){
  document.body.classList.toggle('char-night', state.character==='night');
}
function renderCharacters(){
  const grid=$('#charGrid'); if(!grid) return;
  grid.innerHTML='';
  for(const [key,ch] of Object.entries(CHARACTERS)){
    const st=CHAR_STATS[key]||CHAR_STATS.hero;
    const b=document.createElement('button'); b.type='button';
    b.className='charCard'+(state.character===key?' active':'');
    b.dataset.char=key;
    b.setAttribute('role','option');
    b.setAttribute('aria-pressed',state.character===key?'true':'false');
    const hex=n=>'#'+((n??0xf5b942)>>>0).toString(16).padStart(6,'0');
    b.style.setProperty('--c1',hex(ch.accent));
    b.style.setProperty('--c2',hex(ch.accent2));
    b.innerHTML=`
      <span class="charAvatar" aria-hidden="true">${CHAR_ICONS[key]||CHAR_ICONS.hero}</span>
      <b>${ch.name}</b>
      <span class="charDesc">${ch.desc}</span>
      <em>${ch.abilityName}</em>
      <div class="charStats">
        <div><i>سرعة</i><u style="--v:${st.speed}%"></u></div>
        <div><i>قفز</i><u style="--v:${st.jump}%"></u></div>
        <div><i>قدرة</i><u style="--v:${st.power}%"></u></div>
      </div>
      <span class="charPick">✓ مختارة</span>`;
    b.addEventListener('click',()=>selectCharacter(key));
    grid.appendChild(b);
  }
  syncCharacterClass();
  const note=$('#charNote'), ch=CHARACTERS[state.character]||CHARACTERS.hero;
  if(note) note.textContent='اخترت: '+ch.name+' — '+ch.abilityName;
}
function selectCharacter(key){
  if(!CHARACTERS[key]) key='hero';
  state.character=key;
  state.forceRebuild=true;                // العالم القادم يُبنى بالشخصية الجديدة
  try{ localStorage.setItem('owg_char',key); }catch(e){}
  AudioSys.ensure(); AudioSys.click();
  renderCharacters();
  if(typeof rebuildPlayerModel==='function') rebuildPlayerModel(); // قسم 10 (اختياري)
}
```

وأضف الربط التالي في منطقة `UI wiring` بعد تعريف `renderCharacters`:

```js
/* أزرار قسم الأبطال */
$('#charPlayBtn')?.addEventListener('click',()=>{ AudioSys.click(); playWorld('city'); });
$('#charRandomBtn')?.addEventListener('click',()=>{
  const keys=Object.keys(CHARACTERS);
  selectCharacter(keys[Math.floor(Math.random()*keys.length)]);
});
```

### 5.4 الحفظ والاستعادة

الاستعادة الحالية على السطر التالي قبل `buildWorld('city')` كافية:

```js
try{ state.character=localStorage.getItem('owg_char')||state.character; }catch(e){}
```

أضف بعد `renderCharacters()` في `Init` نداءً واحدًا لمزامنة الهالة:

```js
renderCharacters();
syncCharacterClass();   // [14] الهالة الليلية تتبع الاختيار المحفوظ
```

### 5.5 مزامنة نموذج إنشاء العالم `#cwChar`

`openCreateMenu` يملأ القائمة مرة واحدة ويفتحها دائمًا على `state.character`، لكن إذا اختار المستخدم بطلًا من الشبكة ثم عاد إلى شاشة الإنشاء تبقى القائمة القديمة في `#cwChar` حتى يُعاد فتحها (وهذا يعمل). المشكلة الحقيقية: إذا انطلقت من `#cwChar` ببطل مختلف، تبقى شبكة الأبطال تعرض القديم بعد الرجوع للقائمة. الحل الأبسط:

```js
/* داخل exitToMenu() بعد إخفاء الواجهات */
if(typeof renderCharacters==='function') renderCharacters();
```

---

## 6) ربط القدرات في الحركة — `updatePlayerFoot`

| القدرة | نقطة الربط | التغيير |
|---|---|---|
| سرعة | `speedBase` | موجود بالفعل عبر `speedMul` |
| قفزة مزدوجة | كتلة `spacePressed` | معامل للقفزة الثانية + لون/عدد الجزيئات |
| انزلاق | كتلة `!P.grounded` | `glideFall` و`glideSpeed` من البيانات |
| توازن | السقوط | `gravityMul` |
| مغناطيس | `updateGems` (قسم 6.5) | نصف قطر من البيانات |
| توازن/عزم | `P.cape` | لا تغيير — العباءة تبقى كما هي |

### 6.1 المقتطف الحالي (للنسخ المقارن)

```js
if(P.grounded) P.jumps=0;
if(spacePressed&&(P.grounded||((ch.ability==='doublejump')&&P.jumps<2))){
  P.vy=8.2*(ch.jumpMul||1)*(THEMES[state.themeKey].lowGravity?1.3:1); P.grounded=false; P.jumps=(P.jumps||0)+1;
  burst(new THREE.Vector3(P.pos.x,P.pos.y+0.15,P.pos.z),0xffffff,6,1.6);
}
if(!P.grounded){
  P.vy-=24*dt*(THEMES[state.themeKey].lowGravity?0.6:1);
  if(ch.ability==='glide'&&spaceDown&&P.vy<-1.7){
    P.vy=Math.max(P.vy,-1.7);
    P.pos.x+=Math.sin(P.yaw)*6.5*dt; P.pos.z+=Math.cos(P.yaw)*6.5*dt;
  }
```

### 6.2 الاستبدال المقترح

```js
/* ---- [14] القفز والجاذبية: قفزة مزدوجة / انزلاق / توازن ---- */
if(P.grounded) P.jumps=0;
const canSecondJump = ch.ability==='doublejump' && P.jumps<2;
if(spacePressed&&(P.grounded||canSecondJump)){
  const secondJump=!P.grounded;   // القفزة الثانية في الهواء
  P.vy=8.2*(ch.jumpMul||1)*(THEMES[state.themeKey].lowGravity?1.3:1)*(secondJump?0.94:1);
  P.grounded=false; P.jumps=(P.jumps||0)+1;
  burst(new THREE.Vector3(P.pos.x,P.pos.y+0.15,P.pos.z),
    secondJump?(ch.accent||0x22d3ee):0xffffff,
    secondJump?12:6, secondJump?2.4:1.6);
}
if(!P.grounded){
  /* gravityMul: غائب = 1 → نفس الجاذبية الحالية تمامًا */
  P.vy-=24*dt*(ch.gravityMul||1)*(THEMES[state.themeKey].lowGravity?0.6:1);
  /* انزلاق شاهين: glideFall افتراضيًا -1.7 و glideSpeed افتراضيًا 6.5 */
  const glideFall=ch.glideFall??-1.7, glideSpeed=ch.glideSpeed??6.5;
  if(ch.ability==='glide'&&spaceDown&&P.vy<glideFall){
    P.vy=Math.max(P.vy,glideFall);
    P.pos.x+=Math.sin(P.yaw)*glideSpeed*dt; P.pos.z+=Math.cos(P.yaw)*glideSpeed*dt;
  }
```

**لماذا آمن؟**
- `secondJump` يساوي `false` في أول قفزة من الأرض، و`0.94` فقط في الهواء → البطل غير البهلوان لا يتأثر.
- `gravityMul` غائب عند الخمسة الآخرين = `1`.
- `glideFall/glideSpeed` غائبان عند الخمسة الآخرين = القيم الحرفية القديمة.
- سلسلة `lowGravity` محفوظة كما هي.

### 6.3 المغناطيس + نطاق الجمع + الكومبو

**داخل `updateGems`** أضف في أول الدالة:

```js
const ch=charCfg();   // [14] مرة واحدة لكل إطار
```

واستبدل كتلة السحب والجمع الحالية:

```js
/* المغناطيس: النطاق من بيانات البطل (9 افتراضي = السلوك القديم) */
if(state.mode==='game'&&ch.ability==='magnet'&&!g.collected){
  const mvx=focus.x-g.x, mvz=focus.z-g.z, md=Math.hypot(mvx,mvz);
  const R=ch.magnetR||9;
  if(md<R&&md>0.6){ const pull=dt*(R+1-md)*1.5; g.x+=mvx/md*pull; g.z+=mvz/md*pull; }
}
const d=Math.hypot(focus.x-g.x,focus.z-g.z);
if(d<nd){ nd=d; nearest=g; }
if(state.mode==='game'){
  /* 3.1 / 2.1 تبقى حرفيًا لأي بطل بلا مكافأة */
  const collectR=(state.currentCar?3.1:2.1)
    +(state.currentCar?(ch.carCollectBonus||0):(ch.footCollectBonus||0));
  if(d<collectR) collectGem(g);
}
```

**داخل `collectGem`** استبدل النافذة الثابتة:

```js
if(state.elapsed-(state._lastGemAt??-99)<(charCfg().comboWindow||7)) state.combo=Math.min(5,(state.combo||0)+1); else state.combo=1;
```

> ترتيب العمليات محفوظ: السحب يحدث قبل حساب المسافة والجمع، تمامًا كالنسخة الحالية.

---

## 7) ربط القدرات في القيادة — `updateCarDrive`

| المعامل | مكانه | من يستخدمه |
|---|---|---|
| `carMul` | سطر التسارع | البرق 1.34، الحكيم 1.05 |
| `maxSpeedMul` | `maxF` | البرق 1.06 |
| `nitroDrainMul` / `nitroRegenMul` | استهلاك/تجدد النيترو | البرق 0.85، الحكيم 0.9 / 1.45 |
| `gripMul` | جعل التوجيه يضرب في `0.62*dt` | الحكيم 1.15، القافز 1.12 |
| `handbrakeMul` | فرامل اليد | القافز 1.2 |
| `dragMul` | مقاومة الهواء | شاهين 0.85 |
| `wallBounce` | ارتداد المبنى | الحكيم -0.22 |
| `carCrashKeep` | بقاء السرعة بعد تصادم سيارة | الحكيم 0.5 |

### 7.1 الفروقات الدقيقة على الدالة الحالية

```js
function updateCarDrive(dt){
  const car=state.currentCar;
  const ch=charCfg();                                   // [14] اقرأ بيانات البطل مرة واحدة
  const {fwd,str}=inputVec();
  const throttle=fwd, steer=str;
  const boost=(state.keys['ShiftLeft']||state.keys['ShiftRight'])&&state.nitro>0&&throttle>0;
  state.nitroActive=boost;
  if(boost) state.nitro=Math.max(0,state.nitro-32*dt*(ch.nitroDrainMul||1));
  else state.nitro=Math.min(100,state.nitro+3.2*dt*(ch.nitroRegenMul||1));
  const maxF=car.maxSpeed*(ch.maxSpeedMul||1)+(boost?11:0);   // البرق +6%
  if(throttle>0){
    car.speed+=car.accel*throttle*dt*(boost?1.5:1)*(ch.carMul||1);
  }else if(throttle<0){
    if(car.speed>0.5) car.speed-=30*dt;                         // فرامل
    else car.speed+=car.accel*0.55*throttle*dt;                 // رجوع
  }
  if(state.keys['Space']){ car.speed-=car.speed*2.4*dt*(ch.handbrakeMul||1); } // فرامل يد
  car.speed-=car.speed*0.32*dt*(ch.dragMul||1);                 // مقاومة الهواء
  car.speed=clamp(car.speed,-11,maxF);
  if(Math.abs(car.speed)<0.04&&throttle===0) car.speed=0;
  const turnFactor=car.speed/(1+Math.abs(car.speed)*0.16);
  car.heading-=steer*turnFactor*0.62*dt*(ch.gripMul||1);        // تماسك
  /* ... نفس باقي الدالة بلا تغيير ... */
```

وداخل كتلتي التصادم:

```js
    car.speed*=(ch.wallBounce??-0.32);   // الحكيم -0.22 → ارتداد أخف
```

```js
      car.speed*=(ch.carCrashKeep??0.35); // الحكيم 0.5 → يحافظ على سرعته
```

> كل القيم الأخرى في `updateCarDrive` (الاصطدام بالسيارات، تدوير العجلات، الصوت، تحديث موقع اللاعب) تبقى كما هي حرفيًا.

---

## 8) الرؤية الليلية — `updateSky` + هالة الواجهة

### 8.1 استبدال سطر التعريض الحالي

```js
/* [14] الرؤية الليلية: تعريض أعلى + ضباب أبعد + إضاءة محيطة أقوى.
   خارج شخصية الليل تبقى القيمة 1.12 حرفيًا كما كانت. */
const ch=charCfg();
const nightEye=ch.ability==='nightvision';
renderer.toneMappingExposure=nightEye?1.12+night*(ch.nightExposure??0.55):1.12;
if(nightEye&&night>0.02){
  state.scene.fog.far=Math.max(state.scene.fog.far, lerp(theme.fogFar, ch.nightFog??340, night));
  state.hemi.intensity*=(ch.lightMul||1);
}
```

> `theme` معرّف في أول `updateSky` بالفعل. لا تضع هذا قبل حساب `fog` الأصلي وإلا ستُلغى القيمة.

### 8.2 هالة HUD (اختياري لكنه يبيع القدرة بصريًا)

**HTML:** أضف داخل `#gameUI` بجوار `#vignetteNitro`:

```html
<div id="nightGlow"></div>
```

**CSS:**

```css
/* [14] هالة الرؤية الليلية — تظهر فقط لبطل «ساهر» */
#nightGlow{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .8s;
  box-shadow:inset 0 0 170px 60px rgba(34,211,238,.14)}
body.char-night #nightGlow{opacity:1}
```

**JS:** `syncCharacterClass()` (قسم 5.3) يضيف/يزيل `char-night` على `body`، وهي تُنادى من `renderCharacters` ومن `playWorld` بعد تطبيق `cfg.character`:

```js
/* داخل playWorld بعد كتلة if(cfg){...}else{...} وقبل showLoading */
syncCharacterClass();
```

---

## 9) المظهر البصري لكل بطل

**القاعدة:** لا تلمس `makeHumanoid` نفسها (المرة والمشاة يستخدمونها). كل الإكسسوارات تُبنى فوقها في دالة واحدة، مع إبقاء عقد `P.cape` كما هو.

### 9.1 دالة الإكسسوارات (تُضاف قرب `makeHumanoid`)

```js
/* ============================================================
   [14] مظهر الأبطال: إضافات فوق makeHumanoid دون تغيير توقيعها.
   تُرجع العباءة إن وُجدت حتى يبقى حقل P.cape كما هو.
============================================================ */
function buildPlayerExtras(h,key){
  const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:0.7});
  const glow=(c,intensity=2.2)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:intensity,roughness:0.4});
  let cape=null;

  if(key==='flyer'){
    /* عباءة + نظارة طيّار + زعانف كتف */
    cape=new THREE.Mesh(new THREE.BoxGeometry(0.66,1.05,0.07),mat(0xb91c1c));
    cape.position.set(0,1.2,-0.31); cape.rotation.x=0.22; cape.castShadow=true; h.body.add(cape);
    const frame=mat(0x1f2937), lens=glow(0x7dd3fc,1.1);
    [-0.11,0.11].forEach(x=>{
      const rim=new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,0.045,12),frame);
      rim.rotation.x=Math.PI/2; rim.position.set(x,0.27,0.24); h.headG.add(rim);
      const gl=new THREE.Mesh(new THREE.CircleGeometry(0.052,12),lens);
      gl.position.set(x,0.27,0.266); h.headG.add(gl);
    });
    [-1,1].forEach(s=>{
      const fin=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.34,5),mat(0xf97316));
      fin.position.set(s*0.34,1.45,-0.18); fin.rotation.z=s*1.25; fin.rotation.x=-0.5; h.body.add(fin);
    });
  }
  else if(key==='magnet'){
    /* حقيبة + هوائي متوهج + شعار حدوة مغناطيس على الصدر */
    const pack=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.62,0.26),mat(0x2563eb));
    pack.position.set(0,1.32,-0.3); pack.castShadow=true; h.body.add(pack);
    const ant=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,0.34,6),mat(0x1e3a8a));
    ant.position.set(0.14,1.78,-0.3); h.body.add(ant);
    const tip=new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8),glow(0x22d3ee,2.4));
    tip.position.set(0.14,1.98,-0.3); h.body.add(tip);
    const horse=new THREE.Mesh(new THREE.TorusGeometry(0.11,0.032,8,16,Math.PI),glow(0x22d3ee,1.8));
    horse.position.set(0,1.4,0.25); horse.rotation.z=Math.PI; h.body.add(horse);
    [-0.11,0.11].forEach(x=>{
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.032,0.08,8),mat(x<0?0xef4444:0x3b82f6));
      leg.position.set(x,1.33,0.25); h.body.add(leg);
    });
  }
  else if(key==='runner'){
    /* عصابة رأس + برق على الصدر + نعل متوهج */
    const band=new THREE.Mesh(new THREE.CylinderGeometry(0.29,0.29,0.13,14),mat(0xfacc15));
    band.position.y=0.36; h.headG.add(band);
    const boltMat=glow(0xfacc15,1.6);
    const b1=new THREE.Mesh(new THREE.BoxGeometry(0.055,0.19,0.03),boltMat);
    b1.position.set(0.03,1.42,0.25); b1.rotation.z=0.42; h.body.add(b1);
    const b2=new THREE.Mesh(new THREE.BoxGeometry(0.055,0.19,0.03),boltMat);
    b2.position.set(-0.02,1.28,0.25); b2.rotation.z=0.42; h.body.add(b2);
    [h.legL,h.legR].forEach(l=>{
      const sole=new THREE.Mesh(new THREE.BoxGeometry(0.26,0.05,0.38),glow(0x22c55e,1.4));
      sole.position.set(0,-0.95,0.06); l.add(sole);
    });
  }
  else if(key==='acrobat'){
    /* حقيبة قفزات + كرتا طاقة + أساور معصم */
    const pack=new THREE.Mesh(new THREE.BoxGeometry(0.46,0.54,0.24),mat(0xf97316));
    pack.position.set(0,1.3,-0.29); pack.castShadow=true; h.body.add(pack);
    const b1=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),glow(0xec4899,1.2));
    b1.position.set(-0.12,1.62,-0.29); h.body.add(b1);
    const b2=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),glow(0x22d3ee,1.2));
    b2.position.set(0.14,1.58,-0.29); h.body.add(b2);
    [h.armL,h.armR].forEach((a,i)=>{
      const band=new THREE.Mesh(new THREE.CylinderGeometry(0.115,0.115,0.07,10),mat(i?0x22d3ee:0xec4899));
      band.position.y=-0.38; a.add(band);
    });
  }
  else if(key==='night'){
    /* قناع + عيون متوهجة + وشاح + هلال على الصدر */
    const mask=new THREE.Mesh(new THREE.SphereGeometry(0.29,16,10,0,Math.PI*2,0,Math.PI*0.5),mat(0x0b1220));
    mask.position.set(0,0.23,-0.02); mask.rotation.x=-0.18; h.headG.add(mask);
    const eyeM=glow(0x22d3ee,3);
    [-0.1,0.1].forEach(x=>{
      const e=new THREE.Mesh(new THREE.SphereGeometry(0.045,8,8),eyeM);
      e.position.set(x,0.22,0.25); h.headG.add(e);
    });
    const scarf=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.27,0.3,12),mat(0x0f172a));
    scarf.position.y=-0.12; h.headG.add(scarf);
    const moon=new THREE.Mesh(new THREE.TorusGeometry(0.08,0.024,8,14,Math.PI*1.25),glow(0x7dd3fc,1.6));
    moon.position.set(0,1.4,0.25); moon.rotation.z=0.6; h.body.add(moon);
  }
  else{
    /* «الحكيم»: تاج ذهبي + نجمة صدر + حقيبة جلدية */
    const crown=new THREE.Mesh(new THREE.CylinderGeometry(0.285,0.29,0.09,14),mat(0xf5b942));
    crown.position.y=0.38; h.headG.add(crown);
    const star=new THREE.Mesh(new THREE.OctahedronGeometry(0.085,0),glow(0xf5b942,1.5));
    star.position.set(0,1.4,0.25); h.body.add(star);
    const pack=new THREE.Mesh(new THREE.BoxGeometry(0.48,0.58,0.24),mat(0x8a6b42));
    pack.position.set(0,1.3,-0.29); pack.castShadow=true; h.body.add(pack);
  }
  return cape;
}
```

### 9.2 الدمج داخل كتلة `/* ----- player ----- */`

احذف سلسلة `if/else` القديمة (من `const accMat...` حتى آخر `else{...}`) واستبدلها بسطرين:

```js
    const h=makeHumanoid(ch.shirt,ch.pants,0xe8b48c,ch.cap);
    const cape=buildPlayerExtras(h,state.character);   // [14] مظهر كل بطل
```

> الباقي في الكتلة (الموضع، `state.player={...}`, الكاميرا) يبقى كما هو حرفيًا.

**ميزانية الأداء:** كل بطل يضيف بين 4 و9 مجسمات صغيرة فقط (كلها Geometry بسيطة) مرة واحدة عند بناء العالم، بلا أي تخصيص لكل إطار. لا ظلال إلا على العباءة والحقيبة.

---

## 10) معاينة فورية في القائمة (اختياري — المرحلة 4)

الوضع الحالي: الاختيار يضبط `state.forceRebuild=true` فقط، فتظهر الشخصية الجديدة عند بدء العالم التالي. إن أردت أن يتغير النموذج في خلفية القائمة فورًا:

```js
/* [14-اختياري] إعادة بناء نموذج اللاعب فور الاختيار — في القائمة فقط.
   لا تُنادَ أبدًا أثناء اللعب أو القيادة. */
function rebuildPlayerModel(){
  if(!state.player||!state.scene||state.mode!=='menu') return;
  const old=state.player;
  state.scene.remove(old.group);
  old.group.traverse(o=>{
    if(!o.isMesh) return;
    o.geometry?.dispose?.();
    if(Array.isArray(o.material)) o.material.forEach(m=>m.dispose?.());
    else o.material?.dispose?.();
  });
  const ch=charCfg();
  const h=makeHumanoid(ch.shirt,ch.pants,0xe8b48c,ch.cap);
  const cape=buildPlayerExtras(h,state.character);
  h.group.position.copy(old.pos);
  h.group.rotation.y=old.yaw;
  state.scene.add(h.group);
  state.player={...h,cape,pos:h.group.position,
    vy:old.vy,grounded:old.grounded,walkPhase:old.walkPhase,
    speedNow:old.speedNow,jumps:old.jumps||0,spacePrev:old.spacePrev||false,yaw:old.yaw};
}
```

> **تحذير:** هذا يعيد بناء النموذج فقط وليس العالم. لا تنادِه إذا كان `state.currentCar` غير فارغ. الدالة أعلاه تتوقف تلقائيًا خارج وضع القائمة.

---

## 11) لمسات الجويسي (اختيارية)

```js
/* [14] شقلبة القفزة الثانية للقافز — تُضاف في نهاية كتلة القفز */
if(P.airFlip>0){
  P.airFlip=Math.max(0,P.airFlip-dt);
  P.body.rotation.x=(1-P.airFlip/0.34)*Math.PI*2;
}else if(P.body.rotation.x!==0) P.body.rotation.x=0;
```

```js
/* [14] أثر انزلاق شاهين — خفيف جدًا (جزيئتان) */
if(ch.ability==='glide'&&spaceDown&&!P.grounded&&P.vy<=-1.0&&Math.random()<dt*20)
  burst(new THREE.Vector3(P.pos.x,P.pos.y+1,P.pos.z),0xf97316,2,0.8);
```

```css
/* [14] لمعة سريعة على بطاقة البطل المختارة */
.charCard.active .charAvatar{animation:charPop .45s cubic-bezier(.22,1.4,.36,1)}
@keyframes charPop{0%{transform:scale(.7) rotate(-14deg)}100%{transform:none}}
```

---

## 12) منع أي كسر — قائمة تحقق صارمة

1. **لا تغيّر مفاتيح `CHARACTERS` الستة** (`hero/runner/acrobat/magnet/flyer/night`) — كود يفحص `state.character==='magnet'` و`'night'` بالاسم.
2. **لا تغيّر مفتاح الحفظ `owg_char`** — تغييره يمحو اختيار كل اللاعبين الحاليين.
3. **`hero.ability`** هي التغيير الوحيد من `'none'` إلى `'balance'`؛ لا كود يفحص `'none'`. للتراجع: أعدها `'none'` واحذف الحقول الرقمية.
4. **كل حقل جديد يُقرأ بـ `||` أو `??`** مع القيمة القديمة حرفيًا. حذف الحقل = السلوك الأصلي.
5. **حافظ على سلسلة `lowGravity`** في القفز والجاذبية (`?1.3:1` و`?0.6:1`) — موجودة حاليًا لكواكب الفضاء.
6. **حافظ على ترتيب `updateGems`:** السحب أولًا، ثم المسافة، ثم الجمع.
7. **القيم الافتراضية للجمع تبقى `3.1` سيارة و`2.1` قدمًا** عند غياب المكافأة.
8. **سطر التعريض غير الليلي يبقى `1.12` حرفيًا.**
9. **عقد `P.cape`:** `buildPlayerExtras` تُرجع العباءة أو `null`، و`updatePlayerFoot` يستمر بفحص `if(P.cape)`.
10. **شكل كائن اللاعب:** يجب أن يبقى `{...h, cape, pos, vy, grounded, walkPhase, speedNow, jumps, spacePrev, yaw}` لأن `resetRunState` و`updatePlayerFoot` و`updateCamera` تعتمد عليه.
11. **`makeHumanoid` لا تُمَس** — يتشاركها المارة.
12. **لا تُكرر مستمعات النقر:** `renderCharacters` يعيد بناء العناصر في كل مرة، فلا تضف مستمعًا على `#charGrid` نفسها بالإضافة إلى مستمع البطاقة.
13. **لا تنادِ `renderCharacters()` أو `rebuildPlayerModel()` داخل حلقة `animate`.**
14. **`rebuildPlayerModel` في وضع القائمة فقط** وليس أثناء امتلاك سيارة.
15. **لا تتخلص من مواد مشتركة** (سيارات/مبانٍ/سماء) عند حذف نموذج اللاعب القديم — فقط شجرة `old.group`.
16. **RTL:** استخدم `inset-inline-*` و`text-align:start`، ولا تضف `letter-spacing` على نص عربي.
17. **الموبايل:** `#tJump` مربوط بـ `bindHold('Space')`، لذا القفزة المزدوجة (نقرتان) والانزلاق (استمرار الضغط) يعملان لمسيًا بلا أزرار جديدة.
18. **`color-mix`** مدعوم في المتصفحات الحديثة، والقاعدة الأصلية للحدود والخلفية تبقى قبلها كـ fallback.
19. **`localStorage`** داخل `try/catch` دائمًا.
20. **`prefers-reduced-motion`:** القاعدة العامة الحالية في الملف تُوقف الحركات؛ لا تكتب CSS بـ `!important` يكسرها.

---

## 13) خطة التحقق والاختبار

### 13.1 اختبار قبول لكل بطل

| البطل | على الأقدام | في السيارة | شرط النجاح |
|---|---|---|---|
| الحكيم | قفزة عادية، جاذبية أخف قليلًا | نيترو يتجدد بسرعة 1.45×، اصطدام جدار أخف، تصادم سيارة يحتفظ بـ 50% | السقوط لا يخترق الأرض، والقيم الافتراضية عند حذف الحقول |
| البرق | جري أسرع بـ 1.42× | تسارع 1.34×، سرعة قصوى +6%، نيترو يدوم أطول | لا يتجاوز سقف `clamp` ولا سرعة غير طبيعية عند الرجوع |
| قافز السحاب | قفزتان، الثانية 0.94 من الأولى | فرملة يدوية أقوى، توجيه أرشق | إعادة تعيين `P.jumps` عند الهبوط، ولا قفزة ثالثة |
| القطب | جوهرة على 10م تنجذب | نصف قطر الجمع 4.3 في السيارة، كومبو 9 ثوانٍ | لا تنجذب الجواهر المجموعة، ولا يعمل السحب في القائمة |
| شاهين | إمساك Space أثناء السقوط → `vy=-1.5` ودفع 7.6 | مقاومة أقل | يعمل الهبوط عاديًا بعد الإفلات، ولا تعليق في الهواء |
| ساهر | تعريض ليلي 1.67 بدل 1.57 | مدى ضباب أطول | لا تغيير على النهار أو على بقية الأبطال |

### 13.2 اختبارات انحدار (بعد الدمج)

- افتح كل عالم من العوالم الثمانية + عالم عشوائي + عالم مخصص، وشغّل كل بطل في كل نوع أرض (`groundY` تختلف: الكثبان والمياه).
- جرّب عالمًا منخفض الجاذبية (`lowGravity`): يجب أن تبقى مضاعفات القفز والجاذبية الخاصة به فوق مضاعفات البطل.
- جرّب الموبايل (لمسات + عرض رأسياً) والكمبيوتر.
- تأكد من عدم ظهور أخطاء في الـ console، ومن بقاء 60fps (لا مجسمات جديدة في الحلقة).
- اختبر ركوب سيارة والخروج منها بعد تغيير البطل عبر عالم مخصص (`#cwChar`) ثم الرجوع للقائمة.

### 13.3 تشخيص سريع في الـ console

```js
/* اطبع معاملات كل بطل للمقارنة */
console.table(Object.fromEntries(Object.entries(CHARACTERS).map(([k,c])=>({
  key:k, ability:c.ability, speed:c.speedMul||1, jump:c.jumpMul||1,
  car:c.carMul||1, magnet:c.magnetR||0, glide:c.glideSpeed||0
}))));
```

---

## 14) مراحل التسليم

1. **المرحلة 1 (S):** `CHARACTERS` v2 + `charCfg()` + بطاقات الأبطال الجديدة + حفظ/استعادة + مزامنة `#cwChar`.
2. **المرحلة 2 (S):** الحركة (قفزة مزدوجة، انزلاق، توازن) + المغناطيس/الكومبو + القيادة + الرؤية الليلية.
3. **المرحلة 3 (M):** `buildPlayerExtras` ودمجها في كتلة اللاعب.
4. **المرحلة 4 (اختياري):** المعاينة الفورية، الشقلبة، أثر الانزلاق، لمعة البطاقة.

**معيار «لا كسر»:** بعد المرحلة 1 فقط، يجب أن تعمل اللعبة كما هي تمامًا إذا لم يُنفَّذ أي مقتطف من المراحل 2–4 (كله إضافي).

---

## 15) ملحق: خريطة نقاط اللمس

| الدالة / المقطع | ما يُضاف |
|---|---|
| `const CHARACTERS` | استبدال الكائن بالقيم v2 (نفس المفاتيح) |
| بعد `CHARACTERS` | `function charCfg()` |
| `renderCharacters` | الاستبدال الكامل (قسم 5.3) + `syncCharacterClass` |
| `UI wiring` | أزرار `#charPlayBtn` و`#charRandomBtn` |
| `Init` | `syncCharacterClass()` بعد `renderCharacters()` |
| `exitToMenu` | `renderCharacters()` لمزامنة الشبكة |
| `playWorld` | `syncCharacterClass()` بعد تطبيق `cfg.character` |
| `updatePlayerFoot` | كتلة القفز/الجاذبية/الانزلاق (قسم 6.2) |
| `updateGems` | `const ch=charCfg()` + السحب + `collectR` |
| `collectGem` | نافذة الكومبو |
| `updateCarDrive` | `ch` + التسارع/السرعة/النيترو/التوجيه/الفرامل/الاحتكاك/التصادم |
| `updateSky` | التعريض والضباب والإضاءة (قسم 8.1) |
| `/* ----- player ----- */` | استبدال سلسلة الإكسسوارات بـ `buildPlayerExtras` |
| `#gameUI` | `<div id="nightGlow"></div>` |
| نهاية `<style>` | كل قواعد CSS الجديدة |
| نهاية السكربت (اختياري) | `rebuildPlayerModel` |

> كل المقتطفات مستقلة: يمكنك دمج الفقرات التي تريدها فقط، بالترتيب الذي يناسبك. أعِد الاختبار بعد كل مقطع.
