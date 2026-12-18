/* ============================================================
   وكيل 2 من 10 — ذكاء اصطناعي للمارة (37-npc-ai.js)
   ------------------------------------------------------------
   ما يضيفه هذا الملف فوق updatePeds الحالية:
   • روتين حياة للمارّة: مشي، وقوف وتأمل، تجمع وحديث مع مارّ آخر،
     عبور الشارع عند تقاطع (مع انتظار السيارات والنظر يمينًا ويسارًا)،
     ودخول مبنى تقريبي (يختفي عند الباب ثوانٍ ثم يخرج).
   • ردّ فعل عند اقتراب اللاعب: ينظرون إليه، يبتعدون إن اقترب جدًا،
     أو يحيّون بتلويح اليد.
   • حوارات عربية قصيرة عشوائية عبر فقاعات DOM (بدون لمس CSS في index.html).
   • مجموعات أصدقاء (2–4) تمشي معًا بتشكيل خلف القائد وتتوقف لتنتظره.
   • LOD حسب المسافة: كامل قريبًا، قرارات متباعدة متوسطًا، وتجميد بعيدًا.
   ------------------------------------------------------------
   أماكن اللصق في index.html (داخل <script type="module"> نفسه):

   1) هذا الملف كله: بعد دالة updatePeds() (نحو سطر 4732) وقبل
      تعليق «Camera» أو في أي مكان آخر داخل نفس السكربت.
   2) لا حاجة لأي استدعاء يدوي: نهاية الملف تثبّت نفسها تلقائيًا
      إن كانت updatePeds معرّفة (installNpcAI). يمكن أيضًا نادِ
      installNpcAI() يدويًا، أو عاين عبر window.NpcAI.

   لا imports: يعتمد على THREE و state و THEMES و GRID و camera
   و groundY و freePoint و pointFree و angLerp/angDiff و rand
   و clamp و isTouch المتاحة أصلًا في الملف الرئيسي.
   لا يعدّل أي شيء في index.html بنفسه.
   ============================================================ */

/* ============================================================
   1) إعدادات قابلة للضبط
   ============================================================ */
const NPC_AI_CFG = {
  nearDist: 46,          // متر: داخل هذا المدى ذكاء كامل + حوارات + ردود فعل
  midDist: 115,          // متر: قرارات متباعدة فقط
  nearDistTouch: 32,     // نفس الشيء على شاشات اللمس (أوفر)
  midDistTouch: 80,
  parkDist: 160,         // متر: بعدها يتجمّد المار (يفرغ المعالج لشيء مرئي)

  reactDist: 4.6,        // متر: مدى ملاحظة اللاعب والتفاعل معه
  maxBubbles: 6,         // أقصى عدد فقاعات حوار على الشاشة
  maxBubblesTouch: 3,
  bubbleLife: [2.4, 3.8],// عمر الفقاعة بالثواني
  chatGap: [4, 9],        // فاصل بين حوارين لمارٍ واحد

  crossSpeed: 2.3,       // سرعة العبور
  crossPatience: 6,      // ثواني انتظار السيارات قبل العبور قهرًا

  parkFar: true,         // تجميد المارّة البعيدين جدًا (توفير حقيقي للمعالج)
  debug: false,          // طباعة أخطاء الذكاء في الكونسول عند true
};

/* ============================================================
   2) حالة داخلية (أسماء مسبوقة بـ _npc كي لا تصطدم بشيء)
   ============================================================ */
let _npcInstalled = false;
let _npcBaseUpdatePeds = null;
let _npcPedsRef = null;          // مرجع مصفوفة state.peds لكشف إعادة بناء العالم
let _npcPedsCount = -1;
let _npcBubbleRoot = null;       // حاوية فقاعات الحوار في الـDOM
let _npcBubblePool = [];         // عناصر DOM معاد استخدامها
let _npcBubblesInUse = [];       // الفقاعات الظاهرة حاليًا
let _npcBubbleShown = null;
let _npcFrame = 0;
const _npcV = new THREE.Vector3();               // متجه مؤقت للإسقاط على الشاشة
const _npcStats = { near: 0, mid: 0, far: 0 };   // إحصاءات LOD (للمعاينة)

/* ============================================================
   3) أدوات مساعدة صغيرة
   ============================================================ */
/* موضع اللاعب (أو السيارة إن كان يقود) لأغراض المسافة والتفاعل */
function npcPlayerPos() {
  if (state.currentCar && state.currentCar.group) return state.currentCar.group.position;
  if (state.player && state.player.pos) return state.player.pos;
  return null;
}

/* أقرب خط طريق من GRID إلى إحداثي (GRID يتغيّر مع العالم، لا نكاشه) */
function npcNearestGrid(v) {
  let best = GRID[0];
  for (let i = 1; i < GRID.length; i++) {
    if (Math.abs(GRID[i] - v) < Math.abs(best - v)) best = GRID[i];
  }
  return best;
}

/* نصف عرض الشارع حسب العالم (نفس القيم المستخدمة في بناء الطرق) */
function npcRoadHalfWidth() {
  const th = THEMES[state.themeKey];
  return (th && th.buildingMode === 'island') ? 5 : 6.5;
}

function npcAngleTo(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }

/* سطر عربي عشوائي من فئة معينة، مع تجنّب تكرار آخر سطر */
function npcPickLine(cat, ai) {
  const pool = NPC_LINES[cat] || NPC_LINES.chat;
  let line = pool[(Math.random() * pool.length) | 0];
  if (pool.length > 1 && line === ai.lastLine) line = pool[(pool.indexOf(line) + 1) % pool.length];
  ai.lastLine = line;
  return line;
}

