/* ============================================================
   وكيل 22 — مولّد التضاريس الإجرائي متعدد الأوكتافات
   22-terrain-generator.js
   ------------------------------------------------------------
   الهدف: استبدال الأرض المسطّحة في index.html بتضاريس مبذّرة
   لكل نوع عالم، مع الحفاظ على التوقيع نفسه:

       groundY(x, z) -> number

   • مدن مسطحة (city / night / galaxy).
   • جزيرة بسواحل متعرجة ودلتا نهرية (island).
   • صحراء بكثبان ناعمة (desert).
   • كوكب بفوهات بركانية وقمم (planet / planet_lava).
   • غابة بتلال (jungle).
   • جليد بسهول وهضاب (snow / planet_ice).

   ------------------------------------------------------------
   الدمج مع index.html (بدون تعديله الآن):
   1) الصق هذا الملف داخل <script type="module"> بعد دالة
      groundY القديمة (نحو سطر 1392).
   2) استبدل جسم groundY القديمة بسطر واحد، أو احذف القديمة:
        function groundY(x, z){ return OWGTerrain.groundY(x, z); }
   3) لتوزيع الأشجار/المباني استفد من الميل عند البناء فقط:
        const info = OWGTerrain.sample(x, z);
        if (!info.buildable) continue;          // مبانٍ
        if (!info.plantable) continue;          // أشجار
      أو لمستطيل مبنى كامل:
        if (OWGTerrain.footprintSlope(x, z, w, d) > 0.14) continue;
   4) شبكة الأرض في buildWorld تستدعي groundY لكل رأس، فلا تحتاج
      تغييرًا. لتحسين حِدّة الفوهات يمكن رفع تقسيم PlaneGeometry
      من 48 إلى 72/96 (تكلفة بناء فقط، ليست لكل إطار).

   ------------------------------------------------------------
   التوافق:
   • التوقيع groundY(x,z) كما هو، وتُعاد نفس القيمة الرقمية.
   • المناطق المركزية تبقى مسطّحة حول الطرق والمباني والظهور، حتى
     لا تطفو السيارات أو تغرق المباني فوق الطرق المسطّحة.
   • THEMES و state يُقرآن فقط في جسر groundY/sample، والمولّد
     نفسه يعمل بمعزل عنهما: heightAt(x, z, themeKey, theme).
   • جزيرة: مستوى الماء في اللعبة -0.28، والساحل يبدأ خارج 145 مثل الأصل.
   • نقطة الظهور تُسطَّح إلى 0 داخل نصف قطر آمن لكل عالم.
   • لا imports ولا THREE ولا DOM — كله داخل IIFE.

   ------------------------------------------------------------
   الأداء:
   • 3–4 أوكتافات للارتفاع + 1–2 للتفاصيل، لا حلقات غير محدودة.
   • ذاكرة مؤقتة بارتفاع 0.25 م (Map رقمية) تُفرَّغ عند تبديل العالم.
   • الفوهات/القمم تُولَّد مرة واحدة لكل بذرة وتُفحص بحدود دائرية.
   • slopeAt/sample للبناء والتوزيع فقط؛ داخل animate استخدم
     groundY أو heightAt.
   ============================================================ */
