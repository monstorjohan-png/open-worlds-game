# 32 — نظام المتاجر الكامل داخل العوالم | العوالم المفتوحة

> **وكيل 7/10** — وثيقة مقترح وتنفيذ فقط. **لم أعدّل `index.html`**؛ كل ما هنا إضافي (additive) ويُدمج يدويًا فوق الكود الحالي دون حذف أو إعادة تسمية أي دالة قائمة.
>
> **مهم:** `index.html` يُعدَّل من عدة وكلاء بالتوازي، لذلك **أرقام الأسطر تتغير باستمرار**. اعتمد دائمًا على **أسماء الدوال والمقاطع** (`collectGem`، `updateGems`، `updatePrompt`، `playWorld`، `buildWorld`، `try{ state.character=localStorage…`، `/* ----- player ----- */`…) وابحث عنها بـ `Ctrl+F` قبل الدمج.

---

## المحتويات

1. [الملخص التنفيذي والأولويات](#1-الملخص-التنفيذي-والأولويات)
2. [خط الأساس الحالي: ماذا يوجد فعلًا؟](#2-خط-الأساس-الحالي-ماذا-يوجد-فعلًا)
3. [مبادئ التصميم](#3-مبادئ-التصميم)
4. [تصميم الاقتصاد والحفظ](#4-تصميم-الاقتصاد-والحفظ)
5. [الكتالوج والتبويبات](#5-الكتالوج-والتبويبات)
6. [واجهة المتجر: الحالات والمعاينة](#6-واجهة-المتجر-الحالات-والمعاينة)
7. [كشك المتجر ثلاثي الأبعاد](#7-كشك-المتجر-ثلاثي-الأبعاد)
8. [الكود الجاهز للدمج](#8-الكود-الجاهز-للدمج)
9. [ملاحظات الدمج الدقيقة خطوة بخطوة](#9-ملاحظات-الدمج-الدقيقة-خطوة-بخطوة)
10. [المخاطر والحلول](#10-المخاطر-والحلول)
11. [خطة التنفيذ والتحقق](#11-خطة-التنفيذ-والتحقق)
12. [ملحق: جدول العناصر الكامل](#12-ملحق-جدول-العناصر-الكامل)

---

## 1) الملخص التنفيذي والأولويات

اللعبة اليوم تملك **نقاطًا لكل جولة** (`state.score`) و**جواهر ومهمات** و**أفضل نتيجة محفوظة** و**اختيار شخصية محفوظ**، لكنها لا تملك **محفظة دائمة** ولا **مخزونًا** ولا **متجرًا**. هذه الوثيقة تضيف:

- **عملة دائمة** «قطعة الشمس» تُجمع من الجواهر والمهام، منفصلة تمامًا عن `state.score` الذي يُصفَّر في كل جولة.
- **مخزون ومقتنيات دائم** في `localStorage['owg_shop_v1']` مع نسخة (version) وتحقق من صحة البيانات وترحيل آمن.
- **ستة تبويبات**: أسلحة، سيارات، طائرات، أدوات، قوى، شخصيات — كل عنصر ببطاقة سعر وندرة وزر «شراء / تجهيز».
- **كشك ثلاثي الأبعاد متوهج** في كل عالم، يُفتح بالاقتراب + زر (E على الكمبيوتر، زر «متجر» على اللمس).
- **واجهة CSS/HTML/JS كاملة** بنفس هوية الموقع (ذهبي/سماوي، خط Cairo، RTL، زجاج داكن).
- **معاينة تفصيلية** لكل عنصر قبل الشراء + إحصاءات على شكل أشرطة.
- **تأثيرات مربوطة فعليًا** بالأنظمة القائمة: النقاط، العملات، المغناطيس، السرعة، القفز، الانزلاق، النيترو، السيارة، ومظهر الشخصية.

### جدول الأولويات

| # | العمل | الأثر | الجهد | المخاطرة |
|---|---|---|---|---|
| 1 | محفظة + حفظ `owg_shop_v1` | 5 | S | منخفضة |
| 2 | إسناد عملات في `collectGem` | 5 | S | منخفضة |
| 3 | واجهة المتجر (تبويبات + بطاقات + معاينة) | 5 | M | منخفضة |
| 4 | كشك 3D + الاقتراب + `updatePrompt` + `E` | 5 | M | متوسطة |
| 5 | تأثيرات المجهّزات (مغناطيس/سرعة/نيترو/قفز/انزلاق) | 4 | S | منخفضة |
| 6 | سيارة المتجر المركونة عند الكشك | 4 | S | منخفضة |
| 7 | نبضة السلاح (F) تجمع الجواهر عن بعد | 4 | S | منخفضة |
| 8 | هالات وهيئات الشخصيات | 3 | S | منخفضة |
| 9 | أنيميشن الكشك + رسم أيقونته على الخريطة المصغرة | 2 | S | صفر |
| 10 | أصوات شراء/رفض وتلميحات لمسية | 2 | S | صفر |

**الحزمة السريعة (أعلى أثر في أقل وقت):** 1 + 2 + 3 + 5 = متجر كامل الوظائف دون لمس الفيزياء أو النموذج ثلاثي الأبعاد.

---

## 2) خط الأساس الحالي: ماذا يوجد فعلًا؟

هذا الجدول متحقق من الكود الحالي (وليس افتراضًا):

| النظام | الوضع الحالي | المرتكز (ابحث عنه) |
|---|---|---|
| الحالة العامة | كائن `state` واحد: `mode`, `themeKey`, `score`, `collected:Set`, `gems`, `cars`, `player`, `currentCar`, `character`, `nitro`… | `const state = {` |
| النقاط | `state.score` يبدأ من 0 في كل `playWorld` ويزيد داخل `collectGem` | `playWorld`, `collectGem` |
| الكومبو | جواهر متتالية خلال **7 ثوانٍ** تضاعف النقاط حتى ×5 | `collectGem` |
| الجواهر | `updateGems` يدوّرها ويسحبها (للمغناطيس) ويجمعها عند `2.1` قدمًا أو `3.1` داخل السيارة | `updateGems` |
| المهمة | `updateMissionUI` يعرض `collected.size / gemTotal`، والفوز عبر `showWin` | `updateMissionUI`, `showWin` |
| أفضل نتيجة | `saveBest()` يكتب `owg_best_<theme>` (أو `owg_best_custom_<hash>`)، ويُقرأ بـ `getBest` | `bestKey`, `saveBest`, `getBest` |
| الحفظ | `localStorage` مستخدم فقط لأفضل نتيجة و`owg_char` | `owg_best_`, `owg_char` |
| الشخصيات | `CHARACTERS` فيه **10 شخصيات** (hero, ninja, pyro, storm, sage, runner, acrobat, magnet, flyer, night) مع `renderCharacters` وحفظ الاختيار | `const CHARACTERS`, `renderCharacters` |
| الواجهات | `.overlay` + `.modal` + سمة `hidden`؛ `#loading`, `#pauseMenu`, `#winMenu`, `#worldMenu`, `#createMenu` | `showLoading`, `pauseGame`, `openWorldMenu`, `openCreateMenu` |
| تدفق اللعب | `playWorld` يبني العالم، يصفّر النقاط، ويخفي الواجهات ثم `state.mode='game'` | `playWorld` |
| الإيقاف | `pauseGame(true/false)` يبدّل `state.mode` بين `game` و`paused`، والحلقة الرئيسية تجمّد العالم عند `paused` | `pauseGame`, `animate` |
| التفاعل | `#prompt` يُظهر أقرب بوابة (`4.6`) أو سيارة (`3.6`)، و`E` تنفّذ السفر أو الركوب | `updatePrompt`, `updatePlayerFoot`, `keydown` |
| البوابات | موجودة في العوالم الفضائية فقط: حلقة متوهجة + منصة، وتُحرَّك في `updatePortals` | `updatePortals`, `state.portals` |
| السيارات | `makeCar(color,type)` بأنواع sedan/taxi/sports/pickup/police، والمركونة تُضاف إلى `state.cars` | `makeCar`, `/* ----- parked drivable cars ----- */` |
| الطائرات | **لا يوجد نظام مركبة جوية** في الكود الحالي | — |
| القتال | `state.enemies` تُنشأ في العوالم الفضائية لكن **لا يوجد إطلاق نار/سلاح** حاليًا | `state.enemies`, `state.powerShots` |

**الخلاصة التشخيصية:** البنية جاهزة تمامًا للمتجر: كائن حالة مركزي، حلقة تحديث واحدة، واجهات overlay موحّدة، ونظام حفظ محلي بسيط. الناقص هو **طبقة اقتصادية دائمة** و**واجهة متجر** و**كشك تفاعلي**. لا نلمس أي نظام قائم؛ نضيف فوقه فقط.

---

## 3) مبادئ التصميم

1. **النقاط للجولة، والعملة للرحلة.** `state.score` يُصفَّر في `playWorld`، لذلك لا تُخزَّن فيه العملات أبدًا. المحفظة كائن مستقل دائم.
2. **صفر تعديل على المنطق الأساسي.** كل تأثير يُقرأ بـ `Shop.effects()` داخل الأسطر القائمة، وقيمة افتراضية `1` أو `0` تعيد السلوك الأصلي حرفيًا عند عدم تجهيز شيء.
3. **لا محتوى يكسر اللعب.** لا نغلق الشخصيات الأساسية العشر؛ تبويب «شخصيات» يبيع **هيئات وهالات** تُطبَّق على الشخصية الحالية.
4. **الشفافية قبل الدفع.** المعاينة تُظهر الوصف والإحصاءات والسعر والندرة قبل الشراء.
5. **الحفظ المحلي فقط.** لا حسابات ولا خادم، مع `try/catch` حول كل قراءة/كتابة (كما يفعل الكود الحالي).
6. **الأداء أولًا.** كشك واحد منخفض التعديد وإضاءة نقطية واحدة فقط، ولا شيء يُبنى داخل حلقة الرسم.
7. **RTL أولًا.** كل الواجهة بالعربية واتجاه `dir="rtl"` الموروث من `<html>`، واللمس له أهداف ≥ 44px.

---

## 4) تصميم الاقتصاد والحفظ

### 4.1 العملة: «قطعة الشمس» (Sun Coins)

- **الرمز:** دائرة ذهبية بنجمة شمسية (SVG مضمّن في الكود، بلا صور خارجية).
- **المصادر:**

| المصدر | القيمة | أين تُمنح؟ |
|---|---|---|
| جوهرة واحدة | `10 × مضاعف الكومبو` (1..5) | داخل `collectGem` |
| إتمام المهمة | `+250` مرة واحدة لكل جولة | فرع `if(state.collected.size>=total)` |
| رصيد البداية | `200` لأول مرة فقط | `SHOP_START_COINS` |

- **المصارف:** شراء عناصر من 160 إلى 3200 قطعة.
- **التوازن المقترح:** جولة من 25 جوهرة بمتوسط كومبو ×2 ≈ 500 + 250 = 750 قطعة، أي عنصر أسطوري كل ~4 جولات.
- **ملاحظة:** إعادة اللعب تعيد الجواهر، وبالتالي يمكن جمع العملات مجددًا. هذا مقصود في لعبة مجانية بلا خادم. إن رغبت لاحقًا في حد يومي، أضف سقفًا في `Shop.addCoins` (مثال: `SHOP_DAILY_CAP` مع تاريخ اليوم في البيانات) دون تغيير بقية النظام.

### 4.2 مفتاح الحفظ وشكله

```json
{
  "v": 1,
  "coins": 1250,
  "owned": { "w_plasma": true, "c_sport": true, "h_frost": true },
  "equipped": { "weapons": "w_plasma", "cars": "c_sport", "characters": "h_frost" }
}
```

| القاعدة | التفصيل |
|---|---|
| المفتاح | `owg_shop_v1` — منفصل عن `owg_best_*` وعن `owg_char` |
| النسخة | `v:1` داخل JSON؛ أي نسخة أحدث تُقرأ بأمان (الحقول المعروفة فقط) |
| التحقق | `coins` يُقصّ إلى `0..999,999,999`؛ أي `owned` بمعرّف غير موجود في الكتالوج يُهمل؛ أي `equipped` لعنصر غير مملوك أو لتبويب خاطئ يُهمل |
| التلف | JSON غير صالح أو `localStorage` محظور → نبدأ بالقيم الافتراضية دون تعطّل |
| الحجم | أقل من 2KB — لا يهدد حصة `localStorage` |
| التزامن بين النوافذ | اختياري: مستمع `storage` لحدث `owg_shop_v1` يعيد `Shop.load()` ثم `Shop.render()` |

### 4.3 فصل المسؤوليات

| البيانات | المتغيّر | دورة الحياة |
|---|---|---|
| نقاط الجولة | `state.score` | تُصفَّر في `playWorld`، تُحفظ أفضل نتيجة فقط |
| رصيد العملة | `Shop.data.coins` | دائم عبر الجولات والعوالم |
| المقتنيات | `Shop.data.owned` | دائم |
| المجهّز | `Shop.data.equipped[tab]` | دائم — عنصر واحد لكل تبويب |
| الاختيار الحالي للشخصية | `state.character` + `owg_char` | كما هو، لا تلمسه الهيئات |
| الكومبو | `state.combo` | لكل جولة |

---

## 5) الكتالوج والتبويبات

### 5.1 التبويبات الستة

| المفتاح | الاسم | الأيقونة | ما تبيعه | كيف تؤثر؟
|---|---|---|---|
| `weapons` | أسلحة | ⚔️ | نبضة طاقة تُجمع الجواهر عن بعد بزر `F` | نصف قطر النبضة وتكلفة النيترو ومضاعفات النقاط |
| `cars` | سيارات | 🚗 | سيارة خاصة تُركن عند الكشك | `makeCar(type, paint)` + مضاعف تسارع/نيترو |
| `planes` | طائرات | ✈️ | أجنحة تحليق/انزلاق | تُفعّل وتقوّي الانزلاق الحالي (`glide`) |
| `tools` | أدوات | 🧰 | مغناطيس، أحذية، رادار، ساعة | مدى السحب، السرعة، نافذة الكومبو، العملات |
| `powers` | قوى | 🌟 | نقاط، نيترو، قفز، بركة | مضاعفات النقاط/النيترو/القفز/العملات |
| `characters` | شخصيات | 🦸 | هيئات وهالات | ألوان الشخصية + هالة دوّارة حولها |

> **ملاحظة صريحة:** لا يوجد في `index.html` نظام طيران مركبات ولا نظام قتال. لذلك «الطائرات» حاليًا = **تحسين الانزلاق** الموجود في `updatePlayerFoot` (امسك `Space` في الهواء)، و«الأسلحة» = **نبضة جمع طاقة** تعيد استخدام `collectGem`. هذا يحفظ الوعد بوظيفة حقيقية الآن، ويترك معرّفات العناصر جاهزة عند إضافة مركبة جوية أو قتال لاحقًا.

### 5.2 الندرة

| الندرة | اللون | السعر التقريبي | ملاحظة العرض |
|---|---|---|---|
| `common` | رمادي `#9ca3af` | 160 – 260 | حد رمادي هادئ |
| `rare` | سماوي `#38bdf8` | 520 – 700 | توهج سماوي |
| `epic` | بنفسجي `#a78bfa` | 1200 – 1600 | تدرج بنفسجي |
| `legendary` | ذهبي `#f5b942` | 2600 – 3200 | لمعة متحركة على البطاقة |

---

## 6) واجهة المتجر: الحالات والمعاينة

### 6.1 حالات زر العنصر

```
غير مملوك   → [🪙 650]  (شراء)
مملوك       → [تجهيز]
مجهّز       → [مجهّز ✓]  (معطّل)
رصيد ناقص   → اهتزاز البطاقة + «تحتاج N قطعة إضافية» + نغمة رفض
```

### 6.2 تسلسل الفتح والإغلاق

```
اللاعب يقترب من الكشك (≤ 4.2م)
        ↓
updatePrompt: «E لفتح المتجر» (أو زر «متجر» على اللمس)
        ↓
E / زر المتجر → Shop.open()
        ↓
إن كان mode==='game' → mode='paused' (تجميد العالم)
إظهار #shopMenu + تركيز زر الإغلاق
        ↓
شراء/تجهيز → حفظ فوري → إعادة رسم → تحديث HUD
        ↓
Esc / ✕ → Shop.close()
        ↓
إن لم تكن هناك واجهة أخرى مفتوحة → pauseGame(false) → عودة اللعب
```

### 6.3 المعاينة

عند اختيار بطاقة (نقر أو `Enter`/`Space`) تُحدَّث اللوحة الجانبية:

- أيقونة كبيرة متحركة (طفو خفيف + توهج بلون العنصر).
- الاسم + شارة الندرة + الوصف.
- أشرطة الإحصاءات (1..5) بأسماء عربية.
- السعر + زر «شراء وتجهيز» أو «تجهيز» أو «مجهّز ✓».

> اختياري لاحقًا: معاينة 3D حقيقية للسيارة/الطائرة عبر `makeCar` في مشهد مصغّر مستقل. لم أضمّنها لتفادي سياق WebGL إضافي على الأجهزة الضعيفة.

---

## 7) كشك المتجر ثلاثي الأبعاد

### 7.1 الشكل والموضع

- قاعدة مثمنة داكنة + منصة + أربعة أعمدة ذهبية + مظلة مخروطية + حلقة أرضية متوهجة.
- منضدة عرض سماوية + لافتة نصية مرسومة بـ`makeCanvas` («متجر العوالم — SHOP»).
- هولوغرام: ثماني وجوه (Octahedron) ذهبي يدور ويطفو + حلقة سماوية مضادة للدوران.
- إضاءة نقطية واحدة فقط (`PointLight`) بشدة أقل على اللمس.
- الموضع: إزاحة `[7, -7]` عن `theme.spawn`، مع فحص `pointFree` وبديل `freePoint`، والارتفاع `groundY`.
- الكشك يواجه نقطة الظهور، ويُضاف `{x,z,r:2.2}` إلى `state.circles` فلا يمكن اختراقه.

### 7.2 التفاعل

| الخطوة | الكمبيوتر | اللمس |
|---|---|---|
| اكتشاف القرب | `updatePlayerFoot` → `state.nearestShop` عند ≤ `4.2` | نفسه |
| الإشعار | `#prompt`: `E لفتح المتجر` | زر «متجر» في `#touchUI` |
| الفتح | `KeyE` | `#tShop` |
| الإغلاق | `Esc` أو ✕ | ✕ |
| إضافي | زر «المتجر» في قائمة الإيقاف | نفسه |

### 7.3 الأداء والتنظيف

- الكشك ~30 شبكة صغيرة وإضاءة واحدة؛ لا ظلال على معظم قطعه (`castShadow` على الأعمدة والمظلة فقط).
- `disposeScene()` الحالية تتولى تنظيف هندسته ومواده وخاماته عند تبديل العالم.
- لا نضيف أي شيء إلى حلقة الرسم سوى `updateShopKiosk(dt)` (بضعة تحويلات رياضية).

---

## 8) الكود الجاهز للدمج

> **ترتيب اللصق:** كل الكود التالي يُلصق **داخل `<script type="module">` الرئيسية** قبل قسم `Init` (ابحث عن `try{ state.character=localStorage.getItem('owg_char')`). هذا يضمن أن `Shop` مُهيّأ قبل أول `playWorld`. الكود محمي أصلاً حيث يلزم حتى لو لصقته في مكان آخر.

### 8.1 CSS — أضف داخل وسم `<style>` الرئيسي

```css
/* ===== 32-shop-system: واجهة المتجر ===== */
#shopMenu{z-index:70}
.shopModal{max-width:1040px;width:100%;max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;text-align:right;padding:22px 22px 14px;border-radius:26px;overflow:hidden}
.shopHead{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.shopHead h2{font-size:1.45rem;font-weight:900;margin:0}
.shopSub{color:var(--muted);font-weight:700;font-size:.82rem;margin:2px 0 0}
.shopWallet{display:flex;align-items:center;gap:8px;background:rgba(245,185,66,.14);border:1px solid rgba(245,185,66,.45);border-radius:999px;padding:8px 16px;color:var(--gold2);font-weight:900}
.shopWallet b{font-size:1.1rem}
.shopWallet small{color:var(--muted);font-weight:800;font-size:.68rem}
.shopCoin{display:inline-flex;width:20px;height:20px;flex:none}
.shopCoin svg{width:100%;height:100%}
.shopClose{margin-inline-start:auto;font-size:1.05rem;font-weight:900}
.shopTabs{display:flex;gap:8px;overflow-x:auto;padding:14px 2px 10px;scrollbar-width:thin}
.shopTab{flex:none;display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.06);border:1px solid var(--line);color:#dbe5fb;font-family:inherit;font-weight:900;font-size:.88rem;padding:9px 15px;border-radius:999px;transition:.2s;cursor:pointer}
.shopTab:hover{background:rgba(255,255,255,.13)}
.shopTab.active{background:linear-gradient(135deg,rgba(245,185,66,.3),rgba(34,211,238,.18));border-color:var(--gold);color:#fff}
.shopTabIcon{font-size:1rem}
.shopBody{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;min-height:0;flex:1;overflow:hidden}
.shopGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px;align-content:start;overflow:auto;padding:4px 4px 4px 0;max-height:52vh;max-height:52dvh}
.shopCard{position:relative;background:linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03));border:1px solid var(--line);border-radius:18px;padding:14px;cursor:pointer;transition:.22s;overflow:hidden}
.shopCard::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:.55;background:radial-gradient(140px circle at 80% 0%, var(--rar,#9ca3af), transparent 60%)}
.shopCard>*{position:relative}
.shopCard:hover{transform:translateY(-3px);border-color:var(--rar,#9ca3af)}
.shopCard.selected{border-color:var(--rar,#9ca3af);box-shadow:0 0 0 1px var(--rar,#9ca3af),0 14px 34px rgba(0,0,0,.35)}
.shopCard.equipped{background:linear-gradient(160deg,rgba(245,185,66,.16),rgba(10,16,30,.5))}
.shopCard.rarity-common{--rar:#9ca3af}
.shopCard.rarity-rare{--rar:#38bdf8}
.shopCard.rarity-epic{--rar:#a78bfa}
.shopCard.rarity-legendary{--rar:#f5b942}
.shopCard.rarity-legendary::after{content:'';position:absolute;top:0;bottom:0;left:-70%;width:45%;transform:skewX(-20deg);background:linear-gradient(100deg,transparent,rgba(255,223,138,.25),transparent);animation:shopShine 3.6s ease-in-out infinite}
@keyframes shopShine{55%{left:130%}100%{left:130%}}
.shopCardTop{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.shopCardIcon{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-size:1.55rem;background:color-mix(in srgb,var(--itemColor,#f5b942) 18%,rgba(8,13,25,.7));border:1px solid color-mix(in srgb,var(--itemColor,#f5b942) 45%,transparent);box-shadow:0 0 18px color-mix(in srgb,var(--itemColor,#f5b942) 30%,transparent)}
.shopCard h3{font-size:1rem;font-weight:900;margin-bottom:4px}
.shopCard p{color:var(--muted);font-size:.76rem;font-weight:600;line-height:1.6;min-height:2.6em;margin:0}
.shopRarity{font-size:.62rem;font-weight:900;padding:3px 9px;border-radius:999px;border:1px solid currentColor;white-space:nowrap}
.shopRarity.rarity-common{color:#9ca3af}
.shopRarity.rarity-rare{color:#38bdf8}
.shopRarity.rarity-epic{color:#a78bfa}
.shopRarity.rarity-legendary{color:#f5b942}
.shopCardFoot{display:flex;align-items:center;gap:8px;margin-top:10px}
.shopBuy{flex:1;border:0;border-radius:11px;padding:9px 10px;font-family:inherit;font-weight:900;font-size:.82rem;color:#241300;background:linear-gradient(135deg,var(--gold2),var(--gold));display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:.2s}
.shopBuy:hover{filter:brightness(1.08);transform:translateY(-1px)}
.shopBuy.equipped{background:rgba(34,197,94,.2);border:1px solid rgba(34,197,94,.5);color:#6ee7a3}
.shopBuy:disabled{cursor:default;opacity:.85}
.shopPreview{background:rgba(255,255,255,.045);border:1px solid var(--line);border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:8px;overflow:auto;max-height:52vh;max-height:52dvh}
.shopPreviewHolo{height:120px;border-radius:16px;display:grid;place-items:center;font-size:3.2rem;background:radial-gradient(circle at 50% 45%,color-mix(in srgb,var(--itemColor,#f5b942) 30%,transparent),rgba(8,13,25,.75) 70%);border:1px solid color-mix(in srgb,var(--itemColor,#f5b942) 40%,transparent);animation:shopFloat 3.2s ease-in-out infinite}
@keyframes shopFloat{50%{transform:translateY(-5px)}}
.shopPreview h3{font-size:1.1rem;font-weight:900;margin:0}
.shopPreview p{color:var(--muted);font-size:.8rem;font-weight:600;line-height:1.7;margin:0}
.shopStats{display:flex;flex-direction:column;gap:6px;margin:4px 0}
.shopStat{display:flex;align-items:center;gap:8px;font-size:.72rem;font-weight:800;color:#d7e1f8}
.shopStat>span{width:40px;flex:none;color:var(--muted)}
.shopStat>b{flex:1;display:flex;gap:3px}
.shopStat i{flex:1;height:5px;border-radius:99px;background:rgba(255,255,255,.12)}
.shopStat i.on{background:linear-gradient(90deg,var(--gold),var(--cyan))}
.shopPreviewPrice{display:flex;align-items:center;gap:6px;font-weight:900;color:var(--gold2);margin-top:auto}
.shopPreviewBuy{width:100%;justify-content:center}
.shopFoot{margin-top:10px;display:flex;align-items:center;gap:10px}
.shopHint{color:var(--muted);font-size:.72rem;font-weight:700}
@keyframes shopDeny{20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
.shopCard.deny{animation:shopDeny .38s ease}
/* شارة العملة في HUD */
.coinPill{color:var(--gold2);transition:.2s}
.coinPill.bump{transform:scale(1.18);background:rgba(245,185,66,.35)}
.coinPop{top:47%!important;color:#ffdf8a!important;font-size:1.35rem!important}
body.touch .hudPill.coinPill{display:flex}
.tBtn.tShop{background:linear-gradient(135deg,rgba(245,185,66,.92),rgba(255,138,60,.92));color:#241300;border-color:#ffdf8a}
@media(max-width:820px){
  .shopModal{max-height:94dvh;padding:16px 12px 10px}
  .shopBody{grid-template-columns:1fr;overflow:auto}
  .shopGrid{max-height:none;overflow:visible;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
  .shopPreview{max-height:none;order:2}
  .shopHead h2{font-size:1.15rem}
  .shopWallet{padding:6px 12px}
  .shopFoot{display:none}
}
@media(max-height:640px){.shopPreviewHolo{height:80px;font-size:2.2rem}}
```

### 8.2 HTML — أضف الواجهات والشارات

**أ) بعد واجهة `#createMenu` وقبل `#webglError`:** المتجر الكامل.

```html
<!-- ================= متجر العوالم (32) ================= -->
<div class="overlay" id="shopMenu" hidden>
  <div class="modal shopModal" role="dialog" aria-modal="true" aria-labelledby="shopTitle">
    <div class="shopHead">
      <div>
        <h2 id="shopTitle">🛒 متجر العوالم</h2>
        <p class="shopSub">اشترِ، جهّز، وانطلق — كل مشترياتك محفوظة في جهازك.</p>
      </div>
      <div class="shopWallet">
        <span class="shopCoin" id="shopCoinIcon"></span>
        <b id="shopCoins">0</b>
        <small>قطعة شمس</small>
      </div>
      <button class="iconBtn shopClose" id="shopClose" title="إغلاق (Esc)" aria-label="إغلاق المتجر">✕</button>
    </div>
    <nav class="shopTabs" id="shopTabs" aria-label="أقسام المتجر"></nav>
    <div class="shopBody">
      <div class="shopGrid" id="shopGrid"></div>
      <aside class="shopPreview" aria-live="polite">
        <div class="shopPreviewHolo" id="shopPreviewHolo"><span id="shopPreviewIcon">🛒</span></div>
        <h3 id="shopPreviewName">اختر عنصرًا</h3>
        <span class="shopRarity" id="shopPreviewRarity">—</span>
        <p id="shopPreviewDesc">اضغط على أي بطاقة لمعاينة تفاصيلها قبل الشراء.</p>
        <div class="shopStats" id="shopPreviewStats"></div>
        <div class="shopPreviewPrice"><span class="shopCoin"></span><b id="shopPreviewPrice">0</b></div>
        <button class="btn btnGold shopPreviewBuy" id="shopPreviewBuy" hidden>شراء وتجهيز</button>
      </aside>
    </div>
    <div class="shopFoot">
      <span class="shopHint">💡 اجمع الجواهر في أي عالم لتربح قطع الشمس • Esc للإغلاق</span>
    </div>
  </div>
</div>
```

**ب) داخل `.topBar` في `#gameUI` بعد `#scorePill`:** شارة العملة.

```html
<div class="hudPill coinPill" id="coinPill" title="قطع الشمس">
  <svg viewBox="0 0 24 24" fill="#f5b942" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.6 9.4c0-1.3 1.1-2.3 2.4-2.3s2.4 1 2.4 2.3c0 1.4-1.2 1.9-2.4 2.3-1.2.4-2.4.9-2.4 2.3 0 1.3 1.1 2.3 2.4 2.3s2.4-1 2.4-2.3" stroke="#5c3d05" stroke-width="2" fill="none" stroke-linecap="round"/></svg>
  <span id="coinTxt">0</span>
</div>
```

**ج) داخل `#touchUI` في `.touchBtns` (قبل `#tCam`):** زر المتجر اللمسي.

```html
<button class="tBtn tShop" id="tShop" hidden>متجر</button>
```

**د) داخل `#pauseMenu` بعد زر «متابعة اللعب»:** وصول سريع للمتجر.

```html
<button class="btn btnGhost" id="btnPauseShop">🛒 المتجر</button>
```

### 8.3 JS — نظام المتجر الكامل

> يُلصق داخل الوحدة الرئيسية قبل `Init`. الكود كامل ومستقل: يبني الكتالوج، يحفظ، يرسم الواجهة، يبني الكشك، يربط الأزرار، ويضيف نبضة السلاح.

```js
/* ============================================================
   وكيل 7/10 — 32-shop-system.js
   نظام متاجر كامل للعوالم المفتوحة
   ------------------------------------------------------------
   • محفظة «قطع الشمس» دائمة في localStorage (منفصلة عن score).
   • مخزون ومقتنيات + تجهيز عنصر واحد لكل تبويب.
   • ستة تبويبات: أسلحة، سيارات، طائرات، أدوات، قوى، شخصيات.
   • كشك ثلاثي الأبعاد متوهج في كل عالم يُفتح بالاقتراب + E.
   • معاينة تفصيلية لكل عنصر قبل الشراء.
   • كل الدوال هنا تُضاف ولا تحذف أي شيء من index.html.

   مكان اللصق: داخل <script type="module"> الرئيسية،
   قبل قسم Init (ابحث عن: try{ state.character=localStorage.getItem('owg_char') ).
   ============================================================ */

/* ---------- 1) الثوابت والإعدادات ---------- */
const SHOP_KEY = 'owg_shop_v1';          // مفتاح الحفظ الدائم
const SHOP_START_COINS = 200;             // رصيد أول مرة فقط
const SHOP_COIN_PER_GEM = 10;             // عملات لكل جوهرة × مضاعف الكومبو
const SHOP_MISSION_BONUS = 250;           // مكافأة إتمام المهمة
const SHOP_KIOSK_OFFSET = [7, -7];        // إزاحة الكشك عن نقطة الظهور [x,z]
const SHOP_NEAR = 4.2;                    // مسافة فتح المتجر بالأمتار

/* ألوان وأسماء الندرة */
const SHOP_RARITY = {
  common:    { name:'عادي',   color:'#9ca3af' },
  rare:      { name:'نادر',   color:'#38bdf8' },
  epic:      { name:'ملحمي',  color:'#a78bfa' },
  legendary: { name:'أسطوري', color:'#f5b942' },
};

/* أيقونة العملة SVG (بلا صور خارجية) */
const SHOP_COIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="#f5b942" stroke="#b9821d" stroke-width="1.4"/><path d="M12 5.4l1.7 4.3 4.6.4-3.5 3 1.1 4.5L12 15l-3.9 2.6 1.1-4.5-3.5-3 4.6-.4z" fill="#fff3c4" stroke="#8a5a05" stroke-width=".9" stroke-linejoin="round"/></svg>';

/* أسماء أشرطة الإحصاءات */
const SHOP_STAT_NAMES = { power:'قوة', range:'مدى', speed:'سرعة', grip:'تماسك', nitro:'نيترو', lift:'رفع', glide:'انزلاق', luck:'حظ', aura:'هالة', style:'مظهر' };

/* ---------- 2) التبويبات ---------- */
const SHOP_TABS = [
  { key:'weapons',    name:'أسلحة',   icon:'⚔️' },
  { key:'cars',       name:'سيارات',  icon:'🚗' },
  { key:'planes',     name:'طائرات',  icon:'✈️' },
  { key:'tools',      name:'أدوات',   icon:'🧰' },
  { key:'powers',     name:'قوى',     icon:'🌟' },
  { key:'characters', name:'شخصيات',  icon:'🦸' },
];

/* ---------- 3) الكتالوج ----------
   كل عنصر: id, tab, name, desc, price, rarity, icon, color,
   stats (للمعاينة), fx (تأثيرات تُجمع في Shop.effects),
   car (لسيارات المتجر), skin (لهيئات الشخصيات).
   لإضافة عنصر جديد: أضف سطرًا هنا فقط — الواجهة تتولى الباقي. */
const SHOP_ITEMS = [
  /* ---------- أسلحة: نبضة طاقة تجمع الجواهر عن بعد (زر F) ---------- */
  { id:'w_spark', tab:'weapons', name:'سيف الشرار', desc:'نبضة قصيرة المدى تفتح طريقك بين الجواهر.', price:160, rarity:'common', icon:'🗡️', color:'#9ca3af', stats:{ power:1, range:2, speed:2 }, fx:{ pulseRadius:6, pulseCost:12 } },
  { id:'w_plasma', tab:'weapons', name:'بندقية البلازما', desc:'نبضة أوسع تلتقط الجواهر حولك بدقة أعلى.', price:520, rarity:'rare', icon:'🔫', color:'#38bdf8', stats:{ power:2, range:3, speed:3 }, fx:{ pulseRadius:10, pulseCost:15, scoreMul:1.05 } },
  { id:'w_thunder', tab:'weapons', name:'صولجان الرعد', desc:'صعقة واسعة تكسر تباعد الجواهر وتضاعف الكومبو.', price:1200, rarity:'epic', icon:'⚡', color:'#a78bfa', stats:{ power:4, range:4, speed:3 }, fx:{ pulseRadius:14, pulseCost:18, scoreMul:1.1, comboWindow:1 } },
  { id:'w_void', tab:'weapons', name:'قاذف الفراغ', desc:'فتحة فراغ تسحب كل جوهرة في مدى هائل.', price:2800, rarity:'legendary', icon:'🌌', color:'#f5b942', stats:{ power:5, range:5, speed:4 }, fx:{ pulseRadius:20, pulseCost:20, scoreMul:1.15, coinMul:1.1 } },

  /* ---------- سيارات: سيارة خاصة تُركن بجانب كشك المتجر في كل عالم ---------- */
  { id:'c_taxi', tab:'cars', name:'تاكسي المدينة', desc:'سيارة مدينة كلاسيكية بأبواب صفراء لامعة.', price:220, rarity:'common', icon:'🚕', color:'#f5b921', stats:{ speed:2, grip:2, nitro:2 }, fx:{ carMul:1.02 }, car:{ type:'taxi', paint:0xf5b921 } },
  { id:'c_sport', tab:'cars', name:'الصاروخ الأحمر', desc:'رياضية انسيابية: تسارع أقوى ومظهر جريء.', price:650, rarity:'rare', icon:'🏎️', color:'#dc2626', stats:{ speed:4, grip:3, nitro:3 }, fx:{ carMul:1.08 }, car:{ type:'sports', paint:0xdc2626 } },
  { id:'c_police', tab:'cars', name:'مطاردة الليل', desc:'سيارة شرطة بأضواء وامضة ونيترو أسرع.', price:1400, rarity:'epic', icon:'🚓', color:'#e5e7eb', stats:{ speed:4, grip:4, nitro:4 }, fx:{ carMul:1.12, nitroRegen:1.15 }, car:{ type:'police', paint:0xf1f5f9 } },
  { id:'c_phantom', tab:'cars', name:'شبح النيون', desc:'أسرع سيارة في العوالم: تسارع ونيترو لا ينتهيان.', price:3000, rarity:'legendary', icon:'🏎️', color:'#22d3ee', stats:{ speed:5, grip:5, nitro:5 }, fx:{ carMul:1.2, nitroRegen:1.3 }, car:{ type:'sports', paint:0x22d3ee } },

  /* ---------- طائرات: تحسين التحليق/الانزلاق (امسك Space في الهواء) ---------- */
  { id:'p_glider', tab:'planes', name:'شراعية النسيم', desc:'انزلاق هادئ يمدّ مسافتك في الهواء.', price:260, rarity:'common', icon:'🪂', color:'#9ca3af', stats:{ lift:2, speed:1, glide:2 }, fx:{ glideLift:1.15 } },
  { id:'p_copter', tab:'planes', name:'مروحية المدينة', desc:'رفع أفضل وقفزة أعلى عند الإقلاع.', price:700, rarity:'rare', icon:'🚁', color:'#38bdf8', stats:{ lift:3, speed:2, glide:3 }, fx:{ glideLift:1.3, jumpMul:1.05 } },
  { id:'p_star', tab:'planes', name:'طائرة النجوم', desc:'انزلاق سريع بسرعة أفقية أعلى.', price:1600, rarity:'epic', icon:'🛸', color:'#a78bfa', stats:{ lift:4, speed:3, glide:4 }, fx:{ glideLift:1.5, speedMul:1.06 } },
  { id:'p_phoenix', tab:'planes', name:'العنقاء الذهبية', desc:'أجنحة أسطورية: تحليق طويل ونيترو متجدد.', price:3200, rarity:'legendary', icon:'🦅', color:'#f5b942', stats:{ lift:5, speed:4, glide:5 }, fx:{ glideLift:1.75, jumpMul:1.1, nitroRegen:1.2 } },

  /* ---------- أدوات ---------- */
  { id:'t_magnet', tab:'tools', name:'مغناطيس العملات', desc:'يسحب الجواهر من مسافة أبعد.', price:200, rarity:'common', icon:'🧲', color:'#9ca3af', stats:{ range:2, luck:1, speed:1 }, fx:{ magnet:3 } },
  { id:'t_boots', tab:'tools', name:'أحذية الريح', desc:'خطوة أخفّ وجري أسرع.', price:560, rarity:'rare', icon:'👟', color:'#38bdf8', stats:{ range:1, luck:2, speed:3 }, fx:{ speedMul:1.08 } },
  { id:'t_radar', tab:'tools', name:'رادار الكنوز', desc:'مدى مغناطيسي أوسع ونافذة كومبو أطول.', price:1200, rarity:'epic', icon:'📡', color:'#a78bfa', stats:{ range:4, luck:3, speed:2 }, fx:{ magnet:5, comboWindow:2 } },
  { id:'t_chrono', tab:'tools', name:'ساعة الكومبو', desc:'كل كومبو يدوم أطول وتزيد عملاتك.', price:2600, rarity:'legendary', icon:'⏳', color:'#f5b942', stats:{ range:3, luck:5, speed:3 }, fx:{ comboWindow:4, coinMul:1.15 } },

  /* ---------- قوى ---------- */
  { id:'pw_focus', tab:'powers', name:'صفاء الذهن', desc:'نقاط أكثر من كل جوهرة.', price:240, rarity:'common', icon:'🔮', color:'#9ca3af', stats:{ power:2, aura:1, luck:2 }, fx:{ scoreMul:1.05 } },
  { id:'pw_nitro', tab:'powers', name:'قلب النيترو', desc:'نيترو يتجدد أسرع ويشحن أكثر.', price:600, rarity:'rare', icon:'💠', color:'#38bdf8', stats:{ power:3, aura:2, luck:2 }, fx:{ nitroRegen:1.35, nitroGain:1.15 } },
  { id:'pw_moon', tab:'powers', name:'قفزة القمر', desc:'قفز أطول وسرعة إضافية خفيفة.', price:1300, rarity:'epic', icon:'🌙', color:'#a78bfa', stats:{ power:4, aura:3, luck:3 }, fx:{ jumpMul:1.15, speedMul:1.05 } },
  { id:'pw_sun', tab:'powers', name:'بركة الشمس', desc:'أثرى هالة: عملات ونقاط مضاعفة.', price:3000, rarity:'legendary', icon:'☀️', color:'#f5b942', stats:{ power:5, aura:5, luck:5 }, fx:{ coinMul:1.25, scoreMul:1.1 } },

  /* ---------- شخصيات: هيئات وهالات تُطبَّق على الشخصية الحالية ---------- */
  { id:'h_ember', tab:'characters', name:'هالة الجمر', desc:'هالة نارية برتقالية تدور حول بطلِك.', price:210, rarity:'common', icon:'🔥', color:'#ff6a3c', stats:{ style:2, aura:2, luck:1 }, fx:{}, skin:{ aura:0xff6a3c, shirt:0xb91c1c } },
  { id:'h_frost', tab:'characters', name:'عباءة الصقيع', desc:'لون ثلجي بارد وهالة زرقاء ساكنة.', price:580, rarity:'rare', icon:'❄️', color:'#9fd8ff', stats:{ style:3, aura:3, luck:2 }, fx:{}, skin:{ aura:0x9fd8ff, shirt:0x0ea5e9, cap:0xe0f2fe } },
  { id:'h_neon', tab:'characters', name:'طيف النيون', desc:'هالة سماوية نابضة تميزك في الظلام.', price:1250, rarity:'epic', icon:'🟣', color:'#22d3ee', stats:{ style:4, aura:4, luck:3 }, fx:{}, skin:{ aura:0x22d3ee, shirt:0x7c3aed, cap:0x22d3ee } },
  { id:'h_gold', tab:'characters', name:'تاج الذهب', desc:'هالة ذهبية ملكية وعملات أوفر.', price:2900, rarity:'legendary', icon:'👑', color:'#f5b942', stats:{ style:5, aura:5, luck:5 }, fx:{ coinMul:1.05 }, skin:{ aura:0xf5b942, shirt:0x7c2d12, cap:0xf5b942 } },
];

/* ---------- 4) البيانات الدائمة ---------- */
const SHOP_DATA = { v:1, coins:SHOP_START_COINS, owned:{}, equipped:{} };

const Shop = {
  data: SHOP_DATA,
  tab: 'weapons',
  sel: null,

  /* --- تحميل آمن: يتجاهل التلف والحظر --- */
  load(){
    try{
      const raw = localStorage.getItem(SHOP_KEY);
      if(!raw) return;
      const d = JSON.parse(raw);
      if(!d || typeof d !== 'object') return;
      this.data.coins = clamp(Math.floor(Number(d.coins) || 0), 0, 999999999);
      this.data.owned = {};
      if(d.owned && typeof d.owned === 'object'){
        for(const id of Object.keys(d.owned)) if(d.owned[id] && this.get(id)) this.data.owned[id] = true;
      }
      this.data.equipped = {};
      if(d.equipped && typeof d.equipped === 'object'){
        for(const tab of Object.keys(d.equipped)){
          const it = this.get(d.equipped[tab]);
          if(it && it.tab === tab && this.data.owned[it.id]) this.data.equipped[tab] = it.id;
        }
      }
    }catch(e){ /* بيانات تالفة أو localStorage محظور → القيم الافتراضية */ }
  },

  save(){
    this.data.v = 1;
    try{ localStorage.setItem(SHOP_KEY, JSON.stringify(this.data)); }catch(e){}
  },

  /* --- استعلامات --- */
  get(id){ return SHOP_ITEMS.find(i => i.id === id) || null; },
  owned(id){ return !!this.data.owned[id]; },
  equipped(tab){ return this.get(this.data.equipped[tab]); },

  /* --- تجميع تأثيرات كل المجهّزات (يُستدعى مرة لكل إطار/دالة) --- */
  effects(){
    const out = { coinMul:1, scoreMul:1, magnet:0, comboWindow:0, nitroRegen:1, nitroGain:1, speedMul:1, jumpMul:1, carMul:1, glideLift:1, pulseRadius:0, pulseCost:99 };
    for(const tab of Object.keys(this.data.equipped)){
      const it = this.get(this.data.equipped[tab]);
      if(!it || !it.fx) continue;
      for(const [k,v] of Object.entries(it.fx)){
        if(k === 'pulseRadius') out.pulseRadius = Math.max(out.pulseRadius, v);
        else if(k === 'pulseCost') out.pulseCost = Math.min(out.pulseCost, v);
        else if(k.endsWith('Mul')) out[k] = (out[k] || 1) * v;
        else out[k] = (out[k] || 0) + v;
      }
    }
    return out;
  },

  /* --- مظهر الشخصية: يدمج الهيئة فوق الأساس دون تعديله --- */
  characterOf(key){
    const base = CHARACTERS[key] || CHARACTERS.hero;
    const it = this.equipped('characters');
    const sk = it && it.skin;
    if(!sk) return base;
    return Object.assign({}, base, {
      shirt: sk.shirt ?? base.shirt,
      pants: sk.pants ?? base.pants,
      cap: sk.cap ?? base.cap,
    });
  },

  /* --- العملة --- */
  addCoins(n){
    n = Math.max(0, Math.floor(Number(n) || 0));
    if(!n) return;
    this.data.coins = Math.min(999999999, this.data.coins + n);
    this.save(); this.updateHud();
    const pill = $('#coinPill');
    if(pill){
      pill.classList.remove('bump'); void pill.offsetWidth;
      pill.classList.add('bump');
      setTimeout(() => pill.classList.remove('bump'), 280);
    }
    const ui = $('#gameUI');
    if(ui && !ui.hidden){
      const pop = document.createElement('div');
      pop.className = 'scorePop coinPop';
      pop.textContent = '+' + n;
      pop.style.left = (52 + Math.random() * 10) + '%';
      ui.appendChild(pop);
      setTimeout(() => pop.remove(), 1000);
    }
  },

  updateHud(){
    const txt = this.data.coins.toLocaleString('en-US');
    const a = $('#coinTxt'); if(a) a.textContent = txt;
    const b = $('#shopCoins'); if(b) b.textContent = txt;
  },

  /* --- شراء / تجهيز --- */
  buy(id){
    const it = this.get(id); if(!it) return;
    if(this.owned(id)){ this.equip(id); return; }
    if(this.data.coins < it.price){ this.deny(it); return; }
    this.data.coins -= it.price;
    this.data.owned[id] = true;
    this.data.equipped[it.tab] = id;
    this.save(); this.render(); this.select(id); this.updateHud();
    try{ AudioSys.tone(660, 0.12, 'triangle', 0.16); AudioSys.tone(990, 0.22, 'triangle', 0.14, 0.08); }catch(e){}
    showToast('اشتريت «' + it.name + '» وجهّزته ✓');
    document.dispatchEvent(new CustomEvent('shop:change', { detail:{ id:it.id, item:it } }));
  },

  equip(id){
    const it = this.get(id); if(!it || !this.owned(id)) return;
    if(this.data.equipped[it.tab] === id) return;
    this.data.equipped[it.tab] = id;
    this.save(); this.render(); this.select(id);
    try{ AudioSys.tone(520, 0.1, 'triangle', 0.12); }catch(e){}
    showToast('جهّزت «' + it.name + '»');
    document.dispatchEvent(new CustomEvent('shop:change', { detail:{ id:it.id, item:it } }));
  },

  deny(it){
    const card = document.querySelector('.shopCard[data-id="' + it.id + '"]');
    if(card){ card.classList.remove('deny'); void card.offsetWidth; card.classList.add('deny'); }
    try{ AudioSys.tone(140, 0.16, 'sawtooth', 0.12, 0, 90); }catch(e){}
    showToast('تحتاج ' + (it.price - this.data.coins) + ' قطعة شمس إضافية');
  },

  /* --- رسم الواجهة --- */
  render(){
    this.renderTabs(); this.renderGrid(); this.updateHud();
    const sel = this.get(this.sel);
    if(!sel || sel.tab !== this.tab){
      this.sel = null;
      const first = SHOP_ITEMS.find(i => i.tab === this.tab);
      if(first) this.select(first.id);
    }else{
      this.select(this.sel);
    }
  },

  renderTabs(){
    const el = $('#shopTabs'); if(!el) return;
    el.innerHTML = '';
    for(const t of SHOP_TABS){
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'shopTab' + (this.tab === t.key ? ' active' : '');
      b.innerHTML = '<span class="shopTabIcon">' + t.icon + '</span>' + t.name;
      b.addEventListener('click', () => { this.tab = t.key; this.sel = null; this.render(); try{ AudioSys.click(); }catch(e){} });
      el.appendChild(b);
    }
  },

  renderGrid(){
    const grid = $('#shopGrid'); if(!grid) return;
    grid.innerHTML = '';
    for(const it of SHOP_ITEMS.filter(i => i.tab === this.tab)){
      const owned = this.owned(it.id);
      const eq = this.data.equipped[it.tab] === it.id;
      const card = document.createElement('article');
      card.className = 'shopCard rarity-' + it.rarity + (eq ? ' equipped' : '') + (this.sel === it.id ? ' selected' : '');
      card.dataset.id = it.id;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', it.name + ' — ' + SHOP_RARITY[it.rarity].name);
      const buyInner = owned ? (eq ? 'مجهّز ✓' : 'تجهيز') : '<span class="shopCoin">' + SHOP_COIN_SVG + '</span>' + it.price;
      card.innerHTML =
        '<div class="shopCardTop">' +
          '<span class="shopCardIcon" style="--itemColor:' + it.color + '">' + it.icon + '</span>' +
          '<span class="shopRarity rarity-' + it.rarity + '">' + SHOP_RARITY[it.rarity].name + '</span>' +
        '</div>' +
        '<h3>' + it.name + '</h3>' +
        '<p>' + it.desc + '</p>' +
        '<div class="shopCardFoot">' +
          '<button class="shopBuy' + (eq ? ' equipped' : '') + '"' + (eq ? ' disabled' : '') + '>' + buyInner + '</button>' +
        '</div>';
      const btn = card.querySelector('.shopBuy');
      btn.addEventListener('click', e => { e.stopPropagation(); if(owned) this.equip(it.id); else this.buy(it.id); });
      card.addEventListener('click', () => this.select(it.id));
      card.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); this.select(it.id); } });
      grid.appendChild(card);
    }
  },

  select(id){
    const it = this.get(id); if(!it) return;
    this.sel = id;
    const holo = $('#shopPreviewHolo');
    if(holo) holo.style.setProperty('--itemColor', it.color);
    const icon = $('#shopPreviewIcon'); if(icon) icon.textContent = it.icon;
    const name = $('#shopPreviewName'); if(name) name.textContent = it.name;
    const rar = $('#shopPreviewRarity');
    if(rar){ rar.textContent = SHOP_RARITY[it.rarity].name; rar.className = 'shopRarity rarity-' + it.rarity; }
    const desc = $('#shopPreviewDesc'); if(desc) desc.textContent = it.desc;
    const stats = $('#shopPreviewStats');
    if(stats){
      stats.innerHTML = Object.entries(it.stats || {}).map(([k, v]) => {
        const label = SHOP_STAT_NAMES[k] || k;
        const n = Math.max(1, Math.min(5, Math.round(v)));
        let bars = '';
        for(let i = 1; i <= 5; i++) bars += '<i class="' + (i <= n ? 'on' : '') + '"></i>';
        return '<div class="shopStat"><span>' + label + '</span><b>' + bars + '</b></div>';
      }).join('');
    }
    const price = $('#shopPreviewPrice'); if(price) price.textContent = it.price;
    const btn = $('#shopPreviewBuy');
    if(btn){
      const owned = this.owned(id);
      const eq = this.data.equipped[it.tab] === id;
      btn.hidden = false; btn.disabled = eq; btn.dataset.id = id;
      btn.textContent = eq ? 'مجهّز ✓' : owned ? 'تجهيز' : 'شراء وتجهيز';
    }
    document.querySelectorAll('.shopCard').forEach(c => c.classList.toggle('selected', c.dataset.id === id));
  },

  /* --- فتح / إغلاق متكامل مع نظام الإيقاف الحالي --- */
  open(){
    if(!$('#shopMenu').hidden) return;
    if(state.mode === 'game') state.mode = 'paused';
    this.render();
    $('#shopMenu').hidden = false;
    const pr = $('#prompt'); if(pr) pr.hidden = true;
    const ts = $('#tShop'); if(ts) ts.hidden = true;
    try{ AudioSys.click(); }catch(e){}
    const c = $('#shopClose'); if(c && c.focus) c.focus();
  },

  close(){
    if($('#shopMenu').hidden) return;
    $('#shopMenu').hidden = true;
    const busy = !$('#pauseMenu').hidden || !$('#winMenu').hidden || !$('#worldMenu').hidden || !$('#createMenu').hidden;
    if(state.mode === 'paused' && !busy) pauseGame(false);
    try{ AudioSys.click(); }catch(e){}
  },

  wire(){
    // املأ أيقونة العملة الثابتة في المحفظة والمعاينة (بطاقات العناصر تبنيها بنفسها)
    document.querySelectorAll('.shopCoin').forEach(el => { if(!el.childElementCount) el.innerHTML = SHOP_COIN_SVG; });
    const close = $('#shopClose'); if(close) close.addEventListener('click', () => this.close());
    const buy = $('#shopPreviewBuy');
    if(buy) buy.addEventListener('click', e => { const id = e.currentTarget.dataset.id; if(id) this.buy(id); });
    const t = $('#tShop');
    if(t) t.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.open(); });
    const pb = $('#btnPauseShop');
    if(pb) pb.addEventListener('click', () => this.open());
  },
};

/* ---------- 5) كشك المتجر ثلاثي الأبعاد ---------- */
function buildShopKiosk(scene, theme){
  const sp = theme.spawn || [0, 0];
  let x = sp[0] + SHOP_KIOSK_OFFSET[0], z = sp[1] + SHOP_KIOSK_OFFSET[1];
  // موضع آمن: لا مبنى ولا سيارة مركونة ولا جوهرة قريبة جدًا
  const spotFree = (px, pz) => {
    if(!pointFree(px, pz, 3, 2.5)) return false;
    for(const c of state.cars){ const p = c.group.position; if(Math.hypot(p.x - px, p.z - pz) < 5) return false; }
    for(const g of state.gems){ if(Math.hypot(g.x - px, g.z - pz) < 4) return false; }
    return true;
  };
  if(!spotFree(x, z)){
    for(let i = 0; i < 10; i++){
      const p = freePoint(4, theme.boundMode === 'circle' ? 125 : 132);
      if(spotFree(p.x, p.z)){ x = p.x; z = p.z; break; }
    }
  }
  const gy = groundY(x, z);
  const g = new THREE.Group();
  g.position.set(x, gy, z);
  g.rotation.y = Math.atan2(sp[0] - x, sp[1] - z); // يواجه نقطة الظهور

  const matDark = new THREE.MeshStandardMaterial({ color:0x151b2b, roughness:0.55, metalness:0.5 });
  const matGold = new THREE.MeshStandardMaterial({ color:0xf5b942, emissive:0xf5b942, emissiveIntensity:0.55, roughness:0.32, metalness:0.7 });
  const matCyan = new THREE.MeshStandardMaterial({ color:0x0e7490, emissive:0x22d3ee, emissiveIntensity:1.5, roughness:0.25, metalness:0.35 });

  // قاعدة مثمنة + منصة
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.75, 0.4, 8), matDark);
  base.position.y = 0.2; base.receiveShadow = true; g.add(base);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.15, 0.32, 8), matDark);
  deck.position.y = 0.56; deck.receiveShadow = true; g.add(deck);

  // حلقة أرضية متوهجة
  const ringMat = new THREE.MeshBasicMaterial({ color:0xf5b942, transparent:true, opacity:0.3, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.35, 44), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);

  // أربعة أعمدة + مظلة
  for(let i = 0; i < 4; i++){
    const a = i * Math.PI / 2 + Math.PI / 4;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.35, 8), matGold);
    col.position.set(Math.cos(a) * 1.75, 1.75, Math.sin(a) * 1.75);
    col.castShadow = true; g.add(col);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 0.85, 8), matDark);
  roof.position.y = 3.15; roof.castShadow = true; g.add(roof);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.055, 8, 8), matGold);
  trim.rotation.x = Math.PI / 2; trim.position.y = 2.78; g.add(trim);

  // منضدة العرض
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 0.8), matDark);
  counter.position.set(0, 0.95, 1.15); counter.castShadow = true; g.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.95), matCyan);
  counterTop.position.set(0, 1.46, 1.15); g.add(counterTop);

  // لافتة نصية مرسومة بالكانفاس
  const signTex = makeCanvas(512, 128, (ctx) => {
    ctx.fillStyle = 'rgba(8,12,24,0.94)'; ctx.fillRect(0, 0, 512, 128);
    const grd = ctx.createLinearGradient(0, 0, 512, 0);
    grd.addColorStop(0, '#f5b942'); grd.addColorStop(0.5, '#ffdf8a'); grd.addColorStop(1, '#22d3ee');
    ctx.strokeStyle = grd; ctx.lineWidth = 6; ctx.strokeRect(7, 7, 498, 114);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 56px Cairo, Tahoma, sans-serif'; ctx.fillStyle = grd;
    ctx.fillText('متجر العوالم', 256, 52);
    ctx.font = '700 22px Cairo, Tahoma, sans-serif'; ctx.fillStyle = '#cfe0ff';
    ctx.fillText('SHOP • اشترِ وجهّز', 256, 98);
  });
  const signMat = new THREE.MeshBasicMaterial({ map:signTex, transparent:true });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), signMat);
  sign.position.set(0, 2.5, 2.02); g.add(sign);

  // هولوغرام دوّار
  const holoMat = new THREE.MeshStandardMaterial({ color:0xffdf8a, emissive:0xf5b942, emissiveIntensity:2.2, metalness:0.6, roughness:0.15 });
  const holo = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), holoMat);
  holo.position.set(0, 2.0, 0); g.add(holo);
  const holoRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.03, 8, 32),
    new THREE.MeshBasicMaterial({ color:0x22d3ee, transparent:true, opacity:0.8, blending:THREE.AdditiveBlending, depthWrite:false })
  );
  holoRing.rotation.x = Math.PI / 2; holoRing.position.y = 2.0; g.add(holoRing);

  // إضاءة نقطية واحدة فقط (أداء)
  const lamp = new THREE.PointLight(0xffc966, isTouch ? 0.9 : 1.3, 15, 2);
  lamp.position.set(0, 2.5, 0.6); g.add(lamp);

  scene.add(g);
  state.circles.push({ x, z, r:2.2 }); // حاجز مادي للكشك
  state.shopKiosk = { group:g, holo, holoRing, ring, signMat, x, z, phase:rand(0, 6.28) };
}

function updateShopKiosk(dt){
  const s = state.shopKiosk;
  if(!s) return;
  s.holo.rotation.y += dt * 1.5;
  s.holo.rotation.x = Math.sin(state.elapsed * 0.9) * 0.25;
  s.holo.position.y = 2.0 + Math.sin(state.elapsed * 2.2 + s.phase) * 0.12;
  s.holoRing.rotation.z += dt * 0.9;
  s.ring.material.opacity = 0.26 + Math.sin(state.elapsed * 3 + s.phase) * 0.1;
  s.signMat.opacity = 0.9 + Math.sin(state.elapsed * 2.4 + s.phase) * 0.1;
}

/* ---------- 6) سيارة المتجر المركونة ---------- */
function spawnShopCar(scene){
  let it = null;
  try{ it = Shop.equipped('cars'); }catch(e){ return; } // حماية لو حُمّل المقطع بعد Init
  if(!it || !it.car || !state.shopKiosk) return;
  const car = makeCar(it.car.paint, it.car.type || 'sports');
  const s = state.shopKiosk;
  let x = s.x + 4.6, z = s.z + 2.4;
  if(!pointFree(x, z, 0, 1.4)){ const p = freePoint(3, 40); x = p.x; z = p.z; }
  car.group.position.set(x, groundY(x, z), z);
  car.heading = Math.atan2(s.x - x, s.z - z);
  car.group.rotation.y = car.heading;
  car.shopCar = true;
  scene.add(car.group);
  state.cars.push(car);
}

/* ---------- 7) نبضة السلاح (F) ---------- */
function fireShopWeapon(){
  if(state.mode !== 'game' || state.currentCar) return;
  const it = Shop.equipped('weapons');
  if(!it){ showToast('اشترِ سلاحًا من المتجر أولًا'); return; }
  const fx = Shop.effects();
  const cost = fx.pulseCost || 15;
  if(state.nitro < cost){ showToast('النيترو لا يكفي لنبضة السلاح'); try{ AudioSys.tone(120, 0.12, 'sawtooth', 0.1); }catch(e){} return; }
  state.nitro -= cost;
  const f = focusPos();
  let hits = 0;
  for(const g of state.gems){
    if(g.collected) continue;
    if(Math.hypot(g.x - f.x, g.z - f.z) <= (fx.pulseRadius || 8)){ collectGem(g); hits++; }
  }
  burst(new THREE.Vector3(f.x, f.y + 1.2, f.z), 0x22d3ee, 22, 6);
  try{ AudioSys.tone(320, 0.16, 'sawtooth', 0.12, 0, 880); }catch(e){}
  if(!hits) showToast('النبضة فرغت… لا جواهر في المدى');
}

/* ---------- 8) التهيئة ---------- */
Shop.load();
Shop.wire();
Shop.updateHud();
```

> **ملاحظة داخل الكود:** `SHOP_DATA` كائن واحد يُعدَّل في مكانه؛ لا تستبدله أبدًا بـ `Shop.data = {...}` بعد التحميل حتى لا تفقد المراجع. استخدم `Object.assign` أو التعديل المباشر كما في الدوال أعلاه.

---

## 9) ملاحظات الدمج الدقيقة خطوة بخطوة

> كل خطوة مستقلة. نفّذها بالترتيب، وابحث عن المقطع بالنص لا برقم السطر.

### 9.0 ترتيب اللصق (حرج)

| المقطع | المكان |
|---|---|
| CSS | داخل `<style>` الرئيسي (قبل `</style>`) |
| HTML المتجر | بعد `#createMenu` وقبل `#webglError` |
| شارة العملة | داخل `.topBar` بعد `#scorePill` |
| زر المتجر اللمسي | داخل `.touchBtns` في `#touchUI` |
| زر متجر قائمة الإيقاف | داخل `#pauseMenu` |
| JS | داخل الوحدة الرئيسية **قبل** `/* ---------------- Init ---------------- */` |

### 9.1 الحالة والتهيئة

**أ) داخل كائن `state` (اختياري لكن أنصح به للوضوح):**

```js
// أضف بجانب الحقول القائمة:
shopKiosk:null, nearestShop:null, playerAura:null,
```

> الكود يعمل حتى بدون إضافتها (الكائنات قابلة للتوسيع)، لكن إضافتها تجعل الحالة موثّقة.

**ب) داخل `buildWorld` في كتلة التصفير (السطر الطويل الذي يبدأ بـ `state.gems=[];` أو `state.spaceBodies=[];`):**

```js
state.shopKiosk=null; state.nearestShop=null; state.playerAura=null;
```

**ج) داخل `buildWorld` قبل `if(state._restoreRandom) state._restoreRandom();`:**

```js
buildShopKiosk(scene, theme);   // كشك المتجر المتوهج
spawnShopCar(scene);            // سيارة المتجر (إن وُجدت مجهّزة)
```

### 9.2 منح العملات في `collectGem`

**قبل:**

```js
const total=state.gemTotal||25;
// كومبو (وكيل 06): جواهر متتالية خلال 7 ثوانٍ تضاعف النقاط حتى ×5
if(state.elapsed-(state._lastGemAt??-99)<7) state.combo=Math.min(5,(state.combo||0)+1); else state.combo=1;
state._lastGemAt=state.elapsed;
const mult=state.combo||1;
const pts=100*mult;
state.score+=pts;
state.nitro=Math.min(100,state.nitro+26);
```

**بعد:**

```js
const total=state.gemTotal||25;
const sfx=Shop.effects(); // ← تأثيرات المتجر المجهّزة
// كومبو: نافذة أطول مع «ساعة الكومبو» و«صولجان الرعد»
if(state.elapsed-(state._lastGemAt??-99)<7+sfx.comboWindow) state.combo=Math.min(5,(state.combo||0)+1); else state.combo=1;
state._lastGemAt=state.elapsed;
const mult=state.combo||1;
const pts=Math.round(100*mult*sfx.scoreMul); // ← مضاعف النقاط
state.score+=pts;
Shop.addCoins(Math.round(SHOP_COIN_PER_GEM*mult*sfx.coinMul)); // ← عملة دائمة
state.nitro=Math.min(100,state.nitro+26*sfx.nitroGain);
```

**وفي فرع الفوز:**

```js
if(state.collected.size>=total){
  if(!state._missionBonusPaid){ state._missionBonusPaid=true; Shop.addCoins(SHOP_MISSION_BONUS); } // ← مكافأة المهمة مرة واحدة
  setTimeout(()=>showWin(),700);
}
```

وأعد تصفير العلامة مع بقية الجولة في `resetGems()` (أو `resetRunState`):

```js
state._missionBonusPaid=false;
```

> **لماذا هنا؟** `collectGem` هو المكان الوحيد الذي تُجمع فيه الجوهرة، و`g.collected=true` في أول سطر، لذلك لا ازدواج حتى مع نبضة السلاح التي قد تجمع عدة جواهر في إطار واحد. العلامة `_missionBonusPaid` تحمي من الحالة الحدّية لو تجاوز العدد `gemTotal` لأي سبب. لا تضع المكافأة في `showWin` كي لا تتكرر إن فُتحت النافذة لاحقًا.

### 9.3 المغناطيس في `updateGems`

**قبل:**

```js
if(state.mode==='game'&&state.character==='magnet'&&!g.collected){
  const mvx=focus.x-g.x, mvz=focus.z-g.z, md=Math.hypot(mvx,mvz);
  if(md<9&&md>0.6){ const pull=dt*(10-md)*1.5; g.x+=mvx/md*pull; g.z+=mvz/md*pull; }
}
```

**بعد:**

```js
const magnetR=9+sfx.magnet; // احسب sfx مرة واحدة أعلى الحلقة: const sfx=Shop.effects();
if(state.mode==='game'&&(state.character==='magnet'||magnetR>9)&&!g.collected){
  const mvx=focus.x-g.x, mvz=focus.z-g.z, md=Math.hypot(mvx,mvz);
  if(md<magnetR&&md>0.6){ const pull=dt*(magnetR+1-md)*1.5; g.x+=mvx/md*pull; g.z+=mvz/md*pull; }
}
```

### 9.4 الحركة على الأقدام في `updatePlayerFoot`

```js
const ch=CHARACTERS[state.character]||CHARACTERS.hero;
const sfx=Shop.effects(); // ← جديد
const speedBase=(sprint?9.6:5.2)*(ch.speedMul||1)*sfx.speedMul; // ← مضاعف السرعة
```

```js
P.vy=8.2*(ch.jumpMul||1)*sfx.jumpMul*(THEMES[state.themeKey].lowGravity?1.3:1); // ← مضاعف القفز
```

```js
if((ch.ability==='glide'||sfx.glideLift>1)&&spaceDown&&P.vy<-1.7){
  P.vy=Math.max(P.vy,-1.7);
  const glideSpeed=6.5*sfx.glideLift; // ← أجنحة المتجر
  P.pos.x+=Math.sin(P.yaw)*glideSpeed*dt; P.pos.z+=Math.cos(P.yaw)*glideSpeed*dt;
}
```

**اكتشاف الكشك** بعد مقطع «أقرب بوابة سفر فضائي» وقبل `updatePrompt();`:

```js
// أقرب كشك متجر
state.nearestShop=null;
if(state.shopKiosk){
  const d=Math.hypot(P.pos.x-state.shopKiosk.x,P.pos.z-state.shopKiosk.z);
  if(d<SHOP_NEAR) state.nearestShop=state.shopKiosk;
}
```

### 9.5 الإشعار في `updatePrompt`

أضف في بداية الدالة (بعد `const pr=$('#prompt');`):

```js
const tShop=$('#tShop');
if(tShop) tShop.hidden=!(isTouch && state.nearestShop && state.mode==='game' && !state.currentCar);
```

ثم أضف فرع المتجر **قبل** فرع البوابة (أو بعدها إن أردت إبقاء أولوية السفر):

```js
if(state.nearestShop){
  if(state._promptShop!==state.nearestShop){
    state._promptShop=state.nearestShop;
    pr.innerHTML = isTouch ? 'اضغط زر «متجر» لفتح المتجر' : '<kbd>E</kbd>افتح المتجر';
  }
  state._promptCar=null; state._promptPortal=null;
  if(pr.hidden) pr.hidden=false;
  return;
}
state._promptShop=null;
```

ولا تنسَ تصفير `state._promptShop` في فرع الخروج المبكر:

```js
if(state.mode!=='game'||state.currentCar){ if(!pr.hidden)pr.hidden=true; state._promptCar=null; state._promptPortal=null; state._promptShop=null; return; }
```

### 9.6 لوحة المفاتيح (مستمع `keydown`)

**أ) أول سطر داخل المستمع (قبل أي شيء):**

```js
if(e.code==='Escape' && !$('#shopMenu').hidden){ e.preventDefault(); Shop.close(); return; }
```

> ضروري: مستمع الإيقاف الأصلي مسجّل قبل المتجر، وبدون هذا السطر سيعيد `pauseGame(false)` ويخفي الواجهة خلف المتجر.

**ب) استبدل فرع `KeyE`:**

```js
if(e.code==='KeyE'&&!e.repeat){
  if(state.nearestShop) Shop.open();
  else if(state.nearestPortal) travelTo(state.nearestPortal.target);
  else toggleCar();
}
```

**ج) أضف نبضة السلاح بعد `KeyC` أو بجانبها:**

```js
if(e.code==='KeyF'&&!e.repeat) fireShopWeapon();
```

### 9.7 اللمس

- زر `#tShop` موجود في HTML، و`Shop.wire()` يربطه.
- `updatePrompt` يظهره ويخفيه تلقائيًا (الخطوة 9.5).
- `#tAction` يبقى كما هو (سيارة/بوابة/قفز) — لا تخلط المتجر معه.

### 9.8 السيارة والهيئة

**أ) نموذج اللاعب — ابحث عن `const ch=CHARACTERS[state.character]||CHARACTERS.hero;` داخل `/* ----- player ----- */` واستبدله:**

```js
let ch=CHARACTERS[state.character]||CHARACTERS.hero;
try{ ch=Shop.characterOf(state.character); }catch(e){} // هيئة المتجر إن وُجدت
```

**ب) الهالة الدوّارة — أضفها بعد كتلة الإكسسوارات (`if(state.character==='flyer'){...}else{...}`) وقبل `const [sx,sz]=theme.spawn;`:**

