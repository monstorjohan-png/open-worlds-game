/* ============================================================
   وكيل 4 من 10 — أعداء متكاملون وزعيم (39-enemies-boss.js)
   ------------------------------------------------------------
   ما يضيفه هذا الملف:
   • خمسة أنواع أعداء كاملة فوق state.enemies الموجودة:
       - روبوت ثقيل بطيء (Heavy)   : درع سميك، ضربة أرضية موجة صدمة.
       - سريع خفيف (Fast)         : يطارد بسرعة، يضرب سريعًا، يهرب عند انخفاض الصحة.
       - مدرّع بدرع (Armored)     : درع أمامي يمتص 70% من الضرر — هاجمه من الخلف/الجانب.
       - طائرة مسيّرة (Drone)     : تحوم وتدور حولك وتطلق مقذوفات طاقة.
       - زعيم ضخم (Boss)          : 700 صحة، ثلاث مراحل، هجمات متعددة
         (ضربة أرضية، وابل مقذوفات، اندفاع، ختم أرضي بموجات صدمة، استدعاء أعوان).
   • ذكاء لكل نوع: مطاردة، دوران/مناورة حول اللاعب، هجوم بتحضير (telegraph)،
     هروب عند الصحة المنخفضة (عدا الزعيم الذي يستشيط غضبًا)، عودة للعرين وتجديد.
   • شريط صحة ثلاثي الأبعاد فوق رأس كل عدو (يختفي وهو ممتلئ وبعيد).
   • شريط صحة ضخم للزعيم في الواجهة + شريط صحة اللاعب + وميض إصابة أحمر.
   • إسقاط مكافآت (عملات، جواهر تُدمج مع نظام الجواهر الحالي، صحة) وإعادة ظهور.
   • ضرر متبادل: أعداء يهاجمون اللاعب (إنه في السيارة يفقد سرعة ونيترو بدل الصحة).

   ------------------------------------------------------------
   أماكن اللصق في index.html (داخل <script type="module"> نفسه):

   1) هذا الملف كله: بعد updateEnemiesLite (نحو سطر 5664) وقبل updatePowerFX،
      أو أي مكان لاحق داخل نطاق الوحدة (يجب أن يكون بعد تعريف state و THREE).

   2) داخل animate() وبعد updatePowers(dt) أضف سطرًا واحدًا:
        try{ updateEnemiesBoss(dt); }catch(e){}

      (بعد updatePowers مهم: لأن نظام الأساس يعدّل مقياس en.rig.group عند
       الإصابة/الإحياء، ونحن نعيد ضبطه ونحتفظ بضربة وميضنا الخاصة داخل inner.)

   3) لا تعدّل buildWorld: النظام يتبنّى روبوتات التدريب الخمسة الموجودة
      ويحوّلها إلى أنواع متنوعة تلقائيًا أول تحديث، ثم يكمل الأنواع الناقصة
      (مسيّرتان وزعيم) حتى سقف 12 عدوًا.

   ------------------------------------------------------------
   التوافق مع الأنظمة الحالية:
   • كل عدو يُضاف إلى state.enemies بنفس الشكل القديم
     { rig, pos, hp, maxHp, dead, deadAt } + حقول موسّعة (ebType / eb / ebCfg)،
     فتعمل عليه القدرات الحالية تلقائيًا: كرة النار، الصاعقة، الشعاع...
   • نلفّ hitEnemy مرة واحدة (idempotent) لتنفيذ درع المدرّع ومراحل الزعيم،
     ونستدعي الأصل نفسه فلا يتغيّر سلوك بقية الأعداء.
   • نمنع إحياء الأساس لهذه الأعداء بضبط en.deadAt = Infinity، وندير
     إعادة الظهور بأنفسنا بمؤقتات لكل نوع.
   • الجواهر المسقَطة تعيد استخدام جواهر مجموعة (collected) إن وُجدت،
     فلا تتراكم الأشكال في الذاكرة.

   ------------------------------------------------------------
   ملاحظات أداء:
   • سقوف صلبة: 12 عدوًا، 24 مقذوفًا، 20 مكافأة، 6 موجات صدمة.
   • كل الهندسات والخامات مشتركة في ذاكرة لكل عالم وتُعاد بناؤها عند تبديله.
   • بعد 55 مترًا يتخطى التحديث الأعداء البعيدين (LOD) وأشرطة الصحة تختفي.
   • لا Raycaster ولا أضواء جديدة: فحوصات مسافة 2D فقط، ومواد emissive للإضاءة.
   • تحديث DOM فقط عند تغيّر القيمة (> 1%) لتقليل إعادة التخطيط.
   • الجسيمات تمر عبر pfxBurst المحدودة أصلًا (28 دفعة كحد أقصى).
   ============================================================ */

/* ============================================================
   0) الإعدادات والأنواع
   ============================================================ */

const EB_MAX_ENEMIES = 12;   // سقف الأعداء الحيّين في العالم
const EB_MAX_SHOTS   = 24;   // سقف مقذوفات الأعداء
const EB_MAX_PICKUPS = 20;   // سقف المكافآت المسقَطة
const EB_MAX_WAVES   = 6;    // سقف موجات صدمة الزعيم المؤجلة
const EB_EXTRA_GEMS  = 24;   // أقصى عدد جواهر إضافية من الإسقاط

/* جدول الأنواع: كل الأرقام قابلة للضبط من هنا */
const EB_TYPES = {
  heavy: {
    name: 'الروبوت الثقيل',
    hp: 150, speed: 2.3, turn: 2.6, radius: 1.1, scale: 1.75,
    aggro: 17, deaggro: 34, leash: 42,
    attackRange: 3.4, attackCd: 2.6, dmg: 18,
    fleeAt: 0.15, hbY: 3.6,
    color: 0xff8a3c, accent: 0x7c2d12, glow: 0xffb066,
    loot: { coins: 10, score: 150, gem: 0.6, heal: 0.15 },
    respawn: 22,
  },
  fast: {
    name: 'السريع الخفيف',
    hp: 45, speed: 6.6, turn: 9, radius: 0.55, scale: 0.85,
    aggro: 21, deaggro: 38, leash: 46,
    attackRange: 1.9, attackCd: 1.0, dmg: 7,
    fleeAt: 0.3, hbY: 2.2,
    color: 0x22d3ee, accent: 0x0e7490, glow: 0x67e8f9,
    loot: { coins: 5, score: 80, gem: 0.2, heal: 0.1 },
    respawn: 14,
  },
  armored: {
    name: 'المدرّع',
    hp: 130, speed: 2.9, turn: 2.0, radius: 1.0, scale: 1.35,
    aggro: 15, deaggro: 32, leash: 38,
    attackRange: 2.8, attackCd: 2.1, dmg: 14,
    fleeAt: 0.2, hbY: 2.9,
    shield: 0.7, // يمتص 70% من الضرر القادم من الأمام
    color: 0x60a5fa, accent: 0x1e3a8a, glow: 0x93c5fd,
    loot: { coins: 12, score: 180, gem: 0.7, heal: 0.2 },
    respawn: 24,
  },
  drone: {
    name: 'الطائرة المسيّرة',
    hp: 55, speed: 5.2, turn: 7, radius: 0.7, scale: 1.0,
    flying: true, hover: 3.4,
    aggro: 24, deaggro: 40, leash: 48,
    keepMin: 8, keepMax: 14,
    attackRange: 16, attackCd: 1.9, dmg: 6,
    fleeAt: 0.25, hbY: 1.1,
    color: 0xf472b6, accent: 0x831843, glow: 0xf9a8d4,
    loot: { coins: 7, score: 110, gem: 0.35, heal: 0.25 },
    respawn: 16,
  },
  boss: {
    name: 'الزعيم: العملاق الحارس',
    hp: 700, speed: 2.7, turn: 2.4, radius: 2.2, scale: 1,
    aggro: 26, deaggro: 48, leash: 34,
    attackRange: 5.6, attackCd: 2.4, dmg: 20,
    fleeAt: 0, hbY: 6.5,
    boss: true,
    color: 0xa855f7, accent: 0x3b0764, glow: 0xd8b4fe,
    loot: { coins: 90, score: 1800, gem: 4, heal: 1 },
    respawn: 70,
    phases: [
      { at: 1.00, name: 'المرحلة 1: استيقاظ الحارس', speedMul: 1.00, dmgMul: 1.00 },
      { at: 0.66, name: 'المرحلة 2: الغضب',          speedMul: 1.15, dmgMul: 1.15 },
      { at: 0.33, name: 'المرحلة 3: الاحتدام',        speedMul: 1.40, dmgMul: 1.30 },
    ],
  },
};

/* التوزيع المطلوب في كل عالم (يُكمَّل تلقائيًا فوق الموجود) */
const EB_WANTED = { heavy: 1, fast: 2, armored: 1, drone: 2, boss: 1 };

/* حالة النظام كلها في كائن واحد (تسهل المراقبة والتصفير) */
const EB = {
  sceneRef: null,          // العالم الحالي (لكشف إعادة البناء)
  geo: {}, mat: {},        // ذاكرة الهندسات والخامات المشتركة
  enemies: [],             // الأعداء المطوَّرون فقط (مرجع لكل كائن في state.enemies)
  shots: [],               // مقذوفات الأعداء
  pickups: [],             // مكافآت مسقَطة (عملات/صحة)
  waves: [],               // موجات صدمة مؤجلة للزعيم
  boss: null,              // مرجع الزعيم الحالي
  bossPad: null,           // حلقة أرضية لعلامة عرين الزعيم
  camera: null,
  popTimer: 0,             // مؤقت إعادة الملء
  hudBuilt: false,
  lastMode: null,
  player: { hp: 100, maxHp: 100, invuln: 0, lastHit: -99, regenDelay: 6, regenRate: 5 },
  hurtFlash: 0,
  hintArmor: false,
  lastToast: '', lastToastAt: -99,
  hud: {
    hpFill: null, hpTxt: null,
    bossWrap: null, bossFill: null, bossName: null, bossPhase: null,
    hurt: null, hpShown: -1, bossFrac: -1, bossShown: null,
  },
};

/* ============================================================
   1) أدوات صغيرة (محلية بالكامل حتى لا تتعارض مع أسماء الأساس)
   ============================================================ */

function ebRand(a, b){ return a + Math.random() * (b - a); }
function ebPick(arr){ return arr[(Math.random() * arr.length) | 0]; }
function ebChance(p){ return Math.random() < p; }
function ebClamp(v, a, b){ return v < a ? a : (v > b ? b : v); }

