/* ============================================================
   وكيل 3 من 10 — نظام «المطلوب» والشرطة (38-wanted-police.js)
   ------------------------------------------------------------
   ما يضيفه هذا الملف:
   • نظام نجوم مطلوب 1–5 على طريقة GTA:
       – تزيد عند الاصطدام بسيارة شرطة، دهس المشاة، مهاجمة الأعداء،
         أو التفجيرات القريبة من الشرطة.
       – تنقص نجمًا واحدًا كل مرة بعد هروب متواصل من مدى رؤية الشرطة.
   • دوريات شرطة تطاردك فعليًا: توليد سيارات شرطة حولك (خارج ناظريك)
     وسرعتها القصوى ترتفع مع مستوى المطلوب (34 → 62 تقريبًا).
   • صفارة شرطة «وي وي وو» مولّدة بـ WebAudio بالكامل (بلا ملفات صوتية)،
     تتوقف تلقائيًا عند الإيقاف المؤقت أو الخروج للقائمة أو إخفاء التبويب.
   • شريط HUD للنجوم (★) + مؤشر «هروب» يملأ كلما ابتعدت عن الشرطة.
   • مكافأة عند الهروب الكامل: نقاط + عملات + نيترو، بحسب أعلى مستوى
     وصلت إليه قبل الهروب.

   ============================================================
   أماكن اللصق في index.html (داخل <script type="module"> نفسه):
   ============================================================
   1) هذا الملف كله: بعد تعريف updateHUD(dt) مباشرة وقبل قسم
      «Game flow» (أي مكان قبل animate داخل نفس نطاق الوحدة).
   2) داخل animate(): داخل كتلة  if(state.mode==='game'){ ... }
      بعد تحديث اللاعب/السيارة:
          if(state.currentCar) updateCarDrive(dt);
          else updatePlayerFoot(dt);
          updateWanted(dt);          // ← السطر المضاف
   3) لا تعديلات أخرى مطلوبة:
      • الملف يلفّ resetRunState() تلقائيًا فتُصفَّر النجوم عند تبديل العالم
        أو إعادة المهمة.
      • يلفّ pauseGame / exitToMenu / showWin لإسكات الصفارة فورًا.
      • يلفّ hitEnemy / explodeFireball / blastWave لاحتساب «الهجوم» فقط
        إن وُجدت هذه الدوال (كلها محمية بـ try/catch).
   4) اختياري للتجربة السريعة من Console:
          WantedPolice.setStars(3);   // تشغيل المطاردة
          WantedPolice.clear();      // إنهاء بدون مكافأة
          WantedPolice.spawnCop();   // توليد دورية إضافية

   لا imports: يعتمد على THREE وstate وmakeCar وcarForward وspinWheels
   وgroundY وcollideCircle وclampToWorld وangDiff وclamp الموجودة أصلًا
   في الملف الرئيسي، ويستعمل فقط واجهات اختيارية محمية
   (showToast / burst / AudioSys / updateScoreUI / pointFree).
   لا يعدّل أي شيء في index.html بنفسه.

   ============================================================
   ملاحظات استقرار (لا تكسر المرور الحالي):
   ============================================================
   • لا نلمس state.traffic إطلاقًا: سيارات الشرطة المطاردة تُضاف إلى
     state.cars فقط (حتى تراها اصطدامات اللاعب car-vs-car)،
     و updateTrafficCar لا يراها لأنها ليست في state.traffic.
   • updateParkedCoast يحرّك أي سيارة في state.cars بسرعتها؛ لذلك بعد
     تحريك سيارة الشرطة يدويًا نُصفّر car.speed (السرعة الحقيقية محفوظة
     في chaseSpeed)، فلا تتحرك مرتين.
   • أضواء الشرطة: makeCar يضيف مواد الوميض إلى state.policeLights؛
     نحذف مدخلات كل سيارة عند إزالتها حتى لا تتضخم القائمة كل مطاردة.
   • كل اللفّات محمية بأعلام _wantedWrapped، فإعادة تركيبها
     (installWantedHooks آمنة عند التكرار) لا تكرر اللفّ ولا تكرر الاحتساب.
   • updateWanted بالكامل داخل try/catch: أي خطأ داخلي يُسكت النظام
     ولا يوقف حلقة اللعبة.
   • عند تبديل العالم: buildWorld وdisposeScene يحرّران السيارات القديمة؛
     لذلك resetWanted يمسح المراجع فقط دون تحرير مزدوج للموارد.
   • سقف الدوريات 6 سيارات، وسقف التحديثات في HUD كتابة DOM فقط عند
     تغيّر القيمة، فلا أثر يُذكر على الأداء.
   ============================================================ */

/* ============================================================
   0) الإعدادات (كل الأرقام قابلة للضبط من هنا)
   ============================================================ */