/* هدف مشي عشوائي حول المار، بعيد عن الطرق والمباني */
function npcWanderPoint(ped, minR, maxR) {
  const th = THEMES[state.themeKey];
  const roadMin = (th.buildingMode === 'city' || th.buildingMode === 'night') ? 6.4 : 1.5;
  const bound = (th.bound || 168) - 6;
  for (let i = 0; i < 16; i++) {
    const a = rand(0, Math.PI * 2), r = rand(minR, maxR);
    const x = ped.pos.x + Math.sin(a) * r;
    const z = ped.pos.z + Math.cos(a) * r;
    if (Math.abs(x) > bound || Math.abs(z) > bound) continue;
    if (pointFree(x, z, roadMin)) return { x, z };
  }
  return freePoint(roadMin, 148);
}

/* ============================================================
   4) فقاعات الحوار (DOM فوق المشهد)
   ============================================================ */
const NPC_LINES = {
  greet: ['السلام عليكم!', 'أهلًا! يوم جميل، صح؟', 'مرحبًا أيها البطل!', 'صباح الخير!'],
  avoid: ['عذرًا!', 'انتبه من فضلك.', 'المساحة ضيقة هنا!', 'كاد أن يصطدم بي!'],
  chat: [
    'هل رأيت المعرض الجديد في الميدان؟',
    'الطريق الرئيسي مزدحم اليوم.',
    'أعمل في المبنى المقابل.',
    'الأحجار الكريمة تظهر في كل مكان!',
    'الجو رائع، أليس كذلك؟',
    'سمعت أن السيارة الرياضية وصلت المتجر.',
    'أتمنى لو كان هناك قطار في هذه المدينة.',
    'هل تعرف أين أقرب محطة وقود؟',
    'هاتفي لا يتوقف عن الرنين اليوم.',
    'انتظر، ربما أتذكر الطريق...',
  ],
  reply: ['بالفعل!', 'لم أكن أعلم ذلك.', 'كلامك صحيح.', 'هههه، أوافقك.', 'حسنًا، سأمرّ هناك.'],
  group: ['انتظرني!', 'هيا إلى الساحة.', 'من يريد القهوة؟', 'أين بقية الشباب؟', 'لا تبتعد كثيرًا!'],
  crossing: ['انتبه، السيارات سريعة هنا.', 'الطريق سالك الآن.', 'هيا نعبر بسرعة.'],
  enter: ['سأدخل هذا المبنى قليلًا.', 'موعدي هنا اليوم.', 'أوه، تذكرت! نسيت محفظتي.', 'هذه البناية قديمة جدًا.'],
};

/* إنشاء حاوية الفقاعات + تنسيقها مرة واحدة فقط (لا تعديل على index.html) */
function npcEnsureBubbleDom() {
  if (_npcBubbleRoot || typeof document === 'undefined') return;
  const style = document.createElement('style');
  style.id = 'npcAiStyle';
  style.textContent =
    '#npcBubbles{position:fixed;inset:0;z-index:9;pointer-events:none;overflow:hidden}' +
    '.npcai-bubble{position:absolute;left:0;top:0;max-width:230px;padding:7px 12px;border-radius:12px;' +
      'background:rgba(8,13,25,.9);border:1px solid rgba(34,211,238,.5);color:#eaf6ff;' +
      'font-size:12.5px;font-weight:700;line-height:1.4;text-align:center;direction:rtl;' +
      'box-shadow:0 6px 18px rgba(0,0,0,.4);opacity:0;transition:opacity .18s;' +
      'will-change:transform,opacity;white-space:normal}' +
    '.npcai-bubble.on{opacity:1}' +
    '.npcai-bubble::after{content:"";position:absolute;left:50%;bottom:-5px;width:8px;height:8px;' +
      'background:rgba(8,13,25,.9);border-right:1px solid rgba(34,211,238,.5);' +
      'border-bottom:1px solid rgba(34,211,238,.5);transform:translateX(-50%) rotate(45deg)}';
  document.head.appendChild(style);
  _npcBubbleRoot = document.createElement('div');
  _npcBubbleRoot.id = 'npcBubbles';
  document.body.appendChild(_npcBubbleRoot);
}

function npcAcquireBubbleEl() {
  let el = _npcBubblePool.pop();
  if (!el) {
    el = document.createElement('div');
    el.className = 'npcai-bubble';
    _npcBubbleRoot.appendChild(el);
  }
  el.style.display = 'block';
  el.classList.remove('on');
  return el;
}

/* إظهار فقاعة كلام فوق رأس المار (يُستدعى نادرًا وقت اتخاذ القرار فقط) */
function npcSay(ped, text, dur) {
  if (!text) return;
  if (state.mode === 'menu' || state.mode === 'paused') return; // لا حوار خارج اللعب
  const ai = ped._npc;
  if (!ai || ai.hidden) return;
  npcEnsureBubbleDom();
  if (!_npcBubbleRoot) return;
  if (!ai.bubbleRec) {
    const max = isTouch ? NPC_AI_CFG.maxBubblesTouch : NPC_AI_CFG.maxBubbles;
    if (_npcBubblesInUse.length >= max) return; // لا نكدّس الفقاعات
    ai.bubbleRec = { el: npcAcquireBubbleEl(), ped, t: 0, dur: 1 };
    _npcBubblesInUse.push(ai.bubbleRec);
  }
  const rec = ai.bubbleRec;
  rec.el.textContent = text;
  rec.t = 0;
  rec.dur = dur || rand(NPC_AI_CFG.bubbleLife[0], NPC_AI_CFG.bubbleLife[1]);
  rec.el.classList.add('on');
  ai.talkT = Math.min(1.4, rec.dur * 0.5); // إيماءة رأس أثناء الكلام
}

/* إعادة فقاعة إلى المخزن بدل حذفها (لا GC أثناء اللعب) */
function npcReleaseBubble(rec) {
  rec.el.classList.remove('on');
  rec.el.style.display = 'none';
  _npcBubblePool.push(rec.el);
  const ai = rec.ped && rec.ped._npc;
  if (ai && ai.bubbleRec === rec) ai.bubbleRec = null;
}

function npcHideAllBubbles() {
  for (let i = 0; i < _npcBubblesInUse.length; i++) npcReleaseBubble(_npcBubblesInUse[i]);
  _npcBubblesInUse.length = 0;
}

