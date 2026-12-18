# 28 — تحسينات فضائية خرافية: كوكب عملاق، سديم، كويكبات، محطة حلقية، وWarp

> **النطاق:** `open-world-games/index.html` وحده — عوالم الفضاء الأربعة (`galaxy`, `planet`, `planet_ice`, `planet_lava`) خصوصًا `THEMES` و`spaceBodies` و`portals` و`updateSky`.
> **لا يعدّل هذا المستند `index.html`:** كل ما هنا مقتطفات جاهزة للدمج، وكل فكرة موسومة برقم فرعي (`[28-0]` … `[28-6]`) حتى تستطيع حذف أي فكرة دون كسر البقية.
> **التوافق:** Three.js **0.160.0**، أسلوب الكود الحالي (مواد `MeshBasicMaterial` لسماء غير مُضاءة، `makeCanvas` للأنسجة، `groundY` للتضاريس، `freePoint` للتوزيع، `isTouch` للموبايل، `disposeScene` ينظّف المشهد كاملًا عند تغييره).
> أرقام الأسطر تقريبية وقد تتغيّر بعد دمج تحسينات الوكلاء الآخرين؛ الاعتماد على أسماء الدوال والمتغيرات لا على الأرقام.

---

## 0) قراءة سريعة: ما الموجود الآن بالضبط؟

من قراءة الكود الحالي:

| العنصر | الوضع الحالي | المرجع |
|---|---|---|
| أجسام الفضاء | `if(theme.space)` يبني 3 كرات فقط عبر `mkBody`: عملاق 62، متوسط 22، صغير 10 — كلها `MeshBasicMaterial` مسطّحة، وحلقة العملاق `TorusGeometry` بسيطة | `buildWorld` نحو 2149–2165 |
| تحديث الأجسام | `updateSky` يضع كل جسم على بعد 620 من التركيز ويدوّر `mesh.rotation.y` — لا شيء آخر | `updateSky` نحو 2842–2847 |
| النجوم | 900 نقطة بيضاء، `PointsMaterial` بحجم 1.9 ثابت | `buildWorld` نحو 2135–2144 |
| البوابات | حلقة `TorusGeometry(2.7, 0.3)` + وسادة أرضية، نبض انبعاث في `updatePortals` | 2628–2646 و`updatePortals` 1667 |
| السفر | فوري: `travelTo` → `playWorld` مباشرة (بلا أي مؤثر انتقال) | 3366–3370 |
| المحطة | غير موجودة | — |
| السديم/الكويكبات | غير موجودة — السماء فيها نجوم وكواكب فقط | — |
| الأداء | كل أجسام السماء بلا ظلال وبلا `PointLight` — وهذا أصل سليم نبني فوقه | — |

**الخلاصة:** البنية جاهزة للتوسّع (مصفوفتان `spaceBodies` و`portals` تُحدَّثان مركزيًا)، لكن السماء تبدو «ثلاث كرات ملونة» والسفر يقطع العالم بلا أي إحساس انتقال. التحسين التالي يعالج الاثنين دون أي مساس بمنطق اللعب.

---

## 1) جدول الأثر (من الأعلى إلى الأقل)

| # | التحسين | الأثر | الجهد | يعتمد على |
|---|---------|-------|-------|-----------|
| 1 | **[28-5] Warp عبر البوابة** — تمدد نجوم + شاشة انتقال | ★★★★★ أول شعور «سفر فضائي» حقيقي في اللعبة | منخفض | CSS + JS فقط |
| 2 | **[28-1] الكوكب العملاق** بغلاف جوي متوهج وحلقات | ★★★★★ أول ما تلتقطه العين عند دخول العالم | منخفض | [28-0] |
| 3 | **[28-6] كواكب متنوعة في الأفق** (غازي/مائي/بركاني/جليدي) | ★★★★☆ يكسر رتابة «كرة واحدة كبيرة» | متوسط | [28-0] |
| 4 | **[28-2] سديم بـ Sprites** | ★★★★☆ يملأ الفراغ الأسود بين النجوم | منخفض | [28-0] |
| 5 | **[28-4] محطة فضائية حلقية قابلة للمشي** | ★★★★☆ نقطة اهتمام أرضية + تصادم + مشي | متوسط | — |
| 6 | **[28-3] حزام كويكبات Instanced** | ★★★☆☆ عمق وجاذبية بلا كلفة | منخفض | — |

---

## 2) خريطة الدمج السريعة (كل نقاط التعديل في مكان واحد)

| الموضع في `index.html` | التغيير |
|---|---|
| `buildWorld` سطر إعادة التهيئة (نحو 2112) | أضف `state.nebulaGroup=null; state.asteroidBelt=null; state.station=null;` |
| `buildWorld` كتلة `if(theme.space){...}` (نحو 2149–2165) | استبدلها بكتلة **[28-1/2/3/6]** الكاملة أدناه |
| `buildWorld` قبل `if(state._restoreRandom)` (نحو 2648) | أضف سطر بناء المحطة **[28-4]** — **بعد** بناء المدينة حتى يتجنبها `freePoint` |
| `updateSky` حلقة `spaceBodies` (نحو 2846) | أضف `if(b.tick) b.tick(state.elapsed,dt);` |
| `travelTo` (3366) | أعد تسميتها `travelToInstant` ثم ألصق كتلة **[28-5]** |
| `animate` (نحو 3673) | أضف `updateSpaceFX(dt);` بعد `updatePortals(dt);` |
| نهاية كتلة `<style>` | CSS **[28-5]** |
| قبل `</body>` بجانب بقية الـ overlays | HTML **[28-5]** |

> **لا تعديل مطلوب** على `portals` ولا على إنشاء البوابات: الـ Warp يتشبّث بحقل `target` الموجود أصلًا.

