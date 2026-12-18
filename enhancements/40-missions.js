/* ============================================================
   40-missions.js
   وكيل 05 من 10 — مولد مهام عشوائي لا نهائي لموقع «العوالم المفتوحة»
   ------------------------------------------------------------
   ما يضيفه هذا الملف:
     مهمة جديدة تلقائيًا بعد كل مهمة، من الأنواع التالية (كلها بالعربية):
       • توصيل عاجل     — اذهب إلى العميل قبل نهاية الوقت
       • مطاردة العدو   — اقترب من الروبوت الهارب وأمسك به
       • صيد الجواهر    — اجمع (ن) جواهر قبل نهاية الوقت
       • سباق البوابات  — اعبر 5 بوابات متوهجة بالترتيب
       • إنقاذ تائه     — اعثر على المسافر وأوصله إلى المخيم الآمن
       • حراسة البلورة  — دافع عنها حتى ينتهي المؤقت
       • اكتشف المعلم   — اوصل إلى النصب التذكاري المضيء
     لكل مهمة: عنوان عربي، مؤقت تنازلي، مكافأة نقاط، سهم إرشاد،
     حالة نجاح/فشل، ثم مهمة تالية تلقائية من نوع مختلف.

   ------------------------------------------------------------
   طريقة الدمج (بدون أي imports):
     1) الصق هذا الملف كاملًا داخل <script type="module"> في index.html
        بعد كتلة «القوى الخارقة» (35-powers) وقبل قسم «UI wiring»,
        أو أي مكان في نطاق الوحدة نفسه بعد تعريف playWorld و updateHUD.
     2) لا تحتاج أي تعديل آخر: الملف يلفّ playWorld و updateHUD
        و updateMissionUI و drawMinimap و exitToMenu تلقائيًا،
        ويعيد استخدام لوحة المهمة الحالية (#missionTxt / #gemArrow /
        #gemDist / #gemProgress) دون تغيير الـ HTML.
     3) تحميله كسكربت خارجي منفصل لا يفعل شيئًا (حارس سياق داخلي)،
        لأن state و THREE و playWorld مشتركة فقط داخل وحدة اللعبة.

   واجهة اختيارية للاستخدام من سكريبتات أخرى:
     window.Missions.start('race')   // ابدأ نوعًا محددًا
     window.Missions.stop()         // أوقف المهمة الحالية
     window.Missions.skip()         // اعتبر الحالية ناجحة وانتقل
     window.Missions.active         // تفاصيل المهمة الحالية أو null
     window.Missions.stats()        // {done, failed}
   ============================================================ */

