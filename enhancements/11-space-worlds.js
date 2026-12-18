/* ============================================================
   وكيل 11 — عوالم الفضاء (11-space-worlds.js)
   توسيع تجربة الفضاء لعوالم THEMES.space (مجرة / كوكب / جليد / حمم)
   ------------------------------------------------------------
   ما يضيفه هذا الملف:
   • محطة فضائية عائمة (حلقة سكن دوّارة + ألواح شمسية + مسبار صغير يدور).
   • حقل كويكبات صغير يدور (InstancedMesh) مع بلورات متوهجة.
   • كوكب ضخم بحلقات متعددة وغلاف جوي متوهج.
   • شهاب متحرك يظهر أحيانًا في سماء العالم.
   • بوابة تنقّل فضائي (torus متوهج + منصة ضوء) مع قائمة وجهات: مجرة ↔ كواكب.
   ------------------------------------------------------------
   أماكن اللصق في index.html (كلها داخل <script type="module"> نفسه):

   1) هذا الملف كله:
      بعد دالة updateFlyers(dt) وقبل تعليق «World building» (نحو سطر 1540).

   2) داخل buildWorld(): آخر سطر قبل if(state._restoreRandom) (نحو سطر 2476):
        buildSpaceWorlds(scene, theme, dummy);

   3) داخل animate(): بعد updateSky(dt) مباشرة (نحو سطر 3411):
        updateSpaceWorlds(dt);

   4) داخل keydown (نحو سطر 3233): استبدل سطر KeyE بـ:
        if(e.code==='KeyE'&&!e.repeat){ if(!spacePortalInteract()) toggleCar(); }
      وأضف قبل pauseGame(true) عند Escape:
        if(e.code==='Escape'&&state.portalMenuOpen){ closeSpacePortalMenu(); return; }

   5) (لمس فقط) داخل معالج #tAction قبل toggleCar (نحو سطر 3322):
        if(spacePortalInteract()) return;

   لا imports: يعتمد على THREE و state و THEMES و groundY و freePoint
   و makeCanvas و rand/pick و clamp و burst و showToast و AudioSys و isTouch
   المتاحة أصلًا في الملف الرئيسي. لا يعدّل أي شيء في index.html بنفسه.
   ============================================================ */

/* ---------------- وجهات البوابة ---------------- */
const SPACE_DESTINATIONS = [
  { key:'galaxy',      name:'مجرة النجوم', desc:'نيون بين النجوم',  color:'#a78bfa', hex:0xa78bfa },
  { key:'planet',      name:'كوكب الغيوم', desc:'جاذبية خفيفة',     color:'#f472b6', hex:0xf472b6 },
  { key:'planet_ice',  name:'كوكب الجليد', desc:'سهول متجمدة',     color:'#38bdf8', hex:0x38bdf8 },
  { key:'planet_lava', name:'كوكب الحمم',  desc:'بحار نارية',       color:'#fb923c', hex:0xfb923c },
];
const _spaceUp = new THREE.Vector3(0, 1, 0);

function spaceAccent(){
  const d = SPACE_DESTINATIONS.find(d => d.key === state.themeKey);
  return d ? d.hex : 0x22d3ee;
}
function spaceFocusPos(){
  if (state.currentCar) return state.currentCar.group.position;
  if (state.player) return state.player.pos;
  return null;
}

/* هالة ناعمة (ملمس دائري متدرّج) تُستعمل في المحطة والكوكب والشهاب */
function spaceGlowTexture(colorHex, strength = 0.5){
  const col = new THREE.Color(colorHex);
  const r = Math.round(col.r * 255), g = Math.round(col.g * 255), b = Math.round(col.b * 255);
  return makeCanvas(128, 128, (c) => {
    const grd = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0,    `rgba(${r},${g},${b},${strength})`);
    grd.addColorStop(0.45, `rgba(${r},${g},${b},${strength * 0.35})`);
    grd.addColorStop(1,    `rgba(${r},${g},${b},0)`);
    c.fillStyle = grd; c.fillRect(0, 0, 128, 128);
  });
}

/* ============================================================
   البناء — يُستدعى من آخر buildWorld()
   ============================================================ */
