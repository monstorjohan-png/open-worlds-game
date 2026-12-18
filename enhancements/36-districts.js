/* ============================================================
   وكيل 36 — مولّد الأحياء المتمايزة في كل عالم
   36-districts.js
   ------------------------------------------------------------
   الفكرة: بدل عالم متجانس، يُقسَّم كل عالم إلى ستة أحياء لكل
   واحد منها شخصية كاملة (ارتفاع، كثافة، ألوان، واجهة، أرضية):

     downtown     وسط الأعمال    ناطحات سحاب عالية كثيفة زجاجية
     market       السوق الشعبي   مبانٍ منخفضة صغيرة متلاصقة دافئة + مظلات
     port         الميناء        مستودعات واسعة + حاويات (ميناء جاف إن لم يكن بحر)
     residential  الحي السكني    بيوت متوسطة متنوعة ومتفرقة + أشجار
     industrial   الحي الصناعي  مصانع كبيرة + مداخن
     park         الحدائق        أشجار كثيفة وأكشاك نادرة

   لكل حي: مركز محدد {x,z}، نصف قطر، لافتة اسم، أرضية بلونها،
   وواجهة مبنى خاصة به. getDistrictAt(x,z) يعيد الحي عند أي نقطة.

   ------------------------------------------------------------
   الواجهة البرمجية (window.OWGDistricts):

     planFor(themeKey, theme, opts)  → خطة الأحياء (تعمل بلا THREE)
     getDistrictAt(x, z)            → كائن الحي عند نقطة (يستخدم آخر خطة)
     getDistrictAt(plan, x, z)      → نفس الشيء بخطة صريحة
     districtInfoAt(x, z)           → {type,name,center,radius,dist,inside,color}
     lotsFor(plan, opts)            → قطع بناء {x,z,w,d,h,district,color,rotY}
     build(opts)                    → يبني كل شيء بـ InstancedMesh (وضع مستقل)
     decorate(opts)                 → أرضيات + لافتات + ديكور فقط (بعد flushBuildings)

   ------------------------------------------------------------
   الدمج مع index.html (كل المواضع داخل <script type="module">):

   1) الصق هذا الملف كله قبل buildWorld() أو بعدها مباشرة.
      يعتمد على THREE و state و THEMES و groundY الموجودة أصلًا،
      ولا يستورد شيئًا (بدون imports) ولا يعدّل index.html.

   2) الوضع (أ) — الدمج مع flushBuildings الحالي:
      داخل buildWorld() استبدل حلقة bounds/cells الافتراضية لبناء
      المباني (المصفوفة bounds ثم addBuilding ثم flushBuildings)
      بالسطرين التاليين:

        const dplan = OWGDistricts.planFor(themeKey, theme);
        for (const lot of OWGDistricts.lotsFor(dplan, { theme }))
          addBuilding(lot.x, lot.z, lot.w, lot.d, lot.h);
        flushBuildings();
        OWGDistricts.decorate({ plan:dplan, scene, theme, themeKey });

      (إن أردت إبقاء الحلقة القديمة أيضًا، مرّر التصادمات:
        OWGDistricts.lotsFor(dplan, { theme, colliders: state.colliders })
       فتتجنب القطع الجديدة كل مبنى قديم.)

   3) الوضع (ب) — مستقل تمامًا بدون flushBuildings (مبانٍ InstancedMesh):
        OWGDistricts.build({ scene, theme, themeKey });
      يرجع { plan, lots, group, getDistrictAt, districtInfoAt, dispose }.
      نادِ handle.dispose() قبل إعادة بناء العالم لتفادي تسريب الموارد.

   4) للـ HUD أو الخريطة المصغّرة أو اختيار نقطة ظهور:
        const d = OWGDistricts.getDistrictAt(player.x, player.z);
        const info = OWGDistricts.districtInfoAt(player.x, player.z);

   ------------------------------------------------------------
   التوافق:
   • لا يغيّر أي دالة أو اسم عالمي قائم؛ يضيف OWGDistricts فقط.
   • lotsFor بلا THREE: يمكن اختبارها في Node مباشرة.
   • العشوائية مبذّرة باسم العالم (seed) => نفس الأحياء دائمًا
     لكل عالم، وقابلة للتغيير عبر opts.seed.
   • في الوضع (أ) تُحوَّل القطع إلى addBuilding الحالي، لذا تبقى
     واجهات facadePool الأصلية؛ الوضع (ب) يستخدم واجهات الأحياء.
   • الجزيرة الدائرية تُحترم حدودها، والصحارى لا تبني فوق الكثبان
     البعيدة، والموانئ تقترب من الماء في عوالم البحر.

   ------------------------------------------------------------
   الأداء:
   • كل المباني/الأسقف/الهوائيات/المداخن/الحاويات/المظلات/الأشجار
     لكل نوع حي = InstancedMesh واحد، أي عشرات الاستدعاءات لا آلاف.
   • التوليد مرة واحدة عند بناء العالم فقط؛ لا عمل لكل إطار.
   • الخضوع للتجسيد (frustumCulled=false) لأنها تغطي العالم كله.
   ============================================================ */
