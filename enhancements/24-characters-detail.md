# 24 — تفاصيل الشخصيات والحركات: `makeHumanoid` / `animateHumanoid` v2

> **وكيل 4/10** — وثيقة مقترحات فقط. **لم يُعدَّل `index.html`.** كل ما هنا جاهز للدمج يدويًا.
>
> **مهم:** الملف يُحرَّر من عدة وكلاء في نفس الوقت، وأرقام الأسطر تتغير باستمرار. لا تعتمد على الأرقام، اعتمد على **أسماء الدوال والمقاطع**:
> `/* ---------------- Humanoid ---------------- */`، `function makeHumanoid`، `function animateHumanoid`، `/* ----- player ----- */`، `function updatePlayerFoot`، `function updatePeds`، `function buildWorld`.
>
> **الواجهة محفوظة حرفيًا:** `makeHumanoid` ما زالت تُرجع `{group, body, legL, legR, armL, armR, headG}`. الحقول الإضافية (`kneeL`, `kneeR`, `elbowL`, `elbowR`, `cape`, `capeMid`) اختيارية ومحمية دائمًا بـ `if`، فلا ينكسر أي كود قديم.

---

## 0) خط الأساس الحالي (متحقق من الكود)

| العنصر | الوضع الحالي |
|---|---|
| `makeHumanoid(shirt, pants, skinTone, capColor)` | ~10 مجسمات: ساقان (مكعب) + حذاءان + جذع كبسولة + ذراعان + كفّان كرويان + رأس كرة + قبعة قبة + حافة |
| المواد | 5 مواد جديدة **لكل نداء**: قميص، بنطال، جلد، حذاء، قبعة — أي 20 مارًا = ~100 مادة |
| الهندسات | كل طرف `BoxGeometry` جديد مترجم، والرأس كرة 18×14، ولا يوجد أي كاش |
| الوجه | لا شيء: لا عيون ولا حاجبان ولا فم |
| الشعر / غطاء الرأس | قبعة واحدة فقط (قبة + حافة) بلون القميص إن لم يُمرَّر `capColor` |
| الملابس | طبقة واحدة: الجذع = القميص، الأرجل = البنطال |
| الأيدي | كرة واحدة للكف، بلا أصابع |
| `animateHumanoid(h, phase, amp)` | بندول بسيط: ساقان ±، ذراعان ±، ورفع الجسم بـ `|cos|` |
| الوقوف الخامل | في `updatePlayerFoot` فقط: هزّة ذراعين صغيرة فوق الدالة + `body.position.y` |
| القفز / الانزلاق | لا وضعية خاصة في `animateHumanoid`؛ الانزلاق مجرد دفع أفقي في الفيزياء |
| العباءة | تُبنى في كتلة اللاعب فقط للطائر، قطعة واحدة، وتُحرَّك بسطر واحد في `updatePlayerFoot` عبر `P.cape` |
| المارة | يستخدمون نفس `makeHumanoid` بلا `capColor` ولا شعر ولا ملامح |

**الخلاصة:** الشكل الحالي وظيفي لكنه «دمية عصي». الفرق بين الأبطال الستة يكاد يكون لونيًا فقط، والحركة بندول لا تعرف الوقوف ولا الهواء ولا الانزلاق.

---

## 1) الأهداف والمبادئ

1. **لا كسر للواجهة:** الحقول السبعة القديمة تبقى موجودة دائمًا. كل حقل جديد اختياري.
2. **تفاصيل للبطل، خفة للمارة:** `makeHumanoid` تخدم اللاعب والمارة، لذلك فيها مستويان: `level 2` للبطل الخارق بتفاصيل الوجه والملابس والأصابع والإكسسوارات، و`level 1` للمار (ملامح مبسطة، بلا ركبة/كوع/حزام).
3. **أجزاء قليلة لا رسومات كثيرة:** كل التفاصيل الصغيرة (العيون، الحاجبان، الفم، الأصابع، الحذاء المشدود…) تُبنى كقطع ثم تُدمج في مجسم واحد لكل مادة بـ `mergeGeometries` (مستوردة أصلًا في الملف).
4. **مواد مشتركة:** كاش مواد واحد: نفس اللون = نفس `MeshStandardMaterial` عبر كل الشخصيات والمارة.
5. **هندسات مشتركة:** كاش هندسات مدمجة: رأس المار يُبنى مرة واحدة ويُشارك بين 20 مارًا، وكذلك اليد والحذاء والقبعة.
6. **صفر تخصيص في كل إطار:** `animateHumanoid` تعمل بأرقام فقط، بلا `new Vector3` أو `new Euler`.
7. **توافق مع `disposeScene`:** الكاش يجب أن يُفرَّغ عند إعادة بناء العالم، لأن `disposeScene()` تتخلص من كل هندسة ومادة في المشهد.
8. **تعليقات عربية** داخل الكود.

---

## 2) عقد الواجهة (لا يتغير)

| الحقل | النوع | مطلوب | الاستخدام |
|---|---|---|---|
| `group` | `THREE.Group` | ✅ | يُضاف للمشهد، ويُحرَّك `rotation.y` |
| `body` | `THREE.Group` | ✅ | كل الجسم: يُحرَّك `position.y` و`rotation.x/y` |
| `legL` / `legR` | `THREE.Group` | ✅ | محور الفخذ، يُدار `rotation.x` |
| `armL` / `armR` | `THREE.Group` | ✅ | محور الكتف، يُدار `rotation.x/z` |
| `headG` | `THREE.Group` | ✅ | الرأس: يُدار `rotation.x/y` |
| `kneeL` / `kneeR` | `THREE.Group \| null` | اختياري | مفصل الركبة (`level 2` فقط) |
| `elbowL` / `elbowR` | `THREE.Group \| null` | اختياري | مفصل الكوع (`level 2` فقط) |
| `cape` | `THREE.Group \| null` | اختياري | جذر العباءة — يبقى حقل `P.cape` صالحًا |
| `capeMid` | `THREE.Group \| null` | اختياري | القطعة السفلية للعباءة للرفرفة |

> أي كود قديم يقرأ `h.legL.rotation.x` أو `P.body.position.y` سيعمل كما هو. وأي كود يفحص `P.cape` سيجد `THREE.Group` أو `null`.

---

## 3) مستويات التفاصيل وميزانية الأجزاء

| الجزء | المار (`level 1`) | البطل (`level 2`) |
|---|---|---|
| الرأس/الوجه | رأس مدمج + عينان داكنتان + قبعة | رأس + فك + أنف + أذنان + رقبة، بياض عيون + قزحية (أو توهج)، حاجبان، فم |
| الشعر | لا (تحت القبعة) | حسب البطل: قصير / متشعع / ضفيرة / لا شيء |
| غطاء الرأس | قبعة | قبعة / عصابة / نظارات / سماعة / قناع الليل |
| الجذع | كبسولة قميص + حوض | + سترة مفتوحة + حزام + إبزيم + شعار متوهج + حقيبة |
| الأذرع | كم واحد + كف كروي | عضد + كوع + ساعد + كف وأصابع مدمجة |
| الأرجل | ساق واحدة + حذاء | فخذ + ركبة + ساق + حذاء مفصّل |
| العباءة | — | للطائر فقط: قطعتان ترفرفان |