(function(){
'use strict';

/* ---------- حارس السياق: يعمل فقط داخل وحدة اللعبة ---------- */
let inEngine = false;
try{
  inEngine = (typeof state !== 'undefined') && (typeof THREE !== 'undefined') && (typeof playWorld === 'function');
}catch(e){ inEngine = false; }
if(!inEngine){
  try{ console.info('[مهام 40] الصق هذا الملف داخل <script type="module"> في index.html — تم تجاهله الآن.'); }catch(e){}
  return;
}
/* منع التركيب مرتين لو أُلصق الملف مرتين بالخطأ */
try{ if(window.__MSN40_LOADED) return; window.__MSN40_LOADED = true; }catch(e){}

/* ---------- أدوات مختصرة ---------- */
const $q = s => document.querySelector(s);
const clamp01 = v => Math.max(0, Math.min(1, v));
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- حالة النظام ---------- */
const MS = {
  active: null,        // المهمة الجارية
  pendingStart: 0,     // عدّاد بدء المهمة التالية بالثواني
  lastType: null,      // النوع الأخير (لضمان أن التالية مختلفة)
  done: 0, failed: 0,   // إحصاءات الجولة
  installed: false,
  bannerTimer: 0
};

/* ============================================================
   1) واجهة المستخدم — إضافات فوق HUD المهمة الحالي
   ============================================================ */
const EL = {};

function injectUI(){
  /* أنماط صغيرة خاصة بالمهام (لا نلمس أي CSS موجود) */
  if(!document.getElementById('msnStyle')){
    const st = document.createElement('style');
    st.id = 'msnStyle';
    st.textContent = [
      '#msnBanner{position:absolute;left:50%;top:31%;transform:translate(-50%,-10px) scale(.94);',
      'min-width:min(78vw,320px);max-width:min(86vw,430px);text-align:center;padding:15px 24px;border-radius:18px;',
      'background:linear-gradient(150deg,rgba(8,13,25,.95),rgba(17,26,48,.95));',
      'border:1px solid rgba(245,185,66,.5);box-shadow:0 22px 60px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.14);',
      'opacity:0;pointer-events:none;transition:opacity .3s ease,transform .35s cubic-bezier(.22,1,.36,1);z-index:6}',
      '#msnBanner.show{opacity:1;transform:translate(-50%,0) scale(1)}',
      '#msnBanner b{display:block;font-size:1.12rem;font-weight:900;color:#ffdf8a}',
      '#msnBanner span{display:block;margin-top:4px;font-size:.8rem;font-weight:700;color:#c9d6f2;line-height:1.6}',
      '#msnBanner.ok{border-color:rgba(52,211,153,.65)} #msnBanner.ok b{color:#6ee7a3}',
      '#msnBanner.bad{border-color:rgba(248,113,113,.65)} #msnBanner.bad b{color:#fca5a5}',
      '@media(max-width:640px){#msnBanner{top:27%;padding:12px 16px}#msnBanner b{font-size:.98rem}}'
    ].join('');
    document.head.appendChild(st);
  }
  /* صف المؤقت والمكافأة داخل لوحة المهمة الحالية */
  const panel = $q('.mission');
  if(panel && !document.getElementById('msnTimerRow')){
    const row = document.createElement('div');
    row.className = 'dist';
    row.id = 'msnTimerRow';
    row.style.display = 'none';
    row.innerHTML = '<span>⏱</span><span id="msnTimer">0 ث</span>' +
                    '<span id="msnReward" style="margin-inline-start:auto;color:#ffdf8a">🏆 0</span>';
    panel.appendChild(row);
  }
  /* لافتة إعلان المهمة (نجاح/فشل/بداية) */
  if(!document.getElementById('msnBanner')){
    const b = document.createElement('div');
    b.id = 'msnBanner';
    b.innerHTML = '<b></b><span></span>';
    const host = document.getElementById('gameUI') || document.body;
    host.appendChild(b);
  }
}

function refreshEls(){
  EL.txt = $q('#missionTxt');
  EL.arrow = $q('#gemArrow');
  EL.dist = $q('#gemDist');
  EL.bar = $q('#gemProgress');
  EL.timer = $q('#msnTimer');
  EL.reward = $q('#msnReward');
  EL.timerRow = $q('#msnTimerRow');
  EL.banner = $q('#msnBanner');
}

injectUI();
refreshEls();

/* لافتة قصيرة أعلى الشاشة */
function banner(title, sub, hold = 2200, tone){
  const b = EL.banner;
  if(!b) return;
  b.classList.remove('show', 'ok', 'bad');
  b.querySelector('b').textContent = title;
  b.querySelector('span').textContent = sub || '';
  if(tone) b.classList.add(tone);
  void b.offsetWidth; /* إعادة تشغيل الانتقال */
  b.classList.add('show');
  clearTimeout(MS.bannerTimer);
  MS.bannerTimer = setTimeout(() => b.classList.remove('show'), hold);
}

function hideMissionExtras(){
  if(EL.timerRow) EL.timerRow.style.display = 'none';
}

/* أصوات قصيرة — تعمل فقط إن وُجد AudioSys في اللعبة */
function sfx(kind){
  try{
    if(typeof AudioSys === 'undefined' || !AudioSys) return;
    if(kind === 'win'){
      if(AudioSys.win) AudioSys.win();
      else if(AudioSys.tone) AudioSys.tone(880, .2, 'triangle', .14);
    }else if(kind === 'fail'){
      if(AudioSys.tone){ AudioSys.tone(240, .22, 'sawtooth', .12, 0, 150); AudioSys.tone(140, .3, 'sawtooth', .1, .18, 70); }
    }else if(kind === 'start'){
      if(AudioSys.tone){ AudioSys.tone(392, .12, 'triangle', .12); AudioSys.tone(523, .16, 'triangle', .12, .1); AudioSys.tone(659, .2, 'triangle', .12, .2); }
    }else if(kind === 'gate'){
      if(AudioSys.tone){ AudioSys.tone(740, .1, 'sine', .13); AudioSys.tone(988, .14, 'sine', .11, .07); }
    }else if(kind === 'found'){
      if(AudioSys.tone){ AudioSys.tone(520, .1, 'triangle', .12); AudioSys.tone(780, .18, 'triangle', .12, .09); }
    }else if(kind === 'hit'){
      if(AudioSys.tone) AudioSys.tone(180, .1, 'square', .08, 0, 120);
    }
  }catch(e){}
}

/* ============================================================
   2) أدوات مشهدية مشتركة (علامات إرشاد / تنظيف الموارد)
   ============================================================ */
function playerPos(){
  if(state.currentCar && state.currentCar.group) return state.currentCar.group.position;
  if(state.player) return state.player.pos;
  return {x:0, y:0, z:0};
}
function distXZ(a, b){
  return Math.hypot((a.x || 0) - (b.x || 0), (a.z || 0) - (b.z || 0));
}

/* نقطة حرة بعيدة بما يكفي عن المباني لهيكل عريض (نصب/بوابة...) */
function wideFreePoint(roadMin, area, clear){
  for(let i = 0; i < 40; i++){
    const q = freePoint(roadMin, area);
    let ok = true;
    for(let a = 0; a < 8; a++){
      const ang = a * Math.PI / 4;
      if(!pointFree(q.x + Math.cos(ang) * clear, q.z + Math.sin(ang) * clear, 0, 0)){ ok = false; break; }
    }
    if(ok) return q;
  }
  return freePoint(roadMin, area);
}

/* تنظيف مجموعة 3D: حذفها من المشهد وتحرير هندساتها وموادها مرة واحدة */
function disposeGroup(g){
  if(!g) return;
  const geos = new Set(), mats = new Set();
  try{
    g.traverse(o => {
      if(o.geometry) geos.add(o.geometry);
      const list = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for(const mm of list) mats.add(mm);
    });
  }catch(e){}
  geos.forEach(x => { try{ x.dispose(); }catch(e){} });
  mats.forEach(x => { try{ x.dispose(); }catch(e){} });
  try{ if(g.parent) g.parent.remove(g); }catch(e){}
}

/* علامة إرشاد: شعاع ضوء + حلقة متوهجة على الأرض */
function addMarker(m, x, z, color, opt = {}){
  const gy = groundY(x, z);
  const g = new THREE.Group();
  g.position.set(x, gy, z);

  const h = opt.height || 26, radius = opt.radius || 0.9;
  const beamGeo = new THREE.CylinderGeometry(radius, radius, h, 12, 1, true);
  beamGeo.translate(0, h / 2, 0);
  const beamMat = new THREE.MeshBasicMaterial({color, transparent:true, opacity:.26, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide});
  g.add(new THREE.Mesh(beamGeo, beamMat));

  const spin = new THREE.Group();
  spin.position.y = 0.2;
  g.add(spin);
  const ringGeo = new THREE.TorusGeometry(opt.ring || 2.2, 0.14, 10, 40);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({color, transparent:true, opacity:.85, blending:THREE.AdditiveBlending, depthWrite:false});
  const ring = new THREE.Mesh(ringGeo, ringMat);
  spin.add(ring);

  m.group.add(g);
  const mk = {g, beamMat, ringMat, spin, ring, phase: rand(0, 6)};
  m.markers.push(mk);
  return mk;
}

/* نبض العلامات في كل إطار */
function updateMarkers(m, dt){
  const t = state.elapsed || 0;
  for(const mk of m.markers){
    mk.spin.rotation.y += dt * 1.5;
    mk.beamMat.opacity = 0.2 + Math.sin(t * 3 + mk.phase) * 0.08;
    mk.ringMat.opacity = 0.62 + Math.sin(t * 4 + mk.phase) * 0.26;
    const s = 1 + Math.sin(t * 2.2 + mk.phase) * 0.06;
    mk.ring.scale.set(s, 1, s);
    mk.ring.rotation.x = Math.sin(t * 1.3 + mk.phase) * 0.22;
    mk.ring.rotation.z = Math.cos(t * 1.1 + mk.phase) * 0.22;
  }
}

/* مقدار المكافأة: نقاط + عملات + نيترو + تحديث أفضل نتيجة */
function grantReward(m){
  state.score = (state.score || 0) + m.reward;
  state.coins = (state.coins || 0) + Math.round(m.reward / 12);
  state.nitro = Math.min(100, (state.nitro || 0) + 22);
  try{ if(typeof updateScoreUI === 'function') updateScoreUI(); }catch(e){}
  try{ if(typeof saveBest === 'function') saveBest(); }catch(e){}
  try{
    const pill = $q('#scorePill');
    if(pill){ pill.classList.add('bump'); setTimeout(() => pill.classList.remove('bump'), 260); }
    const pop = document.createElement('div');
    pop.className = 'scorePop';
    pop.textContent = '+' + m.reward;
    pop.style.left = (42 + Math.random() * 12) + '%';
    const ui = $q('#gameUI');
    if(ui){ ui.appendChild(pop); setTimeout(() => pop.remove(), 1100); }
  }catch(e){}
}

/* ============================================================
   3) الهيكل الأساسي لأي مهمة
   ============================================================ */
function baseMission(type, title, desc, time, reward){
  const m = {
    type, title, desc,
    hudText: title,
    timeTotal: Math.max(10, time),
    timeLeft: Math.max(10, time),
    reward: Math.max(50, Math.round(reward)),
    elapsed: 0,
    pulse: rand(0, 6),
    group: new THREE.Group(),
    markers: [],
    arrowTarget: null,
    targetLabel: 'الهدف',
    progress: null,      // إن كانت null يُعرض الوقت المتبقي على الشريط
    timerUp: false,      // بعض المهام (الحراسة) تعدّ للأعلى
    failReason: 'انتهى الوقت!',
    update: () => null,
    cleanup: null
  };
  if(state.scene) state.scene.add(m.group);
  m.cleanup = () => { disposeGroup(m.group); m.markers.length = 0; };
  return m;
}

/* ============================================================
   4) أنواع المهام
   ============================================================ */

/* ---------- 4.1 توصيل عاجل ---------- */
function makeDelivery(){
  const from = playerPos();
  let p = null;
  for(let i = 0; i < 24; i++){
    const q = freePoint(4, 138);
    const d = distXZ(q, from);
    if(d > 55 && d < 130){ p = q; break; }
  }
  if(!p) p = freePoint(4, 138);
  const dist = Math.max(35, distXZ(p, from));
  const time = clampN(15 + dist / 4, 32, 85);
  const m = baseMission('delivery', 'توصيل عاجل', 'أوصل الطرد المضيء إلى العميل قبل نهاية الوقت', time, 150 + dist * 1.7);

  m.target = {x: p.x, z: p.z};
  m.arrowTarget = m.target;
  m.targetLabel = 'العميل';
  addMarker(m, p.x, p.z, 0xf5b942, {height: 24});

  const gy = groundY(p.x, p.z);
  const parcelMat = new THREE.MeshStandardMaterial({color:0xd9a441, emissive:0x8a5a12, emissiveIntensity:.7, roughness:.4, metalness:.2});
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), parcelMat);
  parcel.position.set(p.x, gy + 1.4, p.z);
  parcel.castShadow = true;
  m.group.add(parcel);
  const bandMat = new THREE.MeshStandardMaterial({color:0xfff1c4, emissive:0xf5b942, emissiveIntensity:1.2});
  parcel.add(new THREE.Mesh(new THREE.BoxGeometry(1.05, .22, 1.05), bandMat));

  m.update = (dt) => {
    parcel.rotation.y += dt * 1.8;
    parcel.position.y = gy + 1.4 + Math.sin((state.elapsed || 0) * 2.2) * .25;
    if(distXZ(playerPos(), m.target) < 4.6){
      try{ burst(new THREE.Vector3(p.x, gy + 1.4, p.z), 0xfbbf24, 36, 5); }catch(e){}
      return 'done';
    }
    return null;
  };
  return m;
}

