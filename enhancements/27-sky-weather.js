/* ============================================================
   وكيل 7 من 10 — سماء متدرجة + طقس ديناميكي (27-sky-weather.js)
   ------------------------------------------------------------
   ما يضيفه هذا الملف:
   • قبة سماء حقيقية بتدرّج Shader بسيط (ذروة/أفق/هالة شمس/هالة قمر/
     درب التبانة) تتلوّن تلقائيًا من نفس منطق updateSky و dayParams.
   • شمس أفضل (نواة ساطعة + هالة واسعة) وقمر منقّر بملمس مرسوم + هالة.
   • نجوم متلألئة (Points + Shader صغير: وميض لكل نجمة بحجم ولون خاص).
   • سحب ملمسية (ملمس قطن مرسوم على 3 طبقات Points بدلًا من الكرات).
   • شفق قطبي (ستارة أسطوانية Additive) لعالم المجرة ودعم خفيف للعوالم الفضائية.
   • طقس حسب العالم: مطر، عاصفة رعدية، ثلج متساقط، عاصفة رمل،
     مطر نيوي للمدن الليلية، مع برق أحيانًا (وميض + صاعقة خطية).
   • أداء منخفض: كل شيء Points / شبكة واحدة، وإعادة استخدام نفس الملمس
     والجزيئات داخل العالم، وأعداد أقل على اللمس.
   ------------------------------------------------------------
   أماكن اللصق في index.html (كلها داخل <script type="module"> نفسه):

   1) هذا الملف كله:
      بعد دالة focusPos() وقبل تعليق «Player & car control» (نحو سطر 2857).

   2) داخل buildWorld(): قبل if(state._restoreRandom) (نحو سطر 2648):
        buildSkyWeather(scene, theme);

   3) داخل animate(): بعد if(state.mode!=='paused') updateSky(dt); (نحو سطر 3699):
        if(state.mode!=='paused') updateSkyWeather(dt);

   لا imports: يعتمد على THREE و state و THEMES و dayParams و focusPos
   و makeCanvas و rand و clamp/lerp و renderer و isTouch و hashSeed المتاحة
   أصلًا في الملف الرئيسي. لا يعدّل أي شيء في index.html بنفسه.
   ============================================================ */

/* متجهات/ألوان مؤقتة خاصة بهذا الملف (لا تصطدم بـ _v1/_c1 في الملف الرئيسي) */
const _swV1 = new THREE.Vector3(), _swV2 = new THREE.Vector3();
const _swC1 = new THREE.Color(), _swC2 = new THREE.Color();

/* ============================================================
   إعدادات عامة
   ============================================================ */
const SKY_DOME_RADIUS = 1000;          // أقل من far الخاص بالكاميرا (1600)
const SKY_DIM_OLD_CLOUDS = true;       // يخفض شفافية السحب الكروية القديمة لصالح الملمسية

/* طقس كل عالم معروف — الباقي يُختار تلقائيًا حسب خصائص العالم */
const SKY_WEATHER_BY_WORLD = {
  city:        'rain',   // مدينة الشمس: مطر خفيف أحيانًا
  night:       'neon',   // مدينة النيون: مطر نيوي
  desert:      'sand',   // واحة الصحراء: عاصفة رمل
  snow:        'snow',   // مدينة الثلج: تساقط ثلج
  jungle:      'storm',  // غابة الأمازون: عاصفة رعدية
  island:      'none',   // الجزيرة: صحو
  galaxy:      'none',   // الفضاء: صحو + شفق
  planet:      'none',
  planet_ice:  'snow',   // كوكب الجليد: ثلج خفيف
  planet_lava: 'none',
};

