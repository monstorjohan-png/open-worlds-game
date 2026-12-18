/* ============================================================================
   42-boats.js
   قوارب وسفن لموقع «العوالم المفتوحة» (Three.js)
   ----------------------------------------------------------------------------
   المحتوى:
     • قارب سريع (speedboat)  — هيكل V مفتوح، مقصورة قيادة، زجاج أمامي بإطار كروم،
                                 مقعدان + مقعد خلفي، محرك خارجي بمروحة تدور، شمسية
                                 مقدمة، أضواء ملاحية (أحمر يسار / أخضر يمين)، علم.
     • يخت فاخر (yacht)       — هيكل طويل بطبقتين، كابينة بسطح فلايبردج، مظلة
                                 Bimini، قوس رادار بقبة تدور، سياج كروم كامل،
                                 فتحات جانبية، منصة سباحة، مرساتان خلفيتان.
     • دراجة مائية (jetski)   — هيكل صغير رشيق، مقعد سرجي، مقود وذراعا تحكم،
                                 فوهة دفع تتجه مع الانعطاف، نفّاث ماء خلفي.

   القيادة: updateBoatDrive بدعم كامل لطفو على سطح الماء وأمواج صغيرة، رشاش ماء
   عند السرعة، وميلان/انحدار مع الانعطاف والتسارع.

   ============================================================================
   ملاحظات الدمج الدقيقة مع index.html (هذا الملف لا يعدّل index.html بنفسه)
   ============================================================================
   1) الموضع: الصق محتوى هذا الملف داخل <script type="module"> في index.html
      بعد تعريف updateCarDrive (نحو السطر 4497 المذكور قبله) وقبل animate().
      الملف بلا imports ويعتمد على THREE وstate وgroundY وclampToCircle
      وinputVec وcarForward الموجودة في اللعبة.

   2) التركيب التلقائي: آخر الملف يستدعي installBoatSystem() إن وُجدت الدوال
      الأصلية في نفس النطاق. تلفّ الدالةُ:
        • updateCarDrive      → updateBoatDrive للقوارب فقط (isBoat).
        • updateParkedCoast   → طفو وأمواج للقوارب المركونة.
        • updatePlayerFoot    → المشي فوق أرصفة الميناء (بدون لمس groundY).
        • clampToWorld        → توسيع الحدّ أثناء المشي على الرصيف فقط.
        • toggleCar           → إنزال اللاعب على الرصيف/الشاطئ عند الخروج وسط الماء.
        • updatePrompt        → نص «ركوب القارب» بدل «ركوب السيارة».
        • buildWorld          → توليد الموانئ تلقائيًا في العوالم المائية.
      بديل يدوي: استدعِ الدوال المنفصلة (spawnBoatHarbors داخل buildWorld مثلًا).

   3) التوافق مع groundY/water:
      • groundY تُستخدم للقراءة فقط: حساب عمق الماء عند القارب ومنع الاقتراب من
        اليابسة (عمق أقل من الغاطس). لا نعيد تعريفها أبدًا.
      • مستوى الماء يُقرأ من شبكة الماء الفعلية (المادة state.waterMat) وإن لم
        توجد فالقيمة الافتراضية -0.28 وهي نفس TG_WATER_Y في مولّد التضاريس.
      • في عالم الجزيرة، groundY داخل نصف قطر 145 يساوي 0 ثم تنحدر قاع البحر؛
        القارب يطفو عند level الماء لا عند القاع.
      • العالم المائي الوحيد حاليًا هو «جزيرة النخيل» (THEMES.island.water=true)،
        وأي عالم جديد بــ water:true سيحصل على موانئ تلقائيًا.

   4) التوافق مع 34-aircraft-vehicles.js: القوارب لا تضع vehicleKind أبدًا
      (تستخدم isBoat وboatKind)، لذلك يعمل الطيران والسيارة والقارب معًا
      بغضّ النظر عن ترتيب لصق الملفين.

   5) حدود العالم: clampToWorld الأصلية تحبس اللاعب في الجزيرة عند 154، وهي
      أضيق من منطقة الإبحار. القوارب تتجاهلها أثناء القيادة وتستخدم
      BOAT_SAIL_BOUND بدلًا منها، أما المشي على الرصيف فيُوسَّع الحدّ مؤقتًا فقط.

   6) E للصعود/النزول: toggleCar الملفوفة هي نفسها المستخدمة في KeyE وزر
      «سيارة» على الجوال، فلا حاجة لتعديل معالج المفاتيح.
   ============================================================================ */

/* ============================================================================
   1) مواصفات القوارب — كل الأرقام قابلة للضبط
   ============================================================================ */
const BOAT_SPECS = {
  speedboat: {
    label: 'قارب سريع', color: 0xd23c2f, accent: 0x1c2530,
    maxSpeed: 32, accel: 17, reverseMax: 7, drag: 0.30,
    turn: 1.25, bank: 0.26, draft: 0.32, planing: 0.14,
    camBonus: 2, collideR: 1.5, sprayRate: 24,
    wakeW: 1.5, wakeL: 9, beam: 2.3
  },
  yacht: {
    label: 'يخت فاخر', color: 0xf4f6f8, accent: 0x1e3a5f,
    maxSpeed: 20, accel: 8.5, reverseMax: 5, drag: 0.34,
    turn: 0.82, bank: 0.15, draft: 0.52, planing: 0.05,
    camBonus: 4, collideR: 2.1, sprayRate: 12,
    wakeW: 2.4, wakeL: 13, beam: 3.0
  },
  jetski: {
    label: 'دراجة مائية', color: 0xf5b921, accent: 0x111827,
    maxSpeed: 29, accel: 22, reverseMax: 5, drag: 0.26,
    turn: 1.75, bank: 0.40, draft: 0.17, planing: 0.10,
    camBonus: 1, collideR: 0.9, sprayRate: 32,
    wakeW: 0.9, wakeL: 6, beam: 1.15
  }
};

/* أرصفة الميناء المسجّلة في العالم الحالي (تُملأ عند بناء كل عالم) */
const BOAT_DOCKS = [];
/* الحدّ الأقصى للإبحار (ماء مستوٍ يمتد 1800×1800 في اللعبة الأصلية) */
const BOAT_SAIL_BOUND = 320;
/* زوايا الموانئ حول مركز الجزيرة */
const BOAT_HARBOR_ANGLES = [0.85, 3.95];

/* مستوى الماء المكتشف من المشهد (يُصفَّر عند إعادة بناء العالم) */
let _boatWaterLevel = null;
let _boatWakeTex = null;
let _boatSprayTex = null;
let _boatMatsCache = null;
let _boatWalkFree = false;
let _boatInstalled = false;

/* ============================================================================
   2) أدوات مساعدة عامة (بدائل آمنة حتى لو عُرض الملف وحده)
   ============================================================================ */
function _boatState() {
  try { if (typeof state !== 'undefined' && state) return state; } catch (e) {}
  if (typeof window !== 'undefined' && window.state) return window.state;
  return null;
}
function _boatTime() {
  const st = _boatState();
  return (st && st.elapsed) || 0;
}
const _boatClamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const _boatLerp = (a, b, t) => a + (b - a) * t;
const _boatDamp = (a, b, lambda, dt) => _boatLerp(a, b, 1 - Math.exp(-lambda * dt));
const _boatRand = (a, b) => a + Math.random() * (b - a);
function _boatForward(car) {
  return (typeof carForward === 'function') ? carForward(car)
    : { x: Math.sin(car.heading), z: Math.cos(car.heading) };
}
function _boatWorldY(x, z) {
  return (typeof groundY === 'function') ? groundY(x, z) : 0;
}

/* مستوى سطح الماء: من شبكة الماء في المشهد إن وُجدت، وإلا TG_WATER_Y الافتراضي */
function _boatWaterY() {
  if (_boatWaterLevel !== null) return _boatWaterLevel;
  const st = _boatState();
  if (st && st.scene) {
    let found = null;
    st.scene.traverse(o => {
      if (found) return;
      if (o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' &&
          st.waterMat && o.material === st.waterMat) found = o;
    });
    if (found) { _boatWaterLevel = found.position.y; return _boatWaterLevel; }
  }
  return -0.28; // نفس TG_WATER_Y في مولّد التضاريس
}
function _boatHasWater() {
  const st = _boatState();
  if (!st) return false;
  try {
    if (typeof THEMES !== 'undefined' && THEMES[st.themeKey] && THEMES[st.themeKey].water) return true;
  } catch (e) {}
  if (st.waterMat) return true;
  return _boatWaterY() !== -0.28;
}
/* عمق الماء عند نقطة = سطح الماء − قاع الأرض */
function _boatDepthAt(x, z) {
  return _boatWaterY() - _boatWorldY(x, z);
}
/* موجات سطح الماء (بصريات فقط — لا تغيّر groundY) */
function _boatWaveAt(x, z, t) {
  return Math.sin(x * 0.32 + t * 1.15) * 0.055 +
         Math.sin(z * 0.47 - t * 0.85) * 0.04 +
         Math.sin((x + z) * 0.18 + t * 0.55) * 0.035;
}
function _boatClampSail(pos) {
  const d = Math.hypot(pos.x, pos.z);
  if (d > BOAT_SAIL_BOUND) { pos.x *= BOAT_SAIL_BOUND / d; pos.z *= BOAT_SAIL_BOUND / d; }
}

/* ============================================================================
   3) المواد المشتركة بين كل القوارب (تُبنى مرة واحدة)
   ============================================================================ */
