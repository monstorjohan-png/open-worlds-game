/* ============================================================
   وكيل 25 — معالم مميزة عالية الدقة (25-landmarks.js)
   ============================================================
   أماكن مميزة تُبنى داخل العوالم: برج إرسال، ملعب، مسجد بمئذنة،
   ميناء بسفن، أهرامات، منارة، معبد أطلال، محطة فضائية حلقية.
   كل دالة بناء ترجع:
     {
       group,        // THREE.Group جاهز للإضافة إلى المشهد
       colliders,    // [{minX,maxX,minZ,maxZ}] تصادم صناديق (محلي)
       circles,      // [{x,z,r}] تصادم دوائر (محلي، اختياري)
       spins,        // [{obj,speed,axis}] أجزاء متحركة (اختياري)
       signAt,       // {x,z} موضع لافتة الاسم (محلي)
       radius        // نصف قطر تقريبي يشغله المعلم
     }
   ------------------------------------------------------------
   الدمج في index.html (كل المواضع داخل <script type="module">):

   1) هذا الملف كله:
      قبل تعليق «World building» أو بعد دوال الكائنات الحية.

   2) داخل buildWorld() — بعد flushBuildings() مباشرة وقبل النباتات
      والمركبات، حتى تتجنب الأشجار والسيارات والمارة المعالم:
        placeLandmarksInWorld();

   3) داخل animate() — بعد updateSky(dt) أو أي مكان مناسب:
        lmTickLandmarks(dt);

   4) لتثبيت معلم في بقعة يدوية (مفيد للمدن الكثيفة):
        placeLandmarksInWorld('city', { spot:{ x:60, z:60, rot:0 }, force:true });

   لا imports: يعتمد على THREE و state و THEMES و groundY
   و makeCanvas إن وُجدت. كل الخامات والأشكال المشتركة تُنشأ
   لكل عالم مرة واحدة فقط (lmCreateContext) وتُعاد بين المعالم.
   ============================================================ */

/* ---------------- ألوان مميزة لكل عالم (لافتات وتفاصيل) ---------------- */
const LM_ACCENTS = {
  city:        0xf5b942,
  night:       0x22d3ee,
  island:      0x2dd4bf,
  desert:      0xf59e0b,
  snow:        0x38bdf8,
  jungle:      0x22c55e,
  galaxy:      0xa78bfa,
  planet:      0xc084fc,
  planet_ice:  0x7dd3fc,
  planet_lava: 0xff6a3c,
  custom:      0xf5b942,
};

/* ---------------- سياق البناء: خامات وأشكال مشتركة لكل عالم ---------------- */
function lmCreateContext(theme, key){
  return {
    theme: theme || {},
    key: key || (typeof state !== 'undefined' ? state.themeKey : 'city'),
    accent: LM_ACCENTS[key] ?? 0xf5b942,
    mats: {},
    geos: {},
  };
}

/* خامة مشتركة واحدة لكل مفتاح — تُعاد بين كل معالم العالم نفسه */
function lmMaterial(ctx, key, color, opts = {}){
  if (ctx.mats[key]) return ctx.mats[key];
  const p = { color, roughness: opts.roughness ?? 0.85, metalness: opts.metalness ?? 0 };
  if (opts.emissive != null){ p.emissive = opts.emissive; p.emissiveIntensity = opts.emissiveIntensity ?? 1; }
  if (opts.transparent){ p.transparent = true; p.opacity = opts.opacity ?? 0.5; }
  if (opts.side) p.side = opts.side;
  if (opts.flatShading) p.flatShading = true;
  if (opts.depthWrite != null) p.depthWrite = opts.depthWrite;
  const m = new THREE.MeshStandardMaterial(p);
  ctx.mats[key] = m;
  return m;
}

/* لوحة خامات موحّدة يستعملها الجميع */
function lmPalette(ctx){
  const A = ctx.accent;
  return {
    stone:     lmMaterial(ctx, 'stone',     0xc9bda1, { roughness: 0.96 }),
    stoneDark: lmMaterial(ctx, 'stoneDark', 0x8f8470, { roughness: 0.96 }),
    concrete:  lmMaterial(ctx, 'concrete',  0xb5b0a6, { roughness: 0.9 }),
    marble:    lmMaterial(ctx, 'marble',    0xf0ede4, { roughness: 0.55 }),
    gold:      lmMaterial(ctx, 'gold',      0xf5b942, { metalness: 0.85, roughness: 0.28 }),
    metal:     lmMaterial(ctx, 'metal',     0x6b7280, { metalness: 0.7,  roughness: 0.35 }),
    dark:      lmMaterial(ctx, 'dark',      0x2f3542, { metalness: 0.6,  roughness: 0.45 }),
    wood:      lmMaterial(ctx, 'wood',      0x7a5232, { roughness: 0.85 }),
    white:     lmMaterial(ctx, 'white',     0xf4f6f8, { roughness: 0.6 }),
    red:       lmMaterial(ctx, 'red',       0xc23b32, { roughness: 0.6 }),
    glass:     lmMaterial(ctx, 'glass',     0x9fd8e8, { metalness: 0.35, roughness: 0.15, transparent: true, opacity: 0.5 }),
    green:     lmMaterial(ctx, 'green',     0x3f8f4f, { roughness: 0.9 }),
    sand:      lmMaterial(ctx, 'sand',      0xdec48f, { roughness: 1 }),
    sail:      lmMaterial(ctx, 'sail',      0xf3efe2, { roughness: 0.8, side: THREE.DoubleSide }),
    neon:      lmMaterial(ctx, 'neon',      A,        { emissive: A, emissiveIntensity: 2.4, roughness: 0.4 }),
    lamp:      lmMaterial(ctx, 'lamp',      0xfff2c0, { emissive: 0xffdf8a, emissiveIntensity: 1.8, roughness: 0.5 }),
    panel:     lmMaterial(ctx, 'panel',     0x1b2a4a, { metalness: 0.6, roughness: 0.25 }),
    dome:      lmMaterial(ctx, 'dome',      0xe8e2d0, { metalness: 0.35, roughness: 0.35 }),
    darkGlass: lmMaterial(ctx, 'darkGlass', 0x223244, { metalness: 0.7, roughness: 0.15 }),
  };
}

/* شكل مشترك داخل سياق العالم */
function lmGeo(ctx, key, factory){
  if (!ctx.geos[key]) ctx.geos[key] = factory();
  return ctx.geos[key];
}

/* ---------------- أدوات إضافة أولية ---------------- */
function lmAdd(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0){
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = !mat.transparent;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/* صندوق: y نقطة القاعدة */
function lmBox(ctx, parent, mat, x, yBase, z, w, h, d, ry = 0){
  return lmAdd(parent, lmGeo(ctx, 'box', () => new THREE.BoxGeometry(1, 1, 1)), mat,
    x, yBase + h / 2, z, w, h, d, 0, ry, 0);
}

/* أسطوانة: y نقطة القاعدة */
function lmCyl(ctx, parent, mat, x, yBase, z, r, h, seg = 12){
  const key = 'cyl' + seg;
  return lmAdd(parent, lmGeo(ctx, key, () => new THREE.CylinderGeometry(1, 1, 1, seg)), mat,
    x, yBase + h / 2, z, r, h, r);
}

/* مخروط: y نقطة القاعدة */
function lmCone(ctx, parent, mat, x, yBase, z, r, h, seg = 8, ry = 0){
  const key = 'cone' + seg;
  return lmAdd(parent, lmGeo(ctx, key, () => new THREE.ConeGeometry(1, 1, seg)), mat,
    x, yBase + h / 2, z, r, h, r, 0, ry, 0);
}

/* كرة/بيضة: y المركز */
function lmSphere(ctx, parent, mat, x, y, z, sx, sy, sz, lo = false){
  const key = lo ? 'sphereLo' : 'sphere';
  const geo = lmGeo(ctx, key, () => lo ? new THREE.SphereGeometry(1, 8, 6) : new THREE.SphereGeometry(1, 12, 9));
  return lmAdd(parent, geo, mat, x, y, z, sx, sy, sz);
}

/* حلقة (torus) أفقية افتراضيًا */
function lmTorus(ctx, parent, mat, x, y, z, sx, sy, sz, rx = Math.PI / 2, ry = 0, rz = 0, variant = 'torus'){
  const tube = variant === 'torusThin' ? 0.025 : variant === 'torusThick' ? 0.12 : 0.07;
  const geo = lmGeo(ctx, variant, () => new THREE.TorusGeometry(1, tube, 8, 48));
  return lmAdd(parent, geo, mat, x, y, z, sx, sy, sz, rx, ry, rz);
}

/* ---------------- قضبان مُجمّعة في InstancedMesh واحد ----------------
   segs: [[x1,y1,z1,x2,y2,z2]] أو [[x1,y1,z1,x2,y2,z2,r], ...]
   استعمالها لأرجل الأبراج والدرابزين يوفّر عشرات الرسمات. */
function lmBars(ctx, parent, mat, segs, radius = 0.07){
  if (!segs.length) return null;
  const geo = lmGeo(ctx, 'bar', () => new THREE.CylinderGeometry(1, 1, 1, 6));
  const inst = new THREE.InstancedMesh(geo, mat, segs.length);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  segs.forEach((s, i) => {
    if (s.length >= 6){ a.set(s[0], s[1], s[2]); b.set(s[3], s[4], s[5]); }
    else { a.copy(s[0]); b.copy(s[1]); }
    d.subVectors(b, a);
    const len = d.length() || 0.001;
    dummy.position.copy(a).addScaledVector(d, 0.5);
    dummy.quaternion.setFromUnitVectors(up, d.clone().normalize());
    const r = s.length >= 7 ? s[6] : radius;
    dummy.scale.set(r, len, r);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = true;
  parent.add(inst);
  return inst;
}

/* صناديق مُجمّعة (مع ألوان لكل نسخة اختيارية) — للمدرجات والجدران */
function lmInstBoxes(ctx, parent, mat, items, withColor = false){
  if (!items.length) return null;
  const geo = lmGeo(ctx, 'box', () => new THREE.BoxGeometry(1, 1, 1));
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(it.sx, it.sy, it.sz);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    if (withColor && it.color != null){ col.set(it.color); inst.setColorAt(i, col); }
  });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = true;
  inst.receiveShadow = true;
  parent.add(inst);
  return inst;
}

/* طبق هوائي (مخروط مفتوح + ذراع تغذية) */
function lmDish(ctx, parent, mat, x, y, z, s = 1, ry = 0){
  const geo = lmGeo(ctx, 'dish', () => new THREE.ConeGeometry(1, 0.45, 16, 1, true));
  const m = lmAdd(parent, geo, mat, x, y, z, s, s, s, -Math.PI * 0.55, ry, 0);
  m.castShadow = false;
  lmBars(ctx, parent, mat, [[x, y, z, x, y + s * 0.35, z + s * 1.05, 0.03]], 0.03);
  lmSphere(ctx, parent, mat, x, y + s * 0.35, z + s * 1.05, 0.06 * s, 0.06 * s, 0.06 * s, true);
  return m;
}

/* هلال ذهبي (قوس torus) — قمم المآذن والقباب */
function lmCrescent(ctx, parent, mat, x, y, z, s = 1){
  const geo = new THREE.TorusGeometry(1, 0.2, 6, 18, Math.PI * 1.3);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.setScalar(s);
  m.rotation.z = Math.PI * 0.62;
  m.castShadow = true;
  parent.add(m);
  return m;
}

/* نخلة صغيرة (جذع + سعف) */
function lmPalm(ctx, parent, x, z){
  const M = lmPalette(ctx);
  lmCyl(ctx, parent, M.wood, x, 0.5, z, 0.18, 3.6, 7);
  for (let k = 0; k < 6; k++){
    const a = k / 6 * Math.PI * 2;
    lmAdd(parent, lmGeo(ctx, 'sphereLo', () => new THREE.SphereGeometry(1, 8, 6)), M.green,
      x + Math.cos(a) * 1.0, 4.25, z + Math.sin(a) * 1.0, 1.2, 0.2, 0.45, 0.35, a, 0);
  }
  lmSphere(ctx, parent, M.wood, x, 4.1, z, 0.3, 0.3, 0.3, true);
}

/* شراع مثلث (ShapeGeometry مسطّح) */
function lmSail(ctx, parent, mat, x, y, z, w, h, ry){
  const geo = lmGeo(ctx, 'sailTri', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(0, 1); sh.lineTo(0.62, 0.3); sh.closePath();
    return new THREE.ShapeGeometry(sh);
  });
  return lmAdd(parent, geo, mat, x, y, z, w, h, 1, 0, ry, 0);
}

