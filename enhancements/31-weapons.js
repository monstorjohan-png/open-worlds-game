/* ============================================================
   وكيل 6 من 10 — مولد أسلحة إجرائي كامل (31-weapons.js)
   ------------------------------------------------------------
   ما يضيفه هذا الملف:
   • 6 أنواع أسلحة: سيف، عصا طاقة، مطرقة، قوس، مسدس ليزر، بندقية بلازما.
   • أشكال ثلاثية الأبعاد مفصّلة لكل نوع بمواد PBR
     (MeshStandardMaterial + MeshPhysicalMaterial للجواهر).
   • 4 ندرات: عادي / نادر / أسطوري / خرافي — تلوّن المعدن والوهج
     والجوهرة، وتضيف هالة دوّارة للأسطوري والخرافي.
   • إحصاءات لكل سلاح: ضرر، سرعة، مدى، معدل — مشتقة من النوع × الندرة
     مع تباين مدروس من بذرة عشوائية (نفس البذرة = نفس السلاح).
   • دوال بناء الـmesh + تأثيرات ضرب: قوس ضوء للضربات القريبة،
     شرارات، وميض فوهة للطلقات، شعاع ليزر/بلازما، سهم طاقة متحرك،
     حلقة صدمة للمطرقة، ونوفا طاقة للعصا.
   • ربط بالإدخال: F هجوم (مع إطلاق تلقائي عند الضغط المستمر)،
     Q تبديل السلاح، R صنع سلاح عشوائي جديد، وزر «هجوم» لمسي.
   • لوحة HUD صغيرة تُظهر السلاح المجهّز وندره وإحصاءاته.

   ------------------------------------------------------------
   أماكن اللصق في index.html (كلها داخل <script type="module"> نفسه):

   1) هذا الملف كله:
      بعد دالة updateEffects(dt) وقبل تعليق «Sky / time» (نحو سطر 2801).

   2) داخل animate(): بعد السطرين:
        if(state.currentCar) updateCarDrive(dt);
        else updatePlayerFoot(dt);
      أضف:
        wpnUpdate(dt);
      (مهم: بعد تحديث اللاعب حتى يعلو تحريك ذراع الهجوم على تحريك المشي).

   3) لا تعديلات إضافية مطلوبة:
      الإدخال (F/Q/R) والواجهة (HUD + زر اللمس) وربط السلاح بيد اللاعب
      كلها تسجّل نفسها وتتصل تلقائيًا عند أول تحديث. لا تعدّل buildWorld.

   لا imports: يعتمد على THREE و state المتاحة أصلًا في الملف الرئيسي،
   ويستعمل فقط واجهات اختيارية محمية (showToast / AudioSys / isTouch).
   لا يعدّل أي شيء في index.html بنفسه.
   ============================================================ */

/* ملاحظات أداء سريعة (بالتفصيل في نهاية الملف):
   - سلاح واحد مجهّز في المشهد في أي لحظة؛ المخزون كله 6 أسلحة كحد أقصى.
   - الهنادس الأساسية (مكعب/أسطوانة/كرة/مخروط) تُشارك عبر التحجيم بدل تكرارها.
   - كل المؤثرات مؤقتة ومحدودة بسقف صلب (40) وتُعاد مكوّناتها للذاكرة عند انتهائها.
   - ضوء وميض الفوهة واحد مشترك لكل الأسلحة، واللوحة تتحدّث 3 مرات/ثانية فقط.
*/

/* ============================================================
   0) التعريفات: الأنواع والندرة والإحصاءات
   ============================================================ */

/* الندرة: اللون يلوّن الشكل، والوهج يضبط شدة الانبعاث، والمعامل يقوّي الإحصاءات */
const WPN_RARITIES = {
  common: {
    name: 'عادي', color: 0xaab4c4, accent: 0x9fb4d0, gem: 0x9fb4d0,
    glow: 0.55, statMul: 1.0, weight: 50,
    nouns: ['الحديد', 'الحجر', 'الفولاذ', 'الغبار', 'الرصاص'],
  },
  rare: {
    name: 'نادر', color: 0x3b82f6, accent: 0x60a5fa, gem: 0x38bdf8,
    glow: 1.3, statMul: 1.28, weight: 30,
    nouns: ['البرق', 'القمر', 'الريح', 'الزجاج', 'الأزرق'],
  },
  legendary: {
    name: 'أسطوري', color: 0xf59e0b, accent: 0xffb020, gem: 0xffd166,
    glow: 2.0, statMul: 1.6, weight: 16,
    nouns: ['الشمس', 'التنين', 'الأسد', 'الذهب', 'النجم'],
  },
  mythic: {
    name: 'خرافي', color: 0xf472b6, accent: 0xd946ef, gem: 0xa78bfa,
    glow: 2.8, statMul: 2.0, weight: 4,
    nouns: ['الفراغ', 'الخلود', 'الجبار', 'الأبدية', 'الخرافة'],
  },
};

/* الأنواع: إحصاءات أساس + النوع (قريب/بعيد) + لون المعدن الافتراضي */
const WPN_TYPES = {
  sword:  { name: 'سيف',           kind: 'melee',  metal: 0xc9d2dd, stats: { damage: 26, speed: 1.5, range: 2.6,  rate: 1.6 } },
  staff:  { name: 'عصا طاقة',      kind: 'melee',  metal: 0x8a93a6, stats: { damage: 20, speed: 1.7, range: 3.2,  rate: 1.1 } },
  hammer: { name: 'مطرقة',         kind: 'melee',  metal: 0x8d9299, stats: { damage: 42, speed: 0.8, range: 2.3,  rate: 0.8 } },
  bow:    { name: 'قوس',           kind: 'ranged', metal: 0x7a5a38, stats: { damage: 24, speed: 2.6, range: 22,   rate: 0.9 } },
  pistol: { name: 'مسدس ليزر',     kind: 'ranged', metal: 0x5b6470, stats: { damage: 13, speed: 3.0, range: 15,   rate: 3.2 } },
  rifle:  { name: 'بندقية بلازما', kind: 'ranged', metal: 0x4a5560, stats: { damage: 10, speed: 3.6, range: 19,   rate: 6.2 } },
};

/* سقف كل إحصاء لتطبيع أشرطة الـHUD (يُحسب مرة واحدة) */
const WPN_STAT_MAX = { damage: 100, speed: 8, range: 50, rate: 15 };

/* زاوية تعليق السلاح في اليد حسب النوع:
   الأنواع التي «تشير للأمام» تُدار 90° حول X حتى يصبح محورها +Y أمامًا،
   والقوس يبقى عموديًا في اليد كالقوس الحقيقي. */
const WPN_MOUNT = {
  sword:  { rx: Math.PI / 2 },
  staff:  { rx: Math.PI / 2 },
  hammer: { rx: Math.PI / 2 },
  bow:    { rx: 0 },
  pistol: { rx: Math.PI / 2 },
  rifle:  { rx: Math.PI / 2 },
};

/* ============================================================
   1) عشوائية مبذورة + أدوات صغيرة
   ============================================================ */