**عدد المجسمات (draw calls) لكل مجسم بشري:**

| | الحالي | المقترح |
|---|---|---|
| المار | ~10–12 | ~14 (زيادة جزئية فقط) |
| البطل | ~10 + إكسسوارات | ~28–31 مرة واحدة عند بناء العالم |

مع 20 مارًا كحد أقصى: ‎~280 مقابل ‎~240 اليوم — فرق صغير لأن كل مار يشترك في نفس هندسات الرأس واليد والحذاء والقبعة، وفي نفس المواد حسب اللون.

---

## 4) الأدوات المشتركة + جدول مظهر الأبطال

يُضاف هذا **قبل** `makeHumanoid` مباشرة (بعد تعليق `/* ---------------- Humanoid ---------------- */`):

```js
/* ============================================================
   [24] أدوات بناء الإنسان v2
   الهف: تفاصيل أكثر بنفس عدد المواد والهندسات عبر كاش مشترك.
   ملاحظة: mergeGeometries مستوردة أصلًا أعلى الملف.
============================================================ */
const HUM_MAT_CACHE = new Map();   // لون|خشونة|معدن|توهج → مادة واحدة
const HUM_GEO_CACHE = new Map();   // مفتاح الشكل → هندسة مدمجة واحدة

function humMat(color, rough = 0.8, metal = 0, emissive = null, emiInt = 2){
  const key = color + '|' + rough + '|' + metal + '|' + (emissive ?? 0) + '|' + (emissive ? emiInt : 0);
  let m = HUM_MAT_CACHE.get(key);
  if(!m){
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if(emissive){ m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emiInt; }
    HUM_MAT_CACHE.set(key, m);
  }
  return m;
}

/* يبني الهندسة مرة واحدة لكل مفتاح. build يملأ مصفوفة القطع المؤقتة. */
function humGeo(key, build){
  let g = HUM_GEO_CACHE.get(key);
  if(!g){
    const parts = [];
    build(parts);
    if(parts.length === 1){
      g = parts[0];
    } else if(parts.length > 1){
      g = mergeGeometries(parts, false);
      for(const p of parts) p.dispose();   // القطع المؤقتة انتهت بعد الدمج
    }
    if(g) HUM_GEO_CACHE.set(key, g);
  }
  return g;
}

/* قطعة مكعب مؤقتة تُدفع لقائمة الدمج */
function humBox(list, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0){
  const g = new THREE.BoxGeometry(w, h, d);
  if(rx || ry || rz){
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  }
  g.translate(x, y, z);
  list.push(g);
}

/* قطعة كرة مؤقتة (مقاطع منخفضة للأجزاء الصغيرة) */
function humBall(list, r, x, y, z, sx = 1, sy = 1, sz = 1, ws = 8, hs = 6){
  const g = new THREE.SphereGeometry(r, ws, hs);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  list.push(g);
}

/* مجسم جاهز داخل مجموعة مع تحكم بالظل */
function humMesh(parent, geo, mat, x = 0, y = 0, z = 0, shadow = false){
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

/* disposeScene() يتخلص من كل هندسة ومادة في المشهد عند إعادة البناء،
   لذلك يجب تفريغ الكاش معه وإلا أعدنا استخدام كائنات مُطلَقة للذاكرة. */
function clearHumanoidCaches(){
  HUM_MAT_CACHE.clear();
  HUM_GEO_CACHE.clear();
}

/* ============================================================
   مظهر كل بطل: يُقرأ فقط عندما يُمرَّر look = مفتاح الشخصية.
   أي حقل ناقص = افتراضي آمن (بلا إكسسوار).
============================================================ */
const HERO_LOOK = {
  hero: {   // المغامر: قبعة صفراء، شعر قصير، سترة جلدية، حقيبة، نجمة صدر
    hair:'short', hairColor:0x3b2a1a, hat:'cap', hatColor:0xf5b942,
    jacket:0x8a6b42, belt:0x5b4632, buckle:0xf5b942,
    emblem:'star', emblemColor:0xf5b942,
    backpack:'leather', boot:0x2f2a25, glove:false,
  },
  runner: { // العدّاء: عصابة رأس، شعر متشعع، نعل متوهج، برق صدر
    hair:'spiky', hairColor:0x14532d, hat:'band', hatColor:0xfacc15,
    jacket:0x16a34a, belt:0xfacc15, buckle:0x14532d,
    emblem:'bolt', emblemColor:0xfacc15, soleGlow:0x22c55e,
    boot:0x14532d, glove:true,
  },
  acrobat:{ // البهلوان: نظارات، ضفيرة بنفسجية، حقيبة دفعات، كرتا طاقة
    hair:'ponytail', hairColor:0x7e22ce, hat:'goggles', hatColor:0xfacc15,
    jacket:0xdb2777, belt:0xf97316, buckle:0xfacc15,
    emblem:'orbs', emblemColor:0x22d3ee,
    backpack:'jet', boot:0x581c87, glove:true,
  },
  magnet: { // المغناطيس: سماعة تقنية، حقيبة مغناطيسية بهوائي متوهج
    hair:'short', hairColor:0x111827, hat:'headset', hatColor:0x22d3ee,
    jacket:0x1d4ed8, belt:0x1e3a8a, buckle:0x22d3ee,
    emblem:'magnet', emblemColor:0x22d3ee,
    backpack:'magnet', boot:0x1e3a8a, glove:true,
  },
  flyer:  { // الطائر: نظارات طيران، شعر متشعع، عباءة قطعتين
    hair:'spiky', hairColor:0x111827, hat:'goggles', hatColor:0x7f1d1d,
    jacket:0xb91c1c, belt:0xf97316, buckle:0xfacc15,
    emblem:'wing', emblemColor:0xf97316,
    cape:0xb91c1c, boot:0x111827, glove:true,
  },
  night:  { // سيد الليل: قناع رأس ووشاح، عينان متوهجتان، هلال صدر
    hair:'none', hat:'cowl', hatColor:0x0f172a,
    jacket:0x111827, belt:0x0f172a, buckle:0x7dd3fc,
    emblem:'moon', emblemColor:0x7dd3fc, eyeGlow:0x22d3ee,
    boot:0x0f172a, glove:true,
  },
};
```

---

## 5) `makeHumanoid` v2 — الكود الكامل

> استبدل الدالة الحالية كلها (من `function makeHumanoid` حتى قوسها الأخير قبل `function animateHumanoid`). التوقيع يبقى متوافقًا: `capColor` اختياري، و`look` بارامتر خامس اختياري.