/* ---------------- لافتة اسم المعلم ---------------- */
function lmSignTexture(text, accentHex, sub){
  const accent = '#' + accentHex.toString(16).padStart(6, '0');
  const ar = (accentHex >> 16) & 255, ag = (accentHex >> 8) & 255, ab = accentHex & 255;
  const accentSoft = `rgba(${ar},${ag},${ab},0.33)`;
  const paint = (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#101a30'); grd.addColorStop(1, '#070c18');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h * 0.35, w * 0.55);
    glow.addColorStop(0, accentSoft); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    /* إطار مزدوج وزخارف زوايا */
    g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.strokeRect(32, 32, w - 64, h - 64);
    g.fillStyle = accent;
    [[38, 38], [w - 38, 38], [38, h - 38], [w - 38, h - 38]].forEach(([cx, cy]) => {
      g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore();
    });
    /* النص العربي */
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 112;
    const font = (s) => `900 ${s}px Cairo, "Segoe UI", Tahoma, sans-serif`;
    g.font = font(size);
    while (size > 52 && g.measureText(text).width > w - 150){ size -= 4; g.font = font(size); }
    g.shadowColor = accent; g.shadowBlur = 30;
    g.fillStyle = '#ffffff'; g.fillText(text, w / 2, h * 0.47);
    g.shadowBlur = 0;
    if (sub){
      g.font = '700 40px Cairo, "Segoe UI", Tahoma, sans-serif';
      g.fillStyle = 'rgba(226,238,255,0.8)';
      g.fillText(sub, w / 2, h * 0.82);
    }
  };
  if (typeof makeCanvas === 'function'){
    const t = makeCanvas(1024, 256, paint);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  paint(cv.getContext('2d'), 1024, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/* لوحة + عمودان + شريط مضيء. ry اتجاه اللوحة (مستوى +Z المحلي). */
function lmAddSign(ctx, parent, text, x, y, z, ry, accent, sub){
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  const postMat = lmMaterial(ctx, 'metal', 0x6b7280, { metalness: 0.7, roughness: 0.35 });
  const darkMat = lmMaterial(ctx, 'dark', 0x2f3542, { metalness: 0.6, roughness: 0.45 });
  const goldMat = lmMaterial(ctx, 'gold', 0xf5b942, { metalness: 0.85, roughness: 0.28 });
  const tex = lmSignTexture(text, accent, sub);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32,
    roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide,
  });
  /* خلفية اللوحة */
  lmBox(ctx, g, darkMat, 0, 1.2, -0.12, 7.5, 2.0, 0.18);
  /* واجهة اللوحة */
  const board = new THREE.Mesh(lmGeo(ctx, 'plane', () => new THREE.PlaneGeometry(1, 1)), mat);
  board.position.set(0, 2.2, 0);
  board.scale.set(7.2, 1.8, 1);
  g.add(board);
  /* شريط سفلي مضيء */
  lmBox(ctx, g, lmMaterial(ctx, 'neon', accent, { emissive: accent, emissiveIntensity: 2.2, roughness: 0.4 }),
    0, 1.14, 0.03, 6.6, 0.08, 0.06);
  /* عمودان وقمتان ذهبيتان */
  for (const sx of [-1, 1]){
    lmCyl(ctx, g, postMat, sx * 3.3, 0, -0.05, 0.09, 2.1, 8);
    lmSphere(ctx, g, goldMat, sx * 3.3, 2.2, -0.05, 0.13, 0.13, 0.13, true);
  }
  return g;
}

/* ---------------- تحويلات التصادم من المحلي إلى العالمي ---------------- */
function lmRotatePoint(x, z, rot){
  if (!rot) return { x, z };
  const c = Math.cos(rot), s = Math.sin(rot);
  return { x: x * c + z * s, z: -x * s + z * c };
}
function lmRotateBox(b, ox, oz, rot){
  if (!rot) return { minX: b.minX + ox, maxX: b.maxX + ox, minZ: b.minZ + oz, maxZ: b.maxZ + oz };
  const pts = [
    lmRotatePoint(b.minX, b.minZ, rot), lmRotatePoint(b.minX, b.maxZ, rot),
    lmRotatePoint(b.maxX, b.minZ, rot), lmRotatePoint(b.maxX, b.maxZ, rot),
  ];
  return {
    minX: ox + Math.min(...pts.map(p => p.x)), maxX: ox + Math.max(...pts.map(p => p.x)),
    minZ: oz + Math.min(...pts.map(p => p.z)), maxZ: oz + Math.max(...pts.map(p => p.z)),
  };
}

/* ---------------- اختيار مكان مناسب داخل العالم ---------------- */
function lmAngDiff(a, b){ let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

/* ارتفاع الأرض بأمان حتى لو استُدعيت الدالة خارج المشهد الكامل */
function lmGroundY(x, z){
  return typeof groundY === 'function' ? groundY(x, z) : 0;
}

function lmRoadDistance(x, z){
  if (typeof distToRoad === 'function') return distToRoad(x, z);
  let m = 1e9;
  for (const gd of [-120, -80, -40, 0, 40, 80, 120]) m = Math.min(m, Math.abs(x - gd), Math.abs(z - gd));
  return m;
}

/* أقرب مسافة خالية حول نقطة: موجبة = فسحة، سالبة = داخل مجسم */
function lmClearance(x, z){
  let best = Infinity;
  for (const b of state.colliders){
    const dx = Math.max(b.minX - x, 0, x - b.maxX);
    const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    let d = Math.hypot(dx, dz);
    if (dx === 0 && dz === 0) d = -Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z);
    if (d < best) best = d;
  }
  for (const c of state.circles){
    const d = Math.hypot(x - c.x, z - c.z) - c.r;
    if (d < best) best = d;
  }
  return best === Infinity ? 60 : best;
}

/* أفضل نقطة يابسة: يحاول الكثير من العينات ويأخذ الأكثر فساحة */
function lmFindSpot(theme, radius, opts = {}){
  const bound = (theme.bound || 168) - 6;
  const edge = bound - radius * 0.55;
  const maxR = Math.min(opts.maxR ?? edge, edge);
  const circle = theme.boundMode === 'circle';
  const spawn = theme.spawn || [0, 0];
  const roadMin = opts.roadMin ?? Math.min(14, 6 + radius * 0.25);
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < 180; i++){
    let x, z;
    if (circle){
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * maxR;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    } else {
      x = (Math.random() * 2 - 1) * maxR;
      z = (Math.random() * 2 - 1) * maxR;
    }
    if (Math.hypot(x - spawn[0], z - spawn[1]) < radius + 10) continue;
    const road = lmRoadDistance(x, z);
    if (road < roadMin) continue;
    const clear = lmClearance(x, z);
    if (clear >= radius) return { x, z, clear, road, rot: 0 };
    const score = clear * 2 + road * 0.35 - Math.hypot(x, z) * 0.05;
    if (score > bestScore){ bestScore = score; best = { x, z, clear, road, rot: 0 }; }
  }
  return best || { x: 0, z: 0, clear: 0, road: 0, rot: 0 };
}