const WANTED_CFG = {
  maxStars: 5,          // أقصى عدد نجوم
  maxCops: 6,           // سقف سيارات الشرطة المطاردة في المشهد
  sightRange: 52,       // مدى «رؤية» الشرطة للاعب (م): داخله لا يبدأ عداد الهروب
  holdBase: 4.5,        // ثواني هروب مطلوبة قبل أن يبدأ نزول النجم الأول
  holdPerStar: 1.5,     // ثواني إضافية لكل نجمة (المطاردة الأعلى أصعب)
  decayRate: 0.42,      // سرعة نزول عداد المطلوب (نجمة كاملة كل ~2.4 ثانية)
  spawnEvery: 2.3,      // الفاصل بين توليد دوريات جديدة
  despawnDist: 150,     // تُزال الدورية إذا ابتعدت أكثر من هذا
  pedCrime: true,       // دهس المشاة يرفع المطلوب (أوقفه بـ false إن أردت لعبًا أهدأ)
  rewardScore: 110,     // نقاط لكل نجمة عند الهروب
  rewardCoins: 16,      // عملات لكل نجمة
  rewardNitro: 18,      // نيترو إضافي عند الهروب
};

/* ============================================================
   1) حالة النظام (منفصلة عن state كي لا تتعارض مع إعادة بناء العوالم)
   ============================================================ */
const WANTED = {
  enabled: true,
  stars: 0,             // المستوى الحالي 0..5
  heat: 0,              // تقدّم نحو النجمة التالية 0..1 (يُستهلك عند الصعود/النزول)
  peak: 0,              // أعلى مستوى في المطاردة الحالية (للمكافأة)
  evadeT: 0,            // ثواني متواصلة بلا رؤية شرطة
  spawnTimer: 0,
  cops: [],             // سيارات الشرطة التي نولّدها
  sceneRef: null,       // للاكتشاف التلقائي لتبديل العالم
  hud: null, starEls: [], escapeFill: null, labelEl: null,
  _hudLevel: -1, _hudEsc: -1, _hudEvading: null, _pulseT: 0,
  hooksInstalled: false,
};

/* دوال اللعبة المتاحة من نطاق الوحدة */
function wAudio(){
  try{
    return (typeof AudioSys !== 'undefined' && AudioSys)
        || (typeof window !== 'undefined' && window.AudioSys) || null;
  }catch(e){ return null; }
}
function wClamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
function wRand(a, b){ return a + Math.random() * (b - a); }
function wToast(msg){
  try{ if (typeof showToast === 'function') showToast(msg); }catch(e){}
}
function wBurst(x, y, z, color, count, spread){
  try{
    if (typeof burst === 'function' && typeof THREE !== 'undefined')
      burst(new THREE.Vector3(x, y, z), color, count, spread);
  }catch(e){}
}
function wTone(freq, dur, type, gain, delay){
  try{
    const A = wAudio();
    if (A && A.ensure) A.ensure();
    if (A && A.tone && A.ctx){ A.tone(freq, dur, type || 'triangle', gain || 0.08, delay || 0); return; }
    // بديل: نغمة قصيرة عبر سياق الصفارة إن وُجد
    const ctx = WantedSiren.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain || 0.06, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }catch(e){}
}

/* موضع اللاعب (سيارة إن كان يقود، وإلا قدميه) */
function wantedFocus(){
  try{
    if (state.currentCar && state.currentCar.group) return state.currentCar.group.position;
    if (state.player && state.player.pos) return state.player.pos;
  }catch(e){}
  return { x: 0, y: 0, z: 0 };
}
function wantedFocusYaw(){
  try{
    if (state.currentCar) return state.currentCar.heading || 0;
    if (state.player) return state.player.yaw || 0;
  }catch(e){}
  return 0;
}

/* ============================================================
   2) HUD: خمس نجوم + شريط هروب (DOM فقط عند تغيّر القيمة)
   ============================================================ */
function buildWantedHUD(){
  if (WANTED.hud) return;
  try{
    const host = document.getElementById('gameUI');
    if (!host) return;
    if (!document.getElementById('wantedStyles')){
      const st = document.createElement('style');
      st.id = 'wantedStyles';
      st.textContent = `
#wantedHud{position:absolute;top:62px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none;z-index:7;filter:drop-shadow(0 8px 18px rgba(0,0,0,.5));transition:opacity .3s}
#wantedHud .wantedStars{display:flex;gap:1px;direction:ltr}
#wantedHud .wStar{font-size:1.5rem;line-height:1;color:rgba(255,255,255,.16);-webkit-text-stroke:1px rgba(0,0,0,.35);text-shadow:0 2px 6px rgba(0,0,0,.6);transition:color .2s,text-shadow .2s}
#wantedHud .wStar.on{color:#f5b942;text-shadow:0 0 10px rgba(245,185,66,.8),0 2px 5px rgba(0,0,0,.65)}
#wantedHud.hot .wStar.on{animation:wantedBlink .55s steps(2,end) infinite}
@keyframes wantedBlink{50%{opacity:.35}}
@keyframes wantedPop{0%{transform:scale(.6)}55%{transform:scale(1.4)}100%{transform:scale(1)}}
#wantedHud .wStar.new{animation:wantedPop .42s ease}
#wantedHud.hot .wStar.new{animation:wantedPop .42s ease}
#wantedHud .wantedSub{display:flex;align-items:center;gap:7px}
#wantedHud .wantedLabel{font-size:.62rem;font-weight:900;color:#ffd6a0;letter-spacing:.04em;text-shadow:0 1px 3px #000;opacity:.95;white-space:nowrap}
#wantedHud .wantedEscape{width:104px;height:4px;border-radius:99px;background:rgba(255,255,255,.18);overflow:hidden;opacity:0;transition:opacity .25s}
#wantedHud.evading .wantedEscape{opacity:1}
#wantedHud .wantedEscape i{display:block;height:100%;width:0;background:linear-gradient(90deg,#22d3ee,#34d399);transition:width .12s linear}
#wantedHud.evading .wantedLabel{color:#7ff0d2}
@media(max-width:640px){#wantedHud{top:170px}#wantedHud .wStar{font-size:1.3rem}}
@media (orientation: landscape) and (max-height: 520px) and (pointer: coarse){#wantedHud{top:52px}}
body.touch #wantedHud .wStar{font-size:1.25rem}`;
      document.head.appendChild(st);
    }
    const el = document.createElement('div');
    el.id = 'wantedHud';
    el.hidden = true;
    el.setAttribute('aria-label', 'مستوى المطلوب من الشرطة');
    el.innerHTML =
      '<div class="wantedStars" dir="ltr">' + '<span class="wStar">★</span>'.repeat(5) + '</div>' +
      '<div class="wantedSub"><span class="wantedLabel">مطلوب</span><span class="wantedEscape"><i></i></span></div>';
    // نضع النجوم قبل عنصر التوست في DOM كي تبقى رسائل التوست فوقها
    try{
      const toast = host.querySelector('#toast');
      if (toast) host.insertBefore(el, toast); else host.appendChild(el);
    }catch(e){ host.appendChild(el); }
    WANTED.hud = el;
    WANTED.starEls = Array.from(el.querySelectorAll('.wStar'));
    WANTED.escapeFill = el.querySelector('.wantedEscape i');
    WANTED.labelEl = el.querySelector('.wantedLabel');
    WANTED._hudLevel = -1; WANTED._hudEsc = -1; WANTED._hudEvading = null;
  }catch(e){}
}

