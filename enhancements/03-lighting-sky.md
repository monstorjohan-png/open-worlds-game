# 03 — تحسين الإضاءة والسماء (Lighting & Sky)

> **النطاق:** خطة + مقتطفات جاهزة للدمج في `open-world-games/index.html` — هذا الملف وحده هو المُسلَّم،
> ولا يُعدَّل `index.html` ضمن هذه المهمة. كل المقتطفات متوافقة مع الكود الحالي:
> Three.js **0.160.0** (importmap سطر 425)، `ACESFilmicToneMapping` + `SRGBColorSpace` (أسطر 528–530)،
> ودوالب مساعدة موجودة أصلًا: `makeCanvas` (587)، `rand/randim/clamp/lerp` (438–441)، `groundY`، `focusPos` (1412).
>
> **الترتيب حسب التأثير البصري لكل نقطة جهد** — ابدأ من P0 ونزولًا. كل مرحلة تعمل مستقلة وقابلة للاختبار وحدها.

---

## 0) التشخيص الحالي (ما وجدته فعلًا في الكود)

| العنصر | الوضع الحالي | المرجع |
|---|---|---|
| لون السماء | لون واحد مسطّح `scene.background = theme.skyDay` ثم يُمزج كاملًا نحو الغروب/الليل في `updateSky` — لا تدرّج أفق/قبة، ولا توهّج حول الشمس | `buildWorld` سطر 812؛ `updateSky` أسطر 1363–1368 |
| الضباب | `THREE.Fog` خطّي، لونه = لون السماء الكلي نفسه (`fog.color.copy(_c1)`)، و`near/far` يُقربان ليلًا فقط | أسطر 813، 1369–1371 |
| الإضاءة | `HemisphereLight` + `DirectionalLight` واحد (يتحول لقمر ليلًا)، ظلال `PCFSoftShadowMap` ‏2048، كاميرا ظل ±95 تتبع اللاعب — أساس سليم | أسطر 817–824، 1378–1388 |
| الشمس/القمر | كرتان `MeshBasicMaterial` مسطّحتان: شمس نصف قطرها 20 على بعد 640 (≈3.6° قطر زاوي — أكبر 7× من الحقيقي)، قمر 13 — بلا هالة ولا ملمس ولا تلاشٍ عند الأفق | أسطر 837–838، 1390–1394 |
| النجوم | 900 نقطة بيضاء موحّدة الحجم والسطوع (`size:1.9`) بلا وميض ولا تدرّج نحو الأفق | أسطر 826–835، 1395–1396 |
| السحب | 11 مجموعة كرات `MeshBasicMaterial` أبيض غير مُضاء (أبيض نقي حتى وقت الغروب)، 3–5 كرات مفرغة لكل سحابة — مظهر "كرات قطن بلاستيكية" | أسطر 1106–1122، 1402 + الانجراف 2067–2071 |
| مصابيح الشارع | `InstancedMesh` أعمدة+رؤوس منطفئة + دوائر أرضية `CircleGeometry(4.4)` بلون موحّد و**حافة حادة مرئية**؛ لا `PointLight` حقيقية إطلاقًا (وهذا صواب للأداء — انظر §8) | أسطر 960–987، 1400–1401 |
| الألوان/التعريض | ACES ‏1.12 ثابت ليلًا ونهارًا؛ لون `hemi.groundColor` لا يتغير أبدًا؛ لا لون دافئ "ساعة ذهبية" على نصف الظل | أسطر 528–529، 1388–1389 |
| دورة اليوم | يوم كامل = 380 ثانية (`dt/380*24` سطر 1360) ⇒ مرحلة الغروب الذهبي كلها ~15–25 ثانية حقيقية فقط | سطر 1360، `dayParams` ‏1352–1357 |

**نقاط القوة التي لا نلمسها:** ACES+SRGB، ظلال PCFSoft تتبع `focusPos`، الإضاءة المحيطية تناسب الموبايل، رؤوس المصابيح `InstancedMesh`،
وإقران انبعاث النوافذ بالمصباح/الليل (أسطر 1397–1401). كل المقترحات أدناه تحسينات فوق هذا الأساس، لا استبدال.

**أخطر عيبين بصريًا اليوم:** (1) السماء لون واحد ⇒ الأفق يبدو "جدارًا" خلف المباني البعيدة، (2) عند الغروب يتبدل لون السماء كله دفعة واحدة
فيبدو كل شيء برتقاليًا مسطّحًا بدل تدرّج قبة أرجوانية ← أفق ناري ← وهج حول الشمس.

---

## 1) خارطة الطريق مرتّبة بالأثر البصري

| # | التحسين | الأثر | الكلفة | أين يُدمج |
|---|---|---|---|---|
| **P0-1** | **قبة سماء متدرجة بـ Shader** ( zenith→horizon→أسفل) + قرص/هالة شمس مدمجة | ★★★★★ | Draw call واحد + ALU بسيط لكل بكسل | جديد + استبدال سطر 812 و1368 |
| **P0-2** | **فصل لون الضباب عن لون القبة** (= لون الأفق فقط) + غروب/ساعة ذهبية حقيقية (شمس، hemi، ضباب، تعريض) | ★★★★☆ | صفر عمليًا (حسابات ألوان موجود أصلًا) | `updateSky` ‏1363–1392 |
| **P0-3** | **شمس/قمر بـ Sprites**: هالة ناعمة للشمس بدل الكرة، قمر ملمسي بهلال ثابت، تلاشٍ عند الأفق، تصحيح اتجاه القمر | ★★★★☆ | Sprite لكل منهما | استبدال 837–838 (نفس أسماء state) |
| **P1-4** | **نجوم أجمل**: Shader بنقاط ناعمة ملمسيّة، أحجام/ألوان متفاوتة، وميض، تلاشٍ قرب الأفق | ★★★☆☆ | 900 رأس فقط | استبدال 826–835 و1396 |
| **P1-5** | **سحب بـ Sprites ملمسية ملوّنة** بدل كرات بيضاء | ★★★☆☆ | أقل من الحالي (1 Sprite/سحابة بدل 3–5 Mesh) | استبدال 1106–1122 و1402 |
| **P1-6** | **إضاءة ليلية مقنعة**: برك ضوء ناعمة الحافة + هالات عند الرأس + 4 مصابيح `PointLight` مُعادة التموضع + كشّاف لاعب/سيارة | ★★★★☆ (ليلًا) | 4 PointLight بلا ظل + 1 SpotLight | تعديل 960–987 و1400–1401 |
| **P2-7** | مصباح اتجاهات مكمّل (fill) بلا ظل وقت الغروب (يرفع جانب الظل بلون وردي) | ★★☆☆☆ | DirectionalLight بلا ظل | بجانب 819 |
| **P2-8** | لمسات: تعريض ديناميكي، إعتام ظلال القمر، `normalBias` ديناميكي عند الشمس المنخفضة | ★★☆☆☆ | صفر | `updateSky` |
| **✘** | Bloom/Post-processing — **لا نفعله** (انظر §9) | — | عالٍ على الموبايل | — |