/* نقطة على الشاطئ (للعوالم المائية): +Z المحلي يشير إلى البحر */
function lmFindShoreSpot(theme, radius){
  const R = 139;
  const spawn = theme.spawn || [0, 0];
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < 72; i++){
    const a = i / 72 * Math.PI * 2;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    if (Math.hypot(x - spawn[0], z - spawn[1]) < radius + 10) continue;
    const road = lmRoadDistance(x, z);
    const clear = lmClearance(x, z);
    const score = Math.min(clear, radius) + road * 0.5;
    if (clear >= radius * 0.5 && road >= 8) return { x, z, clear, road, rot: Math.PI / 2 - a };
    if (score > bestScore){ bestScore = score; best = { x, z, clear, road, rot: Math.PI / 2 - a }; }
  }
  return best || { x: R, z: 0, clear: 0, road: 0, rot: 0 };
}

/* ============================================================
   1) برج إرسال — صارٍ شبكي بمنصتين وأطباق هوائية وضوء تحذيري
   ============================================================ */
function lmBuildTransmissionTower(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();
  const H = 46;
  const levels = [1.2, 7.5, 14, 20.5, 27, 33, 39, 43.5, 46];
  const halfAt = (y) => 3.6 - (Math.min(y, H) / H) * 3.0;

  /* قاعدة خرسانية وأرصفة الزوايا */
  lmBox(ctx, g, M.concrete, 0, 0, 0, 8.6, 0.9, 8.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    lmBox(ctx, g, M.stoneDark, sx * 4.0, 0.9, sz * 4.0, 1.1, 0.8, 1.1);

  /* جسم الصاري الشبكي: كل القضبان في InstancedMesh واحد */
  const segs = [];
  const corner = (hx, y) => [[-hx, y, -hx], [hx, y, -hx], [hx, y, hx], [-hx, y, hx]];
  for (let i = 0; i < levels.length - 1; i++){
    const y0 = levels[i], y1 = levels[i + 1];
    const c0 = corner(halfAt(y0), y0), c1 = corner(halfAt(y1), y1);
    for (let k = 0; k < 4; k++){
      const k2 = (k + 1) % 4;
      segs.push([...c0[k], ...c1[k], 0.09]);        // أرجل مائلة
      segs.push([...c1[k], ...c1[k2], 0.05]);       // حلقة أفقية
      segs.push([...c0[k], ...c1[k2], 0.045]);      // تقاطع X
      segs.push([...c0[k2], ...c1[k], 0.045]);
    }
  }
  lmBars(ctx, g, M.metal, segs, 0.06);

  /* منصتا خدمة: أرضية + درابزين + كابينة + أطباق */
  const dishMat = lmMaterial(ctx, 'dish', 0xf0f3f6, { side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 });
  for (const py of [15.2, 30.4]){
    lmCyl(ctx, g, M.dark, 0, py, 0, 3.1, 0.35, 8);
    const rail = [];
    for (let k = 0; k < 8; k++){
      const a0 = k / 8 * Math.PI * 2, a1 = (k + 1) / 8 * Math.PI * 2;
      const p0 = [Math.cos(a0) * 3.0, py + 1.25, Math.sin(a0) * 3.0];
      const p1 = [Math.cos(a1) * 3.0, py + 1.25, Math.sin(a1) * 3.0];
      rail.push([...p0, ...p1, 0.04]);
      rail.push([p0[0], py + 0.35, p0[2], p0[0], py + 1.25, p0[2], 0.04]);
    }
    lmBars(ctx, g, M.metal, rail, 0.04);
    lmBox(ctx, g, M.dark, 1.6, py + 0.35, 0.6, 1.6, 1.3, 1.2);
    lmDish(ctx, g, dishMat, 2.3, py + 1.85, 0, 1.35, Math.PI * 0.15);
    lmDish(ctx, g, dishMat, -1.5, py + 1.55, 1.9, 1.0, Math.PI * 1.05);
    /* ضوء تحذيري أحمر */
    lmSphere(ctx, g, lmMaterial(ctx, 'beacon', 0xff3b30, { emissive: 0xff2d20, emissiveIntensity: 3.0, roughness: 0.4 }),
      0, py + 1.45, 2.9, 0.16, 0.16, 0.16, true);
  }

  /* صارٍ الهوائي الملوّن في القمة */
  let my = 46;
  for (let i = 0; i < 5; i++){
    const r = 0.42 - i * 0.055, h = 2.6;
    lmCyl(ctx, g, i % 2 ? M.red : M.white, 0, my, 0, r, h, 8);
    my += h;
    if (i < 4) lmBars(ctx, g, M.metal, [
      [-0.6, my, 0, 0.6, my, 0, 0.03],
      [0, my, -0.6, 0, my, 0.6, 0.03],
    ], 0.03);
  }
  lmSphere(ctx, g, lmMaterial(ctx, 'beacon', 0xff3b30, { emissive: 0xff2d20, emissiveIntensity: 3.0, roughness: 0.4 }),
    0, my + 0.3, 0, 0.28, 0.28, 0.28);

  /* سياج خفيف حول القاعدة */
  const fence = [];
  for (let k = 0; k < 8; k++){
    const a0 = k / 8 * Math.PI * 2, a1 = (k + 1) / 8 * Math.PI * 2, r = 7.4;
    fence.push([Math.cos(a0) * r, 1.05, Math.sin(a0) * r, Math.cos(a1) * r, 1.05, Math.sin(a1) * r, 0.03]);
    fence.push([Math.cos(a0) * r, 0.35, Math.sin(a0) * r, Math.cos(a0) * r, 1.05, Math.sin(a0) * r, 0.03]);
  }
  lmBars(ctx, g, M.metal, fence, 0.03);

  return {
    group: g,
    colliders: [{ minX: -4.5, maxX: 4.5, minZ: -4.5, maxZ: 4.5 }],
    circles: [],
    signAt: { x: 0, z: 6.6 },
    radius: 7,
  };
}

/* ============================================================
   2) ملعب رياضي — مدرجات بثلاث طبقات، مرميان، أبراج إضاءة وبوابة
   ============================================================ */
function lmBuildStadium(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();
  const RX = 24, RZ = 18;

  /* القاعدة والعشب */
  lmAdd(g, lmGeo(ctx, 'cyl32', () => new THREE.CylinderGeometry(1, 1, 1, 32)), M.concrete, 0, -0.25, 0, RX + 3.5, 0.5, RZ + 3.5);
  lmAdd(g, lmGeo(ctx, 'circle', () => new THREE.CircleGeometry(1, 40)), M.green, 0, 0.07, 0, RX - 7, RZ - 7, 1, -Math.PI / 2);

  /* خطوط الملعب */
  lmAdd(g, lmGeo(ctx, 'ring', () => new THREE.RingGeometry(0.965, 1, 48)), M.white, 0, 0.12, 0, RX - 7, RZ - 7, 1, -Math.PI / 2);
  lmAdd(g, lmGeo(ctx, 'ring', () => new THREE.RingGeometry(0.88, 1, 32)), M.white, 0, 0.12, 0, 4.2, 4.2, 1, -Math.PI / 2);
  lmBox(ctx, g, M.white, 0, 0.12, 0, 0.35, 0.03, (RZ - 7) * 2);

  /* المرميان والشباك */
  const netMat = lmMaterial(ctx, 'net', 0xffffff, { transparent: true, opacity: 0.18, roughness: 1 });
  for (const sx of [-1, 1]){
    const gx = sx * (RX - 8.5);
    lmCyl(ctx, g, M.white, gx, 0.1, 0, 0.14, 2.6, 8);
    lmCyl(ctx, g, M.white, gx, 0.1, -4.4, 0.14, 2.6, 8);
    lmBox(ctx, g, M.white, gx, 2.55, -2.2, 0.16, 0.16, 4.7);
    lmBox(ctx, g, netMat, gx, 0.2, -2.2, 0.05, 2.4, 4.3);
  }

  /* المدرجات: ثلاث طبقات حول البيضاوي بألوان مقاعد */
  const seatMat = lmMaterial(ctx, 'seat', 0xffffff, { roughness: 0.7 });
  const tiers = [
    { a: 18.4, b: 12.8, n: 26, h: 1.5, y: 0.1,  color: 0xd8dde4 },
    { a: 20.6, b: 14.6, n: 28, h: 1.6, y: 1.15, color: ctx.accent },
    { a: 22.8, b: 16.4, n: 30, h: 1.7, y: 2.3,  color: 0xe8edf3 },
  ];
  const items = [];
  for (const t of tiers){
    for (let i = 0; i < t.n; i++){
      const a = i / t.n * Math.PI * 2;
      items.push({
        x: Math.cos(a) * t.a, y: t.y + t.h / 2, z: Math.sin(a) * t.b,
        sx: (2 * Math.PI * t.a) / t.n * 1.18, sy: t.h, sz: 2.6,
        ry: -a - Math.PI / 2, color: t.color,
      });
    }
  }
  lmInstBoxes(ctx, g, seatMat, items, true);

  /* الجدار الخارجي مع فتحة البوابة عند +Z */
  const wallItems = [];
  for (let i = 0; i < 26; i++){
    const a = i / 26 * Math.PI * 2;
    if (Math.abs(lmAngDiff(a, Math.PI / 2)) < 0.22) continue;
    wallItems.push({ x: Math.cos(a) * 25.8, y: 2.2, z: Math.sin(a) * 19.8, sx: 6.6, sy: 4.4, sz: 1.1, ry: -a - Math.PI / 2 });
  }
  lmInstBoxes(ctx, g, M.concrete, wallItems);
  lmTorus(ctx, g, M.neon, 0, 4.45, 0, 25.8, 19.8, 22, Math.PI / 2, 0, 0, 'torusThin');

  /* مظلة خفيفة وأعمدة حاملة */
  const canopy = [];
  for (let i = 0; i < 24; i++){
    const a = i / 24 * Math.PI * 2;
    canopy.push({ x: Math.cos(a) * 24.2, y: 7.4, z: Math.sin(a) * 18.4, sx: 6.8, sy: 0.22, sz: 3.2, ry: -a - Math.PI / 2, rz: 0.16 });
  }
  lmInstBoxes(ctx, g, M.white, canopy);
  const roofBars = [];
  for (let i = 0; i < 12; i++){
    const a = i / 12 * Math.PI * 2;
    roofBars.push([Math.cos(a) * 24.2, 4.4, Math.sin(a) * 18.4, Math.cos(a) * 24.2, 7.3, Math.sin(a) * 18.4, 0.07]);
  }
  lmBars(ctx, g, M.metal, roofBars);

  /* أبراج الإضاءة الأربعة */
  const colliders = [];
  for (let k = 0; k < 4; k++){
    const a = Math.PI / 4 + k * Math.PI / 2;
    const x = Math.cos(a) * 27.5, z = Math.sin(a) * 21.4;
    const face = -a - Math.PI / 2; // اتجاه اللوحة نحو الملعب
    lmCyl(ctx, g, M.metal, x, 0, z, 0.22, 14, 8);
    lmBox(ctx, g, M.dark, x, 14, z, 2.6, 1.5, 0.5, face);
    lmBox(ctx, g, M.lamp, x - Math.cos(a) * 0.28, 14.25, z - Math.sin(a) * 0.28, 2.2, 1.0, 0.2, face);
    colliders.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8 });
  }

  /* البوابة الرئيسية عند +Z */
  for (const sx of [-1, 1]) lmBox(ctx, g, M.stoneDark, sx * 3.6, 0, RZ + 3.4, 1.4, 5.2, 1.4);
  lmBox(ctx, g, M.stoneDark, 0, 5.2, RZ + 3.4, 8.6, 0.9, 1.6);
  lmBox(ctx, g, M.neon, 0, 5.55, RZ + 4.25, 7.0, 0.35, 0.12);

  /* تصادم حلقي: 12 صندوقًا حول المدرجات مع فتحة عند البوابة */
  for (let i = 0; i < 12; i++){
    if (i === 3) continue; // فتحة الدخول (الزاوية 90°)
    const a = i / 12 * Math.PI * 2;
    const cx = Math.cos(a) * 22.6, cz = Math.sin(a) * 16.4;
    colliders.push({ minX: cx - 5.2, maxX: cx + 5.2, minZ: cz - 5.2, maxZ: cz + 5.2 });
  }

  return {
    group: g,
    colliders,
    circles: [],
    signAt: { x: 0, z: RZ + 6.5 },
    radius: 28,
  };
}