function _boatMaterials() {
  if (_boatMatsCache) return _boatMatsCache;
  const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal || 0 });
  const M = {
    glass: (typeof glassMatShared !== 'undefined' && glassMatShared) || std(0x0e2233, 0.14, 0.9),
    glassDark: std(0x0b1a24, 0.12, 0.9),
    chrome: std(0xd9e0ea, 0.22, 0.95),
    stainless: std(0xc7d2de, 0.28, 0.9),
    dark: std(0x14171d, 0.55, 0.4),
    rubber: std(0x1b1e24, 0.92, 0.05),
    fiberglass: std(0xf7f7f2, 0.42, 0.05),
    gelcoatWhite: std(0xf5f7f8, 0.25, 0.15),
    gelcoatCream: std(0xf1efe6, 0.5, 0.05),
    cushion: std(0xefe7d6, 0.85, 0),
    seatDark: std(0x22262e, 0.8, 0.05),
    teak: std(0x8a6136, 0.8, 0),
    teakLight: std(0xc39a63, 0.75, 0),
    dockWood: std(0x9a7346, 0.9, 0),
    dockWoodDark: std(0x5f452a, 0.95, 0),
    bimini: std(0x1e3a5f, 0.85, 0),
    warmLight: new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffc46b, emissiveIntensity: 1.7, roughness: 0.4 }),
    navRed: new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff2a2a, emissiveIntensity: 1.9, roughness: 0.4 }),
    navGreen: new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: 1.9, roughness: 0.4 }),
    lifeRing: std(0xe0492f, 0.7, 0),
    rope: std(0xd9cba4, 0.9, 0)
  };
  _boatMatsCache = M;
  return M;
}

/* ============================================================================
   4) هندسة الهيكل: بناء بدن القارب من مقاطع عرضية (loft)
   كل مقطع: { z, w نصف العرض, keel أدنى نقطة, deck أعلى نقطة }
   ============================================================================ */
const BOAT_HULL_PROFILE = [
  [0.00, 0.00], [0.38, 0.055], [0.64, 0.15], [0.84, 0.30],
  [0.94, 0.48], [0.985, 0.68], [1.00, 0.86], [0.975, 1.00]
];

function _boatLoftHull(sections, opts = {}) {
  const profile = opts.profile || BOAT_HULL_PROFILE;
  const camber = opts.camber !== undefined ? opts.camber : 0.035;
  const rings = sections.map(s => {
    const pts = [];
    for (const q of profile) pts.push([q[0] * s.w, s.keel + (s.deck - s.keel) * q[1], s.z]);
    pts.push([0, s.deck + camber, s.z]); // مركز السطح
    for (let i = profile.length - 1; i > 0; i--) {
      const q = profile[i];
      pts.push([-q[0] * s.w, s.keel + (s.deck - s.keel) * q[1], s.z]);
    }
    return pts;
  });
  if (!rings.length) return null;
  const ringLen = rings[0].length;
  const centerIdx = profile.length; // موضع نقطة مركز السطح في الحلقة
  const sidePos = [], sideIdx = [];
  const deckPos = [], deckIdx = [];
  rings.forEach(r => {
    for (const pt of r) { sidePos.push(pt[0], pt[1], pt[2]); deckPos.push(pt[0], pt[1], pt[2]); }
  });
  const id = (ring, i) => ring * ringLen + i;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < ringLen; i++) {
      const i1 = (i + 1) % ringLen;
      const isDeck = (i === centerIdx - 1 || i === centerIdx);
      const idx = isDeck ? deckIdx : sideIdx;
      idx.push(id(r, i), id(r, i1), id(r + 1, i1));
      idx.push(id(r, i), id(r + 1, i1), id(r + 1, i));
    }
  }
  // مؤخرة مسدودة (المقطع الأول) ومقدمة مسدودة (المقطع الأخير)
  for (let i = 1; i < ringLen - 1; i++) sideIdx.push(id(0, 0), id(0, i + 1), id(0, i));
  const last = rings.length - 1;
  for (let i = 1; i < ringLen - 1; i++) sideIdx.push(id(last, 0), id(last, i), id(last, i + 1));

  const makeGeo = (pos, idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  return { sideGeo: makeGeo(sidePos, sideIdx), deckGeo: makeGeo(deckPos, deckIdx) };
}

/* منحنى الحافة العلوية (gunwale) كاملًا حول القارب — لشريط الحماية والسياج */
function _boatGunwaleCurve(sections, lift = 0) {
  const pts = [];
  for (const s of sections) pts.push(new THREE.Vector3(s.w, s.deck + lift, s.z));
  for (let i = sections.length - 1; i >= 0; i--) {
    const s = sections[i];
    pts.push(new THREE.Vector3(-s.w, s.deck + lift, s.z));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.35);
}

/* قيمة حقل من المقاطع عند z معيّن (استيفاء خطي) */
function _boatSectionValue(sections, z, key) {
  if (z <= sections[0].z) return sections[0][key];
  for (let i = 1; i < sections.length; i++) {
    if (z <= sections[i].z) {
      const a = sections[i - 1], b = sections[i];
      const t = (z - a.z) / (b.z - a.z);
      return a[key] + (b[key] - a[key]) * t;
    }
  }
  return sections[sections.length - 1][key];
}

/* بدن + سطح + شريط حماية مطاطي */
function _boatHullSetup(model, sections, hullMat, deckMat, M, opts = {}) {
  const hullData = _boatLoftHull(sections, opts);
  if (!hullData) return null;
  const hull = new THREE.Mesh(hullData.sideGeo, hullMat);
  hull.castShadow = true;
  model.add(hull);
  const deck = new THREE.Mesh(hullData.deckGeo, deckMat);
  deck.castShadow = true;
  model.add(deck);
  const rail = new THREE.Mesh(
    new THREE.TubeGeometry(_boatGunwaleCurve(sections, 0.01), 80, opts.railR || 0.045, 6, true),
    opts.railMat || M.rubber
  );
  model.add(rail);
  return { hull, deck };
}

/* سياج كروم كامل مع أعمدة */
function _boatRail(model, sections, lift, M, opts = {}) {
  const mat = opts.mat || M.chrome;
  const rail = new THREE.Mesh(
    new THREE.TubeGeometry(_boatGunwaleCurve(sections, lift), 100, opts.tube || 0.022, 6, true), mat
  );
  model.add(rail);
  const step = opts.step || 1;
  for (let i = 0; i < sections.length; i += step) {
    const s = sections[i];
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, lift, 6), mat);
      post.position.set(sx * s.w * 0.96, s.deck + lift / 2, s.z);
      model.add(post);
    }
  }
  return rail;
}

/* سياج مقدمة قصير (من مقطع معيّن حتى القوس) */
function _boatBowRail(model, sections, fromIdx, height, M) {
  const pts = [];
  for (let i = fromIdx; i < sections.length; i++) {
    const s = sections[i];
    pts.push(new THREE.Vector3(s.w * 0.95, s.deck + height, s.z));
  }
  for (let i = sections.length - 1; i >= fromIdx; i--) {
    const s = sections[i];
    pts.push(new THREE.Vector3(-s.w * 0.95, s.deck + height, s.z));
  }
  if (pts.length < 3) return null;
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
  const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 50, 0.022, 6, false), M.chrome);
  model.add(rail);
  for (let i = fromIdx; i < sections.length; i += 2) {
    const s = sections[i];
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, height, 6), M.chrome);
      post.position.set(sx * s.w * 0.95, s.deck + height / 2, s.z);
      model.add(post);
    }
  }
  return rail;
}

/* بروفيل جانبي مبثوق (نفس فكرة makeCar.extrudedProfile) */
function _boatExtrudeProfile(width, bevel, draw, mat, parent) {
  const shape = new THREE.Shape();
  draw(shape);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.1, width - 2 * bevel), bevelEnabled: true,
    bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 2,
    steps: 1, curveSegments: 10
  });
  geo.rotateY(-Math.PI / 2);
  geo.computeBoundingBox();
  const c = new THREE.Vector3();
  geo.boundingBox.getCenter(c);
  geo.translate(-c.x, 0, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/* لوح زجاجي شبه منحرف بإطار اختياري */
function _boatPanel(wBottom, wTop, h, mat, frameMat) {
  const grp = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-wBottom / 2, 0);
  shape.lineTo(wBottom / 2, 0);
  shape.lineTo(wTop / 2, h);
  shape.lineTo(-wTop / 2, h);
  shape.closePath();
  if (frameMat) {
    const frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false }), frameMat
    );
    frame.scale.set(1.07, 1.10, 1);
    frame.position.z = -0.022;
    grp.add(frame);
  }
  const glass = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.028, bevelEnabled: false }), mat
  );
  grp.add(glass);
  return grp;
}

/* مجموعة أدوات بناء صغيرة لكل قارب */
function _boatKit(parent) {
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx;
    if (o.ry) m.rotation.y = o.ry;
    if (o.rz) m.rotation.z = o.rz;
    if (o.sx !== undefined || o.sy !== undefined || o.sz !== undefined) {
      m.scale.set(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy, o.sz === undefined ? 1 : o.sz);
    }
    (o.parent || parent).add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, o) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
  const cyl = (rt, rb, len, mat, x, y, z, o = {}) => add(new THREE.CylinderGeometry(rt, rb, len, o.seg || 14), mat, x, y, z, o);
  const sph = (r, mat, x, y, z, o = {}) => add(new THREE.SphereGeometry(r, o.seg || 14, o.seg2 || 10), mat, x, y, z, o);
  const torus = (r, tube, mat, x, y, z, o = {}) => add(new THREE.TorusGeometry(r, tube, o.seg2 || 8, o.seg || 20, o.arc || Math.PI * 2), mat, x, y, z, o);
  return { add, box, cyl, sph, torus };
}

/* مقعد قارب */
function _boatSeat(model, M, cushionMat, x, y, z, opts = {}) {
  const w = opts.w || 0.7;
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = opts.yaw || 0;
  model.add(grp);
  const part = (geo, mat, px, py, pz, rx) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    if (rx) m.rotation.x = rx;
    grp.add(m);
    return m;
  };
  part(new THREE.BoxGeometry(w, 0.16, 0.6), M.fiberglass, 0, 0.08, 0);
  part(new THREE.BoxGeometry(w, 0.12, 0.58), cushionMat, 0, 0.2, 0);
  part(new THREE.BoxGeometry(w, 0.5, 0.12), cushionMat, 0, 0.38, -0.26, -0.12);
  part(new THREE.BoxGeometry(w * 0.55, 0.14, 0.1), cushionMat, 0, 0.62, -0.31, -0.12);
  return grp;
}

