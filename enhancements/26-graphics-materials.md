# 26 — الجرافيك والمواد: ترقية PBR + انعكاسات + توهّج انتقائي

> **النطاق:** خطة + مقتطفات جاهزة للدمج في `open-world-games/index.html`. هذا الملف وحده هو المُسلَّم،
> و**لا يُعدَّل `index.html`** ضمن هذه المهمة.
>
> **الأساس المرجعي (كما في نسخة اليوم):** Three.js **0.160.0** عبر importmap، `ACESFilmicToneMapping` + `SRGBColorSpace`
> (أسطر 906–908)، ظلال `PCFSoftShadowMap` (905)، منتقي جودة يدير `pixelRatio` وحجم خريطة الظل فقط (3665–3677)،
> و`disposeScene` يتخلص من كل مادة/ملمس داخل المشهد عند إعادة البناء (2100–2107).
>
> **الترتيب حسب الأثر البصري لكل نقطة جهد** — ابدأ من P0-1 ونزولًا. كل مرحلة مستقلة وقابلة للاختبار وحدها،
> وكل مقتطف متوافق مع الدوال الموجودة: `makeCanvas` (965)، `rand`/`clamp`/`lerp`، `THEMES`، `state`، `focusPos` (2871).

---

## 0) التشخيص الحالي (ما وجدته فعلًا في الكود)

| العنصر | الوضع اليوم | المرجع |
|---|---|---|
| Tone mapping | ACESFilmic ثابت، تعريض 1.12؛ يرتفع +0.45 ليلًا **فقط** إذا كانت الشخصية `'night'` | 906–907، 2867 |
| مساحة الألوان | `outputColorSpace = SRGB` — سليم | 908 |
| الدقة | `pixelRatio = min(dpr, 1.5)`؛ «عالٍ» يرفعه إلى 2، «خفيف» إلى 1 | 902، 3668 |
| الظلال | `PCFSoftShadowMap`، خريطة 1024، كاميرا ظل ±95، `normalBias 0.4`، `bias -0.0006` | 904–905، 2134–2138 |
| الإضاءة | `HemisphereLight` + `DirectionalLight` واحد فقط (يتحول للقمر ليلًا). **لا fill ولا rim** | 2131–2139، 2829–2844 |
| envMap | **لا يوجد إطلاقًا** — لا `scene.environment` ولا `CubeCamera` ولا `PMREMGenerator`. كل المعدن والزجاج يعتمد على الأضواء المباشرة فقط | — |
| أنواع المواد | كل شيء `MeshStandardMaterial`؛ **لا `MeshPhysicalMaterial`** في الملف كله | — |
| زجاج السيارات | Standard، `metalness 0.85`، `roughness 0.18`، معتم تمامًا | 1702 |
| طلاء السيارات | `metalness 0.5 / roughness 0.34` عام، الرياضي `0.65 / 0.18` | 1719 |
| الكروم والإطارات | كروم `0.95 / 0.22`، إطار `roughness 0.92`، جنط `0.8 / 0.35` | 1703–1704 |
| الجواهر | Standard ذهبية، `emissiveIntensity 1.1`، `metalness 0.7` | 2636–2637 |
| الأرض | خريطة لون فقط، `roughness 1`، `metalness 0` — 95×95 تكرار | 2176–2177 |
| الأسفلت | خريطة لون فقط، `roughness 0.95` | 2211–2212 |
| الواجهات | `map` + `emissiveMap` على canvas 256²، `roughness 0.82`، انبعاث يدار من `updateSky` | 2265–2267، 2848–2850 |
| المياه | Standard شفاف `opacity 0.88`، `roughness 0.18`، بلا انعكاس | 2196 |
| التوهّج | دوائر أرضية additive تحت المصابيح + `shadowBlur` مرسوم داخل لافتات الواجهات فقط — لا هالات كائنات | 2333–2335، 1110–1147 |
| منتقي الجودة | يغيّر `pixelRatio` وحجم خريطة الظل فقط | 3665–3677 |

**نقاط القوة التي لا نلمسها:** هندسة مدمجة للمباني، `InstancedMesh` للأشجار والأعمدة والخطوط، ظل اتجاهي واحد،
خامات متكررة صغيرة (256²)، و**لا post-processing إطلاقًا** (تمريرة أمامية واحدة). كل ما يلي تحسينات فوق هذا الأساس، لا استبدال له.

**أكبر فجوتين بصريتين اليوم:**
1. **لا بيئة انعكاس** ⇒ كل سطح معدني يبدو بلاستيكيًا مسطّحًا، والكروم والزجاج لا «يلمعان» لأنهما لا يعكسا شيئًا.
2. **إضاءة بنقطة واحدة** ⇒ الوجه المظلّل من كل جسم يموت إلى لون Hemisphere مسطّح، والمشهد كله بلا عمق في الغروب.

---

## 1) خارطة الطريق مرتّبة بالأثر البصري

