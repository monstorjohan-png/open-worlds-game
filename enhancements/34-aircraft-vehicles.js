/* ============================================================================
   34-aircraft-vehicles.js
   مركبات جوية جديدة لموقع «العوالم المفتوحة» (Three.js)
   ----------------------------------------------------------------------------
   المحتوى:
     • طائرة نفاثة (jet)        — جناحان مرتدان، محركان نفاثان، عجلات هبوط تُطوى،
                                  أسطح تحكم متحركة (جنيحات/دفة/رافع)، لهب عادم.
     • مروحية (helicopter)     — دوار رئيسي 4 شفرات + دوار ذيل يدوران، زلاجات،
                                  أجنحة صغيرة وحاضنات، كشاف.
     • دراجة هوفر (hoverbike)  — حلقتان للحوم مع مراوح تدور وأقراص متوهجة، عادم خلفي.
     • سفينة فضاء (spaceship)  — محركات دافعة متوهجة، أجنحة + زعانف، أرجل هبوط تُطوى.
     • دبابة (tank)            — برج يدور مع الكاميرا، مدفع يرتفع/ينخفض، جنازير
                                  وبكرات تدور.

   الخصائص لكل مركبة (AIRCRAFT_SPECS): السرعة القصوى، التسارع، الإقلاع، الارتفاع…
   دالة الطيران updateAircraftDrive تدعم: رفع بالمسافة، هبوط، تحويم، ميلان وانحدار.

   ============================================================================
   ملاحظات الدمج الدقيقة مع index.html (لا تعدّل هذا الملف index.html بنفسه)
   ============================================================================
   1) الموضع: الصق محتوى هذا الملف داخل <script type="module"> في index.html
      (الوحدة تبدأ حوالي السطر 635) بعد تعريف updateCarDrive (حوالي 2980)
      وقبل animate. الملف بلا imports ويعتمد على THREE وstate وgroundY
      وclampToWorld وcollideCircle وcarForward وinputVec الموجودة هناك.

   2) إضافة المركبات للعالم: داخل buildWorld وبعد كتلة «parked drivable cars»
      (حوالي 2540–2565) أضف سطرًا واحدًا:
          spawnAircraftVehicles(scene);
      أو بمجموعة مخصصة: spawnAircraftVehicles(scene, [{kind:'jet'},{kind:'helicopter'}]);

   3) القيادة/الطيران: آخر الملف يفعّل installAircraftDrive() تلقائيًا إن كان
      في نفس النطاق. هذه الدالة «تلفّ» updateCarDrive الأصلية: إذا كانت المركبة
      الحالية تحمل خاصية vehicleKind تعمل فيزياء الطيران بدل فيزياء السيارة،
      وإلا تُنفَّذ الدالة الأصلية كما هي. بديل يدوي (سطران في updateCarDrive):
          const car = state.currentCar;
          if (car.vehicleKind) { updateAircraftDrive(dt); return; }

   4) toggleCar (حوالي 3046):
      • عند الخروج، أضف أول سطر داخل فرع الخروج:  prepareAircraftExit(car);
        (يُعيد الطائرة للأرض ويصفّر الميلان والنيترو)
      • عند الدخول، بعد state.camDist = CAM_DISTANCES_CAR[...] أضف:
          state.camDist = aircraftCameraDistance(car, state.camDist);
      • رسالة الدخول: استبدل showToast(...) بــ:
          showToast(aircraftEnterToast(car) || 'انطلق! WASD للقيادة');

   5) updateParkedCoast (حوالي 3034): الطائرات غير المركوبة تُدار كسيارات
      مركونة. إن أردت تجاهلها تمامًا أضف في أول الحلقة:
          if (car.vehicleKind) continue;
      لكن إن تركتها فلا تخرج من طائرة محلقة قبل تصفير altitude (يفعلها
      prepareAircraftExit تلقائيًا).

   6) الكاميرا: لا تحتاج تعديلًا. updateCamera يتبع car.group.position
      وcarForward، لذلك الطيران يعمل مباشرة.
      aircraftCameraDistance تضيف مسافة حسب نوع المركبة (camDistBonus).
      تحسين اختياري لمنظور «غطاء المحرك» (camMode===2): الكاميرا الحالية عند
      f.x*0.4 وارتفاع 1.32 قد تدخل داخل جسم الطائرة الطويل. داخل updateCamera
      (حوالي 3230) استبدل كتلة desired بـ:
        const isAir = inCar && state.currentCar.vehicleKind;
        const ahead = isAir ? 2.6 : 0.4;
        const eyeY  = isAir ? 1.75 : 1.32;
        const desired = _v1.set(target.x + f.x * ahead, target.y + eyeY, target.z + f.z * ahead);

   7) الأصوات: updateAircraftDrive تنادي AudioSys.setEngine بنفس واجهة
      السيارة داخل try/catch، فلا يتعطل شيء لو غاب الصوت.

   8) جمع الجواهر من الجو يعمل تلقائيًا لأن updateGems يقيس المسافة الأفقية
      (x,z) فقط.

   ملاحظة تقنية: state.colliders لا تحفظ ارتفاع المباني، لذا تتجنب المركبة
   الاصطدام عندما يتجاوز altitude «ارتفاع أمان» حسب نوع العالم (انظر
   _airBuildingClearance). عدّل الأرقام هناك إذا رغبت بدقة أكبر.
   ============================================================================ */

/* ============================================================================
   1) مواصفات المركبات — كل الأرقام قابلة للضبط
   ============================================================================ */
const AIRCRAFT_SPECS = {
  jet: {
    label: 'طائرة نفاثة',
    color: 0x9fb4c8, accent: 0x334155,
    maxSpeed: 64, accel: 26, reverseMax: 8,
    takeoffSpeed: 16, stallSpeed: 9,      // تبدأ الرفع بعد 16، تنزل إن قلت السرعة عن 9
    climbRate: 13, diveRate: 12, maxAltitude: 82,
    hover: false, hoverDescent: 3.2,       // انزلاق هبوطي عند ترك المسافة
    airTurn: 1.05, groundTurnMul: 0.9, yawInPlace: false,
    rollMul: 1.0, camDistBonus: 3, collideR: 2.2,
    shadowW: 5.4, shadowL: 6.6
  },
  helicopter: {
    label: 'مروحية',
    color: 0x2f6b4f, accent: 0x1f2937,
    maxSpeed: 36, accel: 11, reverseMax: 6,
    takeoffSpeed: 0, stallSpeed: 0,       // إقلاع عمودي
    climbRate: 9, diveRate: 8, maxAltitude: 55,
    hover: true, hoverDescent: 0.4,        // تحويم شبه ثابت
    airTurn: 1.5, groundTurnMul: 0.95, yawInPlace: true,
    rollMul: 0.45, camDistBonus: 4, collideR: 1.9,
    shadowW: 3.4, shadowL: 4.6
  },
  hoverbike: {
    label: 'دراجة هوفر',
    color: 0xd4682a, accent: 0x111827,
    maxSpeed: 46, accel: 20, reverseMax: 8,
    takeoffSpeed: 0, stallSpeed: 0,
    climbRate: 8, diveRate: 9, maxAltitude: 30,
    hover: true, hoverDescent: 0.3,
    airTurn: 1.35, groundTurnMul: 1.1, yawInPlace: true,
    rollMul: 0.8, camDistBonus: 2, collideR: 1.2,
    shadowW: 1.6, shadowL: 2.8
  },
  spaceship: {
    label: 'سفينة فضاء',
    color: 0xe8eef5, accent: 0x0f172a,
    maxSpeed: 78, accel: 32, reverseMax: 10,
    takeoffSpeed: 11, stallSpeed: 6,
    climbRate: 17, diveRate: 14, maxAltitude: 110,
    hover: false, hoverDescent: 2.4,
    airTurn: 1.0, groundTurnMul: 0.85, yawInPlace: false,
    rollMul: 0.9, camDistBonus: 5, collideR: 2.5,
    shadowW: 6.2, shadowL: 7.4
  },
  tank: {
    label: 'دبابة',
    color: 0x6b7c4a, accent: 0x37401f,
    maxSpeed: 15, accel: 7, reverseMax: 6,
    takeoffSpeed: Infinity, stallSpeed: 0,
    climbRate: 0, diveRate: 0, maxAltitude: 0,   // لا تطير
    hover: false, hoverDescent: 0,
    airTurn: 0.7, groundTurnMul: 0.4, yawInPlace: true,
    rollMul: 0, camDistBonus: 2, collideR: 2.3, isTank: true,
    shadowW: 3.0, shadowL: 4.4
  }
};

