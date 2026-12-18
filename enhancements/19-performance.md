# 19 — تدقيق الأداء المحدّث بعد الدمج | عالم الألعاب المفتوح

> **النطاق:** تحليل ساكن لـ `index.html` (Three.js 0.160، ملف واحد) بعد دمج النسخ المحسّنة للسيارات والمباني والكائنات الحية والطيور والعوالم الفضائية. لم يُعدَّل `index.html`.
> **منهجية الأرقام:** عدّ العناصر التي يبنيها الكود (مُنشئات الهندسات داخل الحلقات × عدد التكرارات) من الكود نفسه. بناء العوالم عشوائي غير مُبذَّر في أغلب العوالم، فالأرقام **تقديرية ±10–15%** وتختلف قليلًا كل تشغيل. أرقام الأسطر تقريبية لأن الملف كان يُدمج أثناء التدقيق — **المرجع هو أسماء الدوال والبلوكات**.
> **لا تُعتمد أرقام الـ FPS نهائيًا إلا بقياس فعلي** على أجهزة حقيقية (عدّاد جاهز في §2.9).

---

## 0) الخلاصة التنفيذية

**ما تحسّن منذ تدقيق 09:** المباني لم تعد ~1300 مكالمة؛ صارت مدموجة في حِزم (`mergeBuckets`) ≈ 120–160 مكالمة + سقف مدموج + علب أسطح منفصلة. الأشجار والصخور والمصابيح وخطوط الطريق ما زالت `InstancedMesh` (قرار صحيح).

**ما تدهور وهو عنق الزجاجة الجديد:** كل سيارة أصبحت **~88–100 Mesh** (كانت 17–22 قبل تحسين السيارات) — أي أن 29 سيارة في «مدينة الشمس» تكفي وحدها لـ **≈2600 Mesh ≈ 75–80% من إجمالي المشهد**. أُضيفت فوق ذلك الكائنات الحية (11–20 لكل عالم) والطيور (5–10) بلا أي إسقاط مسافة.

| المؤشر (مدينة الشمس) | التقدير الحالي | بعد P0+P1 (هذا المستند) |
|---|---|---|
| إجمالي Mesh في المشهد | **≈ 3,300** | ≈ 1,050 |
| مكالمات مرئية/إطار (رئيسي) | **≈ 1,750–2,000** | ≈ 650–800 |
| مكالمات تمريرة الظل | **≈ 450–600** | ≈ 250–320 |
| خامات فريدة (Materials) | **≈ 300+** | ≈ 60 |
| نُسخ نسيج على GPU | **≈ 350–400** | ≈ 50 |
| زمن الإطار المتوقع | 20–40ms (30–50 FPS سطح مكتب) | 9–15ms (60 FPS مع VSync) |

**الترتيب الصائب:** (1) دمج قطع السيارات ومشاركة هندسياتها، (2) إلغاء تجزئة خامات المباني، (3) مشاركة أصول الكائنات، (4) إسقاط/ترددات تحديث للبعيد، ثم (5) الظلال والـ Instancing والـ LOD.

---

## 1) الجرد الحالي بالأرقام

### 1.1 ما هو جيد فعلًا (لا تلمسه)

- **Instancing مستعمل حيث يلزم:** خطوط الطريق، أعمدة/رؤوس/وهج المصابيح، جذوع وأوراق الأشجار، النخيل، الصبار، الصخور.
- **مصدر ظل اتجاهي واحد** فقط + هيميسفير؛ لا مصابيح نقطية حقيقية (وهج المصابيح Additive وهمي).
- **لا Post-Processing**؛ `ACESFilmicToneMapping` مدمج في الـ renderer.
- **Kائنات الفضاء الساكنة** (كواكب/حلقات) تُبنى مرة ولا تُحدَّث كل إطار.
- **تثبيت `dt`:** `Math.min(clock.getDelta(), 0.05)` يمنع القفزات بعد تجميد التبويب.
- **تهدئة HUD/الخريطة** أصلًا إلى 12.5Hz (`hudTimer > 0.08`).

### 1.2 ميزانية الـ Mesh لكل عالم (تقديري)

| العالم | السيارات (عدد × ~89) | البشر (×12) | الكائنات | الطيور (×6) | المباني المدموجة + سقف/علب | أخرى* | **الإجمالي** |
|---|---|---|---|---|---|---|---|
| مدينة الشمس | 29 ⇒ ≈2,640 | 14 ⇒ 168 | 11 ⇒ ≈132 | 9 ⇒ 54 | ≈ 150 + 70 + 1 | ≈ 130 | **≈ 3,320** |
| مدينة النيون | 27 ⇒ ≈2,450 | 12 ⇒ 144 | 9 ⇒ ≈108 | 7 ⇒ 42 | ≈ 221 | ≈ 130 | **≈ 3,090** |
| مدينة الثلج | 24 ⇒ ≈2,150 | 10 ⇒ 120 | 14 ⇒ ≈168 | 6 ⇒ 36 | ≈ 221 | ≈ 130 | **≈ 2,830** |
| مجرة النجوم | 24 ⇒ ≈2,150 | 8 ⇒ 96 | 8 ⇒ ≈96 | 10 ⇒ 60 | ≈ 221 | ≈ 140 | **≈ 2,730** |
| واحة الصحراء | 20 ⇒ ≈1,800 | 8 ⇒ 96 | 6 ⇒ ≈72 | 5 ⇒ 30 | ≈ 45 | ≈ 120 | **≈ 2,120** |
| جزيرة النخيل | 19 ⇒ ≈1,700 | 10 ⇒ 120 | 8 ⇒ ≈96 | 8 ⇒ 48 | ≈ 16 | ≈ 130 | **≈ 2,010** |
| غابة الأمازون | 14 ⇒ ≈1,250 | 7 ⇒ 84 | 20 ⇒ ≈240 | 9 ⇒ 54 | ≈ 16 | ≈ 130 | **≈ 1,750** |
| كوكب الغيوم | 14 ⇒ ≈1,250 | 6 ⇒ 72 | 16 ⇒ ≈192 | 6 ⇒ 36 | ≈ 40 | ≈ 120 | **≈ 1,690** |

\* أخرى = لاعب 12، جواهر 25، غيوم 44، طرق 14، أرض/بحر/نجوم/شمس/قمر/كواكب ~8–12، المنارة.

**الملاحظة المهمة:** ترتيب الثقل لم يعد «المدينة لأن مبانيها كثيرة» بل **السيارات أولًا في كل عالم**، ثم البشر والكائنات، ثم المباني.

### 1.3 تشريح السيارة الواحدة (سيدان — 88 Mesh)

| الجزء | Mesh |
|---|---|
| ظل السيارة الناعم (blob) | 1 |
| الهيكل + الزجاج + السقف (Extrude) | 3 |
| أعمدة B وشرائط الكروم الجانبية (2 لكل جهة) | 4 |
| خط جانبي + مقابض (2) + عتبة + أقواس عجلات (2) لكل جهة | 12 |
| المرايا (3 لكل جهة) | 6 |
| الشبك الأمامي + شرائح + شعار + مصد + لوحة + شفة | 7 |
| المصابيح الأمامية (3 لكل جهة) | 6 |
| المؤخرة: أضواء (3 لكل جهة) + وصلة + لوحة + مصد | 9 |
| العادم | 2 |
| هوائي/زعنفة | 2 |
| **العجلات: 4 × (إطار + برميل + 5 أذرع + صرة + غطاء)** | **36** |
| **الإجمالي** | **88** |

