# 29 — تدقيق الأداء والتحميل: ميزانية 60 FPS على جهاز متوسط | العوالم المفتوحة

> **النطاق:** تحليل ساكن لـ `index.html` (262KB، Three.js 0.160 محلي في `vendor/`) — `buildWorld` / `flushBuildings` / `disposeScene` / حلقة `animate` / `updateSky` / `updatePeds` / `updateCreatures` / `updateFlyers` / `updateTrafficCar` / `updateGems` / `drawMinimap` / `updateHUD` / `updateEffects` / `burst` / `EnhancedFX` / مدير الجودة / خط التحميل. **لم يُعدَّل `index.html`** — كل المقتطفات اقتراحات دمج مستقبلية.
> **منهجية الأرقام:** عدّ العناصر التي يبنيها الكود نفسه (حلقات البناء × الإعدادات في `THEMES`) من قراءة الملف. بناء أغلب العوالم عشوائي غير مُبذَّر ⇒ الأرقام **تقديرية ±10–15%** وتختلف قليلًا كل تشغيل. أرقام الأسطر تقريبية وقد تتغير بعد دمج الوكلاء الآخرين — **المرجع هو أسماء الدوال والبلوكات**.
> **مبدأ لا يُخالف:** لا نخفض «جرافيك عالٍ» يدويًا. اختيار المستخدم في `#qualitySel` يظل **السقف**، وكل التكيّف (P0) تلقائي ضمن هذا السقف. لا نحذف ظلالًا ولا IBL ولا تفاصيل بصرية دائمة: نُقلّل العمل المهدور (رسم ما لا يُرى، تحديث ما لا يتغير، وتخصيص ما يمكن استعادته).
> **لا تُعتمد أرقام FPS نهائيًا إلا بقياس فعلي** على أجهزة حقيقية — عدّاد جاهز في §5.

---

## 0) الخلاصة التنفيذية

**المشكلة الحالية ليست المثلثات** (≈120–160 ألفًا فقط) بل **عدد مكالمات الرسم** (~2,150–2,550 لكل إطار مع تمريرة الظلال)، **وتمريرة ظل كاملة كل إطار**، و**سقف DPR صارم** يملأ الشاشة بكسلات مضاعفة على أجهزة GPU متوسطة، و**تخصيصات صغيرة متكررة** في الحلقة تسبب GC دوري. السيارات وحدها ≈2,600 Mesh أي ~78% من المشهد.

| # | الأولوية | الإصلاح | الأثر | الجهد | المخاطرة |
|---|---|---|---|---|---|
| P0 | 🔴 الآن | **DPR تكيفي** بميزانية بكسلات + Watchdog لزمن الإطار (والجودة = السقف) | عالٍ جدًا على الأجهزة المتوسطة/الموبايل | منخفض | منخفضة |
| P1 | 🔴 الآن | **Culling بالمسافة + باند تحديث** للسيارات/المارة/الكائنات/الطيور | عالٍ (≈500–900 مكالمة) | منخفض–متوسط | منخفضة (pop-in عند مسافة الضباب المحلية) |
| P2 | 🟠 التالي | **مشاركة الهندسيات والخامات** للسيارات/البشر + الدلاء بلا نسخ أنسجة | عالٍ (ذاكرة + زمن بناء + تغييرات حالة) | متوسط | متوسطة (اختبار بصري) |
| P3 | 🟠 التالي | **throttle الخريطة/HUD**: طبقة ثابتة مخبأة + DOM مخبأ | متوسط (يزيل تقطيعًا دوريًا) | منخفض | منخفضة |
| P4 | 🟡 بعدها | **حلقة بلا تخصيص**: إعادة استخدام كائنات الإدخال/الاتجاه + تجميع الجسيمات | منخفض–متوسط (يزيل GC hitches) | منخفض | منخفضة |
| P5 | 🟡 بعدها | **توفير مكالمات إضافي**: دمج علب الأسطح/الغيوم + تجميد مصفوفات الساكن + ظلال مرتّبة | متوسط | منخفض | منخفضة |
| P6 | 🟢 التحميل | **modulepreload + تأجيل أول بناء + خط محلي + قياس زمن البناء** | منخفض–متوسط (أول إطار أسرع) | منخفض | منخفضة |

**النتيجة المتوقعة بعد P0–P5:** مكالمات الإطار الرئيسي ≈1,750–1,900 ⟶ **≈850–1,050**، مكالمات الظل ≈450–650 ⟶ **≈150–300**، زمن الإطار على جهاز متوسط 22–33ms ⟶ **13–16ms** أي 55–60 FPS مع VSync (التفاصيل في §2.3).

---

## 1) الجرد الحالي بالأرقام

### 1.1 ما هو صحيح فعلًا (لا نلمسه)

- **Three.js والملحقات محلية** عبر importmap: `./vendor/three.module.js` (1,272,972 بايت) و`./vendor/BufferGeometryUtils.js` (31,906 بايت) — و`_headers` / `netlify.toml` / `vercel.json` تضبط `Cache-Control: immutable` لسنة على `/vendor/*`. هذا القرار صحيح تمامًا: لا اعتماد على CDN للعب.
- **Instancing مستعمل في مواضعه الصحيحة:** خطوط الطريق، أعمدة/رؤوس/وهج المصابيح، الأشجار، النخيل، الصبار، الصخور.
- **المباني مدموجة** عبر `mergeGeometries` في `flushBuildings` (بقايا 09) — قفزة كبيرة عن ~1,300 مكالمة سابقة.
- **لا Post-Processing**؛ `ACESFilmicToneMapping` مدمج في المحرك وتكلفته شبه معدومة. لا نضيف EffectComposer.
- **مصدر ظل اتجاهي واحد** فقط + هيميسفير؛ وهج المصابيح Additive وهمي وليس PointLights.
- **تثبيت `dt`:** `Math.min(clock.getDelta(), 0.05)` يمنع حلقة الموت الحلزونية بعد تجميد التبويب.
- **تخطي HUD/الخريطة** إلى 6.7Hz (`hudTimer > 0.15`).
- **`powerPreference:'high-performance'`** مضبوط.
- **مواد سيارة مشتركة أصلًا** على مستوى الوحدة (زجاج/إطار/صرة/أضواء أمامية) — نوسّع هذا النمط لا نستبدله.

### 1.2 ميزانية الـ Mesh ومكالمات الرسم (عالم «مدينة الشمس» — الأثقل)

إعدادات الثيم: 29 سيارة (13 مصفوفة + 16 مرور)، 14 مارّة، 11 كائنًا، 9 طيور، 25 جوهرة، 11 مجموعة غيوم، ~218 مبنى.

| البند | مكالمات (تقديري) | ملاحظة |
|---|---|---|
| مبانٍ مدموجة (دلاء) | **120–160** | مفتاح الدلو = `entryIdx + rx + ry` |
| سقف مدموج | 1 | |
| علب أسطح منفصلة | **70–110** | `Mesh` مستقل لكل علبة (`addBuilding`) |
| **سيارات (29 × 88–100)** | **≈2,600** | الأثقل بفارق — ~78% من المشهد |
| بشر (لاعب + 14) × 12 | 180 | |
| كائنات (~11 × 7–15) | ≈130 | |
| طيور (9 × 6) | 54 | |
| غيوم (11 مجموعة × 3–5) | 33–55 | كلها هندسة وخامة واحدة لكن بلا instancing |
| جواهر + منارة | 26 | |
| طرق 14 + خطوط 1 + أرض/بساط 2 + سماء/نجوم/شمس/قمر 3 | ≈21 | أرضية المدينة 48×48 قسمًا = ~4.6k مثلث |
| Instanced: مصابيح 3 + أشجار 2 + صخور 1 | 6 | |
| مؤثرات (`state.effects` + EnhancedFX) | 0–90 | §1.3 |
| **إجمالي Mesh في المشهد** | **≈3,300–3,400** | |
| مرئي بعد Frustum Culling (55–65% في اللعب، 60–80% في كاميرا القائمة) | **≈1,700–1,900** | |
| **تمريرة الظل (castShadow)** | **≈450–650** | |
| **الإجمالي المتداول/إطار** | **≈2,150–2,550** | قبل أي LOD |