/* ---------- 4.2 مطاردة العدو ---------- */
function makeChase(){
  let en = null;
  try{
    /* نفضّل أبعد عدو حيّ حتى لا تكون المطاردة منتهية قبل أن تبدأ */
    const alive = (state.enemies || []).filter(e => !e.dead);
    alive.sort((a, b) => distXZ(playerPos(), b.pos) - distXZ(playerPos(), a.pos));
    en = alive[0] || null;
    if(en && distXZ(playerPos(), en.pos) < 14) en = null;
  }catch(e){ en = null; }

  let spawned = null;
  if(!en){
    try{
      const rig = makeCreature('robot');
      let p = null;
      for(let i = 0; i < 20; i++){
        const q = freePoint(6, 120);
        const d = distXZ(q, playerPos());
        if(d > 25 && d < 80){ p = q; break; }
      }
      if(!p) p = freePoint(6, 120);
      rig.group.position.set(p.x, groundY(p.x, p.z), p.z);
      rig.group.scale.setScalar(1.25);
      state.scene.add(rig.group);
      en = {rig, pos: rig.group.position, hp: 40, maxHp: 40, dead: false, deadAt: 0};
      state.enemies.push(en);
      spawned = en;
    }catch(e){ en = null; }
  }
  if(!en) return null;

  const m = baseMission('chase', 'مطاردة العدو', 'اقترب من الروبوت الهارب وأمسك به قبل أن يفلت', 45, 260);
  m.enemy = en;
  m.spawnedEnemy = spawned;
  m.targetLabel = 'العدو';

  /* حلقة وردية تطفو فوق رأس العدو */
  const g = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({color:0xf472b6, transparent:true, opacity:.9, blending:THREE.AdditiveBlending, depthWrite:false});
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.9, .09, 8, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  m.group.add(g);

  let bob = 0;
  m.update = (dt) => {
    const pp = playerPos();
    const d = distXZ(pp, en.pos);

    if(en.dead || d < 3.0){
      try{ burst(new THREE.Vector3(en.pos.x, en.pos.y + 1.2, en.pos.z), 0xf472b6, 30, 5); }catch(e){}
      return 'done';
    }
    /* يهرب فقط عندما يقترب اللاعب، مع انحراف متعرج */
    if(d < 32){
      const nx = (en.pos.x - pp.x) / (d || 1), nz = (en.pos.z - pp.z) / (d || 1);
      const wob = Math.sin((state.elapsed || 0) * 2.1 + m.pulse) * .55;
      const co = Math.cos(wob), si = Math.sin(wob);
      const vx = nx * co - nz * si, vz = nx * si + nz * co;
      en.pos.x += vx * 4.6 * dt;
      en.pos.z += vz * 4.6 * dt;
      try{ collideCircle(en.pos, .7); }catch(e){}
      try{ clampToWorld(en.pos); }catch(e){}
      en.pos.y = groundY(en.pos.x, en.pos.z);
      try{
        en.rig.group.rotation.y = Math.atan2(vx, vz);
        if(en.rig.legs) en.rig.legs.forEach((leg, i) => { leg.rotation.x = Math.sin((state.elapsed || 0) * 10 + i * 1.7) * .55; });
      }catch(e){}
    }
    bob += dt * 4;
    g.position.set(en.pos.x, en.pos.y + 3.1 + Math.sin(bob) * .18, en.pos.z);
    ring.rotation.z += dt * 2;
    m.arrowTarget = {x: en.pos.x, z: en.pos.z};
    m.progress = clamp01(1 - d / 70);
    m.hudText = 'مطاردة العدو — اقترب أكثر!';
    return null;
  };

  const baseClean = m.cleanup;
  m.cleanup = () => {
    baseClean();
    if(m.spawnedEnemy){
      const i = (state.enemies || []).indexOf(m.spawnedEnemy);
      if(i >= 0) state.enemies.splice(i, 1);
      disposeGroup(m.spawnedEnemy.rig.group);
      m.spawnedEnemy = null;
    }
  };
  return m;
}