/* كل إطار: إسقاط رأس المار على الشاشة وتحديث عمر الفقاعة
   (عدد الفقاعات صغير جدًا: 3–6 فقط، والإسقاط عملية واحدة لكل واحدة) */
function npcUpdateBubbles(dt) {
  if (!_npcBubbleRoot) return;
  const visible = state && state.mode !== 'menu' && state.mode !== 'paused';
  if (visible !== _npcBubbleShown) {
    _npcBubbleShown = visible;
    _npcBubbleRoot.style.display = visible ? 'block' : 'none';
  }
  if (!visible) return;
  for (let i = _npcBubblesInUse.length - 1; i >= 0; i--) {
    const rec = _npcBubblesInUse[i];
    rec.t += dt;
    const ped = rec.ped, ai = ped && ped._npc;
    let keep = rec.t < rec.dur && ai && ai.lod === 0 && !ai.hidden &&
      ped.rig.group.visible && ped.rig.group.parent;
    if (keep) {
      _npcV.set(ped.pos.x, ped.pos.y + 2.1, ped.pos.z).project(camera);
      if (_npcV.z > 1 || _npcV.z < -1 ||
          Math.abs(_npcV.x) > 1.05 || Math.abs(_npcV.y) > 1.05) keep = false;
      else {
        const sx = (_npcV.x * 0.5 + 0.5) * innerWidth;
        const sy = (-_npcV.y * 0.5 + 0.5) * innerHeight;
        rec.el.style.transform =
          'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-115%)';
      }
    }
    if (!keep) { npcReleaseBubble(rec); _npcBubblesInUse.splice(i, 1); }
  }
}

/* ============================================================
   5) تهيئة المارّة والمجموعات
   ============================================================ */
/* حالة الذكاء تُخزَّن على المار نفسه (ped._npc) فتُنظَّف تلقائيًا
   مع إعادة بناء العالم، وتبقى بعدها بلا أي Map عامة. */
function npcInitPed(ped, idx) {
  if (ped._npc) { ped._npc.idx = idx; return ped._npc; }
  const ai = ped._npc = {
    idx,
    mode: 'walk',              // walk | idle | gather | cross | enter
    timer: rand(1, 4),
    goal: null,                // نقطة الهدف الحالية (يُعاد استخدام الكائن)
    walkT: 0,                  // مؤقت أمان: مارّ عالق
    waypoints: null,           // مسار العبور
    crossStage: null, crossWaitT: 0, crossT: 0, crossCd: 0,
    crossAxis: 'z', crossRoad: 0, crossCenter: 0,
    group: null, slot: 0, leader: false,
    social: Math.random(),     // شخصية: اجتماعي؟
    brave: Math.random(),      // شخصية: جسور؟
    chatty: Math.random(),     // شخصية: كثير الكلام؟
    baseSpeed: ped.speed || rand(1.1, 2),
    cooldown: rand(4, 16),      // فاصل ردود الفعل
    lookT: 0, greetT: 0, talkT: 0, waveT: 0, hurryT: 0, slowT: 0,
    lookRoad: false,           // ينظر يمينًا ويسارًا قبل العبور
    chatCd: rand(4, 12),
    replyT: 0, replyLine: null,
    partner: null, gatherStage: null,
    hidden: false, enterStage: null, insideT: 0, hideDelay: 0,
    door: null, doorOut: null, building: null,
    parked: false, lod: 0, tick: rand(0, 0.3), midDt: 0,
    lastLine: '',
  };
  return ai;
}

/* كشف إعادة بناء العالم (مصفوفة جديدة) وإعادة تهيئة المجموعات */
function npcRefreshRoster() {
  const peds = state.peds;
  if (peds === _npcPedsRef && peds.length === _npcPedsCount) return;
  _npcPedsRef = peds;
  _npcPedsCount = peds.length;
  npcHideAllBubbles();
  for (let i = 0; i < peds.length; i++) {
    const ai = npcInitPed(peds[i], i);
    ai.group = null; ai.leader = false; ai.slot = 0;
  }
  npcAssignGroups(peds);
}

/* مجموعات أصدقاء 2–4 (نفس المصفوفة تُشارك بين الأعضاء، القائد = أولها) */
function npcAssignGroups(peds) {
  const pattern = [3, 2, 4, 2, 3, 2];
  let i = 0, gi = 0;
  while (i < peds.length) {
    /* كل خامس مجموعة تقريبًا تبقى وحيدة (لتنويع الروتين) */
    if (gi % 5 === 4 || peds.length - i === 1) { i++; gi++; continue; }
    const n = Math.min(pattern[gi % pattern.length], peds.length - i);
    if (n < 2) { i++; gi++; continue; }
    const members = [];
    for (let k = 0; k < n; k++) {
      const ai = peds[i + k]._npc;
      ai.group = members;
      ai.slot = k;
      ai.leader = k === 0;
      members.push(peds[i + k]);
    }
    i += n; gi++;
  }
}

/* ============================================================
   6) السلوكيات الروتينية
   ============================================================ */
function npcUpdateBehavior(ped, ai, dt) {
  /* مخفي داخل مبنى */
  if (ai.hidden) {
    ped.target = null; ped.wait = 0.5;
    ai.insideT -= dt;
    if (ai.insideT <= 0) npcExitBuilding(ped, ai);
    return;
  }
  /* تأخير صغير قبل الاختفاء عند الباب (كي تُرى الفقاعة) */
  if (ai.hideDelay > 0) {
    ai.hideDelay -= dt;
    ped.target = null; ped.wait = 0.5;
    if (ai.hideDelay <= 0) {
      ai.hidden = true;
      ai.insideT = rand(4, 10);
      ped.rig.group.visible = false;
    }
    return;
  }
  /* تحية اللاعب: توقّف وواجهه */
  if (ai.greetT > 0) {
    ped.target = null; ped.wait = 0.5;
    const pp = npcPlayerPos();
    if (pp) {
      const yawTo = npcAngleTo(ped.pos, pp);
      ped.yaw = angLerp(ped.yaw, yawTo, 1 - Math.exp(-8 * dt));
      ped.rig.group.rotation.y = ped.yaw;
    }
    return;
  }
  switch (ai.mode) {
    case 'idle':   npcIdle(ped, ai, dt); break;
    case 'gather': npcGather(ped, ai, dt); break;
    case 'cross':  npcCross(ped, ai, dt); break;
    case 'enter':  npcEnter(ped, ai, dt); break;
    default:       npcWalk(ped, ai, dt); break;
  }
}