**المثلثات ليست عنق الزجاجة:** ≈120–160 ألف مثلث تقديريًا (أوراق الأشجار المثنّاة ~28k، السيارات ~90–110k، البشر ~18k، المباني ~3k، الأرض ~4.6k). أي GPU متوسط يرسمها براحة. التكلفة الحقيقية في **فرز/إرسال آلاف المكالمات** على الـ CPU وتغيير الحالات (خامة/نسيج/برنامج) بينها.

**توزيع الثقل:** السيارات ≈78%، المباني والأسطح ≈8–10%، البشر والكائنات والطيور ≈11%، الباقي ≈3%. أي أن أكبر مكسب واحد هو تقليل مكالمات السيارات (P1) ثم مشاركة أصولها (P2).

### 1.3 الجسيمات

| النظام | العدد عند الذروة | مكالمات | ملاحظة |
|---|---|---|---|
| `state.effects` (انفجارات `burst`) | 0–10 انفجارات × 6–60 نقطة | 0–10 | `BufferGeometry` + `PointsMaterial` جديدان لكل انفجار؛ العمر 0.75s |
| `EnhancedFX` شرارات نيترو | إصدار 85 جسيم/ثانية × عمر 0.42s ⇒ ~36 باعثًا مستقرًا | ~36 | كل باعث `Points` منفصل |
| `EnhancedFX` دخان انحراف | إصدار 30 جسيم/ثانية × عمر 1.2s ⇒ ~36 باعثًا | ~36 | سقف الوحدة الصلب 90 باعثًا |
| **إجمالي النقاط النشطة** | **100–350 نقطة** | **0–90 مكالمة** | أثناء القيادة بالنيترو + الانحراف معًا |

السقف 90 باعثًا جيد كحماية من الانفجار، لكنه **90 مكالمة إضافية** في أسوأ الحالات، و**20–60 كائنًا (Geometry + Material + مصفوفات) يُخصَّص ويُحرَّر كل ثانية** أثناء القيادة — هذا أكبر مصدر GC في اللعب رغم أن عدد النقاط نفسه تافه.

### 1.4 الظلال

| البند | القيمة |
|---|---|
| النوع | `PCFSoftShadowMap` (الأغلى ترشيحًا) |
| الحجم | 2048² سطح مكتب / 1024² لمس = **4.19M / 1.05M texel** تُرسم كاملة كل إطار |
| الكاميرا | ±95م ⇒ 190×190م، `far` 340 — الكثافة ≈10.8 texel/م |
| التحديث | كل إطار لأن الشمس/الهدف يتبعان اللاعب (`sun.target`) |
| المرمِيات | المباني المدموجة + السقف + علب الأسطح + قطع السيارات (~10–14/سيارة) + البشر (~12) + الكائنات (~10) + Instanced الأشجار/المصابيح/الصخور |
| مكالمات تمريرة الظل | ≈450–650/إطار |

الظل ضروري للمظهر «الواقعي» — لا نقترح إطفاءه. نقترح (P5) تضييق frustum (جودة أعلى فعليًا: 2048 على 160م = 12.8 texel/م بدل 10.8)، وإيقاف تحديثه في القائمة/الإيقاف المؤقت حيث لا يلحظ أحد تأخر 100ms.

### 1.5 تحديثات كل إطار (حلقة `animate`)

| العمل | التكرار | ما يفعله | الكلفة التقديرية (جهاز متوسط) |
|---|---|---|---|
| `updateTrafficCar` ×16 | كل إطار | 16×29 فحص مسافة + `carForward` + عجلات | 0.15–0.35ms |
| `updatePeds` ×14 | كل إطار | animate + `freePoint` أحيانًا + `collideCircle` | 0.2–0.6ms |
| `updateCreatures` ×11 | كل إطار | مشابه + أرجل | 0.15–0.4ms |
| `updateFlyers` ×9 | كل إطار | sin/cos + أجنحة | ≈0.05ms |
| `updatePortals` ×3 | كل إطار | كتابة خامات | <0.01ms |
| `updateGems` ×25 | كل إطار | `groundY` ×2 + hypot + تحويل | 0.05–0.1ms |
| `updateEffects` | كل إطار | نقاط | 0.05–0.2ms |
| تحديث اللاعب/السيارة | كل إطار | `collideCircle` (~270 فحصًا) + 29 سيارة + بوابات | 0.1–0.3ms |
| `updateSky` | كل إطار | ~140 خامة مبنى × `emissiveIntensity` + ألوان + شمس | 0.1–0.25ms |
| `updateCamera` | كل إطار | lerp + `lookAt` + `updateProjectionMatrix` عند تغير FOV | 0.05–0.15ms |
| `drawMinimap` | 6.7Hz | إعادة رسم كاملة (14 طريقًا + ~140 مبنى + جواهر + مرور + سهم) | **0.4–1.2ms لكل دفعة** |
| `updateHUD` | 6.7Hz | ≈10 استعلامات/كتابات DOM | 0.1–0.3ms |
| `renderer.render` | كل إطار | اجتياز + فرز + إرسال | **4–10ms** |

المنطق كله (بدون الرسم) في حدود 1–2.5ms؛ الثقيل هو `renderer.render` وما يسببه من فرز آلاف العناصر مرتين (رئيسي + ظل).

### 1.6 التخصيصات داخل حلقة الرسم

| المصدر | العدد/ثانية | حجم |
|---|---|---|
| `inputVec()` تُعيد `{fwd,str}` جديدًا (2–4 نداءات/إطار) | 120–240 كائنًا | صغير |
| `carForward(car)` تُعيد `{x,z}` (16 مرور + 13 مصفوفة + اللاعب) | ≈1,000–1,800 كائن | صغير |
| `checkEnt` closure تُنشأ لكل سيارة مرور كل إطار | ≈960 دالة | صغير |
| `queueNextRoadPoint`: `GRID.filter().sort()` | عند كل نقطة طريق (عشرات/دقيقة) | مصفوفات مؤقتة |
| `EnhancedFX._spawn`: Geometry + Material + vels | 20–60 كائنًا | متوسط |
| `burst()` عند الأحداث | متقطع | متوسط |
| نصوص/أنماط HUD | ≈7 | صغير |

هذه كلها قصيرة العمر؛ المجموع ≈2,000–3,000 كائن/ثانية يعني Scavenge كل بضع ثوانٍ و**هitch 1–5ms** على الموبايل. ليست «سبّبًا في 30 FPS» لكنها تُفسّر التقطيع الدوري، وعلاجها رخيص (P4).

### 1.7 خط التحميل (قياس فعلي للحجوم)

| المورد | الحجم | الحالة |
|---|---|---|
| `index.html` | **262,080 بايت** (كل CSS/JS مضمّن) | ≈55–70KB Brotli من الخادم |
| `vendor/three.module.js` | **1,272,972 بايت** | محلي + كاش سنة ✅ (≈300KB Brotli) |
| `vendor/BufferGeometryUtils.js` | 31,906 بايت | محلي ✅ |
| خط Cairo | 2–4 ملفات woff2 (~100–200KB) | **من Google Fonts — أصل خارجي وحيد** |
| أول `buildWorld('city')` | **300–800ms جهاز متوسط / 1–2s ضعيف** | `facadePool` (18 لوحة 256² برسم مكثف) + ~2,600 هندسة سيارة + دمج + ظل |

