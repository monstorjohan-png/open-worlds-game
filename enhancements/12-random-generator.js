/* ============================================================
   وكيل 12 — مولد العوالم العشوائية الشامل والمبذّر
   12-random-generator.js
   ------------------------------------------------------------
   الفكرة: بذرة واحدة (Seed) = عالم كامل قابل للإعادة حرفيًا.
   كل اختيار يمر عبر مولّد mulberry32 المبذّر، ولا نستخدم
   Math.random إلا عند توليد بذرة جديدة للمستخدم.

   الدمج مع index.html:
   • الصق الملف داخل <script type="module"> بعد الدوال القديمة.
   • لا يعرّف أي اسم في نطاق الوحدة (كله داخل IIFE) لذلك لا يتعارض
     مع hashSeed / mulberry32 / randomWorldConfig الموجودة.
   • استخدم: OWGRandom.randomWorldConfig('بذرتي')
           OWGRandom.resolveRandomCfg({seed:'بذرتي', biome:'random'})
           OWGRandom.worldSignature(cfg)
   • كما تُعرَّض الأسماء كخصائص على window إن لم تكن موجودة، للاختبار
     السريع من الـ console أو من أي سكربت خارجي.
   • الدوال جاهزة لاستبدال makeTheme/randomWorldConfig القديمة إن أردت
     لاحقًا: كل الحقول القديمة (name, seed, biome, hour, density,
     height, nature, traffic, creatures, gems, character) موجودة كما هي.
   ============================================================ */
