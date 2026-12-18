# 44 — الإتاحة، يد التحكم، الترجمة ووضع الأطفال

> **وكيل 09 من 10** — ملف تحسينات مستقل. **لا يعدّل `index.html`**؛ كل المقتطفات هنا جاهزة للدمج اليدوي.
>
> **الملف المستهدف:** `C:\Users\الهندسية\open-world-games\index.html`
>
> **يغطي:**
> 1. يد التحكم عبر Gamepad API: حركة، كاميرا، قفز، ركوب/سفر، هجوم/قوى.
> 2. الإتاحة: تباين عالٍ، حجم النصوص، تقليل الحركة، تسميات ARIA، تركيز واضح.
> 3. ترجمة عربي/إنجليزي بسيطة بنظام قاموس دون المساس بالنصوص العربية الأصلية.
> 4. وضع سهل للأطفال: مساعدات لعب + واجهة أبسط وأكبر.
> 5. لوحة إعدادات موحّدة تُحقن في قائمة الإيقاف، وتخزين دائم في `localStorage`.

---

## 0) نظرة سريعة على المنهجية

كل الأنظمة مبنية على قاعدة واحدة: **الإضافة لا التعديل**.

- نقرأ ما هو موجود (`state.keys`, `state.joy`, `state.camYaw`, `inputVec`) ونكتب فيه عبر واجهة صغيرة.
- النصوص العربية تبقى المصدر الرسمي. المترجم يحفظ الأصل في `WeakMap` ثم يستعيده حرفيًا عند العودة للعربية.
- لا نعيد بناء الواجهة ولا نستبدل `innerHTML` لأي عنصر يحتوي `<kbd>` أو SVG.
- كل الإعدادات في `localStorage` بمفاتيح منفصلة حتى لا تتعارض مع `owg_char` و`owg_best_*` الحالية.

### ترتيب اللصق المقترح

| # | المكوّن | الموضع |
|---|---------|--------|
| 1 | CSS الإتاحة ووضع الأطفال | داخل `<style>` الرئيسي في `index.html` (بعد `:root` أو في نهايته) |
| 2 | جسر `window.OWG` | سطر واحد في نهاية `<script type="module">` قبل `animate();` |
| 3 | `44-a11y.js` | سكربت كلاسيكي جديد قبل `</body>` |
| 4 | `44-i18n.js` | بعده |
| 5 | `44-kids.js` | بعده |
| 6 | `44-gamepad.js` | بعده |
| 7 | `44-settings.js` | أخيرًا (يعتمد على الثلاثة السابقة) |
| 8 | `44-aria.js` | مستقل — أي موضع بعد تحميل DOM |

> كل الأكواد مكتوبة بأسماء معزولة داخل `IIFE` أو كائنات عالمية بأسماء مميزة (`I18N`, `KIDS`, `A11Y`, `GamepadSys`) فلا تتصادم مع `state` أو `showToast` أو `$` الموجودة.

---

## 1) جسر التواصل مع نواة اللعبة (سطر واحد)

الوحدة `<script type="module">` لا تكشف دوالها عالميًا. لإتاحة التحكم التحليلي بالكاميرا والحركة بدون تعديل منطق اللعبة، أضف هذا السطر **قبل `animate();`** (حاليًا نحو السطر 6377):

```js
/* ===== 44: جسر الإتاحة ويد التحكم ===== */
window.OWG = { state, $, $$, inputVec, toggleCar, travelTo, cycleCamera, pauseGame, showToast, CAM_DISTANCES_FOOT, CAM_DISTANCES_CAR };
```

**إلى ماذا يصل الجسر؟**

- `state.joy` — نفس متجه العصا اللمسية الذي يقرأه `inputVec()` (السطر 4407)، فنحقن حركة تحليلية دون لمس `keydown`.
- `state.camYaw / camPitch` — نفس ما يعدّله سحب الفأرة (السطر 6080).
- `state.keys` — لتفعيل القفز/الجري/القوى.
- `toggleCar / travelTo / cycleCamera / pauseGame` — لإعادة استخدام منطق اللعبة الأصلي بدل تكراره.

**إن أردت عدم كشف أي شيء:** شغّل الأسطر الأساسية فقط (حركة D-Pad، قفز، ركوب، قوى عبر أحداث لوحة المفاتيح البديلة)؛ يد التحكم في الكود أدناه يعمل تلقائيًا في "الوضع الاحتياطي" إن لم يجد `window.OWG`.

---

## 2) يد التحكم — Gamepad API

### 2.1 خريطة الأزرار

| الوظيفة | Xbox | PlayStation | Switch Pro | زر قياسي |
|---------|------|-------------|------------|-----------|
| قفز (يُمسك للتزحلق) | A | ✕ | B | `buttons[0]` |
| هجوم / قوة 1 | B | ○ | A | `buttons[1]` |
| ركوب/خروج أو سفر | X | □ | Y | `buttons[2]` |
| تبديل الكاميرا | Y | △ | X | `buttons[3]` |
| قوة 4 (درع) | LB | L1 | L | `buttons[4]` |
| قوة 8 (قفزة تفجيرية) | RB | R1 | R | `buttons[5]` |
| فرامل يد | LT | L2 | ZL | `buttons[6]` |
| جري / نيترو | RT | R2 | ZR | `buttons[7]` |
| الخريطة | Back | Share | − | `buttons[8]` |
| إيقاف/متابعة | Start | Options | + | `buttons[9]` |
| حركة | العصا اليسرى | — | — | `axes[0..1]` |
| كاميرا | العصا اليمنى | — | — | `axes[2..3]` |

> الأسماء تختلف حسب الشركة لكن **المواقع** موحّدة في التخطيط القياسي (`mapping === "standard"`). بعض الطرازات القديمة لا تدعم التخطيط القياسي؛ الكود يتجاهلها بأمان.

### 2.2 الكود الكامل `44-gamepad.js`