---

## 2) P0-1 — قبة سماء متدرّجة بـ Shader (أكبر قفزة بصرية)

### لماذا
لون واحد ⇒ لا يمكن لأفق أن يكون فاتحًا بينما القمة زرقاء عميقة، ولا أن يتوهج الأفق نارًا عند الغروب بينما القمة أرجوانية،
وخط التقاء الأرض بالسماء يفضح نفسه دائمًا. القبة المتدرجة بثلاثة ألوان + هالة شمس اتجاهية تحلّ هذا كله في Shader من ~25 سطرًا.

### الكود الجاهز
يُضاف قبل `dayParams` (نحو سطر 1350، بجانب `_c1/_c2/_c3`) — ملاحظة: ألوان الـUniforms من نوع `THREE.Color`
تمر دائمًا بمساحة العمل الخطية (ColorManagement في r160)، لذا صفحة الـ fragment **يجب** أن تنتهي بسطري
`tonemapping_fragment` و`colorspace_fragment` وإلا بدت الألوان باهتة مغسولة (تخطّي الـShader المخصص لمنظومة الألوان هي أشهر حفرة هنا):

```js
/* ----- Sky dome: gradient + sun glow (replaces flat scene.background) ----- */
const _skyTop = new THREE.Color(), _skyHor = new THREE.Color(), _skyBot = new THREE.Color();
const SKY = { // palettes are module-level constants: never allocate Colors per-frame
  duskTop:new THREE.Color(0x33407e), duskHor:new THREE.Color(0xff9a44), duskBot:new THREE.Color(0x8a5570),
  nightTop:new THREE.Color(0x020617), nightHor:new THREE.Color(0x101c48),
  nightHorNeon:new THREE.Color(0x241a5e), nightBot:new THREE.Color(0x060a1e),
  sand:new THREE.Color(0xf2c184), white:new THREE.Color(0xffffff),
  sunLow:new THREE.Color(0xffd9a0), sunSet:new THREE.Color(0xff7a38),
  hemiWarm:new THREE.Color(0xffc38a), hemiNight:new THREE.Color(0x2a3a6e),
  groundWarm:new THREE.Color(0xd9a066), groundNight:new THREE.Color(0x0a0d18),
};
function skyDomeMaterial(){
  return new THREE.ShaderMaterial({
    uniforms:{
      uTop:{value:new THREE.Color(0x3a7bd5)}, uHorizon:{value:new THREE.Color(0xbfe6f7)},
      uBottom:{value:new THREE.Color(0x8fb8d8)}, uSunDir:{value:new THREE.Vector3(0,1,0)},
      uSunColor:{value:new THREE.Color(0xffffff)}, uSunI:{value:1.0},
    },
    side:THREE.BackSide, depthWrite:false, fog:false,
    vertexShader:`
      varying vec3 vDir;
      void main(){ vDir = position; // sphere is only translated, never rotated/scaled => local dir == world dir
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader:`
      varying vec3 vDir;
      uniform vec3 uTop,uHorizon,uBottom,uSunDir,uSunColor; uniform float uSunI;
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uTop,   pow(clamp(h,0.0,1.0), 0.55))
          : mix(uHorizon, uBottom,pow(clamp(-h,0.0,1.0), 0.70));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(s,900.0)*3.0      // sun disk (stylised ~2deg)
                          + pow(s, 90.0)*0.55     // inner glow
                          + pow(s,  6.0)*0.20)    // wide warm wash near the sun
               * uSunI;
        gl_FragColor = vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
function makeSkyDome(){
  const m = new THREE.Mesh(new THREE.SphereGeometry(880,32,16), skyDomeMaterial());
  m.frustumCulled = false; m.renderOrder = -1; return m;
}
```

### الإنشاء داخل `buildWorld` — استبدال السطرين 812–813
```js
  scene.background = null; // the dome covers everything; solid fallback lives in scene0 (menu)
  scene.fog = new THREE.Fog(theme.skyDay.getHex(), theme.fogNear, theme.fogFar);
  const skyDome = makeSkyDome(); scene.add(skyDome);
  state.skyDome = skyDome; state.skyMat = skyDome.material;
```
(يُضاف `skyDome:null, skyMat:null` لحقل state عند سطر 513. `disposeScene` الحالي يتصرف معها تلقائيًا لأنها داخل المشهد.)

### حساب الألوان الثلاثة — دالة مساعدة + استبدال كتلة 1363–1368 في `updateSky`
الاختلاف الجوهري عن الحالي: **نشتق لونين مختلفين اليوم من `skyDay`** بدل لون واحد، و**الضباب يأخذ لون الأفق فقط**:
```js
function skyColors(theme, night, dusk, outTop, outHor, outBot){
  if(theme.skyTop) outTop.setHex(theme.skyTop);
  else outTop.copy(theme.skyDay).offsetHSL(0, 0.10, 0.12);          // deeper zenith
  if(theme.skyHor) outHor.setHex(theme.skyHor);
  else outHor.copy(theme.skyDay).lerp(SKY.white, 0.55);              // pale horizon
  outBot.copy(outHor).offsetHSL(0, 0, -0.12);
  const neon = theme.buildingMode==='night';
  if(theme.buildingMode==='desert') outHor.lerp(SKY.sand, 0.35*(1-night)*(1-dusk*0.5)); // sandy noon haze
  outTop.lerp(SKY.duskTop, dusk * (neon?0.30:0.65));
  outHor.lerp(SKY.duskHor, dusk * (neon?0.25:0.85));
  outBot.lerp(SKY.duskBot, dusk * 0.60);
  outTop.lerp(SKY.nightTop, night);
  outHor.lerp(neon ? SKY.nightHorNeon : SKY.nightHor, night);
  outBot.lerp(SKY.nightBot, night);
}
```
وفي `updateSky` يُستبدل سطرا `state.scene.background.copy(_c1)` بالسطر التالي (وبقية الأسطر من 1369 تُعدَّل في §3):
```js
  skyColors(theme, night, dusk, _skyTop, _skyHor, _skyBot);
  // ...later, after sun color is decided (see §3):
  if(state.skyMat){
    const u = state.skyMat.uniforms;
    u.uTop.value.copy(_skyTop); u.uHorizon.value.copy(_skyHor); u.uBottom.value.copy(_skyBot);
    u.uSunDir.value.copy(sunDir); u.uSunColor.value.copy(sun.color);
    u.uSunI.value = clamp((elev+0.10)*6, 0, 1);   // sun disk/halo sinks & fades below horizon
  }
  if(state.skyDome) state.skyDome.position.copy(focus); // same pattern as stars (line 1395)
```
> ملاحظة دقة: `sunDir` هو `_v1` نفسه — `.copy()` ينسخ القيم لا المرجع، فلا مشكلة من إعادة استخدامه لاحقًا.

### (اختياري، موصى به) حقول `skyTop/skyHor` في `THEMES` — 8 أسطر
الاشتقاق التلقائي من `skyDay` يعمل لكل الثيمات، لكن الألوان الصريحة أضبط (خصوصًا الصحراء التي `skyDay` فيها برتقالي أصلًا):
```js
city:   skyTop:0x3d7bd6, skyHor:0xc4e6f5,
night:  skyTop:0x03071f, skyHor:0x16215c,
island: skyTop:0x2e9fd8, skyHor:0xcdf3f0,
desert: skyTop:0x6fa8dc, skyHor:0xf6cf9a,
```
تُضاف بجانب `skyDay` في أسطر 449/462/475/488. **لا تُغيّر `skyDay` نفسه** — ما زال يُستخدم مبدئيًا للضباب ولون الخلفية الاحتياطي.

### تحذيرات خاصة بالقبة
- **نصف القطر 880** داخل `camera.far=1600` (سطر 532) وخارج النجوم (760) والشمس/القمر (640–700). لا تغيّر `far` ولا تضع القبة فوق 1500.
- `frustumCulled=false` إلزامي: الكرة تتحرك مع `focus` ومركزها قد يخرج من الـfrustum رغم أنها تحيط بالكاميرا.
- المستوى البعيد `far apron` ‏1800×1800 (سطر 852) يمتد خارج القبة عند الزوايا — لا مشكلة: يُرسَم فوقها ويذوب في الضباب بلون الأفق
  المطابق للون الأفق في القبة ⇒ لا خطّ التقاء. **لهذا بالذات يجب أن يكون لون الضباب = `uHorizon` لا `uTop`.**
- القطع `SphereGeometry(880,32,16)` كافٍ؛ الزيادة لا تغيّر التدرج (التدرج يُحسب لكل بكسل من الاتجاه لا من الرؤوس).
- القبة عديمة الحركة بلا دوران: مقبولة تمامًا (الليل/النهار يتغيران بالألوان وموضع الشمس لا بلفّ النسيج).

---

## 3) P0-2 — الغروب الذهبي الحقيقي + الضباب + التعريض

### ما يتغير
1. **الضباب = لون الأفق** دائمًا، ويقترب أكثر عند الغروب (وهج/غبرة) لا عند الليل فقط.
2. **لون الشمس بمرحلتين**: أبيض ← ذهبي `#ffb36b` ← أحمر غروب `#ff7a38` كلما انخفضت أكثر.
3. **`hemi` يتلوّن دافئًا وقت الغروب** (سماء وردية + أرض رملية) بدل القفز مباشرة للزرقة الليلية — نصف الظل هو ما يصنع "الذهبي".
4. **تعريض ديناميكي ناعم**: أعلى قليلًا عند الغروب (إبراز التوهج)، أخفض ليلًا (عمق للنيون والنجوم) — دون لمس واجهة HUD (التعريض على الـrenderer ثلاثي الأبعاد فقط).

### المقتطف (استبدال الأسطر 1368–1371 و1382–1383 و1388–1389)
```js
  skyColors(theme, night, dusk, _skyTop, _skyHor, _skyBot);
  state.scene.fog.color.copy(_skyHor);                                   // horizon, NOT zenith
  state.scene.fog.near = lerp(theme.fogNear, 45, Math.max(night, dusk*0.35));
  state.scene.fog.far  = lerp(theme.fogFar, 260, night) * (1 - dusk*0.22); // golden haze rolls in
  renderer.toneMappingExposure = lerp(lerp(1.12, 0.94, night), 1.18, dusk*0.35);
```
```js
  if(elev > -0.04){
    sun.intensity = theme.sunInt * clamp(elev*1.6 + 0.12, 0, 1);
    sun.color.setHex(0xffffff).lerp(_c2.setHex(0xffb36b), clamp(dusk*1.4,0,1));
    if(elev < 0.15) sun.color.lerp(SKY.sunSet, clamp((0.15-elev)/0.15,0,1)*0.6); // deep-red last minutes
  }
```
```js
  state.hemi.intensity = lerp(theme.hemiInt, 0.22, night) * (0.55 + 0.45*clamp(elev+0.3,0,1));
  state.hemi.color.copy(_c2.setHex(theme.hemiSky)).lerp(SKY.hemiWarm, dusk*0.55).lerp(SKY.hemiNight, night);
  state.hemi.groundColor.setHex(theme.hemiGround).lerp(SKY.groundWarm, dusk*0.5).lerp(SKY.groundNight, night);
```
**لا نغيّر `dayParams`** — إرجاعه `{elev,night,dusk}` يكفي، ونداؤه الآخر (سطر 1940) لا يتأثر.
(إن أردت تمييز الفجر عن الغروب لاحقًا: `golden = clamp(1-Math.abs(elev-0.12)*3.2,0,1)` يُضاف للإرجاع دون كسر أي مستدعٍ.)

### ملاحظة توقيت مهمة
بسرعة الدورة الحالية (يوم كامل 380s) لا تدوم "الساعة الذهبية" إلا ~20 ثانية. الخيارات: (أ) إبطاء الدورة إلى ~600s — يطيل أيضًا الليل،
(ب) توسيع شريط `dusk` في `dayParams` ‏(سطر 1355: من `*2.6` إلى `*1.8`) فيطول الغروب دون إبطاء اليوم كله. **موصى بـ(ب)** إن شكا اللاعبون من لحاق الغروب؛
لا تفعل (أ) ضمن هذه الحزمة حتى لا تنكسر إيقاعات بقية الأنظمة.

---

## 4) P0-3 — شمس وقمر بـ Sprites (هالة + هلال + تلاشٍ)

### لماذا
الكرة `MeshBasic` الحالية: حافة حادة، لون واحد، حجم مبالغ (شمس 3.6°). ولأنها كرة حقيقية تُضاء فيها "جهة" لا معنى لها بـBasic.
الـSprite المواجه للكاميرا + نسيج تدرّج شعاعي (canvas) يعطي الهالة الناعمة المُحاكية للتوهج الجوي، والقمر يمكن رسمه ملمسيًا مرة واحدة.

### نسيجان مولّدان (يُضافان بجانب `makeCanvas` نحو سطر 593، ويُستدعيان داخل `buildWorld`)
```js
function glowTexture(){ // soft radial falloff: sun halo, lamp pools, halos, stars
  return makeCanvas(128,128,(g)=>{
    const gr = g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'rgba(255,255,255,1)');  gr.addColorStop(0.25,'rgba(255,255,255,0.55)');
    gr.addColorStop(0.6,'rgba(255,255,255,0.16)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0,0,128,128);
  });
}
function moonTexture(){ // gibbous moon with craters, carved crescent shadow
  return makeCanvas(128,128,(g)=>{
    g.fillStyle = '#e9f2ff'; g.beginPath(); g.arc(64,64,56,0,7); g.fill();
    g.fillStyle = 'rgba(155,172,200,0.55)';
    for(const [x,y,r] of [[45,52,9],[76,70,12],[56,84,7],[86,44,6]]){ g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(100,44,50,0,7); g.fill();
  });
}
```

### استبدال الأسطر 837–839 — بنفس أسماء الحقول حتى لا يتغير أي سطر آخر تقريبًا
```js
  const glowTex = glowTexture(); state.glowTex = glowTex; // shared by lamps/stars below
  const sunBall = new THREE.Sprite(new THREE.SpriteMaterial({
    map:glowTex, color:0xfff0a8, transparent:true, opacity:0.95,
    blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
  sunBall.scale.set(150,150,1); // soft halo; the hard disk now lives in the sky shader (pow 900)
  const moonBall = new THREE.Sprite(new THREE.SpriteMaterial({
    map:moonTexture(), transparent:true, opacity:0.95, depthWrite:false, fog:false }));
  moonBall.scale.set(58,58,1);
  scene.add(sunBall,moonBall); state.sunBall = sunBall; state.moonBall = moonBall;
```
(يُضاف `glowTex:null` لحقول state عند 513. مشاركة نفس النسيج بين مواد مختلفة آمنة — و`disposeScene` يستدعي `map.dispose()` متكررًا دون ضرر.)

### تعديلات `updateSky` (استبدال 1390–1394)
```js
  state.sunBall.position.copy(focus).addScaledVector(sunDir,700);
  state.sunBall.visible = elev > -0.09;
  state.sunBall.material.opacity = clamp((elev+0.09)*6,0,1) * 0.95;
  state.sunBall.material.color.copy(sun.color); // halo follows directional-light color incl. deep sunset red
  state.moonBall.position.copy(focus).addScaledVector(moonDir,700);
  state.moonBall.visible = night > 0.15 && moonDir.y > 0.02;
  state.moonBall.material.opacity = clamp((night-0.15)*2.5,0,0.95);
  const ms = 58 + dusk*10; state.moonBall.scale.set(ms,ms,1); // slight warm swell at moonrise
```

### إصلاح اتجاه القمر (سطر 1376)
الحالي: `moonDir.y = Math.max(0.25,-elev)` ⇒ القمر **لا يغرب أبدًا** ويقفز عند الفجر. الأصح مرآة الشمس مع هامش غروب:
```js
  const moonDir = _v2.set(-Math.cos(ang), Math.max(-elev,-0.05), -0.4).normalize();
```
وسطر الشمس 1375 لا يحتاج تغييرًا (`Math.max(elev,-1)` زائد لكن غير ضار؛ اتركه لتقليل نطاق التعديل).

### تحذيرات
- الـSprite بشفافية عادية للقمر (لا `Additive`): الـAdditive لا يستطيع "محو" ظل الهلال المنحوت في النسيج.
- `depthWrite:false` لكليهما (يمنع هالات مربعة حول الشمس ويمنع قصّ النجوم)، لكن `depthTest` يبقى مفعلًا ⇒ المباني تحجب الشمس/القمر المنخفضين كما يجب.
- مكان الـSprite ‏700 < نجوم 760 < قبة 880: ترتيب الأعماق طبيعي والرسم الشفاف مرتب حسب البعد تلقائيًا.

---

## 5) P1-4 — نجوم أجمل (Shader نقاط بنحو 30 سطرًا)

الحالي: نقطة مربعة `PointsMaterial` موحّدة 1.9px بيضاء. الجديد: قرص ناعم ملمسي، حجم وسطع وميض لكل نجمة،
ألوان حرارة خفيفة (أبيض/أزرق/دافئ)، وتلاشٍ قرب الأفق حتى لا تلمع النجوم "تحت" خط الأرض عند الحواف.

### استبدال كتلة النجوم (أسطر 826–836)
```js
  { // stars: soft round points, per-star size/phase/colour, horizon fade, twinkle
    const n=900, pos=new Float32Array(n*3), col=new Float32Array(n*3),
          ph=new Float32Array(n), sz=new Float32Array(n);
    const c=new THREE.Color();
    for(let i=0;i<n;i++){
      const a=rand(0,Math.PI*2), e=Math.acos(rand(-0.05,1)), r=760;
      pos[i*3]=Math.sin(e)*Math.cos(a)*r; pos[i*3+1]=Math.cos(e)*r+40; pos[i*3+2]=Math.sin(e)*Math.sin(a)*r;
      c.setHex(pick([0xffffff,0xffffff,0xdceaff,0xffe9c9])).offsetHSL(0,0,rand(-0.12,0.05));
      col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b;
      ph[i]=rand(0,Math.PI*2);
      sz[i]=(Math.random()<0.06 ? rand(3.0,4.2) : rand(1.2,2.4)) * renderer.getPixelRatio(); // ~6% bright stars
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('aColor',new THREE.BufferAttribute(col,3));
    geo.setAttribute('aPhase',new THREE.BufferAttribute(ph,1));
    geo.setAttribute('aSize',new THREE.BufferAttribute(sz,1));
    const mat=new THREE.ShaderMaterial({
      uniforms:{ uTime:{value:0}, uOpacity:{value:0}, uMap:{value:state.glowTex} },
      transparent:true, depthWrite:false, fog:false, blending:THREE.AdditiveBlending,
      vertexShader:`
        attribute vec3 aColor; attribute float aPhase; attribute float aSize;
        varying vec3 vC; varying float vTw; varying float vFade; uniform float uTime;
        void main(){
          vC = aColor;
          vTw = 0.74 + 0.26*sin(uTime*2.2 + aPhase);
          vFade = smoothstep(0.02, 0.28, normalize(position).y);
          gl_PointSize = aSize;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }`,
      fragmentShader:`
        varying vec3 vC; varying float vTw; varying float vFade;
        uniform float uOpacity; uniform sampler2D uMap;
        void main(){
          float a = texture2D(uMap, gl_PointCoord).a;
          gl_FragColor = vec4(vC, a * uOpacity * vTw * vFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const stars=new THREE.Points(geo,mat);
    stars.frustumCulled=false; scene.add(stars);
    state.stars=stars; state.starsMat=mat;
  }
```
### استبدال سطر 1396
```js
  if(state.starsMat){ state.starsMat.uniforms.uTime.value = state.elapsed;
                      state.starsMat.uniforms.uOpacity.value = night*0.95; }
```
**ترتيب الإنشاء:** كتلة النجوم (826) قبل إنشاء `glowTex` (837) حاليًا — انقل إنشاء `glowTex` إلى قبل سطر 826
(أو أنشئه عند سطر 812). `normalize(position)` صحيحة لأن الشبكة تتمركز على الأصل محليًا والشبكة كلها تُنقَل مع `focus` (سطر 1395).

**تحذيرات:** لا تُكثر ارتفاع `aSize` — النقطة الكبيرة في fragment shader تكلّف overdraw؛ الحد الأقصى 4.2px device كافٍ.
وميض الـ`opacity` الكلي الجماعي (بديل رخيص) مرفوض: يبدو كـ"نفس" جماعي للسماء كلها. الوميض الفردي أعلاه هو الصواب.

---

## 6) P1-5 — سحب أجمل (Sprite واحد ملمسي لكل سحابة، مُلوّن بدل أبيض)

الحالي كرات بيضاء صلبة لا تتأثر بالشمس إطلاقًا. الـSprite الملمسي: حافة ناعمة متماوجة، وتلوينه بـ `material.color`
يجعله ورديًا عند الغروب ورماديًا مزرقًا ليلًا تلقائيًا — كله في سطرين في `updateSky`.

### نسيج السحابة (يُضاف بجانب `glowTexture`)
```js
function cloudTexture(){ // clustered radial puffs on a wide canvas -> one billboard per cloud
  return makeCanvas(512,256,(g,w,h)=>{
    for(let i=0;i<24;i++){
      const x=w*0.5+rand(-w*0.34,w*0.34), y=h*0.58+rand(-h*0.10,h*0.16), r=rand(40,98);
      const gr=g.createRadialGradient(x,y,0,x,y,r);
      gr.addColorStop(0,'rgba(255,255,255,0.50)'); gr.addColorStop(0.55,'rgba(255,255,255,0.24)');
      gr.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
    }
  });
}
```

### استبدال كتلة السحب (أسطر 1106–1122) — نفس واجهة `state.clouds/cloudsMat` وحلقة الانجراف (2067–2071) تعمل كما هي
```js
  { // ----- clouds: textured billboards (tintable), 1 draw each
    const cmat = new THREE.SpriteMaterial({ map:cloudTexture(), transparent:true, opacity:0.80,
      depthWrite:false, fog:false });
    state.cloudsMat = cmat;
    for(let i=0;i<14;i++){
      const sp = new THREE.Sprite(cmat);
      const w = rand(55,115); sp.scale.set(w, w*rand(0.30,0.38), 1);
      sp.position.set(rand(-270,270), rand(66,112), rand(-270,270));
      scene.add(sp); state.clouds.push(sp);
    }
  }
```
### استبدال سطر 1402 (تلوين السحب مع الغروب/الليل)
```js
  if(state.cloudsMat){
    state.cloudsMat.color.setHex(0xffffff).lerp(_c2.setHex(0xffab7a), dusk*0.65).lerp(_c3.setHex(0x2c3a5c), night);
    state.cloudsMat.opacity = 0.80 - night*0.35;
  }
```
**تحذيرات:** الـSprite الكبيرة هي أغلى overdraw جديد على الموبايل — لا تتجاوز ~14 سحابة ولا مقاسات فوق 115،
وأبقِ `opacity` تحت 0.85 (التراكم فوق السماء يغسلها). لا `castShadow` للسحب أبدًا (ظل سحابة حقيقي يتطلب خريطة ظل ثانية — ظل مزيّف متحرك P2 اختياري إن رغبت، لكنه ليس ضمن هذه الحزمة).
الخيار البديل الأرخص بصريًا لو رفضت الـSprites: إبقاء الكرات لكن بـ`MeshStandardMaterial` مُضاء فعليًا بالشمس —
مقبول لكن الحواف الصلبة تبقى. الـSprite هو الاختيار الموصى.

---

## 7) P1-6 — الإضاءة الليلية والمصابيح (ثلاث طبقات، بلا انفجار مصابيح)

المبدأ الحاكم: **مئات المصابيح الحقيقية مستحيلة** في رندر أمامي (Forward) — كل `Light` تُضاف تُعيد تجميع برامج كل المواد
`MeshStandardMaterial` في المشهد وتكلّف كل بكسل. الحل ثلاثي الطبقات بمجموع Draw Calls ثابت:

### 7-أ) برك ضوء ناعمة الحافة (استبدال `lampGlowMat` في 974–976)
الدائرة الحالية ذات الحافة الحادة هي المشكلة؛ استبدلها بمستوٍ بنسيج `glowTex`:
```js
    const glowGeo = new THREE.PlaneGeometry(11,11); glowGeo.rotateX(-Math.PI/2);
    state.lampGlowMat = new THREE.MeshBasicMaterial({ color:0xffd98a, map:state.glowTex,
      transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:true });
    const glows = new THREE.InstancedMesh(glowGeo, state.lampGlowMat, spots.length);
    glows.renderOrder = 2; // after ground, before transparents sorting issues
```
وعدّل سطر 1400: `if(state.lampGlowMat) state.lampGlowMat.opacity = night*0.38;` (النسيج مركزه أقوى من اللون الموحّد).
(يُحفظ `state.lampSpots = spots;` داخل كتلة المصابيح، ويُصفَّر في إعادة التعيين سطر 806.)

### 7-ب) هالات عند رؤوس المصابيح بنقطة واحدة (Draw call واحد لكل المشهد)
```js
    { // instanced lamp-head halos as Points (single draw call)
      const hp = new Float32Array(spots.length*3);
      spots.forEach((sp,i)=>{ hp[i*3]=sp.x; hp[i*3+1]=groundY(sp.x,sp.z)+5.45; hp[i*3+2]=sp.z; });
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp,3));
      state.lampHaloMat = new THREE.PointsMaterial({ size:7, sizeAttenuation:true, map:state.glowTex,
        color:0xffdf9e, transparent:true, opacity:0, blending:THREE.AdditiveBlending,
        depthWrite:false, fog:false });
      const halos = new THREE.Points(hg, state.lampHaloMat); halos.frustumCulled=false;
      scene.add(halos);
    }