/* فرق زاوية آمن بين [-π, π] */
function ebAngDiff(a, b){
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function ebAngLerp(a, b, t){ return a + ebAngDiff(b, a) * ebClamp(t, 0, 1); }

/* ارتفاع الأرض مع حماية إن لم تكن الدالة موجودة */
function ebGroundY(x, z){
  try{ if (typeof groundY === 'function') return groundY(x, z); }catch(e){}
  return 0;
}

/* مؤثرات: نفضّل نظام القدرات إن وُجد وإلا انفجار الأساس */
function ebBurst(pos, color, count, opts){
  try{
    if (typeof pfxBurst === 'function') return pfxBurst(pos, color, count, opts || {});
    if (typeof burst === 'function') return burst(new THREE.Vector3(pos.x, pos.y || 0, pos.z), color, count, (opts && opts.spread) || 4);
  }catch(e){}
  return null;
}
function ebRing(pos, color, radius, life){
  try{ if (typeof pfxRing === 'function') return pfxRing(pos, color, radius, { life: life || 0.45 }); }catch(e){}
  return null;
}
function ebFlash(pos, color, power, life){
  try{ if (typeof pfxFlashLight === 'function') pfxFlashLight(pos, color, power, life); }catch(e){}
}
function ebAudio(kind){
  try{ if (typeof powerAudio === 'function') powerAudio(kind); }catch(e){}
}
function ebToast(msg, force){
  const t = (typeof state !== 'undefined' && state.elapsed) || 0;
  if (!force && msg === EB.lastToast && t - EB.lastToastAt < 3) return;
  EB.lastToast = msg; EB.lastToastAt = t;
  try{ if (typeof showToast === 'function') showToast(msg); }catch(e){}
}
function ebScoreUI(){
  try{ if (typeof updateScoreUI === 'function') updateScoreUI(); }catch(e){}
}

/* تركيز اللاعب: سيارته إن كان يقود وإلا قدماه */
function ebFocus(){
  if (state.currentCar) return { pos: state.currentCar.group.position, inCar: true };
  return { pos: state.player ? state.player.pos : { x: 0, y: 0, z: 0 }, inCar: false };
}

/* ============================================================
   2) ذاكرة الهندسات والخامات المشتركة (لكل عالم)
   ============================================================ */

function ebGeo(key, make){
  let g = EB.geo[key];
  if (!g){ g = make(); EB.geo[key] = g; }
  return g;
}
function ebMat(key, make){
  let m = EB.mat[key];
  if (!m){ m = make(); EB.mat[key] = m; }
  return m;
}
function ebStd(key, color, rough, metal, emissive, intensity){
  return ebMat(key, () => new THREE.MeshStandardMaterial({
    color, roughness: rough == null ? 0.7 : rough, metalness: metal == null ? 0.2 : metal,
    emissive: emissive == null ? 0x000000 : emissive, emissiveIntensity: intensity || 0,
  }));
}
function ebGlow(key, color, intensity){
  return ebMat(key, () => new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: intensity == null ? 2 : intensity,
    roughness: 0.35, metalness: 0.1,
  }));
}
function ebBasic(key, color, opts){
  return ebMat(key, () => new THREE.MeshBasicMaterial(Object.assign({ color }, opts || {})));
}

/* شبكة جاهزة مع ظل اختياري */
function ebMesh(geo, mat, parent, x, y, z, shadow){
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  if (shadow) m.castShadow = true;
  if (parent) parent.add(m);
  return m;
}

/* ============================================================
   3) شريط الصحة فوق الرأس (مستويان اثنان لكل عدو)
   ============================================================ */

function ebMakeHealthBar(cfg){
  const isBoss = !!cfg.boss;
  const w = isBoss ? 3.4 : 1.5;
  const h = isBoss ? 0.3 : 0.15;
  const group = new THREE.Group();

  /* الخلفية */
  const bgMat = ebBasic(isBoss ? 'hbBgBoss' : 'hbBg', 0x0b1220, { transparent: true, opacity: 0.72, depthWrite: false });
  const bg = ebMesh(ebGeo('hbBg', () => new THREE.PlaneGeometry(1, 1)), bgMat, group);
  bg.scale.set(w + 0.08, h + 0.06, 1);

  /* التعبئة: الهندسة مثبتة إلى اليسار حتى يكبر العرض من اليمين */
  const fillGeo = ebGeo('hbFill', () => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0.5, 0, 0);
    return g;
  });
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e, transparent: true, opacity: 0.95, depthWrite: false,
  });
  const fill = ebMesh(fillGeo, fillMat, group, -w / 2, 0, 0.002);
  fill.scale.set(w, h, 1);

  /* الزعيم: الشريط يظهر عبر الجدران */
  if (isBoss){
    bgMat.depthTest = false;
    fillMat.depthTest = false;
    group.renderOrder = 20;
  } else {
    group.renderOrder = 12;
  }
  bg.renderOrder = group.renderOrder;
  fill.renderOrder = group.renderOrder + 1;
  group.visible = false;

  return { group, fill, fillMat, w, h, shown: -1, band: -1 };
}

/* تحديث موضع/مقياس/لون الشريط — بتكلفة صغيرة جدًا */
function ebUpdateHealthBar(en, dist, focus){
  const hb = en.eb && en.eb.hb;
  if (!hb) return;
  const frac = ebClamp(en.hp / en.maxHp, 0, 1);
  const show = !en.dead && (en.ebCfg.boss || frac < 0.999 || dist < 26);
  hb.group.visible = show;
  if (!show) return;

  hb.group.position.set(en.pos.x, en.pos.y + en.ebCfg.hbY, en.pos.z);
  const cam = EB.camera;
  if (cam) hb.group.quaternion.copy(cam.quaternion);
  else if (focus) hb.group.rotation.y = Math.atan2(focus.pos.x - en.pos.x, focus.pos.z - en.pos.z);

  if (Math.abs(frac - hb.shown) > 0.01){
    hb.shown = frac;
    hb.fill.scale.x = Math.max(0.001, frac) * hb.w;
  }
  const band = frac > 0.55 ? 0 : (frac > 0.28 ? 1 : 2);
  if (band !== hb.band){
    hb.band = band;
    hb.fillMat.color.setHex(band === 0 ? 0x22c55e : band === 1 ? 0xf59e0b : 0xef4444);
  }
}

/* ============================================================
   4) بناء الأشكال ثلاثية الأبعاد
   ============================================================ */

/* روبوت أرضي مشترك (ثقيل/سريع/مدرّع) من أوليات مشتركة */
function ebBotRig(typeKey){
  const cfg = EB_TYPES[typeKey];
  const group = new THREE.Group();
  const inner = new THREE.Group(); group.add(inner);
  const bodyG = new THREE.Group(); inner.add(bodyG);

  const metal = ebStd('m_' + typeKey, cfg.color, 0.5, 0.55);
  const dark  = ebStd('d_' + typeKey, cfg.accent, 0.62, 0.45);
  const glow  = ebGlow('g_' + typeKey, cfg.glow, 1.9);

  /* الأرجل: محاور في inner حتى لا يهتز الجسد كله */
  const legs = [];
  const legGeo  = ebGeo('leg_' + typeKey, () => new THREE.BoxGeometry(0.22, 0.7, 0.26));
  const footGeo = ebGeo('foot_' + typeKey, () => new THREE.BoxGeometry(0.3, 0.14, 0.42));
  [-0.22, 0.22].forEach(x => {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.72, 0); inner.add(pivot);
    ebMesh(legGeo, dark, pivot, 0, -0.35, 0, true);
    ebMesh(footGeo, metal, pivot, 0, -0.72, 0.06, true);
    legs.push(pivot);
  });

  /* الجذع */
  const torsoW = typeKey === 'heavy' ? 0.86 : 0.62;
  ebMesh(ebGeo('torso_' + typeKey, () => new THREE.BoxGeometry(torsoW, 0.8, 0.46)), metal, bodyG, 0, 1.2, 0, true);
  ebMesh(ebGeo('chest_' + typeKey, () => new THREE.BoxGeometry(torsoW * 0.7, 0.44, 0.1)), dark, bodyG, 0, 1.18, 0.25);

  /* قلب متوهج */
  ebMesh(ebGeo('core_' + typeKey, () => new THREE.SphereGeometry(0.11, 10, 8)), glow, bodyG, 0, 1.28, 0.29);

  /* الرأس */
  const headG = new THREE.Group(); headG.position.set(0, 1.85, 0); bodyG.add(headG);
  ebMesh(ebGeo('head_' + typeKey, () => new THREE.BoxGeometry(0.42, 0.34, 0.38)), dark, headG, 0, 0, 0, true);
  ebMesh(ebGeo('eye', () => new THREE.BoxGeometry(0.3, 0.08, 0.03)), glow, headG, 0, 0.02, 0.2);

  /* الذراعان */
  const arms = [];
  [-1, 1].forEach(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.45, 1.5, 0); bodyG.add(pivot);
    ebMesh(ebGeo('arm_' + typeKey, () => new THREE.BoxGeometry(0.16, 0.6, 0.18)), dark, pivot, 0, -0.3, 0, true);
    ebMesh(ebGeo('fist', () => new THREE.SphereGeometry(0.12, 8, 6)), metal, pivot, 0, -0.62, 0);
    arms.push(pivot);
  });

  /* تزيين حسب النوع */
  if (typeKey === 'heavy'){
    const padGeo = ebGeo('heavyPad', () => new THREE.BoxGeometry(0.34, 0.22, 0.4));
    [-1, 1].forEach(s => ebMesh(padGeo, dark, bodyG, s * 0.52, 1.6, 0, true));
    ebMesh(ebGeo('heavyBack', () => new THREE.BoxGeometry(0.5, 0.5, 0.2)), dark, bodyG, 0, 1.3, -0.3);
  } else if (typeKey === 'fast'){
    ebMesh(ebGeo('fastAnt', () => new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6)), glow, headG, 0.12, 0.3, 0);
    ebMesh(ebGeo('fastFin', () => new THREE.ConeGeometry(0.12, 0.36, 6)), dark, bodyG, 0, 1.55, -0.3).rotation.x = -0.6;
  } else if (typeKey === 'armored'){
    const shield = ebMesh(
      ebGeo('armorShield', () => new THREE.BoxGeometry(1.0, 1.3, 0.14)),
      ebStd('armorShieldMat', 0x3b82f6, 0.32, 0.8),
      arms[0], 0, -0.35, 0.32, true
    );
    shield.rotation.x = -0.08;
    arms[0].userData.shield = shield;
    const plateGeo = ebGeo('armorPlate', () => new THREE.BoxGeometry(0.5, 0.3, 0.12));
    [-1, 1].forEach(s => ebMesh(plateGeo, metal, bodyG, s * 0.3, 1.0, 0.26));
  }

  return {
    group, inner, bodyG, legs,
    armL: arms[0], armR: arms[1], headG,
    shield: arms[0].userData.shield || null,
    kind: typeKey,
  };
}

/* مركبة مسيّرة رباعية المراوح */
function ebDroneRig(){
  const cfg = EB_TYPES.drone;
  const group = new THREE.Group();
  const inner = new THREE.Group(); group.add(inner);
  const bodyG = new THREE.Group(); inner.add(bodyG);

  const metal = ebStd('m_drone', cfg.color, 0.4, 0.6);
  const dark  = ebStd('d_drone', cfg.accent, 0.55, 0.5);
  const glow  = ebGlow('g_drone', cfg.glow, 2.3);
  const bladeMat = ebBasic('droneBladeMat', 0xdfe9ff, { transparent: true, opacity: 0.65, depthWrite: false });

  const body = ebMesh(ebGeo('droneBody', () => new THREE.SphereGeometry(0.42, 14, 10)), metal, bodyG, 0, 0, 0, true);
  body.scale.set(1, 0.68, 1.15);
  ebMesh(ebGeo('droneBelly', () => new THREE.SphereGeometry(0.26, 10, 8)), dark, bodyG, 0, -0.22, 0);
  const eye = ebMesh(ebGeo('droneEye', () => new THREE.SphereGeometry(0.15, 10, 8)), glow, bodyG, 0, 0.02, 0.42);
  eye.scale.z = 0.5;

  /* أربع أذرع + مراوح دوّارة */
  const rotors = [];
  const armGeo = ebGeo('droneArm', () => new THREE.BoxGeometry(0.52, 0.06, 0.08));
  const rotorGeo = ebGeo('droneRotor', () => new THREE.BoxGeometry(0.62, 0.02, 0.08));
  const hubGeo = ebGeo('droneHub', () => new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8));
  for (let i = 0; i < 4; i++){
    const ang = i * Math.PI / 2 + Math.PI / 4;
    const armP = new THREE.Group();
    armP.position.set(Math.cos(ang) * 0.42, 0.1, Math.sin(ang) * 0.42);
    armP.rotation.y = -ang;
    bodyG.add(armP);
    ebMesh(armGeo, dark, armP, 0.26, 0, 0);
    const hub = ebMesh(hubGeo, metal, armP, 0.52, 0.05, 0);
    const rotor = new THREE.Group(); rotor.position.copy(hub.position); armP.add(rotor);
    ebMesh(rotorGeo, bladeMat, rotor, 0, 0.02, 0);
    rotors.push(rotor);
  }

  /* مخالب هبوط صغيرة */
  [-0.18, 0.18].forEach(x => {
    ebMesh(ebGeo('droneLeg', () => new THREE.CylinderGeometry(0.02, 0.02, 0.22, 5)), dark, bodyG, x, -0.3, 0.08);
  });

  return { group, inner, bodyG, rotors, eye, legs: [], kind: 'drone' };
}