/* المشي العادي (أو اتباع القائد إن كان عضوًا في مجموعة) */
function npcWalk(ped, ai, dt) {
  if (ai.group && !ai.leader) { npcFollowLeader(ped, ai, dt); return; }

  if (!ai.goal) {
    npcChooseActivity(ped, ai);
    if (ai.mode !== 'walk' || !ai.goal) return;
  }

  const dx = ai.goal.x - ped.pos.x, dz = ai.goal.z - ped.pos.z;
  const d2 = dx * dx + dz * dz;
  if (d2 < 2.56) { // وصل
    ai.goal = null; ai.walkT = 0;
    ai.mode = 'idle'; ai.timer = rand(1, 3.5);
    ped.target = null; ped.wait = 0.5;
    return;
  }
  ai.walkT += dt;
  if (ai.walkT > 16) { ai.walkT = 0; ai.goal = null; return; } // عالق: أعد الاختيار

  /* القائد ينتظر أصدقاءه إن ابتعدوا كثيرًا */
  if (ai.group && ai.leader) {
    for (let k = 1; k < ai.group.length; k++) {
      const m = ai.group[k];
      if (m._npc && m._npc.hidden) continue;
      const mx = m.pos.x - ped.pos.x, mz = m.pos.z - ped.pos.z;
      if (mx * mx + mz * mz > 81) { ped.target = null; ped.wait = 0.5; return; }
    }
  }

  const sp = ai.baseSpeed * (ai.hurryT > 0 ? 1.7 : 1) * (ai.slowT > 0 ? 0.55 : 1);
  ped.target = ai.goal; ped.wait = 0; ped.speed = sp;
}

/* اختيار النشاط التالي: عبور / دخول مبنى / تجمع / وقوف / مشي */
function npcChooseActivity(ped, ai) {
  ai.walkT = 0;
  const r = Math.random();
  if (r < 0.12 && ai.crossCd <= 0 && npcIntersectionNear(ped, 24) && npcStartCross(ped, ai)) return;
  if (r < 0.30 && npcStartEnter(ped, ai)) return;
  if (r < 0.44 && npcTryGather(ped, ai)) return;
  if (r < 0.58) {
    ai.mode = 'idle'; ai.timer = rand(2, 6);
    ped.target = null; ped.wait = 0.5;
    return;
  }
  ai.mode = 'walk';
  const p = npcWanderPoint(ped, ai.group ? 8 : 12, ai.group ? 26 : 40);
  ai.goal = { x: p.x, z: p.z };
  ped.target = ai.goal; ped.wait = 0; ped.speed = ai.baseSpeed;
}

function npcIdle(ped, ai, dt) {
  ped.target = null; ped.wait = 0.5;
  ai.timer -= dt;
  if (ai.timer <= 0) { ai.mode = 'walk'; ai.goal = null; }
}

/* اتباع القائد بتشكيل خلفه */
function npcFollowLeader(ped, ai, dt) {
  const L = ai.group[0];
  const la = L && L._npc;
  if (!L || !la || la.hidden || la.hideDelay > 0) {
    ped.target = null; ped.wait = 0.5;
    return;
  }
  const n = ai.group.length;
  const back = (L.yaw || 0) + Math.PI;
  const ang = back + (ai.slot - (n - 1) / 2) * 0.5;
  const radius = 1.15 + ai.slot * 0.22;
  const sx = L.pos.x + Math.sin(ang) * radius;
  const sz = L.pos.z + Math.cos(ang) * radius;
  const dx = sx - ped.pos.x, dz = sz - ped.pos.z;
  const d2 = dx * dx + dz * dz;

  if (d2 < 2.56) { // في مكانه: يقف ويواجه القائد
    ped.target = null; ped.wait = 0.5;
    const yawTo = npcAngleTo(ped.pos, L.pos);
    ped.yaw = angLerp(ped.yaw, yawTo, 1 - Math.exp(-5 * dt));
    ped.rig.group.rotation.y = ped.yaw;
    return;
  }
  if (!ai.goal) ai.goal = { x: 0, z: 0 }; // يُعاد استخدامه: صفر تخصيص كل إطار
  ai.goal.x = sx; ai.goal.z = sz;
  const sp = d2 > 64 ? Math.max(2.6, ai.baseSpeed * 1.8) : ai.baseSpeed;
  ped.target = ai.goal; ped.wait = 0; ped.speed = sp;
}

/* البحث عن مارّ وحيد قريب للتجمع */
function npcTryGather(ped, ai) {
  let best = null, bestD2 = 24 * 24;
  const peds = state.peds;
  for (let i = 0; i < peds.length; i++) {
    const o = peds[i];
    if (o === ped) continue;
    const oa = o._npc;
    if (!oa || oa.hidden || oa.group || oa.partner ||
        oa.mode === 'cross' || oa.mode === 'enter') continue;
    const dx = o.pos.x - ped.pos.x, dz = o.pos.z - ped.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) { bestD2 = d2; best = o; }
  }
  if (!best) return false;
  const a = rand(0, Math.PI * 2);
  ai.mode = 'gather';
  ai.gatherStage = 'approach';
  ai.partner = best;
  ai.goal = { x: best.pos.x + Math.sin(a) * 1.3, z: best.pos.z + Math.cos(a) * 1.3 };
  ped.target = ai.goal; ped.wait = 0; ped.speed = ai.baseSpeed * 1.15;
  return true;
}