/* مولّد عشوائي مبذور: يستعمل مولّد اللعبة إن وُجد، وإلا نسخة محلية مطابقة */
function wpnSeedRng(seed) {
  if (typeof mulberry32 === 'function' && typeof hashSeed === 'function') {
    return mulberry32(hashSeed(String(seed)));
  }
  let a = 2166136261 >>> 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 16777619); }
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function wpnPick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
function wpnClamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function wpnHex(n) { return '#' + (n >>> 0).toString(16).padStart(6, '0'); }

/* ============================================================
   2) المواد والهندسة المشتركة
   ============================================================ */

/* ذاكرة هندسة موحّدة: مكعب/أسطوانة/مخروط/كرة بحجم 1 ثم تحجيم لكل قطعة.
   تُصفَّر عند تبديل العالم لأن مشهد اللعبة يدمر كل الهندسات القديمة. */
const WPN_GEO = {};
function wpnResetSharedGeo() { for (const k in WPN_GEO) delete WPN_GEO[k]; }
function wpnUnit(kind) {
  let g = WPN_GEO[kind];
  if (g) return g;
  if (kind === 'box') g = new THREE.BoxGeometry(1, 1, 1);
  else if (kind === 'cyl') g = new THREE.CylinderGeometry(1, 1, 1, 10);
  else if (kind === 'cone') g = new THREE.ConeGeometry(1, 1, 10);
  else g = new THREE.SphereGeometry(1, 10, 8);
  g.userData.wpnShared = true; // لا تُدمَّر مع السلاح — تُعاد استعمالها
  WPN_GEO[kind] = g;
  return g;
}

/* حزمة مواد السلاح: 6 مواد PBR فقط لكل سلاح (جيدة للأداء) */
function wpnMaterials(typeKey, rarityKey) {
  const T = WPN_TYPES[typeKey], R = WPN_RARITIES[rarityKey];
  const metalCol = new THREE.Color(T.metal).lerp(new THREE.Color(R.color), 0.3);
  const metal = new THREE.MeshStandardMaterial({ color: metalCol, metalness: 0.85, roughness: 0.26 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1f28, metalness: 0.62, roughness: 0.52 });
  const grip = new THREE.MeshStandardMaterial({ color: typeKey === 'bow' ? 0x4a3520 : 0x35281d, metalness: 0.05, roughness: 0.92 });
  const accent = new THREE.MeshStandardMaterial({ color: R.accent, emissive: R.accent, emissiveIntensity: R.glow, metalness: 0.45, roughness: 0.3 });
  const gem = new THREE.MeshPhysicalMaterial({
    color: R.gem, emissive: R.accent, emissiveIntensity: R.glow * 0.7,
    metalness: 0.1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.08,
  });
  const glow = new THREE.MeshBasicMaterial({
    color: R.accent, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  return { metal, dark, grip, accent, gem, glow, R, T };
}

/* ------- مساعدات بناء القطع: كلها يجب أن تستقبل parent ------- */
function wpnBox(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(wpnUnit('box'), mat);
  m.scale.set(w, h, d); m.position.set(x, y, z);
  parent.add(m); return m;
}
function wpnCyl(r, h, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(wpnUnit('cyl'), mat);
  m.scale.set(r, h, r); m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m); return m;
}
function wpnCone(r, h, mat, x, y, z, parent) {
  const m = new THREE.Mesh(wpnUnit('cone'), mat);
  m.scale.set(r, h, r); m.position.set(x, y, z);
  parent.add(m); return m;
}
function wpnBall(r, mat, x, y, z, parent) {
  const m = new THREE.Mesh(wpnUnit('sph'), mat);
  m.scale.setScalar(r); m.position.set(x, y, z);
  parent.add(m); return m;
}
function wpnTorus(radius, tube, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 18), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  parent.add(m); return m;
}

/* ============================================================
   3) بناة الأشكال ثلاثية الأبعاد لكل نوع
   كل باني يعيد { group, spin, muzzle, pulse }:
   spin: قطع تدور/تنبض في التحديث، muzzle: نقطة انطلاق المؤثرات.
   محور السلاح المحلي +Y هو اتجاه «الأمام» دائمًا.
   ============================================================ */

/* ---------- السيف: نصل مبثوق بحواف مشطوفة، حاجز، مقبض ملفوف ---------- */
function wpnBuildSword(M, rarity) {
  const g = new THREE.Group(), spin = [];

  // النصل: مضلع متماثل يُبثق بسماكة رفيعة
  const shape = new THREE.Shape();
  shape.moveTo(-0.065, 0);
  shape.quadraticCurveTo(-0.085, 0.5, -0.045, 0.82);
  shape.lineTo(-0.018, 0.94);
  shape.lineTo(0, 1.04);
  shape.lineTo(0.018, 0.94);
  shape.lineTo(0.045, 0.82);
  shape.quadraticCurveTo(0.085, 0.5, 0.065, 0);
  shape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01,
    bevelSegments: 2, steps: 1, curveSegments: 8,
  });
  bladeGeo.translate(0, 0.18, -0.025);
  const blade = new THREE.Mesh(bladeGeo, M.metal);
  blade.castShadow = true; g.add(blade);

  // شريطا الحد المتوهجان على حافتي النصل
  [-1, 1].forEach(s => {
    const edge = wpnBox(0.012, 0.72, 0.014, M.accent, s * 0.055, 0.56, 0, g);
    edge.rotation.z = s * -0.045;
  });

  // تجويف داكن في منتصف النصل
  wpnBox(0.038, 0.56, 0.016, M.dark, 0, 0.52, 0.03, g);

  // الحاجز بنهايتين مخروطيتين وجوهرة مركزية
  wpnBox(0.34, 0.06, 0.1, M.metal, 0, 0.16, 0, g);
  [-1, 1].forEach(s => {
    const tip = wpnCone(0.05, 0.16, M.metal, s * 0.24, 0.16, 0, g);
    tip.rotation.z = s * -Math.PI / 2;
  });
  const guardGem = wpnBall(0.05, M.gem, 0, 0.18, 0.06, g);
  guardGem.scale.multiply(new THREE.Vector3(1, 1.3, 0.7)); // تبقى نسبة الحجم الأصلية

  // المقبض الملفوف وخواتمه
  wpnCyl(0.042, 0.26, M.grip, 0, -0.01, 0, g);
  for (let i = 0; i < 5; i++) wpnTorus(0.05, 0.011, M.dark, 0, 0.08 - i * 0.045, 0, g, Math.PI / 2);

  // كرة النهاية + جوهرة
  wpnBall(0.055, M.metal, 0, -0.16, 0, g);
  wpnBall(0.035, M.gem, 0, -0.19, 0, g);

  // حلقة رونية دوّارة للندرة العالية
  if (rarity === 'legendary' || rarity === 'mythic') {
    const rune = wpnTorus(0.16, 0.012, M.accent, 0, 0.18, 0, g, Math.PI / 2);
    spin.push({ obj: rune, axis: 'z', speed: 1.6 });
  }

  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 1.14, 0); g.add(muzzle);
  return { group: g, spin, muzzle };
}