| # | التحسين | الأثر | الكلفة | أين يُدمج |
|---|---|---|---|---|
| **P0-1** | **envMap مولّد برمجيًا (PMREM)** + ضبط `envMapIntensity` لكل مادة | ★★★★★ | مرة واحدة عند بناء العالم (~بضعة ms) | بعد إنشاء `scene` (2125–2128) |
| **P0-2** | **إضاءة ثلاثية النقاط**: مفتاح = الشمس، fill بلا ظل، rim خلفي | ★★★★★ | 2 DirectionalLight بلا ظل | 2130–2139 + `updateSky` |
| **P0-3** | **تحسين ACES**: منحنى تعريض + إعادة موازنة الانبعاث (بدل أرقام ثابتة) | ★★★★☆ | صفر (uniforms) | 2867، 2848–2850 |
| **P0-4** | **ظلال أنعم وأصح**: تضييق كاميرا الظل + `normalBias` واقعي | ★★★☆☆ | نفس التكلفة أو أقل | 2134–2138 |
| **P1-5** | **توهّج انتقائي بـ Sprites/Points** للجواهر والمصابيح والبوابات (بدون Bloom) | ★★★★☆ | 1–2 draw call إضافي | 2319–2346، 2634–2677 |
| **P1-6** | **مواد PBR محسّنة**: طلاء وزجاج وكروم السيارات، كائنات، جواهر | ★★★★☆ | مواد مشتركة فقط | 1700–1722، 1449–1539، 2636 |
| **P1-7** | **أرض وأسفلت أجمل**: normalMap + roughnessMap + anisotropy + أسفلت مبلل ليلًا | ★★★☆☆ | بضع ms عند البناء + خامتان | 2174–2187، 2205–2232 |
| **P1-8** | **واجهات أذكى**: anisotropy، شدّة بيئة، لمسات نوافذ زجاجية | ★★★☆☆ | صفر | 1197–1219، 2265–2267 |
| **P2-9** | **مياه فيزيائية** + انزلاق الملمس | ★★★☆☆ | مادة واحدة | 2188–2203 |
| **P2-10** | **ظل تلامس ناعم** للكائنات واللاعب | ★★☆☆☆ | مستويان لكل كائن | 1449 |
| **P2-11** | **ربط كل ذلك بمنتقي الجودة** (high/med/low) | ★★☆☆☆ | صفر | 3665–3677 |
| **✘** | Bloom / EffectComposer / انعكاسات حقيقية CubeCamera / `transmission` — **لا نفعله** (انظر §12) | — | كارثي على الموبايل | — |

---

## 2) P0-1 — envMap مولّد برمجيًا (أكبر قفزة بصرية)

### لماذا
المواد المعدنية واللامعة تعيش من انعكاس البيئة، لا من الضوء المباشر. اليوم الكروم في السيارة والزجاج والجواهر كلها
تعكس «لا شيء» فتبدو بلاستيكية. `PMREMGenerator.fromScene` يبني خريطة بيئة مسبقة الترشيح من مشهد رمزي صغير **مرة واحدة لكل عالم**،
ثم يطبقها `scene.environment` تلقائيًا على كل مواد Standard/Physical. النتيجة: انعكاسات سماء/شمس/غروب حقيقية على كل سطح لامع
بتكلفة بناء واحدة ~بضعة ملي ثانية، ودون أي تمريرة إضافية لكل إطار.

### الكود الجاهز
يُضاف بجانب `makeCanvas` (نحو سطر 964) أو في قسم جديد قبل `buildWorld`:

```js
/* ========== P0-1: بيئة انعكاس مولّدة برمجيًا (PMREM) ========== */
let _envRT = null;

function buildEnvironment(theme, renderer){
  if (_envRT){ _envRT.dispose(); _envRT = null; }

  const envScene = new THREE.Scene();
  const isNight = theme.buildingMode === 'night';
  const top     = new THREE.Color(theme.skyDay).lerp(new THREE.Color(0x0b1230), isNight ? 0.85 : 0.35);
  const horizon = new THREE.Color(isNight ? 0x2a1e4a : 0xffd9a6);
  const bottom  = new THREE.Color(theme.ground).multiplyScalar(0.5);

  // قبة متدرجة: تُرسم خطية (لا colorspace_fragment هنا — خريطة البيئة خطية دائمًا)
  const domeGeo = new THREE.SphereGeometry(50, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop:{ value: top }, uHorizon:{ value: horizon }, uBottom:{ value: bottom } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vP; uniform vec3 uTop, uHorizon, uBottom;
      void main(){
        float h = normalize(vP).y;
        vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(h, 0.55))
                        : mix(uHorizon, uBottom, pow(-h, 0.65));
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // «بطاقات ضوء»: مصدر الانعكاس الحقيقي على الكروم والزجاج وطلاء السيارات
  function card(hex, mul, x, y, z, w, h){
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(mul), side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m);
  }
  card(isNight ? 0xff4fd8 : 0xffd27a, isNight ? 3.5 : 5.0, 18, 22, 10, 16, 10);  // رئيسي دافئ / نيون وردي
  card(isNight ? 0x22d3ee : 0x9fc8ff, isNight ? 2.2 : 1.2, -20, 12, -14, 22, 12); // ثانوي بارد
  card(isNight ? 0xfacc15 : 0xff9a44, 1.8, -6, 5, -24, 18, 6);                    // حافة غروب

  const pmrem = new THREE.PMREMGenerator(renderer);
  _envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  // تنظيف الهندسات والمواد المؤقتة (الملمس الناتج يملكه _envRT)
  envScene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return _envRT.texture;
}
```

**نقطة الدمج** — داخل `buildWorld` مباشرة بعد `state.scene = scene;` (سطر 2128):

```js
scene.environment = buildEnvironment(theme, renderer);
```

ثم اضبط الشدة لكل مادة. `envMapIntensity` رقم (uniform) — تغييره **لا يحتاج** `needsUpdate`:

```js
function tuneEnv(mat, intensity){
  if (mat && 'envMapIntensity' in mat) mat.envMapIntensity = intensity;
  return mat;
}
// أمثلة الاستخدام بعد إنشاء المواد:
tuneEnv(bodyMat, 1.25);        // طلاء السيارة
tuneEnv(glassMat, 2.0);        // الزجاج
tuneEnv(chromeMat, 1.8);       // الكروم
tuneEnv(gemMat, 2.2);          // الجواهر
// واجهات المباني (2267): tuneEnv(m, bucket.entry.metal > 0.4 ? 0.55 : 0.35)
// الأرض (2177): tuneEnv(gmat, 0.3)  |  الأسفلت (2211): tuneEnv(matV, 0.45)
```