/* التجمع: اقترب ثم قفا متقابلين وتحاورا */
function npcGather(ped, ai, dt) {
  const partner = ai.partner;
  const oa = partner && partner._npc;

  if (ai.gatherStage === 'approach') {
    if (!ai.goal) { ai.gatherStage = 'talk'; ai.timer = rand(4, 9); return; }
    const dx = ai.goal.x - ped.pos.x, dz = ai.goal.z - ped.pos.z;
    if (dx * dx + dz * dz < 2.56) {
      ai.gatherStage = 'talk';
      ai.timer = rand(5, 10);
      ped.target = null; ped.wait = 0.5;
      /* ادعُ الشريك للتوقف والمحادثة إن كان حرًّا */
      if (oa && !oa.hidden && oa.mode !== 'cross' && oa.mode !== 'enter' && !oa.partner) {
        oa.partner = ped;
        oa.mode = 'gather';
        oa.gatherStage = 'talk';
        oa.timer = ai.timer;
        oa.goal = null;
      }
    } else {
      ped.target = ai.goal; ped.wait = 0; ped.speed = ai.baseSpeed * 1.15;
    }
    return;
  }

  /* مرحلة الحديث: وقوف متقابل */
  ped.target = null; ped.wait = 0.5;
  if (partner) {
    const yawTo = npcAngleTo(ped.pos, partner.pos);
    ped.yaw = angLerp(ped.yaw, yawTo, 1 - Math.exp(-6 * dt));
    ped.rig.group.rotation.y = ped.yaw;
  }
  ai.timer -= dt;
  if (ai.timer <= 0 || !partner || (oa && oa.mode !== 'gather')) {
    if (oa && oa.partner === ped) {
      oa.partner = null; oa.mode = 'walk'; oa.goal = null; oa.gatherStage = null;
    }
    ai.partner = null; ai.gatherStage = null; ai.mode = 'walk'; ai.goal = null;
  }
}

/* ---------- عبور الشارع عند تقاطع ---------- */
function npcIntersectionNear(ped, maxD) {
  const ix = npcNearestGrid(ped.pos.x), iz = npcNearestGrid(ped.pos.z);
  const dx = ped.pos.x - ix, dz = ped.pos.z - iz;
  return dx * dx + dz * dz < maxD * maxD;
}

function npcStartCross(ped, ai) {
  const ix = npcNearestGrid(ped.pos.x), iz = npcNearestGrid(ped.pos.z);
  const half = npcRoadHalfWidth();
  const curb = half + 1.6, lane = half + 1.4;
  const sx = ped.pos.x >= ix ? 1 : -1;
  const sz = ped.pos.z >= iz ? 1 : -1;

  /* مساران محتملان، نختار الأقرب إلى المار الحالي */
  const aStart = { x: ix + sx * lane, z: iz + sz * curb };  // عبور الطريق الأفقي (z=iz)
  const bStart = { x: ix + sx * curb, z: iz + sz * lane };  // عبور الطريق الرأسي (x=ix)
  const da = (aStart.x - ped.pos.x) * (aStart.x - ped.pos.x) + (aStart.z - ped.pos.z) * (aStart.z - ped.pos.z);
  const db = (bStart.x - ped.pos.x) * (bStart.x - ped.pos.x) + (bStart.z - ped.pos.z) * (bStart.z - ped.pos.z);

  let w1, w2;
  if (da <= db) {
    w1 = aStart; w2 = { x: aStart.x, z: iz - sz * curb };
    ai.crossAxis = 'z'; ai.crossRoad = iz; ai.crossCenter = aStart.x;
  } else {
    w1 = bStart; w2 = { x: ix - sx * curb, z: bStart.z };
    ai.crossAxis = 'x'; ai.crossRoad = ix; ai.crossCenter = bStart.z;
  }

  ai.mode = 'cross';
  ai.crossStage = 'toCurb';
  ai.waypoints = [w1, w2];
  ai.crossWaitT = rand(0.8, 2);
  ai.crossT = 0;
  ai.lookRoad = false;
  ped.target = w1; ped.wait = 0; ped.speed = 2;
  return true;
}

/* هل توجد سيارة قادمة قريبة من مسار العبور؟ (طريق واحد فقط يُفحص) */
function npcTrafficNear(ai) {
  const half = npcRoadHalfWidth() + 1.2;
  const traffic = state.traffic;
  for (let i = 0; i < traffic.length; i++) {
    const c = traffic[i];
    const cp = c.group ? c.group.position : null;
    if (!cp) continue;
    if (ai.crossAxis === 'z') {
      if (Math.abs(cp.z - ai.crossRoad) < half && Math.abs(cp.x - ai.crossCenter) < 16) return true;
    } else {
      if (Math.abs(cp.x - ai.crossRoad) < half && Math.abs(cp.z - ai.crossCenter) < 16) return true;
    }
  }
  return false;
}