/* ============================================================================
   2) أدوات مساعدة عامة (بدائل آمنة حتى لو عُرض الملف وحده)
   ============================================================================ */
function _airState() {
  try { if (typeof state !== 'undefined' && state) return state; } catch (e) {}
  if (typeof window !== 'undefined' && window.state) return window.state;
  return null;
}
const _airV = (typeof THREE !== 'undefined') ? new THREE.Vector3() : null;
const _airClamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const _airLerp = (a, b, t) => a + (b - a) * t;
const _airDamp = (a, b, lambda, dt) => _airLerp(a, b, 1 - Math.exp(-lambda * dt));
function _airNormAngle(a) {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}
function _airGroundY(x, z) { return (typeof groundY === 'function') ? groundY(x, z) : 0; }
function _airForward(car) {
  return (typeof carForward === 'function') ? carForward(car)
    : { x: Math.sin(car.heading), z: Math.cos(car.heading) };
}

/* ارتفاع الأمان فوق المباني: state.colliders بلا ارتفاعات، لذا نقدّر حسب نوع العالم */
function _airBuildingClearance() {
  const st = _airState();
  let mode = 'city';
  try { if (st && typeof THEMES !== 'undefined' && THEMES[st.themeKey]) mode = THEMES[st.themeKey].buildingMode || 'city'; } catch (e) {}
  if (mode === 'night') return 82;     // أبراج ليلية حتى ~80
  if (mode === 'city') return 60;      // أبراج مدينة حتى ~58
  if (mode === 'island') return 10;    // مبانٍ منخفضة
  if (mode === 'desert') return 14;
  return 30;                          // عوالم مخصصة/غريبة: تقدير وسطي
}

/* مواد مشتركة بين كل المركبات الجوية (تُبنى مرة واحدة) */
let _airMatsCache = null;
function _airMaterials() {
  if (_airMatsCache) return _airMatsCache;
  const M = {
    glass: (typeof glassMatShared !== 'undefined' && glassMatShared) || new THREE.MeshStandardMaterial({ color: 0x182635, metalness: 0.85, roughness: 0.18 }),
    tire: (typeof tireMatShared !== 'undefined' && tireMatShared) || new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.92 }),
    hub: (typeof hubMatShared !== 'undefined' && hubMatShared) || new THREE.MeshStandardMaterial({ color: 0xb9c2cf, metalness: 0.8, roughness: 0.35 }),
    head: (typeof headlightMatShared !== 'undefined' && headlightMatShared) || new THREE.MeshStandardMaterial({ color: 0xfff6cf, emissive: 0xffedb5, emissiveIntensity: 1.6, roughness: 0.3 }),
    tail: (typeof taillightMatShared !== 'undefined' && taillightMatShared) || new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 1.1, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.45, roughness: 0.55 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd9e0ea, metalness: 0.95, roughness: 0.22 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.7, roughness: 0.4 })
  };
  _airMatsCache = M;
  return M;
}

/* ظل ناعم أسفل المركبة (نفس فكرة ظل السيارات، مع إعادة استخدامه إن وُجد) */
let _airBlobCache = null;
function _airBlobMaterial() {
  if (typeof makeCar === 'function' && makeCar._blobMat) return makeCar._blobMat;
  if (_airBlobCache) return _airBlobCache;
  const cnv = document.createElement('canvas'); cnv.width = 128; cnv.height = 256;
  const ctx = cnv.getContext('2d');
  ctx.save(); ctx.translate(64, 128); ctx.scale(0.48, 1);
  const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 118);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)'); grad.addColorStop(0.65, 'rgba(0,0,0,0.34)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  _airBlobCache = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cnv), transparent: true, depthWrite: false });
  return _airBlobCache;
}

/* ============================================================================
   3) مصنع المركبات: makeAircraftVehicle(kind, color)
   يرجع كائنًا بنفس واجهة سيارة makeCar الأساسية + خصائص طيران:
   {group, attitude, type, vehicleKind, spec, speed, heading, maxSpeed, accel,
    wheels, frontPivots, altitude, vy, pitch, roll, gearT, rig, thrusters, flames}
   ============================================================================ */