/* ---------- عصا الطاقة: عمود بخواتم، أذرع تحتضن كرة طاقة وأغلفة دوّارة ---------- */
function wpnBuildStaff(M, rarity) {
  const g = new THREE.Group(), spin = [];

  // العمود الطويل وخواتمه المعدنية
  wpnCyl(0.032, 1.5, M.metal, 0, 0.42, 0, g);
  for (let i = 0; i < 4; i++) wpnTorus(0.042, 0.012, M.dark, 0, -0.18 + i * 0.42, 0, g, Math.PI / 2);

  // لفافة المقبض ومسند اليد
  wpnCyl(0.045, 0.24, M.grip, 0, -0.08, 0, g);
  wpnTorus(0.048, 0.012, M.accent, 0, 0.05, 0, g, Math.PI / 2);

  // سنبلة سفلية
  const bottom = wpnCone(0.045, 0.16, M.accent, 0, -0.34, 0, g);
  bottom.rotation.x = Math.PI;

  // ثلاثة أذرع منحنية تحتضن الكرة
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 14, Math.PI * 0.72), M.metal);
    arm.position.set(Math.cos(a) * 0.1, 1.2, Math.sin(a) * 0.1);
    arm.rotation.set(Math.PI / 2, 0, a + Math.PI / 2);
    g.add(arm);
  }

  // كرة الطاقة الداخلية + غلاف متوهج شفاف
  wpnBall(0.1, M.gem, 0, 1.24, 0, g);
  wpnBall(0.16, M.glow, 0, 1.24, 0, g);

  // حلقتان متوهجتان تدوران حول الكرة
  const ring1 = wpnTorus(0.19, 0.01, M.accent, 0, 1.24, 0, g, Math.PI / 2);
  const ring2 = wpnTorus(0.23, 0.008, M.accent, 0, 1.24, 0, g, 0.6);
  spin.push({ obj: ring1, axis: 'z', speed: 1.4 }, { obj: ring2, axis: 'z', speed: -1.1 });

  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 1.42, 0); g.add(muzzle);
  return { group: g, spin, muzzle, pulse: [M.accent] };
}

/* ---------- المطرقة: مقبض طويل ورأس ثقيل بصفائح جانبية ورونات ---------- */
function wpnBuildHammer(M, rarity) {
  const g = new THREE.Group(), spin = [];

  // المقبض وخواتمه
  wpnCyl(0.038, 1.0, M.grip, 0, 0.28, 0, g);
  for (let i = 0; i < 6; i++) wpnTorus(0.047, 0.01, M.dark, 0, -0.12 + i * 0.14, 0, g, Math.PI / 2);

  // الرأس الثقيل
  const headY = 0.86;
  const head = wpnBox(0.24, 0.26, 0.24, M.metal, 0, headY, 0, g);
  head.castShadow = true;

  // صفيحتا الوجه الجانبيتان + أطواق متوهجة
  [-1, 1].forEach(s => {
    wpnCyl(0.13, 0.06, M.dark, s * 0.16, headY, 0, g, 0, 0, Math.PI / 2);
    wpnTorus(0.12, 0.016, M.accent, s * 0.19, headY, 0, g, 0, Math.PI / 2);
  });

  // حزاﻣﺎت حول الرأس
  wpnTorus(0.15, 0.014, M.dark, 0, headY - 0.1, 0, g, Math.PI / 2);
  wpnTorus(0.15, 0.014, M.dark, 0, headY + 0.1, 0, g, Math.PI / 2);

  // شريطا رونات متوهجان على الوجهين الأمامي والخلفي
  [0.13, -0.13].forEach(z => wpnBox(0.1, 0.16, 0.012, M.accent, 0, headY, z, g));

  // سنبلة أعلى الرأس وحلقة أسفل المقبض
  wpnCone(0.05, 0.14, M.metal, 0, headY + 0.2, 0, g);
  const pommel = wpnTorus(0.06, 0.014, M.accent, 0, -0.24, 0, g, Math.PI / 2);
  if (rarity === 'legendary' || rarity === 'mythic') spin.push({ obj: pommel, axis: 'z', speed: 1.2 });

  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 1.1, 0); g.add(muzzle);
  return { group: g, spin, muzzle, pulse: [M.accent] };
}

/* ---------- القوس: ذراعان منحنيان TubeGeometry + وتر متوهج ---------- */
function wpnBuildBow(M, rarity) {
  const g = new THREE.Group(), spin = [];

  // ذراع منحنية من منحنى كاتمول-روم (تعود بنقطة الطرف)
  function limb(dir) {
    const pts = [
      new THREE.Vector3(0, dir * 0.12, 0),
      new THREE.Vector3(0, dir * 0.42, 0.14),
      new THREE.Vector3(0, dir * 0.68, 0.10),
      new THREE.Vector3(0, dir * 0.82, -0.03),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 12, 0.028, 6, false);
    const m = new THREE.Mesh(geo, M.metal);
    m.castShadow = true; g.add(m);
    return pts[3];
  }
  const tipU = limb(1), tipL = limb(-1);

  // المقبض القصير مع لفافة
  wpnCyl(0.035, 0.3, M.grip, 0, 0, 0, g);
  for (let i = 0; i < 4; i++) wpnTorus(0.044, 0.009, M.dark, 0, -0.11 + i * 0.075, 0, g, Math.PI / 2);

  // نهايات الذراعين المعدنية المتوهجة
  [tipU, tipL].forEach(t => wpnBall(0.04, M.accent, t.x, t.y, t.z, g));

  // الوتر: خيط رفيع مستقيم بين الطرفين
  const strLen = Math.abs(tipU.y - tipL.y);
  wpnCyl(0.006, strLen, M.accent, 0, (tipU.y + tipL.y) / 2, tipU.z, g);

  // مسند السهم
  const rest = wpnBox(0.03, 0.05, 0.08, M.dark, 0, 0.07, 0.1, g);
  rest.rotation.x = -0.2;

  // جوهرة المقبض للندرة العالية
  if (rarity === 'legendary' || rarity === 'mythic') {
    const gem = wpnBall(0.035, M.gem, 0, 0.02, 0.05, g);
    spin.push({ obj: gem, axis: 'y', speed: 2.2 });
  }

  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.05, 0.2); g.add(muzzle);
  return { group: g, spin, muzzle, pulse: [M.accent] };
}

/* ---------- مسدس الليزر: مقبض مائل، جسم، ماسورة وعدسة باعثة ---------- */
function wpnBuildPistol(M, rarity) {
  const g = new THREE.Group(), spin = [];

  // المقبض المائل
  const grip = wpnBox(0.075, 0.2, 0.09, M.grip, 0, -0.1, -0.02, g);
  grip.rotation.x = 0.32;

  // الجسم والمسطرة العلوية
  const body = wpnBox(0.1, 0.16, 0.12, M.metal, 0, 0.08, 0, g);
  body.castShadow = true;
  wpnBox(0.09, 0.12, 0.1, M.dark, 0, 0.19, -0.01, g);

  // الماسورة والمصباح والعدسة
  wpnCyl(0.03, 0.18, M.metal, 0, 0.33, 0, g);
  wpnCone(0.045, 0.08, M.accent, 0, 0.44, 0, g);
  wpnBall(0.028, M.gem, 0, 0.475, 0, g);

  // خلية الطاقة الجانبية
  wpnCyl(0.028, 0.14, M.accent, 0, 0.1, 0.09, g, 0, 0, Math.PI / 2);

  // واقي الزناد والمشاهد
  wpnTorus(0.05, 0.012, M.dark, 0, 0.0, 0.015, g, Math.PI / 2);
  wpnBox(0.02, 0.03, 0.03, M.accent, 0, 0.27, 0.05, g);

  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.5, 0); g.add(muzzle);
  return { group: g, spin, muzzle, pulse: [M.accent] };
}