```
وفي `updateSky` بجانب 1400–1401: `if(state.lampHaloMat) state.lampHaloMat.opacity = night*0.85;`
(إبقاء سطر 1401 كما هو لرأس المصباح المنبعث نفسه — الهالة فوقه هي ما يُرى من بعيد.)

### 7-ج) مصابيح حقيقية مُجمّعة (Pool) — 4 فقط، لأقرب المصابيح للاعب
تُنشأ عند البناء بـ`intensity=0` (إنشاؤها قبل أول Render يمنع إعادة تجميع البرامج أثناء اللعب)، بلا ظلال إطلاقًا:
```js
  // after sunLight creation (~line 824) inside lamps block or right after it:
  state.lampLights = [];
  for(let i=0;i<4;i++){
    const pl = new THREE.PointLight(0xffd9a0, 0, 20, 2);
    pl.castShadow = false; scene.add(pl); state.lampLights.push(pl);
  }
```
```js
  // in updateSky, after lamp lines (1400-1401):
  if(state.lampLights && state.lampLights.length && state.lampSpots && state.lampSpots.length){
    state._lampT = (state._lampT||0) + dt;
    if(state._lampT > 0.2){ state._lampT = 0;                 // reposition 5x/s, not per frame
      const arr = state._lampNear || (state._lampNear = []);
      arr.length = 0;
      for(const sp of state.lampSpots){
        const dx=sp.x-focus.x, dz=sp.z-focus.z, d2=dx*dx+dz*dz;
        if(d2 < 32*32) arr.push({sp,d2});
      }
      arr.sort((a,b)=>a.d2-b.d2);
      state.lampLights.forEach((pl,i)=>{
        const e = arr[i];
        if(e && night > 0.03){
          pl.position.set(e.sp.x, groundY(e.sp.x,e.sp.z)+5.1, e.sp.z);
          pl.intensity = night * 55 * (1 - Math.sqrt(e.d2)/32);
        } else pl.intensity = 0;
      });
    }
  }