الخبر الطيب: كل الأصول جرافيكية مولّدة بالكود (لا صور ولا نماذج 3D تُحمَّل)، فزمن الشبكة صغير؛ المشكلة في **زمن البناء المتزامن** الذي يؤجل أول إطار وأول تفاعل. ولا `modulepreload` حاليًا، والبناء الأول يحدث قبل `animate()` مباشرة.

---

## 2) ميزانية 60 FPS على جهاز متوسط

### 2.1 ميزانية الإطار (16.6ms)

الجهاز المتوسط المرجعي: هاتف Android متوسط (Snapdragon 7-class / Dimensity 800-class) أو لابتوب Intel Iris Xe / Apple M1 أساسي، بمتصفح حديث.

| البند | الميزانية | ملاحظة |
|---|---|---|
| المتصفح + التركيب (compositor) | 1.5ms | ثابت |
| منطق اللعبة JS | **≤2.5ms** | حاليًا ~1–2.5 |
| Three.js: اجتياز + فرز + إرسال المكالمات | **≤4ms** | يتناسب طرديًا مع عدد المكالمات |
| GPU: تمريرة الظل | **≤2.5ms** | 2048² PCFSoft |
| GPU: التمريرة الرئيسية (Fill) | **≤6ms** | يعتمد على DPR |
| هامش أمان | ≥1ms | لتفادي الإطارات الساقطة |
| **الإجمالي** | **16.5ms** | |

### 2.2 ميزانية الموارد

| المورد | السقف المستهدف |
|---|---|
| مكالمات التمريرة الرئيسية | **≤900** |
| مكالمات تمريرة الظل | **≤300** |
| مثلثات / إطار | ≤250k |
| خامات فريدة (Materials) | ≤80 |
| نسخ نسيج على GPU | ≤100 |
| جسيمات نشطة | ≤150 نقطة / ≤24 باعثًا في اللعب |
| DPR | 0.75–2 حسب الجهاز (السقف من اختيار المستخدم) |

### 2.3 أرقام متوقعة قبل/بعد

| المؤشر (مدينة الشمس) | الآن | بعد P0–P5 | التغير |
|---|---|---|---|
| Mesh في المشهد | ≈3,300 | ≈2,950–3,050 | — (التحسين في الرسم لا في العدد) |
| مكالمات رئيسية مرئية | ≈1,750–1,900 | **≈850–1,050** | ≈−45% |
| مكالمات ظل | ≈450–650 | **≈150–300** | ≈−60% |
| خامات فريدة | ≈300+ | **≈60–80** | ≈−75% |
| نسخ نسيج GPU | ≈350–400 | **≈60–90** | ≈−80% |
| زمن الإطار (متوسط) | 22–33ms | **13–16ms** | — |
| FPS | 30–45 | **55–60 (VSync)** | — |
| DPR على جهاز متوسط | 2 ثابت | 1.0–1.5 تلقائيًا | بكسلات أقل بلا فرق مرئي ملحوظ |
| أول إطار بعد HTML | 0.5–1.5s | 0.2–0.6s | P6 |

> الأرقام تقديرات من العدّ الساكن؛ الإطار الفعلي يختلف بحسب GPU والشاشة. القاعدة: **كل 1,000 مكالمة تُكلّف تقريبًا 2–6ms فرز/إرسال على CPU متوسط** — لذلك خفض ~1,200 مكالمة هو الفرق بين 30 و60.

---

## 3) الحلول مرتبة، مع مقتطفات جاهزة

### P0) ضبط DPR تلقائيًا (Watchdog) مع بقاء الجودة سقفًا

**لماذا:** `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` يفرض 4× بكسلات عند DPR 2. على 1920×1080 CSS تُرسم **3840×2160 = 8.3M بكسل** ×60. تقليل DPR إلى 1.25 يخفض البكسلات إلى 2.56× أقل. هذا أكبر مكسب على الأجهزة الضعيفة، ولا يغيّر الجودة المختارة: عند جهاز قوي يعود تلقائيًا إلى السقف.

**أين:** بعد إنشاء `renderer` (قرب السطر 904)، ويُحذف السطر `if(isTouch){ renderer.setPixelRatio(...) ... }` قبل `buildWorld('city')`.

```js
/* ====== جودة تكيفية (P0): اختيار المستخدم = السقف، والتكيّف تلقائي ====== */
const qualitySel = $('#qualitySel');
if (isTouch) qualitySel.value = 'med';                // بدل السطر القديم قبل buildWorld
const QUALITY_CAPS = {
  high: () => Math.min(devicePixelRatio, 2),
  med:  () => Math.min(devicePixelRatio, 1.5),
  low:  () => 1
};
let qualityLevel = qualitySel.value;
let dprCap = QUALITY_CAPS[qualityLevel]();
const PIXEL_BUDGET = 2.6e6;                            // ~2.6M بكسل راسم
function budgetPR(){
  const byBudget = Math.sqrt(PIXEL_BUDGET / Math.max(1, innerWidth * innerHeight));
  return clamp(Math.min(dprCap, byBudget), 0.75, dprCap);
}
let currentPR = budgetPR();
renderer.setPixelRatio(currentPR);

const _adapt = { acc: 0, n: 0, avg: 1 / 60, cooldown: 1 };
function adaptPixelRatio(rawDt){
  if (_adapt.cooldown > 0){ _adapt.cooldown -= rawDt; return; }
  _adapt.acc += rawDt; _adapt.n++;
  if (_adapt.n < 45) return;
  _adapt.avg = _adapt.acc / _adapt.n; _adapt.acc = 0; _adapt.n = 0;
  let next = currentPR;
  if (_adapt.avg > 1 / 46)      next = Math.max(0.75, currentPR - 0.25);       // <46 FPS → خفّض
  else if (_adapt.avg < 1 / 58) next = Math.min(dprCap, currentPR + 0.25);      // >58 → استرجع
  if (Math.abs(next - currentPR) > 0.01){
    currentPR = next;
    renderer.setPixelRatio(currentPR);
    _adapt.cooldown = 2;                              // ثانيتان قبل قرار جديد (يمنع التأرجح)
  }
}
addEventListener('resize', () => { dprCap = QUALITY_CAPS[qualityLevel](); });
```

ثم في `animate()` استبدل أول سطرين:

```js
const rawDt = clock.getDelta();
const dt = Math.min(rawDt, 0.05);
...
adaptPixelRatio(rawDt);        // بعد state.elapsed += dt
```

وفي معالج `#qualitySel` استبدل حساب `pr` والظل:

```js
$('#qualitySel').addEventListener('change', e => {
  const v = e.target.value;
  qualityLevel = v;
  dprCap = QUALITY_CAPS[v]();
  currentPR = budgetPR();
  renderer.setPixelRatio(currentPR);
  const sz   = v === 'high' ? 2048 : v === 'med' ? 1024 : 512;
  const span = v === 'high' ? 80   : v === 'med' ? 60   : 45;
  if (state.sunLight){
    state.sunLight.shadow.mapSize.set(sz, sz);
    const sc = state.sunLight.shadow.camera;
    sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span;
    sc.updateProjectionMatrix();
    if (state.sunLight.shadow.map){ state.sunLight.shadow.map.dispose(); state.sunLight.shadow.map = null; }
  }
  showToast(v === 'high' ? 'جرافيك عالٍ مفعّل' : v === 'med' ? 'جودة متوسطة' : 'وضع خفيف سريع');
  AudioSys.click();
});
```

> **ملاحظة:** `renderer.setPixelRatio` ينادي داخليًا `setSize(w,h,false)` فلا يلزم استدعاء `setSize` إضافي. لا تخفض تحت 0.75 حتى لا تصبح الصورة ضبابية جدًا.

**الأثر المتوقع:** 30–45 FPS ⟶ 50–60 على الأجهزة المقيّدة بالـ fill rate، مع بقاء 60 كاملة على الأجهزة القوية.