/* ---------- بندقية البلازما: أخمص، جسم، ماسورة بملفات متوهجة ومنظار ---------- */
function wpnBuildRifle(M, rarity) {
  const g = new THREE.Group(), spin = [];

  // الأخمص الخلفي
  const stock = wpnBox(0.08, 0.18, 0.1, M.dark, 0, -0.14, -0.02, g);
  stock.rotation.x = -0.15;
  wpnBox(0.1, 0.14, 0.05, M.grip, 0, -0.22, -0.06, g);

  // الجسم الرئيسي ولوحاته الجانبية
  const body = wpnBox(0.13, 0.34, 0.12, M.metal, 0, 0.12, 0, g);
  body.castShadow = true;
  [-1, 1].forEach(s => wpnBox(0.02, 0.24, 0.09, M.dark, s * 0.07, 0.12, 0, g));

  // الماسورة وغلافها
  wpnCyl(0.045, 0.34, M.dark, 0, 0.45, 0, g);
  wpnCyl(0.028, 0.4, M.metal, 0, 0.47, 0, g);

  // ملفات البلازما المتوهجة
  [0.34, 0.43, 0.52].forEach((y, i) => {
    const coil = wpnTorus(0.06, 0.012, M.accent, 0, y, 0, g, Math.PI / 2);
    spin.push({ obj: coil, axis: 'z', speed: 1.2 + i * 0.4 });
  });

  // فتحات التهوية على الجانبين
  [-1, 1].forEach(s => {
    for (let i = 0; i < 3; i++) wpnBox(0.02, 0.05, 0.02, M.dark, s * 0.055, 0.38 + i * 0.09, 0.055, g);
  });

  // المنظار وعدسته
  wpnCyl(0.035, 0.2, M.dark, 0, 0.28, -0.1, g);
  wpnBall(0.03, M.gem, 0, 0.38, -0.1, g);

  // المخزن مع نافذة طاقة
  const mag = wpnBox(0.07, 0.16, 0.08, M.dark, 0, -0.02, 0.02, g);
  mag.rotation.x = 0.35;
  const magWin = wpnBox(0.05, 0.1, 0.02, M.accent, 0, -0.02, 0.065, g);
  magWin.rotation.x = 0.35;

  // الزناد وكابح الفوهة
  wpnTorus(0.04, 0.01, M.dark, 0, 0.02, 0.06, g, Math.PI / 2);
  wpnCyl(0.05, 0.1, M.metal, 0, 0.66, 0, g);
  [-1, 1].forEach(s => wpnBox(0.02, 0.08, 0.02, M.accent, s * 0.05, 0.68, 0, g));

  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.72, 0); g.add(muzzle);
  return { group: g, spin, muzzle, pulse: [M.accent] };
}

/* جدول البناة: أضف نوعًا جديدًا بسطر واحد */
const WPN_BUILDERS = {
  sword: wpnBuildSword,
  staff: wpnBuildStaff,
  hammer: wpnBuildHammer,
  bow: wpnBuildBow,
  pistol: wpnBuildPistol,
  rifle: wpnBuildRifle,
};

/* ============================================================
   4) التوليد: الندرة، الإحصاءات، الاسم، ثم بناء الـmesh
   ============================================================ */

function wpnRollRarity(rng) {
  const keys = Object.keys(WPN_RARITIES);
  let total = 0;
  for (const k of keys) total += WPN_RARITIES[k].weight;
  let r = rng() * total;
  for (const k of keys) { r -= WPN_RARITIES[k].weight; if (r <= 0) return k; }
  return 'common';
}

/* توليد سلاح كاملًا من بذرة: نفس البذرة = نفس النوع والندرة والإحصاءات والاسم */
function wpnGenerate(opts) {
  opts = opts || {};
  const seed = opts.seed != null ? String(opts.seed) : ('wpn-' + Math.random().toString(36).slice(2));
  const rng = wpnSeedRng(seed);
  const typeKey = (opts.type && WPN_TYPES[opts.type]) ? opts.type : wpnPick(rng, Object.keys(WPN_TYPES));
  const rarity = (opts.rarity && WPN_RARITIES[opts.rarity]) ? opts.rarity : wpnRollRarity(rng);
  const T = WPN_TYPES[typeKey], R = WPN_RARITIES[rarity];

  // الإحصاءات: أساس النوع × معامل الندرة × تباين ±12%
  const stats = {};
  for (const k of ['damage', 'speed', 'range', 'rate']) {
    const v = T.stats[k] * R.statMul * (0.88 + rng() * 0.24);
    stats[k] = k === 'rate' ? Math.round(v * 10) / 10 : Math.round(v);
  }

  const w = {
    seed, type: typeKey, typeName: T.name, kind: T.kind,
    rarity, rarityName: R.name,
    name: T.name + ' ' + wpnPick(rng, R.nouns),
    stats,
    dps: Math.round(stats.damage * stats.rate),
    color: R.color, accent: R.accent,
    mesh: null, muzzle: null, spin: [], pulse: [], materials: null, anim: null,
  };
  return w;
}

/* بناء الـmesh المجسّم لسلاح (مع هالة الندرة) */
function wpnBuildMesh(w) {
  const M = wpnMaterials(w.type, w.rarity);
  const builder = WPN_BUILDERS[w.type] || wpnBuildSword;
  const out = builder(M, w.rarity);

  // هالة دوّارة للندرة العالية
  if (w.rarity === 'legendary' || w.rarity === 'mythic') {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 20), M.glow.clone());
    ring.material.opacity = w.rarity === 'mythic' ? 0.65 : 0.45;
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.05;
    out.group.add(ring);
    out.spin.push({ obj: ring, axis: 'z', speed: w.rarity === 'mythic' ? 2.4 : 1.4 });
    if (w.rarity === 'mythic') {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), M.gem);
      out.group.add(shard);
      out.spin.push({ obj: shard, axis: 'y', speed: 2.0, orbit: true, ang: 0 });
    }
  }

  out.group.userData.weapon = w;
  w.materials = M;
  w.muzzle = out.muzzle || null;
  w.spin = out.spin || [];
  w.pulse = out.pulse || [];
  return out.group;
}

/* تحرير ذاكرة سلاح مبني (المشهد الرئيسي يحرّر ما هو فيه، هنا الغير مجهّز) */
function wpnDisposeMesh(w) {
  if (!w || !w.mesh) return;
  if (w.mesh.parent) w.mesh.parent.remove(w.mesh);
  w.mesh.traverse(o => {
    if (o.geometry && !(o.geometry.userData && o.geometry.userData.wpnShared)) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => { if (m.map && !(m.map.userData && m.map.userData.wpnShared)) m.map.dispose(); m.dispose(); });
    }
  });
  w.mesh = null; w.muzzle = null; w.spin = []; w.pulse = []; w.materials = null;
}