/* ============================================================
   3) مسجد بمئذنة — قاعة صلاة وقبة ذهبية وفناء ونافورة وأروقة
   ============================================================ */
function lmBuildMosque(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();
  const FLOOR = 0.5;

  /* المنصة والساحة */
  lmBox(ctx, g, M.stone, 0, 0, 0, 22, FLOOR, 18);

  /* قاعة الصلاة في الخلف */
  lmBox(ctx, g, M.marble, 0, FLOOR, -4.5, 14.5, 7.2, 8);
  lmBox(ctx, g, M.gold, 0, FLOOR + 7.0, -4.5, 15.2, 0.32, 8.7);
  lmBox(ctx, g, M.neon, 0, FLOOR + 6.2, -0.45, 14.8, 0.16, 0.14);

  /* نوافذ مقوّسة على الواجهة + الباب */
  for (const wx of [-5.4, -2.7, 2.7, 5.4]){
    lmBox(ctx, g, M.darkGlass, wx, FLOOR + 1.7, -0.42, 1.1, 2.2, 0.16);
    lmAdd(g, lmGeo(ctx, 'hemi', () => new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
      M.darkGlass, wx, FLOOR + 3.9, -0.42, 0.55, 0.55, 0.3);
    lmBox(ctx, g, M.gold, wx, FLOOR + 1.4, -0.36, 1.3, 0.14, 0.2);
  }
  lmBox(ctx, g, M.dark, 0, FLOOR, -0.42, 2.6, 3.2, 0.22);
  lmBox(ctx, g, M.gold, 0, FLOOR + 3.2, -0.36, 3.2, 0.22, 0.3);

  /* القبة الرئيسية والقبتان الجانبيتان */
  const hemi = lmGeo(ctx, 'hemi', () => new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2));
  lmCyl(ctx, g, M.stone, 0, FLOOR + 7.4, -4.5, 4.5, 1.2, 16);
  lmAdd(g, hemi, M.dome, 0, FLOOR + 8.6, -4.5, 4.6, 3.8, 4.6);
  lmCyl(ctx, g, M.gold, 0, FLOOR + 12.3, -4.5, 0.09, 1.2, 6);
  lmCrescent(ctx, g, M.gold, 0, FLOOR + 13.8, -4.5, 0.55);
  for (const sx of [-5.2, 5.2]){
    lmCyl(ctx, g, M.stone, sx, FLOOR + 7.1, -4.5, 1.7, 0.7, 12);
    lmAdd(g, hemi, M.dome, sx, FLOOR + 7.8, -4.5, 1.8, 1.5, 1.8);
  }

  /* المئذنة في الزاوية الأمامية */
  const mx = 8.8, mz = 5.4;
  lmBox(ctx, g, M.stone, mx, FLOOR, mz, 2.6, 3.2, 2.6);
  lmCyl(ctx, g, M.marble, mx, FLOOR + 3.2, mz, 1.35, 4.6, 12);
  lmCyl(ctx, g, M.stone, mx, FLOOR + 7.8, mz, 1.75, 0.5, 12);
  const rail = [];
  for (let k = 0; k < 10; k++){
    const a0 = k / 10 * Math.PI * 2, a1 = (k + 1) / 10 * Math.PI * 2;
    rail.push([mx + Math.cos(a0) * 1.65, FLOOR + 8.6, mz + Math.sin(a0) * 1.65,
      mx + Math.cos(a1) * 1.65, FLOOR + 8.6, mz + Math.sin(a1) * 1.65, 0.03]);
    rail.push([mx + Math.cos(a0) * 1.65, FLOOR + 8.0, mz + Math.sin(a0) * 1.65,
      mx + Math.cos(a0) * 1.65, FLOOR + 8.6, mz + Math.sin(a0) * 1.65, 0.03]);
  }
  lmBars(ctx, g, M.metal, rail);
  lmCyl(ctx, g, M.marble, mx, FLOOR + 8.3, mz, 1.1, 4.2, 12);
  lmCyl(ctx, g, M.stone, mx, FLOOR + 12.5, mz, 1.45, 0.45, 12);
  lmCyl(ctx, g, M.marble, mx, FLOOR + 12.95, mz, 0.85, 3.0, 12);
  /* كشك القمة */
  lmCyl(ctx, g, M.stone, mx, FLOOR + 15.95, mz, 1.15, 0.3, 8);
  for (let k = 0; k < 4; k++){
    const a = k / 4 * Math.PI * 2;
    lmCyl(ctx, g, M.marble, mx + Math.cos(a) * 0.85, FLOOR + 16.25, mz + Math.sin(a) * 0.85, 0.12, 1.3, 6);
  }
  lmAdd(g, hemi, M.dome, mx, FLOOR + 17.55, mz, 1.05, 0.9, 1.05);
  lmCyl(ctx, g, M.gold, mx, FLOOR + 18.4, mz, 0.06, 0.9, 6);
  lmCrescent(ctx, g, M.gold, mx, FLOOR + 19.45, mz, 0.42);

  /* الأروقة الجانبية */
  for (const sx of [-1, 1]){
    const ax = sx * 10.2;
    lmBox(ctx, g, M.marble, ax, FLOOR + 2.9, 0, 1.2, 0.35, 13);
    for (let z = -5.5; z <= 5.5; z += 2.75) lmCyl(ctx, g, M.marble, ax, FLOOR, z, 0.24, 2.9, 8);
    for (let z = -4.1; z <= 4.1; z += 2.75)
      lmAdd(g, hemi, M.marble, ax, FLOOR + 2.9, z + 1.37, 0.55, 0.5, 0.35);
  }

  /* السور الأمامي والبوابة */
  lmBox(ctx, g, M.stone, -6.6, FLOOR, 8.6, 8.4, 2.6, 0.7);
  lmBox(ctx, g, M.stone, 6.6, FLOOR, 8.6, 8.4, 2.6, 0.7);
  lmBox(ctx, g, M.stone, 0, FLOOR + 2.6, 8.6, 4.8, 0.8, 0.7);
  for (const sx of [-1, 1]) lmCyl(ctx, g, M.gold, sx * 2.4, FLOOR, 8.6, 0.18, 2.6, 8);

  /* النافورة */
  lmCyl(ctx, g, M.stone, 0, FLOOR, 3.5, 2.3, 0.65, 8);
  lmAdd(g, lmGeo(ctx, 'cyl16', () => new THREE.CylinderGeometry(1, 1, 1, 16)),
    lmMaterial(ctx, 'water', 0x35c4d8, { metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.8 }),
    0, FLOOR + 0.65, 3.5, 2.0, 0.08, 2.0);
  lmCyl(ctx, g, M.marble, 0, FLOOR + 0.7, 3.5, 0.4, 1.1, 8);
  lmAdd(g, hemi, M.gold, 0, FLOOR + 1.8, 3.5, 0.55, 0.4, 0.55);

  /* نخيل وأعمدة إضاءة */
  lmPalm(ctx, g, -8.6, -6.6);
  lmPalm(ctx, g, -8.6, 6.2);
  for (const [lx, lz] of [[-5.6, 8.2], [5.6, 8.2], [-5.6, 0.8], [5.6, 0.8]]){
    lmCyl(ctx, g, M.dark, lx, FLOOR, lz, 0.08, 2.2, 6);
    lmBox(ctx, g, M.lamp, lx, FLOOR + 2.2, lz, 0.36, 0.4, 0.36);
  }

  return {
    group: g,
    colliders: [
      { minX: -7.4, maxX: 7.4, minZ: -8.7, maxZ: -0.2 },      // قاعة الصلاة
      { minX: -11.3, maxX: -9.1, minZ: -6.8, maxZ: 6.8 },     // رواق غربي
      { minX: 9.1, maxX: 11.3, minZ: -6.8, maxZ: 6.8 },       // رواق شرقي
      { minX: -11.0, maxX: -2.4, minZ: 8.2, maxZ: 9.0 },      // السور الأمامي
      { minX: 2.4, maxX: 11.0, minZ: 8.2, maxZ: 9.0 },
    ],
    circles: [{ x: mx, z: mz, r: 1.9 }, { x: 0, z: 3.5, r: 2.4 }],
    signAt: { x: 0, z: 12.5 },
    radius: 13.5,
  };
}