---

### P1) Culling للكائنات البعيدة + تحديث بتردد أقل حسب المسافة

**لماذا:** أغلب الـ 3,300 Mesh خارج نطاق الرؤية المفيدة. المدينة 336×336م؛ دائرة نصف قطرها 140م تغطي ~55% من مساحتها، وفي كاميرا اللعب الأمامية أقل من ذلك. إخفاء البعيد يوفّر مكالمات في التمريرتين الرئيسية والظلية معًا، وتجميد منطق الكائنات البعيدة يوفّر CPU.

**أين:** أدوات مساعدة قرب بداية السكربت بعد `groundY`، ثم تعديل `updatePeds` و`updateCreatures` و`updateTrafficCar` وحلقة `animate`.

```js
/* ====== LOD بالمسافة (P1) ====== */
const _focus = { x: 0, z: 0 };
function focusXZ(){
  const p = state.mode === 'menu' ? camera.position
          : (state.currentCar ? state.currentCar.group.position : state.player.pos);
  _focus.x = p.x; _focus.z = p.z; return _focus;
}
const d2XZ = (x, z, f) => { const dx = x - f.x, dz = z - f.z; return dx * dx + dz * dz; };
function bandStride(d2, near, mid, far){
  return d2 < near ? 1 : d2 < mid ? 2 : d2 < far ? 4 : 0;   // 0 = بعيد: مجمّد
}
function stepBand(o, stride){
  o._tick = ((o._tick | 0) + 1) & 3;
  return (o._tick & (stride - 1)) === 0;
}

/* إخفاء/إظهار — كل 0.2s بدل كل إطار */
let _lodTime = 0;
function updateSceneLOD(dt){
  _lodTime -= dt; if (_lodTime > 0) return; _lodTime = 0.2;
  const f = focusXZ();
  const carHide = isTouch ? 95 : 140;
  for (const car of state.cars){
    if (car === state.currentCar){ car.group.visible = true; continue; }
    car.group.visible = d2XZ(car.group.position.x, car.group.position.z, f) < carHide * carHide;
  }
  const pedHide = isTouch ? 65 : 110;
  for (const ped of state.peds) ped.rig.group.visible = d2XZ(ped.pos.x, ped.pos.z, f) < pedHide * pedHide;
  const crHide = isTouch ? 60 : 100;
  for (const c of state.creatures) c.rig.group.visible = d2XZ(c.pos.x, c.pos.z, f) < crHide * crHide;
  for (const fl of state.flyers) fl.rig.group.visible = d2XZ(fl.rig.group.position.x, fl.rig.group.position.z, f) < 130 * 130;
}
```

**استبدال `updatePeds`** (نفس السلوك للقريب، تجميد/إبطاء للبعيد، وتصادم القريب فقط):

```js
function updatePeds(dt){
  const f = focusXZ();
  for (const ped of state.peds){
    const d2 = d2XZ(ped.pos.x, ped.pos.z, f);
    const stride = bandStride(d2, 35 * 35, 70 * 70, 115 * 115);
    if (!stride || !stepBand(ped, stride)) continue;   // بعيد: لا منطق ولا رسوم
    const sdt = dt * stride;
    if (ped.wait > 0){ ped.wait -= sdt; animateHumanoid(ped.rig, ped.phase, 0); continue; }
    if (!ped.target){
      const th = THEMES[state.themeKey];
      ped.target = freePoint((th.buildingMode === 'city' || th.buildingMode === 'night') ? 6.4 : 1.5, 148);
    }
    const dx = ped.target.x - ped.pos.x, dz = ped.target.z - ped.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.4){ ped.target = null; ped.wait = rand(0.3, 2.4); continue; }
    const targetYaw = Math.atan2(dx, dz);
    ped.yaw = angLerp(ped.yaw, targetYaw, 1 - Math.exp(-6 * sdt));
    ped.pos.x += Math.sin(ped.yaw) * ped.speed * sdt;
    ped.pos.z += Math.cos(ped.yaw) * ped.speed * sdt;
    if (d2 < 60 * 60) collideCircle(ped.pos, 0.45);      // التصادم قرب الكاميرا فقط
    clampToWorld(ped.pos);
    ped.pos.y = groundY(ped.pos.x, ped.pos.z);
    ped.rig.group.rotation.y = ped.yaw;
    ped.phase += sdt * ped.speed * 3.4;
    animateHumanoid(ped.rig, ped.phase, 0.55);
  }
}
```

**نفس النمط للكائنات والمرور** (أدخِله في بداية كل حلقة):

```js
// updateCreatures: بدل for(const c of state.creatures){
const f = focusXZ();
for (const c of state.creatures){
  const d2 = d2XZ(c.pos.x, c.pos.z, f);
  const stride = bandStride(d2, 30 * 30, 60 * 60, 100 * 100);
  if (!stride || !stepBand(c, stride)) continue;
  const sdt = dt * stride;                 // استخدم sdt بدل dt في بقية الجسم
  ...
}

// المرور: لا نُسقط المنطق تمامًا حتى لا تتجمد السيارات على الطريق
let _trafficTick = 0;
function updateTraffic(dt){
  _trafficTick++;
  const f = focusXZ();
  for (const car of state.traffic){
    const d2 = d2XZ(car.group.position.x, car.group.position.z, f);
    const stride = d2 < 70 * 70 ? 1 : d2 < 140 * 140 ? 2 : 4;
    if (_trafficTick % stride) continue;
    updateTrafficCar(car, dt * stride);
  }
}
```

وفي `animate()` استبدل `for(const car of state.traffic) updateTrafficCar(car,dt);` بـ `updateTraffic(dt);` وأضف `updateSceneLOD(dt);` قبل `renderer.render`.

**نقاط الانتباه:**
- لا تُخفِ السيارة الحالية (`state.currentCar`) أبدًا، ولا البوابات/المنارة/الجواهر.
- الإخفاء عند 140م على سيارة صغيرة (<10px) لا يُلاحَظ عمليًا؛ على اللمس 95م لميزانية أسخن.
- `updateSceneLOD` كل 0.2s: 5 حسابات إطارات/ثانية بدل 60.

**الأثر المتوقع:** إخفاء ≈30–45% من مكالمات السيارات + ≈120–180 مكالمة كائنات/بشر/طيور، وتوفير CPU للمنطق البعيد. الظل ينخفض تلقائيًا لأن `visible=false` تُستبعد من تمريرة الظل.

---

### P2) مشاركة الخامات والهندسيات (السيارات والبشر والأسطح والدلاء)

#### P2-أ: مخازن مشتركة على مستوى الوحدة

**لماذا:** `makeCar` تنشئ ~88 هندسة و8–15 خامة **لكل سيارة**؛ 29 سيارة = ~2,550 هندسة. أغلبها متطابق تمامًا (عجلات، مصابيح، مرايا، شرائط). المشاركة تخفض الذاكرة وزمن البناء وتبديل الحالات.

```js
/* ====== مخازن مشتركة (P2) ====== */
const sharedGeo = new Map();
const sharedMat = new Map();
function geoBox(w, h, d){
  const k = 'b|' + w + '|' + h + '|' + d;
  let g = sharedGeo.get(k);
  if (!g){ g = new THREE.BoxGeometry(w, h, d); g.userData.shared = true; sharedGeo.set(k, g); }
  return g;
}
function geoCyl(rt, rb, h, seg){
  const k = 'c|' + rt + '|' + rb + '|' + h + '|' + seg;
  let g = sharedGeo.get(k);
  if (!g){ g = new THREE.CylinderGeometry(rt, rb, h, seg); g.userData.shared = true; sharedGeo.set(k, g); }
  return g;
}
function matStd(color, metalness = 0, roughness = 0.5, emissive = 0){
  const k = 'm|' + color + '|' + metalness + '|' + roughness + '|' + emissive;
  let m = sharedMat.get(k);
  if (!m){
    m = new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive });
    m.userData.shared = true; sharedMat.set(k, m);
  }
  return m;
}
```