```js
/* ============================================================
   [24] الإنسان v2 — تفاصيل أغنى بنفس الواجهة القديمة:
   {group, body, legL, legR, armL, armR, headG}
   level 2 = بطل بكامل التفاصيل، level 1 = مار مبسّط.
============================================================ */
function makeHumanoid(shirt, pants, skinTone = 0xe8b48c, capColor = null, look = null){
  const hero = (look && HERO_LOOK[look]) || null;
  const level = hero ? 2 : 1;

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  /* ---------- مواد (كلها من الكاش: نفس اللون = نفس المادة) ---------- */
  const matShirt = humMat(shirt, 0.78);
  const matPants = humMat(pants, 0.86);
  const matSkin  = humMat(skinTone, 0.65);
  const matBoot  = humMat(hero ? hero.boot : 0x23272f, 0.6, 0.05);
  const matHair  = humMat(hero ? hero.hairColor : 0x2a2018, 0.9);
  const matGlove = humMat(hero && hero.glove ? (hero.gloveColor ?? pants) : 0x1b1e26, 0.7);
  const matDark  = humMat(0x1b1e26, 0.7);

  /* هندستان أساسيتان مشتركتان لكل المجسمات (لا بناء لكل ذراع) */
  const G_BOX  = humGeo('hum:unit:box',  l => humBox(l, 1, 1, 1));
  const G_BALL = humGeo('hum:unit:ball', l => humBall(l, 1, 0, 0, 0));

  /* ---------- الأرجل ---------- */
  function makeLeg(side){
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.17, 0.98, 0);
    body.add(pivot);

    if(level === 1){
      /* مار: ساق واحدة + حذاء = مجسمان فقط */
      const leg = humMesh(pivot, G_BOX, matPants, 0, -0.45, 0, true);
      leg.scale.set(0.22, 0.9, 0.23);
      const boot = humMesh(pivot, G_BOX, matBoot, 0, -0.9, 0.05, true);
      boot.scale.set(0.25, 0.14, 0.36);
      return pivot;
    }

    /* بطل: فخذ + مفصل ركبة + ساق + حذاء مفصّل (أجزاء الشكل مدمجة) */
    const thigh = humMesh(pivot, G_BOX, matPants, 0, -0.24, 0, true);
    thigh.scale.set(0.22, 0.48, 0.23);

    const knee = new THREE.Group();
    knee.position.y = -0.47;
    pivot.add(knee);

    const shin = humMesh(knee, G_BOX, matPants, 0, -0.21, 0, true);
    shin.scale.set(0.2, 0.42, 0.21);

    const bootGeo = humGeo('hum:boot:hero', l => {
      humBox(l, 0.25, 0.13, 0.34, 0, -0.40, 0.05);    // جسم الحذاء
      humBox(l, 0.25, 0.10, 0.14, 0, -0.34, 0.20);    // مقدمة الحذاء
      humBox(l, 0.27, 0.05, 0.36, 0, -0.475, 0.05);   // النعل
      humBox(l, 0.22, 0.05, 0.05, 0, -0.30, 0.10);    // رباط
    });
    if(bootGeo) humMesh(knee, bootGeo, matBoot, 0, 0, 0, true);

    pivot.userData.knee = knee;   // يُقرأ اختياريًا: kneeL/kneeR
    return pivot;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);

  /* ---------- الأذرع ---------- */
  function makeArm(side){
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 1.6, 0);
    body.add(pivot);

    if(level === 1){
      /* مار: كم واحد + كف مغلق */
      const arm = humMesh(pivot, G_BOX, matShirt, 0, -0.3, 0, true);
      arm.scale.set(0.17, 0.56, 0.18);
      const hand = humMesh(pivot, G_BALL, matSkin, 0, -0.64, 0);
      hand.scale.set(0.09, 0.1, 0.09);
      return pivot;
    }

    /* بطل: عضد + كوع + ساعد + كف وأصابع مبسطة مدمجة */
    const upper = humMesh(pivot, G_BOX, matShirt, 0, -0.18, 0, true);
    upper.scale.set(0.17, 0.38, 0.18);

    const elbow = new THREE.Group();
    elbow.position.y = -0.37;
    pivot.add(elbow);

    const fore = humMesh(elbow, G_BOX, hero.glove ? matGlove : matSkin, 0, -0.15, 0, true);
    fore.scale.set(0.14, 0.3, 0.15);

    /* الكف والأصابع تُدمج كلها في مجسم واحد لكل يد */
    const handGeo = humGeo('hum:hand:' + side, l => {
      humBox(l, 0.14, 0.13, 0.09, 0, -0.36, 0.01);                    // الكف
      humBox(l, 0.032, 0.10, 0.05, -0.047, -0.45, 0.02);               // إصبع
      humBox(l, 0.032, 0.12, 0.05,  0,     -0.46, 0.02);               // إصبع أطول
      humBox(l, 0.032, 0.10, 0.05,  0.047, -0.45, 0.02);               // إصبع
      humBox(l, 0.035, 0.09, 0.05, side * 0.082, -0.37, 0.02, 0, 0, side * 0.55); // إبهام
    });
    if(handGeo) humMesh(elbow, handGeo, hero.glove ? matGlove : matSkin, 0, 0, 0);

    pivot.userData.elbow = elbow;  // يُقرأ اختياريًا: elbowL/elbowR
    return pivot;
  }
  const armL = makeArm(-1), armR = makeArm(1);

  /* ---------- الجذع والملابس ---------- */
  humMesh(body, humGeo('hum:torso', l => {
    const g = new THREE.CapsuleGeometry(0.33, 0.42, 4, 12);
    g.scale(1, 1, 0.72);
    l.push(g);
  }), matShirt, 0, 1.32, 0, true);

  /* حوض/شورت يغطي أعلى الأرجل */
  const hips = humMesh(body, G_BOX, matPants, 0, 0.96, 0, true);
  hips.scale.set(0.5, 0.22, 0.32);

  /* حزام */
  const beltGeo = humGeo('hum:belt:' + level, l => { humBox(l, 0.62, 0.09, 0.4, 0, 1.04, 0); });
  if(beltGeo) humMesh(body, beltGeo, humMat(hero ? hero.belt : 0x2a2d35, 0.55, 0.15), 0, 0, 0);

  /* إبزيم: للبطل فقط (للمار يُدمج لون الحزام نفسه) */
  if(level === 2){
    const buckle = humMesh(body, G_BOX, humMat(hero.buckle, 0.4, 0.5), 0, 1.04, 0.205);
    buckle.scale.set(0.11, 0.09, 0.03);
  }

  /* سترة مفتوحة فوق القميص (البطل فقط) */
  if(hero && hero.jacket){
    const jm = humMat(hero.jacket, 0.72);
    const jg = humGeo('hum:jacket:' + look, l => {
      humBox(l, 0.17, 0.52, 0.07, -0.19, 1.36, 0.2, 0, 0,  0.18);  // ياقة يسرى
      humBox(l, 0.17, 0.52, 0.07,  0.19, 1.36, 0.2, 0, 0, -0.18);  // ياقة يمنى
      humBox(l, 0.54, 0.6, 0.1,     0,    1.34, -0.21);            // ظهر السترة
    });
    if(jg) humMesh(body, jg, jm, 0, 0, 0, true);
  }

  /* شعار الصدر المتوهج */
  if(hero && hero.emblem){
    const eg = humGeo('hum:emblem:' + look, l => {
      switch(hero.emblem){
        case 'star':
          humBox(l, 0.035, 0.18, 0.03, 0, 1.43, 0.25, 0, 0,  0.55);
          humBox(l, 0.035, 0.18, 0.03, 0, 1.43, 0.25, 0, 0, -0.55);
          break;
        case 'bolt':
          humBox(l, 0.055, 0.17, 0.03,  0.03, 1.45, 0.25, 0, 0, 0.45);
          humBox(l, 0.055, 0.17, 0.03, -0.02, 1.31, 0.25, 0, 0, 0.45);
          break;
        case 'orbs':
          humBall(l, 0.065, -0.1, 1.43, 0.25);
          humBall(l, 0.065,  0.1, 1.39, 0.25);
          break;
        case 'magnet':
          humBox(l, 0.07, 0.14, 0.03, -0.07, 1.41, 0.25);
          humBox(l, 0.07, 0.14, 0.03,  0.07, 1.41, 0.25);
          humBox(l, 0.21, 0.07, 0.03, 0, 1.345, 0.25);
          break;
        case 'wing':
          humBox(l, 0.22, 0.05, 0.03, -0.09, 1.42, 0.25, 0, 0,  0.35);
          humBox(l, 0.22, 0.05, 0.03,  0.09, 1.42, 0.25, 0, 0, -0.35);
          break;
        case 'moon':
          humBox(l, 0.04, 0.15, 0.03, 0, 1.4, 0.25);
          humBox(l, 0.1, 0.035, 0.03, 0.04, 1.46, 0.25);
          humBox(l, 0.1, 0.035, 0.03, 0.04, 1.34, 0.25);
          break;
      }
    });
    if(eg) humMesh(body, eg, humMat(hero.emblemColor, 0.45, 0.2, hero.emblemColor, 1.8), 0, 0, 0);
  }

  /* الحقائب والإكسسوارات الخلفية */
  if(hero && hero.backpack){
    if(hero.backpack === 'leather'){
      const g = humGeo('hum:pack:leather', l => {
        humBox(l, 0.44, 0.5, 0.2, 0, 1.3, -0.3);
        humBox(l, 0.3, 0.16, 0.08, 0, 1.18, -0.42);
      });
      if(g) humMesh(body, g, humMat(0x8a6b42, 0.85), 0, 0, 0, true);
    } else if(hero.backpack === 'jet'){
      const g = humGeo('hum:pack:jet', l => {
        humBox(l, 0.42, 0.44, 0.18, 0, 1.32, -0.3);
        humBox(l, 0.12, 0.2, 0.1, -0.16, 1.1, -0.32);
        humBox(l, 0.12, 0.2, 0.1,  0.16, 1.1, -0.32);
      });
      if(g) humMesh(body, g, humMat(0xf97316, 0.5, 0.3), 0, 0, 0, true);
      const orb = humMesh(body, G_BALL, humMat(0x22d3ee, 0.3, 0, 0x22d3ee, 2.2), 0.16, 1.12, -0.4);
      orb.scale.setScalar(0.09);
    } else if(hero.backpack === 'magnet'){
      const g = humGeo('hum:pack:magnet', l => { humBox(l, 0.46, 0.56, 0.22, 0, 1.34, -0.3); });
      if(g) humMesh(body, g, humMat(0x2563eb, 0.5, 0.35), 0, 0, 0, true);
      const ant = humMesh(body, G_BOX, humMat(0x1e3a8a, 0.4, 0.6), 0.15, 1.78, -0.3);
      ant.scale.set(0.03, 0.3, 0.03);
      const tip = humMesh(body, G_BALL, humMat(0x22d3ee, 0.3, 0, 0x22d3ee, 2.4), 0.15, 1.95, -0.3);
      tip.scale.setScalar(0.07);
    }
  }

  /* ---------- العباءة (الطائر فقط): قطعتان حتى ترفرف ---------- */
  let cape = null, capeMid = null;
  if(hero && hero.cape){
    const cm = humMat(hero.cape, 0.92);
    cape = new THREE.Group();
    cape.position.set(0, 1.62, -0.26);
    body.add(cape);
    const seg1 = humMesh(cape, G_BOX, cm, 0, -0.2, 0, true);
    seg1.scale.set(0.62, 0.42, 0.05);
    capeMid = new THREE.Group();
    capeMid.position.y = -0.4;
    cape.add(capeMid);
    const seg2 = humMesh(capeMid, G_BOX, cm, 0, -0.26, 0, true);
    seg2.scale.set(0.7, 0.52, 0.045);
  }

  /* ---------- الرأس والوجه ---------- */
  const headG = new THREE.Group();
  headG.position.y = 1.78;
  body.add(headG);

  /* الجمجمة + الفك + الأنف + الأذنان + الرقبة: مجسم واحد */
  const headGeo = humGeo('hum:head:' + level, l => {
    humBall(l, 0.27, 0, 0.2, 0, 1, 1.02, 0.94, 14, 10);   // الجمجمة
    humBall(l, 0.1, 0, 0.05, 0.03, 1.1, 0.62, 1);          // الفك والذقن
    humBox(l, 0.075, 0.1, 0.09, 0, 0.17, 0.235);           // الأنف
    humBall(l, 0.05, -0.255, 0.19, 0, 0.55, 1, 0.8);       // الأذن اليسرى
    humBall(l, 0.05,  0.255, 0.19, 0, 0.55, 1, 0.8);       // الأذن اليمنى
    humBox(l, 0.1, 0.16, 0.1, 0, -0.03, 0);                // الرقبة
  });
  if(headGeo) humMesh(headG, headGeo, matSkin, 0, 0, 0, true);

  /* العيون: للمار نقطة داكنة، وللبطل بياض + قزحية أو توهج */
  const eyeGlow = hero && hero.eyeGlow;
  if(level === 1){
    const eg = humGeo('hum:ped:eyes', l => {
      humBall(l, 0.032, -0.095, 0.235, 0.252);
      humBall(l, 0.032,  0.095, 0.235, 0.252);
    });
    if(eg) humMesh(headG, eg, matDark, 0, 0, 0);
  } else {
    const wg = humGeo('hum:hero:eyeW', l => {
      humBall(l, 0.055, -0.095, 0.235, 0.235, 1, 1, 0.5);
      humBall(l, 0.055,  0.095, 0.235, 0.235, 1, 1, 0.5);
    });
    if(wg) humMesh(headG, wg, humMat(0xf7f3ea, 0.35), 0, 0, 0);

    const ig = humGeo('hum:hero:eyeI:' + (eyeGlow || 'dark'), l => {
      humBall(l, 0.028, -0.095, 0.232, 0.262);
      humBall(l, 0.028,  0.095, 0.232, 0.262);
    });
    if(ig) humMesh(headG, ig, eyeGlow ? humMat(eyeGlow, 0.3, 0, eyeGlow, 2.6) : humMat(0x23262e, 0.35), 0, 0, 0);

    /* الحاجبان */
    const bg = humGeo('hum:hero:brows', l => {
      humBox(l, 0.09, 0.024, 0.03, -0.095, 0.3, 0.245, 0, 0,  0.14);
      humBox(l, 0.09, 0.024, 0.03,  0.095, 0.3, 0.245, 0, 0, -0.14);
    });
    if(bg) humMesh(headG, bg, matHair, 0, 0, 0);

    /* الفم */
    const mouth = humMesh(headG, G_BOX, humMat(0x8f4b45, 0.6), 0, 0.115, 0.245);
    mouth.scale.set(0.1, 0.02, 0.02);
  }

  /* ---------- الشعر ---------- */
  if(level === 2){
    const hairStyle = hero.hair;
    const hg = humGeo('hum:hair:' + look, l => {
      if(hairStyle === 'short'){
        humBall(l, 0.282, 0, 0.245, -0.03, 1, 0.7, 0.96);
      } else if(hairStyle === 'spiky'){
        humBall(l, 0.278, 0, 0.25, -0.03, 1, 0.62, 0.94);
        humBox(l, 0.06, 0.16, 0.06, -0.12, 0.44, -0.02, 0.2, 0, -0.35);
        humBox(l, 0.06, 0.2,  0.06,  0,    0.47, -0.04, 0.25, 0, 0.05);
        humBox(l, 0.06, 0.15, 0.06,  0.12, 0.44, -0.02, 0.2, 0, 0.4);
      } else if(hairStyle === 'ponytail'){
        humBall(l, 0.282, 0, 0.245, -0.03, 1, 0.7, 0.96);
        humBox(l, 0.12, 0.3, 0.1, 0, 0.24, -0.3, 0.35, 0, 0);
      }
    });
    if(hg) humMesh(headG, hg, matHair, 0, 0, 0);
  }

  /* ---------- غطاء الرأس ---------- */
  const hatStyle = hero ? hero.hat : 'cap';
  const hatColor = hero ? (hero.hatColor ?? capColor ?? shirt) : (capColor ?? shirt);
  const hatGeo = humGeo('hum:hat:' + (hero ? look : 'ped'), l => {
    if(hatStyle === 'cap'){
      /* قبة أعلى من العيون حتى لا تحجب الوجه الجديد + حافة أمامية */
      const dome = new THREE.SphereGeometry(0.29, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45);
      dome.translate(0, 0.25, 0);
      l.push(dome);
      humBox(l, 0.34, 0.05, 0.3, 0, 0.3, 0.3);
    } else if(hatStyle === 'band'){
      const ring = new THREE.CylinderGeometry(0.285, 0.285, 0.09, 14, 1, true);
      ring.translate(0, 0.33, 0);
      l.push(ring);
    } else if(hatStyle === 'goggles'){
      humBox(l, 0.5, 0.06, 0.06, 0, 0.36, 0.19);           // شريط النظارة
      const lens = new THREE.TorusGeometry(0.055, 0.018, 5, 10);
      const l1 = lens.clone(); l1.translate(-0.1, 0.37, 0.245); l.push(l1);
      const l2 = lens.clone(); l2.translate( 0.1, 0.37, 0.245); l.push(l2);
      lens.dispose();
    } else if(hatStyle === 'headset'){
      humBox(l, 0.5, 0.05, 0.05, 0, 0.33, 0.12);           // قوس علوي
      humBox(l, 0.05, 0.1, 0.1, -0.27, 0.2, 0);            // سماعة يسرى
      humBox(l, 0.05, 0.1, 0.1,  0.27, 0.2, 0);            // سماعة يمنى
      humBox(l, 0.025, 0.025, 0.2, -0.25, 0.16, 0.14, 0.4, 0, 0); // ذراع الميكروفون
      humBall(l, 0.03, -0.25, 0.13, 0.24);                 // رأس الميكروفون
    } else if(hatStyle === 'cowl'){
      humBall(l, 0.295, 0, 0.26, -0.05, 1, 0.72, 1);       // قناع الرأس
      humBox(l, 0.5, 0.16, 0.2, 0, -0.08, 0);              // وشاح الرقبة
      humBox(l, 0.34, 0.09, 0.08, 0, 0.12, 0.21);          // قناع الفم
    }
  });
  if(hatGeo) humMesh(headG, hatGeo, humMat(hatColor, 0.7), 0, 0, 0);

  /* ---------- العقد ----------
     الحقول السبعة القديمة موجودة دائمًا.
     الإضافات اختيارية ومحمية في كل مكان بـ if. */
  return {
    group, body, legL, legR, armL, armR, headG,
    kneeL: legL.userData.knee || null,
    kneeR: legR.userData.knee || null,
    elbowL: armL.userData.elbow || null,
    elbowR: armR.userData.elbow || null,
    cape, capeMid,
  };
}
```