---

## 3) [28-0] الأساس المشترك: أنسجة + مادة الغلاف الجوي

> **شرط لـ 28-1 و28-2 و28-6.** ألصقها داخل الوحدة `<script type="module">` قبل `buildWorld` (مثلًا بجوار `makeCanvas`).

```js
/* ============ [28-0] الأساس المشترك لسماء الفضاء ============ */
/* كل النُّسخ تُخزَّن مؤقتًا داخل بناء واحد فقط: disposeScene يُتلفها عند مغادرة العالم،
   لذلك نُصفّر SPFX._tex في بداية كل بناء (انظر كتلة buildWorld أدناه). */
const SPFX = {
  _tex: {},

  /* نسيج ناعم غير منتظم: يُلوَّن عبر material.color (سديم/هالة) */
  softTex() {
    if (this._tex.soft) return this._tex.soft;
    const t = makeCanvas(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      for (let i = 0; i < 8; i++) {
        const x = 64 + rand(-20, 20), y = 64 + rand(-20, 20), r = rand(24, 52);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.42)');
        gr.addColorStop(0.55, 'rgba(255,255,255,0.12)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
    });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; // لا تكرار: هالة واحدة فقط
    return (this._tex.soft = t);
  },

  /* نسيج سطح الكوكب حسب النوع: gas / water / lava / ice */
  planetTex(kind) {
    if (this._tex[kind]) return this._tex[kind];
    const W = 256, H = 128;
    return (this._tex[kind] = makeCanvas(W, H, (g) => {
      // لطخة ملفوفة على حافتي النسيج حتى لا يظهر خط عند دوران الكوكب
      const blot = (x, y, rx, ry, rot, color, alpha) => {
        g.fillStyle = color; g.globalAlpha = alpha;
        for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
          g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, rot, 0, 7); g.fill();
        }
        g.globalAlpha = 1;
      };

      if (kind === 'water') {
        g.fillStyle = '#1d4f8f'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 26; i++)
          blot(rand(0, W), rand(0, H), rand(14, 50), rand(8, 26), rand(0, 3), pick(['#2f6fd8', '#2563ab', '#3b82c4']), 0.5);
        for (let i = 0; i < 9; i++)
          blot(rand(0, W), rand(0, H), rand(10, 34), rand(6, 18), rand(0, 3), pick(['#3f7a4a', '#6b8a4a', '#8a7a4a']), 0.85);
        g.globalAlpha = 0.32; g.fillStyle = '#ffffff';
        for (let i = 0; i < 22; i++) { g.beginPath(); g.ellipse(rand(0, W), rand(0, H), rand(12, 40), rand(2, 6), 0, 0, 7); g.fill(); }
        g.globalAlpha = 1;
      } else if (kind === 'lava') {
        g.fillStyle = '#1a0d10'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 30; i++) { g.fillStyle = pick(['#3a1a14', '#26100c', '#4a2018']); g.globalAlpha = 0.9; g.fillRect(rand(0, W), rand(0, H), rand(10, 60), rand(2, 8)); }
        g.globalAlpha = 1;
        // شقوق متوهجة
        for (let i = 0; i < 26; i++) {
          g.strokeStyle = pick(['#ff6a2c', '#ffb02c', '#ff3d1a']); g.lineWidth = rand(1, 2.6); g.globalAlpha = rand(0.5, 1);
          g.beginPath(); let x = rand(0, W), y = rand(0, H); g.moveTo(x, y);
          for (let k = 0; k < 4; k++) { x += rand(-26, 26); y += rand(-8, 8); g.lineTo(x, y); }
          g.stroke();
        }
        // بحيرات حمم
        for (let i = 0; i < 6; i++) { g.fillStyle = '#ff7a1a'; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(rand(0, W), rand(0, H), rand(5, 18), rand(3, 8), 0, 0, 7); g.fill(); }
        g.globalAlpha = 1;
      } else if (kind === 'ice') {
        g.fillStyle = '#9fc8e0'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 24; i++) { g.fillStyle = pick(['#cfe9f7', '#b5d8ea', '#e8f6ff', '#86b4d0']); g.globalAlpha = 0.6; g.fillRect(0, rand(0, H), W, rand(3, 12)); }
        g.globalAlpha = 0.7; g.strokeStyle = '#ffffff';
        for (let i = 0; i < 18; i++) {
          g.lineWidth = rand(0.6, 1.6); g.beginPath(); let x = rand(0, W), y = rand(0, H); g.moveTo(x, y);
          for (let k = 0; k < 3; k++) { x += rand(-30, 30); y += rand(-14, 14); g.lineTo(x, y); }
          g.stroke();
        }
        g.globalAlpha = 1;
      } else { // gas
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#d9965e'); grad.addColorStop(0.5, '#f0c088'); grad.addColorStop(1, '#b06a46');
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 30; i++) { g.fillStyle = pick(['#ffe0b0', '#c77b52', '#ff9a5e', '#8a4a3a', '#f7d7a8']); g.globalAlpha = rand(0.10, 0.26); g.fillRect(0, rand(0, H), W, rand(2, 10)); }
        for (let i = 0; i < 14; i++)
          blot(rand(0, W), rand(0, H), rand(12, 44), rand(3, 9), 0, pick(['#ffffff', '#a05038']), 0.18);
        g.globalAlpha = 1;
      }
    }));
  },

  /* نسيج الحلقات: شرائط على المحور الأفقي = نصف القطر بعد إعادة رسم UV */
  ringTex() {
    if (this._tex.ring) return this._tex.ring;
    return (this._tex.ring = makeCanvas(512, 16, (g) => {
      g.clearRect(0, 0, 512, 16);
      for (let x = 0; x < 512; x++) {
        const n = Math.sin(x * 0.21) * Math.sin(x * 0.067 + 1.7) * 0.5 + 0.5;
        let a = 0.12 + n * 0.7;
        if (x > 248 && x < 284) a = 0.02;   // فجوة كاسيني الرئيسية
        if (x > 64 && x < 78) a *= 0.3;      // فجوة صغيرة
        if (x > 432) a *= 0.55;              // تلاشي الحافة الخارجية
        const warm = 205 + Math.floor(n * 50);
        g.fillStyle = `rgba(${warm},${warm - 35},${warm - 85},${a.toFixed(3)})`;
        g.fillRect(x, 0, 1, 16);
      }
    }));
  },

  /* غلاف جوي متوهج: قشرة أكبر بقليل يرسم الـ Shader حافتها المضيئة فقط.
     BackSide + Additive: النصف الخلفي من القشرة يُحجب تلقائيًا بجسم الكوكب
     (depth test) فلا يبقى إلا هالة حول الحدّ الخارجي. */
  atmo(color, strength = 1.1) {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
      vertexShader: `
        varying vec3 vN; varying vec3 vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uStrength;
        varying vec3 vN; varying vec3 vV;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
          gl_FragColor = vec4(uColor, rim * uStrength);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
  }
};
```

> **لماذا سطرا `tonemapping_fragment` و`colorspace_fragment`؟** في r160 مع `ACESFilmicToneMapping` و`SRGBColorSpace`، أي `ShaderMaterial` مخصّص لا يحصل عليهما تلقائيًا؛ بدونهما يبدو التوهج باهتًا/مغسولًا. نفس الملاحظة موجودة في `03-lighting-sky.md`.

### ملاحظات أداء [28-0]

- الأنسجة صغيرة: `256×128` لكل نوع كوكب + `512×16` للحلقات + `128×128` للسديم. لا تستهلك ذاكرة تُذكر.
- **كل نسيج مشترك بين أكثر من مادة** سيُستدعى `dispose()` عليه أكثر من مرة عبر `disposeScene`؛ هذا آمن في Three (الحدث idempotent) لكن لا تعتمد على بقاء النسيج حيًّا بعد مغادرة العالم.

---

## 4) [28-1] الكوكب العملاق: غلاف جوي متوهج + حلقتان

### الفكرة
بدل الكرة المسطّحة ذات حلقة `Torus` رقيقة، نبني كوكبًا غازيًا حقيقيًا: سطح بنسيج أشرطة، قشرة غلاف جوي متوهجة، وحلقتان مسطّحتان بنسيج شرائط شعاعية (مع فجوة كاسيني).

### الكود

```js
/* ============ [28-1] الكوكب العملاق ============ */
function spMakeGiant(glowColor) {
  const group = new THREE.Group();
  const R = 62;

  // (1) السطح
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(R, 40, 26),
    new THREE.MeshBasicMaterial({ map: SPFX.planetTex('gas'), fog: false })
  );
  group.add(core);

  // (2) الغلاف الجوي المتوهج
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.16, 32, 22), SPFX.atmo(glowColor, 1.2));
  group.add(shell);
  group.userData.shell = shell;

  // (3) الحلقات: إعادة رسم UV لتمتد الشرائط على نصف القطر
  const mkRing = (inner, outer, opacity, tilt) => {
    const geo = new THREE.RingGeometry(inner, outer, 128, 3);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: SPFX.ringTex(), transparent: true, opacity,
      side: THREE.DoubleSide, depthWrite: false, fog: false
    }));
    mesh.rotation.x = tilt;
    return mesh;
  };
  group.add(mkRing(R * 1.35, R * 1.95, 0.9, 1.28));  // الحلقة الرئيسية
  group.add(mkRing(R * 2.05, R * 2.18, 0.35, 1.28)); // حلقة خارجية رقيقة

  return group;
}
```

### أين يُدمج
داخل كتلة `if(theme.space)` التي تحل محل السطور 2149–2165 (انظر §10 للكتلة الكاملة). جسم الناتج يُمرَّر لنفس بنية `spaceBodies` الحالية `{mesh, elev, ang, tilt, spin}` فيعمل مع `updateSky` بلا أي تغيير.

### ملاحظات أداء [28-1]
- 4 استدعاءات رسم فقط للعملاق كاملًا (نواة + غلاف + حلقتان) — نفس رتبة الكرة القديمة.
- الكرة 40×26 مقطعًا ≈ 2000 مثلث؛ مقبولة تمامًا لجسم واحد كبير.
- الحلقتان تشتركان في نسيج واحد؛ لا تكرر توليد `ringTex()`.
- لا ظلال، ولا `PointLight`، ولا مواد تحتاج إضاءة.

---

## 5) [28-2] السديم بـ Sprites

### الفكرة
9 سحب ناعمة (5 على الموبايل) بألوان بنفسجية/سماوية/وردية موزعة على قبة نصف قطرها 790، مع `AdditiveBlending` و`renderOrder` سالب لتُرسَم **خلف** النجوم. المجموعة تتبع اللاعب كل إطار (إحساس لا نهائي) وتدور ببطء شديد.

### الكود

```js
/* ============ [28-2] سديم بـ Sprites ============ */
function spBuildNebula(scene) {
  const group = new THREE.Group();
  const palette = [0xd946ef, 0x22d3ee, 0x8b5cf6, 0xfb7185, 0x60a5fa];
  const count = isTouch ? 5 : 9;
  const R = 790;

  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: SPFX.softTex(),
      color: palette[i % palette.length],
      transparent: true,
      opacity: rand(0.14, 0.26),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const s = new THREE.Sprite(mat);
    const a = (i / count) * Math.PI * 2 + rand(-0.35, 0.35);
    const e = rand(0.15, 0.9); // ارتفاع: من قرب الأفق إلى القبة
    s.position.set(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R);
    const sc = rand(240, 460);
    s.scale.set(sc, sc * rand(0.45, 0.75), 1); // بيضاوي أفقيًا
    s.renderOrder = -2; // قبل النجوم والكواكب
    group.add(s);
  }

  scene.add(group);
  state.nebulaGroup = group;
}
```

### التحديث (يُدمج في `updateSpaceFX`، §9)

```js
if (state.nebulaGroup) {
  state.nebulaGroup.position.copy(focusPos()); // يلازم اللاعب: لا منظر قريب أبدًا
  state.nebulaGroup.rotation.y = state.elapsed * 0.002;
}
```

### ملاحظات أداء [28-2]
- `Sprite` لا يُجمَّع في Instanced — كل سحابة استدعاء رسم. 9 على سطح المكتب، 5 على الموبايل.
- الأكبر تكلفةً هو **overdraw** الـ additive: لا ترفع العدد أو المقياس على الموبايل (المقياس ≤ 300 هناك إن أردت).
- لا تنسَ `depthWrite:false` و`fog:false` وإلا غطّى الضباب السديم أو حجب النجوم خلفه.

---

## 6) [28-3] حزام الكويكبات Instanced

### الفكرة
420 صخرة (160 على الموبايل) في حلقة حول العالم نصف قطرها 300–360 وارتفاع 35–120، بـ`InstancedMesh` واحد: استدعاء رسم واحد، وتدوير المجموعة كلها بدل تحديث كل نسخة.

### الكود

```js
/* ============ [28-3] حزام الكويكبات ============ */
function spBuildBelt(scene) {
  const count = isTouch ? 160 : 420;
  const geo = new THREE.DodecahedronGeometry(1.3, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(300, 360);
    dummy.position.set(Math.cos(a) * r, rand(35, 120), Math.sin(a) * r);
    dummy.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
    const s = rand(0.5, 2.6);
    dummy.scale.set(s, s * rand(0.7, 1.2), s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    // تنويع لوني بين الرمادي المزرق والصخري
    col.setHSL(rand(0.55, 0.7), rand(0.1, 0.3), rand(0.35, 0.6));
    inst.setColorAt(i, col);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.frustumCulled = false; // الحزام يحيط بالكاميرا: لا تقصّه
  scene.add(inst);
  state.asteroidBelt = inst;
}
```

### التحديث (داخل `updateSpaceFX`)

```js
if (state.asteroidBelt) state.asteroidBelt.rotation.y += dt * 0.004;
```

### ملاحظات أداء [28-3]
- 1 draw call، حوالي 15 ألف مثلث لـ420 صخرة — رخيص جدًا.
- **لا تُحدِّث مصفوفة كل نسخة كل إطار**؛ تدوير الأب فقط.
- `frustumCulled=false` ضروري: كرة الحدود الموصوفة هي للـ geometry الصغيرة عند الأصل لا للحزام المحيط.
- لا تصادم — Asteroid Belt ديكور بعيد عن مساحة اللعب (±168).

---

## 7) [28-4] المحطة الفضائية الحلقية القابلة للمشي

### الفكرة
حلقة سطحية قطرها الداخلي 15 والخارجي 23، **تلتصق بتضاريس الكوكب** (كل رأس من رؤوس الـ RingGeometry يأخذ ارتفاع `groundY` عنده) لذلك يمكن للاعب المشي عليها برداء اللعبة الحالي بلا أي تعديل على الفيزياء. حولها: فوهة مركزية بتصادم دائري، 4 جسور، درابزين مُجمَّع بـ Instanced، حلقة هولو دوّارة، وأذرع إرساء بأضواء وامضة.

### الكود

```js
/* ============ [28-4] محطة فضائية حلقية قابلة للمشي ============ */
function spBuildStation(scene, theme) {
  // موقع بعيد عن بوابات السفر (نصف قطرها 16 حول نقطة الظهور)
  let p = freePoint(26, 118), tries = 0;
  while (Math.hypot(p.x - theme.spawn[0], p.z - theme.spawn[1]) < 46 && tries++ < 12) {
    p = freePoint(26, 118);
  }
  const cx = p.x, cz = p.z, cy = groundY(cx, cz);

  const group = new THREE.Group();
  group.position.set(cx, 0, cz); // ملاحظة: y=0 لأن كل الارتفاعات محسوبة عالميًا
  scene.add(group);

  // (1) السطح الحلقي: يلتصق بالتضاريس حتى لا يطفو اللاعب أو يغرق
  const deckGeo = new THREE.RingGeometry(15, 23, 96, 6);
  deckGeo.rotateX(-Math.PI / 2);
  const dp = deckGeo.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    dp.setY(i, groundY(cx + dp.getX(i), cz + dp.getZ(i)) + 0.03);
  }
  deckGeo.computeVertexNormals();
  const deck = new THREE.Mesh(deckGeo, new THREE.MeshStandardMaterial({
    color: 0x3a4360, roughness: 0.65, metalness: 0.4,
    polygonOffset: true, polygonOffsetFactor: -1 // ضد الوميض مع الأرض
  }));
  group.add(deck);

  // (2) الفوهة المركزية + تصادم دائري
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x222a40, roughness: 0.45, metalness: 0.65 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.7, 7.5, 20), hubMat);
  hub.position.set(0, cy + 3.75, 0);
  group.add(hub);
  state.circles.push({ x: cx, z: cz, r: 4.9 });

  // (3) أربعة جسور مشي من الفوهة إلى الحلقة
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x4a5578, roughness: 0.6, metalness: 0.5 });
  const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(11, 0.22, 3.2), spokeMat, 4);
  {
    const d = new THREE.Object3D();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      d.position.set(Math.cos(a) * 9.5, groundY(cx + Math.cos(a) * 9.5, cz + Math.sin(a) * 9.5) + 0.12, Math.sin(a) * 9.5);
      d.rotation.set(0, -a, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      spokes.setMatrixAt(i, d.matrix);
    }
    spokes.instanceMatrix.needsUpdate = true;
  }
  group.add(spokes);

  // (4) أعمدة الدرابزين + رؤوس مضيئة (استدعاء رسم واحد لكل جزء)
  const postCount = isTouch ? 16 : 28;
  const posts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.09, 0.12, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a93b5, roughness: 0.4, metalness: 0.8 }),
    postCount
  );
  const tips = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.14, 6, 5),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 }),
    postCount
  );
  {
    const d = new THREE.Object3D();
    for (let i = 0; i < postCount; i++) {
      const a = i / postCount * Math.PI * 2, r = 22.5;
      const px = Math.cos(a) * r, pz = Math.sin(a) * r, py = groundY(cx + px, cz + pz);
      d.position.set(px, py + 0.75, pz); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix();
      posts.setMatrixAt(i, d.matrix);
      d.position.y = py + 1.55; d.updateMatrix();
      tips.setMatrixAt(i, d.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    tips.instanceMatrix.needsUpdate = true;
  }
  group.add(posts, tips);

  // (5) حلقة هولو دوّارة فوق المحطة
  const holo = new THREE.Mesh(
    new THREE.TorusGeometry(18, 0.16, 8, 96),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    })
  );
  holo.position.y = cy + 11;
  holo.rotation.x = Math.PI / 2.6;
  group.add(holo);

  // (6) أذرع إرساء + أضواء وامضة
  const armCount = isTouch ? 2 : 3;
  const arms = new THREE.InstancedMesh(
    new THREE.BoxGeometry(9, 0.5, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x39425e, roughness: 0.5, metalness: 0.6 }),
    armCount
  );
  const armLights = [];
  {
    const d = new THREE.Object3D();
    for (let i = 0; i < armCount; i++) {
      const a = i / armCount * Math.PI * 2 + 0.5;
      const ax = Math.cos(a) * 27, az = Math.sin(a) * 27, ay = groundY(cx + ax, cz + az);
      d.position.set(ax, ay + 2.2, az);
      d.rotation.set(0, -a, 0); d.scale.set(1, 1, 1); d.updateMatrix();
      arms.setMatrixAt(i, d.matrix);
      const lightMat = new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff5a5a : 0x5aff9a, transparent: true, opacity: 1 });
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), lightMat);
      light.position.set(Math.cos(a) * 31.5, ay + 2.4, Math.sin(a) * 31.5);
      group.add(light); armLights.push(lightMat);
    }
    arms.instanceMatrix.needsUpdate = true;
  }
  group.add(arms);

  // (7) صارية + منارة حمراء
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 9, 8), posts.material);
  mast.position.set(0, cy + 12, 0);
  group.add(mast);
  const beacon = new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.8 });
  const beaconBall = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), beacon);
  beaconBall.position.set(0, cy + 16.5, 0);
  group.add(beaconBall);

  state.station = { group, holo, beacon, armLights, pos: { x: cx, z: cz } };
}
```

### أين يُدمج
**بعد** كتلة البوابات (نحو 2646) وقبل `if(state._restoreRandom)`:

```js
// [28-4] المحطة الحلقية — بعد بناء المدينة حتى يتجنبها freePoint
if (theme.space) spBuildStation(scene, theme);
```

> **مهم:** لا تبنِ المحطة داخل كتلة السماء (2149) لأن `freePoint` هناك لا يرى تصادمات المباني بعد، وقد تهبط المحطة فوق مبنى.

### التحديث (داخل `updateSpaceFX`)

```js
const st = state.station;
if (st) {
  st.holo.rotation.z += dt * 0.4;
  st.holo.material.opacity = 0.5 + Math.sin(state.elapsed * 2.2) * 0.2;
  st.beacon.opacity = 0.45 + Math.sin(state.elapsed * 4.2) * 0.35;
  st.armLights.forEach((m, i) => { m.opacity = Math.sin(state.elapsed * 3 + i * 2.1) > 0 ? 1 : 0.25; });
}
```

### ملاحظات أداء [28-4]
- حوالي 12 استدعاء رسمًا فقط بفضل `InstancedMesh` للأعمدة والجسور والأذرع.
- **صفر `PointLight`**: كل الإضاءة عبر `MeshBasicMaterial`/مواد emissive — نفس فلسفة الملف الحالي.
- السطح يتبع التضاريس بـ318 رأسًا فقط، ولا يحتاج أي فحص تصادم خاص به: اللاعب يمشي على الأرض تحته والارتفاع 3 سم.
- الفوهة وحدها مُدرجة في `state.circles` — تُنظَّف تلقائيًا عند تغيير العالم (`state.circles.length=0` في بداية `buildWorld`).
- في عالم `planet` (جاذبية منخفضة) القفز على المحطة ممتع أكثر تلقائيًا بلا أي كود إضافي.

---

## 8) [28-5] Warp عبر البوابة: تمدد النجوم + شاشة انتقال

### الفكرة
بدل الانتقال الفوري، عند لمس البوابة أو الضغط على `E`:
1. تظهر شاشة انتقال (خطوط سرعة شعاعية تتوسّع + تسمية «السفر إلى …»).
2. يتضخّم حجم نقاط النجوم تدريجيًا في الخلفية (`starsMat.size`) وتنتفخ حلقة البوابة الهدف.
3. عند ذروة الوميض الأبيض (62%) يُستدعى البناء الفعلي `travelToInstant` فيحدث التبديل خلف الشاشة.
4. تنطفئ الشاشة بعد 1.5 ثانية ويعود حجم النجوم لطبيعته.

### HTML — قبل `</body>` بجانب بقية الـ overlays

```html
<!-- [28-5] شاشة انتقال السفر الفضائي (تُشغَّل من travelTo) -->
<div id="warpOverlay" aria-hidden="true">
  <div class="warpStreaks"></div>
  <div class="warpFlash"></div>
  <div class="warpLabel">السفر إلى <b id="warpDest">…</b></div>