```js
/* ============================================================
   44-gamepad.js (وكيل 09) — يد التحكم عبر Gamepad API
   ------------------------------------------------------------
   • حركة تحليلية عبر state.joy (أو أسهم لوحة المفاتيح كبديل).
   • كاميرا ناعمة عبر state.camYaw / camPitch حين يتوفر window.OWG.
   • قفز/جري/فرامل/قوى عبر state.keys بأحداث لوحة مفاتيح بديلة.
   • لا يسرق أزرار لوحة المفاتيح: يتتبّع ما ضغطه هو فقط.
   • يحرّر كل الأزرار عند الانقطاع أو فقدان التركيز (لا حركة عالقة).
   ============================================================ */
(function () {
  'use strict';

  const DEAD = 0.18;          // المنطقة الميتة للعصا
  const CAM_YAW_SPEED = 2.6;  // راديان/ثانية
  const CAM_PITCH_SPEED = 1.8;
  const PITCH_MIN = -0.12, PITCH_MAX = 1.15;

  // فهارس الأزرار في التخطيط القياسي
  const BTN = { jump: 0, attack: 1, action: 2, cam: 3, p4: 4, p8: 5, brake: 6, sprint: 7,
                map: 8, pause: 9, stickL: 10, stickR: 11, up: 12, down: 13, left: 14, right: 15 };

  const padPrev = new Map();  // حالة كل زر في الإطار السابق
  const gpKeys = new Set();   // الأكواد التي ضغطتها يد التحكم
  const kbKeys = new Set();   // الأكواد التي تضغطها لوحة المفاتيح فعليًا
  let touchJoy = false;       // هل العصا اللمسية مستعملة؟
  let joyOwned = false;       // هل نحن من كتب في state.joy؟
  let lastRumble = 0;

  const $ = (s) => document.querySelector(s);
  const bridge = () => window.OWG || null;
  const padOf = () => {
    if (!navigator.getGamepads) return null;
    for (const p of navigator.getGamepads()) if (p && p.connected) return p;
    return null;
  };

  /* ---------- تتبّع لوحة المفاتيح الحقيقية ---------- */
  addEventListener('keydown', (e) => { if (e.isTrusted) kbKeys.add(e.code); }, true);
  addEventListener('keyup', (e) => {
    if (!e.isTrusted) return;
    kbKeys.delete(e.code);
    // إن كانت يد التحكم لا تزال تضغط الزر، أعد تفعيله بعد معالج اللعبة
    if (gpKeys.has(e.code)) setTimeout(() => synth('keydown', e.code), 0);
  }, true);
  addEventListener('blur', () => { kbKeys.clear(); releaseAll(); });

  /* ---------- محاكاة لوحة المفاتيح ---------- */
  function synth(type, code) {
    try { dispatchEvent(new KeyboardEvent(type, { code, key: '', bubbles: true, cancelable: true })); } catch (e) {}
  }
  function hold(code) {
    if (gpKeys.has(code)) return;
    gpKeys.add(code);
    if (!kbKeys.has(code)) synth('keydown', code);
  }
  function release(code) {
    if (!gpKeys.has(code)) return;
    gpKeys.delete(code);
    if (!kbKeys.has(code)) synth('keyup', code);
  }
  function pulse(code, ms) {
    hold(code);
    setTimeout(() => release(code), ms || 120);
  }
  function releaseAll() {
    for (const c of Array.from(gpKeys)) release(c);
  }

  /* ---------- أدوات الأزرار ---------- */
  function pressed(p, i) { return !!(p.buttons[i] && p.buttons[i].pressed); }
  function edge(p, i, onDown, onUp) {
    const down = pressed(p, i), was = !!padPrev.get(i);
    if (down && !was && onDown) onDown();
    if (!down && was && onUp) onUp();
    padPrev.set(i, down);
  }
  function axis(p, i) {
    const v = p.axes[i] || 0;
    if (Math.abs(v) < DEAD) return 0;
    return Math.sign(v) * (Math.abs(v) - DEAD) / (1 - DEAD);
  }

  /* ---------- أولوية العصا اللمسية ---------- */
  const joyBase = $('#joyBase');
  if (joyBase) {
    joyBase.addEventListener('pointerdown', () => { touchJoy = true; joyOwned = false; }, true);
    addEventListener('pointerup', () => { touchJoy = false; }, true);
    addEventListener('pointercancel', () => { touchJoy = false; }, true);
  }

  /* ---------- الاهتزاز (اختياري) ---------- */
  function rumble(ms, strong, weak) {
    const p = padOf();
    const act = p && (p.vibrationActuator || (p.hapticActuators && p.hapticActuators[0]));
    if (!act) return;
    const now = performance.now();
    if (now - lastRumble < 120) return; // لا تراكم اهتزازات
    lastRumble = now;
    try {
      if (act.playEffect) act.playEffect('dual-rumble', { duration: ms || 80, strongMagnitude: strong == null ? 0.5 : strong, weakMagnitude: weak == null ? 0.25 : weak });
      else if (act.pulse) act.pulse(strong || 0.5, ms || 80);
    } catch (e) {}
  }

  /* ---------- حلقة القراءة ---------- */
  function poll(dt) {
    const OWG = bridge();
    const st = OWG && OWG.state;
    const p = padOf();
    const badge = $('#gpBadge');
    if (badge) badge.dataset.on = p ? '1' : '0';

    if (!p) { releaseAll(); padPrev.clear(); return; }

    // ----- العصا اليسرى + الأسهم -----
    const lx = axis(p, 0), ly = axis(p, 1);
    let mx = lx, my = ly;
    if (pressed(p, BTN.left)) mx = -1;
    if (pressed(p, BTN.right)) mx = 1;
    if (pressed(p, BTN.up)) my = -1;
    if (pressed(p, BTN.down)) my = 1;

    if (st && !touchJoy) {
      if (Math.hypot(mx, my) > 0.02) {
        st.joy.x = mx;
        st.joy.y = my;          // inputVec يقلبها: للأمام = y سالب
        st.joy.active = true;
        joyOwned = true;
      } else if (joyOwned) {
        st.joy.x = 0; st.joy.y = 0; st.joy.active = false;
        joyOwned = false;
      }
    } else if (!st) {
      // الوضع الاحتياطي: أسهم لوحة المفاتيح فقط
      holdCode('ArrowLeft', mx < -0.5);  holdCode('ArrowRight', mx > 0.5);
      holdCode('ArrowUp', my < -0.5);    holdCode('ArrowDown', my > 0.5);
    }

    // ----- الكاميرا: العصا اليمنى -----
    if (st && document.hasFocus() && st.mode === 'game') {
      const rx = axis(p, 2), ry = axis(p, 3);
      const mul = (window.KIDS && window.KIDS.on) ? window.KIDS.cfg.camMul : 1;
      if (rx || ry) {
        st.camYaw -= rx * CAM_YAW_SPEED * mul * dt;
        st.camPitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, st.camPitch + ry * CAM_PITCH_SPEED * mul * dt));
        if (st.currentCar && st.camMode === 2) {
          st.camMode = 1;
          if (OWG.CAM_DISTANCES_CAR) st.camDist = OWG.CAM_DISTANCES_CAR[1];
        }
      }
    }

    // ----- الأزرار -----
    // قفز: يُمسك حتى يرفع اللاعب الزر (مهم للتزحلق).
    edge(p, BTN.jump, () => hold('Space'), () => release('Space'));
    // جري / نيترو.
    edge(p, BTN.sprint, () => hold('ShiftLeft'), () => release('ShiftLeft'));
    // فرامل يد للسيارة (ShiftRight مفصول في اللعبة عن ShiftLeft).
    edge(p, BTN.brake, () => hold('ShiftRight'), () => release('ShiftRight'));
    // ركوب/خروج/سفر: نفس زر E.
    edge(p, BTN.action, () => pulse('KeyE'));
    // تبديل الكاميرا: نفس زر C.
    edge(p, BTN.cam, () => pulse('KeyC'));
    edge(p, BTN.stickR, () => pulse('KeyC'));
    // الخريطة والإيقاف.
    edge(p, BTN.map, () => pulse('KeyM'));
    edge(p, BTN.pause, () => pulse('Escape'));
    // هجوم: القوة الأولى إن وُجد نظام القوى، وإلا مفتاح 1.
    edge(p, BTN.attack, () => {
      if (window.POWERS && window.POWERS.activate) window.POWERS.activate('fireball');
      else pulse('Digit1');
      dispatchEvent(new CustomEvent('owg:gamepad', { detail: { action: 'attack' } }));
      rumble(60, 0.35, 0.15);
    });
    // قوتان سريعتان على الأكتاف.
    edge(p, BTN.p4, () => pulse('Digit4'));
    edge(p, BTN.p8, () => pulse('Digit8'));
  }

  function holdCode(code, on) { on ? hold(code) : release(code); }

  /* ---------- الاتصال والانقطاع ---------- */
  const tr = (key, fallback) => (typeof I18N !== 'undefined' && I18N.t) ? I18N.t(key) : fallback;
  addEventListener('gamepadconnected', () => {
    document.body.classList.add('gamepad');
    if (window.OWG && window.OWG.showToast) window.OWG.showToast(tr('pad.connected', 'يد التحكم متصلة 🎮'));
  });
  addEventListener('gamepaddisconnected', () => {
    document.body.classList.remove('gamepad');
    releaseAll();
    padPrev.clear();
    const st = window.OWG && window.OWG.state;
    if (joyOwned && st) { st.joy.x = 0; st.joy.y = 0; st.joy.active = false; joyOwned = false; }
    if (window.OWG && window.OWG.showToast) window.OWG.showToast(tr('pad.disconnected', 'انقطعت يد التحكم'));
  });

  /* ---------- حلقة مستقلة عن حلقة اللعبة ---------- */
  let last = performance.now();
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    if (document.hidden) return;
    poll(dt);
  }
  requestAnimationFrame(loop);

  /* واجهة صغيرة لباقي الأنظمة */
  window.GamepadSys = { rumble, get connected() { return !!padOf(); } };
})();
```

### 2.3 بدون جسر `OWG`

| الميزة | مع الجسر | بدون الجسر |
|--------|----------|-------------|
| حركة | تحليلية من العصا | أسهم فقط (8 اتجاهات) |
| كاميرا | ناعمة من العصا اليمنى | غير متاحة |
| قفز/جري/فرامل | يعمل | يعمل |
| ركوب/سفر/كاميرا/خريطة/إيقاف | يعمل | يعمل (أحداث لوحة مفاتيح) |
| هجوم/قوى | يعمل | يعمل إن كان نظام القوى محمّلًا |