/* عجلة قيادة */
function _boatWheel(M, x, y, z, tilt) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.x = tilt === undefined ? 1.0 : tilt;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 24), M.dark);
  grp.add(rim);
  grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M.chrome));
  for (let i = 0; i < 3; i++) {
    const a = i * (Math.PI * 2 / 3);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.02), M.chrome);
    spoke.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0);
    spoke.rotation.z = a;
    grp.add(spoke);
  }
  return grp;
}

/* مروحة دافعة */
function _boatPropeller(M, mat) {
  const g = new THREE.Group();
  const hubGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10);
  hubGeo.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(hubGeo, mat));
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = i * (Math.PI * 2 / 3);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.07), mat);
    blade.position.y = 0.09;
    blade.rotation.z = 0.5;
    holder.add(blade);
    g.add(holder);
  }
  return g;
}

/* ضوء ملاحي صغير (كرة متوهجة) */
function _boatNavLight(model, x, y, z, color) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.9, roughness: 0.4 });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mat);
  m.position.set(x, y, z);
  model.add(m);
  return m;
}

/* علم صغير يرفرف */
function _boatFlag(model, M, x, y, z, color) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.72, 6), M.chrome);
  pole.position.set(x, y + 0.36, z);
  model.add(pole);
  const mat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.85 });
  const geo = new THREE.PlaneGeometry(0.44, 0.25, 4, 1);
  geo.translate(0.22, 0, 0); // محور الرفرفة عند سارية العلم لا وسط القماش
  const flag = new THREE.Mesh(geo, mat);
  flag.position.set(x, y + 0.6, z);
  model.add(flag);
  return flag;
}

/* ============================================================================
   5) مصنع القوارب: makeBoat(kind, color)
   يرجع كائنًا بنفس واجهة سيارة makeCar الأساسية + خصائص قارب:
   {group, attitude, model, type:'boat', isBoat, boatKind, spec, rig, pitch, roll}
   ============================================================================ */
function makeBoat(kind, color) {
  if (typeof THREE === 'undefined') throw new Error('42-boats: THREE غير متاح — الصق الملف داخل وحدة اللعبة.');
  kind = BOAT_SPECS[kind] ? kind : 'speedboat';
  const spec = BOAT_SPECS[kind];
  const M = _boatMaterials();
  const g = new THREE.Group();
  const attitude = new THREE.Group();
  const model = new THREE.Group();
  g.add(attitude);
  attitude.add(model);

  const hullMat = new THREE.MeshStandardMaterial({
    color: color != null ? color : spec.color,
    metalness: 0.35, roughness: 0.28
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, metalness: 0.4, roughness: 0.35 });
  const deckMat = kind === 'yacht' ? M.teakLight : M.gelcoatCream;
  const mats = { hullMat, accentMat, deckMat, cushion: M.cushion };

  const rig = {
    props: [], flag: null, radar: null, nozzle: null, jetStream: null,
    handlebar: null, wakeMat: null, wakeMeshes: [], spray: null, sternZ: -2
  };

  if (kind === 'yacht') _boatBuildYacht(model, rig, M, mats, spec);
  else if (kind === 'jetski') _boatBuildJetski(model, rig, M, mats, spec);
  else _boatBuildSpeedboat(model, rig, M, mats, spec);

  /* أثر الاستيقاظ خلف المؤخرة */
  const wakeMat = new THREE.MeshBasicMaterial({
    map: _boatWakeTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
  });
  const wakeGeo = new THREE.PlaneGeometry(spec.wakeW, spec.wakeL);
  wakeGeo.rotateX(-Math.PI / 2);
  wakeGeo.translate(0, 0, -spec.wakeL / 2);
  rig.wakeMat = wakeMat;
  [-1, 1].forEach(s => {
    const w = new THREE.Mesh(wakeGeo, wakeMat);
    w.position.set(s * spec.wakeW * 0.32, 0.02, rig.sternZ + 0.4);
    w.rotation.y = -s * 0.13;
    w.scale.z = 0.55;
    model.add(w);
    rig.wakeMeshes.push(w);
  });

  /* رشاش الماء */
  rig.spray = _boatMakeSpray(kind === 'yacht' ? 48 : 64);

  /* ظلال: الأجزاء الصغيرة لا تُرسم ظلّها (نفس تحسين السيارات) */
  g.traverse(o => {
    if (o.isMesh) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere && o.geometry.boundingSphere.radius < 0.45) o.castShadow = false;
    }
  });

  return {
    group: g, attitude, model,
    type: 'boat', isBoat: true, boatKind: kind, spec,
    speed: 0, heading: 0,
    maxSpeed: spec.maxSpeed, accel: spec.accel,
    wheels: [], frontPivots: [],
    isTraffic: false, waypoints: [], axis: 'z', sign: 1, targetSpeed: 0,
    brakeLight: null, rig,
    pitch: 0, roll: 0,
    _phase: Math.random() * Math.PI * 2
  };
}

/* ============================================================================
   6) القارب السريع
   ============================================================================ */
function _boatBuildSpeedboat(model, rig, M, mats, spec) {
  const { add, box, cyl, sph, torus } = _boatKit(model);
  const hullMat = mats.hullMat, deckMat = mats.deckMat, accentMat = mats.accentMat;
  const sections = [
    { z: -3.15, w: 1.02, keel: -0.30, deck: 0.52 },
    { z: -2.40, w: 1.15, keel: -0.36, deck: 0.54 },
    { z: -1.20, w: 1.18, keel: -0.38, deck: 0.56 },
    { z: 0.20, w: 1.10, keel: -0.34, deck: 0.60 },
    { z: 1.40, w: 0.92, keel: -0.26, deck: 0.66 },
    { z: 2.40, w: 0.62, keel: -0.14, deck: 0.74 },
    { z: 3.10, w: 0.30, keel: 0.02, deck: 0.82 },
    { z: 3.50, w: 0.04, keel: 0.20, deck: 0.88 }
  ];
  _boatHullSetup(model, sections, hullMat, deckMat, M, { railR: 0.048 });
  rig.sternZ = sections[0].z;
  const deckAt = z => _boatSectionValue(sections, z, 'deck');
  const wAt = z => _boatSectionValue(sections, z, 'w');

  /* مقصورة القيادة المفتوحة */
  box(1.4, 0.06, 2.0, M.dark, 0, deckAt(-0.6) + 0.03, -0.6);
  _boatSeat(model, M, mats.cushion, -0.34, deckAt(-0.35) + 0.05, -0.3, { w: 0.6 });
  _boatSeat(model, M, mats.cushion, 0.34, deckAt(-0.35) + 0.05, -0.3, { w: 0.6 });
  box(1.2, 0.14, 0.5, mats.cushion, 0, deckAt(-2.05) + 0.16, -2.05);
  box(1.2, 0.32, 0.1, mats.cushion, 0, deckAt(-2.05) + 0.3, -2.32);

  /* كونسول + عجلة + ذراع وقود */
  box(0.86, 0.42, 0.5, M.fiberglass, 0, deckAt(0.5) + 0.24, 0.5);
  box(0.5, 0.05, 0.3, M.dark, -0.12, deckAt(0.5) + 0.47, 0.55);
  model.add(_boatWheel(M, -0.26, deckAt(0.5) + 0.56, 0.36, 1.15));
  box(0.05, 0.18, 0.05, M.chrome, 0.22, deckAt(0.5) + 0.54, 0.5, { rx: -0.3 });
  sph(0.03, M.dark, 0.22, deckAt(0.5) + 0.64, 0.47);

  /* زجاج أمامي بإطار كروم */
  const shield = _boatPanel(1.5, 1.02, 0.4, M.glass, M.chrome);
  shield.position.set(0, deckAt(0.9) + 0.02, 0.92);
  shield.rotation.x = -0.32;
  model.add(shield);

  /* مسكة كروم على الكونسول */
  cyl(0.02, 0.02, 0.6, M.chrome, 0.38, deckAt(0.3) + 0.5, 0.5, { rx: Math.PI / 2 });

  /* شمسية مقدمة */
  box(1.0, 0.12, 1.05, mats.cushion, 0, deckAt(2.0) + 0.09, 2.0);
  box(0.9, 0.05, 0.95, M.teakLight, 0, deckAt(2.0) + 0.02, 2.0);

  /* غطاء المحرك وخزان الوقود */
  box(1.45, 0.16, 0.95, deckMat, 0, deckAt(-2.45) + 0.08, -2.45);
  [-0.32, 0.32].forEach(x => box(0.34, 0.05, 0.06, M.dark, x, deckAt(-2.45) + 0.13, -1.97));

  /* محرك خارجي بمروحة دوارة */
  const ob = new THREE.Group();
  ob.position.set(0, 0.52, sections[0].z - 0.16);
  model.add(ob);
  const cowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 4, 10), accentMat);
  cowl.rotation.x = Math.PI / 2;
  cowl.scale.set(1, 1, 0.9);
  ob.add(cowl);
  const cowlStripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.34), M.chrome);
  cowlStripe.position.y = 0.05;
  ob.add(cowlStripe);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.55, 0.14), M.dark);
  shaft.position.y = -0.4;
  ob.add(shaft);
  const skeg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.3), M.dark);
  skeg.position.set(0, -0.65, -0.12);
  ob.add(skeg);
  const prop = _boatPropeller(M, M.chrome);
  prop.position.set(0, -0.64, 0.05);
  ob.add(prop);
  rig.props.push(prop);

  /* سلم سباحة صغير */
  [-0.28, 0.28].forEach(x => cyl(0.018, 0.018, 0.55, M.chrome, x, -0.05, sections[0].z - 0.02, { rx: 0.25 }));
  for (let i = 0; i < 3; i++) box(0.56, 0.025, 0.03, M.chrome, 0, -0.28 + i * 0.14, sections[0].z - 0.12 - i * 0.035);

  /* أضواء ملاحية + علم */
  _boatNavLight(model, 0.38, deckAt(1.7) + 0.12, 1.7, 0xff3344);   // أحمر — يسار (port)
  _boatNavLight(model, -0.38, deckAt(1.7) + 0.12, 1.7, 0x22cc66); // أخضر — يمين (starboard)
  _boatNavLight(model, 0, deckAt(-2.6) + 0.2, sections[0].z + 0.2, 0xfff2cc);
  rig.flag = _boatFlag(model, M, -0.55, deckAt(-2.7) + 0.08, sections[0].z + 0.25, spec.accent);

  /* كلابات وحبل */
  [-1.8, 0.3, 2.3].forEach(z => [-1, 1].forEach(s => {
    const w = wAt(z);
    cyl(0.022, 0.028, 0.09, M.chrome, s * (w - 0.08), deckAt(z) + 0.05, z, { seg: 8 });
  }));
  torus(0.16, 0.035, M.rope, 0.9, deckAt(-1.6) + 0.06, -1.6, { rx: Math.PI / 2, arc: Math.PI * 1.4 });

  /* سياج مقدمة قصير */
  _boatBowRail(model, sections, 4, 0.16, M);
}