function updateWantedHUD(dt){
  const hud = WANTED.hud;
  if (!hud) return;
  const lv = WANTED.stars;

  // ---- النجوم: الكتابة فقط عند تغيّر المستوى ----
  if (lv !== WANTED._hudLevel){
    const prev = WANTED._hudLevel;
    WANTED._hudLevel = lv;
    hud.hidden = lv <= 0;
    if (lv > 0){
      for (let i = 0; i < WANTED.starEls.length; i++){
        const on = i < lv;
        if (WANTED.starEls[i].classList.contains('on') !== on) WANTED.starEls[i].classList.toggle('on', on);
      }
      hud.classList.toggle('hot', lv >= 3);
      WANTED.labelEl.textContent = lv >= 4 ? 'مطلوب بشدة' : (lv >= 2 ? 'الشرطة تطاردك' : 'مطلوب');
      if (lv > prev && prev >= 0 && WANTED.starEls[lv - 1]){
        const el = WANTED.starEls[lv - 1];
        el.classList.remove('new'); void el.offsetWidth; el.classList.add('new');
        WANTED._pulseT = 0.5;
      }
    }
  }

  // ---- إزالة نبضة النجمة بعد انتهائها (بدون setTimeout) ----
  if (WANTED._pulseT > 0){
    WANTED._pulseT -= (dt || 0);
    if (WANTED._pulseT <= 0) for (const el of WANTED.starEls) el.classList.remove('new');
  }

  // ---- شريط الهروب: المرحلة 1 تشحين، المرحلة 2 نزول النجوم ----
  const hold = WANTED_CFG.holdBase + WANTED.stars * WANTED_CFG.holdPerStar;
  let esc = 0;
  if (WANTED.stars > 0){
    if (WANTED.evadeT < hold) esc = (WANTED.evadeT / hold) * 0.35;
    else esc = 0.35 + 0.65 * (1 - wClamp(WANTED.heat, 0, 1));
  }
  const pct = Math.round(esc * 100);
  if (Math.abs(pct - (WANTED._hudEsc ?? -1)) >= 2){
    WANTED._hudEsc = pct;
    if (WANTED.escapeFill) WANTED.escapeFill.style.width = pct + '%';
  }
  const evading = WANTED.stars > 0 && WANTED.evadeT > 0.3;
  if (evading !== WANTED._hudEvading){
    WANTED._hudEvading = evading;
    hud.classList.toggle('evading', evading);
  }
}

/* ============================================================
   3) الصفارة: وي وي وو مولّدة بـ WebAudio (نفس سياق اللعبة إن وُجد)
   ============================================================ */