</div>
```

### CSS — نهاية كتلة `<style>`

```css
/* [28-5] انتقال Warp */
#warpOverlay{position:fixed;inset:0;z-index:9999;pointer-events:none;opacity:0;overflow:hidden;transition:opacity .35s ease}
#warpOverlay.on{opacity:1;transition-duration:.12s}
#warpOverlay .warpStreaks{position:absolute;inset:-25%;
  background:repeating-conic-gradient(from 0deg at 50% 50%,
    transparent 0deg 1.5deg, rgba(190,240,255,.5) 1.5deg 1.9deg, transparent 1.9deg 4.6deg);
  -webkit-mask-image:radial-gradient(circle at 50% 50%, transparent 0 20%, #000 42%, #000 100%);
  mask-image:radial-gradient(circle at 50% 50%, transparent 0 20%, #000 42%, #000 100%);
  transform:scale(.3);opacity:0}
#warpOverlay.on .warpStreaks{transform:scale(2.7);opacity:1;
  transition:transform 1.25s cubic-bezier(.45,0,.85,.45),opacity .45s ease}
#warpOverlay .warpFlash{position:absolute;inset:0;opacity:0;transition:opacity .4s ease;
  background:radial-gradient(circle at 50% 50%, rgba(255,255,255,.95), rgba(120,220,255,.6) 36%, rgba(8,10,40,0) 72%)}