/* الزعيم: ميكانيكي ضخم بارتفاع ~6 أمتار */
function ebBossRig(){
  const cfg = EB_TYPES.boss;
  const group = new THREE.Group();
  const inner = new THREE.Group(); group.add(inner);
  const bodyG = new THREE.Group(); inner.add(bodyG);

  const metal = ebStd('bossMetal', 0x6d28d9, 0.42, 0.65);
  const dark  = ebStd('bossDark', 0x1e1b4b, 0.6, 0.45);
  const trim  = ebStd('bossTrim', 0xc4b5fd, 0.28, 0.85);
  /* خامة القلب خاصة بالزعيم وحده حتى يتغير لونها في المراحل دون تأثير على غيره */
  const coreMat = new THREE.MeshStandardMaterial({ color: cfg.glow, emissive: cfg.glow, emissiveIntensity: 2.6, roughness: 0.3, metalness: 0.1 });
  const ringMat = new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });

  /* أرجل ضخمة */
  const legs = [];
  [-0.95, 0.95].forEach(x => {
    const pivot = new THREE.Group(); pivot.position.set(x, 2.3, 0); inner.add(pivot);
    ebMesh(ebGeo('bossThigh', () => new THREE.BoxGeometry(0.72, 2.0, 0.9)), metal, pivot, 0, -0.95, 0, true);
    ebMesh(ebGeo('bossKnee', () => new THREE.SphereGeometry(0.4, 10, 8)), trim, pivot, 0, -1.95, 0);
    ebMesh(ebGeo('bossFoot', () => new THREE.BoxGeometry(1.05, 0.4, 1.5)), dark, pivot, 0, -2.3, 0.25, true);
    legs.push(pivot);
  });

  /* الحوض والجذع */
  ebMesh(ebGeo('bossHips', () => new THREE.BoxGeometry(2.2, 0.8, 1.2)), dark, bodyG, 0, 2.55, 0, true);
  ebMesh(ebGeo('bossTorso', () => new THREE.BoxGeometry(2.9, 2.2, 1.7)), metal, bodyG, 0, 4.0, 0, true);
  ebMesh(ebGeo('bossChest', () => new THREE.BoxGeometry(2.0, 1.5, 0.3)), trim, bodyG, 0, 4.15, 0.92);

  /* القلب المتوهج + حلقات مدارية تدور */
  const core = ebMesh(ebGeo('bossCore', () => new THREE.SphereGeometry(0.5, 16, 12)), coreMat, bodyG, 0, 4.1, 1.08);
  const ringPivot = new THREE.Group(); ringPivot.position.copy(core.position); bodyG.add(ringPivot);
  const segGeo = ebGeo('bossRingSeg', () => new THREE.BoxGeometry(0.24, 0.08, 0.08));
  for (let i = 0; i < 3; i++){
    const seg = ebMesh(segGeo, ringMat, ringPivot, Math.cos(i * 2.09) * 0.85, Math.sin(i * 2.09) * 0.85, 0);
    seg.rotation.z = i * 2.09;
  }
  const halo = ebMesh(ebGeo('bossHalo', () => new THREE.TorusGeometry(0.85, 0.045, 8, 36)), ringMat, bodyG, 0, 4.1, 1.08);

  /* الأكتاف والأشواك */
  [-1, 1].forEach(s => {
    ebMesh(ebGeo('bossShoulder', () => new THREE.BoxGeometry(1.05, 0.85, 1.05)), dark, bodyG, s * 1.85, 4.9, 0, true);
    const spike = ebMesh(ebGeo('bossSpike', () => new THREE.ConeGeometry(0.22, 0.7, 6)), trim, bodyG, s * 1.95, 5.5, -0.15);
    spike.rotation.z = -s * 0.35;
  });

  /* الأذرع والمدافع */
  const arms = [];
  [-1, 1].forEach(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * 2.2, 4.65, 0); bodyG.add(pivot);
    ebMesh(ebGeo('bossUpperArm', () => new THREE.BoxGeometry(0.6, 1.7, 0.6)), metal, pivot, 0, -0.75, 0, true);
    ebMesh(ebGeo('bossForearm', () => new THREE.BoxGeometry(0.8, 0.9, 0.8)), dark, pivot, 0, -1.75, 0, true);
    const cannon = ebMesh(ebGeo('bossCannon', () => new THREE.CylinderGeometry(0.26, 0.3, 0.9, 10)), trim, pivot, 0, -1.8, 0.55);
    cannon.rotation.x = Math.PI / 2;
    ebMesh(ebGeo('bossMuzzle', () => new THREE.SphereGeometry(0.16, 8, 6)), coreMat, pivot, 0, -1.8, 1.0);
    arms.push(pivot);
  });

  /* الرأس */
  const headG = new THREE.Group(); headG.position.set(0, 5.55, 0.1); bodyG.add(headG);
  ebMesh(ebGeo('bossHead', () => new THREE.BoxGeometry(0.95, 0.62, 0.85)), dark, headG, 0, 0, 0, true);
  ebMesh(ebGeo('bossVisor', () => new THREE.BoxGeometry(0.66, 0.12, 0.06)), coreMat, headG, 0, 0.03, 0.45);
  [-1, 1].forEach(s => {
    const horn = ebMesh(ebGeo('bossHorn', () => new THREE.ConeGeometry(0.1, 0.5, 6)), trim, headG, s * 0.5, 0.32, 0);
    horn.rotation.z = -s * 0.5;
  });

  return {
    group, inner, bodyG, legs,
    armL: arms[0], armR: arms[1], headG,
    core, ringPivot, halo, coreMat, ringMat,
    kind: 'boss',
  };
}

function ebBuildRig(typeKey){
  if (typeKey === 'boss') return ebBossRig();
  if (typeKey === 'drone') return ebDroneRig();
  return ebBotRig(typeKey);
}

/* ============================================================
   5) تبنّي أعداء الأساس وتحويلهم إلى أنواع النظام
   ============================================================ */

/* تهيئة بيانات عدو (مشتركة بين المتبنّى والمُنشأ) */
function ebInitEnemyData(en, typeKey, opts){
  const cfg = EB_TYPES[typeKey];
  en.ebType = typeKey;
  en.ebCfg = cfg;
  en.maxHp = cfg.hp;
  en.hp = cfg.hp;
  en.dead = false;
  en.deadAt = 0;
  en.hitT = 0;
  en.pos = en.rig.group.position;

  const home = (opts && opts.home) || { x: en.pos.x, z: en.pos.z };
  en.eb = {
    home: { x: home.x, z: home.z },
    yaw: en.rig.group.rotation.y || 0,
    ai: 'idle',          // idle | chase | strafe | flee | return | windup | recover | charge
    t: 0, atkCd: ebRand(0.6, 1.6),
    attack: null, windTotal: 1,
    phase: 1, enragedT: 0,
    deadSince: null, deathHandled: false,
    hb: ebMakeHealthBar(cfg),
    bob: ebRand(0, 6.28), walkPhase: ebRand(0, 6.28),
    hitPulse: 0, blockFlash: 0,
    chargeHit: false, orbitDir: ebChance(0.5) ? 1 : -1,
    lastAttack: '', lastSummon: -99,
    summoned: !!(opts && opts.summoned),
    lod: (Math.random() * 3) | 0,
    effT: 0,
  };
  en.rig.ebInner = en.rig.ebInner || en.rig.inner || null;

  /* تسجيل العدو في قائمة التحديث (مرة واحدة فقط) */
  if (EB.enemies.indexOf(en) < 0) EB.enemies.push(en);

  /* شريط الصحة يعيش في المشهد مباشرة (لا يدور مع العدو) */
  try{ state.scene.add(en.eb.hb.group); }catch(e){}

  en.rig.group.visible = true;
  if (cfg.boss){
    EB.boss = en;
    en.eb.hb.group.visible = true;
  }
}

/* تزيين روبوت أساسي مُتبنّى حسب النوع */
function ebDecorateAdopted(en, typeKey){
  const cfg = EB_TYPES[typeKey];
  const bodyG = en.rig.bodyG;
  if (!bodyG) return;
  try{
    if (en.rig.blinkMat){
      en.rig.blinkMat.color.setHex(cfg.glow);
      en.rig.blinkMat.emissive.setHex(cfg.glow);
    }
    if (typeKey === 'heavy'){
      [-1, 1].forEach(s => {
        const p = ebMesh(ebGeo('adoptPad', () => new THREE.BoxGeometry(0.4, 0.22, 0.44)), ebStd('adoptHeavy', cfg.accent, 0.5, 0.6), bodyG, s * 0.5, 1.62, 0, true);
        p.scale.set(1.1, 1, 1);
      });
    } else if (typeKey === 'fast'){
      ebMesh(ebGeo('adoptAnt', () => new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6)), ebGlow('adoptGlowFast', cfg.glow, 2), en.rig.headG || bodyG, 0.12, 0.35, 0);
    } else if (typeKey === 'armored'){
      if (en.rig.armL){
        const shield = ebMesh(ebGeo('adoptShield', () => new THREE.BoxGeometry(0.9, 1.15, 0.12)), ebStd('adoptShieldMat', 0x3b82f6, 0.32, 0.8), en.rig.armL, 0, -0.4, 0.3, true);
        en.rig.shield = shield;
      }
    }
  }catch(e){}
}

function ebAdoptEnemy(en, typeKey){
  if (!en || en.ebType || !en.rig || !en.rig.group) return;
  const cfg = EB_TYPES[typeKey];
  try{
    const g = en.rig.group;
    /* غلاف داخلي للتحجيم: أساس اللعبة يضرب group.scale عند الإصابة */
    if (!en.rig.ebInner){
      const inner = new THREE.Group();
      while (g.children.length) inner.add(g.children[0]);
      g.add(inner);
      en.rig.ebInner = inner;
      inner.scale.setScalar(cfg.scale);
    }
    g.scale.setScalar(1);
    g.rotation.y = ebRand(0, Math.PI * 2);
  }catch(e){}
  ebDecorateAdopted(en, typeKey);
  ebInitEnemyData(en, typeKey, { home: { x: en.rig.group.position.x, z: en.rig.group.position.z } });
}

/* ============================================================
   6) إنشاء الأعداء وإعادة ظهورهم والمحافظة على العدد
   ============================================================ */