```
> **حفرة أرقام r160:** منذ r155 مصابيح النقاط فيزيائية الافتراضيًا (`decay=2`، الشدة بالشموع) — شدة 1–2 (أسلوب قديم) لا تُرى إطلاقًا.
> القيم الصحيحة هنا عشرات (40–80). الـ`DirectionalLight` (الشمس) لا يتأثر — شدته بلا بعد كما هو.

### 7-د) كشّاف اللاعب/السيارة (1 SpotLight بلا ظل) — أثر ليلي كبير بكلفة مصباح واحد
يُنشأ كالـPool أعلاه (`castShadow=false`)، ويُوجَّه في اتجاه نظر الكاميرا أفقيًا (خلف السيارة عند القيادة = اتجاه سيرها):
```js
  const head = new THREE.SpotLight(0xffe9bb, 0, 42, 0.55, 0.85, 1.4);
  head.castShadow = false; scene.add(head); scene.add(head.target); state.headLight = head;
```
```js
  if(state.headLight){ // after moon lines (~1394), reuse a spare temp: declare const _v4 near _v1.._v3 (1411)
    camera.getWorldDirection(_v4); _v4.y = 0;
    if(_v4.lengthSq() < 1e-4) _v4.set(0,0,-1); _v4.normalize();
    state.headLight.position.copy(focus); state.headLight.position.y += 2.2;
    state.headLight.target.position.copy(focus).addScaledVector(_v4,20);
    state.headLight.target.position.y = focus.y + 0.4;
    state.headLight.target.updateMatrixWorld();
    state.headLight.intensity = night * 70;
  }