/* ============================================================
   4) ميناء بسفن — رصيف حجري، رصيف خشبي، رافعة، مخزن، وثلاث سفن
   المحور المحلي: +Z نحو البحر (يُدار المجموعة عند الشاطئ)
   ============================================================ */
function lmBuildHarbor(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();
  const deckTop = 0.55;

  /* الرصيف الحجري الرئيسي */
  lmBox(ctx, g, M.stoneDark, 0, -0.9, -2, 28, 1.45, 8);
  lmBox(ctx, g, M.stone, 0, deckTop, -2, 28.4, 0.17, 8.4);

  /* ممشى خشبي يمتد نحو البحر */
  lmBox(ctx, g, M.wood, 0, 0.14, 9, 5.2, 0.36, 14.5);
  for (let z = 3; z <= 15; z += 3){
    for (const sx of [-1, 1]) lmCyl(ctx, g, M.dark, sx * 2.0, -1.2, z, 0.22, 1.7, 8);
  }
  /* حواجز خشبية على طرف الممشى */
  for (const sx of [-1, 1]){
    for (let z = 2.5; z <= 15.5; z += 2.6) lmCyl(ctx, g, M.wood, sx * 2.45, 0.5, z, 0.07, 0.9, 6);
    lmBars(ctx, g, M.wood, [[sx * 2.45, 1.3, 2.5, sx * 2.45, 1.3, 15.5, 0.05]], 0.05);
  }
  /* مرابط الحبال على الرصيف */
  for (let x = -12; x <= 12; x += 4) lmCyl(ctx, g, M.dark, x, deckTop + 0.17, 1.3, 0.16, 0.5, 8);

  /* المخزن */
  lmBox(ctx, g, M.wood, -9, -0.2, -4.2, 8, 3.2, 3.6);
  lmCone(ctx, g, M.red, -9, 3.0, -4.2, 6.2, 1.3, 4, Math.PI / 4);
  lmBox(ctx, g, M.darkGlass, -9, 1.2, -2.35, 1.6, 0.9, 0.08);

  /* الرافعة */
  lmBox(ctx, g, M.dark, -9.5, deckTop, -2.5, 2.4, 1.0, 2.4);
  const cb = [];
  const top = [-9.5, 10.5, -2.5];
  for (const [dx, dz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]])
    cb.push([-9.5 + dx * 1.1, deckTop + 1.0, -2.5 + dz * 1.1, ...top, 0.16]);
  cb.push([-9.5, 10.4, -2.5, -3.2, 10.4, -2.5, 0.14]);
  cb.push([-9.5, 10.4, -2.5, -9.5, 10.4, 4.5, 0.14]);
  cb.push([-3.2, 10.4, -2.5, -3.2, 6.6, -2.5, 0.03]);
  cb.push([-9.5, 10.4, 4.5, -9.5, 6.9, 4.5, 0.03]);
  lmBars(ctx, g, M.metal, cb);
  lmBox(ctx, g, M.gold, -3.2, 6.2, -2.5, 0.5, 0.5, 0.5);
  lmBox(ctx, g, M.gold, -9.5, 6.4, 4.5, 0.4, 0.5, 0.4);

  /* صناديق وبراميل على الرصيف */
  for (const [cx, cz, s] of [[6, 0, 1.2], [-6, 1, 1.0], [7.4, -1.2, 0.9]]){
    lmBox(ctx, g, M.wood, cx, deckTop + 0.17, cz, s, s, s);
    lmBox(ctx, g, M.stoneDark, cx, deckTop + 0.17 + s, cz, s * 0.9, 0.08, s * 0.9);
  }

  /* ---------- سفينة شراعية ---------- */
  const sailboat = new THREE.Group(); sailboat.position.set(8.5, -0.28, 10.5); g.add(sailboat);
  lmAdd(sailboat, lmGeo(ctx, 'sphereLo', () => new THREE.SphereGeometry(1, 8, 6)), M.dark, 0, 0.05, 0, 1.5, 0.55, 3.4);
  lmBox(ctx, sailboat, M.wood, 0, 0.3, -0.4, 2.2, 0.25, 4.6);
  lmBox(ctx, sailboat, M.red, 0, 0.55, -1.6, 1.5, 0.12, 0.8);
  lmCyl(ctx, sailboat, M.wood, 0, 0.55, 0.5, 0.09, 6.2, 6);
  lmSail(ctx, sailboat, M.sail, 0.06, 0.9, 0.5, 3.2, 5.2, Math.PI / 2);
  lmSail(ctx, sailboat, M.sail, -0.06, 0.9, 0.3, 2.2, 3.5, Math.PI / 2);
  lmBars(ctx, sailboat, M.wood, [[0, 6.7, 0.5, 0, 6.7, -2.4, 0.04]], 0.04);

  /* ---------- سفينة شحن ---------- */
  const cargo = new THREE.Group(); cargo.position.set(-8, -0.28, 13); g.add(cargo);
  lmBox(ctx, cargo, M.dark, 0, 0.1, 0, 5.2, 2.2, 12);
  lmAdd(cargo, lmGeo(ctx, 'cone8', () => new THREE.ConeGeometry(1, 1, 8)), M.dark, 0, 1.2, -6, 2.6, 3.0, 2.6, -Math.PI / 2, 0, 0);
  lmBox(ctx, cargo, M.white, 0, 2.3, 4.2, 4.2, 3.0, 2.6);
  lmBox(ctx, cargo, M.darkGlass, 0, 3.4, 5.55, 3.6, 0.9, 0.1);
  lmBox(ctx, cargo, M.red, 0, 5.3, 4.2, 4.6, 0.2, 2.9);
  const contColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++){
    lmBox(ctx, cargo, lmMaterial(ctx, 'cont' + ((i + j) % contColors.length), contColors[(i + j) % contColors.length], { roughness: 0.7 }),
      -1.2 + j * 2.4, 2.3 + i * 1.05, -3.2 + i * 1.3, 2.2, 1.0, 2.6);
  }
  lmCyl(ctx, cargo, M.metal, 0, 2.3, -4.6, 0.18, 2.4, 8);

  /* ---------- قارب صيد صغير ---------- */
  const fish = new THREE.Group(); fish.position.set(9.5, -0.28, 15.5); g.add(fish);
  lmAdd(fish, lmGeo(ctx, 'sphereLo', () => new THREE.SphereGeometry(1, 8, 6)), M.white, 0, 0.1, 0, 1.1, 0.5, 2.4);
  lmBox(ctx, fish, M.wood, 0, 0.32, 0, 1.8, 0.2, 3.4);
  lmBox(ctx, fish, M.red, 0, 0.5, 0.4, 1.1, 1.0, 1.1);
  lmBox(ctx, fish, M.darkGlass, 0, 1.1, 0.95, 1.0, 0.4, 0.08);
  lmCyl(ctx, fish, M.metal, 0.5, 0.5, -0.6, 0.05, 2.6, 6);
  lmBars(ctx, fish, M.dark, [[0.5, 3.0, -0.6, 0.5, 0.7, 1.2, 0.03]], 0.03);

  /* عوّامات ملونة */
  for (const [bx, bz, bc] of [[0, 6.5, 0xef4444], [3.5, 18, 0xf59e0b], [-3, 20, 0x22d3ee]]){
    lmSphere(ctx, g, lmMaterial(ctx, 'buoy' + bc, bc, { roughness: 0.6 }), bx, -0.05, bz, 0.35, 0.35, 0.35, true);
    lmCyl(ctx, g, M.dark, bx, 0.15, bz, 0.04, 1.0, 5);
  }

  return {
    group: g,
    colliders: [
      { minX: -14.2, maxX: 14.2, minZ: -6.2, maxZ: 2.2 },   // الرصيف الحجري
      { minX: -13.2, maxX: -4.8, minZ: -6.2, maxZ: -2.2 }, // المخزن والرافعة
      { minX: -11.0, maxX: -5.0, minZ: 8.5, maxZ: 17.5 },  // سفينة الشحن
    ],
    circles: [
      { x: 8.5, z: 10.5, r: 3.4 },  // الشراعية
      { x: 9.5, z: 15.5, r: 2.4 },  // قارب الصيد
      { x: -9.5, z: -2.5, r: 1.6 }, // الرافعة
    ],
    signAt: { x: 0, z: -5.6 },
    radius: 16,
  };
}

/* ============================================================
   5) أهرامات — ثلاثة أهرامات بقمم ذهبية، طريق موكبي، أبو الهول، مسلّتان
   ============================================================ */