#warpOverlay.on .warpFlash{opacity:1;transition:opacity .16s ease .7s}
#warpOverlay .warpLabel{position:absolute;inset-inline:0;bottom:16%;text-align:center;
  color:#dff6ff;font:700 18px Cairo,sans-serif;text-shadow:0 0 22px #22d3ee,0 0 6px #fff;
  opacity:0;transform:translateY(10px)}
#warpOverlay.on .warpLabel{opacity:1;transform:none;transition:.4s ease .12s}
@media (prefers-reduced-motion: reduce){
  #warpOverlay .warpStreaks{display:none}
  #warpOverlay.on .warpFlash{transition-delay:.15s}
}
```

### JS — استبدال `travelTo`

أولًا **أعد تسمية** الدالة الحالية (نحو 3366):

```js
function travelToInstant(key){   // كانت travelTo
  const w = WORLD_LIST.find(x => x.key === key);
  showToast('السفر إلى ' + (w ? w.name : key) + ' عبر بوابة المجرة…');
  playWorld(key);
}
```

ثم ألصق بعدها مباشرة:

```js
/* ============ [28-5] Warp: تمدد النجوم + شاشة انتقال ============ */
const warpFx = { active: false, t: 0, dur: 1.5, target: null, switched: false };

function startWarp(key, name) {
  if (warpFx.active) return;
  warpFx.active = true; warpFx.t = 0; warpFx.target = key; warpFx.switched = false;
  const ov = document.getElementById('warpOverlay');
  if (ov) {
    const dest = document.getElementById('warpDest');
    if (dest) dest.textContent = name || key;
    ov.classList.add('on');
  }
  AudioSys.click();
}