const WantedSiren = {
  ctx: null, osc: null, osc2: null, filter: null, gain: null,
  built: false, failed: false, own: false, acc: 0,

  ensure(){
    if (this.built) return !!this.gain;
    if (this.failed) return false;
    this.built = true;
    try{
      const A = wAudio();
      if (A && !A.ctx && A.ensure) A.ensure();
      let ctx = A && A.ctx;
      if (!ctx){
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC){ this.failed = true; return false; }
        ctx = new AC(); this.own = true;
      }
      this.ctx = ctx;
      const g = ctx.createGain(); g.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2300; f.Q.value = 1.1;
      const o1 = ctx.createOscillator(); o1.type = 'square'; o1.frequency.value = 740;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 370;
      const g2 = ctx.createGain(); g2.gain.value = 0.32;
      o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(ctx.destination);
      o1.start(); o2.start();
      this.osc = o1; this.osc2 = o2; this.filter = f; this.gain = g;
      return true;
    }catch(e){ this.failed = true; return false; }
  },

  /* active: يوجد مطلوب فعلي؟ level: النجوم، dist: أقرب دورية */
  update(dt, active, level, dist){
    this.acc = (this.acc || 0) + dt;
    if (this.acc < 0.08) return;   // تحديث معاملات الصوت 12 مرة/ثانية تكفي
    this.acc = 0;
    if (!this.ensure()) return;
    try{
      const ctx = this.ctx;
      if (!ctx || ctx.state === 'suspended') return;
      const A = wAudio();
      const muted = !!(state.muted || (A && A.muted));
      const prox = (dist < 1e8) ? wClamp(1 - dist / 95, 0, 1) : 0;
      const want = (active && level > 0 && !muted && !document.hidden)
        ? (0.018 + level * 0.0055) * prox
        : 0;
      const now = ctx.currentTime;
      this.gain.gain.setTargetAtTime(want, now, want > 0 ? 0.16 : 0.35);
      if (want > 0){
        // تبديل نغمة عال/منخفض كل ~0.48 ثانية = «وي وي وو»
        const high = Math.sin((state.elapsed || 0) * 6.6) > 0;
        const f1 = high ? 1015 : 695;
        this.osc.frequency.setTargetAtTime(f1, now, 0.06);
        this.osc2.frequency.setTargetAtTime(f1 * 0.5, now, 0.06);
      }
    }catch(e){}
  },

  stop(){
    try{ if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25); }catch(e){}
  },
};

/* استئناف سياق الصوت الخاص (إن أُنشئ) عند أول تفاعل + إسكات الصفارة في التبويب المخفي */
(function wantedAudioWiring(){
  const resume = () => {
    try{ if (WantedSiren.ctx && WantedSiren.ctx.state === 'suspended') WantedSiren.ctx.resume(); }catch(e){}
  };
  addEventListener('pointerdown', resume, { passive: true });
  addEventListener('keydown', resume);
  document.addEventListener('visibilitychange', () => { if (document.hidden) WantedSiren.stop(); });
})();

/* ============================================================
   4) الشرطة: توليد الدورية، تحديث المطاردة، الإزالة النظيفة
   ============================================================ */
function wantedSpawnPos(){
  const focus = wantedFocus();
  const yaw = wantedFocusYaw();
  for (let i = 0; i < 26; i++){
    // خلف اللاعب غالبًا (زاوية يراها أقل) مع انحراف عشوائي
    const ang = yaw + Math.PI + wRand(-1.1, 1.1);
    const dist = wRand(24, 40);
    const x = wClamp(focus.x + Math.sin(ang) * dist, -150, 150);
    const z = wClamp(focus.z + Math.cos(ang) * dist, -150, 150);
    if (Math.hypot(x - focus.x, z - focus.z) < 20) continue;
    // بعيد عن المباني (وعلى الطريق أو الأرضية المفتوحة)
    if (typeof pointFree === 'function' && !pointFree(x, z, 0, 2.4)) continue;
    // ليس فوق سيارة أخرى
    let blocked = false;
    for (const car of state.cars){
      const cp = car.group.position;
      if ((cp.x - x) * (cp.x - x) + (cp.z - z) * (cp.z - z) < 30){ blocked = true; break; }
    }
    if (blocked) continue;
    // ليس في الماء العميق
    if (typeof groundY === 'function' && groundY(x, z) < -1) continue;
    return { x, z };
  }
  // بديل أخير: بجانب اللاعب مع إزاحة
  return { x: wClamp(focus.x + wRand(-18, 18), -150, 150), z: wClamp(focus.z + wRand(-18, 18), -150, 150) };
}

function spawnWantedCop(level){
  try{
    if (!state.scene || !state.player || typeof makeCar !== 'function') return null;
    if (WANTED.cops.length >= WANTED_CFG.maxCops) return null;
    const spot = wantedSpawnPos();
    const before = (state.policeLights || []).length;
    const cop = makeCar(0xf1f5f9, 'police');
    cop._wantedLights = (state.policeLights || []).slice(before); // لتنظيفها لاحقًا
    cop.isCop = true;
    cop.isTraffic = false;
    cop._wantedBaseMax = cop.maxSpeed;
    cop._wantedBaseAccel = cop.accel;
    cop.maxSpeed = 34 + level * 6;
    cop.accel = 19 + level * 3;
    cop.chaseSpeed = 8;
    const focus = wantedFocus();
    cop.heading = Math.atan2(focus.x - spot.x, focus.z - spot.z);
    cop.group.position.set(spot.x, typeof groundY === 'function' ? groundY(spot.x, spot.z) : 0, spot.z);
    cop.group.rotation.y = cop.heading;
    // تأمين الموضع خارج المباني إن وُلد على حافة مبنى
    if (typeof collideCircle === 'function') collideCircle(cop.group.position, 2.2);
    if (typeof clampToWorld === 'function') clampToWorld(cop.group.position);
    cop.group.position.y = typeof groundY === 'function' ? groundY(cop.group.position.x, cop.group.position.z) : 0;

    state.scene.add(cop.group);
    state.cars.push(cop);            // من أجل اصطدامات اللاعب فقط — ليست في state.traffic
    WANTED.cops.push(cop);
    return cop;
  }catch(e){ return null; }
}