function buildSpaceWorlds(scene, theme, dummy){
  state.spaceFX = null;
  closeSpacePortalMenu();
  if (!theme.space) return;
  const accent = spaceAccent();
  const fx = { dummy, station:null, asteroids:null, planet:null, meteor:null, portal:null };
  state.spaceFX = fx;
  buildSpaceStation(fx, accent);
  buildAsteroidField(fx, accent);
  buildGiantPlanet(fx);
  buildSpaceMeteor(fx);
  buildSpacePortal(fx, accent);
  initSpacePortalUI();
}

/* ---------------- 1) المحطة الفضائية العائمة + المسبار ---------------- */
function buildSpaceStation(fx, accent){
  const scene = state.scene;
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color:0x9aa6b8, metalness:0.85, roughness:0.32 });
  const dark  = new THREE.MeshStandardMaterial({ color:0x2b3444, metalness:0.6,  roughness:0.5  });
  const glow  = new THREE.MeshStandardMaterial({ color:accent, emissive:accent, emissiveIntensity:2.4, roughness:0.3 });

  // النواة والقبّة
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.1, 4.6, 12), metal); g.add(core);
  const cap  = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.5, 1.2, 12), dark); cap.position.y = 2.9; g.add(cap);

  // حلقة السكن الدوّارة + أذرعها + نوافذها المضيئة
  const ringPivot = new THREE.Group(); g.add(ringPivot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.5, 10, 40), metal);
  ring.rotation.x = Math.PI / 2; ringPivot.add(ring);
  for (let i = 0; i < 4; i++){
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.16, 0.34), dark);
    spoke.position.set(Math.cos(i * Math.PI / 2) * 2.6, 0, Math.sin(i * Math.PI / 2) * 2.6);
    spoke.rotation.y = -i * Math.PI / 2;
    ringPivot.add(spoke);
  }
  const wins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.24, 0.24), glow, 10);
  const wd = new THREE.Object3D();
  for (let i = 0; i < 10; i++){
    const a = i / 10 * Math.PI * 2;
    wd.position.set(Math.cos(a) * 5.6, 0.18, Math.sin(a) * 5.6);
    wd.rotation.y = -a; wd.updateMatrix(); wins.setMatrixAt(i, wd.matrix);
  }
  wins.instanceMatrix.needsUpdate = true;
  ringPivot.add(wins);

  // ألواح شمسية على ذراعين
  const panelTex = makeCanvas(64, 32, (c) => {
    c.fillStyle = '#0b1a3a'; c.fillRect(0, 0, 64, 32);
    c.strokeStyle = '#2b4f8a'; c.lineWidth = 1;
    for (let x = 0; x <= 64; x += 8){ c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 32); c.stroke(); }
    for (let y = 0; y <= 32; y += 8){ c.beginPath(); c.moveTo(0, y); c.lineTo(64, y); c.stroke(); }
    c.fillStyle = 'rgba(120,180,255,0.20)'; c.fillRect(2, 2, 60, 28);
  });
  const panelMat = new THREE.MeshStandardMaterial({ map:panelTex, metalness:0.6, roughness:0.35, emissive:0x1d4ed8, emissiveMap:panelTex, emissiveIntensity:0.35 });
  [-1, 1].forEach(s => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.6, 8), metal);
    arm.rotation.z = Math.PI / 2; arm.position.x = s * 3.8; g.add(arm);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 2.6), panelMat);
    panel.position.set(s * 8.4, 0.5, 0); g.add(panel);
  });

  // صارية ومنارة وامضة وكبسولة التحام
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.2, 6), metal); mast.position.y = 4.8; g.add(mast);
  const beaconMat = new THREE.MeshStandardMaterial({ color:0xff5a5a, emissive:0xff3355, emissiveIntensity:2 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), beaconMat); beacon.position.y = 6.5; g.add(beacon);
  const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.4, 4, 10), metal); pod.position.y = -3.6; g.add(pod);

  // هالة ناعمة خلف المحطة
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map:spaceGlowTexture(accent, 0.5), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }));
  halo.scale.set(34, 34, 1); g.add(halo);

  // مسبار صغير يدور حول المحطة
  const probePivot = new THREE.Group(); g.add(probePivot);
  const probe = new THREE.Group();
  probe.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), metal));
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow); eye.position.z = 0.4; probe.add(eye);
  [-1, 1].forEach(s => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.5), panelMat);
    wing.position.x = s * 1.0; probe.add(wing);
  });
  probe.position.set(9, 1.5, 0);
  probePivot.add(probe);

  // فوق العالم كلّه — تحسب groundY للتلال الرملية والجليدية
  const sx = -62, sz = 58;
  g.position.set(sx, groundY(sx, sz) + 34, sz);
  scene.add(g);
  fx.station = { group:g, ringPivot, beaconMat, probePivot, probe, baseY:g.position.y, phase:rand(0, 6.28) };
}

