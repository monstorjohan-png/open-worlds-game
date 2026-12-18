/*
 * 07 — صوت ومؤثرات جسيمات محسّنة (WebAudio فقط، بدون أي ملفات صوتية خارجية)
 * --------------------------------------------------------------------------
 * الدمج مع index.html الحالي (دون أي تغيير في واجهة النداء الحالية):
 *
 * 1) الصوت: استبدل كائن AudioSys القديم بهذا الكائن داخل <script type="module">.
 *    (تحميل هذا الملف كسكريبت مستقل يعرّض window.AudioSys للإضافات الخارجية
 *     فقط، ولا يغيّر استدعاءات الوحدة الداخلية المرتبطة بالثابت المحلي.)
 *
 * 2) النيترو: مرّر الحالة كمعامل رابع اختياري — الدالتان القديمتان تظلان سليمتين:
 *      AudioSys.setEngine(car.speed, throttle, true, state.nitroActive);
 *    يمكن أيضًا تمرير كائن: { nitro:true, drift:0..1, handbrake:true }.
 *    ملاحظة: المعامل الرابع الغائب يعني "أبقِ حالة النيترو السابقة" (Sticky)،
 *    لذا يكفي تحديث موقع واحد حتى لو بقي نداء animate القديم كما هو.
 *    وعند setEngine(..., false) تُصفَّر كل الأصوات والحالة اللاصقة.
 *
 * 3) اصطدام حسب القوة (اختياري): AudioSys.bump(Math.abs(car.speed) / 25);
 *    وجواهر متدرجة النغمة (اختياري): AudioSys.collect(state.collected.size);
 *    وبدون وسيط يعمل bump() بقوة افتراضية متوسطة، وتتصاعد نغمة collect()
 *    بعدّاد داخلي يعود للبداية بعد 3.5 ثانية من الخمول.
 *
 * 4) الجسيمات: نادِ كل إطار (بعد updateEffects الأصلية):
 *      const drift = EnhancedFX.updateCarFX(car, dt, { nitro: state.nitroActive, handbrake: state.keys['Space'], steer });
 *      EnhancedFX.update(dt);
 *    ثم مرّر drift إلى setEngine (الخطوة 2) ليظهر صوت الانزلاق مع الدخان.
 *    أو استبدل جسم updateEffects الأصلية بـ EnhancedFX.updateEffects(dt)
 *    فهي تعالج قائمة state.effects القديمة وقائمة المؤثرات الجديدة معًا.
 *    لا تستدعِ الاثنتين معًا لـ updateEffects.
 */