function ebSpawnEnemy(typeKey, x, z, opts){
  if (!state.scene || EB.enemies.length >= EB_MAX_ENEMIES) return null;
  const cfg = EB_TYPES[typeKey];
  const rig = ebBuildRig(typeKey);
  const group = rig.group;
  const gy = ebGroundY(x, z);
  group.position.set(x, cfg.flying ? gy + cfg.hover : gy, z);
  group.rotation.y = ebRand(0, Math.PI * 2);
  state.scene.add(group);

  const en = { rig, pos: group.position, hp: cfg.hp, maxHp: cfg.hp, dead: false, deadAt: 0, hitT: 0 };
  state.enemies.push(en);
  ebInitEnemyData(en, typeKey, opts);

  /* علامة عرين الزعيم على الأرض */
  if (cfg.boss && !EB.bossPad){
    try{
      const pad = new THREE.Mesh(
        ebGeo('bossPad', () => new THREE.TorusGeometry(3.4, 0.12, 8, 48)),
        ebGlow('bossPadMat', cfg.glow, 1.6)
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, gy + 0.08, z);
      state.scene.add(pad);
      EB.bossPad = pad;
    }catch(e){}
  }

  ebBurst({ x, y: group.position.y + 1, z }, cfg.glow, cfg.boss ? 36 : 14, {
    spread: cfg.boss ? 6 : 2.5, up: cfg.boss ? 8 : 3, life: 0.6, size: 0.3,
  });
  if (cfg.boss) ebRing({ x, y: group.position.y, z }, cfg.glow, 8, 0.8);
  return en;
}

/* مكان مناسب للظهور: بعيد بما يكفي عن اللاعب وقريب بما يكفي للاكتشاف */
function ebFindSpawnPoint(typeKey, playerPos){
  const isBoss = !!EB_TYPES[typeKey].boss;
  for (let i = 0; i < 14; i++){
    let p = null;
    try{
      if (typeof freePoint === 'function') p = freePoint(isBoss ? 10 : 5, isBoss ? 120 : 135);
    }catch(e){ p = null; }
    if (!p) p = { x: ebRand(-100, 100), z: ebRand(-100, 100) };
    const d = Math.hypot(p.x - playerPos.x, p.z - playerPos.z);
    if (isBoss ? (d > 48 && d < 110) : (d > 22 && d < 75)) return p;
  }
  /* احتياطي: حلقة حول اللاعب مع تصحيح التصادم */
  const a = Math.random() * Math.PI * 2;
  const r = isBoss ? 60 : 32;
  const v = { x: playerPos.x + Math.cos(a) * r, z: playerPos.z + Math.sin(a) * r };
  try{ if (typeof collideCircle === 'function') collideCircle(v, isBoss ? 3 : 1.5); }catch(e){}
  try{ if (typeof clampToWorld === 'function') clampToWorld(v); }catch(e){}
  return v;
}

/* إعادة الظهور في العرين بعد المهلة */
function ebRespawn(en){
  const cfg = en.ebCfg, eb = en.eb, g = en.rig.group;
  en.dead = false; en.deadAt = 0; en.hitT = 0; en.hp = en.maxHp;
  eb.deadSince = null; eb.deathHandled = false;
  eb.ai = 'idle'; eb.t = 0; eb.atkCd = ebRand(0.8, 2);
  eb.phase = 1; eb.enragedT = 0; eb.attack = null; eb.chargeHit = false; eb.lastSummon = -99;
  g.visible = true; g.scale.setScalar(1);
  g.position.set(eb.home.x, ebGroundY(eb.home.x, eb.home.z), eb.home.z);
  if (cfg.flying) g.position.y += cfg.hover;
  en.pos = g.position;
  if (eb.hb){ eb.hb.group.visible = false; eb.hb.shown = -1; }
  if (cfg.boss){
    eb.atkCd = 2;
    try{
      if (en.rig.coreMat){ en.rig.coreMat.color.setHex(cfg.glow); en.rig.coreMat.emissive.setHex(cfg.glow); }
      if (en.rig.ringMat) en.rig.ringMat.color.setHex(cfg.glow);
    }catch(e){}
    ebToast('👑 الزعيم عاد للظهور…', true);
  }
  ebBurst({ x: g.position.x, y: g.position.y + 1, z: g.position.z }, cfg.glow, cfg.boss ? 32 : 12, {
    spread: cfg.boss ? 5 : 2, up: cfg.boss ? 7 : 3, life: 0.6, size: 0.3,
  });
  if (cfg.boss) ebRing({ x: g.position.x, y: g.position.y, z: g.position.z }, cfg.glow, 8, 0.7);
}

/* إزالة عدو نهائيًا (الأعوان المستدعون فقط) */
function ebRemoveEnemy(en){
  try{
    if (en.eb && en.eb.hb && en.eb.hb.group.parent) en.eb.hb.group.parent.remove(en.eb.hb.group);
  }catch(e){}
  try{ if (state.scene) state.scene.remove(en.rig.group); }catch(e){}
  if (state.enemies){
    const idx = state.enemies.indexOf(en);
    if (idx >= 0) state.enemies.splice(idx, 1);
  }
  const j = EB.enemies.indexOf(en);
  if (j >= 0) EB.enemies.splice(j, 1);
  if (EB.boss === en) EB.boss = null;
}

/* المحافظة على توزيع الأنواع (تعمل كل ثانية) */
function ebEnsurePopulation(dt){
  EB.popTimer -= dt;
  if (EB.popTimer > 0) return;
  EB.popTimer = 1;

  /* 1) تبنّي روبوتات التدريب الخمسة الموجودة أصلًا */
  const adoptOrder = ['heavy', 'fast', 'armored', 'fast', 'heavy'];
  let k = 0;
  for (const en of state.enemies || []){
    if (EB.enemies.length >= EB_MAX_ENEMIES) break;
    if (en.ebType) continue;
    if (k >= adoptOrder.length) break;
    ebAdoptEnemy(en, adoptOrder[k]);
    k++;
  }

  /* 2) إكمال الأنواع الناقصة */
  const counts = {};
  for (const en of EB.enemies) if (en.ebType) counts[en.ebType] = (counts[en.ebType] || 0) + 1;
  const focus = ebFocus();
  for (const key in EB_WANTED){
    while ((counts[key] || 0) < EB_WANTED[key] && EB.enemies.length < EB_MAX_ENEMIES){
      const p = ebFindSpawnPoint(key, focus.pos);
      if (!p) break;
      const en = ebSpawnEnemy(key, p.x, p.z);
      if (!en) break;
      counts[key] = (counts[key] || 0) + 1;
    }
  }
}

/* ============================================================
   7) الضرر: اعتراض hitEnemy لدرع المدرّع ومراحل الزعيم
   ============================================================ */

let ebOrigHitEnemy = null;

/* تثبيت الاعتراض مرة واحدة: إن لم تكن hitEnemy في نطاقنا الآن نعيد المحاولة لاحقًا */
function ebInstallHooks(){
  try{
    if (typeof hitEnemy !== 'function' || hitEnemy._ebHooked) return;
    ebOrigHitEnemy = hitEnemy;
    const hooked = function(en, dmg){
      try{ return ebHitEnemy(en, dmg); }
      catch(err){ return ebOrigHitEnemy(en, dmg); }
    };
    hooked._ebHooked = true;
    hitEnemy = hooked; // إعادة إسناد إعلان دالة: مسموحة في نطاق الوحدة
  }catch(e){
    ebOrigHitEnemy = null;
  }
}

/* ضرر عدو واحد: درع أمامي → الأصل → مراحل الزعيم */
function ebHitEnemy(en, dmg){
  if (!en || en.dead || !en.ebType){
    return ebOrigHitEnemy ? ebOrigHitEnemy(en, dmg) : undefined;
  }
  const cfg = en.ebCfg;
  let finalDmg = dmg;

  /* الدرع الأمامي للمدرّع: يحدد الاتجاه من موضع اللاعب */
  if (cfg.shield){
    const focus = ebFocus();
    const fx = Math.sin(en.eb.yaw), fz = Math.cos(en.eb.yaw);
    const dx = focus.pos.x - en.pos.x, dz = focus.pos.z - en.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    const facing = (dx / len) * fx + (dz / len) * fz; // 1 = أمام العدو
    if (facing > 0.25){
      finalDmg *= (1 - cfg.shield);
      en.eb.blockFlash = 0.25;
      ebBurst({ x: en.pos.x + fx * 1.1, y: en.pos.y + 1.3, z: en.pos.z + fz * 1.1 }, 0x93c5fd, 9, {
        spread: 2, up: 2, life: 0.35, size: 0.25,
      });
      if (!EB.hintArmor){
        EB.hintArmor = true;
        ebToast('🛡️ المدرّع يمتص الضرر من الأمام — هاجمه من الخلف أو الجانب!', true);
      }
    }
  }

  if (ebOrigHitEnemy) ebOrigHitEnemy(en, finalDmg);
  else {
    en.hp -= finalDmg;
    if (en.hp <= 0){ en.dead = true; en.deadAt = (state.elapsed || 0); en.rig.group.visible = false; }
  }
  en.eb.enragedT = 6;   // بعد الإصابة يلاحقك مدة أطول
  en.eb.hitPulse = 0.2;
  if (cfg.boss && !en.dead) ebBossCheckPhase(en);
}

function ebBossCheckPhase(en){
  const frac = en.hp / en.maxHp;
  const phs = en.ebCfg.phases;
  if (en.eb.phase === 1 && frac <= phs[1].at) ebBossEnterPhase(en, 2);
  else if (en.eb.phase === 2 && frac <= phs[2].at) ebBossEnterPhase(en, 3);
}

/* مضاعفات المرحلة الحالية (سرعة/ضرر) من جدول الإعدادات */
function ebBossMuls(en){
  const phs = en.ebCfg.phases;
  const p = phs && phs[en.eb.phase - 1];
  return { spd: p ? p.speedMul : 1, dmg: p ? p.dmgMul : 1 };
}

function ebBossEnterPhase(en, ph){
  const cfg = en.ebCfg;
  en.eb.phase = ph;
  en.eb.atkCd = Math.min(en.eb.atkCd, 0.4);
  en.eb.enragedT = 8;
  const color = ph === 2 ? 0xf59e0b : 0xef4444;
  try{
    if (en.rig.coreMat){ en.rig.coreMat.color.setHex(color); en.rig.coreMat.emissive.setHex(color); }
    if (en.rig.ringMat) en.rig.ringMat.color.setHex(color);
  }catch(e){}
  ebRing({ x: en.pos.x, y: en.pos.y, z: en.pos.z }, color, 9, 0.8);
  ebBurst({ x: en.pos.x, y: en.pos.y + 3, z: en.pos.z }, color, 34, { spread: 6, up: 8, life: 0.8, size: 0.4 });
  ebFlash({ x: en.pos.x, y: en.pos.y + 3, z: en.pos.z }, color, 2.2, 0.5);
  ebAudio('explode');
  ebToast(`👑 ${cfg.name} — ${cfg.phases[ph - 1].name}`, true);
  if (ph === 3) ebSummonMinions(en, 2);
}

/* ============================================================
   8) ضرر اللاعب (نظام خفيف مستقل بلا تعارض مع الأنظمة الحالية)
   ============================================================ */