```
(حقول state تُضاف: `lampSpots:[], lampLights:[], lampHaloMat:null, headLight:null, glowTex:null, skyDome:null, skyMat:null` — وإعادة تعيين `lampSpots=[]` في سطر 806.)

---

## 8) P2 — لمسات أخيرة (اختيارية، كلٌّ مستقل)

**8-1 مصباح تعبئة غروبي بلا ظل** (يرفع جانب الظل بلون وردي وقت الغروب — أرخص "انعكاس جوّي"):
```js
  const fill = new THREE.DirectionalLight(0xff9d7a, 0); fill.castShadow = false;
  scene.add(fill); scene.add(fill.target); state.fillLight = fill;
  // in updateSky after sun block:
  state.fillLight.position.copy(focus).addScaledVector(sunDir,-120); // opposite the sun
  state.fillLight.target.position.copy(focus); state.fillLight.target.updateMatrixWorld();
  state.fillLight.intensity = dusk * 0.45;
```
**8-2 ظلال القمر أنعم:** سطر 1386: `sun.intensity = 0.32` ← `sun.intensity = 0.24 + night*0.18;` مع رفع أرضية الـhemi ليلًا في ثيم النيون فقط
(`hemiInt` ليلًا صار 0.22 — كافٍ مع الـPool lights). لا تغيّر حجم خريطة الظل من هنا — مُعالج أصلًا في `#qualitySel` أسطر 2043–2047.
**8-3 عند الشمس المنخفضة** ترتجف الظلال الطويلة: `sun.shadow.normalBias = lerp(0.4, 0.7, dusk);` سطر واحد بجانب 1383. (تجريبي — اختبر قبل التثبيت.)
**8-4 وضع "خفيف" يحترم نفسه:** في معالج `#qualitySel` (2039) أضف `state.lowFx = (v==='low')`،
واجعل الـPool/الكشّاف يفحصانه: `pl.intensity = (state.lowFx?0:...)`. (بندي الوفر الوحيد الذي يستحق داخل هذه الحزمة.)