/* إعدادات كل نوع طقس: العدد، سرعة السقوط، الريح، الحجم، الملمس... */
const SKY_WEATHER_CFG = {
  rain:  { count: 900,  fall: [34, 52], wind: 5,  size: 0.30, tex: 'rain',  color: 0xa9bedb, opacity: 0.40, lightning: 0.15, fogBoost: 0.05 },
  storm: { count: 1300, fall: [50, 76], wind: 11, size: 0.34, tex: 'rain',  color: 0xc2d2ea, opacity: 0.52, lightning: 0.95, fogBoost: 0.16 },
  snow:  { count: 850,  fall: [2.2, 4.6], wind: 1.4, size: 0.55, tex: 'flake', color: 0xffffff, opacity: 0.88, lightning: 0, sway: 2.4 },
  sand:  { count: 800,  fall: [1.2, 3.2], wind: 48, size: 0.55, tex: 'grain', color: 0xd9b172, opacity: 0.34, lightning: 0, tint: 0xd8a562, fogBoost: 0.10 },
  neon:  { count: 820,  fall: [30, 46], wind: 3,  size: 0.26, tex: 'rain',  color: 0xffffff, opacity: 0.55, lightning: 0.22, neon: true },
};

/* اختيار نوع الطقس لعالم: صريح أولًا، ثم حسب خصائص العالم (بثبات لكل مفتاح) */
function skyWeatherKind(themeKey, theme){
  if (Object.prototype.hasOwnProperty.call(SKY_WEATHER_BY_WORLD, themeKey)) return SKY_WEATHER_BY_WORLD[themeKey];
  if (theme.space) return 'none';
  if (theme.dunes) return 'sand';
  const h = (typeof hashSeed === 'function') ? hashSeed(String(themeKey)) : themeKey.length;
  const options = ['rain', 'none', 'snow'];
  return options[h % options.length];
}

/* ============================================================
   ملمسات Canvas صغيرة (تُنشأ لكل عالم وتُنظَّف مع المشهد)
   ============================================================ */
/* هالة ضوئية دائرية ناعمة */
function skyGlowTexture(){
  return makeCanvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0,    'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6,  'rgba(255,255,255,0.12)');
    g.addColorStop(1,    'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
}

/* سحابة قطنية: عدة بقع radial متراكبة */
function skyCloudTexture(){
  return makeCanvas(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 14; i++){
      const x = 64 + rand(-38, 38), y = 64 + rand(-20, 20), r = rand(14, 30);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  });
}

/* وجه القمر: تدرّج فاتح + فوهات داكنة بحواف مضيئة */
function skyMoonTexture(){
  return makeCanvas(256, 256, (c) => {
    const base = c.createRadialGradient(90, 80, 20, 128, 128, 170);
    base.addColorStop(0, '#f6f9ff');
    base.addColorStop(1, '#aeb9cc');
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++){
      const x = rand(15, 240), y = rand(15, 240), r = rand(4, 17);
      const cg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      cg.addColorStop(0,    'rgba(120,132,155,0.55)');
      cg.addColorStop(0.75, 'rgba(150,160,180,0.28)');
      cg.addColorStop(1,    'rgba(255,255,255,0)');
      c.fillStyle = cg; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.20)'; c.lineWidth = 1;
      c.beginPath(); c.arc(x, y, r * 0.9, 3.4, 5.9); c.stroke();
    }
  });
}

