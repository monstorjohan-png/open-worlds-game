/* ============================================================
   وكيل 10 من 10 — قوى خارقة (35-powers-abilities.js)
   ------------------------------------------------------------
   نظام 8 قوى خارقة جاهز للدمج في العوالم المفتوحة:
     🔥 1 كرة النار        — مقذوف ينفجر ويصدّ السيارات ويضرّ الروبوتات
     ⚡ 2 الصاعقة         — تضرب أقرب هدف (عدو/سيارة) أو تشحن النيترو
     💨 3 اندفاع سريع     — خاطفة على الأقدام أو دفعة نيترو للسيارة
     🛡️ 4 درع واقٍ        — فقاعة حماية تمتص الاصطدام وتصدّ السيارات
     ⏳ 5 إبطاء الزمن     — العالم يتباطأ واللاعب يبقى سريعًا (Bullet-Time)
     🧲 6 جذب مغناطيسي    — يجذب الجواهر من مسافة بعيدة نحوك
     🔆 7 شعاع الطاقة    — شعاع أمامك يضرب كل ما على خطه
     💥 8 قفزة تفجيرية    — قفزة هائلة + موجة صدمة حولك

   لكل قوة: مفتاح إدخال، تبريد (cooldown)، مؤثرات جسيمات وأضواء،
   صوت WebAudio مولّد برمجيًا (بدون أي ملفات صوتية)، وتأثير على
   اللاعب/السيارات/الجواهر/الأعداء، وشريط HUD سفلي يعرض التبريد.

   ------------------------------------------------------------
   أماكن اللصق في index.html (كلها داخل <script type="module">):

   1) هذا الملف كله: بعد تعريف updateHUD وقبل قسم «Game flow»
      (أي مكان قبل «Main loop» داخل نفس نطاق الوحدة).

   2) داخل animate() وبعد updateEffects(dt); أضف سطرًا واحدًا:
        updatePowers(dt);

   3) اختياري (مستحسن): داخل resetRunState() أضف:
        resetPowers();

   4) لا حاجة لتعديل keydown: النظام يقرأ state.keys المعبأة
      مسبقًا من المستمع الحالي (e.code) بحافة ضغط فقط.

   ------------------------------------------------------------
   التوافق مع قدرات الشخصيات الحالية (CHARACTERS):
   • speed   (العدّاء/البرق/النار): لا تُلمس speedMul — الاندفاع يضيف
     مسافة ثابتة قصيرة فلا يتضاعف معها.
   • doublejump (نينجا/البهلوان): القفزة التفجيرية تضبط jumps=1 فقط
     إن كنت على الأرض، فتبقى لك قفزة هوائية واحدة.
   • glide   (الطائر): الاندفاع لا يمسّ vy ولا grounded، فالانزلاق يكمل.
   • magnet  (السوبر مغناطيس/الحكيم): جذب الحرفي (9م في updateGems)
     يتراكم مع جذبنا (24م) بلا تعارض.
   • nightvision (سيّد الليل): أضواء القوى مؤقتة وشدة متلاشية.
   • none    (المغامر): القوى متاحة لكل الشخصيات دون استثناء.

   ------------------------------------------------------------
   ملاحظات أداء:
   • كل الجسيمات دفعات Points محدودة (28 دفعة × 48 نقطة كحد أقصى)
     وتُحرَّر geometries/materials فورًا عند النفاد.
   • ملمس الجزيئات والهندسات المشتركة تُنشأ مرة واحدة لكل عالم.
   • الأضواء: نقطتان فقط تُضافان للعالم مرة واحدة بشدة صفرية ثم
     تُعاد دورتهما، فلا إعادة ترجمة شيدر وسط اللعب.
   • شريط HUD: 8 عناصر DOM فقط، ولا يُكتب على النمط إلا عند تغير
     القيمة (>0.7%) لتقليل تصفّح التخطيط.
   • إبطاء الزمن لا ينشئ شيئًا: يضرب dt المارّ لدوال العالم بالمعامل.
   • الأصوات أشواق WebAudio قصيرة تُنشأ عند التفعيل فقط، وتُحترم
     حالة الكتم state.muted.
   ============================================================ */

/* ---------------- ثوابت النظام ---------------- */
const PW_MAX_BATCHES = 28;   // أقصى دفعات جسيمات حية
const PW_SLOW_FACTOR = 0.35; // معامل بطء العالم أثناء إبطاء الزمن
const PW_LIGHT_UNIT = 26;    // وحدة شدة الضوء (فيزيائية) لكل درجة قوة
const PW_BEAM_LEN = 42;      // طول شعاع الطاقة بالأمتار

/* ---------------- تعريف القوى الثماني ---------------- */
const POWERS_DEF = [
  { id:'fireball',  name:'كرة النار',    icon:'🔥', key:'Digit1', keyLabel:'1', cd:2.6,  color:0xff7a2a },
  { id:'lightning', name:'الصاعقة',      icon:'⚡', key:'Digit2', keyLabel:'2', cd:4.5,  color:0x9be7ff },
  { id:'dash',      name:'اندفاع سريع',  icon:'💨', key:'Digit3', keyLabel:'3', cd:3.0,  color:0x22d3ee },
  { id:'shield',    name:'درع واقٍ',     icon:'🛡️', key:'Digit4', keyLabel:'4', cd:10.0, color:0x60a5fa, dur:6 },
  { id:'slowmo',    name:'إبطاء الزمن',  icon:'⏳', key:'Digit5', keyLabel:'5', cd:14.0, color:0xa78bfa, dur:5 },
  { id:'magnet',    name:'جذب مغناطيسي', icon:'🧲', key:'Digit6', keyLabel:'6', cd:8.0,  color:0xf472b6, dur:4 },
  { id:'beam',      name:'شعاع الطاقة',  icon:'🔆', key:'Digit7', keyLabel:'7', cd:6.0,  color:0x34d399 },
  { id:'blastjump', name:'قفزة تفجيرية', icon:'💥', key:'Digit8', keyLabel:'8', cd:5.0,  color:0xfbbf24 },
];

/* ---------------- حالة النظام ---------------- */
const POWERS = {
  list: POWERS_DEF.map(d => ({ ...d, cdLeft: 0, cast: null, _prev: false, _el: null, _cdShown: -1, _activeShown: null })),
  map: {},
  active: { shield: 0, slowmo: 0, magnet: 0 },
  projectiles: [], beams: [], rings: [],
  dash: null, shieldMesh: null, magnetMesh: null, slowOverlay: null, barEl: null,
  sceneRef: null, hudBuilt: false, slowHooks: false,
  geoScene: null, geoCache: {}, lightScene: null,
  _lastCarSpeed: null,
};
for (const p of POWERS.list) POWERS.map[p.id] = p;

