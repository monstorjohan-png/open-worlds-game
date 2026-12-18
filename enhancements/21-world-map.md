# 21 — الخريطة الكبيرة لكل عالم (World Map) 🗺️

> **نطاق هذا الملف:** مقتطفات جاهزة للدمج في `C:\Users\الهندسية\open-world-games\index.html` — **لم يُعدَّل `index.html` إطلاقًا**.
> كل الكود يعتمد على ما هو موجود أصلًا في المشروع: `state`، `THEMES`، `GRID`، `focusPos()`، `showToast()`، `AudioSys`، و`#gameUI` — بدون أي مكتبة خارجية (Canvas 2D فقط).
> تعليقات الكود بالعربية، والواجهة RTL مثل بقية الموقع.

---

## 0) ما قرأته من الكود الحالي (خط الأساس)

| العنصر | الموضع | الوضع الحالي |
|---|---|---|
| `drawMinimap()` | قسم `/* ---------------- Minimap ---------------- */` | خريطة صغيرة دائرية: خلفية لون الثيم، 14 خط طريق من `GRID`، كل `state.colliders` كمسطّحات، الجواهر غير المجمّعة، سيارات المرور فقط، ثم سهم اللاعب و«N» |
| `#minimap` | HTML: داخل `#minimapWrap` | `<canvas width="336" height="336">` — الرسم على `half=178` و`sc=336/(178*2)` أي ~0.94 بكسل لكل متر |
| `state.colliders` | يمتلئ في `addBuilding()` داخل `buildWorld()` | مصفوفة AABB: `{minX,maxX,minZ,maxZ}` لكل مبنى — **لا يوجد ارتفاع** محفوظ |
| `state.gems` | كتلة بناء الجواهر في `buildWorld()` | `{mesh,x,z,collected,phase}` + `state.gemTotal` |
| `state.portals` | كتلة «بوابات السفر» (عوالم `theme.space` فقط) | `{mesh,pad,x,z,target,name,phase}` — البوابات موجودة في مجرة/كوكب/كوكب جليدي/كوكب حمم |
| `state.cars` / `state.traffic` | كتلتا «السيارات المركونة» و«حركة المرور» | كل سيارة: `car.group.position`, `car.heading`, `car.isTraffic` — `state.traffic` مجموعة فرعية من `state.cars` |
| `THEMES` | أعلى السكربت | لكل عالم ألوان (`ground/road/roof/skyDay/facadePalettes`) + `bound` (168 أو 154 للجزيرة) و`boundMode` (`square`/`circle`) + `water` / `dunes` / `space` / `buildingMode` / `markings` |
| `GRID` | ثابت | `[-120,-80,-40,0,40,80,120]` — شبكة الطرق 7×7 |
| أطوال الطرق | داخل `buildWorld()` | `roadLen = dunes?252 : water?292 : 348` — و`roadW = 13` أو `10` للجزيرة |
| اللاعب/السيارة | `state.player.pos`, `state.currentCar`, `focusPos()` | `focusPos()` ترجع سيارة إن كان يقود وإلا اللاعب |
| `#gameUI` | CSS | `pointer-events:none` — والأزرار فقط `auto`، لذا الخريطة يجب أن تعلن `pointer-events:auto` |
| لوحة المفاتيح | مستمع `keydown` الرئيسي | **`KeyM` محجوز لكتم الصوت** (`toggleMute`) و`Escape` للإيقاف المؤقت — سأحل ذلك بمستمع capture يسبق اللعبة |
| حلقة الرسم | `animate()` | `drawMinimap()` تُستدعى كل ~80ms (`hudTimer>0.08`)؛ الخريطة الكبيرة ستُحدَّث كل 200ms **أثناء فتحها فقط** |

### عقد لا يُكسر
1. **`state.colliders` لا تُلمس** — الخريطة تقرأها فقط.
2. **`state.gems` / `state.portals` / `state.cars` لا تُعدَّل** — الرسم للقراءة فقط.
3. إحداثيات العالم: `+Z` جنوب على الشاشة (`drawMinimap` يرسم `Z(z)=(z+half)*sc`)، لذلك الشمال أعلى الخريطة.
4. اتجاه السهم: نفس منطق الـ minimap (`atan2(cos yaw, sin yaw)+PI/2`)، ومكافئه في هذا الملف: `rotate(Math.PI - yaw)` لسهم متجه للأعلى.

---

## 1) الفكرة والتصميم

خريطة كبيرة ملء الشاشة فوق اللعبة، تُفتح بـ **M** أو زر في الشريط العلوي، وتُغلق بـ **M / Esc / ✕**:

- **طبقات واضحة:** حدود العالم → الأرض/الماء → شبكة 40م → الطرق (حافة + أسفلت + خط منتصف عند التكبير) → المباني → المعالم الديناميكية (بوابات، جواهر، سيارات، لاعب).
- **ألوان من الثيم:** لوحة مكتوبة يدويًا لكل عالم من العوالم العشرة + **اشتقاق تلقائي** لأي عالم مخصص من `theme.ground/road/skyDay`، فلا تظهر خريطة رمادية في «كوكب الحمم» أو «مدينة الثلج».
- **دبابيس أماكن مميزة:** نقطة الانطلاق، قلب العالم، بوابات السفر بأسمائها، أكبر مبنى، الشاطئ/الكثبان، وأغنى عنقود جواهر.
- **تكبير/تصغير:** عجلة الفأرة حول المؤشر، زر − / +، نقر مزدوج، ضغط بإصبعين (pinch)، ولمس الحدود.
- **تحريك:** سحب بالفأرة أو الإصبع (pan) مع تثبيت المركز داخل حدود العالم.
- **R أو ⌖** للعودة إلى اللاعب فورًا.
- **شريط مقياس** (متر/بكسل) و**بوصلة N** وإحداثيات المؤشر أسفل الشاشة.
- **حالات العالم:** أثناء فتح الخريطة `state.mode='map'` فتتوقف حركة اللاعب/السيارة والـ HUD، بينما يستمر تشغيل المشهد خلفها (نفس سلوك `paused` بلا قائمة إيقاف).

