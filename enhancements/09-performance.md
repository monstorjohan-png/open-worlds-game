# 09 — تدقيق الأداء والوصول إلى 60 FPS سلس | عالم الألعاب المفتوح

> **النطاق:** تحليل ثابت (Static Analysis) لـ `index.html` كاملًا — حلقة `animate()` (أسطر 2059–2096)، بناء العالم `buildWorld()` (800–1220)، الخامات والهندسيات، الظلال، تحديثات المرور/المارة/الجواهر/الخريطة/الـ HUD، وإدارة الجودة `qualitySel` (2039–2050). لم يُعدَّل `index.html`؛ كل المقتطفات مقترحات دمج مستقبلية بأماكن معلومة.
> **الخلاصة في سطر:** المشهد خفيف بالمثلثات لكنه ثقيل بـ **draw calls + تمريرة الظلال + معدل تعبئة البكسلات (Fill Rate)** — خصوصًا في «مدينة الشمس» و«مدينة النيون». إصلاح المباني وحده (مشاركة خامات ثم دمج هندسي) + جودة تلقائية ذكية يحققان الهدف دون خفض جودة الجرافيك بصريًا.
> **تنبيه منهجي:** كل الأرقام تقديرية مستخرجة من الكود (عدّ العناصر المتوقعة لأن البناء عشوائي غير مُبذَّر — الأعداد تختلف قليلًا كل تشغيل). أرقام الـ FPS النهائية لا تُعتمد إلا بقياس على أجهزة فعلية (خطة القياس في §10).

| # | الإصلاح | الأثر المتوقع | الجهد | المخاطرة |
|---|---------|---------------|-------|----------|
| 1 | مبانٍ: 6 خامات مشتركة بلا استنساخ خامات + خَبز الـ UV في الهندسة | عالٍ (ذاكرة + إطار) | منخفض–متوسط | منخفضة |
| 2 | مبانٍ: دمج كل مباني كل لوحة في Mesh واحد (1308 → 7 draw calls) | **الأعلى** | متوسط | متوسطة (اختبار بصري) |
| 3 | جودة تلقائية: كشف الجهاز + ميزانية بكسلات + Watchdog يكيّف DPR/الظلال | عالٍ على الأجهزة المتوسطة/الموبايل | متوسط | منخفضة |
| 4 | ظلال: تضييق frustum حسب الجودة + إيقاف cast عن الجواهر + throttle في القوائم/المتوسط | عالٍ | منخفض | منخفضة |
| 5 | سيارات: هندسيات/خامات مشتركة على مستوى الوحدة + دمج الأضواء المزدوجة | متوسط | منخفض | منخفضة |
| 6 | بشر: هندسيات/خامات مخزّنة (لا تغيير على الـ 12 mesh لكل شخص) | متوسط (ذاكرة وبناء) | منخفض | منخفضة |
| 7 | خريطة مصغّرة بطبقة ثابتة مخزّنة + HUD بلا استعلامات DOM متكررة + حراسة innerHTML | متوسط (يزيل اهتزازًا دوريًا) | منخفض | منخفضة |
| 8 | مسرّعات CPU: Spatial Hash للتصادم + نقاط حرة جاهزة للمارة + تجنّب `hypot` | منخفض–متوسط (نقاط اهتزاز) | متوسط | منخفضة |
| 9 | إخفاء/تجميد بعيد للمارة والمرور (اختياري، بعد القياس) | منخفض في هذا العالم الصغير | منخفض | متوسطة (ظهور مفاجئ) |

---

## 1) الجرد الحالي بالأرقام

### 1.1 ما هو جيد أصلًا (لا تلمسه)

- **لا Post-Processing:** لا يوجد `EffectComposer` إطلاقًا؛ `ACESFilmicToneMapping` مدمج في الـ renderer (528) وتكلفته شبه معدومة.
- **Instancing مُستعمل حيث يلزم:** خطوط الطريق (894)، أعمدة/رؤوس/وهج المصابيح (972–976)، جذوع وأوراق الأشجار ×3 (1009–1020)، النخيل (1033–1044)، الصبّار (1058–1080)، الصخور (1093). هذه أمثلة صحيحة يُقاس عليها.
- **مشاركة جزئية نمطية:** هندسة الطرق `geoV/geoH` وخاماتها مشتركة بين 14 طريقًا (880–885)، هندسة وخامة الجواهر مشتركة (1195–1196)، خمس خامات سيارات مشتركة على مستوى الوحدة (702–706: أضواء/زجاج/إطارات/صرة).
- **إضاءة وحيدة الاتجاه:** ظلال من مصدر واحد فقط (819)؛ وهج المصابيح وهمي Additive (975) لا مصابيح حقيقية — قرار صائب.
- **تثبيت `dt`:** `Math.min(clock.getDelta(),0.05)` (2061) يمنع حلقة الموت الحلزونية.
- **تخطي HUD/الخريطة موجود:** `hudTimer>0.08` أي 12.5Hz (2081–2082) — مع تصحيحه في §7 لا نقترح إلغاءه.

### 1.2 أعداد العناصر المتوقعة لكل عالم

المباني: `bounds` = 16 قيمة ⇒ 64 خلية (924–927). مدينة/نيون: 4 قطع × احتمال 0.85 ⇒ **≈218 مبنى**؛ جزيرة ≈16 (بعد استبعاد `centerDist>138` واحتمال 0.34)؛ صحراء ≈40. السيارات: `parked` + `traffic` من كل ثيم (452/465/478/491). المارة: `peds`. كل سيارة 17–22 Mesh (سيدان 17: جسم+مقدمة+كابينة+سقف+شبك+4 أضواء+8 عجلات/صرة؛ شرطة 22؛ رياضية 20؛ بيك-أب 19)، وكل إنسان **12 Mesh** (ساقان+حذاءان+جذع+ذراعان+يدان+رأس+قبعة+حافة، 673–691).

| العالم | مبانٍ (متوقع) | سيارات × ~17–22 | مارة+لاعب ×12 | جواهر | غيوم | Instanced (مكالمات) |
|---|---|---|---|---|---|---|
| مدينة الشمس | ≈218 | 29 ≈ 500 Mesh | 15 = 180 | 25 | 11 مجموعة ≈44 كرة | أشجار 2، مصابيح 3، خطوط 1 |
| مدينة النيون | ≈218 | 27 ≈ 480 | 13 = 156 | 25 | ≈44 | أشجار 2، مصابيح 3، خطوط 1 |
| جزيرة النخيل | ≈16 | 19 ≈ 340 | 11 = 132 | 25 | ≈44 | أشجار 2، نخيل 2، مصابيح 3، صخور 1 |
| واحة الصحراء | ≈40 | 20 ≈ 360 | 9 = 108 | 25 | ≈44 | أشجار/نخيل 2+2، صبّار 3، مصابيح 3، صخور 1 |

### 1.3 عنق الزجاجة الأول: Draw Calls في مواجهة المثلثات

**المثلثات ليست المشكلة:** إجمالي المدينة تقديريًا ~110–140 ألف مثلث فقط (مبنى = 12 مثلثًا ×218 ≈ 2.6k؛ عجلات السيارات أكبر مساهم ~14k؛ رؤوس البشر ~24k؛ أوراق الأشجار المُثنّاة 345 نسخة × 80 مثلثًا ≈ 27k؛ أرضية 4.6k). أي GPU متوسط يضحك على هذا العبء.

**المشكلة في عدد المكالمات:** كل مبنى `Mesh` واحد من نوع `BoxGeometry` بخامة مصفوفة من 6 مجموعات (914) — وThree.js يرسم **كل مجموعة كمكالمة مستقلة** ⇒ 218 × 6 = **1308 مكالمات للمباني وحدها** (+ علب أسطح ~80–90). الحد الأعلى التقديري لتمريرة العرض الرئيسية في المدينة:

| البند | مكالمات (حد أعلى، الكل داخل الإطار) |
|---|---|
| مبانٍ (6 مجموعات) + علب أسطح | ≈1390 |
| سيارات (29 × ~18) | ≈500 |
| بشر (15 × 12) | 180 |
| غيوم + جواهر + طرق/أرض/نجوم/شمس/قمر/منارة | ≈90 |
| Instanced (أشجار/مصابيح/خطوط) | ≈6 |
| **الإجمالي** | **≈2170 مكالمة/إطار** |