function lmBuildPyramids(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();
  const lava = ctx.key === 'planet_lava';
  const bodyMat = lava ? lmMaterial(ctx, 'basalt', 0x3a2a26, { roughness: 0.95 }) : M.sand;

  /* هرم: مخروط رباعي مع أضلاع بارزة وقمة ذهبية */
  function pyramid(x, z, base, h){
    const r = base / Math.SQRT2;
    lmCone(ctx, g, bodyMat, x, 0, z, r, h, 4, Math.PI / 4);
    const edge = [];
    for (let k = 0; k < 4; k++){
      const a = Math.PI / 4 + k * Math.PI / 2;
      edge.push([x + Math.cos(a) * r, 0, z + Math.sin(a) * r, x, h, z, 0.12]);
    }
    lmBars(ctx, g, M.stoneDark, edge);
    lmCone(ctx, g, M.gold, x, h - 1.1, z, Math.min(1.3, r * 0.16), 1.15, 4, Math.PI / 4);
    if (lava){ // شقوق متوهجة على الوجه الأمامي
      lmBars(ctx, g, lmMaterial(ctx, 'lavaSeam', 0xff6a3c, { emissive: 0xff3d00, emissiveIntensity: 2.4, roughness: 0.6 }), [
        [x - r * 0.35, 0.3, z + r * 0.7, x - r * 0.1, h * 0.5, z + r * 0.45, 0.05],
        [x + r * 0.2, 0.3, z + r * 0.7, x + r * 0.05, h * 0.35, z + r * 0.55, 0.04],
      ], 0.05);
    }
  }
  pyramid(0, 0, 24, 15);
  pyramid(-16, 8, 14, 9);
  pyramid(12, 11, 8, 5);

  /* مدخل الهرم الأكبر */
  lmBox(ctx, g, M.stoneDark, 0, 0, 12.05, 2.2, 3.0, 0.5);
  lmBox(ctx, g, M.gold, 0, 3.0, 12.0, 2.8, 0.25, 0.6);
  lmBox(ctx, g, M.neon, 0, 0.1, 12.3, 1.4, 2.2, 0.18);

  /* الطريق الموكبي */
  for (let i = 0; i < 5; i++) lmBox(ctx, g, M.stone, 0, 0, 13 + i * 2.4, 4.4, 0.3, 2.0);
  for (const sx of [-1, 1]) lmBox(ctx, g, M.stoneDark, sx * 2.5, 0, 16, 0.5, 0.8, 12);

  /* أبو الهول */
  const sph = new THREE.Group(); sph.position.set(0, 0, 20); g.add(sph);
  lmBox(ctx, sph, M.sand, 0, 0, 0, 4.6, 1.8, 2.2);
  lmBox(ctx, sph, M.sand, 0, 0, 1.6, 1.7, 1.5, 1.4);
  lmBox(ctx, sph, M.sand, 0, 1.5, 1.8, 1.4, 1.4, 1.2);
  lmAdd(sph, lmGeo(ctx, 'cone4', () => new THREE.ConeGeometry(1, 1, 4)), M.stoneDark,
    0, 2.1, 1.35, 1.3, 1.0, 1.2, 0, Math.PI / 4, 0);
  lmBox(ctx, sph, M.stoneDark, 0, 1.85, 2.35, 0.9, 0.6, 0.18);
  lmBox(ctx, sph, M.sand, 0, 0, 2.4, 1.1, 0.5, 1.4);
  lmBox(ctx, sph, M.sand, -1.1, 0, 2.5, 0.5, 0.45, 1.2);
  lmBox(ctx, sph, M.sand, 1.1, 0, 2.5, 0.5, 0.45, 1.2);

  /* مسلّتان */
  for (const sx of [-1, 1]){
    lmBox(ctx, g, M.stone, sx * 5.5, 0, 23.5, 0.9, 6.5, 0.9);
    lmCone(ctx, g, M.gold, sx * 5.5, 6.5, 23.5, 0.65, 0.9, 4, Math.PI / 4);
  }

  /* حجارة متتناثرة ونخيل */
  for (const [rx, rz, s] of [[-6, 14, 1.1], [7, 9, 0.8], [-3, 8, 0.6], [10, 16, 0.9], [-10, 17, 0.7]]){
    lmAdd(g, lmGeo(ctx, 'sphereLo', () => new THREE.SphereGeometry(1, 8, 6)), M.sand,
      rx, 0.25 * s, rz, s, s * 0.5, s * 0.8, 0, rz, 0);
  }
  lmPalm(ctx, g, -11, -4);
  lmPalm(ctx, g, 11, 2);

  return {
    group: g,
    colliders: [
      { minX: -12, maxX: 12, minZ: -12, maxZ: 12 },          // الهرم الأكبر
      { minX: -23, maxX: -9, minZ: 1, maxZ: 15 },            // الثاني
      { minX: 8, maxX: 16, minZ: 7, maxZ: 15 },              // الثالث
      { minX: -2.6, maxX: 2.6, minZ: 18.6, maxZ: 21.8 },     // أبو الهول
      { minX: -6.2, maxX: -4.8, minZ: 22.8, maxZ: 24.2 },    // المسلة اليسرى
      { minX: 4.8, maxX: 6.2, minZ: 22.8, maxZ: 24.2 },      // المسلة اليمنى
    ],
    circles: [],
    signAt: { x: 0, z: 26.5 },
    radius: 27,
  };
}

/* ============================================================
   6) منارة — أشرطة حمراء وبيضاء، شرفة، غرفة مصباح وحزمة ضوء دوّارة
   ============================================================ */
function lmBuildLighthouse(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();

  /* صخور القاعدة */
  const rockMat = lmMaterial(ctx, 'rock', 0x7d838c, { roughness: 0.98, flatShading: true });
  for (const [rx, rz, s] of [[-3.4, 1.2, 1.5], [3.2, 2.0, 1.2], [-1.8, -3.0, 1.3], [2.8, -2.6, 1.0], [0.4, 3.8, 1.1]]){
    lmAdd(g, lmGeo(ctx, 'dodeca', () => new THREE.DodecahedronGeometry(1, 0)), rockMat,
      rx, 0.3 * s, rz, s, s * 0.6, s * 0.8, 0, rx, 0);
  }

  /* البرج المخطط */
  lmCyl(ctx, g, M.concrete, 0, 0, 0, 3.8, 1.0, 16);
  const bands = [M.white, M.red];
  const radii = [3.0, 2.7, 2.45, 2.2, 1.95, 1.75];
  let y = 1.0;
  radii.forEach((r, i) => { lmCyl(ctx, g, bands[i % 2], 0, y, 0, r, 3.15, 16); y += 3.15; });

  /* الباب والنوافذ */
  lmBox(ctx, g, M.dark, 0, 1.0, 2.85, 1.1, 2.1, 0.4);
  lmBox(ctx, g, M.gold, 0, 3.1, 2.8, 1.5, 0.22, 0.5);
  for (const [wy, wa, wr] of [[6.2, 0.3, 2.82], [10.4, 2.2, 2.32], [14.6, 4.0, 1.88]]){
    lmBox(ctx, g, M.darkGlass, Math.cos(wa) * wr, wy, Math.sin(wa) * wr, 0.6, 1.0, 0.24, -wa + Math.PI / 2);
  }

  /* شرفة المراقبة والدرابزين */
  lmCyl(ctx, g, M.dark, 0, 19.9, 0, 2.35, 0.4, 16);
  const rail = [];
  for (let k = 0; k < 12; k++){
    const a0 = k / 12 * Math.PI * 2, a1 = (k + 1) / 12 * Math.PI * 2;
    rail.push([Math.cos(a0) * 2.2, 21.2, Math.sin(a0) * 2.2, Math.cos(a1) * 2.2, 21.2, Math.sin(a1) * 2.2, 0.035]);
    rail.push([Math.cos(a0) * 2.2, 20.3, Math.sin(a0) * 2.2, Math.cos(a0) * 2.2, 21.2, Math.sin(a0) * 2.2, 0.035]);
  }
  lmBars(ctx, g, M.metal, rail);

  /* غرفة المصباح */
  lmCyl(ctx, g, M.glass, 0, 20.3, 0, 1.35, 2.3, 12);
  const mullions = [];
  for (let k = 0; k < 8; k++){
    const a = k / 8 * Math.PI * 2;
    mullions.push([Math.cos(a) * 1.32, 20.3, Math.sin(a) * 1.32, Math.cos(a) * 1.32, 22.6, Math.sin(a) * 1.32, 0.04]);
  }
  lmBars(ctx, g, M.metal, mullions);
  lmCyl(ctx, g, M.dark, 0, 22.6, 0, 1.5, 0.25, 12);
  lmCone(ctx, g, M.red, 0, 22.85, 0, 1.75, 1.6, 12);
  lmCyl(ctx, g, M.gold, 0, 24.4, 0, 0.07, 1.0, 6);
  lmSphere(ctx, g, M.gold, 0, 25.5, 0, 0.16, 0.16, 0.16);

  /* المصباح والحزمة الدوّارة */
  lmSphere(ctx, g, lmMaterial(ctx, 'lens', 0xfff6c8, { emissive: 0xffe9a0, emissiveIntensity: 3.4, roughness: 0.3 }),
    0, 21.5, 0, 0.55, 0.7, 0.55);
  const beamG = new THREE.Group();
  beamG.position.y = 21.5;
  g.add(beamG);
  const beamMat = lmMaterial(ctx, 'beam', 0xfff3c0, {
    emissive: 0xffe9a0, emissiveIntensity: 0.8, transparent: true, opacity: 0.10,
    roughness: 1, side: THREE.DoubleSide, depthWrite: false,
  });
  const beamGeo = lmGeo(ctx, 'beamCone', () => new THREE.ConeGeometry(1, 1, 10, 1, true));
  for (const s of [-1, 1]){
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(s * 7.5, 0, 0);
    beam.rotation.z = s * Math.PI / 2;
    beam.scale.set(2.4, 15, 2.4);
    beamG.add(beam);
  }

  /* سياج منخفض */
  const f = [];
  for (let k = 0; k < 10; k++){
    const a0 = k / 10 * Math.PI * 2, a1 = (k + 1) / 10 * Math.PI * 2;
    f.push([Math.cos(a0) * 5.2, 0.9, Math.sin(a0) * 5.2, Math.cos(a1) * 5.2, 0.9, Math.sin(a1) * 5.2, 0.035]);
    f.push([Math.cos(a0) * 5.2, 0.25, Math.sin(a0) * 5.2, Math.cos(a0) * 5.2, 0.9, Math.sin(a0) * 5.2, 0.035]);
  }
  lmBars(ctx, g, M.dark, f);

  return {
    group: g,
    colliders: [],
    circles: [{ x: 0, z: 0, r: 4.1 }],
    spins: [{ obj: beamG, speed: 0.7, axis: 'y' }],
    signAt: { x: 0, z: 5.9 },
    radius: 6.5,
  };
}