---

## 6) `animateHumanoid` v2 — خامل / هرولة / قفز / انزلاق

> استبدل الدالة الحالية. التوقيع القديم `(h, phase, amp)` يبقى صالحًا؛ `dt` اختياري بقيمة افتراضية. كل الفروع تعتمد على `h.grounded` و`h.vy` و`h.gliding` إن وُجدت، لذلك المارة (بلا هذه الحقول) يحصلون على الهرولة والخمول تلقائيًا.

```js
/* ============================================================
   [24] حركات الإنسان: خمول / هرولة / قفز / انزلاق هوائي
   نفس التوقيع القديم + dt اختياري. لا تخصيص ذاكرة في الإطار.
============================================================ */
function animateHumanoid(h, phase, amp, dt = 1 / 60){
  const now = state.elapsed || 0;
  const air = h.grounded === false;          // المارة: غير معرّف = أرضي
  const glide = air && !!h.gliding;
  const moving = amp > 0.02;
  const k = rate => 1 - Math.exp(-rate * dt); // تمهيد مستقل عن معدل الإطارات
  const s = Math.sin(phase);

  if(glide){
    /* ---- انزلاق هوائي: ذراعان مفتوحتان، ساقان خلفًا، عباءة مفرودة ---- */
    const e = k(9);
    h.legL.rotation.x = lerp(h.legL.rotation.x, -0.35, e);
    h.legR.rotation.x = lerp(h.legR.rotation.x, -0.25, e);
    if(h.kneeL) h.kneeL.rotation.x = lerp(h.kneeL.rotation.x, -0.22, e);
    if(h.kneeR) h.kneeR.rotation.x = lerp(h.kneeR.rotation.x, -0.15, e);
    h.armL.rotation.x = lerp(h.armL.rotation.x, -0.35, e);
    h.armR.rotation.x = lerp(h.armR.rotation.x, -0.35, e);
    h.armL.rotation.z = lerp(h.armL.rotation.z, -1.0, e);
    h.armR.rotation.z = lerp(h.armR.rotation.z,  1.0, e);
    if(h.elbowL) h.elbowL.rotation.x = lerp(h.elbowL.rotation.x, -0.25, e);
    if(h.elbowR) h.elbowR.rotation.x = lerp(h.elbowR.rotation.x, -0.25, e);
    h.body.rotation.x = lerp(h.body.rotation.x, 0.42, e);   // ميل أمامي
    h.body.rotation.y = lerp(h.body.rotation.y, 0, e);
    h.body.position.y = Math.sin(now * 3.2) * 0.03;
    h.headG.rotation.x = lerp(h.headG.rotation.x, -0.3, e); // يرفع نظره رغم الميل
    h.headG.rotation.y = lerp(h.headG.rotation.y, 0, e);
  } else if(air){
    /* ---- قفز: ركبتان مرفوعتان صعودًا، ساقان ممدودتان هبوطًا ---- */
    const rising = (h.vy || 0) > 0.8;
    const e = k(10);
    h.legL.rotation.x = lerp(h.legL.rotation.x, rising ? 0.55 : 0.2, e);
    h.legR.rotation.x = lerp(h.legR.rotation.x, rising ? 0.3 : -0.15, e);
    if(h.kneeL) h.kneeL.rotation.x = lerp(h.kneeL.rotation.x, rising ? -0.9 : -0.25, e);
    if(h.kneeR) h.kneeR.rotation.x = lerp(h.kneeR.rotation.x, rising ? -0.7 : -0.1, e);
    h.armL.rotation.x = lerp(h.armL.rotation.x, rising ? -1.6 : -0.7, e);
    h.armR.rotation.x = lerp(h.armR.rotation.x, rising ? -1.6 : -0.7, e);
    h.armL.rotation.z = lerp(h.armL.rotation.z, -0.25, e);
    h.armR.rotation.z = lerp(h.armR.rotation.z,  0.25, e);
    if(h.elbowL) h.elbowL.rotation.x = lerp(h.elbowL.rotation.x, -0.3, e);
    if(h.elbowR) h.elbowR.rotation.x = lerp(h.elbowR.rotation.x, -0.3, e);
    h.body.rotation.x = lerp(h.body.rotation.x, rising ? -0.08 : 0.12, e);
    h.body.rotation.y = lerp(h.body.rotation.y, 0, e);
    h.body.position.y = lerp(h.body.position.y, 0.03, e);
    h.headG.rotation.x = lerp(h.headG.rotation.x, rising ? -0.1 : 0.18, e);
    h.headG.rotation.y = lerp(h.headG.rotation.y, 0, e);
  } else if(moving){
    /* ---- هرولة / جري: ذراعان عكس الساقين + ركبة تنثني مع الخطوة ---- */
    const stride = Math.min(1, amp * 1.15);
    h.legL.rotation.x = s * 0.95 * stride;
    h.legR.rotation.x = -s * 0.95 * stride;
    /* الركبة تنثني أثناء الطور الخلفي من الخطوة (بعد اندفاع القدم للخلف) */
    if(h.kneeL) h.kneeL.rotation.x = -Math.max(0, -Math.sin(phase + 0.5)) * 0.75 * stride;
    if(h.kneeR) h.kneeR.rotation.x = -Math.max(0,  Math.sin(phase + 0.5)) * 0.75 * stride;
    h.armL.rotation.x = -s * 0.8 * stride;
    h.armR.rotation.x = s * 0.8 * stride;
    h.armL.rotation.z = -0.06;
    h.armR.rotation.z = 0.06;
    if(h.elbowL){
      h.elbowL.rotation.x = -0.45 - 0.25 * stride;
      h.elbowR.rotation.x = -0.45 - 0.25 * stride;
    }
    h.body.position.y = Math.abs(Math.cos(phase)) * amp * 0.1;
    h.body.rotation.y = s * 0.08 * stride;   // لف الجذع مع الخطوة
    h.body.rotation.x = 0.08 * stride;       // ميل أمامي عند الجري
    h.headG.rotation.y = -s * 0.06 * stride; // الرأس يعوّض اللف
    h.headG.rotation.x = 0;
  } else {
    /* ---- وقوف خامل: تنفس + ميل خفيف + نظرة تتلفت ---- */
    const breathe = Math.sin(now * 1.8);
    const sway = Math.sin(now * 0.7);
    const e = k(5);
    h.legL.rotation.x = lerp(h.legL.rotation.x, 0, e);
    h.legR.rotation.x = lerp(h.legR.rotation.x, 0, e);
    if(h.kneeL) h.kneeL.rotation.x = lerp(h.kneeL.rotation.x, 0, e);
    if(h.kneeR) h.kneeR.rotation.x = lerp(h.kneeR.rotation.x, 0, e);
    h.armL.rotation.x = lerp(h.armL.rotation.x,  breathe * 0.05, e);
    h.armR.rotation.x = lerp(h.armR.rotation.x, -breathe * 0.05, e);
    h.armL.rotation.z = lerp(h.armL.rotation.z, -0.1 + sway * 0.04, e);
    h.armR.rotation.z = lerp(h.armR.rotation.z,  0.1 + sway * 0.04, e);
    if(h.elbowL){
      h.elbowL.rotation.x = lerp(h.elbowL.rotation.x, -0.12, e);
      h.elbowR.rotation.x = lerp(h.elbowR.rotation.x, -0.12, e);
    }
    h.body.position.y = Math.sin(now * 1.8) * 0.012;
    h.body.rotation.y = lerp(h.body.rotation.y, sway * 0.06, e);
    h.body.rotation.x = lerp(h.body.rotation.x, 0.02, e);
    h.headG.rotation.y = lerp(h.headG.rotation.y, Math.sin(now * 0.35) * 0.28, e);
    h.headG.rotation.x = lerp(h.headG.rotation.x, Math.sin(now * 0.5) * 0.04, e);
  }

  /* ---- العباءة: ترفرف أكثر أثناء الانزلاق ---- */
  if(h.cape){
    const flap = Math.sin(now * 7 + phase * 0.5) * 0.08 + Math.sin(now * 11.3) * 0.04;
    const target = glide ? -1.05 : (air ? -0.5 : (moving ? -0.32 : -0.14));
    h.cape.rotation.x = lerp(h.cape.rotation.x, target, 1 - Math.exp(-6 * dt)) + flap * 0.35;
    if(h.capeMid) h.capeMid.rotation.x = lerp(h.capeMid.rotation.x, glide ? -0.55 : (air ? -0.15 : -0.05), 1 - Math.exp(-5 * dt)) + flap;
  }
}
```

