/* ============================================================
   43-adaptive-music.js
   موسيقى تكيفية مولّدة بالكامل عبر WebAudio — بدون أي ملفات صوتية
   ============================================================

   ما يضيفه هذا الملف:
   • محرك موسيقي حي بأربع طبقات: إيقاع (دف/درابوكة/طقم)، باس، ليد
     (ناي/عود/جرس فضاء)، وأجواء (وسادة متنفسة + ريح/همس + وميض فضاء).
   • يتغيّر تلقائيًا حسب العالم: مدينة، غابة/طبيعة، صحراء، فضاء
     (مع قبول كل مفاتيح العوالم الموجودة في index.html أو أي مفتاح مستقبلي).
   • يتغيّر حسب الموقف: هدوء (explore)، قيادة (drive)، مطاردة شرطة (chase)،
     فوز (victory) — بسرعة إيقاع وتوزيع آلات مختلف لكل حالة.
   • نكهة عربية خفيفة: مقامات حجاز/بياتي/نهاوند، درجات ربع نغمة بـ detune،
     إيقاعات مقسوم/بلدي على الدرابوكة، ونغمات ناي شرقية.
   • عناصر فضاء: جرس طويل الصدى، وميض تريمولو عالي، نبض قلب خافت، صدى متتابع.
   • يحترم الكتم: state.muted (عند الدمج داخل الوحدة) و AudioSys.muted
     (النسخة المحسّنة 07) — يتلاشى فورًا ويعود عند إلغاء الكتم.
   • يخفض صوته تلقائيًا عندما تُفتح قوائم المتجر/الإيقاف المؤقت إن وُجدت.

   ------------------------------------------------------------
   كيف تُستخدم (واجهة عامة واحدة بسيطة):

     startMusic();              // يبدأ الأجواء الحالية (يُستحسن بعد أول لمسة/مفتاح)
     updateMusic('drive','city'); // (الحالة، مفتاح العالم) — يمكن نداؤها كل إطار
     updateMusic();             // بلا وسائط: يستنتج الحالة والعالم من state إن توفّر
     stopMusic();               // تلاشٍ وإيقاف

   قيم الحالة المقبولة: 'calm' | 'drive' | 'chase' | 'victory'
   أو مرادفاتها العربية: 'هدوء' | 'قيادة' | 'مطاردة' | 'فوز' (وغيرها كثير).

   أماكن اللصق (اختياري، دون تعديل بنية اللعبة):
   1) هذا الملف كسكريبت مستقل بعد سكربت الصوت (07) أو داخل الوحدة نفسها.
   2) في playWorld():       startMusic(); updateMusic('calm', themeKey);
   3) في animate():         try{ updateMusic(); }catch(e){}   // استنتاج تلقائي
   4) في exitToMenu():      stopMusic();
   5) في showWin():         updateMusic('victory', state.themeKey);

   لا يعتمد على THREE ولا على أي ملف خارجي، ويعمل مع أو بدون كتم الصوت
   الأصلي. إن حُمّل مرتين يتجاهل النسخة الثانية نفسه.
   ============================================================ */
