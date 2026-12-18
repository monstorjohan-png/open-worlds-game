/* ============================================================
   41-interiors.js — مبانٍ داخلية قابلة للدخول
   (متجر أسلحة • مقهى • مركز شرطة • كراج)
   ------------------------------------------------------------
   وكيل 6 من 10 — «العوالم المفتوحة» (Three.js)

   طريقة الدمج:
   الصق هذا الملف كاملًا داخل <script type="module"> في index.html،
   في آخره تمامًا بعد animate(); (وقبل </script>) أو بعد أي تحسين
   آخر. لا يحتاج أي imports ولا أي تعديل على HTML/CSS.
   الملف يلفّ الدوال التالية تلقائيًا من داخل الوحدة:
     buildWorld, resetRunState, exitToMenu, groundY, clampToWorld,
     collideCircle, updatePrompt, updateSky, updateSkyWeather,
     updateCamera, drawMinimap
   ويسجّل مستمعي لوحة المفاتيح (E / Escape) واللمس (#tAction).

   ما يضيفه:
   • أبواب تفاعلية على 4 مبانٍ في كل عالم (إطار مضيء + لافتة + باب
     يفتح بالاقتراب) مع برومبت «E للدخول».
   • أربع غرف داخلية كاملة الأثاث والإضاءة تُبنى مرة واحدة وتُخزَّن:
       - متجر الأسلحة: منصة بيع، أرفف، سيوف ودروع، هدف تدريب.
       - المقهى: بار وماكينة قهوة، طاولات وكراسي، مصابيح معلّقة.
       - مركز الشرطة: مكتب استقبال، زنزانة بقضبان، لوحة إعلانات.
       - الكراج: رافعة وسيارة، طاولة عمل، إطارات وبراميل زيت.
   • الدخول عبر تبديل مشهد كامل (state.scene) إلى مشهد الداخل،
     فيختفي العالم الخارجي بالكامل بأمان دون إخفاء مئات الـ meshes،
     ويعود كل شيء عند الخروج (E عند الباب / Esc / زر اللمس).
   • خريطة مصغّرة داخلية، وحماية التصادم داخل الغرفة فقط.

   واجهة اختيارية:
     window.Interiors.enter('cafe')  // دخول مباشر (للتجربة)
     window.Interiors.exit()
     window.Interiors.inside        // true/false
     window.Interiors.doors()       // الأبواب الحالية في العالم
   ============================================================ */