### 6.1 ما الذي يتغير في الإحساس؟

| الحالة | قبل | بعد |
|---|---|---|
| وقوف | هزّة ذراعين + ارتفاع جسم بسيط | تنفس، ميل خفيف، رأس يتلفت، ركبة مسترخية |
| هرولة | بندول | خطوة بركبة تنثني، كوع منثنٍ، ميل جذع، لفّ كتفين، تعويض رأس |
| قفز | بندول في الهواء | وضعية صعود (ركبتان مرفوعتان، ذراعان أعلى) ووضعية هبوط (ساقان ممدودتان) |
| انزلاق | لا شيء | ذراعان مفتوحتان، جسم مائل، ساقان خلفًا، عباءة مفرودة ترفرف |
| عباءة | سطر واحد بدائي | قطعتان + رفرفة بترددين + انتشار عند الانزلاق |

---

## 7) خطوات الدمج (بالمرتكزات، لا بأرقام الأسطر)

### 7.1 كتلة اللاعب `/* ----- player ----- */`

استبدل سلسلة الإكسسوارات الحالية (من `// مظهر مميز لكل شخصية` حتى نهاية `if/else`) بسطرين:

```js
    const ch = CHARACTERS[state.character] || CHARACTERS.hero;
    /* [24] كل الإكسسوارات الآن داخل makeHumanoid عبر look */
    const h = makeHumanoid(ch.shirt, ch.pants, 0xe8b48c, ch.cap, state.character);
```