function npcCross(ped, ai, dt) {
  const w1 = ai.waypoints && ai.waypoints[0];
  const w2 = ai.waypoints && ai.waypoints[1];
  if (!w1 || !w2) { ai.mode = 'walk'; ai.goal = null; return; }

  ai.crossT += dt;
  if (ai.crossT > 30) { // أمان: لا يظل عالقًا في الطريق
    ai.mode = 'walk'; ai.goal = null; ai.waypoints = null;
    ai.crossStage = null; ai.lookRoad = false; ai.crossCd = rand(10, 20);
    return;
  }

  if (ai.crossStage === 'toCurb') {
    const dx = w1.x - ped.pos.x, dz = w1.z - ped.pos.z;
    if (dx * dx + dz * dz < 2.56) {
      ai.crossStage = 'wait';
      ai.crossWaitT = rand(0.8, 2);
      ped.target = null; ped.wait = 0.5;
      ai.lookRoad = true;
      const yawTo = npcAngleTo(ped.pos, w2);
      ped.yaw = yawTo; ped.rig.group.rotation.y = yawTo;
      if (Math.random() < 0.4) npcSay(ped, npcPickLine('crossing', ai), 2);
    } else {
      ped.target = w1; ped.wait = 0; ped.speed = 2.1;
    }
    return;
  }

  if (ai.crossStage === 'wait') {
    ped.target = null; ped.wait = 0.5;
    ai.crossWaitT -= dt;
    const cars = npcTrafficNear(ai);
    if ((ai.crossWaitT <= 0 && !cars) || ai.crossWaitT < -NPC_AI_CFG.crossPatience) {
      ai.crossStage = 'cross';
      ai.lookRoad = false;
    }
    return;
  }

  if (ai.crossStage === 'cross') {
    const dx = w2.x - ped.pos.x, dz = w2.z - ped.pos.z;
    if (dx * dx + dz * dz < 2.56) {
      ai.crossStage = null;
      ai.waypoints = null;
      ai.crossCd = rand(18, 40); // لا يعبر الشارع نفسه مرة أخرى فورًا
      ai.mode = 'walk'; ai.goal = null;
      ped.target = null; ped.wait = 0.4;
      return;
    }
    ped.target = w2; ped.wait = 0; ped.speed = NPC_AI_CFG.crossSpeed;
  }
}

/* ---------- دخول مبنى تقريبي ---------- */
function npcNearestBuilding(ped, maxD) {
  let best = null, bd2 = maxD * maxD;
  const list = state.colliders;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (b.maxX - b.minX < 2 || b.maxZ - b.minZ < 2) continue;
    const cx = clamp(ped.pos.x, b.minX, b.maxX);
    const cz = clamp(ped.pos.z, b.minZ, b.maxZ);
    const dx = ped.pos.x - cx, dz = ped.pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bd2) { bd2 = d2; best = b; }
  }
  return best;
}

/* نقطة "باب" خارج جدار المبنى بمتر واحد */
function npcDoorPoint(b, from) {
  const cx = clamp(from.x, b.minX, b.maxX);
  const cz = clamp(from.z, b.minZ, b.maxZ);
  const dx = from.x - cx, dz = from.z - cz;
  const d = Math.hypot(dx, dz);
  if (d < 0.01) { // داخل الصندوق نظريًا: أقرب وجه
    const dl = from.x - b.minX, dr = b.maxX - from.x;
    const dt2 = from.z - b.minZ, db = b.maxZ - from.z;
    const m = Math.min(dl, dr, dt2, db);
    if (m === dl) return { x: b.minX - 1, z: from.z };
    if (m === dr) return { x: b.maxX + 1, z: from.z };
    if (m === dt2) return { x: from.x, z: b.minZ - 1 };
    return { x: from.x, z: b.maxZ + 1 };
  }
  return { x: cx + dx / d, z: cz + dz / d };
}

function npcStartEnter(ped, ai) {
  const b = npcNearestBuilding(ped, 24);
  if (!b) return false;
  ai.building = b;
  ai.mode = 'enter';
  ai.enterStage = 'toDoor';
  ai.walkT = 0;
  ai.door = npcDoorPoint(b, ped.pos);
  /* اتجاه الخروج: من الحائط إلى الباب */
  const dcx = clamp(ai.door.x, b.minX, b.maxX);
  const dcz = clamp(ai.door.z, b.minZ, b.maxZ);
  let ox = ai.door.x - dcx, oz = ai.door.z - dcz;
  const ol = Math.hypot(ox, oz) || 1;
  ai.doorOut = { x: ox / ol, z: oz / ol };
  ai.goal = { x: ai.door.x, z: ai.door.z };
  ped.target = ai.goal; ped.wait = 0; ped.speed = 2.2;
  return true;
}

function npcEnter(ped, ai, dt) {
  if (ai.enterStage === 'toDoor') {
    const dx = ai.goal.x - ped.pos.x, dz = ai.goal.z - ped.pos.z;
    if (dx * dx + dz * dz < 2.56) {
      ai.enterStage = 'hide';
      ai.hideDelay = 0.9;
      ped.target = null; ped.wait = 0.5;
      npcSay(ped, npcPickLine('enter', ai), 2);
    } else {
      ped.target = ai.goal; ped.wait = 0; ped.speed = 2.3;
      ai.walkT += dt;
      if (ai.walkT > 20) { ai.mode = 'walk'; ai.goal = null; ai.enterStage = null; }
    }
    return;
  }
  ped.target = null; ped.wait = 0.5;
}

/* الخروج من المبنى: أعد المار إلى الباب وحرّره */
function npcExitBuilding(ped, ai) {
  ai.hidden = false;
  ai.enterStage = null;
  ai.insideT = 0;
  ai.hideDelay = 0;
  const door = ai.door;
  if (door) {
    const ox = ai.doorOut ? ai.doorOut.x : 0, oz = ai.doorOut ? ai.doorOut.z : 0;
    ped.pos.x = door.x + ox * 0.7;
    ped.pos.z = door.z + oz * 0.7;
    ped.pos.y = groundY(ped.pos.x, ped.pos.z);
  }
  ai.door = null; ai.doorOut = null; ai.building = null;
  ai.mode = 'walk'; ai.goal = null;
  ped.target = null; ped.wait = 0; ped.speed = ai.baseSpeed;
  ped.rig.group.visible = true;
}

/* ============================================================
   7) ردود الفعل على اللاعب (قريب فقط)
   ============================================================ */