/* ---------- 4.3 صيد الجواهر ---------- */
function nearestUncollected(){
  const pp = playerPos();
  let best = null, bd = 1e9;
  for(const gem of (state.gems || [])){
    if(gem.collected) continue;
    const d = distXZ(pp, gem);
    if(d < bd){ bd = d; best = gem; }
  }
  return best ? {x: best.x, z: best.z} : null;
}
function makeCollect(){
  const remaining = (state.gems || []).filter(g => !g.collected).length;
  const n = Math.min(remaining, 3 + Math.floor(Math.random() * 3));
  if(n < 2) return null;
  const m = baseMission('collect', 'صيد الجواهر', `اجمع ${n} جواهر ذهبية قبل نهاية الوقت`, clampN(30 + n * 12, 42, 85), 120 + n * 70);
  const start = state.collected.size;
  m.progress = 0;
  m.targetLabel = 'أقرب جوهرة';
  m.arrowTarget = nearestUncollected();
  m.update = () => {
    const got = Math.max(0, state.collected.size - start);
    m.progress = clamp01(got / n);
    m.hudText = `صيد الجواهر (${got}/${n})`;
    m.arrowTarget = nearestUncollected();
    if(got >= n) return 'done';
    return null;
  };
  return m;
}

/* ---------- 4.4 سباق البوابات ---------- */
function makeGate(m, p, prev){
  const gy = groundY(p.x, p.z);
  const grp = new THREE.Group();
  grp.position.set(p.x, gy + 3.1, p.z);
  try{ grp.lookAt(prev.x, gy + 3.1, prev.z); }catch(e){}

  const mat = new THREE.MeshStandardMaterial({color:0x22d3ee, emissive:0x22d3ee, emissiveIntensity:2.1, metalness:.4, roughness:.25, transparent:true, opacity:.95});
  const torus = new THREE.Mesh(new THREE.TorusGeometry(3.4, .2, 10, 44), mat);
  grp.add(torus);

  const postMat = new THREE.MeshStandardMaterial({color:0x0e7490, emissive:0x22d3ee, emissiveIntensity:1.2, roughness:.4});
  for(const side of [-1, 1]){
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, 3.4, 8), postMat);
    post.position.set(side * 3.4, -1.4, 0);
    grp.add(post);
  }
  m.group.add(grp);
  return {grp, mat, torus, p};
}
function makeRace(){
  const N = 5;
  const pts = [];
  let prev = {x: playerPos().x, z: playerPos().z};
  for(let i = 0; i < N; i++){
    let q = null;
    for(let t = 0; t < 26; t++){
      const c = wideFreePoint(4, 138, 4);
      const d = distXZ(c, prev);
      if(d > 20 && d < 50){ q = c; break; }
    }
    if(!q) q = wideFreePoint(4, 138, 4);
    pts.push(q);
    prev = q;
  }
  let len = 0, pr = {x: playerPos().x, z: playerPos().z};
  for(const p of pts){ len += distXZ(p, pr); pr = p; }

  const m = baseMission('race', 'سباق البوابات', `اعبر ${N} بوابات متوهجة بالترتيب قبل نهاية الوقت`, clampN(24 + len / 4.2, 50, 110), 220 + len * 1.6);
  m.gates = [];
  m.index = 0;
  let last = {x: playerPos().x, z: playerPos().z};
  for(let i = 0; i < pts.length; i++){
    m.gates.push(makeGate(m, pts[i], last));
    last = pts[i];
  }

  const paint = () => {
    m.gates.forEach((gt, i) => {
      const col = i < m.index ? 0x34d399 : (i === m.index ? 0xf5b942 : 0x22d3ee);
      gt.mat.color.setHex(col);
      gt.mat.emissive.setHex(col);
      gt.mat.opacity = i < m.index ? .35 : (i === m.index ? 1 : .6);
    });
  };
  paint();

  m.targetLabel = 'البوابة';
  m.progress = 0;
  m.update = (dt) => {
    const gt = m.gates[m.index];
    if(!gt) return 'done';
    gt.torus.rotation.z += dt * .8;
    gt.mat.emissiveIntensity = 2 + Math.sin((state.elapsed || 0) * 4) * .8;
    m.arrowTarget = {x: gt.p.x, z: gt.p.z};
    m.progress = m.index / N;
    if(distXZ(playerPos(), gt.p) < 4.8){
      m.index++;
      paint();
      sfx('gate');
      try{ burst(new THREE.Vector3(gt.p.x, groundY(gt.p.x, gt.p.z) + 3, gt.p.z), 0x34d399, 28, 5); }catch(e){}
      if(m.index >= N) return 'done';
      m.hudText = `سباق البوابات (${m.index}/${N})`;
    }
    return null;
  };
  return m;
}