function despawnWantedCop(cop){
  try{
    // حماية: لا نحذف سيارة يقودها اللاعب الآن
    if (cop === state.currentCar){ releaseWantedCop(cop); return; }
    const i = WANTED.cops.indexOf(cop);
    if (i >= 0) WANTED.cops.splice(i, 1);
    if (state.cars){
      const k = state.cars.indexOf(cop);
      if (k >= 0) state.cars.splice(k, 1);
    }
    if (state.traffic){
      const k = state.traffic.indexOf(cop);
      if (k >= 0) state.traffic.splice(k, 1);
    }
    if (state.nearestCar === cop) state.nearestCar = null;
    // إزالة مدخلات أضواء الشرطة الخاصة بهذه السيارة من قائمة الوميض العامة
    if (cop._wantedLights && state.policeLights){
      for (const entry of cop._wantedLights){
        const k = state.policeLights.indexOf(entry);
        if (k >= 0) state.policeLights.splice(k, 1);
      }
    }
    cop._wantedLights = null;
    if (cop.group && cop.group.parent) cop.group.parent.remove(cop.group);
    // نحرّر الهندسات فقط (لكل سيارة هندساتها) ولا نلمس المواد المشتركة
    if (cop.group) cop.group.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }catch(e){}
}

/* دخول اللاعب سيارة شرطة مطاردة: نحرّرها له كسيارة عادية */
function releaseWantedCop(cop){
  const i = WANTED.cops.indexOf(cop);
  if (i >= 0) WANTED.cops.splice(i, 1);
  cop.isCop = false;
  if (cop._wantedBaseMax != null) cop.maxSpeed = cop._wantedBaseMax;
  if (cop._wantedBaseAccel != null) cop.accel = cop._wantedBaseAccel;
  cop._wantedBaseMax = null; cop._wantedBaseAccel = null;
  cop.speed = 0;
}

function updateWantedCop(cop, dt, level, focus){
  const p = cop.group.position;
  const dx = focus.x - p.x, dz = focus.z - p.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const desiredYaw = Math.atan2(dx, dz);
  const diff = angDiff(desiredYaw, cop.heading);
  const turn = (1.5 + level * 0.12) * dt;
  cop.heading += wClamp(diff, -turn, turn);

  let f = carForward(cop);

  // تفادي خفيف للسيارات القريبة أمامه (بما فيها بقية الدوريات) دون لمس المرور
  let avoid = 0;
  for (const other of state.cars){
    if (other === cop || other === state.currentCar) continue;
    const op = other.group.position;
    const ox = op.x - p.x, oz = op.z - p.z;
    const d2 = ox * ox + oz * oz;
    if (d2 > 42 || d2 < 0.01) continue;
    if (ox * f.x + oz * f.z <= 0.5) continue;         // خلفنا أو بعيد الجانب
    avoid += (f.x * oz - f.z * ox) > 0 ? -1 : 1;
  }
  if (avoid) cop.heading += wClamp(avoid, -1.4, 1.4) * 1.0 * dt;
  f = carForward(cop);

  // سرعة المطاردة: أعلى من المرور بكثير، وتزيد مع النجوم
  const maxChase = Math.min(52, 26 + level * 5);
  let target = dist > 12 ? maxChase : Math.max(4, maxChase * 0.4);
  if (Math.abs(diff) > 0.9) target = Math.min(target, 8);   // منعطف حاد
  if (dist < 5) target = Math.min(target, 3);               // لا يركب فوق اللاعب
  const accel = 15 + level * 3;
  cop.chaseSpeed = (cop.chaseSpeed || 0) + wClamp(target - cop.chaseSpeed, -26 * dt, accel * dt);
  if (cop.chaseSpeed < 0) cop.chaseSpeed = 0;

  const beforeX = p.x, beforeZ = p.z;
  p.x += f.x * cop.chaseSpeed * dt;
  p.z += f.z * cop.chaseSpeed * dt;
  p.y = typeof groundY === 'function' ? groundY(p.x, p.z) : 0;
  if (typeof collideCircle === 'function') collideCircle(p, 1.95);
  if (typeof clampToWorld === 'function') clampToWorld(p);
  cop.group.rotation.y = cop.heading;

  // العجلات: spinWheels تقرأ car.speed، ثم نُصفّرها حتى لا يحرّكها updateParkedCoast
  cop.speed = cop.chaseSpeed;
  spinWheels(cop, wClamp(diff, -1, 1));
  cop.speed = 0;

  // عداد علوق حقيقي: يقارن المسافة المقطوعة بالمطلوبة (جدار/ازدحام) ويستبدل الدورية لاحقًا
  const moved = Math.hypot(p.x - beforeX, p.z - beforeZ);
  const expected = cop.chaseSpeed * dt;
  if (expected > 0.02 && dist > 22 && moved < expected * 0.25) cop._stuckT = (cop._stuckT || 0) + dt;
  else cop._stuckT = 0;
}