### تحذيرات أداء صريحة
- **لا `CubeCamera` ولا `WebGLCubeRenderTarget`.** كل واحدة = رندر كامل للمشهد × 6 أوجه لكل تحديث. مع 30 سيارة هذا انتحار.
- **لا تعِد توليد البيئة كل إطار ولا عند كل سيارة.** مرة واحدة لكل عالم (أو عند تغيير الثيم فقط).
- **لا تعطِ كل مادة `envMap` ملمسًا خاصًا بها.** `scene.environment` واحد يتقاسمه الجميع = ذاكرة واحدة.
- عند استبدال البيئة داخل عالم قائم (لا يحدث عندنا حاليًا): `traverse` ثم `material.needsUpdate = true` لأن وجود envMap يدخل في مفتاح تجميع الـShader.
- `_envRT` ليس داخل المشهد، لذا `disposeScene` **لا** يتخلص منه — الحل موجود في بداية `buildEnvironment` (`_envRT.dispose()`).

---

## 3) P0-2 — إضاءة ثلاثية النقاط + ألوان غروب

### لماذا
اليوم المشهد مضاء بـ hemi + شمس واحدة. الوجه المظلّل من كل جسم يأخذ لون hemisphere فقط، فتفقد المجسمات عمقها.
الإضافة الكلاسيكية: **مفتاح** (الشمس، بظل) + **fill** ناعم معاكس بالضعف بلا ظل + **rim** خلفي يفصل الأجسام عن السماء.
مع الغروب يعطي الـrim حافة برتقالية/وردية على المباني والسيارات = «لقطة سينمائية» بتكلفة ضوءين اتجاهيين بلا ظلال.

### الكود الجاهز
داخل `buildWorld` بعد إعداد الشمس (بعد سطر 2139):

```js
/* ========== P0-2: fill + rim (بلا ظلال إطلاقًا) ========== */
const fill = new THREE.DirectionalLight(0x9fc0ff, 0.18);
fill.castShadow = false;
scene.add(fill, fill.target);

const rim = new THREE.DirectionalLight(0xffc38a, 0.25);
rim.castShadow = false;
scene.add(rim, rim.target);

state.fillLight = fill;
state.rimLight = rim;
```

ثم في `updateSky` **قبل `return`** (بعد سطر 2866) — وأضف متجهي المسح إلى سطر 2870:

```js
const _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(); // بجانب _v1.._v3 (سطر 2870)

// داخل updateSky:
if (state.fillLight){
  _v4.set(-sunDir.x, 0.9, -sunDir.z).normalize();
  state.fillLight.position.copy(focus).addScaledVector(_v4, 90);
  state.fillLight.target.position.copy(focus);
  state.fillLight.target.updateMatrixWorld();
  state.fillLight.intensity = (0.10 + 0.16 * clamp(elev + 0.15, 0, 1)) * (1 - night * 0.6);
  state.fillLight.color.setHex(0x9fc0ff).lerp(_v5.setHex(0xff9ecb), dusk * 0.75);
}
if (state.rimLight){
  _v4.set(-sunDir.x, 0.35, -sunDir.z).normalize();
  state.rimLight.position.copy(focus).addScaledVector(_v4, 80);
  state.rimLight.target.position.copy(focus);
  state.rimLight.target.updateMatrixWorld();
  state.rimLight.intensity = (0.18 + 0.40 * dusk) * (1 - night * 0.45);
  state.rimLight.color.setHex(0xffb36b).lerp(_v5.setHex(0x8fb4ff), night);
}
```

### ألوان الغروب (تعديلات صغيرة على `updateSky` بدل إعادة كتابته)
هذه «رقعة» فوق الأسطر 2815–2820 و2839–2844 الحالية — لا تلغِ منطق الشمس، بل تدفّئه:

```js
// بعد: state.scene.fog.far = lerp(theme.fogFar, 260, night);
// ضباب أفتح وأدفأ من السماء حتى لا يبدو الأفق جدارًا مسطحًا:
state.scene.fog.color.lerp(_c2.setHex(0xffb37a), dusk * (theme.buildingMode === 'night' ? 0.25 : 0.45));

// بعد: state.hemi.color.copy(...)
// أرض الهيميسفير تدفأ عند الغروب (اليوم لا تتغير أبدًا):
state.hemi.groundColor.copy(_c2.setHex(theme.hemiGround)).lerp(_c3.setHex(0x6b3f3a), dusk * 0.6);

// أعمق برتقالي لقرص الشمس وقت الغروب (بعد سطر 2843):
state.sunBall.material.color.setHex(0xfff0a8)
  .lerp(_c2.setHex(0xff9d4d), dusk)
  .lerp(_c3.setHex(0xff5a2a), Math.max(0, dusk - 0.55));
```

**لوحة الغروب المرجعية** (استخدمها كقيم للأضواء بدل الأرقام السابقة):

| اللحظة | سماء/أفق | ضباب | مفتاح (شمس) | fill | rim | hemi sky |
|---|---|---|---|---|---|---|
| نهار | أزرق الثيم | أزرق فاتح | أبيض دافئ | `0x9fc0ff` 0.18 | `0xffc38a` 0.18 | ألوان الثيم |
| غروب ذهبي | `0xff8a3d` | `0xffb37a` | `0xffb36b` | `0xff9ecb` 0.25 | `0xff7a3c` 0.45 | `0xffb98a` |
| ليل | `0x060a1e` | أزرق داكن | قمر `0x9db8ff` | `0x6d7dff` 0.10 | `0x8fb4ff` 0.15 | `0x2a3a6e` |