function npcReactMaybe(ped, ai, pp, d2) {
  if (ai.hidden || ai.hideDelay > 0 || ai.mode === 'cross' || ai.mode === 'enter') return;
  const rd = NPC_AI_CFG.reactDist;
  if (d2 > rd * rd) return;
  const canStop = !(ai.group && !ai.leader);

  /* اقتراب شديد: تنحَّ جانبًا دائمًا */
  if (d2 < 1.3 && ai.cooldown <= 0.5) {
    npcReactAvoid(ped, ai, pp);
    ai.cooldown = rand(6, 12);
    return;
  }
  if (ai.cooldown > 0) return;
  ai.cooldown = rand(10, 24);

  const r = Math.random();
  if (r < ai.social * 0.5) npcReactGreet(ped, ai, pp, canStop);
  else if (r < ai.social * 0.5 + (1 - ai.brave) * 0.4) npcReactAvoid(ped, ai, pp);
  else npcReactLook(ped, ai);
}

function npcReactGreet(ped, ai, pp, canStop) {
  ai.waveT = 1.5; ai.lookT = 2;
  if (canStop) { // القائد/الوحيد يتوقف ويواجه، التابع يلوّح أثناء المشي
    ai.greetT = 1.8;
    ped.target = null; ped.wait = 0.5; ped.speed = ai.baseSpeed;
  }
  npcSay(ped, npcPickLine('greet', ai), rand(1.6, 2.4));
}

function npcReactLook(ped, ai) {
  ai.lookT = rand(1.2, 2.4); // الرأس فقط (انظر npcAIPostStep)
}

function npcReactAvoid(ped, ai, pp) {
  const dx = ped.pos.x - pp.x, dz = ped.pos.z - pp.z;
  const d = Math.hypot(dx, dz) || 1;
  ai.mode = 'walk';
  ai.hurryT = 1.6;
  ai.goal = { x: ped.pos.x + dx / d * 3.4, z: ped.pos.z + dz / d * 3.4 };
  ped.target = ai.goal; ped.wait = 0; ped.speed = ai.baseSpeed * 1.8;
  if (Math.random() < 0.5) npcSay(ped, npcPickLine('avoid', ai), 1.8);
}

/* ============================================================
   8) الخطوة الأمامية: LOD ثم القرارات
   ============================================================ */
function npcAIPreStep(dt) {
  _npcFrame++;
  if (!state || !state.peds) return;
  npcRefreshRoster();
  const peds = state.peds;
  if (!peds.length) return;

  const pp = npcPlayerPos();
  const near = isTouch ? NPC_AI_CFG.nearDistTouch : NPC_AI_CFG.nearDist;
  const mid = isTouch ? NPC_AI_CFG.midDistTouch : NPC_AI_CFG.midDist;
  const near2 = near * near, mid2 = mid * mid;
  const park2 = NPC_AI_CFG.parkDist * NPC_AI_CFG.parkDist;
  _npcStats.near = _npcStats.mid = _npcStats.far = 0;

  for (let i = 0; i < peds.length; i++) {
    const ped = peds[i];
    const ai = ped._npc;
    if (!ai) continue;

    /* مسافة مربعة فقط، لا جذور تربيعة في الحلقة الساخنة */
    let d2 = 1e9;
    if (pp) {
      const dx = ped.pos.x - pp.x, dz = ped.pos.z - pp.z;
      d2 = dx * dx + dz * dz;
    }
    const lod = d2 < near2 ? 0 : d2 < mid2 ? 1 : 2;
    ai.lod = lod;
    if (lod === 0) _npcStats.near++;
    else if (lod === 1) _npcStats.mid++;
    else _npcStats.far++;

    /* ----- الطبقة البعيدة: تجميد الحركة لتفريغ المعالج ----- */
    if (lod === 2) {
      if (ai.hidden) { // لا نترك أحدًا مخفيًا للأبد
        ai.insideT -= dt;
        if (ai.insideT <= 0) npcExitBuilding(ped, ai);
      } else if (ai.mode === 'cross') {
        ai.tick -= dt;
        if (ai.tick <= 0) { ai.tick = 1; npcCross(ped, ai, 1); } // أنهِ العبور ببطء
      } else if (NPC_AI_CFG.parkFar && d2 > park2) {
        ai.parked = true;
        ped.wait = Math.max(ped.wait, 1.5); // يبقى في فرع الانتظار داخل updatePeds
      }
      continue;
    }
    if (ai.parked) { ai.parked = false; if (ped.wait < 2) ped.wait = 0; }

    /* ----- ميقاتيات عامة ----- */
    if (ai.cooldown > 0) ai.cooldown -= dt;
    if (ai.lookT > 0) ai.lookT -= dt;
    if (ai.greetT > 0) ai.greetT -= dt;
    if (ai.talkT > 0) ai.talkT -= dt;
    if (ai.waveT > 0) ai.waveT -= dt;
    if (ai.hurryT > 0) ai.hurryT -= dt;
    if (ai.slowT > 0) ai.slowT -= dt;
    if (ai.crossCd > 0) ai.crossCd -= dt;

    /* ----- الطبقة المتوسطة: قرارات كل ~0.3ث، مع تجميع dt ----- */
    let stepDt = dt;
    if (lod === 1) {
      ai.midDt += dt;
      ai.tick -= dt;
      if (ai.tick > 0) continue;
      ai.tick = 0.3 + (ai.idx % 5) * 0.06;
      stepDt = ai.midDt; ai.midDt = 0;
    }

    /* ----- ردود الفعل: قريب فقط ----- */
    if (lod === 0 && pp) npcReactMaybe(ped, ai, pp, d2);

    /* ----- السلوك ----- */
    npcUpdateBehavior(ped, ai, stepDt);
  }
}

/* ============================================================
   9) الخطوة الخلفية: تعبيرات الوجه/اليد + الحوار + الفقاعات
   ============================================================ */