/* ============================================================
   5) مؤثرات الضرب: قوس ضوء، شرارات، وميض فوهة، شعاع، سهم، نوفا
   كلها كائنات قصيرة العمر في WPN.fx وتُحرَّر عند انتهائها.
   ============================================================ */

const WPN_FX = { sparkTex: null, flashTex: null, light: null };

/* ملمس نقطة متوهجة (يُشارك بين كل الشرارات) */
function wpnSparkTexture() {
  if (WPN_FX.sparkTex) return WPN_FX.sparkTex;
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,.7)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.userData.wpnShared = true;
  WPN_FX.sparkTex = t;
  return t;
}

/* ملمس وميض الفوهة: نجمة/خط مضيء دائري */
function wpnFlashTexture() {
  if (WPN_FX.flashTex) return WPN_FX.flashTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,.85)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.fillRect(30, 2, 4, 60); g.fillRect(2, 30, 60, 4);
  const t = new THREE.CanvasTexture(c);
  t.userData.wpnShared = true;
  WPN_FX.flashTex = t;
  return t;
}

function wpnAddFx(obj, life, step) {
  if (!state.scene || !obj) return null;
  state.scene.add(obj);
  const e = { obj, life: Math.max(0.03, life), t: 0, step };
  WPN.fx.push(e);
  // سقف صلب: لا يتجاوز 40 مؤثرًا نشطًا حتى على الأجهزة الضعيفة
  while (WPN.fx.length > 40) {
    const old = WPN.fx.shift();
    if (old.obj.parent) old.obj.parent.remove(old.obj);
    wpnDisposeObj(old.obj);
  }
  return e;
}

function wpnDisposeObj(obj) {
  if (!obj) return;
  obj.traverse(o => {
    // هندسة السبرايت مشتركة داخليًا في Three.js — لا تُحرَّر أبدًا
    if (o.geometry && !o.isSprite && !(o.geometry.userData && o.geometry.userData.wpnShared)) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => { if (m.map && !(m.map.userData && m.map.userData.wpnShared)) m.map.dispose(); m.dispose(); });
    }
  });
}

/* شرارات: نقاط متوهجة تقذف للخارج ثم تسقط بالجاذبية */
function wpnSparks(pos, color, count, speed) {
  const n = Math.min(count || 12, 26);
  const arr = new Float32Array(n * 3);
  const vels = [];
  for (let i = 0; i < n; i++) {
    arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
    const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * (speed || 4);
    vels.push({ x: Math.cos(a) * sp, y: 1 + Math.random() * (speed || 4) * 0.8, z: Math.sin(a) * sp });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({
    color, size: 0.16, map: wpnSparkTexture(), transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const e = wpnAddFx(pts, 0.45, (fx, k, dt) => {
    const p = fx.obj.geometry.attributes.position;
    for (let i = 0; i < vels.length; i++) {
      const v = vels[i];
      v.y -= 14 * dt;
      p.setXYZ(i, p.getX(i) + v.x * dt, p.getY(i) + v.y * dt, p.getZ(i) + v.z * dt);
    }
    p.needsUpdate = true;
    fx.obj.material.opacity = 1 - k;
  });
  return e;
}

/* قوس ضوء: هلال رفيع يتسع ويتلاشى أمام اللاعب (ضربة السيف/العصا) */
function wpnSlashArc(pos, yaw, color, big) {
  const geo = new THREE.RingGeometry(0.45, big ? 1.35 : 1.1, 24, 1, -0.9, 1.8);
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(pos);
  m.rotation.y = yaw;
  m.rotation.z = -0.5;
  return wpnAddFx(m, 0.2, (fx, k) => {
    fx.obj.material.opacity = 0.95 * (1 - k);
    fx.obj.rotation.z = -0.5 + k * 1.1;
    fx.obj.scale.setScalar(1 + k * 0.35);
  });
}

/* حلقة صدمة أرضية تتسع (المطرقة) */
function wpnShockRing(pos, color) {
  const geo = new THREE.RingGeometry(0.2, 0.42, 22);
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(pos);
  m.rotation.x = -Math.PI / 2;
  return wpnAddFx(m, 0.35, (fx, k) => {
    fx.obj.scale.setScalar(1 + k * 3.4);
    fx.obj.material.opacity = 0.85 * (1 - k);
  });
}

/* حلقة ارتطام صغيرة تواجه الكاميرا */
function wpnImpactRing(pos, color) {
  const geo = new THREE.RingGeometry(0.08, 0.2, 16);
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(pos);
  try { m.lookAt(camera.position); } catch (e) { /* الكاميرا غير متاحة: يبقى مستويًا */ }
  return wpnAddFx(m, 0.28, (fx, k) => {
    fx.obj.scale.setScalar(1 + k * 4);
    fx.obj.material.opacity = 0.9 * (1 - k);
  });
}

/* نوفا طاقة كروية سلكية (العصا) */
function wpnEnergyNova(pos, color) {
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.5, wireframe: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), mat);
  m.position.copy(pos);
  return wpnAddFx(m, 0.3, (fx, k) => {
    fx.obj.scale.setScalar(1 + k * 2.6);
    fx.obj.material.opacity = 0.5 * (1 - k);
  });
}

/* شعاع بين نقطتين (ليزر/بلازما): أسطوانة موجهة تنكمش وتتلاشى */
function wpnBeam(a, b, color, radius) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.01) return null;
  const geo = new THREE.CylinderGeometry(radius * 0.4, radius, len, 6, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return wpnAddFx(m, 0.12, (fx, k) => {
    fx.obj.material.opacity = 0.95 * (1 - k);
    fx.obj.scale.x = fx.obj.scale.z = 1 - k * 0.6;
  });
}

/* مقذوف طاقة متحرك: سهم القوس أو كرة بلازما */
function wpnProjectile(from, to, color, kind) {
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const geo = kind === 'arrow'
    ? new THREE.ConeGeometry(0.045, 0.34, 6)
    : new THREE.SphereGeometry(0.06, 8, 6);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(from);
  const dir = new THREE.Vector3().subVectors(to, from);
  const dist = dir.length() || 1;
  dir.normalize();
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  // عمر المقذوف = المسافة / السرعة حتى يصل للهدف بدقة عبر المدى الطويل
  return wpnAddFx(m, Math.min(1.2, dist / 55 + 0.04), (fx, k, dt) => {
    fx.obj.position.addScaledVector(dir, 55 * dt);
    fx.obj.material.opacity = 1 - k * 0.7;
  });
}