```js
try{
  const skinItem=Shop.equipped('characters');
  if(skinItem && skinItem.skin && skinItem.skin.aura){
    const aura=new THREE.Mesh(
      new THREE.TorusGeometry(0.55,0.05,8,28),
      new THREE.MeshStandardMaterial({ color:skinItem.skin.aura, emissive:skinItem.skin.aura, emissiveIntensity:2.2, transparent:true, opacity:0.85 })
    );
    aura.rotation.x=Math.PI/2; aura.position.y=0.95; h.body.add(aura);
    state.playerAura=aura;
  }
}catch(e){}
```

**ج) داخل `animate()` (في الجزء غير المجمّد):**

```js
if(state.playerAura){ state.playerAura.rotation.z+=dt*1.4; state.playerAura.material.opacity=0.7+Math.sin(state.elapsed*3)*0.15; }
```

**د) مزامنة التغيير:** بعد شراء هيئة أو سيارة أثناء اللعب تظهر في **العالم التالي**. إن أردت فوريّة، أضف مستمعًا يضبط `state.forceRebuild=true` ثم يطلب إعادة الدخول:

```js
document.addEventListener('shop:change', e=>{
  const it=e.detail.item;
  if(it && (it.tab==='characters'||it.tab==='cars')) state.forceRebuild=true;
});
```