الـ Frustum Culling يُسقط الخارج عن الشاشة (مباني فردية تُقصّ فرادى)، فالمرئي فعليًا في اللعب الأرضي ~35–55% من ذلك، وفي كاميرا القائمة المدارية (78m حول المركز، 1696) حتى 60–80%. ثم تأتي **تمريرة الظلال** فتكرر رسم كل `castShadow` من كاميرا الشمس: مبانٍ ≈1308 مجموعة + سيارات ~230 + بشر ~120 + instanced — أي **المجموع الكلي المتداول ~1500–2500 مكالمة/إطار حسب الزاوية**. كل مكالمة = فرز في قائمة العرض + تغيير حالة WebGL (خامة/نسيج/برنامج) من الـ CPU؛ على معالج متوسط هذا هو السقف الذي يحد الـ FPS قبل أن يتعب الـ GPU أصلًا. ويزداد الأمر سوءًا أن القائمة نفسها (خلفية Landing) تُرسَم كاملة حيّة بحركة مرور منذ لحظة فتح الصفحة وقبل أن يضغط الزائر «العب».

### 1.4 عنق الزجاجة الثاني: نسخ الخامات لكل مبنى (ذاكرة + رفع GPU)

`addBuilding()` (906–911) يستنسخ نسيجي الواجهة (`entry.map.clone()`, `entry.emis.clone()`) وينشئ `MeshStandardMaterial` جديدًا **لكل مبنى** لتخصيص `repeat`. النتيجة في المدينة: ~218 خامة + **~436 نسيجًا منفصلًا على الـ GPU** (256×256×4B ≈ 256KiB × 436 ≈ 112MiB + mipmaps ≈ 140–150MiB) رغم أن الصور الأصلية 12 نسيجًا فقط (6 لوحات × map/emissive، 617–647). هذا يرفع ذاكرة الـ GPU، ويُبطئ أول إطار، ويجعل كل مكالمة مبنى ملزمة بربط نسيج مختلف (كسر في تجميع الحالات). أسوأ أن حلقة `updateSky()` تمرّ على `state.buildingMats` كل إطار لتحديث `emissiveIntensity` (1399) — 218 تعيينًا في الثانية ×60؛ رخيص حسابيًا لكنه علامة على التضخم.

### 1.5 عنق الزجاجة الثالث: الظلال (2048² + PCFSoft + ±95م) كل إطار

- `sun.shadow.mapSize = 2048×2048` مكتوب صلبًا في `buildWorld` (821) لكل الأجهزة، و`PCFSoftShadowMap` (527) أغلى أنواع الترشيح. خريطة 2048² = 4.2M بكسل تُرسم كاملة كل إطار حتى في القائمة حيث الشمس تتحرك ببطء شديد (يوم كامل في 380 ثانية، 1360).
- كاميرا الظل ±95م (822) تغطي 190×190م؛ الشمس تتبع اللاعب/السيارة (1379–1380) فالتغطية حوله كافية بـ ±60–70م، والباقي يدفع تكلفة رسم/ترشيح بلا فائدة بصرية (المباني البعيدة خلف الضباب غالبًا).
- مدير الجودة اليدوي (2039–2050) يغيّر الحجم إلى 1024/512 وDPR إلى 1.5/1 — موجود وجيد — لكن **الافتراضي دائمًا «عالٍ»** (521–527، والـ `<option>` الأول) حتى على الموبايل الضعيف؛ و`isTouch` (516) لا يُستعمل لاختيار الافتراضي إطلاقًا.

### 1.6 عنق الزجاجة الرابع: Fill Rate عند DPR 2

`setPixelRatio(Math.min(devicePixelRatio,2))` (524) مع `antialias:true` (522): على شاشة 1920×1080 CSS فعليًا تُرسم 3840×2160 = **8.3M بكسل/إطار** (×60 = ~500M بكسل/ثانية) فوق تمريرة ظلال وبكسلات MSAA. على GPU مدمج (Intel UHD/Apple قديم/أندرويد متوسط) هذا وحده يسقف الأداء عند 25–40 FPS مهما قلّت المثلثات. الرافعة الصائبة هنا هي **ميزانية بكسلات ذكية** لا إلغاء الـ AA (لا يمكن إطفاؤه دون إعادة إنشاء الـ renderer — §9).

### 1.7 كلفة المعالج لكل إطار (الحلقة 2066–2095)

منطق اللعبة نفسه خفيف (~0.3–0.8ms): مرور 16 سيارة × فحص كل السيارات أمامها (1274) = 464 `Math.hypot`، تصادمات `collideCircle` (1290) تلفّ على كل المُصادمات (~218 مبنى + دوائر أشجار/صخور ~130) لكل من اللاعب/السيارة/المارة الـ14 ≈ 5600 فحصًا بإحداثيات مربعة AABB — رخيص، لكنه قابل للخفض جذريًا (§8). الطرف الثقيل الحقيقي في الـ CPU هو **اجتياز المشهد وفرز ~2000 عنصر مرتين (رئيسي + ظلال)** من Three.js نفسها، وهو ما يحلّه §2/§3 لا micro-opt.

نقاط اهتزاز متفرقة تستحق الذكر:

- **الخريطة المصغّرة كل 80ms** (2082): إعادة رسم كاملة — خلفية + 14 خط طريق + ~218 مستطيل مبنى + أقواس (1754–1796) — دفعة ~0.4–1.2ms كل 80ms تظهر كتقطيع دوري خفيف. الطبقة الثابتة لا تتغير أبدًا أثناء اللعب! (§7).
- **`updatePrompt()` كل إطار** تعيّن `pr.innerHTML` من جديد متى وُجدت سيارة قريبة (1596) — إنشاء DOM وتخطيط Layout بـ60Hz. ونفس النمط: `$('#...')` استعلامات DOM جديدة في `updateHUD` (1809–1828) و`$('#vignetteNitro')` كل إطار (1737).
- **`camera.updateProjectionMatrix()` كل إطار** (1698 و1736) رغم أن الـ FOV يصل لقيمته تقريبًا ثم «يزحف» أسيًا ولا يتساوى أبدًا.
- **`AudioSys.setEngine` يُستدعى مرتين/إطار** عند القيادة (1542 ثم 2083) — 8 ضبطات لمعاملات صوتية زائدة في الثانية ×60.
- **إعادة توجيه المارة:** `freePoint()` (1672) قد تجرّب 60 محاولة × فحص كل المُصادمات (769–774) عند انتهاء هدف كل مارة؛ إن تزامن مارتان في إطار واحد حدثت قفزة 1–2ms. نقاط جاهزة تحلّها (§8).
- **`burst()`** (1321) يخصص `BufferGeometry` + `PointsMaterial` جديدين لكل دفعة جسيمات ثم يتخلص منهما — متكرر لكن نادر (جمع جوهرة/ارتطام بمهلة 0.5s)، أولوية أخيرة.

### 1.8 ترتيب الأولوية بلا منازع

1. **المباني: مكالمات + خامات** (§2) — يعالج الزجاجات 1.3 و1.4 معًا.
2. **الجودة الافتراضية الذكية + DPR بميزانية بكسلات** (§4) — يعالج 1.5 و1.6 على الأجهزة الضعيفة دون المساس بالعالي على القوي.
3. **ضبط الظلال** (§3) — مكسب سريع رخيص يضاعف أثر البندين.
4. الباقي تحسينات اهتزاز وذاكرة (§5–§8) بترتيب الجهد/الأثر.

---

## 2) الحل 1 — المباني: خامات مشتركة أولًا، ثم دمج هندسي كامل

الهدف: من ~218 خامة و~436 نسيجًا و~1390 مكالمة إلى **6 خامات + 12 نسيجًا + 7 مكالمات** للمباني كلها، بالمظهر نفسه حرفيًا (نفس الواجهات، نفس تكرار النوافذ، نفس الأسطح)، وبقاء `state.colliders` كما هو دون تغيير (التصادم لا يتأثر إطلاقًا).

### 2.1 الخطوة أ: ست خامات مشتركة + خَبز التكرار في UV الهندسة (منخفضة المخاطرة)