(function () {
  'use strict';

  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});

  // حماية من التحميل المزدوج
  if (root.AdaptiveMusic && root.AdaptiveMusic._adaptiveMusic) return;

  /* ============================================================
     أدوات صغيرة مشتركة
     ============================================================ */
  function clampN(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function clamp01(v) { return clampN(typeof v === 'number' && isFinite(v) ? v : 0, 0, 1); }
  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // الوصول الآمن لحالة اللعبة: يعمل عند الدمج داخل الوحدة (state في النطاق)
  // ويعود null بأمان عند التحميل كسكربت مستقل.
  function gameState() {
    try { return (typeof state !== 'undefined' && state) ? state : null; } catch (e) { return null; }
  }
  // الوصول الآمن لكائن الصوت المحسّن (07) لقراءة علم الكتم.
  function globalAudioSys() {
    try { if (typeof AudioSys !== 'undefined' && AudioSys) return AudioSys; } catch (e) {}
    return root.AudioSys || null;
  }
  // الكتم: أي مصدر يراه المستخدم يعني كتمًا.
  function isMuted() {
    var gs = gameState();
    if (gs && gs.muted) return true;
    var a = globalAudioSys();
    return !!(a && a.muted);
  }
  // خفض خفيف أثناء القوائم المفتوحة (متجر/إيقاف مؤقت) إن وُجدت عناصرها.
  function overlayDuck() {
    try {
      if (typeof document === 'undefined') return 1;
      var shop = document.getElementById('shopMenu');
      if (shop && !shop.hidden) return 0.45;
      var pause = document.getElementById('pauseMenu');
      if (pause && !pause.hidden) return 0.5;
    } catch (e) {}
    return 1;
  }

  /* ============================================================
     الخريطة الموسيقية — كل شيء بيانات في جداول لتسهيل التعديل
     ============================================================ */

  // أسماء بديلة لكل عوالم index.html + مفاتيح مستقبلية شائعة
  var WORLD_ALIASES = {
    city: 'city', night: 'city', downtown: 'city', urban: 'city',
    island: 'forest', snow: 'forest', jungle: 'forest', forest: 'forest', nature: 'forest',
    desert: 'desert', dunes: 'desert', sand: 'desert',
    galaxy: 'space', planet: 'space', planet_ice: 'space', planet_lava: 'space',
    nebula: 'space', space: 'space'
  };

  var MOOD_ALIASES = {
    calm: 'calm', explore: 'calm', idle: 'calm', menu: 'calm', ambient: 'calm',
    'هدوء': 'calm', هادئ: 'calm', استكشاف: 'calm', سكون: 'calm',
    drive: 'drive', driving: 'drive', ride: 'drive', cruise: 'drive',
    'قيادة': 'drive', سير: 'drive', انطلاق: 'drive',
    chase: 'chase', police: 'chase', wanted: 'chase', pursuit: 'chase',
    'مطاردة': 'chase', شرطة: 'chase', هروب: 'chase',
    victory: 'victory', win: 'victory', won: 'victory', triumph: 'victory',
    'فوز': 'victory', نصر: 'victory', انتصار: 'victory'
  };

  // مقامات مبنية على درجة القرار D (MIDI 62 = D4).
  // cents: انحراف ربع نغمة بسيط يمنح الإحساس الشرقي.
  var SCALES = {
    city:   { name: 'نهاوند', semis: [0, 2, 3, 5, 7, 8, 10], cents: {} },
    forest: { name: 'بياتي',  semis: [0, 2, 3, 5, 7, 8, 10], cents: { 1: -45 } },
    desert: { name: 'حجاز',   semis: [0, 1, 4, 5, 7, 8, 10], cents: { 2: -15 } },
    space:  { name: 'ليدية',  semis: [0, 2, 4, 6, 7, 9, 11], cents: {} }
  };

  // تتابع الأكوردات (جذر MIDI أوكتاف 2) — أربعة أكوردات لكل عالم
  var PROGRESSIONS = {
    city:   [38, 41, 46, 45], // Dm  F   Bb  A
    forest: [38, 43, 36, 41], // Dm  G   C   F
    desert: [38, 36, 34, 33], // D   C   Bb  A  (نزول حجازي شرقي)
    space:  [38, 34, 41, 36]  // D   Bb  F   C  (اتساع فضائي)
  };

  // سرعة الإيقاع (نقرة/دقيقة) لكل عالم وحالة
  var TEMPO = {
    city:   { calm: 74, drive: 106, chase: 142, victory: 112 },
    forest: { calm: 64, drive: 94,  chase: 132, victory: 104 },
    desert: { calm: 80, drive: 100, chase: 146, victory: 118 },
    space:  { calm: 52, drive: 76,  chase: 116, victory: 88 }
  };

  var MOOD_ENERGY = { calm: 0.28, drive: 0.6, chase: 1, victory: 0.8 };

  // طبقة الأجواء حسب العالم: نعومة الوسادة، لون الريح، الوميض.
  var WORLD_TONE = {
    city:   { padCut: 950,  padGain: 0.055, windCut: 480,  windGain: 0.012, shimmer: 0 },
    forest: { padCut: 700,  padGain: 0.05,  windCut: 1300, windGain: 0.022, shimmer: 0 },
    desert: { padCut: 620,  padGain: 0.06,  windCut: 850,  windGain: 0.03,  shimmer: 0.003 },
    space:  { padCut: 1600, padGain: 0.07,  windCut: 2600, windGain: 0.008, shimmer: 0.016 }
  };

  // ============================================================
  // إيقاع كل عالم/حالة: سلاسل 16 خطوة (سادس عشر) لكل آلة.
  // رموز: X قوية، x متوسطة، o خفيفة، - همسة، . صمت.
  // ============================================================
  function pat(str) {
    var a = new Array(16);
    for (var i = 0; i < 16; i++) {
      var ch = str.charAt(i % (str.length || 1));
      a[i] = ch === 'X' ? 1 : ch === 'x' ? 0.85 : ch === 'o' ? 0.55 : ch === '-' ? 0.3 : 0;
    }
    return a;
  }
  var EMPTY = '................';

  /*
   * يبني لوحة الإيقاع والطبقات لعالم/حالة معيّنة.
   * bassMode: drone | root | pulse | pulse2 | victory
   * leadStyle: flute | pluck | bell | staccato
   */
  function buildPattern(world, mood) {
    var p = {
      kick: pat(EMPTY), snare: pat(EMPTY), hat: pat(EMPTY), openHat: pat(EMPTY),
      dum: pat(EMPTY), tak: pat(EMPTY), shaker: pat(EMPTY), clap: pat(EMPTY),
      bassMode: 'root', leadStyle: 'pluck', energy: 0.5
    };
    var calm = mood === 'calm', drive = mood === 'drive',
        chase = mood === 'chase', victory = mood === 'victory';

    if (world === 'desert') {
      /* الصحراء: درابوكة شرقية + ناي، إيقاع مقسوم */
      p.leadStyle = 'flute';
      if (calm) {
        p.dum = pat('x.......x.......');
        p.tak = pat('..o...o.....o...');
        p.shaker = pat('....o.......o...');
        p.bassMode = 'drone';
      } else if (drive) {
        p.dum = pat('x.......x.......');
        p.tak = pat('..x...x.....x...');
        p.kick = pat('x.......x.......');
        p.hat = pat('..o...o...o...o.');
        p.bassMode = 'pulse';
      } else if (chase) {
        p.dum = pat('x..x..x.x..x..x.');
        p.tak = pat('..x.x.x...x.x.x.');
        p.kick = pat('x...x...x...x...');
        p.snare = pat('....x.......x...');
        p.hat = pat('xxxxxxxxxxxxxxxx');
        p.bassMode = 'pulse2';
        p.leadStyle = 'staccato';
      } else {
        p.dum = pat('x...x...x...x...');
        p.tak = pat('...x..x...x..x..');
        p.kick = pat('x.......x.......');
        p.clap = pat('....x.......x...');
        p.hat = pat('..o...o...o...o.');
        p.bassMode = 'victory';
        p.leadStyle = 'flute';
      }
    } else if (world === 'space') {
      /* الفضاء: نبض قلب خافت أو إيقاع هوائي + أجراس */
      p.leadStyle = 'bell';
      if (calm) {
        p.kick = pat('x.....x.........'); // نبض قلب
        p.hat = pat('........o.......');
        p.bassMode = 'drone';
      } else if (drive) {
        p.kick = pat('x.......x.......');
        p.hat = pat('....o.......o...');
        p.snare = pat('........x.......');
        p.bassMode = 'root';
      } else if (chase) {
        p.kick = pat('x..x..x.x..x..x.');
        p.snare = pat('....x.......x...');
        p.hat = pat('x.x.x.x.x.x.x.x.');
        p.bassMode = 'pulse2';
        p.leadStyle = 'staccato';
      } else {
        p.kick = pat('x...x...x...x...');
        p.hat = pat('..o...o...o...o.');
        p.clap = pat('....o.......o...');
        p.bassMode = 'victory';
        p.leadStyle = 'bell';
      }
    } else if (world === 'forest') {
      /* الغابة: إيقاع يدوي دافئ + شيكر أوراق */
      if (calm) {
        p.dum = pat('x.......x.......');
        p.tak = pat('....o.......o...');
        p.shaker = pat('..o...o...o...o.');
        p.bassMode = 'drone';
      } else if (drive) {
        p.dum = pat('x.....x...x.....');
        p.tak = pat('..x.x...x.x..x..');
        p.kick = pat('x.......x.......');
        p.shaker = pat('..x...x...x...x.');
        p.bassMode = 'pulse';
      } else if (chase) {
        p.dum = pat('x..x..x.x..x..x.');
        p.tak = pat('..x.x.x...x.x.x.');
        p.kick = pat('x...x...x...x...');
        p.snare = pat('....x.......x...');
        p.shaker = pat('xxxxxxxxxxxxxxxx');
        p.bassMode = 'pulse2';
        p.leadStyle = 'staccato';
      } else {
        p.dum = pat('x...x...x...x...');
        p.tak = pat('...x..x...x..x..');
        p.clap = pat('....x.......x...');
        p.shaker = pat('..o...o...o...o.');
        p.bassMode = 'victory';
      }
    } else {
      /* المدينة (نهارًا كانت أو ليلًا) */
      if (calm) {
        p.kick = pat('x.......x.......');
        p.hat = pat('....o.......o...');
        p.clap = pat('........o.......');
        p.bassMode = 'root';
      } else if (drive) {
        p.kick = pat('x...x...x...x...');
        p.snare = pat('....x.......x...');
        p.hat = pat('..x...x...x...x.');
        p.openHat = pat('..............x.');
        p.bassMode = 'pulse';
      } else if (chase) {
        p.kick = pat('x.x.x.x.x.x.x.x.');
        p.snare = pat('....x.......x...');
        p.hat = pat('xxxxxxxxxxxxxxxx');
        p.clap = pat('............x..x');
        p.bassMode = 'pulse2';
        p.leadStyle = 'staccato';
      } else {
        p.kick = pat('x...x...x...x...');
        p.snare = pat('....x.......x...');
        p.hat = pat('..x...x...x...x.');
        p.clap = pat('....x.......x...');
        p.bassMode = 'victory';
      }
    }

    p.energy = calm ? 0.28 : drive ? 0.6 : chase ? 1 : 0.8;
    return p;
  }

  // ============================================================
  // موتيفات اللحن: أرقام = درجات سلمية فوق قرار المقام.
  // كل سطر يُدوَّر مع كل بار فيُولد لحن متغيّر بلا عشوائية صارخة.
  // ============================================================
  var MOTIFS = {
    city: {
      calm:    [0, 2, 1, 4, 3, 2, 4, 0],
      drive:   [0, 2, 4, 3, 1, 4, 2, 3],
      chase:   [0, 1, 3, 1, 4, 3, 1, 0],
      victory: [0, 2, 4, 6, 4, 2, 7, 4]
    },
    forest: {
      calm:    [0, 1, 2, 4, 2, 1, 3, 0],
      drive:   [0, 2, 3, 4, 2, 1, 3, 2],
      chase:   [0, 1, 2, 1, 4, 2, 1, 3],
      victory: [0, 2, 4, 3, 5, 4, 2, 7]
    },
    desert: {
      calm:    [0, 1, 2, 1, 4, 3, 2, 1],
      drive:   [0, 2, 1, 4, 3, 2, 1, 0],
      chase:   [0, 1, 0, 4, 0, 1, 3, 1],
      victory: [0, 2, 4, 5, 6, 4, 2, 7]
    },
    space: {
      calm:    [0, 2, 4, 5, 4, 2, 3, 1],
      drive:   [0, 2, 4, 2, 3, 5, 4, 2],
      chase:   [0, 2, 1, 2, 4, 2, 1, 3],
      victory: [0, 2, 4, 6, 5, 4, 6, 7]
    }
  };

  // قوالب إيقاع اللحن: [الخطوة، مدة النغمة بالخطوات]
  var LEAD_RHYTHMS = {
    calm:    [[0, 6], [6, 2], [8, 4], [14, 2]],
    drive:   [[0, 1], [2, 1], [4, 2], [8, 1], [10, 1], [12, 3]],
    chase:   [[0, 1], [2, 1], [4, 1], [6, 1], [8, 1], [10, 1], [12, 1], [14, 1]],
    victory: [[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 4]]
  };

  // تحويل درجة سلمية إلى MIDI + سنتات (قرار المقام D4 = 62)
  function scaleInfo(deg, octave, scale) {
    var n = ((deg % 7) + 7) % 7;
    var oct = Math.floor(deg / 7) + (octave || 0);
    return {
      midi: 62 + scale.semis[n] + oct * 12,
      cents: scale.cents[n] || 0
    };
  }

  /* ============================================================
     Music — قلب المحرك
     ============================================================ */
  var Music = {
    _adaptiveMusic: true,
    version: '43-adaptive-music/1.0',

    /* حالة عامة */
    ctx: null, out: null, started: false,
    mood: 'calm', world: 'city',
    bpm: 72, targetBpm: 72,
    step: 0, barCount: 0, nextTime: 0,
    _timer: null, _noiseBuf: null,
    _buses: null, _sends: null,
    _pad: null, _wind: null, _shimmer: null, _siren: null,
    _ambNodes: [],
    _pat: null,
    _lastMute: false, _duck: 1,
    _stopToken: 0, _lastResumeTry: 0,

    /* ---------- واجهة عامة ---------- */

    /* يبدأ الموسيقى (آمن عند التكرار). يعيد true إن كان السياق جاهزًا. */
    start: function () {
      if (!this._ensure()) return false;
      if (this.started) {
        try { if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) {}
        this._rampOut();
        return true;
      }
      this.started = true;
      this.step = 0;
      this.barCount = 0;
      this.bpm = this.targetBpm = TEMPO[this.world][this.mood] || 80;
      this._pat = buildPattern(this.world, this.mood);
      this._lastMute = isMuted();
      this._duck = overlayDuck();
      this._buildAmbience();
      this._applyTone(true);
      this._syncPad(this.ctx.currentTime + 0.05, true);
      this._rampOut(0.4);
      this.nextTime = this.ctx.currentTime + 0.1;
      var self = this;
      this._timer = setInterval(function () { self._tick(); }, 30);
      return true;
    },

    /*
     * يغيّر الحالة/العالم بسلاسة (السرعة تتدرج، الأنماط تتبدل عند الخطوة التالية).
     * يقبل null/undefined لاستنتاج القيمة من state إن توفّرت.
     */
    update: function (mood, worldKey) {
      var w = this._resolveWorld(worldKey);
      var m = this._resolveMood(mood);
      var wChanged = w !== this.world, mChanged = m !== this.mood;
      if (!wChanged && !mChanged) return { mood: this.mood, world: this.world };

      this.world = w;
      this.mood = m;
      this.targetBpm = TEMPO[w][m] || this.targetBpm;
      this._pat = buildPattern(w, m);
      this._applyTone();

      if (this.started && this.ctx) {
        if (mChanged && m === 'victory') this._fanfare(this.ctx.currentTime + 0.06);
        if (wChanged) this._riser(this.ctx.currentTime + 0.04);
      }
      return { mood: this.mood, world: this.world };
    },

    /* تلاشٍ وإيقاف الجدولة. السياق يبقى ليُعاد التشغيل بسرعة. */
    stop: function () {
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
      this.started = false;
      if (!this.ctx) return;
      try {
        this.out.gain.cancelScheduledValues(this.ctx.currentTime);
        this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      } catch (e) {}
      var self = this;
      var token = ++this._stopToken;
      setTimeout(function () {
        if (!self.started && token === self._stopToken) self._killAmbience();
      }, 700);
    },

    /* ---------- تهيئة سياق الصوت ---------- */
    _ensure: function () {
      if (this.ctx) {
        try { if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) {}
        return this.ctx.state !== 'closed';
      }
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return false;
      try {
        // إعادة استخدام سياق الصوت الموجود (07) إن أمكن لتفادي تعدد السياقات
        var existing = null;
        var a = globalAudioSys();
        if (a && a.ctx && a.ctx.state !== 'closed' && typeof a.ctx.createGain === 'function') existing = a.ctx;

        var ctx = existing || new AC();
        this.ctx = ctx;
        if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }

        // سلسلة المخرج: ماستر → ضاغط → المكبّر
        var out = ctx.createGain(); out.gain.value = 0;
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 4;
        comp.attack.value = 0.006; comp.release.value = 0.24;
        out.connect(comp); comp.connect(ctx.destination);
        this.out = out;

        // حافلات الطبقات الأربع
        this._buses = {};
        var names = ['drums', 'bass', 'lead', 'pad'];
        var levels = { drums: 0.85, bass: 0.8, lead: 0.7, pad: 0.55 };
        for (var i = 0; i < names.length; i++) {
          var g = ctx.createGain();
          g.gain.value = levels[names[i]];
          g.connect(out);
          this._buses[names[i]] = g;
        }

        // صدى متتابع للباس الليد + ريفيرب مولّد (Impulse Response)
        this._sends = {};
        var delay = ctx.createDelay(1.5);
        delay.delayTime.value = 0.28;
        var fb = ctx.createGain(); fb.gain.value = 0.32;
        var damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2200;
        delay.connect(damp); damp.connect(fb); fb.connect(delay);
        var delayWet = ctx.createGain(); delayWet.gain.value = 0.22;
        delay.connect(delayWet); delayWet.connect(out);
        this._sends.delay = delay;

        try {
          var len = Math.floor(ctx.sampleRate * 2.0);
          var ir = ctx.createBuffer(2, len, ctx.sampleRate);
          for (var ch = 0; ch < 2; ch++) {
            var d = ir.getChannelData(ch);
            for (var j = 0; j < len; j++) d[j] = (Math.random() * 2 - 1) * Math.exp(-j / len * 4.6);
          }
          var conv = ctx.createConvolver(); conv.buffer = ir;
          var revWet = ctx.createGain(); revWet.gain.value = 0.5;
          conv.connect(revWet); revWet.connect(out);
          this._sends.reverb = conv;
        } catch (e) { this._sends.reverb = null; }

        // مخزن ضجيج أبيض مشترك (2 ثانية) لكل الآلات والريح
        var nLen = Math.floor(ctx.sampleRate * 2);
        this._noiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
        var nd = this._noiseBuf.getChannelData(0);
        for (var k = 0; k < nLen; k++) nd[k] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; return false; }
      return true;
    },

    // ضبط معامل بسلاسة
    _set: function (param, v, tau) {
      if (!param || !this.ctx) return;
      try { param.setTargetAtTime(v, this.ctx.currentTime, tau || 0.1); } catch (e) {}
    },

    // مستوى المخرج المطلوب: صفر عند الكتم، ويُخفض عند القوائم.
    _targetOut: function () { return isMuted() ? 0 : 0.55 * overlayDuck(); },

    _rampOut: function (tau) {
      if (!this.out || !this.ctx) return;
      try { this.out.gain.setTargetAtTime(this._targetOut(), this.ctx.currentTime, tau || 0.25); } catch (e) {}
    },

    // تنظيف عُقد النوتة بعد انتهائها (مهم لتجنّب تسرّب العُقد)
    _cleanup: function (src, nodes) {
      var arr = nodes || [];
      src.onended = function () {
        try { src.disconnect(); } catch (e) {}
        for (var i = 0; i < arr.length; i++) { try { arr[i].disconnect(); } catch (e) {} }
      };
    },

    /*
     * وصل عقدة إلى حافلة، مع إرسال اختياري للريفيرب والصدى.
     * يعيد عقد الإرسال لتنظيفها مع النوتة.
     */
    _connect: function (node, bus, rev, del) {
      var extras = [];
      if (!this.ctx) return extras;
      var b = (this._buses && this._buses[bus]) || this.out;
      if (b) node.connect(b);
      if (rev && this._sends && this._sends.reverb) {
        var rg = this.ctx.createGain(); rg.gain.value = rev;
        node.connect(rg); rg.connect(this._sends.reverb); extras.push(rg);
      }
      if (del && this._sends && this._sends.delay) {
        var dg = this.ctx.createGain(); dg.gain.value = del;
        node.connect(dg); dg.connect(this._sends.delay); extras.push(dg);
      }
      return extras;
    },

    /* ---------- آلات الإيقاع ---------- */

    _kick: function (t, vel) {
      var ctx = this.ctx;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5 * vel + 0.001, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      o.connect(g);
      var sends = this._connect(g, 'drums', 0.05, 0);
      o.start(t); o.stop(t + 0.3);
      this._cleanup(o, [g].concat(sends));
    },

    _snare: function (t, vel) {
      this._noiseBurst(t, 0.16, 'bandpass', 1900, 1.2, 0.2 * vel, 0.08, 'drums');
      var ctx = this.ctx;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(210, t);
      o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
      g.gain.setValueAtTime(0.09 * vel, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g);
      var sends = this._connect(g, 'drums', 0.05, 0);
      o.start(t); o.stop(t + 0.12);
      this._cleanup(o, [g].concat(sends));
    },

    _hat: function (t, vel, open) {
      this._noiseBurst(t, open ? 0.28 : 0.05, 'highpass', 8200, 0.8, 0.07 * vel, 0.02, 'drums');
    },

    _shaker: function (t, vel) {
      this._noiseBurst(t, 0.04, 'bandpass', 6800, 1.4, 0.035 * vel, 0, 'drums');
    },

    _clap: function (t, vel) {
      for (var i = 0; i < 3; i++) {
        this._noiseBurst(t + i * 0.012, 0.09, 'bandpass', 1500, 1.6,
          Math.max(0.005, (0.07 - i * 0.015) * vel), 0.1, 'drums');
      }
    },

    // دم الدرابوكة (نغمة عميقة قصيرة)
    _dum: function (t, vel) {
      var ctx = this.ctx;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(54, t + 0.14);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.36 * vel + 0.001, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      var sends = this._connect(g, 'drums', 0.12, 0);
      o.start(t); o.stop(t + 0.26);
      this._cleanup(o, [g].concat(sends));
      this._noiseBurst(t, 0.03, 'lowpass', 600, 0.7, 0.05 * vel, 0, 'drums');
    },

    // تك الدرابوكة (نقرة حادة)
    _tak: function (t, vel) {
      this._noiseBurst(t, 0.045, 'bandpass', 3400, 2.2, 0.09 * vel, 0.05, 'drums');
      var ctx = this.ctx;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(920, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.04 * vel + 0.001, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      o.connect(g);
      var sends = this._connect(g, 'drums', 0.04, 0);
      o.start(t); o.stop(t + 0.07);
      this._cleanup(o, [g].concat(sends));
    },

    // نفخة ضجيج عامة (صنج/تصفيق/نفَس/ريزر)
    _noiseBurst: function (t, dur, type, freq, q, gain, rev, bus) {
      if (!this.ctx || !this._noiseBuf) return;
      var ctx = this.ctx;
      var n = ctx.createBufferSource(); n.buffer = this._noiseBuf;
      var f = ctx.createBiquadFilter();
      f.type = type || 'lowpass';
      f.frequency.value = freq || 800;
      f.Q.value = q || 0.8;
      var g = ctx.createGain();
      var peak = (typeof gain === 'number') ? Math.max(0.001, gain) : 0.1;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(f); f.connect(g);
      var sends = this._connect(g, bus || 'drums', rev || 0, 0);
      n.start(t, Math.random() * 1.5);
      n.stop(t + dur + 0.05);
      this._cleanup(n, [f, g].concat(sends));
    },

    /* ---------- الباس ---------- */
    _bass: function (t, midi, dur, vel) {
      var ctx = this.ctx, f = midiToFreq(midi);
      var o = ctx.createOscillator();
      o.type = this.mood === 'chase' ? 'sawtooth' : 'triangle';
      o.frequency.value = f;
      var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f / 2;
      var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2.5;
      fl.frequency.setValueAtTime(900, t);
      fl.frequency.exponentialRampToValueAtTime(260, t + Math.max(0.08, dur * 0.7));
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16 * vel + 0.001, t + 0.02);
      g.gain.setValueAtTime(0.16 * vel, t + Math.max(0.05, dur - 0.06));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(fl); o2.connect(fl); fl.connect(g);
      var sends = this._connect(g, 'bass', 0.03, 0);
      o.start(t); o.stop(t + dur + 0.05);
      o2.start(t); o2.stop(t + dur + 0.05);
      this._cleanup(o, [fl, g].concat(sends));
    },

    /* ---------- الليد ---------- */
    _lead: function (t, midi, cents, dur, vel, style) {
      var ctx = this.ctx, f = midiToFreq(midi);
      var o, g = ctx.createGain(), fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      var rev = 0.3, del = 0.15, extra = [];

      if (style === 'bell') {
        /* جرس فضائي: نغمة أساسية + جزئيات غير متناغمة + ذيل طويل */
        o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        var p2 = ctx.createOscillator(); p2.type = 'sine'; p2.frequency.value = f * 2.76; p2.detune.value = -6;
        var g2 = ctx.createGain(); g2.gain.value = 0.25;
        var p3 = ctx.createOscillator(); p3.type = 'sine'; p3.frequency.value = f * 5.4;
        var g3 = ctx.createGain(); g3.gain.value = 0.08;
        p2.connect(g2); g2.connect(g); p3.connect(g3); g3.connect(g);
        fl.frequency.value = 4200;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.11 * vel + 0.001, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.6, dur * 2.2));
        p2.start(t); p3.start(t);
        p2.stop(t + dur * 2.4); p3.stop(t + dur * 2.4);
        this._cleanup(p2, [g2]); this._cleanup(p3, [g3]);
        rev = 0.55; del = 0.35;
      } else if (style === 'flute') {
        /* ناي شرقي: جيب ناعم + مثلث رفيع + فيبراتو + نفَس */
        o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        var oT = ctx.createOscillator(); oT.type = 'triangle'; oT.frequency.value = f; oT.detune.value = 4;
        var gT = ctx.createGain(); gT.gain.value = 0.35;
        oT.connect(gT); gT.connect(fl);
        var vib = ctx.createOscillator(); vib.type = 'sine'; vib.frequency.value = 5.2;
        var vg = ctx.createGain(); vg.gain.value = f * 0.008;
        vib.connect(vg); vg.connect(o.frequency);
        fl.frequency.value = 2600; fl.Q.value = 0.6;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.12 * vel + 0.001, t + 0.06);
        g.gain.setValueAtTime(0.12 * vel, t + Math.max(0.08, dur - 0.1));
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.start(t); oT.start(t); vib.start(t);
        o.stop(t + dur + 0.05); oT.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
        extra.push(vib, vg);
        this._cleanup(oT, [gT]);
        this._noiseBurst(t, 0.12, 'bandpass', Math.min(8000, f * 3), 1.8, 0.02 * vel, 0.1, 'lead');
        rev = 0.45; del = 0.2;
      } else if (style === 'staccato') {
        /* نغمة توتر سريعة للمطاردة */
        o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
        var o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f * 1.005;
        fl.type = 'bandpass'; fl.frequency.value = Math.min(6000, f * 2.2); fl.Q.value = 1.4;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.07 * vel + 0.001, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.08, dur * 0.9));
        o2.connect(fl);
        o2.start(t); o2.stop(t + dur + 0.05);
        this._cleanup(o2, []);
        rev = 0.18; del = 0.1;
      } else {
        /* عود/بلوك مدينة: مثلث + منشار منزاح عبر مرشح سريع الزوال */
        o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        var oS = ctx.createOscillator(); oS.type = 'sawtooth'; oS.frequency.value = f; oS.detune.value = 7;
        var gS = ctx.createGain(); gS.gain.value = 0.28;
        oS.connect(gS); gS.connect(fl);
        fl.frequency.setValueAtTime(3000, t);
        fl.frequency.exponentialRampToValueAtTime(800, t + 0.3);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.13 * vel + 0.001, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.2, dur));
        oS.start(t); oS.stop(t + dur + 0.05);
        this._cleanup(oS, [gS]);
      }

      if (cents) { try { o.detune.setValueAtTime(cents, t); } catch (e) {} }
      o.connect(fl); fl.connect(g);
      var sends = this._connect(g, 'lead', rev, del);
      var tail = style === 'bell' ? Math.max(dur * 2.4, 1.4) : dur + 0.05;
      o.start(t); o.stop(t + tail);
      this._cleanup(o, [fl, g].concat(extra, sends));
    },

    /* ---------- الأجواء المستمرة (وسادة/ريح/وميض/صافرة) ---------- */
    _buildAmbience: function () {
      if (!this.ctx || this._pad) return;
      var ctx = this.ctx;
      this._ambNodes = [];

      // وسادة متنفّسة: 3 مذبذبات منزاحة عبر مرشّح منخفض يتحرك ببطء
      var padGain = ctx.createGain(); padGain.gain.value = 0;
      var padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass'; padFilter.frequency.value = 900; padFilter.Q.value = 0.4;
      padFilter.connect(padGain);
      var padExtra = this._connect(padGain, 'pad', 0.5, 0);
      this._ambNodes.push(padGain, padFilter);
      for (var pe = 0; pe < padExtra.length; pe++) this._ambNodes.push(padExtra[pe]);

      var padOscs = [];
      var detunes = [-7, 0, 7];
      for (var i = 0; i < 3; i++) {
        var o = ctx.createOscillator();
        o.type = i === 1 ? 'triangle' : 'sawtooth';
        o.frequency.value = midiToFreq(50 + i * 5);
        o.detune.value = detunes[i];
        var og = ctx.createGain(); og.gain.value = i === 1 ? 0.5 : 0.25;
        o.connect(og); og.connect(padFilter); o.start();
        padOscs.push(o);
        this._ambNodes.push(o, og);
      }
      var padLfo = ctx.createOscillator(); padLfo.frequency.value = 0.07;
      var padLfoGain = ctx.createGain(); padLfoGain.gain.value = 220;
      padLfo.connect(padLfoGain); padLfoGain.connect(padFilter.frequency); padLfo.start();
      this._ambNodes.push(padLfo, padLfoGain);
      this._pad = { gain: padGain, filter: padFilter, oscs: padOscs };

      // ريح/همس بيئي: ضجيج متكرر عبر مرشّح حزمي متحرك
      var wind = ctx.createBufferSource(); wind.buffer = this._noiseBuf; wind.loop = true;
      var windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass'; windFilter.frequency.value = 800; windFilter.Q.value = 0.5;
      var windGain = ctx.createGain(); windGain.gain.value = 0;
      wind.connect(windFilter); windFilter.connect(windGain);
      var windExtra = this._connect(windGain, 'pad', 0.1, 0);
      wind.start();
      var windLfo = ctx.createOscillator(); windLfo.frequency.value = 0.11;
      var windLfoGain = ctx.createGain(); windLfoGain.gain.value = 320;
      windLfo.connect(windLfoGain); windLfoGain.connect(windFilter.frequency); windLfo.start();
      this._ambNodes.push(wind, windFilter, windGain, windLfo, windLfoGain);
      for (var we = 0; we < windExtra.length; we++) this._ambNodes.push(windExtra[we]);
      this._wind = { gain: windGain, filter: windFilter };

      // وميض فضائي عالي بتريمولو بطيء
      var shimmerOsc = ctx.createOscillator();
      shimmerOsc.type = 'sine'; shimmerOsc.frequency.value = midiToFreq(86);
      var shTrem = ctx.createOscillator(); shTrem.frequency.value = 0.6;
      var shTremG = ctx.createGain(); shTremG.gain.value = 0.5;
      var shimmerGain = ctx.createGain(); shimmerGain.gain.value = 0;
      shTrem.connect(shTremG); shTremG.connect(shimmerGain.gain);
      shimmerOsc.connect(shimmerGain);
      var shExtra = this._connect(shimmerGain, 'lead', 0.7, 0.3);
      shimmerOsc.start(); shTrem.start();
      this._ambNodes.push(shimmerOsc, shTrem, shTremG, shimmerGain);
      for (var se = 0; se < shExtra.length; se++) this._ambNodes.push(shExtra[se]);
      this._shimmer = { gain: shimmerGain, osc: shimmerOsc };

      // صافرة شرطة (صامتة إلا في المطاردة)
      var sirenOsc = ctx.createOscillator(); sirenOsc.type = 'square'; sirenOsc.frequency.value = 780;
      var sirenLfo = ctx.createOscillator(); sirenLfo.type = 'square'; sirenLfo.frequency.value = 1.7;
      var sirenLfoGain = ctx.createGain(); sirenLfoGain.gain.value = 140;
      sirenLfo.connect(sirenLfoGain); sirenLfoGain.connect(sirenOsc.frequency);
      var sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass'; sirenFilter.frequency.value = 900; sirenFilter.Q.value = 1.2;
      var sirenGain = ctx.createGain(); sirenGain.gain.value = 0;
      sirenOsc.connect(sirenFilter); sirenFilter.connect(sirenGain);
      var siExtra = this._connect(sirenGain, 'lead', 0.4, 0);
      sirenOsc.start(); sirenLfo.start();
      this._ambNodes.push(sirenOsc, sirenLfo, sirenLfoGain, sirenFilter, sirenGain);
      for (var sie = 0; sie < siExtra.length; sie++) this._ambNodes.push(siExtra[sie]);
      this._siren = { gain: sirenGain, filter: sirenFilter };
    },

    _killAmbience: function () {
      for (var i = 0; i < this._ambNodes.length; i++) {
        var n = this._ambNodes[i];
        try { if (n.stop) n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      }
      this._ambNodes = [];
      this._pad = this._wind = this._shimmer = this._siren = null;
    },

    // مزامنة الوسادة مع أكورد الشريط الحالي
    _syncPad: function (t, immediate) {
      if (!this._pad) return;
      var chord = this._chordRoot(this.barCount);
      var notes = [chord + 12, chord + 19, chord + 24];
      for (var i = 0; i < this._pad.oscs.length; i++) {
        try {
          this._pad.oscs[i].frequency.setTargetAtTime(
            midiToFreq(notes[i]), t, immediate ? 0.02 : 0.35);
        } catch (e) {}
      }
      if (this._shimmer) {
        try { this._shimmer.osc.frequency.setTargetAtTime(midiToFreq(chord + 36), t, 0.8); } catch (e) {}
      }
    },

    // تطبيق لون العالم + طاقة الحالة على طبقة الأجواء
    _applyTone: function (immediate) {
      if (!this.ctx || !this._pad) return;
      var tone = WORLD_TONE[this.world] || WORLD_TONE.city;
      var energy = MOOD_ENERGY[this.mood] || 0.3;
      var tau = immediate ? 0.05 : 0.6;
      this._set(this._pad.filter.frequency, tone.padCut + energy * 500, tau);
      this._set(this._pad.gain.gain, tone.padGain * (0.75 + energy * 0.6), tau);
      if (this._wind) {
        this._set(this._wind.filter.frequency, tone.windCut, tau);
        this._set(this._wind.gain.gain, tone.windGain * (this.mood === 'calm' ? 1.15 : 1), tau);
      }
      if (this._shimmer) {
        this._set(this._shimmer.gain.gain, tone.shimmer * (this.mood === 'chase' ? 0.35 : 1), tau);
      }
      if (this._siren) {
        this._set(this._siren.gain.gain, this.mood === 'chase' ? 0.022 : 0, 0.4);
      }
    },

    /* ---------- الأكوردات والإيقاع ---------- */

    _chordRoot: function (bar) {
      var prog = PROGRESSIONS[this.world] || PROGRESSIONS.city;
      // في الهدوء والفضاء نُطيل كل أكورد على شريطين
      var hold = (this.mood === 'calm' || this.world === 'space') ? 2 : 1;
      var idx = Math.floor(bar / hold) % prog.length;
      return prog[idx];
    },

    _stepDur: function () { return 60 / this.bpm / 4; },

    _hash: function (a, b) {
      var h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) % 1000;
    },

    /* ---------- الجدولة ---------- */
    _tick: function () {
      if (!this.ctx || !this.started) return;
      var ctx = this.ctx, now = ctx.currentTime;
      var muted = isMuted();

      if (muted !== this._lastMute) {
        this._lastMute = muted;
        this._rampOut(0.18);
        if (!muted) this._syncPad(now + 0.05);
      }
      var duck = overlayDuck();
      if (duck !== this._duck) { this._duck = duck; this._rampOut(0.4); }

      if (muted) {
        // لا نجدول أثناء الكتم، ونُبقي المؤشر قريبًا من الآن كي لا تنفجر النوتات لاحقًا
        this.nextTime = now + 0.12;
        return;
      }
      if (ctx.state === 'suspended') {
        // بعض المتصفحات تسمح بالاستئناف فقط بعد لمسة؛ نحاول بهدوء كل نصف ثانية
        if (now - this._lastResumeTry > 0.5) {
          this._lastResumeTry = now;
          try { ctx.resume(); } catch (e) {}
        }
        this.nextTime = now + 0.1;
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) { this.nextTime = now + 0.1; return; }
      if (this.nextTime < now - 0.3) this.nextTime = now + 0.05;

      var guard = 0;
      while (this.nextTime < now + 0.18 && guard < 24) {
        this._scheduleStep(this.step, this.nextTime);
        this.bpm += (this.targetBpm - this.bpm) * 0.02; // انتقال ناعم للسرعة
        this.nextTime += this._stepDur();
        this.step = (this.step + 1) % 16;
        if (this.step === 0) this.barCount++;
        guard++;
      }
    },

    _scheduleStep: function (s, t) {
      var p = this._pat || buildPattern(this.world, this.mood);
      var chord = this._chordRoot(this.barCount);
      var sd = this._stepDur();
      var energy = p.energy;

      if (s === 0) this._syncPad(t);

      // الإيقاع
      if (p.kick[s]) this._kick(t, p.kick[s] * (0.8 + energy * 0.3));
      if (p.snare[s]) this._snare(t, p.snare[s]);
      if (p.hat[s]) this._hat(t, p.hat[s], false);
      if (p.openHat[s]) this._hat(t, p.openHat[s], true);
      if (p.dum[s]) this._dum(t, p.dum[s]);
      if (p.tak[s]) this._tak(t, p.tak[s]);
      if (p.shaker[s]) this._shaker(t, p.shaker[s]);
      if (p.clap[s]) this._clap(t, p.clap[s]);

      // الباس
      this._bassStep(s, t, chord, sd);
      // الليد
      this._leadStep(s, t, sd);
    },

    _bassStep: function (s, t, chord, sd) {
      var mode = (this._pat && this._pat.bassMode) || 'root';
      var root = chord; // أوكتاف 2 مريح للباس (D2 ≈ 73Hz)
      if (mode === 'drone') {
        if (s === 0) this._bass(t, root, sd * 8, 0.9);
        else if (s === 8) this._bass(t, root + 7, sd * 7, 0.55);
      } else if (mode === 'root') {
        if (s === 0) this._bass(t, root, sd * 6, 0.9);
        else if (s === 8) this._bass(t, root + 5, sd * 6, 0.6);
      } else if (mode === 'pulse') {
        if (s % 4 === 0) this._bass(t, s === 8 ? root + 7 : root, sd * 2.4, s === 0 ? 0.95 : 0.65);
        else if (s === 14) this._bass(t, root + 12, sd * 1.4, 0.5);
      } else if (mode === 'pulse2') {
        if (s % 2 === 0) this._bass(t, s === 14 ? root + 6 : root, sd * 1.4, s % 4 === 0 ? 0.9 : 0.55);
        else if (s === 15) this._bass(t, root + 1, sd * 1.2, 0.7); // اقتراب كروماتي
      } else if (mode === 'victory') {
        if (s === 0 || s === 8) this._bass(t, root, sd * 3, 0.9);
        else if (s === 4) this._bass(t, root + 7, sd * 2, 0.65);
        else if (s === 12) this._bass(t, root + 12, sd * 2, 0.6);
        else if (s === 14) this._bass(t, root + 5, sd * 1.5, 0.5);
      }
    },

    _leadStep: function (s, t, sd) {
      var rhythm = LEAD_RHYTHMS[this.mood] || LEAD_RHYTHMS.calm;
      var slot = -1, durSteps = 2;
      for (var i = 0; i < rhythm.length; i++) {
        if (rhythm[i][0] === s) { slot = i; durSteps = rhythm[i][1]; break; }
      }
      if (slot < 0) return;

      var motifSet = MOTIFS[this.world] || MOTIFS.city;
      var motif = motifSet[this.mood] || motifSet.calm;
      var deg = motif[(slot + this.barCount * 2) % motif.length];
      var oct = this.mood === 'calm' ? 0 : 1;
      var scale = SCALES[this.world] || SCALES.city;
      var info = scaleInfo(deg, oct, scale);
      var style = (this._pat && this._pat.leadStyle) || 'pluck';
      var vel = slot % 2 ? 0.75 : 1;
      var dur = Math.max(0.08, durSteps * sd);

      // زخرفة قبل النوتات الطويلة (نغمة مرور خفيفة)
      if (durSteps >= 3 && this._hash(this.barCount, s) % 3 === 0) {
        var gInfo = scaleInfo(deg - 1, oct, scale);
        var gt = t - 0.07;
        if (gt > this.ctx.currentTime) this._lead(gt, gInfo.midi, gInfo.cents, 0.06, 0.4, style);
      }
      this._lead(t, info.midi, info.cents, dur, vel, style);
    },

    /* فانفير الفوز — يُعزف مرة واحدة ثم يستمر اللحن الاحتفالي */
    _fanfare: function (t) {
      if (!this.ctx || !this.started) return;
      var scale = SCALES[this.world] || SCALES.city;
      var seq = [0, 2, 4, 7, 9, 11, 14];
      for (var i = 0; i < seq.length; i++) {
        var info = scaleInfo(seq[i], 1, scale);
        this._lead(t + i * 0.09, info.midi, info.cents, 0.5, 0.9, 'bell');
      }
      this._bass(t, this._chordRoot(this.barCount), 1.2, 1);
    },

    /* ريزر انتقالي خفيف عند تبديل العالم */
    _riser: function (t) {
      if (!this.ctx) return;
      var ctx = this.ctx;
      var n = ctx.createBufferSource(); n.buffer = this._noiseBuf;
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
      f.frequency.setValueAtTime(300, t);
      f.frequency.exponentialRampToValueAtTime(4200, t + 1.1);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.9);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      n.connect(f); f.connect(g);
      var sends = this._connect(g, 'lead', 0.4, 0);
      n.start(t, Math.random()); n.stop(t + 1.25);
      this._cleanup(n, [f, g].concat(sends));
    },

    /* ---------- استنتاج العالم والحالة ---------- */

    _resolveWorld: function (key) {
      if (key === null || key === undefined) {
        var gs = gameState();
        var k = gs && gs.themeKey ? gs.themeKey : null;
        return k ? this._worldFromKey(k) : this.world;
      }
      if (typeof key !== 'string') return this.world;
      return this._worldFromKey(key.toLowerCase());
    },

    _worldFromKey: function (k) {
      if (!k) return this.world;
      k = String(k).toLowerCase();
      if (WORLD_ALIASES[k]) return WORLD_ALIASES[k];

      // مفتاح غير معروف (عالم عشوائي/جديد): نستنتج من خصائص THEMES إن توفرت
      var themes = root.THEMES;
      var gs = gameState();
      var th = themes && (themes[k] || (gs && gs.themeKey && themes[gs.themeKey]));
      if (th) {
        if (th.space) return 'space';
        if (th.dunes) return 'desert';
        if (th.water || (th.trees || 0) > 110) return 'forest';
        return 'city';
      }
      return this.world; // لا نعرف: نُبقي العالم الحالي بدل قفزة عشوائية
    },

    _resolveMood: function (mood) {
      if (mood === null || mood === undefined) return this._inferMood();
      if (typeof mood !== 'string') return this.mood;
      var m = mood.toLowerCase().trim();
      return MOOD_ALIASES[m] || this.mood;
    },

    // استنتاج الحالة من الواقع: قائمة الفوز، المطاردة، السيارة، القائمة الرئيسية.
    _inferMood: function () {
      var gs = gameState();
      if (!gs) return this.mood;
      try {
        if (gs.mode === 'menu') return 'calm';
        if (typeof document !== 'undefined') {
          var win = document.getElementById('winMenu');
          if (win && !win.hidden) return 'victory';
        }
        // أي حقل مطاردة مستقبلي في اللعبة يكفي (wanted/heat/chase)
        if ((gs.wanted || 0) > 0 || (gs.heat || 0) > 0 || gs.chase) return 'chase';
        if (gs.currentCar && Math.abs(gs.currentCar.speed || 0) > 8) return 'drive';
        if (gs.mode === 'game') return 'calm';
      } catch (e) {}
      return this.mood;
    }
  };

  /* ============================================================
     الواجهة العامة
     ============================================================ */
  function startMusic() { return Music.start(); }
  function updateMusic(mood, worldKey) { return Music.update(mood, worldKey); }
  function stopMusic() { return Music.stop(); }

  // محاولة استئناف السياق بعد أول تفاعل (سياسة المتصفحات للتشغيل التلقائي)
  if (root.addEventListener) {
    var resume = function () {
      if (Music.ctx && Music.started) {
        try { if (Music.ctx.state === 'suspended') Music.ctx.resume(); } catch (e) {}
      }
    };
    root.addEventListener('pointerdown', resume);
    root.addEventListener('keydown', resume);
  }

  root.startMusic = startMusic;
  root.updateMusic = updateMusic;
  root.stopMusic = stopMusic;
  root.AdaptiveMusic = Music;
})();