> السبب: الكاميرا تحتاج `state.camYaw` وهي داخل نطاق الوحدة. سطر الجسر يكفي.

### 2.4 ملاحظات توافق

- Chrome/Edge/Firefox على سطح المكتب: يدعم Xbox وDualShock/DualSense وSwitch Pro. Safari على macOS يدعم معظمها.
- Android/iOS: يدعم Bluetooth إن تعرّف المتصفح عليها. الاهتزاز غير مدعوم على iOS غالبًا.
- بعض المتصفحات لا تُظهر القبضة قبل أول ضغطة زر — الحلقة تتجاهل ذلك بأمان.
- `navigator.getGamepads()` قد تُرجع `null` داخل المصفوفة؛ الكود يتحقق من ذلك.
- لا تنسخ الأزرار في `keydown`: الكود يعتمد على حافة الضغط (`edge`) فلا تكرار.

---

## 3) الإتاحة

### 3.1 CSS كامل `44-a11y.css`

ألصقه في نهاية `<style>` الرئيسي. لا يحذف شيئًا، ويستخدم متغيرات اللعبة الحالية.

```css
/* ============================================================
   44: الإتاحة ووضع الأطفال (وكيل 09)
   ============================================================ */
:root{ --a11y-scale: 1; }
html{ font-size: calc(16px * var(--a11y-scale)); }

/* ---------- حجم النص (4 مستويات) ---------- */
html.a11y-text-1{ --a11y-scale: .875; }
html.a11y-text-3{ --a11y-scale: 1.15; }
html.a11y-text-4{ --a11y-scale: 1.3; }

/* بعض عناصر HUD مكتوبة بـ px، نكبّرها يدويًا للمستويين الكبيرين */
html.a11y-text-3 #speedo b, html.a11y-text-4 #speedo b{ font-size: 2rem; }
html.a11y-text-3 .tBtn, html.a11y-text-4 .tBtn{ width: 76px; height: 76px; font-size: .9rem; }
html.a11y-text-4 .hintBar{ font-size: 1.02rem; line-height: 1.9; }
html.a11y-text-4 #hudWorldName{ font-size: 1.05rem; }

/* ---------- تباين عالٍ ---------- */
html.a11y-contrast{
  --muted: #eef3ff;
  --line: rgba(255,255,255,.6);
  --panel: rgba(2, 5, 12, .98);
  --panel2: rgba(0, 0, 0, .99);
}
html.a11y-contrast body{ color: #fff; }
html.a11y-contrast .hudPill,
html.a11y-contrast .mission,
html.a11y-contrast #speedo,
html.a11y-contrast #hintBar,
html.a11y-contrast #prompt,
html.a11y-contrast #toast,
html.a11y-contrast .tBtn,
html.a11y-contrast .iconBtn,
html.a11y-contrast .modal,
html.a11y-contrast .setRow{
  background: #000 !important;
  border-color: #fff !important;
  color: #fff !important;
}
html.a11y-contrast #gameUI,
html.a11y-contrast .overlay{ text-shadow: 0 2px 0 #000, 0 0 8px #000; }
html.a11y-contrast .mission h4,
html.a11y-contrast .mission p,
html.a11y-contrast .mission .dist{ color: #fff !important; }
html.a11y-contrast #gemProgress{ background: #fff !important; }
html.a11y-contrast .tBtn{ border-width: 3px !important; }
html.a11y-contrast .btnGold{ background: #ffd54a !important; color: #000 !important; }

/* ---------- تقليل الحركة ---------- */
html.a11y-reduce-motion *,
html.a11y-reduce-motion *::before,
html.a11y-reduce-motion *::after{
  animation-duration: .001ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: .001ms !important;
  scroll-behavior: auto !important;
}
html.a11y-reduce-motion .confetti,
html.a11y-reduce-motion .scorePop,
html.a11y-reduce-motion .scrollHint{ display: none !important; }

/* ---------- تركيز واضح (لوحة مفاتيح) ---------- */
:focus-visible{
  outline: 3px solid var(--gold, #f5b942);
  outline-offset: 3px;
  border-radius: 8px;
}
button:focus-visible, select:focus-visible, input:focus-visible{ box-shadow: 0 0 0 3px #000, 0 0 0 6px var(--gold, #f5b942); }

/* ---------- وضع الأطفال: أزرار أكبر وواجهة أهدأ ---------- */
body.kids-mode .tBtn{ width: 82px; height: 82px; font-size: .95rem; border-width: 3px; }
body.kids-mode #joyBase{ width: 148px; height: 148px; }
body.kids-mode .touchBtns{ gap: 14px; }
body.kids-mode #crosshair{ display: none; }
body.kids-mode #hintBar{ display: none; }
body.kids-mode .hudPill:not(.scorePill){ display: none; }
body.kids-mode .mission{ font-size: 1.05rem; max-width: 250px; }
body.kids-mode #toast{ font-size: 1.08rem; }
body.kids-mode .modal{ border-width: 2px; }
body.kids-mode .btn{ padding: 17px 36px; font-size: 1.15rem; }

/* عند الإنجليزية نسمح لأزرار اللمس بالاتساع كي لا تنقص الكلمات */
html[lang="en"] .tBtn{ width: auto; min-width: 68px; padding: 0 12px; }
```

> **ملاحظة RTL:** أغلب تنسيقات اللعبة تستخدم خصائص منطقية (`inset-inline-start`, `margin-inline-start`) لذا يتبدّل التخطيط تلقائيًا عند `dir="ltr"`. استثناءان مقصودان: شريط القوى `#powerBar` مضبوط `direction:ltr`، والخريطة المصغرة. اختبرهما بعد التبديل.

### 3.2 تسميات ARIA وقت التشغيل `44-aria.js`

بدون لمس HTML: نضيف التسميات للعناصر الموجودة.

```js
/* ============================================================
   44-aria.js (وكيل 09) — تسميات إتاحة تُضاف وقت التشغيل
   ============================================================ */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  const LBL = {
    ar: {
      game: 'منطقة اللعب', canvas: 'عالم ثلاثي الأبعاد تفاعلي', map: 'خريطة مصغرة للعالم',
      joy: 'عصا الحركة — اسحب في أي اتجاه', cam: 'تبديل الكاميرا', nitro: 'نيترو أو جري',
      action: 'ركوب أو مغادرة السيارة', jump: 'قفز — امسك الزر للتزحلق',
      hud: 'شريط المعلومات', pause: 'قائمة الإيقاف', settings: 'الإعدادات والإتاحة'
    },
    en: {
      game: 'Play area', canvas: 'Interactive 3D world', map: 'Minimap of the world',
      joy: 'Movement stick — drag in any direction', cam: 'Switch camera', nitro: 'Nitro or sprint',
      action: 'Enter or exit the car', jump: 'Jump — hold to glide',
      hud: 'HUD', pause: 'Pause menu', settings: 'Settings and accessibility'
    }
  };
  const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'ar');

  function apply() {
    const L = LBL[lang()];
    // كل زر أيقونة: انسخ title إلى aria-label
    $$('.iconBtn[title]').forEach((b) => b.setAttribute('aria-label', b.title));
    $$('select[title]').forEach((s) => s.setAttribute('aria-label', s.title));

    const ui = $('#gameUI'); if (ui) { ui.setAttribute('role', 'region'); ui.setAttribute('aria-label', L.game); }
    const cv = document.querySelector('#bg3d canvas');
    if (cv) { cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', L.canvas); }

    const map = $('#minimapWrap'); if (map) { map.setAttribute('role', 'img'); map.setAttribute('aria-label', L.map); }
    const joy = $('#joyBase'); if (joy) { joy.setAttribute('role', 'group'); joy.setAttribute('aria-label', L.joy); }

    const set = (sel, txt) => { const el = $(sel); if (el) el.setAttribute('aria-label', txt); };
    set('#tCam', L.cam); set('#tNitro', L.nitro); set('#tAction', L.action); set('#tJump', L.jump);

    const hud = $('.topBar'); if (hud) hud.setAttribute('aria-label', L.hud);
    const pause = $('#pauseMenu'); if (pause) pause.setAttribute('aria-label', L.pause);
    const gear = $('#btnA11y'); if (gear) gear.setAttribute('aria-label', L.settings);
  }

  // مناطق حيّة: التوست والتلميح والمهمة فقط (لا النقاط كل ثانية)
  const live = [['#toast', 'status'], ['#prompt', 'polite'], ['#missionTxt', 'polite']];
  for (const [sel, mode] of live) {
    const el = $(sel); if (!el) continue;
    el.setAttribute('aria-live', mode === 'status' ? 'polite' : mode);
    if (mode === 'status') el.setAttribute('role', 'status');
  }
  const prog = $('#gemProgress');
  if (prog) { prog.setAttribute('role', 'progressbar'); prog.setAttribute('aria-valuemin', '0'); prog.setAttribute('aria-valuemax', '100'); }

  // النوافذ الحوارية: aria-hidden متزامن مع hidden + تركيز أول زر عند الفتح
  const mo = new MutationObserver((muts) => {
    for (const mu of muts) {
      const o = mu.target;
      if (!o.classList || !o.classList.contains('overlay')) continue;
      const open = !o.hidden;
      o.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (open) {
        o.setAttribute('role', 'dialog');
        o.setAttribute('aria-modal', 'true');
        const first = o.querySelector('button, select, input, [tabindex]');
        if (first) setTimeout(() => first.focus(), 60);
      }
    }
  });
  $$('.overlay').forEach((o) => {
    o.setAttribute('aria-hidden', o.hidden ? 'true' : 'false');
    mo.observe(o, { attributes: true, attributeFilter: ['hidden'] });
  });

  apply();
  document.addEventListener('owg:lang', apply);
})();
```