/* ---------- 4.5 إنقاذ تائه ---------- */
function makeRescue(){
  const sp = (THEMES[state.themeKey] && THEMES[state.themeKey].spawn) || [0, 0];
  const safe = {x: sp[0], z: sp[1]};
  const from = playerPos();
  let p = null;
  for(let i = 0; i < 26; i++){
    const q = freePoint(4, 132);
    const d = distXZ(q, from);
    if(d > 60 && d < 120 && distXZ(q, safe) > 35){ p = q; break; }
  }
  if(!p) return null;

  const m = baseMission('rescue', 'إنقاذ تائه', 'اعثر على المسافر التائه ثم أوصله إلى المخيم الآمن', 80, 360);
  const rig = makeHumanoid(0xf472b6, 0x1f2937, 0xe8b48c, 0xf5b942);
  rig.group.position.set(p.x, groundY(p.x, p.z), p.z);
  state.scene.add(rig.group);
  m.npc = {rig, pos: rig.group.position, phase: 0};

  const mk = addMarker(m, p.x, p.z, 0xf472b6, {height: 22});
  m.stage = 1;
  m.target = {x: p.x, z: p.z};
  m.arrowTarget = m.target;
  m.targetLabel = 'المسافر';

  m.update = (dt) => {
    m.npc.phase += dt * (m.stage === 2 ? 7 : 2);
    try{ animateHumanoid(rig, m.npc.phase, m.stage === 2 ? .7 : .06); }catch(e){}

    if(m.stage === 1){
      if(distXZ(playerPos(), m.target) < 5){
        m.stage = 2;
        m.target = safe;
        m.arrowTarget = safe;
        m.targetLabel = 'المخيم الآمن';
        m.hudText = 'أوصل التائه إلى المخيم الآمن';
        mk.g.position.set(safe.x, groundY(safe.x, safe.z), safe.z);
        try{ showToast('وجدت المسافر! أوصله إلى المخيم الآمن'); }catch(e){}
        sfx('found');
      }
    }else{
      /* يتبع اللاعب */
      const pp = playerPos();
      const dx = pp.x - m.npc.pos.x, dz = pp.z - m.npc.pos.z;
      const d = Math.hypot(dx, dz) || .001;
      if(d > 2.4){
        const spd = Math.min(7.5, d * 2.2);
        m.npc.pos.x += dx / d * spd * dt;
        m.npc.pos.z += dz / d * spd * dt;
        try{ collideCircle(m.npc.pos, .5); clampToWorld(m.npc.pos); }catch(e){}
        m.npc.pos.y = groundY(m.npc.pos.x, m.npc.pos.z);
        rig.group.rotation.y = Math.atan2(dx, dz);
      }
      m.progress = clamp01(1 - distXZ(m.npc.pos, safe) / 80);
      if(distXZ(playerPos(), safe) < 8 && distXZ(m.npc.pos, safe) < 12) return 'done';
    }
    return null;
  };

  const baseClean = m.cleanup;
  m.cleanup = () => { baseClean(); disposeGroup(rig.group); };
  return m;
}