الفكرة: كل مبنى يملك هندسة صندوق خاصة أصلًا (`new THREE.BoxGeometry(w,h,d)`)، فبدل استنساخ النسيج لتغيير `repeat` نضرب إحداثيات UV في إحداثيات الهندسة نفسها (`RepeatWrapping` مفعّل أصلًا في `makeCanvas` سطر 591)، ونشارك خامة واحدة لكل لوحة من الست. وجوه الصندوق بالترتيب: `+x,-x,+y,-y,+z,-z`؛ الوجوه الجانبية `px/nx` أبعادها d×h و`pz/nz` أبعادها w×h (القديم كان يستعمل w لكل الوجوه — الخَبز الصحيح لكل وجه أدق بصريًا بلا كلفة).

أضف استيراد الدمج الآن (يُستعمل في الخطوة ب؛ أضفه مرة واحدة أعلى السكربت مع سطر الـ importmap):

```html
<!-- عدّل كتلة importmap (424–426) -->
{"imports":{
  "three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
  "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
}}
```

```js
// بعد سطر 429 (import * as THREE from 'three')
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
```

ثم داخل `buildWorld`، استبدل صدر `addBuilding` (904–914) بما يلي — لاحظ: `poolMats` تُبنى مرة واحدة وتُسند إلى `state.buildingMats` فتصبح حلقة `updateSky` (1399) تلفّ على 6 بدل 218 تلقائيًا دون أي تعديل فيها:

```js
const poolMats = pool.map(e => new THREE.MeshStandardMaterial({
  map: e.map, emissiveMap: e.emis, emissive: 0xffffff,
  emissiveIntensity: theme.buildingMode === 'night' ? 1.35 : 0.12,
  roughness: 0.82, metalness: e.metal
}));
state.buildingMats = poolMats; // 6 خامات بدل ~218

function scaleBoxUV(geo, w, d, h) {
  const uv = geo.attributes.uv;
  const rep = [[d, h], [d, h], [1, 1], [1, 1], [w, h], [w, h]]; // px nx py ny pz nz
  geo.groups.forEach((gr, fi) => {
    const ru = Math.max(1, Math.round(rep[fi][0] / 11));
    const rv = Math.max(1, Math.round(rep[fi][1] / 11));
    for (let i = gr.start; i < gr.start + gr.count; i++) {
      const vi = geo.index.getX(i); // 24 رأسًا فريدًا لكل وجه — آمن
      uv.setXY(vi, uv.getX(vi) * ru, uv.getY(vi) * rv);
    }
  });
  uv.needsUpdate = true;
}

function addBuilding(cx, cz, w, d, h) {
  const pi = (Math.random() * pool.length) | 0;
  const sideMat = poolMats[pi];
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(0, h / 2, 0);
  scaleBoxUV(geo, w, d, h);
  const mesh = new THREE.Mesh(geo, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
  mesh.position.set(cx, groundY(cx, cz), cz);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  state.colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
  // علبة السطح (918–921) تبقى كما هي بعد هذا السطر
}
```

هذا وحده يلغي ~424 نسيجًا و~212 خامة — ذاكرة أقل بـ ~140MB في المدينة، ورفع نسيج أول إطار أسرع بكثير، وتجميع حالات أفضل داخل كل مجموعة. لكن المكالمات تبقى 1308؛ لذا:

### 2.2 الخطوة ب: دمج هندسة المباني لكل لوحة (+ سقف واحد عام)

نفس التحويلات لكننا نجمع قطع الوجوه الجانبية لكل لوحة في هندسة واحدة، ووجوه الأسطح `py` كلها (وعلب الأسطح) في هندسة سقف واحدة عامة. وجه `ny` السفلي لا يُرى أبدًا فلا نضيفه. الناتج: **6 Mesh جانبية + 1 سقف = 7 مكالمات** بدل ~1390، في التمريرتين (الرئيسية والظلال). المثلثات المستهلكة تبقى 2.6k — حتى لو رُسمت المدينة كلها خلف الكاميرا (فقدان الـ culling الفردي) فالكلفة الحرفية تافهة، وكاميرا الظل ترسمها كلها كذلك بلا ألم. هذا هو التعادل الرابح في المشاهد «مثلثات خفيفة/مكالمات ثقيلة».

> ⚠️ **لا تدمج كل المدينة في Mesh واحد بخامة واحدة** — ستفقد تنوّع الواجهات الست. الدمج لكل لوحة هو الحد الأدنى الصحيح. و**لا تستعمل `InstancedMesh` with a unit box** هنا: التكبير عبر مصفوفة النسخة يمدّ النوافذ رأسيًا مع ارتفاع المبنى (ناطحة 80م بنوافذ عمودية ممتدة) — تشويه بصري ملموس ليلًا مع النيون. الدمج مع خَبز UV يحفظ المظهر تمامًا.

مقتطف الدمج الكامل (يحل محل جسم `addBuilding` والخامات المشتركة معًا — نفّذ **إما** ‏2.1 **أو** هذا، لا الاثنين على UV نفسها):

```js
// — داخل buildWorld مكان تعريف addBuilding (902–922) —
const poolMats = pool.map(e => new THREE.MeshStandardMaterial({
  map: e.map, emissiveMap: e.emis, emissive: 0xffffff,
  emissiveIntensity: theme.buildingMode === 'night' ? 1.35 : 0.12,
  roughness: 0.82, metalness: e.metal
}));
state.buildingMats = poolMats;
const sideBuckets = pool.map(() => []);
const roofBucket = [];

function faceVerts(nonIdx, face) { // 6 رؤوس لكل وجه في الهندسة غير المفهرسة
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const at = nonIdx.attributes[name];
    const start = face * 6 * at.itemSize;
    g.setAttribute(name, new THREE.BufferAttribute(
      at.array.slice(start, start + 6 * at.itemSize), at.itemSize));
  }
  return g;
}
function scaleFaceUV(nonIdx, face, ru, rv) {
  const uv = nonIdx.attributes.uv;
  for (let i = face * 6; i < face * 6 + 6; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
}

function addBuilding(cx, cz, w, d, h) {
  const pi = (Math.random() * pool.length) | 0;
  const geo = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const rx = Math.max(1, Math.round(w / 11)), rz = Math.max(1, Math.round(d / 11));
  const ry = Math.max(1, Math.round(h / 11));
  scaleFaceUV(geo, 0, rz, ry); scaleFaceUV(geo, 1, rz, ry); // px,nx : d×h
  scaleFaceUV(geo, 4, rx, ry); scaleFaceUV(geo, 5, rx, ry); // pz,nz : w×h
  const gy = groundY(cx, cz);
  geo.translate(cx, gy + h / 2, cz); // ندمج التحويل داخل الهندسة
  for (const f of [0, 1, 4, 5]) sideBuckets[pi].push(faceVerts(geo, f));
  roofBucket.push(faceVerts(geo, 2)); // py فقط — السفلي ny لا يُرى
  if (h > 14 && Math.random() < 0.5) {
    const rb = new THREE.BoxGeometry(w * 0.3, 1.4, d * 0.3).toNonIndexed();
    rb.translate(cx + rand(-2, 2), gy + h + 0.7, cz + rand(-2, 2));
    roofBucket.push(rb);
  }
  state.colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 }); // التصادم ثابت كما هو
}
```

وبعد حلقة الخلايا (بعد السطر 958، ما زلنا داخل `buildWorld`):

```js
for (let i = 0; i < sideBuckets.length; i++) {
  if (!sideBuckets[i].length) continue;
  const m = new THREE.Mesh(mergeGeometries(sideBuckets[i], false), poolMats[i]);
  m.castShadow = m.receiveShadow = true;
  m.matrixAutoUpdate = false; // ساكن في مكانه العالمي — لا حاجة لتحديث مصفوفته
  scene.add(m);
}
const roofMesh = new THREE.Mesh(mergeGeometries(roofBucket, false), roofMat);
roofMesh.castShadow = roofMesh.receiveShadow = true;
roofMesh.matrixAutoUpdate = false;
scene.add(roofMesh);
```

ملاحظات دمج واجبة:

- كل القطع `toNonIndexed()` وبنفس السمات الثلاث (position/normal/uv) وإلا رفض `mergeGeometries` الدمج وأعاد `null` — تحقق في الكونسول عند أول تجربة.
- `matrixAutoUpdate=false` آمن هنا لأن المصفوفة المحلية هي الهوية والمصفوفة العالمية للجذر هي الهوية؛ لكن احذره لو نُقلت هذه Meshes لاحقًا تحت أب متحرك.
- `disposeScene()` الحالي (789–798) يتعامل مع الهندسات المدموجة والخامات الست بشكل طبيعي عبر الـ traverse — لا تعديل لزم.
- ترتيب وجوه `BoxGeometry` (`px,nx,py,ny,pz,nz`) ثابت في Three.js؛ إن شككت تحقق بصريًا (سقف بلا نوافذ = صحيح).
- في الجزيرة/الصحراء (~16/~40 مبنى) الأثر أصغر لكن الكود نفسه يعمل بلا استثناء.

**الأثر المتوقع (مدينة، أعلى حد):** مكالمات المباني 1390 → 7 في كل تمريرة؛ خامات 218 → 6؛ نُسخ نسيجية 436 → 0؛ اجتياز/فرز المشهد ينخفض ~55–65%؛ نُسخ الـ GPU الخفيفة عند تبديل العوالم تختفي. على أجهزة متوسطة هذا وحده غالبًا +40–100% FPS في أكثر العوالم ثقلًا (يُقاس — §10).

---

## 3) الحل 2 — الظلال: أضيق، وأرخص، وأقل تكرارًا

| الوضع | حجم الخريطة | النوع | نصف قطر frustum | ملاحظة |
|---|---|---|---|---|
| عالٍ (سطح مكتب قوي) | 2048 | PCFSoft (يبقى) | 95م (كما الآن) | لا تغيير بصري |
| متوسط | 1024 | PCF | 70م | حدّة ظل كافية عند 1024 |
| خفيف | 512 | PCF | 55م | ظلال ناعمة المعالم مقبولة |

تطبيق مقترح (توحيد مع §4 في دالة `applyQuality` واحدة — لا تكرر المنطق كما في معالج `qualitySel` الحالي 2039–2050، بل اجعله يستدعيها):

1. في `buildWorld` اقرأ الجودة الحالية بدل الصلب 2048/±95 (821–822):
   ```js
   const _q = QUALITY[state.appliedQuality || 'high'];
   sun.shadow.mapSize.set(_q.shadow, _q.shadow);
   sun.shadow.camera.left = -_q.frustum; sun.shadow.camera.right = _q.frustum;
   sun.shadow.camera.top = _q.frustum; sun.shadow.camera.bottom = _q.frustum;
   ```
   و`QUALITY` جدول ثابت يعرف أيضًا `dpr` و`budget` (§4). أبقِ `near=10, far=340, bias=-0.0006, normalBias=0.4` كما هي — مضبوطة جيدًا.
2. عند التغييرruntime (يدوي فقط): إبقِ تصرف الكود الحالي بتفريغ `shadow.map` (2046) بعد تغيير الحجم، **وأضف** `c.updateProjectionMatrix()` بعد تغيير حدود الكاميرا. تغيير نوع الترشيح (PCFSoft↔PCF) يتطلب إعادة ترجمة برامج الخامات (`material.needsUpdate`) — حدثٌ واحد مقبول عند نقر يدوي، **ممنوع داخل الـ Watchdog التلقائي**.
3. **Throttle تحديث خريطة الظل:** الشمس تتبع اللاعب، لكن اتجاهها يتغير ببطء شديد (دورة يوم في 380s) وإزاحة الـ frustum مع حركة اللاعب عند 30Hz لا تُدرك. للمتوسط/الخفيف وفي القائمة (للكل):
   ```js
   // مرة واحدة بعد إنشاء الـ renderer عند وضع med/low، وعند دخول/خروج القائمة:
   renderer.shadowMap.autoUpdate = false;
   // داخل animate قبل renderer.render:
   const shadowEvery = state.mode === 'menu' ? 6 : (state.appliedQuality === 'high' ? 1 : 2);
   if ((frameCount++ % shadowEvery) === 0) renderer.shadowMap.needsUpdate = true;
   ```
   (`frameCount` عدّاد محلي في `animate`). عند العودة للعالي أعد `autoUpdate=true` كالعادة أو أبقِ الـ throttle بـ1.
4. **تدقيق cast/receive (مكاسب صغيرة مجانية):**
   - الجواهر: `gem.castShadow = false` (1207) — أوكتاهيدر متوهج عائم، ظله لا يُرى أصلًا؛ يوفر 25 مكالمة ظل.
   - الممشى البعيد `far` (853): `receiveShadow=false` — مساحته خارج كاميرا الظل دائمًا فترشيحه هدر خالص.
   - الماء (865): `receiveShadow=false` — شفافيته 0.88 فوق رمل يستقبل الظل وحده؛ يوفر ترشيح ظل على كامل بكسلات الشاطئ في الجزيرة.
   - أبقِ: مبانٍ/سيارات/بشر/أشجار instanced/أعمدة مصابيح (كلها مكالمة أو اثنتان ومرئية).
5. لا تقترب من `shadowMap.enabled=false` في العالي، ولا `BasicShadowMap` في أي وضع (حواف مسننة قبيحة) — التراجع الصحيح هو الحجم + النوع + الـ frustum + الـ throttle أعلاه فقط.

---

## 4) الحل 3 — جودة تلقائية ذكية: كشف + ميزانية بكسلات + Watchdog

الهدف: أن يعمل «عالٍ» كاملًا على الجهاز القوي، ويبدأ المتوسط/الخفيف تلقائيًا على الضعيف — دون أن يعبث النظام باختيار يدوي صريح. الافتراضي الحالي (DPR2 + ظلال 2048 + PCFSoft) على كل جهاز هو أكثر ثغرات الأداء خفية.

### 4.1 دالة موحّدة `applyQuality` + جدول الأوضاع

استبدل جسم معالج `qualitySel` (2039–2050) بمنطق واحد قابل لإعادة الاستعمال من الكشف والـ Watchdog والـ resize. **موضع التعريف:** عرّف `QUALITY` و`applyQuality` قبل استدعاء التهيئة الأول `buildWorld('city')` (2100) — بجانب الـ renderer (بعد 531) هو الأنسب، لأن `buildWorld` سيقرأ `QUALITY` عند كل بناء عالم، وأي موضع قبل سطر 2100 يفي بالغرض:

```js
const QUALITY = {
  high: { dpr: Math.min(devicePixelRatio || 1, 2),   shadow: 2048, frustum: 95, budget: 4_200_000 },
  med:  { dpr: Math.min(devicePixelRatio || 1, 1.5), shadow: 1024, frustum: 70, budget: 2_600_000 },
  low:  { dpr: 1,                                    shadow: 512,  frustum: 55, budget: 1_600_000 }
};
let qualityMode = 'auto'; // 'auto' | 'high' | 'med' | 'low'

function applyQuality(mode) {
  const q = QUALITY[mode]; if (!q) return;
  const budgetPr = Math.sqrt(q.budget / Math.max(1, innerWidth * innerHeight));
  renderer.setPixelRatio(Math.max(0.5, Math.min(q.dpr, budgetPr)));
  renderer.setSize(innerWidth, innerHeight);
  if (state.sunLight) {
    const s = state.sunLight;
    s.shadow.mapSize.set(q.shadow, q.shadow);
    if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; }
    const c = s.shadow.camera;
    c.left = -q.frustum; c.right = q.frustum; c.top = q.frustum; c.bottom = -q.frustum;
    c.updateProjectionMatrix();
  }
  state.appliedQuality = mode;
}
```

ميزانية البكسلات هي الفكرة الجوهرية: `high` على شاشة 4K بـ DPR2 كان سيرسم 33M بكسل؛ بالميزانية يُقصّ فعليًا إلى ~4.2M (Pr ≈ 1.0–1.3 بحسب الشاشة) — نعومة الحواف تبقى من الـ MSAA، وحدّة مقبولة من مسافة اللعب. على لابتوب 1366×768 بـ DPR1 لا يتغير شيء.

### 4.2 كشف الجهاز الأولي

```js
function detectQuality() {
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
  } catch (e) { /* معرفات GPU مقنّعة أحيانًا — تجاهل بأمان */ }
  if (/swiftshader|llvmpipe|software renderer|mali-|adreno [1-4]|intel.*\b(hd|uhd)\s*[45]\d{2}/i.test(gpu)) return 'low';
  if (isTouch || (navigator.hardwareConcurrency || 8) <= 4 ||
      (navigator.deviceMemory && navigator.deviceMemory <= 3)) return 'med';
  if (devicePixelRatio > 2 && innerWidth * innerHeight > 3_000_000) return 'med';
  return 'high';
}
```