ثم داخل `makeCar` استبدل الأدوات المساعدة:

```js
const box = (w, h, d, mat, x, y, z, parent = g) => {
  const m = new THREE.Mesh(geoBox(w, h, d), mat);
  m.position.set(x, y, z); parent.add(m); return m;
};
const cyl = (rTop, rBot, len, mat, x, y, z, o = {}) => {
  const m = new THREE.Mesh(geoCyl(rTop, rBot, len, o.seg || 18), mat);
  ...
};
const darkTrimMat = matStd(0x14171d, 0.45, 0.55);
const chromeMat   = matStd(0xd9e0ea, 0.95, 0.22);
const plateMat    = matStd(0xf4f6f8, 0.1, 0.45);
const bodyMat     = matStd(color, isSports ? 0.65 : 0.5, isSports ? 0.18 : isPickup ? 0.45 : 0.34);
```

واحذف `geoCache` المحلي في العجلات واستخدم مخزنًا على مستوى الوحدة:

```js
const _wheelGeo = new Map();
function wheelParts(w){
  const key = w.toFixed(2);
  let p = _wheelGeo.get(key);
  if (!p){
    p = {
      tire:   new THREE.CylinderGeometry(0.37, 0.37, w, 28),
      barrel: new THREE.CylinderGeometry(0.215, 0.215, w + 0.03, 20),
      spoke:  new THREE.BoxGeometry(w + 0.08, 0.30, 0.075),
      hub:    new THREE.CylinderGeometry(0.075, 0.075, w + 0.10, 14),
      cap:    new THREE.CylinderGeometry(0.034, 0.034, w + 0.12, 10)
    };
    p.tire.userData.shared = p.barrel.userData.shared = true;
    p.spoke.userData.shared = p.hub.userData.shared = p.cap.userData.shared = true;
    _wheelGeo.set(key, p);
  }
  return p;
}
```

**مهم:** بما أن الموارد المشتركة تبقى عبر العوالم، يجب ألا يحذفها `disposeScene`:

```js
function disposeScene(){
  if (!state.scene) return;
  state.scene.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.isInstancedMesh && o.dispose) o.dispose();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach(m => {
      if (m.userData.shared) return;
      if (m.map && !m.map.userData.keep) m.map.dispose();
      if (m.emissiveMap && !m.emissiveMap.userData.keep) m.emissiveMap.dispose();
      m.dispose();
    });
  });
  state.scene = null;
}
```

> النتيجة: هندسيات السيارة الفريدة من ~88 إلى ~10–15 لكل نوع، والخامات من ~300+ في المشهد إلى ~40–60. زمن بناء العالم ينخفض بملاحظة ملموسة (بناء 29 سيارة هو أثقل جزء بعد الواجهات).

#### P2-ب: دلاء المباني — لا حاجة لنسخ الأنسجة أصلًا

التكرار مبثوث في UV داخل `addBuilding` (`uv * rx, ry`) و`RepeatWrapping` مفعّل، فنسخ `entry.map.clone()` لكل دلو مضيعة ذاكرة خالصة. ومفتاح الدلو يمكن أن يكون الواجهة فقط لأن `rx/ry` لم تعد تفرّق شيئًا بصريًا:

```js
// في addBuilding:
const key = entryIdx;                    // بدل entryIdx + '_' + rx + '_' + ry

// في flushBuildings:
const m = new THREE.MeshStandardMaterial({
  map: bucket.entry.map, emissiveMap: bucket.entry.emis,
  emissive: 0xffffff,
  emissiveIntensity: theme.buildingMode === 'night' ? 1.35 : 0.12,
  roughness: 0.82, metalness: bucket.entry.metal
});
```

النتيجة: ≤18 خامة للمباني بدل 120–160، و≤36 نسيجًا بدل ~300، وحلقة `updateSky` على `buildingMats` تصبح 18 عنصرًا. (لاستمرار الفائدة بين العوالم، علّم أنسجة `facadePool` بـ `userData.keep = true` وخزّن الـ pool لكل ثيم — P6.)

#### P2-ج: علب الأسطح مدموجة

كل علبة سطح هي Mesh مستقل (70–110 مكالمة + نفس العدد في الظل). أضفها إلى `roofGeos` بدل إنشائها:

```js
if (h > 14 && Math.random() < 0.5){
  const rb = new THREE.BoxGeometry(w * 0.3, 1.4, d * 0.3);
  rb.translate(cx + rand(-2, 2), gy + h + 0.9, cz + rand(-2, 2));
  roofGeos.push(rb);
}
```

#### P2-د: الغيوم مدموجة لكل سحابة

44 كرة بنفس الهندسة والخامة ⇒ 44 مكالمة. ادمج كل مجموعة في هندسة واحدة:

```js
const cgeo = new THREE.SphereGeometry(1, 12, 8);
for (let i = 0; i < 11; i++){
  const cl = new THREE.Group();
  const nb = randi(3, 5);
  const parts = [];
  for (let k = 0; k < nb; k++){
    const sg = cgeo.clone();
    sg.scale(rand(3.2, 6), rand(1.1, 1.7), rand(2, 3.1));
    sg.translate(k * rand(2.4, 4) - nb * 1.6, rand(-0.5, 0.7), rand(-1.4, 1.4));
    parts.push(sg);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  cl.add(new THREE.Mesh(merged, cmat));
  cl.position.set(rand(-260, 260), rand(64, 112), rand(-260, 260));
  scene.add(cl); state.clouds.push(cl);
}
```

**مجموع P2:** ≈250–350 مكالمة أقل + ≈250MiB أقل ذاكرة GPU + بناء أسرع بمرتين تقريبًا.

---

### P3) Throttle الخريطة والـ HUD

**لماذا:** `drawMinimap` تُعاد رسمًا كاملًا 6.7 مرة/ثانية والطبقة الثابتة (الطرق + ~140 مستطيل مبنى + الخلفية) **لا تتغير أبدًا أثناء الجلسة**. كل دفعة 0.4–1.2ms تظهر كتقطيع دوري. والـ HUD يعيد كتابة نفس القيم على DOM بلا داعٍ.

**الخريطة المصغّرة:** ارسم الطبقة الثابتة مرة واحدة على canvas خارجي، ثم كل تحديث = `drawImage` + العناصر المتحركة فقط:

```js
/* ====== خريطة مصغّرة بطبقة ثابتة (P3) ====== */
const mmStatic = document.createElement('canvas');
mmStatic.width = mmStatic.height = 336;
let mmDirty = true;
const _mmS = 336, _mmHalf = 178, _mmSc = _mmS / (_mmHalf * 2);
const mmX = x => (x + _mmHalf) * _mmSc;
const mmZ = z => (z + _mmHalf) * _mmSc;

function paintMinimapStatic(){
  const g = mmStatic.getContext('2d');
  const th = THEMES[state.themeKey];
  g.fillStyle = th.water ? '#0e7d94' : th.dunes ? '#c99e66' : state.themeKey === 'night' ? '#141a29' : '#5d8a4f';
  g.fillRect(0, 0, _mmS, _mmS);
  g.strokeStyle = state.themeKey === 'night' ? 'rgba(255,255,255,.4)' : 'rgba(40,44,52,.75)';
  g.lineWidth = 13 * _mmSc * 2;
  for (const gr of GRID){
    g.beginPath(); g.moveTo(mmX(gr), 0); g.lineTo(mmX(gr), _mmS); g.stroke();
    g.beginPath(); g.moveTo(0, mmZ(gr)); g.lineTo(_mmS, mmZ(gr)); g.stroke();
  }
  g.fillStyle = state.themeKey === 'night' ? 'rgba(140,170,255,.5)' : 'rgba(30,34,44,.55)';
  for (const b of state.colliders)
    g.fillRect(mmX(b.minX), mmZ(b.minZ), (b.maxX - b.minX) * _mmSc, (b.maxZ - b.minZ) * _mmSc);
  mmDirty = false;
}

function drawMinimap(){
  if (!state.scene) return;
  if (mmDirty) paintMinimapStatic();
  mmCtx.clearRect(0, 0, 336, 336);
  mmCtx.drawImage(mmStatic, 0, 0);
  // ثم: الجواهر + سيارات المرور + سهم اللاعب + حرف N كما في الأصل دون مسارات/مبانٍ
}
```