function makeAircraftVehicle(kind, color) {
  if (typeof THREE === 'undefined') throw new Error('34-aircraft-vehicles: THREE غير متاح — الصق الملف داخل وحدة اللعبة.');
  kind = AIRCRAFT_SPECS[kind] ? kind : 'jet';
  const spec = AIRCRAFT_SPECS[kind];
  const M = _airMaterials();

  /* جذر (yaw) ← ميلان/انحدار ← الموديل. فصل الطبقات يمنع تداخل دوران الكاميرا مع الميل */
  const g = new THREE.Group();
  const attitude = new THREE.Group();
  const model = new THREE.Group();
  g.add(attitude); attitude.add(model);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: color != null ? color : spec.color,
    metalness: spec.isTank ? 0.3 : 0.55,
    roughness: spec.isTank ? 0.62 : 0.32
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, metalness: 0.5, roughness: 0.35 });
  const tailMat = M.tail.clone(); // نسخة خاصة لكل مركبة (أضواء خلفية)

  /* حصيلة الأجزاء المتحركة التي تقرأها updateAircraftRig */
  const rig = {
    wheels: [], frontPivots: [], gearPivots: [],
    fans: [], hoverGlows: [], navLights: [], blurDiscs: [],
    controlSurfaces: {}, mainRotor: null, tailRotor: null,
    turret: null, barrel: null
  };
  const thrusters = [];  // {mat, phase} — مواد توهج يحرّكها الدفع
  const flames = [];     // {mesh, phase} — ألسنة لهب تتمدد مع الدفع

  /* ---------- أدوات بناء محلية ---------- */
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx;
    if (o.ry) m.rotation.y = o.ry;
    if (o.rz) m.rotation.z = o.rz;
    if (o.sx !== undefined || o.sy !== undefined || o.sz !== undefined) {
      m.scale.set(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy, o.sz === undefined ? 1 : o.sz);
    }
    if (o.noShadow) m.userData.noShadow = true;
    (o.parent || model).add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, o) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
  const cyl = (rt, rb, len, mat, x, y, z, o = {}) => add(new THREE.CylinderGeometry(rt, rb, len, o.seg || 14), mat, x, y, z, o);
  const sph = (r, mat, x, y, z, o = {}) => add(new THREE.SphereGeometry(r, o.seg || 14, o.seg2 || 10), mat, x, y, z, o);
  const cone = (r, h, mat, x, y, z, o = {}) => add(new THREE.ConeGeometry(r, h, o.seg || 14), mat, x, y, z, o);
  const torus = (r, tube, mat, x, y, z, o = {}) => add(new THREE.TorusGeometry(r, tube, o.seg2 || 8, o.seg || 20, o.arc || Math.PI * 2), mat, x, y, z, o);

  /* جناح مسحوب من مقطع: النقاط [امتداد، وتر]، السماكة على المحور Y */
  const wingMesh = (pts, thick, mat, sign = 1) => {
    const shape = new THREE.Shape();
    pts.forEach((pt, i) => {
      const x = pt[0] * sign, y = pt[1];
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    });
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thick, bevelEnabled: true, bevelThickness: thick * 0.35,
      bevelSize: thick * 0.4, bevelSegments: 1, steps: 1, curveSegments: 6
    });
    geo.rotateX(Math.PI / 2);        // وتر الشكل ← Z، والعمق ← سماكة رأسية
    geo.translate(0, thick / 2, 0);  // توسيط السماكة حول y=0
    return new THREE.Mesh(geo, mat);
  };

  /* عجلة كاملة (إطار + جنط) — تُدفع لمصفوفة wheels فتعمل مع spinWheels الأصلية */
  const mkTire = (parent, r, w) => {
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), M.tire);
    tire.rotation.z = Math.PI / 2; spin.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, w + 0.02, 10), M.hub);
    hub.rotation.z = Math.PI / 2; spin.add(hub);
    parent.add(spin);
    rig.wheels.push(spin);
    return spin;
  };

  /* رجل هبوط قابلة للطي: pivot من المفصل، تنفتح مع gearT */
  const mkGear = (x, z, foldDir = 1, wheelR = 0.24) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.92, z);
    model.add(pivot);
    cyl(0.045, 0.045, 0.62, M.steel, 0, -0.31, 0, { parent: pivot, seg: 8 });
    const spin = mkTire(pivot, wheelR, 0.15);
    spin.position.y = -0.66;
    rig.gearPivots.push({ pivot, fold: foldDir * Math.PI * 0.5 });
    return pivot;
  };

  /* لهب عادم: مخروط قمته للخلف، يتمدد مع الدفع */
  const mkFlame = (x, y, z, r, len) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x9be8ff, transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 10, 1, true), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.userData.noShadow = true;
    model.add(m);
    flames.push({ mesh: m, phase: Math.random() * Math.PI * 2 });
    return m;
  };

  /* قرص دفع متوهج (فوهة محرك) */
  const mkThruster = (x, y, z, r, colorHex) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex, emissive: colorHex, emissiveIntensity: 2.2,
      roughness: 0.25, metalness: 0.2
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.07, 14), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(x, y, z);
    model.add(disc);
    thrusters.push({ mat, phase: Math.random() * Math.PI * 2 });
    return disc;
  };

  /* ضوء ملاحي وامض (أحمر يسار / أخضر يمين) */
  const mkNav = (x, y, z, colorHex) => {
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 2.4, roughness: 0.4 });
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat);
    s.position.set(x, y, z);
    model.add(s);
    rig.navLights.push({ mat, phase: Math.random() * Math.PI * 2 });
  };

  /* قرص ضباب شفرات الدوار */
  const mkBlur = (radius, y) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdfe7ee, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.userData.noShadow = true;
    model.add(m);
    rig.blurDiscs.push({ mesh: m, mat });
  };

  /* ==========================================================================
     بناة الأشكال الخمسة
     ========================================================================== */

  /* ---------------------- الطائرة النفاثة ---------------------- */
  function buildJet() {
    // الجسم والمقدمة
    sph(0.5, bodyMat, 0, 1.02, -0.2, { sx: 1, sy: 0.9, sz: 5.0 });
    cone(0.44, 1.6, bodyMat, 0, 1.02, 2.55, { rx: Math.PI / 2, seg: 16 });
    cone(0.46, 1.2, bodyMat, 0, 1.02, -2.9, { rx: -Math.PI / 2, seg: 16 });
    // قمرة القيادة الزجاجية
    sph(0.34, M.glass, 0, 1.32, 1.15, { sx: 0.9, sy: 0.62, sz: 1.9 });
    box(0.03, 0.12, 1.15, accentMat, 0, 1.46, 1.0, { rx: -0.12 });
    // الأجنحة (يمين ويسار)
    [-1, 1].forEach(s => {
      const w = wingMesh([[0, 1.15], [2.6, -0.2], [2.6, -0.75], [0, -1.5]], 0.16, bodyMat, s);
      w.position.set(s * 0.3, 0.88, -0.05);
      model.add(w);
      // جنيحة متحركة عند مؤخرة الجناح
      const ap = new THREE.Group();
      ap.position.set(s * 1.8, 0.9, -1.0);
      model.add(ap);
      box(1.15, 0.05, 0.3, accentMat, 0, 0, -0.14, { parent: ap });
      if (s > 0) rig.controlSurfaces.aileronR = ap; else rig.controlSurfaces.aileronL = ap;
      // ضوء طرف الجناح
      mkNav(s * 2.85, 0.92, -0.55, s > 0 ? 0x22ff88 : 0xff3344);
    });
    // المحركان النفاثان تحت الأجنحة
    [-1, 1].forEach(s => {
      cyl(0.3, 0.34, 1.7, accentMat, s * 1.35, 0.66, -0.7, { rx: Math.PI / 2, seg: 12 });
      torus(0.28, 0.05, M.chrome, s * 1.35, 0.66, 0.16, { seg: 16, seg2: 6 });
      cone(0.28, 0.5, M.dark, s * 1.35, 0.66, -1.85, { rx: -Math.PI / 2, seg: 12 });
      mkThruster(s * 1.35, 0.66, -1.56, 0.24, 0x66e0ff);
      mkFlame(s * 1.35, 0.66, -2.15, 0.2, 1.1);
    });
    // الزعانف الذيلية العمودية
    [-1, 1].forEach(s => {
      const fin = wingMesh([[0, 0.85], [1.0, 0.3], [1.0, -0.15], [0, -0.7]], 0.12, bodyMat, 1);
      fin.rotation.z = Math.PI / 2;
      fin.position.set(s * 0.55, 1.12, -2.2);
      model.add(fin);
    });
    // دفة واحدة تحرّك الزعانف معًا
    const rud = new THREE.Group();
    rud.position.set(0, 1.6, -2.6);
    model.add(rud);
    [-1, 1].forEach(s => box(0.05, 0.5, 0.24, accentMat, s * 0.55, 0, -0.1, { parent: rud }));
    rig.controlSurfaces.rudder = rud;
    // المثبت الأفقي + الرافع
    [-1, 1].forEach(s => {
      const st = wingMesh([[0, 0.55], [1.15, 0.05], [1.15, -0.3], [0, -0.6]], 0.1, bodyMat, s);
      st.position.set(0, 1.0, -2.45);
      model.add(st);
    });
    const ele = new THREE.Group();
    ele.position.set(0, 1.0, -2.95);
    model.add(ele);
    box(2.2, 0.05, 0.3, accentMat, 0, 0, 0, { parent: ele });
    rig.controlSurfaces.elevator = ele;
    // عجلات الهبوط (أمامية توجَّه + خلفية)
    const noseGear = mkGear(0, 1.7, 1);
    rig.frontPivots.push(noseGear);
    mkGear(-0.8, -0.6, -1);
    mkGear(0.8, -0.6, -1);
    // أضواء أمامية وهيكل صغير
    [-1, 1].forEach(s => box(0.16, 0.06, 0.06, M.head, s * 0.22, 1.0, 2.72));
    box(0.5, 0.06, 0.4, M.dark, 0, 0.86, 2.45);
    cyl(0.02, 0.02, 0.4, M.steel, 0, 1.38, 0.42, { seg: 6 });
  }

  /* ---------------------- المروحية ---------------------- */
  function buildHelicopter() {
    // الكابينة
    sph(0.8, bodyMat, 0, 1.32, 0.35, { sx: 0.95, sy: 0.82, sz: 1.35 });
    box(1.15, 0.4, 1.9, M.dark, 0, 0.95, 0.3);
    sph(0.52, M.glass, 0, 1.43, 1.28, { sx: 0.98, sy: 0.72, sz: 0.85 });
    box(0.9, 0.1, 0.5, accentMat, 0, 1.0, 1.7);
    box(0.5, 0.3, 0.3, bodyMat, 0, 1.15, 1.9);
    // ذيل متدرج
    cyl(0.15, 0.09, 2.9, bodyMat, 0, 1.42, -1.95, { rx: Math.PI / 2, seg: 10 });
    box(1.1, 0.05, 0.35, bodyMat, 0, 1.5, -2.9);
    // زعنفة الذيل العمودية
    const tfin = wingMesh([[0, 0.6], [0.8, 0.15], [0.8, -0.2], [0, -0.55]], 0.08, bodyMat, 1);
    tfin.rotation.z = Math.PI / 2;
    tfin.position.set(0, 1.5, -3.15);
    model.add(tfin);
    // دوار الذيل (يدور حول X في المستوى YZ)
    const trot = new THREE.Group();
    trot.position.set(0.14, 1.62, -3.25);
    model.add(trot);
    cyl(0.05, 0.05, 0.1, M.hub, 0, 0, 0, { parent: trot, rz: Math.PI / 2, seg: 8 });
    box(0.03, 1.0, 0.12, M.dark, 0, 0, 0, { parent: trot });
    box(0.03, 0.12, 1.0, M.dark, 0, 0, 0, { parent: trot });
    rig.tailRotor = trot;
    // الصاري والدوار الرئيسي (4 شفرات)
    cyl(0.07, 0.09, 0.4, M.steel, 0, 2.05, 0.15, { seg: 8 });
    const rotor = new THREE.Group();
    rotor.position.set(0, 2.28, 0.15);
    model.add(rotor);
    cyl(0.16, 0.16, 0.12, M.dark, 0, 0, 0, { parent: rotor, seg: 12 });
    for (let i = 0; i < 4; i++) {
      const holder = new THREE.Group();
      holder.rotation.y = i * Math.PI / 2;
      rotor.add(holder);
      box(2.3, 0.035, 0.18, M.dark, 1.18, 0, 0, { parent: holder });
      box(0.5, 0.045, 0.2, accentMat, 2.05, 0, 0, { parent: holder });
    }
    rig.mainRotor = rotor;
    mkBlur(2.4, 2.3);
    // الزلاجات وأعمدة التثبيت
    [-1, 1].forEach(s => {
      cyl(0.05, 0.05, 2.7, M.steel, s * 0.68, 0.12, 0.1, { rx: Math.PI / 2, seg: 8 });
      sph(0.05, M.steel, s * 0.68, 0.12, 1.45);
      sph(0.05, M.steel, s * 0.68, 0.12, -1.25);
      cyl(0.04, 0.04, 0.62, M.steel, s * 0.58, 0.42, 0.7, { rz: s * 0.35, seg: 8 });
      cyl(0.04, 0.04, 0.62, M.steel, s * 0.58, 0.42, -0.55, { rz: s * 0.35, seg: 8 });
    });
    // أجنحة صغيرة وحاضنات
    box(2.0, 0.08, 0.55, bodyMat, 0, 1.28, 0.35);
    [-1, 1].forEach(s => {
      cyl(0.1, 0.1, 0.8, M.dark, s * 1.05, 1.18, 0.35, { rx: Math.PI / 2, seg: 8 });
      mkNav(s * 1.1, 1.18, 0.78, s > 0 ? 0x22ff88 : 0xff3344);
    });
    // كشاف أمامي وعادم
    sph(0.09, M.head, 0, 0.98, 2.05, { sy: 0.8 });
    cyl(0.09, 0.11, 0.5, M.dark, 0.3, 1.62, -0.75, { rx: Math.PI / 2 - 0.3, seg: 8 });
    mkThruster(0.3, 1.7, -1.02, 0.08, 0xff8c42);
    // هوائي
    cyl(0.015, 0.015, 0.55, M.steel, -0.3, 2.05, -0.2, { seg: 6 });
  }

  /* ---------------------- دراجة الهوفر ---------------------- */
  function buildHoverbike() {
    // الهيكل والمقدمة
    sph(0.4, bodyMat, 0, 0.66, 0, { sx: 0.85, sy: 0.5, sz: 2.6 });
    cone(0.3, 0.9, bodyMat, 0, 0.66, 1.35, { rx: Math.PI / 2, seg: 12 });
    // المقعد ومسند الظهر
    box(0.42, 0.12, 0.72, M.dark, 0, 0.86, -0.4);
    box(0.42, 0.26, 0.1, M.dark, 0, 0.97, -0.78, { rx: -0.18 });
    // المقود
    cyl(0.03, 0.03, 0.72, M.steel, 0, 1.02, 0.62, { rz: Math.PI / 2, seg: 8 });
    [-1, 1].forEach(s => {
      cyl(0.045, 0.045, 0.16, M.dark, s * 0.33, 1.02, 0.62, { rz: Math.PI / 2, seg: 8 });
      box(0.02, 0.1, 0.1, M.hub, s * 0.24, 1.12, 0.62);
      box(0.12, 0.04, 0.25, M.dark, s * 0.3, 0.42, -0.15); // مسند قدم
    });
    // حلقتا الحوم: حلقة + مروحة تدور + قرص متوهج
    [[0.95, 0], [-0.85, Math.PI * 0.7]].forEach(([z, ph]) => {
      torus(0.34, 0.07, accentMat, 0, 0.24, z, { rx: Math.PI / 2, seg: 20, seg2: 8 });
      cyl(0.03, 0.03, 0.35, M.steel, 0, 0.45, z, { seg: 8 });
      const fan = new THREE.Group();
      fan.position.set(0, 0.26, z);
      model.add(fan);
      for (let i = 0; i < 3; i++) {
        const h = new THREE.Group();
        h.rotation.y = i * Math.PI * 2 / 3;
        fan.add(h);
        box(0.6, 0.02, 0.1, M.hub, 0.3, 0, 0, { parent: h });
      }
      rig.fans.push(fan);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee, transparent: true, opacity: 0.4,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const glow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18), glowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(0, 0.2, z);
      glow.userData.noShadow = true;
      model.add(glow);
      rig.hoverGlows.push({ mat: glowMat, phase: ph });
    });
    // عادم خلفي متوهج
    cyl(0.16, 0.2, 0.5, M.dark, 0, 0.62, -1.0, { rx: Math.PI / 2, seg: 10 });
    mkThruster(0, 0.62, -1.27, 0.15, 0x66e0ff);
    mkFlame(0, 0.62, -1.55, 0.13, 0.7);
    // زعانف جانبية
    [-1, 1].forEach(s => {
      const fn = wingMesh([[0, 0.5], [0.7, 0.15], [0.7, -0.15], [0, -0.4]], 0.06, accentMat, s);
      fn.position.set(0, 0.52, -0.7);
      model.add(fn);
    });
    // مصباح أمامي + أضواء صغيرة
    sph(0.075, M.head, 0, 0.8, 1.6, { sy: 0.7 });
    mkNav(-0.36, 0.8, -0.9, 0xff3344);
    mkNav(0.36, 0.8, -0.9, 0x22ff88);
  }

  /* ---------------------- سفينة الفضاء ---------------------- */
  function buildSpaceship() {
    // الهيكل
    sph(0.72, bodyMat, 0, 1.15, -0.2, { sx: 1.05, sy: 0.5, sz: 2.7 });
    box(0.5, 0.3, 2.4, bodyMat, 0, 1.5, -0.3);
    cone(0.5, 1.4, bodyMat, 0, 1.15, 2.4, { rx: Math.PI / 2, seg: 16 });
    // القمرة
    sph(0.4, M.glass, 0, 1.42, 1.2, { sx: 0.85, sy: 0.55, sz: 1.35 });
    box(0.06, 0.16, 1.2, accentMat, 0, 1.6, 1.0, { rx: 0.06 });
    // الأجنحة وزعانف الأطراف
    [-1, 1].forEach(s => {
      const w = wingMesh([[0, 1.0], [2.9, -0.35], [2.9, -1.0], [0, -1.55]], 0.18, bodyMat, s);
      w.position.set(s * 0.3, 1.0, 0.1);
      model.add(w);
      const ft = wingMesh([[0, 0.7], [0.5, 0.25], [0.5, -0.1], [0, -0.5]], 0.1, accentMat, 1);
      ft.rotation.z = Math.PI / 2;
      ft.position.set(s * 3.1, 1.0, -0.55);
      model.add(ft);
    });
    // زعانف ذيل مزدوجة
    [-1, 1].forEach(s => {
      const fin = wingMesh([[0, 0.75], [0.9, 0.3], [0.9, -0.1], [0, -0.6]], 0.1, bodyMat, 1);
      fin.rotation.z = Math.PI / 2;
      fin.position.set(s * 0.5, 1.4, -2.4);
      model.add(fin);
    });
    // المحركات النفاثة (اثنان جانبيان + مركزي كبير)
    [-1, 1].forEach(s => {
      cyl(0.26, 0.3, 1.5, accentMat, s * 1.55, 0.92, -1.0, { rx: Math.PI / 2, seg: 12 });
      torus(0.26, 0.045, M.chrome, s * 1.55, 0.92, -0.24, { seg: 14, seg2: 6 });
      mkThruster(s * 1.55, 0.92, -1.79, 0.23, 0x22d3ee);
      mkFlame(s * 1.55, 0.92, -2.3, 0.18, 1.2);
    });
    mkThruster(0, 1.15, -2.75, 0.3, 0x8b5cf6);
    mkFlame(0, 1.15, -3.2, 0.24, 1.4);
    // أشرطة إضاءة جانبية
    [-1, 1].forEach(s => {
      const stripMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2, roughness: 0.3 });
      box(0.03, 0.05, 2.0, stripMat, s * 0.76, 1.18, -0.2);
      thrusters.push({ mat: stripMat, phase: s + 1 });
    });
    // أرجل هبوط تُطوى
    [[-0.8, 1.2], [0.8, 1.2], [-1.0, -1.1], [1.0, -1.1]].forEach(([x, z]) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.82, z);
      model.add(pivot);
      cyl(0.05, 0.05, 0.72, M.steel, 0, -0.36, 0, { parent: pivot, seg: 8 });
      box(0.26, 0.08, 0.35, M.dark, 0, -0.76, 0, { parent: pivot });
      rig.gearPivots.push({ pivot, fold: -Math.PI * 0.5 });
    });
    // هوائي وصحن استشعار
    cyl(0.02, 0.02, 0.5, M.steel, 0, 1.8, 0.6, { seg: 6 });
    torus(0.18, 0.03, M.hub, 0, 2.02, 0.6, { rx: 1.2, seg: 12, seg2: 6 });
  }

  /* ---------------------- الدبابة ---------------------- */
  function buildTank() {
    // الهيكل والمقدمة المائلة
    box(1.9, 0.5, 3.4, bodyMat, 0, 0.72, 0);
    box(1.5, 0.3, 2.6, bodyMat, 0, 1.03, -0.2);
    box(1.9, 0.1, 1.2, bodyMat, 0, 0.9, 1.5, { rx: 0.5 });
    box(1.7, 0.3, 0.4, bodyMat, 0, 0.55, 1.8);
    // الجنازير: جسم + بكرات تدور
    [-1, 1].forEach(s => {
      box(0.6, 0.62, 3.3, M.dark, s * 1.18, 0.36, 0);
      box(0.6, 0.1, 3.3, M.steel, s * 1.18, 0.72, 0);
      cyl(0.31, 0.31, 0.6, M.dark, s * 1.18, 0.36, 1.62, { rz: Math.PI / 2, seg: 14 });
      cyl(0.31, 0.31, 0.6, M.dark, s * 1.18, 0.36, -1.62, { rz: Math.PI / 2, seg: 14 });
      for (let i = 0; i < 5; i++) {
        const roller = new THREE.Group();
        roller.position.set(s * 1.18, 0.32, -1.2 + i * 0.6);
        model.add(roller);
        cyl(0.26, 0.26, 0.5, M.hub, 0, 0, 0, { parent: roller, rz: Math.PI / 2, seg: 10 });
        rig.wheels.push(roller); // نفس واجهة عجلات السيارات (spinWheels)
      }
    });
    // البرج الدوار
    const turret = new THREE.Group();
    turret.position.set(0, 1.32, -0.15);
    model.add(turret);
    cyl(0.62, 0.72, 0.36, bodyMat, 0, 0, 0, { parent: turret, seg: 12 });
    box(0.95, 0.28, 0.75, bodyMat, 0, 0.05, 0.55, { parent: turret, rx: -0.15 });
    cyl(0.24, 0.24, 0.08, M.dark, 0.22, 0.22, -0.1, { parent: turret, seg: 10 });
    cyl(0.03, 0.03, 0.5, M.steel, 0.22, 0.42, 0.1, { parent: turret, rx: Math.PI / 2 - 0.2, seg: 6 });
    // المدفع: محور ارتفاع مستقل
    const barrelPivot = new THREE.Group();
    barrelPivot.position.set(0, 0.05, 0.7);
    turret.add(barrelPivot);
    box(0.4, 0.3, 0.35, M.dark, 0, 0, 0, { parent: barrelPivot });
    cyl(0.075, 0.09, 2.2, M.steel, 0, 0, 1.25, { parent: barrelPivot, rx: Math.PI / 2, seg: 10 });
    cyl(0.12, 0.12, 0.32, M.dark, 0, 0, 2.4, { parent: barrelPivot, rx: Math.PI / 2, seg: 10 });
    rig.turret = turret;
    rig.barrel = barrelPivot;
    // عادم وهونائي تفاصيل
    [-1, 1].forEach(s => cyl(0.08, 0.08, 0.5, M.dark, s * 0.55, 1.12, -1.62, { rx: Math.PI / 2 + 0.4, seg: 8 }));
    cyl(0.015, 0.015, 1.3, M.steel, -0.55, 1.7, -0.5, { seg: 6 });
    box(0.4, 0.3, 0.15, M.dark, 0, 0.9, -1.75); // صندوق خلفي
  }

  /* ---------- بناء النوع المطلوب ---------- */
  if (kind === 'jet') buildJet();
  else if (kind === 'helicopter') buildHelicopter();
  else if (kind === 'hoverbike') buildHoverbike();
  else if (kind === 'spaceship') buildSpaceship();
  else buildTank();

  /* ---------- ظل أرضي يُثبَّت على الأرض أثناء الطيران ---------- */
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(spec.shadowW || 3, spec.shadowL || 5), _airBlobMaterial());
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  blob.renderOrder = 1;
  blob.userData.noShadow = true;
  g.add(blob);

  /* ---------- ظلال: الأجزاء الكبيرة فقط لتقليل تكلفة الرسم ---------- */
  model.traverse(o => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    if (o.userData.noShadow) { o.castShadow = false; return; }
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.castShadow = !!(o.geometry.boundingSphere && o.geometry.boundingSphere.radius > 0.45);
  });

  return {
    group: g, attitude,
    type: kind, vehicleKind: kind, spec, label: spec.label,
    speed: 0, heading: 0,
    maxSpeed: spec.maxSpeed, accel: spec.accel,
    wheels: rig.wheels, frontPivots: rig.frontPivots,
    isTraffic: false, waypoints: [], axis: 'z', sign: 1, targetSpeed: 0,
    brakeLight: tailMat,
    altitude: 0, vy: 0, pitch: 0, roll: 0, gearT: 1,
    rig, thrusters, flames, blob
  };
}