### 9.9 القيادة في `updateCarDrive`

```js
const sfx=Shop.effects(); // أعلى الدالة
// ...
state.nitro=Math.min(100,state.nitro+3.2*dt*sfx.nitroRegen); // ← بدل 3.2*dt
// ...
car.speed+=car.accel*throttle*dt*(boost?1.5:1)*((CHARACTERS[state.character]||{}).carMul||1)*sfx.carMul; // ← أضف sfx.carMul
```

### 9.10 دورة اللعب والواجهات

| الدالة | التعديل |
|---|---|
| `playWorld` | أضف `$('#shopMenu').hidden=true;` مع بقية الواجهات المخفية، و`Shop.updateHud();` بعد `updateScoreUI(); updateMissionUI();` |
| `exitToMenu` | أضف `$('#shopMenu').hidden=true;` مع بقية الواجهات |
| `pauseGame(false)` | لا تغيّرها — `Shop.close()` يتعامل معها |
| `updateScoreUI` | لا تغيّرها — المتجر يحدّث شارة العملة بنفسه عبر `Shop.updateHud()` |

### 9.11 الخريطة المصغرة (اختياري)

داخل `drawMinimap()` بعد رسم الجواهر:

```js
if(state.shopKiosk){
  const sx=X(state.shopKiosk.x), sz=Z(state.shopKiosk.z);
  mmCtx.fillStyle='#f5b942';
  mmCtx.beginPath(); mmCtx.arc(sx,sz,5,0,7); mmCtx.fill();
  mmCtx.strokeStyle='#241300'; mmCtx.lineWidth=1.5; mmCtx.stroke();
}
```