الزيادات: تاكسي ≈ 95، رياضي ≈ 94، بيك أب ≈ 96، شرطة ≈ 100. أي **متوسط ≈ 91 Mesh و≈130 Object3D** (مع المجموعات الدوارة).

> **أين ذهب كل شيء؟** العجلات وحدها 41% من Mesh السيارة، والقطع الثابتة 59%. كلها هندسيات منفصلة جديدة لكل سيارة: `new THREE.BoxGeometry(...)` داخل `box()` تُنفَّذ آلاف المرات عند بناء العالم، ولا تُشارَك حتى بين سيارتين من نفس النوع واللون.

### 1.4 تكلفة الكائنات (كل كائن مجموعة Mesh متعددة)

| الكائن | Mesh | هندسيات جديدة لكل نسخة؟ | خامات لكل نسخة | ملاحظة |
|---|---|---|---|---|
| سيارة | 88–100 | **نعم** — 88 هندسة | 8–15 | 29 نسخة ⇒ ≈2,550 هندسة |
| إنسان (مارّة/لاعب) | 12 | نعم — 12 | 5 | 14 مارّة ⇒ 168 |
| كلب | 11 | نعم | ~4 | |
| روبوت | 14 | نعم | ~4 | |
| جمل | 13 | نعم | ~3 | |
| غزال | 15 | نعم | ~3 | |
| سلحفاة | 7 | نعم | ~3 | |
| بطريق | 9 | نعم | ~4 | |
| أرنب | 9 | نعم | ~3 | |
| قرد | 11 | نعم | ~3 | |
| سلطعون | 15 | نعم | ~4 | |
| طائر/ببغاء | 6 | نعم | ~3 | 9 طيور ⇒ 54 |

كل الكائنات `castShadow = true` تقريبًا لكل قطعة (ما عدا أجزاء من البشر) ⇒ كل كائن يعيد رسم نفسه في تمريرة الظل.

### 1.5 المباني المدموجة وخاماتها

الكود الحالي في `addBuilding` / `flushBuildings`:

- مفتاح الدلو = `entryIdx + '_' + rx + '_' + ry` حيث `rx = round(w/11)` و`ry = round(h/11)`.
- لكل دلو: نسخة نسيج كاملة `entry.map.clone()` و`entry.emis.clone()` + خامة `MeshStandardMaterial` جديدة.

**التقدير في المدينة (~218 مبنى):** 18 واجهة أساسية × حتى 3 قيم rx × حتى 5–7 قيم ry ⇒ في الواقع **≈120–160 دلوًا فريدًا**، أي **≈240–320 نسيجًا** ‏256×256 على الـ GPU (≈60–80 MiB + mipmaps ≈ 80–105 MiB) و**≈120–160 خامة**.

**الخلل الجوهري:** التكرار مكتوب أصلًا داخل الـ UV:
```js
uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
```
و`makeCanvas` يضبط `wrapS = wrapT = THREE.RepeatWrapping`. لذلك النسخة المجموعة لكل دلو **مطابقة بصريًا للنسيج الأصلي** ولا يلزمها أي `repeat` خاص. التجزئة حسب `rx_ry` زائدة تمامًا، والاستنساخ يستهلك ذاكرة ويُبطئ أول إطار ويُشتّت الحالة بين مكالمات الرسم.

كذلك **علب الأسطح**: كل مبنى شاهق يضيف `Mesh` منفصلًا بخامة السقف المشتركة (~70 علبة في المدينة) — 70 مكالمة يمكن دمجها في هندسة السقف نفسها بلا أي فرق بصري.

### 1.6 الظلال

| البند | القيمة |
|---|---|
| نوع الترشيح | `PCFSoftShadowMap` (الأغلى) |
| حجم الخريطة | 2048² سطح مكتب / 1024² لمس — تُرسم كاملة كل إطار |
| Frustum | ±95م ⇒ 190×190م، عمق حتى 340م |
| كثافة التكسيل | 2048 / 190 ≈ **10.8 texel/م** |
| المانحون (castShadow) | مباني ≈220 (واجهات مدموجة + سقف + علب أسطح)، سيارات 7 لكل سيارة ⇒ ≈203، بشر ≈105، كائنات ≈132، طيور 54، جواهر 25، لاعب/إكسسوارات ≈10، instanced ≈8 ⇒ **≈750 قبل القص** |
| المرئي فعليًا داخل frustum الظل | ≈ 450–600 مكالمة |

الظل مكلف مرتين: رسم كل المانحين في خريطة 2048²، ثم أخذ عينات PCFSoft لعدة تكسلات لكل بكسل مضاء على الشاشة.

### 1.7 تحديثات كل إطار (حلقة `animate`)

| النظام | التردد | العمل لكل إطار | التقدير |
|---|---|---|---|
| traffic (16) | كل إطار | 16 × فحص كل الـ29 سيارة أمامها (`checkEnt` مع `hypot`) ≈ 464 فحصًا + إعادة توجيه بديل at waypoints | 0.1–0.2ms |
| parked (13) | كل إطار | تباطؤ + دمج مصفوفات | ≈ 0.02ms |
| peds (14) | كل إطار | `collideCircle` فوق ≈218 مبنى + ≈300 دائرة ⇒ ≈7,300 فحص AABB/إطار | 0.1–0.2ms |
| creatures (11–20) | كل إطار | نفس التصادم ⇒ ≈5,700–10,000 فحص/إطار + `freePoint` عند تغيير الهدف (حتى 60 محاولة × كل المصادمات) | 0.15–0.4ms |
| flyers (5–10) | كل إطار | مدار + خفقان، **حتى لو كانت على بعد 300م** | ≈ 0.02ms (مهدور) |
| portals | كل إطار | تدوير + تعديل انبعاث لكل بوابة | صغير |
| gems (25) | كل إطار | دوران + `groundY` + كتابة موضع + بحث الأقرب + مغناطيس | 0.05–0.1ms |
| effects + FX | عند القيادة | كل دفعة = `BufferGeometry` + `PointsMaterial` جديدان؛ سقف 90 كائنًا حيًّا (نيترو ≈21 دفعة/ث، دخان ≈8/ث) | 0.1–0.3ms + مكالمات إضافية |
| sky | كل إطار | تلوين + حلقة `buildingMats` (≈150 تعيين `emissiveIntensity`) + ظلال متحركة مع اللاعب | 0.05–0.15ms |
| minimap | كل 80ms | إعادة رسم كاملة 336²: خلفية + 14 خط طريق + ≈218 مستطيل مبنى + 25 جوهرة + 16 سيارة + سهم | **0.4–1.2ms دفعة كل 80ms** |
| HUD | كل 80ms | استعلامات DOM + كتابة textContent/أنماط | 0.1–0.3ms |
| clouds/water | كل إطار | 11 مجموعة + إزاحة UV | صغير |
| اجتياز المشهد والفرز | كل إطار ×2 (رئيسي + ظل) | ≈2,000–2,600 عنصر مرسوم | 0.6–1.5ms |

**إجمالي CPU تقديري:** 2–4ms على سطح مكتب حديث، و4–8ms على موبايل متوسط. عنق الزجاجة الأكبر ليس هذا الحساب بل **تسليم مكالمات الرسم**.

### 1.8 معدل التعبئة (Fill Rate) وفجوة مبدّل الجودة