/* ============================================================================
   7) اليخت الفاخر
   ============================================================================ */
function _boatBuildYacht(model, rig, M, mats, spec) {
  const { add, box, cyl, sph, torus } = _boatKit(model);
  const hullMat = mats.hullMat, deckMat = mats.deckMat, accentMat = mats.accentMat;
  const sections = [
    { z: -5.6, w: 1.20, keel: -0.42, deck: 0.62 },
    { z: -4.6, w: 1.38, keel: -0.48, deck: 0.64 },
    { z: -2.6, w: 1.46, keel: -0.50, deck: 0.66 },
    { z: -0.6, w: 1.42, keel: -0.48, deck: 0.70 },
    { z: 1.6, w: 1.24, keel: -0.40, deck: 0.76 },
    { z: 3.4, w: 0.92, keel: -0.26, deck: 0.86 },
    { z: 4.8, w: 0.52, keel: -0.06, deck: 0.98 },
    { z: 5.6, w: 0.06, keel: 0.22, deck: 1.06 }
  ];
  _boatHullSetup(model, sections, hullMat, deckMat, M, { railR: 0.05 });
  rig.sternZ = sections[0].z;
  const deckAt = z => _boatSectionValue(sections, z, 'deck');
  const wAt = z => _boatSectionValue(sections, z, 'w');

  /* سياج كروم كامل حول السطح */
  _boatRail(model, sections, 0.34, M, { step: 1, tube: 0.024 });

  /* الكابينة العلوية */
  _boatExtrudeProfile(2.3, 0.09, s => {
    s.moveTo(-2.9, 0.54);
    s.lineTo(-2.9, 1.42);
    s.quadraticCurveTo(-2.7, 1.6, -2.2, 1.64);
    s.lineTo(1.15, 1.64);
    s.quadraticCurveTo(1.95, 1.58, 2.5, 1.16);
    s.quadraticCurveTo(2.92, 0.9, 2.95, 0.54);
    s.lineTo(-2.9, 0.54);
  }, M.gelcoatWhite, model);

  /* شريط نوافذ داكن بإطار كروم */
  [-1, 1].forEach(side => {
    box(0.02, 0.36, 2.72, M.chrome, side * 1.125, 1.22, -0.55);
    box(0.03, 0.30, 2.6, M.glassDark, side * 1.135, 1.22, -0.55);
    box(0.02, 0.05, 2.6, M.chrome, side * 1.14, 1.4, -0.55);
  });

  /* زجاج أمامي مائل */
  const shield = _boatPanel(1.95, 1.5, 0.58, M.glass, M.chrome);
  shield.position.set(0, 1.12, 2.66);
  shield.rotation.x = -0.52;
  model.add(shield);

  /* باب خلفي */
  box(0.66, 0.7, 0.03, M.glassDark, 0, 1.05, -2.92);
  box(0.72, 0.76, 0.02, M.chrome, 0, 1.05, -2.93);

  /* سطح الفلايبردج */
  box(2.05, 0.1, 3.1, M.gelcoatWhite, 0, 1.68, -0.9);
  box(1.95, 0.05, 2.9, M.teakLight, 0, 1.73, -0.9);
  /* سور خفيف حول الفلايبردج */
  box(2.05, 0.05, 0.05, M.chrome, 0, 2.12, 0.62);
  [-1, 1].forEach(side => box(0.05, 0.05, 3.0, M.chrome, side * 1.0, 2.12, -0.9));
  for (let z = -2.3; z <= 0.6; z += 0.75) {
    [-1, 1].forEach(side => cyl(0.015, 0.015, 0.42, M.chrome, side * 1.0, 1.92, z, { seg: 6 }));
  }

  /* مظلة Bimini وأعمدتها */
  box(1.9, 0.05, 2.0, M.bimini, 0, 2.62, -1.15);
  [-0.85, 0.85].forEach(x => [-1.95, -0.35].forEach(z => cyl(0.018, 0.018, 0.94, M.chrome, x, 2.15, z, { seg: 8 })));

  /* وحدة قيادة علوية + مقعد */
  box(0.7, 0.36, 0.42, M.gelcoatWhite, -0.45, 1.94, 0.2);
  model.add(_boatWheel(M, -0.45, 2.1, 0.04, 1.1));
  _boatSeat(model, M, M.cushion, 0.35, 1.74, -0.35, { w: 0.68 });

  /* قوس الرادار */
  [-0.9, 0.9].forEach(x => {
    const leg = box(0.08, 0.7, 0.14, M.chrome, x, 1.98, -1.95);
    leg.rotation.z = x > 0 ? -0.25 : 0.25;
  });
  box(2.0, 0.1, 0.16, M.chrome, 0, 2.34, -1.95);
  const dome = cyl(0.22, 0.26, 0.18, M.gelcoatWhite, 0, 2.47, -1.95, { seg: 14 });
  rig.radar = dome;
  /* هوائيات */
  [-0.45, 0.45].forEach(x => cyl(0.01, 0.012, 0.9, M.chrome, x, 2.6, -2.05, { seg: 6 }));
  cyl(0.012, 0.012, 0.5, M.chrome, 0, 2.6, -2.25, { seg: 6, rz: 0.5 });

  /* شمسية المقدمة */
  box(1.5, 0.14, 1.5, M.cushion, 0, deckAt(3.7) + 0.1, 3.7);
  box(1.5, 0.05, 1.5, M.teakLight, 0, deckAt(3.7) + 0.02, 3.7);
  box(0.5, 0.12, 0.3, M.cushion, 0, deckAt(4.5) + 0.1, 4.5);

  /* رفّ المرساة + المرساة */
  cyl(0.05, 0.06, 0.28, M.chrome, 0, deckAt(5.2) + 0.14, 5.2, { seg: 10 });
  const anchor = new THREE.Group();
  anchor.position.set(0, deckAt(5.3) + 0.02, 5.42);
  model.add(anchor);
  box(0.04, 0.34, 0.04, M.chrome, 0, -0.17, 0, { parent: anchor });
  torus(0.09, 0.016, M.chrome, 0, -0.38, 0, { parent: anchor, arc: Math.PI, rz: Math.PI });
  /* منصة مقدمة كروم */
  box(0.5, 0.04, 0.9, M.chrome, 0, deckAt(5.5) + 0.06, 5.2);

  /* كابينة خلفية: مقعد حرف L وطاولة */
  box(1.8, 0.12, 0.55, M.cushion, 0, deckAt(-3.2) + 0.2, -3.2);
  box(1.8, 0.35, 0.12, M.cushion, 0, deckAt(-3.2) + 0.38, -3.46);
  cyl(0.04, 0.05, 0.5, M.chrome, 0, deckAt(-2.0) + 0.27, -2.0);
  cyl(0.34, 0.34, 0.045, M.teakLight, 0, deckAt(-2.0) + 0.53, -2.0);

  /* منصة السباحة الخلفية + سلم */
  box(2.5, 0.07, 0.95, M.teak, 0, -0.02, sections[0].z - 0.5);
  [-0.25, 0.25].forEach(x => cyl(0.02, 0.02, 0.7, M.chrome, x, -0.32, sections[0].z - 0.8, { seg: 6 }));
  for (let i = 0; i < 3; i++) box(0.55, 0.025, 0.03, M.chrome, 0, -0.15 - i * 0.15, sections[0].z - 0.86);

  /* مرستان خلفيتان + عوادم */
  [-0.5, 0.5].forEach(x => {
    const prop = _boatPropeller(M, M.chrome);
    prop.position.set(x, -0.35, sections[0].z - 0.12);
    model.add(prop);
    rig.props.push(prop);
  });
  [-0.62, 0.62].forEach(x => cyl(0.05, 0.06, 0.14, M.dark, x, 0.08, sections[0].z - 0.02, { rx: Math.PI / 2, seg: 10 }));

  /* فتحات جانبية دائرية */
  for (let z = -4.4; z <= 2.6; z += 1.4) {
    const w = wAt(z);
    [-1, 1].forEach(side => {
      torus(0.075, 0.02, M.chrome, side * (w * 0.86), 0.3, z, { ry: Math.PI / 2, seg2: 6, seg: 14 });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.068, 10), M.glassDark);
      disc.position.set(side * (w * 0.855), 0.3, z);
      disc.rotation.y = side * Math.PI / 2;
      model.add(disc);
    });
  }

  /* حبل إنقاذ على الجانب */
  const ring = torus(0.22, 0.055, M.lifeRing, 1.18, 1.02, -1.55, { ry: Math.PI / 2 });
  torus(0.22, 0.058, M.fiberglass, 1.18, 1.02, -1.55, { ry: Math.PI / 2, arc: Math.PI * 0.4 });

  /* نافيرتان + علم */
  _boatNavLight(model, 0.35, deckAt(4.9) + 0.14, 4.9, 0xff3344);
  _boatNavLight(model, -0.35, deckAt(4.9) + 0.14, 4.9, 0x22cc66);
  _boatNavLight(model, 0, 2.5, -2.35, 0xfff2cc);
  rig.flag = _boatFlag(model, M, -1.0, deckAt(-3.6) + 0.12, sections[0].z + 0.35, spec.accent);

  /* كلابات */
  [-4.0, -1.5, 1.0, 3.6].forEach(z => [-1, 1].forEach(s => {
    const w = wAt(z);
    cyl(0.022, 0.028, 0.09, M.chrome, s * (w - 0.08), deckAt(z) + 0.05, z, { seg: 8 });
  }));

  /* صافرة على سطح الكابينة */
  [-0.08, 0.08].forEach(x => cyl(0.03, 0.05, 0.16, M.chrome, x, 1.72, 1.9, { rx: -0.5, seg: 10 }));
}