function npcAIPostStep(dt) {
  if (!state || !state.peds) return;
  const pp = npcPlayerPos();
  const peds = state.peds;

  for (let i = 0; i < peds.length; i++) {
    const ped = peds[i];
    const ai = ped._npc;
    if (!ai || ai.lod === 2) continue; // البعيدون لا يُحسب لهم شيء
    const rig = ped.rig;

    /* إظهار/إخفاء عند دخول المبنى */
    const shouldShow = !ai.hidden;
    if (rig.group.visible !== shouldShow) rig.group.visible = shouldShow;
    if (ai.hidden) continue;

    /* تلويح اليد اليمنى */
    if (ai.waveT > 0) {
      rig.armR.rotation.x = -2.4 + Math.sin(state.elapsed * 12) * 0.35;
      rig.armR.rotation.z = -0.45;
    } else if (rig.armR.rotation.z !== 0) {
      rig.armR.rotation.z = 0;
    }

    /* الرأس: النظر للطريق / للاعب / هزّة أثناء الكلام */
    const head = rig.headG;
    if (ai.lookRoad) {
      head.rotation.y = Math.sin(state.elapsed * 3.6 + ai.idx) * 0.85;
      head.rotation.x *= 0.9;
    } else if (pp && (ai.lookT > 0 || ai.greetT > 0)) {
      const rel = clamp(angDiff(npcAngleTo(ped.pos, pp), ped.yaw || 0), -1, 1);
      head.rotation.y += (rel - head.rotation.y) * (1 - Math.exp(-12 * dt));
      head.rotation.x *= 0.9;
    } else if (ai.talkT > 0) {
      head.rotation.y *= 0.9;
      head.rotation.x = Math.sin(state.elapsed * 9) * 0.12;
    } else {
      head.rotation.y *= Math.exp(-8 * dt);
      head.rotation.x *= Math.exp(-8 * dt);
    }

    npcChatTick(ped, ai, dt);
  }

  npcUpdateBubbles(dt);
}

/* الحوار العشوائي: همس أثناء المشي، دردشة عند الوقوف/التجمع، وردّ الشريك */
function npcChatTick(ped, ai, dt) {
  if (ai.lod !== 0 || ai.hidden) return;
  if (ai.chatCd > 0) ai.chatCd -= dt;

  /* ردّ مؤجل من شريك التجمع */
  if (ai.replyT > 0) {
    ai.replyT -= dt;
    if (ai.replyT <= 0 && ai.replyLine) {
      npcSay(ped, ai.replyLine, 2.4);
      ai.replyLine = null;
    }
  }
  if (ai.chatCd > 0) return;
  ai.chatCd = rand(NPC_AI_CFG.chatGap[0], NPC_AI_CFG.chatGap[1]);

  /* لا يتكلم إلا إذا شاءت شخصيته */
  if (Math.random() > 0.4 + ai.chatty * 0.6) return;

  if (ai.mode === 'gather' || ai.mode === 'idle') {
    npcSay(ped, npcPickLine('chat', ai), rand(2.4, 3.8));
    /* جدولة رد الشريك بعد ثانية أو ثانيتين */
    const oa = ai.partner && ai.partner._npc;
    if (oa && oa.mode === 'gather' && !oa.replyLine) {
      oa.replyLine = npcPickLine('reply', oa);
      oa.replyT = rand(1.2, 2.4);
    }
  } else if (ai.mode === 'walk' && ai.group && Math.random() < 0.4) {
    npcSay(ped, npcPickLine('group', ai), rand(2, 3));
  } else if (ai.mode === 'walk' && !ai.group && Math.random() < 0.15) {
    npcSay(ped, npcPickLine('chat', ai), rand(2.2, 3.4)); // همس أثناء المشي
  }
}

/* ============================================================
   10) التركيب مع updatePeds الحالية
   ============================================================ */
function installNpcAI() {
  if (_npcInstalled) return true;
  if (typeof updatePeds !== 'function') return false;
  _npcInstalled = true;
  _npcBaseUpdatePeds = updatePeds;
  /* نلفّ الدالة الحالية بدل نسخها: أولًا قرارات الذكاء، ثم الحركة
     الأصلية (تصادم + أرضية + أنيميشن)، ثم التعبيرات والحوار. */
  updatePeds = function (dt) {
    try { npcAIPreStep(dt); } catch (e) { if (NPC_AI_CFG.debug) console.warn('[NPC AI] pre', e); }
    _npcBaseUpdatePeds(dt);
    try { npcAIPostStep(dt); } catch (e) { if (NPC_AI_CFG.debug) console.warn('[NPC AI] post', e); }
  };
  return true;
}

/* واجهة معاينة/ضبط اختيارية من الكونسول */
try {
  window.NpcAI = {
    cfg: NPC_AI_CFG,
    install: installNpcAI,
    stats: _npcStats,
    say: npcSay,
  };
} catch (e) { /* بيئة بلا window */ }

/* التثبيت التلقائي: updatePeds دالة معلّنة (hoisted) فهي موجودة
   حتى لو لُصق هذا الملف قبل تعريفها في index.html. */
if (typeof updatePeds === 'function') installNpcAI();

/* ============================================================
   ملاحظات أداء (مهمة عند الدمج):
   • كل الحسابات المسافية مربّعة (d2) بلا Math.hypot داخل الحلقة الساخنة.
   • LOD ثلاث طبقات: قريب (كل إطار)، متوسط (قرار كل ~0.3ث مع تجميع dt)،
     بعيد (تجميد عبر ped.wait حتى لا تحرّك updatePeds الأصلية المار أصلًا).
   • لا كائنات جديدة كل إطار: ai.goal يُعاد استخدامه، ولا ننشئ إلا عند
     اتخاذ قرار (نادر). الفقاعات تُخزَّن في Pool وتُعاد.
   • الإسقاط على الشاشة يحدث فقط للفقاعات الظاهرة (3–6 كحد أقصى).
   • المجموعات: القائد فقط يقرر، والتابعون عملية تشكيل بسيطة.
   • على اللمس تُقلَّص المدى وعدد الفقاعات تلقائيًا (isTouch).
   • المارّات البعيدون جدًا (>160م) تتجمد حركتهم؛ عند الاقتراب يستأنفون.
   • لا شيء هنا يلمس materials أو geometries، فلا تسريب ذاكرة:
     حالة كل مار على كائن المار نفسه وتموت مع إعادة بناء العالم.
   ============================================================ */