/* ---------------- 2) حقل الكويكبات الدوّار ---------------- */
function buildAsteroidField(fx, accent){
  const scene = state.scene;
  const spot = freePoint(12, 110);
  const center = { x:spot.x, y:groundY(spot.x, spot.z) + 27, z:spot.z };

  // الصخور: InstancedMesh واحد للأداء
  const N = 34;
  const rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color:0x8b857a, roughness:1, flatShading:true }),
    N
  );
  rocks.frustumCulled = false;
  const items = [];
  for (let i = 0; i < N; i++){
    items.push({
      r:rand(9, 34), a:rand(0, 6.28), spd:rand(0.08, 0.3) * (Math.random() < 0.5 ? -1 : 1),
      y:rand(-6, 10), sc:rand(0.5, 2.2), scy:rand(0.6, 1.4), scz:rand(0.7, 1.5),
      rx:rand(0, 3), ry:rand(0, 3), rz:rand(0, 3),
      wx:rand(0.3, 1.2), wy:rand(0.3, 1.2), wz:rand(0.3, 1.2), p:rand(0, 6.28),
    });
  }
  scene.add(rocks);

  // بلورات متوهجة صغيرة تدور مع الحقل
  const M = 10;
  const crystals = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({ color:0xffffff, emissive:accent, emissiveIntensity:1.8, metalness:0.4, roughness:0.2 }),
    M
  );
  crystals.frustumCulled = false;
  const citems = [];
  for (let i = 0; i < M; i++){
    citems.push({ r:rand(12, 30), a:rand(0, 6.28), spd:rand(0.15, 0.4) * (Math.random() < 0.5 ? -1 : 1), y:rand(-3, 8), s:rand(0.7, 1.6), p:rand(0, 6.28) });
  }
  scene.add(crystals);
  fx.asteroids = { center, rocks, crystals, items, citems };
  updateSpaceAsteroids(fx.asteroids, 0, fx.dummy); // مصفوفات أولية قبل أول إطار
}

/* تحديث مصفوفات الكويكبات (يُستدعى من البناء ومن كل إطار) */
function updateSpaceAsteroids(a, t, dummy){
  for (let i = 0; i < a.items.length; i++){
    const it = a.items[i], ang = it.a + t * it.spd;
    dummy.position.set(a.center.x + Math.cos(ang) * it.r, a.center.y + it.y + Math.sin(t * 0.9 + it.p) * 1.4, a.center.z + Math.sin(ang) * it.r);
    dummy.rotation.set(it.rx + t * it.wx, it.ry + t * it.wy, it.rz + t * it.wz);
    dummy.scale.set(it.sc, it.scy, it.scz);
    dummy.updateMatrix(); a.rocks.setMatrixAt(i, dummy.matrix);
  }
  a.rocks.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < a.citems.length; i++){
    const it = a.citems[i], ang = it.a + t * it.spd;
    dummy.position.set(a.center.x + Math.cos(ang) * it.r, a.center.y + it.y + Math.sin(t * 1.4 + it.p) * 0.8, a.center.z + Math.sin(ang) * it.r);
    dummy.rotation.set(0, t * 1.8 + it.p, t * 0.7);
    dummy.scale.setScalar(it.s * (0.8 + Math.sin(t * 2.2 + it.p) * 0.2));
    dummy.updateMatrix(); a.crystals.setMatrixAt(i, dummy.matrix);
  }
  a.crystals.instanceMatrix.needsUpdate = true;
  a.crystals.material.emissiveIntensity = 1.5 + Math.sin(t * 2.4) * 0.6;
}