function ebHurtPlayer(dmg, fromPos){
  if (state.mode !== 'game' || !state.player) return;
  const P = EB.player;
  if (P.invuln > 0) return;

  /* درع القوى الواقية (إن وُجد نظام القوى) */
  try{
    if (typeof POWERS !== 'undefined' && POWERS.active && POWERS.active.shield > 0){
      ebBurst({ x: state.player.pos.x, y: state.player.pos.y + 1.2, z: state.player.pos.z }, 0x60a5fa, 16, {
        spread: 3, up: 3, life: 0.4, size: 0.3,
      });
      ebAudio('shieldHit');
      P.invuln = 0.25;
      return;
    }
  }catch(e){}

  /* داخل السيارة: السيارة تتلقى الضربة (سرعة + نيترو) لا اللاعب */
  if (state.currentCar){
    const car = state.currentCar;
    car.speed = Math.max(0, car.speed * 0.72);
    state.nitro = Math.max(0, (state.nitro || 0) - 12);
    ebBurst({ x: car.group.position.x, y: car.group.position.y + 1, z: car.group.position.z }, 0xff8a3c, 14, {
      spread: 3, up: 3, life: 0.5, size: 0.35,
    });
    ebAudio('shieldHit');
    P.invuln = 0.5;
    return;
  }

  P.hp = Math.max(0, P.hp - dmg);
  P.lastHit = state.elapsed || 0;
  P.invuln = 0.7;
  EB.hurtFlash = Math.min(1, EB.hurtFlash + dmg / 35);

  /* ارتداد خفيف */
  try{
    const p = state.player.pos;
    if (fromPos){
      const dx = p.x - fromPos.x, dz = p.z - fromPos.z, d = Math.hypot(dx, dz) || 1;
      p.x += dx / d * 0.8;
      p.z += dz / d * 0.8;
    }
  }catch(e){}

  ebBurst({ x: state.player.pos.x, y: state.player.pos.y + 1.3, z: state.player.pos.z }, 0xef4444, 12, {
    spread: 2.4, up: 3, life: 0.45, size: 0.3,
  });
  ebAudio('shieldHit');
  if (P.hp <= 0) ebDownPlayer();
}

/* إسقاط اللاعب: خسارة جزء من النقاط + نهوض بحصانة قصيرة (ودود لا يقطع اللعب) */
function ebDownPlayer(){
  const P = EB.player;
  const lost = Math.min(state.score || 0, Math.max(120, Math.round((state.score || 0) * 0.1)));
  state.score = Math.max(0, (state.score || 0) - lost);
  ebScoreUI();
  P.hp = P.maxHp;
  P.invuln = 3;
  EB.hurtFlash = 1;
  ebToast(`💥 أُسقطت! خسرت ${lost} نقطة… لكنك نهضت بدرع مؤقت 3 ثوانٍ`, true);
  ebAudio('explode');
  try{
    if (state.player){ state.player.vy = 6; state.player.grounded = false; }
  }catch(e){}
}

/* ============================================================
   9) الذكاء الاصطناعي والحركة
   ============================================================ */

function ebPlaceY(en){
  const cfg = en.ebCfg;
  const gy = ebGroundY(en.pos.x, en.pos.z);
  if (cfg.flying) en.pos.y = gy + cfg.hover + Math.sin((state.elapsed || 0) * 2.1 + en.eb.bob) * 0.3;
  else en.pos.y = gy;
}

/* تحرك في اتجاه النظر ثم صحح التصادم */
function ebMove(en, speed, dt){
  const fx = Math.sin(en.eb.yaw), fz = Math.cos(en.eb.yaw);
  en.pos.x += fx * speed * dt;
  en.pos.z += fz * speed * dt;
  try{ if (typeof collideCircle === 'function') collideCircle(en.pos, en.ebCfg.radius * 0.55); }catch(e){}
  try{ if (typeof clampToWorld === 'function') clampToWorld(en.pos); }catch(e){}
  en.eb.walkPhase += dt * Math.max(3, Math.abs(speed) * 1.9);
}

/* توجيه ناعم نحو نقطة */
function ebFace(en, tx, tz, dt, mul){
  const target = Math.atan2(tx - en.pos.x, tz - en.pos.z);
  const turn = en.ebCfg.turn * (mul || 1);
  en.eb.yaw = ebAngLerp(en.eb.yaw, target, 1 - Math.exp(-turn * dt));
}

/* بدء تحضير هجوم (telegraph) */
const EB_WINDUP = { melee: 0.32, slam: 0.8, volley: 0.6, charge: 0.65, stomp: 0.75, summon: 1.0, shoot: 0.3 };
function ebStartWindup(en, kind){
  en.eb.ai = 'windup';
  en.eb.attack = kind;
  let t = EB_WINDUP[kind] || 0.5;
  if (en.ebCfg.boss && en.eb.phase >= 3) t *= 0.75; // الزعيم أسرع في المرحلة الثالثة
  en.eb.t = t;
  en.eb.windTotal = t;
}

/* تنفيذ الهجوم عند انتهاء التحضير */
function ebExecuteAttack(en, focus){
  const cfg = en.ebCfg;
  const kind = en.eb.attack;
  const dist = Math.hypot(focus.pos.x - en.pos.x, focus.pos.z - en.pos.z);

  if (cfg.boss){ ebBossAttack(en, focus, kind); }
  else if (kind === 'shoot'){
    /* طائرة مسيّرة: مقذوف طاقة نحو صدر اللاعب */
    const from = { x: en.pos.x, y: en.pos.y - 0.1, z: en.pos.z };
    ebShootAt(from, { x: focus.pos.x, y: focus.pos.y, z: focus.pos.z }, { speed: 16, dmg: cfg.dmg, color: cfg.glow, r: 0.55 });
    ebBurst(from, cfg.glow, 6, { spread: 1, up: 1, life: 0.25, size: 0.22 });
    ebAudio('dash');
  } else {
    /* اشتباك قريب: الثقيل موجة أرضية، الباقي ضربة مباشرة */
    const fx = Math.sin(en.eb.yaw), fz = Math.cos(en.eb.yaw);
    const hitPos = { x: en.pos.x + fx * 1.1, y: en.pos.y + 1.0, z: en.pos.z + fz * 1.1 };
    ebBurst(hitPos, cfg.glow, 12, { spread: 2, up: 2.5, life: 0.35, size: 0.3 });
    if (en.ebType === 'heavy'){
      ebRing({ x: en.pos.x, y: en.pos.y, z: en.pos.z }, cfg.glow, 4.5, 0.5);
      if (dist <= cfg.attackRange + 1.2) ebHurtPlayer(cfg.dmg, en.pos);
      ebAudio('explode');
    } else {
      if (dist <= cfg.attackRange + 0.6) ebHurtPlayer(cfg.dmg, en.pos);
      ebAudio('shieldHit');
    }
  }

  /* عودة لمرحلة استراحة قصيرة ثم ملاحقة */
  en.eb.ai = 'recover';
  en.eb.t = 0.35;
  const phaseMul = cfg.boss ? 1 / ebBossMuls(en).spd : 1;
  en.eb.atkCd = cfg.attackCd * phaseMul + ebRand(0, 0.5);
}

/* هجمات الزعيم المتعددة */
function ebBossAttack(en, focus, kind){
  const cfg = en.ebCfg;
  const ph = en.eb.phase;
  const dmg = cfg.dmg * ebBossMuls(en).dmg;
  const dist = Math.hypot(focus.pos.x - en.pos.x, focus.pos.z - en.pos.z);

  if (kind === 'slam'){
    const r = 6.2;
    ebRing({ x: en.pos.x, y: en.pos.y, z: en.pos.z }, cfg.glow, r, 0.6);
    ebBurst({ x: en.pos.x, y: en.pos.y + 0.5, z: en.pos.z }, 0xd8b4fe, 30, { spread: 7, up: 5, life: 0.7, size: 0.45, grav: 6 });
    ebFlash({ x: en.pos.x, y: en.pos.y + 1, z: en.pos.z }, cfg.glow, 2, 0.4);
    ebAudio('explode');
    if (dist <= r) ebHurtPlayer(dmg, en.pos);
  }
  else if (kind === 'volley'){
    const n = ph >= 3 ? 9 : ph >= 2 ? 7 : 5;
    const base = Math.atan2(focus.pos.x - en.pos.x, focus.pos.z - en.pos.z);
    for (let i = 0; i < n; i++){
      /* انتشار أفقي: إزاحة نقطة الهدف عموديًا على خط الرمي ثم تصويب ثلاثي الأبعاد */
      const off = (i - (n - 1) / 2) * 1.7;
      const tx = focus.pos.x + Math.cos(base) * off;
      const tz = focus.pos.z - Math.sin(base) * off;
      ebShootAt({ x: en.pos.x, y: en.pos.y + 4.4, z: en.pos.z }, { x: tx, y: focus.pos.y, z: tz }, {
        speed: 13, dmg: 9, color: cfg.glow, r: 0.75, big: true, life: 4.5,
      });
    }
    ebBurst({ x: en.pos.x, y: en.pos.y + 4.4, z: en.pos.z }, cfg.glow, 14, { spread: 2.5, up: 2, life: 0.35, size: 0.3 });
    ebAudio('fireball');
  }
  else if (kind === 'charge'){
    en.eb.ai = 'charge';
    en.eb.t = 0.55;
    en.eb.chargeHit = false;
    en.eb.atkCd = cfg.attackCd;
    ebAudio('dash');
    return; // لا ندخل مرحلة الاستراحة: الاندفاع يدير نفسه
  }
  else if (kind === 'stomp'){
    /* ثلاث موجات صدمة متتابعة تتوسع */
    ebSpawnWave(en.pos.x, en.pos.z, 5.0, 0.05, dmg, cfg.glow);
    ebSpawnWave(en.pos.x, en.pos.z, 8.5, 0.40, dmg * 0.8, 0xf59e0b);
    ebSpawnWave(en.pos.x, en.pos.z, 12.0, 0.75, dmg * 0.6, 0xef4444);
    ebAudio('explode');
  }
  else if (kind === 'summon'){
    en.eb.lastSummon = state.elapsed || 0;
    ebSummonMinions(en, ph >= 3 ? 3 : 2);
    ebAudio('lightning');
  }
}

/* اختيار هجوم الزعيم حسب المرحلة والمسافة */
function ebBossPickAttack(en, dist){
  const ph = en.eb.phase;
  const now = state.elapsed || 0;
  const pool = ['slam'];
  if (dist > 4) pool.push('volley');
  if (ph >= 2) pool.push('charge', 'volley');
  if (ph >= 3) pool.push('stomp');
  if (ph >= 3 && now - en.eb.lastSummon > 14) pool.push('summon');
  if (dist > 10) pool.push('volley');
  let kind = ebPick(pool);
  if (kind === en.eb.lastAttack && Math.random() < 0.7) kind = ebPick(pool);
  en.eb.lastAttack = kind;
  ebStartWindup(en, kind);
}

/* استدعاء أعوان للزعيم (بسقف عام) */
function ebSummonMinions(boss, n){
  if (!state.scene || !boss) return;
  let spawned = 0;
  for (let i = 0; i < n; i++){
    if (EB.enemies.length >= EB_MAX_ENEMIES) break;
    const a = Math.random() * Math.PI * 2;
    const x = boss.pos.x + Math.cos(a) * ebRand(4, 7);
    const z = boss.pos.z + Math.sin(a) * ebRand(4, 7);
    const en = ebSpawnEnemy('fast', x, z, { summoned: true, home: { x, z } });
    if (en) spawned++;
  }
  if (spawned) ebToast('⚠️ الزعيم استدعى أعوانًا!', true);
}