/* ---------- 4.6 حراسة البلورة ---------- */
function placeEnemyNear(en, p, r){
  const a = rand(0, Math.PI * 2);
  const pos = new THREE.Vector3(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r);
  try{ collideCircle(pos, .8); clampToWorld(pos); }catch(e){}
  en.pos.set(pos.x, groundY(pos.x, pos.z), pos.z);
  try{ en.rig.group.rotation.y = Math.atan2(p.x - pos.x, p.z - pos.z); }catch(e){}
}
function makeGuard(){
  const p = wideFreePoint(5, 128, 4);
  const DUR = 40;
  const m = baseMission('guard', 'حراسة البلورة', 'دافع عن البلورة حتى ينتهي المؤقت — اقترب من الروبوتات لتبعدها', DUR, 400);
  m.timerUp = true;
  m.integrity = 100;
  m.target = {x: p.x, z: p.z};
  m.arrowTarget = m.target;
  m.targetLabel = 'البلورة';

  const gy = groundY(p.x, p.z);
  addMarker(m, p.x, p.z, 0xf472b6, {height: 20, ring: 2.6});

  const pedMat = new THREE.MeshStandardMaterial({color:0x334155, roughness:.7, metalness:.3});
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2, .9, 8), pedMat);
  ped.position.set(p.x, gy + .45, p.z);
  ped.castShadow = true;
  m.group.add(ped);

  const crysMat = new THREE.MeshStandardMaterial({color:0xf472b6, emissive:0xf472b6, emissiveIntensity:1.6, metalness:.3, roughness:.2});
  const crys = new THREE.Mesh(new THREE.OctahedronGeometry(1), crysMat);
  crys.position.set(p.x, gy + 2.1, p.z);
  crys.castShadow = true;
  m.group.add(crys);

  /* اختيار الحراس من أعداء العالم أو استنساخ روبوتات جديدة */
  const alive = (state.enemies || []).filter(e => !e.dead);
  m.watchers = alive.slice(0, 3);
  m.spawned = [];
  m.homes = new Map();
  for(const en of m.watchers){
    m.homes.set(en, {x: en.pos.x, z: en.pos.z});
    en.__msnStun = 0;
    placeEnemyNear(en, p, rand(26, 40));
  }
  while(m.watchers.length < 3){
    try{
      const rig = makeCreature('robot');
      const q = freePoint(5, 120);
      rig.group.position.set(q.x, groundY(q.x, q.z), q.z);
      rig.group.scale.setScalar(1.25);
      state.scene.add(rig.group);
      const en = {rig, pos: rig.group.position, hp: 40, maxHp: 40, dead: false, deadAt: 0};
      state.enemies.push(en);
      m.spawned.push(en);
      m.watchers.push(en);
      placeEnemyNear(en, p, rand(26, 40));
    }catch(e){ break; }
  }

  m.update = (dt) => {
    crys.rotation.y += dt * 1.4;
    crysMat.emissiveIntensity = 1.4 + Math.sin((state.elapsed || 0) * 3) * .5;

    const pp = playerPos();
    for(const en of m.watchers){
      if(en.dead) continue;
      if(en.__msnStun > 0){
        en.__msnStun -= dt;
      }else{
        const dx = p.x - en.pos.x, dz = p.z - en.pos.z;
        const d = Math.hypot(dx, dz) || .001;
        if(d > 2.4){
          en.pos.x += dx / d * 2.6 * dt;
          en.pos.z += dz / d * 2.6 * dt;
          try{ clampToWorld(en.pos); }catch(e){}
          en.pos.y = groundY(en.pos.x, en.pos.z);
          en.rig.group.rotation.y = Math.atan2(dx, dz);
          if(en.rig.legs) en.rig.legs.forEach((leg, i) => { leg.rotation.x = Math.sin((state.elapsed || 0) * 9 + i * 1.6) * .55; });
        }else{
          m.integrity -= 20 * dt;
          if(Math.random() < dt * 3) sfx('hit');
        }
      }
      /* اللاعب يدفع الروبوت بعيدًا عن البلورة */
      if(distXZ(pp, en.pos) < 3.2){
        const kx = en.pos.x - p.x, kz = en.pos.z - p.z;
        const kd = Math.hypot(kx, kz) || 1;
        en.pos.x += kx / kd * 7;
        en.pos.z += kz / kd * 7;
        try{ collideCircle(en.pos, .7); clampToWorld(en.pos); }catch(e){}
        en.pos.y = groundY(en.pos.x, en.pos.z);
        en.__msnStun = 1.6;
        try{ burst(new THREE.Vector3(en.pos.x, en.pos.y + 1, en.pos.z), 0x22d3ee, 16, 3); }catch(e){}
      }
    }

    m.integrity = Math.max(0, m.integrity);
    m.hudText = `حراسة البلورة — سلامة ${Math.round(m.integrity)}%`;
    m.progress = m.integrity / 100;
    if(m.integrity <= 0){ m.failReason = 'تحطمت البلورة!'; return 'fail'; }
    if(m.elapsed >= DUR) return 'done';
    return null;
  };

  const baseClean = m.cleanup;
  m.cleanup = () => {
    baseClean();
    for(const en of m.watchers){
      en.__msnStun = 0;
      const home = m.homes.get(en);
      if(home){ en.pos.x = home.x; en.pos.z = home.z; en.pos.y = groundY(home.x, home.z); }
    }
    for(const en of m.spawned){
      const i = (state.enemies || []).indexOf(en);
      if(i >= 0) state.enemies.splice(i, 1);
      disposeGroup(en.rig.group);
    }
    m.spawned.length = 0;
  };
  return m;
}