### 3.3 إعدادات الإتاحة `A11Y` (تُضمَّن في ملف الإعدادات أو قبله)

```js
/* ============================================================
   44-a11y-state.js — حالة الإتاحة وحفظها
   ============================================================ */
const A11Y = (function () {
  const KEY = 'owg_a11y';
  const s = { contrast: false, text: 2, reduceMotion: 'auto' }; // auto | reduce
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const root = document.documentElement;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');

  function apply() {
    root.classList.toggle('a11y-contrast', !!s.contrast);
    for (let i = 1; i <= 4; i++) root.classList.toggle('a11y-text-' + i, s.text === i);
    const reduce = s.reduceMotion === 'reduce' || (s.reduceMotion === 'auto' && mq.matches);
    root.classList.toggle('a11y-reduce-motion', reduce);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    document.dispatchEvent(new CustomEvent('owg:a11y', { detail: { ...s, reduce } }));
  }
  if (mq.addEventListener) mq.addEventListener('change', () => { if (s.reduceMotion === 'auto') apply(); });
  apply();
  return { s, apply };
})();
```

### 3.4 قائمة تحقق WCAG مختصرة

- [ ] تباين نص HUD فوق أي خلفية ثلاثية الأبعاد ≥ 4.5:1 — استخدم ظل النص أو لوحة معتمة (موجودة أصلًا، وعزّزها في وضع التباين).
- [ ] كل أزرار الأيقونات لها `aria-label` (مفعّل عبر `44-aria.js`).
- [ ] النوافذ الحوارية `role="dialog"` و`aria-modal="true"` والتركيز داخلها.
- [ ] لا محتوى يومض أكثر من 3 مرات/ثانية (البرق في السماء يحتاج مراجعة عند وضع تقليل الحركة).
- [ ] يمكن تكبير النص إلى 200% دون فقدان أزرار.
- [ ] `prefers-reduced-motion` و`prefers-contrast` (اختياري) محترمان.
- [ ] هدف لمس ≥ 44×44 بكسل (أزرار اللعبة 66px أصلًا).
- [ ] أزرار لوحة المفاتيح تعمل والتركيز مرئي.
- [ ] لا يُعلن التوست كل جملة أثناء اللعب بشكل مزعج (نستخدم polite فقط).

---

## 4) الترجمة — نظام قاموس بسيط

### 4.1 المنهجية (i18n بلا كسر النصوص الحالية)

1. **النص العربي هو المصدر الرسمي.** لا يُحذف من HTML ولا يُعاد كتابته.
2. القاموس: `مفتاح ثابت → { ar, en }`.
3. تُبنى خريطة معاكسة `النص العربي → المفتاح`، فيُترجم أي عنصر موجود تلقائيًا.
4. عند التبديل:
   - نحفظ النص الأصلي لكل عقدة نصية في `WeakMap`.
   - عند العودة للعربية نستعيد الأصل حرفيًا (وليس إعادة ترجمة).
5. النصوص الديناميكية (توست، مهمة، تلميح) تُتراقب بـ `MutationObserver` محدود النطاق.
6. العناصر ذات البنية (`<kbd>`, SVG) لا يُلمس `innerHTML` فيها أبدًا؛ نترجم عقد النص فقط.
7. الأعلام والأسماء الخاصة (عوالم، شخصيات، مدن) لا تُترجم — تبقى كما هي.
8. قواعد الأنماط للأرقام: `regex → دالة` بدل تجميد النص.

### 4.2 القاموس الأولي