/* التحديث الكامل لعدو واحد */
function ebUpdateEnemy(en, dt, focus){
  if (!en || !en.ebCfg) return;
  const cfg = en.ebCfg, eb = en.eb, g = en.rig.group;

  /* إصلاح مقياس الأساس (updateEnemiesLite يضربه عند الإصابة) */
  if (g.scale.x !== 1) g.scale.setScalar(1);

  const now = state.elapsed || 0;

  /* ---------------- الموت وإعادة الظهور ---------------- */
  if (en.dead){
    en.deadAt = Infinity; // يمنع إحياء الأساس: نحن ندير المؤقت
    if (eb.deadSince == null) eb.deadSince = now;
    if (!eb.deathHandled){ eb.deathHandled = true; ebOnEnemyDeath(en); }
    if (eb.hb) eb.hb.group.visible = false;

    const wait = eb.summoned ? 3 : cfg.respawn;
    const dHome = Math.hypot(focus.pos.x - eb.home.x, focus.pos.z - eb.home.z);
    if (now - eb.deadSince >= wait && dHome >= 7){
      /* لا نعيد الظهور فوق اللاعب: ننتظر ابتعاده 7 أمتار */
      if (eb.summoned) ebRemoveEnemy(en);
      else ebRespawn(en);
    }
    return;
  }

  /* ---------------- بيانات المسافة ---------------- */
  const dx = focus.pos.x - en.pos.x;
  const dz = focus.pos.z - en.pos.z;
  const dist = Math.hypot(dx, dz);
  const hpFrac = en.hp / en.maxHp;

  /* LOD: الأعداء البعيدون جدًا لا يحدّثون كل إطار */
  eb.lod = (eb.lod + 1) % 3;
  if (!cfg.boss && dist > 55 && eb.lod !== 0){
    if (eb.hb && eb.hb.group.visible && dist > 58) eb.hb.group.visible = false;
    return;
  }

  if (eb.enragedT > 0) eb.enragedT -= dt;
  if (eb.atkCd > 0) eb.atkCd -= dt;
  if (eb.blockFlash > 0) eb.blockFlash = Math.max(0, eb.blockFlash - dt);

  const inGame = state.mode === 'game';
  const homeDist = Math.hypot(en.pos.x - eb.home.x, en.pos.z - eb.home.z);
  const provoked = eb.enragedT > 0;
  const canSee = inGame && dist < cfg.aggro;

  /* ---------------- اختيار السلوك ---------------- */
  if (!inGame){
    if (eb.ai !== 'idle'){ eb.ai = 'idle'; eb.t = 0; }
  } else if (!cfg.boss && hpFrac <= cfg.fleeAt && eb.ai !== 'flee' && eb.ai !== 'return'){
    eb.ai = 'flee';
    eb.t = ebRand(2.2, 3.4);
    ebToast(`🏃 ${cfg.name} يحاول الهرب!`);
  } else if (homeDist > cfg.leash && eb.ai !== 'return' && eb.ai !== 'charge'){
    eb.ai = 'return'; eb.t = 0;
  } else if (!provoked && dist > cfg.deaggro && eb.ai !== 'return' && eb.ai !== 'idle'){
    eb.ai = 'return'; eb.t = 0;
  } else if ((canSee || provoked) && (eb.ai === 'idle' || eb.ai === 'return')){
    eb.ai = 'chase'; eb.t = 0;
  }

  /* ---------------- تنفيذ السلوك ---------------- */
  switch (eb.ai){
    case 'idle': {
      eb.t += dt;
      if (dist < cfg.aggro * 1.6){
        ebFace(en, focus.pos.x, focus.pos.z, dt, 0.5);
      }
      break;
    }

    case 'chase': {
      ebFace(en, focus.pos.x, focus.pos.z, dt, 1);
      if (cfg.flying){
        /* مسيّرة: اقترب حتى نطاق الرماية ثم ناور */
        if (dist > cfg.keepMax) ebMove(en, cfg.speed, dt);
        else if (dist < cfg.keepMin) ebMove(en, -cfg.speed * 0.9, dt);
        if (dist <= cfg.keepMax + 2 && dist >= cfg.keepMin - 2){
          eb.ai = 'strafe'; eb.t = ebRand(1.4, 2.6); eb.orbitDir = ebChance(0.5) ? 1 : -1;
        }
        if (dist <= cfg.attackRange && eb.atkCd <= 0) ebStartWindup(en, 'shoot');
      } else if (cfg.boss){
        if (dist > cfg.attackRange * 0.85) ebMove(en, cfg.speed * ebBossMuls(en).spd, dt);
        else if (eb.atkCd <= 0) ebBossPickAttack(en, dist);
      } else {
        if (dist > cfg.attackRange * 0.9) ebMove(en, cfg.speed, dt);
        else if (eb.atkCd <= 0) ebStartWindup(en, 'melee');
      }
      if (!cfg.boss && hpFrac <= cfg.fleeAt){ eb.ai = 'flee'; eb.t = ebRand(2, 3); }
      break;
    }

    case 'strafe': {
      /* دوران حول اللاعب مع تصحيح المسافة (ذكاء «الدوران» للمسيّرة) */
      eb.t -= dt;
      ebFace(en, focus.pos.x, focus.pos.z, dt, 1.2);
      const ux = dx / (dist || 1), uz = dz / (dist || 1);
      const mid = (cfg.keepMin + cfg.keepMax) / 2;
      const radial = ebClamp((dist - mid) * 0.25, -1, 1);
      const tx = -uz * eb.orbitDir, tz = ux * eb.orbitDir;
      en.pos.x += (tx * 0.8 + ux * radial) * cfg.speed * 0.7 * dt;
      en.pos.z += (tz * 0.8 + uz * radial) * cfg.speed * 0.7 * dt;
      try{ if (typeof collideCircle === 'function') collideCircle(en.pos, cfg.radius * 0.5); }catch(e){}
      try{ if (typeof clampToWorld === 'function') clampToWorld(en.pos); }catch(e){}
      eb.walkPhase += dt * 6;
      if (dist <= cfg.attackRange && eb.atkCd <= 0) ebStartWindup(en, 'shoot');
      if (eb.t <= 0 || dist > cfg.keepMax + 5){ eb.ai = 'chase'; }
      break;
    }

    case 'flee': {
      eb.t -= dt;
      const awayYaw = Math.atan2(-dx, -dz);
      eb.yaw = ebAngLerp(eb.yaw, awayYaw, 1 - Math.exp(-cfg.turn * dt));
      ebMove(en, cfg.speed * 1.35, dt);
      if (Math.random() < dt * 8){
        ebBurst({ x: en.pos.x, y: en.pos.y + 0.4, z: en.pos.z }, 0x94a3b8, 3, { spread: 0.8, up: 1.2, life: 0.4, size: 0.24, grav: -0.5 });
      }
      if (eb.t <= 0){
        eb.ai = dist > cfg.deaggro ? 'return' : 'chase';
      }
      break;
    }

    case 'return': {
      const hdx = eb.home.x - en.pos.x, hdz = eb.home.z - en.pos.z;
      const hd = Math.hypot(hdx, hdz);
      if (hd < 2.5){
        eb.ai = 'idle'; eb.t = 0;
        en.hp = Math.min(en.maxHp, en.hp + en.maxHp * 0.35); // يتصلح في عرينه
      } else {
        eb.yaw = ebAngLerp(eb.yaw, Math.atan2(hdx, hdz), 1 - Math.exp(-cfg.turn * dt));
        ebMove(en, cfg.speed * 0.9, dt);
      }
      /* تجديد بطيء أثناء العودة */
      en.hp = Math.min(en.maxHp, en.hp + en.maxHp * 0.08 * dt);
      break;
    }

    case 'windup': {
      eb.t -= dt;
      ebFace(en, focus.pos.x, focus.pos.z, dt, 0.55); // توجيه بطيء = فرصة للمناورة
      if (eb.t <= 0) ebExecuteAttack(en, focus);
      break;
    }

    case 'recover': {
      eb.t -= dt;
      ebFace(en, focus.pos.x, focus.pos.z, dt, 0.7);
      if (eb.t <= 0) eb.ai = 'chase';
      break;
    }

    case 'charge': {
      eb.t -= dt;
      ebFace(en, focus.pos.x, focus.pos.z, dt, 4);
      ebMove(en, 11 * ebBossMuls(en).spd, dt);
      eb.effT += dt;
      if (eb.effT > 0.08){
        eb.effT = 0;
        ebBurst({ x: en.pos.x, y: en.pos.y + 0.6, z: en.pos.z }, cfg.glow, 3, { spread: 1, up: 1.5, life: 0.35, size: 0.3 });
      }
      if (!eb.chargeHit && dist < 3.6){
        eb.chargeHit = true;
        ebHurtPlayer(cfg.dmg * 1.15, en.pos);
      }
      if (eb.t <= 0){ eb.ai = 'recover'; eb.t = 0.5; eb.atkCd = cfg.attackCd; }
      break;
    }
  }

  /* ---------------- الموضع العمودي والحركة ---------------- */
  ebPlaceY(en);

  /* ---------------- المظهر ---------------- */
  ebAnimate(en, dt);

  /* ---------------- شريط الصحة ---------------- */
  ebUpdateHealthBar(en, dist, focus);
}

/* تحريك الأجزاء (أرجل/أذرع/مراوح/حلقة الزعيم) */
function ebAnimate(en, dt){
  const cfg = en.ebCfg, eb = en.eb, rig = en.rig;
  const now = state.elapsed || 0;

  eb.hitPulse = Math.max(0, eb.hitPulse - dt);
  rig.group.rotation.y = eb.yaw;

  /* مقياس داخلي: نبضة إصابة بدل نبضة الأساس على group */
  const inner = rig.ebInner;
  if (inner){
    const base = cfg.scale || 1;
    const pulse = eb.hitPulse > 0 ? 1 + Math.sin(eb.hitPulse * 60) * 0.07 : 1;
    inner.scale.setScalar(base * pulse);
  }

  const moving = eb.ai === 'chase' || eb.ai === 'flee' || eb.ai === 'return' || eb.ai === 'strafe' || eb.ai === 'charge';
  const spd = moving ? 1 : 0;
  const amp = cfg.boss ? 0.32 : 0.55;

  /* الأرجل */
  if (rig.legs){
    for (let i = 0; i < rig.legs.length; i++){
      const leg = rig.legs[i];
      if (leg) leg.rotation.x = Math.sin(eb.walkPhase + i * Math.PI) * amp * spd;
    }
  }

  /* الأذرع */
  let armX = Math.sin(eb.walkPhase) * 0.4 * spd;
  if (eb.ai === 'windup'){
    const pr = 1 - eb.t / Math.max(0.001, eb.windTotal || 1);
    armX = (eb.attack === 'volley' ? -1.5 : -2.0) * pr;
  } else if (eb.ai === 'recover'){
    armX = 0.6;
  }
  if (rig.armL) rig.armL.rotation.x = (eb.ai === 'windup' || eb.ai === 'recover') ? armX : Math.sin(eb.walkPhase) * 0.4 * spd;
  if (rig.armR) rig.armR.rotation.x = (eb.ai === 'windup' || eb.ai === 'recover') ? armX : -Math.sin(eb.walkPhase) * 0.4 * spd;

  /* اهتزاز الجسد */
  if (rig.bodyG){
    const breath = Math.sin(now * 2 + eb.bob) * 0.02;
    rig.bodyG.position.y = Math.abs(Math.sin(eb.walkPhase)) * 0.05 * spd + breath;
  }

  /* الرأس: نظرة خفيفة */
  if (rig.headG) rig.headG.rotation.y = Math.sin(now * 0.7 + eb.bob) * 0.15;

  /* المسيّرة: مراوح دوّارة + نبض العين */
  if (rig.rotors){
    for (const r of rig.rotors) r.rotation.y += dt * 34;
    if (rig.eye){
      const s = 1 + Math.sin(now * 6 + eb.bob) * 0.12 + (eb.ai === 'windup' ? 0.35 : 0);
      rig.eye.scale.set(s, s, 0.5);
    }
  }

  /* الزعيم: دوران الحلقة ونبض القلب */
  if (cfg.boss){
    if (rig.ringPivot) rig.ringPivot.rotation.z += dt * (1.5 + eb.phase * 0.8);
    if (rig.halo) rig.halo.rotation.x += dt * 0.9;
    if (rig.core){
      const s = 1 + Math.sin(now * 4) * 0.08 + (eb.ai === 'windup' ? 0.25 : 0);
      rig.core.scale.setScalar(s);
    }
  }

  /* درع المدرّع: رجة صغيرة عند الصد */
  if (rig.shield && eb.blockFlash > 0){
    rig.shield.position.z = 0.32 + Math.sin(eb.blockFlash * 90) * 0.08;
  }
}