### 9.12 جدول التأثيرات ومراسي الدمج

| المفتاح | يجمع بـ | المرساة في الكود |
|---|---|---|
| `scoreMul` | ضرب | `collectGem` — `const pts=...` |
| `coinMul` | ضرب | `collectGem` — `Shop.addCoins(...)` |
| `comboWindow` | جمع | `collectGem` — شرط `<7` |
| `nitroGain` | ضرب | `collectGem` — `state.nitro+26` |
| `nitroRegen` | ضرب | `updateCarDrive` — تجديد النيترو |
| `magnet` | جمع | `updateGems` — `md<9` |
| `speedMul` | ضرب | `updatePlayerFoot` — `speedBase` |
| `jumpMul` | ضرب | `updatePlayerFoot` — `P.vy=8.2*...` |
| `glideLift` | ضرب | `updatePlayerFoot` — شرط الانزلاق وسرعته |
| `carMul` | ضرب | `updateCarDrive` — تسارع السيارة |
| `pulseRadius` | أعلى قيمة | `fireShopWeapon` |
| `pulseCost` | أقل قيمة | `fireShopWeapon` |

---

## 10) المخاطر والحلول

| الخطر | الاحتمال | الحل المدمج |
|---|---|---|
| `localStorage` محظور أو ممتلئ | متوسط | كل قراءة/كتابة داخل `try/catch`؛ اللعبة تستمر بالقيم الافتراضية |
| JSON تالف أو معرّفات قديمة | متوسط | تحقق كامل في `Shop.load` وتجاهل أي عنصر غير معروف |
| ازدواج منح العملة | منخفض | المنح فقط داخل `collectGem` بعد `g.collected=true` |
| تعارض `Escape` بين المتجر والإيقاف | مرتفع إن لم تُعدّل المستمع | السطر الأول في `keydown` يغلق المتجر ويعود |
| تعارض `E` مع البوابة/السيارة | متوسط | أولوية: متجر → بوابة → سيارة (قابلة للعكس بسطر واحد) |
| فتح المتجر أثناء القيادة | منخفض | الإشعار مخفي داخل السيارة (كما هو الحال مع البوابة) |
| سيارة متجر مكررة عند إعادة اللعب | منخفض | تُبنى داخل `buildWorld` فقط؛ وإن لم يُعد البناء لا تُضاف نسخة ثانية |
| تكرار الإضاءة النقطية | منخفض | إضاءة واحدة للكشك، وبقية العالم كما هو |
| ضعف الأداء على الموبايل | منخفض | شدّة إضاءة أقل للمس، شبكة واحدة، بلا ظلال على معظم القطع |
| تسريب ذاكرة عند تبديل العالم | منخفض | `disposeScene()` الحالية تنظّف هندسة/مواد الكشك والسيارة تلقائيًا |
| التلاعب بالبيانات من DevTools | مرتفع (بطبيعته) | لعبة محلية بلا خادم — مقبول؛ لا تضع أي شيء حساس في `localStorage` |
| فشل المعاينة على شاشات ضيقة | منخفض | `@media(max-width:820px)` يزيل عمود المعاينة الجانبي ويحد من الارتفاع |