![مخطط الطبقات](#) — (الطبقة الثابتة تُخزَّن: الخلفية + الأرض + الطرق + المباني؛ والطبقة الديناميكية: الجواهر + البوابات + السيارات + اللاعب + الدبابيس)

---

## 2) لوحات الألوان لكل عالم

| العالم | الخلفية | الأرض | الطرق | المباني | اللون المميز |
|---|---|---|---|---|---|
| مدينة الشمس `city` | `#0b1310` | `#2f4a2d` | `#d8c9a0` | `#77835f` → `#b4bf94` | ذهبي `#f5b942` |
| مدينة النيون `night` | `#04060f` | `#101728` | `#3d4a72` | `#2b3560` → `#6474b8` | سماوي `#22d3ee` |
| جزيرة النخيل `island` | `#05262e` | `#d8c084` | `#b3a280` | `#c98d63` → `#f0bd93` | فيروزي `#22d3ee` |
| واحة الصحراء `desert` | `#1c1008` | `#7a5330` | `#e2bd85` | `#a8784e` → `#d8ab74` | كهرماني `#f59e0b` |
| مدينة الثلج `snow` | `#07131d` | `#b9d3e6` | `#4d5f73` | `#7f9ab0` → `#d7e9f7` | ثلجي `#7dd3fc` |
| غابة الأمازون `jungle` | `#04120a` | `#234a29` | `#8a7355` | `#6b5338` → `#a88a5e` | ليموني `#84cc16` |
| مجرة النجوم `galaxy` | `#03020a` | `#12162a` | `#3f4270` | `#272a52` → `#6b4fa0` | بنفسجي `#a78bfa` |
| كوكب الغيوم `planet` | `#120a11` | `#4f3330` | `#5a4a62` | `#6e4652` → `#a8687a` | وردي `#f472b6` |
| كوكب الجليد `planet_ice` | `#061420` | `#6f9ab8` | `#51647a` | `#7fa2ba` → `#cfe6f5` | جليدي `#7dd3fc` |
| كوكب الحمم `planet_lava` | `#120503` | `#33201c` | `#5a3a32` | `#4a2c24` → `#8a4a36` | برتقالي `#f97316` |
| أي عالم مخصص `custom` | مشتق من `skyDay` | مشتق من `ground` | مشتق من `road` | مشتق من `ground` | حسب الماء/الكثبان/الفضاء |

---

## 3) الدمج في `index.html` (3 خطوات + اختياري)

### الخطوة 1 — CSS
ألصق كتلة CSS (§4.1) في نهاية وسم `<style>` (قبل `</style>` مباشرة) أو بجانب ستايلات اللعبة بعد `#minimapWrap`.

### الخطوة 2 — HTML
1. أضف زر الخريطة داخل `.topBar` بعد زر `#btnWorlds` (السطر الذي يحوي `<button class="iconBtn" id="btnWorlds"`).
2. ألصق كتلة الخريطة (§4.2) داخل `#gameUI` بعد `<div id="minimapWrap">…</div>`.

### الخطوة 3 — JS
ألصق الوحدة (§4.3) بعد دالة `drawMinimap()` مباشرة (قبل قسم `/* ---------------- HUD ---------------- */`).
الوحدة تعمل فورًا: تسجّل مستمع `keydown` بوضع **capture**، فيصل ضغط **M** إليها قبل مستمع اللعبة، فلا يُفعَّل كتم الصوت عند فتح الخريطة، ولا يُفعَّل الإيقاف المؤقت عند إغلاقها بـ Esc.

### اختياري (للتجربة الأنيقة)
- حدّث شريط التلميحات:
  ```html
  <div class="hintBar"><b>WASD</b> حركة • <b>E</b> سيارة • <b>M</b> خريطة • <b>Shift</b> جري/نيترو • <b>Space</b> قفز • <b>C</b> كاميرا • اسحب بالفأرة للنظر</div>
  ```
- زر الصوت كان عنوانه `(M)`؛ بما أن M أصبح للخريطة، غيّر العنوان إلى `title="الصوت"` أو انقل الكتم إلى `KeyN`:
  ```js
  // داخل مستمع keydown الرئيسي
  if(e.code === 'KeyN' && !e.repeat) toggleMute();
  ```
- زر الخريطة في الشريط العلوي يعمل على اللمس أيضًا (أزرار `#gameUI` لها `pointer-events:auto`).

---

## 4) الكود الكامل

### 4.1 CSS

```css
/* ============================================================
   21-world-map: الخريطة الكبيرة
   ============================================================ */
#worldMap{
  position:fixed; inset:0; z-index:40; display:grid; place-items:center;
  padding:16px; background:rgba(3,6,14,.78); backdrop-filter:blur(10px);
  pointer-events:auto; animation:wmFade .22s ease;
}
#worldMap[hidden]{display:none!important}
@keyframes wmFade{from{opacity:0}to{opacity:1}}
.wmPanel{
  width:min(1080px,96vw); height:min(86vh,820px);
  display:flex; flex-direction:column; overflow:hidden;
  background:linear-gradient(160deg,rgba(13,21,40,.97),rgba(6,10,20,.97));
  border:1px solid var(--line); border-radius:22px;
  box-shadow:0 30px 90px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.08);
  animation:wmPop .28s cubic-bezier(.2,1,.3,1);
}
@keyframes wmPop{from{transform:scale(.94) translateY(12px);opacity:0}to{transform:none;opacity:1}}
.wmHead{
  display:flex; align-items:center; gap:12px; padding:12px 16px;
  border-bottom:1px solid var(--line); background:rgba(255,255,255,.03);
}
.wmTitle{min-width:0}
.wmTitle b{display:block; font-size:1.05rem; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.wmTitle span{display:block; font-size:.72rem; color:var(--muted); font-weight:800}
.wmTools{margin-inline-start:auto; display:flex; align-items:center; gap:7px}
.wmZoomLbl{
  font-size:.72rem; font-weight:900; color:var(--cyan);
  background:rgba(34,211,238,.1); border:1px solid rgba(34,211,238,.3);
  padding:5px 9px; border-radius:999px; font-variant-numeric:tabular-nums;
}
.wmBtn{
  width:38px; height:38px; border-radius:11px; border:1px solid var(--line);
  background:rgba(255,255,255,.06); color:#fff; font-weight:900; font-size:1.05rem;
  display:grid; place-items:center; transition:.18s; font-family:inherit; cursor:pointer;
}
.wmBtn:hover{background:rgba(255,255,255,.16); transform:translateY(-1px)}
.wmBtn:active{transform:scale(.94)}
.wmBtn.wmClose{background:rgba(244,63,94,.16); border-color:rgba(244,63,94,.42); color:#fda4af}
.wmStage{
  position:relative; flex:1; min-height:0; overflow:hidden;
  background:#060a14; touch-action:none; cursor:grab;
}
.wmStage.dragging{cursor:grabbing}
#wmCanvas{position:absolute; inset:0; width:100%; height:100%; display:block}
.wmHint{
  position:absolute; bottom:10px; left:50%; transform:translateX(-50%);
  font-size:.7rem; font-weight:800; color:rgba(255,255,255,.62);
  background:rgba(4,8,16,.6); border:1px solid rgba(255,255,255,.08);
  padding:5px 12px; border-radius:999px; white-space:nowrap;
  pointer-events:none; backdrop-filter:blur(6px);
}
.wmScale{
  position:absolute; bottom:12px; inset-inline-start:12px;
  display:flex; align-items:center; gap:7px;
  font-size:.7rem; font-weight:900; color:#dbe7ff;
  pointer-events:none; text-shadow:0 1px 4px #000;
}
.wmScale i{
  display:block; height:5px; border:1px solid #fff; border-top:0;
  background:linear-gradient(90deg,var(--cyan),var(--gold)); min-width:18px;
}
.wmNorth{
  position:absolute; top:12px; inset-inline-end:14px;
  display:flex; flex-direction:column; align-items:center;
  color:#fff; font-weight:900; font-size:.8rem;
  pointer-events:none; text-shadow:0 2px 8px #000;
}
.wmNorth i{
  width:0; height:0; margin-top:2px;
  border-left:6px solid transparent; border-right:6px solid transparent;
  border-bottom:16px solid var(--cyan);
}
.wmTip{
  position:absolute; pointer-events:none; z-index:2;
  background:rgba(8,13,25,.94); border:1px solid rgba(245,185,66,.5);
  color:#fff; font-weight:900; font-size:.74rem; padding:5px 10px;
  border-radius:8px; transform:translate(-50%,-140%); white-space:nowrap;
  box-shadow:0 8px 24px rgba(0,0,0,.5);
}
.wmFoot{
  display:flex; align-items:center; gap:10px; flex-wrap:wrap;
  padding:9px 14px; border-top:1px solid var(--line); background:rgba(255,255,255,.03);
}
.wmLegend{display:flex; gap:10px; flex-wrap:wrap; font-size:.68rem; font-weight:800; color:var(--muted)}
.wmLegend span{display:inline-flex; align-items:center; gap:5px}
.wmLegend i{width:9px; height:9px; border-radius:50%; display:inline-block}
.wmCoords{
  margin-inline-start:auto; font-size:.7rem; font-weight:800; color:var(--cyan);
  font-variant-numeric:tabular-nums;
}
@media(max-width:640px){
  #worldMap{padding:0}
  .wmPanel{width:100vw; height:100svh; border-radius:0; border:0}
  .wmHint{display:none}
  .wmBtn{width:42px; height:42px}
  .wmZoomLbl{display:none}
}
```

### 4.2 HTML

**أ) زر الخريطة — ألصقه داخل `.topBar` بعد زر `#btnWorlds`:**

```html
<button class="iconBtn" id="btnMap" title="الخريطة الكبيرة (M)" aria-label="فتح الخريطة">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 4 3.5 6.5v13L9 17l6 2.5 5.5-2.5v-13L15 6.5 9 4Z"/><path d="M9 4v13M15 6.5v13"/>
  </svg>
</button>
```

**ب) نافذة الخريطة — ألصقها داخل `#gameUI` بعد `#minimapWrap`:**