/* ============================================================================
   8) الدراجة المائية
   ============================================================================ */
function _boatBuildJetski(model, rig, M, mats, spec) {
  const { add, box, cyl, sph, torus } = _boatKit(model);
  const hullMat = mats.hullMat, accentMat = mats.accentMat;
  const sections = [
    { z: -1.35, w: 0.50, keel: -0.14, deck: 0.30 },
    { z: -0.80, w: 0.55, keel: -0.16, deck: 0.32 },
    { z: 0.00, w: 0.54, keel: -0.16, deck: 0.34 },
    { z: 0.80, w: 0.42, keel: -0.12, deck: 0.38 },
    { z: 1.35, w: 0.18, keel: -0.02, deck: 0.42 },
    { z: 1.55, w: 0.02, keel: 0.08, deck: 0.45 }
  ];
  _boatHullSetup(model, sections, hullMat, M.dark, M, { railR: 0.035 });
  rig.sternZ = sections[0].z;
  const deckAt = z => _boatSectionValue(sections, z, 'deck');

  /* شريط زخرفي على الجانبين */
  [-1, 1].forEach(side => {
    box(0.025, 0.06, 1.8, accentMat, side * 0.5, 0.16, -0.1);
  });

  /* المقعد السرجي */
  const seat = add(new THREE.CapsuleGeometry(0.2, 0.6, 4, 10), M.seatDark, 0, deckAt(-0.45) + 0.15, -0.45);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(1, 1, 0.55);
  box(0.34, 0.08, 0.7, M.seatDark, 0, deckAt(-0.5) + 0.23, -0.5);
  box(0.3, 0.06, 0.2, accentMat, 0, deckAt(-0.95) + 0.24, -0.95);

  /* حاضنة المقدمة */
  box(0.7, 0.1, 0.6, accentMat, 0, deckAt(0.7) + 0.05, 0.7);
  box(0.62, 0.04, 0.52, M.dark, 0, deckAt(0.7) + 0.1, 0.7);

  /* حوض الأقدام الداكن */
  [-1, 1].forEach(side => box(0.16, 0.05, 0.8, M.dark, side * 0.45, deckAt(-0.2) + 0.04, -0.2));

  /* المقود والذراعان */
  const bar = new THREE.Group();
  bar.position.set(0, deckAt(0.35) + 0.32, 0.35);
  model.add(bar);
  rig.handlebar = bar;
  cyl(0.03, 0.035, 0.38, M.dark, 0, -0.18, 0.02, { rx: 0.35, parent: bar });
  cyl(0.02, 0.02, 0.62, M.chrome, 0, 0.02, -0.02, { rz: Math.PI / 2, parent: bar });
  [-1, 1].forEach(side => {
    cyl(0.035, 0.035, 0.16, M.dark, side * 0.29, 0.02, -0.02, { rz: Math.PI / 2, parent: bar });
    /* المرايا */
    cyl(0.012, 0.012, 0.14, M.chrome, side * 0.2, 0.14, 0.0, { rz: side * 0.4, parent: bar });
    const mir = add(new THREE.SphereGeometry(0.055, 8, 6), M.glassDark, side * 0.24, 0.22, 0.0, { parent: bar });
    mir.scale.set(1.4, 0.7, 0.5);
  });

  /* زجاج صغير */
  const shield = _boatPanel(0.5, 0.34, 0.16, M.glass, null);
  shield.position.set(0, deckAt(0.9) + 0.02, 0.9);
  shield.rotation.x = -0.5;
  model.add(shield);

  /* فوهة الدفع المتجهة */
  const nozzle = new THREE.Group();
  nozzle.position.set(0, -0.02, sections[0].z + 0.12);
  model.add(nozzle);
  rig.nozzle = nozzle;
  const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.24, 10), M.dark);
  noz.rotation.x = Math.PI / 2;
  noz.position.z = -0.1;
  nozzle.add(noz);
  const nozRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12), M.chrome);
  nozRing.position.z = -0.22;
  nozzle.add(nozRing);

  /* نفّاث الماء */
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xd9f6ff, transparent: true, opacity: 0.3, depthWrite: false });
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.13, 1.6, 8, 1, true), jetMat);
  jet.rotation.x = Math.PI / 2;
  jet.position.set(0, -0.03, sections[0].z - 0.85);
  jet.visible = false;
  model.add(jet);
  rig.jetStream = jet;

  /* شبكة سحب خلفية + ضوء صغير */
  box(0.5, 0.04, 0.26, M.chrome, 0, deckAt(-1.2) + 0.02, -1.2);
  _boatNavLight(model, 0, deckAt(1.1) + 0.08, 1.1, 0xfff2cc);
}

/* ============================================================================
   9) أثر الاستيقاظ والرشاش
   ============================================================================ */
function _boatWakeTexture() {
  if (_boatWakeTex) return _boatWakeTex;
  const cnv = document.createElement('canvas');
  cnv.width = 128; cnv.height = 256;
  const g = cnv.getContext('2d');
  g.clearRect(0, 0, 128, 256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);
  /* رغوة متقطعة */
  for (let i = 0; i < 160; i++) {
    g.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.5).toFixed(2) + ')';
    g.fillRect(Math.random() * 128, Math.random() * 256, Math.random() * 6 + 2, Math.random() * 3 + 1);
  }
  /* تلاشٍ عند الحواف */
  const edge = g.createLinearGradient(0, 0, 128, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(0.3, 'rgba(0,0,0,1)');
  edge.addColorStop(0.7, 'rgba(0,0,0,1)');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = edge;
  g.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(cnv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  _boatWakeTex = tex;
  return tex;
}

function _boatMakeSpray(max) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3);
  for (let i = 0; i < max; i++) pos[i * 3 + 1] = -999;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xeaf6ff, size: 0.2, transparent: true, opacity: 0.85, depthWrite: false,
    map: _boatSprayTexture(), alphaTest: 0.01
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return { pts, geo, pos, mat, max, life: new Float32Array(max), vel: new Float32Array(max * 3), cursor: 0, acc: 0 };
}