### تحذيرات أداء صريحة
- **الظل على المفتاح فقط.** `castShadow = true` على fill أو rim يعني خريطتي ظل إضافيتين كاملتين.
- لا ترفع عدد الأضواء الاتجاهية فوق 4 إجمالًا؛ كل ضوء يدخل حلقة الإضاءة في shader كل مادة مضاءة.
- **لا `PointLight` لكل مصباح شارع** (~150 مصباح × كل بكسل) — هذا يرجع في §12.
- استخدم متجهات مسح جاهزة (`_v4/_v5`)؛ لا تنشئ `Vector3`/`Color` داخل `updateSky` كل إطار.

---

## 4) P0-3 — تحسين ACES: تعريض متدرّج بدل رقم ثابت

### لماذا
ACES يضغط الإضاءة العالية ويبقي التفاصيل، لكن السلوك الحالي: 1.12 دايمًا، و1.57 ليلًا فقط للشخصية الليلية.
الغروب يستحق تعريضًا أعلى قليلًا (لون مشبع أدفأ)، والليل يحتاج رفعًا لئلا تصبح المدينة «حفرة سوداء»، **لكن** رفع التعريض
ليلًا مع انبعاث 2.65 (2848–2850) يجعل النوافذ بيضاء محروقة. الحل: منحنى تعريض + سقف للانبعاث.

### الكود
بدل السطر 2867:

```js
// منحنى تعريض: نهار 1.08 ← غروب 1.15 ← ليل 1.04 (+0.45 للشخصية الليلية)
const expo = 1.08 + dusk * 0.07 - night * 0.04 + (state.character === 'night' ? night * 0.45 : 0);
renderer.toneMappingExposure = expo;
```

وسقف الانبعاث بدل 2848–2850:

```js
const emisBase = theme.buildingMode === 'night' ? 1.0 : 0.08;
const emisVal = Math.min(1.7, emisBase + night * 1.15); // كان يصل 2.65 → أبيض محروق
for (const m of state.buildingMats) m.emissiveIntensity = emisVal;
```
> بدّل جزءًا من «ضوء» الانبعاث إلى توهّج sprites في §5 — يبدو أنقى تحت ACES.

### اختياري: تجربة AgX
إن كان build ثلاثي يحتوي `AgXToneMapping` (متاح من r160)، بدّله **مرة واحدة عند الإقلاع فقط**:

```js
// قبل أول render في animate() — لا تغيّره أثناء اللعب أبدًا
if ('AgXToneMapping' in THREE) renderer.toneMapping = THREE.AgXToneMapping;
```
AgX يحفظ تشبع الألوان الساطعة (النيون!) أفضل من ACES، لكنه «أميل للرمادي» في الإضاءة المتوسطة. جرّبه في عالم المدينة ليلًا.

### تحذيرات أداء صريحة
- **لا تغيّر `toneMapping` أثناء اللعب.** نوع الـTone mapping جزء من مفتاح برنامج الـShader ⇒ تغيير واحد = إعادة تجميع لكل مواد المشهد = تقطيع.
- `toneMappingExposure` رخيص جدًا (uniform) — لكن حافظ على الأرقام ضمن نطاق معقول (0.9–1.6) ولا تجعلها تتأرجح كل إطار.

---

## 5) P0-4 — ظلال ناعمة وصحيحة (بلا زيادة كلفة)

### لماذا
`PCFSoftShadowMap` مع خريطة 1024 وكاميرا ±95 يعطي **~18.5 سم لكل بكسل ظل** — ظلال مسننة على السيارة واللاعب.
و`normalBias = 0.4` (40 سم!) يزيح العيّنة بعيدًا جدًا فيظهر ظل «طائرًا» منفصلًا عن الأجسام الرقيقة.
تضييق الكاميرا إلى ±70 ورفع الجودة يدويًا إلى 2048 = ~6.8 سم/تكسيل، أي أنعم ثلاث مرات تقريبًا بنفس التكلفة.

### الكود
بدل الأسطر 2134–2138:

```js
const shadowRes = 1024;
sun.shadow.mapSize.set(shadowRes, shadowRes);
const SH = 70; // بدل 95: تكسيل أصغر = ظل أنعم فعليًا
sun.shadow.camera.left = -SH; sun.shadow.camera.right = SH;
sun.shadow.camera.top = SH;   sun.shadow.camera.bottom = -SH;
sun.shadow.camera.near = 20;  sun.shadow.camera.far = 320;
sun.shadow.camera.updateProjectionMatrix(); // إلزامي بعد تعديل الحدود
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.06; // كان 0.4
```

### تحذيرات أداء صريحة
- `shadow.radius` **لا يعمل** مع `PCFSoftShadowMap` (موثّق في three). نعومة الظل هنا = مساحة الكاميرا ÷ حجم الخريطة. لا تضيّع وقتك في ضبط radius.
- `mapSize` فوق 2048 = ~67 ميجابايت لعمق 4096² وتكلفة رندر ظل مضاعفة — لا.
- إن ظهر shadow acne على السيارة بعد تخفيض normalBias، ارفعه تدريجيًا (0.06 → 0.10) أو خفّض `bias` إلى `-0.0002`. لا ترجع لـ0.4.
- ظل السيارة «اللاصق» (blob shadow في `makeCar`، سطر 1750) يبقى — هو الذي يؤرض السيارة، وخريطة الظل للظل الحقيقي.
- على «خفيف»: `shadowRes 512` والكاميرا ±50 كافية وتبقى مقبولة.

---

## 6) P1-5 — توهّج انتقائي بدون Bloom (جواهر، نيوت، مصابيح، بوابات)