### تفاصيل دقيقة أخرى

- **ترتيب z-index:** `#shopMenu` عند 70 فوق كل الواجهات (60) وفوق `#gameUI` (10).
- **مؤشرات `pointer-events`:** المتجر خارج `#gameUI` حتى لا يرث `pointer-events:none`.
- **`hidden`:** يعتمد على `[hidden]{display:none!important}` الموجودة، لذا لا تضف `display` على `#shopMenu` في CSS.
- **RTL:** لا تستخدم `left/right` الثابتة إلا مع `inset-inline` أو في مواضع محسوبة (الفأرة والنوافذ).
- **`body.touch`:** زر `#tShop` يُخفى افتراضيًا ويظهر فقط عند القرب.
- **دقة أسماء المتغيرات:** لا تسمِّ أي متغير `shop` عامًا في الوحدة كي لا تصطدم بـ `state.shopKiosk`؛ استخدم `Shop` و`SHOP_*` و`shopKiosk`.

---

## 11) خطة التنفيذ والتحقق

### المراحل

| المرحلة | المحتوى | معيار القبول |
|---|---|---|
| 1 | المحفظة + `collectGem` + HUD | جمع جوهرة يزيد الرصيد مرة واحدة، ويبقى بعد إعادة التحميل |
| 2 | الواجهة + الكتالوج + المعاينة | الشراء يخصم ويحفظ ويجهّز؛ الرفض عند نقص الرصيد |
| 3 | الكشك 3D + الاقتراب + `E`/اللمس | الفتح يجمّد العالم، والإغلاق يعيده |
| 4 | التأثيرات (مغناطيس/سرعة/قفز/انزلاق/نيترو/سيارة) | كل تأثير قابل للقياس: مدى أوسع، سرعة أعلى… |
| 5 | نبضة السلاح + سيارة المتجر + الهالات | تعمل دون أخطاء في الكونسول |
| 6 | صقل: أصوات، خريطة، لمس، أداء | 60 FPS على الكمبيوتر و≥ 30 على الموبايل المتوسط |