---

## 9) تحذيرات الأداء (الملزمة — اقرأها قبل الدمج)

1. **ممنوع Bloom في هذه الحزمة.** لا يوجد `EffectComposer` في المشروع؛ إضافته تتطلب `three/addons` + خريطة أهداف عرض كاملة
   الشاشة + حلّ مشكلة ازدواج الـToneMapping (OutputPass في r160)، وكلفته على الموبايل تعادل بقية المشهد مجتمعة تقريبًا.
   هالة الشمس في الـShader + Sprites التوهج يعطيان ~80% من المظهر بـ5% من الكلفة. إن طُلب Bloom لاحقًا فهو ميزة "جودة عالية" لسطح المكتب فقط.
2. **سقف المصابيح:** 4 `PointLight` مجمّعة + 1 `SpotLight` + 1 `DirectionalLight` تعبئة اختيارية = الحد الأقصى المقبول.
   كل مصباح إضافي يُضيف حدًّا حسابيًا لكل بكسل في كل مادة `MeshStandardMaterial`. و**لا ظلال على أيٍّ منها إطلاقًا** (`castShadow=false` دائمًا) —
   خريطة ظل واحدة إضافية (2048²) أغلى من كل ما سبق مجتمعًا.
3. **لا تخصيصات في الحلقة:** كل ألوان §2/§3 تستخدم `_c1.._c3/_sky*` المُسبقة — لا `new THREE.Color` داخل `updateSky` أبدًا.
   ترتيب الـPool ‏(7-ج) كل 0.2s لا كل إطار.