/* ============================================================================
   4) تحريك الأجزاء (عجلات، مراوح، دوارات، أسطح تحكم، برج دبابة…)
   inp: {throttle, steer, boost, airborne, spaceHeld}
   ============================================================================ */
function updateAircraftRig(car, dt, inp) {
  const st = _airState();
  const t = (st && st.elapsed) || 0;
  const rig = car.rig || {};
  const spd = Math.abs(car.speed || 0);

  // العجلات/البكرات: تتسارع مع السرعة الأرضية
  if (car.wheels) for (const w of car.wheels) w.rotation.x += (car.speed || 0) * dt * 2.8;

  // توجيه عجلة المقدمة (أو الدفة الأمامية)
  if (car.frontPivots) for (const fp of car.frontPivots) fp.rotation.y = -inp.steer * 0.42;

  // طي/إنزال رجل الهبوط
  if (rig.gearPivots && rig.gearPivots.length) {
    const wantUp = inp.airborne && (car.altitude || 0) > 2.5;
    car.gearT = _airClamp((car.gearT === undefined ? 1 : car.gearT) + (wantUp ? -1 : 1) * dt * 1.6, 0, 1);
    const e = car.gearT;
    for (const gp of rig.gearPivots) {
      gp.pivot.rotation.x = (1 - e) * gp.fold;
      gp.pivot.visible = e > 0.04;
    }
  }

  // الدوار الرئيسي ودوار الذيل
  const rotorSpeed = 9 + Math.max(0, inp.throttle) * 16 + (inp.airborne ? 8 : 0);
  if (rig.mainRotor) rig.mainRotor.rotation.y += rotorSpeed * dt;
  if (rig.tailRotor) rig.tailRotor.rotation.x += rotorSpeed * 3.2 * dt;

  // مراوح الحوم/الدافعات الصغيرة
  const fanSpeed = 10 + Math.max(0, inp.throttle) * 30 + (inp.airborne ? 10 : 0) + (inp.boost ? 20 : 0);
  for (const fan of rig.fans) fan.rotation.y += fanSpeed * dt;

  // توهج المحركات وألسنة اللهب
  const thrust = _airClamp(Math.max(0, inp.throttle), 0, 1) * (inp.boost ? 1.6 : 1);
  for (const th of car.thrusters || []) {
    th.mat.emissiveIntensity = 0.8 + thrust * 2.6 + Math.sin(t * 30 + th.phase) * 0.25;
  }
  for (const fl of car.flames || []) {
    const sc = 0.25 + thrust * (inp.boost ? 1.5 : 0.9) + Math.sin(t * 40 + fl.phase) * 0.06;
    fl.mesh.scale.set(1, Math.max(0.1, sc), 1);
    fl.mesh.visible = thrust > 0.05;
  }

  // أسطح التحكم (جنيحات/رافع/دفة)
  const cs = rig.controlSurfaces || {};
  if (cs.aileronL) cs.aileronL.rotation.x = inp.steer * 0.4;
  if (cs.aileronR) cs.aileronR.rotation.x = -inp.steer * 0.4;
  if (cs.elevator) cs.elevator.rotation.x = _airClamp((inp.spaceHeld ? -0.35 : 0) + (inp.throttle < 0 ? 0.25 : 0), -0.5, 0.5);
  if (cs.rudder) cs.rudder.rotation.y = inp.steer * 0.3;

  // أقراص الحوم المتوهجة
  for (const hg of rig.hoverGlows) {
    hg.mat.opacity = _airClamp(0.26 + 0.14 * Math.sin(t * 6 + hg.phase) + (inp.airborne ? 0.16 : 0) + spd * 0.004, 0.08, 0.8);
  }

  // ضباب شفرات الدوار
  for (const bd of rig.blurDiscs) {
    bd.mat.opacity = _airClamp(inp.airborne ? 0.12 : spd * 0.004, 0, 0.16);
  }

  // أضواء ملاحية وامضة
  for (const nl of rig.navLights) {
    nl.mat.emissiveIntensity = Math.sin(t * 5 + nl.phase) > 0 ? 2.6 : 0.25;
  }

  // برج الدبابة: يتوجه مع اتجاه نظر الكاميرا، والمدفع يرتفع مع المسافة
  if (rig.turret) {
    const camYaw = (st && st.camYaw !== undefined) ? st.camYaw : car.heading + Math.PI;
    const rel = _airNormAngle(camYaw + Math.PI - car.heading);
    rig.turret.rotation.y += _airNormAngle(rel - rig.turret.rotation.y) * Math.min(1, dt * 3);
    if (rig.barrel) {
      const target = inp.spaceHeld ? -0.3 : -0.05;
      rig.barrel.rotation.x = _airDamp(rig.barrel.rotation.x, target, 4, dt);
    }
  }

  // الظل: يبقى على الأرض ويتقلص مع الارتفاع
  if (car.blob) {
    car.blob.position.y = 0.02 - (car.altitude || 0);
    const k = 1 - Math.min(0.45, (car.altitude || 0) * 0.006);
    car.blob.scale.setScalar(k);
  }
}