/* رقاقة رشّ دائرية ناعمة (بدل المربعات الافتراضية) */
function _boatSprayTexture() {
  if (_boatSprayTex) return _boatSprayTex;
  const cnv = document.createElement('canvas');
  cnv.width = 32; cnv.height = 32;
  const g = cnv.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(cnv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  _boatSprayTex = tex;
  return tex;
}

function _boatEmitSpray(spray, x, y, z, count, dirX, dirZ, power) {
  for (let n = 0; n < count; n++) {
    const i = spray.cursor;
    spray.cursor = (spray.cursor + 1) % spray.max;
    spray.life[i] = _boatRand(0.35, 0.8);
    spray.pos[i * 3] = x + _boatRand(-0.2, 0.2);
    spray.pos[i * 3 + 1] = y + _boatRand(0, 0.1);
    spray.pos[i * 3 + 2] = z + _boatRand(-0.2, 0.2);
    const sp = _boatRand(0.8, 2.4) * power;
    spray.vel[i * 3] = dirX * sp + _boatRand(-0.5, 0.5);
    spray.vel[i * 3 + 1] = _boatRand(0.9, 2.2) * power;
    spray.vel[i * 3 + 2] = dirZ * sp + _boatRand(-0.5, 0.5);
  }
}

function _boatUpdateSpray(spray, dt) {
  let any = false;
  for (let i = 0; i < spray.max; i++) {
    if (spray.life[i] <= 0) continue;
    any = true;
    spray.life[i] -= dt;
    if (spray.life[i] <= 0) { spray.pos[i * 3 + 1] = -999; continue; }
    spray.vel[i * 3 + 1] -= 7.5 * dt;
    spray.pos[i * 3] += spray.vel[i * 3] * dt;
    spray.pos[i * 3 + 1] += spray.vel[i * 3 + 1] * dt;
    spray.pos[i * 3 + 2] += spray.vel[i * 3 + 2] * dt;
  }
  if (any) spray.geo.attributes.position.needsUpdate = true;
}

/* تحريك أجزاء القارب (مروحة، علم، رادار، فوهة…) */
function _boatAnimateRig(boat, dt, steer, throttle, sf, t) {
  const rig = boat.rig;
  if (!rig) return;
  for (const pr of rig.props) pr.rotation.z += (0.5 + Math.abs(boat.speed) * 1.4) * dt * 4;
  if (rig.radar) rig.radar.rotation.y += dt * 0.9;
  if (rig.flag) {
    rig.flag.rotation.y = Math.sin(t * 3.2 + boat._phase) * 0.4;
    rig.flag.rotation.z = Math.sin(t * 4.1 + boat._phase) * 0.08;
  }
  if (rig.nozzle) rig.nozzle.rotation.y = _boatDamp(rig.nozzle.rotation.y, -steer * 0.35, 8, dt);
  if (rig.handlebar) rig.handlebar.rotation.y = _boatDamp(rig.handlebar.rotation.y, -steer * 0.3, 8, dt);
  if (rig.wakeMat) rig.wakeMat.opacity = _boatDamp(rig.wakeMat.opacity, sf * 0.5, 3, dt);
  for (const w of rig.wakeMeshes) w.scale.z = _boatDamp(w.scale.z, 0.55 + sf * 0.9, 3, dt);
  if (rig.jetStream) {
    const on = throttle > 0 && Math.abs(boat.speed) > 1.5;
    rig.jetStream.visible = on;
    if (on) {
      rig.jetStream.scale.z = 0.6 + sf;
      rig.jetStream.material.opacity = 0.2 + sf * 0.3;
    }
  }
}

/* خطوة الرشاش: توليد عند القيادة + تحديث دائم حتى تتلاشى الجزيئات */
function _boatSprayStep(boat, dt, sf, emit) {
  const rig = boat.rig;
  if (!rig || !rig.spray) return;
  const spray = rig.spray;
  // الجزيئات بإحداثيات العالم، لذا تُضاف للمشهد (وليس لمجموعة القارب)
  if (!spray.pts.parent && boat.group.parent) boat.group.parent.add(spray.pts);
  if (emit && sf > 0.1) {
    const p = boat.group.position;
    const f = _boatForward(boat);
    const sideX = Math.cos(boat.heading), sideZ = -Math.sin(boat.heading); // +X المحلي = يسار
    const stern = rig.sternZ || -2;
    const bx = p.x + f.x * stern, bz = p.z + f.z * stern;
    spray.acc = (spray.acc || 0) + dt * (boat.spec.sprayRate || 20) * sf;
    let n = Math.floor(spray.acc);
    if (n > 0) {
      spray.acc -= n;
      n = Math.min(n, 4);
      const pw = 0.6 + sf;
      _boatEmitSpray(spray, bx + sideX * 0.6, p.y + 0.02, bz + sideZ * 0.6, n, sideX * 0.9 - f.x * 0.3, sideZ * 0.9 - f.z * 0.3, pw);
      _boatEmitSpray(spray, bx - sideX * 0.6, p.y + 0.02, bz - sideZ * 0.6, n, -sideX * 0.9 - f.x * 0.3, -sideZ * 0.9 - f.z * 0.3, pw);
    }
  }
  _boatUpdateSpray(spray, dt);
}

/* ============================================================================
   10) فيزياء القيادة على الماء
   ============================================================================ */
function updateBoatDrive(dt) {
  const st = _boatState();
  if (!st || !st.currentCar) return;
  const boat = st.currentCar;
  if (!boat.isBoat) return;
  const spec = boat.spec || BOAT_SPECS[boat.boatKind] || BOAT_SPECS.speedboat;
  const input = (typeof inputVec === 'function') ? inputVec() : { fwd: 0, str: 0 };
  const throttle = input.fwd, steer = input.str;
  const keys = st.keys || {};
  const t = st.elapsed || 0;

  /* ---------- نيترو (نفس واجهة السيارة) ---------- */
  const boost = (keys['ShiftLeft'] || keys['ShiftRight']) && st.nitro > 0 && throttle > 0;
  st.nitroActive = boost;
  if (boost) st.nitro = Math.max(0, st.nitro - 32 * dt);
  else st.nitro = Math.min(100, st.nitro + 3.2 * dt);

  /* ---------- السرعة ---------- */
  const maxF = spec.maxSpeed + (boost ? 8 : 0);
  const chMul = (typeof CHARACTERS !== 'undefined' && CHARACTERS[st.character]) ? (CHARACTERS[st.character].carMul || 1) : 1;
  if (throttle > 0) boat.speed += spec.accel * throttle * dt * (boost ? 1.5 : 1) * chMul;
  else if (throttle < 0) {
    if (boat.speed > 0.5) boat.speed -= 26 * dt;            // فرملة
    else boat.speed += spec.accel * 0.5 * throttle * dt;    // رجوع
  }
  if (keys['Space']) boat.speed -= boat.speed * 1.8 * dt;    // فرملة الماء
  boat.speed -= boat.speed * (spec.drag || 0.3) * dt;        // مقاومة الماء
  boat.speed = _boatClamp(boat.speed, -(spec.reverseMax || 6), maxF);
  if (Math.abs(boat.speed) < 0.04 && throttle === 0) boat.speed = 0;

  /* ---------- التوجيه ---------- */
  const turnFactor = boat.speed / (1 + Math.abs(boat.speed) * 0.16);
  boat.heading -= steer * turnFactor * spec.turn * 0.5 * dt;

  /* ---------- الحركة ---------- */
  const f = _boatForward(boat);
  const p = boat.group.position;
  const px = p.x, pz = p.z;
  p.x += f.x * boat.speed * dt;
  p.z += f.z * boat.speed * dt;

  /* منع الاقتراب من اليابسة: عمق أقل من الغاطس */
  if (_boatDepthAt(p.x, p.z) < spec.draft) {
    p.x = px; p.z = pz;
    boat.speed *= 0.45;
  }
  /* منع اختراق أرصفة الميناء */
  if (_boatHitsDock(p.x, p.z, spec)) {
    p.x = px; p.z = pz;
    boat.speed *= 0.3;
  }
  /* تصادم قارب-قارب */
  if (st.cars) {
    for (const other of st.cars) {
      if (other === boat || !other.isBoat) continue;
      const op = other.group.position;
      const dx = p.x - op.x, dz = p.z - op.z, d = Math.hypot(dx, dz);
      const minD = (spec.collideR || 1.4) + ((other.spec && other.spec.collideR) || 1.2);
      if (d < minD && d > 0.01) {
        p.x = op.x + dx / d * minD;
        p.z = op.z + dz / d * minD;
        if (Math.abs(boat.speed) > 3) boat.speed *= 0.4;
      }
    }
  }
  _boatClampSail(p);

  /* ---------- الطفو والأمواج ---------- */
  const wave = _boatWaveAt(p.x, p.z, t);
  const sf = _boatClamp(Math.abs(boat.speed) / spec.maxSpeed, 0, 1);
  p.y = _boatWaterY() + wave + spec.planing * sf;

  /* ---------- الميلان والانحدار ---------- */
  const fw = _boatWaveAt(p.x + f.x * 1.6, p.z + f.z * 1.6, t);
  const bw = _boatWaveAt(p.x - f.x * 1.6, p.z - f.z * 1.6, t);
  const lx = Math.cos(boat.heading), lz = -Math.sin(boat.heading); // يسار محلي
  const lw = _boatWaveAt(p.x + lx * 1.2, p.z + lz * 1.2, t);
  const rw = _boatWaveAt(p.x - lx * 1.2, p.z - lz * 1.2, t);
  const pitchT = _boatClamp(-throttle * 0.075 * Math.min(1, Math.abs(boat.speed) / 8) + (bw - fw) * 0.6, -0.22, 0.18);
  const rollT = _boatClamp(steer * sf * spec.bank + (lw - rw) * 0.8, -0.45, 0.45);
  boat.pitch = _boatDamp(boat.pitch || 0, pitchT, 4.5, dt);
  boat.roll = _boatDamp(boat.roll || 0, rollT, 4.5, dt);
  if (boat.attitude) { boat.attitude.rotation.x = boat.pitch; boat.attitude.rotation.z = boat.roll; }

  boat.group.rotation.y = boat.heading;

  /* ---------- المؤثرات والصوت ---------- */
  _boatAnimateRig(boat, dt, steer, throttle, sf, t);
  _boatSprayStep(boat, dt, sf, true);

  /* ---------- مزامنة اللاعب المخفي (نفس ما تفعله updateCarDrive) ---------- */
  if (st.player && st.player.pos) {
    st.player.pos.copy(p);
    st.player.yaw = boat.heading;
  }
}

/* قارب مركون: طفو وأمواج + انزلاق قصير بعد الخروج أو الدفع */
function _updateParkedBoat(boat, dt) {
  const t = _boatTime();
  const spec = boat.spec || BOAT_SPECS.speedboat;
  let coast = boat._coast || 0;
  boat._coast = 0;
  if (Math.abs(coast) > 0.05) {
    const f = _boatForward(boat);
    const p = boat.group.position;
    const px = p.x, pz = p.z;
    p.x += f.x * coast * dt;
    p.z += f.z * coast * dt;
    if (_boatDepthAt(p.x, p.z) < spec.draft || _boatHitsDock(p.x, p.z, spec)) {
      p.x = px; p.z = pz; coast = 0;
    }
    coast -= coast * 1.8 * dt;
    boat.group.rotation.y = boat.heading;
  }
  const wave = _boatWaveAt(boat.group.position.x, boat.group.position.z, t);
  boat.group.position.y = _boatWaterY() + wave;
  boat.pitch = _boatDamp(boat.pitch || 0, Math.sin(t * 1.25 + boat._phase) * 0.016, 2.2, dt);
  boat.roll = _boatDamp(boat.roll || 0, Math.sin(t * 0.95 + boat._phase * 1.7) * 0.026, 2.2, dt);
  if (boat.attitude) { boat.attitude.rotation.x = boat.pitch; boat.attitude.rotation.z = boat.roll; }
  _boatAnimateRig(boat, dt, 0, 0, 0, t);
  _boatSprayStep(boat, dt, 0, false);
}

/* ============================================================================
   11) الموانئ والأرصفة
   ============================================================================ */
/* أول نصف قطر يتقاطع فيه قاع الأرض مع سطح الماء (حافة الشاطئ) */
function _boatShoreRadius(angle, waterY) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  let landSeen = false;
  for (let r = 90; r <= 280; r += 2) {
    const gy = _boatWorldY(dx * r, dz * r);
    if (gy >= waterY + 0.02) landSeen = true;
    else if (landSeen && gy < waterY - 0.06) return r;
  }
  return null;
}

function _boatDockAt(x, z) {
  for (const d of BOAT_DOCKS) {
    const dx = x - d.cx, dz = z - d.cz;
    const lx = dx * d.cos + dz * d.sin;
    const lz = -dx * d.sin + dz * d.cos;
    if (Math.abs(lx) <= d.hl && Math.abs(lz) <= d.hw) return d;
  }
  return null;
}