```html
<!-- ====== الخريطة الكبيرة (21-world-map) ====== -->
<div id="worldMap" hidden role="dialog" aria-modal="true" aria-label="خريطة العالم">
  <div class="wmPanel">
    <header class="wmHead">
      <div class="wmTitle">
        <b id="wmName">مدينة الشمس</b>
        <span id="wmSub">خريطة العالم</span>
      </div>
      <div class="wmTools">
        <span class="wmZoomLbl" id="wmZoomLbl">100%</span>
        <button class="wmBtn" id="wmZoomOut" title="تصغير (−)">−</button>
        <button class="wmBtn" id="wmZoomIn" title="تكبير (+)">+</button>
        <button class="wmBtn" id="wmRecenter" title="العودة للاعب (R)">⌖</button>
        <button class="wmBtn wmClose" id="wmClose" title="إغلاق (M / Esc)">✕</button>
      </div>
    </header>

    <div class="wmStage" id="wmStage">
      <canvas id="wmCanvas" aria-label="مخطط العالم"></canvas>
      <div class="wmScale" id="wmScale"><i></i><span>100 م</span></div>
      <div class="wmNorth" aria-hidden="true"><b>N</b><i></i></div>
      <div class="wmTip" id="wmTip" hidden></div>
      <div class="wmHint">عجلة الفأرة / +− للتكبير • اسحب للتنقل • R للعودة للاعب</div>
    </div>

    <footer class="wmFoot">
      <div class="wmLegend" id="wmLegend"></div>
      <div class="wmCoords" id="wmCoords" dir="ltr">X: 0 · Z: 0</div>
    </footer>
  </div>
</div>
```

### 4.3 JavaScript

> ألصقه بعد `drawMinimap()` مباشرة. لا يعتمد على أي دالة معرفة لاحقًا وقت التشغيل إلا `showToast()` (غير مستخدمة هنا) و`AudioSys` (معرفة قبلها).