const PW_FX = [];     // دفعات الجسيمات الحية
const PW_LIGHTS = []; // أضواء النقطتين المعاد استخدامهما

/* ============================================================
   أدوات مشتركة (ملمس/هندسات) — تُنشأ مرة لكل عالم
   ============================================================ */
let _pwDotTex = null;
function pwDotTex(){
  if (_pwDotTex) return _pwDotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.6)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _pwDotTex = new THREE.CanvasTexture(c);
  return _pwDotTex;
}

/* هندسة مشتركة مفتاحية بالعالم الحالي: عند تبديل العالم (disposeScene)
   تُمسح الذاكرة وتُبنى هندسات جديدة بدل إعادة استعمال هندسة محرّرة. */
function pwSharedGeo(key, make){
  if (POWERS.geoScene !== state.scene){ POWERS.geoScene = state.scene; POWERS.geoCache = {}; }
  if (!POWERS.geoCache[key]) POWERS.geoCache[key] = make();
  return POWERS.geoCache[key];
}

/* ============================================================
   مؤثرات بصرية: جسيمات + حلقات صدمة + أشعة + خطوط صاعقة + أضواء
   ============================================================ */

/* دفعة جسيمات واحدة (Points) بسرعة وتلاشٍ وسحب وجاذبية اختيارية */
function pfxBurst(pos, color, count = 18, opts = {}){
  if (!state.scene || PW_FX.length >= PW_MAX_BATCHES) return null; // تجاهل بدل التهنيج
  const n = Math.max(1, Math.min(count | 0, 48));
  const arr = new Float32Array(n * 3);
  const vels = [];
  const spread = opts.spread ?? 4;
  const upMax = opts.up ?? Math.max(1.5, spread * 0.9);
  for (let i = 0; i < n; i++){
    arr[i * 3]     = pos.x + rand(-0.18, 0.18);
    arr[i * 3 + 1] = pos.y + rand(-0.1, 0.25);
    arr[i * 3 + 2] = pos.z + rand(-0.18, 0.18);
    vels.push({ x: rand(-spread, spread), y: rand(0.4, upMax), z: rand(-spread, spread) });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({
    color, size: opts.size ?? 0.34, map: pwDotTex(), transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  state.scene.add(pts);
  const life = opts.life ?? 0.8;
  PW_FX.push({ pts, vels, life, max: life, grav: opts.grav ?? 7, drag: opts.drag ?? 0.6 });
  return pts;
}

/* حلقة صدمة تتوسّع على الأرض */
function pfxRing(pos, color, radius = 5, opts = {}){
  if (!state.scene) return null;
  const geo = pwSharedGeo('ring', () => { const g = new THREE.RingGeometry(0.82, 1, 44); g.rotateX(-Math.PI / 2); return g; });
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  const gy = groundY(pos.x, pos.z);
  mesh.position.set(pos.x, gy + 0.08, pos.z);
  mesh.scale.setScalar(0.6);
  state.scene.add(mesh);
  const life = opts.life ?? 0.45;
  POWERS.rings.push({ mesh, mat, life, max: life, r0: 0.6, r1: radius });
  return mesh;
}

/* شعاع أسطواني بين نقطتين يتلاشى بسرعة */
function pfxBeam(from, to, color){
  if (!state.scene) return null;
  const dir = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
  const len = dir.length() || 1;
  const geo = pwSharedGeo('beam', () => new THREE.CylinderGeometry(0.14, 0.14, 1, 10, 1, true));
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.scale.set(1, len, 1);
  state.scene.add(mesh);
  POWERS.beams.push({ obj: mesh, mat, life: 0.32, max: 0.32, kind: 'beam' });
  return mesh;
}

/* خط صاعقة متعرّج بين نقطتين (هندسة فريدة تُحرَّر عند التلاشي) */
function pfxLightning(from, to, color = 0x9be7ff){
  if (!state.scene) return null;
  const pts = [];
  const segs = 9;
  for (let i = 0; i <= segs; i++){
    const t = i / segs;
    const jx = (i === 0 || i === segs) ? 0 : rand(-1.6, 1.6);
    const jz = (i === 0 || i === segs) ? 0 : rand(-1.6, 1.6);
    pts.push(new THREE.Vector3(
      from.x + (to.x - from.x) * t + jx,
      from.y + (to.y - from.y) * t,
      from.z + (to.z - from.z) * t + jz
    ));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  const line = new THREE.Line(geo, mat);
  state.scene.add(line);
  POWERS.beams.push({ obj: line, mat, geo, life: 0.3, max: 0.3, kind: 'line' });
  return line;
}

/* تجهيز ضوءي النقطة في العالم الحالي (مرة واحدة لكل عالم) */
function ensurePowerLights(){
  if (!state.scene) return;
  if (POWERS.lightScene === state.scene && PW_LIGHTS.length) return;
  POWERS.lightScene = state.scene;
  PW_LIGHTS.length = 0;
  for (let i = 0; i < 2; i++){
    const L = new THREE.PointLight(0xffffff, 0, 24, 1.9);
    L.position.set(0, -999, 0);
    state.scene.add(L);
    PW_LIGHTS.push({ light: L, life: 0, max: 1, base: 0 });
  }
}

/* وميض ضوء مؤقت من المسبح (بدون إنشاء أضواء جديدة كل مرة) */
function pfxFlashLight(pos, color, power = 1, life = 0.35){
  ensurePowerLights();
  let slot = null;
  for (const s of PW_LIGHTS) if (!slot || s.life < slot.life) slot = s;
  if (!slot) return;
  const py = (typeof pos.y === 'number') ? pos.y : groundY(pos.x, pos.z);
  slot.light.position.set(pos.x, py + 1.1, pos.z);
  slot.light.color.setHex(color);
  slot.base = power * PW_LIGHT_UNIT;
  slot.light.intensity = slot.base;
  slot.life = slot.max = life;
}

/* ============================================================
   الأصوات — WebAudio فقط (نغمات + ضجيج مولّد)، بلا أي ملفات
   ============================================================ */
function powerAudio(kind){
  try{
    if (state.muted) return;
    const A = (typeof AudioSys !== 'undefined' && AudioSys) || (typeof window !== 'undefined' && window.AudioSys);
    if (!A) return;
    if (A.ensure) A.ensure();
    const tone = (f, d, t, g, delay, slide) => { try{ if (A.tone) A.tone(f, d, t, g, delay, slide); }catch(e){} };
    switch (kind){
      case 'fireball':
        tone(180, 0.3, 'sawtooth', 0.09, 0, 70);
        tone(640, 0.16, 'sine', 0.05, 0.03, 220);
        pwNoise(0.22, 2400, 300, 0.08, 'bandpass');
        break;
      case 'explode':
        pwNoise(0.38, 1200, 90, 0.24);
        tone(120, 0.35, 'sine', 0.2, 0, 38);
        tone(300, 0.18, 'triangle', 0.1, 0.01, 60);
        break;
      case 'lightning':
        pwNoise(0.26, 6500, 900, 0.16, 'highpass');
        tone(1500, 0.14, 'square', 0.06, 0, 140);
        tone(700, 0.22, 'sawtooth', 0.05, 0.04, 90);
        break;
      case 'dash':
        pwNoise(0.18, 500, 2600, 0.1, 'bandpass');
        tone(420, 0.14, 'sine', 0.07, 0, 900);
        break;
      case 'shield':
        tone(392, 0.22, 'triangle', 0.1);
        tone(587, 0.26, 'sine', 0.08, 0.07);
        tone(784, 0.3, 'sine', 0.05, 0.14);
        break;
      case 'shieldHit':
        tone(180, 0.12, 'square', 0.08, 0, 90);
        pwNoise(0.12, 2200, 500, 0.1, 'bandpass');
        break;
      case 'slowmo':
        tone(320, 0.6, 'sine', 0.08, 0, 72);
        tone(160, 0.5, 'triangle', 0.06, 0.1, 60);
        break;
      case 'magnet':
        tone(160, 0.4, 'triangle', 0.08, 0, 340);
        tone(240, 0.3, 'sine', 0.05, 0.12, 420);
        break;
      case 'beam':
        tone(220, 0.3, 'sawtooth', 0.08, 0, 920);
        pwNoise(0.28, 1200, 5200, 0.08, 'bandpass');
        break;
      case 'blastjump':
        pwNoise(0.34, 900, 100, 0.2);
        tone(140, 0.28, 'sine', 0.16, 0, 55);
        tone(520, 0.2, 'triangle', 0.06, 0.02, 1200);
        break;
      case 'enemyDown':
        tone(660, 0.14, 'triangle', 0.09);
        tone(440, 0.18, 'triangle', 0.08, 0.08);
        tone(880, 0.2, 'sine', 0.06, 0.15);
        break;
      case 'denied':
        tone(170, 0.09, 'square', 0.05);
        tone(130, 0.11, 'square', 0.05, 0.09);
        break;
    }
  }catch(e){}
}

/* نفخة ضجيج قصيرة بمرشّح متحرك (لكل المؤثرات الانفجارية) */
function pwNoise(dur = 0.2, f0 = 800, f1 = 200, gain = 0.12, type = 'lowpass'){
  try{
    if (state.muted) return;
    const A = (typeof AudioSys !== 'undefined' && AudioSys) || (typeof window !== 'undefined' && window.AudioSys);
    if (!A) return;
    if (A.ensure) A.ensure();
    const ctx = A.ctx;
    if (!ctx) return;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const flt = ctx.createBiquadFilter(); flt.type = type;
    const t = ctx.currentTime;
    flt.frequency.setValueAtTime(Math.max(30, f0), t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(A.master || ctx.destination);
    src.start(t); src.stop(t + dur + 0.05);
  }catch(e){}
}

/* ============================================================
   أدوات اللعب: تركيز الكاميرا، الأهداف، الأعداء، الجواهر
   ============================================================ */
function powerFocus(){
  if (state.currentCar){
    const car = state.currentCar;
    const d = carForward(car);
    return { pos: car.group.position, yaw: car.heading, dir: { x: d.x, z: d.z }, inCar: true, car };
  }
  const P = state.player;
  const yaw = P.yaw || 0;
  return { pos: P.pos, yaw, dir: { x: Math.sin(yaw), z: Math.cos(yaw) }, inCar: false, player: P };
}

/* جذب الجواهر نحو مركز: fraction نسبة الحركة لكل نداء (تُمرَّر dt للاستمرار) */
function pullGems(center, radius, fraction){
  for (const g of state.gems || []){
    if (g.collected) continue;
    const dx = center.x - g.x, dz = center.z - g.z;
    const d = Math.hypot(dx, dz);
    if (d < radius && d > 0.4){
      const k = Math.min(1, (1 - d / radius) * fraction);
      g.x += dx * k; g.z += dz * k;
    }
  }
}

/* المسافة من نقطة إلى شعاع ثنائي الأبعاد بطول محدد */
function distToRay2D(px, pz, ox, oz, dx, dz, len){
  const vx = px - ox, vz = pz - oz;
  const t = Math.min(len, Math.max(0, vx * dx + vz * dz));
  const cx = ox + dx * t, cz = oz + dz * t;
  return Math.hypot(px - cx, pz - cz);
}

/* إصابة عدو واحدة + وميض + موت */
function hitEnemy(en, dmg){
  if (!en || en.dead) return;
  en.hp -= dmg;
  en.hitT = 0.35;
  pfxBurst({ x: en.pos.x, y: en.pos.y + 1.2, z: en.pos.z }, 0x22d3ee, 8, { spread: 2.5, up: 3.5, life: 0.4, size: 0.3 });
  if (en.hp <= 0) killEnemy(en);
}
function killEnemy(en){
  en.dead = true; en.deadAt = state.elapsed || 0;
  try{ en.rig.group.visible = false; }catch(e){}
  pfxBurst({ x: en.pos.x, y: en.pos.y + 1, z: en.pos.z }, 0xf472b6, 26, { spread: 6, up: 7, life: 0.8, size: 0.4 });
  pfxRing({ x: en.pos.x, y: en.pos.y, z: en.pos.z }, 0xf472b6, 4, { life: 0.5 });
  pfxFlashLight({ x: en.pos.x, y: en.pos.y + 1, z: en.pos.z }, 0xf472b6, 1.2, 0.4);
  state.coins = (state.coins || 0) + 10;
  state.score = (state.score || 0) + 150;
  if (typeof updateScoreUI === 'function') updateScoreUI();
  if (typeof showToast === 'function') showToast('هزمت الروبوت! +150 نقطة و+10 عملات');
  powerAudio('enemyDown');
}
function damageEnemies(pos, radius, dmg){
  let hits = 0;
  for (const en of state.enemies || []){
    if (en.dead) continue;
    if (Math.hypot(en.pos.x - pos.x, en.pos.z - pos.z) <= radius){ hitEnemy(en, dmg); hits++; }
  }
  return hits;
}

/* موجة صدمة: حلقة + جسيمات + ضوء + دفعة للسيارات + ضرر أعداء + جذب جواهر */
function blastWave(pos, radius = 8, carPush = 6, dmg = 18){
  pfxRing(pos, 0xfbbf24, radius, { life: 0.5 });
  pfxBurst(pos, 0xffd27a, 26, { spread: radius * 0.7, up: 7, life: 0.6, size: 0.45, grav: 5 });
  pfxBurst(pos, 0xff7a2a, 16, { spread: radius * 0.45, up: 4.5, life: 0.85, size: 0.55, grav: 3 });
  pfxFlashLight(pos, 0xffb347, 1.8, 0.35);
  pwNoise(0.32, 900, 110, 0.2);
  for (const car of state.cars){
    const cp = car.group.position;
    const dx = cp.x - pos.x, dz = cp.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d < radius && d > 0.01){
      const k = 1 - d / radius;
      cp.x += dx / d * k * 3.2;
      cp.z += dz / d * k * 3.2;
      car.speed = Math.min((car.maxSpeed || 27) + 6, car.speed + k * carPush);
      if (car.isTraffic) car.waypoints = [];
    }
  }
  damageEnemies(pos, radius * 0.85, dmg);
  pullGems(pos, radius * 0.8, 0.5);
}

/* انفجار كرة النار: مؤثرات + سيارات + أعداء + جذب جواهر نحو اللاعب */
function explodeFireball(pos){
  pfxBurst(pos, 0xff7a2a, 34, { spread: 9, up: 6.5, life: 0.7, size: 0.55, grav: 4, drag: 1.4 });
  pfxBurst(pos, 0xffd27a, 18, { spread: 6, up: 5, life: 0.5, size: 0.4, grav: 5, drag: 1.2 });
  pfxRing(pos, 0xff8a3c, 7, { life: 0.45 });
  pfxFlashLight(pos, 0xff8a3c, 2, 0.4);
  powerAudio('explode');
  for (const car of state.cars){
    const cp = car.group.position;
    const dx = cp.x - pos.x, dz = cp.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 8 && d > 0.01){
      const k = 1 - d / 8;
      cp.x += dx / d * k * 2.2;
      cp.z += dz / d * k * 2.2;
      car.speed = Math.min((car.maxSpeed || 27) + 4, car.speed + k * 10);
      if (car.isTraffic) car.waypoints = [];
    }
  }
  damageEnemies(pos, 6, 26);
  const f = powerFocus();
  pullGems(f.pos, 8, 0.4); // شظايا الانفجار تجذب الغنائم نحوك
}

/* ============================================================
   تنفيذ القوى الثماني (cast)
   ============================================================ */
function castFireball(){
  const f = powerFocus();
  const y = f.pos.y + (f.inCar ? 1.05 : 1.45);
  const origin = new THREE.Vector3(f.pos.x + f.dir.x * 1.8, y, f.pos.z + f.dir.z * 1.8);
  const geo = pwSharedGeo('ball', () => new THREE.SphereGeometry(0.42, 14, 10));
  const mat = new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(origin);
  state.scene.add(mesh);
  POWERS.projectiles.push({
    kind: 'fireball', mesh, mat, pos: origin.clone(),
    vel: { x: f.dir.x * 36, y: 0, z: f.dir.z * 36 }, life: 1.5, trailAcc: 0
  });
  pfxBurst(origin, 0xffd27a, 10, { spread: 2, up: 3, life: 0.4, size: 0.4 });
  pfxFlashLight(origin, 0xff8a3c, 1.2, 0.3);
  powerAudio('fireball');
}

function castLightning(){
  const f = powerFocus();
  // اختيار الهدف: أقرب عدو حيّ ثم أقرب سيارة ثم نقطة أمام اللاعب
  let target = null, best = 34;
  for (const en of state.enemies || []){
    if (en.dead) continue;
    const d = Math.hypot(en.pos.x - f.pos.x, en.pos.z - f.pos.z);
    if (d < best){ best = d; target = { kind: 'enemy', ref: en, x: en.pos.x, z: en.pos.z }; }
  }
  if (!target){
    for (const car of state.cars){
      if (car === state.currentCar) continue;
      const cp = car.group.position;
      const d = Math.hypot(cp.x - f.pos.x, cp.z - f.pos.z);
      if (d < best){ best = d; target = { kind: 'car', ref: car, x: cp.x, z: cp.z }; }
    }
  }
  const tx = target ? target.x : f.pos.x + f.dir.x * 14;
  const tz = target ? target.z : f.pos.z + f.dir.z * 14;
  const gy = groundY(tx, tz);
  const hit = { x: tx, y: gy + 0.6, z: tz };
  const sky = { x: tx + rand(-3, 3), y: gy + rand(24, 30), z: tz + rand(-3, 3) };
  pfxLightning(sky, hit, 0x9be7ff);
  pfxLightning({ x: sky.x + rand(-6, 6), y: sky.y - 6, z: sky.z + rand(-6, 6) }, { x: hit.x + rand(-2, 2), y: hit.y, z: hit.z + rand(-2, 2) }, 0x38bdf8);
  pfxBurst(hit, 0x9be7ff, 20, { spread: 4, up: 6, life: 0.5, size: 0.36, grav: 3 });
  pfxRing(hit, 0x38bdf8, 5, { life: 0.4 });
  pfxFlashLight(hit, 0x9be7ff, 2, 0.3);
  if (target && target.kind === 'enemy'){
    damageEnemies(hit, 3.2, 45);
  } else if (target && target.kind === 'car'){
    const car = target.ref;
    car.speed *= 0.15;
    if (car.isTraffic) car.waypoints = [];
    pfxBurst(car.group.position, 0x38bdf8, 12, { spread: 2.5, up: 3, life: 0.5, size: 0.3 });
  } else {
    pullGems(hit, 9, 0.55); // لا هدف؟ الصاعقة تمغنط أقرب جواهر
  }
  if (f.inCar) state.nitro = 100; // شحن النيترو أثناء القيادة
  powerAudio('lightning');
}

function castDash(){
  const f = powerFocus();
  if (f.inCar){
    const car = f.car;
    car.speed = Math.min((car.maxSpeed || 27) + 16, car.speed + 13);
    for (let i = 0; i < 3; i++){
      pfxBurst({ x: car.group.position.x - f.dir.x * (2 + i), y: car.group.position.y + 0.5, z: car.group.position.z - f.dir.z * (2 + i) }, 0x22d3ee, 6, { spread: 1.2, up: 2, life: 0.5, size: 0.3, grav: 1 });
    }
    pfxFlashLight(car.group.position, 0x22d3ee, 1, 0.25);
  } else {
    // اندفاع أرضي قصير: لا يمسّ vy/grounded احترامًا للقفز المزدوج والانزلاق
    POWERS.dash = { t: 0.2, x: f.dir.x, z: f.dir.z };
    pfxRing(f.pos, 0x22d3ee, 3.2, { life: 0.3 });
  }
  powerAudio('dash');
}

function castShield(){
  POWERS.active.shield = Math.max(POWERS.active.shield, 6);
  if (!POWERS.shieldMesh) POWERS.shieldMesh = makeShieldBubble();
  const f = powerFocus();
  pfxBurst({ x: f.pos.x, y: f.pos.y + 1.1, z: f.pos.z }, 0x60a5fa, 20, { spread: 3, up: 2, life: 0.6, size: 0.3, grav: -1, drag: 1.4 });
  powerAudio('shield');
}

function castSlowmo(){
  POWERS.active.slowmo = 5;
  installSlowHooks();
  const f = powerFocus();
  pfxRing(f.pos, 0xa78bfa, 7, { life: 0.7 });
  pfxBurst({ x: f.pos.x, y: f.pos.y + 1.2, z: f.pos.z }, 0xa78bfa, 16, { spread: 2, up: 2, life: 1.2, size: 0.28, grav: -0.3, drag: 0.4 });
  powerAudio('slowmo');
}

function castMagnet(){
  POWERS.active.magnet = 4;
  if (!POWERS.magnetMesh) POWERS.magnetMesh = makeMagnetTorus();
  const f = powerFocus();
  pfxBurst({ x: f.pos.x, y: f.pos.y + 1, z: f.pos.z }, 0xf472b6, 18, { spread: 2.5, up: 2.5, life: 0.7, size: 0.32, grav: -0.5, drag: 1.2 });
  powerAudio('magnet');
}

function castBeam(){
  const f = powerFocus();
  const oy = f.pos.y + (f.inCar ? 1.0 : 1.35);
  const origin = { x: f.pos.x + f.dir.x * 1.2, y: oy, z: f.pos.z + f.dir.z * 1.2 };
  const end = { x: origin.x + f.dir.x * PW_BEAM_LEN, y: oy, z: origin.z + f.dir.z * PW_BEAM_LEN };
  pfxBeam(origin, end, 0x34d399);
  for (let i = 1; i <= 4; i++){
    const t = i / 5;
    pfxBurst({ x: origin.x + f.dir.x * PW_BEAM_LEN * t, y: oy + rand(-0.2, 0.3), z: origin.z + f.dir.z * PW_BEAM_LEN * t }, 0x6ee7b7, 4, { spread: 1.4, up: 1.6, life: 0.45, size: 0.3, grav: 0.5 });
  }
  pfxFlashLight(origin, 0x34d399, 1.6, 0.3);
  // الأعداء على خط الشعاع
  for (const en of state.enemies || []){
    if (en.dead) continue;
    if (distToRay2D(en.pos.x, en.pos.z, origin.x, origin.z, f.dir.x, f.dir.z, PW_BEAM_LEN) < 2.3) hitEnemy(en, 45);
  }
  // السيارات على الخط: دفعة للأمام
  for (const car of state.cars){
    if (car === state.currentCar) continue;
    const cp = car.group.position;
    if (distToRay2D(cp.x, cp.z, origin.x, origin.z, f.dir.x, f.dir.z, PW_BEAM_LEN) < 2.4){
      car.speed = Math.min((car.maxSpeed || 27) + 8, car.speed + 8);
      if (car.isTraffic) car.waypoints = [];
    }
  }
  // الجواهر على الخط تُسحب نحوك
  for (const g of state.gems || []){
    if (g.collected) continue;
    if (distToRay2D(g.x, g.z, origin.x, origin.z, f.dir.x, f.dir.z, PW_BEAM_LEN) < 2.8){
      g.x += (f.pos.x - g.x) * 0.55; g.z += (f.pos.z - g.z) * 0.55;
    }
  }
  powerAudio('beam');
}

function castBlastJump(){
  const f = powerFocus();
  if (f.inCar){
    f.car.speed = Math.min((f.car.maxSpeed || 27) + 16, f.car.speed + 9);
    blastWave(f.car.group.position, 9, 7, 16);
  } else {
    const P = state.player;
    const th = (typeof THEMES !== 'undefined' && THEMES[state.themeKey]) || {};
    P.vy = Math.max(P.vy || 0, 16.5) * (th.lowGravity ? 1.25 : 1);
    P.grounded = false;
    P.jumps = Math.max(P.jumps || 0, 1); // يبقى للقفزة المزدوجة قفزة احتياطية واحدة
    blastWave(P.pos, 8, 6, 22);
  }
  powerAudio('blastjump');
}

/* ربط الدوال بالتعريفات (بعد تعريفها كلها) */
const POWER_CASTS = {
  fireball: castFireball, lightning: castLightning, dash: castDash, shield: castShield,
  slowmo: castSlowmo, magnet: castMagnet, beam: castBeam, blastjump: castBlastJump
};
for (const p of POWERS.list) p.cast = POWER_CASTS[p.id];

/* ============================================================
   تحديث القوى المستمرة والمقذوفات
   ============================================================ */

/* الاندفاع الأرضي القصير */
function updateDash(dt){
  const d = POWERS.dash;
  if (!d) return;
  d.t -= dt;
  const P = state.player;
  if (!P || state.currentCar){ POWERS.dash = null; return; }
  const step = 34 * dt;
  P.pos.x += d.x * step;
  P.pos.z += d.z * step;
  if (typeof collideCircle === 'function') collideCircle(P.pos, 0.5);
  if (typeof clampToWorld === 'function') clampToWorld(P.pos);
  if (P.grounded) P.pos.y = groundY(P.pos.x, P.pos.z);
  P.yaw = Math.atan2(d.x, d.z);
  P.group.rotation.y = P.yaw;
  pfxBurst({ x: P.pos.x, y: P.pos.y + 0.9, z: P.pos.z }, 0x22d3ee, 3, { spread: 1.2, up: 1.5, life: 0.35, size: 0.3, grav: 1 });
  if (d.t <= 0){
    POWERS.dash = null;
    pfxRing(P.pos, 0x22d3ee, 3.4, { life: 0.3 });
  }
}

/* فقاعة الدرع: شبكة كروية + واجهة إطارية */
function makeShieldBubble(){
  const geo = pwSharedGeo('shield', () => new THREE.SphereGeometry(1.55, 22, 14));
  const mat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false });
  const group = new THREE.Group();
  const core = new THREE.Mesh(geo, mat);
  const wire = new THREE.Mesh(geo, wireMat);
  wire.scale.setScalar(1.03);
  group.add(core); group.add(wire);
  state.scene.add(group);
  return { group, mat, wireMat };
}
function disposeShield(){
  const b = POWERS.shieldMesh;
  if (!b) return;
  POWERS.shieldMesh = null;
  try{
    if (b.group.parent) b.group.parent.remove(b.group);
    b.mat.dispose(); b.wireMat.dispose();
  }catch(e){}
}

function updateShield(dt, inGame){
  const t = POWERS.active.shield;
  if (t <= 0){
    if (POWERS.shieldMesh) disposeShield();
    POWERS._lastCarSpeed = null;
    return;
  }
  const f = powerFocus();
  if (!POWERS.shieldMesh) POWERS.shieldMesh = makeShieldBubble();
  const b = POWERS.shieldMesh;
  b.group.position.set(f.pos.x, f.pos.y + (f.inCar ? 1.15 : 1.1), f.pos.z);
  b.group.rotation.y += dt * 0.7;
  b.group.scale.setScalar(1 + Math.sin((state.elapsed || 0) * 6) * 0.035);
  b.mat.opacity = 0.12 + Math.sin((state.elapsed || 0) * 4.2) * 0.04;
  b.wireMat.opacity = 0.2 + Math.sin((state.elapsed || 0) * 5.3 + 1) * 0.08;
  if (!inGame) return;
  if (f.inCar){
    // امتصاص اصطدام: استعادة السرعة عند هبوطها الحاد (الاصطدام يقسمها إلى 0.35)
    const car = f.car;
    if (POWERS._lastCarSpeed != null && POWERS._lastCarSpeed > 6 && car.speed < POWERS._lastCarSpeed * 0.45){
      car.speed = POWERS._lastCarSpeed * 0.92;
      pfxBurst(car.group.position, 0x60a5fa, 12, { spread: 3, up: 4, life: 0.5, size: 0.35 });
      powerAudio('shieldHit');
    }
    POWERS._lastCarSpeed = car.speed;
  } else {
    // صدّ السيارات القريبة على الأقدام
    POWERS._lastCarSpeed = null;
    for (const car of state.cars){
      if (car === state.currentCar) continue;
      const cp = car.group.position;
      const dx = cp.x - f.pos.x, dz = cp.z - f.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 4.2 && d > 0.01){
        const push = (4.2 - d) * 2.4 * dt;
        cp.x += dx / d * push;
        cp.z += dz / d * push;
        car.speed *= Math.max(0, 1 - 1.6 * dt);
      }
    }
  }
}

