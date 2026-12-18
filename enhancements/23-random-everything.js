/* ============================================================
   وكيل 23 — كل شيء عشوائي: المولّد الشامل الموسّع
   23-random-everything.js
   ------------------------------------------------------------
   الفكرة: بذرة واحدة = عالم كامل فريد وقابل للإعادة حرفيًا،
   وبذرة جديدة عند كل «عالم جديد» = عالم لا يتكرر أبدًا.

   ما يضيفه على المولّد الأساسي (12-random-generator.js):
   • أسماء مركّبة فريدة (لقب + مكان + قلب + ذيل + ختم رقمي).
   • لوحة ألوان كاملة: سماء (نهار/غروب/ليل/فجر)، أرض وحجارتها،
     طريق وأسقف، واجهات مباني متعددة، ملابس وجواهر وواجهة اللاعب.
   • ساعة ونهار وليل وشمس وطقس (11 نوعًا) وحرارة تقديرية.
   • كثافات: مبانٍ، مشاة، سيارات، كائنات، طيور، جواهر.
   • خلط أنواع المباني (مدينة/نيون/جزيرة/صحراء) والكائنات والطيور
     من الأنواع المدعومة فعليًا في index.html.
   • أماكن مميزة: 3–5 معالم بإحداثياتها وألوانها وأوصافها.
   • شخصية عشوائية من كل شخصيات index.html العشر.
   • جواهر: العدد والقيمة والندرة والشكل والألوان والتجمعات.
   • worldSignature(cfg): بصمة طويلة فريدة ثابتة للعالم.
   • regenerate(cfg): نفس البذرة = نفس العالم حرفيًا.
   • newWorld()/reroll(): إعادة توزيع بعشوائية جديدة، مع سجل
     تفرّد محلي (localStorage) يمنع تكرار أي اسم أو بصمة.

   الدمج مع index.html:
   • ملف مستقل تمامًا (IIFE) بلا imports، يعمل في المتصفح والعامل
     وفي Node عبر globalThis.
   • لا يعدّل index.html ولا يعرّف أسماء عالمية إلا OWGEverything
     (والجسور القديمة إن لم تكن موجودة أصلًا).
   • كل الحقول القديمة التي يقرأها makeTheme موجودة كما هي:
     name, seed, biome, hour, density, height, nature, traffic,
     creatures, gems, creatureKinds, flyerKinds, character.
   • الاستخدام:
       OWGEverything.randomWorldConfig()          // عالم جديد فريد
       OWGEverything.randomWorldConfig('بذرتي')   // نفس العالم دائمًا
       OWGEverything.newWorld({from:cfg, keep:['biome','character']})
       OWGEverything.worldSignature(cfg)
       OWGEverything.install({force:true})         // تجاوز النسخة القديمة
   ============================================================ */