function updateWarp(dt) {
  if (!warpFx.active) return;
  warpFx.t += dt;
  const p = Math.min(1, warpFx.t / warpFx.dur);

  // تمدد النجوم: نكبّر حجم النقاط تدريجيًا (تُعاد القيمة عند النهاية)
  if (state.starsMat) state.starsMat.size = 1.9 + p * p * 4.2;

  // انتفاخ البوابة الهدف
  if (!warpFx.switched && state.portals) {
    for (const pt of state.portals) {
      if (pt.target === warpFx.target) pt.mesh.scale.setScalar(1 + p * 0.9);
    }
  }

  // منتصف الرحلة: بناء العالم الجديد تحت وميض الشاشة
  if (!warpFx.switched && p >= 0.62) {
    warpFx.switched = true;
    travelToInstant(warpFx.target);
  }

  if (p >= 1) {
    warpFx.active = false;
    const ov = document.getElementById('warpOverlay');
    if (ov) ov.classList.remove('on');
    if (state.starsMat) state.starsMat.size = 1.9;
  }
}

// كل استدعاءات E واللمس تستدعي travelTo → تتحوّل تلقائيًا إلى Warp
function travelTo(key) {
  const w = WORLD_LIST.find(x => x.key === key);
  startWarp(key, w ? w.name : key);
}
```

> **لماذا يعمل هذا بلا لمس بقية الكود؟** معالج لوحة المفاتيح (نحو 3439) ومعالج اللمس (نحو 3528) يستدعيان `travelTo` بالاسم؛ بعد إعادة التسمية يصبح الاسم الجديد هو نقطة الدخول الوحيدة. في القائمة `travelTo` لا تُستدعى إطلاقًا (البوابات موجودة في العالم فقط).

### ملاحظات أداء [28-5]
- **صفر استدعاءات رسم إضافية**: كل المؤثر CSS على `transform/opacity` فقط GPU-composited.
- لا نخصص أي كائن Three جديد داخل `updateWarp` — تعديل قيمة عددية (`size`) فقط.
- `playWorld` غير متزامنة (`await setTimeout 40ms`)؛ التبديل يحدث عند 62% والوميض الأبيض يغطي شاشة التحميل. إن ظهرت `#loading` فوق الشاشة عندك، ارفع `z-index` للـ overlay.
- لو كان `#warpOverlay` غائبًا (نسخة قديمة من HTML) يعمل الـ Warp منطقيًا (نجوم + انتقال) بلا شاشة — لا أخطاء.