```js
/* ============================================================
   21-world-map — الخريطة الكبيرة لكل عالم
   • تُفتح بمفتاح M أو زر #btnMap، وتُغلق بـ M / Esc / ✕
   • ترسم: الطرق، المباني، الجواهر، البوابات، السيارات، اللاعب، دبابيس المعالم
   • ألوان مستوحاة من ثيم العالم (THEMES) مع لوحة مخصصة لكل عالم
   • أداء: طبقة ثابتة مخبأة + طبقة ديناميكية كل 200ms فقط أثناء الفتح
   ============================================================ */
const WorldMap = (() => {
  'use strict';

  /* ==========================================================
     1) الألوان: لوحة لكل عالم + اشتقاق تلقائي للعوالم المخصصة
  ========================================================== */
  const PALETTES = {
    city:        { bg:'#0b1310', bg2:'#152016', ground:'#2f4a2d', road:'#d8c9a0', roadEdge:'#7c6f4e', building:'#77835f', buildingHi:'#b4bf94', accent:'#f5b942', water:'#0e7d94', gem:'#ffd166', portal:'#22d3ee', player:'#22d3ee', traffic:'#ffe9b0', parked:'#f472b6', text:'#eef4e2' },
    night:       { bg:'#04060f', bg2:'#0a1024', ground:'#101728', road:'#3d4a72', roadEdge:'#1a2338', building:'#2b3560', buildingHi:'#6474b8', accent:'#22d3ee', water:'#0a2a3a', gem:'#fbbf24', portal:'#a78bfa', player:'#22d3ee', traffic:'#f472b6', parked:'#f5b942', text:'#dbe7ff' },
    island:      { bg:'#05262e', bg2:'#083a44', ground:'#d8c084', road:'#b3a280', roadEdge:'#7d6f52', building:'#c98d63', buildingHi:'#f0bd93', accent:'#22d3ee', water:'#0b6e84', gem:'#ffd166', portal:'#22d3ee', player:'#f472b6', traffic:'#fff3c4', parked:'#f97316', text:'#fdf6e3' },
    desert:      { bg:'#1c1008', bg2:'#2e1c0d', ground:'#7a5330', road:'#e2bd85', roadEdge:'#a37c48', building:'#a8784e', buildingHi:'#d8ab74', accent:'#f59e0b', water:'#0e7d94', gem:'#ffe08a', portal:'#22d3ee', player:'#ffdf8a', traffic:'#ffedd5', parked:'#ef4444', text:'#fff3dc' },
    snow:        { bg:'#07131d', bg2:'#0f2433', ground:'#b9d3e6', road:'#4d5f73', roadEdge:'#2c3a48', building:'#7f9ab0', buildingHi:'#d7e9f7', accent:'#7dd3fc', water:'#0b4a60', gem:'#fbbf24', portal:'#7dd3fc', player:'#38bdf8', traffic:'#e0f2fe', parked:'#f472b6', text:'#eaf6ff' },
    jungle:      { bg:'#04120a', bg2:'#0a2011', ground:'#234a29', road:'#8a7355', roadEdge:'#4e3d28', building:'#6b5338', buildingHi:'#a88a5e', accent:'#84cc16', water:'#0b5a4a', gem:'#facc15', portal:'#34d399', player:'#22d3ee', traffic:'#d9f99d', parked:'#f97316', text:'#e8f6e3' },
    galaxy:      { bg:'#03020a', bg2:'#0b0620', ground:'#12162a', road:'#3f4270', roadEdge:'#1c1f38', building:'#272a52', buildingHi:'#6b4fa0', accent:'#a78bfa', water:'#0b2a4a', gem:'#fbbf24', portal:'#22d3ee', player:'#22d3ee', traffic:'#f472b6', parked:'#a78bfa', text:'#efeaff' },
    planet:      { bg:'#120a11', bg2:'#22121f', ground:'#4f3330', road:'#5a4a62', roadEdge:'#2e2436', building:'#6e4652', buildingHi:'#a8687a', accent:'#f472b6', water:'#0e5a74', gem:'#fbbf24', portal:'#22d3ee', player:'#22d3ee', traffic:'#fda4af', parked:'#fbbf24', text:'#f9e8f2' },
    planet_ice:  { bg:'#061420', bg2:'#0c2233', ground:'#6f9ab8', road:'#51647a', roadEdge:'#31404f', building:'#7fa2ba', buildingHi:'#cfe6f5', accent:'#7dd3fc', water:'#0b4a60', gem:'#ffe08a', portal:'#22d3ee', player:'#38bdf8', traffic:'#e0f2fe', parked:'#a78bfa', text:'#eaf6ff' },
    planet_lava: { bg:'#120503', bg2:'#250a05', ground:'#33201c', road:'#5a3a32', roadEdge:'#2a1814', building:'#4a2c24', buildingHi:'#8a4a36', accent:'#f97316', water:'#5a1a08', gem:'#fbbf24', portal:'#f97316', player:'#facc15', traffic:'#fb923c', parked:'#ef4444', text:'#ffe8dc' },
  };

  /* ---------- أدوات ألوان صغيرة (بدون اعتماد على THREE) ---------- */
  function hexNum(n){ return '#' + (n >>> 0).toString(16).padStart(6, '0'); }
  function parseHex(c){
    if(typeof c === 'number') return [c >> 16 & 255, c >> 8 & 255, c & 255];
    let s = String(c).replace('#', '').trim();
    if(s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16) || 0;
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function mix(a, b, t){
    const A = parseHex(a), B = parseHex(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function alpha(c, a){
    const p = parseHex(c);
    return `rgba(${p[0]},${p[1]},${p[2]},${a})`;
  }

  /* اشتقاق لوحة لأي عالم غير مسجّل (عوالم مخصصة عبر makeTheme) */
  function derivePalette(th){
    const ground = typeof th.ground === 'number' ? hexNum(th.ground) : '#6da85b';
    const road = typeof th.road === 'number' ? hexNum(th.road) : '#33383f';
    const sky = th.skyDay && th.skyDay.getHexString ? '#' + th.skyDay.getHexString() : '#74bdf0';
    const accent = th.water ? '#22d3ee' : th.dunes ? '#f59e0b' : th.space ? '#a78bfa' : '#f5b942';
    return {
      bg: mix(sky, '#04060d', 0.8),
      bg2: mix(sky, '#04060d', 0.62),
      ground: mix(ground, '#04060d', 0.42),
      road: mix(road, '#ffffff', 0.45),
      roadEdge: mix(road, '#000000', 0.4),
      building: mix(ground, '#0b1020', 0.3),
      buildingHi: mix(ground, '#ffffff', 0.25),
      accent, water: '#0e7d94', gem: '#fbbf24', portal: '#22d3ee',
      player: '#22d3ee', traffic: '#ffdf8a', parked: '#f472b6', text: '#eef4ff',
    };
  }
  function paletteFor(key){
    return PALETTES[key] || derivePalette(THEMES[key] || THEMES.city);
  }

  /* ==========================================================
     2) حالة الوحدة (كل شيء داخل نطاق مغلق لتفادي التصادم)
  ========================================================== */
  const view = { x:0, z:0, scale:1, fit:1, min:0.5, max:8 };
  const cacheView = { x:0, z:0, scale:1 };
  const cacheCanvas = document.createElement('canvas');
  const cacheCtx = cacheCanvas.getContext('2d');

  let el = null;                 // عناصر DOM (تُجلب مرة واحدة)
  let ctx = null, stage = null, canvas = null;
  let W = 0, H = 0, dpr = 1, stageRect = null;
  let isOpen = false;
  let cacheValid = false, staticDirty = true, preview = false;
  let rafId = 0, timerId = 0, zoomTimer = 0;
  let hoverPin = -1, drag = null, pinch = null;
  const pointers = new Map();
  let coordRaf = 0, coordAt = null;

  const world = {
    key:'', pal:PALETTES.city, theme:THEMES.city, circle:false,
    half:182, roadLen:348, roadW:13, buildings:[], pins:[], stars:[],
  };

  const clampN = (v, a, b) => v < a ? a : v > b ? b : v;
  const off = (x, y, m) => x < -m || y < -m || x > W + m || y > H + m;

  /* مولد أرقام شبه عشوائي ثابت (نفس البذرة = نفس النجوم) */
  function seeded(seedStr){
    let h = 2166136261 >>> 0;
    const s = String(seedStr);
    for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function(){
      h |= 0; h = h + 0x6D2B79F5 | 0;
      let t = Math.imul(h ^ h >>> 15, 1 | h);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ==========================================================
     3) عناصر DOM والتهيئة
  ========================================================== */
  function refs(){
    if(el) return el;
    el = {
      overlay: document.getElementById('worldMap'),
      stage: document.getElementById('wmStage'),
      canvas: document.getElementById('wmCanvas'),
      name: document.getElementById('wmName'),
      sub: document.getElementById('wmSub'),
      tip: document.getElementById('wmTip'),
      coords: document.getElementById('wmCoords'),
      legend: document.getElementById('wmLegend'),
      scaleI: document.querySelector('#wmScale i'),
      scaleT: document.querySelector('#wmScale span'),
      zoomLbl: document.getElementById('wmZoomLbl'),
      btnMap: document.getElementById('btnMap'),
      btnZoomIn: document.getElementById('wmZoomIn'),
      btnZoomOut: document.getElementById('wmZoomOut'),
      btnRecenter: document.getElementById('wmRecenter'),
      btnClose: document.getElementById('wmClose'),
    };
    el.ctx = el.canvas ? el.canvas.getContext('2d') : null;
    return el;
  }

  /* ==========================================================
     4) مزامنة بيانات العالم الحالي
  ========================================================== */
  function syncWorld(){
    const th = THEMES[state.themeKey] || THEMES.city;
    const pal = paletteFor(state.themeKey);
    const circle = th.boundMode === 'circle';

    world.key = state.themeKey + '|' + (state.worldSeed || '') + '|' + state.colliders.length + '|' + state.gems.length + '|' + (state.portals ? state.portals.length : 0);
    world.theme = th;
    world.pal = pal;
    world.circle = circle;
    world.half = (th.bound || 168) + (circle ? 10 : 14);
    world.roadLen = th.dunes ? 252 : th.water ? 292 : 348;
    world.roadW = th.buildingMode === 'island' ? 10 : 13;

    /* لون ثابت لكل مبنى (حسب موقعه) حتى لا ترتجف الألوان عند كل رسم */
    world.buildings = state.colliders.map(b => {
      const h = (((b.minX * 73 + b.minZ * 151) | 0) >>> 0);
      return {
        minX:b.minX, maxX:b.maxX, minZ:b.minZ, maxZ:b.maxZ,
        fill: mix(pal.building, pal.buildingHi, 0.15 + (h % 100) / 100 * 0.55),
      };
    });

    world.pins = collectPins(th, pal);

    /* نجوم الخلفية للعوالم الفضائية/الليلية */
    world.stars = [];
    const rng = seeded(state.worldSeed || state.themeKey);
    for(let i = 0; i < 120; i++){
      world.stars.push({
        x:(rng() * 2 - 1) * world.half * 1.35,
        z:(rng() * 2 - 1) * world.half * 1.35,
        r:0.5 + rng() * 1.5,
        a:0.18 + rng() * 0.5,
      });
    }

    cacheValid = false;
    staticDirty = true;
  }

  /* دبابيس الأماكن المميزة: تُبنى من بيانات العالم الحقيقية */
  function collectPins(th, pal){
    const pins = [];
    const add = (x, z, kind, label, color) => {
      if(!isFinite(x) || !isFinite(z)) return;
      const near = pins.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 7 * 7);
      if(near) return;
      pins.push({ x, z, kind, label, color });
    };

    add(th.spawn[0], th.spawn[1], 'start', 'نقطة الانطلاق', pal.accent);
    add(0, 0, 'plaza', 'قلب العالم', pal.player);

    if(state.portals){
      for(const pt of state.portals) add(pt.x, pt.z, 'portal', 'بوابة ' + pt.name, pal.portal);
    }

    /* أكبر مبنى: المساحة تقريب للارتفاع لأن المصادمات لا تحفظه */
    let biggest = null, bestArea = 0;
    for(const b of state.colliders){
      const area = (b.maxX - b.minX) * (b.maxZ - b.minZ);
      if(area > bestArea){ bestArea = area; biggest = b; }
    }
    if(biggest){
      add((biggest.minX + biggest.maxX) / 2, (biggest.minZ + biggest.maxZ) / 2, 'tower', 'أكبر مبنى', pal.buildingHi);
    }

    if(th.water) add(0, Math.min(th.bound - 4, 142), 'beach', 'الشاطئ', pal.water);
    if(th.dunes) add(0, 118, 'dunes', 'بداية الكثبان', pal.accent);

    /* أغنى عنقود جواهر غير مجمّعة */
    const cell = 48;
    const buckets = new Map();
    for(const g of state.gems){
      if(g.collected) continue;
      const k = Math.floor(g.x / cell) + ',' + Math.floor(g.z / cell);
      const c = buckets.get(k) || { x:0, z:0, n:0 };
      c.x += g.x; c.z += g.z; c.n++;
      buckets.set(k, c);
    }
    let rich = null;
    for(const c of buckets.values()) if(!rich || c.n > rich.n) rich = c;
    if(rich && rich.n >= 3) add(rich.x / rich.n, rich.z / rich.n, 'gems', 'واحة الجواهر (' + rich.n + ')', pal.gem);

    return pins;
  }

  /* ==========================================================
     5) العرض: إحداثيات، حدود، تكبير وتنقل
  ========================================================== */
  const SX = x => W / 2 + (x - view.x) * view.scale;
  const SZ = z => H / 2 + (z - view.z) * view.scale;
  function toWorld(px, py){ return { x: view.x + (px - W / 2) / view.scale, z: view.z + (py - H / 2) / view.scale }; }

  function clampView(){
    view.x = clampN(view.x, -world.half, world.half);
    view.z = clampN(view.z, -world.half, world.half);
  }
  function computeFit(){
    view.fit = Math.min(W, H) / (world.half * 2) * 0.92;
    view.min = view.fit * 0.7;
    view.max = view.fit * 8;
  }
  function fitView(){
    computeFit();
    view.scale = view.fit;
    view.x = 0; view.z = 0;
  }

  function resize(){
    if(!stage) return;
    const r = stage.getBoundingClientRect();
    if(!r.width || !r.height) return;
    stageRect = r;
    const ratio = view.fit ? view.scale / view.fit : 1;
    W = Math.round(r.width);
    H = Math.round(r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if(canvas.width !== cw || canvas.height !== ch){ canvas.width = cw; canvas.height = ch; }
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    computeFit();
    if(isOpen){
      view.scale = clampN(view.fit * ratio, view.min, view.max);
      clampView();
      staticDirty = true;
      requestDraw();
    }
  }

  function requestDraw(){
    if(!isOpen || rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; draw(); });
  }
  function markPreview(){
    preview = true;
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(() => { preview = false; staticDirty = true; requestDraw(); }, 120);
    requestDraw();
  }
  function zoomAt(px, py, factor, asPreview){
    if(!isOpen || !W || !H) return;
    const wx = view.x + (px - W / 2) / view.scale;
    const wz = view.z + (py - H / 2) / view.scale;
    view.scale = clampN(view.scale * factor, view.min, view.max);
    view.x = wx - (px - W / 2) / view.scale;
    view.z = wz - (py - H / 2) / view.scale;
    clampView();
    updateZoomLabel();
    if(asPreview) markPreview();
    else { preview = false; staticDirty = true; requestDraw(); }
  }
  function centerOnPlayer(){
    const fp = focusPos();
    view.x = fp.x; view.z = fp.z;
    if(view.scale < view.fit * 1.8) view.scale = view.fit * 2.2;
    clampView();
    updateZoomLabel();
    preview = false;
    staticDirty = true;
    requestDraw();
  }
  function updateZoomLabel(){
    const r = refs();
    if(r.zoomLbl) r.zoomLbl.textContent = Math.round(view.scale / view.fit * 100) + '%';
  }

  /* ==========================================================
     6) الرسم
  ========================================================== */
  function draw(){
    if(!isOpen || !ctx) return;
    if(!cacheValid || (!preview && staticDirty)) renderStatic();

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = world.pal.bg;
    ctx.fillRect(0, 0, W, H);

    if(cacheValid){
      if(preview){
        /* أثناء السحب/التكبير: نعرض اللقطة المخبأة مكبّرة/مزاحة (سريع جدًا) */
        const k = view.scale / cacheView.scale;
        const tx = W / 2 * (1 - k) + view.scale * (cacheView.x - view.x);
        const ty = H / 2 * (1 - k) + view.scale * (cacheView.z - view.z);
        ctx.drawImage(cacheCanvas, 0, 0, cacheCanvas.width, cacheCanvas.height, tx, ty, W * k, H * k);
      }else{
        ctx.drawImage(cacheCanvas, 0, 0, cacheCanvas.width, cacheCanvas.height, 0, 0, W, H);
      }
    }

    drawDynamic(ctx);
    updateScaleBar();
  }

  function renderStatic(){
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if(cacheCanvas.width !== cw || cacheCanvas.height !== ch){ cacheCanvas.width = cw; cacheCanvas.height = ch; }
    cacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cacheCtx.clearRect(0, 0, W, H);
    drawStatic(cacheCtx);
    cacheView.x = view.x; cacheView.z = view.z; cacheView.scale = view.scale;
    cacheValid = true;
    staticDirty = false;
  }

  function boundaryPath(g, inset = 0, radius = null){
    const cx = SX(0), cy = SZ(0);
    /* radius يُمرَّر للشاطئ (145) بينما حدود اللعب قد تكون أوسع (154) */
    const base = radius != null ? radius : (world.theme.bound || 168);
    const r = Math.max(2, base * view.scale - inset);
    g.beginPath();
    if(world.circle) g.arc(cx, cy, r, 0, Math.PI * 2);
    else roundRect(g, cx - r, cy - r, r * 2, r * 2, Math.min(30, r * 0.25));
  }

  function roadPath(g){
    const halfRoad = world.roadLen / 2;
    g.beginPath();
    for(const gr of GRID){
      const x = SX(gr), y1 = SZ(-halfRoad), y2 = SZ(halfRoad);
      g.moveTo(x, y1); g.lineTo(x, y2);
      const y = SZ(gr), x1 = SX(-halfRoad), x2 = SX(halfRoad);
      g.moveTo(x1, y); g.lineTo(x2, y);
    }
  }

  function drawStatic(g){
    const pal = world.pal, th = world.theme;

    /* خلفية متدرجة */
    const bg = g.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.5, Math.max(W, H) * 0.8);
    bg.addColorStop(0, pal.bg2);
    bg.addColorStop(1, pal.bg);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    /* نجوم للعوالم الفضائية والليلية */
    if(th.space || th.buildingMode === 'night' || state.themeKey === 'night'){
      for(const st of world.stars){
        const x = SX(st.x), y = SZ(st.z);
        if(x < 0 || y < 0 || x > W || y > H) continue;
        g.fillStyle = alpha('#ffffff', st.a);
        g.fillRect(x, y, st.r, st.r);
      }
    }

    const cx = SX(0), cy = SZ(0), R = (th.bound || 168) * view.scale;

    /* ماء خارج الجزيرة */
    if(th.water){
      const wg = g.createRadialGradient(cx, cy, Math.max(1, R * 0.3), cx, cy, Math.max(R * 1.6, Math.hypot(W, H) * 0.7));
      wg.addColorStop(0, pal.water);
      wg.addColorStop(1, mix(pal.water, '#000000', 0.6));
      g.fillStyle = wg;
      g.fillRect(0, 0, W, H);
    }

    g.save();
    /* الجزيرة: اليابسة داخل الشاطئ 145 فقط، وما بعدها ماء */
    boundaryPath(g, 0, th.water ? 145 : null);
    g.clip();

    /* أرض العالم */
    const gg = g.createRadialGradient(cx, cy, Math.max(1, R * 0.1), cx, cy, Math.max(2, R * 1.08));
    gg.addColorStop(0, mix(pal.ground, '#ffffff', 0.1));
    gg.addColorStop(1, pal.ground);
    g.fillStyle = gg;
    g.fillRect(0, 0, W, H);

    /* شبكة 40م خفيفة */
    g.strokeStyle = alpha('#ffffff', 0.05);
    g.lineWidth = 1;
    g.beginPath();
    for(let v = -160; v <= 160; v += 40){
      const x = SX(v), y = SZ(v);
      g.moveTo(x, 0); g.lineTo(x, H);
      g.moveTo(0, y); g.lineTo(W, y);
    }
    g.stroke();

    /* خطوط الكثبان كطبقات ارتفاع */
    if(th.dunes){
      g.strokeStyle = alpha(pal.accent, 0.16);
      g.lineWidth = 1.5;
      for(const d of [118, 140, 160]){
        const r = d * view.scale;
        roundRect(g, cx - r, cy - r, r * 2, r * 2, 18);
        g.stroke();
      }
    }

    /* الطرق: حافة ثم أسفلت */
    g.lineCap = 'round';
    g.lineJoin = 'round';
    roadPath(g);
    g.strokeStyle = alpha(pal.roadEdge, 0.9);
    g.lineWidth = world.roadW * view.scale + Math.max(2, view.scale * 1.2);
    g.stroke();
    roadPath(g);
    g.strokeStyle = alpha(pal.road, 0.95);
    g.lineWidth = world.roadW * view.scale;
    g.stroke();

    /* الخط المتقطع في منتصف الطرق عند التكبير */
    if(th.markings && view.scale > view.fit * 1.5){
      roadPath(g);
      g.strokeStyle = alpha('#fff7d6', 0.42);
      g.lineWidth = Math.max(1, view.scale * 0.18);
      g.setLineDash([view.scale * 3, view.scale * 3.4]);
      g.stroke();
      g.setLineDash([]);
    }

    /* المباني (مع قصّ ما هو خارج الشاشة) */
    for(const b of world.buildings){
      const x1 = SX(b.minX), x2 = SX(b.maxX), y1 = SZ(b.minZ), y2 = SZ(b.maxZ);
      const x = Math.min(x1, x2), y = Math.min(y1, y2);
      const w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      if(x > W || y > H || x + w < 0 || y + h < 0) continue;
      g.fillStyle = b.fill;
      g.fillRect(x, y, Math.max(1, w), Math.max(1, h));
      if(view.scale > view.fit * 1.8 && w > 7 && h > 7){
        g.strokeStyle = alpha('#000000', 0.3);
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      }
    }

    g.restore();

    /* حدود العالم */
    boundaryPath(g);
    g.strokeStyle = alpha(pal.accent, 0.55);
    g.lineWidth = 2;
    g.stroke();

    /* رغوة الشاطئ عند خط الماء الحقيقي (r=145) */
    if(th.water){
      boundaryPath(g, 4, 145);
      g.strokeStyle = alpha('#ffffff', 0.22);
      g.lineWidth = 3;
      g.stroke();
    }
  }

  /* ---------- الطبقة الديناميكية ---------- */
  function drawDynamic(g){
    const pal = world.pal, t = state.elapsed || 0;

    /* البوابات */
    if(state.portals){
      for(const pt of state.portals){
        const x = SX(pt.x), y = SZ(pt.z);
        if(off(x, y, 30)) continue;
        const r = 8 + Math.sin(t * 2.6 + pt.phase) * 1.8;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
        g.strokeStyle = alpha(pal.portal, 0.95); g.lineWidth = 2.2; g.stroke();
        g.beginPath(); g.arc(x, y, r * 0.45, 0, Math.PI * 2);
        g.fillStyle = alpha(pal.portal, 0.35); g.fill();
      }
    }

    /* الجواهر غير المجمّعة: شكلان بدون shadowBlur (أسرع بكثير) */
    g.beginPath();
    for(const gem of state.gems){
      if(gem.collected) continue;
      const x = SX(gem.x), y = SZ(gem.z);
      if(off(x, y, 14)) continue;
      diamond(g, x, y, 7.5);
    }
    g.fillStyle = alpha(pal.gem, 0.22); g.fill();

    g.beginPath();
    for(const gem of state.gems){
      if(gem.collected) continue;
      const x = SX(gem.x), y = SZ(gem.z);
      if(off(x, y, 14)) continue;
      diamond(g, x, y, 3.4);
    }
    g.fillStyle = pal.gem; g.fill();

    /* السيارات: نقاط عند التصغير، أيقونات دوارة عند التكبير */
    const showCars = view.scale > view.fit * 1.25;
    for(const car of state.cars){
      if(car === state.currentCar) continue;
      const p = car.group.position;
      const x = SX(p.x), y = SZ(p.z);
      if(off(x, y, 22)) continue;
      const col = car.isTraffic ? pal.traffic : pal.parked;
      if(!showCars){
        g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2);
        g.fillStyle = col; g.fill();
      }else{
        const L = clampN(view.scale * 3.4, 6, 26), wd = L * 0.46;
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI - car.heading);
        g.fillStyle = col;
        roundRect(g, -wd / 2, -L / 2, wd, L, L * 0.28);
        g.fill();
        g.fillStyle = alpha('#000000', 0.35);
        roundRect(g, -wd * 0.28, -L * 0.16, wd * 0.56, L * 0.42, L * 0.12);
        g.fill();
        g.restore();
      }
    }

    /* الدبابيس ثم اللاعب فوق الكل */
    drawPins(g);
    drawPlayer(g, t);
  }

  function drawPins(g){
    if(!world.pins.length) return;
    const showLabels = view.scale > view.fit * 1.25;
    for(let i = 0; i < world.pins.length; i++){
      const pin = world.pins[i];
      const x = SX(pin.x), y = SZ(pin.z);
      if(off(x, y, 60)) continue;
      const hovered = i === hoverPin;
      const by = y - 20;

      /* ساق الدبوس */
      g.strokeStyle = alpha('#000000', 0.45);
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, by + 8); g.stroke();

      /* رأس الدبوس */
      g.beginPath(); g.arc(x, by, hovered ? 12 : 10, 0, Math.PI * 2);
      g.fillStyle = pin.color; g.fill();
      g.lineWidth = 2; g.strokeStyle = alpha('#ffffff', 0.92); g.stroke();

      pinIcon(g, pin.kind, x, by);

      /* اسم المكان عند التكبير أو التحويم */
      if(showLabels || hovered){
        g.font = '800 11px Cairo, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'top';
        const tw = g.measureText(pin.label).width;
        const lx = clampN(x, tw / 2 + 8, Math.max(tw / 2 + 8, W - tw / 2 - 8));
        g.fillStyle = alpha('#05080f', 0.8);
        roundRect(g, lx - tw / 2 - 6, by + 14, tw + 12, 18, 9);
        g.fill();
        g.fillStyle = world.pal.text;
        g.fillText(pin.label, lx, by + 18);
      }
    }
  }

  function drawPlayer(g, t){
    const pal = world.pal;
    const fp = focusPos();
    const x = SX(fp.x), y = SZ(fp.z);
    if(off(x, y, 40)) return;
    const heading = state.currentCar ? state.currentCar.heading : (state.player ? state.player.yaw : 0);

    /* نبضة حول اللاعب */
    const pulse = 11 + Math.sin(t * 3) * 3;
    g.beginPath(); g.arc(x, y, pulse, 0, Math.PI * 2);
    g.strokeStyle = alpha(pal.player, 0.35); g.lineWidth = 2; g.stroke();
    g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2);
    g.fillStyle = alpha(pal.player, 0.28); g.fill();

    /* سهم الاتجاه (نفس منطق الـ minimap لكن بشكل واضح) */
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - heading);
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(7, 8);
    g.lineTo(0, 4);
    g.lineTo(-7, 8);
    g.closePath();
    g.fillStyle = pal.player; g.fill();
    g.lineWidth = 1.8; g.strokeStyle = '#ffffff'; g.stroke();
    g.restore();

    if(view.scale > view.fit * 1.6){
      g.font = '900 11px Cairo, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'top';
      const tw = g.measureText('أنت هنا').width;
      g.fillStyle = alpha('#05080f', 0.8);
      roundRect(g, x - tw / 2 - 6, y + 14, tw + 12, 18, 9);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillText('أنت هنا', x, y + 18);
    }
  }

  /* ==========================================================
     7) أدوات رسم صغيرة
  ========================================================== */
  function diamond(g, x, y, r){
    g.moveTo(x, y - r);
    g.lineTo(x + r * 0.72, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r * 0.72, y);
    g.closePath();
  }

  function roundRect(g, x, y, w, h, r){
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    g.beginPath();
    if(g.roundRect){ g.roundRect(x, y, w, h, r); return; }
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function starPath(g, x, y, outer, inner, points){
    g.beginPath();
    for(let i = 0; i < points * 2; i++){
      const r = i % 2 ? inner : outer;
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if(i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
  }

  function pinIcon(g, kind, x, y){
    g.save();
    g.translate(x, y);
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    switch(kind){
      case 'start': /* علم */
        g.beginPath(); g.moveTo(-2, -5.5); g.lineTo(-2, 5.5); g.stroke();
        g.beginPath(); g.moveTo(-1.2, -5); g.lineTo(5, -2.5); g.lineTo(-1.2, 0); g.closePath(); g.fill();
        break;
      case 'portal': /* بوابة حلقة */
        g.beginPath(); g.arc(0, 0, 4.6, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(0, 0, 1.9, 0, Math.PI * 2); g.fill();
        break;
      case 'plaza': /* نجمة */
        starPath(g, 0, 0, 5.4, 2.4, 5); g.fill();
        break;
      case 'tower': /* برج */
        g.fillRect(-4, -1, 8, 6);
        g.beginPath(); g.moveTo(0, -4.5); g.lineTo(0, -1); g.stroke();
        break;
      case 'gems': /* جوهرة */
        g.beginPath(); g.moveTo(0, -5); g.lineTo(4, 0); g.lineTo(0, 5); g.lineTo(-4, 0); g.closePath(); g.fill();
        break;
      case 'beach': /* موجات */
        for(let i = -1; i <= 1; i++){
          g.beginPath();
          g.moveTo(-5, i * 3);
          g.quadraticCurveTo(-2.5, i * 3 - 2, 0, i * 3);
          g.quadraticCurveTo(2.5, i * 3 + 2, 5, i * 3);
          g.stroke();
        }
        break;
      case 'dunes': /* كثبان */
        g.beginPath(); g.moveTo(-5.5, 4); g.quadraticCurveTo(-1, -4.5, 5.5, 4); g.closePath(); g.fill();
        break;
      default:
        g.beginPath(); g.arc(0, 0, 3, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  /* ==========================================================
     8) مقياس الخريطة والوسيلة الإيضاحية
  ========================================================== */
  function updateScaleBar(){
    const r = refs();
    if(!r.scaleI) return;
    const nice = [5, 10, 20, 25, 50, 100, 200, 400];
    let best = nice[0];
    for(const n of nice){ if(n * view.scale <= 120) best = n; }
    r.scaleI.style.width = Math.max(18, best * view.scale) + 'px';
    r.scaleT.textContent = best + ' م';
  }

  function buildLegend(){
    const pal = world.pal;
    const items = [
      ['الطرق', pal.road],
      ['المباني', pal.buildingHi],
      ['الجواهر', pal.gem],
      ['السيارات', pal.traffic],
      ['اللاعب', pal.player],
    ];
    if(state.portals && state.portals.length) items.push(['البوابات', pal.portal]);

    const frag = document.createDocumentFragment();
    for(const [name, color] of items){
      const s = document.createElement('span');
      const i = document.createElement('i');
      i.style.background = color;
      s.append(i, document.createTextNode(name));
      frag.appendChild(s);
    }
    refs().legend.replaceChildren(frag);
  }

  function worldTag(){
    const w = typeof WORLD_LIST !== 'undefined' ? WORLD_LIST.find(x => x.key === state.themeKey) : null;
    if(w) return w.tag;
    const th = THEMES[state.themeKey];
    if(!th) return 'عالم مفتوح';
    return th.space ? 'فضاء' : th.water ? 'جزيرة' : th.dunes ? 'صحراء' : 'عالم مفتوح';
  }

  /* ==========================================================
     9) التفاعل: سحب، عجلة، pinch، تحويم، لوحة مفاتيح
  ========================================================== */
  function local(e){
    const r = stageRect || stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e){
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(pointers.size === 1){
      drag = { sx: e.clientX, sy: e.clientY, vx: view.x, vz: view.z };
      stage.classList.add('dragging');
      preview = true;
    }else if(pointers.size === 2){
      drag = null;
      const [a, b] = [...pointers.values()];
      const p = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      pinch = {
        d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        scale: view.scale,
        wx: view.x + (p.x - W / 2) / view.scale,
        wz: view.z + (p.y - H / 2) / view.scale,
      };
    }
  }

  function onMove(e){
    const p = local(e);
    queueCoords(p.x, p.y);

    if(!pointers.has(e.pointerId)){ updateHover(p.x, p.y); return; }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if(pinch && pointers.size >= 2){
      const [a, b] = [...pointers.values()];
      const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const mid = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      view.scale = clampN(pinch.scale * (d / pinch.d), view.min, view.max);
      view.x = pinch.wx - (mid.x - W / 2) / view.scale;
      view.z = pinch.wz - (mid.y - H / 2) / view.scale;
      clampView();
      updateZoomLabel();
      markPreview();
    }else if(drag){
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      view.x = drag.vx - dx / view.scale;
      view.z = drag.vz - dy / view.scale;
      clampView();
      requestDraw();
    }
  }

  function onUp(e){
    if(!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if(pointers.size < 2) pinch = null;
    if(pointers.size === 0){
      drag = null;
      stage.classList.remove('dragging');
      preview = false;
      staticDirty = true;
      clearTimeout(zoomTimer);
      requestDraw();
    }else if(pointers.size === 1){
      const [a] = [...pointers.values()];
      drag = { sx: a.x, sy: a.y, vx: view.x, vz: view.z };
    }
  }

  function onWheel(e){
    e.preventDefault();
    const p = local(e);
    zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015), true);
  }

  function updateHover(px, py){
    let found = -1;
    for(let i = 0; i < world.pins.length; i++){
      const x = SX(world.pins[i].x), y = SZ(world.pins[i].z) - 20;
      if((px - x) ** 2 + (py - y) ** 2 < 17 * 17){ found = i; break; }
    }
    if(found !== hoverPin){ hoverPin = found; requestDraw(); }
    const tip = refs().tip;
    if(!tip) return;
    if(found >= 0){
      const x = SX(world.pins[found].x), y = SZ(world.pins[found].z);
      tip.hidden = false;
      tip.textContent = world.pins[found].label;
      tip.style.left = clampN(x, 70, Math.max(70, W - 70)) + 'px';
      tip.style.top = Math.max(34, y - 30) + 'px';
    }else{
      tip.hidden = true;
    }
  }

  function queueCoords(px, py){
    coordAt = { x: px, y: py };
    if(coordRaf) return;
    coordRaf = requestAnimationFrame(() => {
      coordRaf = 0;
      const r = refs();
      if(!r.coords) return;
      const w = toWorld(coordAt.x, coordAt.y);
      r.coords.textContent = `X: ${Math.round(w.x)} · Z: ${Math.round(w.z)}`;
    });
  }

  /* ==========================================================
     10) الفتح والإغلاق
  ========================================================== */
  function open(){
    if(isOpen || !state.built || state.mode !== 'game') return;
    syncWorld();
    isOpen = true;
    state.mapOpen = true;
    state.modeBeforeMap = state.mode;
    state.mode = 'map';
    state.keys = {};
    try{ AudioSys.ensure(); AudioSys.setEngine(0, 0, false); }catch(err){}

    const r = refs();
    r.overlay.hidden = false;
    r.name.textContent = (world.theme && world.theme.name) || 'عالم مفتوح';
    r.sub.textContent = 'خريطة العالم • ' + worldTag();
    r.tip.hidden = true;
    hoverPin = -1;
    buildLegend();

    requestAnimationFrame(() => {
      if(!isOpen) return;
      resize();
      fitView();
      updateZoomLabel();
      staticDirty = true;
      requestDraw();
      if(r.btnClose) r.btnClose.focus({ preventScroll:true });
    });

    startTimer();
    try{ AudioSys.click(); }catch(err){}
  }

  function close(){
    if(!isOpen) return;
    isOpen = false;
    state.mapOpen = false;
    refs().overlay.hidden = true;
    refs().tip.hidden = true;
    stopTimer();
    if(rafId){ cancelAnimationFrame(rafId); rafId = 0; }
    if(coordRaf){ cancelAnimationFrame(coordRaf); coordRaf = 0; }
    clearTimeout(zoomTimer);
    preview = false;
    pointers.clear();
    drag = null;
    pinch = null;
    if(stage) stage.classList.remove('dragging');
    state.mode = 'game';
    try{ AudioSys.click(); }catch(err){}
  }

  function toggle(){ isOpen ? close() : open(); }

  function startTimer(){
    stopTimer();
    timerId = setInterval(() => { if(isOpen) requestDraw(); }, 200);
  }
  function stopTimer(){
    if(timerId){ clearInterval(timerId); timerId = 0; }
  }

  /* ==========================================================
     11) ربط الأحداث (مرة واحدة)
  ========================================================== */
  let bound = false;
  function bind(){
    if(bound) return;
    const r = refs();
    if(!r.overlay || !r.stage || !r.canvas) return;
    bound = true;
    stage = r.stage;
    canvas = r.canvas;
    ctx = r.ctx;

    if(r.btnMap) r.btnMap.addEventListener('click', toggle);
    r.btnClose.addEventListener('click', close);
    r.btnZoomIn.addEventListener('click', () => zoomAt(W / 2, H / 2, 1.3, false));
    r.btnZoomOut.addEventListener('click', () => zoomAt(W / 2, H / 2, 1 / 1.3, false));
    r.btnRecenter.addEventListener('click', centerOnPlayer);

    /* النقر على الخلفية خارج اللوحة يغلق */
    r.overlay.addEventListener('pointerdown', e => { if(e.target === r.overlay) close(); });

    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('wheel', onWheel, { passive:false });
    stage.addEventListener('contextmenu', e => e.preventDefault());
    stage.addEventListener('dblclick', e => {
      const p = local(e);
      zoomAt(p.x, p.y, 1.6, false);
    });

    addEventListener('resize', () => { if(isOpen) resize(); });
    if(window.ResizeObserver){
      new ResizeObserver(() => { if(isOpen) resize(); }).observe(stage);
    }

    /* أوقف تحديث الخريطة عندما يخفي المتصفح التبويب */
    document.addEventListener('visibilitychange', () => {
      if(document.hidden) stopTimer();
      else if(isOpen){ startTimer(); requestDraw(); }
    });

    /* مستمع بوضع capture: يسبق مستمع اللعبة حتى لا يُفسَّر M ككتم صوت */
    addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if(tag === 'input' || tag === 'select' || tag === 'textarea') return;

      if(!isOpen){
        if(e.code === 'KeyM' && !e.repeat && state.mode === 'game'){
          e.preventDefault();
          e.stopImmediatePropagation();
          open();
        }
        return;
      }

      if(e.code === 'KeyM' || e.code === 'Escape'){
        e.preventDefault();
        e.stopImmediatePropagation();
        if(!e.repeat) close();
      }else if(e.code === 'Equal' || e.code === 'NumpadAdd'){
        e.preventDefault();
        e.stopImmediatePropagation();
        zoomAt(W / 2, H / 2, 1.25, false);
      }else if(e.code === 'Minus' || e.code === 'NumpadSubtract'){
        e.preventDefault();
        e.stopImmediatePropagation();
        zoomAt(W / 2, H / 2, 0.8, false);
      }else if(e.code === 'KeyR'){
        e.preventDefault();
        e.stopImmediatePropagation();
        centerOnPlayer();
      }
    }, true);
  }

  /* تهيئة مبكرة: تسجيل زر الخريطة ومفاتيحها قبل أول فتح */
  bind();

  /* واجهة عامة (للتكامل أو الاختبار من الـ console) */
  return {
    open, close, toggle,
    redraw: requestDraw,
    centerOnPlayer,
    zoomIn: () => zoomAt(W / 2, H / 2, 1.3, false),
    zoomOut: () => zoomAt(W / 2, H / 2, 0.8, false),
    isOpen: () => isOpen,
  };
})();
window.WorldMap = WorldMap;
```