### لماذا
Bloom الحقيقي = تمريرات كاملة الدقة + blur + دمج = ×3–4 معدل تعبئة. بديله الصحيح: **بقع توهّج ناعمة additive** تُرسم كـSprite/Points
فقط على الأجسام التي تستحق (الجواهر، رأس المصباح، البوابة، فرار الشرطة) — نفس «إحساس» الـbloom على الأجسام المختارة بتكلفة بكسلية صغيرة.

### الكود الجاهز
قرب `makeCanvas` (نحو 964):

```js
/* ========== P1-5: توهّج انتقائي ========== */
let _glowTex = null;
function glowTexture(){
  if (_glowTex) return _glowTex;
  _glowTex = makeCanvas(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0.00, 'rgba(255,255,255,1)');
    grd.addColorStop(0.22, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.14)');
    grd.addColorStop(1.00, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
  return _glowTex;
}
// ملاحظة: لا تُخزّن مواد التوهّج عالميًا — disposeScene يتخلص من كل مواد المشهد عند إعادة البناء.
// خزّن الملمس فقط، وأنشئ المواد داخل كل عالم.

// نقاط توهّج كثيرة (مصابيح) = draw call واحد:
function glowPoints(positions, hex, size, opacity){
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: glowTexture(), color: hex, size, sizeAttenuation: true,
    transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 2;
  return { pts, mat };
}
```

**استخدام 1 — رؤوس المصابيح** (داخل كتلة `theme.lamps`، بعد سطر 2345):

```js
const lampPos = [];
spots.forEach(sp => lampPos.push(sp.x, groundY(sp.x, sp.z) + 5.45, sp.z));
const lampGlow = glowPoints(lampPos, 0xffd98a, 4.2, 0);
scene.add(lampGlow.pts);
state.lampSpriteMat = lampGlow.mat; // faded في updateSky
```
وفي `updateSky`: `if (state.lampSpriteMat) state.lampSpriteMat.opacity = night * 0.8;`

**استخدام 2 — الجواهر** (بعد إنشاء `gemMat` سطر 2637):

```js
const gemGlowMat = new THREE.SpriteMaterial({
  map: glowTexture(), color: 0xffcf5a, transparent: true, opacity: 0.55,
  blending: THREE.AdditiveBlending, depthWrite: false
});
// لكل جوهرة (داخل حلقة الإنشاء):
const gs = new THREE.Sprite(gemGlowMat);
gs.scale.setScalar(2.6);
gem.add(gs);
```
في حلقة الرسم (أو `updateSky`): `gemGlowMat.opacity = 0.42 + Math.sin(state.elapsed * 2.2) * 0.10;`

**استخدام 3 — بوابات السفر** (سطر 2669): أضف لكل حلقة `Sprite` سماوي `2.2` وحجم 7 مع نفس الملمس.
**استخدام 4 — سيارة اللاعب فقط**: شريطان أماميان وخلفيان (4 sprites) يُضافان عند ركوب السيارة — ليس لكل سيارة مرور.

### تحذيرات أداء صريحة
- **لا تضف توهّجًا لكل سيارة مرور.** كل sprite يغطي مساحة شاشة كاملة تقريبًا بالـoverdraw الإضافي؛ 30 سيارة × 4 = 120 طبقة فوق بعضها ليلًا = موت الموبايل.
- لا ترفع حجم التوهّج فوق ~8 وحدات على الجواهر/المصابيح؛ البقعة الأصغر تبدو أنقى وأرخص.
- `depthWrite: false` إلزامي، وإلا حجبت البقعة ما خلفها.
- لا تستخدم مواد توهّج منفصلة لكل كائن — مادة واحدة مشتركة لكل لون.

---

## 7) P1-6 — مواد PBR محسّنة (سيارات، كائنات، جواهر)

### لماذا
كل المواد Standard الآن. بعض أسطح اللعبة «بطل» أمام الكاميرا دائمًا (السيارة، الشخصية، الجوهرة) وتستحق ترقية،
بينما الأرض والمباني والأشجار لا تستحق. القاعدة: **Physical للبطل فقط، Standard للباقي**.

### الكود
**السيارات** — بدل 1719–1721:

```js
// طلاء: clearcoat للسيارات الرياضية فقط (الأغلى shader-wise)
const bodyMat = isSports
  ? new THREE.MeshPhysicalMaterial({
      color, metalness: 0.55, roughness: 0.20,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.35
    })
  : new THREE.MeshStandardMaterial({
      color, metalness: isPickup ? 0.35 : 0.50,
      roughness: isPickup ? 0.50 : 0.32, envMapIntensity: 1.15
    });

const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.45, roughness: 0.55, envMapIntensity: 0.6 });
const chromeMat   = new THREE.MeshStandardMaterial({ color: 0xd9e0ea, metalness: 0.98, roughness: 0.12, envMapIntensity: 1.8 });
const plateMat    = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, metalness: 0.1,  roughness: 0.45, envMapIntensity: 0.4 });
```

**الزجاج** — بدل 1702 (يُبقى معتمًا! السبب في التحذيرات):

```js
const glassMatShared = new THREE.MeshStandardMaterial({
  color: 0x0d1a26, metalness: 0.55, roughness: 0.06, envMapIntensity: 2.0
});
```

**الكائنات** — بدل مساعد `std` في 1453:

```js
const std = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({
  color: c, roughness: r, metalness: m,
  envMapIntensity: m > 0.3 ? 1.1 : 0.25 // معدن يعكس، فرو لا
});
```

**الجواهر** — بدل 2637 (مادة واحدة مشتركة بين الـ25 جوهرة، فالكلفة مرة واحدة):