وفي بداية `buildWorld` (أو بعد بناء `state.colliders` مباشرة) أضف `mmDirty = true;`.

**الـ HUD:** خزّن المراجع والقيم الأخيرة واكتب فقط عند التغير:

```js
const HUD = {
  clock: $('#clockTxt'), arrow: $('#gemArrow'), dist: $('#gemDist'),
  speedo: $('#speedo'), speed: $('#speedTxt'), speedBar: $('#speedBar i'),
  nitro: $('#nitroFill'), vignette: $('#vignetteNitro'), last: {}
};
function hudText(key, el, val){
  if (HUD.last[key] === val) return;
  HUD.last[key] = val; el.textContent = val;
}
function hudStyle(key, el, prop, val){
  const k = key + ':' + prop;
  if (HUD.last[k] === val) return;
  HUD.last[k] = val; el.style[prop] = val;
}
```

وفي `updateHUD` استبدل الكتابات المباشرة:

```js
hudText('clock', HUD.clock, formatClock(state.timeOfDay));
...
hudStyle('arrow', HUD.arrow, 'transform', `rotate(${-rel * 180 / Math.PI}deg)`);
hudText('dist', HUD.dist, `الجوهرة التالية على بعد ${Math.round(state.nearestGemDist)} م`);
...
hudText('speed', HUD.speed, String(kmh));
hudStyle('speedBar', HUD.speedBar, 'width', clamp(kmh / 1.55, 0, 100) + '%');
hudStyle('nitro', HUD.nitro, 'width', state.nitro + '%');
```

وفي `updateCamera` استبدل `$('#vignetteNitro')` كل إطار بحالة مخزنة:

```js
if (HUD.last.nitroOn !== !!state.nitroActive){
  HUD.last.nitroOn = !!state.nitroActive;
  HUD.vignette.classList.toggle('on', HUD.last.nitroOn);
}
```

**الأثر:** إزالة دفعات 0.4–1.2ms الدورية، وتخفيف تخطيط DOM. يمكن أيضًا رفع فترة الخريطة وحدها إلى 0.2s (5Hz) دون أي فرق مرئي — Band-Aid إن أردت التوفير فورًا.

---

### P4) حلقة رسم بلا تخصيص (Allocation-free)

#### P4-أ: إعادة استخدام كائن الإدخال

```js
const _in = { fwd: 0, str: 0 };
function inputVec(){
  const k = state.keys;
  let fwd = 0, str = 0;
  if (k['KeyW'] || k['ArrowUp']) fwd += 1;
  if (k['KeyS'] || k['ArrowDown']) fwd -= 1;
  if (k['KeyD'] || k['ArrowRight']) str += 1;
  if (k['KeyA'] || k['ArrowLeft']) str -= 1;
  if (state.joy.active){ str += state.joy.x; fwd += -state.joy.y; }
  const len = Math.hypot(fwd, str);
  if (len > 1){ fwd /= len; str /= len; }
  _in.fwd = fwd; _in.str = str;
  return _in;
}
```
> قاعدة الاستخدام: استهلك النتيجة فورًا (destructure أو قراءة خاصية). كل الاستدعاءات الحالية تفعل ذلك.

#### P4-ب: `carForward` بكائن واحد مشترك

```js
const _fwd = { x: 0, z: 0 };
function carForward(car){ _fwd.x = Math.sin(car.heading); _fwd.z = Math.cos(car.heading); return _fwd; }
```
> لا تستدعِها مرتين قبل استهلاك النتيجة — لا يوجد مكان حالي يفعل ذلك.

#### P4-ج: حذف closure `checkEnt` في `updateTrafficCar`

```js
function nearAhead(ex, ez, ax, az){
  const dx = ex - ax, dz = ez - az;
  return dx * dx + dz * dz < 3.4 * 3.4;
}
// بدل const checkEnt = (ex,ez)=>{...}:
let target = car.targetSpeed;
const f = carForward(car);
const ax = p.x + f.x * 6.5, az = p.z + f.z * 6.5;
if (state.player && state.mode === 'game' && nearAhead(state.player.pos.x, state.player.pos.z, ax, az))
  target = Math.min(target, car.speed * 0.25);
if (state.currentCar && nearAhead(state.currentCar.group.position.x, state.currentCar.group.position.z, ax, az))
  target = Math.min(target, car.speed * 0.25);
for (const other of state.cars){
  if (other === car) continue;
  if (nearAhead(other.group.position.x, other.group.position.z, ax, az)){
    target = Math.min(target, car.speed * 0.25); break;   // قيمة واحدة تكفي
  }
}
```

#### P4-د: `queueNextRoadPoint` بلا `filter/sort`

```js
const GRID_ASC = [...GRID].sort((a, b) => a - b);
const GRID_DESC = [...GRID_ASC].reverse();
const nextAbove = v => { for (const g of GRID_ASC)  if (g > v + 2) return g; return null; };
const nextBelow = v => { for (const g of GRID_DESC) if (g < v - 2) return g; return null; };
// داخل queueNextRoadPoint:
ix = car.sign > 0 ? (nextAbove(p.x) ?? 140) : (nextBelow(p.x) ?? -140);
iz = car.sign > 0 ? (nextAbove(p.z) ?? 140) : (nextBelow(p.z) ?? -140);
```

#### P4-هـ: مخزن جسيمات `burst` (بدون Geometry/Material جديدين كل انفجار)

```js
/* ====== مخزن انفجارات (P4) ====== */
const _burstPool = [];
const BURST_MAX = 60;
function burst(pos, color = 0xfbbf24, count = 26, spread = 5){
  count = Math.min(count, BURST_MAX);
  let e = _burstPool.pop();
  if (!e){
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BURST_MAX * 3), 3));
    const mat = new THREE.PointsMaterial({ size: 0.32, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;                 // المواضع تتحرك؛ كرة الإحاطة المخزنة تصبح خاطئة
    e = { geo, mat, pts, count: 0, vels: Array.from({ length: BURST_MAX }, () => ({ x: 0, y: 0, z: 0 })), life: 0, max: 0.75 };
  }
  e.count = count; e.life = e.max = 0.75;
  e.mat.color.setHex(color); e.mat.opacity = 1;
  e.geo.setDrawRange(0, count);
  const arr = e.geo.attributes.position.array;
  for (let i = 0; i < count; i++){
    arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
    const v = e.vels[i];
    v.x = rand(-spread, spread); v.y = rand(2, spread + 3); v.z = rand(-spread, spread);
  }
  e.geo.attributes.position.needsUpdate = true;
  if (e.pts.parent !== state.scene) state.scene.add(e.pts);
  state.effects.push(e);
}
function updateEffects(dt){
  for (let i = state.effects.length - 1; i >= 0; i--){
    const e = state.effects[i];
    e.life -= dt;
    const p = e.geo.attributes.position;
    const arr = p.array;
    for (let k = 0; k < e.count; k++){
      const v = e.vels[k];
      v.y -= 9 * dt;
      arr[k * 3]     += v.x * dt;
      arr[k * 3 + 1] += v.y * dt;
      arr[k * 3 + 2] += v.z * dt;
    }
    p.needsUpdate = true;
    e.mat.opacity = Math.max(0, e.life / e.max);
    if (e.life <= 0){
      state.scene.remove(e.pts);
      state.effects.splice(i, 1);
      if (_burstPool.length < 12) _burstPool.push(e);
    }
  }
}
```
> **تحذير توافق:** هذه النسخة بديل عن `updateEffects` الأصلية فقط. لا تجمعها مع `EnhancedFX.updateEffects` (التي تعالج `state.effects` أيضًا وتحرر geometry/material عند الموت فتكسر المخزن).