function _boatNearestDockPoint(x, z) {
  let best = null, bd = 1e9;
  for (const d of BOAT_DOCKS) {
    const dx = x - d.cx, dz = z - d.cz;
    const lx = dx * d.cos + dz * d.sin;
    const lz = -dx * d.sin + dz * d.cos;
    const cl = _boatClamp(lx, -d.hl + 0.4, d.hl - 0.4);
    const cw = _boatClamp(lz, -d.hw + 0.4, d.hw - 0.4);
    const wx = d.cx + cl * d.cos - cw * d.sin;
    const wz = d.cz + cl * d.sin + cw * d.cos;
    const dist = Math.hypot(wx - x, wz - z);
    if (dist < bd) { bd = dist; best = { x: wx, z: wz, y: d.y, dist }; }
  }
  return best;
}

function _boatHitsDock(x, z, spec) {
  const pad = ((spec && spec.collideR) || 1.4) * 0.7;
  for (const d of BOAT_DOCKS) {
    const dx = x - d.cx, dz = z - d.cz;
    const lx = dx * d.cos + dz * d.sin;
    const lz = -dx * d.sin + dz * d.cos;
    if (Math.abs(lx) <= d.hl + pad && Math.abs(lz) <= d.hw + pad) return true;
  }
  return false;
}

/* لافتة الميناء */
function _boatSignTexture(text) {
  const cnv = document.createElement('canvas');
  cnv.width = 256; cnv.height = 96;
  const g = cnv.getContext('2d');
  g.fillStyle = '#3b2a1a'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#c9a06a'; g.lineWidth = 5; g.strokeRect(6, 6, 244, 84);
  g.fillStyle = '#f2e3c6';
  g.font = 'bold 38px "Segoe UI", Tahoma, Arial';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.fillText(text, 128, 52);
  const tex = new THREE.CanvasTexture(cnv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* بناء رصيف واحد. يعيد بياناته أو null إن لم يوجد شاطئ */
function _buildPier(scene, angle) {
  const M = _boatMaterials();
  const waterY = _boatWaterY();
  const shore = _boatShoreRadius(angle, waterY);
  if (!shore) return null;
  const r0 = shore - 4, r1 = shore + 24;
  const walkY = waterY + 0.34;
  const dirX = Math.cos(angle), dirZ = Math.sin(angle);
  const yaw = Math.atan2(dirX, dirZ);
  const midR = (r0 + r1) / 2;
  const len = r1 - r0;
  const root = new THREE.Group();
  root.position.set(dirX * midR, walkY, dirZ * midR);
  root.rotation.y = yaw;
  scene.add(root);

  const toWorld = (lx, lz) => ({ x: dirX * (midR + lz) + dirZ * lx, z: dirZ * (midR + lz) - dirX * lx });

  /* قاعدة السطح + ألواح خشبية (InstancedMesh لتفادي آلاف الـ draw calls) */
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, len), M.dockWoodDark);
  base.position.y = -0.12;
  base.receiveShadow = true;
  root.add(base);

  const plankGeo = new THREE.BoxGeometry(2.4, 0.07, 0.34);
  const n = Math.max(1, Math.floor(len / 0.46));
  const planks = new THREE.InstancedMesh(plankGeo, M.dockWood, n);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    dummy.position.set(0, -0.035, -len / 2 + 0.25 + i * 0.46);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    planks.setMatrixAt(i, dummy.matrix);
  }
  planks.instanceMatrix.needsUpdate = true;
  planks.receiveShadow = true;
  root.add(planks);

  /* أعمدة الغرز حتى قاع البحر */
  for (let zl = -len / 2 + 1; zl <= len / 2; zl += 4) {
    for (const sx of [-1.05, 1.05]) {
      const wpos = toWorld(sx, zl);
      const gy = _boatWorldY(wpos.x, wpos.z);
      const h = Math.max(0.4, walkY - gy);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1, 8), M.dockWoodDark);
      post.position.set(sx, -h / 2, zl);
      post.scale.y = h;
      root.add(post);
    }
  }

  /* بولاردات (كلابات ربط) */
  for (let zl = -len / 2 + 3; zl < len / 2; zl += 5) {
    for (const sx of [-1.0, 1.0]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8), M.chrome);
      b.position.set(sx, 0.11, zl);
      root.add(b);
    }
  }

  /* مصباح في نهاية الرصيف */
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.6, 8), M.dockWoodDark);
  lampPole.position.set(1.0, 0.8, len / 2 - 0.5);
  root.add(lampPole);
  const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M.warmLight);
  lampHead.position.set(1.0, 1.66, len / 2 - 0.5);
  root.add(lampHead);

  /* لافتة عند مدخل الرصيف */
  const signTex = _boatSignTexture('مرفأ القوارب');
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.52), signMat);
  sign.position.set(-1.75, 0.62, -len / 2 + 1.2);
  sign.rotation.y = Math.PI;
  root.add(sign);
  [-0.55, 0.55].forEach(dx => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 6), M.dockWoodDark);
    post.position.set(-1.75 + dx, 0.2, -len / 2 + 1.22);
    root.add(post);
  });

  /* رأس الرصيف على شكل T */
  const headLen = 2.6, headWide = 6.4;
  const headZ = len / 2 + headLen / 2;
  const headBase = new THREE.Mesh(new THREE.BoxGeometry(headWide, 0.12, headLen), M.dockWoodDark);
  headBase.position.set(0, -0.12, headZ);
  headBase.receiveShadow = true;
  root.add(headBase);
  const headTop = new THREE.Mesh(new THREE.BoxGeometry(headWide, 0.07, headLen), M.dockWood);
  headTop.position.set(0, -0.035, headZ);
  headTop.receiveShadow = true;
  root.add(headTop);
  for (const hx of [-headWide / 2 + 0.35, headWide / 2 - 0.35]) {
    for (const hz of [-headLen / 2 + 0.25, headLen / 2 - 0.25]) {
      const wpos = toWorld(hx, headZ + hz);
      const gy = _boatWorldY(wpos.x, wpos.z);
      const h = Math.max(0.4, walkY - gy);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1, 8), M.dockWoodDark);
      post.position.set(hx, -h / 2, headZ + hz);
      post.scale.y = h;
      root.add(post);
    }
  }

  /* عوّامات عند مدخل الميناء */
  for (let i = 0; i < 3; i++) {
    const r = r1 + 8 + i * 3.5, off = (i - 1) * 5;
    const wpos = toWorld(off, r - midR);
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), i % 2 ? M.navRed : M.navGreen);
    buoy.position.set(wpos.x, waterY + 0.2, wpos.z);
    scene.add(buoy);
    const bpost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), M.dark);
    bpost.position.set(wpos.x, waterY + 0.55, wpos.z);
    scene.add(bpost);
  }

  /* تسجيل الرصيف للمشي عليه (يقرأه updatePlayerFoot الملفوف) */
  const mainDock = { cx: dirX * midR, cz: dirZ * midR, cos: dirX, sin: dirZ, hl: len / 2, hw: 1.2, y: walkY };
  BOAT_DOCKS.push(mainDock);
  const headDock = { cx: dirX * (midR + headZ), cz: dirZ * (midR + headZ), cos: dirX, sin: dirZ, hl: headLen / 2, hw: headWide / 2, y: walkY };

  BOAT_DOCKS.push(headDock);
  return { shore, dirX, dirZ, yaw, waterY, walkY, r0, r1, headZ, mainDock };
}

/* بناء ميناء كامل: رصيف + قوارب راسية */
function _buildHarbor(scene, angle, hIdx) {
  const pier = _buildPier(scene, angle);
  if (!pier) return [];
  const st = _boatState();
  if (!st) return [];
  const made = [];
  const { dirX, dirZ, yaw, shore } = pier;

  /* يضع قاربًا على مسافة r من المركز وبإزاحة جانبية lateral (موجب = يسار الاتجاه) */
  const put = (kind, r, lateral, headingOff, color) => {
    const spec = BOAT_SPECS[kind];
    if (!spec) return null;
    let rr = r;
    for (let i = 0; i < 14; i++) {
      const x = dirX * rr + dirZ * lateral;
      const z = dirZ * rr - dirX * lateral;
      if (_boatDepthAt(x, z) >= spec.draft + 0.12) break;
      rr += 1.2;
    }
    const x = dirX * rr + dirZ * lateral;
    const z = dirZ * rr - dirX * lateral;
    if (_boatDepthAt(x, z) < spec.draft + 0.08) return null;
    const boat = makeBoat(kind, color);
    boat.group.position.set(x, _boatWaterY() + _boatWaveAt(x, z, 0), z);
    boat.heading = yaw + (headingOff || 0);
    boat.group.rotation.y = boat.heading;
    scene.add(boat.group);
    if (st.cars) st.cars.push(boat);
    made.push(boat);
    return boat;
  };

  if (hIdx === 0) {
    put('speedboat', shore + 9, 2.65, 0, 0xd23c2f);
    put('jetski', shore + 14, -2.25, Math.PI, 0xf5b921);
    put('yacht', shore + 28.5, 0, Math.PI / 2, 0xf4f7fa);
  } else {
    put('speedboat', shore + 10, -2.7, Math.PI, 0x1d6fd6);
    put('jetski', shore + 15, 2.1, 0, 0x22d3ee);
    put('yacht', shore + 18.5, 3.25, 0, 0xf4f7fa);
  }
  return made;
}

/* نقطة الدخول العامة: توليد الموانئ في العالم المائي الحالي */
function spawnBoatHarbors(scene) {
  const st = _boatState();
  if (!st || !scene || typeof THREE === 'undefined') return [];
  if (!_boatHasWater()) return [];
  const made = [];
  BOAT_HARBOR_ANGLES.forEach((ang, i) => {
    const list = _buildHarbor(scene, ang, i);
    if (list) made.push(...list);
  });
  return made;
}

/* ============================================================================
   12) مساعدات الواجهة: ركوب/خروج/كاميرا
   ============================================================================ */