/* فصل بسيط بين الأعداء حتى لا يتراكبوا */
function ebSeparate(){
  const list = EB.enemies;
  for (let i = 0; i < list.length; i++){
    const a = list[i];
    if (!a || a.dead) continue;
    for (let j = i + 1; j < list.length; j++){
      const b = list[j];
      if (!b || b.dead) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      const min = (a.ebCfg.radius + b.ebCfg.radius) * 0.8;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < min * min){
        const d = Math.sqrt(d2), push = (min - d) * 0.5;
        const ux = dx / d, uz = dz / d;
        a.pos.x -= ux * push; a.pos.z -= uz * push;
        b.pos.x += ux * push; b.pos.z += uz * push;
      }
    }
  }
}

/* ============================================================
   10) المقذوفات والموجات والمكافآت
   ============================================================ */

function ebSpawnShotRaw(from, vx, vy, vz, opts){
  if (!state.scene || EB.shots.length >= EB_MAX_SHOTS) return null;
  opts = opts || {};
  const big = !!opts.big;
  const color = opts.color || 0xf472b6;
  const geo = ebGeo(big ? 'shotBig' : 'shotSmall', () => new THREE.SphereGeometry(big ? 0.28 : 0.16, 10, 8));
  const mat = ebMat('shotMat_' + color.toString(16), () => new THREE.MeshBasicMaterial({ color }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(from.x, from.y, from.z);
  state.scene.add(mesh);
  const shot = {
    mesh, pos: mesh.position,
    vel: { x: vx, y: vy, z: vz },
    life: opts.life || 4, dmg: opts.dmg || 8, r: opts.r || 0.6,
    color, trailT: 0,
  };
  EB.shots.push(shot);
  return shot;
}
function ebShootAt(from, target, opts){
  const ty = (target.y || 0) + 1.1;
  const dx = target.x - from.x, dy = ty - from.y, dz = target.z - from.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const sp = (opts && opts.speed) || 14;
  return ebSpawnShotRaw(from, dx / len * sp, dy / len * sp, dz / len * sp, opts);
}

function ebUpdateShots(dt, focus){
  const px = focus.pos.x, py = focus.pos.y, pz = focus.pos.z;
  for (let i = EB.shots.length - 1; i >= 0; i--){
    const s = EB.shots[i];
    s.life -= dt;
    s.pos.x += s.vel.x * dt;
    s.pos.y += s.vel.y * dt;
    s.pos.z += s.vel.z * dt;
    s.mesh.rotation.y += dt * 8;

    /* أثر خفيف كل 0.12 ثانية */
    s.trailT += dt;
    if (s.trailT > 0.12){
      s.trailT = 0;
      ebBurst({ x: s.pos.x, y: s.pos.y, z: s.pos.z }, s.color, 3, { spread: 0.6, up: 0.6, life: 0.25, size: 0.22, grav: 0, drag: 2 });
    }

    let remove = s.life <= 0;
    if (!remove && s.pos.y <= ebGroundY(s.pos.x, s.pos.z) + 0.12){
      remove = true;
      ebBurst({ x: s.pos.x, y: s.pos.y, z: s.pos.z }, s.color, 8, { spread: 1.5, up: 2, life: 0.3, size: 0.26 });
    }
    if (!remove){
      const d = Math.hypot(s.pos.x - px, s.pos.z - pz);
      if (d < s.r + 0.55 && Math.abs(s.pos.y - (py + 1.1)) < 1.8){
        ebHurtPlayer(s.dmg, { x: s.pos.x, z: s.pos.z });
        remove = true;
        ebBurst({ x: s.pos.x, y: s.pos.y, z: s.pos.z }, s.color, 10, { spread: 2, up: 2, life: 0.35, size: 0.28 });
      }
    }
    if (remove){
      try{ state.scene.remove(s.mesh); }catch(e){}
      EB.shots.splice(i, 1);
    }
  }
}

/* موجات صدمة مؤجلة (ختم الزعيم الأرضي) */
function ebSpawnWave(x, z, radius, delay, dmg, color){
  if (EB.waves.length >= EB_MAX_WAVES) EB.waves.shift();
  EB.waves.push({ x, z, radius, t: delay, dmg, color });
}
function ebUpdateWaves(dt, focus){
  for (let i = EB.waves.length - 1; i >= 0; i--){
    const w = EB.waves[i];
    w.t -= dt;
    if (w.t > 0) continue;
    const gy = ebGroundY(w.x, w.z);
    ebRing({ x: w.x, y: gy, z: w.z }, w.color || 0xf59e0b, w.radius, 0.55);
    ebBurst({ x: w.x, y: gy + 0.4, z: w.z }, w.color || 0xf59e0b, 22, {
      spread: w.radius * 0.8, up: 4, life: 0.6, size: 0.4, grav: 5,
    });
    const d = Math.hypot(focus.pos.x - w.x, focus.pos.z - w.z);
    if (d <= w.radius) ebHurtPlayer(w.dmg, { x: w.x, z: w.z });
    EB.waves.splice(i, 1);
  }
}

/* مكافأة مادية (عملة أو صحة) تنجذب للاعب وتُجمع */
function ebSpawnPickup(kind, x, z, value){
  if (!state.scene) return;
  if (EB.pickups.length >= EB_MAX_PICKUPS){
    const old = EB.pickups.shift();
    try{ state.scene.remove(old.mesh); }catch(e){}
  }
  const geo = kind === 'coin'
    ? ebGeo('pkCoin', () => new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12))
    : ebGeo('pkHeal', () => new THREE.OctahedronGeometry(0.24, 0));
  const mat = kind === 'coin'
    ? ebMat('pkCoinMat', () => new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.4, metalness: 0.8, roughness: 0.25 }))
    : ebMat('pkHealMat', () => new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 1.6, roughness: 0.3 }));
  const mesh = new THREE.Mesh(geo, mat);
  const y = ebGroundY(x, z) + 0.8;
  mesh.position.set(x, y, z);
  if (kind === 'coin') mesh.rotation.x = Math.PI / 2;
  state.scene.add(mesh);
  EB.pickups.push({ kind, value, mesh, pos: mesh.position, vy: 3.2, life: 30, t: ebRand(0, 6) });
}

function ebUpdatePickups(dt, focus){
  for (let i = EB.pickups.length - 1; i >= 0; i--){
    const p = EB.pickups[i];
    p.life -= dt;
    p.t += dt;

    /* سقوط وارتداد */
    const gy = ebGroundY(p.pos.x, p.pos.z) + 0.55;
    if (p.pos.y > gy || p.vy > 0){
      p.vy -= 14 * dt;
      p.pos.y += p.vy * dt;
      if (p.pos.y < gy){
        p.pos.y = gy;
        p.vy = Math.abs(p.vy) > 1.2 ? -p.vy * 0.35 : 0;
      }
    }
    p.mesh.rotation.y += dt * 3;

    /* مغناطيس الجمع */
    const dx = focus.pos.x - p.pos.x, dz = focus.pos.z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 7 && d > 0.01){
      const pull = (7 - d) * 3.2 * dt;
      p.pos.x += dx / d * pull;
      p.pos.z += dz / d * pull;
      if (p.pos.y < focus.pos.y + 1) p.pos.y += (focus.pos.y + 1 - p.pos.y) * Math.min(1, dt * 6);
    }

    if (d < 1.7){
      if (p.kind === 'coin'){
        state.coins = (state.coins || 0) + p.value;
        state.score = (state.score || 0) + p.value * 10;
        ebScoreUI();
        ebAudio('enemyDown');
      } else {
        EB.player.hp = Math.min(EB.player.maxHp, EB.player.hp + p.value);
        ebToast(`💚 +${p.value} صحة`);
        ebAudio('shield');
      }
      ebBurst({ x: p.pos.x, y: p.pos.y, z: p.pos.z }, p.kind === 'coin' ? 0xfbbf24 : 0x34d399, 8, {
        spread: 1.5, up: 2.5, life: 0.35, size: 0.25,
      });
      try{ state.scene.remove(p.mesh); }catch(e){}
      EB.pickups.splice(i, 1);
      continue;
    }
    if (p.life <= 0){
      try{ state.scene.remove(p.mesh); }catch(e){}
      EB.pickups.splice(i, 1);
    }
  }
}

/* إسقاط جوهرة حقيقية ضمن نظام الجواهر الحالي */
function ebDropGem(x, z){
  const gems = state.gems || [];
  if (!gems.length) return;
  let g = null;
  for (const it of gems){ if (it.collected){ g = it; break; } } // إعادة استخدام جوهرة مجموعة
  if (!g){
    if (gems.length >= (state.gemTotal || 25) + EB_EXTRA_GEMS) return;
    const src = gems[0];
    if (!src || !src.mesh) return;
    const mesh = new THREE.Mesh(src.mesh.geometry, src.mesh.material);
    mesh.castShadow = true;
    state.scene.add(mesh);
    g = { mesh, x, z, collected: false, phase: ebRand(0, 6.28) };
    gems.push(g);
  } else {
    g.collected = false;
    g.mesh.visible = true;
  }
  g.x = x; g.z = z; g.phase = ebRand(0, 6.28);
  g.mesh.position.set(x, ebGroundY(x, z) + 1.35, z);
  g.mesh.visible = true;
  ebBurst({ x, y: ebGroundY(x, z) + 1.2, z }, 0xfbbf24, 10, { spread: 1.8, up: 3, life: 0.5, size: 0.3 });
}

/* مكافآت الهزيمة */
function ebOnEnemyDeath(en){
  const cfg = en.ebCfg;
  const loot = cfg.loot || {};
  const x = en.pos.x, z = en.pos.z;
  const gy = ebGroundY(x, z);

  if (loot.coins) ebSpawnPickup('coin', x + ebRand(-0.8, 0.8), z + ebRand(-0.8, 0.8), loot.coins);
  if (loot.heal && ebChance(loot.heal)) ebSpawnPickup('heal', x, z, 25);
  if (loot.gem && ebChance(loot.gem)) ebDropGem(x + ebRand(-1.5, 1.5), z + ebRand(-1.5, 1.5));
  if (loot.score){
    state.score = (state.score || 0) + loot.score;
    ebScoreUI();
  }

  if (cfg.boss){
    /* مكافأة الزعيم: كنز حقيقي */
    for (let i = 0; i < 4; i++) ebDropGem(x + ebRand(-3, 3), z + ebRand(-3, 3));
    for (let i = 0; i < 3; i++) ebSpawnPickup('coin', x + ebRand(-2, 2), z + ebRand(-2, 2), 25);
    ebSpawnPickup('heal', x, z, 60);
    state.score = (state.score || 0) + 1500;
    ebScoreUI();
    ebRing({ x, y: gy, z }, 0xd8b4fe, 10, 1.0);
    ebFlash({ x, y: gy + 3, z }, 0xd8b4fe, 3, 0.8);
    ebToast('👑 هزمت الزعيم! +1500 نقطة وكنز ضخم', true);
  } else {
    ebToast(`💥 هزمت ${cfg.name}!`);
  }
  ebAudio('enemyDown');
}