/* وميض فوهة: سبرايت وامض + مخروط لهب + ضوء مشترك واحد */
function wpnMuzzleFlash(pos, dir, color, big) {
  const mat = new THREE.SpriteMaterial({
    map: wpnFlashTexture(), color, transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.position.copy(pos);
  sp.scale.setScalar(big ? 0.75 : 0.5);
  wpnAddFx(sp, 0.08, (fx, k) => {
    fx.obj.material.opacity = 1 - k;
    fx.obj.scale.setScalar((big ? 0.75 : 0.5) * (1 + k * 1.8));
  });

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(big ? 0.09 : 0.06, big ? 0.4 : 0.28, 6),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  cone.position.copy(pos);
  const flat = new THREE.Vector3(dir.x, 0, dir.z);
  if (flat.lengthSq() > 1e-4) cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), flat.normalize());
  wpnAddFx(cone, 0.07, (fx, k) => {
    fx.obj.material.opacity = 0.85 * (1 - k);
    fx.obj.scale.setScalar(1 + k * 0.6);
  });

  wpnFlashLight(pos, color, big ? 26 : 14);
}

/* ضوء وميض مشترك: واحد فقط في المشهد لتوفير الأداء */
function wpnFlashLight(pos, color, power) {
  if (!state.scene) return;
  if (!WPN_FX.light) WPN_FX.light = new THREE.PointLight(0xffffff, 0, 14, 2);
  if (!WPN_FX.light.parent) state.scene.add(WPN_FX.light);
  WPN_FX.light.position.copy(pos);
  WPN_FX.light.color.setHex(color);
  WPN_FX.light.intensity = Math.max(WPN_FX.light.intensity, power);
}

/* موزّع تأثيرات الضرب حسب نوع السلاح */
function wpnHitEffect(w, info) {
  const color = w.accent;
  if (w.type === 'sword') {
    wpnSlashArc(new THREE.Vector3(info.origin.x, info.origin.y + 0.1, info.origin.z), state.player.yaw, color, 1);
    wpnSparks(info.hitPos, color, 16, 6);
  } else if (w.type === 'staff') {
    wpnEnergyNova(info.origin, color);
    wpnSparks(info.hitPos, color, 14, 5);
  } else if (w.type === 'hammer') {
    wpnShockRing(new THREE.Vector3(state.player.pos.x, state.player.pos.y + 0.1, state.player.pos.z), color);
    wpnSparks(info.hitPos, color, 22, 7);
  } else if (w.type === 'bow') {
    wpnProjectile(info.muzzlePos, info.hitPos, color, 'arrow');
    wpnSparks(info.hitPos, color, 10, 4);
  } else {
    wpnMuzzleFlash(info.muzzlePos, info.fwd, color, w.type === 'rifle');
    wpnBeam(info.muzzlePos, info.hitPos, color, w.type === 'rifle' ? 0.05 : 0.032);
    wpnSparks(info.hitPos, color, w.type === 'rifle' ? 8 : 10, 4);
  }
}

/* ============================================================
   6) حالة النظام + الإدخال + الواجهة
   ============================================================ */

const WPN = {
  inventory: [],        // أسلحة مصنوعة (بحد أقصى 6)
  equipped: null,       // السلاح المجهّز حاليًا
  mounted: null,        // السلاح المربوط فعلًا بيد اللاعب
  playerGroup: null,    // مجموعة اللاعب المرتبط بها (لكشف تبديل العالم)
  cooldown: 0,          // تبريد الإطلاق بالثواني
  hold: false,          // زر الهجوم اللمسي مضغوط
  hudTimer: 0,
  fx: [],               // مؤثرات مؤقتة نشطة
};
state.weapons = WPN;

/* ------------------- الواجهة: CSS + لوحة السلاح ------------------- */
function wpnEnsureStyle() {
  if (document.getElementById('wpnStyle')) return;
  const st = document.createElement('style');
  st.id = 'wpnStyle';
  st.textContent = `
#weaponHud{position:absolute;left:16px;top:76px;z-index:12;width:212px;direction:rtl;
  background:rgba(8,13,25,.82);border:1px solid rgba(255,255,255,.14);border-radius:14px;
  padding:10px 12px;backdrop-filter:blur(10px);pointer-events:none;font-family:inherit;
  transition:opacity .25s;box-shadow:0 12px 30px rgba(0,0,0,.35)}
#weaponHud .whead{display:flex;align-items:center;gap:8px;margin-bottom:2px}
#weaponHud .wname{font-weight:900;font-size:.92rem;line-height:1.2;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#weaponHud .chip{flex:none;font-size:.6rem;font-weight:900;border-radius:999px;padding:2px 8px;color:#0b0f18}
#weaponHud .wrow{display:flex;align-items:center;gap:6px;margin-top:5px;font-size:.62rem;font-weight:800;color:#c7d3ea}
#weaponHud .wrow b{width:30px;flex:none;font-weight:900}
#weaponHud .wrow small{width:26px;flex:none;text-align:left;color:#93a3c4;font-weight:800}
#weaponHud .wbar{flex:1;height:5px;background:rgba(255,255,255,.12);border-radius:99px;overflow:hidden}
#weaponHud .wbar i{display:block;height:100%;border-radius:99px;transition:width .3s}
#weaponHud .whint{font-size:.58rem;color:#8494b4;margin-top:7px;font-weight:700;line-height:1.6}
body.touch #weaponHud{top:auto;bottom:210px;left:10px;width:174px}
body.touch #weaponHud .whint{display:none}
`;
  document.head.appendChild(st);
}

function wpnEnsureHUD() {
  wpnEnsureStyle();
  if (document.getElementById('weaponHud')) return;
  const ui = document.getElementById('gameUI');
  if (!ui) return;
  const d = document.createElement('div');
  d.id = 'weaponHud';
  d.innerHTML =
    '<div class="whead"><b class="wname">—</b><span class="chip">عادي</span></div>' +
    '<div class="wrow" data-stat="damage"><b>ضرر</b><span class="wbar"><i></i></span><small>0</small></div>' +
    '<div class="wrow" data-stat="speed"><b>سرعة</b><span class="wbar"><i></i></span><small>0</small></div>' +
    '<div class="wrow" data-stat="range"><b>مدى</b><span class="wbar"><i></i></span><small>0</small></div>' +
    '<div class="wrow" data-stat="rate"><b>معدل</b><span class="wbar"><i></i></span><small>0</small></div>' +
    '<div class="whint">F هجوم • Q تبديل • R سلاح عشوائي</div>';
  ui.appendChild(d);
}

function wpnUpdateHUD() {
  const w = WPN.equipped;
  const el = document.getElementById('weaponHud');
  if (!w || !el) return;
  const R = WPN_RARITIES[w.rarity];
  el.querySelector('.wname').textContent = w.name;
  const chip = el.querySelector('.chip');
  chip.textContent = w.rarityName;
  chip.style.background = wpnHex(R.color);
  for (const k of ['damage', 'speed', 'range', 'rate']) {
    const row = el.querySelector('[data-stat="' + k + '"]');
    if (!row) continue;
    const norm = Math.min(1, Math.pow(w.stats[k] / WPN_STAT_MAX[k], 0.6));
    const fill = row.querySelector('i');
    fill.style.width = Math.round(norm * 100) + '%';
    fill.style.background = 'linear-gradient(90deg,' + wpnHex(R.accent) + ',' + wpnHex(R.color) + ')';
    row.querySelector('small').textContent = w.stats[k];
  }
  el.style.opacity = state.currentCar ? '0.35' : '1';
}