#### P4-و: جسيمات `EnhancedFX`

هذه الوحدة (07) تنشئ لكل باعث هندسة وخامة جديدة. الحل السريع دون إعادة كتابتها: سقف/معدل حسب الجودة بدل 90 الثابت، ثم لاحقًا بركة موحّدة.

```js
// في السكربت الرئيسي بعد تعريف qualityLevel (P0):
window.__FX_CAP  = qualityLevel === 'high' ? 90 : qualityLevel === 'med' ? 48 : 24;
window.__FX_RATE = qualityLevel === 'high' ? 1 : qualityLevel === 'med' ? 0.6 : 0.35;
```
```js
// داخل EnhancedFX._spawn في 07: بدل while (this._own.length >= 90)
while (this._own.length >= (window.__FX_CAP || 90)) { var old = this._own.shift(); this._kill(old, sc); }
// وداخل flame/driftSmoke: اضرب معدل الإصدار
this._accNitro += (dt || 0.016) * 85 * (window.__FX_RATE || 1);
this._accSmoke += (dt || 0.016) * 30 * inten * (window.__FX_RATE || 1);
```

**الهدف المعماري لاحقًا (اختياري):** بركة Points واحدة بحجم 512 جسيمًا و`BufferAttribute` ثابت، مع مصفوفات عمر/سرعة؛ ثابتان فقط للمادة (Additive للشرارات، Normal للدخان) ⇒ **مكالَتان** بدل 90، وصفر تخصيصات لكل إطار.

**الأثر:** إزالة ~2,000–3,000 كائن قصير العمر/ثانية ⇒ تقطيع أقل على الموبايل؛ لا تأثير بصري.

---

### P5) توفيرات CPU/مكالمات إضافية رخيصة

#### P5-أ: تجميد مصفوفات العناصر الساكنة

Three.js يعيد حساب مصفوفة كل كائن كل إطار (`updateMatrixWorld`). المباني والطرق والأرض والInstanced الثابتة لا تتحرك ولا تحتاج ذلك:

```js
function freeze(obj){ obj.updateMatrix(); obj.matrixAutoUpdate = false; return obj; }
// بعد وضع العنصر:
freeze(mesh);        // مباني مدموجة، سقف، أرض، بساط بعيد، طرق، Instanced أشجار/مصابيح/صخور/خطوط، جواهر؟ لا (تتحرك)
```
> لا تجمّد: اللاعب، السيارات، الغيوم، الجواهر، الكائنات، الشمس/القمر/النجوم، المنارة، البوابات.
> الأثر: جزء بسيط من زمن الاجتياز لكل الآلاف من العناصر الثابتة، وبلا مخاطرة بصرية.

#### P5-ب: ظلال مرتّبة

```js
let _shadowFrame = 0;
// داخل animate قبل renderer.render:
if (state.mode === 'paused'){
  renderer.shadowMap.autoUpdate = false;
} else if (state.mode === 'menu'){
  renderer.shadowMap.autoUpdate = false;
  if ((_shadowFrame++ & 3) === 0) renderer.shadowMap.needsUpdate = true;   // ~15Hz
} else {
  renderer.shadowMap.autoUpdate = true;                                    // اللعب: كل إطار
}
```

وفائدة الظل: أزل `castShadow` عن الجواهر الـ25 (لا يُلاحَظ ظلها):

```js
gem.castShadow = false;   // بدل true
```

#### P5-ج: أرضية بعدد أقسام حسب الحاجة

`PlaneGeometry(400,400,48,48)` = 4,608 مثلثًا بينما `groundY` ترجع 0 للمدن المسطحة. استخدم:

```js
const seg = theme.dunes ? 92 : theme.water ? 48 : 1;
const geo = new THREE.PlaneGeometry(400, 400, seg, seg);
```
> توفير ~4.6k مثلث و10k عملية `groundY` عند البناء للمدن/المجرة، بلا أي فرق بصري.

#### P5-د: `updateSky` عند تغيّر القيمة فقط

```js
const emisBase = theme.buildingMode === 'night' ? 1.15 : 0.1;
const emisVal = emisBase + night * 1.5;
if (Math.abs(emisVal - (state._lastEmis ?? -1)) > 0.01){
  state._lastEmis = emisVal;
  for (const m of state.buildingMats) m.emissiveIntensity = emisVal;
}
```

#### P5-هـ: تحديث FOV بلا `updateProjectionMatrix` زائد

`updateProjectionMatrix` لا ينادى إلا عند تغيّر فعلي > 0.05 (موجود جزئيًا)؛ أضف شرطًا على الوضع الساكن:

```js
if (Math.abs(newFov - camera.fov) > 0.05){ camera.fov = newFov; camera.updateProjectionMatrix(); }
```

---

### P6) تحميل سريع وضغط

**الحالة:** Three.js محلي ومخزّن سنة كاملة — ممتاز. المتبقي: خط خارجي، لا preload، والبناء الأول يحجب أول رسم/تفاعل.

#### P6-أ: modulepreload + preconnect للخط

```html
<!-- في <head> قبل importmap -->
<link rel="modulepreload" href="./vendor/three.module.js">
<link rel="modulepreload" href="./vendor/BufferGeometryUtils.js">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
```
> الأفضل لاحقًا: استضافة Cairo محليًا (ملف woff2 واحد) مع `font-display:swap` و`preload`، فتزول الشبكة الخارجية الوحيدة ويصبح الموقع يعمل كاملًا بلا إنترنت بعد أول زيارة.

#### P6-ب: لا تحجب أول رسم بالبناء الأول

حاليًا `buildWorld('city')` يتزامن قبل `animate()`. الحلقة تدعم أصلًا غياب المشهد (`if(!state.scene||!state.built){ renderer.render(scene0,camera); return; }`) — فابدأ الرسم فورًا ثم ابنِ في الخلفية:

```js
// بدل الاستدعاء المباشر buildWorld('city') قبل animate()
animate();                                  // ارسم فورًا — hero يظهر بلا انتظار
function warmStart(){
  if (state.built) return;
  buildWorld('city');
  state.mode = 'menu';
  renderCharacters();
  updateBestLabels();
}
if ('requestIdleCallback' in window) requestIdleCallback(warmStart, { timeout: 900 });
else setTimeout(warmStart, 0);
```
> لا سباق: إن ضغط الزائر «العب» قبل `warmStart`، يبني `playWorld` العالم، ثم يجد `warmStart` أن `state.built` صحيح فينسحب. (أبقِ شرط `state.built` كما هو.)

وفي `playWorld` استبدل `setTimeout(r,40)` بـ double-rAF لضمان ظهور شاشة التحميل قبل البناء المتزامن:

```js
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
```

#### P6-ج: تخزين نتائج التوليد المكلفة بين العوالم

`facadePool(theme)` تعيد بناء 18 لوحة 256² برسم مكثف في كل `buildWorld` — حتى عند العودة لنفس العالم. خزّنها لكل ثيم، وعلّم أنسجتها `userData.keep = true` كي لا يحذفها `disposeScene` (النسخة المعدّلة في P2):