```js
const gemMat = new THREE.MeshPhysicalMaterial({
  color: 0xfbbf24, metalness: 0.1, roughness: 0.04,
  clearcoat: 1.0, clearcoatRoughness: 0.03,
  emissive: 0xf59e0b, emissiveIntensity: 0.7, envMapIntensity: 2.2
});
```

**جدول الوصفات النهائي:**

| المجسم | النوع | metalness | roughness | clearcoat | envMapIntensity |
|---|---|---|---|---|---|
| طلاء رياضي | Physical | 0.55 | 0.20 | 1.0 / 0.06 | 1.35 |
| طلاء عادي | Standard | 0.50 | 0.32 | — | 1.15 |
| زجاج | Standard | 0.55 | 0.06 | — | 2.0 |
| كروم | Standard | 0.98 | 0.12 | — | 1.8 |
| جواهر | Physical | 0.10 | 0.04 | 1.0 / 0.03 | 2.2 |
| روبوت الكائنات | Standard | 0.75 | 0.35 | — | 1.1 |
| فرو/جلد | Standard | 0 | 0.85–0.95 | — | 0.25 |

### تحذيرات أداء صريحة
- **لا `transmission > 0` في `MeshPhysicalMaterial`.** يفعل رندرًا كاملًا إضافيًا للمشهد إلى `transmissionRenderTarget` كل إطار ثم blur. سيارات + مباني = كارثة.
- لا تجعل زجاج السيارة شفافًا فعليًا: طبقات الزجاج المبثوقة الأمامية والخلفية متراكبة ⇒ مشاكل ترتيب وميض. اللون الداكن + انعكاس البيئة يعطي إحساس الزجاج الحقيقي.
- `MeshPhysicalMaterial` على الأرض/المباني/الأشجار/السماء = هدر shader على مساحات شاشة ضخمة. البطل فقط.
- لا تنسخ مادة Physical لكل سيارة مرور بلا داعٍ؛ الأفضل مادة واحدة مشتركة لطلاء المرور لو أردت تقليل الحالة.

---

## 8) P1-7 — أرض وأسفلت أجمل (normal + roughness + anisotropy)

### لماذا
الأرض الآن صورة لون مسطحة 256² × 95 تكرار، بدون خريطة خشونة أو تضاريس دقيقة — تحت الشمس تبدو «ورق جدران».
الأسفلت كذلك: `roughness 0.95` ثابت لا يعكس شيئًا حتى ليلًا. توليد `normalMap` و`roughnessMap` من نفس الـcanvas الموجود
يعيد استخدام نفس الصورة (لا ذاكرة جديدة للون) ويكسب السطح عمقًا عند أي إضاءة.

### الكود
أضف قرب `makeCanvas` (بعد سطر 971):

```js
/* ========== P1-7: اشتقاق normal/roughness من canvas موجود ========== */
function normalMapFromTexture(tex, strength = 1.2){
  const cnv = tex.image, w = cnv.width, h = cnv.height;
  const src = cnv.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const lum = (x, y) => {
    x = (x + w) % w; y = (y + h) % h;
    const i = (y * w + x) * 4;
    return (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
    const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
    const i = (y * w + x) * 4;
    img.data[i]     = clamp(128 + dx * 100, 0, 255);
    img.data[i + 1] = clamp(128 - dy * 100, 0, 255);
    img.data[i + 2] = 255;
    img.data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // لا تضبط colorSpace هنا: خرائط الـNormal خطية (NoColorSpace)
  return t;
}

function roughnessMapFromTexture(tex, base = 0.9, variance = 0.2){
  const cnv = tex.image, w = cnv.width, h = cnv.height;
  const src = cnv.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  for (let i = 0; i < src.length; i += 4){
    const l = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
    const v = clamp(base + (l - 0.5) * variance, 0, 1) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function maxAniso(){ return Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
```

**الأرض** — بدل 2176–2177:

```js
const gtex = groundTexture(theme);
gtex.repeat.set(95, 95);
gtex.anisotropy = maxAniso();

const gNrm = normalMapFromTexture(gtex, 1.2); gNrm.repeat.copy(gtex.repeat);
const gRgh = roughnessMapFromTexture(gtex, 0.95, 0.22); gRgh.repeat.copy(gtex.repeat);

const gmat = new THREE.MeshStandardMaterial({
  map: gtex,
  normalMap: gNrm, normalScale: new THREE.Vector2(0.4, 0.4),
  roughnessMap: gRgh, roughness: 1, metalness: 0,
  envMapIntensity: 0.3
});
```
> إن بدت الحواف مقلوبة (إضاءة من الجهة الخطأ) اقلب `normalScale.y` إلى `-0.4`.

**الأسفلت** — بدل 2209–2212:

```js
const rtexV = roadTexture(theme.road); rtexV.repeat.set(1.4, 30);
const rtexH = roadTexture(theme.road); rtexH.repeat.set(30, 1.4);
[rtexV, rtexH].forEach(t => t.anisotropy = maxAniso());

const nV = normalMapFromTexture(rtexV, 1.8); nV.repeat.copy(rtexV.repeat);
const nH = normalMapFromTexture(rtexH, 1.8); nH.repeat.copy(rtexH.repeat);
const rV = roughnessMapFromTexture(rtexV, 0.9, 0.15); rV.repeat.copy(rtexV.repeat);
const rH = roughnessMapFromTexture(rtexH, 0.9, 0.15); rH.repeat.copy(rtexH.repeat);

const matV = new THREE.MeshStandardMaterial({
  map: rtexV, normalMap: nV, normalScale: new THREE.Vector2(0.6, 0.6),
  roughnessMap: rV, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.45,
  polygonOffset: true, polygonOffsetFactor: -1
});
const matH = new THREE.MeshStandardMaterial({
  map: rtexH, normalMap: nH, normalScale: new THREE.Vector2(0.6, 0.6),
  roughnessMap: rH, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.45,
  polygonOffset: true, polygonOffsetFactor: -1
});
state.roadMats = [matV, matH];
```