```js
const DICT = {
  /* ---------- HUD ---------- */
  'hud.jump':      { ar: 'قفز', en: 'Jump' },
  'hud.camera':    { ar: 'كاميرا', en: 'Camera' },
  'hud.nitro':     { ar: 'نيترو', en: 'Nitro' },
  'hud.car':       { ar: 'سيارة', en: 'Car' },
  'hud.exit':      { ar: 'خروج', en: 'Exit' },
  'hud.mission':   { ar: 'المهمة الحالية', en: 'Current mission' },
  'hud.missionDefault': { ar: 'اجمع الجواهر الذهبية المنتشرة في العالم', en: 'Collect the golden gems scattered across the world' },
  'hud.kmh':       { ar: 'كم / ساعة', en: 'km/h' },
  'hud.nitroBar':  { ar: 'NITRO — نيترو', en: 'NITRO' },
  'hud.live':      { ar: 'عالم مفتوح • مباشر', en: 'Open world • Live' },
  'hint.move':     { ar: 'حركة •', en: 'Move •' },
  'hint.car':      { ar: 'سيارة •', en: 'Car •' },
  'hint.sprint':   { ar: 'جري/نيترو •', en: 'Sprint/Nitro •' },
  'hint.jump':     { ar: 'قفز •', en: 'Jump •' },
  'hint.cam':      { ar: 'كاميرا • اسحب بالفأرة للنظر', en: 'Camera • Drag to look' },

  /* ---------- أشرطة الأدوات ---------- */
  'btn.back':   { ar: 'رجوع للقائمة', en: 'Back to menu' },
  'btn.map':    { ar: 'خريطة العالم (M)', en: 'World map (M)' },
  'btn.worlds': { ar: 'تبديل العالم', en: 'Switch world' },
  'btn.cam':    { ar: 'الكاميرا (C)', en: 'Camera (C)' },
  'btn.time':   { ar: 'ليل / نهار (T)', en: 'Day / night (T)' },
  'btn.sound':  { ar: 'الصوت', en: 'Sound' },
  'btn.full':   { ar: 'ملء الشاشة', en: 'Fullscreen' },
  'btn.pause':  { ar: 'إيقاف (Esc)', en: 'Pause (Esc)' },
  'quality.label': { ar: 'جودة الجرافيك', en: 'Graphics quality' },
  'quality.high':  { ar: 'جرافيك عالٍ', en: 'High' },
  'quality.med':   { ar: 'متوسط', en: 'Medium' },
  'quality.low':   { ar: 'خفيف', en: 'Light' },

  /* ---------- قائمة الإيقاف ---------- */
  'pause.title':  { ar: 'إيقاف مؤقت', en: 'Paused' },
  'pause.sub':    { ar: 'خذ نفسًا… عالمك بانتظارك كما تركته.', en: 'Take a breath… your world is waiting exactly as you left it.' },
  'pause.resume': { ar: 'متابعة اللعب', en: 'Resume' },
  'pause.restart':{ ar: 'إعادة البدء من جديد', en: 'Restart' },
  'pause.map':    { ar: 'خريطة العالم', en: 'World map' },
  'pause.worlds': { ar: 'تبديل العالم', en: 'Switch world' },
  'pause.quit':   { ar: 'الرجوع للقائمة الرئيسية', en: 'Back to main menu' },

  /* ---------- نافذة الفوز ---------- */
  'win.title':   { ar: 'مبروك! أكملت المهمة', en: 'Congrats! Mission complete' },
  'win.default': { ar: 'جمعت كل الجواهر في هذا العالم. أنت أسطورة العوالم المفتوحة!', en: 'You collected every gem in this world. You are an open-world legend!' },
  'win.continue':{ ar: 'متابعة الاستكشاف', en: 'Keep exploring' },
  'win.again':   { ar: 'العب المهمة من جديد', en: 'Play the mission again' },

  /* ---------- اختيار العالم ---------- */
  'world.title': { ar: 'اختر عالمك', en: 'Choose your world' },
  'world.sub':   { ar: 'بدّل العالم فورًا دون مغادرة اللعب — مدن وطبيعة وفضاء ومجرات وكواكب، والمزيد قادم مستقبلًا.', en: 'Switch worlds instantly without leaving the game — cities, nature, space, galaxies and planets, with more to come.' },
  'world.random':{ ar: 'ولّد عالمًا عشوائيًا جديدًا', en: 'Generate a new random world' },
  'world.create':{ ar: 'أنشئ عالمك الخاص', en: 'Create your own world' },
  'world.close': { ar: 'إغلاق', en: 'Close' },

  /* ---------- التحميل ---------- */
  'load.title': { ar: 'جارٍ بناء العالم…', en: 'Building the world…' },
  'load.sub':   { ar: 'نجهّز لك مدينة حيّة بجرافيك عالٍ — ثوانٍ قليلة فقط.', en: 'Preparing a living city with high-end graphics — just a few seconds.' },

  /* ---------- رسائل التوست ---------- */
  'toast.day':     { ar: 'نهار مشمس', en: 'Sunny day' },
  'toast.night':   { ar: 'ليل مضيء بالنجوم', en: 'Starry night' },
  'toast.muted':   { ar: 'تم كتم الصوت', en: 'Sound muted' },
  'toast.unmuted': { ar: 'الصوت مفعّل', en: 'Sound on' },
  'toast.carLeft': { ar: 'تركت السيارة — اضغط E لركوب سيارة أخرى', en: 'Left the car — press E to enter another' },
  'toast.drive':   { ar: 'انطلق! WASD للقيادة', en: 'Go! WASD to drive' },
  'toast.sports':  { ar: 'سيارة رياضية! دوّس Shift للنيترو', en: 'Sports car! Hold Shift for nitro' },
  'toast.police':  { ar: 'سيارة شرطة! أضواؤها تومض', en: 'Police car! Its lights flash' },
  'toast.taxi':    { ar: 'تاكسي جاهز للانطلاق', en: 'Taxi ready to go' },
  'cam.far':       { ar: 'منظور بعيد', en: 'Far view' },
  'cam.third':     { ar: 'منظور ثالث', en: 'Third-person view' },
  'cam.near':      { ar: 'منظور قريب / قيادة', en: 'Close / driving view' },
  'cam.hood':      { ar: 'منظور القيادة — من غطاء المحرك', en: 'Driving view — from the hood' },
  'prompt.enter':  { ar: 'اضغط زر «سيارة» للركوب', en: 'Tap “Car” to enter' },
  'prompt.enterKb':{ ar: 'ركوب السيارة', en: 'Enter the car' },

  /* ---------- الإعدادات (واجهتنا نحن) ---------- */
  'set.title':    { ar: 'الإعدادات والإتاحة', en: 'Settings & accessibility' },
  'set.lang':     { ar: 'اللغة', en: 'Language' },
  'set.text':     { ar: 'حجم النص', en: 'Text size' },
  'set.text1':    { ar: 'صغير', en: 'Small' },
  'set.text2':    { ar: 'عادي', en: 'Normal' },
  'set.text3':    { ar: 'كبير', en: 'Large' },
  'set.text4':    { ar: 'كبير جدًا', en: 'Extra large' },
  'set.contrast': { ar: 'تباين عالٍ', en: 'High contrast' },
  'set.motion':   { ar: 'تقليل الحركة', en: 'Reduce motion' },
  'set.kids':     { ar: 'وضع الأطفال', en: 'Kids mode' },
  'set.pad':      { ar: 'يد التحكم', en: 'Gamepad' },
  'set.padOn':    { ar: 'متصلة', en: 'Connected' },
  'set.padOff':   { ar: 'غير متصلة', en: 'Not connected' },
  'set.reset':    { ar: 'إعادة الضبط', en: 'Reset' },

  /* ---------- يد التحكم والأطفال ---------- */
  'pad.connected':    { ar: 'يد التحكم متصلة 🎮', en: 'Gamepad connected 🎮' },
  'pad.disconnected': { ar: 'انقطعت يد التحكم', en: 'Gamepad disconnected' },
  'kids.on':          { ar: 'وضع الأطفال مفعّل 🧸', en: 'Kids mode on 🧸' },
  'kids.off':         { ar: 'وضع الأطفال متوقف', en: 'Kids mode off' }
};
```

> القاموس قابل للتوسّع: أي سلسلة عربية جديدة تُضاف بمفتاح جديد. ما لا يوجد في القاموس يبقى عربيًا كما هو — لا فراغات ولا أخطاء.

### 4.3 الكود الكامل `44-i18n.js`