/* حلقة المغناطيس الدوّارة حول اللاعب */
function makeMagnetTorus(){
  const geo = pwSharedGeo('magnet', () => new THREE.TorusGeometry(1.55, 0.055, 8, 40));
  const mat = new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI / 2;
  state.scene.add(mesh);
  return { mesh, mat };
}
function updateMagnet(dt){
  const t = POWERS.active.magnet;
  if (t > 0){
    const f = powerFocus();
    if (!POWERS.magnetMesh) POWERS.magnetMesh = makeMagnetTorus();
    const mm = POWERS.magnetMesh;
    mm.mesh.position.set(f.pos.x, f.pos.y + 1.05, f.pos.z);
    mm.mesh.rotation.z += dt * 2.6;
    mm.mesh.rotation.x = Math.PI / 2 + Math.sin((state.elapsed || 0) * 1.8) * 0.18;
    mm.mat.opacity = 0.55 + Math.sin((state.elapsed || 0) * 5) * 0.2;
    // جذب الجواهر من مدى 24م — يتراكم مع قدرة شخصية المغناطيس الأصلية
    pullGems(f.pos, 24, dt * 2.4);
    if (Math.random() < dt * 14){
      const g = (state.gems || []).find(gm => !gm.collected);
      if (g) pfxBurst({ x: g.x, y: groundY(g.x, g.z) + 1.2, z: g.z }, 0xf472b6, 2, { spread: 0.6, up: 1.2, life: 0.5, size: 0.26, grav: 0.4 });
    }
  } else if (POWERS.magnetMesh){
    const mm = POWERS.magnetMesh;
    POWERS.magnetMesh = null;
    try{ if (mm.mesh.parent) mm.mesh.parent.remove(mm.mesh); mm.mat.dispose(); }catch(e){}
  }
}