/* ============================================================================
   5) فيزياء الطيران: updateAircraftDrive(dt)
   تعمل فقط عندما state.currentCar يحمل vehicleKind.
   W تسريع/دفع، S فرملة على الأرض وهبوط/غطس في الجو،
   Space رفع/إقلاع (أو فرملة يد حتى تُبلَغ سرعة الإقلاع)،
   A/D توجيه وميلان، Shift نيترو.
   ============================================================================ */
function updateAircraftDrive(dt) {
  const st = _airState();
  if (!st || !st.currentCar) return;
  const car = st.currentCar;
  const spec = car.spec || AIRCRAFT_SPECS[car.vehicleKind] || AIRCRAFT_SPECS.jet;
  const input = (typeof inputVec === 'function') ? inputVec() : { fwd: 0, str: 0 };
  const throttle = input.fwd, steer = input.str;
  const keys = st.keys || {};
  const p = car.group.position;

  car.altitude = car.altitude || 0;
  car.vy = car.vy || 0;

  /* ---------- نيترو (نفس واجهة السيارة) ---------- */
  const boost = (keys['ShiftLeft'] || keys['ShiftRight']) && st.nitro > 0 && throttle > 0;
  st.nitroActive = boost;
  if (boost) st.nitro = Math.max(0, st.nitro - 32 * dt);
  else st.nitro = Math.min(100, st.nitro + 3.2 * dt);

  /* ---------- السرعة ---------- */
  let spd = Math.abs(car.speed);
  const airborne = car.altitude > 0.03;
  const maxF = spec.maxSpeed + (boost ? 11 : 0);
  const chMul = (typeof CHARACTERS !== 'undefined' && CHARACTERS[st.character]) ? (CHARACTERS[st.character].carMul || 1) : 1;
  if (throttle > 0) {
    car.speed += spec.accel * throttle * dt * (boost ? 1.5 : 1) * chMul;
  } else if (throttle < 0) {
    if (car.speed > 0.5) car.speed -= (airborne ? 12 : 30) * dt; // فرملة أرضية / كبح جوي
    else car.speed += spec.accel * 0.5 * throttle * dt;          // رجوع
  }
  // Space فرملة يد على الأرض فقط إذا لم يكن الرفع متاحًا
  if (!airborne && keys['Space'] && !(spec.maxAltitude > 0 && spd >= (spec.takeoffSpeed || 0))) {
    car.speed -= car.speed * 1.6 * dt;
  }
  // مقاومة: هواء أقل في الجو
  car.speed -= car.speed * (airborne ? 0.10 : 0.32) * dt;
  car.speed = _airClamp(car.speed, -spec.reverseMax, maxF);
  if (Math.abs(car.speed) < 0.04 && throttle === 0) car.speed = 0;
  spd = Math.abs(car.speed);

  /* ---------- التوجيه ---------- */
  if (airborne) {
    const speedFactor = spec.yawInPlace
      ? 1
      : _airClamp(0.25 + spd / Math.max(1, spec.maxSpeed), 0.25, 1);
    car.heading -= steer * spec.airTurn * speedFactor * dt;
  } else {
    const turnFactor = spd / (1 + spd * 0.16);
    car.heading -= steer * turnFactor * 0.62 * (spec.groundTurnMul || 1) * dt;
  }

  /* ---------- الرفع والطيران والهبوط ---------- */
  const spaceHeld = !!keys['Space'];
  const canFly = spec.maxAltitude > 0;
  const wasAirborne = airborne;
  let lowG = 1;
  try { if (typeof THEMES !== 'undefined' && THEMES[st.themeKey] && THEMES[st.themeKey].lowGravity) lowG = 0.6; } catch (e) {}

  if (canFly) {
    const canLift = spd >= (spec.takeoffSpeed || 0);
    let targetVy = 0;
    if (spaceHeld && canLift) {
      const altFactor = 1 - _airClamp(car.altitude / spec.maxAltitude, 0, 1) * 0.55; // يضعف الرفع قرب السقف
      const spdFactor = 0.6 + 0.4 * Math.min(1, spd / Math.max(8, spec.maxSpeed * 0.45));
      targetVy = spec.climbRate * altFactor * spdFactor * (boost ? 1.3 : 1);
    } else if (wasAirborne) {
      if (throttle < 0) targetVy = -spec.diveRate * lowG;                              // S: هبوط/غطس
      else if (spec.hover) targetVy = -spec.hoverDescent * lowG;                       // تحويم
      else if (spd >= spec.stallSpeed) targetVy = -spec.hoverDescent * lowG;           // انزلاق هبوطي
      else targetVy = -Math.max(4, spec.hoverDescent * 2) * lowG;                      // سقوط لانعدام الرفع
    }
    if (!wasAirborne && targetVy < 0) targetVy = 0;
    car.vy = _airDamp(car.vy, targetVy, 3.4, dt);
    car.altitude += car.vy * dt;
    if (car.altitude >= spec.maxAltitude) { car.altitude = spec.maxAltitude; if (car.vy > 0) car.vy = 0; }
    if (car.altitude <= 0) {
      if (wasAirborne && car.vy < -6) {
        // هبوط قوي: غبار + صوت ارتطام + امتصاص صدمة
        if (typeof burst === 'function' && _airV) burst(_airV.set(p.x, _airGroundY(p.x, p.z) + 0.3, p.z), 0xd8c9a8, 14, 3.4);
        try { if (typeof AudioSys !== 'undefined' && AudioSys.bump) AudioSys.bump(Math.min(1, -car.vy / 16)); } catch (e) {}
        car.speed *= 0.7;
      }
      car.altitude = 0;
      car.vy = 0;
    }
  } else {
    car.altitude = 0;
    car.vy = 0;
  }

  /* ---------- الحركة الأفقية ---------- */
  const f = _airForward(car);
  p.x += f.x * car.speed * dt;
  p.z += f.z * car.speed * dt;

  // الاصطدام بالمباني: نتجاهله فوق «ارتفاع الأمان» لأن المخزن لا يحفظ أطوال المباني
  if (car.altitude < _airBuildingClearance() && typeof collideCircle === 'function') {
    collideCircle(p, spec.collideR || 1.9);
  }
  if (typeof clampToWorld === 'function') clampToWorld(p);

  const gy = _airGroundY(p.x, p.z);
  const bob = (spec.hover && car.altitude > 0.03) ? Math.sin((st.elapsed || 0) * 2.2) * 0.05 * Math.min(1, car.altitude) : 0;
  p.y = gy + car.altitude + bob;

  /* ---------- تصادم مع المركبات الأخرى (على الأرض فقط) ---------- */
  car._bumpCd = Math.max(0, (car._bumpCd || 0) - dt);
  if (car.altitude < 1.6 && st.cars) {
    for (const other of st.cars) {
      if (other === car) continue;
      const op = other.group.position;
      const dx = p.x - op.x, dz = p.z - op.z, d = Math.hypot(dx, dz);
      if (d < 3.7 && d > 0.01) {
        p.x = op.x + dx / d * 3.7;
        p.z = op.z + dz / d * 3.7;
        if (Math.abs(car.speed) > 4 && car._bumpCd <= 0) {
          try { if (typeof AudioSys !== 'undefined' && AudioSys.bump) AudioSys.bump(Math.abs(car.speed) / 25); } catch (e) {}
          car._bumpCd = 0.5;
        }
        car.speed *= 0.35;
      }
    }
  }

  /* ---------- الميلان والانحدار البصري ---------- */
  const pitchTarget = _airClamp(-car.vy * 0.045, -0.34, 0.34);
  const rollTarget = wasAirborne ? -steer * 0.5 * (spec.rollMul || 0) : 0;
  car.pitch = _airDamp(car.pitch || 0, pitchTarget, 5, dt);
  car.roll = _airDamp(car.roll || 0, rollTarget, 5, dt);
  if (car.attitude) {
    car.attitude.rotation.x = car.pitch;
    car.attitude.rotation.z = car.roll;
  }

  /* ---------- الاتجاه والتحريك ---------- */
  car.group.rotation.y = car.heading;
  updateAircraftRig(car, dt, {
    throttle, steer, boost,
    airborne: wasAirborne || car.altitude > 0.03,
    spaceHeld
  });

  /* ---------- صوت المحرك ---------- */
  try { if (typeof AudioSys !== 'undefined' && AudioSys.setEngine) AudioSys.setEngine(car.speed, throttle, true, st.nitroActive); } catch (e) {}

  /* ---------- مزامنة اللاعب المخفي (نفس ما تفعله updateCarDrive) ---------- */
  if (st.player && st.player.pos) {
    st.player.pos.copy(p);
    st.player.yaw = car.heading;
  }
}