function updateWantedCops(dt){
  const level = WANTED.stars;
  const focus = wantedFocus();
  const allowed = Math.min(WANTED_CFG.maxCops, level + (level >= 4 ? 1 : 0));

  // إن ركب اللاعب إحدى دوريات المطاردة نحرّرها أولًا كي لا تُحذف تحته
  for (let i = WANTED.cops.length - 1; i >= 0; i--){
    if (WANTED.cops[i] === state.currentCar) releaseWantedCop(WANTED.cops[i]);
  }

  // إزالة الفائض (الأبعد أولًا) عند نزول النجوم
  while (WANTED.cops.length > allowed){
    let far = -1, farD = -1;
    for (let i = 0; i < WANTED.cops.length; i++){
      const c = WANTED.cops[i];
      const d = Math.hypot(c.group.position.x - focus.x, c.group.position.z - focus.z);
      if (d > farD){ farD = d; far = i; }
    }
    if (far >= 0) despawnWantedCop(WANTED.cops[far]); else break;
  }

  // تحديث كل دورية
  for (let i = WANTED.cops.length - 1; i >= 0; i--){
    const cop = WANTED.cops[i];
    if (!cop || !cop.group){ WANTED.cops.splice(i, 1); continue; }
    if (cop === state.currentCar){ releaseWantedCop(cop); continue; }  // اللاعب سرقها
    const d = Math.hypot(cop.group.position.x - focus.x, cop.group.position.z - focus.z);
    if (d > WANTED_CFG.despawnDist){
      despawnWantedCop(cop);
      WANTED.spawnTimer = Math.min(WANTED.spawnTimer, 0.8);
      continue;
    }
    cop.maxSpeed = 34 + level * 6;
    cop.accel = 19 + level * 3;
    updateWantedCop(cop, dt, level, focus);
    if (cop._stuckT > 4.5){
      despawnWantedCop(cop);
      WANTED.spawnTimer = Math.min(WANTED.spawnTimer, 0.5);
    }
  }

  // توليد دوريات جديدة حسب النجوم
  if (level > 0){
    WANTED.spawnTimer -= dt;
    if (WANTED.cops.length < allowed && WANTED.spawnTimer <= 0){
      if (spawnWantedCop(level)) WANTED.spawnTimer = Math.max(0.9, WANTED_CFG.spawnEvery - level * 0.16);
      else WANTED.spawnTimer = 0.6;
    }
  } else {
    WANTED.spawnTimer = Math.max(WANTED.spawnTimer, 1.5);
  }
}

/* أقرب دورية إلى اللاعب (للصفارة والهروب) */
function wantedNearestCop(){
  const focus = wantedFocus();
  let nearest = 1e9;
  for (const cop of WANTED.cops){
    if (!cop.group) continue;
    const d = Math.hypot(cop.group.position.x - focus.x, cop.group.position.z - focus.z);
    if (d < nearest) nearest = d;
  }
  return nearest;
}

/* ============================================================
   5) نجوم المطلوب: جرائم، صعود، نزول
   ============================================================ */
function wantedApplyStars(next){
  next = wClamp(next | 0, 0, WANTED_CFG.maxStars);
  const old = WANTED.stars;
  if (next === old) return;
  WANTED.stars = next;
  if (next > WANTED.peak) WANTED.peak = next;

  if (next > old){
    // نغمة صعود + رسالة
    wTone(620, 0.1, 'square', 0.045);
    wTone(880, 0.14, 'square', 0.045, 0.09);
    if (next === 1) wToast('🚔 الشرطة لاحظتك! اهرب أو أكمل اللعب');
    else wToast('⭐ مستوى المطلوب ' + next);
    WANTED.evadeT = 0;
    if (WANTED.spawnTimer > 1.0) WANTED.spawnTimer = 0.8;
  } else if (next > 0){
    // نغمة نزول هادئة
    wTone(520, 0.1, 'triangle', 0.05);
    wTone(392, 0.14, 'triangle', 0.04, 0.09);
  }
}

/* تسجيل جريمة: amount يتراكم في heat ثم يرفع النجوم واحدًا تلو الآخر */
function wantedCrime(kind, amount, pos){
  if (!WANTED.enabled) return;
  try{
    if (state.mode !== 'game' || !state.player) return;
    let amt = amount || 0.25;
    // تفجير قريب من الشرطة أخطر
    if (kind === 'explosion' && pos && WANTED.cops.length){
      for (const cop of WANTED.cops){
        if (Math.hypot(cop.group.position.x - pos.x, cop.group.position.z - pos.z) < 9){ amt += 0.25; break; }
      }
    }
    if (WANTED.stars <= 0) wantedApplyStars(1);   // أي جريمة تبدأ المطاردة بنجمة
    WANTED.heat += amt;
    while (WANTED.heat >= 1 && WANTED.stars < WANTED_CFG.maxStars){
      WANTED.heat -= 1;
      wantedApplyStars(WANTED.stars + 1);
    }
    if (WANTED.stars >= WANTED_CFG.maxStars) WANTED.heat = Math.min(WANTED.heat, 0.999);
    WANTED.evadeT = 0;
  }catch(e){}
}

