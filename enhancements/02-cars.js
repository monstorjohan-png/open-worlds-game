/* ============================================================
   تحسين 02 — سيارات محسّنة: استبدال مباشر لدالة makeCar في index.html
   ------------------------------------------------------------
   - نفس الواجهة تمامًا: ترجع {group,type,speed,heading,maxSpeed,accel,
     wheels,frontPivots,isTraffic,waypoints,axis,sign,targetSpeed,brakeLight}
     ونفس قيم السرعة والتسارع ونفس أبعاد العجلات ومحاورها (الأمام +Z).
   - هيكل جانبي منحني بـ ExtrudeGeometry بدل الصناديق الحادة،
     زجاج أمامي/خلفي مائل، شبك بشرائح كروم، أضواء LED شريطية،
     مرايا ومقابض أبواب، جنوط بـ 5 أذرع، عادم كروم،
     وظل ناعم أسفل السيارة.
   - لا imports: يفترض وجود THREE والمواد المشتركة
     (headlightMatShared, taillightMatShared, glassMatShared,
      tireMatShared, hubMatShared) و state.policeLights في الملف الرئيسي.
     أي مادة إضافية تُعرّف هنا داخل الدالة.
   ============================================================ */
function makeCar(color, type = 'sedan') {
  const g = new THREE.Group();
  const cfg = { sedan: { max: 27, acc: 15 }, taxi: { max: 27, acc: 15 }, sports: { max: 40, acc: 23 }, pickup: { max: 25, acc: 13 }, police: { max: 34, acc: 19 } }[type] || { max: 27, acc: 15 };
  const isSports = type === 'sports', isPickup = type === 'pickup', isTaxi = type === 'taxi', isPolice = type === 'police';
  const W = isSports ? 1.94 : 1.92; // عرض الهيكل (نفس الأصلي تقريبًا)

  /* ----- مواد: المشتركة من الملف الرئيسي مع بديل آمن، والباقي داخل الدالة ----- */
  const glassMat = (typeof glassMatShared !== 'undefined' && glassMatShared) || new THREE.MeshStandardMaterial({ color: 0x182635, metalness: 0.85, roughness: 0.18 });
  const tireMat = (typeof tireMatShared !== 'undefined' && tireMatShared) || new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.92 });
  const hubMat = (typeof hubMatShared !== 'undefined' && hubMatShared) || new THREE.MeshStandardMaterial({ color: 0xb9c2cf, metalness: 0.8, roughness: 0.35 });
  const headMat = (typeof headlightMatShared !== 'undefined' && headlightMatShared) || new THREE.MeshStandardMaterial({ color: 0xfff6cf, emissive: 0xffedb5, emissiveIntensity: 1.6, roughness: 0.3 });
  // نسخة خاصة لكل سيارة حتى تصلح brakeLight مستقبلًا دون التأثير على الباقي
  const tailMat = (((typeof taillightMatShared !== 'undefined' && taillightMatShared) || new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 1.1, roughness: 0.3 }))).clone();
  const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: isSports ? 0.65 : 0.5, roughness: isSports ? 0.18 : isPickup ? 0.45 : 0.34 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.45, roughness: 0.55 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9e0ea, metalness: 0.95, roughness: 0.22 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, metalness: 0.1, roughness: 0.45 });

  /* ----- أدوات مساعدة داخلية ----- */
  const box = (w, h, d, mat, x, y, z, parent = g) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); parent.add(m); return m;
  };
  const cyl = (rTop, rBot, len, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, o.seg || 18), mat);
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    (o.parent || g).add(m); return m;
  };
  // جسم مبثوق من ملف جانبي: محور الشكل X = طول السيارة (+Z للأمام)، والعمق = العرض
  function extrudedProfile(totalWidth, bevel, draw, mat) {
    const shape = new THREE.Shape(); draw(shape);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.1, totalWidth - 2 * bevel), bevelEnabled: true,
      bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 2, steps: 1, curveSegments: 12
    });
    geo.rotateY(-Math.PI / 2);
    geo.computeBoundingBox();
    const c = new THREE.Vector3(); geo.boundingBox.getCenter(c);
    geo.translate(-c.x, 0, 0); // توسيط العرض فقط، وتبقى إحداثيات الطول/الارتفاع كما رُسمت
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
  }

  /* ----- ظل ناعم أسفل السيارة (يُبنى مرة واحدة ويُعاد استعماله) ----- */
  if (!makeCar._blobMat) {
    const cnv = document.createElement('canvas'); cnv.width = 128; cnv.height = 256;
    const ctx = cnv.getContext('2d');
    ctx.save(); ctx.translate(64, 128); ctx.scale(0.48, 1);
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 118);
    grad.addColorStop(0, 'rgba(0,0,0,0.62)'); grad.addColorStop(0.65, 'rgba(0,0,0,0.34)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    makeCar._blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cnv), transparent: true, depthWrite: false });
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.5, 4.8), makeCar._blobMat);
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; blob.renderOrder = 1; g.add(blob);

  /* ----- الهيكل السفلي: ملف جانبي منحني لكل نوع ----- */
  if (isPickup) {
    extrudedProfile(W, 0.055, s => {
      s.moveTo(2.06, 0.30);
      s.quadraticCurveTo(2.20, 0.42, 2.19, 0.70);
      s.quadraticCurveTo(2.17, 0.88, 1.90, 0.95);
      s.quadraticCurveTo(1.72, 1.00, 1.60, 1.02);
      s.lineTo(-2.02, 1.02);
      s.quadraticCurveTo(-2.16, 1.01, -2.18, 0.80);
      s.quadraticCurveTo(-2.19, 0.52, -2.04, 0.30);
      s.lineTo(2.06, 0.30);
    }, bodyMat);
  } else if (isSports) {
    extrudedProfile(W, 0.05, s => {
      s.moveTo(2.10, 0.24);
      s.quadraticCurveTo(2.24, 0.33, 2.22, 0.52);
      s.quadraticCurveTo(2.15, 0.65, 1.84, 0.71);
      s.quadraticCurveTo(1.20, 0.79, 0.80, 0.90);
      s.lineTo(-1.52, 0.95);
      s.quadraticCurveTo(-1.94, 0.95, -2.11, 0.81);
      s.quadraticCurveTo(-2.20, 0.67, -2.17, 0.48);
      s.quadraticCurveTo(-2.15, 0.30, -2.00, 0.24);
      s.lineTo(2.10, 0.24);
    }, bodyMat);
  } else {
    extrudedProfile(W, 0.055, s => {
      s.moveTo(2.06, 0.30);
      s.quadraticCurveTo(2.20, 0.40, 2.19, 0.66);
      s.quadraticCurveTo(2.18, 0.81, 1.92, 0.87);
      s.quadraticCurveTo(1.35, 0.95, 0.95, 0.98);
      s.lineTo(-1.68, 1.00);
      s.quadraticCurveTo(-2.04, 1.00, -2.12, 0.87);
      s.quadraticCurveTo(-2.20, 0.74, -2.17, 0.54);
      s.quadraticCurveTo(-2.15, 0.38, -2.04, 0.30);
      s.lineTo(2.06, 0.30);
    }, bodyMat);
  }

  /* ----- المقصورة الزجاجية والسقف ----- */
  if (isPickup) {
    // كابينة شبه عمودية بسقف ملوّن
    extrudedProfile(1.74, 0.05, s => {
      s.moveTo(1.66, 1.00);
      s.quadraticCurveTo(1.48, 1.36, 1.20, 1.57);
      s.lineTo(-0.08, 1.59);
      s.quadraticCurveTo(-0.24, 1.32, -0.30, 1.00);
      s.lineTo(1.66, 1.00);
    }, glassMat);
    extrudedProfile(1.78, 0.04, s => {
      s.moveTo(1.26, 1.52);
      s.quadraticCurveTo(1.16, 1.65, 0.98, 1.67);
      s.lineTo(-0.02, 1.68);
      s.quadraticCurveTo(-0.16, 1.66, -0.20, 1.54);
      s.lineTo(-0.16, 1.50);
      s.lineTo(1.18, 1.48);
      s.lineTo(1.26, 1.52);
    }, bodyMat);
    // حوض التحميل: أرضية داكنة وجدران وباب خلفي وقضبان حماية
    box(1.62, 0.06, 1.80, darkTrimMat, 0, 1.03, -1.24);
    [-1, 1].forEach(side => box(0.09, 0.36, 1.84, bodyMat, side * 0.88, 1.20, -1.24));
    box(1.76, 0.36, 0.09, bodyMat, 0, 1.20, -0.34);
    box(1.76, 0.38, 0.09, bodyMat, 0, 1.19, -2.10);
    [-0.78, 0.78].forEach(x => cyl(0.035, 0.035, 0.55, chromeMat, x, 1.45, -0.55, { seg: 12 }));
    cyl(0.035, 0.035, 1.6, chromeMat, 0, 1.72, -0.55, { rz: Math.PI / 2, seg: 12 });
  } else if (isSports) {
    // مقصورة منخفضة مائلة جدًا وسقف كربوني أسود
    extrudedProfile(1.68, 0.05, s => {
      s.moveTo(0.84, 0.90);
      s.quadraticCurveTo(0.52, 1.12, 0.08, 1.25);
      s.lineTo(-0.68, 1.25);
      s.quadraticCurveTo(-1.08, 1.10, -1.52, 0.92);
      s.lineTo(0.84, 0.90);
    }, glassMat);
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.7, roughness: 0.3 });
    extrudedProfile(1.68, 0.035, s => {
      s.moveTo(0.14, 1.20);
      s.quadraticCurveTo(0.08, 1.31, -0.08, 1.32);
      s.lineTo(-0.58, 1.32);
      s.quadraticCurveTo(-0.70, 1.30, -0.72, 1.20);
      s.lineTo(-0.66, 1.16);
      s.lineTo(0.08, 1.16);
      s.lineTo(0.14, 1.20);
    }, carbonMat);
  } else {
    // زجاج أمامي وخلفي مائلان وسقف ملوّن (سيدان/تاكسي/شرطة)
    extrudedProfile(1.66, 0.05, s => {
      s.moveTo(0.98, 0.96);
      s.quadraticCurveTo(0.70, 1.27, 0.40, 1.45);
      s.lineTo(-0.80, 1.45);
      s.quadraticCurveTo(-1.20, 1.23, -1.52, 0.98);
      s.lineTo(0.98, 0.96);
    }, glassMat);
    extrudedProfile(1.72, 0.04, s => {
      s.moveTo(0.46, 1.39);
      s.quadraticCurveTo(0.38, 1.52, 0.20, 1.54);
      s.lineTo(-0.68, 1.54);
      s.quadraticCurveTo(-0.85, 1.52, -0.90, 1.40);
      s.lineTo(-0.86, 1.34);
      s.lineTo(0.42, 1.34);
      s.lineTo(0.46, 1.39);
    }, bodyMat);
  }

  /* ----- عمود B وشرائط كروم أسفل الزجاج الجانبي ----- */
  const glassHalf = (isPickup ? 1.74 : isSports ? 1.68 : 1.66) / 2;
  const pillarZ = isPickup ? 0.45 : isSports ? -0.5 : -0.35;
  const pillarY = isPickup ? 1.29 : isSports ? 1.09 : 1.22;
  const pillarH = isPickup ? 0.5 : isSports ? 0.3 : 0.42;
  const beltY = isPickup ? 1.04 : isSports ? 0.94 : 1.0;
  const beltLen = isPickup ? 1.8 : isSports ? 1.9 : 2.3;
  const beltZ = isPickup ? 0.68 : isSports ? -0.42 : -0.28;
  [-1, 1].forEach(side => {
    box(0.03, pillarH, 0.09, bodyMat, side * (glassHalf + 0.012), pillarY, pillarZ);
    box(0.025, 0.04, beltLen, chromeMat, side * (glassHalf + 0.012), beltY, beltZ);
  });

  /* ----- خط جانبي ومقابض وعتبات وأغطية أقواس العجلات ----- */
  const lineY = isPickup ? 0.92 : 0.86, lineLen = isPickup ? 1.7 : 3.25, lineZ = isPickup ? 1.05 : -0.2;
  const handleZs = isPickup ? [1.18, 0.32] : isSports ? [0.35, -0.75] : [0.48, -0.62];
  const handleY = isPickup ? 0.94 : isSports ? 0.88 : 0.90;
  [-1, 1].forEach(side => {
    box(0.03, 0.045, lineLen, chromeMat, side * (W / 2 + 0.008), lineY, lineZ);
    handleZs.forEach(z => box(0.05, 0.05, 0.24, darkTrimMat, side * (W / 2 + 0.015), handleY, z));
    box(0.08, 0.14, 2.0, darkTrimMat, side * (W / 2 - 0.02), 0.30, 0); // عتبة سفلية
    [1.45, -1.45].forEach(z => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(isSports && z < 0 ? 0.47 : 0.45, 0.05, 8, 20, Math.PI), darkTrimMat);
      arch.rotation.y = Math.PI / 2; arch.position.set(side * (W / 2 + 0.01), 0.37, z); g.add(arch);
    });
  });
  if (!isPickup) cyl(0.065, 0.065, 0.025, darkTrimMat, W / 2 + 0.005, 0.88, -1.28, { rz: Math.PI / 2, seg: 16 }); // غطاء تعبئة الوقود

  /* ----- المرايا ----- */
  const mirrorY = isPickup ? 1.32 : isSports ? 1.04 : 1.12;
  const mirrorZ = isPickup ? 1.38 : isSports ? 0.60 : 0.82;
  const mirrorH = isSports ? 0.13 : 0.16, mirrorD = isSports ? 0.22 : 0.27;
  [-1, 1].forEach(side => {
    box(0.24, 0.045, 0.07, darkTrimMat, side * (W / 2 + 0.09), mirrorY, mirrorZ);
    box(0.09, mirrorH, mirrorD, bodyMat, side * (W / 2 + 0.22), mirrorY + 0.02, mirrorZ);
    box(0.065, mirrorH - 0.04, 0.02, chromeMat, side * (W / 2 + 0.22), mirrorY + 0.02, mirrorZ - mirrorD / 2 - 0.005); // وجه مرآة للخلف
  });

  /* ----- الواجهة الأمامية: شبك بشرائح كروم ومدخل سفلي ولوحة ----- */
  const grilleY = isPickup ? 0.70 : isSports ? 0.54 : 0.63;
  const grilleW = isSports ? 1.5 : isPickup ? 1.32 : 1.28;
  const grilleH = isPickup ? 0.32 : isSports ? 0.17 : 0.25;
  const grilleG = new THREE.Group();
  grilleG.position.set(0, grilleY, isSports ? 2.20 : 2.20);
  grilleG.rotation.x = isSports ? -0.28 : -0.12; g.add(grilleG);
  box(grilleW, grilleH, 0.09, darkTrimMat, 0, 0, 0, grilleG);
  const slats = isPickup ? 3 : 2;
  for (let i = 0; i < slats; i++) box(grilleW - 0.18, 0.035, 0.03, chromeMat, 0, -grilleH / 2 + 0.07 + i * (grilleH - 0.12) / (slats - 1), 0.055, grilleG);
  cyl(0.055, 0.055, 0.03, chromeMat, 0, 0, 0.07, { rx: Math.PI / 2, seg: 16, parent: grilleG }); // شعار دائري
  box(isSports ? 1.65 : 1.45, 0.17, 0.08, darkTrimMat, 0, isSports ? 0.34 : isPickup ? 0.44 : 0.41, isSports ? 2.21 : 2.18);
  box(0.54, 0.15, 0.03, plateMat, 0, isSports ? 0.46 : 0.52, isSports ? 2.27 : 2.23);
  if (isSports) box(1.9, 0.07, 0.4, darkTrimMat, 0, 0.20, 2.02); // شفة أمامية سفلية

  /* ----- أضواء LED أمامية (هيكل داكن + شريط LED + خط نهاري) ----- */
  const hlY = isPickup ? 0.80 : isSports ? 0.68 : 0.77;
  const hlZ = isSports ? 2.16 : 2.20;
  const hlTilt = isSports ? -0.32 : isPickup ? -0.08 : -0.18;
  [-1, 1].forEach(side => {
    const hg = new THREE.Group();
    hg.position.set(side * (isSports ? 0.63 : 0.62), hlY, hlZ); hg.rotation.x = hlTilt; g.add(hg);
    box(isSports ? 0.6 : 0.64, isPickup ? 0.26 : 0.2, 0.06, darkTrimMat, 0, 0, 0, hg);
    box(isSports ? 0.52 : 0.56, 0.09, 0.05, headMat, 0, 0.02, 0.04, hg);
    box(0.5, 0.035, 0.04, headMat, 0, -0.085, 0.045, hg);
  });

  /* ----- الواجهة الخلفية: شريط إضاءة ممتد وأضواء LED ولوحة ----- */
  const tlY = isSports ? 0.74 : isPickup ? 0.84 : 0.82;
  [-1, 1].forEach(side => {
    const tg = new THREE.Group();
    tg.position.set(side * 0.62, tlY, -2.19); tg.rotation.x = isSports ? 0.22 : 0.10; g.add(tg);
    box(0.58, 0.18, 0.06, darkTrimMat, 0, 0, -0.01, tg);
    box(0.5, 0.09, 0.05, tailMat, 0, 0.01, -0.045, tg);
    box(0.12, 0.07, 0.05, headMat, -side * 0.18, 0.01, -0.055, tg); // قطعة ضوء الرجوع
  });
  box(1.05, 0.05, 0.04, tailMat, 0, tlY + 0.01, -2.22); // وصلة نور ممتدة بين الجانبين
  box(0.54, 0.15, 0.03, plateMat, 0, 0.60, -2.23);
  box(1.75, 0.16, 0.07, darkTrimMat, 0, 0.40, -2.20);
  if (isSports) {
    box(1.55, 0.20, 0.22, darkTrimMat, 0, 0.36, -2.10); // ناشر هواء خلفي
    [-0.45, 0, 0.45].forEach(x => box(0.045, 0.18, 0.26, darkTrimMat, x, 0.34, -2.16));
  }

  /* ----- العادم ----- */
  const exhaustXs = isSports ? [-0.62, 0.62] : isPolice ? [-0.58, 0.58] : isPickup ? [-0.62] : [0.62];
  exhaustXs.forEach(x => {
    const r = isSports ? 0.07 : 0.055;
    cyl(r, r + 0.008, 0.42, chromeMat, x, 0.31, -2.08, { rx: Math.PI / 2, seg: 18 });
    cyl(Math.max(0.03, r - 0.012), Math.max(0.03, r - 0.012), 0.03, darkTrimMat, x, 0.31, -2.30, { rx: Math.PI / 2, seg: 14 });
  });

  /* ----- جناح رياضي أو شفة صندوق خلفية ----- */
  if (isSports) {
    const wingG = new THREE.Group(); wingG.position.set(0, 1.24, -2.0); wingG.rotation.x = -0.14; g.add(wingG);
    box(1.86, 0.07, 0.44, darkTrimMat, 0, 0, 0, wingG);
    [-1, 1].forEach(side => box(0.05, 0.24, 0.5, darkTrimMat, side * 0.92, 0, 0, wingG)); // صفحات طرفية
    [-0.65, 0.65].forEach(x => { const post = box(0.09, 0.32, 0.26, darkTrimMat, x, 1.07, -1.96); post.rotation.x = 0.15; });
  } else if (!isPickup && !isPolice) {
    const lip = box(1.62, 0.06, 0.30, bodyMat, 0, 1.01, -1.99); lip.rotation.x = -0.16;
  }

  /* ----- هوائي ----- */
  if (isPickup) {
    cyl(0.012, 0.018, 0.3, darkTrimMat, 0.72, 1.74, 0.95, { seg: 8 });
  } else {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.07, isSports ? 0.14 : 0.2, 4), isSports ? darkTrimMat : bodyMat);
    fin.scale.set(0.55, 1, 1.7); fin.rotation.y = Math.PI / 4;
    fin.position.set(0, isSports ? 1.40 : 1.62, isSports ? -0.55 : -0.62); g.add(fin);
  }

  /* ----- إضافات التاكسي: شريط شطرنج ولافتة سقف مضيئة ----- */
  if (isTaxi) {
    if (!makeCar._checkerMat) {
      const cnv = document.createElement('canvas'); cnv.width = 128; cnv.height = 32;
      const ctx = cnv.getContext('2d');
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 128, 32);
      ctx.fillStyle = '#111318';
      for (let cx = 0; cx < 16; cx++) for (let cy = 0; cy < 4; cy++) if ((cx + cy) % 2 === 0) ctx.fillRect(cx * 8, cy * 8, 8, 8);
      const tex = new THREE.CanvasTexture(cnv);
      tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(7, 1); tex.colorSpace = THREE.SRGBColorSpace;
      makeCar._checkerMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.1 });
    }
    if (!makeCar._taxiSignTex) {
      const cnv = document.createElement('canvas'); cnv.width = 256; cnv.height = 96;
      const ctx = cnv.getContext('2d');
      ctx.fillStyle = '#1a1a1a'; ctx.font = '900 60px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TAXI', 128, 52);
      const tex = new THREE.CanvasTexture(cnv); tex.colorSpace = THREE.SRGBColorSpace;
      makeCar._taxiSignTex = tex;
    }
    [-1, 1].forEach(side => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.17), makeCar._checkerMat);
      strip.position.set(side * (W / 2 + 0.012), 0.70, -0.15); strip.rotation.y = side * Math.PI / 2; g.add(strip);
    });
    const signMat = new THREE.MeshStandardMaterial({ color: 0xfff7dd, emissive: 0xffe9a3, emissiveIntensity: 1.4, roughness: 0.4 });
    [-0.25, 0.25].forEach(x => box(0.09, 0.10, 0.09, darkTrimMat, x, 1.62, -0.18));
    box(0.8, 0.27, 0.34, signMat, 0, 1.79, -0.18);
    const decalMat = new THREE.MeshBasicMaterial({ map: makeCar._taxiSignTex, transparent: true });
    const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.2), decalMat); d1.position.set(0, 1.79, 0.0); g.add(d1);
    const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.2), decalMat); d2.position.set(0, 1.79, -0.36); d2.rotation.y = Math.PI; g.add(d2);
  }

  /* ----- إضافات الشرطة: شريط جانبي وملصق أبواب ومصد أمامي وشريط إضاءة ----- */
  if (isPolice) {
    const policeTrimMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.35, roughness: 0.4 });
    if (!makeCar._policeMat) {
      const cnv = document.createElement('canvas'); cnv.width = 512; cnv.height = 128;
      const ctx = cnv.getContext('2d');
      ctx.fillStyle = '#e8f1ff'; ctx.font = '900 72px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('POLICE', 256, 68);
      const tex = new THREE.CanvasTexture(cnv); tex.colorSpace = THREE.SRGBColorSpace;
      makeCar._policeMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    }
    [-1, 1].forEach(side => {
      box(0.04, 0.30, 3.1, darkTrimMat, side * (W / 2 + 0.008), 0.68, -0.1);
      box(0.04, 0.07, 3.1, policeTrimMat, side * (W / 2 + 0.008), 0.47, -0.1);
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), makeCar._policeMat);
      decal.position.set(side * (W / 2 + 0.032), 0.68, 0.15); decal.rotation.y = side * Math.PI / 2; g.add(decal);
    });
    // مصد أمامي أنبوبي
    [-0.55, 0.55].forEach(x => box(0.08, 0.55, 0.08, darkTrimMat, x, 0.55, 2.28));
    box(1.18, 0.08, 0.08, darkTrimMat, 0, 0.72, 2.28);
    box(1.18, 0.08, 0.08, darkTrimMat, 0, 0.38, 2.28);
    // شريط الإضاءة العلوي (نفس أسماء المواد التي يومضها الملف الرئيسي)
    box(1.24, 0.09, 0.36, darkTrimMat, 0, 1.61, -0.18);
    const policeRed = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff2a2a, emissiveIntensity: 2 });
    const policeBlue = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, emissive: 0x2a6bff, emissiveIntensity: 2 });
    box(0.54, 0.19, 0.31, policeRed, -0.30, 1.74, -0.18);
    box(0.54, 0.19, 0.31, policeBlue, 0.30, 1.74, -0.18);
    box(0.16, 0.13, 0.24, darkTrimMat, 0, 1.72, -0.18); // مكبر صوتي وسطي
    if (typeof state !== 'undefined' && state.policeLights) state.policeLights.push({ red: policeRed, blue: policeBlue });
  }

  /* ----- العجلات: إطار وجنط داكن وخمسة أذرع وصرة (نفس المحاور الأصلية) ----- */
  const wheels = [], frontPivots = [];
  const geoCache = {};
  const wheelParts = w => {
    const key = w.toFixed(2);
    if (!geoCache[key]) geoCache[key] = {
      tire: new THREE.CylinderGeometry(0.37, 0.37, w, 28),
      barrel: new THREE.CylinderGeometry(0.215, 0.215, w + 0.03, 20),
      spoke: new THREE.BoxGeometry(w + 0.08, 0.30, 0.075),
      hub: new THREE.CylinderGeometry(0.075, 0.075, w + 0.10, 14),
      cap: new THREE.CylinderGeometry(0.034, 0.034, w + 0.12, 10)
    };
    return geoCache[key];
  };
  [[-0.96, 1.45, true], [0.96, 1.45, true], [-0.96, -1.45, false], [0.96, -1.45, false]].forEach(([x, z, front]) => {
    const wdt = front ? (isSports ? 0.30 : 0.28) : (isSports ? 0.36 : isPickup ? 0.33 : 0.30);
    const parts = wheelParts(wdt);
    const pivot = new THREE.Group(); pivot.position.set(x, 0.37, z); g.add(pivot);
    const spin = new THREE.Group(); pivot.add(spin);
    const tire = new THREE.Mesh(parts.tire, tireMat); tire.rotation.z = Math.PI / 2; tire.castShadow = true; spin.add(tire);
    const barrel = new THREE.Mesh(parts.barrel, darkTrimMat); barrel.rotation.z = Math.PI / 2; spin.add(barrel);
    for (let i = 0; i < 5; i++) {
      const holder = new THREE.Group(); holder.rotation.x = i * (Math.PI * 2 / 5); spin.add(holder);
      const spoke = new THREE.Mesh(parts.spoke, hubMat); spoke.position.y = 0.095; holder.add(spoke);
    }
    const hub = new THREE.Mesh(parts.hub, hubMat); hub.rotation.z = Math.PI / 2; spin.add(hub);
    const cap = new THREE.Mesh(parts.cap, darkTrimMat); cap.rotation.z = Math.PI / 2; spin.add(cap);
    wheels.push(spin); if (front) frontPivots.push(pivot);
  });

  return { group: g, type, speed: 0, heading: 0, maxSpeed: cfg.max, accel: cfg.acc, wheels, frontPivots, isTraffic: false, waypoints: [], axis: 'z', sign: 1, targetSpeed: 9, brakeLight: tailMat };
}