### قائمة التحقق النهائية

- [ ] شراء عنصر كافٍ الرصيد → الرصيد ينقص، العنصر يُملَك ويُجهّز، والبيانات تبقى بعد `location.reload()`.
- [ ] شراء غير كافٍ → اهتزاز + رسالة + لا تغيير في الرصيد.
- [ ] تجهيز عنصر مملوك آخر في نفس التبويب → يحل محل الأول.
- [ ] كل تبويب يعرض عناصره فقط، والبطاقة المحددة تُظلل.
- [ ] جمع جوهرة → `+عملات` وشارة HUD ترتفع، والنقاط تزيد بالمضاعف.
- [ ] إتمام المهمة → `+250` مرة واحدة.
- [ ] الكشك يظهر في كل عالم (بما فيها العوالم المخصصة والعشوائية) ولا يعيق الحركة.
- [ ] `E` قرب الكشك يفتح المتجر، `Esc` يغلقه ويعود اللعب.
- [ ] فتح المتجر من قائمة الإيقاف ثم إغلاقه يعيد قائمة الإيقاف (لا يستأنف).
- [ ] زر «متجر» اللمسي يظهر فقط قرب الكشك.
- [ ] تبديل العالم لا يترك كشكًا/سيارة قديمة ولا تسريبًا.
- [ ] تعطيل `localStorage` لا يعطّل اللعبة.
- [ ] الكونسول نظيف من الأخطاء في الجولة الكاملة.