(function (root) {
  'use strict';

  const TG_VERSION = '1.0.0';
  const TG_TAU = Math.PI * 2;
  const TG_GRID = [-120, -80, -40, 0, 40, 80, 120]; // مطابق لـ GRID في index.html
  const TG_WATER_Y = -0.28;                         // مستوى الماء في العالم الجزيرة
  const TG_SLOPE_LIMITS = Object.freeze({ building: 0.14, tree: 0.55, prop: 0.9 });

  /* ============================================================
     1) أدوات رياضية ومولّدات عشوائية مبذّرة
     ============================================================ */
  function tgClamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function tgLerp(a, b, t) { return a + (b - a) * t; }

  function tgSmoothstep(edge0, edge1, x) {
    if (edge0 === edge1) return x < edge0 ? 0 : 1;
    const t = tgClamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  /* سقف ناعم يضمن ألا يتجاوز الارتفاع maxHeight المعلن */
  function tgSoftCap(h, cap) {
    const knee = cap * 0.8;
    if (h <= knee) return h;
    const tail = cap * 0.2;
    return knee + tail * Math.tanh((h - knee) / tail);
  }

  function tgSquareDist(x, z) { return Math.max(Math.abs(x), Math.abs(z)); }

  function tgAngleDelta(a, b) {
    let d = (a - b) % TG_TAU;
    if (d > Math.PI) d -= TG_TAU;
    if (d < -Math.PI) d += TG_TAU;
    return d;
  }

  /* نفس خوارزمية FNV-1a + mulberry32 المستخدمة في index.html */
  function tgHashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function tgMulberry32(a) {
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ============================================================
     2) ضوضاء مبذّرة: Value Noise + Simplex 2D + fBm/Ridged
     ============================================================ */
  function tgHash2i(ix, iz, seed) {
    let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ (seed | 0);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function tgMakeValueNoise(seed) {
    return function (x, z) {
      const x0 = Math.floor(x), z0 = Math.floor(z);
      const fx = x - x0, fz = z - z0;
      // منحنى quintic: مشتقات أولى وثانية متصلة عند الحواف
      const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
      const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
      const n00 = tgHash2i(x0, z0, seed) / 4294967296;
      const n10 = tgHash2i(x0 + 1, z0, seed) / 4294967296;
      const n01 = tgHash2i(x0, z0 + 1, seed) / 4294967296;
      const n11 = tgHash2i(x0 + 1, z0 + 1, seed) / 4294967296;
      return tgLerp(tgLerp(n00, n10, u), tgLerp(n01, n11, u), v) * 2 - 1;
    };
  }

  function tgMakeSimplex(seed) {
    const rng = tgMulberry32(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    const grad = [
      [1, 1], [-1, 1], [1, -1], [-1, -1],
      [1, 0], [-1, 0], [0, 1], [0, -1]
    ];
    const F2 = 0.5 * (Math.sqrt(3) - 1);
    const G2 = (3 - Math.sqrt(3)) / 6;

    return function (xin, yin) {
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s), j = Math.floor(yin + s);
      const t = (i + j) * G2;
      const x0 = xin - (i - t), y0 = yin - (j - t);
      const i1 = x0 > y0 ? 1 : 0;
      const j1 = x0 > y0 ? 0 : 1;
      const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
      const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
      const ii = i & 255, jj = j & 255;

      let n0 = 0, n1 = 0, n2 = 0;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 > 0) {
        t0 *= t0;
        const g = grad[perm[ii + perm[jj]] & 7];
        n0 = t0 * t0 * (g[0] * x0 + g[1] * y0);
      }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 > 0) {
        t1 *= t1;
        const g = grad[perm[ii + i1 + perm[jj + j1]] & 7];
        n1 = t1 * t1 * (g[0] * x1 + g[1] * y1);
      }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 > 0) {
        t2 *= t2;
        const g = grad[perm[ii + 1 + perm[jj + 1]] & 7];
        n2 = t2 * t2 * (g[0] * x2 + g[1] * y2);
      }
      return 70 * (n0 + n1 + n2); // نحو -1..1
    };
  }

  function tgFbm(noise, x, z, octaves, lacunarity, gain) {
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(x * freq, z * freq);
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return norm ? sum / norm : 0;
  }

  function tgRidged(noise, x, z, octaves, lacunarity, gain) {
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    for (let o = 0; o < octaves; o++) {
      let n = 1 - Math.abs(noise(x * freq, z * freq));
      n *= n;
      sum += amp * n;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return norm ? sum / norm : 0;
  }

  function tgMakeBundle(seedKey) {
    const rng = tgMulberry32(tgHashSeed(seedKey));
    const nextSeed = function () { return Math.floor(rng() * 4294967296) >>> 0; };
    return {
      s1: tgMakeSimplex(nextSeed()),
      s2: tgMakeSimplex(nextSeed()),
      v1: tgMakeValueNoise(nextSeed()),
      v2: tgMakeValueNoise(nextSeed())
    };
  }

  /* ============================================================
     3) ملفات التضاريس لكل عالم
     ============================================================ */
  const TG_PROFILES = Object.freeze({
    urban: {
      kind: 'flat', label: 'مدن مسطحة', spawnFlat: 20, maxHeight: 0
    },
    island: {
      kind: 'island', label: 'جزيرة بسواحل ودلتا', spawnFlat: 18, maxHeight: 1.3,
      flatRadius: 145, coastRadius: 149.5, deltaAngle: 0.55
    },
    dunes: {
      kind: 'dunes', label: 'صحراء بكثبان ناعمة', spawnFlat: 20, maxHeight: 9.5,
      flatRadius: 128
    },
    hills: {
      kind: 'hills', label: 'غابة بتلال', spawnFlat: 20, maxHeight: 6.5,
      flatRadius: 134
    },
    snow: {
      kind: 'snow', label: 'جليد بسهول وهضاب', spawnFlat: 20, maxHeight: 6.5,
      flatRadius: 164
    },
    ice: {
      kind: 'snow', label: 'سهول جليدية وهضاب', spawnFlat: 20, maxHeight: 7.5,
      flatRadius: 134
    },
    craters: {
      kind: 'craters', label: 'كوكب بفوهات وقمم', spawnFlat: 22, maxHeight: 22,
      flatRadius: 134
    },
    lava: {
      kind: 'craters', label: 'كوكب حمم بركانية', spawnFlat: 22, maxHeight: 24,
      flatRadius: 134
    }
  });

  const TG_WORLD_PROFILE = Object.freeze({
    city: 'urban',
    night: 'urban',
    galaxy: 'urban',
    island: 'island',
    desert: 'dunes',
    jungle: 'hills',
    snow: 'snow',
    planet: 'craters',
    planet_ice: 'ice',
    planet_lava: 'lava'
  });

  const tgProfileOverrides = Object.create(null);

  function tgProfileFor(themeKey, theme) {
    if (themeKey && tgProfileOverrides[themeKey]) return tgProfileOverrides[themeKey];
    if (tgProfileOverrides['*']) return tgProfileOverrides['*'];
    if (themeKey && TG_WORLD_PROFILE[themeKey]) return TG_WORLD_PROFILE[themeKey];

    // عالم "custom": نحترم البيئة الأصلية التي اختارها اللاعب
    if (themeKey === 'custom' && typeof state !== 'undefined' && state &&
        state.customCfg && state.customCfg.biome && TG_WORLD_PROFILE[state.customCfg.biome]) {
      return TG_WORLD_PROFILE[state.customCfg.biome];
    }

    // عوالم مخصّصة أو مسجّلة عبر registerWorld: نستنتج من أعلام الثيم
    if (theme) {
      if (theme.water) return 'island';
      if (theme.space) {
        if (themeKey === 'planet_ice') return 'ice';
        if (themeKey === 'planet_lava') return 'lava';
        return 'craters';
      }
      if (theme.dunes) return 'dunes';
      if (theme.buildingMode === 'island') return 'hills';
    }
    return 'urban';
  }

  function tgSeedKey(themeKey, theme) {
    let worldSeed = '';
    if (typeof state !== 'undefined' && state && state.worldSeed != null) {
      worldSeed = String(state.worldSeed);
    }
    return worldSeed + '|' + (themeKey || 'city') + '|' +
      (theme && theme.name ? theme.name : '') + '|' +
      (theme && theme.ground != null ? String(theme.ground) : '');
  }

  /* ============================================================
     4) ملامح ثابتة لكل بذرة: فوهات، قمم بركانية
     ============================================================ */
  const tgFeatureCache = new Map();

  function tgFeatureSet(profileKey, seedKey) {
    const cacheKey = profileKey + '|' + seedKey;
    const hit = tgFeatureCache.get(cacheKey);
    if (hit) return hit;

    const profile = TG_PROFILES[profileKey] || TG_PROFILES.urban;
    const rng = tgMulberry32(tgHashSeed(cacheKey + '|features'));
    const out = { craters: [], peaks: [] };
    const isLava = profileKey === 'lava';

    if (profile.kind === 'craters') {
      const craterCount = isLava ? 15 : 11;
      for (let i = 0; i < craterCount; i++) {
        const a = rng() * TG_TAU;
        const dist = 138 + rng() * 62;
        const r = 9 + rng() * (isLava ? 22 : 18);
        out.craters.push({
          x: Math.cos(a) * dist,
          z: Math.sin(a) * dist,
          r: r,
          depth: r * (0.12 + rng() * 0.16) * (isLava ? 1.25 : 1),
          rim: r * (0.035 + rng() * 0.035),
          peak: rng() < 0.4 ? r * 0.10 : 0
        });
      }

      const peakCount = isLava ? 8 : 6;
      for (let i = 0; i < peakCount; i++) {
        const a = rng() * TG_TAU;
        const dist = 145 + rng() * 55;
        const r = 16 + rng() * 26;
        out.peaks.push({
          x: Math.cos(a) * dist,
          z: Math.sin(a) * dist,
          r: r,
          h: 4 + rng() * (isLava ? 11 : 9),
          crater: isLava ? 2 + rng() * 2 : 0
        });
      }
    }

    tgFeatureCache.set(cacheKey, out);
    if (tgFeatureCache.size > 64) {
      const first = tgFeatureCache.keys().next().value;
      tgFeatureCache.delete(first);
    }
    return out;
  }

  /* ============================================================
     5) سياق العالم + الذاكرة المؤقتة
     ============================================================ */
  const TG_Q = 4;              // 4 عينات لكل متر = دقة 0.25 م
  const TG_OFF = 1048576;
  const TG_SPAN = 2097152;
  const tgHeightCache = new Map();
  const TG_CACHE_LIMIT = 16384;
  let tgActiveCtx = null;
  let tgOverrideVersion = 0;

  function tgCacheKey(x, z) {
    return (Math.round(x * TG_Q) + TG_OFF) * TG_SPAN + (Math.round(z * TG_Q) + TG_OFF);
  }

  function tgContext(themeKey, theme) {
    const key = themeKey || ((typeof state !== 'undefined' && state && state.themeKey) ? state.themeKey : 'city');
    let th = theme;
    if (!th && typeof THEMES !== 'undefined' && THEMES[key]) th = THEMES[key];

    // مسار سريع لكل إطار: لا نبني مفتاحًا نصيًا إلا عند تغيّر العالم فعليًا
    const worldSeed = (typeof state !== 'undefined' && state && state.worldSeed != null) ? String(state.worldSeed) : '';
    const profileKey = tgProfileFor(key, th);
    if (tgActiveCtx &&
        tgActiveCtx.themeKey === key &&
        tgActiveCtx.themeRef === th &&
        tgActiveCtx.worldSeed === worldSeed &&
        tgActiveCtx.profileKey === profileKey &&
        tgActiveCtx.overrideVersion === tgOverrideVersion) {
      return tgActiveCtx;
    }

    const profile = TG_PROFILES[profileKey] || TG_PROFILES.urban;
    const spawn = (th && Array.isArray(th.spawn)) ? th.spawn : [0, 0];
    const seedKey = tgSeedKey(key, th);
    const sig = [
      key, seedKey, profileKey,
      Number(spawn[0]) || 0, Number(spawn[1]) || 0,
      th && th.buildingMode, th && th.water ? 1 : 0,
      th && th.dunes ? 1 : 0, th && th.space ? 1 : 0
    ].join('|');

    if (tgActiveCtx && tgActiveCtx.sig === sig) return tgActiveCtx;

    tgActiveCtx = {
      sig: sig,
      themeKey: key,
      themeRef: th,
      worldSeed: worldSeed,
      overrideVersion: tgOverrideVersion,
      profileKey: profileKey,
      profile: profile,
      spawn: [Number(spawn[0]) || 0, Number(spawn[1]) || 0],
      seedKey: seedKey,
      bundle: tgMakeBundle(seedKey + '|' + profileKey + '|noise'),
      features: tgFeatureSet(profileKey, seedKey)
    };
    tgHeightCache.clear();
    return tgActiveCtx;
  }

  function tgRoadMask(x, z) {
    // 0 فوق الطرق تمامًا (الطريق مستوى مسطّح عند y≈0) و1 بعيدًا عنها.
    // ملاحظة: كانت معكوسة (1 - smoothstep) فتُصفّر التضاريس خارج الطرق
    // بدل تصفيرها فوقها، وهو ما جعل تلال الغابة والثلج شبه معدومة.
    let d = Infinity;
    for (let i = 0; i < TG_GRID.length; i++) {
      const g = TG_GRID[i];
      d = Math.min(d, Math.abs(x - g), Math.abs(z - g));
    }
    return tgSmoothstep(7, 13, d);
  }

  function tgFlattenSpawn(h, x, z, spawn, radius) {
    const dx = x - spawn[0], dz = z - spawn[1];
    const r = radius || 18;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return h;
    const d = Math.sqrt(d2);
    return h * tgSmoothstep(r * 0.45, r, d);
  }

  /* ============================================================
     6) دوال الارتفاع لكل نمط
     ============================================================ */

  /* --- 6.1 الجزيرة: ساحل متعرج + دلتا نهرية وشعاب رملية --- */
  function tgIslandHeight(p, b, x, z) {
    const r = Math.sqrt(x * x + z * z);
    const a = Math.atan2(z, x);

    // تمويج الساحل مستمر حول الدائرة (ندخل بدائرة على سطح الضوضاء)
    const coastWobble = b.s1(Math.cos(a) * 1.6 + 11.2, Math.sin(a) * 1.6 - 7.4);
    const coast = p.coastRadius + coastWobble * 3.4;

    const shore = tgSmoothstep(p.flatRadius, coast, r);
    let h = -0.36 * shore;

    const deep = tgSmoothstep(coast, coast + 28, r);
    h -= 2.9 * deep;
    h += 0.10 * Math.sin(r * 0.22 + a * 3.0) * deep * (1 - deep);

    // دلتا: مروحة رملية عند مصب وهمي، مع قنوات متفرعة وشعاب
    const da = tgAngleDelta(a, p.deltaAngle);
    const fanA = tgSmoothstep(0.52, 0.06, Math.abs(da));
    const fanR = tgSmoothstep(coast - 2, coast + 6, r) * (1 - tgSmoothstep(coast + 24, coast + 42, r));
    const fan = fanA * fanR;
    if (fan > 0) {
      const channel = 0.5 + 0.5 * Math.sin(da * 20 + r * 0.12);
      h += fan * (1.18 + 0.24 * channel + 0.10 * b.s2(x * 0.05, z * 0.05));
      h -= fan * (1 - channel) * 0.34;
    }
    return h;
  }

  /* --- 6.2 الصحراء: كثبان طولية ناعمة تبدأ خارج المنطقة الآمنة --- */
  function tgDuneHeight(p, b, x, z) {
    const d = tgSquareDist(x, z);
    const t = tgSmoothstep(p.flatRadius, p.flatRadius + 22, d);
    if (t <= 0) return 0;

    const warp = tgFbm(b.s1, x * 0.013, z * 0.013, 3, 2.03, 0.5);
    const primary = Math.sin((x * 0.72 + z * 0.34) * 0.052 + warp * 2.1);
    const cross = Math.sin((x * 0.20 - z * 0.80) * 0.081 + warp * 1.2);
    const fine = tgFbm(b.v1, x * 0.038, z * 0.038, 3, 2.0, 0.5);
    const raw = 4.5 + 2.3 * primary + 1.0 * cross + 0.8 * fine;
    return t * Math.max(0.25, raw);
  }

  /* --- 6.3 الغابة: تلال منخفضة مع تسطيح ممرات الطرق --- */
  function tgHillHeight(p, b, x, z) {
    const d = tgSquareDist(x, z);
    const t = tgSmoothstep(p.flatRadius, p.flatRadius + 24, d);
    if (t <= 0) return 0;

    const base = tgFbm(b.s1, x * 0.012, z * 0.012, 4, 2.03, 0.5);
    const ridge = tgRidged(b.s2, x * 0.019, z * 0.019, 3, 2.0, 0.5);
    const detail = tgFbm(b.v1, x * 0.036, z * 0.036, 3, 2.0, 0.5);
    let h = t * (2.0 + 2.35 * (base * 0.5 + 0.5) + 1.25 * ridge + 0.3 * detail);
    h *= tgRoadMask(x, z); // صفر فوق الطرق المسطحة (y≈0) والارتفاع كامل بعيدًا عنها
    return h;
  }

  /* --- 6.4 الثلج: سهول متموّجة + هضاب مسطّحة القمم --- */
  function tgSnowHeight(p, b, x, z) {
    const d = tgSquareDist(x, z);
    const t = tgSmoothstep(p.flatRadius, p.flatRadius + 26, d);
    if (t <= 0) return 0;

    const broad = tgFbm(b.v1, x * 0.0085, z * 0.0085, 3, 2.0, 0.5);
    const plateau = tgSmoothstep(0.16, 0.44, broad);
    const rolling = tgFbm(b.s1, x * 0.021, z * 0.021, 4, 2.03, 0.5);
    const drift = 0.45 * Math.sin(x * 0.052 + z * 0.027 + broad * 2.6);
    let h = t * (0.55 + 0.75 * (rolling * 0.5 + 0.5) + plateau * 3.4 + 0.22 * drift);
    h *= tgRoadMask(x, z); // صفر فوق الطرق، كامل بعيدًا عنها
    return h;
  }

  /* --- 6.5 الفوهات والقمم البركانية --- */
  function tgCraterAt(c, x, z) {
    const dx = x - c.x, dz = z - c.z;
    const d2 = dx * dx + dz * dz;
    const maxR = c.r * 1.5;
    if (d2 > maxR * maxR) return 0;

    const u = Math.sqrt(d2) / c.r;
    let h = 0;
    if (u < 1) {
      h -= c.depth * (1 - u * u);
      h += c.peak * Math.exp(-Math.pow(u / 0.22, 2));
    }
    h += c.rim * Math.exp(-Math.pow((u - 1) / 0.18, 2));
    if (u > 1) h += c.rim * 0.22 * Math.exp(-Math.pow((u - 1) / 0.55, 2));
    return h;
  }

  function tgPeakAt(pk, x, z) {
    const dx = x - pk.x, dz = z - pk.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > pk.r * pk.r) return 0;
    const u = Math.sqrt(d2) / pk.r;
    let h = pk.h * Math.pow(1 - u, 1.6);
    h += pk.h * 0.25 * Math.exp(-Math.pow(u / 0.16, 2));
    if (pk.crater) h -= pk.crater * Math.exp(-Math.pow(u / 0.12, 2));
    return h;
  }

  function tgCraterHeight(p, b, f, x, z, profileKey) {
    const d = tgSquareDist(x, z);
    const t = tgSmoothstep(p.flatRadius, p.flatRadius + 16, d);
    if (t <= 0) return 0;

    const isLava = profileKey === 'lava';
    let h = t * 0.7;
    for (let i = 0; i < f.craters.length; i++) h += tgCraterAt(f.craters[i], x, z) * t;
    for (let i = 0; i < f.peaks.length; i++) h += tgPeakAt(f.peaks[i], x, z) * t;

    const ridge = tgRidged(b.s2, x * 0.014, z * 0.014, 4, 2.0, 0.5);
    h += t * (isLava ? 2.4 : 1.25) * ridge;
    h += t * 0.6 * tgFbm(b.s1, x * 0.026, z * 0.026, 3, 2.0, 0.5);
    return tgSoftCap(h, p.maxHeight);
  }

  function tgRawHeight(ctx, x, z) {
    const p = ctx.profile;
    const b = ctx.bundle;
    let h = 0;

    switch (p.kind) {
      case 'island':  h = tgIslandHeight(p, b, x, z); break;
      case 'dunes':   h = tgDuneHeight(p, b, x, z); break;
      case 'hills':   h = tgHillHeight(p, b, x, z); break;
      case 'snow':    h = tgSnowHeight(p, b, x, z); break;
      case 'craters': h = tgCraterHeight(p, b, ctx.features, x, z, ctx.profileKey); break;
      default:        h = 0;
    }

    if (!Number.isFinite(h)) h = 0;
    // تسطيح نقطة الظهور آخر خطوة: يضمن 0 عند نقطة البداية دائمًا
    return tgFlattenSpawn(h, x, z, ctx.spawn, p.spawnFlat || 18);
  }

  /* ============================================================
     7) الواجهة العامة
     ============================================================ */
  function heightAt(x, z, themeKey, theme) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
    const ctx = tgContext(themeKey, theme);
    const key = tgCacheKey(x, z);
    const hit = tgHeightCache.get(key);
    if (hit !== undefined) return hit;

    const h = tgRawHeight(ctx, x, z);
    if (tgHeightCache.size >= TG_CACHE_LIMIT) tgHeightCache.clear();
    tgHeightCache.set(key, h);
    return h;
  }

  function heightExact(x, z, themeKey, theme) {
    return tgRawHeight(tgContext(themeKey, theme), x, z);
  }

  /* التوقيع المتوافق مع اللعبة: groundY(x, z) -> number */
  function groundY(x, z) {
    let key = 'city', theme = null;
    if (typeof state !== 'undefined' && state && state.themeKey) {
      key = state.themeKey;
      if (typeof THEMES !== 'undefined' && THEMES[key]) theme = THEMES[key];
    }
    return heightAt(x, z, key, theme);
  }

  function tgSlopeCtx(ctx, x, z) {
    const e = 0.75;
    const hl = tgRawHeight(ctx, x - e, z);
    const hr = tgRawHeight(ctx, x + e, z);
    const hd = tgRawHeight(ctx, x, z - e);
    const hu = tgRawHeight(ctx, x, z + e);
    const dx = (hr - hl) / (2 * e);
    const dz = (hu - hd) / (2 * e);
    const slope = Math.sqrt(dx * dx + dz * dz);
    const inv = 1 / Math.sqrt(dx * dx + dz * dz + 1);
    return {
      slope: slope,
      slopeDeg: Math.atan(slope) * 180 / Math.PI,
      normalX: -dx * inv,
      normalY: inv,
      normalZ: -dz * inv
    };
  }

  function slopeAt(x, z, themeKey, theme) {
    const ctx = tgContext(themeKey, theme);
    const s = tgSlopeCtx(ctx, x, z);
    s.height = tgRawHeight(ctx, x, z);
    return s;
  }

  function sample(x, z, themeKey, theme) {
    const ctx = tgContext(themeKey, theme);
    const h = tgRawHeight(ctx, x, z);
    const s = tgSlopeCtx(ctx, x, z);
    return {
      x: x, z: z, height: h,
      slope: s.slope, slopeDeg: s.slopeDeg,
      normalX: s.normalX, normalY: s.normalY, normalZ: s.normalZ,
      maxHeight: ctx.profile.maxHeight,
      profile: ctx.profileKey,
      buildable: s.slope <= TG_SLOPE_LIMITS.building,
      plantable: s.slope <= TG_SLOPE_LIMITS.tree,
      underwater: ctx.profile.kind === 'island' && h < TG_WATER_Y
    };
  }

  function maxHeight(themeKey, theme) {
    return tgContext(themeKey, theme).profile.maxHeight;
  }

  function isBuildable(x, z, maxSlope, themeKey, theme) {
    const limit = maxSlope == null ? TG_SLOPE_LIMITS.building : maxSlope;
    return slopeAt(x, z, themeKey, theme).slope <= limit;
  }

  function isPlantable(x, z, maxSlope, themeKey, theme) {
    const limit = maxSlope == null ? TG_SLOPE_LIMITS.tree : maxSlope;
    return slopeAt(x, z, themeKey, theme).slope <= limit;
  }

  /* أقصى ميل على مستطيل مبنى (المركز + الأركان الأربعة) — للبناء فقط */
  function footprintSlope(x, z, w, d, themeKey, theme) {
    const ctx = tgContext(themeKey, theme);
    const hw = Math.abs(w || 0) * 0.5;
    const hd = Math.abs(d || 0) * 0.5;
    const pts = [[0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]];
    let maxSlope = 0;
    for (let i = 0; i < pts.length; i++) {
      const s = tgSlopeCtx(ctx, x + pts[i][0], z + pts[i][1]).slope;
      if (s > maxSlope) maxSlope = s;
    }
    return maxSlope;
  }

  function setProfile(themeKey, profileKey) {
    if (!TG_PROFILES[profileKey]) {
      throw new Error('OWGTerrain: profile غير معروف: ' + profileKey);
    }
    tgProfileOverrides[themeKey || '*'] = profileKey;
    tgOverrideVersion++;
    tgActiveCtx = null;
    tgHeightCache.clear();
  }

  function clearCache() {
    tgActiveCtx = null;
    tgHeightCache.clear();
  }

  function stats(themeKey, theme) {
    const ctx = tgContext(themeKey, theme);
    return {
      version: TG_VERSION,
      themeKey: ctx.themeKey,
      profile: ctx.profileKey,
      spawn: ctx.spawn.slice(),
      maxHeight: ctx.profile.maxHeight,
      seedKey: ctx.seedKey,
      cacheSize: tgHeightCache.size,
      craters: ctx.features.craters.length,
      peaks: ctx.features.peaks.length
    };
  }

  const api = {
    version: TG_VERSION,
    profiles: TG_PROFILES,
    slopeLimits: TG_SLOPE_LIMITS,
    profileFor: tgProfileFor,
    setProfile: setProfile,
    getProfile: function (themeKey, theme) { return tgContext(themeKey, theme).profileKey; },
    heightAt: heightAt,
    heightExact: heightExact,
    groundY: groundY,
    slopeAt: slopeAt,
    sample: sample,
    maxHeight: maxHeight,
    isBuildable: isBuildable,
    isPlantable: isPlantable,
    footprintSlope: footprintSlope,
    clearCache: clearCache,
    stats: stats
  };

  if (root) root.OWGTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis);
