# 45 — الحفظ والإنجازات ومشاركة العالم والمعرض | العوالم المفتوحة

> **وكيل 10/10** — وثيقة تصميم + كود جاهز للدمج. **لم أعدّل `index.html`**؛ كل ما هنا إضافي (additive) ويُدمج داخل `<script type="module">` نفسه دون حذف أو إعادة تسمية أي دالة قائمة.
>
> **مهم:** `index.html` يُعدَّل من عدة وكلاء بالتوازي، لذلك **أرقام الأسطر تتغير باستمرار**. اعتمد دائمًا على **أسماء الدوال والمقاطع** (`saveBest`، `getBest`، `bestKey`، `owg_char`، `playWorld`، `collectGem`، `showWin`، `toggleCar`، `buildWorld`، `randomWorldConfig`، `const state = {`، `#pauseMenu`…) وابحث عنها بـ `Ctrl+F` قبل الدمج.

---

## المحتويات

1. [الملخص التنفيذي والأولويات](#1-الملخص-التنفيذي-والأولويات)
2. [خط الأساس الحالي: ماذا يوجد فعلًا؟](#2-خط-الأساس-الحالي-ماذا-يوجد-فعلًا)
3. [مبادئ التصميم](#3-مبادئ-التصميم)
4. [مفاتيح التخزين ومخطط البيانات](#4-مفاتيح-التخزين-ومخطط-البيانات)
5. [3 خانات حفظ + تصدير/استيراد JSON](#5-3-خانات-حفظ--تصديراستيراد-json)
6. [نظام الإنجازات والشارات](#6-نظام-الإنجازات-والشارات)
7. [مشاركة العالم برابط البذرة `?seed=`](#7-مشاركة-العالم-برابط-البذرة-seed)
8. [معرض اللقطات](#8-معرض-اللقطات)
9. [الكود الجاهز للدمج](#9-الكود-الجاهز-للدمج)
10. [خطوات الدمج والتحقق](#10-خطوات-الدمج-والتحقق)
11. [ملاحظات التوافق مع `owg_best_*` و`owg_char`](#11-ملاحظات-التوافق-مع-owg_best_-وowg_char)
12. [الأداء والأمان والخصوصية](#12-الأداء-والأمان-والخصوصية)
13. [خطة التنفيذ والاختبار](#13-خطة-التنفيذ-والاختبار)
14. [أفكار لاحقة](#14-أفكار-لاحقة)

---

## 1) الملخص التنفيذي والأولويات

اللعبة اليوم تحفظ **أفضل نتيجة لكل عالم** و**الشخصية المختارة** فقط، ولا تملك خانات حفظ، ولا إنجازات، ولا طريقة لمشاركة عالم عشوائي مع صديق، ولا معرض صور. هذه الوثيقة تضيف أربعة أنظمة مترابطة في كتلة واحدة:

1. **3 خانات حفظ** مع حفظ تلقائي للخانة المفعّلة، وتصدير/استيراد **JSON** لكل خانة أو للكل.
2. **12 إنجازًا وشارة** بدرجات (برونزي/فضي/ذهبي/أسطوري) مع إشعارات فورية وشبكة شارات في الواجهة.
3. **مشاركة العالم برابط بذرة**: `?seed=...` يفتح نفس العالم حرفيًا (البذرة تحكم توليد العالم كله في `buildWorld`)، مع `?w=` لحمولة دقيقة و`?world=` للعوالم الجاهزة.
4. **معرض لقطات بسيط**: التقاط إطار اللعبة من الـ canvas، ختم اسم العالم والنقاط، حفظ محلي، تنزيل/حذف.

بالإضافة إلى ذلك — لدعم إنجاز **«هروب من الشرطة»** الذي لا يوجد له نظام حاليًا — الكود يتضمن **مطاردة شرطة خفيفة**: تصطدم بسيارة مدنية بسرعة → نجوم مطاردة → سيارة شرطة تلاحقك → إفلات 12 ثانية بعيدًا = إنجاز ومكافأة.

### جدول الأولويات

| # | العمل | الأثر | الجهد | المخاطرة |
|---|---|---|---|---|
| 1 | تخزين آمن + نظام الإنجازات | 5 | S | منخفضة |
| 2 | 3 خانات حفظ + حفظ تلقائي | 5 | M | منخفضة |
| 3 | تصدير/استيراد JSON مع تحقق | 5 | M | متوسطة |
| 4 | `?seed=` و`?world=` ومشاركة الرابط | 5 | S | منخفضة |
| 5 | معرض اللقطات (التقاط + تنزيل + حذف) | 4 | M | متوسطة |
| 6 | مطاردة الشرطة وإنجاز الهروب | 4 | M | متوسطة |
| 7 | واجهة اللوحة (تبويبات + حقن الأزرار) | 4 | M | منخفضة |
| 8 | إشعارات الشارات المتحركة | 3 | S | صفر |

**الحزمة السريعة (أعلى أثر في أقل وقت):** 1 + 2 + 4 = حفظ ومشاركة وإنجازات أساسية دون معرض ولا مطاردة.

---

## 2) خط الأساس الحالي: ماذا يوجد فعلًا؟

متحقق من الكود الحالي (أسماء المرتكزات للبحث):

| النظام | الوضع الحالي | المرتكز |
|---|---|---|
| الحالة العامة | كائن `state` واحد فيه `mode`, `themeKey`, `score`, `collected:Set`, `combo`, `worldSeed`, `customCfg`, `character`, `currentCar`, `cars`, `traffic`, `gems`… | `const state = {` |
| أفضل نتيجة | `saveBest()` يكتب `owg_best_<themeKey>` أو `owg_best_custom_<hashSeed(id)>` فقط إن كانت النقاط أعلى من السابقة | `bestKey`, `saveBest`, `getBest` |
| قراءة النتائج | `getBest(k)` يضيف البادئة `owg_best_`، و`updateBestLabels()` يحدّث `[data-best-for]` (4 بطاقات فقط حاليًا) | `getBest`, `updateBestLabels` |
| الشخصية | تُحفظ في `owg_char` عند الضغط على بطاقة، وتُقرأ عند الإقلاع فقط | `renderCharacters`, `try{ state.character=localStorage…` |
| الحفظ | `localStorage` مستخدم فقط لهذين المفتاحين — لا خانات ولا تصدير | `owg_best_`, `owg_char` |
| تدفق اللعب | `playWorld(themeKey,cfg)` يبني العالم ويصفّر `state.score` ويخفي الواجهات ثم `state.mode='game'` | `playWorld` |
| عشوائية العالم | `buildWorld` يستبدل `Math.random` بـ `mulberry32(hashSeed(state.worldSeed))` مؤقتًا عند وجود بذرة → **نفس البذرة = نفس العالم** | `buildWorld` |
| إعداد العالم العشوائي | `randomWorldConfig(seed)` حتمي بالكامل (نفس البذرة تعطي نفس الاسم والبيئة والجواهر…) | `randomWorldConfig`, `hashSeed` |
| الواجهات | `.overlay` + `.modal` + سمة `hidden`؛ `#loading`, `#pauseMenu`, `#winMenu`, `#worldMenu`, `#createMenu`, `#bigMapMenu` | `pauseGame`, `openWorldMenu` |
| السفر الفضائي | بوابات في العوالم الفضائية فقط؛ `travelTo(key)` يسافر إلى العالم الهدف | `travelTo`, `state.portals` |
| الشرطة | سيارات شرطة موجودة كمركبات قابلة للقيادة (`makeCar(...,'police')`) مع أضواء وامضة — **لا يوجد نظام مطاردة أو مطلوب** | `makeCar`, `state.policeLights` |
| معالجة الرابط | **لا يوجد أي استخدام لـ `location.search` أو `URLSearchParams`** في الملف | — |
| لقطات الشاشة | لا يوجد أي نظام لقطات أو معرض | — |

**الخلاصة التشخيصية:** البنية مهيأة تمامًا: كائن حالة مركزي، وواجهات overlay موحّدة، وحفظ محلي بسيط، وعالم حتمي بالبذرة. الناقص هو **طبقة حفظ موسّعة** و**واجهة إنجازات/معرض** و**قراءة رابط البذرة**. لا نلمس أي منطق قائم؛ نضيف فوقه فقط.

---

## 3) مبادئ التصميم

1. **صفر تعديل على المنطق الأساسي.** الكود يلفّ الدوال القائمة (إسناد جديد لنفس الاسم) بدل نسخها أو تعديلها، لذا يمكن حذفه بالكامل ليعود اللعبة إلى ما كانت عليه.
2. **المفاتيح القديمة مقدّسة.** `owg_best_*` و`owg_char` تبقى المصدر الحي الذي تقرأ منه اللعبة. الخانات تنسخها وتستعيدها فقط عند طلب المستخدم الصريح (تحميل/استيراد).
3. **الحفظ المحلي فقط.** لا خادم ولا حساب، مع `try/catch` حول كل قراءة/كتابة (كما يفعل الكود الحالي).
4. **الإصدارات (versioning).** كل مفتاح جديد يحتوي `v:1` حتى تُمكِن الترحيل المستقبلي دون كسر الحفظ.
5. **التحقق قبل الاستعادة.** أي ملف مستورد أو رابط بذرة هو مدخل غير موثوق: تنظيف (sanitize) كامل للحقول والمفاتيح قبل لمس `localStorage` أو `playWorld`.
6. **RTL أولًا.** كل الواجهة عربية وترث `dir="rtl"` من `<html>`، وأزرار اللمس ≥ 44px.
7. **الأداء أولًا.** حلقة `requestAnimationFrame` واحدة خفيفة، لا تُنشئ شيئًا في كل إطار، والالتقاط يحدث عند الطلب فقط.
8. **لا يظهر شيء في `index.html`.** كل الواجهة والأنماط تُحقن من JS (`<style>` + overlay) فيبقى الملف الأصلي نظيفًا.

---

## 4) مفاتيح التخزين ومخطط البيانات

### 4.1 الخريطة الكاملة

| المفتاح | النوع | من يكتبه؟ | الغرض |
|---|---|---|---|
| `owg_best_<theme>` / `owg_best_custom_<hash>` | نص رقمي | الكود الأصلي (ونحن نستعيده عند التحميل) | أفضل نتيجة لكل عالم — **يبقى كما هو** |
| `owg_char` | نص | الكود الأصلي (ونحن نستعيده عند التحميل) | الشخصية المختارة — **يبقى كما هو** |
| `owg_saves_v1` | JSON | نظام 45 | 3 خانات + الخانة المفعّلة |
| `owg_ach_v1` | JSON | نظام 45 | الإنجازات المفتوحة وإحصاءات العمر |
| `owg_gallery_v1` | JSON | نظام 45 | لقطات المعرض (حد أقصى 8) |

### 4.2 مخطط `owg_saves_v1`

```json
{
  "v": 1,
  "active": 1,
  "slots": {
    "1": {
      "name": "الخانة 1",
      "savedAt": 1766000000000,
      "summary": {
        "character": "ninja", "charName": "نينجا الظل",
        "achievements": 4, "bestScores": 12, "gems": 140, "worlds": 7,
        "lastWorld": "مدينة الشمس"
      },
      "data": {
        "at": 1766000000000,
        "character": "ninja",
        "best": { "owg_best_city": "1300", "owg_best_custom_3748455866": "900" },
        "achievements": { "v": 1, "unlocked": { "first_world": 1765 } , "stats": {} },
        "world": { "themeKey": "city", "seed": null, "cfg": null, "at": 1765 }
      }
    },
    "2": {}, "3": {}
  }
}
```

### 4.3 مخطط `owg_ach_v1`

```json
{
  "v": 1,
  "unlocked": { "first_world": 1766000000000, "gems_100": 1766000100000 },
  "stats": {
    "gems": 128, "wins": 2, "spaceTrips": 3, "policeEscapes": 1,
    "carsDriven": 9, "maxCombo": 5, "bestScore": 1450, "shots": 2,
    "worlds": { "city": 4, "night": 1, "custom:عالمي-42": 2 }
  }
}
```

### 4.4 مخطط `owg_gallery_v1`

```json
{ "v": 1, "shots": [
  { "id": "s1766000200000", "at": 1766000200000, "world": "مدينة الشمس",
    "img": "data:image/jpeg;base64,/9j/4AAQSkZJRg…" }
] }
```

> **حجم متوقع:** الخانات والإنجازات أقل من 30KB عادةً. المعرض هو الأكبر: لقطة 560px بجودة 0.72 ≈ 30–60KB، أي 8 لقطات ≈ 480KB كحد أقصى — آمن داخل حد `localStorage` (~5MB).

---

## 5) 3 خانات حفظ + تصدير/استيراد JSON

### 5.1 السلوك

- **3 خانات** مستقلة، كل خانة لقطة كاملة للملف الشخصي: الشخصية + كل مفاتيح `owg_best_*` + الإنجازات والإحصاءات + آخر عالم لُعب (لإعادة فتحه بنفس البذرة).
- **الخانة المفعّلة** (بشارة «حفظ تلقائي») تُحدَّث بعد كل حدث مهم: دخول عالم، جمع جوهرة، فوز، إنجاز جديد، تغيير شخصية — بتأجيل 900ms لتجميع التغييرات.
- **الحفظ اليدوي** يفعّل الخانة فورًا. **التحميل** يستعيد المفاتيح القديمة ثم يفتح آخر عالم محفوظ (بنفس البذرة إن كان مخصصًا).
- **التصدير** ملف JSON قابل للنقل بين الأجهزة. **الاستيراد** يتحقق من كل حقل قبل الكتابة، ويستبدل الخانات أو يدمجها (حسب تأكيد المستخدم).

### 5.2 قواعد التوافق أثناء الاستعادة

```
1) احذف كل مفاتيح owg_best_* الحالية
2) أعد كتابة مفاتيح owg_best_* المحفوظة في الخانة كما هي (بدون إعادة حساب)
3) اكتب owg_char ثم state.character = المحفوظة
4) renderCharacters() + updateBestLabels()  ← واجهة اللعبة تقرأ الحالة لا التخزين
5) state.forceRebuild = true قبل playWorld  ← لإعادة بناء العالم حتى لو نفس themeKey
```

النقطة (2) مهمة: مفتاح أفضل نتيجة لعالم مخصص هو `owg_best_custom_<hashSeed(id)>` والهاش غير قابل للعكس، لكن الخانة تحفظ **المفتاح نفسه كاملًا** مع قيمته، لذا تستعيده حرفيًا. والنقطة (4) مهمة: الكتابة في `localStorage` وحدها لا تحدّث الواجهة الحالية.

### 5.3 الاستيراد الآمن

ملف الاستيراد مدخل غير موثوق. لذلك:

- الحد الأقصى لحجم الملف **2MB**.
- المفاتيح المسموح بكتابتها: `owg_best_*` فقط (وليس أي مفتاح آخر) — منع حقن مفاتيح.
- القيم: أرقام نصية فقط (`/^\d+$/`) بطول ≤ 12.
- الشخصية: يجب أن تكون مفتاحًا معروفًا في `CHARACTERS` وإلا `hero`.
- الإنجازات: تُقبل فقط معرّفات معروفة، والأرقام تُقصّ إلى حدود آمنة، والعوالم ≤ 200 مفتاح.
- عالم الخانة المخصص: يُمر عبر `owgSanitizeCfg` (قائمة بيضاء للحقول + حدود للأرقام).

---

## 6) نظام الإنجازات والشارات

### 6.1 الجدول الكامل

| # | المعرّف | الاسم | الشارة | الشرط |
|---|---|---|---|---|
| 1 | `first_world` | أول خطوة | 🌍 برونزي | دخول أي عالم |
| 2 | `first_car` | سائق أول مرة | 🚗 برونزي | ركوب سيارة وقيادتها |
| 3 | `photographer` | مصور العوالم | 📸 برونزي | أول لقطة في المعرض |
| 4 | `gems_100` | صائد الجواهر | 💎 فضي | 100 جوهرة تراكمية |
| 5 | `first_space` | مسافر بين النجوم | 🚀 فضي | أول عالم فضائي أو بوابة سفر |
| 6 | `first_win` | إتمام المهمة | 🏆 فضي | جمع كل جواهر عالم |
| 7 | `score_1000` | ألف نقطة | 🔥 فضي | 1000 نقطة في جولة |
| 8 | `night_drive` | ساهر الليل | 🌃 فضي | اللعب في مدينة النيون |
| 9 | `combo_5` | كومبو خارق | ⚡ ذهبي | كومبو ×5 |
| 10 | `worlds_10` | مستكشف العوالم العشرة | 🧭 ذهبي | 10 عوالم مختلفة |
| 11 | `police_escape` | هروب من الشرطة | 🚨 ذهبي | الإفلات من مطاردة |
| 12 | `gems_500` | كنز الجواهر | 👑 أسطوري | 500 جوهرة |

> **لماذا 10 عوالم؟** `WORLD_LIST` الأساسية فيها 10 عوالم بالضبط (4 مدن/طبيعة + 6 فضاء/كواكب حسب الإصدار الحالي)، فأي لاعب يجرب كل الأجواء الأساسية يستحق الشارة. العوالم المخصصة تُحسب أيضًا بمفتاح `custom:<seed>` مختلف لكل بذرة.

### 6.2 كيف تُقاس؟

- **تراكمية عبر الجلسات** في `owg_ach_v1` (لا تُصفَّر مع `state.score` الذي يُصفَّر في كل `playWorld`).
- تُفحص عند الأحداث فقط (`check()` بعد كل حدث) وليس كل إطار.
- كل إنجاز له `progress(stats) → [الحالي، الهدف]` فيُعرض شريط التقدم في الواجهة حتى قبل فتحه.
- فتح الإنجاز يحفظ الطابع الزمني ويعرض إشعارًا متحركًا فوق كل شيء (`z-index` أعلى من الـ overlays).

### 6.3 مطاردة الشرطة (مصدر إنجاز «هروب من الشرطة»)

الكود الحالي لا يملك نظام «مطلوب». لذلك الكود المرفق يضيف طبقة صغيرة مستقلة:

1. **الاشتعال:** أثناء قيادة سيارة بسرعة > 8، إذا اقتربت من سيارة مدنية < 4.4م → حرارة +1 (بحد أقصى 6). الحرارة ترفع النجوم (1–3).
2. **المطاردون:** يُحوَّل أقرب عدد من سيارات `police` القائمة إلى مطاردين (تُزال من `state.traffic` وتُعلَّم `_owgChaser`، وتُضبط `isTraffic=true` مؤقتًا حتى لا تحركها `updateParkedCoast`؛ نحرّكها نحن).
3. **المطاردة:** المطارد يتوجه نحو اللاعب بسرعة قصوى 1.2×، بنفس `groundY` و`collideCircle` و`clampToWorld`.
4. **القبض:** مسافة < 5.2م → خسارة 150 نقطة وإعادة كل شيء.
5. **الهروب:** مسافة > 48م لمدة 12 ثانية → +250 نقطة، فتح الإنجاز، وإعادة المطاردة.

> يمكن إشعال المطاردة يدويًا من الكونسول: `window.OWG45.police.provoke()`، أو اختبار الإنجاز مباشرة: `window.OWG45.achievements.data.stats.policeEscapes=1; window.OWG45.achievements.check()`.

---

## 7) مشاركة العالم برابط البذرة `?seed=`

### 7.1 لماذا يعمل؟

في `buildWorld` يوجد:

```js
if(state.worldSeed!=null){ Math.random=mulberry32(hashSeed(String(state.worldSeed))); }
```

ثم تُستعاد `Math.random` الأصلية بعد بناء العالم. كل عشوائية العالم (المباني، الأشجار، السيارات المركونة، الجواهر، الكائنات…) تستهلك هذا المولّد، وبالتالي **نفس البذرة + نفس الإعدادات = نفس العالم تمامًا**. و`randomWorldConfig(seed)` حتمي أيضًا، فيكفي `?seed=abc` ليعيد توليد نفس الإعداد.

### 7.2 صيغ الرابط المدعومة

| الرابط | النتيجة |
|---|---|
| `?seed=abc` | `randomWorldConfig('abc')` → عالم عشوائي مطابق دائمًا |
| `?seed=abc&biome=island&gems=40&character=ninja` | نفس البذرة مع تجاوزات (تُقصّ إلى حدود آمنة) |
| `?seed=abc&w=<base64url>` | إعداد دقيق كامل (يُولَّد من زر المشاركة) — يتفوق على التجاوزات لكن البذرة تبقى `abc` |
| `?world=galaxy` | عالم جاهز من `WORLD_LIST` |

**ملاحظات:**
- البذرة تُقصّ إلى 64 حرفًا، والحمولة `w` إلى 12KB، وكل الحقول تُمر عبر قائمة بيضاء (`owgSanitizeCfg`) قبل `playWorld`.
- زر «مشاركة العالم» ينسخ الرابط. كما يُحدَّث شريط العنوان تلقائيًا عند دخول أي عالم (`history.replaceState`) ليصبح تحديث الصفحة إعادة فتح لنفس العالم؛ وبالخروج للقائمة يُنظَّف الرابط.
- الروابط العربية تعمل: `URLSearchParams` يتكفّل بالترميز.

### 7.3 تجربة سريعة

```
http://localhost:8000/?seed=عالمي-42
http://localhost:8000/?world=galaxy
```

---

## 8) معرض اللقطات

### 8.1 كيف تُلتقط الصورة؟

`renderer` منشأ بدون `preserveDrawingBuffer`، لذا قراءة الـ canvas بعد انتهاء الإطار ترجع صورة فارغة عادةً. الحيلة الآمنة:

```js
requestAnimationFrame(() => { /* يعمل بعد animate الذي رسم للتو في نفس الإطار */ });
```

حلقة `animate` تسجّل إطارها التالي في **بداية** كل إطار؛ فأي `requestAnimationFrame` نضيفه أثناء الإطار يُنفَّذ **بعد** رسم اللعبة في الإطار التالي وقبل تركيب الصفحة. حينها ننسخ `renderer.domElement` إلى canvas ثنائي الأبعاد بحجم صغير، نرسم ختمًا عربيًا (اسم العالم + النقاط + العلامة)، ثم `toDataURL('image/jpeg', 0.72)`.

### 8.2 الحدود

- **8 لقطات كحد أقصى**، كل واحدة 560px عرضًا بجودة 0.72.
- عند امتلاء المساحة: تُحذف الأقدم تلقائيًا ثم يُعاد الحفظ؛ وإن فشل يبقى المعرض في الذاكرة مع تحذير.
- التخزين محلي على الجهاز فقط. تنزيل اللقطة متاح من المعرض.
- الالتقاط متاح أثناء اللعب أو الإيقاف (المشهد يُرسم كل إطار حتى أثناء `paused`).
- `P` لالتقاط سريع، و`G` لفتح اللوحة.

---

## 9) الكود الجاهز للدمج

> **أين يُلصق؟** داخل `<script type="module">` نفسه، في نهايته بعد `animate();` وقبل `</script>` (أي بعد تهيئة اللعبة). الكود يلفّ الدوال القائمة عبر إسناد جديد لنفس الاسم، لذا لا يحتاج أي تعديل آخر. إن أردت دمجًا صريحًا بدل اللفّ، انظر القسم 10.

```js
/* ============================================================
   وكيل 10/10 — 45-saves-achievements
   الحفظ (3 خانات + JSON) • الإنجازات • مشاركة العالم • المعرض
   ------------------------------------------------------------
   كتلة واحدة داخل <script type="module"> في index.html.
   لا تعدّل أي كود قائم: تلفّ الدوال عبر إسناد جديد لنفس الاسم
   (playWorld, collectGem, showWin, toggleCar, exitToMenu).
   كل التخزين في localStorage بمفاتيح منفصلة:
     owg_saves_v1 / owg_ach_v1 / owg_gallery_v1
   ولا تمسّ owg_best_* أو owg_char إلا عند تحميل خانة صراحةً.
============================================================ */

/* ---------------- 0) ثوابت وأدوات عامة ---------------- */
const OWG45 = {
  SLOTS: 'owg_saves_v1', ACH: 'owg_ach_v1', GALLERY: 'owg_gallery_v1',
  SLOT_COUNT: 3, MAX_SHOTS: 8, SHOT_W: 560, SHOT_Q: 0.72, VERSION: 1
};

/* قراءة JSON آمنة: أي خطأ أو قيمة تالفة ترجع القيمة الافتراضية */
function owgRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v == null ? fallback : v;
  } catch (e) { return fallback; }
}
/* كتابة JSON آمنة (الوضع الخاص قد يمنع التخزين) */
function owgWrite(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (e) { console.warn('[OWG45] تعذّر الحفظ في localStorage:', key, e); return false; }
}
function owgNow() { return Date.now(); }
function owgNum(v, min, max, def) {
  v = Number(v);
  if (!isFinite(v)) return def;
  return Math.min(max, Math.max(min, v));
}
function owgStr(v, max) { return String(v == null ? '' : v).slice(0, max || 200); }
function owgEscapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function owgDateStamp() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
/* تنزيل نص كملف (يُستخدم لتصدير الحفظ) */
function owgDownload(name, text, mime) {
  try {
    const blob = new Blob([text], { type: (mime || 'application/json') + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { console.warn('[OWG45] فشل التنزيل', e); }
}

/* ---------------- 1) تعريفات الإنجازات ---------------- */
const OWG_TIER_NAMES = { bronze: 'برونزي', silver: 'فضي', gold: 'ذهبي', legend: 'أسطوري' };
function owgWorldsCount(stats) { return Object.keys((stats && stats.worlds) || {}).length; }

const OWG_ACHIEVEMENTS = [
  { id: 'first_world', name: 'أول خطوة', icon: '🌍', tier: 'bronze', desc: 'ادخل أي عالم لأول مرة',
    progress: s => [owgWorldsCount(s), 1] },
  { id: 'first_car', name: 'سائق أول مرة', icon: '🚗', tier: 'bronze', desc: 'اركب سيارة وقُدها',
    progress: s => [s.carsDriven, 1] },
  { id: 'photographer', name: 'مصور العوالم', icon: '📸', tier: 'bronze', desc: 'التقط أول لقطة في المعرض',
    progress: s => [s.shots || 0, 1] },
  { id: 'gems_100', name: 'صائد الجواهر', icon: '💎', tier: 'silver', desc: 'اجمع 100 جوهرة في مجموع جولاتك',
    progress: s => [s.gems, 100] },
  { id: 'first_space', name: 'مسافر بين النجوم', icon: '🚀', tier: 'silver', desc: 'ادخل عالمًا فضائيًا أو اعبر بوابة سفر',
    progress: s => [s.spaceTrips, 1] },
  { id: 'first_win', name: 'إتمام المهمة', icon: '🏆', tier: 'silver', desc: 'اجمع كل جواهر عالم كامل',
    progress: s => [s.wins, 1] },
  { id: 'score_1000', name: 'ألف نقطة', icon: '🔥', tier: 'silver', desc: 'اصل إلى 1000 نقطة في جولة واحدة',
    progress: s => [s.bestScore, 1000] },
  { id: 'night_drive', name: 'ساهر الليل', icon: '🌃', tier: 'silver', desc: 'العب في مدينة النيون الليلية',
    progress: s => [(s.worlds && s.worlds.night) || 0, 1] },
  { id: 'combo_5', name: 'كومبو خارق', icon: '⚡', tier: 'gold', desc: 'اجمع 5 جواهر متتالية للكومبو ×5',
    progress: s => [s.maxCombo, 5] },
  { id: 'worlds_10', name: 'مستكشف العوالم العشرة', icon: '🧭', tier: 'gold', desc: 'العب في 10 عوالم مختلفة',
    progress: s => [owgWorldsCount(s), 10] },
  { id: 'police_escape', name: 'هروب من الشرطة', icon: '🚨', tier: 'gold', desc: 'أفلت من مطاردة الشرطة',
    progress: s => [s.policeEscapes, 1] },
  { id: 'gems_500', name: 'كنز الجواهر', icon: '👑', tier: 'legend', desc: 'اجمع 500 جوهرة',
    progress: s => [s.gems, 500] },
];

function owgDefaultStats() {
  return { gems: 0, wins: 0, spaceTrips: 0, policeEscapes: 0, carsDriven: 0, maxCombo: 0, bestScore: 0, shots: 0, worlds: {} };
}

/* تنقية بيانات الإنجازات (من التخزين أو من ملف مستورد) */
function owgSanitizeAch(a) {
  const out = { v: 1, unlocked: {}, stats: owgDefaultStats() };
  if (!a || typeof a !== 'object') return out;
  if (a.unlocked && typeof a.unlocked === 'object') {
    for (const def of OWG_ACHIEVEMENTS) {
      if (a.unlocked[def.id]) out.unlocked[def.id] = owgNum(a.unlocked[def.id], 0, 9e15, owgNow());
    }
  }
  const s = (a.stats && typeof a.stats === 'object') ? a.stats : {};
  for (const k of Object.keys(out.stats)) {
    if (k === 'worlds') continue;
    out.stats[k] = Math.floor(owgNum(s[k], 0, 1e9, 0));
  }
  if (s.worlds && typeof s.worlds === 'object') {
    let i = 0;
    for (const k of Object.keys(s.worlds)) {
      if (i++ >= 200) break;
      out.stats.worlds[owgStr(k, 64)] = Math.floor(owgNum(s.worlds[k], 0, 1e6, 0));
    }
  }
  return out;
}

/* إشعار شارة عائم فوق كل الواجهات */
function owgAchToast(def) {
  let wrap = document.getElementById('owgAchToasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'owgAchToasts'; document.body.appendChild(wrap); }
  const el = document.createElement('div');
  el.className = 'owgAchToast tier-' + def.tier;
  el.innerHTML = '<span class="owgAchToastIcon">' + (def.icon || '🏅') + '</span>' +
    '<div><b>إنجاز جديد!</b><small>' + owgEscapeHTML(def.name) + '</small></div>';
  wrap.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4300);
}

const OWGAch = {
  data: (function () { return owgSanitizeAch(owgRead(OWG45.ACH, null)); })(),
  save() { owgWrite(OWG45.ACH, this.data); },
  done(id) { return !!this.data.unlocked[id]; },
  progressFor(def) {
    try {
      const p = def.progress(this.data.stats) || [0, 1];
      const cur = Math.max(0, Math.floor(Number(p[0]) || 0));
      const goal = Math.max(1, Math.floor(Number(p[1]) || 1));
      return [Math.min(cur, goal), goal];
    } catch (e) { return [0, 1]; }
  },
  unlock(id, silent) {
    if (this.data.unlocked[id] || !OWG_ACHIEVEMENTS.some(a => a.id === id)) return false;
    this.data.unlocked[id] = owgNow();
    this.save();
    const def = OWG_ACHIEVEMENTS.find(a => a.id === id);
    if (!silent && def) owgAchToast(def);
    return true;
  },
  /* يفحص كل الإنجازات ويفتح الجديد منها — يرجع عدد المفتوح */
  check() {
    let n = 0;
    for (const def of OWG_ACHIEVEMENTS) {
      if (this.data.unlocked[def.id]) continue;
      const p = this.progressFor(def);
      if (p[0] >= p[1] && this.unlock(def.id)) n++;
    }
    if (n) owgRefreshUI();
    return n;
  },
  /* دمج إنجازات ملف مستورد مع الحالي (الأعلى يفوز) */
  merge(other) {
    const o = owgSanitizeAch(other);
    for (const id in o.unlocked) if (!this.data.unlocked[id]) this.data.unlocked[id] = o.unlocked[id];
    const s = this.data.stats;
    for (const k of Object.keys(s)) {
      if (k === 'worlds') continue;
      s[k] = Math.max(s[k] || 0, o.stats[k] || 0);
    }
    for (const k in o.stats.worlds) s.worlds[k] = Math.max(s.worlds[k] || 0, o.stats.worlds[k]);
    this.save();
    this.check();
  }
};

/* ---------------- 2) المعرض ---------------- */
/* تنقية اللقطات: نقبل فقط صور data:image آمنة */
function owgSanitizeShots(arr) {
  const out = [];
  if (!Array.isArray(arr)) return out;
  for (const s of arr) {
    if (!s || typeof s.img !== 'string') continue;
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s.img)) continue;
    out.push({
      id: (owgStr(s.id, 40).replace(/[^A-Za-z0-9_-]/g, '') || ('s' + out.length)),
      at: owgNum(s.at, 0, 9e15, owgNow()),
      world: owgStr(s.world, 40),
      img: s.img
    });
    if (out.length >= OWG45.MAX_SHOTS) break;
  }
  return out;
}

const OWGGallery = {
  data: (function () {
    const d = owgRead(OWG45.GALLERY, null) || {};
    return { v: 1, shots: owgSanitizeShots(d.shots) };
  })(),
  save() {
    if (owgWrite(OWG45.GALLERY, this.data)) return true;
    /* المساحة ممتلئة: احذف الأقدم تدريجيًا */
    while (this.data.shots.length > 1) {
      this.data.shots.pop();
      if (owgWrite(OWG45.GALLERY, this.data)) return true;
    }
    return false;
  },
  capture() {
    owgCaptureFrame().then(url => {
      if (!url) { owgNotify('تعذّر التقاط اللقطة'); return; }
      this.data.shots.unshift({
        id: 's' + owgNow(), at: owgNow(),
        world: (THEMES[state.themeKey] && THEMES[state.themeKey].name) || 'عالم',
        img: url
      });
      if (this.data.shots.length > OWG45.MAX_SHOTS) this.data.shots.length = OWG45.MAX_SHOTS;
      this.save();
      OWGAch.data.stats.shots = (OWGAch.data.stats.shots || 0) + 1;
      OWGAch.check();
      OWGSaves.markDirty();
      owgNotify('📸 أُضيفت اللقطة إلى المعرض');
      owgRefreshUI();
    });
  }
};

/* التقاط إطار اللعبة: rAF يُنفَّذ بعد رسم animate في نفس الإطار */
function owgCaptureFrame() {
  return new Promise(resolve => {
    requestAnimationFrame(() => {
      try {
        const src = renderer.domElement;
        if (!src || !src.width || !src.height) { resolve(null); return; }
        const w = Math.min(OWG45.SHOT_W, src.width);
        const h = Math.max(1, Math.round(w * src.height / src.width));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const g = cv.getContext('2d');
        g.drawImage(src, 0, 0, w, h);
        /* ختم سفلي: العلامة + اسم العالم + النقاط */
        const barH = 34;
        g.fillStyle = 'rgba(0,0,0,.48)';
        g.fillRect(0, h - barH, w, barH);
        g.fillStyle = '#ffdf8a';
        g.font = 'bold 15px Cairo, sans-serif';
        g.textAlign = 'right';
        g.direction = 'rtl';
        const worldName = (THEMES[state.themeKey] && THEMES[state.themeKey].name) || 'عالم';
        g.fillText('العوالم المفتوحة • ' + worldName + ' • ' + (state.score || 0) + ' نقطة', w - 10, h - 12);
        resolve(cv.toDataURL('image/jpeg', OWG45.SHOT_Q));
      } catch (e) { console.warn('[OWG45] فشل التقاط الإطار', e); resolve(null); }
    });
  });
}

/* ---------------- 3) تنقية البيانات المستوردة والدخيلة ---------------- */
function owgSanitizeBest(best) {
  const out = {};
  if (!best || typeof best !== 'object') return out;
  for (const k of Object.keys(best)) {
    if (k.indexOf('owg_best_') !== 0 || k.length > 90) continue; // مفاتيح الحفظ القديمة فقط
    const v = String(best[k]).slice(0, 12);
    if (/^\d+$/.test(v)) out[k] = v;
  }
  return out;
}

/* إعداد عالم موثوق: قائمة بيضاء للحقول وحدود لكل رقم */
function owgSanitizeCfg(raw, seed) {
  seed = owgStr(seed || 'imported', 64) || 'imported';
  const base = randomWorldConfig(seed);
  const out = Object.assign({}, base, { seed });
  if (!raw || typeof raw !== 'object') return out;
  const nums = {
    hour: [0, 23.9], density: [0.2, 2], nature: [0.2, 2.5],
    traffic: [0, 28], gems: [5, 60], height: [0.5, 2], creatures: [0, 40]
  };
  for (const k in nums) {
    if (raw[k] === undefined) continue;
    const v = parseFloat(raw[k]);
    if (isFinite(v)) out[k] = Math.min(nums[k][1], Math.max(nums[k][0], v));
  }
  if (typeof raw.name === 'string' && raw.name.trim()) out.name = raw.name.trim().replace(/[<>]/g, '').slice(0, 32);
  if (typeof raw.biome === 'string' && raw.biome !== 'custom' && (raw.biome === 'random' || THEMES[raw.biome])) out.biome = raw.biome;
  if (typeof raw.character === 'string' && (raw.character === 'random' || CHARACTERS[raw.character])) out.character = raw.character;
  /* الكائنات: قائمة بيضاء حتى لا يدخل نوع غير معروف إلى buildWorld */
  const CREATURES = ['dog', 'robot', 'turtle', 'deer', 'rabbit', 'monkey', 'crab', 'penguin', 'camel'];
  const FLYERS = ['bird', 'parrot'];
  if (Array.isArray(raw.creatureKinds)) out.creatureKinds = raw.creatureKinds.filter(x => CREATURES.includes(x)).slice(0, 4);
  if (Array.isArray(raw.flyerKinds)) out.flyerKinds = raw.flyerKinds.filter(x => FLYERS.includes(x)).slice(0, 4);
  return out;
}

/* عالم يمكن إعادة فتحه من خانة محفوظة */
function owgSanitizeWorld(w) {
  if (!w || typeof w !== 'object') return null;
  const themeKey = owgStr(w.themeKey, 40);
  if (themeKey !== 'custom' && !THEMES[themeKey]) return null;
  let cfg = null;
  if (themeKey === 'custom') {
    cfg = owgSanitizeCfg(w.cfg, owgStr(w.seed || (w.cfg && w.cfg.seed) || 'imported', 64));
  }
  return { themeKey, cfg, seed: w.seed ? owgStr(w.seed, 64) : null, at: owgNum(w.at, 0, 9e15, owgNow()) };
}

/* لقطة كاملة من ملف مستورد */
function owgSanitizeSnapshot(d) {
  d = (d && typeof d === 'object') ? d : {};
  return {
    at: owgNum(d.at, 0, 9e15, owgNow()),
    character: CHARACTERS[d.character] ? d.character : 'hero',
    best: owgSanitizeBest(d.best),
    achievements: owgSanitizeAch(d.achievements),
    world: owgSanitizeWorld(d.world)
  };
}

function owgWorldLabel(w) {
  if (!w) return '—';
  if (w.themeKey === 'custom') return (w.cfg && w.cfg.name) || 'عالم مخصص';
  return (THEMES[w.themeKey] && THEMES[w.themeKey].name) || w.themeKey;
}

/* ---------------- 4) الخانات الثلاث ---------------- */
const OWGSaves = {
  data: (function () {
    const d = owgRead(OWG45.SLOTS, null) || {};
    return {
      v: 1,
      active: (d.active === 1 || d.active === 2 || d.active === 3) ? d.active : null,
      slots: (d.slots && typeof d.slots === 'object') ? d.slots : {}
    };
  })(),
  lastWorld: null,
  _dirtyAt: 0,
  save() { owgWrite(OWG45.SLOTS, this.data); },
  markDirty() { if (this.data.active) this._dirtyAt = owgNow(); },
  /* يُنادى كل إطار: يجمّع التغييرات ويكتب بعد 900ms هدوء */
  flush() {
    if (!this._dirtyAt) return;
    if (owgNow() - this._dirtyAt < 900) return;
    this._dirtyAt = 0;
    this.saveActive(true);
  },
  /* لقطة الملف الشخصي: الشخصية + كل owg_best_* + الإنجازات + آخر عالم */
  snapshot() {
    const best = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('owg_best_') === 0) { const v = localStorage.getItem(k); if (v != null) best[k] = v; }
      }
    } catch (e) {}
    let character = state.character || 'hero';
    try { character = localStorage.getItem('owg_char') || character; } catch (e) {}
    return {
      at: owgNow(),
      character: CHARACTERS[character] ? character : 'hero',
      best,
      achievements: JSON.parse(JSON.stringify(OWGAch.data)),
      world: this.lastWorld ? JSON.parse(JSON.stringify(this.lastWorld)) : null
    };
  },
  summary(snap) {
    const st = (snap.achievements && snap.achievements.stats) || {};
    return {
      character: snap.character,
      charName: (CHARACTERS[snap.character] && CHARACTERS[snap.character].name) || snap.character,
      achievements: Object.keys((snap.achievements && snap.achievements.unlocked) || {}).length,
      bestScores: Object.keys(snap.best || {}).length,
      gems: st.gems || 0,
      worlds: Object.keys(st.worlds || {}).length,
      lastWorld: owgWorldLabel(snap.world)
    };
  },
  saveSlot(n, silent) {
    n = +n;
    if (!(n >= 1 && n <= OWG45.SLOT_COUNT)) return false;
    const snap = this.snapshot();
    const slot = this.data.slots[n] || {};
    slot.name = slot.name || ('الخانة ' + n);
    slot.savedAt = snap.at;
    slot.data = snap;
    slot.summary = this.summary(snap);
    this.data.slots[n] = slot;
    this.data.active = n;
    this._dirtyAt = 0;
    this.save();
    if (!silent) owgNotify('💾 حُفظ التقدم في الخانة ' + n);
    owgRefreshUI();
    return true;
  },
  saveActive(silent) { if (this.data.active) this.saveSlot(this.data.active, silent); },
  /* استعادة المفاتيح القديمة كما هي — انظر ملاحظات التوافق */
  applyLegacy(snap) {
    const oldBest = {};
    let hadChar = null;
    try {
      hadChar = localStorage.getItem('owg_char');
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('owg_best_') === 0) kill.push(k);
      }
      for (const k of kill) { oldBest[k] = localStorage.getItem(k); localStorage.removeItem(k); }
      try {
        const best = snap.best || {};
        for (const k in best) if (k.indexOf('owg_best_') === 0) localStorage.setItem(k, String(best[k]));
        if (snap.character) localStorage.setItem('owg_char', snap.character);
      } catch (inner) {
        /* تراجع كامل: لا نترك الحفظ نصف مستعاد */
        for (const k in oldBest) { try { localStorage.setItem(k, oldBest[k]); } catch (e) {} }
        if (hadChar != null) { try { localStorage.setItem('owg_char', hadChar); } catch (e) {} }
        throw inner;
      }
      return true;
    } catch (e) { console.warn('[OWG45] فشل استعادة المفاتيح القديمة', e); return false; }
  },
  async loadSlot(n) {
    n = +n;
    const slot = this.data.slots[n];
    if (!slot || !slot.data) return false;
    if (!confirm('تحميل الخانة ' + n + '؟ سيحل محل تقدمك الحالي في هذه الجلسة.')) return false;
    const d = slot.data;
    this.applyLegacy(d);
    OWGAch.data = owgSanitizeAch(d.achievements);
    OWGAch.save();
    state.character = CHARACTERS[d.character] ? d.character : 'hero';
    state.forceRebuild = true;
    try { renderCharacters(); } catch (e) {}
    try { updateBestLabels(); } catch (e) {}
    this.data.active = n;
    this.save();
    const w = d.world;
    try {
      if (w && w.themeKey === 'custom' && w.cfg) { state.forceRebuild = true; await playWorld('custom', w.cfg); }
      else if (w && THEMES[w.themeKey]) { await playWorld(w.themeKey); }
      else { exitToMenu(); }
    } catch (e) { console.warn('[OWG45] فشل فتح العالم المحفوظ', e); exitToMenu(); }
    owgNotify('📂 حُمّلت الخانة ' + n);
    OWGAch.check();
    owgRefreshUI();
    return true;
  },
  deleteSlot(n) {
    n = +n;
    if (!this.data.slots[n]) return;
    if (!confirm('حذف الخانة ' + n + ' نهائيًا؟')) return;
    delete this.data.slots[n];
    if (this.data.active === n) this.data.active = null;
    this.save();
    owgRefreshUI();
  },
  payload(slots) {
    return {
      app: 'open-worlds', kind: 'save', v: 1,
      exportedAt: new Date().toISOString(),
      active: this.data.active,
      slots: slots || {},
      achievements: JSON.parse(JSON.stringify(OWGAch.data))
    };
  },
  exportSlot(n) {
    const s = this.data.slots[n];
    if (!s) return;
    const one = {}; one[n] = s;
    owgDownload('owg-save-slot' + n + '-' + owgDateStamp() + '.json', JSON.stringify(this.payload(one), null, 2));
  },
  exportAll() {
    owgDownload('owg-save-all-' + owgDateStamp() + '.json', JSON.stringify(this.payload(this.data.slots), null, 2));
  },
  importPayload(obj) {
    try {
      if (!obj || obj.kind !== 'save') throw new Error('ليس ملف حفظ للعوالم المفتوحة');
      const slots = obj.slots;
      if (!slots || typeof slots !== 'object') throw new Error('لا توجد خانات في الملف');
      const cleaned = {};
      for (const n of ['1', '2', '3']) {
        const s = slots[n];
        if (!s || !s.data) continue;
        const snap = owgSanitizeSnapshot(s.data);
        cleaned[n] = {
          name: owgStr(s.name || ('الخانة ' + n), 24),
          savedAt: owgNum(s.savedAt, 0, 9e15, owgNow()),
          data: snap,
          summary: this.summary(snap)
        };
      }
      if (!Object.keys(cleaned).length) throw new Error('الملف لا يحتوي بيانات صالحة');
      const replace = confirm('استيراد ' + Object.keys(cleaned).length + ' خانة؟\nموافق = استبدال الخانات الحالية، إلغاء = دمجها معها.');
      if (replace) this.data.slots = cleaned;
      else {
        for (const n in cleaned) {
          const cur = this.data.slots[n];
          if (!cur || (cleaned[n].savedAt || 0) > (cur.savedAt || 0)) this.data.slots[n] = cleaned[n];
        }
      }
      const act = +obj.active;
      if (act >= 1 && act <= 3 && this.data.slots[act]) this.data.active = act;
      this.save();
      if (obj.achievements) OWGAch.merge(obj.achievements);
      owgRefreshUI();
      owgNotify('✅ تم استيراد الحفظ');
      return true;
    } catch (e) {
      alert('تعذّر الاستيراد: ' + e.message);
      return false;
    }
  },
  syncCharacter() {
    try { const c = localStorage.getItem('owg_char'); if (c && CHARACTERS[c]) state.character = c; } catch (e) {}
    this.markDirty();
  }
};

/* ---------------- 5) مطاردة الشرطة ---------------- */
const OWGPOLICE = { wanted: 0, heat: 0, chasers: [], escapeTimer: 0, warned: false, bumpCd: new WeakMap() };

function owgPoliceReset() {
  /* أعِد المطاردين إلى حالتهم الأصلية إن كانوا ما زالوا في العالم الحالي
     (مثلاً الخروج للقائمة ثم إعادة نفس العالم دون إعادة بناء) */
  for (const c of OWGPOLICE.chasers) {
    if (!state.cars || !state.cars.includes(c)) continue;
    c._owgChaser = false; c.speed = 0;
    if (c._owgWasTraffic) {
      c.isTraffic = true; c.waypoints = [];
      if (state.traffic && !state.traffic.includes(c)) state.traffic.push(c);
    } else c.isTraffic = false;
  }
  OWGPOLICE.wanted = 0; OWGPOLICE.heat = 0; OWGPOLICE.escapeTimer = 0;
  OWGPOLICE.chasers.length = 0; OWGPOLICE.bumpCd = new WeakMap(); OWGPOLICE.warned = false;
}
function owgPoliceNearest() {
  let best = 1e9;
  if (!state.player) return best;
  for (const c of OWGPOLICE.chasers) {
    const d = Math.hypot(c.group.position.x - state.player.pos.x, c.group.position.z - state.player.pos.z);
    if (d < best) best = d;
  }
  return best;
}
/* تحويل أقرب سيارات الشرطة المركونة إلى مطاردين */
function owgPoliceEnsure() {
  if (!state.cars || !state.player) return;
  while (OWGPOLICE.chasers.length < OWGPOLICE.wanted) {
    let best = null, bd = 1e9;
    for (const c of state.cars) {
      if (c === state.currentCar || c._owgChaser || c.type !== 'police') continue;
      const d = Math.hypot(c.group.position.x - state.player.pos.x, c.group.position.z - state.player.pos.z);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) break;
    best._owgChaser = true;
    best._owgWasTraffic = !!best.isTraffic;
    best.isTraffic = true; // لا يحركها updateParkedCoast؛ وأزلناها من state.traffic فـ updateTrafficCar لا يراها
    state.traffic = state.traffic.filter(c => c !== best);
    best.waypoints = [];
    OWGPOLICE.chasers.push(best);
  }
}
function owgPoliceRelease() {
  for (const c of OWGPOLICE.chasers) {
    c._owgChaser = false; c.speed = 0;
    if (c._owgWasTraffic) {
      c.isTraffic = true; c.waypoints = [];
      if (state.traffic && !state.traffic.includes(c)) state.traffic.push(c);
    } else c.isTraffic = false;
  }
  OWGPOLICE.chasers.length = 0;
  OWGPOLICE.wanted = 0; OWGPOLICE.heat = 0; OWGPOLICE.escapeTimer = 0;
}
function owgPoliceAddHeat(n) {
  OWGPOLICE.heat = Math.min(6, OWGPOLICE.heat + n);
  OWGPOLICE.wanted = Math.max(OWGPOLICE.wanted, Math.min(3, 1 + Math.floor(OWGPOLICE.heat / 2)));
  if (!OWGPOLICE.warned && OWGPOLICE.wanted > 0) {
    OWGPOLICE.warned = true;
    owgNotify('🚨 الشرطة تطاردك! ابتعد عنها 12 ثانية لتهرب');
  }
  owgPoliceEnsure();
}
function owgPoliceTick(dt) {
  if (state.mode !== 'game' || !state.player || !state.cars) return;
  const car = state.currentCar;
  /* (أ) اصطدام بسيارة مدنية بسرعة يرفع الحرارة */
  if (car && Math.abs(car.speed) > 8) {
    const p = car.group.position;
    for (const other of state.cars) {
      if (other === car || other._owgChaser) continue;
      const d = Math.hypot(p.x - other.group.position.x, p.z - other.group.position.z);
      if (d < 3.9) {
        const last = OWGPOLICE.bumpCd.get(other) || -99;
        if (state.elapsed - last > 3) { OWGPOLICE.bumpCd.set(other, state.elapsed); owgPoliceAddHeat(1); }
      }
    }
  }
  if (OWGPOLICE.wanted <= 0) return;
  /* (ب) حركة المطاردين نحو اللاعب */
  owgPoliceEnsure();
  if (!OWGPOLICE.chasers.length) { OWGPOLICE.wanted = 0; OWGPOLICE.heat = 0; return; }
  for (const c of OWGPOLICE.chasers) {
    const p = c.group.position, t = state.player.pos;
    const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
    if (d > 0.01) c.heading = angLerp(c.heading, Math.atan2(dx, dz), 1 - Math.exp(-2.4 * dt));
    c.speed = Math.min(c.maxSpeed * 1.2, c.speed + c.accel * 0.85 * dt);
    const f = carForward(c);
    p.x += f.x * c.speed * dt; p.z += f.z * c.speed * dt;
    collideCircle(p, 2.05); clampToWorld(p); p.y = groundY(p.x, p.z);
    c.group.rotation.y = c.heading;
    spinWheels(c, 0);
  }
  /* (ج) قبض أم هروب؟ */
  const near = owgPoliceNearest();
  if (near < 5.2) {
    OWGPOLICE.warned = false;
    state.score = Math.max(0, state.score - 150); updateScoreUI();
    owgNotify('🚨 ألقت الشرطة القبض عليك! -150 نقطة');
    owgPoliceRelease();
  } else if (near > 48) {
    OWGPOLICE.escapeTimer += dt;
    if (OWGPOLICE.escapeTimer > 12) {
      OWGPOLICE.warned = false;
      state.score += 250; updateScoreUI();
      owgNotify('🎉 هربت من الشرطة! +250 نقطة');
      owgPoliceRelease();
      OWG.onPoliceEscape();
    }
  } else {
    OWGPOLICE.escapeTimer = Math.max(0, OWGPOLICE.escapeTimer - dt * 0.5);
  }
}
/* للتجربة من الكونسول: window.OWG45.police.provoke() */
OWGPOLICE.provoke = function () { owgPoliceAddHeat(2); };

/* ---------------- 6) مشاركة العالم بالبذرة ---------------- */
const OWG_SHARE_FIELDS = ['name', 'biome', 'hour', 'density', 'nature', 'traffic', 'gems', 'height', 'creatures', 'character'];

/* Base64 آمن لعربية/إيموجي عبر UTF-8 */
function owgB64Encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function owgB64Decode(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function owgCurrentWorldDescriptor() {
  if (state.themeKey === 'custom' && state.customCfg && state.worldSeed != null) {
    return { themeKey: 'custom', seed: String(state.worldSeed), cfg: Object.assign({}, state.customCfg) };
  }
  return { themeKey: state.themeKey, seed: null, cfg: null };
}
function owgBuildShareURL(desc) {
  const u = new URL(location.href);
  u.hash = ''; u.search = '';
  if (!desc) desc = owgCurrentWorldDescriptor();
  if (desc.themeKey === 'custom' && desc.cfg) {
    const p = new URLSearchParams();
    p.set('seed', desc.seed || String(desc.cfg.seed || ''));
    for (const k of OWG_SHARE_FIELDS) {
      const v = desc.cfg[k];
      if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
    }
    /* حمولة دقيقة مختصرة: تضمن نفس العالم حرفيًا حتى لو تغيّرت قواعد التوليد لاحقًا */
    try { p.set('w', owgB64Encode(JSON.stringify(desc.cfg))); } catch (e) {}
    u.search = '?' + p.toString();
  } else {
    u.search = '?world=' + encodeURIComponent(desc.themeKey || 'city');
  }
  return u.toString();
}
async function owgCopy(text) {
  text = String(text);
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-2000px;opacity:0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}
async function owgCopyCurrentLink() {
  const url = owgBuildShareURL(owgCurrentWorldDescriptor());
  const ok = await owgCopy(url);
  const inp = document.getElementById('owgShareURL');
  if (inp) inp.value = url;
  owgNotify(ok ? '🔗 نُسخ رابط العالم — شاركه ليفتح نفس العالم' : 'تعذّر النسخ — انسخ الرابط يدويًا من الحقل');
}
/* تحديث شريط العنوان ليعيد فتح نفس العالم عند التحديث */
function owgSyncURL() {
  try {
    if (state.mode !== 'game') return;
    history.replaceState(null, '', owgBuildShareURL(owgCurrentWorldDescriptor()));
  } catch (e) {}
}
/* فتح رابط مشترك عند الإقلاع */
async function owgOpenFromURL() {
  let params;
  try { params = new URLSearchParams(location.search); } catch (e) { return false; }
  const world = params.get('world');
  const seedRaw = params.get('seed');
  const seed = seedRaw ? seedRaw.slice(0, 64) : null;
  const payload = params.get('w');
  if (!world && !seed && !payload) return false;
  if (document.body.classList.contains('playing')) return false; // لا تقطع اختيار المستخدم لو سبقنا
  let cfg = null;
  if (payload && payload.length < 12000) {
    try { cfg = JSON.parse(owgB64Decode(payload)); } catch (e) { cfg = null; }
  }
  if (seed) {
    const base = randomWorldConfig(seed);
    if (cfg && typeof cfg === 'object') cfg = Object.assign({}, base, cfg);
    else {
      cfg = Object.assign({}, base);
      for (const k of OWG_SHARE_FIELDS) {
        if (k === 'seed' || !params.has(k)) continue;
        const raw = params.get(k);
        if (k === 'name' || k === 'biome' || k === 'character') cfg[k] = raw;
        else { const num = parseFloat(raw); if (isFinite(num)) cfg[k] = num; }
      }
    }
    cfg.seed = seed;
  }
  /* أي إعداد قادم من الرابط يمر بالتنقية دائمًا (حتى مع ?w فقط) */
  if (cfg) cfg = owgSanitizeCfg(cfg, seed || cfg.seed || 'shared');
  try {
    if (cfg) { state.forceRebuild = true; await playWorld('custom', cfg); }
    else if (world && world !== 'custom' && THEMES[world]) { await playWorld(world); }
    else return false;
  } catch (e) { console.warn('[OWG45] فتح الرابط فشل', e); return false; }
  owgNotify('🌐 فُتح عالم مشترك من الرابط');
  return true;
}

/* ---------------- 7.1) واجهة الحالة (قبل الـ UI) ---------------- */
function owgIsSpaceWorld(themeKey, cfg) {
  try {
    const entry = WORLD_LIST.find(w => w.key === themeKey);
    if (entry && entry.space) return true;
    if (themeKey === 'custom' && cfg && THEMES[cfg.biome] && THEMES[cfg.biome].space) return true;
    return !!(THEMES[themeKey] && THEMES[themeKey].space);
  } catch (e) { return false; }
}

/* ---------------- 7.2) الواجهة المركزية للأحداث ---------------- */
const OWG = {
  onWorldEnter(themeKey, cfg) {
    owgPoliceReset();
    const realCfg = (themeKey === 'custom' && state.customCfg) ? state.customCfg : cfg;
    const id = themeKey === 'custom'
      ? 'custom:' + String((realCfg && realCfg.seed) || state.worldSeed || '?').slice(0, 32)
      : themeKey;
    const st = OWGAch.data.stats;
    st.worlds[id] = (st.worlds[id] || 0) + 1;
    if (owgIsSpaceWorld(themeKey, realCfg)) st.spaceTrips++;
    OWGSaves.lastWorld = {
      themeKey,
      seed: (realCfg && realCfg.seed) ? String(realCfg.seed) : null,
      cfg: realCfg ? JSON.parse(JSON.stringify(realCfg)) : null,
      at: owgNow()
    };
    OWGAch.check();
    OWGSaves.markDirty();
    owgSyncURL();
  },
  onGemCollected() {
    const st = OWGAch.data.stats;
    st.gems++;
    st.maxCombo = Math.max(st.maxCombo || 0, state.combo || 0);
    st.bestScore = Math.max(st.bestScore || 0, state.score || 0);
    OWGAch.check();
    OWGSaves.markDirty();
  },
  onCarEntered() {
    OWGAch.data.stats.carsDriven++;
    OWGAch.check();
    OWGSaves.markDirty();
  },
  onWin() {
    const st = OWGAch.data.stats;
    st.wins++;
    st.bestScore = Math.max(st.bestScore || 0, state.score || 0);
    OWGAch.check();
    OWGSaves.markDirty();
  },
  onPoliceEscape() {
    OWGAch.data.stats.policeEscapes++;
    OWGAch.check();
    OWGSaves.markDirty();
  }
};

/* ---------------- 7.3) تركيب الخطافات بدون تعديل index.html ----------------
   الفكرة: الدوال المعلنة بـ function في نطاق الوحدة قابلة لإعادة الإسناد.
   نغلّفها مرة واحدة ونحفظ الأصل في متغير محلي. الحذف = حذف هذه الكتلة. */
function owgInstallHooks() {
  if (window.__owg45Hooks) return;
  window.__owg45Hooks = true;
  const tryHook = fn => { try { fn(); } catch (e) { console.warn('[OWG45] تعذّر تركيب خطاف', e); } };

  tryHook(() => {
    const _playWorld = playWorld;
    playWorld = async function (themeKey, cfg) {
      const r = await _playWorld(themeKey, cfg);
      try { OWG.onWorldEnter(themeKey, cfg); } catch (e) { console.warn('[OWG45] onWorldEnter', e); }
      return r;
    };
  });
  tryHook(() => {
    const _collectGem = collectGem;
    collectGem = function (g) { _collectGem(g); try { OWG.onGemCollected(); } catch (e) {} };
  });
  tryHook(() => {
    const _showWin = showWin;
    showWin = function () {
      const was = state.mode;
      _showWin();
      if (was === 'game' && state.mode === 'paused') { try { OWG.onWin(); } catch (e) {} }
    };
  });
  tryHook(() => {
    const _toggleCar = toggleCar;
    toggleCar = function () {
      const before = state.currentCar;
      _toggleCar();
      if (!before && state.currentCar) {
        /* لو ركب سيارة كانت تطاردك: أوقف مطاردتها */
        const idx = OWGPOLICE.chasers.indexOf(state.currentCar);
        if (idx >= 0) { OWGPOLICE.chasers.splice(idx, 1); state.currentCar._owgChaser = false; }
        try { OWG.onCarEntered(); } catch (e) {}
      }
    };
  });
  tryHook(() => {
    const _exitToMenu = exitToMenu;
    exitToMenu = function () {
      _exitToMenu();
      try { owgPoliceReset(); } catch (e) {} // أعِد سيارات الشرطة لحالتها قبل ترك العالم
      try { history.replaceState(null, '', location.href.split(/[?#]/)[0]); } catch (e) {}
    };
  });
  /* تغيير الشخصية من شبكة البطاقات: ننتظر انتهاء معالج اللعبة ثم نقرأ owg_char */
  document.addEventListener('click', e => {
    const t = e.target;
    if (t && t.closest && t.closest('#charGrid .charCard')) setTimeout(() => { try { OWGSaves.syncCharacter(); } catch (err) {} }, 0);
  });
}

/* ---------------- 8) اللوحة (حفظ/إنجازات/معرض) ---------------- */
let owgTab = 'saves';

/* إشعار داخلي:Toast في اللعب + سطر حالة داخل اللوحة */
let owgStatusTimer = null;
function owgNotify(msg) {
  try { showToast(msg); } catch (e) {}
  const el = document.getElementById('owgStatus');
  if (el) {
    el.textContent = msg;
    clearTimeout(owgStatusTimer);
    owgStatusTimer = setTimeout(() => { el.textContent = ''; }, 3500);
  }
}

function owgInjectStyles() {
  if (document.getElementById('owg45Styles')) return;
  const st = document.createElement('style');
  st.id = 'owg45Styles';
  st.textContent = `
  /* ===== 45: الحفظ والإنجازات والمعرض (تُحقن من JS) ===== */
  .owgModal{max-width:840px}
  .owgTabs{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:2px 0 16px}
  .owgTabs button{font-family:inherit;font-weight:900;font-size:.88rem;color:#cdd9f5;background:rgba(255,255,255,.06);border:1px solid var(--line);border-radius:999px;padding:9px 15px;cursor:pointer;transition:.2s}
  .owgTabs button.active{background:linear-gradient(135deg,rgba(245,185,66,.3),rgba(34,211,238,.18));border-color:var(--gold);color:#fff}
  .owgHint{font-size:.8rem;color:var(--muted);font-weight:700;margin-bottom:12px;line-height:1.7}
  #owgStatus{min-height:1.3em;font-size:.8rem;font-weight:800;color:var(--gold2);margin-top:10px;text-align:center}
  .owgSlots{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
  .owgSlot{background:rgba(255,255,255,.05);border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:5px;text-align:right;min-height:150px}
  .owgSlot.active{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold),0 12px 30px rgba(245,185,66,.15)}
  .owgSlot header{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:900}
  .owgChip{font-size:.66rem;font-weight:900;color:#241300;background:linear-gradient(135deg,var(--gold2),var(--gold));padding:3px 9px;border-radius:999px}
  .owgSlot p{font-size:.78rem;color:var(--muted);font-weight:700;margin:0;line-height:1.6}
  .owgSlot small{font-size:.7rem;color:#8fa0c4;font-weight:700}
  .owgSlotBtns{display:flex;gap:5px;flex-wrap:wrap;margin-top:auto;padding-top:8px}
  .owgSlotBtns button{font-family:inherit;font-size:.72rem;font-weight:900;color:#fff;background:rgba(255,255,255,.09);border:1px solid var(--line);border-radius:9px;padding:6px 9px;cursor:pointer}
  .owgSlotBtns button:hover:not(:disabled){background:rgba(245,185,66,.22);border-color:rgba(245,185,66,.5)}
  .owgSlotBtns button:disabled{opacity:.35;cursor:default}
  .owgRow{display:flex;gap:9px;flex-wrap:wrap;margin-top:14px}
  .owgRow .btn{flex:1;min-width:190px;justify-content:center;padding:12px 16px;font-size:.92rem}
  .owgFileBtn{position:relative;overflow:hidden;cursor:pointer}
  .owgShareRow{margin-top:14px;display:flex;flex-direction:column;gap:6px}
  .owgShareRow label{font-size:.8rem;font-weight:900;color:#d7e1f8}
  .owgShareLine{display:flex;gap:6px}
  .owgShareRow input{flex:1;min-width:0;font-family:inherit;background:rgba(255,255,255,.07);border:1px solid var(--line);color:#fff;border-radius:11px;padding:10px 12px;font-weight:700;font-size:.78rem;direction:ltr;text-align:left}
  .owgShareRow button{font-family:inherit;font-weight:900;border:1px solid rgba(245,185,66,.5);background:rgba(245,185,66,.18);color:var(--gold2);border-radius:11px;padding:0 16px;cursor:pointer}
  .owgAchTop{display:flex;gap:10px;align-items:center;justify-content:center;margin-bottom:12px;font-weight:900}
  .owgAchTop b{color:var(--gold2);font-size:1.2rem}
  .owgAchGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;max-height:50vh;overflow:auto;padding:4px}
  .owgAch{position:relative;background:rgba(255,255,255,.05);border:1px solid var(--line);border-radius:14px;padding:12px;text-align:right;display:flex;flex-direction:column;gap:3px;min-height:118px}
  .owgAch.on{border-color:rgba(245,185,66,.55);background:linear-gradient(150deg,rgba(245,185,66,.14),rgba(10,16,30,.6))}
  .owgAch.off{opacity:.72;filter:saturate(.5)}
  .owgAchIcon{font-size:1.5rem;line-height:1}
  .owgAch b{font-size:.9rem;font-weight:900}
  .owgAch p{font-size:.72rem;color:var(--muted);font-weight:700;line-height:1.55;margin:0}
  .owgAch i{font-style:normal;font-size:.7rem;font-weight:900;color:var(--cyan)}
  .owgAch em{font-style:normal;font-size:.64rem;font-weight:900;margin-top:auto;align-self:flex-start;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid var(--line);color:#cfdcf7}
  .owgAch.tier-gold em{color:#ffe08a;border-color:rgba(245,185,66,.5);background:rgba(245,185,66,.14)}
  .owgAch.tier-legend em{color:#fff;border-color:rgba(167,139,250,.6);background:linear-gradient(135deg,rgba(167,139,250,.35),rgba(34,211,238,.25))}
  .owgGalleryGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;max-height:50vh;overflow:auto;padding:4px}
  .owgShot{margin:0;background:rgba(255,255,255,.05);border:1px solid var(--line);border-radius:14px;overflow:hidden}
  .owgShot img{width:100%;display:block;aspect-ratio:16/10;object-fit:cover}
  .owgShot figcaption{display:flex;justify-content:space-between;gap:6px;font-size:.7rem;font-weight:800;padding:7px 9px;color:var(--muted)}
  .owgShot figcaption span{color:#e6edff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .owgShotBtns{display:flex;gap:5px;padding:0 9px 9px}
  .owgShotBtns button{flex:1;font-family:inherit;font-size:.7rem;font-weight:900;color:#fff;background:rgba(255,255,255,.09);border:1px solid var(--line);border-radius:8px;padding:6px 4px;cursor:pointer}
  .owgShotBtns button:hover{background:rgba(34,211,238,.2)}
  .owgEmpty{text-align:center;color:var(--muted);font-weight:700;padding:28px 10px;font-size:.85rem;line-height:1.8}
  .owgGalleryTop{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
  .owgGalleryTop .btn{padding:10px 16px;font-size:.85rem}
  #owgAchToasts{position:fixed;top:86px;left:14px;z-index:78;display:flex;flex-direction:column;gap:8px;pointer-events:none}
  .owgAchToast{display:flex;align-items:center;gap:10px;background:rgba(10,16,30,.94);border:1px solid rgba(245,185,66,.55);border-radius:14px;padding:10px 14px;box-shadow:0 16px 40px rgba(0,0,0,.5);animation:owgAchIn .35s ease-out;max-width:270px}
  .owgAchToast.tier-silver{border-color:rgba(203,213,225,.6)}
  .owgAchToast.tier-gold{border-color:rgba(245,185,66,.7)}
  .owgAchToast.tier-legend{border-color:rgba(167,139,250,.75)}
  .owgAchToastIcon{font-size:1.5rem}
  .owgAchToast b{display:block;font-size:.72rem;color:var(--gold2)}
  .owgAchToast small{font-size:.85rem;font-weight:900;color:#fff}
  .owgAchToast.out{opacity:0;transform:translateY(-8px);transition:.35s}
  @keyframes owgAchIn{from{opacity:0;transform:translateY(-10px) scale(.95)}to{opacity:1;transform:none}}
  `;
  document.head.appendChild(st);
}

function owgInjectPanel() {
  if (document.getElementById('owgPanel')) return;
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.id = 'owgPanel';
  ov.hidden = true;
  ov.innerHTML = `
    <div class="modal wide owgModal">
      <h2>💾 الحفظ والإنجازات</h2>
      <div class="owgTabs">
        <button type="button" data-owg-tab="saves">💾 الخانات</button>
        <button type="button" data-owg-tab="ach">🏅 الإنجازات</button>
        <button type="button" data-owg-tab="gallery">📸 المعرض</button>
      </div>
      <div id="owgTabSaves"></div>
      <div id="owgTabAch" hidden></div>
      <div id="owgTabGallery" hidden></div>
      <p id="owgStatus"></p>
      <div class="col" style="margin-top:10px">
        <button class="btn btnGhost" type="button" id="owgClose">إغلاق</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  ov.addEventListener('click', owgOnPanelClick);
}

function owgOpenPanel(tab) {
  const ov = document.getElementById('owgPanel');
  if (!ov) return;
  owgTab = tab || owgTab;
  if (state.mode === 'game') { try { pauseGame(true); } catch (e) {} }
  ov.querySelectorAll('[data-owg-tab]').forEach(b => b.classList.toggle('active', b.dataset.owgTab === owgTab));
  document.getElementById('owgTabSaves').hidden = owgTab !== 'saves';
  document.getElementById('owgTabAch').hidden = owgTab !== 'ach';
  document.getElementById('owgTabGallery').hidden = owgTab !== 'gallery';
  ov.hidden = false;
  owgRefreshUI();
}
function owgClosePanel() {
  const ov = document.getElementById('owgPanel');
  if (ov) ov.hidden = true;
}
function owgRefreshUI() {
  const ov = document.getElementById('owgPanel');
  if (!ov || ov.hidden) return;
  if (owgTab === 'saves') owgRenderSlots();
  else if (owgTab === 'ach') owgRenderAchievements();
  else owgRenderGallery();
}

function owgRenderSlots() {
  const box = document.getElementById('owgTabSaves');
  if (!box) return;
  const active = OWGSaves.data.active;
  let cards = '';
  for (let n = 1; n <= OWG45.SLOT_COUNT; n++) {
    const s = OWGSaves.data.slots[n];
    const sum = s && s.summary ? s.summary : null;
    cards += '<div class="owgSlot' + (active === n ? ' active' : '') + '">' +
      '<header><b>' + owgEscapeHTML((s && s.name) || ('الخانة ' + n)) + '</b>' + (active === n ? '<span class="owgChip">حفظ تلقائي</span>' : '') + '</header>' +
      '<p>' + (sum
        ? owgEscapeHTML(sum.lastWorld || '—') + ' • ' + owgEscapeHTML(sum.charName || '') + '<br>' + sum.achievements + ' إنجاز • ' + sum.gems + ' جوهرة • ' + sum.bestScores + ' نتيجة'
        : 'فارغة — اضغط «حفظ» لتبدأ') + '</p>' +
      '<small>' + (s && s.savedAt ? new Date(s.savedAt).toLocaleString('ar') : 'لم تُحفظ بعد') + '</small>' +
      '<div class="owgSlotBtns">' +
        '<button type="button" data-slot-save="' + n + '">💾 حفظ</button>' +
        '<button type="button" data-slot-load="' + n + '"' + (s ? '' : ' disabled') + '>▶ تحميل</button>' +
        '<button type="button" data-slot-exp="' + n + '"' + (s ? '' : ' disabled') + '>⬇ تصدير</button>' +
        '<button type="button" data-slot-del="' + n + '"' + (s ? '' : ' disabled') + '>🗑 حذف</button>' +
      '</div></div>';
  }
  const url = owgBuildShareURL(owgCurrentWorldDescriptor());
  box.innerHTML =
    '<p class="owgHint">3 خانات محلية على هذا الجهاز. الخانة ذات الشارة الذهبية تُحدَّث تلقائيًا بعد كل إنجاز أو نتيجة جديدة. التصدير ملف JSON يمكن نقله لجهاز آخر.</p>' +
    '<div class="owgSlots">' + cards + '</div>' +
    '<div class="owgRow">' +
      '<button class="btn btnGold" type="button" id="owgExportAll">⬇ تصدير كل الحفظ</button>' +
      '<label class="btn btnGhost owgFileBtn">⬆ استيراد حفظ<input type="file" id="owgImportFile" accept=".json,application/json" hidden></label>' +
    '</div>' +
    '<div class="owgShareRow">' +
      '<label>🔗 رابط هذا العالم (نفس البذرة = نفس العالم)</label>' +
      '<div class="owgShareLine">' +
        '<input id="owgShareURL" readonly value="' + owgEscapeHTML(url) + '">' +
        '<button type="button" id="owgCopyURL">نسخ</button>' +
      '</div>' +
    '</div>';
}

function owgRenderAchievements() {
  const box = document.getElementById('owgTabAch');
  if (!box) return;
  const unlocked = OWGAch.data.unlocked;
  const done = Object.keys(unlocked).length;
  box.innerHTML =
    '<div class="owgAchTop"><b>' + done + '/' + OWG_ACHIEVEMENTS.length + '</b><span>إنجاز مفتوح</span></div>' +
    '<div class="owgAchGrid">' + OWG_ACHIEVEMENTS.map(a => {
      const on = !!unlocked[a.id];
      const p = OWGAch.progressFor(a);
      return '<div class="owgAch ' + (on ? 'on' : 'off') + ' tier-' + a.tier + '">' +
        '<span class="owgAchIcon">' + (on ? a.icon : '🔒') + '</span>' +
        '<b>' + owgEscapeHTML(a.name) + '</b>' +
        '<p>' + owgEscapeHTML(a.desc) + '</p>' +
        (on ? '<i>مفتوح ' + new Date(unlocked[a.id]).toLocaleDateString('ar') + '</i>' : '<i>' + p[0] + ' / ' + p[1] + '</i>') +
        '<em>' + (OWG_TIER_NAMES[a.tier] || '') + '</em>' +
      '</div>';
    }).join('') + '</div>';
}

function owgRenderGallery() {
  const box = document.getElementById('owgTabGallery');
  if (!box) return;
  const shots = OWGGallery.data.shots;
  box.innerHTML =
    '<div class="owgGalleryTop">' +
      '<button class="btn btnGold" type="button" id="owgCapture">📸 التقط لقطة الآن</button>' +
      '<button class="btn btnGhost" type="button" id="owgClearGallery">🗑 تفريغ المعرض</button>' +
    '</div>' +
    (shots.length
      ? '<div class="owgGalleryGrid">' + shots.map(s =>
          '<figure class="owgShot">' +
            '<img src="' + s.img + '" alt="لقطة من ' + owgEscapeHTML(s.world || 'عالم') + '" loading="lazy">' +
            '<figcaption><span>' + owgEscapeHTML(s.world || 'عالم') + '</span><time>' + new Date(s.at).toLocaleDateString('ar') + '</time></figcaption>' +
            '<div class="owgShotBtns">' +
              '<button type="button" data-shot-dl="' + owgEscapeHTML(s.id) + '">⬇ تنزيل</button>' +
              '<button type="button" data-shot-del="' + owgEscapeHTML(s.id) + '">🗑 حذف</button>' +
            '</div>' +
          '</figure>').join('') + '</div>'
      : '<p class="owgEmpty">لا توجد لقطات بعد.<br>أثناء اللعب اضغط زر P أو «التقط لقطة» — تُحفظ في هذا الجهاز فقط.</p>');
}

function owgDownloadShot(id) {
  const s = OWGGallery.data.shots.find(x => x.id === id);
  if (!s) return;
  const a = document.createElement('a');
  a.href = s.img;
  a.download = 'owg-shot-' + id + '.jpg';
  document.body.appendChild(a); a.click(); a.remove();
}

function owgOnPanelClick(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const tab = t.closest('[data-owg-tab]');
  if (tab) { owgOpenPanel(tab.dataset.owgTab); return; }
  if (t.closest('#owgClose')) { owgClosePanel(); return; }
  const save = t.closest('[data-slot-save]');
  if (save) { OWGSaves.saveSlot(save.dataset.slotSave); return; }
  const load = t.closest('[data-slot-load]');
  if (load) { owgClosePanel(); OWGSaves.loadSlot(load.dataset.slotLoad); return; }
  const exp = t.closest('[data-slot-exp]');
  if (exp) { OWGSaves.exportSlot(exp.dataset.slotExp); return; }
  const del = t.closest('[data-slot-del]');
  if (del) { OWGSaves.deleteSlot(del.dataset.slotDel); return; }
  if (t.closest('#owgExportAll')) { OWGSaves.exportAll(); return; }
  if (t.closest('#owgCopyURL')) { owgCopyCurrentLink(); return; }
  if (t.closest('#owgCapture')) { OWGGallery.capture(); return; }
  if (t.closest('#owgClearGallery')) {
    if (confirm('حذف كل لقطات المعرض؟')) { OWGGallery.data.shots = []; OWGGallery.save(); owgRefreshUI(); }
    return;
  }
  const dl = t.closest('[data-shot-dl]');
  if (dl) { owgDownloadShot(dl.dataset.shotDl); return; }
  const sd = t.closest('[data-shot-del]');
  if (sd) {
    OWGGallery.data.shots = OWGGallery.data.shots.filter(s => s.id !== sd.dataset.shotDel);
    OWGGallery.save(); owgRefreshUI();
    return;
  }
}

/* استيراد ملف JSON */
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || t.id !== 'owgImportFile' || !t.files || !t.files[0]) return;
  const f = t.files[0];
  if (f.size > 2 * 1024 * 1024) { alert('الملف كبير جدًا (الحد 2MB)'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    try { OWGSaves.importPayload(JSON.parse(String(reader.result))); }
    catch (err) { alert('ملف JSON غير صالح: ' + err.message); }
  };
  reader.readAsText(f);
});

/* أزرار داخل قائمة الإيقاف الحالية (بدون تعديل HTML) */
function owgInjectMenuButtons() {
  const col = document.querySelector('#pauseMenu .col');
  if (!col) return;
  const quit = document.getElementById('btnQuitMenu');
  if (!document.getElementById('owgOpenBtn')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btnGhost'; b.id = 'owgOpenBtn';
    b.textContent = '💾 الحفظ والإنجازات والمعرض';
    b.addEventListener('click', () => owgOpenPanel('saves'));
    col.insertBefore(b, quit || null);
  }
  if (!document.getElementById('owgShareBtn')) {
    const s = document.createElement('button');
    s.type = 'button'; s.className = 'btn btnGhost'; s.id = 'owgShareBtn';
    s.textContent = '🔗 مشاركة العالم';
    s.addEventListener('click', () => {
      owgOpenPanel('saves');
      setTimeout(() => { const i = document.getElementById('owgShareURL'); if (i) { i.focus(); i.select(); } }, 30);
    });
    col.insertBefore(s, quit || null);
  }
}

/* اختصارات: G لوحة، P لقطة، Esc إغلاق اللوحة، Ctrl+S حفظ سريع */
addEventListener('keydown', e => {
  if (e.repeat) return;
  const tag = (e.target && e.target.tagName) || '';
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
  const panel = document.getElementById('owgPanel');
  if (e.code === 'Escape' && panel && !panel.hidden) {
    e.preventDefault(); e.stopImmediatePropagation();
    owgClosePanel(); return;
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS' && (state.mode === 'game' || (panel && !panel.hidden))) {
    e.preventDefault(); e.stopImmediatePropagation();
    OWGSaves.saveActive(); return;
  }
  if (e.code === 'KeyP' && state.mode === 'game') { e.preventDefault(); OWGGallery.capture(); }
  else if (e.code === 'KeyG' && (state.mode === 'game' || state.mode === 'paused')) { e.preventDefault(); owgOpenPanel('saves'); }
}, true);

/* ---------------- 9) حلقة خفيفة للمطاردة والحفظ التلقائي ---------------- */
function owgStartLoop() {
  if (window.__owg45Loop) return;
  window.__owg45Loop = true;
  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (document.hidden) return;
    try { owgPoliceTick(dt); } catch (e) {}
    try { OWGSaves.flush(); } catch (e) {}
  }
  requestAnimationFrame(loop);
}

/* ---------------- 10) الإقلاع ---------------- */
function owgInit() {
  owgInjectStyles();
  owgInjectPanel();
  owgInjectMenuButtons();
  owgInstallHooks();
  owgStartLoop();
  /* فتح رابط مشترك (seed/world/w) بعد استقرار العالم الابتدائي */
  setTimeout(() => { try { owgOpenFromURL(); } catch (e) { console.warn('[OWG45] رابط', e); } }, 350);
}
owgInit();

/* واجهة للاستخدام من سكريبتات أخرى أو الكونسول */
try {
  window.OWG45 = {
    saves: OWGSaves, achievements: OWGAch, gallery: OWGGallery, police: OWGPOLICE,
    openPanel: owgOpenPanel, shareURL: owgBuildShareURL, sanitizeCfg: owgSanitizeCfg
  };
} catch (e) {}
```

---

## 10) خطوات الدمج والتحقق

### 10.1 الدمج الأدنى (دقيقتان)

1. خذ نسخة احتياطية: `copy index.html backups\index-before-saves.html` (مجلد `backups/` موجود).
2. افتح `index.html` وابحث عن آخر `animate();` داخل `<script type="module">`.
3. الصق الكتلة كلها (القسم 9) بعد `animate();` مباشرة وقبل `</script>`.
4. احفظ وافتح الموقع عبر خادم محلي:
   ```powershell
   python -m http.server 8000
   ```
   ثم `http://localhost:8000`.

### 10.2 الدمج الصريح بدل اللفّ (اختياري، لمن يفضّل الوضوح)

إن لم تُرد إعادة إسناد الدوال، احذف كتلة `owgInstallHooks` وأضف هذه الأسطر يدويًا:

| المكان (ابحث عن) | أضف بعده |
|---|---|
| نهاية `playWorld` بعد `AudioSys.click();` | `OWG.onWorldEnter(themeKey, cfg);` |
| نهاية `collectGem` بعد `updateMissionUI();` | `OWG.onGemCollected();` |
| نهاية `showWin` بعد حلقة الـ confetti | `OWG.onWin();` |
| داخل `toggleCar` بعد `$('#tAction').textContent='خروج';` | `OWG.onCarEntered();` |
| داخل معالج بطاقة الشخصية بعد `localStorage.setItem('owg_char',key)` | `OWGSaves.syncCharacter();` |
| داخل `animate` — لا حاجة: حلقة المطاردة مستقلة | — |

> إن أضفت الخطافات يدويًا، أضف حرس تكرار حول الدالة نفسها (مثال: `if(!playWorld._owg45){ ... }`) أو احذف كتلة اللفّ المقابلة حتى لا تُحتسب الأحداث مرتين.

### 10.3 الدمج مع لوحة الإيقاف

لا حاجة لتعديل HTML: الكود يضيف زرّي «💾 الحفظ والإنجازات والمعرض» و«🔗 مشاركة العالم» قبل زر «الرجوع للقائمة الرئيسية» في `#pauseMenu .col` تلقائيًا.

### 10.4 قائمة تحقق سريعة بعد الدمج

- [ ] افتح مدينة الشمس → ظهر إنجاز «أول خطوة».
- [ ] اجمع أول جوهرة → تحدّث «صائد الجواهر» تقدمًا (1/100).
- [ ] اركب سيارة → «سائق أول مرة».
- [ ] العب عالمًا فضائيًا (أو عبر بوابة) → «مسافر بين النجوم».
- [ ] افتح `?seed=عالمي-42` مرتين في تبويبين → نفس العالم في الاثنين.
- [ ] احفظ في الخانة 1، العب عالمًا آخر، ثم حمّل الخانة 1 → عاد العالم والمفتاح `owg_best_*` الصحيح.
- [ ] صدّر JSON، امسح الخانات يدويًا (أو في نافذة خاصة)، استورد → رجعت الخانات.
- [ ] أثناء اللعب اضغط `P` → ظهرت اللقطة في المعبر، ثم نزّلها.
- [ ] اصدم سيارة بسرعة → ظهر تحذير الشرطة، أوقف السيارة بعيدًا 12 ثانية → «هروب من الشرطة».
- [ ] في نافذة خاصة (Private mode) لا تتكسر اللعبة (كل التخزين داخل try/catch).

---

## 11) ملاحظات التوافق مع `owg_best_*` و`owg_char`

1. **لا نلمس المفاتيح القديمة إلا عند الاستعادة الصريحة.** الحفظ العادي يقرأها فقط (نسخ). الاستعادة تحدث في `loadSlot`/`importPayload` عند تأكيد المستخدم.
2. **الاستعادة الكاملة تمسح ثم تكتب.** لأن الخانة لقطة مطابقة: نمسح كل `owg_best_*` الحالية ثم نكتب المحفوظة. بدون المسح تبقى نتائج عوالم غير موجودة في الخانة وتظهر في بطاقات «أفضل نتيجة».
3. **المفاتيح المخصصة تُحفظ حرفيًا.** `bestKey()` يبني `owg_best_custom_<hashSeed(id)>` وقت الحفظ، والهاش لا رجعة فيه؛ لكن الخانة تخزن `{key: value}` كما هي فتستعيدها بدقة.
4. **`owg_char` يبقى المصدر الحي.** بعد كتابته نضبط `state.character` ثم `renderCharacters()`؛ لأن الواجهة تُبنى من `state` لا من التخزين.
5. **`updateBestLabels()` مطلوبة بعد الاستعادة.** البطاقات الأربع `[data-best-for]` تُحدّث فقط عند استدعائها. الكود الأصلي ينادي `saveBest` داخل اللعب، لكننا لسنا داخل اللعب لحظة تحميل الخانة.
6. **لا تغيير في توقيعات `saveBest`/`getBest`/`bestKey`.** كل شيء يظل يعمل كما هو، ويمكن حذف كتلة 45 كاملة دون أثر.
7. **`state.forceRebuild=true` قبل `playWorld`.** بدونه، إن كان العالم المحفوظ هو نفسه المفتوح حاليًا فلن يُعاد البناء، وقد تظهر شخصية/بذرة قديمة.
8. **الخانة تحفظ أيضًا الإنجازات.** لأنها «ملف شخصي» وليس مجرد نتائج؛ تحميل خانة قديمة يستبدل الإنجازات الحالية، وهذا مقصود ومؤكد برسالة `confirm`.
9. **تعدد التبويبات:** آخر كتابة تفوز. إن أردت معالجة أعمق أضف مستمع `storage` يعيد تحميل `OWGSaves.data` — غير مطلوب الآن.
10. **الوضع الخاص / حظر التخزين:** `localStorage` قد يرمي خطأ؛ `owgRead`/`owgWrite` تحتمل ذلك، وتبقى اللعبة تعمل بلا حفظ (سلوك الكود الأصلي نفسه).

---

## 12) الأداء والأمان والخصوصية

### الأداء

- حلقة `rAF` واحدة إضافية: فحص مسافات بسيط عند وجود مطاردة فقط، وفحص `_dirtyAt` في العادة (تكلفة ≈ صفر).
- لا إنشاء كائنات 3D جديدة: المطاردون من سيارات العالم الموجودة أصلًا، والحركة تعدّل متجهاتها.
- الالتقاط نادر: canvas واحد صغير يُحرَّر تلقائيًا بعد الاستخدام، وحفظ JSON فقط عند الطلب.
- الواجهة تُعاد رسمها فقط عند فتح اللوحة أو تغيّر الحالة؛ والإشعارات عناصر DOM قصيرة العمر.

### الأمان

- كل مدخل خارجي (JSON مستورد، `seed`، `w`) يمر عبر قائمة بيضاء وتنقية قبل الاستخدام:
  - لا كتابة إلا لمفاتيح `owg_best_*`.
  - الصور تُقبل فقط كـ `data:image/(jpeg|png|webp);base64`.
  - `cfg` لا يدخل `playWorld` إلا بعد `owgSanitizeCfg` (حقول معروفة وحدود رقمية).
- كل النصوص المعروضة تُهرَّب بـ `owgEscapeHTML` (أسماء العوالم، أسماء الخانات، العالم في المعرض).
- لا `eval` ولا `innerHTML` لمحتوى خارجي غير منقّى.

### الخصوصية

- كل البيانات محلية على الجهاز؛ لا إرسال لأي خادم.
- رابط المشاركة يحتوي إعدادات العالم فقط (اسم/بذرة/بيئة) — لا اسم لاعب ولا إحصاءات.
- التصدير ملف يُنزّله المستخدم بنفسه؛ لمشاركته قراره.

---

## 13) خطة التنفيذ والاختبار

### المراحل

| المرحلة | العمل | خرج قابل للتحقق |
|---|---|---|
| 1 | أدوات التخزين + تعريفات الإنجازات + `OWGAch` | `owg_ach_v1` يُكتب ويُقرأ، الشارات تظهر في اللوحة |
| 2 | الخانات الثلاث + الحفظ التلقائي | حفظ/تحميل مقاطع كامل لخانة |
| 3 | تصدير/استيراد JSON | ملف ينتقل بين نافذتين ويستعيد الحالة |
| 4 | `?seed=`/`?world=`/`?w=` + زر المشاركة | نفس العالم في تبويبين |
| 5 | المعرض (التقاط/عرض/تنزيل/حذف) | لقطة صالحة بعد `P` |
| 6 | مطاردة الشرطة + إنجاز الهروب | تحذير ثم هروب ثم شارة |
| 7 | الاختبار الشامل على كمبيوتر وهاتف | القائمة الكاملة في 10.4 خضراء |

### حالات حافة يجب اختبارها

- ملف JSON تالف أو من موقع آخر → رسالة واضحة دون أي تعديل على التخزين.
- ملف بحجم > 2MB → رفض قبل القراءة.
- `seed` عربي أو إيموجي → يعمل عبر `URLSearchParams`.
- `?w=` مقطوع أو غير صالح → يتجاهله ويفتح `?seed=` أو القائمة.
- خانة محفوظة قديمًا (قبل تحديث إنجازات جديدة) → تُكمَل الإحصاءات الافتراضية بلا كسر.
- `localStorage` ممتلئ → يفشل الحفظ بأمان، والمعرض يحذف الأقدم.
- فتح اللوحة أثناء اللعب → يوقف اللعبة، والإغلاق يعيدك إلى قائمة الإيقاف (وليس مباشرة للعب).
- الهاتف: أزرار اللمس لا تتغطى بإشعارات الشارات (الإشعارات أعلى يسار الشاشة).

---

## 14) أفكار لاحقة

- حفظ تلقائي لحظي في `IndexedDB` للمعارض الكبيرة (بيانات الصور أثقل من أن تبقى في `localStorage` للأبد).
- «غلاف الحفظ»: اختيار إحدى اللقطات كصورة مصغرة للخانة.
- تحديات يومية مبنية على البذرة (بذرة اليوم = عالم مشترك بين كل اللاعبين).
- إنجازات مخفية (hidden) لا يظهر وصفها قبل فتحها.
- مقارنة نتيجة مع صديق عبر رابط يحتوي النقاط والجواهر (بدون أي إرسال للخادم).
- مزامنة الخانات بين الأجهزة يدويًا عبر ملف JSON (موجودة أصلًا) أو لاحقًا عبر خادم اختياري.
- شارات ثلاثية الأبعاد حول الشخصية في العالم.