---

## 12) ملحق: جدول العناصر الكامل

| id | الاسم | التبويب | الندرة | السعر | أبرز تأثير |
|---|---|---|---|---|---|
| `w_spark` | سيف الشرار | أسلحة | عادي | 160 | نبضة 6م |
| `w_plasma` | بندقية البلازما | أسلحة | نادر | 520 | نبضة 10م + نقاط ×1.05 |
| `w_thunder` | صولجان الرعد | أسلحة | ملحمي | 1200 | نبضة 14م + كومبو +1 |
| `w_void` | قاذف الفراغ | أسلحة | أسطوري | 2800 | نبضة 20م + عملات ×1.1 |
| `c_taxi` | تاكسي المدينة | سيارات | عادي | 220 | `taxi` + تسارع ×1.02 |
| `c_sport` | الصاروخ الأحمر | سيارات | نادر | 650 | `sports` + تسارع ×1.08 |
| `c_police` | مطاردة الليل | سيارات | ملحمي | 1400 | `police` + تسارع ×1.12 |
| `c_phantom` | شبح النيون | سيارات | أسطوري | 3000 | `sports` + تسارع ×1.2 |
| `p_glider` | شراعية النسيم | طائرات | عادي | 260 | انزلاق ×1.15 |
| `p_copter` | مروحية المدينة | طائرات | نادر | 700 | انزلاق ×1.3 + قفز |
| `p_star` | طائرة النجوم | طائرات | ملحمي | 1600 | انزلاق ×1.5 + سرعة |
| `p_phoenix` | العنقاء الذهبية | طائرات | أسطوري | 3200 | انزلاق ×1.75 |
| `t_magnet` | مغناطيس العملات | أدوات | عادي | 200 | مدى +3 |
| `t_boots` | أحذية الريح | أدوات | نادر | 560 | سرعة ×1.08 |
| `t_radar` | رادار الكنوز | أدوات | ملحمي | 1200 | مدى +5 + كومبو |
| `t_chrono` | ساعة الكومبو | أدوات | أسطوري | 2600 | كومبو +4 + عملات |
| `pw_focus` | صفاء الذهن | قوى | عادي | 240 | نقاط ×1.05 |
| `pw_nitro` | قلب النيترو | قوى | نادر | 600 | نيترو أسرع |
| `pw_moon` | قفزة القمر | قوى | ملحمي | 1300 | قفز + سرعة |
| `pw_sun` | بركة الشمس | قوى | أسطوري | 3000 | عملات ×1.25 + نقاط |
| `h_ember` | هالة الجمر | شخصيات | عادي | 210 | هالة برتقالية |
| `h_frost` | عباءة الصقيع | شخصيات | نادر | 580 | هالة زرقاء |
| `h_neon` | طيف النيون | شخصيات | ملحمي | 1250 | هالة سماوية |
| `h_gold` | تاج الذهب | شخصيات | أسطوري | 2900 | هالة ذهبية + عملات |

---

### خلاصة

هذا النظام لا يغيّر أي سلوك قائم عند عدم تجهيز أي عنصر: كل نقطة دمج لها قيمة افتراضية محايدة. أثره الأكبر أنه يحوّل **نقاط الجولة** إلى **اقتصاد دائم** ويضيف **سببًا للعودة إلى كل عالم**، مع كشك تفاعلي ومعاينة وحفظ محلي كامل. ابدأ بالمرحلة 1 + 2 (المحفظة والواجهة) — فهما تعطيان متجرًا عاملًا بالكامل قبل لمس الفيزياء أو النموذج ثلاثي الأبعاد.