/* إبطاء الزمن: طبقة تلوين + غبار بنفسجي يدور ببطء */
function updateSlowmo(dt){
  const t = POWERS.active.slowmo;
  if (POWERS.slowOverlay) POWERS.slowOverlay.classList.toggle('on', t > 0);
  if (t > 0 && Math.random() < dt * 12){
    const f = powerFocus();
    pfxBurst({ x: f.pos.x + rand(-2.4, 2.4), y: f.pos.y + rand(0.4, 2.4), z: f.pos.z + rand(-2.4, 2.4) }, 0xa78bfa, 1, { spread: 0.15, up: 0.5, life: 1.6, size: 0.22, grav: -0.25, drag: 0.15 });
  }
}

/* المقذوفات (كرة النار) — حركة، أثر، اصطدام، انفجار */
function updateProjectiles(dt){
  for (let i = POWERS.projectiles.length - 1; i >= 0; i--){
    const pr = POWERS.projectiles[i];
    pr.life -= dt;
    pr.pos.x += pr.vel.x * dt;
    pr.pos.y += pr.vel.y * dt;
    pr.pos.z += pr.vel.z * dt;
    pr.mesh.position.copy(pr.pos);
    pr.mesh.rotation.y += dt * 9;
    pr.mesh.scale.setScalar(1 + Math.sin((state.elapsed || 0) * 20) * 0.12);
    pr.trailAcc += dt;
    if (pr.trailAcc > 0.045){
      pr.trailAcc = 0;
      pfxBurst(pr.pos, 0xff8a3c, 4, { spread: 1.2, up: 1.2, life: 0.4, size: 0.4, grav: -0.5, drag: 1.5 });
    }
    let hit = false;
    for (const b of state.colliders){
      if (pr.pos.x > b.minX - 0.4 && pr.pos.x < b.maxX + 0.4 && pr.pos.z > b.minZ - 0.4 && pr.pos.z < b.maxZ + 0.4){ hit = true; break; }
    }
    if (!hit) for (const car of state.cars){
      const cp = car.group.position;
      if (Math.hypot(cp.x - pr.pos.x, cp.z - pr.pos.z) < 2.6){ hit = true; break; }
    }
    if (!hit) for (const en of state.enemies || []){
      if (!en.dead && Math.hypot(en.pos.x - pr.pos.x, en.pos.z - pr.pos.z) < 1.8){ hit = true; break; }
    }
    if (hit || pr.life <= 0){
      explodeFireball(pr.pos);
      if (pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
      pr.mat.dispose();
      POWERS.projectiles.splice(i, 1);
    }
  }
}

/* إحياء الروبوتات المهزومة + نبض وميض الإصابة (خفيف جدًا) */
function updateEnemiesLite(dt){
  for (const en of state.enemies || []){
    if (en.dead){
      if ((state.elapsed || 0) - (en.deadAt || 0) > 16){
        en.dead = false; en.hp = en.maxHp;
        try{ en.rig.group.visible = true; en.rig.group.scale.setScalar(1.25); }catch(e){}
        pfxBurst({ x: en.pos.x, y: en.pos.y + 1, z: en.pos.z }, 0x22d3ee, 14, { spread: 2.5, up: 5, life: 0.6, size: 0.32 });
      }
      continue;
    }
    if (en.hitT > 0){
      en.hitT -= dt;
      const s = 1.25 + Math.sin(en.hitT * 45) * 0.09;
      try{ en.rig.group.scale.setScalar(s); }catch(e){}
      if (en.hitT <= 0){ try{ en.rig.group.scale.setScalar(1.25); }catch(e){} }
    }
  }
}

/* تحديث كل مؤثرات هذا الملف (جسيمات/حلقات/أشعة/أضواء) */
function updatePowerFX(dt){
  // الجسيمات
  for (let i = PW_FX.length - 1; i >= 0; i--){
    const e = PW_FX[i];
    e.life -= dt;
    const p = e.pts.geometry.attributes.position;
    const dragF = e.drag ? Math.exp(-e.drag * dt) : 1;
    for (let k = 0; k < e.vels.length; k++){
      const v = e.vels[k];
      v.x *= dragF; v.z *= dragF;
      v.y = v.y * dragF - e.grav * dt;
      p.setXYZ(k, p.getX(k) + v.x * dt, p.getY(k) + v.y * dt, p.getZ(k) + v.z * dt);
    }
    p.needsUpdate = true;
    e.pts.material.opacity = Math.max(0, e.life / e.max);
    if (e.life <= 0){
      if (e.pts.parent) e.pts.parent.remove(e.pts);
      e.pts.geometry.dispose(); e.pts.material.dispose();
      PW_FX.splice(i, 1);
    }
  }
  // الحلقات
  for (let i = POWERS.rings.length - 1; i >= 0; i--){
    const r = POWERS.rings[i];
    r.life -= dt;
    const k = 1 - Math.max(0, r.life) / r.max;
    r.mesh.scale.setScalar(r.r0 + (r.r1 - r.r0) * k);
    r.mat.opacity = (1 - k) * 0.85;
    if (r.life <= 0){
      if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
      r.mat.dispose();
      POWERS.rings.splice(i, 1);
    }
  }
  // الأشعة والخطوط
  for (let i = POWERS.beams.length - 1; i >= 0; i--){
    const b = POWERS.beams[i];
    b.life -= dt;
    const k = Math.max(0, b.life / b.max);
    b.mat.opacity = k * (b.kind === 'line' ? 1 : 0.9);
    if (b.kind === 'beam'){ b.obj.scale.x = 1 + (1 - k) * 1.4; b.obj.scale.z = b.obj.scale.x; }
    if (b.life <= 0){
      if (b.obj.parent) b.obj.parent.remove(b.obj);
      b.mat.dispose();
      if (b.geo) b.geo.dispose();
      POWERS.beams.splice(i, 1);
    }
  }
  // الأضواء
  for (const s of PW_LIGHTS){
    if (s.life <= 0) continue;
    s.life = Math.max(0, s.life - dt);
    const k = s.life / s.max;
    s.light.intensity = s.base * k * k;
    if (s.life <= 0){ s.light.intensity = 0; s.light.position.y = -999; }
  }
}

/* ============================================================
   شريط HUD للقدرات
   ============================================================ */
function buildPowerHUD(){
  if (POWERS.hudBuilt) return;
  const host = document.getElementById('gameUI');
  if (!host) return;
  POWERS.hudBuilt = true;
  const st = document.createElement('style');
  st.id = 'powerStyles';
  st.textContent = `
#powerBar{position:absolute;bottom:64px;left:50%;transform:translateX(-50%);display:flex;gap:7px;padding:8px 10px;border-radius:18px;background:rgba(6,10,20,.38);border:1px solid rgba(255,255,255,.09);backdrop-filter:blur(6px);pointer-events:auto;z-index:6;direction:ltr}
.pwSlot{position:relative;width:50px;height:50px;border-radius:13px;border:1.5px solid rgba(255,255,255,.22);background:rgba(8,13,25,.82);color:#fff;display:grid;place-items:center;overflow:hidden;padding:0;font-family:inherit;cursor:pointer;transition:transform .15s,border-color .25s,box-shadow .25s;-webkit-tap-highlight-color:transparent}
.pwSlot:hover{transform:translateY(-2px)}
.pwSlot:active{transform:scale(.94)}
.pwSlot .pwIcon{font-size:1.3rem;line-height:1;position:relative;z-index:1;filter:drop-shadow(0 2px 5px rgba(0,0,0,.55))}
.pwSlot .pwKey{position:absolute;top:2px;left:5px;font-size:.55rem;font-weight:900;color:#dbe7ff;opacity:.9;z-index:2;text-shadow:0 1px 2px #000}
.pwSlot .pwCd{position:absolute;left:0;right:0;bottom:0;height:0%;background:linear-gradient(180deg,rgba(4,8,18,.45),rgba(4,8,18,.86));z-index:1;pointer-events:none}
.pwSlot.ready{border-color:rgba(245,185,66,.9);box-shadow:0 0 12px rgba(245,185,66,.3)}
.pwSlot.active{border-color:#22d3ee;box-shadow:0 0 18px rgba(34,211,238,.6);animation:pwPulse 1s ease-in-out infinite alternate}
.pwSlot.denied{animation:pwShake .3s}
@keyframes pwPulse{to{box-shadow:0 0 26px rgba(34,211,238,.9)}}
@keyframes pwShake{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
#pwSlowOverlay{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .35s;z-index:3;background:radial-gradient(ellipse at center,transparent 40%,rgba(96,80,255,.24) 100%)}
#pwSlowOverlay.on{opacity:1}
@media (max-width:640px){#powerBar{bottom:56px;gap:5px;padding:6px 7px}.pwSlot{width:42px;height:42px;border-radius:11px}.pwSlot .pwIcon{font-size:1.1rem}}
body.touch #powerBar{bottom:292px;max-width:176px;flex-wrap:wrap;justify-content:center;gap:5px}
body.touch .pwSlot{width:36px;height:36px;border-radius:10px}
body.touch .pwSlot .pwIcon{font-size:.95rem}
body.touch .pwSlot .pwKey{font-size:.48rem;top:1px;left:3px}`;
  document.head.appendChild(st);

  const slow = document.createElement('div');
  slow.id = 'pwSlowOverlay';
  host.appendChild(slow);
  POWERS.slowOverlay = slow;

  const bar = document.createElement('div');
  bar.id = 'powerBar';
  bar.setAttribute('aria-label', 'قوى خارقة');
  for (const p of POWERS.list){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pwSlot';
    b.title = `${p.name} (${p.keyLabel})`;
    b.innerHTML = `<span class="pwKey">${p.keyLabel}</span><span class="pwIcon">${p.icon}</span><i class="pwCd"></i>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); tryActivatePower(p); });
    bar.appendChild(b);
    p._el = { slot: b, cd: b.querySelector('.pwCd') };
  }
  host.appendChild(bar);
  POWERS.barEl = bar;
}

/* تحديث شريط HUD — كتابة أنماط فقط عند تغيّر القيمة */
function updatePowerHUD(){
  for (const p of POWERS.list){
    const el = p._el;
    if (!el) continue;
    const cdPct = p.cdLeft > 0 ? Math.min(100, (p.cdLeft / p.cd) * 100) : 0;
    if (Math.abs(cdPct - (p._cdShown ?? -1)) > 0.7){
      p._cdShown = cdPct;
      el.cd.style.height = cdPct.toFixed(1) + '%';
      el.slot.classList.toggle('ready', cdPct <= 0.5);
    }
    const act = (POWERS.active[p.id] || 0) > 0;
    if (p._activeShown !== act){
      p._activeShown = act;
      el.slot.classList.toggle('active', act);
    }
  }
}
function deniedSlot(p){
  const el = p._el;
  if (!el) return;
  el.slot.classList.remove('denied');
  void el.slot.offsetWidth; // إعادة تشغيل الأنيميشن
  el.slot.classList.add('denied');
  setTimeout(() => el.slot.classList.remove('denied'), 320);
}

/* ============================================================
   إبطاء الزمن: تغليف تحديثات العالم بمعامل dt دون لمس اللاعب
   ============================================================ */
function installSlowHooks(){
  if (POWERS.slowHooks) return;
  POWERS.slowHooks = true;
  const wrap = (getFn, setFn) => {
    try{
      const fn = getFn();
      if (typeof fn !== 'function' || fn._pwSlowWrapped) return;
      const wrapped = function(...args){
        const li = args.length - 1;
        if (POWERS.active.slowmo > 0 && li >= 0 && typeof args[li] === 'number') args[li] *= PW_SLOW_FACTOR;
        return fn.apply(this, args);
      };
      wrapped._pwSlowWrapped = true;
      setFn(wrapped);
    }catch(e){}
  };
  wrap(() => (typeof updateTrafficCar === 'function' ? updateTrafficCar : null), fn => { updateTrafficCar = fn; });
  wrap(() => (typeof updatePeds === 'function' ? updatePeds : null), fn => { updatePeds = fn; });
  wrap(() => (typeof updateCreatures === 'function' ? updateCreatures : null), fn => { updateCreatures = fn; });
  wrap(() => (typeof updateFlyers === 'function' ? updateFlyers : null), fn => { updateFlyers = fn; });
  wrap(() => (typeof updateParkedCoast === 'function' ? updateParkedCoast : null), fn => { updateParkedCoast = fn; });
  wrap(() => (typeof updatePortals === 'function' ? updatePortals : null), fn => { updatePortals = fn; });
}

/* ============================================================
   إعادة تهيئة (تبديل عالم / إعادة مهمة)
   ============================================================ */
function resetPowers(){
  try{
    for (const e of PW_FX){
      if (e.pts.parent) e.pts.parent.remove(e.pts);
      e.pts.geometry.dispose(); e.pts.material.dispose();
    }
    PW_FX.length = 0;
    for (const b of POWERS.beams){
      if (b.obj.parent) b.obj.parent.remove(b.obj);
      b.mat.dispose(); if (b.geo) b.geo.dispose();
    }
    POWERS.beams.length = 0;
    for (const r of POWERS.rings){
      if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
      r.mat.dispose();
    }
    POWERS.rings.length = 0;
    for (const pr of POWERS.projectiles){
      if (pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
      pr.mat.dispose();
    }
    POWERS.projectiles.length = 0;
    disposeShield();
    if (POWERS.magnetMesh){
      const mm = POWERS.magnetMesh; POWERS.magnetMesh = null;
      if (mm.mesh.parent) mm.mesh.parent.remove(mm.mesh);
      mm.mat.dispose();
    }
    POWERS.dash = null;
    POWERS.active.shield = POWERS.active.slowmo = POWERS.active.magnet = 0;
    POWERS._lastCarSpeed = null;
    for (const p of POWERS.list){ p.cdLeft = 0; p._prev = false; p._cdShown = -1; p._activeShown = null; }
    for (const L of PW_LIGHTS){ try{ if (L.light.parent) L.light.parent.remove(L.light); }catch(e){} }
    PW_LIGHTS.length = 0; POWERS.lightScene = null;
    POWERS.geoCache = {}; POWERS.geoScene = null;
    if (POWERS.slowOverlay) POWERS.slowOverlay.classList.remove('on');
  }catch(e){}
  ensurePowerLights();
}

/* ============================================================
   تفعيل قوة (مفاتيح أو شريط HUD)
   ============================================================ */
function tryActivatePower(p){
  if (!p || state.mode !== 'game') return false;
  if (p.cdLeft > 0){ powerAudio('denied'); deniedSlot(p); return false; }
  let ok = true;
  try{ p.cast(); }catch(err){ ok = false; console.warn('[Powers] تعذّر تفعيل', p.id, err); }
  if (!ok) return false;
  p.cdLeft = p.cd;
  return true;
}

/* ============================================================
   حلقة التحديث الرئيسية — تُنادى كل إطار من animate()
   ============================================================ */
function updatePowers(dt){
  if (!state || !state.player) return;
  // عالم جديد (أو أول تشغيل): أعد ضبط المؤثرات والأضواء
  if (POWERS.sceneRef !== state.scene){
    POWERS.sceneRef = state.scene;
    resetPowers();
  }
  buildPowerHUD();
  ensurePowerLights();
  const inGame = state.mode === 'game';
  // 1) مؤقتات التبريد والدوام
  for (const p of POWERS.list) if (p.cdLeft > 0) p.cdLeft = Math.max(0, p.cdLeft - dt);
  for (const id in POWERS.active) if (POWERS.active[id] > 0) POWERS.active[id] = Math.max(0, POWERS.active[id] - dt);
  // 2) إدخال لوحة المفاتيح: حافة ضغط فقط (state.keys يديرها المستمع الأصلي)
  for (const p of POWERS.list){
    const down = !!state.keys[p.key];
    if (down && !p._prev && inGame) tryActivatePower(p);
    p._prev = down;
  }
  // 3) القوى المستمرة والمقذوفات والمؤثرات
  if (state.mode !== 'paused'){
    updateDash(dt);
    updateShield(dt, inGame);
    updateMagnet(dt);
    updateSlowmo(dt);
    updateProjectiles(dt);
    updateEnemiesLite(dt);
    updatePowerFX(dt);
  }
  // 4) الواجهة
  updatePowerHUD();
}

/* ============================================================
   التهيئة — آمنة عند التكرار
   ============================================================ */
installSlowHooks();
buildPowerHUD();
POWERS.sceneRef = state.scene;
/* واجهة للاستخدام من سكريبتات/إضافات أخرى (اختياري) */
try{
  window.POWERS = POWERS;
  window.updatePowers = updatePowers;
  window.resetPowers = resetPowers;
  POWERS.activate = (id) => tryActivatePower(POWERS.map[id]);
}catch(e){}