/* ============================================================
   11) الواجهة: صحة اللاعب + شريط الزعيم + وميض الإصابة
   ============================================================ */

function ebBuildHud(){
  if (EB.hudBuilt || typeof document === 'undefined') return;
  EB.hudBuilt = true;

  if (!document.getElementById('ebStyle')){
    const st = document.createElement('style');
    st.id = 'ebStyle';
    st.textContent = `
      #ebHpHud{position:absolute;bottom:54px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:7px;pointer-events:none;z-index:12;font-family:'Cairo',Arial,sans-serif;direction:rtl;opacity:0;transition:opacity .25s}
      body.playing #ebHpHud{opacity:1}
      #ebHpHud .ebHeart{font-size:14px;filter:drop-shadow(0 2px 6px rgba(0,0,0,.6))}
      #ebHpHud .ebTrack{width:150px;height:11px;border-radius:99px;background:rgba(8,13,25,.72);border:1px solid rgba(255,255,255,.28);overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,.35)}
      #ebHpFill{display:block;height:100%;width:100%;border-radius:99px;background:linear-gradient(90deg,#22c55e,#a3e635)}
      #ebHpTxt{font-size:12px;font-weight:900;color:#fff;text-shadow:0 1px 4px #000;min-width:26px;text-align:center}
      #ebBossHud{position:absolute;bottom:90px;left:50%;transform:translateX(-50%);width:min(430px,72vw);display:none;pointer-events:none;z-index:12;font-family:'Cairo',Arial,sans-serif;direction:rtl;text-align:center}
      #ebBossName{font-weight:900;font-size:13px;color:#f5d0fe;text-shadow:0 2px 8px #000;margin-bottom:3px}
      #ebBossTrack{height:15px;border-radius:99px;background:rgba(8,13,25,.8);border:1px solid rgba(216,180,254,.55);overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.5)}
      #ebBossFill{display:block;height:100%;width:100%;border-radius:99px;background:linear-gradient(90deg,#7e22ce,#e879f9,#f43f5e);transition:width .15s linear}
      #ebBossPhase{font-size:10.5px;font-weight:800;color:#e9d5ff;margin-top:2px;text-shadow:0 1px 4px #000}
      #ebHurt{position:absolute;inset:0;pointer-events:none;z-index:11;opacity:0;box-shadow:inset 0 0 130px 34px rgba(239,68,68,.85)}
      @media(max-width:760px){#ebHpHud{bottom:46px}#ebHpHud .ebTrack{width:110px}#ebBossHud{bottom:82px}}
    `;
    document.head.appendChild(st);
  }

  const ui = document.getElementById('gameUI') || document.body;

  const hp = document.createElement('div');
  hp.id = 'ebHpHud';
  hp.innerHTML = '<span class="ebHeart">❤️</span><div class="ebTrack"><i id="ebHpFill"></i></div><b id="ebHpTxt">100</b>';
  ui.appendChild(hp);

  const boss = document.createElement('div');
  boss.id = 'ebBossHud';
  boss.innerHTML = '<div id="ebBossName">الزعيم</div><div id="ebBossTrack"><i id="ebBossFill"></i></div><div id="ebBossPhase"></div>';
  ui.appendChild(boss);

  const hurt = document.createElement('div');
  hurt.id = 'ebHurt';
  ui.appendChild(hurt);

  EB.hud.hpFill = document.getElementById('ebHpFill');
  EB.hud.hpTxt = document.getElementById('ebHpTxt');
  EB.hud.bossWrap = boss;
  EB.hud.bossFill = document.getElementById('ebBossFill');
  EB.hud.bossName = document.getElementById('ebBossName');
  EB.hud.bossPhase = document.getElementById('ebBossPhase');
  EB.hud.hurt = hurt;
}

function ebUpdateHud(dt){
  ebBuildHud();
  const H = EB.hud;
  if (!H.hpFill) return;

  const inGame = state.mode === 'game';
  const P = EB.player;

  /* شريط صحة اللاعب */
  const frac = ebClamp(P.hp / P.maxHp, 0, 1);
  if (Math.abs(frac - H.hpShown) > 0.01){
    H.hpShown = frac;
    H.hpFill.style.width = (frac * 100).toFixed(1) + '%';
    H.hpFill.style.background = frac > 0.55
      ? 'linear-gradient(90deg,#22c55e,#a3e635)'
      : frac > 0.28
        ? 'linear-gradient(90deg,#f59e0b,#fbbf24)'
        : 'linear-gradient(90deg,#ef4444,#f97316)';
    H.hpTxt.textContent = Math.ceil(P.hp);
  }

  /* شريط الزعيم */
  const boss = EB.boss;
  const focus = ebFocus();
  const showBoss = !!(boss && !boss.dead && inGame && Math.hypot(boss.pos.x - focus.pos.x, boss.pos.z - focus.pos.z) < 60);
  if (showBoss !== H.bossShown){
    H.bossShown = showBoss;
    H.bossWrap.style.display = showBoss ? 'block' : 'none';
    if (showBoss) H.bossName.textContent = boss.ebCfg.name;
  }
  if (showBoss){
    const bf = ebClamp(boss.hp / boss.maxHp, 0, 1);
    if (Math.abs(bf - H.bossFrac) > 0.005){
      H.bossFrac = bf;
      H.bossFill.style.width = (bf * 100).toFixed(1) + '%';
      const ph = boss.ebCfg.phases[boss.eb.phase - 1];
      H.bossPhase.textContent = (ph ? ph.name : '') + ` • ${Math.ceil(boss.hp)}/${boss.maxHp}`;
    }
  }

  /* وميض الإصابة */
  if (EB.hurtFlash > 0){
    EB.hurtFlash = Math.max(0, EB.hurtFlash - dt * 2.2);
    H.hurt.style.opacity = EB.hurtFlash.toFixed(2);
  } else if (H.hurt.style.opacity !== '0'){
    H.hurt.style.opacity = '0';
  }
}

/* ============================================================
   12) إدارة المشهد والجولات
   ============================================================ */

function ebEnsureScene(){
  if (EB.sceneRef === state.scene) return;
  EB.sceneRef = state.scene;
  EB.geo = {};
  EB.mat = {};
  EB.enemies = [];
  EB.shots = [];
  EB.pickups = [];
  EB.waves = [];
  EB.boss = null;
  EB.bossPad = null;
  EB.popTimer = 0;
  EB.hurtFlash = 0;
  EB.player.hp = EB.player.maxHp;
  EB.player.invuln = 0;
  EB.player.lastHit = -99;
  EB.hud.hpShown = -1;
  EB.hud.bossFrac = -1;
  EB.hud.bossShown = null;
  try{ EB.camera = camera; }catch(e){ EB.camera = null; }
}

function ebOnNewRun(){
  EB.player.hp = EB.player.maxHp;
  EB.player.invuln = 0;
  EB.hurtFlash = 0;
  /* إزالة أعوان الجولة السابقة المستدعين (بأثر رجعي) */
  for (let i = EB.enemies.length - 1; i >= 0; i--){
    const en = EB.enemies[i];
    if (en && en.eb && en.eb.summoned) ebRemoveEnemy(en);
  }
}

function ebCheckMode(){
  const m = state.mode;
  if (EB.lastMode !== m){
    if (m === 'game' && EB.lastMode === 'menu') ebOnNewRun();
    EB.lastMode = m;
  }
}

/* ============================================================
   13) حلقة التحديث الرئيسية — استدعها من animate بعد updatePowers
   ============================================================ */

function updateEnemiesBoss(dt){
  if (!state || !state.scene) return;
  dt = Math.min(dt || 0.016, 0.05);

  ebEnsureScene();
  ebInstallHooks();
  ebCheckMode();
  ebUpdateHud(dt);

  if (state.mode === 'paused') return;

  ebEnsurePopulation(dt);

  const focus = ebFocus();

  /* الأعداء (عكسيًا لأن الإزالة قد تحدث داخل التحديث) */
  for (let i = EB.enemies.length - 1; i >= 0; i--){
    const en = EB.enemies[i];
    if (en) ebUpdateEnemy(en, dt, focus);
  }
  ebSeparate();
  ebUpdateShots(dt, focus);
  ebUpdatePickups(dt, focus);
  ebUpdateWaves(dt, focus);

  /* دوران علامة عرين الزعيم */
  if (EB.bossPad){
    EB.bossPad.rotation.z += dt * 0.6;
    const s = 1 + Math.sin((state.elapsed || 0) * 2) * 0.04;
    EB.bossPad.scale.set(s, s, 1);
  }

  /* تجديد صحة اللاعب + الحصانة */
  const P = EB.player;
  if (P.invuln > 0) P.invuln = Math.max(0, P.invuln - dt);
  const since = (state.elapsed || 0) - P.lastHit;
  if (P.hp < P.maxHp && since > P.regenDelay){
    P.hp = Math.min(P.maxHp, P.hp + P.regenRate * dt);
  }
}

/* واجهة اختيارية للاختبار من وحدة التحكم أو سكربتات أخرى */
try{
  window.EnemyBoss = {
    spawn: ebSpawnEnemy,
    types: EB_TYPES,
    state: EB,
    hurtPlayer: ebHurtPlayer,
  };
}catch(e){}

/* نبني الواجهة فورًا إن كانت الصفحة جاهزة */
ebBuildHud();

/* ============================================================
   ملاحظات الأداء والدمج والاختبار
   ------------------------------------------------------------
   الأداء:
   • السقوف: 12 عدوًا / 24 مقذوفًا / 20 مكافأة / 6 موجات. أي تجاوز
     يُعالَج بحذف الأقدم بدل التهنيج.
   • الهندسات والخامات تُنشأ مرة لكل عالم وتُشارك بين كل الأعداء
     (عدا خامة قلب الزعيم لأنها تتلون في المراحل).
   • LOD: كل عدو أبعد من 55م يُحدَّث إطارًا من كل ثلاثة، وأشرطة
     الصحة تظهر فقط عند الضرر أو القرب (< 26م) أو للزعيم دائمًا.
   • فحوصات التصادم 2D بحتة (Math.hypot) — لا Raycaster ولا فيزياء.
   • الجسيمات كلها عبر pfxBurst المحدودة أصلًا، والأثر الخفيف كل
     0.12 ثانية فقط.
   • DOM: شريط اللاعب يُكتب عند تغير 1%، وشريط الزعيم عند 0.5%.

   الدمج:
   • لا imports ولا exports: يعتمد على THREE و state الموجودة.
   • لا يحذف روبوتات العالم الموجودة: يتبنّاها ويرقّيها.
   • كل الدوال ببادئة eb/EB لتجنب التصادم مع بقية الوكلاء.
   • إن غابت pfxBurst أو pfxRing أو POWERS يعمل الملف ببدائل آمنة.

   اختبار سريع:
   1) افتح عالمًا وامشِ؛ سترى الروبوتات الخمسة بألوان/أحجام مختلفة
      وحلقة بنفسجية تدور في عرين الزعيم بعيدًا.
   2) اقترب من المسيّرة الوردية: تحوم وتدور وتطلق كرات صغيرة.
   3) اضرب المدرّع من الأمام: شرارة زرقاء وضرر قليل + تنبيه نصي.
   4) اقترب من الزعيم: يظهر شريط كبير أسفل الشاشة فوق شريط الصحة، وعند 66% ثم 33%
      تتغير مرحلته ولونه ويستدعي أعوانًا.
   5) اقتل ثقيلًا: تسقط عملة/جوهرة/صحة وتنجذب إليك.
   6) ابتعد 55م: الأعداء يتوقفون عن التحديث الثقيل ويعودون لعرينهم.
   ============================================================ */