(function (root) {
  'use strict';

  /* ============================================================
     1) المولّد المبذّر + أدوات عامة
     نفس خوارزمية index.html بالضبط (FNV-1a ثم mulberry32)
     حتى تتطابق العوالم بين الجلسات وبين الأجهزة.
     ============================================================ */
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

  // نهر عشوائي مستقل لكل مجموعة قرارات: تعديل مجال لا يغيّر بقية العالم.
  function stream(seed, salt) {
    return mulberry32(hashSeed(String(seed) + '|' + salt));
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function round(v, n) { const p = Math.pow(10, n == null ? 2 : n); return Math.round(v * p) / p; }
  function range(rng, a, b) { return a + rng() * (b - a); }
  function intIn(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }

  function pick(rng, arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(rng() * arr.length)];
  }

  function weighted(rng, weights) {
    const keys = Object.keys(weights).filter(function (k) { return weights[k] > 0; });
    if (!keys.length) return null;
    let total = 0;
    for (const k of keys) total += weights[k];
    let r = rng() * total;
    for (const k of keys) {
      r -= weights[k];
      if (r <= 0) return k;
    }
    return keys[keys.length - 1];
  }

  function shuffle(rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // اختيار عدة عناصر مختلفة من جدول أوزان (بدون تكرار).
  function pickDistinct(rng, weights, count) {
    const chosen = [];
    const pool = {};
    for (const k of Object.keys(weights)) pool[k] = weights[k];
    for (let i = 0; i < count; i++) {
      const k = weighted(rng, pool);
      if (!k) break;
      chosen.push(k);
      delete pool[k];
    }
    return chosen;
  }

  const RANDOM_WORDS = ['random', 'any', 'auto', 'عشوائي', 'عشوائية', 'أي', 'اي'];
  function isRandom(v) {
    return v == null || (typeof v === 'string' && RANDOM_WORDS.indexOf(v.trim().toLowerCase()) !== -1);
  }

  function clone(v) {
    if (Array.isArray(v)) return v.map(clone);
    if (v && typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v)) o[k] = clone(v[k]);
      return o;
    }
    return v;
  }

  // دمج متداخل مع الحفاظ على المصفوفات كما كتبها المستخدم.
  function merge(base, extra) {
    if (extra === undefined) return clone(base);
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return clone(extra);
    const out = (base && typeof base === 'object' && !Array.isArray(base)) ? clone(base) : {};
    for (const k of Object.keys(extra)) {
      const v = extra[k];
      if (v === undefined) continue;
      if (v && typeof v === 'object' && !Array.isArray(v) &&
          out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = merge(out[k], v);
      } else {
        out[k] = clone(v);
      }
    }
    return out;
  }

  function wrapHue(h) { return ((h % 360) + 360) % 360; }

  function hsl(h, s, l) {
    h = wrapHue(h);
    s = clamp(s, 0, 1);
    l = clamp(l, 0, 1);
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const to = function (v) { return Math.round((v + m) * 255).toString(16).padStart(2, '0'); };
    return '#' + to(r) + to(g) + to(b);
  }

  function hexToNum(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    return isFinite(n) ? n : 0x888888;
  }

  /* ============================================================
     2) البذور: بذرة جديدة دائمًا + سجل التفرّد
     ============================================================ */
  function seedKey(seed) {
    const s = seed == null ? '' : String(seed).trim();
    return s || 'world';
  }

  const GEN_KEY = 'owg_everything_generation';

  // بذرة جديدة مضمونة الاختلاف: عدّاد جيليّ محفوظ + ضجيج تشفيري.
  function freshSeed() {
    let ls = null;
    try { ls = root.localStorage; } catch (e) { ls = null; }
    let n = 0;
    if (ls) { try { n = parseInt(ls.getItem(GEN_KEY) || '0', 10) || 0; } catch (e) { n = 0; } }
    n += 1;
    if (ls) { try { ls.setItem(GEN_KEY, String(n)); } catch (e) { /* التخزين ممنوع */ } }
    const c = root.crypto || root.msCrypto;
    let noise;
    if (c && c.getRandomValues) {
      const a = new Uint32Array(2);
      c.getRandomValues(a);
      noise = a[0].toString(36) + a[1].toString(36);
    } else {
      noise = Math.floor(Math.random() * 4294967296).toString(36) + Date.now().toString(36);
    }
    return 'عالم-' + n.toString(36) + '-' + noise;
  }

  const REGISTRY_KEY = 'owg_everything_registry';
  const REGISTRY_CAP = 400;
  let registryCache = null;

  function loadRegistry() {
    if (registryCache) return registryCache;
    registryCache = { names: [], sigs: [] };
    try {
      const raw = root.localStorage && root.localStorage.getItem(REGISTRY_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.names) && Array.isArray(p.sigs)) {
          registryCache = {
            names: p.names.slice(-REGISTRY_CAP),
            sigs: p.sigs.slice(-REGISTRY_CAP)
          };
        }
      }
    } catch (e) { /* تجاهل: سجل الذاكرة يكفي */ }
    return registryCache;
  }

  function saveRegistry() {
    try {
      if (root.localStorage) root.localStorage.setItem(REGISTRY_KEY, JSON.stringify(registryCache));
    } catch (e) { /* التخزين ممنوع: يبقى السجل في الذاكرة */ }
  }

  function registryHas(name, sig) {
    const r = loadRegistry();
    return r.names.indexOf(name) !== -1 || r.sigs.indexOf(sig) !== -1;
  }

  function registryRemember(name, sig) {
    const r = loadRegistry();
    r.names.push(name);
    r.sigs.push(sig);
    while (r.names.length > REGISTRY_CAP) r.names.shift();
    while (r.sigs.length > REGISTRY_CAP) r.sigs.shift();
    saveRegistry();
  }

  function clearRegistry() {
    registryCache = { names: [], sigs: [] };
    try { if (root.localStorage) root.localStorage.removeItem(REGISTRY_KEY); } catch (e) { /* تجاهل */ }
  }

  function historySnapshot() {
    const r = loadRegistry();
    return { names: r.names.slice(), signatures: r.sigs.slice() };
  }

  /* ============================================================
     3) بنك العوالم — كل بيئة بخصائصها وأسمائها وأوقاتها وطقسها
     المفاتيح مطابقة لـ THEMES في index.html:
     city / night / island / desert / snow / jungle / galaxy / planet
     + planet_ice / planet_lava
     ============================================================ */
  const BIOMES = {
    city: {
      label: 'مدينة مشمسة', family: 'urban', buildingMode: 'city',
      urban: true, water: false, dunes: false, snowy: false, jungle: false, space: false,
      weight: 14, hue: 205,
      hours: [[6.5, 10.5], [10.5, 16], [17, 20.5]],
      weather: { clear: 5, partly: 3, cloudy: 2, rain: 1.4, fog: 0.8, storm: 0.3 },
      ground: { dog: 4, rabbit: 2, monkey: 0.35 },
      air: { bird: 4, parrot: 0.3 },
      landmarks: ['tower', 'market', 'park', 'plaza', 'fountain'],
      names: {
        places: ['مدينة', 'عاصمة', 'مملكة', 'حي'],
        cores: ['الشمس', 'البلور', 'الأحلام', 'الذهب', 'الفجر', 'النخيل', 'الظلال', 'الأسرار', 'الضوء', 'المرايا'],
        tails: ['المضيئة', 'المفقودة', 'السابعة', 'الهادئة', 'الذهبية', 'الحالمة', 'الكبرى', 'الأبدية']
      }
    },
    night: {
      label: 'مدينة نيون', family: 'urban', buildingMode: 'night',
      urban: true, water: false, dunes: false, snowy: false, jungle: false, space: false,
      weight: 14, hue: 282,
      hours: [[20.5, 24], [0, 3]],
      weather: { clear: 3, partly: 2, cloudy: 1, rain: 2, fog: 1.5, storm: 0.8 },
      ground: { robot: 4, dog: 2 },
      air: { bird: 3, parrot: 0.6 },
      landmarks: ['tower', 'market', 'plaza', 'observatory', 'fountain'],
      names: {
        places: ['مدينة', 'عاصمة', 'مملكة', 'برج'],
        cores: ['النيون', 'الليل', 'الأضواء', 'النجوم', 'الظلال', 'الفيروز', 'الكهرباء', 'العتمة', 'الألوان'],
        tails: ['المتوهجة', 'الأبدية', 'السرية', 'الباردة', 'الحالمة', 'الكهربائية', 'السابعة']
      }
    },
    island: {
      label: 'جزيرة استوائية', family: 'island', buildingMode: 'island',
      urban: false, water: true, dunes: false, snowy: false, jungle: false, space: false,
      weight: 12, hue: 174,
      hours: [[8, 12], [12, 17.5]],
      weather: { clear: 5, partly: 3, cloudy: 1.5, rain: 2.5, storm: 1, fog: 0.4 },
      ground: { turtle: 4, crab: 3, monkey: 1, rabbit: 0.5 },
      air: { parrot: 4, bird: 2 },
      landmarks: ['harbor', 'lighthouse', 'beach', 'temple'],
      names: {
        places: ['جزيرة', 'شاطئ', 'أرخبيل', 'مرسى'],
        cores: ['النخيل', 'المرجان', 'الكنوز', 'القمر', 'الأمواج', 'اللؤلؤ', 'الرياح', 'الأسرار', 'المحار', 'الشعاب'],
        tails: ['المفقودة', 'الذهبية', 'الهادئة', 'الاستوائية', 'الحالمة', 'البعيدة', 'الفيروزية']
      }
    },
    desert: {
      label: 'صحراء وكثبان', family: 'desert', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: false, jungle: false, space: false,
      weight: 12, hue: 32,
      hours: [[6, 9], [16.5, 20]],
      weather: { clear: 6, partly: 2, cloudy: 0.7, sandstorm: 2.2, fog: 0.2 },
      ground: { camel: 4, rabbit: 2, crab: 0.4 },
      air: { bird: 3, parrot: 0.2 },
      landmarks: ['oasis', 'pyramid', 'ruins', 'well'],
      names: {
        places: ['صحراء', 'واحة', 'مملكة', 'كثبان'],
        cores: ['الرمال', 'الأسرار', 'السراب', 'الغروب', 'الذهب', 'العواصف', 'الظلال', 'القوافل', 'النخيل', 'الشمس'],
        tails: ['الذهبية', 'المفقودة', 'الحارقة', 'الهادئة', 'السابعة', 'البعيدة', 'الغائمة']
      }
    },
    snow: {
      label: 'عالم ثلجي', family: 'snow', buildingMode: 'city',
      urban: true, water: false, dunes: false, snowy: true, jungle: false, space: false,
      weight: 10, hue: 200,
      hours: [[7, 12], [12, 16], [19, 22]],
      weather: { snow: 5, clear: 2, partly: 2, cloudy: 2, fog: 1.5, storm: 0.4 },
      ground: { penguin: 4, dog: 2, rabbit: 1 },
      air: { bird: 3 },
      landmarks: ['castle', 'iceLake', 'crystalCave'],
      names: {
        places: ['مدينة', 'مملكة', 'قلعة', 'سهول'],
        cores: ['الثلج', 'الجليد', 'الشفق', 'البلور', 'الصقيع', 'النجوم', 'الرياح', 'البياض', 'القمر'],
        tails: ['البيضاء', 'الباردة', 'الهادئة', 'الأبدية', 'المضيئة', 'البعيدة', 'الزرقاء']
      }
    },
    jungle: {
      label: 'غابة استوائية', family: 'jungle', buildingMode: 'island',
      urban: false, water: false, dunes: false, snowy: false, jungle: true, space: false,
      weight: 10, hue: 142,
      hours: [[6, 11], [11, 17]],
      weather: { clear: 2, partly: 2, cloudy: 3, rain: 4, fog: 2.5, storm: 1.2 },
      ground: { deer: 3, monkey: 4, turtle: 1, rabbit: 1 },
      air: { parrot: 5, bird: 2 },
      landmarks: ['waterfall', 'canopy', 'temple'],
      names: {
        places: ['غابة', 'وادي', 'أدغال', 'مملكة'],
        cores: ['الأمازون', 'الأشجار', 'الضباب', 'الزمرد', 'العجائب', 'الحيّات', 'المطر', 'السرخس', 'الطوطم'],
        tails: ['المفقودة', 'السرية', 'الخضراء', 'القديمة', 'الحالمة', 'العجيبة', 'الممطرة']
      }
    },
    galaxy: {
      label: 'مجرة نجوم', family: 'space', buildingMode: 'night',
      urban: true, water: false, dunes: false, snowy: false, jungle: false, space: true,
      weight: 7, hue: 258,
      hours: [[21, 24], [0, 4]],
      weather: { clear: 3, cloudy: 1, fog: 0.7, starfall: 4, aurora: 2.5 },
      ground: { robot: 4 },
      air: { bird: 3, parrot: 0.3 },
      landmarks: ['observatory', 'portal', 'station'],
      names: {
        places: ['مجرة', 'سماء', 'درب', 'سديم'],
        cores: ['النجوم', 'المدارات', 'السدم', 'الفراغ', 'الضوء', 'الأقمار', 'العواصف', 'الشهب', 'الغبار'],
        tails: ['البعيدة', 'الأبدية', 'الزرقاء', 'الغامضة', 'المضيئة', 'السابعة', 'الباردة']
      }
    },
    planet: {
      label: 'كوكب غيوم', family: 'planet', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: false, jungle: false, space: true,
      weight: 7, hue: 310,
      hours: [[8, 14], [15, 20]],
      weather: { clear: 2.5, cloudy: 3, rain: 1.2, fog: 1.2, starfall: 1, aurora: 2 },
      ground: { robot: 3, turtle: 2, crab: 1 },
      air: { bird: 3 },
      landmarks: ['crater', 'monolith', 'cloudSea', 'crystalField'],
      names: {
        places: ['كوكب', 'عالم', 'قمر', 'سماء'],
        cores: ['الغيوم', 'العجائب', 'الأقمار', 'الرياح', 'الأسرار', 'الألوان', 'الظلال', 'الحلقات', 'البخار'],
        tails: ['الأرجوانية', 'الغامضة', 'الحالمة', 'العجيبة', 'البعيدة', 'المتوهجة', 'العالية']
      }
    },
    planet_ice: {
      label: 'كوكب جليد', family: 'planet', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: true, jungle: false, space: true,
      weight: 5, hue: 190,
      hours: [[8, 14], [18, 23]],
      weather: { clear: 1.5, cloudy: 2, snow: 4, fog: 2, aurora: 3, storm: 0.4 },
      ground: { penguin: 4, robot: 2 },
      air: { bird: 2 },
      landmarks: ['iceLake', 'crystalCave', 'monolith', 'observatory'],
      names: {
        places: ['كوكب', 'قمر', 'سهول'],
        cores: ['الجليد', 'الصقيع', 'الشفق', 'البلور', 'النجوم', 'الأنهار'],
        tails: ['الأزرق', 'البارد', 'الهادئ', 'الأبدي', 'المضيء', 'المتجمد']
      }
    },
    planet_lava: {
      label: 'كوكب حمم', family: 'planet', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: false, jungle: false, space: true,
      weight: 5, hue: 12,
      hours: [[5, 8], [17, 23]],
      weather: { clear: 2.5, cloudy: 1.5, ash: 4, storm: 1.2, fog: 1 },
      ground: { robot: 3, crab: 2 },
      air: { bird: 2 },
      landmarks: ['volcano', 'lavaRiver', 'obsidian', 'crater'],
      names: {
        places: ['كوكب', 'عالم', 'أرض'],
        cores: ['الحمم', 'الرماد', 'النار', 'العواصف', 'الظلال', 'الفحم'],
        tails: ['الأحمر', 'الحارق', 'الغامض', 'الأبدي', 'المتوهج', 'الثائر']
      }
    }
  };

  const BIOME_KEYS = Object.keys(BIOMES);

  // أسماء بديلة مريحة للواجهة (عربي وإنجليزي).
  const BIOME_ALIASES = {
    city: 'city', urban: 'city', 'مدينة': 'city',
    night: 'night', neon: 'night', 'نيون': 'night', 'ليل': 'night',
    island: 'island', beach: 'island', 'جزيرة': 'island', 'شاطئ': 'island',
    desert: 'desert', sand: 'desert', 'صحراء': 'desert', 'واحة': 'desert',
    snow: 'snow', ice: 'snow', 'ثلج': 'snow', 'جليد': 'snow',
    jungle: 'jungle', forest: 'jungle', 'غابة': 'jungle',
    galaxy: 'galaxy', space: 'galaxy', 'مجرة': 'galaxy', 'فضاء': 'galaxy',
    planet: 'planet', planets: 'planet', 'كوكب': 'planet', 'كواكب': 'planet',
    planet_ice: 'planet_ice', ice_planet: 'planet_ice', 'كوكب_الجليد': 'planet_ice', 'كوكب_جليد': 'planet_ice',
    planet_lava: 'planet_lava', lava: 'planet_lava', 'كوكب_الحمم': 'planet_lava', 'كوكب_حمم': 'planet_lava'
  };

  const NAME_PREFIXES = ['أسطورة', 'حكاية', 'أطلال', 'بوابة', 'ذكرى', 'إرث'];

  /* ============================================================
     4) الشخصيات — كل شخصيات index.html العشر
     ============================================================ */
  const CHARACTERS = {
    hero: { name: 'المغامر', desc: 'متوازن في كل شيء', abilityName: 'مستكشف متوازن', shirt: 0xe0544b, pants: 0x2b3444, cap: 0xf5b942 },
    ninja: { name: 'نينجا الظل', desc: 'سريع كالظل بقفزة مزدوجة', abilityName: 'ظل مزدوج', shirt: 0x1f2937, pants: 0x111827, cap: 0x22d3ee },
    pyro: { name: 'محارب النار', desc: 'هالة نارية تزيد قوة ضرباته', abilityName: 'هالة النار', shirt: 0xdc2626, pants: 0x7f1d1d, cap: 0xf97316 },
    storm: { name: 'ساحر البرق', desc: 'عينان تشعان برقًا', abilityName: 'برق خاطف', shirt: 0x0ea5e9, pants: 0x0c4a6e, cap: 0x22d3ee },
    sage: { name: 'حكيم العصور', desc: 'درع حكمة يحمي ويهدي', abilityName: 'درع الحكمة', shirt: 0x7c3aed, pants: 0x312e81, cap: 0xfbbf24 },
    runner: { name: 'العدّاء الخارق', desc: 'سرعة جنونية على الأقدام وفي السيارة', abilityName: 'سرعة خارقة + تسارع سيارة', shirt: 0x22c55e, pants: 0x14532d, cap: 0x22c55e },
    acrobat: { name: 'البهلوان', desc: 'قفزة مزدوجة وقفزات عالية جدًا', abilityName: 'قفزة مزدوجة', shirt: 0xec4899, pants: 0x7e22ce, cap: 0xfacc15 },
    magnet: { name: 'السوبر مغناطيس', desc: 'يجذب الجواهر من مسافة بعيدة', abilityName: 'مغناطيس الجواهر', shirt: 0x3b82f6, pants: 0x1e3a8a, cap: 0x22d3ee },
    flyer: { name: 'الطائر الخارق', desc: 'ينزلق ويحلّق في الهواء بعباءته', abilityName: 'انزلاق هوائي', shirt: 0xdc2626, pants: 0x111827, cap: 0xdc2626 },
    night: { name: 'سيّد الليل', desc: 'يرى بوضوح في الظلام الدامس', abilityName: 'رؤية ليلية', shirt: 0x1f2937, pants: 0x111827, cap: 0x0f172a }
  };
  const CHARACTER_IDS = Object.keys(CHARACTERS);
  const CHARACTER_ALIASES = {
    'المغامر': 'hero', 'بطل': 'hero', 'البطل': 'hero',
    'نينجا': 'ninja', 'نينجا الظل': 'ninja', 'الظل': 'ninja',
    'محارب النار': 'pyro', 'النار': 'pyro',
    'ساحر البرق': 'storm', 'البرق': 'storm',
    'حكيم العصور': 'sage', 'الحكيم': 'sage',
    'العداء': 'runner', 'العدّاء': 'runner', 'العداء الخارق': 'runner', 'العدّاء الخارق': 'runner',
    'البهلوان': 'acrobat',
    'المغناطيس': 'magnet', 'السوبر مغناطيس': 'magnet',
    'الطائر': 'flyer', 'الطائر الخارق': 'flyer',
    'الليل': 'night', 'سيد الليل': 'night', 'سيّد الليل': 'night'
  };

  function normalizeCharacter(v) {
    if (isRandom(v)) return null;
    const raw = String(v).trim();
    const low = raw.toLowerCase();
    if (CHARACTERS[low]) return low;
    return CHARACTER_ALIASES[raw] || null;
  }

  function pickCharacter(seed) {
    return pick(stream(seed, 'character'), CHARACTER_IDS) || 'hero';
  }

  function normalizeBiome(v) {
    if (isRandom(v)) return null;
    const raw = String(v).trim();
    const low = raw.toLowerCase().replace(/\s+/g, '_');
    if (BIOMES[low]) return low;
    return BIOME_ALIASES[raw] || BIOME_ALIASES[low] || null;
  }

  function pickBiome(seed) {
    const weights = {};
    for (const k of BIOME_KEYS) weights[k] = BIOMES[k].weight;
    return weighted(stream(seed, 'biome'), weights) || 'city';
  }

  /* ============================================================
     5) الساعة والنهار والشمس
     ============================================================ */
  function normalizeHour(h) {
    h = Number(h);
    if (!isFinite(h)) return 12;
    h = ((h % 24) + 24) % 24;
    return round(h, 1);
  }

  function formatClock(h) {
    const total = Math.round(normalizeHour(h) * 60) % (24 * 60);
    const hh = Math.floor(total / 60), mm = total % 60;
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  function dayPart(h) {
    h = normalizeHour(h);
    if (h >= 5 && h < 7) return 'فجر';
    if (h >= 7 && h < 11) return 'صباح';
    if (h >= 11 && h < 14) return 'ظهر';
    if (h >= 14 && h < 17) return 'عصر';
    if (h >= 17 && h < 19.5) return 'غروب';
    return 'ليل';
  }

  function isNight(h) {
    h = normalizeHour(h);
    return h < 5.5 || h >= 19.2;
  }

  function pickHour(seed, biomeKey) {
    const info = BIOMES[biomeKey] || BIOMES.city;
    const rng = stream(seed, 'time|' + biomeKey);
    const w = pick(rng, info.hours) || [12, 12];
    return normalizeHour(range(rng, w[0], w[1]));
  }

  // موضع الشمس التقريبي بالدرجات (ارتفاع وأفق) لأي ساعة.
  function sunFor(hour) {
    const h = normalizeHour(hour);
    const elevation = Math.sin((h - 6) / 12 * Math.PI) * 72;
    return {
      elevation: round(elevation, 1),
      azimuth: round(((h - 6) / 12) * 180, 1),
      golden: (h > 5 && h < 7.5) || (h > 16.5 && h < 19.5),
      aboveHorizon: elevation > 0
    };
  }

  /* ============================================================
     6) الطقس والتفاصيل والحرارة
     ============================================================ */
  const WEATHERS = {
    clear: { label: 'صحو', icon: '☀', clouds: 0.08, rain: 0, snow: 0, fog: 0.02, wind: 0.25, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false, humidity: 0.18, visibility: 0.97 },
    partly: { label: 'غيوم متفرقة', icon: '⛅', clouds: 0.38, rain: 0, snow: 0, fog: 0.04, wind: 0.35, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false, humidity: 0.3, visibility: 0.92 },
    cloudy: { label: 'غائم', icon: '☁', clouds: 0.78, rain: 0.08, snow: 0, fog: 0.08, wind: 0.45, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false, humidity: 0.45, visibility: 0.85 },
    rain: { label: 'مطر', icon: '🌧', clouds: 0.82, rain: 0.65, snow: 0, fog: 0.12, wind: 0.55, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false, humidity: 0.78, visibility: 0.7 },
    storm: { label: 'عاصفة رعدية', icon: '⛈', clouds: 0.96, rain: 0.92, snow: 0, fog: 0.18, wind: 1.15, lightning: true, dust: 0, ash: 0, starfall: false, aurora: false, humidity: 0.85, visibility: 0.5 },
    snow: { label: 'ثلج متساقط', icon: '❄', clouds: 0.72, rain: 0, snow: 0.8, fog: 0.14, wind: 0.5, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false, humidity: 0.6, visibility: 0.6 },
    fog: { label: 'ضباب', icon: '🌫', clouds: 0.32, rain: 0, snow: 0, fog: 0.82, wind: 0.12, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false, humidity: 0.9, visibility: 0.25 },
    sandstorm: { label: 'عاصفة رملية', icon: '🌪', clouds: 0.45, rain: 0, snow: 0, fog: 0.2, wind: 1.3, lightning: false, dust: 0.9, ash: 0, starfall: false, aurora: false, humidity: 0.1, visibility: 0.3 },
    ash: { label: 'رماد بركاني', icon: '🌋', clouds: 0.58, rain: 0, snow: 0, fog: 0.16, wind: 0.8, lightning: false, dust: 0.35, ash: 0.8, starfall: false, aurora: false, humidity: 0.15, visibility: 0.45 },
    starfall: { label: 'وابل نجوم', icon: '🌠', clouds: 0.1, rain: 0, snow: 0, fog: 0.02, wind: 0.2, lightning: false, dust: 0, ash: 0, starfall: true, aurora: false, humidity: 0.1, visibility: 0.95 },
    aurora: { label: 'شفق قطبي', icon: '🌌', clouds: 0.2, rain: 0, snow: 0, fog: 0.05, wind: 0.3, lightning: false, dust: 0, ash: 0, starfall: false, aurora: true, humidity: 0.2, visibility: 0.9 }
  };

  function normalizeWeather(v) {
    if (!v) return null;
    const s = String(v).trim().toLowerCase();
    const aliases = {
      'صافي': 'clear', 'صحو': 'clear', 'مشمس': 'clear',
      'غائم': 'cloudy', 'غيوم': 'cloudy', 'مطر': 'rain', 'ممطر': 'rain',
      'عاصفة': 'storm', 'رعد': 'storm', 'ثلج': 'snow', 'ثلوج': 'snow',
      'ضباب': 'fog', 'رمل': 'sandstorm', 'عاصفة_رملية': 'sandstorm',
      'رماد': 'ash', 'نجوم': 'starfall', 'شفق': 'aurora'
    };
    if (WEATHERS[s]) return s;
    return aliases[s] || null;
  }

  function weatherWeights(biomeKey, hour) {
    const info = BIOMES[biomeKey] || BIOMES.city;
    const base = info.weather || { clear: 4, partly: 2 };
    const night = isNight(hour);
    const out = {};
    for (const k of Object.keys(base)) {
      let w = base[k];
      // النجوم والشفق لا يظهران بوضوح في عزّ النهار.
      if ((k === 'starfall' || k === 'aurora') && !night) w *= 0.15;
      if (k === 'snow') w *= (hour >= 5 && hour < 11) ? 1.2 : 1;
      if (k === 'rain' || k === 'storm') w *= (hour >= 14 && hour < 21) ? 1.15 : 1;
      if (w > 0) out[k] = w;
    }
    return out;
  }

  function makeWeather(rng, biomeKey, hour, forcedType) {
    const type = forcedType && WEATHERS[forcedType]
      ? forcedType
      : (weighted(rng, weatherWeights(biomeKey, hour)) || 'clear');
    const base = WEATHERS[type] || WEATHERS.clear;
    const power = Math.max(base.clouds, base.rain, base.snow, base.fog, base.dust, base.ash);
    const intensity = power > 0.1
      ? range(rng, Math.max(0.2, power * 0.62), Math.min(1, power * 1.25))
      : range(rng, 0.04, 0.16);
    return {
      type: type,
      label: base.label,
      icon: base.icon,
      intensity: round(intensity, 2),
      wind: round(clamp(base.wind + rng() * 0.3, 0, 1.6), 2),
      windDir: Math.round(range(rng, 0, 359)),
      clouds: round(clamp(base.clouds + rng() * 0.12, 0, 1), 2),
      rain: round(clamp(base.rain * (0.75 + rng() * 0.5), 0, 1), 2),
      snow: round(clamp(base.snow * (0.75 + rng() * 0.5), 0, 1), 2),
      fog: round(clamp(base.fog * (0.8 + rng() * 0.4), 0, 1), 2),
      dust: round(clamp(base.dust * (0.75 + rng() * 0.5), 0, 1), 2),
      ash: round(clamp(base.ash * (0.75 + rng() * 0.5), 0, 1), 2),
      humidity: round(clamp(base.humidity + rng() * 0.15, 0, 1), 2),
      visibility: round(clamp(base.visibility - rng() * 0.1, 0.05, 1), 2),
      lightning: !!base.lightning,
      starfall: !!base.starfall,
      aurora: !!base.aurora
    };
  }

  function makeDetails(weather, biomeKey, hour, rng) {
    const info = BIOMES[biomeKey] || BIOMES.city;
    const night = isNight(hour);
    const isNightBiome = info.buildingMode === 'night';
    const rain = weather.rain > 0.05;
    const snow = weather.snow > 0.05;
    return {
      clouds: weather.clouds > 0.14,
      cloudCover: weather.clouds,
      rain: rain,
      rainAmount: weather.rain,
      snow: snow,
      snowfall: snow,
      snowAmount: weather.snow,
      fog: weather.fog > 0.08,
      fogAmount: weather.fog,
      lightning: !!weather.lightning && rain,
      lights: (night || isNightBiome) && !info.jungle,
      neon: isNightBiome,
      fireflies: !!(night && (info.jungle || info.water || biomeKey === 'planet') && weather.rain < 0.45 && rng() < 0.75),
      shootingStars: !!(info.space && (weather.starfall || (weather.clouds < 0.3 && night))),
      aurora: !!(weather.aurora || (info.space && night && weather.clouds < 0.4 && rng() < 0.3)),
      dust: weather.dust > 0.05,
      dustAmount: weather.dust,
      ash: weather.ash > 0.05,
      ashAmount: weather.ash,
      embers: !!(biomeKey === 'planet_lava' && (weather.ash > 0.1 || rng() < 0.5)),
      leaves: !!(info.jungle && weather.wind > 0.4),
      bubbles: !!info.water,
      puddles: weather.rain > 0.3,
      rainbow: !!(rain && hour >= 6 && hour <= 18 && weather.clouds < 0.75),
      shadows: weather.clouds < 0.8,
      wind: weather.wind
    };
  }

  // حرارة تقريبية متناسقة مع البيئة والساعة والطقس.
  function temperatureFor(seed, biomeKey, hour, weatherType) {
    const rng = stream(seed, 'temp|' + biomeKey);
    const bases = { city: 24, night: 20, island: 30, desert: 38, snow: -6, jungle: 28, galaxy: 8, planet: 18, planet_ice: -30, planet_lava: 55 };
    const b = bases[biomeKey] == null ? 22 : bases[biomeKey];
    const dayShift = isNight(hour) ? -6 : 4;
    const weatherShift = {
      rain: -3, storm: -4, snow: -8, fog: -2, sandstorm: 5, ash: 8,
      clear: 2, aurora: -4, starfall: -2, partly: 1, cloudy: -1
    }[weatherType] || 0;
    return Math.round(b + dayShift + weatherShift + range(rng, -2, 2));
  }

  /* ============================================================
     7) الكائنات والطيور — الأنواع المدعومة فعليًا في makeCreature
     ============================================================ */
  const GROUND_KINDS = ['dog', 'robot', 'turtle', 'camel', 'penguin', 'deer', 'rabbit', 'monkey', 'crab'];
  const FLYER_KINDS = ['bird', 'parrot'];
  const CREATURE_LABELS = {
    dog: 'كلب', robot: 'روبوت', turtle: 'سلحفاة', camel: 'جمل', penguin: 'بطريق',
    deer: 'غزال', rabbit: 'أرنب', monkey: 'قرد', crab: 'سلطعون',
    bird: 'طائر', parrot: 'ببغاء'
  };
  const CREATURE_LABEL_ALIASES = {};
  for (const k of Object.keys(CREATURE_LABELS)) CREATURE_LABEL_ALIASES[CREATURE_LABELS[k]] = k;

  // يقبل معرفًا إنجليزيًا أو اسمًا عربيًا، ويرفض أي نوع غير مدعوم.
  function normalizeKinds(list, allowed) {
    if (!list) return [];
    if (typeof list === 'string') list = list.split(/[,،]/);
    if (!Array.isArray(list)) return [];
    const out = [];
    for (let v of list) {
      if (v == null) continue;
      v = String(v).trim();
      const low = v.toLowerCase();
      if (CREATURE_LABEL_ALIASES[v]) v = CREATURE_LABEL_ALIASES[v];
      else v = low;
      if (allowed.indexOf(v) !== -1 && out.indexOf(v) === -1) out.push(v);
    }
    return out;
  }

  function makeCreatureSet(seed, biomeKey) {
    const rng = stream(seed, 'creatures|' + biomeKey);
    const info = BIOMES[biomeKey] || BIOMES.city;
    const gCount = clamp(1 + (rng() < 0.72 ? 1 : 0) + (rng() < 0.22 ? 1 : 0), 1, 3);
    const aCount = clamp(1 + (rng() < 0.35 ? 1 : 0), 1, 2);
    const groundKinds = pickDistinct(rng, info.ground, gCount);
    const airKinds = pickDistinct(rng, info.air, aCount);
    const labels = function (kinds) {
      return kinds.map(function (k) { return CREATURE_LABELS[k] || k; });
    };
    return {
      creatureKinds: groundKinds,
      flyerKinds: airKinds,
      creatureLabels: labels(groundKinds),
      flyerLabels: labels(airKinds)
    };
  }

  /* ============================================================
     8) الأماكن المميزة (المعالم)
     ============================================================ */
  const LANDMARK_DEFS = {
    tower: { label: 'برج', icon: '🗼', desc: 'برج شاهق تتلألأ أطرافه في الأفق' },
    market: { label: 'سوق', icon: '🛍️', desc: 'أزقة تعبق بالبضائع والهمس والضوء' },
    park: { label: 'حديقة', icon: '🌳', desc: 'مساحات خضراء وممرات هادئة' },
    fountain: { label: 'نافورة', icon: '⛲', desc: 'ماء يرقص في قلب الساحة' },
    plaza: { label: 'ساحة', icon: '🎪', desc: 'ملتقى الحشود وعروض الشوارع' },
    harbor: { label: 'ميناء', icon: '⚓', desc: 'قوارب خشبية وأشرعة ملوّنة' },
    lighthouse: { label: 'منارة', icon: '🗼', desc: 'ضوء يهدي السفن ليلًا' },
    beach: { label: 'شاطئ', icon: '🏖️', desc: 'رمال ناعمة ومياه فيروزية' },
    oasis: { label: 'واحة', icon: '🌴', desc: 'نخيل وماء صافٍ وسط الرمال' },
    pyramid: { label: 'هرم', icon: '🔺', desc: 'بناء قديم يحرسه الغبار' },
    ruins: { label: 'أطلال', icon: '🏛️', desc: 'بقايا حضارة غارقة في الصمت' },
    well: { label: 'بئر', icon: '🕳️', desc: 'عمق قديم تنبثق منه الأسرار' },
    castle: { label: 'قلعة', icon: '🏰', desc: 'أسوار عالية وأبراج جليدية' },
    iceLake: { label: 'بحيرة جليد', icon: '🧊', desc: 'سطح أزرق ينعكس عليه الشفق' },
    crystalCave: { label: 'كهف بلور', icon: '💎', desc: 'بلورات تتوهج في العتمة' },
    waterfall: { label: 'شلال', icon: '💦', desc: 'ماء يهدر بين الصخور والسرخس' },
    canopy: { label: 'مظلة الأشجار', icon: '🌿', desc: 'سقف أخضر تحته حياة صاخبة' },
    temple: { label: 'معبد', icon: '🏯', desc: 'حجر قديم تلفّه الكروم' },
    observatory: { label: 'مرصد', icon: '🔭', desc: 'قبة تراقب النجوم' },
    portal: { label: 'بوابة', icon: '🌀', desc: 'شقّ في الفراغ يلمع بالطاقة' },
    station: { label: 'محطة', icon: '🛰️', desc: 'منصة عائمة بين المدارات' },
    crater: { label: 'فوهة', icon: '🕳️', desc: 'حلقة صخرية واسعة' },
    monolith: { label: 'مسلّة', icon: '🗿', desc: 'حجر غامض يقف ضد الجاذبية' },
    cloudSea: { label: 'بحر غيوم', icon: '☁️', desc: 'طبقة من السحب تعوم تحتها' },
    crystalField: { label: 'حقل بلور', icon: '💠', desc: 'أعمدة بلورية تنبت من الأرض' },
    volcano: { label: 'بركان', icon: '🌋', desc: 'جبل ينفث الرماد والجمر' },
    lavaRiver: { label: 'نهر حمم', icon: '🔥', desc: 'شريط برتقالي يشق الأرض' },
    obsidian: { label: 'سبج', icon: '⬛', desc: 'صخور زجاجية سوداء لامعة' }
  };

  function makeLandmarks(seed, biomeKey, bound) {
    const rng = stream(seed, 'landmarks|' + biomeKey);
    const info = BIOMES[biomeKey] || BIOMES.city;
    const pool = shuffle(rng, info.landmarks.slice());
    const count = clamp(3 + Math.floor(rng() * 3), 3, Math.min(5, pool.length));
    const out = [];
    for (let i = 0; i < count; i++) {
      const kind = pool[i];
      const def = LANDMARK_DEFS[kind] || LANDMARK_DEFS.tower;
      const core = pick(rng, info.names.cores) || 'الأسرار';
      let x = 0, z = 0, tries = 0;
      do {
        const ang = range(rng, 0, Math.PI * 2);
        const rad = range(rng, 26, Math.max(32, bound - 22));
        x = round(Math.cos(ang) * rad, 1);
        z = round(Math.sin(ang) * rad, 1);
        tries++;
      } while (tries < 14 && out.some(function (l) { return Math.hypot(l.x - x, l.z - z) < 34; }));
      out.push({
        id: kind + '-' + (i + 1),
        kind: kind,
        name: def.label + ' ' + core,
        icon: def.icon,
        desc: def.desc,
        x: x,
        z: z,
        radius: round(range(rng, 4, 9), 1),
        color: hsl(info.hue + range(rng, -30, 30), 0.75, 0.6)
      });
    }
    return out;
  }

  /* ============================================================
     9) المباني — خلط أنماط المدينة/النيون/الجزيرة/الصحراء
     ============================================================ */
  function makeBuildings(seed, biomeKey, hour) {
    const rng = stream(seed, 'buildings|' + biomeKey);
    const info = BIOMES[biomeKey] || BIOMES.city;
    const primary = info.buildingMode;
    const modes = ['city', 'night', 'island', 'desert'];
    const mix = {};
    mix[primary] = round(range(rng, 0.55, 0.75), 3);
    let remaining = 1 - mix[primary];
    const others = shuffle(rng, modes.filter(function (m) { return m !== primary; }));
    const nOthers = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < nOthers && i < others.length; i++) {
      const share = (i === nOthers - 1 || i === others.length - 1) ? remaining : remaining * range(rng, 0.35, 0.7);
      if (share > 0.01) mix[others[i]] = round(share, 3);
      remaining -= share;
      if (remaining <= 0.01) break;
    }
    const mixList = Object.keys(mix)
      .filter(function (k) { return mix[k] > 0.01; })
      .map(function (k) { return { mode: k, share: round(mix[k], 3) }; })
      .sort(function (a, b) { return b.share - a.share; });
    return {
      mode: primary,
      mix: mixList,
      styles: mixList.map(function (m) { return m.mode; }),
      floors: [2 + Math.floor(rng() * 3), 8 + Math.floor(rng() * 14)],
      neonChance: round(clamp((primary === 'night' ? 0.75 : 0.18) + rng() * 0.2, 0, 0.95), 2),
      maxHeight: round(range(rng, 1.1, 2.4) * (info.urban ? 1.25 : 0.8), 2),
      windowGlow: round(range(rng, 0.15, 0.75), 2),
      rooftopGarden: rng() < (info.jungle ? 0.7 : 0.25),
      hourShift: round(isNight(hour) ? range(rng, 0.4, 0.8) : range(rng, 0.05, 0.25), 2)
    };
  }

  /* ============================================================
     10) الألوان — سماء وأرض وواجهات وواجهة اللاعب
     ============================================================ */
  function makePalette(seed, biomeKey, hour) {
    const rng = stream(seed, 'palette|' + biomeKey);
    const info = BIOMES[biomeKey] || BIOMES.city;
    const hue = wrapHue(info.hue + range(rng, -18, 18));
    const night = isNight(hour) || info.buildingMode === 'night';
    const altHue = wrapHue(hue + pick(rng, [30, 45, 150, 180, 210, 330]));

    // السماء بأربع حالات، ثم الضباب وكوكبا الشمس والقمر.
    const sky = {
      day: hsl(hue, range(rng, 0.35, 0.62), range(rng, 0.55, 0.7)),
      dusk: hsl(hue + range(rng, 18, 40), range(rng, 0.55, 0.8), range(rng, 0.3, 0.44)),
      night: hsl(hue, range(rng, 0.45, 0.7), range(rng, 0.05, 0.1)),
      dawn: hsl(hue - range(rng, 10, 30), range(rng, 0.4, 0.65), range(rng, 0.4, 0.55)),
      fog: hsl(hue, range(rng, 0.2, 0.4), night ? range(rng, 0.08, 0.14) : range(rng, 0.55, 0.68)),
      sun: hsl(45 + range(rng, -8, 8), 0.95, 0.62),
      moon: hsl(210 + range(rng, -20, 20), 0.3, 0.86)
    };

    // الأرض: حجر أساس بحسب طبيعة البيئة + أربع حجرات تمويه.
    let gh = hue, gs = range(rng, 0.22, 0.4), gl = range(rng, 0.32, 0.48);
    if (info.water) { gh = range(rng, 30, 48); gs = range(rng, 0.45, 0.65); gl = range(rng, 0.6, 0.75); }
    else if (info.snowy) { gh = 198; gs = range(rng, 0.15, 0.35); gl = range(rng, 0.8, 0.9); }
    else if (info.dunes) { gh = range(rng, 26, 40); gs = range(rng, 0.4, 0.6); gl = range(rng, 0.52, 0.66); }
    else if (info.jungle) { gh = range(rng, 100, 150); gs = range(rng, 0.3, 0.5); gl = range(rng, 0.26, 0.38); }
    else if (info.space) { gh = hue; gs = range(rng, 0.2, 0.42); gl = range(rng, 0.07, 0.15); }
    const groundBase = hsl(gh, gs, gl);
    const specks = [];
    for (let i = 0; i < 4; i++) {
      specks.push(hsl(gh + range(rng, -14, 14), gs + range(rng, -0.1, 0.1), gl + range(rng, -0.07, 0.07)));
    }
    const ground = {
      base: groundBase,
      specks: specks,
      num: hexToNum(groundBase),
      hue: Math.round(wrapHue(gh)),
      sat: round(clamp(gs, 0, 1), 2),
      light: round(clamp(gl, 0, 1), 2)
    };

    const road = (info.space || night) ? hsl(hue, 0.18, range(rng, 0.1, 0.16)) : hsl(hue, 0.08, range(rng, 0.24, 0.32));
    const roof = hsl(hue, 0.18, night ? range(rng, 0.08, 0.14) : range(rng, 0.32, 0.44));

    // واجهة اللاعب: لونان أساسيان + الذهبي والسماوي والوردي.
    const accent = hsl(hue, 0.82, 0.58);
    const accent2 = hsl(altHue, 0.78, 0.62);
    const gold = hsl(42 + range(rng, -7, 7), 0.9, 0.58);
    const cyan = hsl(188 + range(rng, -8, 8), 0.85, 0.58);
    const pink = hsl(330 + range(rng, -8, 8), 0.8, 0.62);
    const ui = {
      accent: accent,
      accent2: accent2,
      gold: gold,
      cyan: cyan,
      pink: pink,
      success: '#34d399',
      warning: '#fbbf24',
      danger: '#fb7185',
      bg: hsl(hue, 0.42, 0.035),
      panel: hsl(hue, 0.3, 0.08),
      text: '#f8fafc',
      muted: '#94a3b8',
      glow: accent + '99',
      gradient: 'linear-gradient(135deg, ' + accent + ' 0%, ' + accent2 + ' 55%, ' + gold + ' 100%)',
      cssVars: { '--accent': accent, '--accent2': accent2, '--gold': gold, '--cyan': cyan, '--pink': pink }
    };

    // واجهات المباني: 5–7 لوحات لكل عالم، بعضها نهاري وبعضها نيون.
    const facade = [];
    const nFacade = 5 + Math.floor(rng() * 3);
    for (let i = 0; i < nFacade; i++) {
      const fh = wrapHue(hue + range(rng, -24, 24) + i * pick(rng, [0, 8, -8, 14]));
      const dark = night || info.buildingMode === 'night' || rng() < (info.space ? 0.6 : 0.18);
      const win = [];
      for (let w = 0; w < 4; w++) {
        win.push(dark
          ? hsl(fh + range(rng, -25, 40), range(rng, 0.55, 0.9), range(rng, 0.25, 0.5))
          : hsl(200 + range(rng, -25, 25), range(rng, 0.3, 0.55), range(rng, 0.45, 0.7)));
      }
      facade.push({
        bg: dark ? hsl(fh, 0.35, range(rng, 0.07, 0.14)) : hsl(fh, 0.22, range(rng, 0.52, 0.68)),
        win: win,
        lit: round(dark ? range(rng, 0.45, 0.75) : range(rng, 0.08, 0.26), 2),
        metal: round(range(rng, 0.02, 0.5), 2),
        neon: dark && rng() < 0.8
      });
    }

    // ملابس المشاة + ألوان الجواهر.
    const shirts = [];
    for (let i = 0; i < 6; i++) {
      shirts.push(hsl(hue + i * 57 + range(rng, -20, 20), range(rng, 0.6, 0.85), range(rng, 0.5, 0.62)));
    }
    const gemColors = [
      hsl(48 + range(rng, -6, 6), 0.95, 0.6),
      hsl(altHue, 0.85, 0.62),
      hsl(330 + range(rng, -10, 10), 0.8, 0.64)
    ];

    return {
      hue: Math.round(hue),
      altHue: Math.round(altHue),
      sky: sky,
      ground: ground,
      road: road,
      roof: roof,
      ui: ui,
      facade: facade,
      shirts: shirts,
      gems: gemColors
    };
  }

  /* ============================================================
     11) الجواهر
     ============================================================ */
  const GEM_RARITIES = [
    { id: 'common', label: 'عادية', value: 10, weight: 5, glow: 0.3 },
    { id: 'fine', label: 'جيدة', value: 20, weight: 4, glow: 0.5 },
    { id: 'rare', label: 'نادرة', value: 35, weight: 2.4, glow: 0.75 },
    { id: 'epic', label: 'ملحمية', value: 50, weight: 1, glow: 1 }
  ];
  const GEM_SHAPES = [
    { id: 'diamond', label: 'ماسة', icon: '◆' },
    { id: 'star', label: 'نجمة', icon: '★' },
    { id: 'heart', label: 'قلب', icon: '♥' },
    { id: 'crystal', label: 'بلورة', icon: '⬟' },
    { id: 'moon', label: 'هلال', icon: '☾' }
  ];

  function makeGems(seed, biomeKey, palette) {
    const rng = stream(seed, 'gems|' + biomeKey);
    const count = Number(weighted(rng, { 15: 2, 20: 3, 25: 3, 30: 2, 35: 1.2, 40: 1, 50: 0.35 })) || 25;
    const rarityWeights = {};
    for (const r of GEM_RARITIES) rarityWeights[r.id] = r.weight;
    const rarityId = weighted(rng, rarityWeights) || 'common';
    const rarity = GEM_RARITIES.find(function (r) { return r.id === rarityId; }) || GEM_RARITIES[0];
    const shape = pick(rng, GEM_SHAPES) || GEM_SHAPES[0];
    return {
      count: count,
      value: rarity.value,
      rarity: rarity.id,
      rarityLabel: rarity.label,
      shape: shape.id,
      shapeLabel: shape.label,
      icon: shape.icon,
      glow: round(rarity.glow * range(rng, 0.8, 1.2), 2),
      colors: palette.gems.slice(),
      clusters: 2 + Math.floor(rng() * 5)
    };
  }

  /* ============================================================
     12) الأسماء المركّبة
     ============================================================ */
  function generateName(seed, biomeKey) {
    const rng = stream(seed, 'name|' + biomeKey);
    const info = BIOMES[biomeKey] || BIOMES.city;
    const bank = info.names;
    const prefix = rng() < 0.18 ? pick(rng, NAME_PREFIXES) : null;
    const place = pick(rng, bank.places);
    const core = pick(rng, bank.cores);
    const tail = rng() < 0.62 ? pick(rng, bank.tails) : null;
    const seal = 10 + Math.floor(rng() * 990); // ختم رقمي 10..999
    const name = (prefix ? prefix + ' ' : '') + place + ' ' + core + (tail ? ' ' + tail : '') + ' ' + seal;
    return {
      name: name,
      parts: { prefix: prefix, place: place, core: core, tail: tail, seal: seal }
    };
  }

  function splitName(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    const last = words.length > 1 ? words[words.length - 1] : null;
    const seal = last && /^\d+$/.test(last) ? Number(last) : null;
    const rest = seal != null ? words.slice(0, -1) : words;
    return { prefix: null, place: rest[0] || '', core: rest.slice(1).join(' '), tail: null, seal: seal };
  }

  function makeSummary(cfg) {
    return [
      cfg.name,
      cfg.biomeLabel || cfg.biome,
      cfg.clock || formatClock(cfg.hour),
      cfg.weather && cfg.weather.label,
      cfg.characterName || cfg.character
    ].filter(Boolean).join(' • ');
  }

  /* ============================================================
     13) بناء العالم كاملًا من بذرة
     ============================================================ */
  function buildWorld(seed, biomeKey, characterId, opts) {
    opts = opts || {};
    const info = BIOMES[biomeKey] || BIOMES.city;
    const character = CHARACTERS[characterId] || CHARACTERS.hero;

    const nameInfo = (typeof opts.name === 'string' && opts.name.trim())
      ? { name: opts.name.trim(), parts: splitName(opts.name) }
      : generateName(seed, biomeKey);

    const hour = opts.hour != null ? normalizeHour(opts.hour) : pickHour(seed, biomeKey);
    const weather = makeWeather(stream(seed, 'weather|' + biomeKey + '|' + hour), biomeKey, hour, opts.weatherType);
    const details = makeDetails(weather, biomeKey, hour, stream(seed, 'details|' + biomeKey + '|' + weather.type));
    const palette = makePalette(seed, biomeKey, hour);
    const temperature = temperatureFor(seed, biomeKey, hour, weather.type);

    // الكثافات والحدود
    const stats = stream(seed, 'stats|' + biomeKey);
    const density = round(clamp(range(stats, 0.65, 1.45) * (info.urban ? 1.1 : 0.85), 0.35, 1.8), 2);
    const height = round(clamp(range(stats, 0.75, 1.45) * (info.urban ? 1.08 : 0.9), 0.55, 1.7), 2);
    const natureMul = info.jungle ? 1.55 : info.urban ? 0.55 : info.water ? 1.2 : info.space ? 0.42 : 1;
    const nature = round(clamp(range(stats, 0.55, 1.5) * natureMul, 0.15, 2.2), 2);
    const trafficMul = info.urban ? 1.28 : info.water ? 0.55 : info.space ? 0.5 : 0.72;
    const traffic = clamp(Math.round(range(stats, 4, 22) * trafficMul), 0, 28);
    const peds = clamp(Math.round(traffic * range(stats, 0.55, 1)), 0, 20);
    const parked = clamp(Math.round(traffic * range(stats, 0.5, 0.95)), 0, 20);
    const creatures = clamp(Math.round((5 + stats() * 21) * (info.jungle ? 1.25 : info.space ? 0.7 : 1)), 0, 40);
    const flyers = clamp(Math.round((3 + stats() * 10) * (info.space ? 1.2 : 1)), 0, 16);

    const bound = info.water ? 154 : 168;
    const spawnRng = stream(seed, 'spawn|' + biomeKey);
    const spawn = info.water
      ? [round(range(spawnRng, -8, 8), 1), 132]
      : [round(range(spawnRng, 4, 16), 1), round(range(spawnRng, 4, 16), 1)];

    // الجواهر والكائنات والمباني والمعالم والحركة
    const gemsInfo = makeGems(seed, biomeKey, palette);
    const zoo = makeCreatureSet(seed, biomeKey);
    const buildings = makeBuildings(seed, biomeKey, hour);
    const landmarks = makeLandmarks(seed, biomeKey, bound);
    const motionRng = stream(seed, 'motion|' + biomeKey);
    const motionBase = range(motionRng, 0.65, 1.45) * (info.space ? 0.9 : 1);
    const motion = {
      value: round(motionBase, 2),
      profile: {
        trafficSpeed: round(clamp(motionBase * range(motionRng, 0.8, 1.25) * (info.urban ? 1 : 0.7), 0.4, 1.8), 2),
        pedSpeed: round(clamp(motionBase * range(motionRng, 0.8, 1.2), 0.4, 1.6), 2),
        creatureSpeed: round(clamp(motionBase * range(motionRng, 0.75, 1.3), 0.4, 1.7), 2),
        birdSpeed: round(clamp(motionBase * range(motionRng, 0.9, 1.4), 0.5, 1.9), 2),
        wind: weather.wind,
        waves: info.water ? round(range(motionRng, 0.6, 1.4) * motionBase, 2) : 0,
        dayCycle: round(range(motionRng, 0.05, 0.16), 3)
      }
    };

    const env = {
      kind: biomeKey,
      family: info.family,
      label: info.label,
      themeKey: biomeKey,
      buildingMode: info.buildingMode,
      isNight: isNight(hour),
      isSpace: !!info.space,
      hasWater: !!info.water,
      hasDunes: !!info.dunes,
      hasSnow: !!info.snowy || weather.type === 'snow',
      hasFoliage: !!(info.jungle || info.water),
      lowGravity: !!info.space,
      gravity: info.space ? 0.62 : 1,
      weather: weather.type,
      lights: !!details.lights,
      temperature: temperature
    };

    // الوسوم والملخص
    const tags = ['عالم عشوائي', info.label, weather.label, character.name, dayPart(hour)];
    if (details.snow) tags.push('ثلج متساقط');
    if (details.rain) tags.push('مطر');
    if (details.neon) tags.push('نيون');
    if (details.shootingStars) tags.push('نجوم');
    if (details.aurora) tags.push('شفق');
    if (info.water) tags.push('بحر');
    if (info.space) tags.push('فضاء');
    if (landmarks.length) tags.push('معالم مميزة');
    tags.push('جواهر ' + gemsInfo.rarityLabel);

    const cfg = {
      version: 2,
      generator: 'OWG-Everything',
      name: nameInfo.name,
      nameParts: nameInfo.parts,
      seed: seed,
      seedHash: hashSeed(seed),
      biome: biomeKey,
      biomeLabel: info.label,
      biomeFamily: info.family,
      character: characterId,
      characterName: character.name,
      characterAbility: character.abilityName,
      characterDesc: character.desc,
      characterColors: { shirt: character.shirt, pants: character.pants, cap: character.cap },
      hour: hour,
      clock: formatClock(hour),
      dayPart: dayPart(hour),
      isNight: isNight(hour),
      sun: sunFor(hour),
      temperature: temperature,
      density: density,
      height: height,
      nature: nature,
      traffic: traffic,
      peds: peds,
      parked: parked,
      creatures: creatures,
      flyers: flyers,
      gems: gemsInfo.count,
      bound: bound,
      boundMode: info.water ? 'circle' : 'square',
      spawn: spawn,
      buildingMode: info.buildingMode,
      buildings: buildings,
      landmarks: landmarks,
      creatureKinds: zoo.creatureKinds,
      flyerKinds: zoo.flyerKinds,
      creatureLabels: zoo.creatureLabels,
      flyerLabels: zoo.flyerLabels,
      weather: weather,
      details: details,
      gemsInfo: gemsInfo,
      palette: palette,
      ui: palette.ui,
      facade: palette.facade[0],
      env: env,
      motion: motion.value,
      motionProfile: motion.profile,
      tags: tags.filter(function (v, i, a) { return a.indexOf(v) === i; }),
      summary: ''
    };
    cfg.summary = makeSummary(cfg);
    return cfg;
  }

  /* ============================================================
     14) حلّ الإعدادات: املأ «random» ودمج اختيارات المستخدم
     ============================================================ */
  function resolveRandomCfg(cfg) {
    if (cfg == null) cfg = {};
    if (typeof cfg === 'string' || typeof cfg === 'number') cfg = { seed: cfg };
    if (typeof cfg !== 'object' || Array.isArray(cfg)) cfg = {};

    const src = clone(cfg);
    const rawSeed = src.seed != null ? src.seed
      : src.worldSeed != null ? src.worldSeed
      : src.name != null ? src.name
      : 'world';
    const seed = seedKey(rawSeed);

    const biome = normalizeBiome(src.biome) || pickBiome(seed);
    const character = normalizeCharacter(src.character) || pickCharacter(seed);

    const opts = {};
    if (typeof src.name === 'string' && src.name.trim() && !isRandom(src.name)) opts.name = src.name.trim();
    if (src.hour != null && !isRandom(src.hour) && isFinite(Number(src.hour))) opts.hour = normalizeHour(src.hour);
    const forcedWeather = typeof src.weather === 'string'
      ? normalizeWeather(src.weather)
      : (src.weather && typeof src.weather === 'object' ? normalizeWeather(src.weather.type) : null);
    if (forcedWeather) opts.weatherType = forcedWeather;

    const out = buildWorld(seed, biome, character, opts);
    const generatedWeather = out.weather.type;

    for (const key of Object.keys(src)) {
      if (key === 'seed' || key === 'worldSeed' || key === 'biome' || key === 'character' || key === 'name' || key === 'hour') continue;
      if (isRandom(src[key])) continue;

      if (key === 'weather') {
        if (src.weather && typeof src.weather === 'object' && !Array.isArray(src.weather)) {
          const merged = merge(out.weather, src.weather);
          merged.type = normalizeWeather(merged.type) || out.weather.type;
          out.weather = merged;
        }
        continue;
      }

      if (key === 'creatureKinds' || key === 'flyerKinds' || key === 'creatureLabels' || key === 'flyerLabels') {
        if (key === 'creatureKinds' || key === 'flyerKinds') {
          const list = normalizeKinds(src[key], key === 'flyerKinds' ? FLYER_KINDS : GROUND_KINDS);
          if (list.length) {
            out[key] = list;
            out[key === 'flyerKinds' ? 'flyerLabels' : 'creatureLabels'] = list.map(function (k) { return CREATURE_LABELS[k] || k; });
          }
        }
        continue;
      }

      if (key === 'gems') {
        const n = Number(src.gems);
        if (isFinite(n)) out.gems = clamp(Math.round(n), 5, 60);
        continue;
      }

      if (key === 'density' || key === 'height' || key === 'nature' || key === 'traffic' ||
          key === 'peds' || key === 'parked' || key === 'creatures' || key === 'flyers') {
        const n = Number(src[key]);
        if (isFinite(n)) out[key] = n;
        continue;
      }

      if (out[key] && typeof out[key] === 'object' && !Array.isArray(out[key]) &&
          src[key] && typeof src[key] === 'object' && !Array.isArray(src[key])) {
        out[key] = merge(out[key], src[key]);
      } else {
        out[key] = clone(src[key]);
      }
    }

    // لو تغيّر الطقس يدويًا ولم تُمرَّر تفاصيل، أعد حساب التفاصيل.
    if (out.weather.type !== generatedWeather && src.details === undefined) {
      out.details = makeDetails(out.weather, out.biome, out.hour, stream(seed, 'details|' + out.biome + '|' + out.weather.type));
    }

    // الحقول المشتقة تبقى متسقة دائمًا.
    out.seed = seed;
    out.hour = normalizeHour(out.hour);
    out.clock = formatClock(out.hour);
    out.dayPart = dayPart(out.hour);
    out.isNight = isNight(out.hour);
    out.sun = sunFor(out.hour);
    if (out.env && typeof out.env === 'object') {
      out.env.isNight = out.isNight;
      if (out.weather && WEATHERS[out.weather.type]) out.env.weather = out.weather.type;
    }
    if (out.gemsInfo && typeof out.gemsInfo === 'object') out.gemsInfo.count = out.gems;
    if (src.ui === undefined && out.palette && out.palette.ui) out.ui = out.palette.ui;
    if (src.facade === undefined && out.palette && out.palette.facade && out.palette.facade[0]) out.facade = out.palette.facade[0];
    out.summary = makeSummary(out);
    return out;
  }

  /* ============================================================
     15) بصمة العالم worldSignature(cfg)
     ============================================================ */
  const SIGNATURE_KEYS = [
    'name', 'seed', 'biome', 'character', 'hour', 'density', 'height', 'nature',
    'traffic', 'peds', 'parked', 'creatures', 'flyers', 'gems', 'gemsInfo',
    'bound', 'spawn', 'buildings', 'landmarks', 'creatureKinds', 'flyerKinds',
    'weather', 'details', 'palette', 'env', 'motionProfile', 'temperature'
  ];

  function canonical(v) {
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().filter(function (k) { return k.charAt(0) !== '_'; }).map(function (k) {
        return JSON.stringify(k) + ':' + canonical(v[k]);
      }).join(',') + '}';
    }
    if (typeof v === 'number') return isFinite(v) ? String(Math.round(v * 10000) / 10000) : 'null';
    return JSON.stringify(v);
  }

  // بصمة طويلة (3 مقاطع) ثابتة: نفس الإعداد = نفس البصمة دائمًا.
  function worldSignature(cfg) {
    const r = resolveRandomCfg(cfg);
    const slim = {};
    for (const k of SIGNATURE_KEYS) if (r[k] !== undefined) slim[k] = r[k];
    const text = canonical(slim);
    const enc = function (n) { return n.toString(36).toUpperCase().padStart(7, '0'); };
    return 'OWG2-' + enc(hashSeed(text + '|OWG2-A')) + '-' + enc(hashSeed(text + '|OWG2-B')) + '-' + enc(hashSeed(text + '|OWG2-C')).slice(0, 4);
  }

  /* ============================================================
     16) التوليد: عالم جديد لا يتكرر / إعادة نفس العالم
     ============================================================ */
  let lastCfg = null;

  // عالم جديد ببذرة فريدة، مع سجل يمنع تكرار الاسم أو البصمة.
  function newWorld(opts) {
    opts = opts || {};
    const locked = {};
    if (opts.from && Array.isArray(opts.keep)) {
      for (const k of opts.keep) {
        if (k !== 'seed' && k !== 'worldSeed' && opts.from[k] !== undefined) locked[k] = opts.from[k];
      }
    }
    if (opts.locked && typeof opts.locked === 'object') {
      for (const k of Object.keys(opts.locked)) {
        if (k !== 'seed' && k !== 'worldSeed') locked[k] = opts.locked[k];
      }
    }
    let seed = (opts.seed != null && String(opts.seed).trim()) ? String(opts.seed) : freshSeed();
    for (let attempt = 0; attempt < 16; attempt++) {
      const cfg = resolveRandomCfg(Object.assign({ seed: seed }, locked));
      const sig = worldSignature(cfg);
      if (!registryHas(cfg.name, sig)) {
        registryRemember(cfg.name, sig);
        lastCfg = cfg;
        return cfg;
      }
      seed = seed + '~' + (attempt + 2); // ملح تفرّد داخلي
    }
    lastCfg = resolveRandomCfg(Object.assign({ seed: freshSeed() }, locked));
    return lastCfg;
  }

  // إعادة توزيع بعشوائية جديدة مع الاحتفاظ بما تختاره من العالم السابق.
  function reroll(opts) {
    opts = opts || {};
    const from = opts.from || lastCfg || null;
    const keep = Array.isArray(opts.keep) ? opts.keep : (opts.keep ? [opts.keep] : []);
    return newWorld({ from: from, keep: keep, seed: opts.seed });
  }

  // إعادة توليد نفس العالم حرفيًا من نفس الإعداد/البذرة.
  function regenerate(cfg) {
    const out = resolveRandomCfg(cfg);
    lastCfg = out;
    return out;
  }

  // الواجهة القديمة: بلا بذرة = عالم جديد فريد، وببذرة = نفس العالم دائمًا.
  function randomWorldConfig(seedStr) {
    if (seedStr == null || String(seedStr).trim() === '') return newWorld();
    const out = resolveRandomCfg({ seed: String(seedStr) });
    lastCfg = out;
    return out;
  }

  /* ============================================================
     17) التصدير بلا imports
     ============================================================ */
  const api = {
    version: 2,
    biomes: BIOME_KEYS.slice(),
    characters: CHARACTER_IDS.slice(),
    weathers: Object.keys(WEATHERS),
    creatureKinds: GROUND_KINDS.slice(),
    flyerKinds: FLYER_KINDS.slice(),
    randomWorldConfig: randomWorldConfig,
    resolveRandomCfg: resolveRandomCfg,
    worldSignature: worldSignature,
    regenerate: regenerate,
    newWorld: newWorld,
    reroll: reroll,
    history: historySnapshot,
    clearHistory: clearRegistry
  };

  // getter مريح: آخر عالم وُلّد في هذه الجلسة.
  Object.defineProperty(api, 'last', {
    enumerable: true,
    get: function () { return lastCfg; }
  });

  // جسر صريح يتجاوز النسخة القديمة عند الطلب.
  api.install = function (opts) {
    opts = opts || {};
    const force = !!opts.force;
    if (force || root.randomWorldConfig === undefined) root.randomWorldConfig = api.randomWorldConfig;
    if (force || root.resolveRandomCfg === undefined) root.resolveRandomCfg = api.resolveRandomCfg;
    if (force || root.worldSignature === undefined) root.worldSignature = api.worldSignature;
    return api;
  };

  root.OWGEverything = api;
  // جسور اختيارية لا تمسّ أي اسم موجود مسبقًا.
  if (root.randomWorldConfig === undefined) root.randomWorldConfig = api.randomWorldConfig;
  if (root.resolveRandomCfg === undefined) root.resolveRandomCfg = api.resolveRandomCfg;
  if (root.worldSignature === undefined) root.worldSignature = api.worldSignature;

})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