(`isTouch` معرّف أصلًا سطر 516 — لكنه يلتقط لابتوبات اللمس أيضًا؛ لذلك مجرد مؤشر ضمن مجموعة شروط لا حكم وحده.)

ربط البداية والتغيير:

```js
// في تهيئة نهاية الملف (مكان buildWorld('city') سطر 2100): بعد بناء العالم الأول
applyQuality(detectQuality());   // تُسوّي حجم الخريطة وDPR قبل أول إطار مرسوم فعليًا
// وقرب نهاية buildWorld (قبل state.built = true سطر 1217) أضف:
//   if (state.appliedQuality) applyQuality(state.appliedQuality);
// لأن buildWorld يعيد إنشاء الشمس بالقيم الصلبة عند كل تبديل عالم.
```

```html
<!-- أضف خيارًا أوليًا في #qualitySel (351) -->
<option value="auto" selected>تلقائي ذكي</option>
```

```js
// معالج qualitySel الجديد (يحل محل 2039–2050):
$('#qualitySel').addEventListener('change', e => {
  qualityMode = e.target.value;
  if (qualityMode === 'auto') applyQuality(detectQuality());
  else applyQuality(qualityMode);
  const names = { high: 'جرافيك عالٍ مفعّل', med: 'جودة متوسطة', low: 'وضع خفيف سريع', auto: 'جودة تلقائية ذكية' };
  showToast(names[qualityMode] || '');
  AudioSys.click();
});
```

وفي معالج `resize` (535–538) أعد تطبيق الميزانية عند تغيّر الأبعاد (وبخاصة الخروج/الدخول للملء الكامل):

```js
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (qualityMode === 'auto' && state.appliedQuality) applyQuality(state.appliedQuality);
  else renderer.setSize(innerWidth, innerHeight);
});
```

### 4.3 الـ Watchdog (تكيف زمن-حقيقي بنظام التدرج)

متوسط متحرك لزمن الإطار؛ إن بقي ثقيلًا نزّل الدرجة، وإن خفّ طويلًا ارفعها (مع تخلف زمني ضد التذبذب). داخل `animate` بعد حساب `dt` (2063):

```js
let _ftEma = 16.7, _ftT = 0;
_ftEma = _ftEma * 0.95 + dt * 1000 * 0.05;
_ftT += dt;
if (_ftT > 2.5) {
  _ftT = 0;
  if (qualityMode === 'auto' && state.mode === 'game') {
    const cur = state.appliedQuality || 'high';
    if (_ftEma > 21 && cur === 'high') { applyQuality('med'); state._goodStreak = 0; }
    else if (_ftEma > 21 && cur === 'med') { applyQuality('low'); state._goodStreak = 0; }
    else if (_ftEma < 12.5) {
      if (++state._goodStreak >= 4) { // ~10 ثوانٍ مريحة قبل الصعود
        if (cur === 'low') applyQuality('med'); else if (cur === 'med') applyQuality('high');
        state._goodStreak = 0;
      }
    } else state._goodStreak = 0;
  }
}
```

قواعد واجبة حمايةً للتجربة: (أ) الـ watchdog يعمل فقط في وضع `auto` — الاختيار اليدوي مقدّس ولا يُنقَص بصمت (نقصٌ مفاجئ يشعر اللاعب بأن خياره أُلغي). (ب) لا يغيّر نوع ترشيح الظلال أبدًا (إعادة ترجمة برامج = هزة) — يغيّر DPR والحجم فقط. (ج) فاصل 2.5s بين الخطوات كحد أدنى؛ وتغيير حجم خريطة الظل يخصص framebuffer (هزة قصيرة مرة واحدة مقبولة). (د) في القائمة لا يُنقِص الصعودَ/الهبوطَ بـ state اللعب — الاكتشاف الأولي وحده يحكم القائمة.

---

## 5) الحل 4 — السيارات: مشاركة الهندسيات والخامات (نفس النمط الناجح في §2)

السيارات ~500 Mesh في المدينة، لكن أغلب هندسياتها متطابقة حرفيًا بين السيارات (`BoxGeometry(1.92,0.6,4.35)` إلخ). الخلل الحالي: هندسة عجلات جديدة لكل سيارة (751–752)، وخامة شبك/جناح/إشارة تاكسي/ظلمة شرطة جديدة لكل سيارة (725/729/735/744)، وخامة جسم جديدة لكل سيارة رغم 12 لونًا فقط. وأضواء الشرطة الحمراء/الزرقاء خامات مستقلة لكل سيارة شرطة (738–739) رغم أن وميضها عام موحّد (1404–1408) — يمكن مشاركتها عالميًا.

مقتطف المشاركة (وحدة تخزين على مستوى الموديول بعد الخامات المشتركة الحالية 702–706، وتبديلات سطرية داخل `makeCar`):

```js
const grilleMatShared = new THREE.MeshStandardMaterial({ color: 0x11141a, metalness: 0.5, roughness: 0.6 });
const signMatShared   = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe9a3, emissiveIntensity: 1.8 });
const wingMatShared   = new THREE.MeshStandardMaterial({ color: 0x14161c, metalness: 0.6, roughness: 0.4 });
const policeDarkShared  = new THREE.MeshStandardMaterial({ color: 0x15181f, metalness: 0.4, roughness: 0.5 });
const policeRedShared   = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff2a2a, emissiveIntensity: 2 });
const policeBlueShared  = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, emissive: 0x2a6bff, emissiveIntensity: 2 });
const CAR_GEO = {
  lower: new THREE.BoxGeometry(1.92, 0.6, 4.35),
  nose:  new THREE.BoxGeometry(1.86, 0.34, 0.9),
  grille: new THREE.BoxGeometry(1.3, 0.26, 0.08),
  cabinSedan: new THREE.BoxGeometry(1.66, 0.56, 2.15),
  cabinSports: new THREE.BoxGeometry(1.66, 0.56, 1.75),
  roofSedan: new THREE.BoxGeometry(1.7, 0.13, 2.15 * 0.72),
  roofSports: new THREE.BoxGeometry(1.7, 0.13, 1.75 * 0.72),
  cabPickup: new THREE.BoxGeometry(1.8, 0.72, 1.7),
  cabRoof: new THREE.BoxGeometry(1.84, 0.14, 1.5),
  bedFloor: new THREE.BoxGeometry(1.8, 0.16, 2.1),
  bedWall: new THREE.BoxGeometry(0.1, 0.5, 2.1),
  sign: new THREE.BoxGeometry(0.72, 0.24, 0.3),
  wing: new THREE.BoxGeometry(1.9, 0.09, 0.42),
  wingPost: new THREE.BoxGeometry(0.1, 0.34, 0.24),
  stripe: new THREE.BoxGeometry(0.05, 0.34, 2.6),
  policeBar: new THREE.BoxGeometry(1.15, 0.13, 0.34),
  policeLamp: new THREE.BoxGeometry(0.5, 0.2, 0.3),
  tire: new THREE.CylinderGeometry(0.37, 0.37, 0.28, 18),
  hub: new THREE.CylinderGeometry(0.19, 0.19, 0.3, 12)
};
// أزواج الأضواء مدمجة: قطعة واحدة بدل قطعتين لكل جهة
const hlPairGeo = mergeGeometries([
  new THREE.BoxGeometry(0.42, 0.16, 0.07).translate(-0.62, 0, 0),
  new THREE.BoxGeometry(0.42, 0.16, 0.07).translate(0.62, 0, 0)
]);
CAR_GEO.hlPair = hlPairGeo;
const tlPairGeo = mergeGeometries([
  new THREE.BoxGeometry(0.44, 0.15, 0.07).translate(-0.62, 0, 0),
  new THREE.BoxGeometry(0.44, 0.15, 0.07).translate(0.62, 0, 0)
]);
CAR_GEO.tlPair = tlPairGeo;
Object.values(CAR_GEO).forEach(g => g.userData.owgShared = true);
[grilleMatShared, signMatShared, wingMatShared, policeDarkShared,
 policeRedShared, policeBlueShared].forEach(m => m.userData.owgShared = true);

const _bodyMatCache = new Map();
function carBodyMat(color, type) {
  const k = color + '_' + (type === 'sports' ? 1 : 0);
  if (!_bodyMatCache.has(k)) {
    const m = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: type === 'sports' ? 0.22 : 0.38 });
    m.userData.owgShared = true;
    _bodyMatCache.set(k, m);
  }
  return _bodyMatCache.get(k);
}
```