```js
/* ============================================================
   44-i18n.js (وكيل 09) — ترجمة عربي/إنجليزي بنظام قاموس
   ------------------------------------------------------------
   • لا يعدّل النصوص الأصلية: يحفظها ويستعيدها.
   • يترجم عقد النصوص فقط، فلا يكسر <kbd> أو SVG أو <b>.
   • يدعم قواعد أنماط للأرقام والأسماء المتغيرة.
   ============================================================ */
const I18N = (function () {
  'use strict';
  const LS_KEY = 'owg_lang';

  /* ---------- 1) القاموس ---------- */
  const DICT = { /* … ألصق القاموس من 4.2 هنا … */ };

  /* خريطة معاكسة: النص العربي → المفتاح */
  const SOURCE = new Map();
  for (const k in DICT) SOURCE.set(DICT[k].ar, k);

  /* ---------- 2) قواعد النصوص المتغيرة ---------- */
  // أسماء الكاميرا الإنجليزية تُستخدم داخل القواعد أدناه
  const CAM_EN = { 'بعيد': 'Far view', 'ثالث': 'Third-person view', 'قريب / قيادة': 'Close / driving view' };
  const RULES = [
    [/^اضغط زر «سيارة» للسفر إلى (.+)$/,       (m) => 'Tap “Car” to travel to ' + m[1]],
    [/^السفر إلى (.+)$/,                        (m) => 'Travel to ' + m[1]],
    [/^الجوهرة التالية على بعد (\S+) م$/,        (m) => 'Next gem in ' + m[1] + ' m'],
    [/^اجمع الجواهر الذهبية \((\d+)\/(\d+)\)/,  (m) => 'Collect the golden gems (' + m[1] + '/' + m[2] + ')'],
    [/^جوهرة! \+(\d+) — جمعت (\d+) من (\d+)$/,   (m) => 'Gem! +' + m[1] + ' — ' + m[2] + ' of ' + m[3]],
    [/^كومبو ×(\d+)! \+(\d+) — جمعت (\d+) من (\d+)$/, (m) => 'Combo ×' + m[1] + '! +' + m[2] + ' — ' + m[3] + ' of ' + m[4]],
    [/^أكملت كل الجواهر! استكشف بحرية أو العب من جديد$/, () => 'All gems collected! Explore freely or play again'],
    [/^منظور (.+) — للسيارة$/,                  (m) => (CAM_EN[m[1]] || m[1]) + ' — for the car'],
    [/^جمعت كل الجواهر الـ(\d+) في (.+) ونتيجتك (\d+) نقطة!.*$/, (m) => 'You collected all ' + m[1] + ' gems in ' + m[2] + ' and scored ' + m[3] + ' points! Keep exploring or challenge yourself again.']
  ];
  function applyRules(src) {
    for (const [re, fn] of RULES) { const m = src.match(re); if (m) return fn(m); }
    return null;
  }

  /* ---------- 3) الحالة ---------- */
  let lang = 'ar';
  let busy = false;
  const textOriginals = new WeakMap(); // عقدة نص → النص الأصلي
  const attrOriginals = new WeakMap(); // عنصر → { خاصية: قيمتها }

  const t = (key, vars) => {
    const e = DICT[key];
    let s = e ? (e[lang] != null ? e[lang] : e.ar) : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
    return s;
  };

  /* ---------- 4) المشي على عقد النصوص ---------- */
  function eachTextNode(root, fn) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (/^(SCRIPT|STYLE|CANVAS|OPTION|SELECT|TEXTAREA)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        if (p.closest('[data-no-i18n]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const list = [];
    while (w.nextNode()) list.push(w.currentNode);
    for (const n of list) fn(n);
  }
  function restoreText(root) {
    eachTextNode(root, (n) => {
      if (textOriginals.has(n)) { n.nodeValue = textOriginals.get(n); textOriginals.delete(n); }
    });
  }
  function translateNode(n) {
    const src = n.nodeValue;
    const trimmed = src.trim();
    if (!trimmed) return;
    const key = SOURCE.get(trimmed);
    const out = key ? t(key) : applyRules(trimmed);
    if (!out || out === trimmed) return;
    if (!textOriginals.has(n)) textOriginals.set(n, src);
    n.nodeValue = src.replace(trimmed, out);
  }

  /* ---------- 5) الخصائص (title / aria-label / placeholder) ---------- */
  const ATTR_BIND = [
    ['#btnBack', 'title', 'btn.back'],
    ['#btnMap', 'title', 'btn.map'],
    ['#btnWorlds', 'title', 'btn.worlds'],
    ['#btnCam', 'title', 'btn.cam'],
    ['#btnTime', 'title', 'btn.time'],
    ['#btnSound', 'title', 'btn.sound'],
    ['#btnFull', 'title', 'btn.full'],
    ['#btnPause', 'title', 'btn.pause'],
    ['#qualitySel', 'title', 'quality.label']
  ];
  function applyAttrs() {
    for (const [sel, attr, key] of ATTR_BIND) {
      const el = document.querySelector(sel);
      if (!el) continue;
      let map = attrOriginals.get(el);
      if (!map) { map = {}; attrOriginals.set(el, map); }
      if (!(attr in map)) map[attr] = el.getAttribute(attr) || '';
      const value = lang === 'ar' ? map[attr] : t(key);
      el.setAttribute(attr, value);
      if (attr === 'title' && el.classList.contains('iconBtn')) el.setAttribute('aria-label', value);
    }
    // خيارات قائمة الجودة (مستثناة من مشي النصوص لأنها داخل <select>)
    [['high', 'quality.high'], ['med', 'quality.med'], ['low', 'quality.low']].forEach(([v, k]) => {
      const o = document.querySelector('#qualitySel option[value="' + v + '"]');
      if (!o) return;
      if (!o.dataset.owgAr) o.dataset.owgAr = o.textContent;
      o.textContent = lang === 'ar' ? o.dataset.owgAr : t(k);
    });
  }

  /* ---------- 6) التطبيق ---------- */
  function applyDom() {
    busy = true;
    restoreText(document);
    if (lang === 'en') eachTextNode(document, translateNode);
    applyAttrs();
    setTimeout(() => { busy = false; }, 0);
  }

  function apply(next) {
    lang = next === 'en' ? 'en' : 'ar';
    try { localStorage.setItem(LS_KEY, lang); } catch (e) {}
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    applyDom();
    document.dispatchEvent(new CustomEvent('owg:lang', { detail: { lang } }));
  }

  /* ---------- 7) النصوص الحيّة ---------- */
  const LIVE = ['#toast', '#prompt', '#missionTxt', '#gemDist', '#winTxt', '#loadingTxt', '#tAction'];
  function watchLive() {
    const mo = new MutationObserver(() => {
      if (busy || lang !== 'en') return;
      busy = true;
      setTimeout(() => {
        for (const sel of LIVE) {
          const el = document.querySelector(sel);
          if (el) eachTextNode(el, (n) => { if (!textOriginals.has(n)) translateNode(n); });
        }
        busy = false;
      }, 0);
    });
    for (const sel of LIVE) {
      const el = document.querySelector(sel);
      if (el) mo.observe(el, { childList: true, subtree: true, characterData: true });
    }
  }

  /* ---------- 8) التهيئة ---------- */
  let saved = 'ar';
  try { saved = localStorage.getItem(LS_KEY) || 'ar'; } catch (e) {}
  apply(saved);
  watchLive();

  return {
    get lang() { return lang; },
    t, apply, DICT, watchLive,
    translate(text) {
      const s = String(text).trim();
      const k = SOURCE.get(s);
      return k ? t(k) : applyRules(s);
    }
  };
})();
```

### 4.4 كيف تضيف نصًا جديدًا لاحقًا

1. أضف مفتاحًا في `DICT`:
   ```js
   'hud.newThing': { ar: 'النص العربي كما هو', en: 'English text' },
   ```
2. إن كان النص موجودًا في HTML فحسب، سيُترجم تلقائيًا لأن المطابقة بالنص العربي.
3. إن كان متغيرًا (فيه أرقام) فأضف قاعدة في `RULES`.
4. إن كنت تكتب كودًا جديدًا فاستدعِ `I18N.t('hud.newThing')` مباشرة بدل كتابة العربية.

### 4.5 قواعد ذهبية للترجمة

- لا تترجم أسماء العوالم والشخصيات والمدن (`مدينة الشمس`, `نينجا الظل`…) — أسماء أعلام.
- لا تترجم المحتوى المرسوم على `canvas` (حرف `N` في الخريطة).
- حافظ على «مفتاح» اللعبة في التلميحات: `E`, `WASD`, `Shift` تبقى كما هي.
- الإنجليزية أقصر عادة لكنها قد تطول في الأزرار الضيقة — راجع `min-width`.
- استخدم فاصلة الاستفهام والأقواس الإنجليزية في النص الإنجليزي.
- لا تضع HTML داخل قيم القاموس؛ عقد النصوص فقط.

---

## 5) وضع الأطفال — Kids Mode

### 5.1 الفكرة

لا "صعوبة مصطنعة"، بل:

- واجهة أكبر وأقل ازدحامًا (أزرار 82px، إخفاء العداد الفرعي والمقصلة).
- سرعة أهدأ، قفزة أعلى، جمع جواهر من مسافة أوسع، مرور أبطأ.
- نصوص صديقة ومحفزة.
- لا إحباط: لا "فشل" ولا وقت محدود أصلًا في اللعبة.
- يمكن للوالد الخروج بسهولة من الإعدادات.

### 5.2 الحالة `44-kids.js`

```js
/* ============================================================
   44-kids.js (وكيل 09) — وضع سهل للأطفال
   ============================================================ */
window.KIDS = (function () {
  'use strict';
  const KEY = 'owg_kids';
  const cfg = {
    on: false,
    speedMul: 0.82,     // سرعة المشي على الأقدام
    jumpMul: 1.22,      // قفزة أعلى
    carSpeedMul: 0.78,  // سقف سرعة السيارة
    gemBonus: 2.4,      // نصف قطر جمع إضافي
    trafficMul: 0.65,   // سيارات المرور أبطأ
    camMul: 0.7         // كاميرا أهدأ
  };

  function apply() {
    document.body.classList.toggle('kids-mode', cfg.on);
    document.documentElement.classList.toggle('kids-mode', cfg.on);
    try { localStorage.setItem(KEY, cfg.on ? '1' : '0'); } catch (e) {}
    document.dispatchEvent(new CustomEvent('owg:kids', { detail: { on: cfg.on } }));
  }
  function set(on) { cfg.on = !!on; apply(); }

  try { if (localStorage.getItem(KEY) === '1') { cfg.on = true; } } catch (e) {}
  if (cfg.on) {
    document.body.classList.add('kids-mode');
    document.documentElement.classList.add('kids-mode');
  }
  return { cfg, set, get on() { return cfg.on; } };
})();
```