(function (root) {
  'use strict';

  /* ============================================================
     1) المولّد المبذّر — نفس خوارزمية الملف الرئيسي بالضبط
     (FNV-1a ثم mulberry32) حتى تتطابق العوالم بين الجلسات.
     ============================================================ */
  function rwgHashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function rwgMulberry32(a) {
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // نهر عشوائي مستقل لكل مجموعة قرارات: تعديل مجال لا يغيّر بقية العالم.
  function rwgStream(seed, salt) {
    return rwgMulberry32(rwgHashSeed(String(seed) + '|' + salt));
  }

  function rwgSeedKey(seed) {
    const s = seed == null ? '' : String(seed).trim();
    return s || 'world';
  }

  function rwgFreshSeed() {
    const c = root.crypto || root.msCrypto;
    if (c && c.getRandomValues) {
      const a = new Uint32Array(2);
      c.getRandomValues(a);
      return 'عالم-' + a[0].toString(36) + a[1].toString(36);
    }
    return 'عالم-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);
  }

  function rwgClamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rwgRound(v, n) { const p = Math.pow(10, n == null ? 2 : n); return Math.round(v * p) / p; }
  function rwgRange(rng, a, b) { return a + rng() * (b - a); }
  function rwgInt(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }

  function rwgPick(rng, arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(rng() * arr.length)];
  }

  function rwgWeighted(rng, weights) {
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

  function rwgShuffle(rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  const RWG_RANDOM_WORDS = ['random', 'any', 'auto', 'عشوائي', 'عشوائية', 'أي'];
  function rwgIsRandom(v) {
    return v == null || (typeof v === 'string' && RWG_RANDOM_WORDS.indexOf(v.trim().toLowerCase()) !== -1);
  }

  function rwgDeepClone(v) {
    if (Array.isArray(v)) return v.map(rwgDeepClone);
    if (v && typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v)) o[k] = rwgDeepClone(v[k]);
      return o;
    }
    return v;
  }

  // دمج كائنات متداخل مع الحفاظ على الصفوف والمصفوفات كما كتبها المستخدم.
  function rwgMerge(base, extra) {
    if (extra === undefined) return rwgDeepClone(base);
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return rwgDeepClone(extra);
    const out = (base && typeof base === 'object' && !Array.isArray(base)) ? rwgDeepClone(base) : {};
    for (const k of Object.keys(extra)) {
      const v = extra[k];
      if (v === undefined) continue;
      if (v && typeof v === 'object' && !Array.isArray(v) &&
          out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = rwgMerge(out[k], v);
      } else {
        out[k] = rwgDeepClone(v);
      }
    }
    return out;
  }

  function rwgHslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = rwgClamp(s, 0, 1);
    l = rwgClamp(l, 0, 1);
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

  /* ============================================================
     2) بنك العوالم — أسماء عربية مركّبة وخصائص كل بيئة
     المفاتيح مطابقة لـ THEMES في index.html قدر الإمكان:
     city / night / island / desert / snow / jungle / galaxy / planet
     + planet_ice / planet_lava
     ============================================================ */
  const RWG_BIOMES = {
    city: {
      key: 'city', label: 'مدينة مشمسة', family: 'urban', buildingMode: 'city',
      urban: true, water: false, dunes: false, snowy: false, jungle: false, space: false, weight: 14
    },
    night: {
      key: 'night', label: 'مدينة نيون', family: 'urban', buildingMode: 'night',
      urban: true, water: false, dunes: false, snowy: false, jungle: false, space: false, weight: 14
    },
    island: {
      key: 'island', label: 'جزيرة استوائية', family: 'island', buildingMode: 'island',
      urban: false, water: true, dunes: false, snowy: false, jungle: false, space: false, weight: 12
    },
    desert: {
      key: 'desert', label: 'صحراء وكثبان', family: 'desert', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: false, jungle: false, space: false, weight: 12
    },
    snow: {
      key: 'snow', label: 'عالم ثلجي', family: 'snow', buildingMode: 'city',
      urban: true, water: false, dunes: false, snowy: true, jungle: false, space: false, weight: 10
    },
    jungle: {
      key: 'jungle', label: 'غابة استوائية', family: 'jungle', buildingMode: 'island',
      urban: false, water: false, dunes: false, snowy: false, jungle: true, space: false, weight: 10
    },
    galaxy: {
      key: 'galaxy', label: 'مجرة نجوم', family: 'space', buildingMode: 'night',
      urban: true, water: false, dunes: false, snowy: false, jungle: false, space: true, weight: 7
    },
    planet: {
      key: 'planet', label: 'كوكب غيوم', family: 'planet', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: false, jungle: false, space: true, weight: 7
    },
    planet_ice: {
      key: 'planet_ice', label: 'كوكب جليد', family: 'planet', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: true, jungle: false, space: true, weight: 5
    },
    planet_lava: {
      key: 'planet_lava', label: 'كوكب حمم', family: 'planet', buildingMode: 'desert',
      urban: false, water: false, dunes: true, snowy: false, jungle: false, space: true, weight: 5
    }
  };

  const RWG_BIOME_KEYS = Object.keys(RWG_BIOMES);

  // أسماء بديلة مريحة للواجهة (عربي وإنجليزي).
  const RWG_BIOME_ALIASES = {
    city: 'city', urban: 'city', 'مدينة': 'city',
    night: 'night', neon: 'night', 'نيون': 'night', 'ليل': 'night',
    island: 'island', beach: 'island', 'جزيرة': 'island', 'شاطئ': 'island',
    desert: 'desert', sand: 'desert', 'صحراء': 'desert', 'واحة': 'desert',
    snow: 'snow', ice: 'snow', 'ثلج': 'snow', 'جليد': 'snow',
    jungle: 'jungle', forest: 'jungle', 'غابة': 'jungle',
    galaxy: 'galaxy', space: 'galaxy', 'مجرة': 'galaxy', 'فضاء': 'galaxy',
    planet: 'planet', planets: 'planet', 'كوكب': 'planet', 'كواكب': 'planet',
    planet_ice: 'planet_ice', ice_planet: 'planet_ice', 'كوكب_الجليد': 'planet_ice',
    planet_lava: 'planet_lava', lava: 'planet_lava', 'كوكب_الحمم': 'planet_lava'
  };

  const RWG_NAME_BANK = {
    city: {
      places: ['مدينة', 'عاصمة', 'مملكة'],
      cores: ['الشمس', 'البلور', 'الأحلام', 'الذهب', 'الفجر', 'النخيل', 'الظلال', 'الأسرار', 'الضوء'],
      tails: ['المضيئة', 'المفقودة', 'السابعة', 'الهادئة', 'الذهبية', 'الحالمة']
    },
    night: {
      places: ['مدينة', 'عاصمة', 'مملكة'],
      cores: ['النيون', 'الليل', 'الأضواء', 'النجوم', 'الظلال', 'الفيروز'],
      tails: ['المتوهجة', 'الأبدية', 'السرية', 'الباردة', 'الحالمة']
    },
    island: {
      places: ['جزيرة', 'شاطئ', 'أرخبيل'],
      cores: ['النخيل', 'المرجان', 'الكنوز', 'القمر', 'الأمواج', 'اللؤلؤ', 'الرياح', 'الأسرار'],
      tails: ['المفقودة', 'الذهبية', 'الهادئة', 'الاستوائية', 'الحالمة', 'البعيدة']
    },
    desert: {
      places: ['صحراء', 'واحة', 'مملكة'],
      cores: ['الرمال', 'الأسرار', 'السراب', 'الغروب', 'الذهب', 'العواصف', 'الظلال'],
      tails: ['الذهبية', 'المفقودة', 'الحارقة', 'الهادئة', 'السابعة', 'البعيدة']
    },
    snow: {
      places: ['مدينة', 'مملكة', 'قلعة', 'سهول'],
      cores: ['الثلج', 'الجليد', 'الشفق', 'البلور', 'الصقيع', 'النجوم', 'الرياح'],
      tails: ['البيضاء', 'الباردة', 'الهادئة', 'الأبدية', 'المضيئة', 'البعيدة']
    },
    jungle: {
      places: ['غابة', 'وادي', 'أدغال', 'مملكة'],
      cores: ['الأمازون', 'الأشجار', 'الضباب', 'الزمرد', 'العجائب', 'الحيّات', 'المطر'],
      tails: ['المفقودة', 'السرية', 'الخضراء', 'القديمة', 'الحالمة', 'العجيبة']
    },
    galaxy: {
      places: ['مجرة', 'سماء', 'درب'],
      cores: ['النجوم', 'المدارات', 'السدم', 'الفراغ', 'الضوء', 'الأقمار', 'العواصف'],
      tails: ['البعيدة', 'الأبدية', 'الزرقاء', 'الغامضة', 'المضيئة', 'السابعة']
    },
    planet: {
      places: ['كوكب', 'عالم', 'قمر'],
      cores: ['الغيوم', 'العجائب', 'الأقمار', 'الرياح', 'الأسرار', 'الألوان', 'الظلال'],
      tails: ['الأرجوانية', 'الغامضة', 'الحالمة', 'العجيبة', 'البعيدة', 'المتوهجة']
    },
    planet_ice: {
      places: ['كوكب', 'قمر', 'سهول'],
      cores: ['الجليد', 'الصقيع', 'الشفق', 'البلور', 'النجوم'],
      tails: ['الأزرق', 'البارد', 'الهادئ', 'الأبدي', 'المضيء']
    },
    planet_lava: {
      places: ['كوكب', 'عالم', 'أرض'],
      cores: ['الحمم', 'الرماد', 'النار', 'العواصف', 'الظلال'],
      tails: ['الأحمر', 'الحارق', 'الغامض', 'الأبدي', 'المتوهج']
    }
  };

  const RWG_CHARACTERS = [
    { id: 'hero', name: 'المغامر', ability: 'متوازن في كل شيء' },
    { id: 'runner', name: 'العدّاء الخارق', ability: 'سرعة خارقة' },
    { id: 'acrobat', name: 'البهلوان', ability: 'قفزة مزدوجة' },
    { id: 'magnet', name: 'السوبر مغناطيس', ability: 'جذب الجواهر' },
    { id: 'flyer', name: 'الطائر الخارق', ability: 'انزلاق هوائي' },
    { id: 'night', name: 'سيّد الليل', ability: 'رؤية ليلية' }
  ];
  const RWG_CHARACTER_IDS = RWG_CHARACTERS.map(function (c) { return c.id; });
  const RWG_CHARACTER_ALIASES = {
    hero: 'hero', 'المغامر': 'hero', 'بطل': 'hero',
    runner: 'runner', 'العداء': 'runner', 'العدّاء': 'runner',
    acrobat: 'acrobat', 'البهلوان': 'acrobat',
    magnet: 'magnet', 'المغناطيس': 'magnet',
    flyer: 'flyer', 'الطائر': 'flyer',
    night: 'night', 'الليل': 'night'
  };

  /* ============================================================
     3) الساعة والنهار — نوافذ زمنية مناسبة لكل بيئة
     ============================================================ */
  const RWG_HOUR_WINDOWS = {
    city: [[7, 16], [17.5, 20.5]],
    night: [[20, 24], [0, 2.5]],
    island: [[10, 16]],
    desert: [[16, 19.5], [6, 8]],
    snow: [[8, 15]],
    jungle: [[6.5, 16]],
    galaxy: [[21, 24], [0, 3]],
    planet: [[9, 19]],
    planet_ice: [[8, 14], [19, 23]],
    planet_lava: [[17, 23], [5, 7]]
  };

  function rwgNormalizeHour(h) {
    h = Number(h);
    if (!isFinite(h)) return 12;
    h = ((h % 24) + 24) % 24;
    return rwgRound(h, 1);
  }

  function rwgFormatClock(h) {
    const total = Math.round(rwgNormalizeHour(h) * 60) % (24 * 60);
    const hh = Math.floor(total / 60), mm = total % 60;
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  function rwgDayPart(h) {
    h = rwgNormalizeHour(h);
    if (h >= 5 && h < 7) return 'فجر';
    if (h >= 7 && h < 11) return 'صباح';
    if (h >= 11 && h < 14) return 'ظهر';
    if (h >= 14 && h < 17) return 'عصر';
    if (h >= 17 && h < 19.5) return 'غروب';
    return 'ليل';
  }

  function rwgIsNight(h) {
    h = rwgNormalizeHour(h);
    return h < 5.5 || h >= 19.2;
  }

  function rwgHourFor(rng, biomeKey) {
    const windows = RWG_HOUR_WINDOWS[biomeKey] || RWG_HOUR_WINDOWS.city;
    const w = rwgPick(rng, windows);
    return rwgNormalizeHour(rwgRange(rng, w[0], w[1]));
  }

  /* ============================================================
     4) الطقس والتفاصيل — مطر، ثلج متساقط، ضباب، رماد، نجوم…
     ============================================================ */
  const RWG_WEATHERS = {
    clear: {
      label: 'صحو', icon: '☀', clouds: 0.08, rain: 0, snow: 0, fog: 0.02,
      wind: 0.25, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false
    },
    partly: {
      label: 'غيوم متفرقة', icon: '⛅', clouds: 0.38, rain: 0, snow: 0, fog: 0.04,
      wind: 0.35, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false
    },
    cloudy: {
      label: 'غائم', icon: '☁', clouds: 0.78, rain: 0.08, snow: 0, fog: 0.08,
      wind: 0.45, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false
    },
    rain: {
      label: 'مطر', icon: '🌧', clouds: 0.82, rain: 0.65, snow: 0, fog: 0.12,
      wind: 0.55, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false
    },
    storm: {
      label: 'عاصفة رعدية', icon: '⛈', clouds: 0.96, rain: 0.92, snow: 0, fog: 0.18,
      wind: 1.15, lightning: true, dust: 0, ash: 0, starfall: false, aurora: false
    },
    snow: {
      label: 'ثلج متساقط', icon: '❄', clouds: 0.72, rain: 0, snow: 0.8, fog: 0.14,
      wind: 0.5, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false
    },
    fog: {
      label: 'ضباب', icon: '🌫', clouds: 0.32, rain: 0, snow: 0, fog: 0.82,
      wind: 0.12, lightning: false, dust: 0, ash: 0, starfall: false, aurora: false
    },
    sandstorm: {
      label: 'عاصفة رملية', icon: '🌪', clouds: 0.45, rain: 0, snow: 0, fog: 0.2,
      wind: 1.3, lightning: false, dust: 0.9, ash: 0, starfall: false, aurora: false
    },
    ash: {
      label: 'رماد بركاني', icon: '🌋', clouds: 0.58, rain: 0, snow: 0, fog: 0.16,
      wind: 0.8, lightning: false, dust: 0.35, ash: 0.8, starfall: false, aurora: false
    },
    starfall: {
      label: 'وابل نجوم', icon: '🌠', clouds: 0.1, rain: 0, snow: 0, fog: 0.02,
      wind: 0.2, lightning: false, dust: 0, ash: 0, starfall: true, aurora: false
    },
    aurora: {
      label: 'شفق قطبي', icon: '🌌', clouds: 0.2, rain: 0, snow: 0, fog: 0.05,
      wind: 0.3, lightning: false, dust: 0, ash: 0, starfall: false, aurora: true
    }
  };

  const RWG_WEATHER_WEIGHTS = {
    city: { clear: 5, partly: 3, cloudy: 2, rain: 1.4, fog: 0.8, storm: 0.3 },
    night: { clear: 3, partly: 2, cloudy: 1, rain: 2, fog: 1.5, storm: 0.8 },
    island: { clear: 5, partly: 3, cloudy: 1.5, rain: 2.5, storm: 1, fog: 0.4 },
    desert: { clear: 6, partly: 2, cloudy: 0.7, sandstorm: 2.2, fog: 0.2 },
    snow: { snow: 5, clear: 2, partly: 2, cloudy: 2, fog: 1.5, storm: 0.4 },
    jungle: { clear: 2, partly: 2, cloudy: 3, rain: 4, fog: 2.5, storm: 1.2 },
    galaxy: { clear: 3, cloudy: 1, fog: 0.7, starfall: 4, aurora: 2.5 },
    planet: { clear: 2.5, cloudy: 3, rain: 1.2, fog: 1.2, starfall: 1, aurora: 2 },
    planet_ice: { clear: 1.5, cloudy: 2, snow: 4, fog: 2, aurora: 3, storm: 0.4 },
    planet_lava: { clear: 2.5, cloudy: 1.5, ash: 4, storm: 1.2, fog: 1 }
  };

  function rwgNormalizeWeatherType(v) {
    if (!v) return null;
    const s = String(v).trim().toLowerCase();
    const aliases = {
      'صافي': 'clear', 'صحو': 'clear', 'مشمس': 'clear',
      'غائم': 'cloudy', 'غيوم': 'cloudy', 'مطر': 'rain', 'ممطر': 'rain',
      'عاصفة': 'storm', 'رعد': 'storm', 'ثلج': 'snow', 'ثلوج': 'snow',
      'ضباب': 'fog', 'رمل': 'sandstorm', 'عاصفة_رملية': 'sandstorm',
      'رماد': 'ash', 'نجوم': 'starfall', 'شفق': 'aurora'
    };
    if (RWG_WEATHERS[s]) return s;
    return aliases[s] || null;
  }

  function rwgWeatherWeights(biomeKey, hour) {
    const base = RWG_WEATHER_WEIGHTS[biomeKey] || RWG_WEATHER_WEIGHTS.city;
    const out = {};
    const night = rwgIsNight(hour);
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

  function rwgWeatherFor(rng, biomeKey, hour, forcedType) {
    const type = forcedType && RWG_WEATHERS[forcedType]
      ? forcedType
      : rwgWeighted(rng, rwgWeatherWeights(biomeKey, hour));
    const base = RWG_WEATHERS[type] || RWG_WEATHERS.clear;
    const power = Math.max(base.clouds, base.rain, base.snow, base.fog, base.dust, base.ash);
    const intensity = power > 0.1
      ? rwgRange(rng, Math.max(0.2, power * 0.62), Math.min(1, power * 1.25))
      : rwgRange(rng, 0.04, 0.16);
    return {
      type: type,
      label: base.label,
      icon: base.icon,
      intensity: rwgRound(intensity, 2),
      wind: rwgRound(rwgClamp(base.wind + rng() * 0.3, 0, 1.6), 2),
      clouds: rwgRound(rwgClamp(base.clouds + rng() * 0.12, 0, 1), 2),
      rain: rwgRound(rwgClamp(base.rain * (0.75 + rng() * 0.5), 0, 1), 2),
      snow: rwgRound(rwgClamp(base.snow * (0.75 + rng() * 0.5), 0, 1), 2),
      fog: rwgRound(rwgClamp(base.fog * (0.8 + rng() * 0.4), 0, 1), 2),
      dust: rwgRound(rwgClamp(base.dust * (0.75 + rng() * 0.5), 0, 1), 2),
      ash: rwgRound(rwgClamp(base.ash * (0.75 + rng() * 0.5), 0, 1), 2),
      lightning: !!base.lightning,
      starfall: !!base.starfall,
      aurora: !!base.aurora
    };
  }

  function rwgDetailsFor(weather, biomeKey, hour, rng) {
    const info = RWG_BIOMES[biomeKey] || RWG_BIOMES.city;
    const night = rwgIsNight(hour);
    const isNightBiome = biomeKey === 'night' || biomeKey === 'galaxy';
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
      lights: (night || isNightBiome) && biomeKey !== 'jungle',
      neon: isNightBiome,
      fireflies: !!(night && (info.jungle || info.water || biomeKey === 'planet') &&
                   weather.rain < 0.45 && rng() < 0.75),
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
      shadows: weather.clouds < 0.8,
      wind: weather.wind
    };
  }

  /* ============================================================
     5) الكائنات والطيور — مفاتيح مدعومة في index.html فقط
     ============================================================ */
  const RWG_CREATURE_BANK = {
    city: { ground: ['dog', 'rabbit'], air: ['bird'] },
    night: { ground: ['robot', 'dog'], air: ['bird'] },
    island: { ground: ['turtle', 'crab'], air: ['parrot', 'bird'] },
    desert: { ground: ['camel', 'rabbit'], air: ['bird'] },
    snow: { ground: ['penguin', 'dog'], air: ['bird'] },
    jungle: { ground: ['deer', 'monkey'], air: ['parrot', 'bird'] },
    galaxy: { ground: ['robot'], air: ['bird'] },
    planet: { ground: ['robot', 'turtle'], air: ['bird'] },
    planet_ice: { ground: ['penguin', 'robot'], air: ['bird'] },
    planet_lava: { ground: ['robot', 'crab'], air: ['bird'] }
  };

  const RWG_CREATURE_LABELS = {
    dog: 'كلب', robot: 'روبوت', turtle: 'سلحفاة', camel: 'جمل', penguin: 'بطريق',
    deer: 'غزال', rabbit: 'أرنب', monkey: 'قرد', crab: 'سلطعون',
    bird: 'طائر', parrot: 'ببغاء'
  };

  function rwgCreatureSetFor(seed, biomeKey) {
    const rng = rwgStream(seed, 'creatures|' + biomeKey);
    const bank = RWG_CREATURE_BANK[biomeKey] || RWG_CREATURE_BANK.city;
    const ground = rwgShuffle(rng, bank.ground);
    const air = rwgShuffle(rng, bank.air);
    const gCount = rwgClamp(1 + (rng() < 0.7 ? 1 : 0) + (rng() < 0.18 ? 1 : 0), 1, Math.min(3, ground.length));
    const aCount = rwgClamp(1 + (rng() < 0.4 ? 1 : 0), 1, Math.min(2, air.length));
    const groundKinds = ground.slice(0, gCount);
    const airKinds = air.slice(0, aCount);
    const labels = function (kinds) { return kinds.map(function (k) { return RWG_CREATURE_LABELS[k] || k; }); };
    return {
      creatureKinds: groundKinds,
      flyerKinds: airKinds,
      creatureLabels: labels(groundKinds),
      flyerLabels: labels(airKinds)
    };
  }

  /* ============================================================
     6) الألوان — واجهة اللاعب وواجهات المباني
     ============================================================ */
  const RWG_BIOME_HUES = {
    city: 205, night: 282, island: 174, desert: 32, snow: 200,
    jungle: 142, galaxy: 258, planet: 310, planet_ice: 190, planet_lava: 12
  };

  function rwgUiFor(seed, biomeKey) {
    const rng = rwgStream(seed, 'ui|' + biomeKey);
    const baseHue = (RWG_BIOME_HUES[biomeKey] || 205) + rwgRange(rng, -16, 16);
    const secondHue = baseHue + rwgPick(rng, [28, 42, 160, 195]);
    const accent = rwgHslToHex(baseHue, 0.82, 0.58);
    const accent2 = rwgHslToHex(secondHue, 0.78, 0.62);
    const gold = rwgHslToHex(42 + rwgRange(rng, -7, 7), 0.9, 0.58);
    const cyan = rwgHslToHex(188 + rwgRange(rng, -8, 8), 0.85, 0.58);
    const pink = rwgHslToHex(330 + rwgRange(rng, -8, 8), 0.8, 0.62);
    const panel = rwgHslToHex(baseHue, 0.3, 0.08);
    const bg = rwgHslToHex(baseHue, 0.42, 0.035);
    return {
      accent: accent,
      accent2: accent2,
      gold: gold,
      cyan: cyan,
      pink: pink,
      success: '#34d399',
      warning: '#fbbf24',
      danger: '#fb7185',
      bg: bg,
      panel: panel,
      text: '#f8fafc',
      muted: '#94a3b8',
      glow: accent + '99',
      gradient: 'linear-gradient(135deg, ' + accent + ' 0%, ' + accent2 + ' 55%, ' + gold + ' 100%)',
      cssVars: {
        '--accent': accent,
        '--accent2': accent2,
        '--gold': gold,
        '--cyan': cyan,
        '--pink': pink
      }
    };
  }

  function rwgFacadeFor(seed, biomeKey, hour) {
    const rng = rwgStream(seed, 'facade|' + biomeKey);
    const hue = (RWG_BIOME_HUES[biomeKey] || 205) + rwgRange(rng, -14, 14);
    const night = rwgIsNight(hour) || biomeKey === 'night' || biomeKey === 'galaxy';
    const win = [];
    for (let i = 0; i < 4; i++) {
      win.push(night
        ? rwgHslToHex(hue + rwgRange(rng, -20, 35), rwgRange(rng, 0.55, 0.85), rwgRange(rng, 0.28, 0.5))
        : rwgHslToHex(200 + rwgRange(rng, -20, 20), rwgRange(rng, 0.35, 0.6), rwgRange(rng, 0.48, 0.72)));
    }
    return {
      bg: night ? rwgHslToHex(hue, 0.35, rwgRange(rng, 0.08, 0.14)) : rwgHslToHex(hue, 0.24, rwgRange(rng, 0.56, 0.68)),
      win: win,
      lit: rwgRound(night ? rwgRange(rng, 0.5, 0.72) : rwgRange(rng, 0.1, 0.24), 2),
      metal: rwgRound(rwgRange(rng, 0.02, 0.48), 2),
      neon: night,
      roof: rwgHslToHex(hue, 0.25, night ? 0.12 : 0.42),
      shirt: [
        rwgHslToHex(hue, 0.75, 0.55),
        rwgHslToHex(hue + 42, 0.7, 0.58),
        rwgHslToHex(hue + 180, 0.65, 0.55),
        rwgHslToHex(42, 0.85, 0.58),
        rwgHslToHex(330, 0.7, 0.6),
        rwgHslToHex(170, 0.65, 0.5)
      ]
    };
  }

  /* ============================================================
     7) الحركة والبيئة
     ============================================================ */
  function rwgMotionFor(rng, biomeKey, weather, info) {
    const base = rwgRange(rng, 0.65, 1.45) * (info.space ? 0.9 : 1);
    return {
      value: rwgRound(base, 2),
      profile: {
        trafficSpeed: rwgRound(rwgClamp(base * rwgRange(rng, 0.8, 1.25) * (info.urban ? 1 : 0.7), 0.4, 1.8), 2),
        pedSpeed: rwgRound(rwgClamp(base * rwgRange(rng, 0.8, 1.2), 0.4, 1.6), 2),
        creatureSpeed: rwgRound(rwgClamp(base * rwgRange(rng, 0.75, 1.3), 0.4, 1.7), 2),
        birdSpeed: rwgRound(rwgClamp(base * rwgRange(rng, 0.9, 1.4), 0.5, 1.9), 2),
        wind: weather.wind,
        waves: info.water ? rwgRound(rwgRange(rng, 0.6, 1.4) * base, 2) : 0
      }
    };
  }

  function rwgEnvFor(info, hour, weather, details) {
    return {
      kind: info.key,
      family: info.family,
      label: info.label,
      themeKey: info.key,
      buildingMode: info.buildingMode,
      isNight: rwgIsNight(hour),
      isSpace: !!info.space,
      hasWater: !!info.water,
      hasDunes: !!info.dunes,
      hasSnow: !!info.snowy || weather.type === 'snow',
      hasFoliage: !!(info.jungle || info.water),
      lowGravity: !!info.space,
      weather: weather.type,
      lights: !!details.lights
    };
  }

  /* ============================================================
     8) البناء الداخلي — كل شيء من بذرة واحدة
     ============================================================ */
  function rwgPickBiome(seed) {
    const rng = rwgStream(seed, 'biome');
    const weights = {};
    for (const k of RWG_BIOME_KEYS) weights[k] = RWG_BIOMES[k].weight;
    return rwgWeighted(rng, weights) || 'city';
  }

  function rwgNormalizeBiome(v) {
    if (rwgIsRandom(v)) return null;
    const s = String(v).trim().toLowerCase().replace(/\s+/g, '_');
    return RWG_BIOME_ALIASES[s] || (RWG_BIOMES[s] ? s : null);
  }

  function rwgPickCharacter(seed) {
    const rng = rwgStream(seed, 'character');
    return rwgPick(rng, RWG_CHARACTER_IDS);
  }

  function rwgNormalizeCharacter(v) {
    if (rwgIsRandom(v)) return null;
    const s = String(v).trim().toLowerCase();
    return RWG_CHARACTER_ALIASES[s] || (RWG_CHARACTER_IDS.indexOf(s) !== -1 ? s : null);
  }

  function rwgNameFor(seed, biomeKey) {
    const rng = rwgStream(seed, 'name|' + biomeKey);
    const meta = RWG_BIOMES[biomeKey] || RWG_BIOMES.city;
    const bank = RWG_NAME_BANK[biomeKey] || RWG_NAME_BANK[meta.family] || RWG_NAME_BANK.city;
    const place = rwgPick(rng, bank.places);
    const core = rwgPick(rng, bank.cores);
    const hasTail = rng() < 0.62;
    const tail = hasTail ? rwgPick(rng, bank.tails) : null;
    return {
      name: place + ' ' + core + (tail ? ' ' + tail : ''),
      parts: { place: place, core: core, tail: tail }
    };
  }

  function rwgNamePartsFor(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    return { place: words[0] || '', core: words.slice(1).join(' '), tail: null };
  }

  function rwgBuildFor(seedKey, biomeKey, characterId, opts) {
    opts = opts || {};
    const info = RWG_BIOMES[biomeKey] || RWG_BIOMES.city;
    const character = RWG_CHARACTERS.find(function (c) { return c.id === characterId; }) || RWG_CHARACTERS[0];

    const nameInfo = (typeof opts.name === 'string' && opts.name.trim())
      ? { name: opts.name.trim(), parts: rwgNamePartsFor(opts.name) }
      : rwgNameFor(seedKey, biomeKey);

    const hour = opts.hour != null
      ? rwgNormalizeHour(opts.hour)
      : rwgHourFor(rwgStream(seedKey, 'time|' + biomeKey), biomeKey);

    const weather = rwgWeatherFor(
      rwgStream(seedKey, 'weather|' + biomeKey + '|' + hour),
      biomeKey, hour, opts.weatherType
    );

    const details = rwgDetailsFor(
      weather, biomeKey, hour,
      rwgStream(seedKey, 'details|' + biomeKey + '|' + weather.type)
    );

    /* ---- إحصاءات العالم: كثافة، ارتفاع، طبيعة، حركة ---- */
    const rngStats = rwgStream(seedKey, 'stats|' + biomeKey);
    const density = rwgRound(rwgClamp(rwgRange(rngStats, 0.65, 1.45) * (info.urban ? 1.1 : 0.85), 0.35, 1.8), 2);
    const height = rwgRound(rwgClamp(rwgRange(rngStats, 0.75, 1.45) * (info.urban ? 1.08 : 0.9), 0.55, 1.7), 2);
    let natureMul = 1;
    if (info.jungle) natureMul = 1.55;
    else if (info.urban) natureMul = 0.55;
    else if (info.water) natureMul = 1.2;
    else if (info.space) natureMul = 0.42;
    const nature = rwgRound(rwgClamp(rwgRange(rngStats, 0.55, 1.5) * natureMul, 0.15, 2.2), 2);

    let trafficMul = 1;
    if (info.urban) trafficMul = 1.28;
    else if (info.water) trafficMul = 0.55;
    else if (info.space) trafficMul = 0.5;
    else trafficMul = 0.72;
    const traffic = rwgClamp(Math.round(rwgRange(rngStats, 4, 22) * trafficMul), 0, 28);
    const peds = rwgClamp(Math.round(traffic * rwgRange(rngStats, 0.55, 1.0)), 0, 20);
    const creatures = rwgClamp(Math.round((5 + rngStats() * 21) * (info.jungle ? 1.25 : info.space ? 0.7 : 1)), 0, 40);
    const flyers = rwgClamp(Math.round((3 + rngStats() * 10) * (info.space ? 1.2 : 1)), 0, 16);

    const gemWeights = { 15: 2, 20: 3, 25: 3, 30: 2, 40: 1, 50: 0.35 };
    const gems = Number(rwgWeighted(rngStats, gemWeights)) || 25;

    const zoo = rwgCreatureSetFor(seedKey, biomeKey);
    const motionInfo = rwgMotionFor(rwgStream(seedKey, 'motion|' + biomeKey), biomeKey, weather, info);
    const ui = rwgUiFor(seedKey, biomeKey);
    const facade = rwgFacadeFor(seedKey, biomeKey, hour);
    const env = rwgEnvFor(info, hour, weather, details);

    const tags = ['عالم عشوائي', info.label, weather.label, character.name];
    if (details.snow) tags.push('ثلج متساقط');
    if (details.rain) tags.push('مطر');
    if (details.neon) tags.push('نيون');
    if (details.shootingStars) tags.push('نجوم');
    if (info.water) tags.push('بحر');
    if (info.space) tags.push('فضاء');

    const cfg = {
      version: 1,
      generator: 'OWG-Random-World',
      name: nameInfo.name,
      nameParts: nameInfo.parts,
      seed: seedKey,
      seedHash: rwgHashSeed(seedKey),
      biome: biomeKey,
      biomeLabel: info.label,
      character: character.id,
      characterName: character.name,
      characterAbility: character.ability,
      hour: hour,
      clock: rwgFormatClock(hour),
      dayPart: rwgDayPart(hour),
      isNight: rwgIsNight(hour),
      density: density,
      height: height,
      nature: nature,
      traffic: traffic,
      peds: peds,
      creatures: creatures,
      flyers: flyers,
      gems: gems,
      motion: motionInfo.value,
      motionProfile: motionInfo.profile,
      creatureKinds: zoo.creatureKinds,
      flyerKinds: zoo.flyerKinds,
      creatureLabels: zoo.creatureLabels,
      flyerLabels: zoo.flyerLabels,
      weather: weather,
      details: details,
      ui: ui,
      facade: facade,
      env: env,
      tags: tags.filter(function (v, i, a) { return a.indexOf(v) === i; }),
      summary: nameInfo.name + ' • ' + info.label + ' • ' + rwgFormatClock(hour) + ' • ' + weather.label + ' • ' + character.name
    };
    return cfg;
  }

  /* ============================================================
     9) الواجهة العامة
     ============================================================ */

  // يعيد عالمًا كاملًا. مرّر نفس البذرة لتحصل على نفس العالم حرفيًا.
  function randomWorldConfig(seedStr) {
    let seed;
    if (seedStr == null || String(seedStr).trim() === '') seed = rwgFreshSeed();
    else seed = String(seedStr);
    return resolveRandomCfg({ seed: seed });
  }

  // يحلّ أي قيمة «random» أو ناقصة في إعداد موجود، دون تعديل الأصل.
  function resolveRandomCfg(cfg) {
    if (cfg == null) cfg = {};
    if (typeof cfg === 'string' || typeof cfg === 'number') cfg = { seed: cfg };
    if (typeof cfg !== 'object' || Array.isArray(cfg)) cfg = {};

    const src = rwgDeepClone(cfg);
    const rawSeed = src.seed != null ? src.seed : (src.worldSeed != null ? src.worldSeed : (src.name != null ? src.name : 'world'));
    const seedKey = rwgSeedKey(rawSeed);

    const biome = rwgNormalizeBiome(src.biome) || rwgPickBiome(seedKey);
    const character = rwgNormalizeCharacter(src.character) || rwgPickCharacter(seedKey);

    const opts = {};
    if (typeof src.name === 'string' && src.name.trim() && !rwgIsRandom(src.name)) opts.name = src.name.trim();
    if (src.hour != null && !rwgIsRandom(src.hour)) opts.hour = rwgNormalizeHour(src.hour);
    const forcedWeather = typeof src.weather === 'string'
      ? rwgNormalizeWeatherType(src.weather)
      : (src.weather && typeof src.weather === 'object' ? rwgNormalizeWeatherType(src.weather.type) : null);
    if (forcedWeather) opts.weatherType = forcedWeather;

    let out = rwgBuildFor(seedKey, biome, character, opts);

    for (const key of Object.keys(src)) {
      if (key === 'seed' || key === 'worldSeed' || key === 'biome' || key === 'character' || key === 'name' || key === 'hour') continue;
      if (rwgIsRandom(src[key])) continue;

      if (key === 'weather') {
        if (src.weather && typeof src.weather === 'object' && !Array.isArray(src.weather)) {
          const merged = rwgMerge(out.weather, src.weather);
          if (!RWG_WEATHERS[merged.type]) merged.type = out.weather.type;
          out.weather = merged;
        }
        continue;
      }

      if (out[key] && typeof out[key] === 'object' && !Array.isArray(out[key]) &&
          src[key] && typeof src[key] === 'object' && !Array.isArray(src[key])) {
        out[key] = rwgMerge(out[key], src[key]);
      } else {
        out[key] = rwgDeepClone(src[key]);
      }
    }

    // حقول مشتقة تبقى متسقة حتى لو غيّر المستخدم الساعة يدويًا.
    out.seed = seedKey;
    out.hour = rwgNormalizeHour(out.hour);
    out.clock = rwgFormatClock(out.hour);
    out.dayPart = rwgDayPart(out.hour);
    out.isNight = rwgIsNight(out.hour);
    if (out.env && typeof out.env === 'object') out.env.isNight = out.isNight;
    return out;
  }

  // بصمة قصيرة ثابتة للعالم: نفس الإعداد = نفس البصمة دائمًا.
  const RWG_SIGNATURE_KEYS = [
    'name', 'seed', 'biome', 'character', 'hour', 'density', 'height', 'nature',
    'traffic', 'peds', 'creatures', 'flyers', 'gems', 'motion',
    'creatureKinds', 'flyerKinds', 'weather', 'details', 'ui', 'facade', 'env'
  ];

  function rwgCanonical(v) {
    if (Array.isArray(v)) return '[' + v.map(rwgCanonical).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().filter(function (k) { return k.charAt(0) !== '_'; }).map(function (k) {
        return JSON.stringify(k) + ':' + rwgCanonical(v[k]);
      }).join(',') + '}';
    }
    if (typeof v === 'number') return isFinite(v) ? String(Math.round(v * 10000) / 10000) : 'null';
    return JSON.stringify(v);
  }

  function worldSignature(cfg) {
    const r = resolveRandomCfg(cfg);
    const slim = {};
    for (const k of RWG_SIGNATURE_KEYS) if (r[k] !== undefined) slim[k] = r[k];
    const text = rwgCanonical(slim);
    const a = rwgHashSeed(text + '|OWG-A');
    const b = rwgHashSeed(text + '|OWG-B');
    const enc = function (n) { return n.toString(36).toUpperCase().padStart(7, '0'); };
    return 'OWG-' + enc(a) + '-' + enc(b);
  }

  /* ============================================================
     10) التصدير بدون imports
     ============================================================ */
  const api = {
    version: 1,
    biomes: RWG_BIOME_KEYS.slice(),
    characters: RWG_CHARACTER_IDS.slice(),
    randomWorldConfig: randomWorldConfig,
    resolveRandomCfg: resolveRandomCfg,
    worldSignature: worldSignature
  };

  root.OWGRandom = api;
  // جسور اختيارية للاختبار السريع أو للسكربتات الخارجية.
  if (root.randomWorldConfig === undefined) root.randomWorldConfig = api.randomWorldConfig;
  if (root.resolveRandomCfg === undefined) root.resolveRandomCfg = api.resolveRandomCfg;
  if (root.worldSignature === undefined) root.worldSignature = api.worldSignature;

})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