/* ---------------- 3) الكوكب الضخم ذو الحلقات والغلاف المتوهج ---------------- */
function buildGiantPlanet(fx){
  const scene = state.scene;
  const R = 58;
  const g = new THREE.Group();

  // نسيج أشرطة غازية ملوّنة على الكرة
  const tex = makeCanvas(256, 128, (c) => {
    const grd = c.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0,    '#5b3a8e'); grd.addColorStop(0.22, '#8a5ab0');
    grd.addColorStop(0.4,  '#c98ac0'); grd.addColorStop(0.55, '#e8b6a0');
    grd.addColorStop(0.7,  '#b87890'); grd.addColorStop(0.86, '#7a4a80');
    grd.addColorStop(1,    '#4a2e66');
    c.fillStyle = grd; c.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 18; i++){
      c.fillStyle = `rgba(${randi(180, 255)},${randi(120, 200)},${randi(140, 220)},${rand(0.05, 0.16).toFixed(2)})`;
      c.fillRect(0, rand(0, 128), 256, rand(0.6, 2.6));
    }
    c.fillStyle = 'rgba(255,180,120,0.35)';
    c.beginPath(); c.ellipse(180, 84, 20, 7, 0, 0, 7); c.fill(); // بقعة عاصفة
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 26), new THREE.MeshBasicMaterial({ map:tex, fog:false }));
  g.add(body);

  // الغلاف الجوي المتوهج: قشرة خلفية + هالة Sprite ناعمة
  const atmoMat = new THREE.MeshBasicMaterial({ color:0x7dd3fc, transparent:true, opacity:0.16, side:THREE.BackSide, blending:THREE.AdditiveBlending, depthWrite:false, fog:false });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 32, 22), atmoMat));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map:spaceGlowTexture(0x7dd3fc, 0.55), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }));
  glow.scale.set(R * 4.2, R * 4.2, 1); g.add(glow);

  // حلقات متعددة بسيطة بدل ملمس واحد
  const ringGroup = new THREE.Group();
  [[1.45, 1.85, 0.42, 0xd9b98a], [1.88, 2.05, 0.25, 0x9fd8ff], [2.12, 2.5, 0.16, 0xf5b942]].forEach(([a, b, op, col]) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(R * a, R * b, 96),
      new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:op, side:THREE.DoubleSide, depthWrite:false, fog:false })
    );
    ring.rotation.x = -Math.PI / 2; ringGroup.add(ring);
  });
  ringGroup.position.y = -2; ringGroup.rotation.set(0.16, 0, 0.3);
  g.add(ringGroup);

  // بعيدًا في السماء خلف العالم
  g.position.set(280, 170, -380);
  g.rotation.y = rand(0, 6.28);
  scene.add(g);
  fx.planet = { group:g, body, atmoMat, glow, ringGroup, phase:rand(0, 6.28) };
}

/* ---------------- 4) الشهاب المتحرك ---------------- */
function buildSpaceMeteor(fx){
  const scene = state.scene;
  const g = new THREE.Group(); g.visible = false;
  const headMat = new THREE.MeshBasicMaterial({ color:0xfff3c4, transparent:true, opacity:1, fog:false });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), headMat));

  // ذيل مخروطي: قاعدته العريضة عند الرأس وطرفه المدبّب إلى الخلف
  const trailGeo = new THREE.ConeGeometry(0.7, 24, 8, 1, true); trailGeo.translate(0, 12, 0);
  const trailMat = new THREE.MeshBasicMaterial({ color:0xffcf7a, transparent:true, opacity:0.75, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false });
  const trail = new THREE.Mesh(trailGeo, trailMat); g.add(trail);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map:spaceGlowTexture(0xffd27a, 0.6), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }));
  glow.scale.set(9, 9, 1); g.add(glow);

  scene.add(g);
  fx.meteor = { group:g, headMat, trailMat, glow, trail, active:false, timer:rand(3, 8), life:0, maxLife:2.2, dir:new THREE.Vector3(1, 0, 0), speed:90 };
}