4. **الـOverdraw الشفاف هو الكلفة الخفية:** القبة (شاشة كاملة لكن ALU قليل — آمنة)، سحب الـSprites (الأغلى — سقف 14/115)،
   هالات المصابيح (صغيرة متفرقة — آمنة). على `quality=low` (مسطرة بكسل 1.0 وخريطة ظل 512) اسقط سحبًا نصفها عبر `spot.visible` إن لزم.
5. **إعادة تجميع البرامج (Hitch):** أي `Light` يُضاف بعد أول Render يُعيد ترجمة كل برامج المواد مرة واحدة (نغزة إطارية محسوسة).
   لذلك تُنشأ كل المصابيح المجمّعة في `buildWorld` قبل أول رسم وبشدة صفر.
6. **أخطاء شائعة تتجنبها:** نسيان `#include <colorspace_fragment>` في الـShaders المخصصة (ألوان باهتة)،
   `frustumCulled` على القبة/النجوم (اختفاء مفاجئ)، وضع القبة خلف `camera.far` (قصّ)،
   جعل ضباب لون الـzenith (خط أفق ظاهر)، و`map` على `SpriteMaterial` القمر بـAdditive (هلال يختفي بصريًا).
7. **`disposeScene` (789)** يتعامل مع كل الجديد (هندسات/مواد/نسيجات داخل المشهد) — لا حاجة لأي تعديل عليه،
   لكن تذكّر: تغيير الثيم يُعيد بناء العالم كله، فكل النسيجات (`glowTex/cloudTexture/moonTexture`) تُولَّد من جديد كل مرة (~1ms، مقبول).