/* ============================================================================
   6) توليد المركبات في العالم + مساعدات الدمج
   ============================================================================ */

/* يضيف مجموعة المركبات الجوية إلى المشهد وقائمة state.cars
   layout اختياري: [{kind:'jet', x?, z?, yaw?, color?}, …] */
function spawnAircraftVehicles(scene, layout) {
  const st = _airState();
  if (!st || !scene || typeof THREE === 'undefined') return [];
  const list = layout || [
    { kind: 'jet' }, { kind: 'helicopter' }, { kind: 'hoverbike' },
    { kind: 'spaceship' }, { kind: 'tank' }
  ];
  const made = [];
  const placed = [];
  for (const item of list) {
    const v = makeAircraftVehicle(item.kind, item.color);
    let x = item.x, z = item.z, yaw = item.yaw, tries = 0;
    if (x === undefined || z === undefined) {
      do {
        tries++;
        const p = (typeof freePoint === 'function') ? freePoint(6, 140) : { x: (Math.random() - 0.5) * 220, z: (Math.random() - 0.5) * 220 };
        x = p.x; z = p.z;
      } while (tries < 24 && placed.some(q => Math.hypot(q.x - x, q.z - z) < 12));
      yaw = Math.random() * Math.PI * 2;
    }
    placed.push({ x, z });
    v.group.position.set(x, _airGroundY(x, z), z);
    // إبعاد المركبة عن المباني إن وُلدت ملاصقة لها
    if (typeof collideCircle === 'function') collideCircle(v.group.position, 3.2);
    if (typeof clampToWorld === 'function') clampToWorld(v.group.position);
    v.group.position.y = _airGroundY(v.group.position.x, v.group.position.z);
    v.heading = yaw || 0;
    v.group.rotation.y = v.heading;
    scene.add(v.group);
    if (st.cars) st.cars.push(v);
    made.push(v);
  }
  return made;
}