/* ملمس جزيئات الطقس: خيط مطر / ندفة / حبة رمل */
function skyWeatherTexture(kind){
  if (kind === 'flake'){
    return makeCanvas(32, 32, (c) => {
      const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0,    'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
      g.addColorStop(1,    'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 32, 32);
      // نجمة خفيفة فوق الندفة
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1;
      for (let i = 0; i < 3; i++){
        const a = i * Math.PI / 3;
        c.beginPath();
        c.moveTo(16 - Math.cos(a) * 9, 16 - Math.sin(a) * 9);
        c.lineTo(16 + Math.cos(a) * 9, 16 + Math.sin(a) * 9);
        c.stroke();
      }
    });
  }
  if (kind === 'grain'){
    return makeCanvas(16, 16, (c) => {
      const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
      g.addColorStop(0,   'rgba(255,255,255,0.95)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.45)');
      g.addColorStop(1,   'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 16, 16);
    });
  }
  // rain افتراضيًا: خيط رأسي متدرّج
  return makeCanvas(32, 32, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0,    'rgba(255,255,255,0)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.8,  'rgba(255,255,255,0.9)');
    g.addColorStop(1,    'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(14, 0, 4, 32);
  });
}

/* ============================================================
   1) قبة السماء المتدرّجة — Shader بسيط
   ============================================================ */
const SKY_DOME_VERT = `
varying vec3 vDir;
void main(){
  vDir = position; // القبة متمركزة على الكاميرا: الاتجاه = الإحداثي المحلي
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_DOME_FRAG = `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform float uDusk;
uniform float uNight;
uniform float uAurora;
uniform float uTime;
varying vec3 vDir;

void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);

  // التدرّج الأساسي: أفق فاتح دافئ يتحول إلى ذروة عميقة
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.62));

  // دفء إضافي قرب الأفق وقت الغروب
  col += uSunColor * uDusk * pow(1.0 - h, 3.0) * 0.22;

  // هالة الشمس: توهج ضيق قوي + توهج واسع خافت
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(s, 220.0) * 0.85 + pow(s, 12.0) * 0.18);

  // هالة القمر ليلًا
  float m = max(dot(d, normalize(uMoonDir)), 0.0);
  col += vec3(0.42, 0.52, 0.78) * pow(m, 140.0) * 0.4 * uNight;

  // درب التبانة: شريط باهت مموّج + حبيبات نجمية لعوالم الفضاء
  float band = exp(-pow((d.y - 0.30 + 0.12 * sin(d.x * 2.1 + d.z * 1.4)) * 2.7, 2.0));
  float speck = fract(sin(dot(floor(d.xz * 140.0), vec2(12.9898, 78.233))) * 43758.5453);
  col += vec3(0.32, 0.26, 0.55) * band * uAurora * (0.14 + 0.10 * speck);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function skyBuildDome(fx){
  const uniforms = {
    uZenith:  { value: new THREE.Color(0x2a4a8a) },
    uHorizon: { value: new THREE.Color(0x9fd0f0) },
    uSunColor:{ value: new THREE.Color(0xfff2c0) },
    uSunDir:  { value: new THREE.Vector3(0, 1, 0) },
    uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
    uDusk:    { value: 0 },
    uNight:   { value: 0 },
    uAurora:  { value: 0 },
    uTime:    { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_DOME_VERT,
    fragmentShader: SKY_DOME_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false, // تُرسم أولًا ثم كل شيء فوقها (renderOrder سالب)
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_DOME_RADIUS, 32, 16), mat);
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  fx.scene.add(dome);
  fx.dome = dome;
  fx.skyUniforms = uniforms;
}

/* ============================================================
   2) شمس وقمر أفضل
   ============================================================ */
function skyBuildOrbs(fx){
  const glowTex = skyGlowTexture();

  /* الشمس: نواة ساطعة + هالة واسعة (Sprite مضافة فوق كرة الشمس الأصلية) */
  const sunGroup = new THREE.Group();
  fx.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd27a, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  fx.sunHalo.scale.setScalar(210);
  fx.sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xfff3c4, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  fx.sunCore.scale.setScalar(85);
  sunGroup.add(fx.sunHalo, fx.sunCore);
  fx.scene.add(sunGroup);
  fx.sunGroup = sunGroup;

  /* القمر: كرة منقّرة بملمس مرسوم + هالة زرقاء خلفها */
  const moonGroup = new THREE.Group();
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(13.6, 24, 18),
    new THREE.MeshBasicMaterial({ map: skyMoonTexture(), fog: false })
  );
  fx.moonMesh = moon;
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0x8fa8e8, transparent: true, opacity: 0.30,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  moonHalo.scale.setScalar(95);
  moonGroup.add(moon, moonHalo);
  fx.scene.add(moonGroup);
  fx.moonGroup = moonGroup;
}

/* ============================================================
   3) نجوم متلألئة — Points + Shader صغير
   ============================================================ */
const SKY_STARS_VERT = `
uniform float uTime;
uniform float uOpacity;
uniform float uPixel;
attribute float aSize;
attribute float aPhase;
attribute float aSpeed;
attribute float aTint;
varying float vAlpha;
varying vec3 vColor;

void main(){
  // وميض دوري لكل نجمة بسرعة وطور خاصين بها
  float tw = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
  vAlpha = (0.35 + 0.65 * tw) * uOpacity;
  float warm = smoothstep(0.62, 1.0, aTint);
  vColor = mix(vec3(0.78, 0.86, 1.0), vec3(1.0, 0.84, 0.62), warm);
  gl_PointSize = aSize * (0.65 + 0.7 * tw) * uPixel;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}`;