/* ---------------- 5) بوابة التنقّل ---------------- */
function buildSpacePortal(fx, accent){
  const scene = state.scene;
  // نقطة بعيدة عن الطرق والمباني وعن نقطة ظهور اللاعب
  const spawn = THEMES[state.themeKey].spawn || [0, 0];
  let px = 0, pz = 0;
  for (let i = 0; i < 40; i++){
    const p = freePoint(9, 55);
    px = p.x; pz = p.z;
    const clearSpawn = Math.hypot(px - spawn[0], pz - spawn[1]) > 15;
    const clearBuildings = state.colliders.every(b =>
      px < b.minX - 8 || px > b.maxX + 8 || pz < b.minZ - 8 || pz > b.maxZ + 8);
    if (clearSpawn && clearBuildings) break;
  }
  const py = groundY(px, pz);
  const g = new THREE.Group();
  g.position.set(px, py, pz);
  g.rotation.y = Math.atan2(-px, -pz); // تواجه مركز العالم

  // منصة ضوء مسطّحة (بدون ارتفاع يعيق المشي)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.8, 0.22, 40), new THREE.MeshStandardMaterial({ color:0x151c2a, metalness:0.75, roughness:0.35 }));
  base.position.y = 0.11; base.receiveShadow = true; g.add(base);

  const ringMat = new THREE.MeshBasicMaterial({ color:accent, transparent:true, opacity:0.8, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
  const r1 = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.9, 56), ringMat); r1.rotation.x = -Math.PI / 2; r1.position.y = 0.24; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.3, 40), ringMat); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.25; g.add(r2);

  // الحلقة الكبرى المتوهجة + حلقة داخلية معاكسة
  const gateMat = new THREE.MeshStandardMaterial({ color:0x0a1020, emissive:accent, emissiveIntensity:2.2, metalness:0.5, roughness:0.25 });
  const gate = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.42, 14, 72), gateMat);
  gate.position.y = 5.4; g.add(gate);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(3.7, 0.14, 10, 64), new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0.85, blending:THREE.AdditiveBlending, depthWrite:false }));
  inner.position.y = 5.4; g.add(inner);

  // قرص البوابة الحلزوني الدوّار
  const discTex = makeCanvas(256, 256, (c) => {
    c.translate(128, 128);
    const grd = c.createRadialGradient(0, 0, 10, 0, 0, 124);
    grd.addColorStop(0,    'rgba(255,255,255,0.95)');
    grd.addColorStop(0.25, 'rgba(160,220,255,0.55)');
    grd.addColorStop(0.6,  'rgba(80,120,255,0.22)');
    grd.addColorStop(1,    'rgba(10,10,40,0)');
    c.fillStyle = grd; c.beginPath(); c.arc(0, 0, 124, 0, 7); c.fill();
    for (let i = 0; i < 4; i++){
      c.rotate(Math.PI / 2);
      c.strokeStyle = 'rgba(190,235,255,0.5)'; c.lineWidth = 3;
      c.beginPath();
      for (let a = 0; a < 2.4; a += 0.15){ const rr = 12 + a * 46; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      c.stroke();
    }
  });
  const discMat = new THREE.MeshBasicMaterial({ map:discTex, transparent:true, opacity:0.7, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.62, 48), discMat);
  disc.position.y = 5.4; g.add(disc);

  // أعمدة ضوء حول المنصة (InstancedMesh)
  const pillarGeo = new THREE.CylinderGeometry(0.08, 0.17, 2.8, 8); pillarGeo.translate(0, 1.4, 0);
  const pillarMat = new THREE.MeshBasicMaterial({ color:accent, transparent:true, opacity:0.65, blending:THREE.AdditiveBlending, depthWrite:false });
  const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, 8);
  const pd = new THREE.Object3D();
  for (let i = 0; i < 8; i++){
    const a = i / 8 * Math.PI * 2;
    pd.position.set(Math.cos(a) * 5.7, 0.2, Math.sin(a) * 5.7); pd.updateMatrix(); pillars.setMatrixAt(i, pd.matrix);
  }
  pillars.instanceMatrix.needsUpdate = true;
  g.add(pillars);

  // عمود ضوء طويل للاهتداء من بعيد
  const beamGeo = new THREE.CylinderGeometry(1.2, 2.0, 64, 18, 1, true); beamGeo.translate(0, 32, 0);
  const beamMat = new THREE.MeshBasicMaterial({ color:accent, transparent:true, opacity:0.10, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false });
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 0.2; g.add(beam);

  // لافتة الاسم فوق البوابة
  const labelTex = makeCanvas(256, 64, (c) => {
    c.fillStyle = 'rgba(5,10,22,0.85)'; c.fillRect(6, 10, 244, 44);
    c.strokeStyle = 'rgba(34,211,238,0.85)'; c.lineWidth = 2; c.strokeRect(6, 10, 244, 44);
    c.fillStyle = '#eaf6ff'; c.font = 'bold 24px Cairo, Tahoma, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('بوابة النجوم', 128, 33);
  });
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map:labelTex, transparent:true, depthWrite:false, fog:false }));
  label.scale.set(9, 2.25, 1); label.position.y = 11.4; g.add(label);

  scene.add(g);
  const portal = { group:g, x:px, z:pz, gate, inner, disc, discMat, gateMat, ringMat, pillarMat, beamMat, phase:rand(0, 6.28) };
  fx.portal = portal;
  state.portals.push(portal);
}