- `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` مع `antialias: true`:
  - 1920×1080 عند DPR 2 ⇒ **8.3M بكسل** لكل إطار.
  - 2560×1440 عند DPR 2 ⇒ **14.7M**.
  - 4K عند DPR 2 ⇒ **33M** (كارثي على أي GPU مدمج).
- مبدّل `#qualitySel` الحالي يغيّر **فقط** DPR (2 / 1.5 / 1) وحجم خريطة الظل (2048/1024/512). لا يغيّر: نوع الظل، frustum، عدد السيارات/الكائنات، تفاصيل السيارات، ترددات التحديث، ولا يضع سقفًا لميزانية البكسلات حسب مساحة الشاشة. أي أن «خفيف» ما زال يرسم ≈2,000 مكالمة.
- على اللمس يُضبط الافتراضي إلى DPR 1.5 و«متوسط» عند التهيئة، لكن سطح المكتب يبدأ دائمًا «عالي» حتى على GPU مدمج.

### 1.9 FPS المتوقعة الآن (نموذج تقديري)

نموذج: تكلفة تسليم المكالمة ≈ 4–7µs على سطح مكتب، ≈ 12–20µs على موبايل؛ زائد تعبئة بكسل الظل.

| الجهاز | مدينة الشمس الآن | ملاحظة |
|---|---|---|
| GPU منفصل حديث (RTX 3060/4060، M1 Pro+) | 50–60 FPS | محدود أحيانًا بـ CPU لا GPU |
| لابتوب GPU مدمج (Iris Xe / Vega 8) | 28–42 FPS | DPR2 + PCFSoft يخنقانه |
| موبايل متوسط (Adreno 730 / A14) | 18–28 FPS | «متوسط» افتراضيًا |
| موبايل اقتصادي (Adreno 610 / أقدم) | 9–16 FPS | «خفيف» لا يكفي وحده |

> الثقة ±20%. الأرقام بعد التحسين في §4.

---

## 2) الحلول مرتبة بالأثر + مقتطفات جاهزة

### P0 — 2.1 دمج قطع السيارة ومشاركة هندسياتها وخاماتها

**الأثر الأكبر في المستند:** 29 سيارة ≈ 2,640 Mesh ⇒ ≈ 610 Mesh (متوسط 21 لكل سيارة)، مع مشاركة الهندسيات الأساسية بين كل السيارات.
**المبدأ:** السيارة واحدة من ثلاث فئات: (أ) قطع ثابتة لا تتحرك نسبةً للجسم، (ب) عجلات تدور، (ج) محاور أمامية تُوجَّه. ندمج (أ) بحسب المادة، وندمج كل عجلة على حدة بحسب المادة، ونترك المجموعات الدوارة كما هي حتى يبقى `spinWheels` و`EnhancedFX` يعملان بلا أي تغيير.

#### الخطوة 1: مخزن أصول مشترك (يُضاف قبل `makeCar`)

```js
/* أصول مشتركة بين كل السيارات: الهندسة تُبنى مرة واحدة لكل (أبعاد/نوع) */
const CAR_ASSETS = { geo: new Map(), mat: new Map() };
function carGeo(key, make){
  let g = CAR_ASSETS.geo.get(key);
  if(!g){ g = make(); g.userData.owgShared = true; CAR_ASSETS.geo.set(key, g); }
  return g;
}
function carMat(key, make){
  let m = CAR_ASSETS.mat.get(key);
  if(!m){ m = make(); m.userData.owgShared = true; CAR_ASSETS.mat.set(key, m); }
  return m;
}
```

#### الخطوة 2: داخل `makeCar` استبدل الأدوات المساعدة

```js
const box = (w, h, d, mat, x, y, z, parent = g) => {
  const m = new THREE.Mesh(carGeo(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  m.position.set(x, y, z); parent.add(m); return m;
};
const cyl = (rTop, rBot, len, mat, x, y, z, o = {}) => {
  const seg = o.seg || 18;
  const m = new THREE.Mesh(carGeo(`c:${rTop}:${rBot}:${len}:${seg}`, () => new THREE.CylinderGeometry(rTop, rBot, len, seg)), mat);
  m.position.set(x, y, z);
  if(o.rx) m.rotation.x = o.rx; if(o.ry) m.rotation.y = o.ry; if(o.rz) m.rotation.z = o.rz;
  (o.parent || g).add(m); return m;
};
```

والخامات المكررة:
```js
const bodyMat    = carMat(`body:${color}:${type}`, () => new THREE.MeshStandardMaterial({ color, metalness: isSports ? 0.65 : 0.5, roughness: isSports ? 0.18 : isPickup ? 0.45 : 0.34 }));
const darkTrimMat= carMat('trim:dark',  () => new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.45, roughness: 0.55 }));
const chromeMat  = carMat('chrome',     () => new THREE.MeshStandardMaterial({ color: 0xd9e0ea, metalness: 0.95, roughness: 0.22 }));
const plateMat   = carMat('plate',      () => new THREE.MeshStandardMaterial({ color: 0xf4f6f8, metalness: 0.1, roughness: 0.45 }));
```

والعجلات (استبدل `wheelParts` بالكامل — كانت تبني مخزنًا خاصًا لكل سيارة):
```js
const wheelParts = w => {
  const k = w.toFixed(2);
  return {
    tire:   carGeo(`tire:${k}`,   () => new THREE.CylinderGeometry(0.37, 0.37, w, 28)),
    barrel: carGeo(`barrel:${k}`, () => new THREE.CylinderGeometry(0.215, 0.215, w + 0.03, 20)),
    spoke:  carGeo(`spoke:${k}`,  () => new THREE.BoxGeometry(w + 0.08, 0.30, 0.075)),
    hub:    carGeo(`hub:${k}`,    () => new THREE.CylinderGeometry(0.075, 0.075, w + 0.10, 14)),
    cap:    carGeo(`cap:${k}`,    () => new THREE.CylinderGeometry(0.034, 0.034, w + 0.12, 10)),
  };
};
```

#### الخطوة 3: دالة الدمج + النداء قبل `return`

```js
/* يدمج كل Mesh ثابت (لا يدور) داخل root بحسب المادة. يعيد قائمة الـ Mesh المدموجة. */
function mergeCarStatics(root, keepRoots = []){
  root.updateMatrixWorld(true);
  const skip = new Set();
  for(const r of keepRoots) r.traverse(o => skip.add(o));
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const victims = [];
  root.traverse(o => {
    if(!o.isMesh || skip.has(o)) return;
    victims.push(o);
    let geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if(geo.index) geo = geo.toNonIndexed();   // ExtrudeGeometry غير مفهرسة — نوحّد الجميع
    const key = o.material.uuid;
    if(!buckets.has(key)) buckets.set(key, { mat: o.material, cast: false, geos: [] });
    const b = buckets.get(key);
    b.cast = b.cast || o.castShadow;
    b.geos.push(geo);
  });
  for(const o of victims) o.removeFromParent();
  const merged = [];
  for(const { mat, cast, geos } of buckets.values()){
    const geo = mergeGeometries(geos, false);
    geos.forEach(x => x.dispose());
    if(!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cast;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    merged.push(mesh);
  }
  return merged;
}
```

قبل `return` في `makeCar`:
```js
// العجلات تدور: لا تلمسها — ادمج ما بداخلها فقط
const wheelMerged = [];
for(const spin of wheels) wheelMerged.push(...mergeCarStatics(spin));
const staticMerged = mergeCarStatics(g, wheels);
// قطع «التفاصيل» التي تُخفى في الـ LOD (انظر §2.6)
const DETAIL_MATS = new Set([chromeMat, plateMat, hubMat]);
const detailMeshes = [...staticMerged, ...wheelMerged].filter(m => DETAIL_MATS.has(m.material));

return { group: g, type, /* ...المرجع السابق كما هو... */, _detail: detailMeshes, _lod: 2 };
```