---

## 5) ملاحظات الأداء (ماذا يحدث ومتى)

| المشكلة المحتملة | الحل في هذا الكود | القيمة |
|---|---|---|
| رسم الخريطة كل إطار بينما هي مغلقة | كل الرسم داخل `requestDraw()` الذي يخرج فورًا إذا `!isOpen` | 0 تكلفة أثناء اللعب |
| إعادة رسم المباني (~16–218+) والطرق عند كل نبضة | **طبقة ثابتة مخبأة** في `cacheCanvas` تُرسم فقط عند تغيّر العرض/العالم/المقاس | رسم ثقيل واحد لكل حالة عرض |
| السحب/العجلة يغيّران العرض كل 16ms | أثناء السحب/التكبير يُعرض **المرآة المخبأة** (`drawImage` مكبّر/مزاح) ثم رسم حاد بعد 120ms | عملية bitmap واحدة لكل إطار |
| تحديث الجواهر/السيارات/اللاعب | مؤقت `setInterval(…, 200)` يُشغَّل عند الفتح ويُوقف عند الإغلاق/إخفاء التبويب | 5 تحديثات/ثانية بدل 60 |
| بكسلات Retina مضاعفة | `dpr = min(devicePixelRatio, 2)` على الـ canvas فقط | أرخص من الرسم بدقة 4x |
| عناصر خارج الشاشة | قصّ مسبق لكل مبنى/جوهرة/سيارة/دبوس عبر `off()` | يرسم المرئي فقط |
| `shadowBlur` الكثيف في Canvas | لا يُستخدم إطلاقًا: الجواهر شكلان (هالة + قلب)، والدبابيس دوائر مصمتة | تجنّب أبطأ عمليات 2D |
| تخصيص كائنات داخل حلقات الرسم | دوال `SX(x)` / `SZ(z)` عددية بدل كائنات `{x,y}` | تقليل ضغط الـ GC |
| HUD/الخريطة المصغرة تتجمد أثناء الفتح | `state.mode='map'` يوقف كتلة `state.mode==='game'` في `animate()` | لا ازدواج تحديث |
| التبويب مخفي | `visibilitychange` يوقف المؤقت | لا رسم في الخلفية |