/* رسالة ركوب مناسبة لكل نوع (للاستخدام داخل toggleCar) */
function aircraftEnterToast(car) {
  if (!car || !car.vehicleKind) return null;
  const spec = car.spec || AIRCRAFT_SPECS[car.vehicleKind] || {};
  const tips = {
    jet: 'طائرة نفاثة! زد السرعة حتى ' + Math.round(spec.takeoffSpeed || 16) + ' ثم اضغط المسافة للإقلاع',
    helicopter: 'مروحية! المسافة للارتفاع، اتركها للتحويم، وS للهبوط',
    hoverbike: 'دراجة هوفر! المسافة للارتفاع، وA/D للميلان',
    spaceship: 'سفينة فضائية! المسافة للإقلاع، وS للهبوط التدريجي',
    tank: 'دبابة! البرج يتوجه مع الكاميرا والمدفع يرتفع بالمسافة'
  };
  return tips[car.vehicleKind] || spec.label || 'مركبة جوية';
}

/* مسافة كاميرا إضافية حسب نوع المركبة */
function aircraftCameraDistance(car, base) {
  const b = (typeof base === 'number') ? base : 10;
  return b + ((car && car.spec && car.spec.camDistBonus) || 0);
}

/* قبل الخروج من المركبة: إنزالها وتصفير الحالة حتى لا تسقط فجأة لاحقًا */
function prepareAircraftExit(car) {
  if (!car || !car.vehicleKind) return;
  car.altitude = 0;
  car.vy = 0;
  car.pitch = 0;
  car.roll = 0;
  car.gearT = 1;
  if (car.attitude) car.attitude.rotation.set(0, 0, 0);
  const st = _airState();
  if (st) st.nitroActive = false;
  if (car.rig && car.rig.gearPivots) for (const gp of car.rig.gearPivots) { gp.pivot.rotation.x = 0; gp.pivot.visible = true; }
  if (car.group) car.group.position.y = _airGroundY(car.group.position.x, car.group.position.z);
}