ثم في `makeCar`: `bodyMat = carBodyMat(color, type)`، وكل `new THREE.BoxGeometry(...)` يُستبدل بنظيره من `CAR_GEO`، وحلقة الأضواء (746–749) تصبح قطعتين:

```js
const hl = new THREE.Mesh(CAR_GEO.hlPair, headlightMatShared); hl.position.set(0, 0.74, 2.19); g.add(hl);
const tl = new THREE.Mesh(CAR_GEO.tlPair, taillightMatShared); tl.position.set(0, 0.74, -2.19); g.add(tl);
```

واحذف إنشاء `wheelGeo/hubGeo` لكل سيارة (751–752) لصالح `CAR_GEO.tire/hub` — العجلات تبقى 8 Mesh لكل سيارة (محاور دورانها `spin`/`frontPivots` مطلوبة للحركة، لا تلمسها). أعلام الشرطة: عيّن `policeRed = policeRedShared` إلخ، و`state.policeLights.push` تصبح زائدة (يبقى تمريرها على الخامات نفسها بلا ضرر، أو احذف الدفع واكتفِ بضبط الخامات المشتركتين مرة في `updateSky`).

> ⚠️ **وجوب حماية الأصول المشتركة في `disposeScene`:** الخامات/الهندسيات المشتركة على مستوى الموديول محتمل أن يمسّها الـ traverse عند تبديل العوالم (يحدث أصلًا اليوم مع الخامات الخمس 702–706 فيُعاد رفعها/ترجمتها عند كل تبديل — يعمل لكنه هزة). اجعل التخلص واعيًا بالمشاركة والمكرر (انظر §8.3) — وإلا ستلغي مكسب إعادة الاستعمال عند أول تبديل عالم.

**مرحلة تالية اختيارية للسيارات (بعد قياس):** دمج قطع الجسم ذات الخامة الواحدة داخل كل سيارة (lower+nose+roof بنفس `bodyMat` بهندسات مُحوَّلة) يخفض 17 → ~13 Mesh/سيارة. أجّلها: العجلات تهيمن أصلًا، وأثرها مجملًا ~4% من مكالمات المدينة الكلية مقابل §2.

---

## 6) الحل 5 — البشر: مشاركة دون لمس بنية التحريك

كل استدعاء `makeHumanoid()` (668) ينشئ 5 خامات جديدة وهندسات متطابقة حرفيًا بين كل البشر (ساق 0.23×0.92، ذراع 0.18×0.72، حذاء، جذع Capsule، يد Sphere(0.1,8,8)، رأس Sphere(0.27,18,14)، قبعة...). المارة 8–14 + لاعب ⇒ مئات الخامات/الهندسيات المكررة عند كل بناء عالم. الإصلاح تجميع (Cache) بحت — **عدد الـ Mesh والمراجع (`legL/legR/armL/armR/headG`) التي تعتمد عليها `animateHumanoid` (694) تبقى كما هي تمامًا**، فلا مخاطرة سلوكية:

```js
// بعد دوال مساعدة الأعلى (قبل makeHumanoid) — خامات مجمّعة بالألوان الحاظرة
const _humMatCache = new Map();
function humMat(color, roughness) {
  const k = color + '_' + roughness;
  if (!_humMatCache.has(k)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness });
    m.userData.owgShared = true;
    _humMatCache.set(k, m);
  }
  return _humMatCache.get(k);
}
const LEG_GEO = new THREE.BoxGeometry(0.23, 0.92, 0.23 * 1.05); LEG_GEO.translate(0, -0.46, 0);
const ARM_GEO = new THREE.BoxGeometry(0.18, 0.72, 0.18 * 1.05); ARM_GEO.translate(0, -0.36, 0);
const SHOE_GEO = new THREE.BoxGeometry(0.24, 0.12, 0.36);
const TORSO_GEO = new THREE.CapsuleGeometry(0.33, 0.42, 4, 12);
const HAND_GEO = new THREE.SphereGeometry(0.1, 8, 8);
const HEAD_GEO = new THREE.SphereGeometry(0.27, 18, 14);
const CAP_GEO = new THREE.SphereGeometry(0.29, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
const BRIM_GEO = new THREE.BoxGeometry(0.34, 0.05, 0.3);
[LEG_GEO, ARM_GEO, SHOE_GEO, TORSO_GEO, HAND_GEO, HEAD_GEO, CAP_GEO, BRIM_GEO]
  .forEach(g => g.userData.owgShared = true);
```

وداخل `makeHumanoid` استبدل: `matS = humMat(shirt, 0.75)`، `matP = humMat(pants, 0.85)`، `matSkin = humMat(skinTone, 0.65)`، `shoeMat = humMat(0x23272f, 0.6)`، `capMat = humMat(capColor ?? shirt, 0.7)`؛ واجعل `limb(x, y, geo, mat)` تستقبل الهندسة جاهزة (`LEG_GEO` للساقين، `ARM_GEO` للذراعين — موضعا الاستدعاء الوحيدان ذوا مقاسين ثابتين أصلًا)؛ وباقي القطع تستعمل الثوابت أعلاه.

> ⚠️ **لا تحوّل المارة إلى InstancedMesh** في هذه الجولة: تحريكهم يعتمد على محاور فردية بـ `rotation.x` متفاوتة الطور (694–699) — التجميع يتطلب شيذرًا مخصصًا بسمات لكل نسخة، مخاطرة/عائد غير مواتٍ الآن. كما لا تخفض مقاطع الكرة/الكبسولة للاعب (بطل قريب من الكاميرا دائمًا)؛ إن خُفّض شيء فهرميات المارة البعيدين فقط وبعد قياس.

---

## 7) الحل 6 — الخريطة المصغّرة وHUD: طبقة ثابتة + إشارات DOM مخبّأة

### 7.1 الخريطة المصغّرة بطبقة ثابتة (إلغاء الاهتزاز الدوري كل 80ms)

`drawMinimap()` (1754) يعيد رسم الخلفية والطرق والمباني — كلها ثوابت طوال الجولة — في كل استدعاء. الحل نمط كلاسيكي: كانفس خارجي يُرسم مرة، وكل تحديث `drawImage` + العناصر المتحركة فقط (جواهر/مرور/سهم لاعب). يُبنى عند نهاية `buildWorld` (يملك عندها كل الـ colliders):

```js
// بجانب تعريف mmCtx (1753):
let mmStatic = null;
function renderMinimapStatic() {
  mmStatic = document.createElement('canvas');
  mmStatic.width = mmStatic.height = 336;
  const c = mmStatic.getContext('2d');
  const S = 336, half = 178, sc = S / (half * 2);
  const th = THEMES[state.themeKey];
  const X = x => (x + half) * sc, Z = z => (z + half) * sc;
  c.fillStyle = th.water ? '#0e7d94' : (th.dunes ? '#c99e66' : (state.themeKey === 'night' ? '#141a29' : '#5d8a4f'));
  c.fillRect(0, 0, S, S);
  c.strokeStyle = state.themeKey === 'night' ? 'rgba(255,255,255,.4)' : 'rgba(40,44,52,.75)';
  c.lineWidth = 13 * sc * 2;
  for (const g of GRID) {
    c.beginPath(); c.moveTo(X(g), 0); c.lineTo(X(g), S); c.stroke();
    c.beginPath(); c.moveTo(0, Z(g)); c.lineTo(S, Z(g)); c.stroke();
  }
  c.fillStyle = state.themeKey === 'night' ? 'rgba(140,170,255,.5)' : 'rgba(30,34,44,.55)';
  for (const b of state.colliders)
    c.fillRect(X(b.minX), Z(b.minZ), (b.maxX - b.minX) * sc, (b.maxZ - b.minZ) * sc);
  c.fillStyle = 'rgba(255,255,255,.9)'; c.font = 'bold 15px Cairo, sans-serif'; c.textAlign = 'center';
  c.fillText('N', S / 2, 20);
}
```