ثم عدّل كائن اللاعب: احذف `cape,` المحلية (لم تعد موجودة) لأن `h.cape` موجودة أصلًا:

```js
    /* قبل: */
    // state.player={...h,cape,pos:h.group.position,vy:0,...};
    /* بعد: */
    state.player = { ...h, pos: h.group.position, vy: 0, grounded: true,
      walkPhase: 0, speedNow: 0, jumps: 0, spacePrev: false,
      yaw: Math.atan2(-sx, -sz) };
```

> `P.cape` يبقى موجودًا (مجموعة أو `null`)، و`P.capeMid` جديد اختياري.

### 7.2 `updatePlayerFoot`

1. **الهرولة:** مرّر `dt`:
```js
      animateHumanoid(P, P.walkPhase, sprint ? 0.85 : 0.6, dt);
```
2. **الخمول:** استبدل الأسطر الثلاثة القديمة:
```js
      // animateHumanoid(P,P.walkPhase,0);
      // P.walkPhase+=dt*1.6;
      // P.armL.rotation.x=...; P.armR.rotation.x=...;
      // P.body.position.y=...;
```
بـ:
```js
      animateHumanoid(P, P.walkPhase, 0, dt);
      P.walkPhase += dt * 1.6;
```
3. **الانزلاق:** اجعل حالة الانزلاق مقروءة من الدالة:
```js
    if(!P.grounded){
      P.vy -= 24 * dt * (THEMES[state.themeKey].lowGravity ? 0.6 : 1);
      P.gliding = ch.ability === 'glide' && spaceDown && P.vy < -1.7;
      if(P.gliding){
        P.vy = Math.max(P.vy, -1.7);
        P.pos.x += Math.sin(P.yaw) * 6.5 * dt;
        P.pos.z += Math.cos(P.yaw) * 6.5 * dt;
      }
      /* ... */
    }
```
وأضف بعد كتلة الهبوط: `if(P.grounded) P.gliding = false;`.
4. **احذف سطر العباءة القديم**:
```js
    // if(P.cape) P.cape.rotation.x=0.22+(P.grounded?0:0.55)+(moving?0.18:0)+Math.sin(state.elapsed*7)*0.07;
```
العباءة تُحرَّك الآن داخل `animateHumanoid` (القطعتان معًا).