---

## 10) قائمة الدمج خطوة بخطوة (بالترتيب، مع فحص بعد كل خطوة)

1. **القبة:** أضف `SKY/_sky*` و`skyDomeMaterial/makeSkyDome/skyColors` قبل `dayParams`؛ حقول state؛
   استبدل 812 (background)؛ أنشئ القبة في `buildWorld`؛ استبدل 1363–1368 بـ`skyColors(...)` و1369 بـ`fog.color.copy(_skyHor)`.
   *فحص:* أفق بلا خط التماس في مدينة الشمس نهارًا.
2. **الغروب:** طبّق مقتطفات §3 (ضباب/تعريض/شمس مرحلتين/hemi دافئ). *فحص:* عند 17:30–18:30 أفق ناري + قبة أرجوانية + ظلال وردية، لا برتقالي مسطّح.
3. **الشمس/القمر:** `glowTexture/moonTexture` + استبدال 837–839 + 1390–1394 + إصلاح `moonDir` (1376) + وحّد `uSun*` في القبة (سطرا الـuniforms في §2).
   *فحص:* شمس صغيرة متوهجة تغرب وتختفي، قمر هلالي مقابلها ليلًا.
4. **النجوم:** استبدل 826–836 (مع نقل إنشاء `glowTex` قبلها) و1396. *فحص:* نجوم ناعمة تومض، تختفي عند الغروب، لا لمعة تحت الأفق.
5. **السحب:** `cloudTexture` + استبدال 1106–1122 و1402. *فحص:* سحب ناعمة تتلون ورديًا عند الغروب ورمادية ليلًا، تنجرف كالسابق.
6. **المصابيح:** 7-أ (برك) → 7-ب (هالات) → 7-ج (Pool) → 7-د (كشّاف). *فحص ليلًا في النيون:* برك بلا حافة حادة، أرض مضاءة قربك فعلًا، لا انخفاض FPS ملموس.
7. **(اختياري)** P2 بنود §8 واحدًا واحدًا مع قياس.

**اختبار القبول لكل ثيم** (أوقات البدء: city ‏10:00، night ‏22:24، island ‏13:30، desert ‏17:36 — الأخيرة داخل الغروب أصلًا، ممتازة للفحص الفوري):
- [ ] لا خطّ أفق مرئي في أي ثيم؛ الضباب يذيب البعيد في لون الأفق.
- [ ] الشمس/القمر لا يلمعان عبر الأرض أو المباني؛ يتلاشيان عند الأفق.
- [ ] الغروب: قبة أرجوانية، أفق برتقالي، وهج حول الشمس فقط، سحب وردية، ظلال دافئة.
- [ ] الليل: نجوم تومض، قمر هلالي، مصابيح بهالات وبرك ناعمة، أرض مضاءة فعليًا قرب اللاعب.
- [ ] `quality=low` لا يسقط FPS عن الوضع الحالي بأكثر من ~10%؛ وبلا Bloom إطلاقًا.

---

## 11) ملخّص القرارات (لماذا هكذا)

| القرار | البديل المرفوض | السبب |
|---|---|---|
| قبة Shader بـ3 ألوان + شمس | `CanvasTexture` متدرج كـ`scene.background` | الخلفية المسطحة لا تعرف اتجاه الشمس ولا تتحرك مع اللاعب أفقيًا؛ القبة بـDraw واحد |
| الضباب = لون الأفق فقط | الضباب = لون السماء الكلي (الحالي) | مع القبة المتدرجة يصبح لون القمة أغمق من الأفق ⇒ خطّ التقاء فاضح عند حافة الأرض |
| هالة شمس في الـShader + Sprite | كرتا `MeshBasic` مكبّرتان/مصغّرتان | الكرة بلا هالة ولا تلطيف حافة؛ الـSprite الناعم يحاكي التشتت الجوي |
| نجوم بـShader نقاط | `PointsMaterial` موحّد (الحالي) | وميض فردي + تلاشٍ أفقي مستحيلان بالأداة الجاهزة |
| سحب Sprites ملمسية | كرات `MeshBasic` (الحالي) أو `MeshStandard` | الأولى بيضاء دائمًا؛ الثانية حواف صلبة وتكلف ظلًا/إضاءة لكل كرة — الـSprite 1 Draw للسحابة كلها |
| مصابيح: Pool ‏4 + كشّاف ‏1 | PointLight لكل مصباح (~100+) | الرندر الأمامي: كل مصباح يكلّف كل بكسل في كل مادة — كارثة أداء وتجميع برامج |
| لا Bloom | `UnrealBloomPass` | كلفة الموبايل + تعقيد الـToneMapping في r160 مقابل 20% مظهر إضافي لا يستحق |