ثم `drawMinimap()` يبدأ بـ:

```js
if (!mmStatic) renderMinimapStatic();
mmCtx.drawImage(mmStatic, 0, 0);
// ... ثم أقسام الجواهر والمرور وسهم اللاعب كما هي (1773–1796) دون الخلفية/الطرق/المباني/حرف N
```

وعند آخر `buildWorld` (مكان `drawMinimap()` سطر 1219): `mmStatic = null; drawMinimap();` لتجديد الطبقة لكل ثيم. الكلفة الانتقالية: كانفس 336² ≈ 0.45MB — لا تذكر. يُبقي دورية 0.08s كما هي (12.5Hz) — كافية لانسيابية السهم؛ ولا تنزل بها إلى أقل من ~8Hz لئلا يبدو السهم متقطعًا.

### 7.2 HUD والـ Prompt والكاميرا: خبّئ المراجع ولا تكتب إلا عند التغيّر

```js
// مرة واحدة بجانب قسم HUD (1798):
const elClock = $('#clockTxt'), elGemArrow = $('#gemArrow'), elGemDist = $('#gemDist'),
      elSpeedTxt = $('#speedTxt'), elSpeedBar = $('#speedBar i'), elNitroFill = $('#nitroFill'),
      elSpeedo = $('#speedo'), elPrompt = $('#prompt'), elVig = $('#vignetteNitro');
let _lastClock = '', _lastNitroOn = null, _promptKey = '';
```

- في `updateHUD` (1808) استعمل المراجع، ولا تعيّن `textContent` إلا عند تغيّر القيمة (الدقيقة في الساعة تتغير مرة/دقيقة لعبة، والمسافة كل متر):
  ```js
  const clk = formatClock(state.timeOfDay);
  if (clk !== _lastClock) { _lastClock = clk; elClock.textContent = clk; }
  // …وبالمثل gemDist بعد تقريبها، وspeedTxt بعد تقريبها؛ transform السهم وعرض النيترو كل 80ms مقبولان بالمراجع المخبّأة
  ```
- في `updatePrompt` (1592) احفظ مفتاح الحالة ولا تعِد تعيين `innerHTML` إلا عند الانتقال:
  ```js
  function updatePrompt() {
    const key = (state.mode === 'game' && !state.currentCar && state.nearestCar)
      ? (isTouch ? 'touch' : 'key') : '';
    elPrompt.hidden = !key;
    if (key && key !== _promptKey)
      elPrompt.innerHTML = isTouch ? 'اضغط زر «سيارة» للركوب' : '<kbd>E</kbd>ركوب السيارة';
    _promptKey = key;
  }
  ```
- في `updateCamera` (1737): `if (state.nitroActive !== _lastNitroOn) { _lastNitroOn = state.nitroActive; elVig.classList.toggle('on', !!state.nitroActive); }`
- حراسة مصفوفة الإسقاط (1698، 1735–1736): حدّث الـ FOV فقط إن تجاوز الفرق 0.02 درجة:
  ```js
  const nf = lerp(camera.fov, targetFov, 1 - Math.exp(-6 * dt));
  if (Math.abs(nf - camera.fov) > 0.02) { camera.fov = nf; camera.updateProjectionMatrix(); }
  ```
- احذف استدعاء `AudioSys.setEngine` المكرر من `animate` (2083) واكتفِ بالموجود داخل `updateCarDrive` (1542) — أو العكس، المهم واحد.
- تكميم انبعاث المباني في `updateSky` (1397–1399): بعد §2 صارت 6 خامات فقط فالعبء زال؛ كإجراء زائد رخيص كمّم `emisVal` لخطوة 0.02 وتخطَّ التعيين إن لم يتغير.

---

## 8) الحل 7 — CPU: تصادم بشبكة مكانية، أهداف جاهزة، وتنظيف التخلّص

### 8.1 Spatial Hash للمصادمات والدوائر

`collideCircle` (1290) يلفّ على الكل لكل مارة/لاعب/سيارة كل إطار. المباني والدوائر ثابتة طوال الجولة ⇒ ابنِ شبكة 40م مرة عند نهاية `buildWorld` (قبل `state.built = true`): كل مبنى يُسجَّل في كل خلية يلامسها ممددًا بحافة أمان 3م، وكل دائرة في خلية مركزها؛ الاستعلام 3×3 خلايا حول الموقع (أقصى مسافة تفاعل سيارة 2.05 + نصف قطر دائرة ~2.5 < 40 فالجوارات كافية). الفحوص تنخفض من ~350 إلى ~10–20 لكل استدعاء.

```js
const COLL_CELL = 40;
const collGrid = new Map(), circGrid = new Map();
function buildCollGrid() {
  collGrid.clear(); circGrid.clear();
  const put = (map, x, z, v) => {
    const k = Math.floor(x / COLL_CELL) + ',' + Math.floor(z / COLL_CELL);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(v);
  };
  for (const b of state.colliders)
    for (let x = b.minX - 3; x <= b.maxX + 3; x += COLL_CELL)
      for (let z = b.minZ - 3; z <= b.maxZ + 3; z += COLL_CELL) put(collGrid, x, z, b);
  for (const c of state.circles) put(circGrid, c.x, c.z, c);
}
function collideCircle(pos, radius) {
  const cx = Math.floor(pos.x / COLL_CELL), cz = Math.floor(pos.z / COLL_CELL);
  for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
    const arr = collGrid.get(ix + ',' + iz);
    if (arr) for (const b of arr) { /* …نفس كتلة AABB الحالية (1292–1302)… */ }
    const carr = circGrid.get(ix + ',' + iz);
    if (carr) for (const c of carr) { /* …نفس كتلة الدوائر الحالية (1304–1308)… */ }
  }
}
```

⚠️ الشبكة تُبنى **بعد** اكتمال `colliders` و`circles` (المباني ثم النباتات/الصخور) — أي في ذيل `buildWorld`؛ و`pointFree` يبقى خطيًا لأنه يُستعمل أثناء البناء فقط. عند تبديل العوالم يُعاد بناؤها من الصفر (المسح في أول الدالة).

### 8.2 نقاط حرة مُعدّة للمارة بدل البحث في زمن اللعب

في ذيل `buildWorld` (بعد إنشاء المارة) اجمع قائمة نقاط صالحة بالمعامل نفسه المستعمل في `updatePeds` (شرط الطريق بحسب النمط)، واجعل هدف المارة منها:

```js
const pedRoadMin = (theme.buildingMode === 'city' || theme.buildingMode === 'night') ? 6.4 : 1.5;
state.freeSpots = [];
for (let i = 0; i < 160 && state.freeSpots.length < 120; i++) state.freeSpots.push(freePoint(pedRoadMin, 148));
// في updatePeds (1672): ped.target = state.freeSpots[(Math.random() * state.freeSpots.length) | 0];
```

(الهدف مرجع قراءة فقط في الحساب فمشاركة الكائن بين مارة آمنة.) يلغي قفزات إعادة التوجيه (§1.7) نهائيًا.

### 8.3 تنظيف `disposeScene` مع الأصول المشتركة + مكروهات صغيرة

```js
function disposeScene() {
  if (!state.scene) return;
  const seenG = new Set(), seenM = new Set();
  state.scene.traverse(o => {
    if (o.geometry && !o.geometry.userData.owgShared && !seenG.has(o.geometry)) {
      seenG.add(o.geometry); o.geometry.dispose();
    }
    if (o.isInstancedMesh && o.dispose) o.dispose();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach(m => {
      if (seenM.has(m) || (m.userData && m.userData.owgShared)) return;
      seenM.add(m);
      if (m.map) m.map.dispose();
      if (m.emissiveMap) m.emissiveMap.dispose();
      m.dispose();
    });
  });
  state.scene = null;
}
```

خامات لوحات المباني الست (لكل بناء) ليست موسومة بالمشاركة فتُفرَّغ صحيحًا؛ وأصول الموديول في §5/§6 موسومة `owgShared` فتبقى حية بين العوالم بلا إعادة رفع. وبدون هذا التمييز ستُفرَّغ الأصول المشتركة عند أول تبديل عالم — تعمل مجددًا (Three يعيد الرفع) لكن بهزة ترجمة/رفع تلغي المكسب.