/* ============================================================
   7) معبد أطلال — منصة، أعمدة مكسورة، عتبات، جدار، مذبح وتمثال مهدّم
   ============================================================ */
function lmBuildRuinsTemple(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();
  const FLOOR = 0.56;

  /* المنصة الدرجية والأرضية */
  lmBox(ctx, g, M.stone, 0, 0, 0, 18, 0.22, 14);
  lmBox(ctx, g, M.stoneDark, 0, 0.22, 0, 16.4, 0.22, 12.4);
  lmBox(ctx, g, M.stone, 0, 0.44, 0, 15.2, 0.12, 11.2);

  /* عمود: قواعد، أسطوانات، تاج أو كسر */
  const colMat = M.marble;
  function column(x, z, h, broken){
    const drumR = 0.42;
    lmBox(ctx, g, M.stoneDark, x, FLOOR, z, drumR * 2.6, 0.28, drumR * 2.6);
    const n = Math.max(1, Math.round(h / 1.1));
    for (let i = 0; i < n; i++){
      const dh = h / n;
      lmCyl(ctx, g, colMat, x, FLOOR + 0.28 + i * dh, z, drumR * (1 - i * 0.03), dh, 10);
      if (i < n - 1)
        lmTorus(ctx, g, M.stoneDark, x, FLOOR + 0.28 + (i + 1) * dh, z, drumR * 1.06, drumR * 1.06, drumR * 1.06, Math.PI / 2, 0, 0, 'torusThin');
    }
    const top = FLOOR + 0.28 + h;
    if (!broken){
      lmBox(ctx, g, M.stoneDark, x, top, z, drumR * 2.8, 0.35, drumR * 2.8);
      lmBox(ctx, g, M.stoneDark, x, top + 0.35, z, drumR * 3.2, 0.18, drumR * 3.2);
    } else {
      lmBox(ctx, g, M.stoneDark, x, top, z, drumR * 2.2, 0.3, drumR * 2.2, 0.3);
    }
    return top;
  }

  /* الصف الأمامي والخلفي */
  const columns = [
    [-6, 4.2, 6.5, false], [-2, 4.2, 2.2, true], [2, 4.2, 5.8, false], [6, 4.2, 0.8, true],
    [-6, -4.2, 6.2, false], [-2, -4.2, 6.4, false], [2, -4.2, 1.4, true], [6, -4.2, 3.2, true],
  ];
  for (const [x, z, h, broken] of columns) column(x, z, h, broken);

  /* عتبات فوق الأعمدة السليمة */
  lmBox(ctx, g, M.stoneDark, -4, 7.9, 4.2, 4.6, 0.6, 0.9);
  lmBox(ctx, g, M.stoneDark, -4, 7.8, -4.2, 4.4, 0.55, 0.9);
  lmBox(ctx, g, M.stoneDark, -4, 8.5, 4.2, 0.8, 0.5, 1.1, 0.2);

  /* جدار خلفي مهترئ بفتحة باب */
  lmBox(ctx, g, M.stone, -6.5, FLOOR, -6, 3.2, 5.2, 0.9);
  lmBox(ctx, g, M.stone, 6.5, FLOOR, -6, 3.2, 4.4, 0.9);
  lmBox(ctx, g, M.stone, 0, FLOOR + 4.5, -6, 10.0, 0.9, 0.9);
  lmBox(ctx, g, M.gold, 0, FLOOR + 4.5, -6.55, 10.2, 0.18, 0.2);

  /* المذبح */
  lmBox(ctx, g, M.stoneDark, 0, FLOOR, 0.5, 3.0, 1.0, 2.0);
  lmCyl(ctx, g, M.gold, 0, FLOOR + 1.0, 0.5, 0.7, 0.3, 12);
  lmAdd(g, lmGeo(ctx, 'hemiDown', () => new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
    M.gold, 0, FLOOR + 1.3, 0.5, 0.8, 0.5, 0.8);

  /* تمثال مهدّم */
  lmBox(ctx, g, M.stoneDark, -6.8, FLOOR, 1.5, 1.6, 0.7, 1.6);
  lmBox(ctx, g, M.marble, -6.8, FLOOR + 0.7, 1.5, 1.2, 1.8, 0.9, 0.2);
  lmSphere(ctx, g, M.marble, -7.0, FLOOR + 2.8, 1.7, 0.5, 0.55, 0.5);
  lmBox(ctx, g, M.marble, -6.1, FLOOR + 1.1, 1.5, 0.45, 1.2, 0.45, 0.4);

  /* عمود ساقط */
  lmAdd(g, lmGeo(ctx, 'cyl10', () => new THREE.CylinderGeometry(1, 1, 1, 10)), colMat,
    3.0, FLOOR + 0.45, -1.5, 0.4, 5.0, 0.4, 0, 0, Math.PI / 2);
  lmBox(ctx, g, M.stoneDark, 6.2, FLOOR, -1.2, 0.9, 0.5, 0.9, 0.4);

  /* نباتات متسلقة وطحالب */
  const vineMat = lmMaterial(ctx, 'vine', 0x2f6b35, { roughness: 0.9 });
  const v = [];
  for (let k = 0; k < 7; k++){
    const vx = -6 + k * 2;
    v.push([vx, 7.6, 4.2, vx + 0.5, 5.4, 4.35, 0.05]);
    v.push([vx + 0.5, 5.4, 4.35, vx - 0.2, 3.8, 4.3, 0.04]);
  }
  lmBars(ctx, g, vineMat, v);
  for (let k = 0; k < 12; k++){
    const vx = -6 + (k % 7) * 2 + (k % 2 ? 0.5 : 0);
    lmAdd(g, lmGeo(ctx, 'sphereLo', () => new THREE.SphereGeometry(1, 8, 6)), vineMat,
      vx, 5.0 + (k % 3) * 0.7, 4.4, 0.28, 0.12, 0.28, 0, k, 0);
  }
  const mossMat = lmMaterial(ctx, 'moss', 0x4b7a3a, { roughness: 1 });
  for (const [mx, mz] of [[-3, 2], [4, -2], [-5, -4]])
    lmAdd(g, lmGeo(ctx, 'circle', () => new THREE.CircleGeometry(1, 24)), mossMat, mx, FLOOR + 0.13, mz, 1.4, 0.9, 1, -Math.PI / 2);

  /* أنقاض متناثرة */
  const rubbleMat = M.stoneDark;
  for (const [rx, rz, s] of [[-4, 6, 0.5], [5.5, 3, 0.4], [-2, -7, 0.6], [1.5, 8, 0.35], [7.5, -6, 0.45]]){
    lmAdd(g, lmGeo(ctx, 'dodeca', () => new THREE.DodecahedronGeometry(1, 0)), rubbleMat,
      rx, FLOOR + s * 0.4, rz, s, s * 0.7, s, 0, rx, rz);
  }

  const colliders = [
    { minX: -8.1, maxX: 8.1, minZ: -6.5, maxZ: -5.4 },   // الجدار الخلفي
    { minX: -1.6, maxX: 1.6, minZ: -0.6, maxZ: 1.6 },    // المذبح
    { minX: -7.7, maxX: -6.0, minZ: 0.9, maxZ: 2.3 },    // التمثال
    { minX: 0.3, maxX: 5.7, minZ: -2.0, maxZ: -1.0 },    // العمود الساقط
  ];
  const circles = columns.filter(c => c[2] >= 2).map(c => ({ x: c[0], z: c[1], r: 0.6 }));

  return {
    group: g,
    colliders,
    circles,
    signAt: { x: 0, z: 8.8 },
    radius: 11.5,
  };
}

/* ============================================================
   8) محطة فضائية حلقية — حلقة سكن دوّارة، مركز، ألواح شمسية وبرج صعود
   ============================================================ */
function lmBuildRingStation(ctx){
  const M = lmPalette(ctx);
  const g = new THREE.Group();
  const R = 12, HY = 34;

  /* منصة الهبوط */
  lmCyl(ctx, g, M.dark, 0, 0, 0, 6.2, 0.9, 24);
  lmCyl(ctx, g, M.metal, 0, 0.9, 0, 4.6, 0.25, 20);
  lmTorus(ctx, g, M.neon, 0, 1.16, 0, 4.8, 4.8, 4.8, Math.PI / 2, 0, 0, 'torusThin');
  for (let k = 0; k < 4; k++){
    const a = k / 4 * Math.PI * 2;
    lmBox(ctx, g, M.neon, Math.cos(a) * 3.2, 0.92, Math.sin(a) * 3.2, 0.5, 0.06, 2.4, -a);
  }

  /* برج الصعود والمصعد */
  lmCyl(ctx, g, M.metal, 0, 1.15, 0, 0.95, HY - 1.15, 12);
  for (let y = 4; y < HY; y += 5) lmTorus(ctx, g, M.neon, 0, y, 0, 1.0, 1.0, 1.0, Math.PI / 2, 0, 0, 'torusThin');
  lmBox(ctx, g, M.dark, 0, 12, 1.25, 1.5, 2.2, 1.1);
  lmBox(ctx, g, M.neon, 0, 12.7, 1.82, 1.1, 0.7, 0.08);

  /* الحلقة والوحدات */
  const ringG = new THREE.Group();
  ringG.position.y = HY;
  g.add(ringG);
  lmTorus(ctx, ringG, M.metal, 0, 0, 0, R, R, R, Math.PI / 2);
  lmTorus(ctx, ringG, M.dark, 0, 0, 0, R - 0.9, R - 0.9, R - 0.9, Math.PI / 2, 0, 0, 'torusThin');
  for (let k = 0; k < 10; k++){
    const a = k / 10 * Math.PI * 2;
    const mx = Math.cos(a) * R, mz = Math.sin(a) * R;
    lmBox(ctx, ringG, M.white, mx, 0.3, mz, 2.8, 1.3, 1.7, -a + Math.PI / 2);
    lmBox(ctx, ringG, M.darkGlass, mx, 0.55, mz, 2.4, 0.5, 1.85, -a + Math.PI / 2);
    lmBox(ctx, ringG, M.neon, mx, 1.1, mz, 2.2, 0.16, 1.85, -a + Math.PI / 2);
  }

  /* الأذرع من المركز إلى الحلقة */
  const spokes = [];
  for (let k = 0; k < 6; k++){
    const a = k / 6 * Math.PI * 2;
    spokes.push([0, 0, 0, Math.cos(a) * R, 0, Math.sin(a) * R, 0.14]);
  }
  lmBars(ctx, ringG, M.metal, spokes);

  /* المركز: أسطوانة بقبتين
     ملاحظة: hemiDown قاعدة عند y=0 ويمتد للأسفل */
  lmCyl(ctx, ringG, M.dark, 0, -2, 0, 2.6, 4, 16);
  lmAdd(ringG, lmGeo(ctx, 'hemi', () => new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), M.white, 0, 2, 0, 2.6, 1.8, 2.6);
  lmAdd(ringG, lmGeo(ctx, 'hemiDown', () => new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), M.white, 0, -2, 0, 2.6, 1.8, 2.6);
  lmTorus(ctx, ringG, M.neon, 0, 0, 0, 2.7, 2.7, 2.7, Math.PI / 2, 0, 0, 'torusThin');

  /* هوائي القمة */
  lmCyl(ctx, ringG, M.metal, 0, 3.8, 0, 0.6, 1.6, 8);
  lmBars(ctx, ringG, M.metal, [
    [0, 5.4, 0, 0, 7.2, 0, 0.05],
    [0, 7.2, 0, 1.6, 7.8, 0, 0.04],
    [0, 7.2, 0, -1.6, 7.8, 0, 0.04],
    [0, 6.6, 0, 0, 8.4, 0, 0.04],
  ]);
  lmSphere(ctx, g, lmMaterial(ctx, 'beacon', 0xff3b30, { emissive: 0xff2d20, emissiveIntensity: 3.0, roughness: 0.4 }),
    0, HY + 8.7, 0, 0.26, 0.26, 0.26);

  /* الألواح الشمسية على ذراعين (تدور عكس الحلقة) */
  const solarG = new THREE.Group();
  ringG.add(solarG);
  for (const s of [-1, 1]){
    lmBars(ctx, solarG, M.metal, [[0, 0, 0, s * 7, 0, 0, 0.09]]);
    lmBox(ctx, solarG, M.gold, s * 8.7, 0.18, 0, 3.8, 0.2, 5.6);
    lmBox(ctx, solarG, M.panel, s * 8.7, 0.24, 0, 3.4, 0.12, 5.2);
    for (let i = -1; i <= 1; i++) lmBars(ctx, solarG, M.metal, [[s * 8.7 + i * 1.0, 0.32, -2.6, s * 8.7 + i * 1.0, 0.32, 2.6, 0.02]]);
  }

  /* ذراع الالتحام أسفل الحلقة */
  lmCyl(ctx, ringG, M.metal, 0, -4.5, 0, 0.7, 2.2, 8);
  lmTorus(ctx, ringG, M.gold, 0, -6.8, 0, 1.4, 1.4, 1.4, Math.PI / 2);

  return {
    group: g,
    colliders: [],
    circles: [{ x: 0, z: 0, r: 6.4 }],
    spins: [
      { obj: ringG, speed: 0.12, axis: 'y' },
      { obj: solarG, speed: -0.08, axis: 'y' },
    ],
    signAt: { x: 0, z: 7.4 },
    radius: 16,
  };
}

/* ============================================================
   سجلّ المعالم لكل عالم: ماذا يُبنى وأين ومناسب لأي ثيم
   ============================================================ */
const LANDMARK_PLAN = {
  city:        { name: 'المسجد الكبير',  sub: 'معلم حضري',  build: lmBuildMosque,            radius: 13.5 },
  night:       { name: 'برج الإرسال',    sub: 'معلم ليلي',  build: lmBuildTransmissionTower, radius: 8 },
  island:      { name: 'ميناء الجزيرة',  sub: 'معلم ساحلي', build: lmBuildHarbor,            radius: 16, shore: true },
  desert:      { name: 'أهرامات الواحة', sub: 'معلم أسطوري', build: lmBuildPyramids,         radius: 27, maxR: 90 },
  snow:        { name: 'ملعب الثلج',     sub: 'معلم رياضي', build: lmBuildStadium,          radius: 28 },
  jungle:      { name: 'معبد الأطلال',   sub: 'معلم غامض',  build: lmBuildRuinsTemple,      radius: 11.5 },
  galaxy:      { name: 'المحطة الحلقية', sub: 'معلم فضائي', build: lmBuildRingStation,      radius: 16 },
  planet:      { name: 'المحطة الحلقية', sub: 'معلم فضائي', build: lmBuildRingStation,      radius: 16 },
  planet_ice:  { name: 'منارة الجليد',   sub: 'معلم جليدي', build: lmBuildLighthouse,       radius: 6.5 },
  planet_lava: { name: 'أهرامات الحمم',  sub: 'معلم بركاني', build: lmBuildPyramids,        radius: 27, maxR: 90 },
};

/* ---------------- الأجزاء الدوّارة والتحريك ---------------- */
const lmSpinners = [];
let lmLastScene = null;

function lmTickLandmarks(dt){
  for (const s of lmSpinners){
    if (!s.obj) continue;
    const v = s.speed * (dt || 0);
    if (s.axis === 'x') s.obj.rotation.x += v;
    else if (s.axis === 'z') s.obj.rotation.z += v;
    else s.obj.rotation.y += v;
  }
}

/* ============================================================
   الموضع الرئيسي: يبني معلم العالم الحالي ويضيفه للمشهد والتصادم
   opts: { spot:{x,z,rot}, rotation, force, track }
   ============================================================ */
function placeLandmarksInWorld(themeKey, opts = {}){
  if (typeof state === 'undefined' || !state.scene) return null;
  const key = themeKey || state.themeKey;
  const plan = LANDMARK_PLAN[key];
  if (!plan) return null;
  if (!opts.force && lmLastScene === state.scene) return null;
  lmLastScene = state.scene;
  lmSpinners.length = 0;

  const theme = (typeof THEMES !== 'undefined' && THEMES[key]) ? THEMES[key] : {};
  const ctx = lmCreateContext(theme, key);

  /* اختيار المكان: شاطئ للعوالم المائية، أو أفضل بقعة يابسة */
  let spot = opts.spot;
  if (!spot){
    if (plan.shore && theme.water) spot = lmFindShoreSpot(theme, plan.radius);
    else spot = lmFindSpot(theme, plan.radius, { maxR: plan.maxR });
  }
  const rot = spot.rot || opts.rotation || 0;

  const built = plan.build(ctx);
  const group = built.group;
  group.name = 'landmark-' + key;
  group.position.set(spot.x, lmGroundY(spot.x, spot.z), spot.z);
  group.rotation.y = rot;
  state.scene.add(group);

  /* تصادم محوّل إلى إحداثيات العالم */
  for (const c of built.colliders || []) state.colliders.push(lmRotateBox(c, spot.x, spot.z, rot));
  for (const c of built.circles || []){
    const p = lmRotatePoint(c.x, c.z, rot);
    state.circles.push({ x: spot.x + p.x, z: spot.z + p.z, r: c.r });
  }

  /* حركة الأجزاء */
  for (const s of built.spins || []) lmSpinners.push(s);

  /* لافتة الاسم تواجه مركز العالم كي يقرأها الزائر القادم */
  if (built.signAt){
    const p = lmRotatePoint(built.signAt.x, built.signAt.z, rot);
    const sx = spot.x + p.x, sz = spot.z + p.z;
    lmAddSign(ctx, state.scene, plan.name, sx, lmGroundY(sx, sz), sz, Math.atan2(-sx, -sz), ctx.accent, plan.sub || theme.name);
  }

  if (opts.track !== false) state.landmark = group;
  return group;
}

/* ---------------- تصدير للاستعمال من أي مكان ---------------- */
const LANDMARK_BUILDERS = {
  transmissionTower: lmBuildTransmissionTower,
  stadium: lmBuildStadium,
  mosque: lmBuildMosque,
  harbor: lmBuildHarbor,
  pyramids: lmBuildPyramids,
  lighthouse: lmBuildLighthouse,
  ruinsTemple: lmBuildRuinsTemple,
  ringStation: lmBuildRingStation,
};
window.LANDMARK_BUILDERS = LANDMARK_BUILDERS;
window.LANDMARK_PLAN = LANDMARK_PLAN;
window.placeLandmarksInWorld = placeLandmarksInWorld;
window.lmTickLandmarks = lmTickLandmarks;