(function (root) {
  'use strict';

  const DT_VERSION = '1.0.0';
  const DT_TAU = Math.PI * 2;

  /* نفس شبكة الطرق في index.html (GRID) — نستعملها للحكم على المسافة */
  const DT_GRID = [-120, -80, -40, 0, 40, 80, 120];

  /* نفس حدود المربّعات الداخلية في buildWorld: كتل بين الطرق */
  const DT_BOUNDS = [-168, -126.5, -113.5, -86.5, -73.5, -46.5, -33.5, -6.5,
                     6.5, 33.5, 46.5, 73.5, 86.5, 113.5, 126.5, 168];

  /* ---------------- أدوات رياضية عامة ---------------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function range(rng, a, b) { return a + rng() * (b - a); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }

  /* ---------------- RNG مبذّر (نفس خوارزمية index.html) ---------------- */
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------------- ألوان نصية بلا THREE ---------------- */
  function parseHex(hex) {
    if (typeof hex === 'number') return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    let s = String(hex).replace('#', '').trim();
    if (s.length === 3) s = s.split('').map(c => c + c).join('');
    const n = parseInt(s, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function toHex(r, g, b) {
    const c = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  }
  function mixHex(a, b, t) {
    const A = parseHex(a), B = parseHex(b);
    return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function shadeHex(hex, f) {
    const A = parseHex(hex);
    if (f >= 1) return mixHex(hex, '#ffffff', f - 1);
    return toHex(A[0] * f, A[1] * f, A[2] * f);
  }
  function hexA(hex, a) {
    const A = parseHex(hex);
    return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')';
  }
  function numToHex(n) { return '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0'); }

  /* المسافة إلى أقرب خط طريق (خط المنتصف) */
  function roadDistance(x, z) {
    let m = Infinity;
    for (const g of DT_GRID) m = Math.min(m, Math.abs(x - g), Math.abs(z - g));
    return m;
  }

  /* هل النقطة داخل حدود العالم؟ دائرة للجزيرة ومربع لغيرها */
  function inWorld(plan, x, z, limit, pad) {
    const L = limit + (pad || 0);
    if (plan.circle) return Math.sqrt(x * x + z * z) <= L;
    return Math.max(Math.abs(x), Math.abs(z)) <= L;
  }

  /* ============================================================
     1) تعريفات الأحياء: كل حي بمظهره وارتفاعه وكثافته وألوانه
     ============================================================ */
  const DISTRICT_TYPES = {
    downtown: {
      key: 'downtown', name: 'وسط الأعمال',
      radiusF: 0.36, lot: 18, fill: [0.78, 0.95], prob: 0.90,
      h: [26, 74], centerPow: 1.15,
      colors: ['#e8eef5', '#cfdbe8', '#b9c7d8', '#dfe8f2', '#c6d2e0'],
      roofColor: '#3c4654', ground: '#5a626e', signColor: '#38bdf8',
      trees: 4,
      facade: { bg: '#9fb2c6', win: ['#9db8cc', '#6d879e', '#c3d5e4', '#42566b'], metal: 0.35, floors: 14, cols: 5 },
    },
    market: {
      key: 'market', name: 'السوق الشعبي',
      radiusF: 0.24, lot: 7.5, fill: [0.50, 0.78], prob: 0.82,
      h: [3, 7.5], centerPow: 0.45,
      colors: ['#e9c9a0', '#d9a86c', '#c97b4a', '#e6b877', '#b96b3d'],
      roofColor: '#7a4a2e', ground: '#b98a5a', signColor: '#f59e0b',
      trees: 6,
      facade: { bg: '#d8b183', win: ['#8a6a48', '#5f4430', '#a8875f', '#402b1c'], metal: 0.02, floors: 4, cols: 3 },
    },
    port: {
      key: 'port', name: 'الميناء',
      radiusF: 0.26, lot: 16, fill: [0.55, 0.85], prob: 0.70,
      h: [6, 16], centerPow: 0.50,
      colors: ['#8fa3b8', '#6f8296', '#a7b6c4', '#5d6f80', '#93a2ae'],
      roofColor: '#41505d', ground: '#66727c', signColor: '#22d3ee',
      trees: 5,
      facade: { bg: '#8d9aa6', win: ['#5b7285', '#3c4e5e', '#7b93a6', '#2a3844'], metal: 0.5, floors: 6, cols: 5 },
    },
    residential: {
      key: 'residential', name: 'الحي السكني',
      radiusF: 0.26, lot: 12, fill: [0.45, 0.70], prob: 0.62,
      h: [6, 16], centerPow: 0.50,
      colors: ['#f0d9c0', '#e6c3a1', '#d9b48f', '#f3e3cd', '#cfa87f'],
      roofColor: '#8a5a3c', ground: '#8fa06a', signColor: '#34d399',
      trees: 18,
      facade: { bg: '#e3c7a4', win: ['#7fa3b5', '#4d7085', '#9dc0cf', '#365262'], metal: 0.05, floors: 5, cols: 3 },
    },
    industrial: {
      key: 'industrial', name: 'الحي الصناعي',
      radiusF: 0.25, lot: 17, fill: [0.50, 0.80], prob: 0.62,
      h: [8, 26], centerPow: 0.40,
      colors: ['#9a8f80', '#7d7468', '#b0a696', '#6b6258', '#8a8172'],
      roofColor: '#4a443c', ground: '#7a6a52', signColor: '#f97316',
      trees: 6,
      facade: { bg: '#8f8779', win: ['#6d6455', '#4a4438', '#877e6d', '#332f27'], metal: 0.3, floors: 6, cols: 6 },
    },
    park: {
      key: 'park', name: 'الحدائق',
      radiusF: 0.24, lot: 34, fill: [0.28, 0.48], prob: 0.07,
      h: [2.5, 5], centerPow: 0.30,
      colors: ['#f3e6c8', '#e8d5a8', '#dcc794'],
      roofColor: '#5d7a3c', ground: '#4f8a3f', signColor: '#4ade80',
      trees: 90,
      facade: { bg: '#e8dcc0', win: ['#8fb0a0', '#5d7a68', '#aacbb8', '#42573f'], metal: 0.02, floors: 2, cols: 3 },
    },
  };

  /* ترتيب الأحياء الخارجية حول المركز (وسط الأعمال في المنتصف) */
  const DT_RING = ['market', 'port', 'residential', 'industrial', 'park'];

  /* ألوان الأشجار والحاويات والمظلات */
  const DT_GREENS = ['#3f7d3a', '#4f9445', '#2f6b31', '#6aa84f', '#5b8f3c'];
  const DT_CONTAINERS = ['#c0392b', '#2e6da4', '#1e8449', '#d68910', '#7f8c8d', '#8e44ad'];
  const DT_AWNING = ['#e74c3c', '#f39c12', '#16a085', '#2980b9', '#8e44ad', '#e67e22'];

  /* لون مميز لكل عالم + مقياس ارتفاع يلائم طبيعته */
  const DT_ACCENTS = {
    city: '#f5b942', night: '#22d3ee', island: '#2dd4bf', desert: '#f59e0b',
    snow: '#38bdf8', jungle: '#22c55e', galaxy: '#a78bfa', planet: '#c084fc',
    planet_ice: '#7dd3fc', planet_lava: '#ff6a3c', custom: '#f5b942',
  };
  const DT_HEIGHT_SCALE = {
    city: 1.00, night: 1.18, island: 0.62, desert: 0.72, snow: 0.95,
    jungle: 0.55, galaxy: 1.25, planet: 0.82, planet_ice: 0.82,
    planet_lava: 0.86, custom: 0.85,
  };

  /* طابع العالم: ليلي؟ ثلجي؟ صحراوي؟ ... يوجّه ألوان الواجهات والأرضية */
  function flavorFor(themeKey, theme) {
    themeKey = themeKey || 'city';
    theme = theme || {};
    const night = theme.buildingMode === 'night';
    const hs = DT_HEIGHT_SCALE[themeKey] != null ? DT_HEIGHT_SCALE[themeKey] : 0.8;
    return {
      key: themeKey,
      night,
      mode: theme.buildingMode || 'city',
      accent: DT_ACCENTS[themeKey] || '#f5b942',
      tint: theme.ground != null ? numToHex(theme.ground) : null,
      heightScale: hs * (theme.heightMul || 1),
      lit: night ? 0.62 : 0.20,
    };
  }

  /* ============================================================
     2) الخطة: مراكز الأحياء وأنصاف أقطارها ولافتاتها
     ============================================================ */
  let lastPlan = null;

  function makeDistrict(type, x, z, radius, theme) {
    const def = DISTRICT_TYPES[type];
    /* في العالم غير المائي «الميناء» يصير ميناءً جافًا (مستودعات وحاويات) */
    const name = (type === 'port' && !theme.water) ? 'الميناء الجاف' : def.name;
    return {
      type, name,
      x, z,
      center: { x, z },           // مركز الحي (ثابت)
      radius,                    // نصف قطر نفوذه التقريبي
      def,
      signColor: def.signColor,  // لون لافتة الاسم
    };
  }

  /* نقاط مرشحة للافتة: حلقات حول المركز بزوايا متعددة */
  function* signCandidates(d, plan) {
    const fracs = [0.42, 0.60, 0.28, 0.75, 0.50, 0.85];
    for (const f of fracs) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * DT_TAU + f * 2.7;
        yield {
          x: d.x + Math.cos(a) * d.radius * f,
          z: d.z + Math.sin(a) * d.radius * f,
          f,
        };
      }
    }
  }

  /* موضع لافتة الاسم: بعيد عن الطرق وداخل حدود العالم */
  function findSignSpot(d, plan) {
    for (const c of signCandidates(d, plan)) {
      if (roadDistance(c.x, c.z) < 9.5) continue;
      if (!inWorld(plan, c.x, c.z, plan.landLimit, 2)) continue;
      return { x: c.x, z: c.z };
    }
    return { x: d.x + Math.min(10, d.radius * 0.3), z: d.z };
  }

  function planFor(themeKey, theme, opts) {
    themeKey = themeKey || 'city';
    theme = theme || {};
    opts = opts || {};
    const seedBase = opts.seed != null ? String(opts.seed) : ('districts|' + themeKey);
    const rng = mulberry32(hashSeed(seedBase));
    const extent = theme.bound || 168;
    const circle = theme.boundMode === 'circle';
    /* أين يسمح العالم بالبناء: بعيدًا عن ماء الجزيرة وكثبان الصحراء */
    const landLimit = clamp(
      theme.water ? extent - 18 : (theme.dunes ? 118 : extent - 5),
      60, extent
    );

    const plan = {
      version: DT_VERSION, themeKey, seedBase, extent, circle, landLimit,
      districts: [],
    };

    /* وسط الأعمال في المركز دائمًا */
    const downR = clamp(extent * DISTRICT_TYPES.downtown.radiusF * range(rng, 0.94, 1.06), 30, 52);
    plan.districts.push(makeDistrict('downtown', 0, 0, downR, theme));

    /* خمسة أحياء حول حلقة، موزّعة بالزوايا مع اهتزاز مبذّر.
       حلقة واسعة (0.64) تُبقي المركز لوسط الأعمال وتدفع بقية الأحياء
       نحو الأطراف (الميناء والصناعي خارجيًا بطبيعتهما). */
    const ringR = extent * 0.64 * (theme.dunes ? 0.9 : 1);
    const start = range(rng, 0, DT_TAU);
    DT_RING.forEach((type, i) => {
      const def = DISTRICT_TYPES[type];
      const ang = start + (i / DT_RING.length) * DT_TAU + range(rng, -0.30, 0.30);
      const r = ringR * range(rng, 0.90, 1.08) * (type === 'port' ? 1.10 : 1);
      const radius = clamp(extent * def.radiusF * range(rng, 0.90, 1.10), 22, 46);
      let x = Math.cos(ang) * r, z = Math.sin(ang) * r;
      /* أبقِ المركز بحيث يقع معظم الحي داخل الحدود المسموحة */
      const lim = circle
        ? Math.max(24, plan.landLimit - radius * 0.85)
        : Math.max(24, Math.min(extent - radius - 6, plan.landLimit - radius * 0.4));
      if (circle) {
        const len = Math.sqrt(x * x + z * z);
        if (len > lim) { x *= lim / len; z *= lim / len; }
      } else {
        const m = Math.max(Math.abs(x), Math.abs(z));
        if (m > lim) { x *= lim / m; z *= lim / m; }
      }
      plan.districts.push(makeDistrict(type, x, z, radius, theme));
    });

    for (const d of plan.districts) d.signAt = findSignSpot(d, plan);

    plan.getAt = (x, z) => getDistrictAt(plan, x, z);
    plan.infoAt = (x, z) => districtInfoAt(plan, x, z);
    plan.byType = type => plan.districts.find(d => d.type === type) || null;

    lastPlan = plan;
    return plan;
  }

  /* ============================================================
     3) getDistrictAt: أقرب حي بمسافة معيارية (المسافة ÷ نصف القطر)
     ============================================================ */
  function ensurePlan() {
    const key = (typeof state !== 'undefined' && state && state.themeKey) || 'city';
    if (!lastPlan || lastPlan.themeKey !== key) {
      const th = (typeof THEMES !== 'undefined' && THEMES[key]) || {};
      lastPlan = planFor(key, th);
    }
    return lastPlan;
  }

  function getDistrictAt(a, b, c) {
    let plan, x, z;
    if (typeof a === 'number') { plan = ensurePlan(); x = a; z = b; }
    else { plan = a || ensurePlan(); x = b; z = c; }
    if (!plan || !plan.districts.length) return null;
    let best = null, bestScore = Infinity;
    for (const d of plan.districts) {
      const dx = x - d.x, dz = z - d.z;
      const score = Math.sqrt(dx * dx + dz * dz) / d.radius;
      if (score < bestScore) { bestScore = score; best = d; }
    }
    return best;
  }

  function districtInfoAt(a, b, c) {
    const plan = typeof a === 'number' ? ensurePlan() : (a || ensurePlan());
    const x = typeof a === 'number' ? a : b;
    const z = typeof a === 'number' ? b : c;
    const d = getDistrictAt(plan, x, z);
    if (!d) return null;
    const dist = Math.sqrt((x - d.x) * (x - d.x) + (z - d.z) * (z - d.z));
    return {
      type: d.type, name: d.name,
      center: { x: d.x, z: d.z }, radius: d.radius,
      dist, inside: dist <= d.radius,
      color: d.signColor, district: d,
    };
  }

  /* ============================================================
     4) lotsFor: قطع البناء الجاهزة للدمج مع addBuilding
     ============================================================ */
  function rectOf(r) {
    if (r.minX != null) return r;
    return {
      minX: r.x - r.w / 2, maxX: r.x + r.w / 2,
      minZ: r.z - r.d / 2, maxZ: r.z + r.d / 2,
    };
  }
  function insideAnyRect(x, z, pad, rects) {
    for (const raw of rects) {
      const r = rectOf(raw);
      if (x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad) return true;
    }
    return false;
  }
  function overlapsAny(x, z, w, d, rects) {
    const minX = x - w / 2, maxX = x + w / 2, minZ = z - d / 2, maxZ = z + d / 2;
    for (const raw of rects) {
      const r = rectOf(raw);
      if (minX < r.maxX + 1 && maxX > r.minX - 1 && minZ < r.maxZ + 1 && maxZ > r.minZ - 1) return true;
    }
    return false;
  }

  /* ارتفاع القطعة: أعلى في مركز الحي، ويتناقص نحو الأطراف */
  function lotHeight(def, d, x, z, rng) {
    const dist = Math.sqrt((x - d.x) * (x - d.x) + (z - d.z) * (z - d.z));
    const t = clamp(1 - dist / d.radius, 0, 1);
    const base = def.h[0] + (def.h[1] - def.h[0]) * Math.pow(t, def.centerPow);
    return Math.max(2.2, base * range(rng, 0.72, 1.14));
  }

  function lotsFor(plan, opts) {
    opts = opts || {};
    if (!plan) return [];
    const theme = opts.theme || {};
    const colliders = opts.colliders || null;
    const rng = mulberry32(hashSeed(plan.seedBase + '|lots'));
    const flavor = flavorFor(plan.themeKey, theme);
    const limit = opts.limit != null ? opts.limit : plan.landLimit;
    const bounds = opts.bounds || DT_BOUNDS;
    const avoidRoad = opts.avoidRoad != null ? opts.avoidRoad : 8.6;
    const lots = [];

    for (let i = 0; i < bounds.length - 1; i += 2) {
      for (let j = 0; j < bounds.length - 1; j += 2) {
        const x0 = bounds[i], x1 = bounds[i + 1];
        const z0 = bounds[j], z1 = bounds[j + 1];
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (!inWorld(plan, cx, cz, limit, -2)) continue;

        const dc = getDistrictAt(plan, cx, cz);
        const cdef = dc.def;
        const nx = clamp(Math.round((x1 - x0) / cdef.lot), 1, 4);
        const nz = clamp(Math.round((z1 - z0) / cdef.lot), 1, 4);
        const lotW = (x1 - x0) / nx, lotD = (z1 - z0) / nz;

        for (let a = 0; a < nx; a++) {
          for (let b = 0; b < nz; b++) {
            const lx = x0 + lotW * (a + 0.5) + range(rng, -0.9, 0.9);
            const lz = z0 + lotD * (b + 0.5) + range(rng, -0.9, 0.9);
            if (!inWorld(plan, lx, lz, limit, -1)) continue;

            const d = getDistrictAt(plan, lx, lz);
            const def = d.def;
            /* الاحتمال يقل قليلًا عند أطراف الحي */
            const edge = 1 - clamp(Math.sqrt((lx - d.x) * (lx - d.x) + (lz - d.z) * (lz - d.z)) / d.radius, 0, 1);
            const prob = clamp(def.prob * (0.55 + 0.45 * edge), 0, 0.98);
            if (rng() > prob) continue;

            let w = Math.max(2.4, range(rng, lotW * def.fill[0], lotW * def.fill[1]));
            let dep = Math.max(2.4, range(rng, lotD * def.fill[0], lotD * def.fill[1]));

            /* أبقِ المبنى بعيدًا عن الطرق: اقصص الحجم على المساحة المتاحة */
            const avail = roadDistance(lx, lz) - avoidRoad;
            if (avail <= 1.2) continue;
            w = Math.min(w, 2 * avail);
            dep = Math.min(dep, 2 * avail);
            if (w < 2.4 || dep < 2.4) continue;
            if (colliders && colliders.length && overlapsAny(lx, lz, w, dep, colliders)) continue;

            const h = lotHeight(def, d, lx, lz, rng) * flavor.heightScale;
            lots.push({
              x: lx, z: lz, w, d: dep, h,
              district: d.type, districtName: d.name,
              color: pick(rng, def.colors),
              rotY: rng() < 0.22 ? range(rng, -0.12, 0.12) : 0,
            });
          }
        }
      }
    }
    return lots;
  }

  /* ============================================================
     5) رسم الوجوه والأرضيات واللافتات على canvas
     ============================================================ */
  function dtCanvas(w, h, draw) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    return c;
  }

  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* واجهة مبنى: شبكة نوافذ مع بعضها مضاء + نسخة إضاءة (emissive) */
  function facadeTexture(THREE, def, flavor, rng) {
    const f = def.facade;
    let bg = f.bg;
    if (flavor.night) bg = mixHex(bg, '#0a0e18', 0.62);
    if (flavor.key === 'snow') bg = mixHex(bg, '#ffffff', 0.28);
    if (flavor.mode === 'desert') bg = mixHex(bg, '#e0b87c', 0.18);

    const cols = f.cols || 4, rows = f.floors || 5;
    const litProb = flavor.lit * (flavor.night ? 1 : 0.55);
    const litColors = flavor.night ? [flavor.accent, '#ffd27a', '#ffffff'] : ['#ffe9b0', '#ffd27a'];

    /* نولّد بيانات النوافذ مرة واحدة ونرسم بها الخريطتين (متطابقتان) */
    const wins = [];
    const mx = 10, my = 10, gapX = 6, gapY = 7;
    const cw = (128 - mx * 2 - (cols - 1) * gapX) / cols;
    const ch = (128 - my * 2 - (rows - 1) * gapY) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = rng() < litProb;
        wins.push({
          x: mx + c * (cw + gapX),
          y: my + r * (ch + gapY),
          w: cw, h: ch,
          lit,
          color: lit ? pick(rng, litColors) : shadeHex(pick(rng, f.win), flavor.night ? 0.45 : 0.9),
        });
      }
    }

    const mapC = dtCanvas(128, 128, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
      /* إطار علوي وسفلي */
      g.fillStyle = shadeHex(bg, 0.8);
      g.fillRect(0, 0, 128, 6); g.fillRect(0, 122, 128, 6);
      for (const w of wins) {
        g.fillStyle = w.color;
        g.fillRect(w.x, w.y, w.w, w.h);
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.fillRect(w.x + 1, w.y + 1, Math.max(1, w.w * 0.35), Math.max(1, w.h - 2));
      }
    });
    const emisC = dtCanvas(128, 128, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
      for (const w of wins) {
        if (!w.lit) continue;
        g.fillStyle = w.color;
        g.fillRect(w.x, w.y, w.w, w.h);
      }
    });

    const map = mapC ? new THREE.CanvasTexture(mapC) : null;
    const emis = emisC ? new THREE.CanvasTexture(emisC) : null;
    if (map) { map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; }
    if (emis) { emis.colorSpace = THREE.SRGBColorSpace; emis.wrapS = emis.wrapT = THREE.RepeatWrapping; }
    return { map, emis };
  }

  /* أرضية الحي: بقعة دائرية بلون الحي تتلاشى عند الحافة */
  function groundPatchTexture(THREE, color, rng) {
    const c = dtCanvas(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      const grd = g.createRadialGradient(64, 64, 6, 64, 64, 64);
      grd.addColorStop(0, hexA(color, 0.72));
      grd.addColorStop(0.65, hexA(color, 0.46));
      grd.addColorStop(1, hexA(color, 0));
      g.fillStyle = grd;
      g.beginPath(); g.arc(64, 64, 64, 0, DT_TAU); g.fill();
      /* بقع بناء/حصى خفيفة */
      for (let i = 0; i < 90; i++) {
        const a = rng() * DT_TAU, r = Math.sqrt(rng()) * 60;
        g.fillStyle = hexA(rng() < 0.5 ? shadeHex(color, 0.85) : shadeHex(color, 1.12), 0.18);
        g.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1 + rng() * 2, 1 + rng() * 2);
      }
    });
    if (!c) return null;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* لافتة اسم الحي: لوحة داكنة بإطار متوهج ونص عربي */
  function signTexture(THREE, name, color) {
    const c = dtCanvas(512, 128, (g) => {
      g.clearRect(0, 0, 512, 128);
      g.fillStyle = 'rgba(8,12,18,0.92)';
      rr(g, 6, 6, 500, 116, 22); g.fill();
      g.strokeStyle = color;
      g.lineWidth = 5;
      g.shadowColor = color;
      g.shadowBlur = 18;
      rr(g, 6, 6, 500, 116, 22); g.stroke();
      g.shadowBlur = 0;
      g.font = 'bold 54px Cairo, Tahoma, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.fillText(name, 256, 68);
    });
    if (!c) return null;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* لون أرضية الحي بحسب طابع العالم */
  function groundColorFor(d, flavor) {
    const isPark = d.type === 'park';
    let c = d.def.ground;
    if (flavor.tint) c = mixHex(c, flavor.tint, isPark ? 0.08 : 0.20);
    if (flavor.key === 'snow') c = mixHex(c, '#ffffff', isPark ? 0.20 : 0.40);
    if (flavor.night) c = mixHex(c, '#0a0f18', 0.55);
    return c;
  }

  /* لون الشجرة بحسب العالم */
  function treeColorFor(rng, flavor) {
    let c = pick(rng, DT_GREENS);
    if (flavor.key === 'snow') c = mixHex(c, '#ffffff', 0.55);
    if (flavor.mode === 'desert') c = mixHex(c, '#a3a04a', 0.35);
    if (flavor.night) c = mixHex(c, '#0d1a12', 0.45);
    return c;
  }

  /* ============================================================
     6) البناء بـ THREE / InstancedMesh
     ============================================================ */
  function resolveTHREE(opts) {
    if (opts && opts.THREE) return opts.THREE;
    if (typeof THREE !== 'undefined') return THREE;
    if (root.THREE) return root.THREE;
    return null;
  }
  function resolveScene(opts) {
    if (opts && opts.scene) return opts.scene;
    if (typeof state !== 'undefined' && state && state.scene) return state.scene;
    return null;
  }
  function resolveGroundY(opts) {
    if (opts && typeof opts.groundY === 'function') return opts.groundY;
    if (typeof groundY === 'function') return groundY;
    return () => 0;
  }

  /* مساعدة: InstancedMesh واحد من قائمة عناصر موحّدة */
  function mkInstanced(THREE, parent, geo, mat, items) {
    if (!items.length) return null;
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false; // تغطي العالم كله
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rot || 0, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      if (it.color != null) inst.setColorAt(i, col.set(it.color));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    parent.add(inst);
    return inst;
  }

  /* أرضيات الأحياء: أقراص شبه شفافة تتكوّن على التضاريس */
  function addGroundPatches(ctx) {
    const { THREE, group, plan, flavor, gy, rng } = ctx;
    for (const d of plan.districts) {
      const color = groundColorFor(d, flavor);
      const tex = groundPatchTexture(THREE, color, rng);
      const geo = new THREE.CircleGeometry(d.radius * 1.04, 52);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const wx = pos.getX(i) + d.x, wz = pos.getZ(i) + d.z;
        pos.setY(i, gy(wx, wz) + 0.030);
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        map: tex || null,
        color: tex ? 0xffffff : new THREE.Color(color),
        transparent: true,
        opacity: d.type === 'park' ? 0.68 : 0.60,
        depthWrite: false,
        roughness: 1, metalness: 0,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(d.x, 0, d.z);
      mesh.receiveShadow = true;
      mesh.name = 'district-ground-' + d.type;
      group.add(mesh);
    }
  }

  /* موضع نهائي للافتة: يتجنب الطرق والمباني (يُعاد استخدامه للديكور) */
  function signSpotFor(d, plan, rects) {
    for (const c of signCandidates(d, plan)) {
      if (roadDistance(c.x, c.z) < 9.5) continue;
      if (!inWorld(plan, c.x, c.z, plan.landLimit, 2)) continue;
      if (rects && rects.length && insideAnyRect(c.x, c.z, 2.2, rects)) continue;
      return { x: c.x, z: c.z };
    }
    return { x: d.signAt.x, z: d.signAt.z };
  }

  /* لافتات أسماء الأحياء: قاعدة + عمود + لوحة نصية */
  function addSigns(ctx) {
    const { THREE, group, plan, flavor, gy } = ctx;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x39424f, metalness: 0.6, roughness: 0.5 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.9 });
    const poleGeo = new THREE.CylinderGeometry(0.15, 0.22, 4.6, 8);
    const baseGeo = new THREE.CylinderGeometry(0.9, 1.1, 0.5, 10);

    for (const entry of (ctx.signSpots || plan.districts.map(d => ({ d, spot: d.signAt })))) {
      const d = entry.d;
      const spot = entry.spot;

      const g = new THREE.Group();
      const y = gy(spot.x, spot.z);
      g.position.set(spot.x, y, spot.z);
      g.rotation.y = Math.atan2(-spot.x, -spot.z); // اللوحة تواجه مركز العالم
      g.name = 'district-sign-' + d.type;

      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.25;
      base.castShadow = true;
      g.add(base);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.3;
      pole.castShadow = true;
      g.add(pole);

      const tex = signTexture(THREE, d.name, d.signColor);
      const boardMat = new THREE.MeshStandardMaterial({
        map: tex || null,
        color: tex ? 0xffffff : new THREE.Color(d.signColor),
        side: THREE.DoubleSide,
        emissive: 0xffffff,
        emissiveMap: tex || null,
        emissiveIntensity: flavor.night ? 1.1 : 0.25,
        transparent: !!tex,
        roughness: 0.6, metalness: 0.1,
      });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.85), boardMat);
      board.position.y = 5.15;
      board.castShadow = true;
      g.add(board);

      group.add(g);
    }
  }

  /* المباني: لكل نوع حي InstancedMesh بواجهته، والأسقف مشتركة */
  function addBuildings(ctx) {
    const { THREE, group, plan, lots, flavor, gy, rng } = ctx;
    const byType = new Map();
    for (const lot of lots) {
      const arr = byType.get(lot.district) || [];
      arr.push(lot);
      byType.set(lot.district, arr);
    }

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    unitBox.translate(0, 0.5, 0); // القاعدة عند y=0 لتسهيل الوضع على الأرض

    const roofItems = [];
    const antennaItems = [];
    const chimneyItems = [];

    for (const [type, arr] of byType) {
      const def = DISTRICT_TYPES[type];
      const fac = facadeTexture(THREE, def, flavor, rng);
      const mat = new THREE.MeshStandardMaterial({
        map: fac.map, emissiveMap: fac.emis, emissive: 0xffffff,
        emissiveIntensity: flavor.night ? 1.35 : 0.12,
        roughness: 0.82, metalness: def.facade.metal || 0.05,
      });
      const items = arr.map((lot) => {
        const y = gy(lot.x, lot.z);
        roofItems.push({
          x: lot.x, z: lot.z, y: y + lot.h, rot: lot.rotY || 0,
          sx: lot.w + 0.35, sy: 0.4, sz: lot.d + 0.35, color: def.roofColor,
        });
        if (type === 'downtown' && lot.h > 30 && rng() < 0.5) {
          antennaItems.push({ x: lot.x, z: lot.z, y: y + lot.h + 0.4, rot: 0, sx: 1, sy: range(rng, 3, 7), sz: 1 });
        }
        if (type === 'industrial' && rng() < 0.45) {
          chimneyItems.push({
            x: lot.x + range(rng, -lot.w * 0.3, lot.w * 0.3),
            z: lot.z + range(rng, -lot.d * 0.3, lot.d * 0.3),
            y: y + lot.h, rot: 0, sx: range(rng, 0.7, 1.3), sy: range(rng, 5, 12), sz: range(rng, 0.7, 1.3),
            color: pick(rng, ['#b9a58f', '#8d7a68', '#a8927a']),
          });
        }
        return {
          x: lot.x, y: y - 0.25, z: lot.z, rot: lot.rotY || 0,
          sx: lot.w, sy: lot.h + 0.25, sz: lot.d,
          color: mixHex(lot.color, '#ffffff', 0.45),
        };
      });
      const inst = mkInstanced(THREE, group, unitBox, mat, items);
      if (inst) inst.name = 'district-buildings-' + type;
    }

    /* الأسقف: InstancedMesh واحد لكل الأحياء */
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.05 });
    const roofs = mkInstanced(THREE, group, unitBox, roofMat, roofItems);
    if (roofs) roofs.name = 'district-roofs';

    /* الهوائيات فوق الأبراج */
    if (antennaItems.length) {
      const ag = new THREE.CylinderGeometry(0.06, 0.1, 1, 6);
      ag.translate(0, 0.5, 0);
      const am = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.8, roughness: 0.35 });
      mkInstanced(THREE, group, ag, am, antennaItems);
    }
    /* مداخن المصانع */
    if (chimneyItems.length) {
      const cg = new THREE.CylinderGeometry(0.85, 1, 1, 8);
      cg.translate(0, 0.5, 0);
      const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      mkInstanced(THREE, group, cg, cm, chimneyItems);
    }
  }

  /* نقطة حرة داخل حي للديكور: بعيدة عن الطرق والمباني */
  function findPropPoint(rng, d, opt) {
    const rects = opt.rects || [];
    for (let i = 0; i < 36; i++) {
      const a = rng() * DT_TAU;
      const r = Math.sqrt(rng()) * d.radius * 0.92;
      const x = d.x + Math.cos(a) * r, z = d.z + Math.sin(a) * r;
      if (roadDistance(x, z) < 9) continue;
      if (rects.length && insideAnyRect(x, z, 1.2, rects)) continue;
      if (!inWorld(opt.plan, x, z, opt.plan.landLimit, 4)) continue;
      return { x, z };
    }
    return null;
  }

  /* الديكورات: أشجار + حاويات الميناء + مظلات السوق */
  function addProps(ctx) {
    const { THREE, group, plan, lots, colliders, flavor, gy, rng } = ctx;
    /* ctx.rects يشمل المباني والتصادمات ومواضع اللافتات معًا */
    const rects = ctx.rects || [];
    if (!rects.length) {
      for (const lot of lots) rects.push({ x: lot.x, z: lot.z, w: lot.w, d: lot.d });
      if (colliders) for (const c of colliders) rects.push(c);
    }

    /* ---- الأشجار ---- */
    const trees = [];
    for (const d of plan.districts) {
      const n = Math.round((d.def.trees || 0) * (d.radius / 36));
      for (let i = 0; i < n; i++) {
        const p = findPropPoint(rng, d, { plan, rects });
        if (!p) continue;
        trees.push({ x: p.x, z: p.z, s: range(rng, 0.8, 1.4), c: treeColorFor(rng, flavor) });
      }
    }
    if (trees.length) {
      const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1, 6);
      trunkGeo.translate(0, 0.5, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.95 });
      mkInstanced(THREE, group, trunkGeo, trunkMat, trees.map(t => ({
        x: t.x, z: t.z, y: gy(t.x, t.z), rot: 0,
        sx: 0.8 * t.s, sy: 1.8 * t.s, sz: 0.8 * t.s,
      })));
      const leafGeo = new THREE.SphereGeometry(1, 7, 5);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      mkInstanced(THREE, group, leafGeo, leafMat, trees.map(t => ({
        x: t.x, z: t.z, y: gy(t.x, t.z) + 1.8 * t.s + 0.7 * t.s, rot: 0,
        sx: 1.25 * t.s, sy: 1.05 * t.s, sz: 1.25 * t.s, color: t.c,
      })));
    }

    /* ---- حاويات الميناء ---- */
    const containers = [];
    const port = plan.districts.find(d => d.type === 'port');
    if (port) {
      for (let i = 0; i < 26; i++) {
        const p = findPropPoint(rng, port, { plan, rects });
        if (!p) continue;
        const rot = rng() < 0.5 ? 0 : Math.PI / 2;
        const layers = 1 + Math.floor(rng() * 3);
        for (let L = 0; L < layers; L++) {
          containers.push({
            x: p.x, z: p.z, y: gy(p.x, p.z) + L * 2.7, rot,
            sx: 6.2, sy: 2.6, sz: 2.6, color: pick(rng, DT_CONTAINERS),
          });
        }
      }
    }
    if (containers.length) {
      const cg = new THREE.BoxGeometry(1, 1, 1);
      cg.translate(0, 0.5, 0);
      const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.2 });
      mkInstanced(THREE, group, cg, cm, containers);
    }

    /* ---- مظلات السوق ---- */
    const awnings = [];
    const market = plan.districts.find(d => d.type === 'market');
    if (market) {
      for (let i = 0; i < 22; i++) {
        const p = findPropPoint(rng, market, { plan, rects });
        if (!p) continue;
        awnings.push({
          x: p.x, z: p.z, y: gy(p.x, p.z) + 2.4,
          rot: rng() < 0.5 ? 0 : Math.PI / 2,
          sx: range(rng, 3.4, 4.8), sy: 0.18, sz: range(rng, 2.6, 3.6),
          color: pick(rng, DT_AWNING),
        });
      }
    }
    if (awnings.length) {
      const ag = new THREE.BoxGeometry(1, 1, 1);
      ag.translate(0, 0.5, 0);
      const am = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
      mkInstanced(THREE, group, ag, am, awnings);
    }
  }

  /* ============================================================
     7) build / decorate
     ============================================================ */
  function build(opts) {
    opts = opts || {};
    const THREE = resolveTHREE(opts);
    if (!THREE) throw new Error('OWGDistricts.build: THREE غير متاح (مرّر opts.THREE)');
    const scene = resolveScene(opts);
    if (!scene) throw new Error('OWGDistricts.build: لا يوجد مشهد (مرّر opts.scene)');

    const themeKey = opts.themeKey || (typeof state !== 'undefined' ? state.themeKey : 'city');
    const theme = opts.theme || ((typeof THEMES !== 'undefined' && THEMES[themeKey]) || {});
    const gy = resolveGroundY(opts);
    const flavor = flavorFor(themeKey, theme);
    const plan = opts.plan || planFor(themeKey, theme, opts);
    const colliders = opts.colliders || (typeof state !== 'undefined' && state ? state.colliders : null);
    const avoid = opts.avoidExisting === false ? null : colliders;
    const lots = opts.lots || lotsFor(plan, { theme, colliders: avoid, bounds: opts.bounds });
    const rng = mulberry32(hashSeed(plan.seedBase + '|build'));
    const doBuildings = opts.buildings !== false;

    const group = new THREE.Group();
    group.name = 'OWG-districts';
    scene.add(group);

    /* المستطيلات التي يجب ألا يدخلها الديكور */
    const rects = [];
    for (const lot of lots) rects.push({ x: lot.x, z: lot.z, w: lot.w, d: lot.d });
    if (colliders) for (const c of colliders) rects.push(c);

    /* نحدد مواضع اللافتات أولًا ثم نمنع الأشجار والديكور من تغطيتها */
    const signSpots = plan.districts.map(d => ({ d, spot: signSpotFor(d, plan, rects) }));
    for (const s of signSpots) rects.push({ x: s.spot.x, z: s.spot.z, w: 12, d: 5 });

    const ctx = { THREE, group, plan, lots, colliders, flavor, gy, rng, rects, signSpots };

    if (opts.ground !== false) addGroundPatches(ctx);
    if (opts.signs !== false) addSigns(ctx);
    if (doBuildings) addBuildings(ctx);
    if (opts.props !== false) addProps(ctx);

    /* تصادمات مباني الأحياء (الوضع المستقل فقط) */
    if (doBuildings && colliders && opts.addColliders !== false) {
      for (const lot of lots) {
        colliders.push({
          minX: lot.x - lot.w / 2, maxX: lot.x + lot.w / 2,
          minZ: lot.z - lot.d / 2, maxZ: lot.z + lot.d / 2,
        });
      }
    }

    lastPlan = plan;

    return {
      plan, lots, group,
      getDistrictAt: (x, z) => getDistrictAt(plan, x, z),
      districtInfoAt: (x, z) => districtInfoAt(plan, x, z),
      /* تنظيف كامل قبل إعادة بناء العالم */
      dispose() {
        scene.remove(group);
        group.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
          mats.forEach((m) => {
            for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k]) m[k].dispose();
            m.dispose();
          });
        });
      },
    };
  }

  /* الوضع (أ): ديكور فقط بعد flushBuildings الحالي */
  function decorate(opts) {
    return build(Object.assign({}, opts, { buildings: false, addColliders: false }));
  }

  /* ============================================================
     8) التصدير
     ============================================================ */
  const api = {
    VERSION: DT_VERSION,
    TYPES: DISTRICT_TYPES,
    planFor,
    getDistrictAt,
    districtInfoAt,
    lotsFor,
    build,
    decorate,
    roadDistance,
    /* أدوات للاختبار والتشخيص فقط */
    debug: { hashSeed, mulberry32, DT_BOUNDS, DT_GRID },
  };
  root.OWGDistricts = api;

})(typeof window !== 'undefined' ? window : globalThis);