/* ============================================================
   واجهة البوابة (DOM داخل #gameUI) — تُنشأ مرة واحدة وتُخبأ عند الحاجة
   ============================================================ */
function initSpacePortalUI(){
  if (document.getElementById('spacePortalMenu')) return;
  const ui = document.getElementById('gameUI'); if (!ui) return;

  const hint = document.createElement('div');
  hint.id = 'spacePortalHint'; hint.hidden = true;
  hint.style.cssText = 'position:absolute;left:50%;bottom:27%;transform:translateX(-50%);background:rgba(8,13,25,.88);border:1px solid #22d3ee;color:#fff;font-weight:900;font-size:1rem;padding:11px 22px;border-radius:999px;box-shadow:0 12px 32px rgba(0,0,0,.5),0 0 24px rgba(34,211,238,.25);max-width:calc(100vw - 32px);white-space:normal;text-align:center;line-height:1.35;pointer-events:none;z-index:5';
  hint.textContent = isTouch ? 'بوابة النجوم قريبة — اضغط زر الإجراء' : 'اضغط E للسفر عبر بوابة النجوم';
  ui.appendChild(hint);

  const menu = document.createElement('div');
  menu.id = 'spacePortalMenu'; menu.hidden = true; menu.dir = 'rtl';
  menu.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(370px,86vw);max-height:80vh;overflow:auto;background:rgba(8,13,25,.94);border:1px solid rgba(34,211,238,.5);border-radius:20px;padding:20px;box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 0 60px rgba(34,211,238,.10);backdrop-filter:blur(14px);pointer-events:auto;z-index:6';
  const title = document.createElement('h3');
  title.textContent = 'بوابة النجوم — اختر وجهتك';
  title.style.cssText = 'margin:0 0 4px;font-size:1.15rem;font-weight:900;color:#fff';
  const sub = document.createElement('p');
  sub.textContent = 'تنقّل بين المجرة والكواكب الفضائية';
  sub.style.cssText = 'margin:0 0 10px;color:#93a4c8;font-weight:700;font-size:.8rem';
  menu.append(title, sub);

  for (const d of SPACE_DESTINATIONS){
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.dest = d.key;
    b.style.cssText = 'display:flex;align-items:center;gap:10px;width:100%;margin-top:8px;padding:11px 14px;border-radius:13px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;font-weight:900;font-size:.98rem;text-align:right;cursor:pointer;font-family:inherit';
    const dot = document.createElement('i');
    dot.style.cssText = `width:10px;height:10px;border-radius:50%;background:${d.color};box-shadow:0 0 12px ${d.color};flex:none`;
    const name = document.createElement('span');
    name.textContent = (THEMES[d.key] && THEMES[d.key].name) || d.name;
    const small = document.createElement('small');
    small.style.cssText = 'margin-inline-start:auto;color:#93a4c8;font-weight:700;font-size:.72rem';
    small.textContent = d.desc;
    b.append(dot, name, small);
    b.addEventListener('click', () => travelThroughPortal(d.key));
    menu.appendChild(b);
  }

  const close = document.createElement('button');
  close.type = 'button'; close.textContent = 'إغلاق';
  close.style.cssText = 'width:100%;margin-top:12px;padding:10px;border-radius:13px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#cbd5e1;font-weight:900;font-family:inherit;cursor:pointer';
  close.addEventListener('click', closeSpacePortalMenu);
  menu.appendChild(close);
  ui.appendChild(menu);
}