---

## 9) [28-6] كواكب متنوعة في الأفق (غازي/مائي/بركاني/جليدي) + دوال التحديث

### الفكرة
بدل جسمين صغيرين بلا هوية، نملأ الأفق بكواكب مختلفة المزاج: غازي بحلقة، مائي بأغلفة جوية زرقاء، بركاني يتوهج غلافه بنبض برتقالي، وجليدي باهت — أحجام 6–18 على ارتفاعات منخفضة (`elev` 0.06–0.18) أي «عند الأفق».

### الكود

```js
/* ============ [28-6] كواكب متنوعة في الأفق ============ */
const SP_HORIZON_STYLE = {
  gas:   { glow: 0xffb36b, atmo: 1.0 },
  water: { glow: 0x6fb8ff, atmo: 1.2 },
  lava:  { glow: 0xff5a2c, atmo: 1.6 },
  ice:   { glow: 0x9fe8ff, atmo: 1.1 }
};

function spMakeHorizonPlanet(kind, radius, phase = 0) {
  const style = SP_HORIZON_STYLE[kind] || SP_HORIZON_STYLE.gas;
  const group = new THREE.Group();

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 28, 20),
    new THREE.MeshBasicMaterial({ map: SPFX.planetTex(kind), fog: false })
  );
  group.add(core);

  const shell = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.18, 24, 16), SPFX.atmo(style.glow, style.atmo));
  group.add(shell);

  if (kind === 'gas') {
    // حلقة صغيرة للكوكب الغازي
    const inner = radius * 1.5, outer = radius * 2.15;
    const geo = new THREE.RingGeometry(inner, outer, 64, 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: SPFX.ringTex(), transparent: true, opacity: 0.55,
      side: THREE.DoubleSide, depthWrite: false, fog: false
    }));
    ring.rotation.x = 1.15;
    group.add(ring);
  }

  if (kind === 'lava') {
    // نبض الغلاف البركاني: يُنفَّذ من حلقة updateSky (حقل tick)
    group.userData.tick = (el) => {
      shell.material.uniforms.uStrength.value = style.atmo + Math.sin(el * 3.1 + phase) * 0.45;
    };
  }

  return group;
}
```