const SKY_STARS_FRAG = `
varying float vAlpha;
varying vec3 vColor;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  float core = 1.0 - smoothstep(0.0, 0.5, d);
  float halo = 1.0 - smoothstep(0.18, 0.5, d);
  gl_FragColor = vec4(vColor, vAlpha * (core * 0.85 + halo * 0.3));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function skyBuildStars(fx){
  const n = 700;
  const pos = new Float32Array(n * 3);
  const aSize = new Float32Array(n), aPhase = new Float32Array(n);
  const aSpeed = new Float32Array(n), aTint = new Float32Array(n);
  for (let i = 0; i < n; i++){
    const a = rand(0, Math.PI * 2), e = Math.acos(rand(-0.1, 1)), r = 755;
    pos[i * 3]     = Math.sin(e) * Math.cos(a) * r;
    pos[i * 3 + 1] = Math.cos(e) * r + 40;
    pos[i * 3 + 2] = Math.sin(e) * Math.sin(a) * r;
    aSize[i]  = rand(1.3, 3.4);
    aPhase[i] = rand(0, Math.PI * 2);
    aSpeed[i] = rand(0.6, 2.4);
    aTint[i]  = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize',  new THREE.BufferAttribute(aSize, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
  geo.setAttribute('aTint',  new THREE.BufferAttribute(aTint, 1));

  const uniforms = {
    uTime:    { value: 0 },
    uOpacity: { value: 0 },
    uPixel:   { value: renderer.getPixelRatio() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_STARS_VERT,
    fragmentShader: SKY_STARS_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  fx.scene.add(pts);
  fx.starPts = pts;
  fx.starUniforms = uniforms;
}

/* ============================================================
   4) سحب ملمسية — 3 طبقات Points بملمس قطن واحد مشترك
   ============================================================ */
function skyBuildClouds(fx){
  const tex = skyCloudTexture(); // ملمس واحد يُعاد استخدامه بين الطبقات
  const layers = [
    { size: 130, n: 4, op: 0.42, spd: 2.0, y: [95, 120] },
    { size: 95,  n: 5, op: 0.38, spd: 2.8, y: [78, 110] },
    { size: 70,  n: 5, op: 0.34, spd: 3.6, y: [66, 96] },
  ];
  for (const L of layers){
    const pos = new Float32Array(L.n * 3);
    for (let i = 0; i < L.n; i++){
      pos[i * 3]     = rand(-280, 280);
      pos[i * 3 + 1] = rand(L.y[0], L.y[1]);
      pos[i * 3 + 2] = rand(-280, 280);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: tex, size: L.size, color: 0xffffff, transparent: true, opacity: L.op,
      depthWrite: false, sizeAttenuation: true, fog: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    fx.scene.add(pts);
    fx.cloudLayers.push({ pts, mat, geo, n: L.n, spd: L.spd, baseOp: L.op });
  }
}

/* ============================================================
   5) الشفق القطبي — ستارة أسطوانية مضافة (Additive)
   ============================================================ */
const SKY_AURORA_VERT = `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_AURORA_FRAG = `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColorA;
uniform vec3 uColorB;
varying vec2 vUv;

void main(){
  float ang = vUv.x * 6.28318;
  // تموّج الستارة أفقيًا
  float wave = sin(ang * 3.0 + uTime * 0.22) * 0.10 + sin(ang * 7.0 - uTime * 0.34) * 0.05;
  float y = vUv.y + wave;
  // حزم رأسية متلألئة
  float rays = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(ang * 26.0 + uTime * 0.7 + sin(ang * 4.0) * 2.0), 2.0);
  // تلاشٍ سفلي وعلوي
  float band = smoothstep(0.02, 0.62, y) * (1.0 - smoothstep(0.55, 1.0, y));
  vec3 col = mix(uColorA, uColorB, smoothstep(0.05, 0.95, vUv.y));
  gl_FragColor = vec4(col, band * rays * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function skyBuildAurora(fx){
  const geo = new THREE.CylinderGeometry(560, 610, 300, 64, 1, true);
  const uniforms = {
    uTime:   { value: 0 },
    uOpacity:{ value: 0 },
    uColorA: { value: new THREE.Color(0x3df0a8) }, // أخضر شفقي
    uColorB: { value: new THREE.Color(0x8b5cf6) }, // بنفسجي
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_AURORA_VERT,
    fragmentShader: SKY_AURORA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // الكاميرا داخل الأسطوانة
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  fx.scene.add(mesh);
  fx.aurora = mesh;
  fx.auroraUniforms = uniforms;
  // شفق كامل في المجرة، خفيف في بقية العوالم الفضائية
  fx.auroraFactor = fx.theme.space ? (fx.themeKey === 'galaxy' ? 1 : 0.35) : 0;
}

/* ============================================================
   6) الطقس: جزيئات Points قابلة لإعادة الاستخدام + برق
   ============================================================ */
function skyBuildWeather(fx, kind){
  const cfg = SKY_WEATHER_CFG[kind];
  if (!cfg) return;
  const low = (typeof isTouch !== 'undefined' && isTouch);
  const n = Math.floor(cfg.count * (low ? 0.55 : 1)); // أعداد أقل على اللمس
  const big = cfg.tex === 'grain';
  const boxW = big ? 110 : 90, boxH = 62, boxD = big ? 110 : 90;

  const pos = new Float32Array(n * 3);
  const spd = new Float32Array(n);
  const pha = new Float32Array(n);
  const neonCols = cfg.neon ? new Float32Array(n * 3) : null;
  const neonPalette = [0xff4fd8, 0x39e8ff, 0x9b6bff];

  for (let i = 0; i < n; i++){
    pos[i * 3]     = rand(-boxW / 2, boxW / 2);
    pos[i * 3 + 1] = rand(-6, boxH);
    pos[i * 3 + 2] = rand(-boxD / 2, boxD / 2);
    spd[i] = rand(cfg.fall[0], cfg.fall[1]);
    pha[i] = rand(0, Math.PI * 2);
    if (neonCols){
      const cc = _swC1.setHex(neonPalette[Math.floor(rand(0, neonPalette.length)) % neonPalette.length]);
      neonCols[i * 3] = cc.r; neonCols[i * 3 + 1] = cc.g; neonCols[i * 3 + 2] = cc.b;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (neonCols) geo.setAttribute('color', new THREE.BufferAttribute(neonCols, 3));

  const mat = new THREE.PointsMaterial({
    size: cfg.size,
    map: skyWeatherTexture(cfg.tex),
    color: cfg.neon ? 0xffffff : cfg.color,
    transparent: true,
    opacity: cfg.opacity,
    depthWrite: false,
    sizeAttenuation: true,
    vertexColors: !!cfg.neon,
    blending: cfg.neon ? THREE.AdditiveBlending : THREE.NormalBlending,
    fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; // الجزيئات تتحرك حول اللاعب باستمرار
  pts.renderOrder = 5;
  fx.scene.add(pts);

  fx.weather = {
    pts, mat, geo, pos, spd, pha, cfg, n, boxW, boxH, boxD,
    windAng: rand(0, Math.PI * 2), gust: 1,
  };
}

/* تحديث جزيئات الطقس: سقوط + ريح + لفّ حول صندوق متمركز على اللاعب */
function skyUpdateWeather(fx, dt, focus, night){
  const w = fx.weather;
  if (!w) return;
  const t = state.elapsed;
  // هبّات ريح دورية خفيفة (تغيير إيقاع المطر/الرمل)
  const gust = 0.7 + 0.3 * Math.sin(t * 0.23) + 0.12 * Math.sin(t * 0.61 + 1.7);
  w.gust = gust;
  const wx = Math.cos(w.windAng) * w.cfg.wind * gust;
  const wz = Math.sin(w.windAng) * w.cfg.wind * gust;
  const hw = w.boxW * 0.5, hd = w.boxD * 0.5;
  const y0 = focus.y - 8, y1 = y0 + w.boxH;
  const sway = w.cfg.sway || 0;

  for (let i = 0; i < w.n; i++){
    const k = i * 3;
    let x = w.pos[k], y = w.pos[k + 1], z = w.pos[k + 2];
    y -= w.spd[i] * dt * (0.85 + gust * 0.3);
    x += wx * dt;
    z += wz * dt;
    if (sway){ // تمايل الثلج
      x += Math.sin(t * 1.6 + w.pha[i]) * sway * dt;
      z += Math.cos(t * 1.3 + w.pha[i] * 1.7) * sway * 0.7 * dt;
    }
    // لفّ حول الصندوق المتمركز على اللاعب (إعادة استخدام نفس الجزيئات دائمًا)
    if (y < y0) y += w.boxH; else if (y > y1) y -= w.boxH;
    if (x < focus.x - hw) x += w.boxW; else if (x > focus.x + hw) x -= w.boxW;
    if (z < focus.z - hd) z += w.boxD; else if (z > focus.z + hd) z -= w.boxD;
    w.pos[k] = x; w.pos[k + 1] = y; w.pos[k + 2] = z;
  }
  w.geo.attributes.position.needsUpdate = true;

  // شفافية تتنفس مع الهبّات، والمطر النيوي يقوى ليلًا
  const base = w.cfg.opacity;
  w.mat.opacity = w.cfg.neon
    ? base * (0.55 + 0.45 * Math.min(1, night * 1.4))
    : base * (0.8 + 0.2 * gust);

  // تعديل الضباب حسب الطقس (الغبار يخفيه ويصبغه)
  if (w.cfg.fogBoost) state.scene.fog.far *= (1 - w.cfg.fogBoost);
  if (w.cfg.tint) state.scene.fog.color.lerp(_swC2.setHex(w.cfg.tint), 0.18 * gust);
}

/* صاعقة: خط متعرّج في السماء + وميض عام */
function skyBuildLightning(fx){
  const n = 14;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xe8f0ff, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  line.visible = false;
  fx.scene.add(line);
  fx.lightning = { line, mat, geo, n, flash: 0, timer: rand(4, 10) };
}

function skyStrikeLightning(fx, focus){
  const L = fx.lightning;
  if (!L) return;
  const a = rand(0, Math.PI * 2);
  let x = focus.x + Math.cos(a) * rand(45, 105);
  let z = focus.z + Math.sin(a) * rand(45, 105);
  let y = focus.y + rand(62, 92);
  const arr = L.geo.attributes.position.array;
  for (let i = 0; i < L.n; i++){
    arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
    y -= rand(2.6, 6.2);
    x += rand(-3.6, 3.6);
    z += rand(-3.6, 3.6);
  }
  L.geo.attributes.position.needsUpdate = true;
  L.flash = 1;
}

function skyUpdateLightning(fx, dt, focus){
  const L = fx.lightning;
  if (!L) return;
  const cfg = fx.weather ? fx.weather.cfg : null;
  L.timer -= dt;
  if (L.timer <= 0){
    L.timer = rand(3.5, 9);
    if (cfg && L.flash < 0.1 && Math.random() < cfg.lightning) skyStrikeLightning(fx, focus);
  }
  L.flash = Math.max(0, L.flash - dt * 3.4);
  const f = L.flash;
  L.line.visible = f > 0.02;
  L.mat.opacity = f * 0.9;
  if (f > 0.02){
    // وميض قصير: إضاءة عامة + بياض في الضباب والخلفية
    state.hemi.intensity += f * 1.9;
    renderer.toneMappingExposure += f * 0.35;
    state.scene.fog.color.lerp(_swC2.setHex(0xdfe8ff), f * 0.45);
    if (state.scene.background && state.scene.background.isColor) state.scene.background.lerp(_swC2, f * 0.3);
  }
}

/* ============================================================
   البناء والتحديث الرئيسيان
   ============================================================ */
function buildSkyWeather(scene, theme){
  state.skyFX = null;
  const fx = {
    scene, theme, themeKey: state.themeKey,
    dome: null, skyUniforms: null,
    sunGroup: null, sunHalo: null, sunCore: null,
    moonGroup: null, moonMesh: null,
    starPts: null, starUniforms: null,
    cloudLayers: [], aurora: null, auroraUniforms: null, auroraFactor: 0,
    weather: null, weatherKind: 'none', lightning: null, night: 0,
  };
  state.skyFX = fx;

  skyBuildDome(fx);
  skyBuildOrbs(fx);
  skyBuildStars(fx);
  skyBuildClouds(fx);
  skyBuildAurora(fx);

  const kind = skyWeatherKind(state.themeKey, theme);
  fx.weatherKind = kind;
  if (kind !== 'none'){
    skyBuildWeather(fx, kind);
    skyBuildLightning(fx);
  }
}

function updateSkyWeather(dt){
  const fx = state.skyFX;
  if (!fx || !state.scene) return;
  const theme = THEMES[state.themeKey] || fx.theme;
  const { night, dusk } = dayParams(state.timeOfDay);
  fx.night = night;
  const focus = state.mode === 'menu' ? _swV1.set(0, 0, 0) : _swV1.copy(focusPos());

  /* ----- قبة السماء ----- */
  if (fx.dome){
    fx.dome.position.copy(focus);
    const u = fx.skyUniforms;
    u.uHorizon.value.copy(state.scene.fog.color);
    u.uZenith.value.copy(theme.skyDay || u.uHorizon.value)
      .multiplyScalar(0.5)
      .lerp(_swC1.setHex(0x04060f), night * 0.85);
    u.uSunColor.value.copy(state.sunBall.material.color);
    _swV2.copy(state.sunBall.position).sub(focus).normalize();
    u.uSunDir.value.copy(_swV2);
    _swV2.copy(state.moonBall.position).sub(focus).normalize();
    u.uMoonDir.value.copy(_swV2);
    u.uDusk.value = dusk;
    u.uNight.value = night;
    u.uAurora.value = fx.auroraFactor;
    u.uTime.value = state.elapsed;
  }

  /* ----- الشمس والقمر ----- */
  if (fx.sunGroup){
    fx.sunGroup.position.copy(state.sunBall.position);
    fx.sunCore.material.color.copy(state.sunBall.material.color).lerp(_swC1.setHex(0xffffff), 0.25);
    fx.sunHalo.material.color.copy(state.sunBall.material.color);
    fx.sunHalo.material.opacity = 0.34 + dusk * 0.3;
  }
  if (fx.moonGroup){
    fx.moonGroup.position.copy(state.moonBall.position);
    fx.moonGroup.visible = night > 0.25;
    fx.moonMesh.rotation.y += dt * 0.02;
  }

  /* ----- النجوم المتلألئة ----- */
  if (fx.starPts){
    fx.starUniforms.uTime.value = state.elapsed;
    fx.starUniforms.uOpacity.value = theme.space ? Math.max(0.72, night * 0.95) : night * 0.95;
    fx.starUniforms.uPixel.value = renderer.getPixelRatio();
    fx.starPts.position.copy(focus);
    fx.starPts.rotation.y = state.elapsed * 0.004; // دوران بطيء جدًا
  }

  /* ----- السحب الملمسية ----- */
  for (const L of fx.cloudLayers){
    const p = L.geo.attributes.position;
    for (let i = 0; i < L.n; i++){
      let x = p.getX(i) + L.spd * dt;
      if (x > 290) x = -290;
      p.setX(i, x);
    }
    p.needsUpdate = true;
    // تلوين حسب الوقت: أبيض نهارًا، برتقالي غروبًا، أزرق داكنًا ليلًا
    const tint = _swC1.setHex(0xffffff);
    if (dusk > 0.05) tint.lerp(_swC2.setHex(0xff8a4d), Math.min(1, dusk * 0.8));
    tint.lerp(_swC2.setHex(0x232c48), night * 0.8);
    L.mat.color.copy(tint);
    L.mat.opacity = L.baseOp * (1 - night * 0.55);
  }
  // خفض السحب الكروية القديمة لصالح الملمسية (اختياري)
  if (SKY_DIM_OLD_CLOUDS && state.cloudsMat) state.cloudsMat.opacity *= 0.35;

  /* ----- الشفق ----- */
  if (fx.aurora){
    fx.aurora.position.set(focus.x, focus.y + 120, focus.z);
    fx.aurora.rotation.y += dt * 0.008;
    fx.auroraUniforms.uTime.value = state.elapsed;
    fx.auroraUniforms.uOpacity.value = fx.auroraFactor * (0.25 + night * 0.75);
    fx.aurora.visible = fx.auroraFactor > 0.01;
  }

  /* ----- الطقس والبرق (البرق آخر شيء ليعدّل الإضاءة بعد الكل) ----- */
  skyUpdateWeather(fx, dt, focus, night);
  skyUpdateLightning(fx, dt, focus);
}