مكروهات صغيرة بلا مخاطرة: فحص العائق في `updateTrafficCar` بمسافة مربعة بدل `hypot` (1269: `dx*dx+dz*dz < 11.56`)؛ وتخزين `baseY` للجواهر عند إنشائها (استعماله في 1608) — مع وجوب إعادة حسابه في `resetGems` (1647) عند نقل الجوهرة وإلا ستطفو/تغوص في الكثبان. وأولوية منخفضة جدًا: حوض (Pool) مؤثرات `burst` بدل تخصيص/تفرير كل دفعة.

### 8.4 إخفاء البعيد (اختياري أخير — بعوالم هذه اللعبة أثره محدود)

عالم 336م وضباب بعيد (430) يعني أن أغلب العناصر مرئية أصلًا؛ الفائدة الحقيقية تأتي فقط للمارة والمرور البعيدين جدًا. إن نُفِّذ فبحدود متحفظة مبنية على الضباب نفسه (`hideDist = fogNear + (fogFar − fogNear) × 0.45` بالقياس عن الكاميرا)، وفحص كل 0.25s، وتجميد التحديث للمخفي دون حذف حالته (يحمل الـ waypoint من موضعه عند العودة)، وعدم إخفاء السيارات المركونة إلا بذات الحد (اللاعب قد يكون في طريقه إليها) — وعدم أي إخفاء في وضع القائمة حيث الكاميرا تدور حول المركز وترى كل شيء. بعد §2/§3 قد لا تحتاجه إطلاقًا؛ لا تنفّذه قبل أن تُظهر القياسات أن مكالمات السيارات/المارة هي السقف.

---

## 9) تحذيرات: ما لا ننصح بتغييره

- **لا تُطفئ الظلال أو الـ Antialias في الوضع العالي.** الظلال هوية بصرية (مبانٍ/أشجار) والـ AA لا يُبدَّل زمن-تشغيل دون إعادة إنشاء الـ renderer وكسر روابط الـ canvas (1953+). رافعة الجودة الصحيحة: DPR بالميزانية + حجم/نوع/اتساع الظلال (§3–§4).
- **لا تجعل `shadowMap.autoUpdate=false` دائمًا في اللعب:** الشمس تتبع اللاعب والوقت يتقدم — ثبّت الخريطة فستتجمد الظلال في مكان قديم. الـ throttle (§3.3) هو الحد الآمن.
- **لا تخفض `camera.far` أسفل ~800:** نجوم موضعها على كرة 760 (830) وشمس/قمر على 640 (1390–1393) — قصٌّ أدنى سيقطع السماء. الـ far الحالي 1600 (532) سليم؛ ورفع `near` عن 0.1 يحتاج اختبار منظور الغطاء إذ الأجزاء القريبة جدًا منه. اتركهما.
- **لا تختصر الضباب تحقيقًا لمكسب وهمي:** `fogFar` (430 مدينة/540 جزيرة) قرار بصري، والمكالمات لا يسقطها الضباب بل الـ Frustum — تقليصه لن يوفر شيئًا يُذكر وسيشوّه الأفق.
- **لا تدمج/تُثنِّي السيارات أو البشر قسرًا في هذه الجولة:** عجلات السيارة بمحاور دوران/توجيه مستقلة (754–765) وأطراف البشر بمفاصل مرحلية (694) — أي تجميع شامل يكسر التحريك أو يتطلب شيذر مخصص. المشاركة (§5/§6) تعطي معظم المكسب بأمان.
- **لا تغيّر نوع ترشيح الظلال داخل الـ Watchdog** ولا ترفع `anisotropy` فوق 4 (591) — الأول هزة ترجمة متكررة، والثاني ذاكرة/نطاق بلا عائد مرئي يُذكر بعد إصلاح الخامات.
- **لا تنزل بدورية الخريطة/الـ HUD أسفل ~8Hz** (الحالية 12.5Hz جيدة): سهم أبطأ من ذلك يبدو متقطعًا والسرعة/المسافة تحتاج حداثة. عالجت §7 الكلفة لا الدورية.
- **لا تقسّم بناء العالم إلى خطوات async** لمجرد شاشة التحميل: بناء المدينة متزامن كاملًا في عشرات–مئات الميلي ثانية، وتقسيمه يعقّد دورة الحياة (dispose/إلغاء عند تبديل سريع). إن ظهرت هزة بناء فمصدرها الـ 436 نسيجًا (§2 يعالجه)، لا البنية.
- **انتبه عند §2.2 للـ `state.buildingMats`:** يجب أن تصبح مصفوفة الخامات الست لا أن تُفرَّغ — `updateSky` (1399) تلفّ عليها لتحديث الانبعاث (النيون يعتمد عليها ليلًا). تحقق من لمعان النيون بعد الدمج.
- **لا تلمس `dt` المثبّت (2061) ولا منطق `queueNextRoadPoint`:** المسار الحالي (`filter+sort` عند التقاطعات فقط، 1231) نادر الحدوث ولا يستحق إعادة كتابة.

---

## 10) خطة تنفيذ وقياس مرتبة

**المرحلة 0 — خط أساس (قبل أي تعديل، 30 دقيقة):** أضف مؤقتًا في الكونسول:
```js
setInterval(() => { if (state.built) console.log('calls', renderer.info.render.calls, 'tris', renderer.info.render.triangles, 'tex', renderer.info.memory.textures, 'geoms', renderer.info.memory.geometries); }, 2000);
```
وسجّل لكل عالم × (قائمة/لعب) × (عالٍ يدوي): المكالمات/المثلثات/الـ textures، ومتوسط FPS بـ Chrome DevTools (FPS meter) على: لابتوب GPU مدمج، أندرويد متوسط، سطح مكتب منفصل. هذه أرقام المقارنة الوحيدة الموثوقة.

**المرحلة 1 — مكاسب سريعة منخفضة المخاطرة (يوم):** بنود §3.4 (cast/receive) + §7 (طبقة الخريطة ومراجع DOM وحراس الـ FOV وحذف `setEngine` المكرر) + افتراضي الجودة بالكشف دون Watchdog بعد (§4.1–4.2).

**المرحلة 2 — المباني (§2) ثم السيارات/البشر بالمشاركة (§5–§6):** أكبر قفزة؛ اختبار بصري إلزامي: لقطات قبل/بعد لنفس الزاوية (تكرار النوافذ على الوجوه الجانبية الأربع، السقف، النيون ليلًا، لمعان الانبعاث)، وعدّ الـ textures في الـ info يجب أن ينخفض من مئات إلى عشرات.

**المرحلة 3 — الـ Watchdog وتقييد الظلال (§3.3 + §4.3):** اختبر على الضعيف قصدًا (قسّم يدويًا إلى high بقوة) وتأكد من نزول/صعود الدرجات بلا هزات متكررة، ومن صمت النظام عند اختيار يدوي.

**المرحلة 4 — عند الحاجة المقاسة فقط (§8):** الشبكة المكانية، نقاط المارة الجاهزة، الإخفاء البعيد، دمج أجزاء جسم السيارة، حوض المؤثرات.

**معايير قبول مقترحة:** مدينة (أثقل عالم) — مكالمات رئيسية مرئية < 700 بعد §2 (من ~1400+ قبله)؛ textures مستقرة عبر 3 تبديلات عوالم متتالية (لا تسرب عند `disposeScene` الجديد)؛ 60 FPS متوسط على جهاز متوسط في الوضع التلقائي، و60 على قوي في «عالٍ» دون أي تغيير بصري ملحوظ في لقطات المقارنة؛ القائمة على الموبايل الضعيف تبدأ بمتوسط/خفيف تلقائيًا لا بعالٍ.

> **الخلاصة العملية:** رتّب التنفيذ (§2 المباني ← §4 الجودة الذكية ← §3 الظلال ← §7 الاهتزاز ← §5/§6/§8) وستحصل على 60 FPS سلس حتى على الأجهزة المتوسطة **مع بقاء الجرافيك عاليًا حرفيًا** — لأن الإصلاحات الكبرى تزيل الهدر (مكالمات ونُسخ ونسيج) لا التفاصيل. ما لا يُقاس لا يُختصر: قس قبل وبعد بمرحلة 0، ودَع الأرقام على أجهزتكم تحكم كل خطوة لاحقة.