### كتلة `buildWorld` الكاملة (بديل السطور 2149–2165)

```js
/* ================= [28-1/2/3/6] سماء العوالم الفضائية ================= */
if (theme.space) {
  SPFX._tex = {}; // نسيج جديد لكل بناء: disposeScene يُتلف النسيج القديم عند مغادرة العالم

  const mkBody = (mesh, elev, ang, tilt, spin, tick) => {
    scene.add(mesh);
    state.spaceBodies.push({ mesh, elev, ang, tilt, spin, tick });
  };

  // [28-1] الكوكب العملاق
  const glowColor = { galaxy: 0xa78bfa, planet: 0xffb36b, planet_ice: 0x7fd8ff, planet_lava: 0xff5a2c }[themeKey] || 0xffb36b;
  const giant = spMakeGiant(glowColor);
  mkBody(giant, 0.3, 0.7, 0.92, 1.0, (el) => {
    const sh = giant.userData.shell;
    if (sh) sh.scale.setScalar(1 + Math.sin(el * 0.7) * 0.006); // تنفّس خفيف جدًا للغلاف
  });

  // [28-6] كواكب متنوعة في الأفق
  const skyDefs = themeKey === 'galaxy'
    ? [['gas', 16, 0.10, 2.6], ['water', 11, 0.06, 3.9], ['lava', 8, 0.14, 5.2], ['ice', 6, 0.18, 1.4]]
    : [['water', 13, 0.08, 2.2], ['lava', 9, 0.12, 4.4], ['gas', 18, 0.16, 5.6]];
  skyDefs.forEach(([kind, r, elev, ang], i) => {
    const mesh = spMakeHorizonPlanet(kind, r, i * 1.7);
    mkBody(mesh, elev, ang, 0.85 + (i % 2) * 0.1, rand(0.6, 1.2), mesh.userData.tick);
  });

  // [28-2] السديم
  spBuildNebula(scene);

  // [28-3] حزام الكويكبات
  spBuildBelt(scene);
}
```

### تعديل `updateSky` (نحو 2842–2847)

```js
  // كواكب عملاقة تدور ببطء في سماء العوالم الفضائية
  if (state.spaceBodies) for (const b of state.spaceBodies) {
    const a = b.ang + state.elapsed * 0.004 * b.spin;
    _v1.set(Math.cos(a) * b.tilt, b.elev, Math.sin(a) * b.tilt).normalize();
    b.mesh.position.copy(focus).addScaledVector(_v1, 620);
    b.mesh.rotation.y = state.elapsed * 0.01;
    if (b.tick) b.tick(state.elapsed, dt); // ← جديد: نبض الغلاف/وهج الحمم
  }
```

> ⚠️ دوال `tick` تعمل أثناء استخدام `_v1` داخل الحلقة نفسها — لا تستخدم `_v1/_v2/_v3` داخلها أبدًا (كل الأمثلة هنا لا تفعل).

### تعديل `animate` (نحو 3673)

```js
    updatePortals(dt);
    updateSpaceFX(dt); // ← جديد: سديم + حزام + محطة + Warp
    updateGems(dt);
```

### دالة التحديث الموحّدة (ألصقها بجوار `updatePortals` مثلًا)