> ترتيب النداء حاليًا قبل الفيزياء، لذا تقرأ الحركة `P.grounded/vy/gliding` من الإطار السابق. التأخر إطار واحد غير محسوس. إن أردت صفر تأخر، انقل `animateHumanoid` إلى ما بعد كتلة الهبوط.

### 7.3 `updatePeds`

مرّر `dt` فقط؛ لا حاجة لتقديم `phase` في الانتظار لأن الخمول يعتمد على `state.elapsed`:

```js
    if(ped.wait > 0){ ped.wait -= dt; animateHumanoid(ped.rig, ped.phase, 0, dt); continue; }
    /* ... */
    animateHumanoid(ped.rig, ped.phase, 0.55, dt);
```

### 7.4 `buildWorld` / `disposeScene`

بعد `disposeScene();` في `buildWorld` أضف سطرًا واحدًا:

```js
  disposeScene();
  clearHumanoidCaches();   // [24] لا تعيد استخدام هندسات/مواد أُطلقت للتو
```

> بدون هذا السطر سيعمل المشهد لكن الكاش سيعيد كائنات أُفرغت من ذاكرة الـ GPU، فيُعاد رفعها كل مرة بلا سبب.

---

## 8) مظهر كل بطل — ماذا سترى؟

| البطل | الرأس | الجذع/الملابس | إكسسوار خارق |
|---|---|---|---|
| المغامر | قبعة صفراء + شعر قصير بني | سترة جلدية + حزام + إبزيم ذهبي | نجمة صدر متوهجة + حقيبة جلدية |
| العدّاء | عصابة صفراء + شعر أخضر متشعع | سترة خضراء + حزام أصفر | برق صدر + نعل أخضر متوهج |
| البهلوان | نظارات على الجبهة + ضفيرة بنفسجية | سترة وردية + حزام برتقالي | حقيبة دفعات بكرتين سماويتين + كفّان بقفازين |
| المغناطيس | سماعة تقنية سماوية + شعر قصير | سترة زرقاء + حزام داكن | حقيبة مغناطيسية + هوائي متوهج + شعار حدوة |
| الطائر | نظارات طيران + شعر متشعع | سترة حمراء + حزام برتقالي | عباءة قطعتان ترفرف + شعار جناح |
| سيد الليل | قناع رأس + وشاح + قناع فم | سترة داكنة | عينان سماويتان متوهجتان + هلال صدر |

> كل التفاصيل تُبنى مرة واحدة عند بناء العالم. لا شيء منها يتغير في كل إطار سوى العباءة والعينين (مواد ثابتة، لا رسوم متحركة للمواد).

---

## 9) ملاحظات الأداء (لماذا هذا ليس ثقيلًا؟)