**ملاحظة على «ارسم عند التغيير أو كل 200ms»:** الطبقة الثابتة تُرسم «عند التغيير» فقط (تكبير/تحريك/مقاس/عالم جديد)، والطبقة الديناميكية تُرسم «كل 200ms» أثناء الفتح. هذا هو التوازن المطلوب: لا شيء يعمل بينما الخريطة مغلقة، و5 إطارات/ثانية فقط بينما هي مفتوحة.

**إن أردت أقصى توفير على الأجهزة الضعيفة:**
- خفّض الحد الأقصى لـ DPR إلى `1.5` عند `isTouch`:
  ```js
  dpr = Math.min(window.devicePixelRatio || 1, document.body.classList.contains('touch') ? 1.5 : 2);
  ```
- زد فترة المؤقت إلى `300`ms.
- أخفِ أسماء الدبابيس حتى عند `view.scale < view.fit*1.5` (العتبة الحالية 1.25 — ارفعها لتقليل النص).

---

## 6) قائمة تحقق سريعة بعد الدمج

- [ ] يفتح الزر `#btnMap` الخريطة أثناء اللعب فقط، ويغلقها زر ✕/M/Esc.
- [ ] ضغط M أثناء اللعب **لا يكتم الصوت** (مستمع capture يسبق اللعبة) ولا يفتح الخريطة أثناء القائمة/الإيقاف.
- [ ] Esc والخريطة مفتوحة يغلق الخريطة فقط ولا يفتح قائمة الإيقاف.
- [ ] الحركة والعداد يتجمدان والخريطة مفتوحة، ويستأنفان عند الإغلاق.
- [ ] تبديل العالم (مدينة → ليل → جزيرة → صحراء → ثلج → مجرة) يغيّر ألوان الخريطة والوسيلة الإيضاحية.
- [ ] المباني الظاهرة على الخريطة تطابق الأماكن التي تصطدم بها فعلًا في اللعبة (نفس `state.colliders`).
- [ ] الجواهر المجمّعة تختفي من الخريطة عند إعادة فتحها.
- [ ] البوابات تظهر كدبابيس في عوالم المجرة/الكواكب فقط.
- [ ] السيارة التي تقودها لا تُرسم مرتين (سهم اللاعب يكفي).
- [ ] السحب، عجلة الفأرة، النقر المزدوج، وضغط إصبعين كلها تعمل على اللمس.
- [ ] تغيير حجم النافذة يعيد ضبط الرسم (لا تشويه).
- [ ] الخريطة تعمل على الجوال (الشريط العلوي/لمس) وبلا تسريب مؤقتات (افتحها وأغلقها 10 مرات واختبر السلاسة).

---

## 7) أفكار لاحقة (امتدادات طبيعية)

- **السفر السريع:** النقر على دبوس بوابة يستدعي `travelTo(pt.target)` بعد تأكيد صغير.
- **مبدّل عوالم فوق الخريطة:** أزرار `WORLD_LIST` في تذييل الخريطة لتجربة كل عالم فورًا.
- **ضباب الحرب:** إخفاء المناطق البعيدة حتى يزورها اللاعب (تحتاج حفظ أثر الزيارات).
- **تسميات الأحياء:** أسماء مولدة من `WORLD_NAMES` أو أسماء بوابات قريبة.
- **تصدير لقطة:** زر يحوّل الخريطة إلى PNG عبر `canvas.toBlob` (مشاركة/خلفية).
- **إبراز الجوهرة التالية:** وميض على `state.nearestGem` يطابق سهم المهمة في الـ HUD.