/* ---------- 4.7 اكتشف المعلم ---------- */
function makeLandmark(){
  const from = playerPos();
  let p = null;
  for(let i = 0; i < 26; i++){
    const q = wideFreePoint(5, 140, 4);
    const d = distXZ(q, from);
    if(d > 90 && d < 150){ p = q; break; }
  }
  if(!p) p = wideFreePoint(5, 140, 4);
  const dist = Math.max(45, distXZ(p, from));
  const m = baseMission('landmark', 'اكتشف المعلم', 'اعثر على النصب التذكاري المضيء قبل نهاية الوقت', clampN(18 + dist / 4, 40, 95), 180 + dist * 1.4);

  m.target = {x: p.x, z: p.z};
  m.arrowTarget = m.target;
  m.targetLabel = 'النصب';
  addMarker(m, p.x, p.z, 0x22d3ee, {height: 34, ring: 3});

  const gy = groundY(p.x, p.z);
  const stone = new THREE.MeshStandardMaterial({color:0x475569, roughness:.8, metalness:.1});
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4, 1, 6), stone);
  base.position.set(p.x, gy + .5, p.z);
  base.castShadow = true;
  m.group.add(base);
  const obel = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.5, 11, 4), stone);
  obel.position.set(p.x, gy + 6.5, p.z);
  obel.castShadow = true;
  m.group.add(obel);
  const topMat = new THREE.MeshStandardMaterial({color:0xf5b942, emissive:0xf5b942, emissiveIntensity:2, metalness:.6, roughness:.2});
  const top = new THREE.Mesh(new THREE.OctahedronGeometry(1), topMat);
  top.position.set(p.x, gy + 12.8, p.z);
  m.group.add(top);

  m.update = (dt) => {
    top.rotation.y += dt * 1.6;
    top.position.y = gy + 12.8 + Math.sin((state.elapsed || 0) * 2) * .3;
    if(distXZ(playerPos(), m.target) < 6.5){
      try{ burst(new THREE.Vector3(p.x, gy + 2, p.z), 0xf5b942, 40, 6); }catch(e){}
      return 'done';
    }
    return null;
  };
  return m;
}

/* ---------- سجل الأنواع ---------- */
const MAKERS = {
  delivery: makeDelivery,
  chase: makeChase,
  collect: makeCollect,
  race: makeRace,
  rescue: makeRescue,
  guard: makeGuard,
  landmark: makeLandmark
};
const TYPE_NAMES = {
  delivery: 'توصيل', chase: 'مطاردة', collect: 'جمع',
  race: 'سباق', rescue: 'إنقاذ', guard: 'حراسة', landmark: 'استكشاف'
};

/* ============================================================
   5) مدير المهام: البدء / النجاح / الفشل / التالي
   ============================================================ */