/* كشف الاصطدامات والدهس كل إطار (بدون تعديل updateCarDrive نفسها) */
function wantedScanCollisions(){
  if (!state.player) return;
  const now = state.elapsed || 0;
  const pc = state.currentCar;
  const focus = wantedFocus();
  const spd = pc ? Math.abs(pc.speed || 0) : Math.abs(state.player.speedNow || 0);

  if (pc){
    const f = carForward(pc);
    for (const car of state.cars){
      if (car === pc) continue;
      const cp = car.group.position;
      const dx = cp.x - focus.x, dz = cp.z - focus.z;
      if (dx * dx + dz * dz > 20.25) continue;              // أبعد من 4.5م
      if (dx * f.x + dz * f.z <= 0) continue;                // أمام المقدمة فقط: لا نحتسب اصطدام الشرطة بنا من الخلف
      if (now - (car._wantedHitAt ?? -99) < 1.3) continue;   // مهلة بين كل احتساب
      const isPoliceCar = !!(car.isCop || car.type === 'police');
      if (isPoliceCar && spd > 4){
        car._wantedHitAt = now;
        wantedCrime('cop', 0.6, cp);
        wBurst(cp.x, cp.y + 1, cp.z, 0x7fb2ff, 8, 2.2);
      } else if (!isPoliceCar && spd > 13 && WANTED.stars > 0){
        // اصطدام سيارات عادية: يغذي المطاردة القائمة فقط ولا يبدأ واحدة من صفر
        car._wantedHitAt = now;
        wantedCrime('bump', 0.1, cp);
      }
    }
    // دهس المشاة
    if (WANTED_CFG.pedCrime && spd > 6 && (state.peds || []).length){
      for (const ped of state.peds){
        const dx = ped.pos.x - focus.x, dz = ped.pos.z - focus.z;
        if (dx * dx + dz * dz > 3.6) continue;               // أبعد من 1.9م
        if (now - (ped._wantedHitAt ?? -99) < 1.6) continue;
        ped._wantedHitAt = now;
        const d = Math.hypot(dx, dz) || 1;
        ped.pos.x += dx / d * 2.4; ped.pos.z += dz / d * 2.4;
        ped.pos.y = typeof groundY === 'function' ? groundY(ped.pos.x, ped.pos.z) : ped.pos.y;
        ped.wait = Math.max(ped.wait || 0, 1.1);
        if (ped.rig && ped.rig.group) ped.rig.group.position.copy(ped.pos);
        wBurst(ped.pos.x, ped.pos.y + 0.8, ped.pos.z, 0xff6b6b, 10, 2.6);
        wantedCrime('ped', 0.45);
      }
    }
  } else {
    // على القدمين: دفع/لمس سيارة شرطة أثناء الجري فقط (الوقوف بجانبها لا يصعّد المطلوب)
    if (spd > 3) for (const cop of WANTED.cops){
      const cp = cop.group.position;
      const dx = cp.x - focus.x, dz = cp.z - focus.z;
      if (dx * dx + dz * dz > 8.4) continue;                 // أبعد من 2.9م
      if (now - (cop._wantedHitAt ?? -99) < 2) continue;
      cop._wantedHitAt = now;
      wantedCrime('cop', 0.35, cp);
    }
  }
}

/* ============================================================
   6) الهروب: لا شرطة تراك → عداد → نزول النجوم → مكافأة
   ============================================================ */
function wantedEscapeTick(dt, nearest){
  if (WANTED.stars <= 0){ WANTED.evadeT = 0; return; }
  const seen = WANTED.cops.length > 0 && nearest < WANTED_CFG.sightRange;
  if (seen){ WANTED.evadeT = 0; return; }   // ما زالوا يرونك
  WANTED.evadeT += dt;

  const hold = WANTED_CFG.holdBase + WANTED.stars * WANTED_CFG.holdPerStar;
  if (WANTED.evadeT < hold) return;

  WANTED.heat -= WANTED_CFG.decayRate * dt;
  if (WANTED.heat < 0){
    if (WANTED.stars > 1){
      wantedApplyStars(WANTED.stars - 1);
      WANTED.heat = 0.9;        // يبدأ عدّ النجمة التالية فورًا تقريبًا
    } else {
      const peak = WANTED.peak;
      wantedApplyStars(0);
      wantedEscapeReward(peak);
      WANTED.peak = 0;
    }
  }
}

function wantedEscapeReward(peak){
  peak = wClamp(peak | 0, 1, WANTED_CFG.maxStars);
  const coins = WANTED_CFG.rewardCoins * peak;
  const score = WANTED_CFG.rewardScore * peak;
  try{
    state.coins = (state.coins || 0) + coins;
    state.score = (state.score || 0) + score;
    state.nitro = Math.min(100, (state.nitro || 0) + WANTED_CFG.rewardNitro);
    if (typeof updateScoreUI === 'function') updateScoreUI();
  }catch(e){}
  wToast('🎉 هربت من الشرطة! +' + score + ' نقطة و+' + coins + ' عملة');
  wTone(523, 0.14, 'triangle', 0.08);
  wTone(659, 0.14, 'triangle', 0.08, 0.1);
  wTone(784, 0.2, 'triangle', 0.08, 0.2);
  wTone(1046, 0.3, 'triangle', 0.06, 0.32);
  const f = wantedFocus();
  wBurst(f.x, f.y + 2, f.z, 0xfbbf24, 26, 5);
  wBurst(f.x, f.y + 2.6, f.z, 0x34d399, 16, 4);
}

/* ============================================================
   7) التحديث الرئيسي (يُستدعى كل إطار داخل وضع اللعب)
   ============================================================ */
function updateWanted(dt){
  try{
    if (!WANTED.enabled) return;
    if (!state.scene) return;
    // تبديل العالم؟ buildWorld ينشئ مشهدًا جديدًا ويصفّر state.cars
    if (WANTED.sceneRef !== state.scene){
      WANTED.sceneRef = state.scene;
      wantedResetAll();
    }
    buildWantedHUD();
    if (state.mode !== 'game' || !state.player){
      WantedSiren.stop();
      return;
    }
    wantedScanCollisions();
    updateWantedCops(dt);
    const nearest = wantedNearestCop();
    wantedEscapeTick(dt, nearest);
    WantedSiren.update(dt, WANTED.stars > 0, WANTED.stars, nearest);
    updateWantedHUD(dt);
  }catch(e){ /* نظام المطلوب لا يُسقط حلقة اللعبة أبدًا */ }
}