### 5.3 خطافات اللعب — سطر واحد لكل موضع

هذه التعديلات الخمسة تُجرى **وقت الدمج** (ليست في `index.html` الآن). ابحث عن النص الأصلي واستبدله بالنسخة المعطاة.

| # | الموضع | ابحث عن | استبدل بـ |
|---|--------|---------|-----------|
| 1 | `updatePlayerFoot` — سرعة المشي | `const speedBase=(sprint?9.6:5.2)*(ch.speedMul||1);` | `const speedBase=(sprint?9.6:5.2)*(ch.speedMul||1)*(window.KIDS&&KIDS.on?KIDS.cfg.speedMul:1);` |
| 2 | `updatePlayerFoot` — القفز | `P.vy=8.2*(ch.jumpMul||1)*(THEMES[state.themeKey].lowGravity?1.3:1);` | `P.vy=8.2*(ch.jumpMul||1)*(THEMES[state.themeKey].lowGravity?1.3:1)*(window.KIDS&&KIDS.on?KIDS.cfg.jumpMul:1);` |
| 3 | `updateCarDrive` — سقف سرعة السيارة | `const maxF=car.maxSpeed+(boost?11:0);` | `const maxF=(car.maxSpeed+(boost?11:0))*(window.KIDS&&KIDS.on?KIDS.cfg.carSpeedMul:1);` |
| 4 | `updateGems` — مسافة الجمع | `const collectR=state.currentCar?3.1:2.1;` | `const collectR=(state.currentCar?3.1:2.1)+(window.KIDS&&KIDS.on?KIDS.cfg.gemBonus:0);` |
| 5 | `updateTrafficCar` — سرعة المرور | `let target=car.targetSpeed;` | `let target=car.targetSpeed*(window.KIDS&&KIDS.on?KIDS.cfg.trafficMul:1);` |

> كلها ضرب في معامل = 1 عند إيقاف وضع الأطفال، فلا تغيّر سلوك اللعبة العادية إطلاقًا.
>
> بديل بلا تعديل الملف: يمكن تنفيذ 3 و4 فقط من خارج الوحدة عبر مراقبة حالة اللعبة؟ لا — لأن `car` و`state.gems` داخليان. لذلك هذه الخطافات هي الطريقة النظيفة.

### 5.4 نصوص وضع الأطفال

- تفعيل: «وضع الأطفال مفعّل 🧸 — حركة أهدأ وقفز أعلى».
- إيقاف: «وضع الأطفال متوقف».
- تلميح للوالد: «يمكنك إيقافه من قائمة الإيقاف ← الإعدادات».

---

## 6) لوحة الإعدادات الموحّدة `44-settings.js`

### 6.1 HTML المراد حقنه (تُبنى برمجيًا في قائمة الإيقاف)

```html
<section id="a11yPanel" class="a11yPanel" aria-label="Settings">
  <h3 data-k="set.title">الإعدادات والإتاحة</h3>

  <label class="setRow">
    <span data-k="set.lang">اللغة</span>
    <select id="setLang">
      <option value="ar">العربية</option>
      <option value="en">English</option>
    </select>
  </label>

  <label class="setRow">
    <span data-k="set.text">حجم النص</span>
    <select id="setText">
      <option value="1" data-k="set.text1">صغير</option>
      <option value="2" data-k="set.text2">عادي</option>
      <option value="3" data-k="set.text3">كبير</option>
      <option value="4" data-k="set.text4">كبير جدًا</option>
    </select>
  </label>

  <label class="setRow"><span data-k="set.contrast">تباين عالٍ</span><input type="checkbox" id="setContrast"></label>
  <label class="setRow"><span data-k="set.motion">تقليل الحركة</span><input type="checkbox" id="setMotion"></label>
  <label class="setRow"><span data-k="set.kids">وضع الأطفال</span><input type="checkbox" id="setKids"></label>

  <div class="setRow">
    <span data-k="set.pad">يد التحكم</span>
    <b id="setPad" class="padOff">—</b>
  </div>
</section>
```

### 6.2 CSS اللوحة (أضفه إلى مقطع الإتاحة)

```css
.a11yPanel{
  margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line);
  display: flex; flex-direction: column; gap: 10px; text-align: start;
}
.a11yPanel h3{ font-size: 1rem; font-weight: 900; color: var(--gold2); }
.setRow{
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  background: rgba(255,255,255,.05); border: 1px solid var(--line);
  border-radius: 12px; padding: 10px 13px; font-weight: 700;
}
.setRow select{
  background: #0a1020; color: #fff; border: 1px solid var(--line);
  border-radius: 9px; padding: 7px 10px; font-family: inherit; font-weight: 700;
}
.setRow input[type="checkbox"]{ width: 21px; height: 21px; accent-color: #f5b942; flex: none; }
.setRow b.padOn{ color: #6ee7a3; }
.setRow b.padOff{ color: var(--muted); }
#btnA11y{ font-size: 1rem; }
#gpBadge{ display: none; }
#gpBadge[data-on="1"]{ display: inline-flex; }
```

### 6.3 الكود الكامل

```js
/* ============================================================
   44-settings.js (وكيل 09) — لوحة الإعدادات الموحّدة
   يعتمد على: A11Y, I18N, KIDS (وكذلك GamepadSys اختياريًا)
   ============================================================ */
(function () {
  'use strict';
  // تعتمد على السكربتات السابقة؛ إن غاب أحدها نخرج بهدوء بدل كسر الصفحة.
  if (typeof I18N === 'undefined' || typeof A11Y === 'undefined' || typeof KIDS === 'undefined') return;
  const $ = (s) => document.querySelector(s);
  const pauseModal = $('#pauseMenu .modal');
  if (!pauseModal || $('#a11yPanel')) return;

  /* ---------- بناء اللوحة ---------- */
  const panel = document.createElement('section');
  panel.id = 'a11yPanel';
  panel.className = 'a11yPanel';
  panel.setAttribute('aria-label', 'Settings');
  panel.innerHTML = `
    <h3 data-k="set.title">الإعدادات والإتاحة</h3>
    <label class="setRow"><span data-k="set.lang">اللغة</span>
      <select id="setLang"><option value="ar">العربية</option><option value="en">English</option></select>
    </label>
    <label class="setRow"><span data-k="set.text">حجم النص</span>
      <select id="setText">
        <option value="1" data-k="set.text1">صغير</option>
        <option value="2" data-k="set.text2">عادي</option>
        <option value="3" data-k="set.text3">كبير</option>
        <option value="4" data-k="set.text4">كبير جدًا</option>
      </select>
    </label>
    <label class="setRow"><span data-k="set.contrast">تباين عالٍ</span><input type="checkbox" id="setContrast"></label>
    <label class="setRow"><span data-k="set.motion">تقليل الحركة</span><input type="checkbox" id="setMotion"></label>
    <label class="setRow"><span data-k="set.kids">وضع الأطفال</span><input type="checkbox" id="setKids"></label>
    <div class="setRow"><span data-k="set.pad">يد التحكم</span><b id="setPad" class="padOff">—</b></div>`;
  const col = pauseModal.querySelector('.col') || pauseModal;
  col.after(panel);

  /* ---------- زر الترس في الشريط العلوي ---------- */
  const bar = $('.topBar'), pauseBtn = $('#btnPause');
  if (bar && pauseBtn && !$('#btnA11y')) {
    const gear = document.createElement('button');
    gear.type = 'button';
    gear.id = 'btnA11y';
    gear.className = 'iconBtn';
    gear.title = 'الإعدادات والإتاحة';
    gear.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></svg>';
    gear.addEventListener('click', () => {
      if (!$('#pauseMenu').hidden) { panel.scrollIntoView({ block: 'nearest' }); return; }
      pauseBtn.click(); // نفس منطق اللعبة
      setTimeout(() => panel.scrollIntoView({ block: 'nearest' }), 120);
    });
    bar.insertBefore(gear, pauseBtn);
  }

  /* ---------- تحديث نصوص اللوحة حسب اللغة ---------- */
  function refresh() {
    panel.querySelectorAll('[data-k]').forEach((el) => { el.textContent = I18N.t(el.dataset.k); });
    const gear = $('#btnA11y');
    if (gear) { gear.title = I18N.t('set.title'); gear.setAttribute('aria-label', gear.title); }
    $('#setLang').value = I18N.lang;
    $('#setText').value = String(A11Y.s.text);
    $('#setContrast').checked = !!A11Y.s.contrast;
    $('#setMotion').checked = A11Y.s.reduceMotion === 'reduce';
    $('#setKids').checked = !!(window.KIDS && KIDS.on);
    updatePad();
  }
  function updatePad() {
    const on = !!(window.GamepadSys && GamepadSys.connected);
    const el = $('#setPad');
    if (!el) return;
    el.textContent = I18N.t(on ? 'set.padOn' : 'set.padOff');
    el.className = on ? 'padOn' : 'padOff';
  }

  /* ---------- الأحداث ---------- */
  $('#setLang').addEventListener('change', (e) => { I18N.apply(e.target.value); refresh(); });
  $('#setText').addEventListener('change', (e) => { A11Y.s.text = parseInt(e.target.value, 10) || 2; A11Y.apply(); });
  $('#setContrast').addEventListener('change', (e) => { A11Y.s.contrast = e.target.checked; A11Y.apply(); });
  $('#setMotion').addEventListener('change', (e) => { A11Y.s.reduceMotion = e.target.checked ? 'reduce' : 'auto'; A11Y.apply(); });
  $('#setKids').addEventListener('change', (e) => {
    KIDS.set(e.target.checked);
    if (window.OWG && OWG.showToast) OWG.showToast(I18N.t(e.target.checked ? 'kids.on' : 'kids.off'));
  });
  document.addEventListener('owg:lang', refresh);
  setInterval(updatePad, 1500); // تحديث حالة القبضة دون عبء

  refresh();
})();
```