/* لفّ updateCarDrive الأصلية دون لمسها: مركبات vehicleKind تذهب لفيزياء الطيران */
function installAircraftDrive() {
  if (typeof updateCarDrive !== 'function') return false;
  if (updateCarDrive._aircraftWrapped) return true;
  const baseDrive = updateCarDrive;
  updateCarDrive = function (dt) {
    const st = _airState();
    const car = st && st.currentCar;
    if (car && car.vehicleKind) {
      updateAircraftDrive(dt);
      return;
    }
    return baseDrive(dt);
  };
  updateCarDrive._aircraftWrapped = true;
  updateCarDrive._aircraftBase = baseDrive;
  return true;
}

/* ============================================================================
   7) التصدير (يعمل داخل الوحدة أو كسكريبت مستقل)
   ============================================================================ */
const AircraftVehicles = {
  version: 1,
  specs: AIRCRAFT_SPECS,
  makeAircraftVehicle,
  spawnAircraftVehicles,
  updateAircraftDrive,
  updateAircraftRig,
  installAircraftDrive,
  aircraftEnterToast,
  aircraftCameraDistance,
  prepareAircraftExit
};
if (typeof window !== 'undefined') window.AircraftVehicles = AircraftVehicles;

/* تفعيل تلقائي إن كان الملف ملصوقًا داخل نفس نطاق updateCarDrive */
if (typeof updateCarDrive === 'function') installAircraftDrive();