/* ============================================================
   8) إعادة الضبط (عالم جديد / إعادة مهمة / خروج)
   ============================================================ */
function wantedResetAll(){
  try{
    // إن كانت الدوريات ما زالت في المشهد الحالي أزلها بشكل كامل.
    // بعد تبديل العالم تكون تابعة لمشهد قديم مُحرَّر: نكتفي بمسح المراجع.
    const scene = state.scene;
    for (const cop of WANTED.cops.slice()){
      if (cop && cop.group && cop.group.parent === scene) despawnWantedCop(cop);
    }
    WANTED.cops.length = 0;
    WANTED.stars = 0; WANTED.heat = 0; WANTED.evadeT = 0; WANTED.peak = 0;
    WANTED.spawnTimer = 0;
    WANTED.sceneRef = scene;
    WantedSiren.stop();
    updateWantedHUD(0);
  }catch(e){}
}

/* ============================================================
   9) التركيب: لفّ الدوال القائمة دون تغيير سلوكها الأصلي
   ============================================================ */
function installWantedHooks(){
  if (WANTED.hooksInstalled) return;
  WANTED.hooksInstalled = true;

  // ---- هجوم على عدو (ضربات/شعاع/انفجارات تضر الأعداء) ----
  try{
    if (typeof hitEnemy === 'function' && !hitEnemy._wantedWrapped){
      const orig = hitEnemy;
      const wrapped = function(en, dmg){
        const r = orig.apply(this, arguments);
        try{ wantedCrime('attack', (en && en.dead) ? 0.35 : 0.22); }catch(e){}
        return r;
      };
      wrapped._wantedWrapped = true;
      hitEnemy = wrapped;
    }
  }catch(e){}

  // ---- انفجار كرة النار ----
  try{
    if (typeof explodeFireball === 'function' && !explodeFireball._wantedWrapped){
      const orig = explodeFireball;
      const wrapped = function(pos){
        const r = orig.apply(this, arguments);
        try{ wantedCrime('explosion', 0.3, pos); }catch(e){}
        return r;
      };
      wrapped._wantedWrapped = true;
      explodeFireball = wrapped;
    }
  }catch(e){}

  // ---- موجة الصدمة ----
  try{
    if (typeof blastWave === 'function' && !blastWave._wantedWrapped){
      const orig = blastWave;
      const wrapped = function(pos){
        const r = orig.apply(this, arguments);
        try{ wantedCrime('explosion', 0.25, pos); }catch(e){}
        return r;
      };
      wrapped._wantedWrapped = true;
      blastWave = wrapped;
    }
  }catch(e){}

  // ---- إعادة ضبط الجولة: تصفير النجوم مع كل عالم/مهمة جديدة ----
  try{
    if (typeof resetRunState === 'function' && !resetRunState._wantedWrapped){
      const orig = resetRunState;
      const wrapped = function(){
        const r = orig.apply(this, arguments);
        try{ wantedResetAll(); }catch(e){}
        return r;
      };
      wrapped._wantedWrapped = true;
      resetRunState = wrapped;
    }
  }catch(e){}

  // ---- إسكات الصفارة عند الإيقاف المؤقت ----
  try{
    if (typeof pauseGame === 'function' && !pauseGame._wantedWrapped){
      const orig = pauseGame;
      const wrapped = function(){
        const r = orig.apply(this, arguments);
        try{ WantedSiren.stop(); }catch(e){}
        return r;
      };
      wrapped._wantedWrapped = true;
      pauseGame = wrapped;
    }
  }catch(e){}

  // ---- إسكات الصفارة عند الخروج للقائمة ----
  try{
    if (typeof exitToMenu === 'function' && !exitToMenu._wantedWrapped){
      const orig = exitToMenu;
      const wrapped = function(){
        const r = orig.apply(this, arguments);
        try{ WantedSiren.stop(); }catch(e){}
        return r;
      };
      wrapped._wantedWrapped = true;
      exitToMenu = wrapped;
    }
  }catch(e){}

  // ---- إسكات الصفارة عند شاشة الفوز (تغيّر الوضع دون pauseGame) ----
  try{
    if (typeof showWin === 'function' && !showWin._wantedWrapped){
      const orig = showWin;
      const wrapped = function(){
        const r = orig.apply(this, arguments);
        try{ WantedSiren.stop(); }catch(e){}
        return r;
      };
      wrapped._wantedWrapped = true;
      showWin = wrapped;
    }
  }catch(e){}

  buildWantedHUD();
}

/* واجهة اختيارية للتجربة من Console */
try{
  window.WantedPolice = {
    state: WANTED,
    config: WANTED_CFG,
    setStars(n){
      wantedApplyStars(wClamp(n | 0, 0, WANTED_CFG.maxStars));
      WANTED.heat = 0;
    },
    crime(kind, amount){ wantedCrime(kind || 'test', amount || 0.5); },
    spawnCop(){ return spawnWantedCop(WANTED.stars || 1); },
    clear(){ const p = WANTED.peak; WANTED.peak = 0; wantedApplyStars(0); WANTED.heat = 0; WantedSiren.stop(); return p; },
  };
}catch(e){}

installWantedHooks();

/* ============================================================
   نهاية 38-wanted-police.js
   ============================================================ */