**النتيجة:** 88–100 ⇒ **20–25 Mesh لكل سيارة** (8–13 للجسم + 12 للعجلات)، مع 29 × 130 Object3D تبقى لكن 29 × 21 Mesh تُرسم.
**المخاطر:** منخفضة–متوسطة. اختبر بصريًا: المرايا، الأقواس، أضواء الشرطة (يجب أن تبقى مواد `policeRed/policeBlue` نفسها حتى يشغّل `updateSky` وميضها — الدمج لا يحذف المادة)، وظل السيارة.

> ⚠️ **حماية الأصول المشتركة:** `disposeScene` الحالي يمرّ على المشهد ويستدعي `geometry.dispose()` و`material.dispose()` لكل شيء — بما في ذلك الأصول المشتركة على مستوى الوحدة (وهو يحدث أصلًا مع خامات الزجاج/الإطار). بعد المشاركة يجب أن يتخطاها، وإلا فقدت المكسب عند أول تبديل عالم: انظر §2.3.

---

### P0 — 2.2 المباني: خامة واحدة لكل واجهة بدل دلو-لكل-تكرار

**الأثر:** ≈120–160 مكالمة ⇒ **18**، و≈240–320 نسيجًا ⇒ **36**، و≈150 خامة ⇒ 18، وعلب الأسطح 70 ⇒ 0 (تُدمج مع السقف).
**المبدأ:** التكرار مكتوب في UV، والنسيج `RepeatWrapping` ⇒ لا حاجة لأي نسخة أو `repeat` مختلف. مفتاح الدلو يصبح `entryIdx` فقط.

استبدل `addBuilding` و`flushBuildings` (مع إبقاء حلقة الخلايا كما هي):

```js
const mergeBuckets = new Map();   // entryIdx → { entry, geos }
const roofGeos = [];

function addBuilding(cx, cz, w, d, h){
  const entryIdx = randi(0, pool.length - 1);
  const entry = pool[entryIdx];
  const rx = Math.max(1, Math.round(w / 11)), ry = Math.max(1, Math.round(h / 11));

  let bucket = mergeBuckets.get(entryIdx);
  if(!bucket){ bucket = { entry, geos: [] }; mergeBuckets.set(entryIdx, bucket); }

  const gy = groundY(cx, cz);
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  for(let i = 0; i < uv.count; i++){
    const face = Math.floor(i / 4);
    if(face !== 2 && face !== 3) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
  }
  geo.translate(cx, gy + h / 2, cz);
  bucket.geos.push(geo);

  // السقف + علبة السطح في نفس هندسة السقف العامة
  const slab = new THREE.BoxGeometry(w + 0.35, 0.4, d + 0.35);
  slab.translate(cx, gy + h + 0.18, cz); roofGeos.push(slab);
  if(h > 14 && Math.random() < 0.5){
    const rb = new THREE.BoxGeometry(w * 0.3, 1.4, d * 0.3);
    rb.translate(cx + rand(-2, 2), gy + h + 1.1, cz + rand(-2, 2));
    roofGeos.push(rb);
  }
  state.colliders.push({ minX: cx - w/2, maxX: cx + w/2, minZ: cz - d/2, maxZ: cz + d/2 });
}

function flushBuildings(){
  for(const bucket of mergeBuckets.values()){
    const merged = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach(g => g.dispose());
    if(!merged) continue;
    const m = new THREE.MeshStandardMaterial({
      map: bucket.entry.map, emissiveMap: bucket.entry.emis,
      emissive: 0xffffff,
      emissiveIntensity: theme.buildingMode === 'night' ? 1.35 : 0.12,
      roughness: 0.82, metalness: bucket.entry.metal
    });
    state.buildingMats.push(m);
    const mesh = new THREE.Mesh(merged, m);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  }
  mergeBuckets.clear();

  if(roofGeos.length){
    const roofs = mergeGeometries(roofGeos, false);
    roofGeos.forEach(g => g.dispose()); roofGeos.length = 0;
    if(roofs){
      const rm = new THREE.Mesh(roofs, roofMat);
      rm.castShadow = rm.receiveShadow = true;
      rm.matrixAutoUpdate = false;
      scene.add(rm);
    }
  }
}
```

**تحقق بصري سريع:** سقف بلا نوافذ = صحيح؛ إن ظهرت واجهة مشدودة تحقق من أن `makeCanvas` ما زال يضبط `RepeatWrapping` (هو كذلك) وأن ضرب UV لم يُلغَ.

---

### P1 — 2.3 مشاركة هندسيات وخامات الكائنات (وبشر) + حماية التخلص

عدد الـ Mesh لا يتغير (كل كائن يبقى ~12 قطعة متحركة فرديًا)، لكن **الذاكرة ووقت البناء وتنويع الحالة** تتحسن كثيرًا: كل الكلاب تشترك في نفس هندسة الأنف والجسم وخامة الفراء.

أضف قبل `makeCreature`:

```js
const _assetGeo = new Map(), _assetMat = new Map();
function assetGeo(key, make){
  let g = _assetGeo.get(key);
  if(!g){ g = make(); g.userData.owgShared = true; _assetGeo.set(key, g); }
  return g;
}
function assetMat(key, make){
  let m = _assetMat.get(key);
  if(!m){ m = make(); m.userData.owgShared = true; _assetMat.set(key, m); }
  return m;
}
```

وداخل `makeCreature` استبدل التعريفات:

```js
const std = (c, r = 0.85, m = 0) =>
  assetMat(`std:${c}:${r}:${m}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));