function shuffle(arr){
  for(let i = arr.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function startNextMission(){
  if(state.mode !== 'game' || !state.built) return;
  const order = shuffle(Object.keys(MAKERS).filter(k => k !== MS.lastType));
  for(const t of order){
    try{
      const m = MAKERS[t]();
      if(!m) continue;
      MS.active = m;
      renderMissionHUD();
      updateArrowHUD();
      banner(m.title, m.desc, 2300);
      sfx('start');
      return;
    }catch(err){
      try{ console.warn('[مهام 40] تعذّر إنشاء مهمة', t, err); }catch(e){}
    }
  }
  MS.pendingStart = 2; /* كل الأنواع تعذّرت مؤقتًا — أعد المحاولة */
}

function cancelMission(){
  const m = MS.active;
  if(!m) return;
  MS.active = null;
  try{ if(m.cleanup) m.cleanup(); }catch(e){}
  hideMissionExtras();
  try{ if(typeof updateMissionUI === 'function') updateMissionUI(); }catch(e){}
}

function endMission(success, reason){
  const m = MS.active;
  if(!m) return;
  MS.active = null;
  try{ if(m.cleanup) m.cleanup(); }catch(e){}
  MS.lastType = m.type;

  if(success){
    MS.done++;
    grantReward(m);
    banner('✅ نجحت المهمة!', '+' + m.reward + ' نقطة — المهمة التالية بعد لحظات', 2600, 'ok');
    sfx('win');
    MS.pendingStart = 3.5;
  }else{
    MS.failed++;
    banner('❌ فشلت المهمة', reason || m.failReason || 'انتهى الوقت!', 2400, 'bad');
    sfx('fail');
    MS.pendingStart = 4.2;
  }
  /* إعادة عرض مهمة الجواهر الأصلية بين المهمتين */
  hideMissionExtras();
  try{ if(typeof updateMissionUI === 'function') updateMissionUI(); }catch(e){}
}

/* ============================================================
   6) الواجهة الحية: المؤقت / الشريط / السهم / الخريطة
   ============================================================ */
function renderMissionHUD(){
  const m = MS.active;
  if(!m) return;
  if(EL.txt) EL.txt.textContent = m.hudText || m.title;
  if(EL.timerRow) EL.timerRow.style.display = '';
  if(EL.timer){
    const t = Math.max(0, m.timeLeft);
    EL.timer.textContent = m.timerUp
      ? ('⏱ ' + Math.round(Math.min(m.elapsed, m.timeTotal)) + ' / ' + Math.round(m.timeTotal) + ' ث')
      : ('⏱ ' + Math.ceil(t) + ' ث');
    EL.timer.style.color = (!m.timerUp && t <= 10) ? '#f87171' : '';
  }
  if(EL.reward) EL.reward.textContent = '🏆 ' + m.reward;
  const p = (m.progress != null) ? m.progress : (1 - m.timeLeft / m.timeTotal);
  if(EL.bar) EL.bar.style.width = (clamp01(p) * 100).toFixed(1) + '%';
}

function updateArrowHUD(){
  const m = MS.active;
  if(!m || !m.arrowTarget) return;
  const t = m.arrowTarget;
  const f = playerPos();
  const dx = t.x - f.x, dz = t.z - f.z;
  const dist = Math.hypot(dx, dz);
  const worldAng = Math.atan2(dz, dx);
  const camAng = Math.atan2(-Math.cos(state.camYaw || 0), -Math.sin(state.camYaw || 0));
  const rel = worldAng - camAng;
  if(EL.arrow) EL.arrow.style.transform = 'rotate(' + (-rel * 180 / Math.PI).toFixed(1) + 'deg)';
  if(EL.dist) EL.dist.textContent = (m.targetLabel || 'الهدف') + ' على بعد ' + Math.round(dist) + ' م';
}

/* علامة المهمة على الخريطة المصغرة */
function drawMissionOnMinimap(){
  const m = MS.active;
  if(!m || !m.arrowTarget) return;
  const c = document.getElementById('minimap');
  if(!c) return;
  const g = c.getContext('2d');
  if(!g) return;
  const S = 336, half = 178, sc = S / (half * 2);
  const X = x => (x + half) * sc, Z = z => (z + half) * sc;
  const t = m.arrowTarget;
  const pulse = .7 + Math.sin((state.elapsed || 0) * 5) * .3;
  g.save();
  g.translate(X(t.x), Z(t.z));
  g.rotate(Math.PI / 4);
  g.fillStyle = 'rgba(245,185,66,' + pulse.toFixed(2) + ')';
  g.strokeStyle = '#fff';
  g.lineWidth = 1.5;
  g.fillRect(-5, -5, 10, 10);
  g.strokeRect(-5, -5, 10, 10);
  g.restore();
}

/* ============================================================
   7) الحلقة الرئيسية الخاصة بالمهام
   ============================================================ */
function runtimeUpdate(dt){
  if(!state || state.mode !== 'game' || !state.built) return;

  if(MS.active){
    const m = MS.active;
    m.elapsed += dt;
    m.timeLeft -= dt;
    updateMarkers(m, dt);
    let res = null;
    try{
      res = m.update(dt);
    }catch(err){
      try{ console.warn('[مهام 40] خطأ في تحديث المهمة', err); }catch(e){}
      res = 'fail';
      m.failReason = 'وقع خطأ — انتقلنا لمهمة جديدة';
    }
    if(res === 'done'){ endMission(true); return; }
    if(res === 'fail' || m.timeLeft <= 0){ endMission(false, m.failReason || 'انتهى الوقت!'); return; }
    renderMissionHUD();
    updateArrowHUD();
  }else if(MS.pendingStart > 0){
    MS.pendingStart -= dt;
    if(MS.pendingStart <= 0){
      MS.pendingStart = 0;
      startNextMission();
    }
  }
}

let lastFrame = performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  try{ runtimeUpdate(dt); }catch(e){ try{ console.warn('[مهام 40]', e); }catch(x){} }
}
requestAnimationFrame(frame);

/* ============================================================
   8) التركيب التلقائي في دورة اللعبة (بدون تعديل HTML)
   ============================================================ */
function onWorldEnter(){
  cancelMission();
  MS.lastType = null;
  MS.done = 0;
  MS.failed = 0;
  MS.pendingStart = 3.5;
  lastFrame = performance.now();
  banner('مهام لا نهائية', 'مهمة عشوائية جديدة بعد لحظات…', 2000);
}

function hookHUD(){
  /* نص المهمة والشريط */
  try{
    if(typeof updateMissionUI === 'function' && !updateMissionUI.__msnHooked){
      const orig = updateMissionUI;
      const wrapped = function(){
        if(MS.active){ renderMissionHUD(); return; }
        return orig.apply(this, arguments);
      };
      wrapped.__msnHooked = true;
      updateMissionUI = wrapped;
    }
  }catch(e){}

  /* السهم والمسافة (بعد التحديث الأصلي كي نتجاوزه أثناء المهمة) */
  try{
    if(typeof updateHUD === 'function' && !updateHUD.__msnHooked){
      const orig = updateHUD;
      const wrapped = function(){
        const r = orig.apply(this, arguments);
        if(MS.active) updateArrowHUD();
        return r;
      };
      wrapped.__msnHooked = true;
      updateHUD = wrapped;
    }
  }catch(e){}

  /* علامة المهمة على الخريطة المصغرة */
  try{
    if(typeof drawMinimap === 'function' && !drawMinimap.__msnHooked){
      const orig = drawMinimap;
      const wrapped = function(){
        const r = orig.apply(this, arguments);
        try{ drawMissionOnMinimap(); }catch(e){}
        return r;
      };
      wrapped.__msnHooked = true;
      drawMinimap = wrapped;
    }
  }catch(e){}
}

function hookWorld(){
  /* بدء سلسلة المهام بعد كل دخول لعالم (أو إعادة بدء) */
  try{
    if(typeof playWorld === 'function' && !playWorld.__msnHooked){
      const orig = playWorld;
      const wrapped = async function(){
        const r = await orig.apply(this, arguments);
        onWorldEnter();
        return r;
      };
      wrapped.__msnHooked = true;
      playWorld = wrapped;
    }
  }catch(e){}

  /* إلغاء المهمة عند الخروج للقائمة الرئيسية */
  try{
    if(typeof exitToMenu === 'function' && !exitToMenu.__msnHooked){
      const orig = exitToMenu;
      const wrapped = function(){
        const r = orig.apply(this, arguments);
        try{ cancelMission(); }catch(e){}
        MS.pendingStart = 0;
        return r;
      };
      wrapped.__msnHooked = true;
      exitToMenu = wrapped;
    }
  }catch(e){}
}

function install(){
  if(MS.installed) return;
  MS.installed = true;
  hookHUD();
  hookWorld();
}
install();

/* ============================================================
   9) واجهة اختيارية للسكريبتات الأخرى / وحدة التحكم
   ============================================================ */
try{
  window.Missions = {
    get active(){
      const m = MS.active;
      if(!m) return null;
      return {
        type: m.type, title: m.title,
        timeLeft: Math.max(0, m.timeLeft),
        reward: m.reward,
        progress: m.progress,
        target: m.arrowTarget ? {x: m.arrowTarget.x, z: m.arrowTarget.z} : null
      };
    },
    stats: () => ({done: MS.done, failed: MS.failed}),
    types: Object.keys(MAKERS),
    names: TYPE_NAMES,
    start(type){
      if(!type || !MAKERS[type]) return false;
      cancelMission();
      MS.lastType = null;
      try{
        const m = MAKERS[type]();
        if(!m) return false;
        MS.active = m;
        renderMissionHUD();
        updateArrowHUD();
        banner(m.title, m.desc, 2200);
        return true;
      }catch(e){ return false; }
    },
    stop(){ cancelMission(); },
    skip(){ if(MS.active) endMission(true); }
  };
}catch(e){}

})();