function boatEnterToast(car) {
  if (!car || !car.isBoat) return null;
  const tips = {
    speedboat: 'قارب سريع! W للتسريع وA/D للانعطاف — Shift نيترو',
    yacht: 'يخت فاخر! قيادة هادئة وميلان أنيق مع الانعطاف',
    jetski: 'دراجة مائية! خفيفة وسريعة — احترس من الارتداد على الأمواج'
  };
  return tips[car.boatKind] || 'قارب جاهز — انطلق!';
}

function boatCameraDistance(car, base) {
  const b = (typeof base === 'number') ? base : 10;
  return b + ((car && car.spec && car.spec.camBonus) || 0);
}

/* قبل الخروج: تثبيت القارب على الماء وتصفير الميل */
function prepareBoatExit(boat) {
  if (!boat || !boat.isBoat) return;
  boat.speed = 0;
  boat.pitch = 0;
  boat.roll = 0;
  if (boat.attitude) boat.attitude.rotation.set(0, 0, 0);
  const p = boat.group.position;
  p.y = _boatWaterY() + _boatWaveAt(p.x, p.z, _boatTime());
  const st = _boatState();
  if (st) st.nitroActive = false;
}

/* عند الخروج وسط الماء: إنزال اللاعب على أقرب رصيف أو شاطئ جاف */
function _boatFindShoreNear(x, z) {
  const waterY = _boatWaterY();
  for (let r = 0; r <= 160; r += 3) {
    const count = r === 0 ? 1 : Math.max(8, Math.round(r * 0.7));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (Math.hypot(px, pz) > BOAT_SAIL_BOUND) continue;
      const gy = _boatWorldY(px, pz);
      if (gy >= waterY + 0.02) return { x: px, y: gy, z: pz };
    }
  }
  return null;
}

function _boatPlacePlayerAfterExit() {
  const st = _boatState();
  if (!st || !st.player) return;
  const P = st.player, p = P.pos;
  const waterY = _boatWaterY();
  const gy = _boatWorldY(p.x, p.z);
  if (gy > waterY - 0.05) return; // اليابسة أعلى من الماء: لا حاجة لنقل اللاعب

  /* 1) أقرب نقطة على رصيف الميناء */
  const dock = _boatNearestDockPoint(p.x, p.z);
  if (dock && dock.dist < 60) {
    p.set(dock.x, dock.y + 0.02, dock.z);
    P.grounded = true; P.vy = 0;
    if (typeof showToast === 'function') showToast('رسوت بالقارب — عد للرصيف للمتابعة');
    return;
  }
  /* 2) أقرب شاطئ جاف */
  const found = _boatFindShoreNear(p.x, p.z);
  if (found) {
    p.set(found.x, found.y, found.z);
    P.grounded = true; P.vy = 0;
    if (typeof collideCircle === 'function') collideCircle(p, 0.5);
    p.y = _boatWorldY(p.x, p.z);
    if (typeof showToast === 'function') showToast('خرجت على الشاطئ');
    return;
  }
  /* 3) ملاذ أخير: نقطة ظهور العالم */
  try {
    const th = THEMES[st.themeKey];
    if (th && th.spawn) { p.set(th.spawn[0], 0, th.spawn[1]); p.y = _boatWorldY(p.x, p.z); P.grounded = true; }
  } catch (e) {}
}

/* ============================================================================
   13) التركيب: لفّ دوال اللعبة الأصلية دون تعديلها
   ============================================================================ */
function installBoatDrive() {
  if (typeof updateCarDrive !== 'function') return false;
  if (updateCarDrive._boatWrapped) return true;
  const base = updateCarDrive;
  updateCarDrive = function (dt) {
    const st = _boatState();
    const car = st && st.currentCar;
    if (car && car.isBoat) { updateBoatDrive(dt); return; }
    return base.apply(this, arguments);
  };
  updateCarDrive._boatWrapped = true;
  updateCarDrive._boatBase = base;
  return true;
}

function installBoatParkedUpdate() {
  if (typeof updateParkedCoast !== 'function') return false;
  if (updateParkedCoast._boatWrapped) return true;
  const base = updateParkedCoast;
  updateParkedCoast = function (dt) {
    const st = _boatState();
    const boats = [];
    if (st && st.cars) {
      for (const car of st.cars) {
        if (car.isBoat && car !== st.currentCar) {
          car._coast = car.speed || 0;
          car.speed = 0; // حتى تتجاهلها الحلقة الأصلية
          boats.push(car);
        }
      }
    }
    const r = base.apply(this, arguments);
    for (const b of boats) _updateParkedBoat(b, dt);
    return r;
  };
  updateParkedCoast._boatWrapped = true;
  updateParkedCoast._boatBase = base;
  return true;
}

function installBoatDockWalk() {
  if (typeof updatePlayerFoot !== 'function' || typeof clampToWorld !== 'function') return false;
  if (updatePlayerFoot._boatDockWrapped) return true;

  if (!clampToWorld._boatWrapped) {
    const baseClamp = clampToWorld;
    clampToWorld = function (pos) {
      if (_boatWalkFree) {
        const d = Math.hypot(pos.x, pos.z);
        if (d > BOAT_SAIL_BOUND) { pos.x *= BOAT_SAIL_BOUND / d; pos.z *= BOAT_SAIL_BOUND / d; }
        return;
      }
      return baseClamp.apply(this, arguments);
    };
    clampToWorld._boatWrapped = true;
    clampToWorld._boatBase = baseClamp;
  }

  const baseFoot = updatePlayerFoot;
  updatePlayerFoot = function (dt) {
    const st = _boatState();
    const P = st && st.player;
    _boatWalkFree = !!(P && _boatDockAt(P.pos.x, P.pos.z));
    try {
      return baseFoot.apply(this, arguments);
    } finally {
      _boatWalkFree = false;
      if (P) {
        const d = _boatDockAt(P.pos.x, P.pos.z);
        if (d && P.pos.y < d.y + 0.06) {
          P.pos.y = d.y;
          P.vy = 0;
          P.grounded = true;
        }
      }
    }
  };
  updatePlayerFoot._boatDockWrapped = true;
  updatePlayerFoot._boatDockBase = baseFoot;
  return true;
}

function installBoatToggle() {
  if (typeof toggleCar !== 'function') return false;
  if (toggleCar._boatWrapped) return true;
  const base = toggleCar;
  toggleCar = function () {
    const st = _boatState();
    const before = st && st.currentCar;
    const wasBoat = !!(before && before.isBoat);
    const r = base.apply(this, arguments);
    if (wasBoat) {
      prepareBoatExit(before);
      _boatPlacePlayerAfterExit();
    } else if (st && st.currentCar && st.currentCar.isBoat) {
      const boat = st.currentCar;
      st.camDist = boatCameraDistance(boat, st.camDist);
      if (typeof showToast === 'function') showToast(boatEnterToast(boat));
    }
    return r;
  };
  toggleCar._boatWrapped = true;
  toggleCar._boatBase = base;
  return true;
}

function installBoatPrompt() {
  if (typeof updatePrompt !== 'function') return false;
  if (updatePrompt._boatWrapped) return true;
  const base = updatePrompt;
  updatePrompt = function () {
    const r = base.apply(this, arguments);
    const st = _boatState();
    if (st && st.nearestCar && st.nearestCar.isBoat && !st.currentCar) {
      const pr = (typeof $ === 'function') ? $('#prompt') : document.getElementById('prompt');
      if (pr && !pr.hidden && st._boatPromptFor !== st.nearestCar) {
        st._boatPromptFor = st.nearestCar;
        pr.innerHTML = (typeof isTouch !== 'undefined' && isTouch)
          ? 'اضغط زر «سيارة» لركوب القارب'
          : '<kbd>E</kbd>ركوب القارب';
      }
    } else if (st) {
      st._boatPromptFor = null;
    }
    return r;
  };
  updatePrompt._boatWrapped = true;
  updatePrompt._boatBase = base;
  return true;
}

function installBoatWorldSpawn() {
  if (typeof buildWorld !== 'function') return false;
  if (buildWorld._boatWrapped) return true;
  const base = buildWorld;
  buildWorld = function (themeKey) {
    BOAT_DOCKS.length = 0;
    _boatWaterLevel = null;
    const r = base.apply(this, arguments);
    try {
      const st = _boatState();
      if (st && st.scene) spawnBoatHarbors(st.scene);
    } catch (e) {
      console.warn('42-boats: تعذّر إنشاء الموانئ', e);
    }
    return r;
  };
  buildWorld._boatWrapped = true;
  buildWorld._boatBase = base;
  return true;
}

/* التركيب الكامل. يُعاد كائن بالحالة لكل جزء */
function installBoatSystem() {
  if (_boatInstalled) return true;
  _boatInstalled = true;
  const result = {
    drive: installBoatDrive(),
    parked: installBoatParkedUpdate(),
    dockWalk: installBoatDockWalk(),
    toggle: installBoatToggle(),
    prompt: installBoatPrompt(),
    world: installBoatWorldSpawn()
  };
  /* إن كان العالم المائي مبنيًا مسبقًا (لصق الملف بعد الإقلاع) نضيف الموانئ فورًا */
  try {
    const st = _boatState();
    if (st && st.scene && st.built && _boatHasWater() && BOAT_DOCKS.length === 0) spawnBoatHarbors(st.scene);
  } catch (e) {}
  return result;
}

/* ============================================================================
   14) التصدير (يعمل داخل الوحدة أو كسكريبت مستقل)
   ============================================================================ */
const BoatVehicles = {
  version: 1,
  specs: BOAT_SPECS,
  makeBoat,
  spawnBoatHarbors,
  updateBoatDrive,
  installBoatSystem,
  boatEnterToast,
  boatCameraDistance,
  prepareBoatExit,
  BOAT_DOCKS
};
if (typeof window !== 'undefined') window.BoatVehicles = BoatVehicles;

/* تفعيل تلقائي إن كان الملف ملصوقًا داخل نفس نطاق دوال اللعبة */
if (typeof updateCarDrive === 'function') installBoatSystem();