/* زر الهجوم اللمسي: يُضاف ديناميكيًا بجانب أزرار اللعب */
function wpnEnsureTouchButton() {
  const touch = (typeof isTouch !== 'undefined' && isTouch) ||
    (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches);
  if (!touch || document.getElementById('tAttack')) return;
  const wrap = document.querySelector('.touchBtns');
  if (!wrap) return;
  const b = document.createElement('button');
  b.className = 'tBtn'; b.id = 'tAttack'; b.textContent = 'هجوم';
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { AudioSys.ensure(); } catch (err) { /* الصوت اختياري */ }
    WPN.hold = true; wpnAttack();
  });
  const rel = () => { WPN.hold = false; };
  b.addEventListener('pointerup', rel);
  b.addEventListener('pointercancel', rel);
  b.addEventListener('pointerleave', rel);
  wrap.appendChild(b);
}

/* ------------------- تجهيز/تبديل/صنع ------------------- */

function wpnEquip(target) {
  if (!WPN.inventory.length) return;
  const w = typeof target === 'number' ? WPN.inventory[target] : target;
  if (!w || WPN.inventory.indexOf(w) < 0) return;
  WPN.equipped = w;
  WPN.cooldown = 0.2;
  wpnUpdateHUD();
}

function wpnCycle(dir) {
  if (state.mode !== 'game' || !WPN.inventory.length || !WPN.equipped) return;
  const i = WPN.inventory.indexOf(WPN.equipped);
  const n = WPN.inventory.length;
  WPN.equipped = WPN.inventory[(i + (dir || 1) + n) % n];
  WPN.cooldown = 0.25;
  wpnUpdateHUD();
  if (typeof showToast === 'function') showToast(WPN.equipped.name + ' — ' + WPN.equipped.rarityName);
  try { AudioSys.click(); } catch (e) { /* الصوت اختياري */ }
}

function wpnReroll() {
  if (state.mode !== 'game') return;
  const w = wpnGenerate({ seed: 'roll-' + Math.random().toString(36).slice(2) });
  // سقف المخزون 6: نحذف أقدم سلاح غير مجهّز مع تحرير ذاكرته
  if (WPN.inventory.length >= 6) {
    const idx = WPN.inventory.findIndex(it => it !== WPN.equipped);
    if (idx >= 0) { wpnDisposeMesh(WPN.inventory[idx]); WPN.inventory.splice(idx, 1); }
  }
  WPN.inventory.push(w);
  WPN.equipped = w; WPN.cooldown = 0.3;
  wpnUpdateHUD();
  if (typeof showToast === 'function') showToast('صنعت سلاحًا جديدًا: ' + w.name + ' (' + w.rarityName + ')');
  try { AudioSys.collect(0); } catch (e) { /* الصوت اختياري */ }
}

/* ------------------- الهجوم ------------------- */

function wpnAttack() {
  const w = WPN.equipped, P = state.player;
  if (!w || !P || state.mode !== 'game' || state.currentCar) return;
  if (WPN.cooldown > 0) return;
  WPN.cooldown = 1 / Math.max(0.4, w.stats.rate);
  w.anim = { t: 0, dur: w.type === 'hammer' ? 0.55 : w.type === 'bow' ? 0.4 : 0.32 };

  const fwd = { x: Math.sin(P.yaw), z: Math.cos(P.yaw) };
  const melee = WPN_TYPES[w.type].kind === 'melee';
  const origin = new THREE.Vector3(P.pos.x, P.pos.y + 1.25, P.pos.z);

  // الهدف: أقرب كائن حي أمام اللاعب وداخل المدى
  let best = null, bestD = 1e9;
  const creatures = state.creatures || [];
  for (const c of creatures) {
    const dx = c.pos.x - P.pos.x, dz = c.pos.z - P.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01 || d > w.stats.range) continue;
    const facing = (dx * fwd.x + dz * fwd.z) / d;
    if (facing < (melee ? 0.2 : 0.82)) continue;
    if (d < bestD) { bestD = d; best = c; }
  }
  const hitPos = best
    ? new THREE.Vector3(best.pos.x, best.pos.y + 0.7, best.pos.z)
    : new THREE.Vector3(
        P.pos.x + fwd.x * Math.min(w.stats.range, 9),
        P.pos.y + 1.0,
        P.pos.z + fwd.z * Math.min(w.stats.range, 9)
      );

  // موضع الفوهة الحقيقي من الشجرة (بعد تحديث المصفوفات)
  P.group.updateMatrixWorld(true);
  const muzzlePos = new THREE.Vector3();
  if (w.muzzle && w.muzzle.getWorldPosition) w.muzzle.getWorldPosition(muzzlePos);
  else muzzlePos.copy(origin);

  wpnHitEffect(w, { origin, muzzlePos, hitPos, fwd, melee });

  // رد فعل الكائن: يهرب بعيدًا عن اللاعب لجزء من الثانية
  if (best) {
    best.wait = Math.max(best.wait || 0, 1.4);
    best.target = { x: best.pos.x - fwd.x * 14, z: best.pos.z - fwd.z * 14 };
    wpnSparks(hitPos, 0xffffff, 6, 3);
    if (w.rarity !== 'common' && w.rarity !== 'rare') wpnImpactRing(hitPos, w.accent);
  }

  // صوت خفيف حسب النوع (اختياري وآمن تمامًا)
  try {
    if (typeof AudioSys !== 'undefined' && AudioSys.tone) {
      if (w.type === 'sword') AudioSys.tone(520, 0.08, 'triangle', 0.07, 0, 190);
      else if (w.type === 'staff') AudioSys.tone(340, 0.14, 'sine', 0.08, 0, 780);
      else if (w.type === 'hammer') AudioSys.tone(110, 0.16, 'sawtooth', 0.09, 0, 46);
      else if (w.type === 'bow') AudioSys.tone(760, 0.1, 'triangle', 0.06, 0, 240);
      else if (w.type === 'pistol') AudioSys.tone(1200, 0.06, 'square', 0.05, 0, 320);
      else AudioSys.tone(880, 0.05, 'square', 0.04, 0, 260);
    }
  } catch (e) { /* الصوت اختياري */ }
}

/* ------------------- الربط بيد اللاعب ------------------- */

function wpnAttach() {
  const P = state.player;
  if (!P || !WPN.equipped) return;

  // عالم جديد؟ مشهد اللعب القديم دُمّر بكل هندساته ومواده → أعد بناء المخزون
  if (WPN.playerGroup !== P.group) {
    WPN.playerGroup = P.group;
    wpnResetSharedGeo();
    WPN.fx.length = 0;          // مؤثرات العالم القديم ذهبت معه
    WPN_FX.light = null;       // الضوء المشترك سيُعاد إنشاؤه عند الحاجة
    for (const it of WPN.inventory) wpnDisposeMesh(it);
    for (const it of WPN.inventory) it.mesh = wpnBuildMesh(it);
    WPN.mounted = null;
  }

  const w = WPN.equipped;
  if (!w.mesh) w.mesh = wpnBuildMesh(w);

  // أزل السلاح السابق ثم ثبّت الحالي في اليد اليمنى
  if (WPN.mounted && WPN.mounted !== w && WPN.mounted.mesh && WPN.mounted.mesh.parent) {
    WPN.mounted.mesh.parent.remove(WPN.mounted.mesh);
  }
  if (!w.mesh.parent) P.armR.add(w.mesh);
  WPN.mounted = w;

  const mount = WPN_MOUNT[w.type] || { rx: Math.PI / 2 };
  w.mesh.position.set(0, -0.8, 0.05);
  w.mesh.rotation.set(mount.rx, mount.ry || 0, mount.rz || 0);
  w.mesh.scale.setScalar(0.9);
}