```js
const _facadeCache = new Map();
function facadePool(theme){
  const key = state.themeKey + '|' + (theme.buildingMode || 'city');
  if (_facadeCache.has(key)) return _facadeCache.get(key);
  /* ... نفس الجسم الحالي ... */
  pool.forEach(entry => { entry.map.userData.keep = true; entry.emis.userData.keep = true; });
  _facadeCache.set(key, pool);
  return pool;
}
```
> هذا وحدهかもしれません أكبر مكسب لزمن التبديل بين العوالم (توليد الواجهات ثقيل).

#### P6-د: قياس زمن البناء ورمي الموارد القديمة جيدًا

```js
// في playWorld حول buildWorld
const t0 = performance.now();
if (!sameTheme) buildWorld(themeKey);
console.info('[OWG] build', themeKey, (performance.now() - t0).toFixed(0) + 'ms',
  'geo:', renderer.info.memory.geometries, 'tex:', renderer.info.memory.textures);
```

وأضف في بداية `buildWorld` تنظيف جسيمات الوحدة 07 (قائمتها تعيش خارج المشهد):

```js
if (window.EnhancedFX) { try { EnhancedFX.clear(); } catch (e) {} }
```

#### P6-هـ: الضغط والكاش من الخادم

- Netlify/Vercel يضغطان نصيًا تلقائيًا (Brotli/gzip): `index.html` 262KB ⟶ ~55–70KB، `three.module.js` 1.24MB ⟶ ~300KB.
- أبقِ `vendor/*` immutable كما هو. أضف لبقية الأصول سياسة قصيرة بدل الافتراضي:

```toml
# netlify.toml
[[headers]]
  for = "/index.html"
  [headers.values]
    Cache-Control = "no-cache"
```
```json
// vercel.json — أضف داخل headers
{ "source": "/index.html", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] }
```
> التحميل الأول المتوقع: HTML ~60KB + three ~300KB (Brotli) + الخط ~150KB ≈ **~500KB**؛ الزيارة التالية: ~60KB فقط لأن three من الكاش. `start-site.bat` المحلي لا يضغط — ذلك للعب المحلي فقط ولا يهم.

**الأثر:** أول إطار مرئي/تفاعلي أسرع بمقدار زمن البناء (0.3–1.5s)، وتبديل العوالم أسرع ~30–60% بعد تخزين الواجهات.

---

## 4) ما لا تفعله (ومعظمه مغرٍ)

- **لا تخفض «جرافيك عالٍ» يدويًا ولا تطفئ الظلال/الـ AA/الضباب** لتحقيق 60: P0 يضبط الدقة تلقائيًا ضمن سقف المستخدم، والباقي يوفّر مكالمات غير مرئية. الجودة البصرية العالية هي المنتج.
- **لا تحذف Instancing** أو الدمج الحالي للمباني؛ هما الحل لا المشكلة.
- **لا تستبدل `MeshStandardMaterial` بـ `MeshBasicMaterial`** على المباني/السيارات لتوفير الظلال — يهدم الجوهر البصري.
- **لا تضف Post-Processing** (Bloom/SSAO) قبل إنهاء هذه الميزانية؛ يكسر 60 FPS فورًا.
- **لا تعتمد على الضباب كـ culling:** الضباب يخفي البكسلات لا يمنع رسمها.
- **لا تُخفِ السيارة الحالية أو البوابات أو المنارة** أو أي شيء يُوجّه اللاعب.
- **لا تجمع** `updateEffects` الأصلية مع `EnhancedFX.updateEffects`؛ ولا مخزن `burst` مع الأخيرة.
- **لا تجمد مصفوفة كائن متحرك** بـ `matrixAutoUpdate=false`.
- **لا تعيد `setPixelRatio` كل إطار**؛ فقط عند تغيّر فعلي (كما في P0).
- **لا تحذف `_headers`/الكاش الطويل** لملفات vendor.

---

## 5) القياس والتحقق

### 5.1 عدّاد أداء جاهز (ألصقه في السكربت)

```js
/* ====== عدّاد أداء: FPS + مكالمات + مثلثات + DPR ====== */
let _stAcc = 0, _stN = 0, _stEl = null;
function showStats(rawDt){
  _stAcc += rawDt; _stN++;
  if (_stAcc < 0.5) return;
  const fps = Math.round(_stN / _stAcc); _stAcc = 0; _stN = 0;
  const info = renderer.info.render;
  if (!_stEl){
    _stEl = document.createElement('div');
    _stEl.style.cssText = 'position:fixed;top:8px;left:8px;z-index:9999;background:rgba(0,0,0,.72);color:#4ade80;font:12px/1.4 monospace;padding:6px 9px;border-radius:7px;pointer-events:none;direction:ltr;white-space:pre';
    document.body.appendChild(_stEl);
  }
  _stEl.textContent =
    `${fps} FPS  |  calls ${info.calls}  |  tris ${(info.triangles / 1000).toFixed(0)}k\n` +
    `PR ${renderer.getPixelRatio().toFixed(2)}  |  geo ${renderer.info.memory.geometries}  |  tex ${renderer.info.memory.textures}`;
}
```
نادِها في نهاية `animate()` بعد `renderer.render` (لتقرأ أرقام الإطار الحالي). يمكن إبقاؤها خلف `location.search.includes('stats')`.

### 5.2 خطة القياس

1. افتح العالم في Chrome/Edge، شغّل `?stats=1`، سجّل 10 ثوانٍ لكل حالة: وقوف، مشي، قيادة، نيترو + انحراف، تبديل عالم.
2. DevTools ⟶ Performance: ابحث عن مهام > 8ms وعن `Minor GC` أثناء القيادة.
3. قارن `renderer.info.memory` قبل/بعد 5 تبديلات عوالم: يجب أن يعود إلى ±10 من القيمة الأولى؛ نمو مستمر = تسريب (تحقق خصوصًا من `EnhancedFX._own` ونسخ أنسجة المباني).
4. كرر مع CPU Throttling 4× وGPU throttling إن توفر: يجب أن يبقى ≥45 FPS عند 4× بدل السقوط إلى 15.
5. سجّل الأرقام في جدول §2.3 واستبدل التقديرات بقياسات.

---

## 6) ترتيب التنفيذ المقترح (خطوات صغيرة قابلة للدمج)

| الخطوة | الملف/المكان | يعالج |
|---|---|---|
| 1 | P0 (DPR + تحديث معالج الجودة) | Fill rate فورًا |
| 2 | P1 (LOD + باند التحديث) | أكبر عدد مكالمات |
| 3 | P5-أ وP5-ب وP2-ج (تجميد + ظل + أسطح) | مكسب رخيص سريع |
| 4 | P2-ب (دلاء المباني بدون نسخ أنسجة) | ذاكرة + مكالمات |
| 5 | P2-أ (مخازن السيارات) | بناء وذاكرة |
| 6 | P3 (خريطة/HUD) | تقطيع دوري |
| 7 | P4 (تخصيصات) | GC |
| 8 | P6 (تحميل) | أول إطار |
| 9 | القياس الكامل وملء §2.3 بأرقام حقيقية | التحقق |

> بعد كل خطوة: لقطة شاشة للعالم + عدّاد §5.1 + `renderer.info.memory`. لا تُدمج خطوتين بصريتين معًا قبل مقارنة لقطاتهما.

---

### ملاحظة ختامية

الملف الحالي في وضع جيد بصريًا وأساسه التقني سليم (محلي، Instanced، مدموج، بلا post-processing). الفرق بين «لعبة جميلة بطيئة على الموبايل» و«لعبة جميلة 60 FPS» هنا هو أساسًا: **DPR تكيفي + إخفاء البعيد + مشاركة أصول السيارات + خريطة/جسيمات بلا إعادة تخصيص**. كلها مقترحات، ولم يُعدَّل `index.html` في هذا التدقيق.