function box(w, h, d, mat, x, y, z, parent = bodyG){
  const mesh = new THREE.Mesh(assetGeo(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh;
}
function ball(r, mat, x, y, z, parent = bodyG, sx = 1, sy = 1, sz = 1){
  // المقياس على الـ mesh لا على الهندسة ⇒ المشاركة بحسب نصف القطر آمنة
  const mesh = new THREE.Mesh(assetGeo(`ball:${r}`, () => new THREE.SphereGeometry(r, 14, 10)), mat);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true; parent.add(mesh); return mesh;
}
function quadLeg(x, z, topY, len, mat, r = 0.07){
  const pivot = new THREE.Group(); pivot.position.set(x, topY, z);
  const geo = assetGeo(`leg:${r}:${len}`, () => {
    const q = new THREE.CylinderGeometry(r, r * 1.2, len, 8); q.translate(0, -len / 2, 0); return q;
  });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; pivot.add(m); group.add(pivot); legs.push(pivot); return pivot;
}
```

وللبشر أضف ثوابت مشتركة (مع تعديل `limb` لتستقبل الهندسة):

```js
const _humMat = new Map();
const humMat = (c, r) => {
  const k = `${c}:${r}`;
  if(!_humMat.has(k)){ const m = new THREE.MeshStandardMaterial({ color: c, roughness: r }); m.userData.owgShared = true; _humMat.set(k, m); }
  return _humMat.get(k);
};
const HUM_GEO = {
  leg:  new THREE.BoxGeometry(0.23, 0.92, 0.23 * 1.05),
  arm:  new THREE.BoxGeometry(0.18, 0.72, 0.18 * 1.05),
  shoe: new THREE.BoxGeometry(0.24, 0.12, 0.36),
  torso:new THREE.CapsuleGeometry(0.33, 0.42, 4, 12),
  hand: new THREE.SphereGeometry(0.1, 8, 8),
  head: new THREE.SphereGeometry(0.27, 18, 14),
  cap:  new THREE.SphereGeometry(0.29, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  brim: new THREE.BoxGeometry(0.34, 0.05, 0.3),
};
HUM_GEO.leg.translate(0, -0.46, 0);
HUM_GEO.arm.translate(0, -0.36, 0);
Object.values(HUM_GEO).forEach(g => g.userData.owgShared = true);
```

وحدّث `disposeScene` (ضروري لأي مشاركة):

```js
function disposeScene(){
  if(!state.scene) return;
  state.scene.traverse(o => {
    if(o.geometry && !o.geometry.userData.owgShared) o.geometry.dispose();
    if(o.isInstancedMesh && o.dispose) o.dispose();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach(m => {
      if(m.userData.owgShared) return;                       // لا تمسّ الأصول المشتركة
      if(m.map && !m.map.userData.owgShared) m.map.dispose();
      if(m.emissiveMap && !m.emissiveMap.userData.owgShared) m.emissiveMap.dispose();
      m.dispose();
    });
  });
  state.scene = null;
}
```

> ملاحظة: خامات مثل `makeCar._checkerMat` و`makeCar._blobMat` مخزنة ساكنة على الدالة ويُعاد استعمالها بين العوالم؛ علّمها `userData.owgShared = true` أيضًا وإلا فُقدت فائدتها عند أول تبديل.

---

### P1 — 2.4 تحديث الكائنات البعيدة بتردد أقل (traffic / peds / creatures)

**المبدأ:** لا تُجمَّد الحركة — بل تُجمَّع `dt` وتُستهلك كلما نُفّذ التحديث، فتبقى السرعة والمسافة صحيحة. التصادم (`collideCircle`) للقريب فقط، والبعيد جدًا لا يحتاج هدفًا جديدًا أصلًا.

أضف عدّاد إطارات في `animate`:

```js
let frameNo = 0;                                   // أعلى الوحدة
function tickEvery(n){ return (frameNo % n) === 0; }
function dist2ToFocus(p){
  const f = focusPos();
  const dx = p.x - f.x, dz = p.z - f.z;
  return dx * dx + dz * dz;                         // بدون جذر تربيعي
}
// أول سطر داخل animate بعد حساب dt:
frameNo++;
```

`updatePeds` البديل:

```js
const PED_NEAR2 = 60 * 60, PED_FAR2 = 135 * 135;
function updatePeds(dt){
  for(const ped of state.peds){
    const d2 = dist2ToFocus(ped.pos);
    if(d2 > PED_FAR2){ ped._acc = 0; continue; }              // خارج المدى: تجميد كامل
    ped._acc = (ped._acc || 0) + dt;
    if(d2 > PED_NEAR2 && !tickEvery(3)) continue;             // متوسط: كل 3 إطارات
    const step = ped._acc; ped._acc = 0;

    if(ped.wait > 0){ ped.wait -= step; animateHumanoid(ped.rig, ped.phase, 0); continue; }
    if(!ped.target){
      ped.target = freePoint((THEMES[state.themeKey].buildingMode === 'city' || THEMES[state.themeKey].buildingMode === 'night') ? 6.4 : 1.5, 148);
    }
    const dx = ped.target.x - ped.pos.x, dz = ped.target.z - ped.pos.z;
    const d = Math.hypot(dx, dz);
    if(d < 1.4){ ped.target = null; ped.wait = rand(0.3, 2.4); continue; }
    const targetYaw = Math.atan2(dx, dz);
    ped.yaw = angLerp(ped.yaw, targetYaw, 1 - Math.exp(-6 * step));
    ped.pos.x += Math.sin(ped.yaw) * ped.speed * step;
    ped.pos.z += Math.cos(ped.yaw) * ped.speed * step;
    if(d2 < PED_NEAR2) collideCircle(ped.pos, 0.45);          // التصادم للقريب فقط
    clampToWorld(ped.pos);
    ped.pos.y = groundY(ped.pos.x, ped.pos.z);
    ped.rig.group.rotation.y = ped.yaw;
    ped.phase += step * ped.speed * 3.4;
    animateHumanoid(ped.rig, ped.phase, 0.55);
  }
}
```

`updateCreatures` بنفس النمط (غيّر أول سطرين فقط داخل الحلقة):

```js
const CRE_NEAR2 = 55 * 55, CRE_FAR2 = 130 * 130;
function updateCreatures(dt){
  for(const c of state.creatures){
    const d2 = dist2ToFocus(c.pos);
    if(d2 > CRE_FAR2){ c._acc = 0; continue; }
    c._acc = (c._acc || 0) + dt;
    if(d2 > CRE_NEAR2 && !tickEvery(3)) continue;
    const step = c._acc; c._acc = 0;
    const rig = c.rig;
    if(rig.tail) rig.tail.rotation.y = Math.sin(state.elapsed * 6 + c.phase) * 0.5;
    if(c.wait > 0){ c.wait -= step; continue; }
    /* ...باقي الجسم كما هو مع استبدال dt بـ step... */
    // بدل: collideCircle(c.pos, 0.55);  ←  ضع:
    if(d2 < CRE_NEAR2) collideCircle(c.pos, 0.55);
  }
}
```

`animate` يصبح:
```js
for(const car of state.traffic) updateTraffic(car, dt);   // دالة جديدة أدناه
updateParkedCoast(dt);
updatePeds(dt);
updateCreatures(dt);
updateFlyers(dt);                                          // §2.5
```

والمرور:
```js
function updateTraffic(dt){
  for(const car of state.traffic){
    const d2 = dist2ToFocus(car.group.position);
    car._acc = (car._acc || 0) + dt;
    if(d2 > 120 * 120 && !tickEvery(3)) continue;
    if(d2 > 70 * 70 && !tickEvery(2)) continue;
    const step = car._acc; car._acc = 0;
    updateTrafficCar(car, step);
  }
}
```

وفي `updateTrafficCar` احرس حلقة السيارات الأخرى (الفحص الحالي O(n²)):

```js
for(const other of state.cars){
  if(other === car) continue;
  const ox = other.group.position.x - p.x, oz = other.group.position.z - p.z;
  if(ox * ox + oz * oz > 14 * 14) continue;      // لا يمكن أن يكون أمامنا خلال 6.5م
  checkEnt(other.group.position.x, other.group.position.z);
}
```

**الأثر:** تحديثات الكيانات البعيدة تنخفض ~66%، فحوص التصادم تنخفض ~40–60%، وأول ما تلاحظه هو توفير CPU ثابت أثناء القيادة السريعة.

---

### P1 — 2.5 إخفاء الطيور البعيدة

الطيور صغيرة (0.3–0.5م) وعلى ارتفاع 7–30م؛ أبعد من 110م هي أقل من بكسل أصلي وغالبًا خلف الضباب. لا معنى لتحديث مدارها وخفقانها.

```js
const FLY_HIDE2 = 110 * 110, FLY_LOW2 = 70 * 70;
function updateFlyers(dt){
  for(const f of state.flyers){
    const d2 = dist2ToFocus(f.rig.group.position);
    // أول إطار يجب أن يعمل لأن الموضع لم يُحسب بعد (يبدأ من 0,0,0)
    if(f._acc !== undefined && d2 > FLY_HIDE2){ f.rig.group.visible = false; continue; }
    f.rig.group.visible = true;
    f._acc = (f._acc || 0) + dt;
    if(d2 > FLY_LOW2 && !tickEvery(2)) continue;
    const step = f._acc; f._acc = 0;

    f.ang += step * f.angSpeed;
    const pos = f.rig.group.position;
    pos.set(
      f.center.x + Math.cos(f.ang) * f.radius,
      groundY(f.center.x, f.center.z) + f.height + Math.sin(state.elapsed * 1.4 + f.phase) * 1.3,
      f.center.z + Math.sin(f.ang) * f.radius
    );
    const dirSign = f.angSpeed > 0 ? 1 : -1;
    const fx = -Math.sin(f.ang) * dirSign, fz = Math.cos(f.ang) * dirSign;
    f.rig.group.rotation.y = Math.atan2(fx, fz);
    const flap = Math.sin(state.elapsed * 9 + f.phase) * 0.72;
    if(f.rig.wingL) f.rig.wingL.rotation.z = flap;
    if(f.rig.wingR) f.rig.wingR.rotation.z = -flap;
  }
}
```

**الأثر:** ≈27 مكالمة مرئية و≈54 مكالمة ظل تُوفَّر في المدينة، وحساب الخفقان يختفي للبعيد. لا تلمس «عالٍ» — الطيور القريبة تبقى كاملة.

---

### P1 — 2.6 LOD للسيارات

مع الدمج (§2.1) صار لكل سيارة طبقة «تفاصيل» (كروم/لوحات/أذرع الجنوط). أخفِها للبعيد فقط، وخزّن القرار حتى لا تلمس المصفوفات كل إطار:

```js
let _lodTimer = 0;
function updateCarLOD(dt){
  _lodTimer += dt;
  if(_lodTimer < 0.25) return;                 // قرار مرتين/ثانية كافٍ
  _lodTimer = 0;
  const f = focusPos();
  for(const car of state.cars){
    if(car === state.currentCar) continue;
    const dx = car.group.position.x - f.x, dz = car.group.position.z - f.z;
    const d2 = dx * dx + dz * dz;
    const tier = d2 < 55 * 55 ? 2 : d2 < 110 * 110 ? 1 : 0;   // قريب/متوسط/بعيد
    if(car._lod === tier) continue;
    car._lod = tier;
    for(const m of car._detail) m.visible = tier === 2;      // التفاصيل للقريب فقط
    // المستوى البعيد: أوقف الدوران المرئي للعجلات كاملة (تبقى الإطارات)
    if(car._wheelSpokes) for(const m of car._wheelSpokes) m.visible = tier > 0;
  }
}
```

| المسافة | ما يُرسم تقريبًا | تكلفة السيارة |
|---|---|---|
| < 55م | كامل | ≈ 20–25 |
| 55–110م | بلا كروم/لوحات/أذرع جنوط | ≈ 15–18 |
| > 110م | هيكل + زجاج + أضواء + إطارات | ≈ 10–12 |

**مكسب إضافي رخيص:** في المستوى 0 عطّل `castShadow` للعجلات فقط (لا يُرى ظلها على تلك المسافة). لا تلمس ظل الهيكل.

> للخطوة التالية (اختيارية): «بروكسي بعيد» = Mesh مدموج واحد للهيكل + 4 إطارات، تُبنى مرة لكل نوع وتُبدّل عند 110م. العائد ~120 مكالمة إضافية لكن التعقيد أعلى.

---

### P1 — 2.7 Throttling الظل والسماء

#### الظل: تحديث كل N إطارات في المتوسط/الخفيف فقط (العالي يبقى كل إطار)

```js
// بعد إنشاء renderer:
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const SHADOW_EVERY = { high: 1, med: 2, low: 3 };
let _shadowFrame = 0;
// داخل animate قبل renderer.render:
_shadowFrame++;
const qMode = state.appliedQuality || 'high';
if(_shadowFrame % (SHADOW_EVERY[qMode] || 1) === 0) renderer.shadowMap.needsUpdate = true;
```

`state.appliedQuality` يُضبط في معالج `qualitySel`. في «عالي» يظل التحديث كل إطار ⇒ **صفر تغيير بصري**. في المتوسط/الخفيف تتحرك ظلال الشمس خطوة كل 2–3 إطارات، وإزاحة الـ frustum مع اللاعب عند سرعة 10م/ث أقل من 0.5م بين التحديثات.

#### السماء: كمّم كتابة الخامات بدل 60 مرة/ثانية

```js
let _lastEmisQ = -99;
// داخل updateSky بدل حلقة buildingMats المباشرة:
const emisVal = emisBase + night * 1.5;
const emisQ = Math.round(emisVal * 20) / 20;        // خطوة 0.05
if(emisQ !== _lastEmisQ){
  _lastEmisQ = emisQ;
  for(const m of state.buildingMats) m.emissiveIntensity = emisQ;
  if(state.lampGlowMat) state.lampGlowMat.opacity = night * 0.5;
  if(state.lampHeadMat) state.lampHeadMat.emissiveIntensity = 0.15 + night * 2.4;
  if(state.cloudsMat) state.cloudsMat.opacity = 0.82 - night * 0.55;
}
```
بعد §2.2 صارت الحلقة 18 عنصرًا بدل ≈150، والكمّ يجعل الكتابة تحدث كل عدة إطارات فقط.

---

### P1 — 2.8 Instancing/دمج الغيوم والجواهر والطرق

#### الطرق: 14 مكالمة ⇒ 2
```js
const vs = [], hs = [];
for(const g of GRID){
  const gv = geoV.clone(); gv.translate(g, 0.045, 0); vs.push(gv);
  const gh = geoH.clone(); gh.translate(0, 0.05, g);  hs.push(gh);
}
const mv = new THREE.Mesh(mergeGeometries(vs, false), matV); mv.receiveShadow = true; scene.add(mv);
const mh = new THREE.Mesh(mergeGeometries(hs, false), matH); mh.receiveShadow = true; scene.add(mh);
vs.forEach(g => g.dispose()); hs.forEach(g => g.dispose());
```

#### الغيوم: 44 مكالمة ⇒ 11 (أو 1 في InstancedMesh)
الغيوم الحالية 11 مجموعة × 3–5 كرات تشترك في نفس الهندسة والخامة. ادمج كرات كل سحابة:

```js
for(let i = 0; i < 11; i++){
  const nb = randi(3, 5), geos = [];
  for(let k = 0; k < nb; k++){
    const gg = cgeo.clone();
    gg.scale(rand(3.2, 6), rand(1.1, 1.7), rand(2, 3.1));
    gg.translate(k * rand(2.4, 4) - nb * 1.6, rand(-0.5, 0.7), rand(-1.4, 1.4));
    geos.push(gg);
  }
  const cl = new THREE.Mesh(mergeGeometries(geos, false), cmat);
  geos.forEach(g => g.dispose());
  cl.position.set(rand(-260, 260), rand(64, 112), rand(-260, 260));
  scene.add(cl); state.clouds.push(cl);
}
```
حلقة الانجراف الحالية تعمل على `cl.position.x` كما هي.

#### الجواهر (اختياري P2): 25 ⇒ 1 بـ InstancedMesh
```js
const gemInst = new THREE.InstancedMesh(gemGeo, gemMat, gemTotal);
gemInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
gemInst.castShadow = false;
scene.add(gemInst);
// عند الإنشاء: state.gems.push({ index:i, x, z, baseY:groundY(x,z)+1.35, collected:false, phase:rand(0,6.28) });
// وفي updateGems:
const dummy = new THREE.Object3D();
for(const g of state.gems){
  if(g.collected) dummy.scale.setScalar(0.0001);
  else{
    dummy.position.set(g.x, g.baseY + Math.sin(state.elapsed * 2.4 + g.phase) * 0.22, g.z);
    dummy.rotation.set(0, state.elapsed * 2.2 + g.phase, 0);
    dummy.scale.setScalar(1);
  }
  dummy.updateMatrix();
  gemInst.setMatrixAt(g.index, dummy.matrix);
}
gemInst.instanceMatrix.needsUpdate = true;
```
يتطلب تعديل `collectGem` (بدل `g.mesh.visible = false`) و`resetGems` و`burst` ليأخذ موضعًا من `g.x/g.baseY/g.z`. أعلَمه P2 لأنه يمس منطق اللعب لا الرسم فقط.

---

### P2 — 2.9 ميزانية بكسلات + عدّاد أداء (بدون لمس «عالٍ»)

#### سقف بكسلات يحترم الجودة المختارة
```js
const PIXEL_BUDGET = { high: 4_200_000, med: 2_600_000, low: 1_600_000 };
let _prCap = 1;                                   // يتغير فقط من الـ watchdog
function applyPixelBudget(){
  const mode = $('#qualitySel').value || 'high';
  const want = mode === 'high' ? Math.min(devicePixelRatio, 2)
             : mode === 'med'  ? Math.min(devicePixelRatio, 1.5) : 1;
  const fit = Math.sqrt(PIXEL_BUDGET[mode] / Math.max(1, innerWidth * innerHeight));
  renderer.setPixelRatio(Math.max(0.75, Math.min(want, fit) * _prCap));
}
```
يُستبدل به `renderer.setPixelRatio(pr)` في معالج الجودة، ويُستدعى في `resize` وعند التهيئة.

#### Watchdog للدقة فقط (لا يغيّر «عالٍ» ولا الظل ولا الكثافة)
```js
let _ftEma = 16.7, _ftT = 0;
function perfWatchdog(dt){
  _ftEma = _ftEma * 0.95 + dt * 1000 * 0.05;
  _ftT += dt;
  if(_ftT < 2.5) return;
  _ftT = 0;
  if(_ftEma > 21 && _prCap > 0.7){ _prCap = Math.max(0.7, _prCap - 0.1); applyPixelBudget(); }
  else if(_ftEma < 12.5 && _prCap < 1){ _prCap = Math.min(1, _prCap + 0.05); applyPixelBudget(); }
}
```
هذا **dynamic resolution** شائع في الألعاب: يقلل عدد البكسلات فقط عند الحاجة ويعيدها تلقائيًا. نوع الظل، حجم الخريطة، أعداد الكائنات، وتفاصيل السيارات تبقى على اختيار «عالٍ».

#### عدّاد تشخيص جاهز (`?debug`)
```js
if(new URLSearchParams(location.search).has('debug')){
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;top:8px;left:8px;z-index:99;background:#000c;color:#0f0;font:12px monospace;padding:8px;border-radius:8px;white-space:pre;direction:ltr';
  document.body.appendChild(el);
  window._owgFps = 60;
  setInterval(() => {
    const r = renderer.info.render;
    el.textContent = `calls ${r.calls} | tris ${r.triangles} | fps ${(window._owgFps || 0).toFixed(0)}`;
  }, 300);
}
// داخل animate بعد dt (لا تستدعِ clock.getDelta خارجها أبدًا):
window._owgFps = (window._owgFps || 60) * 0.9 + (1 / Math.max(dt, 1e-3)) * 0.1;
```
`renderer.info.render` يعرض آخر إطار كاملًا (بما فيه تمريرة الظل)، وهو الحكم النهائي بدل التقديرات.

---

### P2 — 2.10 الخريطة المصغرة وHUD

#### طبقة ثابتة للخريطة (تزيل دفعة 0.4–1.2ms كل 80ms)
الخلفية والطرق والمباني ثابتة طوال الجولة. ارسمها مرة على كانفس خارجي ثم `drawImage`:

```js
let mmStatic = null;
function renderMinimapStatic(){
  mmStatic = document.createElement('canvas'); mmStatic.width = mmStatic.height = 336;
  const c = mmStatic.getContext('2d'), S = 336, half = 178, sc = S / (half * 2);
  const th = THEMES[state.themeKey];
  const X = x => (x + half) * sc, Z = z => (z + half) * sc;
  c.fillStyle = th.water ? '#0e7d94' : (th.dunes ? '#c99e66' : (state.themeKey === 'night' ? '#141a29' : '#5d8a4f'));
  c.fillRect(0, 0, S, S);
  c.strokeStyle = state.themeKey === 'night' ? 'rgba(255,255,255,.4)' : 'rgba(40,44,52,.75)';
  c.lineWidth = 13 * sc * 2;
  for(const g of GRID){
    c.beginPath(); c.moveTo(X(g), 0); c.lineTo(X(g), S); c.stroke();
    c.beginPath(); c.moveTo(0, Z(g)); c.lineTo(S, Z(g)); c.stroke();
  }
  c.fillStyle = state.themeKey === 'night' ? 'rgba(140,170,255,.5)' : 'rgba(30,34,44,.55)';
  for(const b of state.colliders) c.fillRect(X(b.minX), Z(b.minZ), (b.maxX - b.minX) * sc, (b.maxZ - b.minZ) * sc);
  c.fillStyle = 'rgba(255,255,255,.9)'; c.font = 'bold 15px Cairo, sans-serif'; c.textAlign = 'center';
  c.fillText('N', S / 2, 20);
}
```
في بداية `drawMinimap`:
```js
if(!mmStatic) renderMinimapStatic();
mmCtx.drawImage(mmStatic, 0, 0);
```
وتُصفَّر `mmStatic = null` في نهاية `buildWorld`.

#### HUD
- خزّن مراجع DOM مرة واحدة بدل `$()` كل 80ms.
- لا تكتب `textContent` إلا عند تغيّر القيمة (الساعة، المسافة المقربة، السرعة المقربة).
- `updatePrompt` لا تعِد تعيين `innerHTML` إلا عند تغيّر الحالة.
- `$('#vignetteNitro').classList.toggle` عند تغيّر الحالة فقط.

---

### P2 — 2.11 Spatial Hash للتصادم

`collideCircle` يلفّ على كل المصادمات لكل مارّة/كائن/لاعب. المصادمات ثابتة طوال الجولة:

```js
const COLL_CELL = 40;
const collGrid = new Map(), circGrid = new Map();
function buildCollGrid(){
  collGrid.clear(); circGrid.clear();
  const put = (map, x, z, v) => {
    const k = Math.floor(x / COLL_CELL) + ',' + Math.floor(z / COLL_CELL);
    if(!map.has(k)) map.set(k, []);
    map.get(k).push(v);
  };
  for(const b of state.colliders)
    for(let x = b.minX - 3; x <= b.maxX + 3; x += COLL_CELL)
      for(let z = b.minZ - 3; z <= b.maxZ + 3; z += COLL_CELL) put(collGrid, x, z, b);
  for(const c of state.circles) put(circGrid, c.x, c.z, c);
}
function collideCircle(pos, radius){
  const cx = Math.floor(pos.x / COLL_CELL), cz = Math.floor(pos.z / COLL_CELL);
  for(let ix = cx - 1; ix <= cx + 1; ix++) for(let iz = cz - 1; iz <= cz + 1; iz++){
    const arr = collGrid.get(ix + ',' + iz);
    if(arr) for(const b of arr){ /* نفس كتلة AABB الحالية */ }
    const carr = circGrid.get(ix + ',' + iz);
    if(carr) for(const c of carr){ /* نفس كتلة الدوائر الحالية */ }
  }
}
```
يُبنى في نهاية `buildWorld` بعد اكتمال المصادمات والدوائر. الفحوص تهبط من ~500 إلى ~10–20 لكل استدعاء.

---

## 3) ميزانية الأداء (أهداف قابلة للقياس)

**ميزانية الإطار عند 60 FPS = 16.7ms** موزعة كالتالي:

| البند | الميزانية |
|---|---|
| منطق اللعبة (مرور/مارّة/كائنات/جواهر/بوابات/تصادم) | ≤ 1.5ms |
| تحديث المصفوفات وبناء قوائم الرسم والفرز | ≤ 2.0ms |
| تسليم مكالمات الرسم الرئيسي | ≤ 4.5ms |
| تمريرة الظل | ≤ 3.0ms |
| رسم GPU (هندسة + تعبئة + MSAA) | ≤ 5.0ms |
| واجهة/DOM/الخريطة | ≤ 0.7ms |

**سقوف المشهد (لكل تمريرة رئيسية):**

| المقياس | عالي | متوسط | خفيف |
|---|---|---|---|
| مكالمات مرئية/إطار | ≤ 900 | ≤ 650 | ≤ 450 |
| إجمالي Mesh في المشهد | ≤ 1,300 | ≤ 1,000 | ≤ 750 |
| مكالمات الظل | ≤ 350 | ≤ 200 | ≤ 120 |
| خامات فريدة | ≤ 80 | ≤ 55 | ≤ 40 |
| نُسخ نسيج على GPU | ≤ 80 | ≤ 50 | ≤ 35 |
| مثلثات مرئية | ≤ 250k | ≤ 180k | ≤ 120k |
| كيانات تُحدَّث/إطار (بعد التجميع) | ≤ 220 | ≤ 160 | ≤ 110 |

> «عالٍ» يعني كل الميزات البصرية (ظل PCFSoft كامل، كل التفاصيل، كل الكائنات) — الهدف هو الالتزام بالميزانية **دون إطفاء شيء**، عبر تقليل الهدر (مشاركة/دمج/إسقاط/ترددات) لا عبر خفض الجودة.

---

## 4) FPS المتوقعة بعد التحسين (تقديرية)

النموذج بعد P0+P1 (مدينة الشمس): مرئي ≈ 650–800، ظل ≈ 250–320، أي ≈ 900–1,100 تسليم مكالمة/إطار بدل 2,150–2,600.

| الجهاز | الآن (مدينة، عالي) | بعد P0+P1 | نطاق العوالم الثقيلة الأخرى (نيون/ثلج/غابة) بعد |
|---|---|---|---|
| GPU منفصل حديث (RTX 3060/4060، M1 Pro+) | 50–60 | **60 (مع VSync)** | 55–60 |
| لابتوب GPU مدمج (Iris Xe / Vega 8) | 28–42 | **48–60** | 40–60 |
| موبايل متوسط (Adreno 730 / A14) — «متوسط» | 18–28 | **30–45** | 26–42 |
| موبايل اقتصادي (Adreno 610 / أقدم) — «خفيف» | 9–16 | **20–30** | 18–28 |

> الثقة ±20%. الأرقام تفترض أن P0+P1 مطبقان كاملين وأن «عالٍ» بقي كما هو. الموبايل قد يهبط مع الحرارة (thermal throttling) بعد 10–15 دقيقة بغض النظر عن الكود.

### ما تغيّر منذ تدقيق 09؟

| البند | تدقيق 09 (قبل الدمج) | اليوم |
|---|---|---|
| المباني | ≈1,390 مكالمة + ≈436 نسيجًا | ≈150–220 مكالمة + ≈300 نسيج (تحسّن مع بقايا) |
| السيارات | ≈500 Mesh | **≈2,640 Mesh** |
| الكائنات والطيور | غير موجودة | ≈180–300 Mesh |
| الإجمالي المبني (مدينة) | ≈2,170 | **≈3,300** |

الخلاصة: **الترتيب انقلب** — السيارات الآن تستحق الدمج قبل أي شيء آخر، ثم المباني (لأن ذاكرتها لا مكالماتها فقط).

---

## 5) ترتيب التنفيذ والقياس

| المرحلة | العمل | الأثر | الجهد |
|---|---|---|---|
| **P0-1** | §2.1 دمج السيارات + مشاركة أصولها | ≈ -2,000 Mesh | متوسط |
| **P0-2** | §2.2 توحيد خامات المباني ودمج الأسطح | ≈ -130 مكالمة و-300 نسيج | منخفض |
| **P1-1** | §2.3 مشاركة أصول الكائنات + حماية dispose | ذاكرة وبناء | منخفض |
| **P1-2** | §2.4 ترددات البعيد | CPU ثابت | منخفض |
| **P1-3** | §2.5 إخفاء الطيور | ≈ -27 مرئي و-54 ظل | منخفض |
| **P1-4** | §2.6 LOD السيارات | ≈ -100 مكالمة | متوسط |
| **P1-5** | §2.7 ظل/سماء throttled | GPU | منخفض |
| **P1-6** | §2.8 دمج الطرق والغيوم | ≈ -45 مكالمة | منخفض |
| **P2** | §2.9–2.11 ميزانية/خريطة/تصادم | ثبات وقياس | منخفض–متوسط |

**بعد كل مرحلة:** افتح `index.html?debug` (بعد §2.9) وسجّل `calls/tris/fps` في أربع لحظات: القائمة، وقوف في المنتصف، قيادة سريعة، وأثناء تبديل العالم. لا تعتمد أي رقم FPS من هذا المستند قبل مطابقته بالعدّاد.

---

## 6) مخاطر الدمج وقائمة تحقق

- [ ] **الأصول المشتركة**: أي هندسة/خامة تُشارك بين العوالم يجب ألا يتخلص منها `disposeScene`؛ علّمها `userData.owgShared` وحدّث الدالة (§2.3). تحقق بالتنقل: مدينة → نيون → مدينة.
- [ ] **السيارات**: بعد الدمج يجب أن تعمل `spinWheels` (تدور العجلات)، توجيه `frontPivots`، وميض أضواء الشرطة (`state.policeLights`)، وتظهر ظلال الهيكل والإطارات.
- [ ] **المباني**: لا نوافذ ممدودة عموديًا؛ السقف بلا نوافذ؛ لا اختلاف في الواجهات الست بعد إلغاء الاستنساخ.
- [ ] **الطيور/الكائنات**: بعد إخفاء البعيد عد إلى القريب — يجب ألا تعلق الكائنات مجمدة أو مختفية (حارس أول إطار في §2.5).
- [ ] **مشاركة `dt`**: أي كيان يُحدَّث بتردد أقل يجب أن يستعمل `dt` المجمّع، وإلا تباطأت سرعته.
- [ ] **جمع الجواهر أثناء القيادة**: فحص مسافة الجمع يبقى كل إطار حتى لو تجمّد التحويم (سرعة السيارة 40م/ث × 3 إطارات = 2م > نصف قطر الجمع).
- [ ] **القياس**: `calls` قبل/بعد لكل مرحلة، ولا يُقبل تحسين يرفع `tris` أو يخفض `fps`.