```js
/* ============ تحديث سماء الفضاء: [28-2/3/4/5] ============ */
function updateSpaceFX(dt) {
  // السديم يلازم اللاعب ويدور ببطء شديد
  if (state.nebulaGroup) {
    state.nebulaGroup.position.copy(focusPos());
    state.nebulaGroup.rotation.y = state.elapsed * 0.002;
  }
  // حزام الكويكبات
  if (state.asteroidBelt) state.asteroidBelt.rotation.y += dt * 0.004;
  // المحطة
  const st = state.station;
  if (st) {
    st.holo.rotation.z += dt * 0.4;
    st.holo.material.opacity = 0.5 + Math.sin(state.elapsed * 2.2) * 0.2;
    st.beacon.opacity = 0.45 + Math.sin(state.elapsed * 4.2) * 0.35;
    st.armLights.forEach((m, i) => { m.opacity = Math.sin(state.elapsed * 3 + i * 2.1) > 0 ? 1 : 0.25; });
  }
  // Warp
  updateWarp(dt);
}
```

### ملاحظات أداء [28-6]
- كل كوكب = 2–3 استدعاءات (نواة + غلاف + حلقة اختيارية). 4 كواكب في المجرة و3 في غيرها = 8–11 استدعاءً.
- `atmo` يستعمل نفس مصدر الـ Shader للجميع → البرنامج يُترجم مرة واحدة ويُعاد استخدامه.
- لا ترفع عدد كواكب الأفق فوق 5 على الموبايل.

---

## 10) حصيلة الأداء الكاملة (سطح المكتب)

| العنصر | Draw calls | مثلثات تقريبية | ملاحظة |
|---|---|---|---|
| السديم [28-2] | 9 (5 موبايل) | 18 | sprite واحد لكل سحابة |
| الكوكب العملاق [28-1] | 4 | ~2.5k | نواة + غلاف + حلقتان |
| كواكب الأفق [28-6] | 8–11 | ~3k | 2–3 لكل كوكب |
| حزام الكويكبات [28-3] | 1 | ~15k | InstancedMesh |
| المحطة [28-4] | ~12 | ~4k | كل التكرار Instanced |
| Warp [28-5] | 0 | 0 | CSS فقط |
| **الإجمالي** | **~35** | **~25k** | بلا ظلال وبلا PointLight جديدة |

- **لا يزداد عبء خرائط الظل إطلاقًا**: كل الأجسام الجديدة بلا `castShadow` (الافتراضي false).
- **الموبايل:** يقلّ العدد تلقائيًا عبر `isTouch` (سديم 5، كويكبات 160، أعمدة الدرابزين 16، أذرع الإرساء 2).
- **الفهرسة/الذاكرة:** كل شيء يُضاف إلى `state.scene` → تنظيف تلقائي عبر `disposeScene` عند تبديل العالم.
- **قبل أي دمج** شغّل تشخيص الأداء الحالي (`19-performance.md`) وقارن الـ FPS بعد الدمج في «مجرة النجوم» تحديدًا لأنها أكثف سماء.

---

## 11) فخاخ التوافق (اقرأها قبل الدمج)

1. **`SPFX._tex` لكل بناء:** لا تخزّن أنسجة عبر العوالم؛ `disposeScene` سيُتلفها.
2. **ترتيب `travelTo`:** يجب إعادة تسمية الدالة الأصلية إلى `travelToInstant` أولًا، وإلا فسيكون لديك تعريفان باسم `travelTo` وآخر تعريف في الملف هو الفعّال.
3. **`updateSpaceFX` قبل `updateSky`:** في `animate`؛ لأن `updateSky` يكتب `starsMat.opacity` كل إطار، أما `size` فلا يمسّه — لهذا الـ Warp يعدّل `size` فقط.
4. **`_v1/_v2/_v3`:** محجوزة لدوال `updateSky`؛ لا تستخدمها في `tick` أو `updateSpaceFX`.
5. **البذرة (`state.worldSeed`):** كل التوزيع يستخدم `rand()` داخل `buildWorld` حيث `Math.random` مبدَّل بالمولّد المزروع → نفس البذرة = نفس السماء تمامًا.
6. **`RingGeometry` UV:** الشرائط تعتمد على إعادة رسم UV قبل دوران الـ mesh؛ إن عكست الترتيب بدت الحلقة كصبغة مسطّحة.
7. **`frustumCulled=false`** لحزام الكويكبات فقط؛ باقي الأجسام كرات طبيعية.
8. **المحطة بعد المدينة:** `freePoint` لا يتجنب المباني إن استُدعي قبل بنائها.
9. **`polygonOffset`** لسطح المحطة ضد وميض الأرض (z-fighting) — موجود في الـ material أعلاه.

---

## 12) قائمة تحقق للتجربة (QA)

- [ ] ادخل «مجرة النجوم»: العملاق يظهر بحلقتين وهالة متوهجة تُنبض بخفّة.
- [ ] الأفق فيه 4 كواكب مختلفة، والبركاني يتوهج نبضًا.
- [ ] السديم يظهر خلف النجوم ولا يمنع رؤيتها.
- [ ] حزام الكويكبات يدور ببطء ولا يختفي عند النظر في أي اتجاه.
- [ ] امشِ على المحطة: تستطيع الوقوف على الحلقة، والفوهة المركزية تصدّك.
- [ ] اقترب من بوابة واضغط `E`: يظهر Warp ثم تصل للعالم الآخر، وحجم النجوم عاد طبيعيًا.
- [ ] سافر 3 مرات ذهابًا وإيابًا: لا تسريب ذاكرة محسوس، ولا وميض أنسجة تالفة.
- [ ] ادخل عالمًا غير فضائي (مدينة): لا يظهر أي من العناصر أعلاه.
- [ ] على الموبايل: جرّب «مجرة النجوم» بدقة متوسطة — لا تهنيج عند أول دخول (تجميع الشيدر مرة واحدة).
- [ ] مع `prefers-reduced-motion`: خطوط السرعة تختفي والانتقال أهدأ.