function openSpacePortalMenu(){
  if (state.mode !== 'game' || !state.nearestPortal) return false;
  initSpacePortalUI();
  const menu = document.getElementById('spacePortalMenu'); if (!menu) return false;
  state.portalMenuOpen = true; menu.hidden = false;
  menu.querySelectorAll('button[data-dest]').forEach(b => {
    const here = b.dataset.dest === state.themeKey;
    b.style.borderColor = here ? '#22d3ee' : 'rgba(255,255,255,.14)';
    b.style.opacity = here ? '0.6' : '1';
  });
  const hint = document.getElementById('spacePortalHint'); if (hint) hint.hidden = true;
  AudioSys.tone(660, 0.12, 'sine', 0.1); AudioSys.tone(990, 0.2, 'sine', 0.08, 0.08);
  return true;
}
function closeSpacePortalMenu(){
  state.portalMenuOpen = false;
  const menu = document.getElementById('spacePortalMenu'); if (menu) menu.hidden = true;
}
function spacePortalInteract(){
  if (state.portalMenuOpen){ closeSpacePortalMenu(); return true; }
  return openSpacePortalMenu();
}
function travelThroughPortal(key){
  const portal = state.nearestPortal || state.portals[0];
  closeSpacePortalMenu();
  if (key === state.themeKey){ showToast('أنت بالفعل في ' + THEMES[key].name); return; }
  AudioSys.tone(140, 0.6, 'sawtooth', 0.12, 0, 900);
  AudioSys.tone(880, 0.5, 'sine', 0.08, 0.1, 220);
  if (portal) burst(new THREE.Vector3(portal.x, groundY(portal.x, portal.z) + 5.4, portal.z), spaceAccent(), 60, 10);
  // ومضة انتقال ثم بناء العالم الجديد
  const flash = document.createElement('div');
  flash.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;background:radial-gradient(circle at 50% 55%,#fff,#bfe8ff 35%,rgba(34,211,238,0) 72%);opacity:0;transition:opacity .32s ease';
  document.body.appendChild(flash);
  requestAnimationFrame(() => { flash.style.opacity = '1'; });
  setTimeout(() => {
    if (typeof playWorld === 'function') playWorld(key);
    flash.style.transition = 'opacity .7s'; flash.style.opacity = '0';
    setTimeout(() => flash.remove(), 760);
  }, 360);
}

/* ============================================================
   التحديث لكل إطار — يُستدعى في animate بعد updateSky(dt)
   ============================================================ */
function updateSpaceWorlds(dt){
  const fx = state.spaceFX; if (!fx || !state.scene) return;
  const t = state.elapsed;
  const dummy = fx.dummy || new THREE.Object3D();
  // لا تترك القائمة مفتوحة خارج اللعب (إيقاف مؤقت / خروج للقائمة)
  if (state.portalMenuOpen && state.mode !== 'game') closeSpacePortalMenu();

  /* المحطة والمسبار */
  if (fx.station){
    const s = fx.station;
    s.group.position.y = s.baseY + Math.sin(t * 0.45 + s.phase) * 1.4;
    s.group.rotation.y += dt * 0.05;
    s.ringPivot.rotation.y += dt * 0.35;
    s.beaconMat.emissiveIntensity = Math.sin(t * 4) > 0 ? 3.2 : 0.4;
    s.probePivot.rotation.y += dt * 0.7;
    s.probe.position.y = 1.5 + Math.sin(t * 1.6 + s.phase) * 1.1;
    s.probe.rotation.y += dt * 1.2;
  }

  /* حقل الكويكبات: إعادة كتابة مصفوفات InstancedMesh فقط */
  if (fx.asteroids) updateSpaceAsteroids(fx.asteroids, t, dummy);

  /* الكوكب العملاق */
  if (fx.planet){
    const p = fx.planet;
    p.body.rotation.y += dt * 0.012;
    p.ringGroup.rotation.y += dt * 0.004;
    p.atmoMat.opacity = 0.13 + Math.sin(t * 0.8 + p.phase) * 0.05;
    p.glow.material.opacity = 0.7 + Math.sin(t * 0.8 + p.phase) * 0.2;
  }

  /* الشهاب: يظهر أحيانًا ويعبر سماء اللاعب */
  if (fx.meteor){
    const m = fx.meteor, focus = spaceFocusPos();
    m.timer -= dt;
    if (!m.active && m.timer <= 0 && focus){
      const ang = rand(0, Math.PI * 2);
      m.dir.set(Math.cos(ang), rand(-0.32, -0.08), Math.sin(ang)).normalize();
      m.group.position.set(focus.x - m.dir.x * 110, rand(85, 135), focus.z - m.dir.z * 110);
      m.trail.quaternion.setFromUnitVectors(_spaceUp, m.dir.clone().negate());
      m.active = true; m.life = m.maxLife; m.group.visible = true;
    }
    if (m.active){
      m.life -= dt;
      m.group.position.addScaledVector(m.dir, m.speed * dt);
      const k = clamp(m.life / m.maxLife, 0, 1);
      m.headMat.opacity = k; m.trailMat.opacity = k * 0.75; m.glow.material.opacity = k * 0.6;
      if (m.life <= 0){ m.active = false; m.group.visible = false; m.timer = rand(7, 18); }
    }
  }

  /* نبض البوابة */
  if (fx.portal){
    const p = fx.portal;
    p.gate.rotation.z += dt * 0.35;
    p.inner.rotation.z -= dt * 0.9;
    p.disc.rotation.z += dt * 0.5;
    p.discMat.opacity = 0.55 + Math.sin(t * 2.4 + p.phase) * 0.18;
    p.gateMat.emissiveIntensity = 1.7 + Math.sin(t * 2.2 + p.phase) * 0.8;
    p.ringMat.opacity = 0.55 + Math.sin(t * 2.8 + p.phase) * 0.25;
    p.pillarMat.opacity = 0.45 + Math.sin(t * 1.9 + p.phase) * 0.25;
    p.beamMat.opacity = 0.08 + Math.sin(t * 1.3 + p.phase) * 0.035;
  }

  /* أقرب بوابة + إظهار التلميح */
  const focus = spaceFocusPos();
  let near = null;
  if (focus && state.mode === 'game'){
    let best = 10.5;
    for (const p of state.portals){
      const d = Math.hypot(focus.x - p.x, focus.z - p.z);
      if (d < best){ best = d; near = p; }
    }
  }
  state.nearestPortal = near;
  const hint = document.getElementById('spacePortalHint');
  if (hint) hint.hidden = !(near && !state.portalMenuOpen);

  /* اختياري: تحريك الكواكب العملاقة الأصلية في spaceBodies إن كانت بلا تحديث */
  if (state.spaceBodies && state.spaceBodies.length && focus){
    for (const b of state.spaceBodies){
      const rad = (b.mesh.geometry.parameters && b.mesh.geometry.parameters.radius) || 60;
      const a = b.ang + t * 0.005 * b.spin;
      const R = 300 + rad * 3.6;
      b.mesh.position.set(
        focus.x + Math.cos(a) * Math.cos(b.elev) * R,
        90 + Math.sin(b.elev) * R,
        focus.z + Math.sin(a) * Math.cos(b.elev) * R
      );
      b.mesh.rotation.y += dt * 0.02 * b.spin;
      b.mesh.rotation.z = b.tilt;
    }
  }
}