(function () {
  'use strict';

  /* حارس السياق: يعمل فقط داخل وحدة اللعبة (state وTHREE متاحان) */
  let inEngine = false;
  try {
    inEngine = (typeof state !== 'undefined') && (typeof THREE !== 'undefined') && (typeof buildWorld === 'function');
  } catch (e) { inEngine = false; }
  if (!inEngine) {
    try { console.info('[مباني داخلية 41] الصق هذا الملف داخل <script type="module"> في index.html — تم تجاهله الآن.'); } catch (e) {}
    return;
  }
  /* منع التركيب مرتين */
  try { if (window.__INT41_LOADED) return; window.__INT41_LOADED = true; } catch (e) {}

  /* ============================================================
     0) إعدادات وأبعاد ثابتة
     ============================================================ */
  // منطقة الغرف الداخلية: بعيدة تمامًا عن خريطة اللعب (حد العالم ≤ 168)
  const BASE_X = 1200;
  const REGION_MIN_X = 1100, REGION_MAX_X = 1500, REGION_HALF_Z = 260;

  const HW = 8.5;       // نصف عرض الغرفة
  const HD = 6.5;       // نصف عمق الغرفة
  const WALL_H = 4.4;   // ارتفاع الجدار
  const WALL_T = 0.35;  // سماكة الجدار
  const DOOR_GAP = 1.4; // نصف فتحة باب الدخول الداخلي
  const SPAWN_Z = -2.0; // موضع اللاعب عند الدخول
  const EXIT_Z = -4.9;  // منطقة الخروج قرب الباب

  const INT = {
    installed: false,
    inside: false,
    scene: null,          // مشهد الداخل المنفصل
    mounted: null,        // الغرفة المعروضة حاليًا
    rooms: new Map(),     // كاش الغرف المبنية
    doors: [],            // أبواب العالم الخارجي
    nearestDoor: null,
    nearExit: false,
    saved: null,          // حالة اللاعب/المشهد قبل الدخول
    promptHTML: null,
    tActionDefault: 'سيارة'
  };

  /* ============================================================
     1) أدوات بناء مشتركة (داخل IIFE فقط — لا تصادم أسماء)
     ============================================================ */
  const matCache = new Map();

  function stdMat(color, rough = 0.85, metal = 0, emissive = 0, ei = 1) {
    const key = color + '|' + rough + '|' + metal + '|' + emissive + '|' + ei;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = ei; }
      matCache.set(key, m);
    }
    return m;
  }
  function basicMat(color) {
    const key = 'b' + color;
    let m = matCache.get(key);
    if (!m) { m = new THREE.MeshBasicMaterial({ color }); matCache.set(key, m); }
    return m;
  }
  function glassMat() {
    if (!matCache.has('glass')) {
      matCache.set('glass', new THREE.MeshStandardMaterial({
        color: 0xbfe6ff, roughness: 0.12, metalness: 0.1,
        transparent: true, opacity: 0.22, depthWrite: false
      }));
    }
    return matCache.get('glass');
  }

  function box(parent, w, h, d, mat, x, y, z, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    parent.add(m);
    return m;
  }
  function cyl(parent, rt, rb, h, seg, mat, x, y, z, rx = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (rz) m.rotation.z = rz;
    parent.add(m);
    return m;
  }
  function ball(parent, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  }
  function ring(parent, r, tube, mat, x, y, z, rx = Math.PI / 2, ry = 0) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 28), mat);
    m.position.set(x, y, z); m.rotation.x = rx; if (ry) m.rotation.y = ry;
    parent.add(m);
    return m;
  }

  /* ملمس نص عربي (Canvas) — يُستخدم للافتات */
  function textTexture(text, fg, bg, w = 256, h = 64, font = 'bold 30px Cairo, sans-serif') {
    return makeCanvas(w, h, (g) => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
      g.direction = 'rtl';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = fg; g.font = font;
      g.fillText(text, w / 2, h / 2 + 2);
    });
  }
  function neonMaterial(text, color, w = 512, h = 96, font = 'bold 52px Cairo, sans-serif') {
    return new THREE.MeshBasicMaterial({
      map: textTexture(text, color, null, w, h, font),
      transparent: true, depthWrite: false, side: THREE.DoubleSide
    });
  }

  /* ملمسات الأرضيات */
  function tileTexture(base, line, accent) {
    return makeCanvas(128, 128, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      const n = 4, s = 128 / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (accent && (i + j) % 2 === 0) { g.fillStyle = accent; g.fillRect(i * s, j * s, s, s); }
        g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(i * s + 1, j * s + 1, s - 2, s - 2);
      }
    });
  }
  function woodTexture(base, dark) {
    return makeCanvas(128, 128, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 4; i++) {
        const y = i * 32;
        g.fillStyle = i % 2 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.05)';
        g.fillRect(0, y, 128, 32);
        g.strokeStyle = dark; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(128, y + 0.5); g.stroke();
        for (let k = 0; k < 6; k++) {
          g.strokeStyle = 'rgba(0,0,0,0.10)';
          const yy = y + 6 + k * 4.5;
          g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(40, yy + 2, 80, yy - 2, 128, yy); g.stroke();
        }
      }
    });
  }
  function concreteTexture() {
    return makeCanvas(128, 128, (g) => {
      g.fillStyle = '#6b6f75'; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 420; i++) {
        g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '0,0,0' : '255,255,255') + ',' + (Math.random() * 0.08) + ')';
        g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
      }
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke();
      g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke();
    });
  }
  function checkerTexture(a, b) {
    return makeCanvas(128, 128, (g) => {
      const s = 32;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s);
      }
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 128); g.stroke();
        g.beginPath(); g.moveTo(0, i * s); g.lineTo(128, i * s); g.stroke();
      }
    });
  }
  function windowTexture() {
    return makeCanvas(256, 160, (g) => {
      const grad = g.createLinearGradient(0, 0, 0, 160);
      grad.addColorStop(0, '#0b1440'); grad.addColorStop(0.6, '#243b6b'); grad.addColorStop(1, '#f2a65a');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 40; i++) { g.globalAlpha = Math.random(); g.fillRect(Math.random() * 256, Math.random() * 80, 2, 2); }
      g.globalAlpha = 1;
      g.fillStyle = '#f5f0d8'; g.beginPath(); g.arc(200, 36, 16, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 14; i++) {
        const w = 14 + Math.random() * 22, h = 30 + Math.random() * 70, x = i * 19;
        g.fillStyle = '#0e1424'; g.fillRect(x, 160 - h, w, h);
        g.fillStyle = '#ffd98a';
        for (let k = 0; k < 6; k++) if (Math.random() < 0.5) g.fillRect(x + 3 + Math.random() * (w - 8), 160 - h + 6 + Math.random() * (h - 12), 2.5, 3);
      }
    });
  }

  /* ============================================================
     2) هيكل الغرفة (أرضية، سقف، جدران، مدخل، إضاءة عامة)
     ============================================================ */
  function addCol(room, lx, lz, w, d) {
    room.cols.push({
      minX: BASE_X + lx - w / 2, maxX: BASE_X + lx + w / 2,
      minZ: lz - d / 2, maxZ: lz + d / 2
    });
  }
  function addCircleCol(room, lx, lz, r) {
    room.circles.push({ x: BASE_X + lx, z: lz, r });
  }
  function addPoint(room, color, intensity, dist, x, y, z) {
    const L = new THREE.PointLight(color, intensity, dist, 2);
    L.position.set(x, y, z);
    room.group.add(L);
    return L;
  }
  function addAmbient(room, color, intensity) {
    const L = new THREE.AmbientLight(color, intensity);
    room.group.add(L);
    return L;
  }
  function addSpot(room, x, z, r, label, act) {
    room.spots.push({ x, z, r, label, act });
  }
  function ceilingPanel(room, x, z, w, d, color) {
    box(room.group, w + 0.18, 0.1, d + 0.18, stdMat(0x14171c, 0.8), x, WALL_H - 0.06, z);
    const lum = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), new THREE.MeshBasicMaterial({ color }));
    lum.position.set(x, WALL_H - 0.13, z);
    room.group.add(lum);
    return lum;
  }
  function addWall(room, x, z, w, d, h = WALL_H, y = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), room.wallMat);
    m.position.set(x, y + h / 2, z);
    room.group.add(m);
    addCol(room, x, z, w, d);
    return m;
  }

  function buildShell(room, o) {
    const g = room.group;
    room.wallMat = stdMat(o.wall, 0.95);
    room.spots = [];

    /* الأرضية */
    const tex = o.floor();
    tex.repeat.set(3.2, 2.6);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(HW * 2, HD * 2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.012;
    g.add(floor);

    /* السقف */
    box(g, HW * 2 + WALL_T * 2 + 0.1, 0.26, HD * 2 + WALL_T * 2 + 0.1,
      stdMat(o.ceil || 0x1a1d24, 0.95), 0, WALL_H + 0.13, 0);

    /* الجدران (الخلفي والجانبان ثم الواجهة بفجوة الباب) */
    addWall(room, 0, HD + WALL_T / 2, HW * 2 + WALL_T * 2, WALL_T);
    addWall(room, -HW - WALL_T / 2, 0, WALL_T, HD * 2);
    addWall(room, HW + WALL_T / 2, 0, WALL_T, HD * 2);
    const segW = HW - DOOR_GAP;
    addWall(room, -(DOOR_GAP + segW / 2), -HD - WALL_T / 2, segW, WALL_T);
    addWall(room, (DOOR_GAP + segW / 2), -HD - WALL_T / 2, segW, WALL_T);
    /* عتبة علوية فوق الباب (بلا تصادم) */
    box(g, DOOR_GAP * 2, WALL_H - 3.15, WALL_T, room.wallMat,
      0, 3.15 + (WALL_H - 3.15) / 2, -HD - WALL_T / 2);

    /* حواف سفلية */
    const trim = stdMat(0x20242b, 0.8);
    box(g, HW * 2 - 0.2, 0.16, 0.1, trim, 0, 0.08, HD - 0.05);
    box(g, 0.1, 0.16, HD * 2 - 0.2, trim, -HW + 0.05, 0.08, 0);
    box(g, 0.1, 0.16, HD * 2 - 0.2, trim, HW - 0.05, 0.08, 0);

    /* تأطير المدخل + بساط + لافتة خروج */
    const frame = stdMat(0x3b2a1c, 0.6);
    box(g, 0.2, 3.2, 0.22, frame, -DOOR_GAP - 0.1, 1.6, -HD - 0.02);
    box(g, 0.2, 3.2, 0.22, frame, DOOR_GAP + 0.1, 1.6, -HD - 0.02);
    box(g, DOOR_GAP * 2 + 0.4, 0.2, 0.22, frame, 0, 3.25, -HD - 0.02);
    box(g, 2.4, 0.04, 1.1, stdMat(0x442222, 0.95), 0, 0.03, -HD + 0.8);

    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.48),
      new THREE.MeshBasicMaterial({ map: textTexture('خروج', '#7CFFB2', '#08210f', 128, 48, 'bold 22px Cairo, sans-serif'), transparent: true })
    );
    exitSign.position.set(0, 3.55, -HD + 0.02);
    g.add(exitSign);

    /* لوحة أرضية مضيئة عند منطقة الخروج */
    room.exitGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.0),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.35, depthWrite: false })
    );
    room.exitGlow.rotation.x = -Math.PI / 2;
    room.exitGlow.position.set(0, 0.035, EXIT_Z);
    g.add(room.exitGlow);

    /* لوح سقف افتراضي — الغرف تضيف المزيد حسب الحاجة */
    ceilingPanel(room, 0, 0, 2.6, 1.4, 0xfff1d6);
  }

  /* ============================================================
     3) عناصر مساعدة للغرف
     ============================================================ */
  function swordProp(parent, x, y, z, scale = 1, ry = 0, color = 0xdbe3ea) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z); grp.rotation.y = ry; grp.scale.setScalar(scale);
    parent.add(grp);
    box(grp, 0.07, 1.05, 0.025, stdMat(color, 0.3, 0.85), 0, 0.62, 0);
    box(grp, 0.4, 0.06, 0.07, stdMat(0xb08d2e, 0.4, 0.8), 0, 0.1, 0);
    box(grp, 0.08, 0.3, 0.08, stdMat(0x4a2c17, 0.8), 0, -0.08, 0);
    ball(grp, 0.055, stdMat(0xd4af37, 0.4, 0.7), 0, -0.25, 0);
    return grp;
  }
  function shieldProp(parent, x, y, z, ry, color) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z); grp.rotation.y = ry;
    parent.add(grp);
    const disc = cyl(grp, 0.5, 0.5, 0.09, 22, stdMat(color, 0.5, 0.4), 0, 0, 0, Math.PI / 2, 0);
    ring(grp, 0.5, 0.045, stdMat(0x94a3b8, 0.35, 0.85), 0, 0, 0.05, 0, 0);
    ball(grp, 0.11, stdMat(0xd4af37, 0.4, 0.7), 0, 0, 0.065, 1, 1, 0.6);
    return disc;
  }
  function addNPC(room, x, z, yaw, shirt, pants) {
    if (typeof makeHumanoid !== 'function') return null;
    const h = makeHumanoid(shirt, pants);
    h.group.position.set(x, 0, z);
    h.group.rotation.y = yaw;
    h.armL.rotation.x = 0.15;
    h.armR.rotation.x = -0.1;
    room.group.add(h.group);
    return h;
  }

  /* ============================================================
     4) بناء الغرف الأربع
     ============================================================ */

  /* ---------- 4.1 متجر الأسلحة ---------- */
  function buildWeaponShop(room) {
    buildShell(room, {
      wall: 0x2f2a24, ceil: 0x15130f,
      floor: () => woodTexture('#3a2a1c', '#1f150d')
    });
    room.bg = 0x0b0f0c;
    const g = room.group;
    const wood = stdMat(0x6d4a2c, 0.82);
    const woodD = stdMat(0x3a2617, 0.88);
    const steel = stdMat(0xc9d2dc, 0.32, 0.85);
    const glass = glassMat();

    /* سجادة */
    box(g, 6, 0.03, 4, stdMat(0x5a1f1f, 0.95), 0, 0.025, 0.2);

    /* منصة العدّاد */
    box(g, 9.2, 1.0, 1.15, wood, -0.5, 0.5, 2.0);
    box(g, 9.4, 0.1, 1.3, woodD, -0.5, 1.05, 2.0);
    addCol(room, -0.5, 2.0, 9.4, 1.3);
    for (let i = 0; i < 9; i++) box(g, 0.82, 0.62, 0.05, woodD, -4.2 + i * 0.94, 0.42, 1.44);

    /* فتحة عرض زجاجية */
    box(g, 2.5, 0.08, 0.85, woodD, -2.0, 1.14, 2.0);
    box(g, 2.4, 0.5, 0.78, glass, -2.0, 1.4, 2.0);
    box(g, 0.34, 0.12, 0.08, steel, -2.6, 1.28, 2.0);
    box(g, 0.16, 0.2, 0.1, steel, -2.36, 1.2, 2.0);
    box(g, 0.5, 0.12, 0.08, steel, -1.6, 1.28, 2.0);

    /* ماكينة الكاش */
    box(g, 0.55, 0.32, 0.5, steel, 3.1, 1.26, 2.0);
    box(g, 0.42, 0.1, 0.36, stdMat(0x0c0c0c, 0.6), 3.1, 1.45, 2.0);
    box(g, 0.3, 0.06, 0.2, stdMat(0x22c55e, 0.4, 0, 0x22c55e, 1.2), 3.1, 1.52, 2.0);

    /* أرفف خلفية */
    for (const pair of [[-5.2, 5.4], [2.2, 5.0]]) {
      const sx = pair[0], sw = pair[1];
      box(g, sw, 2.7, 0.7, woodD, sx, 1.35, 6.05);
      addCol(room, sx, 6.05, sw, 0.7);
      for (let k = 0; k < 4; k++) box(g, sw - 0.25, 0.07, 0.62, wood, sx, 0.55 + k * 0.62, 6.05);
    }
    /* صناديق ذخيرة على الأرفف */
    for (let i = 0; i < 10; i++) {
      const sx = (i % 5 - 2) * 1.05;
      const sy = 0.75 + Math.floor(i / 5) * 1.24;
      box(g, 0.5, 0.34, 0.4, stdMat(i % 2 ? 0x4b5d2a : 0x3b4a22, 0.8), sx, sy, 6.02, (i % 3 - 1) * 0.08);
    }

    /* أسلحة معلقة فوق الأرفف */
    swordProp(g, -3.0, 3.1, 6.28, 1.1, 0, 0xe5e7eb);
    swordProp(g, 3.2, 3.1, 6.28, 1.1, 0, 0xe5e7eb);

    /* الجدار الأيسر: سيوف */
    for (let i = 0; i < 3; i++) swordProp(g, -8.3, 1.7, 2.8 - i * 2.6, 1.0, Math.PI / 2, 0xdbe3ea);
    /* الجدار الأيمن: دروع */
    shieldProp(g, 8.3, 2.1, -1.5, Math.PI / 2, 0x1e3a8a);
    shieldProp(g, 8.3, 2.1, 1.3, Math.PI / 2, 0x7c2d12);

    /* هدف تدريب */
    const tgt = new THREE.Group();
    tgt.position.set(6.8, 0, -3.4);
    g.add(tgt);
    cyl(tgt, 0.07, 0.1, 2.2, 10, woodD, 0, 1.1, 0);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), stdMat(0xf8fafc, 0.9));
    disc.position.set(0, 2.15, 0.02); tgt.add(disc);
    const discR = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), stdMat(0xdc2626, 0.9));
    discR.position.set(0, 2.15, 0.035); tgt.add(discR);
    const discW = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), stdMat(0xf8fafc, 0.9));
    discW.position.set(0, 2.15, 0.05); tgt.add(discW);
    addCircleCol(room, 6.8, -3.4, 0.35);

    /* صناديق ذخيرة أرضية */
    for (let i = 0; i < 3; i++) box(g, 0.95, 0.6, 0.72, stdMat(0x4d5b2c, 0.9), 6.9, 0.3 + i * 0.61, 4.4, i * 0.15);
    addCol(room, 6.9, 4.4, 1.1, 0.9);

    /* لافتة نيون خلفية */
    const neon = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.0), neonMaterial('متجر الأسلحة', '#8dffb8'));
    neon.position.set(0, 3.55, 6.3);
    neon.rotation.y = Math.PI;
    g.add(neon);
    room.neonMat = neon.material;

    /* البائع */
    addNPC(room, 0.8, 3.4, Math.PI, 0x14532d, 0x1f2937);

    /* إضاءة */
    addAmbient(room, 0xfff2e0, 0.45);
    g.add(new THREE.HemisphereLight(0xffe7c4, 0x1a130d, 0.5));
    addPoint(room, 0xffd7a0, 30, 16, 0, 3.9, 0.5);
    addPoint(room, 0x7dffb0, 14, 9, 0, 3.4, 5.5);
    addPoint(room, 0xffc070, 16, 10, 3.5, 3.0, -3.6);
    ceilingPanel(room, -3.5, -2.6, 2.2, 1.1, 0xffe9c4);
    ceilingPanel(room, 3.5, -2.6, 2.2, 1.1, 0xffe9c4);

    /* تفاعل */
    addSpot(room, -0.5, 0.9, 2.5, 'التحدث مع البائع', () => showToast('البائع: أهلاً بك! السيف الأساسي معك دائمًا… والباقي يحتاج جواهر!'));
    room.anim.push((t) => {
      if (room.neonMat) room.neonMat.opacity = 0.75 + Math.sin(t * 7) * 0.18 + (Math.sin(t * 37) > 0.96 ? -0.3 : 0);
    });
  }

  /* ---------- 4.2 المقهى ---------- */
  function menuTexture() {
    return makeCanvas(256, 180, (g) => {
      g.fillStyle = '#1d232a'; g.fillRect(0, 0, 256, 180);
      g.strokeStyle = '#c9a26b'; g.lineWidth = 4; g.strokeRect(6, 6, 244, 168);
      g.direction = 'rtl'; g.textAlign = 'center';
      g.fillStyle = '#f3e9d2'; g.font = 'bold 26px Cairo, sans-serif';
      g.fillText('قائمة المقهى', 128, 36);
      g.font = '18px Cairo, sans-serif'; g.textAlign = 'right';
      const items = ['قهوة عربية … 5', 'كابتشينو … 7', 'شاي بالنعناع … 4', 'كرواسون … 6', 'كيك الشوكولاتة … 8'];
      items.forEach((it, i) => g.fillText(it, 232, 72 + i * 22));
    });
  }
  function buildCafe(room) {
    buildShell(room, {
      wall: 0xe8ddc8, ceil: 0x2a2320,
      floor: () => checkerTexture('#b9a488', '#8c7457')
    });
    room.bg = 0x171008;
    const g = room.group;
    const wood = stdMat(0x7a4a2a, 0.8);
    const woodD = stdMat(0x4a2c18, 0.85);
    const cream = stdMat(0xf3e9d2, 0.9);
    const dark = stdMat(0x1f2329, 0.7);
    const copper = stdMat(0xb87333, 0.4, 0.7);
    const glass = glassMat();

    /* البار */
    box(g, 9.5, 1.1, 1.15, wood, 2.0, 0.55, 4.6);
    box(g, 9.7, 0.09, 1.3, woodD, 2.0, 1.14, 4.6);
    addCol(room, 2.0, 4.6, 9.7, 1.3);
    for (let i = 0; i < 10; i++) box(g, 0.85, 0.7, 0.06, woodD, -2.4 + i * 0.95, 0.45, 4.02);

    /* أرفف الجدار الخلفي */
    box(g, 8.5, 0.12, 0.45, wood, 2.0, 2.5, 6.15);
    box(g, 8.5, 0.12, 0.45, wood, 2.0, 3.3, 6.15);
    for (let i = 0; i < 9; i++) cyl(g, 0.07, 0.09, 0.22, 8, cream, -2.0 + i * 1.0, 2.66, 6.15);
    for (let i = 0; i < 6; i++) cyl(g, 0.05, 0.07, 0.4, 8, stdMat(i % 2 ? 0x7c3f1d : 0x2f5d3a, 0.5), -1.5 + i * 1.3, 3.46, 6.15);

    /* ماكينة قهوة */
    box(g, 1.3, 0.62, 0.62, stdMat(0x9aa3ad, 0.35, 0.8), 5.2, 1.5, 4.6);
    box(g, 1.0, 0.18, 0.5, dark, 5.2, 1.2, 4.6);
    cyl(g, 0.1, 0.1, 0.3, 10, copper, 4.9, 1.05, 4.6);

    /* عرض المعجنات */
    box(g, 2.0, 0.05, 0.8, woodD, 0.6, 1.17, 4.6);
    box(g, 2.0, 0.42, 0.8, glass, 0.6, 1.4, 4.6);
    for (let i = 0; i < 4; i++) ball(g, 0.11, stdMat(0xd9a45b, 0.8), -0.2 + i * 0.5, 1.28, 4.6, 1.2, 0.7, 1);

    /* طاولات وكراسي */
    const tables = [[-5.4, -1.4], [-5.4, 2.2], [0.2, -2.6], [4.8, -1.8]];
    for (const t of tables) {
      const tx = t[0], tz = t[1];
      cyl(g, 0.78, 0.78, 0.09, 20, wood, tx, 0.8, tz);
      cyl(g, 0.07, 0.1, 0.8, 8, woodD, tx, 0.4, tz);
      addCol(room, tx, tz, 1.65, 1.65);
      for (const a of [0.95, -0.95]) {
        const cx = tx + a;
        box(g, 0.5, 0.08, 0.5, woodD, cx, 0.5, tz);
        box(g, 0.5, 0.55, 0.08, woodD, cx, 0.82, tz + 0.24);
      }
      box(g, 0.5, 0.08, 0.5, woodD, tx, 0.5, tz + 0.95);
      box(g, 0.5, 0.55, 0.08, woodD, tx, 0.82, tz + 1.19);
    }

    /* مصابيح معلقة */
    for (const p of [[-5.4, -1.4], [-5.4, 2.2], [0.2, -2.6], [4.8, -1.8], [2.0, 4.6]]) {
      const lx = p[0], lz = p[1];
      cyl(g, 0.02, 0.02, 1.0, 6, dark, lx, 3.9, lz);
      cyl(g, 0.28, 0.1, 0.3, 12, stdMat(0x27303a, 0.6, 0.4), lx, 3.3, lz);
      ball(g, 0.09, stdMat(0xffe1a8, 0.4, 0, 0xffd27a, 2.2), lx, 3.16, lz);
    }

    /* لوحة القائمة على الجدار الأيسر */
    box(g, 0.08, 2.4, 3.6, woodD, -8.52, 2.1, 0.5);
    const menu = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.2),
      new THREE.MeshStandardMaterial({ map: menuTexture(), roughness: 0.9 })
    );
    menu.position.set(-8.47, 2.1, 0.5);
    menu.rotation.y = Math.PI / 2;
    g.add(menu);

    /* نافذة اصطناعية على الجدار الأيمن (منظر مدينة ليلي) */
    box(g, 0.1, 2.5, 4.5, woodD, 8.5, 2.3, 0.5);
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.2),
      new THREE.MeshBasicMaterial({ map: windowTexture() })
    );
    win.position.set(8.47, 2.3, 0.5);
    win.rotation.y = -Math.PI / 2;
    g.add(win);

    /* نباتات */
    for (const p of [[-7.4, -4.9], [7.2, -4.6]]) {
      const px = p[0], pz = p[1];
      cyl(g, 0.32, 0.24, 0.6, 10, stdMat(0x9a5b3a, 0.85), px, 0.3, pz);
      ball(g, 0.45, stdMat(0x2f7d3d, 0.9), px, 0.95, pz, 1, 1.25, 1);
      addCol(room, px, pz, 0.8, 0.8);
    }

    /* لوح طباشير عند المدخل */
    box(g, 0.9, 1.3, 0.12, dark, -3.6, 0.65, -4.6, 0.3);

    /* الباريستا */
    addNPC(room, 3.4, 5.8, Math.PI, 0x7c2d12, 0x111827);

    /* إضاءة */
    addAmbient(room, 0xfff0d8, 0.5);
    g.add(new THREE.HemisphereLight(0xffe8c4, 0x241a12, 0.5));
    addPoint(room, 0xffc98a, 24, 14, 0, 3.6, -1.5);
    addPoint(room, 0xffb066, 18, 10, 2, 3.4, 4.2);
    ceilingPanel(room, -4.5, -2.0, 2.0, 1.0, 0xffe2b8);
    ceilingPanel(room, 4.0, -2.0, 2.0, 1.0, 0xffe2b8);

    /* تفاعل */
    addSpot(room, 2.0, 3.2, 2.4, 'اطلب قهوة', () => showToast('الباريستا: قهوتك جاهزة! ☕'));
  }

  /* ---------- 4.3 مركز الشرطة ---------- */
  function buildPolice(room) {
    buildShell(room, {
      wall: 0xc8d2dd, ceil: 0x20242c,
      floor: () => tileTexture('#5b6470', '#3d444d', '#6d7684')
    });
    room.bg = 0x0a0f16;
    const g = room.group;
    const navy = stdMat(0x1e3a5f, 0.7);
    const white = stdMat(0xe8edf2, 0.85);
    const metal = stdMat(0x8b95a1, 0.45, 0.6);
    const dark = stdMat(0x23272e, 0.7);
    const wood = stdMat(0x6b4a2f, 0.8);

    /* مكتب الاستقبال */
    box(g, 4.2, 1.05, 1.1, wood, -4.6, 0.525, 0.6);
    box(g, 4.4, 0.08, 1.25, white, -4.6, 1.09, 0.6);
    addCol(room, -4.6, 0.6, 4.4, 1.25);
    const bd = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.4),
      new THREE.MeshBasicMaterial({ map: textTexture('POLICE', '#fff', '#1e3a5f', 256, 64, 'bold 34px Arial') })
    );
    bd.position.set(-4.6, 0.6, 1.16);
    g.add(bd);
    box(g, 0.6, 0.4, 0.05, dark, -5.4, 1.35, 0.6);
    box(g, 0.1, 0.18, 0.1, metal, -5.4, 1.2, 0.6);

    /* الضابط خلف المكتب */
    addNPC(room, -4.4, 1.6, Math.PI, 0x1e3a5f, 0x1a2432);

    /* لوحة إعلانات على الجدار الخلفي */
    box(g, 3.4, 1.9, 0.1, stdMat(0x8a6b42, 0.9), 2.2, 2.3, 6.35);
    for (let i = 0; i < 8; i++) {
      box(g, 0.5, 0.66, 0.03, stdMat(0xf5f5f4, 0.9),
        0.9 + (i % 4) * 0.72, 1.75 + Math.floor(i / 4) * 0.85, 6.28, (i % 3 - 1) * 0.06);
    }

    /* زنزانة في الخلف يسار */
    box(g, 0.2, 3.2, 3.6, stdMat(0x9aa3ad, 0.8, 0.2), -3.3, 1.6, 4.8);
    addCol(room, -3.3, 4.8, 0.2, 3.6);
    const barMat = stdMat(0x5b6470, 0.35, 0.85);
    for (let i = 0; i < 12; i++) cyl(g, 0.05, 0.05, 3.1, 6, barMat, -8.2 + i * 0.44, 1.55, 3.0);
    box(g, 5.2, 0.12, 0.12, barMat, -5.7, 3.05, 3.0);
    box(g, 5.2, 0.12, 0.12, barMat, -5.7, 0.1, 3.0);
    addCol(room, -5.75, 3.0, 5.3, 0.25);
    box(g, 2.4, 0.45, 0.7, wood, -6.6, 0.23, 5.6);
    addCol(room, -6.6, 5.6, 2.4, 0.7);

    /* مكتب تحقيق يمين */
    box(g, 2.6, 1.0, 1.1, wood, 4.6, 0.5, 1.4);
    box(g, 2.8, 0.08, 1.3, white, 4.6, 1.04, 1.4);
    addCol(room, 4.6, 1.4, 2.8, 1.3);
    box(g, 0.7, 0.45, 0.06, dark, 5.0, 1.35, 1.4);
    box(g, 0.6, 0.1, 0.6, dark, 4.6, 0.52, 2.3);
    box(g, 0.6, 0.7, 0.1, dark, 4.6, 0.85, 2.6);

    /* خزائن الأدلة على الجدار الأيمن */
    for (let i = 0; i < 3; i++) box(g, 0.8, 1.8, 0.9, metal, 7.9, 0.9, 2.2 + i * 1.1);
    addCol(room, 7.9, 3.3, 0.9, 3.4);

    /* مقعد انتظار */
    box(g, 3.4, 0.12, 0.55, wood, 5.8, 0.5, -3.4);
    box(g, 3.4, 0.55, 0.1, wood, 5.8, 0.75, -3.68);
    for (const lx of [4.3, 7.3]) box(g, 0.1, 0.5, 0.5, metal, lx, 0.25, -3.4);
    addCol(room, 5.8, -3.4, 3.5, 0.7);

    /* شعار الشرطة على الجدار الأمامي */
    const emb = new THREE.Group();
    emb.position.set(4.6, 2.5, -6.3);
    g.add(emb);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 3), navy);
    shield.rotation.x = Math.PI / 2;
    shield.rotation.z = Math.PI;
    emb.add(shield);
    ball(emb, 0.24, stdMat(0xf5b942, 0.4, 0.7, 0xf5b942, 0.8), 0, 0.05, 0.06, 1, 1, 0.4);

    /* شريط أضواء الدوريات (يضيء بالتناوب) */
    box(g, 0.1, 1.5, 0.1, metal, 2.8, 0.75, -4.6);
    const redM = stdMat(0x7f1d1d, 0.4, 0, 0xef4444, 2.2);
    const blueM = stdMat(0x1e3a8a, 0.4, 0, 0x3b82f6, 0.4);
    box(g, 0.5, 0.18, 0.3, redM, 2.62, 1.56, -4.6);
    box(g, 0.5, 0.18, 0.3, blueM, 3.12, 1.56, -4.6);
    room.anim.push((t) => {
      const k = Math.sin(t * 5) > 0;
      redM.emissiveIntensity = k ? 2.4 : 0.15;
      blueM.emissiveIntensity = k ? 0.15 : 2.4;
    });

    /* مبرد مياه */
    cyl(g, 0.22, 0.22, 0.8, 10, white, -7.6, 0.4, -4.4);
    ball(g, 0.22, stdMat(0x60a5fa, 0.3), -7.6, 1.0, -4.4, 1, 1.4, 1);

    /* إضاءة */
    addAmbient(room, 0xe8f0ff, 0.5);
    g.add(new THREE.HemisphereLight(0xdfe9ff, 0x1b2028, 0.5));
    addPoint(room, 0xe8f0ff, 26, 15, 0, 3.8, 0);
    addPoint(room, 0x3b82f6, 10, 8, 4.6, 2.8, 1.4);
    ceilingPanel(room, -3.0, -1.5, 2.2, 1.1, 0xe8f0ff);
    ceilingPanel(room, 3.0, 3.5, 2.2, 1.1, 0xe8f0ff);

    /* تفاعل */
    addSpot(room, -4.6, -0.6, 2.2, 'التحدث مع الضابط', () => showToast('الضابط: كل شيء تحت السيطرة… تقريبًا.'));
  }

  /* ---------- 4.4 الكراج ---------- */
  function addDecoCar(room, x, z, ry, color) {
    if (typeof makeCar === 'function') {
      const car = makeCar(color, 'sports');
      car.group.position.set(x, 0.2, z);
      car.group.rotation.y = ry;
      room.group.add(car.group);
      return car.group;
    }
    const grp = new THREE.Group();
    grp.position.set(x, 0.2, z); grp.rotation.y = ry;
    room.group.add(grp);
    box(grp, 1.9, 0.5, 4.0, stdMat(color, 0.4, 0.5), 0, 0.5, 0);
    box(grp, 1.6, 0.4, 1.8, stdMat(0x1e293b, 0.4), 0, 0.95, 0.2);
    return grp;
  }
  function buildGarage(room) {
    buildShell(room, {
      wall: 0x4b5058, ceil: 0x171a1e,
      floor: () => concreteTexture()
    });
    room.bg = 0x0b0d10;
    const g = room.group;
    const steel = stdMat(0x8b95a1, 0.4, 0.7);
    const darkSteel = stdMat(0x3a4048, 0.5, 0.6);
    const yellow = stdMat(0xeab308, 0.7);
    const red = stdMat(0xb91c1c, 0.6);
    const wood = stdMat(0x6b4a2f, 0.85);
    const black = stdMat(0x15181d, 0.7);

    /* خطوط خطر صفراء أمام الجدران */
    for (let i = 0; i < 10; i++) box(g, 0.7, 0.02, 0.35, yellow, -7.9 + i * 1.7, 0.03, -5.9);

    /* بقع زيت */
    for (const p of [[3.2, 2.6, 1.1], [-2.4, -3.4, 0.8], [5.6, -1.8, 0.6]]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(p[2], 18), stdMat(0x14161a, 0.95, 0.1));
      m.rotation.x = -Math.PI / 2;
      m.position.set(p[0], 0.02, p[1]);
      g.add(m);
    }

    /* رافعة سيارة + سيارة */
    box(g, 5.2, 0.18, 2.6, darkSteel, 0.6, 0.09, 1.0);
    for (const p of [[-1.8, -0.1], [3.0, -0.1], [-1.8, 2.1], [3.0, 2.1]]) {
      cyl(g, 0.07, 0.09, 2.2, 8, steel, p[0], 1.1, p[1]);
    }
    box(g, 5.4, 0.16, 0.16, steel, 0.6, 2.2, 2.1);
    addCol(room, 0.6, 1.0, 5.4, 2.7);
    addDecoCar(room, 0.6, 1.0, Math.PI / 2, 0xdc2626);

    /* طاولة العمل اليسرى */
    box(g, 1.3, 0.12, 7.6, wood, -7.7, 0.92, 0.5);
    for (let i = 0; i < 3; i++) box(g, 0.12, 0.9, 0.12, steel, -7.1, 0.45, -3.0 + i * 3.4);
    addCol(room, -7.7, 0.5, 1.3, 7.6);
    /* لوحة أدوات */
    box(g, 0.08, 2.2, 6.8, stdMat(0x2f353d, 0.8), -8.4, 2.4, 0.5);
    for (let i = 0; i < 8; i++) {
      box(g, 0.05, 0.5, 0.12, steel, -8.33, 2.4, -2.6 + i * 0.85);
      if (i % 2) cyl(g, 0.07, 0.07, 0.2, 8, stdMat(0xb45309, 0.6, 0.4), -8.3, 2.0, -2.6 + i * 0.85, 0, Math.PI / 2);
    }

    /* صندوق أدوات أحمر */
    box(g, 2.2, 1.1, 0.7, red, -5.2, 0.55, -4.6);
    for (let i = 0; i < 4; i++) box(g, 2.0, 0.06, 0.06, darkSteel, -5.2, 0.25 + i * 0.24, -4.24);
    addCol(room, -5.2, -4.6, 2.2, 0.8);

    /* إطارات */
    for (const p of [[6.9, 4.6], [6.9, 3.5]]) {
      for (let k = 0; k < 3; k++) {
        const tr = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.2, 10, 22), black);
        tr.rotation.x = Math.PI / 2;
        tr.position.set(p[0], 0.22 + k * 0.42, p[1]);
        g.add(tr);
      }
      addCircleCol(room, p[0], p[1], 0.75);
    }

    /* براميل زيت */
    for (let i = 0; i < 3; i++) {
      cyl(g, 0.45, 0.45, 1.15, 14, stdMat([0x2563eb, 0xb91c1c, 0x15803d][i], 0.6, 0.2), 6.9, 0.58, -3.8 + i * 1.0);
    }
    addCol(room, 6.9, -3.0, 1.2, 2.4);

    /* باب كراج معدني على الجدار الخلفي (ديكوري) */
    for (let i = 0; i < 8; i++) box(g, 8.4, 0.38, 0.12, stdMat(i % 2 ? 0x4a5058 : 0x565d66, 0.6, 0.4), 0, 0.35 + i * 0.42, 6.36);
    box(g, 1.2, 0.12, 0.14, yellow, 0, 0.35, 6.28);

    /* الميكانيكي */
    addNPC(room, -5.8, -1.6, -Math.PI / 2, 0x1d4ed8, 0x1f2937);

    /* مصابيح معلقة */
    for (const p of [[-2.2, 0], [2.8, 0], [0.6, 4.2]]) {
      cyl(g, 0.02, 0.02, 0.7, 6, black, p[0], 4.0, p[1]);
      cyl(g, 0.34, 0.1, 0.28, 14, darkSteel, p[0], 3.6, p[1]);
      ball(g, 0.1, stdMat(0xffffff, 0.3, 0, 0xfff2cc, 2.4), p[0], 3.46, p[1]);
    }

    /* إضاءة */
    addAmbient(room, 0xdfe7f2, 0.42);
    g.add(new THREE.HemisphereLight(0xcfd8e6, 0x14171b, 0.4));
    addPoint(room, 0xe8f0ff, 32, 16, 0, 3.6, 0.5);
    addPoint(room, 0xffd9a0, 14, 10, -6, 2.8, -2);

    /* تفاعل */
    addSpot(room, -5.6, -1.0, 2.4, 'التحدث مع الميكانيكي', () => showToast('الميكانيكي: محركك سليم… لكن إطاراتك تحتاج هواء!'));
  }

  /* ============================================================
     5) سجل الغرف وكاش البناء
     ============================================================ */
  const DEFS = {
    weapon: { name: 'متجر الأسلحة', accent: 0x22c55e, build: buildWeaponShop },
    cafe: { name: 'مقهى الرصيف', accent: 0xf59e0b, build: buildCafe },
    police: { name: 'مركز الشرطة', accent: 0x3b82f6, build: buildPolice },
    garage: { name: 'الكراج', accent: 0xfacc15, build: buildGarage }
  };
  const DOOR_TYPES = ['weapon', 'cafe', 'police', 'garage'];

  function getRoom(id) {
    const def = DEFS[id];
    if (!def) return null;
    let room = INT.rooms.get(id);
    if (!room) {
      room = {
        id, name: def.name, accent: def.accent,
        group: new THREE.Group(),
        cols: [], circles: [], spots: [], anim: [],
        exitGlow: null, built: false
      };
      room.group.position.set(BASE_X, 0, 0);
      def.build(room);
      room.built = true;
      INT.rooms.set(id, room);
    }
    return room;
  }

  function ensureScene() {
    if (INT.scene) return INT.scene;
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x0a0d12);
    s.fog = new THREE.Fog(0x0a0d12, 16, 70);
    INT.scene = s;
    return s;
  }

  function mountRoom(room) {
    const s = ensureScene();
    if (INT.mounted && INT.mounted !== room) s.remove(INT.mounted.group);
    INT.mounted = room;
    if (room.group.parent !== s) s.add(room.group);
    room.group.visible = true;
  }

  /* ============================================================
     6) أبواب العالم الخارجي
     ============================================================ */
  function clearDoors() {
    for (const d of INT.doors) {
      if (d.group.parent) d.group.parent.remove(d.group);
      d.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      });
    }
    INT.doors.length = 0;
    INT.nearestDoor = null;
  }

  function doorSpot(b) {
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const sides = [
      { x: cx, z: b.maxZ, nx: 0, nz: 1 },
      { x: cx, z: b.minZ, nx: 0, nz: -1 },
      { x: b.maxX, z: cz, nx: 1, nz: 0 },
      { x: b.minX, z: cz, nx: -1, nz: 0 }
    ];
    sides.sort((a, c) =>
      distToRoad(a.x + a.nx * 0.6, a.z + a.nz * 0.6) -
      distToRoad(c.x + c.nx * 0.6, c.z + c.nz * 0.6)
    );
    return sides[0];
  }

  function createDoor(b, type) {
    const def = DEFS[type];
    const spot = doorSpot(b);
    const y = groundY(spot.x + spot.nx * 0.9, spot.z + spot.nz * 0.9) + 0.02;

    const group = new THREE.Group();
    group.position.set(spot.x + spot.nx * 0.16, y, spot.z + spot.nz * 0.16);
    group.rotation.y = Math.atan2(spot.nx, spot.nz);

    /* مواد خاصة بكل باب (كي تُنظَّف بأمان عند إعادة بناء العالم) */
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b2f37, roughness: 0.5, metalness: 0.6 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: def.accent, emissive: def.accent, emissiveIntensity: 1.1, roughness: 0.4
    });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x1c2530, roughness: 0.35, metalness: 0.5 });
    const glassMatDoor = new THREE.MeshStandardMaterial({
      color: 0x9fd8ff, transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.1, depthWrite: false
    });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.9 });
    const signTex = textTexture(def.name, '#ffffff', '#101418', 512, 128, 'bold 44px Cairo, sans-serif');
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true });
    const awningMat = new THREE.MeshStandardMaterial({
      color: def.accent, roughness: 0.8, emissive: def.accent, emissiveIntensity: 0.12
    });

    /* درجة صغيرة أمام الباب */
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.2), stepMat);
    step.position.set(0, 0.08, 0.55);
    group.add(step);

    /* إطار الباب */
    for (const sx of [-1.35, 1.35]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.15, 0.24), frameMat);
      post.position.set(sx, 1.58, 0);
      group.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.22, 0.24), frameMat);
    lintel.position.set(0, 3.12, 0);
    group.add(lintel);

    /* شرائط مضيئة على الإطار */
    for (const sx of [-1.35, 1.35]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.9, 0.06), accentMat);
      strip.position.set(sx, 1.55, 0.14);
      group.add(strip);
    }

    /* الباب (مفصلي على اليسار، يفتح للداخل بالاقتراب) */
    const hinge = new THREE.Group();
    hinge.position.set(-1.15, 0, 0);
    group.add(hinge);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.9, 0.08), panelMat);
    panel.position.set(1.125, 1.45, 0);
    hinge.add(panel);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 0.03), glassMatDoor);
    glass.position.set(1.125, 1.85, 0.06);
    hinge.add(glass);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), frameMat);
    handle.position.set(2.0, 1.45, 0.09);
    hinge.add(handle);

    /* لافتة فوق الباب */
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.72, 0.12), frameMat);
    board.position.set(0, 3.62, 0);
    group.add(board);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 0.55), signMat);
    sign.position.set(0, 3.62, 0.07);
    group.add(sign);

    /* مظلة ملوّنة */
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.1), awningMat);
    awning.position.set(0, 3.0, 0.55);
    awning.rotation.x = 0.18;
    group.add(awning);

    state.scene.add(group);

    const door = {
      type, name: def.name,
      x: group.position.x, z: group.position.z,
      group, panel: hinge, glowMat: accentMat,
      open: 0, phase: Math.random() * 6.28,
      cssColor: '#' + new THREE.Color(def.accent).getHexString()
    };
    INT.doors.push(door);
    return door;
  }

  function buildDoors() {
    clearDoors();
    if (!state.scene || !state.colliders || !state.colliders.length) return;
    const pool = state.colliders.filter((b) => (b.maxX - b.minX) >= 6 && (b.maxZ - b.minZ) >= 6);
    if (!pool.length) return;

    /* خلط ثم اختيار مبانٍ متباعدة تغطي الخريطة */
    const shuffled = pool.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
    }
    const chosen = [];
    for (const b of shuffled) {
      if (chosen.length >= 4) break;
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
      if (chosen.every((c) => Math.hypot(c.cx - cx, c.cz - cz) > 30)) chosen.push({ b, cx, cz });
    }
    for (const b of shuffled) {
      if (chosen.length >= 4) break;
      if (chosen.some((c) => c.b === b)) continue;
      chosen.push({ b, cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2 });
    }
    chosen.forEach((c, i) => createDoor(c.b, DOOR_TYPES[i % DOOR_TYPES.length]));
  }

  function nearestDoor() {
    if (!INT.doors.length || !state.player) return null;
    const p = state.player.pos;
    let best = null, bd = 3.4;
    for (const d of INT.doors) {
      const dist = Math.hypot(p.x - d.x, p.z - d.z);
      if (dist < bd) { bd = dist; best = d; }
    }
    INT.nearestDoor = best;
    return best;
  }

  function updateDoors(dt) {
    if (!INT.doors.length) return;
    const P = state.player;
    const t = state.elapsed;
    for (const d of INT.doors) {
      const near = P ? Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 4.2 : false;
      d.open += ((near ? 1 : 0) - d.open) * Math.min(1, dt * 7);
      if (d.panel) d.panel.rotation.y = d.open * 1.85;
      if (d.glowMat) d.glowMat.emissiveIntensity = 0.6 + d.open * 1.4 + Math.sin(t * 2.6 + d.phase) * 0.12;
    }
  }

  /* ============================================================
     7) الدخول والخروج (تبديل مشهد آمن)
     ============================================================ */
  function inRegion(x, z) {
    return x > REGION_MIN_X && x < REGION_MAX_X && z > -REGION_HALF_Z && z < REGION_HALF_Z;
  }

  function nearExit() {
    const P = state.player;
    if (!P) return false;
    return Math.abs(P.pos.x - BASE_X) < 2.1 && P.pos.z < -4.7;
  }
  function nearestSpot() {
    const room = INT.mounted;
    const P = state.player;
    if (!room || !P) return null;
    let best = null, bd = 2.6;
    for (const s of room.spots) {
      const d = Math.hypot(P.pos.x - (BASE_X + s.x), P.pos.z - s.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  function enterInterior(door) {
    if (INT.inside || state.mode !== 'game' || state.currentCar || !state.player) return;
    const room = getRoom(door.type);
    if (!room) return;
    const P = state.player;

    INT.saved = {
      scene: state.scene,
      pos: P.pos.clone(),
      yaw: P.yaw,
      camYaw: state.camYaw, camPitch: state.camPitch,
      camDist: state.camDist, camMode: state.camMode
    };

    INT.inside = true;
    INT.promptHTML = null;
    ensureScene();
    mountRoom(room);
    const bg = room.bg || 0x0a0d12;
    INT.scene.background.setHex(bg);
    if (INT.scene.fog) INT.scene.fog.color.setHex(bg);

    /* تبديل المشهد: العالم الخارجي كله «يُخفى» دفعة واحدة بأمان */
    state.scene = INT.scene;
    INT.scene.add(P.group);

    P.pos.set(BASE_X, 0, SPAWN_Z);
    P.vy = 0; P.grounded = true; P.jumps = 0;
    P.yaw = 0; P.group.rotation.y = 0;

    state.camYaw = Math.PI; state.camPitch = 0.42;
    state.camDist = 4.2; state.camMode = 1;
    camera.position.set(BASE_X, 3.4, SPAWN_Z - 3.6);
    _lookSmooth.set(BASE_X, 1.6, SPAWN_Z);

    state._promptCar = null;
    state._promptPortal = null;
    syncTAction('exit');

    AudioSys.ensure();
    AudioSys.door();
    showToast('دخلت ' + room.name + ' — E عند الباب للخروج');
  }

  function exitInterior(silent) {
    if (!INT.inside) return;
    const P = state.player;
    const s = INT.saved || {};

    INT.inside = false;
    INT.nearExit = false;
    INT.promptHTML = null;

    /* تنظيف مؤثرات اللعبة العالقة في مشهد الداخل (الشظايا/الانفجارات) */
    try {
      for (const e of state.effects) {
        if (e.pts && e.pts.parent === INT.scene) INT.scene.remove(e.pts);
      }
    } catch (e) {}

    if (P) INT.scene.remove(P.group);
    if (s.scene) state.scene = s.scene;

    if (P && s.pos) {
      s.scene.add(P.group);
      P.pos.copy(s.pos);
      P.vy = 0; P.grounded = true;
      P.yaw = s.yaw; P.group.rotation.y = s.yaw; P.group.visible = true;
      P.pos.y = groundY(P.pos.x, P.pos.z);
      collideCircle(P.pos, 0.5);
      clampToWorld(P.pos);
      P.pos.y = groundY(P.pos.x, P.pos.z);
    }

    if (s.camYaw !== undefined) {
      state.camYaw = s.camYaw; state.camPitch = s.camPitch;
      state.camDist = s.camDist; state.camMode = s.camMode;
    }
    if (P) {
      _lookSmooth.set(P.pos.x, P.pos.y + 1.6, P.pos.z);
      camera.position.set(
        P.pos.x + Math.sin(state.camYaw) * Math.cos(state.camPitch) * state.camDist,
        P.pos.y + 1.65 + Math.sin(state.camPitch) * state.camDist,
        P.pos.z + Math.cos(state.camYaw) * Math.cos(state.camPitch) * state.camDist
      );
    }
    INT.saved = null;
    syncTAction(null);
    state._promptCar = null;
    state._promptPortal = null;

    if (!silent) { AudioSys.door(); showToast('خرجت إلى الشارع'); }
  }

  /* تصادم الغرفة الداخلية فقط (نفس منطق collideCircle الأصلي) */
  function collideRoom(pos, radius) {
    const room = INT.mounted;
    if (!room) return;
    for (const b of room.cols) {
      const cx = clamp(pos.x, b.minX, b.maxX), cz = clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          pos.x = cx + dx / d * radius;
          pos.z = cz + dz / d * radius;
        } else {
          const left = Math.abs(pos.x - b.minX), right = Math.abs(pos.x - b.maxX);
          const top = Math.abs(pos.z - b.minZ), bot = Math.abs(pos.z - b.maxZ);
          const m = Math.min(left, right, top, bot);
          if (m === left) pos.x = b.minX - radius;
          else if (m === right) pos.x = b.maxX + radius;
          else if (m === top) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
    for (const c of room.circles) {
      const dx = pos.x - c.x, dz = pos.z - c.z, rr = radius + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = c.x + dx / d * rr;
        pos.z = c.z + dz / d * rr;
      }
    }
    /* شبكة أمان: ابقَ داخل الغرفة */
    pos.x = clamp(pos.x, BASE_X - HW + 0.65, BASE_X + HW - 0.65);
    pos.z = clamp(pos.z, -HD + 0.65, HD - 0.65);
  }

  function clampCamera() {
    const c = camera.position;
    c.x = clamp(c.x, BASE_X - HW + 0.45, BASE_X + HW - 0.45);
    c.z = clamp(c.z, -HD + 0.45, HD - 0.45);
    c.y = clamp(c.y, 0.5, WALL_H - 0.35);
  }

  /* ============================================================
     8) واجهة: البرومبت، زر اللمس، الخريطة المصغرة
     ============================================================ */
  function setPrompt(html) {
    const pr = $('#prompt');
    if (!pr) return;
    if (INT.promptHTML !== html) { INT.promptHTML = html; pr.innerHTML = html; }
    if (pr.hidden) pr.hidden = false;
  }
  function hidePrompt() {
    const pr = $('#prompt');
    if (pr && !pr.hidden) pr.hidden = true;
    INT.promptHTML = null;
  }
  function syncTAction(mode) {
    const btn = $('#tAction');
    if (!btn || state.currentCar) return;
    const txt = mode === 'exit' ? 'خروج' : mode === 'enter' ? 'دخول' : INT.tActionDefault;
    if (btn.textContent !== txt) btn.textContent = txt;
  }

  function drawInteriorMap() {
    const S = 336, sc = S / 22;
    mmCtx.fillStyle = '#0d1118';
    mmCtx.fillRect(0, 0, S, S);
    mmCtx.fillStyle = '#1c2430';
    mmCtx.fillRect(S / 2 - HW * sc, S / 2 - HD * sc, HW * 2 * sc, HD * 2 * sc);
    const room = INT.mounted;
    if (room) {
      mmCtx.fillStyle = '#39465a';
      for (const c of room.cols) {
        const x = (c.minX - BASE_X) * sc + S / 2;
        const z = c.minZ * sc + S / 2;
        const w = (c.maxX - c.minX) * sc;
        const h = (c.maxZ - c.minZ) * sc;
        mmCtx.fillRect(x, z, Math.max(1.5, w), Math.max(1.5, h));
      }
    }
    /* مخرج */
    mmCtx.fillStyle = '#34d399';
    mmCtx.beginPath();
    mmCtx.arc(S / 2 + (0) * sc, S / 2 + EXIT_Z * sc, 6, 0, Math.PI * 2);
    mmCtx.fill();
    /* اللاعب */
    const P = state.player;
    if (P) {
      const px = (P.pos.x - BASE_X) * sc + S / 2;
      const pz = P.pos.z * sc + S / 2;
      mmCtx.save();
      mmCtx.translate(px, pz);
      mmCtx.rotate(Math.atan2(Math.cos(P.yaw), Math.sin(P.yaw)) + Math.PI / 2);
      mmCtx.fillStyle = '#22d3ee';
      mmCtx.beginPath();
      mmCtx.moveTo(0, -9); mmCtx.lineTo(6.5, 7); mmCtx.lineTo(-6.5, 7);
      mmCtx.closePath(); mmCtx.fill();
      mmCtx.strokeStyle = '#fff'; mmCtx.lineWidth = 1.6; mmCtx.stroke();
      mmCtx.restore();
    }
    mmCtx.fillStyle = 'rgba(255,255,255,.85)';
    mmCtx.font = 'bold 14px Cairo, sans-serif';
    mmCtx.textAlign = 'center';
    mmCtx.fillText(room ? room.name : 'داخل المبنى', S / 2, 22);
  }

  function drawDoorDots() {
    if (!INT.doors.length) return;
    const S = 336, half = 178, sc = S / (half * 2);
    for (const d of INT.doors) {
      mmCtx.fillStyle = d.cssColor;
      mmCtx.beginPath();
      mmCtx.arc((d.x + half) * sc, (d.z + half) * sc, 4.2, 0, Math.PI * 2);
      mmCtx.fill();
      mmCtx.strokeStyle = 'rgba(255,255,255,.8)';
      mmCtx.lineWidth = 1.5;
      mmCtx.stroke();
    }
  }

  /* ============================================================
     9) تحديث الغرفة كل إطار (نيون، أضواء، لوحات)
     ============================================================ */
  function updateInterior(dt) {
    const room = INT.mounted;
    const t = state.elapsed;
    if (!room) return;
    for (const f of room.anim) f(t, dt, room);
    if (room.exitGlow) room.exitGlow.material.opacity = 0.32 + Math.sin(t * 4) * 0.12;
  }

  /* ============================================================
     10) مدخلات: E / Escape / زر اللمس
     ============================================================ */
  function onKeyCapture(e) {
    if (e.repeat) return;
    /* Escape يخرج من المبنى فقط أثناء اللعب؛ إن كانت قائمة الإيقاف مفتوحة نتركه لها */
    if (e.code === 'Escape' && INT.inside && state.mode === 'game') {
      e.preventDefault(); e.stopImmediatePropagation();
      exitInterior();
      return;
    }
    if (e.code !== 'KeyE' || state.mode !== 'game') return;
    if (INT.inside) {
      if (nearExit()) {
        e.preventDefault(); e.stopImmediatePropagation();
        exitInterior();
      } else {
        const s = nearestSpot();
        if (s) { e.preventDefault(); e.stopImmediatePropagation(); s.act(); }
      }
      return;
    }
    if (state.currentCar) return;
    const door = nearestDoor();
    if (door) {
      e.preventDefault(); e.stopImmediatePropagation();
      enterInterior(door);
    }
  }

  function onPointerCapture(e) {
    const t = e.target;
    if (!t || !t.closest || !t.closest('#tAction')) return;
    if (state.mode !== 'game') return;
    if (INT.inside) {
      e.preventDefault(); e.stopPropagation();
      exitInterior();
      return;
    }
    if (state.currentCar) return;
    const door = nearestDoor();
    if (door) {
      e.preventDefault(); e.stopPropagation();
      enterInterior(door);
    }
  }

  /* ============================================================
     11) التركيب (لفّ الدوال مرة واحدة)
     ============================================================ */
  function install() {
    if (INT.installed) return;
    INT.installed = true;

    INT.tActionDefault = ($('#tAction') && $('#tAction').textContent.trim()) || 'سيارة';

    /* --- التضاريس: أرضية مسطّحة داخل منطقة الغرف فقط --- */
    const _groundY = groundY;
    groundY = function (x, z) {
      if (INT.inside && inRegion(x, z)) return 0;
      return _groundY(x, z);
    };

    /* --- حدود العالم: بلا قصّ داخل الغرفة --- */
    const _clampToWorld = clampToWorld;
    clampToWorld = function (pos) {
      if (INT.inside && inRegion(pos.x, pos.z)) return;
      _clampToWorld(pos);
    };

    /* --- التصادم: جدران الغرفة فقط داخل الغرفة --- */
    const _collideCircle = collideCircle;
    collideCircle = function (pos, radius) {
      if (INT.inside && inRegion(pos.x, pos.z)) { collideRoom(pos, radius); return; }
      _collideCircle(pos, radius);
    };

    /* --- البرومبت --- */
    const _updatePrompt = updatePrompt;
    updatePrompt = function () {
      if (INT.inside) {
        INT.nearExit = nearExit();
        const spot = INT.nearExit ? null : nearestSpot();
        if (INT.nearExit) setPrompt(isTouch ? 'اضغط «خروج» للخروج' : '<kbd>E</kbd>الخروج إلى الشارع');
        else if (spot) setPrompt(isTouch ? spot.label : '<kbd>E</kbd>' + spot.label);
        else hidePrompt();
        syncTAction('exit');
        state._promptCar = null;
        state._promptPortal = null;
        return;
      }
      const door = (state.mode === 'game' && !state.currentCar) ? nearestDoor() : null;
      if (door) {
        setPrompt(isTouch ? 'اضغط «دخول» لدخول ' + door.name : '<kbd>E</kbd>الدخول إلى ' + door.name);
        syncTAction('enter');
        state._promptCar = null;
        state._promptPortal = null;
        return;
      }
      syncTAction(null);
      _updatePrompt();
    };

    /* --- السماء/الطقس: داخل المبنى نحدّث الغرفة فقط --- */
    const _updateSky = updateSky;
    updateSky = function (dt) {
      if (INT.inside) { updateInterior(dt); return; }
      updateDoors(dt);
      _updateSky(dt);
    };
    const _updateSkyWeather = updateSkyWeather;
    updateSkyWeather = function (dt) {
      if (INT.inside) return;
      _updateSkyWeather(dt);
    };

    /* --- الكاميرا: لا تتسلل خارج جدران الغرفة --- */
    const _updateCamera = updateCamera;
    updateCamera = function (dt, nightInfo) {
      _updateCamera(dt, nightInfo);
      if (INT.inside) clampCamera();
    };

    /* --- الخريطة المصغّرة --- */
    const _drawMinimap = drawMinimap;
    drawMinimap = function () {
      if (INT.inside) { drawInteriorMap(); return; }
      _drawMinimap();
      drawDoorDots();
    };

    /* --- إعادة بناء العالم: اخرج أولًا ثم أعد الأبواب --- */
    const _buildWorld = buildWorld;
    buildWorld = function (themeKey) {
      if (INT.inside) exitInterior(true);
      clearDoors();
      const r = _buildWorld(themeKey);
      buildDoors();
      return r;
    };

    /* --- إعادة الجولة بنفس العالم لا تستدعي buildWorld: اخرج هنا أيضًا --- */
    const _resetRunState = resetRunState;
    resetRunState = function () {
      if (INT.inside) exitInterior(true);
      return _resetRunState();
    };

    /* --- الخروج للقائمة الرئيسية --- */
    const _exitToMenu = exitToMenu;
    exitToMenu = function () {
      if (INT.inside) exitInterior(true);
      return _exitToMenu();
    };

    /* --- المستمعون --- */
    addEventListener('keydown', onKeyCapture, true);
    document.addEventListener('pointerdown', onPointerCapture, true);

    /* --- أبواب العالم الحالي (بُني قبل تحميل هذا الملف) --- */
    buildDoors();
  }

  install();

  /* واجهة اختيارية للأدوات/الوكلاء الآخرين */
  try {
    window.Interiors = {
      enter(id) {
        const door = INT.doors.find((d) => d.type === id) || { type: id, name: (DEFS[id] || {}).name || id };
        if (state.mode !== 'game') state.mode = 'game';
        enterInterior(door);
      },
      exit() { exitInterior(); },
      get inside() { return INT.inside; },
      doors() { return INT.doors.map((d) => ({ type: d.type, name: d.name, x: d.x, z: d.z })); }
    };
  } catch (e) {}
})();

/* ============================================================
   ملاحظات الأداء
   ------------------------------------------------------------
   • الغرف تُبنى مرة واحدة لكل نوع عند أول دخول (lazy) ثم تُخزَّن في
     Map؛ إعادة الدخول فورية بلا إعادة بناء.
   • كل غرفة تحتوي على مشهد منفصل، ولا يُرسم إلا المشهد النشط:
     العالم الخارجي (مئات الـ meshes المدمجة، السيارات، المشاة،
     الطقس…) لا يكلف أي draw call أثناء وجودك بالداخل.
   • إضاءة الداخل: AmbientLight + HemisphereLight + 2–4 PointLights
     قصيرة المدى بلا ظلال (castShadow=false افتراضيًا) → لا تمريرة
     shadow إضافية. إضاءة الغرف غير المعروضة لا تُحسب لأن مجموعتها
     غير موجودة في المشهد النشط.
   • الأرضيات واللوحات بملمسات Canvas صغيرة (128–512px) وتُعاد
     استخدامها داخل الغرفة نفسها.
   • الأبواب الخارجية: 4 مجموعات صغيرة فقط؛ الحساب لكل إطار محدود
     (4 مسافات + دوران الباب). تُنظَّف كل هندستها وموادها عند إعادة
     بناء العالم في buildWorld الملفوف.
   • تحديث الغرفة يستخدم updateSky الملفوف (يُنادى كل إطار) بدل
     إضافة حلقة requestAnimationFrame ثانية.

   ملاحظات التوافق مع التصادم
   ------------------------------------------------------------
   • collideCircle الملفوف يوجّه إلى تصادم الغرفة الداخلية (AABB +
     دوائر، بنفس خوارزمية الأصل) فقط عندما يكون اللاعب داخل منطقة
     الغرف (x > 1100). المشاة والسيارات في العالم الخارجي يبقون على
     التصادم الأصلي بفضل فحص المنطقة.
   • state.colliders الأصلي لا يُلمس أثناء الدخول، لذلك لا حاجة
     لنسخ/استعادة؛ الخروج يعيد كل شيء تلقائيًا.
   • groundY وclampToWorld يُتجاوزان فقط داخل منطقة الغرف: اللاعب
     يقف على أرضية مستوية y=0 ولا يُقصّ إلى حدود العالم.
   • شبكة أمان إضافية داخل collideRoom تمنع الخروج من جدران الغرفة
     حتى لو أُضيفت أثاثات بتصادم ناقص.
   • موضع اللاعب والكاميرا يُحفظان قبل الدخول ويُستعادان بدقة عند
     الخروج، مع نudge أمان إذا وُجدت سيارة في نقطة الخروج.
   • الدخول ممنوع أثناء قيادة سيارة (E يبقى لخروج السيارة)، ويُخرج
     تلقائيًا قبل أي إعادة بناء للعالم أو إعادة جولة أو رجوع للقائمة.
   • الطبقات (overlays): الإيقاف/العوالم/الإعادة/الخروج كلها تمر عبر
     الدوال الملفوفة، فأي انتقال يعيد اللاعب للخارج أولًا. Escape أثناء
     اللعب داخل المبنى يخرج منه؛ وأثناء قائمة الإيقاف يبقى لقائمة
     الإيقاف كالمعتاد.
   ============================================================ */