(function () {
  'use strict';

  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});

  function clampN(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function clamp01(v) { return clampN(typeof v === 'number' && isFinite(v) ? v : 0, 0, 1); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function nowMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  function angDiff(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  // الوصول الآمن لحالة اللعبة (تعمل داخل الوحدة أو بشكل مستقل)
  function gameState() {
    try { return (typeof state !== 'undefined' && state) ? state : null; } catch (e) { return null; }
  }
  function isMuted(sys) {
    var gs = gameState();
    return !!(sys.muted || (gs && gs.muted));
  }

  /* ============================================================
     AudioSys — نفس الواجهة الحالية مع محرك متعدد الطبقات
     ============================================================ */
  var AudioSys = {
    ctx: null, master: null, engineOsc: null, engineGain: null, engineFilter: null, subOsc: null,
    muted: false,
    _send: null, _noiseBuf: null,
    _harmOsc: null, _detOsc: null, _exhGain: null,
    _nitroGain: null, _whistleOsc: null, _whistleGain: null,
    _skidGain: null, _skidFilter: null,
    _nitroOn: false, _skidLevel: 0,
    _collectStep: 0, _lastCollectAt: 0,
    _lastBumpAt: 0, _lastBackfireAt: 0,

    /* إنشاء سياق الصوت وبناء كل الطبقات مرة واحدة (آمن عند التكرار) */
    ensure: function () {
      if (this.ctx) { if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} } return this.ctx; }
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        var ctx = new AC();
        this.ctx = ctx;

        // سلسلة رئيسية: ماستر -> ضاغط (يمنع التشويش) -> السماعة
        this.master = ctx.createGain(); this.master.gain.value = 0.9;
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.18;
        this.master.connect(comp); comp.connect(ctx.destination);

        // صدى قصير مولّد برمجيًا (Impulse Response) لمسات الفوز والجواهر والواجهة
        try {
          var len = Math.floor(ctx.sampleRate * 0.9);
          var ir = ctx.createBuffer(2, len, ctx.sampleRate);
          for (var ch = 0; ch < 2; ch++) {
            var d = ir.getChannelData(ch);
            for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / len * 5);
          }
          var conv = ctx.createConvolver(); conv.buffer = ir;
          var wet = ctx.createGain(); wet.gain.value = 0.35;
          this._send = ctx.createGain(); this._send.gain.value = 0.4;
          this._send.connect(conv); conv.connect(wet); wet.connect(comp);
        } catch (e) { this._send = null; }

        // مخزن ضجيج أبيض مشترك يدوم ثانيتين (محرك/نيترو/انزلاق/اصطدامات)
        var nLen = ctx.sampleRate * 2;
        this._noiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
        var nd = this._noiseBuf.getChannelData(0);
        for (var j = 0; j < nLen; j++) nd[j] = Math.random() * 2 - 1;

        // --- طبقات المحرك: منشار رئيسي + مربع عميق + مثلث مزدوج التردد + منشار منزاح قليلًا ---
        this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
        this.engineFilter = ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420; this.engineFilter.Q.value = 1.1;
        this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 62;
        this.subOsc = ctx.createOscillator(); this.subOsc.type = 'square'; this.subOsc.frequency.value = 31;
        this._harmOsc = ctx.createOscillator(); this._harmOsc.type = 'triangle'; this._harmOsc.frequency.value = 124;
        this._detOsc = ctx.createOscillator(); this._detOsc.type = 'sawtooth'; this._detOsc.frequency.value = 62; this._detOsc.detune.value = 9;
        this.engineOsc.connect(this.engineFilter); this.subOsc.connect(this.engineFilter);
        this._harmOsc.connect(this.engineFilter); this._detOsc.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
        this.engineOsc.start(); this.subOsc.start(); this._harmOsc.start(); this._detOsc.start();

        // نفَس العادم: ضجيج منخفض يتبع الخانق
        var exh = ctx.createBufferSource(); exh.buffer = this._noiseBuf; exh.loop = true;
        var exhF = ctx.createBiquadFilter(); exhF.type = 'lowpass'; exhF.frequency.value = 520;
        this._exhGain = ctx.createGain(); this._exhGain.gain.value = 0;
        exh.connect(exhF); exhF.connect(this._exhGain); this._exhGain.connect(this.engineFilter); exh.start();

        // --- النيترو: هسهسة ضجيج عالية + صفير جيبي خافت يصعد مع السرعة ---
        var hiss = ctx.createBufferSource(); hiss.buffer = this._noiseBuf; hiss.loop = true;
        var hissF = ctx.createBiquadFilter(); hissF.type = 'highpass'; hissF.frequency.value = 3200;
        this._nitroGain = ctx.createGain(); this._nitroGain.gain.value = 0;
        hiss.connect(hissF); hissF.connect(this._nitroGain); this._nitroGain.connect(this.master); hiss.start();
        this._whistleOsc = ctx.createOscillator(); this._whistleOsc.type = 'sine'; this._whistleOsc.frequency.value = 1600;
        this._whistleGain = ctx.createGain(); this._whistleGain.gain.value = 0;
        this._whistleOsc.connect(this._whistleGain); this._whistleGain.connect(this.master); this._whistleOsc.start();

        // --- الانزلاق/الفرامل: ضجيج بحزمة ترددية حادة ---
        var skid = ctx.createBufferSource(); skid.buffer = this._noiseBuf; skid.loop = true; skid.playbackRate.value = 0.9;
        this._skidFilter = ctx.createBiquadFilter();
        this._skidFilter.type = 'bandpass'; this._skidFilter.frequency.value = 900; this._skidFilter.Q.value = 1.7;
        this._skidGain = ctx.createGain(); this._skidGain.gain.value = 0;
        skid.connect(this._skidFilter); this._skidFilter.connect(this._skidGain); this._skidGain.connect(this.master); skid.start();
      } catch (e) { this.ctx = null; return null; }
      return this.ctx;
    },

    _set: function (param, value, tau) {
      if (!param) return;
      try { param.setTargetAtTime(value, this.ctx.currentTime, tau || 0.08); } catch (e) {}
    },

    /* انفجار ضجيج قصير واحد (اصطدامات، هسهسة، نداءات) */
    _noise: function (o) {
      if (!this.ctx || !this._noiseBuf || isMuted(this)) return;
      o = o || {};
      var dur = o.dur || 0.15, delay = o.delay || 0, t = this.ctx.currentTime + delay;
      var src = this.ctx.createBufferSource(); src.buffer = this._noiseBuf;
      src.playbackRate.value = o.rate || 1;
      var f = this.ctx.createBiquadFilter();
      f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.8;
      f.frequency.setValueAtTime(o.freq || 800, t);
      if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t + dur);
      var g = this.ctx.createGain();
      g.gain.setValueAtTime(o.gain || 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      if (this._send) g.connect(this._send);
      try { src.start(t, Math.random() * 1.2); src.stop(t + dur + 0.05); } catch (e) {}
    },

    /* نغمة واحدة — نفس توقيع النسخة الأصلية تمامًا */
    tone: function (freq, dur, type, gain, delay, slideTo) {
      if (dur === undefined) dur = 0.16;
      if (type === undefined) type = 'sine';
      if (gain === undefined) gain = 0.14;
      if (delay === undefined) delay = 0;
      if (slideTo === undefined) slideTo = null;
      if (!this.ctx || isMuted(this)) return;
      if (typeof freq !== 'number' || !(freq > 0)) return;
      var t = this.ctx.currentTime + delay;
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slideTo && slideTo > 0) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      if (this._send) g.connect(this._send);
      o.start(t); o.stop(t + dur + 0.03);
    },

    /* جمع جوهرة: سلّم بنتونك صاعد مع كل جوهرة (الوسيط: عدد الجواهر المجموعة) */
    collect: function (count) {
      var now = nowMs();
      if (typeof count === 'number' && isFinite(count)) {
        this._collectStep = Math.max(0, Math.floor(count) - 1);
      } else if (now - this._lastCollectAt > 3500) {
        this._collectStep = 0;
      } else {
        this._collectStep = (this._collectStep || 0) + 1;
      }
      this._lastCollectAt = now;
      var step = clampN(this._collectStep, 0, 23);
      var PENTA = [0, 2, 4, 7, 9]; // سلم بنتونك كبير
      var semi = PENTA[step % 5] + 12 * Math.min(2, Math.floor(step / 5));
      var f = 659.25 * Math.pow(2, semi / 12);
      this.tone(f, 0.16, 'sine', 0.17);
      this.tone(f * 2, 0.12, 'sine', 0.06, 0.045);          // بريق الأوكتاف
      this.tone(f * 1.5, 0.1, 'triangle', 0.05, 0.09);      // خماسية لطيفة
      this._noise({ dur: 0.06, type: 'highpass', freq: 6500, gain: 0.025, delay: 0.02 });
    },

    /* أصوات واجهة: click() افتراضي كالأصل، وأنواع فرعية اختيارية */
    click: function (kind) {
      if (kind === 'hover') { this.tone(920, 0.035, 'sine', 0.05); }
      else if (kind === 'back') { this.tone(520, 0.09, 'triangle', 0.09, 0, 330); }
      else if (kind === 'denied' || kind === 'error') {
        this.tone(150, 0.11, 'square', 0.07); this.tone(150, 0.11, 'square', 0.06, 0.13);
      } else { this.tone(520, 0.08, 'triangle', 0.1); }
    },
    hover: function () { this.click('hover'); },
    back: function () { this.click('back'); },

    /* اصطدام حسب القوة: 0..1 (أو سرعة خام > 1 تُقسَّم على 26) — بلا وسيط: الأصل */
    bump: function (power) {
      var p = 0.45;
      if (typeof power === 'number' && isFinite(power)) p = power > 1 ? clamp01(power / 26) : clamp01(power);
      else if (power && typeof power === 'object' && typeof power.power === 'number') p = clamp01(power.power);
      var now = nowMs();
      if (now - this._lastBumpAt < 80) return; // منع رشقات متتالية
      this._lastBumpAt = now;
      this.tone(115, 0.16 + p * 0.12, 'sine', 0.1 + p * 0.22, 0, 42);                       // ارتطام عميق
      this._noise({ dur: 0.1 + p * 0.16, freq: 380 + p * 1400, gain: 0.1 + p * 0.26 });      // تحطيم
      if (p > 0.6) this.tone(1900 + p * 900, 0.07, 'triangle', 0.05 * p, 0, 700);            // خدش معدني
      if (p > 0.85) this._noise({ dur: 0.18, type: 'highpass', freq: 2500, gain: 0.16, delay: 0.01 }); // سحق
    },

    /* باب سيارة: door(true) للإغلاق، وdoor() للفتح كالأصل */
    door: function (close) {
      if (close === true) {
        this.tone(150, 0.09, 'triangle', 0.13, 0, 85);
        this._noise({ dur: 0.06, type: 'bandpass', freq: 700, q: 1.5, gain: 0.09, delay: 0.07 });
        this.tone(95, 0.12, 'sine', 0.13, 0.07, 60);
      } else {
        this.tone(180, 0.1, 'triangle', 0.13, 0, 120);
        this._noise({ dur: 0.05, type: 'bandpass', freq: 1100, q: 1.5, gain: 0.05, delay: 0.05 });
        this.tone(90, 0.13, 'sine', 0.11, 0.06, 55);
      }
    },

    /* فوز موسيقي قصير: صعود لحني ثم خاتمة متناغمة (~1.3 ثانية) */
    win: function () {
      this._collectStep = 0; this._lastCollectAt = 0;
      var up = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      for (var i = 0; i < up.length; i++) {
        this.tone(up[i], 0.28, 'triangle', 0.13, i * 0.09);
        this.tone(up[i] * 2, 0.18, 'sine', 0.045, i * 0.09 + 0.02);
      }
      var chord = [523.25, 659.25, 783.99, 1046.5];
      for (var k = 0; k < chord.length; k++) this.tone(chord[k], 0.8, 'triangle', 0.06, 0.48);
      this._noise({ dur: 0.5, type: 'highpass', freq: 6000, gain: 0.04, delay: 0.45 });
    },

    /* مستوى صوت الانزلاق/الفرامل مباشرة (يُستعمل داخليًا من setEngine أيضًا) */
    setSkid: function (level) {
      this._skidLevel = clamp01(level);
      if (this.ctx && this._skidGain && !isMuted(this)) this._set(this._skidGain.gain, this._skidLevel * 0.12, 0.06);
      else if (this._skidGain) this._set(this._skidGain.gain, 0, 0.08);
    },

    /* همس النيترو عند الاشتعال وفرقعة العادم عند الفكاك */
    _nitroWhoosh: function () {
      this._noise({ dur: 0.25, type: 'bandpass', freq: 400, freqEnd: 3000, q: 1.2, gain: 0.12 });
      this.tone(600, 0.18, 'sine', 0.05, 0, 1400);
    },
    _backfire: function () {
      var now = nowMs();
      if (now - this._lastBackfireAt < 200) return;
      this._lastBackfireAt = now;
      this._noise({ dur: 0.12, freq: 900, freqEnd: 180, gain: 0.12 });
      this.tone(140, 0.12, 'sawtooth', 0.08, 0, 50);
    },

    /*
     * محرك متعدد الطبقات حسب السرعة والخانق والنيترو والانزلاق.
     * التوافق: setEngine(speed, throttle, on) القديم يعمل كما هو.
     * المعامل الرابع الاختياري: boolean | عدد 0..1 | {nitro, drift, skid, handbrake, braking}
     * غيابه يعني إبقاء حالة النيترو/الانزلاق السابقة (Sticky).
     */
    setEngine: function (speed, throttle, on, nitroOpt) {
      if (!this.ctx || !this.engineOsc) return;
      var sp = Math.abs(speed || 0), thr = clamp01(Math.abs(throttle || 0));
      var spd = clamp01(sp / 42);

      // تفكيك المعامل الرابع
      var nitroLvl = this._nitroOn ? 1 : 0, nitroDefined = false, driftLvl = null;
      var o = nitroOpt;
      if (typeof o === 'boolean') { nitroLvl = o ? 1 : 0; nitroDefined = true; }
      else if (typeof o === 'number') { nitroLvl = clamp01(o); nitroDefined = true; }
      else if (o && typeof o === 'object') {
        var nv = ('nitro' in o) ? o.nitro : (('boost' in o) ? o.boost : (('active' in o) ? o.active : undefined));
        if (typeof nv === 'boolean') { nitroLvl = nv ? 1 : 0; nitroDefined = true; }
        else if (typeof nv === 'number') { nitroLvl = clamp01(nv); nitroDefined = true; }
        if (typeof o.drift === 'number') driftLvl = clamp01(o.drift);
        else if (typeof o.skid === 'number') driftLvl = clamp01(o.skid);
        else if (o.handbrake || o.braking || o.brake) driftLvl = sp > 5 ? 0.7 : 0;
      }

      var wasNitro = this._nitroOn;
      if (nitroDefined) this._nitroOn = nitroLvl > 0.25;

      if (on && !isMuted(this)) {
        var rpm = clampN(0.14 + spd * 0.52 + thr * 0.3 + nitroLvl * 0.18, 0, 1.15);
        var f = 52 + rpm * 165;
        this._set(this.engineOsc.frequency, f, 0.05);
        this._set(this.subOsc.frequency, f / 2, 0.05);
        if (this._harmOsc) this._set(this._harmOsc.frequency, f * 2.01, 0.05);
        if (this._detOsc) this._set(this._detOsc.frequency, f, 0.05);
        this._set(this.engineFilter.frequency, 300 + rpm * 1900 + nitroLvl * 700, 0.09);
        this.engineFilter.Q.value = 1 + thr * 1.5;
        this._set(this.engineGain.gain, Math.min(0.12, 0.042 + thr * 0.045 + spd * 0.028 + nitroLvl * 0.018), 0.08);
        if (this._exhGain) this._set(this._exhGain.gain, 0.006 + thr * 0.02 + spd * 0.012, 0.09);

        // النيترو: هسهسة + صفير (يُطفأ تلقائيًا عند غياب المعامل إن لم يُفعَّل من قبل)
        if (this._nitroGain) this._set(this._nitroGain.gain, nitroLvl > 0.25 ? 0.05 + spd * 0.03 : 0, 0.07);
        if (this._whistleGain) this._set(this._whistleGain.gain, nitroLvl > 0.25 ? 0.01 + spd * 0.012 : 0, 0.07);
        if (this._whistleOsc) this._set(this._whistleOsc.frequency, 1500 + spd * 2100 + thr * 300, 0.06);

        if (driftLvl !== null) {
          this.setSkid(driftLvl * (0.3 + 0.7 * spd));
          if (this._skidFilter) this._set(this._skidFilter.frequency, 650 + driftLvl * 750 + spd * 500, 0.06);
        }

        if (nitroDefined && this._nitroOn && !wasNitro) this._nitroWhoosh();
        if (nitroDefined && !this._nitroOn && wasNitro) this._backfire();
      } else {
        // إيقاف كامل (خروج من السيارة/قائمة/كتم) مع تصفير الحالة اللاصقة
        this._nitroOn = false;
        this._set(this.engineGain.gain, 0, 0.09);
        if (this._exhGain) this._set(this._exhGain.gain, 0, 0.09);
        if (this._nitroGain) this._set(this._nitroGain.gain, 0, 0.06);
        if (this._whistleGain) this._set(this._whistleGain.gain, 0, 0.06);
        this.setSkid(0);
      }
    },

    setMuted: function (m) {
      this.muted = !!m;
      if (this.muted && this.ctx) this.setEngine(0, 0, false);
    },
    resetCombo: function () { this._collectStep = 0; this._lastCollectAt = 0; }
  };

  /* ============================================================
     EnhancedFX — جسيمات مستقلة: شرارات نيترو + دخان انحراف
     قائمتها الخاصة منفصلة عن state.effects فلا تتعارض مع الأصلية،
     وupdateEffects هنا بديل مباشر يعالج القائمتين معًا.
     ============================================================ */
  var EnhancedFX = {
    _own: [], _dot: null, _v: null, _accNitro: 0, _accSmoke: 0, _smokeSide: 0,

    _T: function () { return (typeof THREE !== 'undefined' && THREE) || root.THREE || null; },
    _scene: function () { var s = gameState(); return (s && s.scene) ? s.scene : null; },
    _tmp: function () { var T = this._T(); if (T && !this._v) this._v = new T.Vector3(); return this._v; },

    /* نسيج نقطة ناعمة مولّد بالرسم (لشرارات ودخان مستدير) */
    _dotTex: function () {
      if (this._dot) return this._dot;
      var T = this._T();
      if (!T || typeof document === 'undefined') return null;
      try {
        var c = document.createElement('canvas'); c.width = c.height = 64;
        var g = c.getContext('2d');
        var gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.55, 'rgba(255,255,255,.55)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        this._dot = new T.CanvasTexture(c);
      } catch (e) { this._dot = null; }
      return this._dot;
    },

    _spawn: function (o) {
      var T = this._T(), sc = this._scene();
      if (!T || !sc || !o) return null;
      var n = clampN(Math.floor(o.count || 1), 1, 60);
      var posFn = o.posFn || function () { return o.pos; };
      if (!posFn(0)) return null;
      while (this._own.length >= 90) { var old = this._own.shift(); this._kill(old, sc); }
      var arr = new Float32Array(n * 3), vels = [], j = (o.jitter == null ? 0.12 : o.jitter);
      for (var i = 0; i < n; i++) {
        var p = posFn(i);
        arr[i * 3] = p.x + rand(-j, j); arr[i * 3 + 1] = p.y + rand(-j, j); arr[i * 3 + 2] = p.z + rand(-j, j);
        var v = o.vel ? o.vel(i) : { x: 0, y: 1, z: 0 };
        vels.push({ x: v.x || 0, y: v.y || 0, z: v.z || 0 });
      }
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(arr, 3));
      var mat = new T.PointsMaterial({
        color: o.color, size: o.size, map: this._dotTex(), transparent: true,
        opacity: (o.opacity == null ? 1 : o.opacity),
        blending: o.blending || T.AdditiveBlending, depthWrite: false
      });
      var pts = new T.Points(geo, mat);
      pts.frustumCulled = false;
      sc.add(pts);
      var e = {
        pts: pts, vels: vels, life: o.life, max: o.life,
        grav: (o.grav == null ? 9 : o.grav), drag: o.drag || 0, grow: o.grow || 0,
        startSize: o.size, baseOpacity: (o.opacity == null ? 1 : o.opacity)
      };
      this._own.push(e);
      return e;
    },

    _kill: function (e, sc) {
      try { if (sc) sc.remove(e.pts); } catch (err) {}
      try { e.pts.geometry.dispose(); } catch (err) {}
      try { e.pts.material.dispose(); } catch (err) {}
    },

    _stepList: function (list, dt, sc) {
      for (var i = list.length - 1; i >= 0; i--) {
        var e = list[i];
        e.life -= dt;
        var p = e.pts.geometry.attributes.position;
        var dragF = e.drag ? Math.exp(-e.drag * dt) : 1;
        var gr = (e.grav == null ? 9 : e.grav);
        for (var k = 0; k < e.vels.length; k++) {
          var v = e.vels[k];
          if (e.drag) { v.x *= dragF; v.z *= dragF; v.y *= dragF; }
          v.y -= gr * dt;
          p.setXYZ(k, p.getX(k) + v.x * dt, p.getY(k) + v.y * dt, p.getZ(k) + v.z * dt);
        }
        p.needsUpdate = true;
        var r = Math.max(0, e.life / e.max);
        if (e.pts.material) {
          e.pts.material.opacity = (e.baseOpacity == null ? 1 : e.baseOpacity) * r;
          if (e.grow) e.pts.material.size = e.startSize * (1 + (1 - r) * e.grow);
        }
        if (e.life <= 0) { this._kill(e, sc); list.splice(i, 1); }
      }
    },

    /* تحديث مؤثرات هذا الملف فقط — يُنادى بجانب updateEffects الأصلية */
    update: function (dt) {
      if (!(dt > 0) || this._own.length === 0) return;
      this._stepList(this._own, dt, this._scene());
    },

    /* بديل مباشر لدالة updateEffects الأصلية: يعالج القديم والجديد معًا */
    updateEffects: function (dt) {
      if (!(dt > 0)) return;
      var sc = this._scene(), gs = gameState();
      this._stepList(this._own, dt, sc);
      if (gs && gs.effects && sc) this._stepList(gs.effects, dt, sc);
    },

    /* انفجار عام بنفس توقيع burst الأصلية لكن مع سحب ونسيج ناعم */
    burst: function (pos, color, count, spread) {
      if (!pos || typeof pos.x !== 'number') return false;
      color = (color == null ? 0xfbbf24 : color);
      count = clampN(Math.floor(count || 26), 1, 60);
      spread = (spread == null ? 5 : spread);
      return !!this._spawn({
        pos: pos, count: count, color: color, size: 0.3, life: 0.8, grav: 9, drag: 0.6, opacity: 1,
        vel: function () { return { x: rand(-spread, spread), y: rand(2, spread + 3), z: rand(-spread, spread) }; }
      });
    },

    /* شرارات نيترو مخروطية خلف العادم */
    sparks: function (pos, dir, count, color) {
      if (!pos) return false;
      var dx = (dir && typeof dir.x === 'number') ? dir.x : 0;
      var dz = (dir && typeof dir.z === 'number') ? dir.z : 1;
      var len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      var px = dz, pz = -dx; // عمودي أفقي
      var n = clampN(Math.floor(count || 14), 1, 40);
      return !!this._spawn({
        pos: pos, count: n, color: (color == null ? 0x38bdf8 : color), size: 0.17, life: 0.42,
        grav: -1, drag: 2.8, opacity: 0.95, jitter: 0.08,
        vel: function () {
          var back = rand(7, 15), lat = rand(-1.6, 1.6);
          return { x: -dx * back + px * lat, y: rand(-0.5, 2), z: -dz * back + pz * lat };
        }
      });
    },

    /* موضع العادم واتجاه الخلف من كائن سيارة اللعبة */
    _exhaust: function (car) {
      var T = this._T(), g = car && car.group;
      if (!T || !g || !g.position) return null;
      var h = (car.heading != null ? car.heading : (g.rotation ? g.rotation.y : 0)) || 0;
      var bx = -Math.sin(h), bz = -Math.cos(h);
      return { x: g.position.x + bx * 2.25, y: g.position.y + 0.5, z: g.position.z + bz * 2.25, bx: bx, bz: bz };
    },

    /* وهج نيترو مستمر أثناء التفعيل (معدل إصدار ثابت لكل ثانية) */
    flame: function (car, dt) {
      var ex = this._exhaust(car);
      if (!ex) return false;
      this._accNitro += (dt || 0.016) * 85;
      var n = Math.floor(this._accNitro);
      if (n <= 0) return true;
      this._accNitro -= n;
      return this.sparks({ x: ex.x, y: ex.y, z: ex.z }, { x: ex.bx, z: ex.bz }, Math.min(4, n));
    },

    /* موضع عجلة خلفية في العالم (من car.wheels أو حساب هندسي احتياطي) */
    _rearPos: function (car, side) {
      var g = car && car.group;
      if (!g) return null;
      var w = (car.wheels && car.wheels.length >= 4) ? car.wheels[side ? 3 : 2] : null;
      var tmp = this._tmp();
      if (w && w.getWorldPosition && tmp) {
        try { w.getWorldPosition(tmp); return { x: tmp.x, y: tmp.y + 0.05, z: tmp.z }; } catch (e) {}
      }
      if (!g.position) return null;
      var h = (car.heading != null ? car.heading : (g.rotation ? g.rotation.y : 0)) || 0;
      var fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      var s = side ? 0.96 : -0.96;
      return {
        x: g.position.x + rx * s - fx * 1.45,
        y: g.position.y + 0.35,
        z: g.position.z + rz * s - fz * 1.45
      };
    },

    /* دخان انحراف من العجلتين الخلفيتين بمعدل يتناسب مع الشدة */
    driftSmoke: function (car, dt, intensity) {
      var self = this;
      var inten = clamp01(intensity == null ? 1 : intensity);
      if (inten <= 0.02) return false;
      this._accSmoke += (dt || 0.016) * 30 * inten;
      var n = Math.floor(this._accSmoke);
      if (n <= 0) return true;
      this._accSmoke -= n;
      n = Math.min(4, n);
      this._smokeSide = 1 - this._smokeSide;
      var first = this._smokeSide;
      var h = (car && car.heading != null) ? car.heading : 0;
      var bx = -Math.sin(h), bz = -Math.cos(h);
      return !!this._spawn({
        count: n, color: 0xd8dde3, size: 1.0, life: 1.2, grav: -1.4, drag: 1.6, grow: 1.6,
        opacity: 0.32, jitter: 0.15,
        blending: this._T() ? this._T().NormalBlending : undefined,
        posFn: function (i) { return self._rearPos(car, (i + first) % 2) || { x: 0, y: 0, z: 0 }; },
        vel: function () {
          var back = rand(0, 1.5);
          return { x: rand(-0.7, 0.7) + bx * back, y: rand(0.7, 1.9), z: rand(-0.7, 0.7) + bz * back };
        }
      });
    },

    /* غبار أرضي خفيف (هبوط، طرق وعرة) */
    dust: function (pos, count) {
      if (!pos) return false;
      var n = clampN(Math.floor(count || 10), 1, 30);
      return !!this._spawn({
        pos: pos, count: n, color: 0xc9b083, size: 0.55, life: 0.7, grav: 2.5, drag: 2.2, grow: 0.8,
        opacity: 0.38, jitter: 0.2,
        blending: this._T() ? this._T().NormalBlending : undefined,
        vel: function () {
          var a = rand(0, Math.PI * 2), s = rand(1, 3.5);
          return { x: Math.cos(a) * s, y: rand(0.5, 2.2), z: Math.sin(a) * s };
        }
      });
    },

    /*
     * تقدير الانحراف (تقريبي): من معدل الدوران الجانبي،
     * ويُرفع عند فرامل اليد مع التوجيه. يُمرَّر handbrake من Space.
     */
    trackDrift: function (car, dt, steer, handbrake) {
      if (!car || !(dt > 0)) return car && car._fxDrift ? car._fxDrift : 0;
      var h = (car.heading != null ? car.heading : (car.group && car.group.rotation ? car.group.rotation.y : 0)) || 0;
      var speed = Math.abs(car.speed || 0);
      var est = 0;
      if (typeof car._fxPrevHeading === 'number') {
        var yawRate = Math.abs(angDiff(h, car._fxPrevHeading)) / dt;
        est = clamp01((yawRate * speed - 26) / 55);
      }
      car._fxPrevHeading = h;
      if (handbrake && speed > 7) {
        var st = (typeof steer === 'number') ? Math.abs(steer) : 0.4;
        est = Math.max(est, 0.45 + 0.55 * clamp01(st));
      }
      if (speed < 5) est = 0;
      car._fxDrift = est;
      return est;
    },

    /*
     * نداء إطار واحد: لهب نيترو + دخان انحراف. يعيد شدة الانحراف 0..1
     * لتمريرها إلى AudioSys.setEngine(...). opts: {nitro, drift, handbrake, steer}
     */
    carFX: function (car, dt, opts) {
      if (!car) return 0;
      opts = opts || {};
      var drift = (typeof opts.drift === 'number')
        ? clamp01(opts.drift)
        : this.trackDrift(car, dt, opts.steer, opts.handbrake);
      if (opts.nitro) this.flame(car, dt);
      if (drift > 0.04) this.driftSmoke(car, dt, drift);
      return drift;
    },
    updateCarFX: function (car, dt, opts) { return this.carFX(car, dt, opts); },

    /* تنظيف كل المؤثرات فورًا (تبديل عالم/مستوى) */
    clear: function () {
      var sc = this._scene();
      while (this._own.length) this._kill(this._own.pop(), sc);
      this._accNitro = 0; this._accSmoke = 0;
    }
  };

  AudioSys.fx = EnhancedFX;

  // فتح فوري آمن بعد أول تفاعل (ensure مكرر التكرار بلا أثر)
  if (root.addEventListener) {
    root.addEventListener('pointerdown', function () { AudioSys.ensure(); });
    root.addEventListener('keydown', function () { AudioSys.ensure(); });
  }

  root.AudioSys = AudioSys;
  root.EnhancedFX = EnhancedFX;
})();