**أسفلت مبلل ليلًا** — في `updateSky`:

```js
if (state.roadMats) for (const m of state.roadMats){
  m.roughness = lerp(0.9, 0.32, night);
  m.envMapIntensity = lerp(0.35, 0.9, night);
}
```

### تحذيرات أداء صريحة
- **لا ترفع دقة الأرض/الطريق فوق 256².** تكرار 95× يعني أن أي تفصيل أصغر من تكسيل يتحول إلى moiré؛ anisotropy يحل المشي الزاوي، لا الدقة.
- **لا تضع normalMap على الـfar apron** (المستوى 1800²) — لا يُرى أصلاً.
- كل خريطة إضافية = ذاكرة GPU. الأرض والطريق فقط (2 لون + 2 normal + 2 roughness) مقبول؛ لا تعمّمها على 18 واجهة مبنى.
- لا تنشئ `CanvasTexture` جديدة كل إطار ولا في `updateSky` — مرة واحدة عند بناء العالم.

---

## 9) P1-8 — لمسات الواجهات (بدون ذاكرة إضافية)

### لماذا
الواجهات هي أكبر مساحة شاشة في المدينة، لكن إضافتها maps جديدة لكل من 18 مادة = ×2 ذاكرة ملمسات. الأذكى: استخدام ما لدينا أحسن.

### التعديلات
1. **Anisotropy** في `flushBuildings` (بعد 2265–2266):
```js
const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
t1.anisotropy = aniso; t2.anisotropy = aniso;
```
2. **شدّة البيئة** حسب معدن الواجهة (2267):
```js
const m = new THREE.MeshStandardMaterial({
  map: t1, emissiveMap: t2, emissive: 0xffffff,
  emissiveIntensity: theme.buildingMode === 'night' ? 1.35 : 0.12,
  roughness: 0.82, metalness: bucket.entry.metal,
  envMapIntensity: bucket.entry.metal > 0.4 ? 0.55 : 0.35
});
```
3. **لمعة زجاجية مرسومة** داخل النوافذ في `facadePool` (حيث تُرسم النوافذ): خط قُطري فاتح شفاف داخل كل نافذة —
تُرسم مرة واحدة في الملمس وتكلفتها صفر في التشغيل:
```js
g.save();
g.globalAlpha = 0.10;
const winGrad = g.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
winGrad.addColorStop(0, 'rgba(255,255,255,0.9)');
winGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
winGrad.addColorStop(1, 'rgba(180,220,255,0.45)');
g.fillStyle = winGrad;
g.fillRect(w.x, w.y, w.w, w.h * 0.5);
g.restore();
```
4. **سقف الانبعاث الليلي** موجود في §4 — لا تكرره.

### تحذيرات أداء صريحة
- لا تضف `normalMap`/`roughnessMap` لكل واجهة: 18 مادة × 256² × خريطتين إضافيتين ≈ 9 ميجابايت إضافية و18 shader أغلى على أكبر مساحة شاشة.
- تعديل `t1`/`t2` بعد `needsUpdate = true` مطلوب فقط عند تغيير الملمس نفسه؛ anisotropy يجب أن يُضبط قبل أول رفع للملمس للـGPU قدر الإمكان (أي قبل `needsUpdate`).

---

## 10) P2-9 — مياه فيزيائية + انزلاق

بدل 2196:

```js
const wmat = new THREE.MeshPhysicalMaterial({
  map: wtex, color: 0x2aa7bd, transparent: true, opacity: 0.86,
  roughness: 0.07, metalness: 0.0, envMapIntensity: 1.5,
  clearcoat: 1.0, clearcoatRoughness: 0.08
});
```

والتحريك في `updateSky`:

```js
if (state.waterMat && state.waterMat.map){
  state.waterMat.map.offset.x += dt * 0.012;
  state.waterMat.map.offset.y += dt * 0.007;
}
```

**تحذيرات:** لا `transmission` للمياه. ولا تزيح offset بسرعة >0.03/ثانية (يظهر «زحف» غير طبيعي). المياه مساحة شاشة كبيرة — Physical هنا مقبول لأنه سطح واحد فقط، لكن لا تعمّمه.

---

## 11) P2-10 / P2-11 — تفاصيل صغيرة وربط الجودة

### ظل تلامس ناعم للكائنات (P2-10)
أضف قبل `return rig` في `makeCreature` (نحو 1539+):

```js
// ظل تلامس رخيص بدل ظل خريطة لكل كائن
if (!makeCreature._blobTex){
  makeCreature._blobTex = makeCanvas(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(0,0,0,0.5)');
    grd.addColorStop(0.7, 'rgba(0,0,0,0.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
}
const blobR = kind === 'camel' ? 1.0 : kind === 'penguin' ? 0.45 : 0.65;
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(blobR * 2, blobR * 2),
  new THREE.MeshBasicMaterial({ map: makeCreature._blobTex, transparent: true, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; blob.renderOrder = 1;
group.add(blob);
```

### ربط منتَقي الجودة (P2-11)
بعد 3665:

```js
const QUALITY = {
  high: { env: 1.0, glow: true,  shadow: 2048, pr: 2.0 },
  med:  { env: 1.0, glow: true,  shadow: 1024, pr: 1.5 },
  low:  { env: 0.4, glow: false, shadow: 512,  pr: 1.0 },
};
$('#qualitySel').addEventListener('change', (e) => {
  const q = QUALITY[e.target.value] || QUALITY.med;
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.pr));
  if (state.sunLight){
    state.sunLight.shadow.mapSize.set(q.shadow, q.shadow);
    if (state.sunLight.shadow.map) { state.sunLight.shadow.map.dispose(); state.sunLight.shadow.map = null; }
  }
  if (state.lampSpriteMat) state.lampSpriteMat.visible = q.glow;
  state.scene?.traverse(o => {
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of mats) if ('envMapIntensity' in m && m.userData.baseEnv != null)
      m.envMapIntensity = m.userData.baseEnv * q.env;
  });
});
```
> عند ضبط `envMapIntensity` لأول مرة احفظ الأصل: `mat.userData.baseEnv = mat.envMapIntensity;`.

---

## 12) ما لا نفعله (تحذيرات صريحة)

| ❌ ممنوع | السبب بالأرقام |
|---|---|
| **Bloom / EffectComposer / UnrealBloomPass** | عدة تمريرات كاملة الدقة + blur. على 1080p يعني ~8 ملايين بكسل × 3–4 = هدر يعادل ثلاث renderات. البديل: §6 |
| **`transmission` في `MeshPhysicalMaterial`** | رندر كامل إضافي للمشهد كل إطار + سلسلة blur. سيارات + مباني + مياه = إطاران لكل إطار. لا |
| **`CubeCamera` انعكاسات حقيقية لكل سيارة/مبنى** | 6 رندرات للمشهد لكل تحديث لكل كاميرا. 30 سيارة = 180 رندرة. PMREM مرة واحدة يعطي 80% من الإحساس |
| **`PointLight`/`SpotLight` لكل مصباح شارع** | ~150 مصباحًا، وكل ضوء يدخل حلقة shader لكل بكسل على كل مادة مضاءة. الحد العملي هنا: 4 أضواء غير ظلية إجمالًا |
| **ظلال من fill/rim** | خريطتا ظل إضافيتان كاملتان لكل إطار. ظل واحد فقط |
| **`shadow.mapSize` 4096** | ~67 MB لعمق واحد + رندر ظل أثقل. 2048 هو السقف |
| **`pixelRatio` 3 افتراضيًا** | 9× بكسلات مقابل 1. «عالٍ» = 2 فقط عند اختيار المستخدم |
| **تغيير `renderer.toneMapping` أثناء اللعب** | إعادة تجميع shaders لكل المواد = تقطيع ثانٍ كامل |
| **`MeshPhysicalMaterial` على الأرض/المباني/الأشجار/السماء** | shader أثقل على أكبر مساحات الشاشة مقابل فرق لا يُرى |
| **رفع خامات الأرض/الطريق فوق 256²** | ذاكرة ×4 وتحسّن صفري مع تكرار 95× — anisotropy هو الحل |
| **`normalMap` بمساحة ألوان SRGB** | إضاءة خاطئة تمامًا. خرائط normal/roughness خطية دائمًا |
| **خريطة normal/roughness إضافية لكل واجهة مبنى** | 18 مادة × 2 خريطة ≈ 9 MB إضافية على أكبر مساحة شاشة. لا |
| **زجاج سيارة شفاف مع الطبقات المتراكبة** | وميض ترتيب (front + back extruded profile). أبقِه معتمًا لامعًا |
| **`material.needsUpdate = true` كل إطار** | إعادة تجميع shader متكررة. غيّر الأرقام (uniforms) لا الـdefines |
| **إنشاء `Color`/`Vector3` داخل `updateSky` كل إطار** | GC stutter. استخدم متجهات المسح الجاهزة |
| **توهّج sprites لكل سيارة مرور** | overdraw additive هائل ليلًا. السيارة البطلة فقط |

---

## 13) ترتيب الدمج المقترح + قائمة تحقق

**الدمج الآمن المرحلي:**
1. P0-4 (ظلال) → قِس → تأكد من عدم وجود acne.
2. P0-1 (envMap) → قِس → ستبدو السيارات والكروم مختلفة فورًا.
3. P0-2 (fill/rim) → P0-3 (ACES/تعريض) → لقطة غروب قبل/بعد.
4. P1-5 (توهّج) → P1-6 (مواد الأبطال).
5. P1-7 وP1-8 (الخامات) → P2-9 وP2-10.
6. P2-11 آخرًا (ربط الجودة).

**قائمة التحقق (QA):**
- [ ] FPS قبل/بعد على «متوسط» وعلى جهاز لمس واحد على الأقل.
- [ ] `renderer.info.memory.textures` و`geometries` قبل/بعد — لا ارتفاع غير مبرر.
- [ ] لا acne على سقف السيارات والعجلات بعد تغيير `normalBias`.
- [ ] الكروم يعكس البيئة فعلًا (لو لا: تحقق أن `scene.environment` غير null وأن المادة Standard/Physical).
- [ ] لا وميض z-fighting على الطرق (polygonOffset باقٍ).
- [ ] الأسفلت لا يصبح أسود ليلًا بعد تخفيض roughness (لازم envMap موجود أولًا).
- [ ] الغروب أجمل دون حرق أبيض في النوافذ (انبعاث ≤ 1.7).
- [ ] على «خفيف»: التوهّج مخفي، الظل 512، env 0.4، pixelRatio 1.
- [ ] ذاكرة: `_envRT` يُستبدل ولا يتراكم عند إعادة بناء العالم 5 مرات متتالية.

**الحصيلة المتوقعة:** نفس مسار الرسم الأمامي الواحد الحالي تقريبًا (بضعة draw calls إضافية للتوهّج، وضوءان اتجاهيان بلا ظل، وخريطتا ملمس)، مع فرق بصري من «لعبة ويب مسطحة» إلى «مشهد سينمائي» — خصوصًا على السيارات والزجاج والكروم والجواهر وقت الغروب.