/* ------------------- التحديث لكل إطار ------------------- */

function wpnUpdateFx(dt) {
  if (WPN_FX.light) WPN_FX.light.intensity *= Math.exp(-16 * dt);
  for (let i = WPN.fx.length - 1; i >= 0; i--) {
    const e = WPN.fx[i];
    e.t += dt;
    const k = Math.min(1, e.t / e.life);
    if (e.step) e.step(e, k, dt);
    if (k >= 1) {
      if (e.obj.parent) e.obj.parent.remove(e.obj);
      wpnDisposeObj(e.obj);
      WPN.fx.splice(i, 1);
    }
  }
}

function wpnUpdate(dt) {
  if (!state.player) return;
  wpnAttach();
  const w = WPN.equipped;
  if (!w) return;

  wpnUpdateFx(dt);

  // وميض المواد النابضة (طاقة العصا/البندقية)
  if (w.pulse) {
    const glow = WPN_RARITIES[w.rarity].glow;
    for (const m of w.pulse) {
      if (m && m.emissive) m.emissiveIntensity = glow * (0.8 + Math.sin(state.elapsed * 5) * 0.35);
    }
  }

  // دوران القطع (حلقات الرونات/الجواهر المدارية)
  for (const s of w.spin) {
    if (!s.obj) continue;
    if (s.orbit) {
      s.ang = (s.ang || 0) + dt * s.speed;
      s.obj.position.set(Math.cos(s.ang) * 0.18, 0.1 + Math.sin(s.ang * 2) * 0.04, Math.sin(s.ang) * 0.18);
    } else {
      s.obj.rotation[s.axis || 'z'] += dt * s.speed;
    }
  }

  // التبريد وإطلاق النار المستمر عند إمساك F أو زر اللمس
  WPN.cooldown = Math.max(0, WPN.cooldown - dt);
  if ((state.keys['KeyF'] || WPN.hold) && state.mode === 'game' && !state.currentCar) wpnAttack();

  // تحريك ذراع الهجوم (بعد تحديث اللاعب حتى يعلو على تحريك المشي)
  if (w.anim) {
    w.anim.t += dt;
    const k = Math.min(1, w.anim.t / w.anim.dur);
    const P = state.player;
    const swing = Math.sin(k * Math.PI);
    if (w.type === 'hammer') { P.armR.rotation.x = -0.25 - swing * 2.4; P.armR.rotation.z = swing * 0.25; }
    else if (w.type === 'sword' || w.type === 'staff') { P.armR.rotation.x = -0.35 - swing * 1.7; P.armR.rotation.z = -swing * 0.85; }
    else if (w.type === 'bow') { P.armR.rotation.x = -0.2 - swing * 1.1; }
    else { P.armR.rotation.x = -0.35 - swing * 0.55; }
    if (k >= 1) { w.anim = null; P.armR.rotation.z = 0; }
  }

  // اللوحة تتحدث 3 مرات/ثانية كحد أقصى
  WPN.hudTimer -= dt;
  if (WPN.hudTimer <= 0) { WPN.hudTimer = 0.3; wpnUpdateHUD(); }
}

/* ------------------- التهيئة ------------------- */

function wpnInit() {
  // مخزون بداية من 4 أسلحة (مبذور لجلسة اللعب) — مع ضمان سلاح أسطوري واحد للعرض
  if (!WPN.inventory.length) {
    const base = String(state.worldSeed || 'owg-session');
    for (let i = 0; i < 4; i++) WPN.inventory.push(wpnGenerate({ seed: base + '-wpn-' + i }));
    if (!WPN.inventory.some(it => it.rarity === 'legendary' || it.rarity === 'mythic')) {
      WPN.inventory[3] = wpnGenerate({ seed: base + '-wpn-3-legend', rarity: 'legendary' });
    }
    WPN.equipped = WPN.inventory[0];
  }
  wpnEnsureHUD();
  wpnUpdateHUD();
  wpnEnsureTouchButton();

  // إدخال لوحة المفاتيح: F يُقرأ من state.keys (إطلاق مستمر)، Q/R لمرة واحدة
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'KeyQ') wpnCycle(1);
    else if (e.code === 'KeyR') wpnReroll();
  });
}

wpnInit();

/* ============================================================
   7) واجهة برمجية عامة (اختبار من الكونسول)
   window.WeaponGen.generate({type:'sword', rarity:'mythic'})
   window.WeaponGen.generate({seed:'أي-بذرة'})
   ============================================================ */
window.WeaponGen = {
  generate: wpnGenerate,
  buildMesh: wpnBuildMesh,
  equip: wpnEquip,
  cycle: wpnCycle,
  reroll: wpnReroll,
  attack: wpnAttack,
  types: WPN_TYPES,
  rarities: WPN_RARITIES,
  state: WPN,
};

/* ============================================================
   ملاحظات أداء (Performance notes)
   ------------------------------------------------------------
   • سلاح واحد فقط مربوط باليد في أي لحظة؛ بقية المخزون كائنات
     Three.js خاملة (بلا أي كلفة رسم) وسقفها 6.
   • الهندسة الأساسية تُشارك عبر التحجيم: مكعب/أسطوانة/مخروط/كرة
     واحدة لكل شكل تُستعمل في كل القطع وكل الأسلحة
     (علامة userData.wpnShared تمنع تحريرها بالخطأ).
   • كل سلاح = ~6 مواد PBR فقط، والجواهر وحدها تستعمل
     MeshPhysicalMaterial (الأغلى) وبعدد قليل.
   • المؤثرات: نقاط/سبرايت/أسطوانات صغيرة بمادة Additive بلا ظلال،
     سقف صلب 40 مؤثرًا نشطًا، وتُحرَّر هندساتها وموادها فور انتهائها.
     الملمسان (شرارة/وميض) يُنشآن مرة واحدة ويُشاركان.
   • ضوء وميض واحد مشترك (PointLight) بدل ضوء لكل طلقة.
   • لا تصادم ولا بحث أهداف كل إطار: كل الفحوص تتم لحظة الهجوم فقط
     على قائمة الكائنات الحية الحالية (خطية وقصيرة).
   • تحديث HUD مُقيَّد بـ3 مرات/ثانية، وتحديث المؤثرات/الدوران رخيص جدًا.
   • عند تبديل العالم يُعاد بناء المخزون كاملًا لأن مشهد اللعبة يحرّر
     كل الهندسات والمواد القديمة (تفاديًا لاستعمال موارد محرَّرة).
   ============================================================ */