1. **الأجزاء الصغيرة تُدمج:** العيون والحاجبان والفم والأصابع والحذاء والسترة والشعار كلها Geometries مؤقتة تُدمج في مجسم واحد لكل مادة. العدد النهائي للمجسمات ~28–31 للبطل و~14 للمار.
2. **مواد مشتركة:** كاش `HUM_MAT_CACHE` يعني أن 20 مارًا بألوان متكررة يستخدمون عشرات المواد بدل ~100، أي برامج ظلال (shader programs) أقل بكثير على الموبايل.
3. **هندسات مشتركة:** كاش `HUM_GEO_CACHE` يبني رأس المار ويده وحذاءه وقبعته مرة واحدة ويشاركها بين الجميع. 20 مارًا = نفس هندسة الرأس 20 مرة.
4. **الظلال انتقائية:** `castShadow` على الجذع والرأس والذراع والساق والحذاء فقط؛ العيون والملامح والعباءة لا تلقي ظلالًا (تكلفة إضافية بلا فائدة مرئية).
5. **بلا تخصيص في كل إطار:** `animateHumanoid` لا تنشئ أي `Vector3/Euler/Matrix`، وتستخدم `Math.sin` فقط.
6. **بلا textures جديدة:** كل التفاصيل هندسية بلون مادة، فلا ذاكرة صور إضافية.
7. **العباءة قطعتان فقط** بدل شبكة منسدلة ثقيلة.
8. **LOD بشري:** المار لا يحصل على ركبة/كوع/حاجب/فم/أصابع/حزام/سترة، فيبقى قريبًا من تكلفته الحالية.

**الرقم الوحيد الذي يجب مراقبته:** عدد draw calls للمارة. مع 20 مارًا الحد الأقصى ~280 مقابل ~240 الآن. إن ظهر انخفاض في fps على جهاز ضعيف، أرخص حل هو إسقاط الحزام للمارة (`if(level===2)` حول الحزام) ← توفير 20 رسمة.

---

## 10) فحص القبول والاختبارات

### 10.1 فحص بصري لكل بطل (يدوي)

| البطل | ما تتحقق منه |
|---|---|
| المغامر | النجمة والحقيبة والقبعة؛ الوجه كامل (عيون، حاجب، فم) |
| العدّاء | العصابة، الشعر المتشعع، النعل المتوهج، برق الصدر |
| البهلوان | النظارات، الضفيرة، كرتا الطاقة، القفازان |
| المغناطيس | السماعة، الهوائي المتوهج، حدوة الصدر |
| الطائر | النظارة، العباءة — أثناء الانزلاق يجب أن تنتشر أفقيًا وأن ترفرف |
| سيد الليل | العينان المتوهجتان والقناع والوشاح — يجب أن تظل العينان مرئيتين أمام القناع |

### 10.2 اختبارات انحدار إلزامية

1. **كل الواجهات سليمة:** `h.group, h.body, h.legL, h.legR, h.armL, h.armR, h.headG` موجودة في كل نداء (لاعب ومار).
2. **المارة:** 0–20 مارًا، يمشون ويتوقفون ويتحركون داخل حدود العالم، بلا أخطاء console.
3. **كائن اللاعب:** `resetRunState`, `updateCamera`, `updatePlayerFoot` لا تنكسر بعد البقاء في `state.player`.
4. **الانزلاق:** يمسك Space في الهواء → `P.gliding=true`، العباءة تنتشر، الهبوط يعيد `P.gliding=false`.
5. **القفز:** صعود وهبوط بوضعيتين مختلفتين، والقفزة الثانية للبهلوان تعمل كما هي.
6. **إعادة بناء العالم:** العب من عالم إلى آخر عدة مرات — لا اختفاء للشخصيات ولا تحذيرات `dispose` في console، وهذا يختبر `clearHumanoidCaches`.
7. **السببية/التكرار:** عالم بـ seed ثابت يعطي نفس ترتيب الألوان (الألوان تأتي من `Math.random` المقنّع في `buildWorld` كما هو، ولا نضيف `Math.random` في `makeHumanoid`).
8. **الموبايل:** 60fps تقريبًا مع 20 مارًا، ولمسات القفز/الانزلاق تعمل.
9. **البرودة:** لا `new` داخل `animateHumanoid` — يمكن التحقق بـ console: `console.count('alloc')` أو مراجعة بصرية.

### 10.3 تشخيص سريع

```js
/* في console أثناء اللعب: كم مادة وهندسة يتشاركها البشر؟ */
console.log('مواد البشر:', HUM_MAT_CACHE.size, 'هندسات البشر:', HUM_GEO_CACHE.size);
/* يجب أن يكون العدد صغيرًا (عشرات) بينما عدد المارة 20. */
```

---

## 11) المخاطر والتراجع

| المخاطرة | الاحتمال | التخفيف |
|---|---|---|
| اختلاف ترتيب الدمج (`mergeGeometries`) بسبب سمات مختلفة | منخفض | كل القطع من Box/Sphere/Torus/Cylinder — نفس السمات (position/normal/uv). والنتيجة `null` محمية بـ `if(geo)` |
| إعادة استخدام كاش مُطلَق بعد rebuild | متوسط لو نُسي السطر | `clearHumanoidCaches()` بعد `disposeScene()` (قسم 7.4) |
| القبعة تحجب العيون الجديدة | متوسط | القبة قصيرة (`thetaLength 0.45π`) ومرتفعة (`y=0.25`) — تم التحقق رياضيًا من أن حدها السفلي عند ~0.295 أعلى من العيون 0.235 |
| إفراط في التفاصيل على الموبايل | منخفض | LOD للمارة + كاش + ظلال انتقائية؛ ارجع بإسقاط حزام المار إن لزم |
| كسر `P.cape` | منخفض | `cape` جذر `THREE.Group` وليس كائنًا غريبًا؛ كل الفحوص `if(P.cape)` |
| تعارض الإطارات بين `animateHumanoid` وسطور قديمة في `updatePlayerFoot` | متوسط | احذف سطر العباءة القديم وهزّة الخمول القديمة (قسم 7.2) |
| سقوط أداء بسبب `lerp` في كل إطار | لا | عمليات عددية بحتة |

**التراجع الكامل:** أعد الدالة القديمة `makeHumanoid`/`animateHumanoid` من Git، واحذف `clearHumanoidCaches()`، وأعد كتلة إكسسوارات اللاعب القديمة. لا توجد تغييرات على بيانات `CHARACTERS` أو على `P` الإلزامية، لذا التراجع جزئي وآمن.

---

## 12) ملحق: خريطة نقاط اللمس

| المقطع | ما يُضاف |
|---|---|
| بعد `/* ---------------- Humanoid ---------------- */` | أدوات `humMat/humGeo/humBox/humBall/humMesh/clearHumanoidCaches` + `HERO_LOOK` |
| `function makeHumanoid` | الاستبدال الكامل (قسم 5) |
| `function animateHumanoid` | الاستبدال الكامل (قسم 6) |
| `/* ----- player ----- */` | `makeHumanoid(..., state.character)` وإزالة سلسلة الإكسسوارات القديمة |
| `updatePlayerFoot` | تمرير `dt`، حذف هزّة الخمول وسطر العباءة، إضافة `P.gliding` |
| `updatePeds` | تمرير `dt` |
| `buildWorld` | `clearHumanoidCaches()` بعد `disposeScene()` |

> كل المقاطع مستقلة: يمكنك دمج `makeHumanoid` وحدها أولًا، ثم الحركات، ثم العباءة. أعد الاختبار بعد كل مقطع.