---

## 7) التخزين الدائم

| المفتاح | القيمة | يكتبه |
|---------|--------|-------|
| `owg_lang` | `'ar'` أو `'en'` | `44-i18n.js` |
| `owg_a11y` | `{"contrast":false,"text":2,"reduceMotion":"auto"}` | `44-a11y-state.js` |
| `owg_kids` | `'0'` أو `'1'` | `44-kids.js` |
| `owg_char` | الشخصية المختارة (موجود) | اللعبة |
| `owg_best_*` | أفضل نتيجة (موجود) | اللعبة |

> لا نكتب على مفاتيح اللعبة الحالية إطلاقًا. لإعادة الضبط: امسح `owg_lang` و`owg_a11y` و`owg_kids` من DevTools.

---

## 8) خطة الاختبار

### 8.1 يد التحكم

- [ ] Xbox Wireless على Chrome/Edge (Windows): كل الأزرار، حركة، كاميرا.
- [ ] DualSense/DualShock على Chrome وFirefox.
- [ ] Switch Pro (قد يظهر بتخطيط مختلف — الأسماء تختلف والمواقع تعمل).
- [ ] وصل اليد واللعبة مفتوحة (hot-plug) ثم افصلها أثناء الضغط على العصا: لا حركة عالقة.
- [ ] اضغط زرًا على لوحة المفاتيح ويد التحكم معًا ثم ارفع أحدهما: لا يُلغى الآخر.
- [ ] اترك العصا في المنتصف مع انحراف بسيط: لا انجراف (المنطقة الميتة).
- [ ] افتح قائمة الإيقاف بزر Start ثم أغلقها: تعمل مرة واحدة لكل ضغطة.
- [ ] العصا اللمسية لها أولوية على يد التحكم على الهاتف.
- [ ] بدون `window.OWG`: الأسهم تعمل، الكاميرا لا (متوقع).
- [ ] `document.hasFocus()` بعد التبديل إلى تبويب آخر: لا تستمر الحركة.

### 8.2 الإتاحة

- [ ] `axe DevTools` أو Lighthouse: لا أخطاء حرجة.
- [ ] تبويب لوحة المفاتيح فقط: كل الأزرار في القائمة قابلة للوصول والتركيز مرئي.
- [ ] فتح القائمة والإغلاق: التركيز لا يضيع خلف النافذة.
- [ ] NVDA + Chrome: يُعلن التوست مرة واحدة بهدوء، ولا يُعلن العداد كل إطار.
- [ ] تكبير النص 200%: لا تتداخل أزرار الشريط العلوي.
- [ ] وضع التباين العالي فوق سماء نهارية فاتحة وليل داكن: النص مقروء.
- [ ] تقليل الحركة: لا كونفيتي، لا نبض CTA، لا انتقالات طويلة.
- [ ] تشغيل `prefers-reduced-motion` من النظام دون اختيار يدوي: يُحترم تلقائيًا.
- [ ] كل زر أيقونة له اسم مقروء (افتح شجرة الإتاحة في DevTools).

### 8.3 الترجمة

- [ ] عربي ← إنجليزي ← عربي: قارن `document.body.innerText` قبل وبعد — يجب أن يعود مطابقًا (باستثناء الأرقام التي تغيّرت طبيعيًا).
- [ ] نصوص ديناميكية: اجمع جوهرة، اصطدم، اركب سيارة، بدّل الكاميرا، بدّل الليل/النهار أثناء الإنجليزية.
- [ ] `<kbd>E</kbd>` يبقى موجودًا في التلميح الإنجليزي.
- [ ] الأزرار الضيقة: «Camera», «Nitro», «Exit» لا تُقص.
- [ ] `dir="ltr"` مع الإنجليزية: الشريط العلوي، المهمة، السرعة، الخريطة لا تنقلب بشكل خاطئ.
- [ ] العودة إلى العربية تعيد `dir="rtl"` والنصوص الأصلية.
- [ ] إعادة تحميل الصفحة تحافظ على اللغة.
- [ ] أسماء العوالم والشخصيات لم تُترجم.

### 8.4 وضع الأطفال

- [ ] تفعيل: الأزرار أكبر، السرعة أقل، القفزة أعلى، نصف قطر الجمع أوسع، المرور أبطأ.
- [ ] إيقاف: القيم تعود بالضبط (لأن المعامل = 1).
- [ ] يجتمع مع التباين العالي وحجم النص الكبير بلا تعارض.
- [ ] يمكن للوالد إيقافه من قائمة الإيقاف.
- [ ] يبقى الوضع بعد إعادة التحميل.

### 8.5 الانحدار والأداء

- [ ] لا أخطاء في Console بعد الدمج.
- [ ] لا `requestAnimationFrame` إضافية ثقيلة: حلقة يد التحكم خفيفة (قراءة فقط).
- [ ] `MutationObserver` محدود بعناصر قليلة، لا على `document` كامل.
- [ ] فحص FPS قبل/بعد على الجوال: لا فرق ملحوظ.
- [ ] اللعبة تعمل حتى لو فشل تحميل أحد السكربتات الإضافية (كلها اختيارية ومستقلة).

---

## 9) ملخص الدمج الأدنى (3 خطوات)

1. ألصق **CSS** من 3.1 (واختياريًا 6.2) في `<style>`.
2. أضف **سطر الجسر** في نهاية وحدة اللعبة قبل `animate();`.
3. ألصق السكربتات بالترتيب: `44-a11y-state.js` ← `44-i18n.js` ← `44-kids.js` ← `44-gamepad.js` ← `44-settings.js` ← `44-aria.js` قبل `</body>`.

وسيظهر لك تلقائيًا:

- زر ⚙ جديد في الشريط العلوي يفتح لوحة الإعدادات.
- دعم يد تحكم فوري إن وُصلت.
- ترجمة إنجليزية للنصوص الأساسية مع رجوع سليم للعربية.
- وضع أطفال جاهز بمساعدات لطيفة.
- تحسينات إتاحة تلقائية.

> **لماذا لم أعدّل `index.html`؟** التزامًا بقاعدة «الإضافة لا التعديل»: كل ما هنا ملف مستقل قابل للمراجعة والدمج الجزئي، ولا يلمس منطق اللعبة إلا بخطافات معاملات = 1 عند الإيقاف.
