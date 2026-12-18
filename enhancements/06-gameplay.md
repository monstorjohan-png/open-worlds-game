# 06 — تحسينات اللعب (Gameplay): المهمات، الكومبو، الجوسي، والقيادة

> **وكيل 6/10** — وثيقة مقترحات فقط. **لا تعدّل `index.html` من هذه الوثيقة مباشرة**؛ كل مقتطف
> مصمّم ليُدمج يدويًا بإضافات (additive) على `state` والدوال الحالية دون حذف/إعادة تسمية أي شيء.
> أرقام الأسطر أدناه كما في النسخة المقروءة (2106 سطرًا)؛ عند الدمج اعتمد **أسماء الدوال** لا الأرقام.

---

## 0) خط الأساس الحالي (مُتحقق منه من الكود)

| النظام | الوضع الحالي | المرجع |
|---|---|---|
| الجواهر | 25 جوهرة/عالم، `OctahedronGeometry(0.85)` ذهبية، تدور `2.2 rad/s` وتطفو `sin`، نصف قطر جمع `2.1` قدمًا / `3.1` سيارة (ثنائي الأبعاد `hypot(x,z)`) | `buildWorld` قسم gems، `updateGems` |
| مكافأة الجوهرة | ثابتة: `+100` نقطة، `+26` نيترو، `burst(30)`، `AudioSys.collect()`، `scorePop` ‏`+100`، توست، حفظ أفضل نتيجة | `collectGem` |
| المهمة | هدف واحد للأبد: «اجمع 25 جوهرة» + سهم `#gemArrow` نسبي لـ `camYaw` + مسافة `#gemDist` + شريط `#gemProgress` = بوكن (`collected/25`) | `.mission`، `updateMissionUI`، `updateHUD` |
| الفوز | عند `collected>=25` بعد 700ms → `showWin()` (كونفيتي + انفجارات) | `collectGem`، `showWin` |
| اللاعب قدمًا | مشي `5.2` / جري `Shift` ‏`9.6` m/s، قفز `vy=8.2` وجاذبية `24` ⇒ **أقصى ارتفاع ≈ 1.40م** وزمن تحليق ≈ 0.68s، غبار هبوط `burst` أبيض (8) | `updatePlayerFoot` |
| السيارة | `sedan/taxi 27/15`، `sports 40/23`، `pickup 25/13`، `police 34/19` (max m/s / accel). فرامل خلفية، `Space` فرامل يد، دراج `0.32`، انعكاس عودة `11-` | `makeCar` ‏`cfg`، `updateCarDrive` |
| النيترو | `Shift` + وقود أمامي: تصريف `32/s`، تجدد سلبي `3.2/s`، تسارع `×1.5`، سقف `max+11`، يبدأ `70`، الجوهرة `+26` | `updateCarDrive`، `state.nitro` |
| ارتفاع السيارة | **مقفل**: `p.y = groundY(p.x,p.z)` في 3 مواضع — لا يوجد `car.vy`/هواء إطلاقًا | `updateCarDrive`، `updateParkedCoast`، حركة المرور |
| الأرض | مسطحة `0` إلا: كثبان الصحراء بعد نصف قطر 118 (حتى ~11+3.2م)، ومياه الجزيرة تنحدر `-3` بعد 145 | `groundY` |
| الكاميرا | ‏FOV ‏74 أساس، نيترو 87، سرعة سيارة حتى +9، `lerp exp(-6dt)`؛ أوضاع مسافة قدم `[11,6.5,3.2]` / سيارة `[15,10,0=hood]` | `updateCamera`، `cycleCamera` |
| عداد السرعة | `kmh = |speed|*3.6`، شريط `kmh/1.55%` (يمتلئ كاملًا عند 155 كم/س — الرياضية+نيترو = 51×3.6 ≈ **184** فتتجاوز وتُقصّ)، `#nitroFill` | `updateHUD` |
| المؤثرات | `burst(pos,color,count,spread)`: ‏`Points` إضافية التوهج، عمر 0.75s، جاذبية 9، تُدار في `updateEffects` من `state.effects` | `burst`/`updateEffects` |
| الصوت | `AudioSys.tone(freq,dur,type,gain,delay,slideTo)` + جاهزة: `collect`(880→1318)، `bump`، `door`، `win` (أرباع)، `setEngine` (منشار+مربع) | `AudioSys` |
| النتيجة/الحفظ | `state.score` يُصفّر في `playWorld`، الأفضل `localStorage: owg_best_<theme>` عبر `getBest/saveBest` (try/catch) | `playWorld`، `saveBest` |
| الحلقة | `animate()`: ‏`updateGems/updateEffects` دائمًا (ما عدا paused)، `updateHUD+drawMinimap` كل `0.08s`، قيادة/مشي فقط في `game` | `animate` |
| اللمس | عصا + أزرار (`tJump` يربط `Space`) — **لا يوجد زر نيترو لمسي** (`Shift` غير متاح) | `#touchUI`، `bindHold` |
| الخريطة المصغرة | تُرسم كل `0.08s`: طرق/مبانٍ/جواهر صفراء/مرور/سهم لاعب | `drawMinimap` |

**الخلاصة التشخيصية:** الحلقة الحالية «اذهب للجوهرة الأقرب ← +100 متكررة» بلا توتر، بلا تدرّج،
وبلا سبب للقيادة السريعة أو القفز أو الخروج من السيارة بعد الجوهرة الخامسة والعشرين.
المكافأة ثابتة فيزيولوجيًا (لا متغير، لا سلسلة، لا مخاطرة/مكافأة). كل المقترحات أدناه
تُبقي القيم الحالية افتراضيًا (`+100` عند كومبو 0) فلا ينكسر أي حفظ أو سلوك قديم.

---

## 1) مبادئ Game Design الموجّهة (لماذا هذه التحسينات تحديدًا)

1. **حلقة 30 ثانية:** كل مهمة قصيرة تُكمل أو تفشل-أعد-المحاولة خلال 20–90 ثانية.
2. **مكافأة متغيرة ومضاعِفة:** الكومبو يجعل الجوهرة السادسة أغلى من الأولى — يخلق «واحدة أخرى فقط».
3. **مخاطرة/مكافأة بالسرعة:** الانجراف والاقتراب الخطير والهواء يدفعان للقيادة الجامحة أصلًا.
4. **فشل ناعم:** انتهاء الوقت لا عقوبة ولا إعادة عالم؛ يُعاد ضبط الهدف بمكافأة أصغر (‏×0.75، حد أدنى ‏50%).
5. **بلا حسابات:** كل التقدم المحلي (`localStorage` بنمط `owg_*` الموجود) — مهام يومية ووسام لكل عالم.
6. **لا محتوى مقفل:** دائمًا يمكن تجاهل المهمة النشطة وجمع الجواهر كالمعتاد؛ الفوز القديم (25) يبقى يعمل.

---

## 2) الأولويات (الأثر × كلفة التنفيذ) — خريطة الدمج

| # | التحسين | الأثر (1-5) | الكلفة | المخاطرة | المرحلة |
|---|---|---|---|---|---|
| 1 | **كومبو متسلسل** (نافذة 7s، مضاعِف ×1–×5) + نغمة صاعدة + `addScore/spawnPop` مركزي | 5 | S | صفر (افتراضي = الحالي) | Sprint 1 |
| 2 | **جويسي الجمع**: مغنطة بصرية + حلقة صدمة `shockRing` + اهتزاز/نبض FOV خفيف | 4 | S | منخفضة | Sprint 1 |
| 3 | **إطار مهمات** `state.mission` + توجيه السهم للنقاط (`missionTarget`) — يُبقي الجواهر هدفًا جانبيًا | 5 | M | متوسطة (أكثر نقطة لمسًا لـHUD) | Sprint 2 |
| 4 | **نقاط تفتيش متسلسلة** بالسيارة/قدمًا (حلقة أرضية نابضة + عمود ضوء) | 5 | M | منخفضة | Sprint 2 |
| 5 | **سباق وقت محدد** بوسام ذهب/فضة/برونز + إعادة ناعمة | 4 | M | منخفضة | Sprint 2 |
| 6 | **زر نيترو لمسي** `#tNitro` (شرط لعدالة السباقات على الموبايل) | 4 | S | صفر | Sprint 1 |
| 7 | **انجراف (drift)** يُجمّع ويُصرف + **اقتراب خطير** من المرور + **هواء السيارة** من قمة الكثبان | 5 | M | متوسطة (فيزياء سيارة) | Sprint 3 |
| 8 | **حلقات قفز قدمًا** (5 حلقات، كشف ثلاثي الأبعاد) | 3 | M | متوسطة (كشف جديد كليًا) | Sprint 3 |
| 9 | **منحدرات سيارة (ramps)** قفز مقصود | 3 | L | متوسطة-عالية | Sprint 4 (اختياري) |
| 10 | عداد سرعة: ترس `N/R/1-5` + خط أحمر + شريط بنسبة لسيارتك + ألسنة نيترو | 3 | S | صفر | Sprint 1 |
| 11 | **صعوبة متدرجة**: مستوى تحدي الجلسة + «حرارة» ترفع سرعة المرور قليلًا | 3 | S–M | منخفضة | Sprint 3 |
| 12 | **مهام يومية** (3 مهام مُبذرة بالتاريخ) + مكافأة + سلسلة أيام | 4 (احتجاز) | M | منخفضة | Sprint 4 |
| 13 | أوسمة لكل عالم (`owg_medals_<theme>`) وملخص إحصائيات في شاشة الفوز | 2 | S | صفر | Sprint 4 |

**حزمة «30 دقيقة» ذات الأثر الأعلى:** (1) + (2) + (6) + (10) — تُنجز قبل أي كود مهمات.

---

## 3) عقد الدمج المشترك (يُنسخ مرة واحدة أولًا)

### 3.1 أين تُضاف الحقول — داخل كائن `state` الحالي (بعد سطر `nitroActive` مثلًا، بنقطة فاصلة سليمة)

```js
// --- Gameplay v2 (وكيل 6): إضافات اختيارية بالكامل، غيابها = السلوك القديم ---
combo:0, comboTimer:0, comboBest:0,
mission:null, missionNo:0, missionTimer:0, missionDelay:0, missionRetryFactor:1,
checkpoints:[], cpIndex:0,
rings:[], airRamps:[],
stats:null, heat:0, heatIdle:0,
drift:{active:false,acc:0,sfxCd:0},
daily:null, dailyDate:'', streak:1,
fxTimer:0, ringsFx:[], shake:0,
```

حقول لكل سيارة تُضاف لقيمة الإرجاع في `makeCar` (بجانب `brakeLight:null`):
```js
vy:0, airborne:false, airTime:0, prevGroundY:0, nmCd:0, _flames:null
```
> ⚠️ `updateParkedCoast` وحركات المرور لا تلمس هذه الحقول أبدًا — تبقى `vy` خاملة ما دامت السيارة غير مقودة. عند الخروج من سيارة محلّقة يجب تصفيرها (انظر §5.4).

### 3.2 ثابت ضبط مركزي `GP` — يُلصق بعد تعريف `clamp/lerp/rand` (قرب `GRID`)

```js
const GP = {
  comboWindow:7, gemScore:100, gemNitro:26, cpScore:150, ringScore:150,
  timedGold:500, timedSilver:300, timedBronze:150,
  ringPts:200, ringCount:5, ringY:2.3,
  cpRadius:5.5, cpRadiusMin:3.2, cpTimeBonus:4,      // ثوانٍ تُضاف عند كل بوابة (نمط اختيارية)
  airPerSec:280, airMinTime:0.35, airMinSpeed:14,
  driftMax:600, driftPerM:3, nearMissPts:75, nearMissCd:4,
  heatDecay:0.05, heatTraffic:0.03,                    // +3% سرعة مرور لكل نقطة حرارة
  diffStep:0.04, diffFloor:0.70,                       // تقلّص أزمنة الفوز 4% لكل مهمة (حد 30%)
  dailyReward:400, missionGraceSec:6,                  // مهلة قبل أول مهمة بعد الدخول
};
const clamp01 = v => clamp(v,0,1);
```

### 3.3 خريطة نقاط اللمس (Hook Map) — كل الإدخالات إضافة أو استبدال موضعي محفوظ

| الموضع الحالي | التعديل |
|---|---|
| نهاية `AudioSys` (بعد `win`) | إضافة `collect(lvl)` بنغمة صاعدة + `whoosh()` + `skid()` — لا حذف |
| `buildWorld` كتلة reset (حول `state.collected=new Set()`) | `state.checkpoints=[]; state.rings=[]; state.ringsFx=[]; state.mission=null;` |
| `collectGem` | استبدال جسمها بنسخة الكومبو (§4) مع بقاء `saveBest()` وفحص الفوز حرفيًا |
| `updateGems` | إضافة مغنطة بصرية (§6.1) قبل فحص الجمع، وحلقة `updateGameplay(dt)` تُستدعى من `animate` بجانبها |
| `updateCarDrive` | بعد `spinWheels(...)`: ألسنة النيترو + انجراف + اقتراب خطير؛ واستبدال `p.y=groundY(...)` بـ `integrateAir(car,dt)` (§5.4) |
| `updatePlayerFoot` فرع القفز | `state.stats.jumps++` + `bumpDaily('jumps')` سطر واحد |
| `toggleCar` (فرع الخروج) | تصفير `car.airborne/vy` و`rotation.x` قبل `state.currentCar=null` |
| `updateHUD` كتلة السهم | استعمال `missionTarget()` (§5.1) بدل `state.nearestGem` |
| `updateMissionUI` | فرع: إن وُجدت مهمة نشطة اعكس نصها، وإلا النص القديم حرفيًا |
| `drawMinimap` قسم gems | إضافة حلقة بوابة المهمة (سماوية) — تنسيق مع وكيل الخريطة: اللون/الشكل هنا اقتراح |
| `playWorld` بعد `state.score=0` | `resetGameplayRun()` (§3.4) |
| `animate` داخل `mode==='game'` | `updateGameplay(dt); updateMissions(dt);` قبل/مع `updateHUD` |
| HTML `#speedo` | `<span id="gearTxt">N</span>` + زر لمس `#tNitro` في `.touchBtns` |

### 3.4 تهيئة الجلسة (مضافة، تُستدعى من `playWorld` فقط — لا من `resetRunState` حتى لا تُمحى اليومية عند «إعادة البدء»)

```js
function freshStats(){ return {gems:0,driveM:0,nitroSec:0,jumps:0,air:0,
  driftBanks:0,driftPts:0,nearMiss:0,missionsDone:0,missionsFailed:0,
  bestCombo:0,topKmh:0,playSec:0}; }
function resetGameplayRun(){
  state.combo=0; state.comboTimer=0; state.comboBest=0;
  state.missionNo=0; state.mission=null; state.missionDelay=GP.missionGraceSec;
  state.missionRetryFactor=1; state.heat=0; state.heatIdle=0;
  state.drift={active:false,acc:0,sfxCd:0}; state.stats=freshStats();
  ensureDaily();
}
// في buildWorld reset أضف أيضًا: state.ringsFx=[]; (المشاهد القديمة تُتخلّص أصلًا بـ disposeScene)
```

---

## 4) الكومبو والمكافآت المتسلسلة (أولوية 1 — أعلى أثر/كلفة)

**المنطق:** كل حدث إيجابي (جوهرة/بوابة/حلقة/انجراف/هواء) يرفع `combo` ويجدّد نافذة 7 ثوانٍ.
المضاعِف درجاتي: `0–2 → ×1`، ‏`3–5 → ×2`، ‏`6–9 → ×3`، ‏`10–14 → ×4`، ‏`15+ → ×5`.
الانتهاء بلا حدث = انهيار هادئ للكومبو (بلا عقوبة نقاط). عداد صغير في صندوق المهمة يعرض المتبقي.

```js
function comboMult(){ const c=state.combo;
  return c>=15?5 : c>=10?4 : c>=6?3 : c>=3?2 : 1; }
function bumpCombo(kind){
  const before=comboMult();
  state.combo++; state.comboTimer=GP.comboWindow;
  state.comboBest=Math.max(state.comboBest||0,state.combo);
  if(state.stats) state.stats.bestCombo=state.comboBest;
  const after=comboMult();
  if(after>before){ // صعود درجة فقط: صوت + توست (لا إزعاج عند كل جوهرة)
    showToast(`كومبو ×${after}!`);
    AudioSys.tone(660*after,0.18,'triangle',0.14,0,990*after);
    const y=clamp01(state.combo/15); state.shake=Math.min(0.25,0.08+y*0.17);
  }
  return after;
}
// يُستدعى كل إطار لعب فقط (داخل updateGameplay):
// if(state.combo>0){ state.comboTimer-=dt; if(state.comboTimer<=0) state.combo=0; }
```

**تسجيل نقاط مركزي** — استخرج منطق الـ`scorePop` الحالي من `collectGem` إلى دالة قابلة لإعادة الاستخدام
(نفس الـDOM والكلاس و`setTimeout` الحاليين، فلا تغيير بصري عند `combo=0`):

```js
function spawnPop(text,color){
  const pop=document.createElement('div'); pop.className='scorePop'; pop.textContent=text;
  if(color) pop.style.color=color;
  pop.style.left=(46+Math.random()*8)+'%';
  $('#gameUI').appendChild(pop); setTimeout(()=>pop.remove(),1000);
}
function addScore(n,label,color){
  state.score+=n; updateScoreUI();
  const pill=$('#scorePill'); pill.classList.add('bump');
  setTimeout(()=>pill.classList.remove('bump'),220);
  if(label) spawnPop(label,color);
}
```

**نسخة `collectGem` المعدّلة** (تبقي فحص الفوز و`saveBest` و`updateMissionUI` كما هي):

```js
function collectGem(g){
  g.collected=true; g.mesh.visible=false; state.collected.add(g);
  bumpCombo('gem');
  const mult=comboMult(), gained=GP.gemScore*mult;
  state.nitro=Math.min(100,state.nitro+GP.gemNitro+(mult-1)*4);
  burst(g.mesh.position.clone(),0xfbbf24,30,5.5);
  shockRing(g.mesh.position.clone(),0xfbbf24);
  AudioSys.collect(state.combo);
  addScore(gained, mult>1?`+${gained} ×${mult}`:`+${gained}`,
           mult>=3?'#ff9d5c':mult>=2?'#ffd27a':undefined);
  if(state.stats){ state.stats.gems++; state.heat=clamp((state.heat||0)+(mult>=2?0.22:0.12),0,5); state.heatIdle=0; }
  bumpDaily('gems',1);
  showToast(mult>=2?`جوهرة! +${gained} (كومبو ×${mult}) — ${state.collected.size} من 25`
                 :`جوهرة! +100 — جمعت ${state.collected.size} من 25`);
  saveBest();
  if(state.collected.size>=25) setTimeout(()=>{ if(state.mode==='game') showWin(); },700);
  updateMissionUI();
}
```

**نغمة صاعدة** — عدّل توقيع `collect` الحالي اختياريًا (الوسيط اختياري = توافق خلفي كامل):
```js
collect(lvl=0){ const s=Math.pow(2,Math.min(lvl,12)/12);   // حتى أوكتاف عند كومبو 12
  this.tone(880*s,0.14,'sine',0.16); this.tone(1318*s,0.22,'sine',0.14,0.07); },
whoosh(){ this.tone(320,0.18,'sine',0.12,0,940); },
skid(){ this.tone(190,0.22,'sawtooth',0.05,0,90); },
```

**عرض الكومبو** — سطر اختياري داخل `.mission` (يُحدّث في `updateHUD` وهي تعمل كل 0.08s أصلًا):
```html
<div class="comboLine" id="comboTxt" hidden></div>
```
```css
.comboLine{margin-top:6px;font-weight:900;font-size:.85rem;color:#ff9d5c}
.comboLine.x5{color:#f472b6;font-size:1rem}
```
```js
// داخل updateHUD، بعد كتلة السهم:
const cEl=$('#comboTxt');
if(state.combo>=2){ cEl.hidden=false;
  cEl.textContent=`كومبو ×${comboMult()} — ${state.combo} متتالية (${Math.max(0,state.comboTimer).toFixed(0)}ث)`;
  cEl.className='comboLine'+(comboMult()>=5?' x5':'');
}else cEl.hidden=true;
```

---

## 5) إطار المهمات وأنواعها الإضافية

### 5.1 المبدأ: مهمة نشطة «فوق» صيد الجواهر لا بدلًا عنه

`state.nearestGem` و`state.beacon` وفحص الفوز (25) يبقون كما هم. المهمة النشطة تملك
`missionTarget()` التي إن غابت عادت للجوهرة الأقرب — فيعمل السهم والمسافة والخريطة بلا كسر:

```js
function missionTarget(){
  const m=state.mission;
  if(!m) return state.nearestGem?{x:state.nearestGem.x,z:state.nearestGem.z}:null;
  if(m.type==='checkpoints') return state.checkpoints[state.cpIndex]||null;
  return m.target||null;
}
function missionLabel(){
  const m=state.mission;
  if(!m){ const n=state.collected.size;
    return n>=25?'أكملت كل الجواهر! استكشف بحرية أو العب من جديد':`اجمع الجواهر الذهبية (${n}/25)`; }
  return m.label||'';
}
```
ثم `updateMissionUI()` تصبح: `$('#missionTxt').textContent=missionLabel();` مع بقاء سطر
`#gemProgress` يحسب الجواهر دائمًا (شريط مزدوج الدلالة مقبول: التقدم العام). واستبدل في
`updateHUD` شرط `state.nearestGem` بـ `const tgt=missionTarget(); if(tgt&&state.mode==='game'){...}`
واستعمل `tgt.x/tgt.z` ونص المسافة من `m.label` إن وُجد وإلا نص الجوهرة الحالي.

**تناوب المهمات** بعد كل إكمال (مع تجنّب تكرار الأخير وتفضيل سياق السيارة/القدم):

```js
function nextMission(){
  state.missionNo++;
  const inCar=!!state.currentCar;
  const pool=inCar?['checkpoints','timed','checkpoints','air']
                 :['timed','rings','checkpoints','timed'];
  let type=pick(pool); let guard=0;
  while(state.lastMissionType===type&&guard++<5) type=pick(pool);
  state.lastMissionType=type;
  state.missionRetryFactor=1;
  if(type==='checkpoints') startCheckpoints();
  else if(type==='timed') startTimed();
  else if(type==='rings') startRings();
  else if(type==='air') startAirHunt();      // بلا إنشاء هدف: مهمة مفتوحة (انظر §5.4)
  updateMissionUI();
  showToast('مهمة جديدة: '+missionLabel());
}
```
`updateGameplay(dt)` (تُستدعى في `animate` عند `mode==='game'` فقط، فيتجمد كل شيء عند الإيقاف/paused تلقائيًا):

```js
function updateGameplay(dt){
  if(state.mode!=='game') return;
  if(state.stats) state.stats.playSec+=dt;
  if(state.combo>0){ state.comboTimer-=dt; if(state.comboTimer<=0) state.combo=0; }
  if(state.heat>0){ state.heatIdle+=dt;
    if(state.heatIdle>6) state.heat=Math.max(0,state.heat-GP.heatDecay*dt); }
  if(state.shake>0) state.shake=Math.max(0,state.shake-dt*1.4);
  if(!state.mission&&state.missionDelay>0){
    state.missionDelay-=dt; if(state.missionDelay<=0) nextMission();
  }
}
```
و`completeMission(baseReward,label)`: ‏`addScore(round(base*retryFactor*diffFactor()),...)`،
‏‏`bumpCombo('mission')`، ‏`stats.missionsDone++`، ‏`bumpDaily('missions')`، صوت `tone` احتفالي قصير،
ثم `state.mission=null; state.missionDelay=3;` (‏3 ثوان راحة ثم التالي) ومسح المرئيات المؤقتة (§5.2).

### 5.2 نقاط التفتيش (Checkpoints) — الأولوية، تُعيد استخدام نمط `beacon`

**التوليد:** في `city/night` على الطرق (نفس منطق خطوط المرور: `GRID` + إزاحة `±3.1`)،
وفي غيرهما `freePoint(6, bound-18)` مع شرط بُعد لا يقل عن 55م عن السابق (حتى 20 محاولة).
العدد 4 + ‏`floor(missionNo/4)` (حد أقصى 6). نصف القطر: `max(GP.cpRadiusMin, GP.cpRadius - missionNo*0.25)`،
و×1.15 عند القيادة (الهدف سيارة أسرع).

**المرئية (شبكة واحدة قابلة لإعادة التموضع — مثل `state.beacon` تمامًا، بلا meshes لكل بوابة):**
```js
function ensureCpMeshes(){
  if(state.cpBeacon) return;
  const g=new THREE.CylinderGeometry(2.2,2.2,46,18,1,true); g.translate(0,23,0);
  state.cpBeacon=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x22d3ee,
    transparent:true,opacity:0.35,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  state.cpBeacon.visible=false; state.scene.add(state.cpBeacon);
  const rg=new THREE.RingGeometry(1.6,2.1,36);
  state.cpRing=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:0x22d3ee,
    transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false}));
  state.cpRing.rotation.x=-Math.PI/2; state.cpRing.visible=false; state.scene.add(state.cpRing);
}
```
> ⚠️ تُضاف لـ`buildWorld` reset: `state.cpBeacon=null; state.cpRing=null;` لأن `disposeScene`
> يفرّغ المشهد القديم؛ تُعاد إنشاؤها كسولة عند الحاجة (نفس عقلية `state.beacon`).

```js
function startCheckpoints(){
  const th=THEMES[state.themeKey], n=Math.min(6,4+Math.floor(state.missionNo/4));
  const pts=[]; let last=focusPos();
  for(let i=0;i<n;i++){ let p=null;
    for(let t=0;t<20&&!p;t++){
      let cand;
      if(th.buildingMode==='city'||th.buildingMode==='night'){
        const g=pick(GRID), horiz=Math.random()<0.5, s=rand(-130,130);
        cand=horiz?{x:s,z:g+pick([-3.1,3.1])}:{x:g+pick([-3.1,3.1]),z:s};
      }else cand=freePoint(6,th.bound-18);
      if(Math.hypot(cand.x-last.x,cand.z-last.z)>55) p=cand;
    }
    if(!p) p=freePoint(4,140);
    pts.push(p); last=p;
  }
  state.checkpoints=pts; state.cpIndex=0;
  const r=Math.max(GP.cpRadiusMin,GP.cpRadius-state.missionNo*0.25);
  state.mission={type:'checkpoints',radius:r,label:`مرّ بنقاط التفتيش (${pts.length})`,timed:true};
  state.missionTimer=60+pts.length*22; state.missionTimeLimit=state.missionTimer;
  ensureCpMeshes();
}
```
التحديث (داخل `updateMissions(dt)`): نبض العمود السماوي عند البوابة الحالية + حلقة أرضية
تتقلص/تتوهج، والعبور = ‏`dist(focus,cp) < r*(inCar?1.15:1)`:

```js
// داخل updateMissions:
if(m.type==='checkpoints'){
  if(m.timed){ state.missionTimer-=dt;
    if(state.missionTimer<=0){ // فشل ناعم: أعد السباق من البوابة الحالية بوقت كامل ومكافأة أقل
      state.missionTimer=state.missionTimeLimit; state.missionRetryFactor=Math.max(0.5,state.missionRetryFactor*0.75);
      if(state.stats)state.stats.missionsFailed++;
      showToast('انتهى الوقت! أعد من البوابة الحالية — المكافأة أقل قليلًا'); AudioSys.tone(220,0.25,'triangle',0.12,0,140);
    } }
  const cp=state.checkpoints[state.cpIndex];
  if(cp){ ensureCpMeshes(); const gy=groundY(cp.x,cp.z);
    state.cpBeacon.position.set(cp.x,gy,cp.z); state.cpBeacon.visible=true;
    state.cpBeacon.material.opacity=0.28+Math.sin(state.elapsed*4)*0.1;
    const baseR=m.radius*(state.currentCar?1.15:1);
    state.cpRing.position.set(cp.x,gy+0.15,cp.z); state.cpRing.visible=true;
    const s=baseR/2.1*(1+Math.sin(state.elapsed*5)*0.05); state.cpRing.scale.set(s,s,1);
    const f=focusPos(), d=Math.hypot(f.x-cp.x,f.z-cp.z);
    if(d<baseR){ // عبور!
      burst(new THREE.Vector3(cp.x,gy+1.5,cp.z),0x22d3ee,24,4);
      bumpCombo('cp'); const pts=Math.round(GP.cpScore*comboMult()*state.missionRetryFactor);
      addScore(pts,`بوابة +${pts}`,'#22d3ee'); AudioSys.whoosh();
      state.missionTimer+=GP.cpTimeBonus;                       // مكافأة وقت للنمط الموقوت
      state.cpIndex++;
      if(state.cpIndex>=state.checkpoints.length){
        hideCpMeshes(); completeMission(300,'أكملت نقاط التفتيش!');
      } else showToast(`بوابة ${state.cpIndex}/${state.checkpoints.length} — التالية!`);
      updateMissionUI();
    } }
}
```
`hideCpMeshes()` تخفي `cpBeacon/cpRing`؛ تُستدعى أيضًا في `completeMission` وعند إعادة المهمة بالزر (§5.6).

### 5.3 سباق وقت محدد (Timed Sprint A→B) بأوسمة

```js
function startTimed(){
  const f=focusPos(); let b=null,tries=0;
  while(!b&&tries++<40){ const c=freePoint(5,THEMES[state.themeKey].bound-15);
    if(Math.hypot(c.x-f.x,c.z-f.z)>85) b=c; }
  if(!b) b=freePoint(5,140);
  const dist=Math.hypot(b.x-f.x,b.z-f.z);
  const cruise=state.currentCar?state.currentCar.maxSpeed*0.62:8.0;   // سرعة واقعية لا قصوى
  const df=clamp(1-state.missionNo*GP.diffStep,GP.diffFloor,1);       // صعوبة جلسة متدرجة
  state.mission={type:'timed',target:b,label:'صِل قبل نفاد الوقت!',
    gold:(dist/(cruise*0.88))*df, silver:(dist/(cruise*0.62))*df, bronze:(dist/(cruise*0.42))*df};
  state.missionTimer=state.mission.gold*1.9; state.missionTimeLimit=state.missionTimer;
  ensureCpMeshes(); // أعِد استخدام عمود/حلقة سماوية كعلامة وجهة (أو ذهبية إن أردت التمييز)
}
```
الوصول (`d < (inCar?4:2.5)`): الوسام من الوقت المنقضي `elapsed=limit-timer`:
`<=gold` ‏500، `<=silver` ‏300، وإلا 150 — كلها ×`missionRetryFactor`×`comboMult` (بحد أقصى معقول).
النفاد: نفس الفشل الناعم في §5.2 (نفس الهدف، وقت جديد، مكافأة ×0.75). عرض الوقت:
في `updateHUD` أضف سطرًا `⏱ ${ceil(timer)}ث` من `#missionTxt` اللاحقة أو عنصر `#missionTime`
اختياري — الدقة 0.1s كافية لأن `updateHUD` تعمل كل 0.08s.

### 5.4 قفزات بالسيارة (Car Jumps/Air) — مرحلتان

**حقيقة بنيوية:** السيارة اليوم بلا `vy` و`p.y=groundY` في كل موضع. لا تُكسر هذا بقفزة عامة؛
المرحلة 1 تستغل **الكثبان الموجودة أصلًا** (`groundY` الصحراء بعد 118): عندما تهبط الأرض
بسرعةٍ أكبر مما تستطيع السيارة اتباعها تنطلق السيارة ببساطة مبدئية وتُكمل باليستيًا حتى تلحقها الأرض.

```js
function integrateAir(car,dt){
  const p=car.group.position, gy=groundY(p.x,p.z);
  if(!car.airborne){
    const slope=dt>0?(gy-(car.prevGroundY||gy))/dt:0;
    if(Math.abs(car.speed)>GP.airMinSpeed&&slope<-Math.abs(car.speed)*0.38){
      car.airborne=true; car.airTime=0; car.vy=Math.max(2.5,-slope*0.5);
      car.group.rotation.order='YXZ';           // حتى يتعايش الانحدار مع heading دون قفزات محاور
    } else p.y=gy;
  }
  if(car.airborne){
    car.vy-=22*dt; p.y+=car.vy*dt; car.airTime+=dt;
    car.group.rotation.x=clamp(car.vy*0.035,-0.40,0.45);
    if(p.y<=gy){ p.y=gy; const air=car.airTime, sp=Math.abs(car.speed);
      car.airborne=false; car.vy=0; car.group.rotation.x=0;
      burst(new THREE.Vector3(p.x,gy+0.4,p.z),0xffd27a,14,3.5);
      if(air>=GP.airMinTime&&sp>10){
        const pts=Math.round(air*GP.airPerSec+sp*2);
        bumpCombo('air'); addScore(pts,`هواء! +${pts}`,'#7dd3fc');
        if(state.stats)state.stats.air++;
        bumpDaily('air',1);
        if(state.mission&&state.mission.type==='air') completeMission(250,'قفزة سيارة رائعة!');
      } } }
  car.prevGroundY=gy;
}
```
الدمج: في `updateCarDrive` استبدل سطر `p.y=groundY(p.x,p.z);` (بعد تقدّم الموضع) بـ `integrateAir(car,dt);`
وسطر `clampToWorld(p); p.y=groundY(...)` الأخير احذفه/استبدله بـ `clampToWorld(p); if(!car.airborne)p.y=groundY(p.x,p.z);`
احتياطًا (تجنب إعادة قفل الارتفاع). في `toggleCar` فرع الخروج قبل تصفير `currentCar`:
```js
car.airborne=false; car.vy=0; car.group.rotation.x=0;
car.group.position.y=groundY(car.group.position.x,car.group.position.z);
```
ملاحظات ضبط: العتبة `-0.38×speed` تعني انجذابًا حادًا فقط (قمم كثبان/حافة جزيرة) — ابدأ بها
ثم عاير باللعب. التصادم بالمباني يبقى ثنائي الأبعاد (`collideCircle`) فلا «طيران فوق مبنى» ممكن
أصلًا بهذه الارتفاعات — مقبول وآمن. مهمة `air` تُفتتح بنص إرشادي فقط
(`label:'اقفز بالسيارة فوق قمة كثبان الصحراء أو أي انحدار حاد!'`) بلا هدف سهمي.

**المرحلة 2 (اختيارية لاحقًا): منحدرات.** شبكة `state.airRamps` بعناصر `{x,z,yaw,w:4,l:7}` +
مجسّم صندوق مائل (`rotation.x=-0.35`) بعلامات نيون؛ عند دخول منطقة المنحدر المحلي
(`dx=cos/sin(yaw)` تحويل إحداثيات) وبسرعة >16: ‏`car.airborne=true; car.vy=car.speed*0.30; car.airTime=0;`
ثم نفس `integrateAir`. لا تضف المنحدر لـ`state.colliders/circles` (الدفع الأفقي سيخربه).
تُولَّد مرتين لكل عالم في `buildWorld` عبر `freePoint(10,bound-25)` وتُمسح arrays في reset.

### 5.5 قفزات/حلقات قدمًا (Foot Rings)

**لماذا كشف جديد؟** جمع الجواهر ثنائي الأبعاد (`hypot(x,z)`) — حلقة على ارتفاع 2.3م ستُجمع
بالمشي تحتها إن أُعيد استعماله، وهذا يكسر الفكرة. الكشف هنا: مسافة أفقية < 1.7 **و** ارتفاع
القدمين فوق الأرض بين `0.45` و`2.6`م (القفزة تبلغ 1.40م). الحلقة نصف قطرها 1.6 ومركزها
`ground+2.3` فيغطي الجذع الممتد أثناء القفز مجالها بصريًا وفعليًا.

```js
let _ringGeo=null,_ringMat=null;
function ensureRingAssets(){
  if(_ringGeo) return;
  _ringGeo=new THREE.TorusGeometry(1.6,0.09,10,32);
  _ringMat=new THREE.MeshBasicMaterial({color:0x22d3ee,transparent:true,opacity:0.9});
}
function startRings(){
  ensureRingAssets(); clearRings();
  const pts=[]; let last=focusPos();
  for(let i=0;i<GP.ringCount;i++){ let p=null,tries=0;
    while(!p&&tries++<30){ const c=freePoint(7,THEMES[state.themeKey].bound-15);
      if(Math.hypot(c.x-last.x,c.z-last.z)>25) p=c; }
    if(!p) p=freePoint(7,140);
    const mesh=new THREE.Mesh(_ringGeo,_ringMat);
    mesh.position.set(p.x,groundY(p.x,p.z)+GP.ringY,p.z);
    mesh.rotation.y=rand(0,Math.PI*2); state.scene.add(mesh);
    state.rings.push({mesh,x:p.x,z:p.z,done:false}); pts.push(p); last=p;
  }
  state.mission={type:'rings',target:pts[0],label:`اعبر الحلقات بالقفز (${pts.length})`};
  state.missionLeft=pts.length;
}
function clearRings(){ for(const r of state.rings) state.scene.remove(r.mesh); state.rings=[]; }
```
تحديث الحلقات داخل `updateMissions` (تُستدعى أيضًا في `menu` جزئيًا؟ لا — بوابة `mode==='game'` فقط):
```js
if(m.type==='rings'&&!state.currentCar){
  const P=state.player, feetY=P.pos.y-groundY(P.pos.x,P.pos.z);
  for(const r of state.rings){ if(r.done) continue;
    r.mesh.rotation.z+=dt*1.2;
    const d=Math.hypot(P.pos.x-r.x,P.pos.z-r.z);
    if(d<1.7&&feetY>0.45&&feetY<2.6){
      r.done=true; r.mesh.visible=false;
      bumpCombo('ring'); const pts=Math.round(GP.ringPts*comboMult()*state.missionRetryFactor);
      addScore(pts,`حلقة +${pts}`,'#22d3ee'); AudioSys.tone(990,0.2,'sine',0.14,0,1480);
      burst(new THREE.Vector3(r.x,r.mesh.position.y,r.z),0x22d3ee,20,4);
      if(--state.missionLeft<=0){ clearRings(); completeMission(300,'كل الحلقات!'); }
      else { const nxt=state.rings.find(q=>!q.done); if(nxt) state.mission.target={x:nxt.x,z:nxt.z};
        showToast(`حلقة! باقي ${state.missionLeft}`); updateMissionUI(); }
    } }
}
```
تذكير: `clearRings()` يجب أن تُستدعى أيضًا عند إكمال/إعادة المهمة وفي `buildWorld` reset
(المشهد القديم يُرمى أصلًا، لكن المصفوفة يجب تصفيرها: `state.rings=[]`).

### 5.6 زر إعادة المهمة (Retry) — داخل `.mission`، CSS من نمط `.hudPill` الحالي

```html
<button id="missionRetry" class="retryBtn" hidden>↻ إعادة المهمة</button>
```
```css
.retryBtn{margin-top:8px;border:1px solid var(--line);background:rgba(255,255,255,.08);color:#fff;
 border-radius:999px;padding:5px 14px;font-weight:900;font-size:.78rem}
.retryBtn:hover{background:rgba(245,185,66,.35)}
```
`#gameUI button` له أصلًا `pointer-events:auto`. عند النقر: أعد تشغيل نفس النوع
(`startCheckpoints/startTimed/startRings` حسب `mission.type`) مع `missionRetryFactor` الحالية منقوصة،
وأظهر الزر فقط عندما توجد مهمة (`updateMissionUI`). اللمس التام ممكن بلا لوحة مفاتيح.

### 5.7 مهمة توصيل (Delivery) — مقترح مرحلة لاحقة، لا يُبنى الآن
الفكرة (التقط راكبًا من `state.peds` القريب ← أوصله لنقطة): تحتاج تجميد/توجيه مارة وهدفًا متحركًا
وتفادي اختطاف سيارات المرور — كلفة M-L مقابل أثر أقل من البوابات/الوقت. تُؤجل لبعد Sprint 3
إن بقي اهتمام؛ إطار `missionTarget()` أعلاه يستوعبها دون تعديل بنيوي.

---

## 6) مؤثرات الجمع والقيادة (Juice) وعداد السرعة

### 6.1 مغنطة بصرية للجوهرة القريبة
تُحرّك **المجسّم فقط** (لا `g.x/g.z`) داخل نصف قطر 7م بمعدل يشتد كلما اقتربت؛ عند الخروج
تشدّ الجوهرة رجوعًا لموضعها الأصلي. لا تغيير في منطق الجمع ولا في الخريطة المصغرة:

```js
// داخل حلقة updateGems، بعد حساب d وقبل فحص الجمع:
if(state.mode==='game'&&d<7&&d>=collectR){
  const pull=(1-d/7)*dt*3.0;
  g.mesh.position.x+=(focus.x-g.mesh.position.x)*pull;
  g.mesh.position.z+=(focus.z-g.mesh.position.z)*pull;
}else if(Math.abs(g.mesh.position.x-g.x)>0.01||Math.abs(g.mesh.position.z-g.z)>0.01){
  g.mesh.position.x+=(g.x-g.mesh.position.x)*Math.min(1,dt*6);
  g.mesh.position.z+=(g.z-g.mesh.position.z)*Math.min(1,dt*6);
}
```
(‏`collectR` هو المتغير الموجود حاليًا بفرع `state.mode==='game'` — ارفع حسابه لقمة الحلقة إن لزم.)

### 6.2 حلقة الصدمة `shockRing` (تُستكمل `burst` الحالية، تتبع نفس دورة `updateEffects`)

```js
function shockRing(pos,color=0xfbbf24){
  if(!state.scene) return; state.ringsFx=state.ringsFx||[];
  const m=new THREE.Mesh(new THREE.RingGeometry(0.75,1.0,36),
    new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.9,
      blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  m.rotation.x=-Math.PI/2;
  m.position.set(pos.x,groundY(pos.x,pos.z)+0.35,pos.z);
  state.scene.add(m); state.ringsFx.push({m,life:0.45,max:0.45});
}
// في نهاية updateEffects (بعد حلقة pts):
for(let i=(state.ringsFx||[]).length-1;i>=0;i--){ const r=state.ringsFx[i]; r.life-=dt;
  const t=1-Math.max(0,r.life/r.max), s=1+t*4.2;
  r.m.scale.set(s,s,s); r.m.material.opacity=0.9*(1-t);
  if(r.life<=0){ state.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); state.ringsFx.splice(i,1); } }
```
نبض FOV عند الكومبو العالي: في `updateCamera` بعد حساب `targetFov` أضف
`if(state.shake>0) targetFov+=state.shake*22;` واهتزازًا متناهيًا اختياريًا
`camera.position.x+=Math.sin(state.elapsed*47)*state.shake*0.06;` (يُتجاهل في منظور الغطاء إن أردت).

### 6.3 عداد سرعة وقيادة أعلى أجواءً
أعد معايرة الشريط لسيارتك الفعلية (يحل تناقض 155 الحالي)، أضف ترسًا وخطًا أحمر:

```js
// استبدال كتلة speedo داخل updateHUD:
const car=state.currentCar, spNow=Math.abs(car.speed), kmh=Math.round(spNow*3.6);
const maxKmh=(car.maxSpeed+11)*3.6;
$('#speedTxt').textContent=kmh;
$('#speedBar i').style.width=clamp(kmh/maxKmh*100,0,100)+'%';
const gearEl=$('#gearTxt');
if(gearEl) gearEl.textContent = car.speed<-0.5?'R' : kmh<2?'N' : kmh<45?'1' : kmh<80?'2' : kmh<120?'3' : kmh<155?'4':'5';
speedo.classList.toggle('redline', state.nitroActive&&kmh>maxKmh*0.92);
```
```css
#speedo.redline{border-color:rgba(244,114,182,.8);box-shadow:0 0 18px rgba(244,114,182,.45)}
#gearTxt{display:block;font-size:.8rem;font-weight:900;color:var(--pink)}
#speedo .gearRow{display:flex;justify-content:space-between;align-items:baseline}
```
أضف `<div class="gearRow"><span>كم / ساعة</span><span id="gearTxt">N</span></div>` مكان سطر الوحدة الحالي.
إحصائية المسافة/أقصى سرعة تخصّصها بمكانٍ فيه `dt`: داخل `updateCarDrive` حيث يوجد `prevX/prevZ`
و`moved` أصلًا (`state.stats.driveM+=moved; state.stats.topKmh=max(...)`) — لا تستعمل `dt` من `updateHUD`.

**ألسنة نيترو** (كسولة لكل سيارة عند أول قيادة؛ تُرمى مع المشهد عند إعادة البناء):
```js
function ensureFlames(car){
  if(car._flames) return car._flames;
  const mat=new THREE.MeshBasicMaterial({color:0x38bdf8,transparent:true,opacity:0.9,
    blending:THREE.AdditiveBlending,depthWrite:false});
  const geo=new THREE.ConeGeometry(0.17,1.0,10); geo.rotateX(-Math.PI/2);
  const arr=[-0.42,0.42].map(x=>{ const f=new THREE.Mesh(geo,mat);
    f.position.set(x,0.55,-2.55); f.visible=false; car.group.add(f); return f; });
  return (car._flames=arr);
}
// داخل updateCarDrive بعد spinWheels:
const flames=ensureFlames(car);
for(const f of flames){ f.visible=!!boost;
  if(boost){ const s=0.75+Math.sin(state.elapsed*43+f.position.x*20)*0.3; f.scale.set(s,s,s); } }
```
المخروط بعد `rotateX(-π/2)` يشير للخلف (`-z`) — تحقق بصريًا واقلبه إن عكس (`+π/2`).

**دخان عادم خفيف عالي السرعة** (تردد منخفض جدًا، يحترم `burst` الحالي):
```js
state.fxTimer-=dt;
if(Math.abs(car.speed)>22&&state.fxTimer<=0){ state.fxTimer=0.14;
  burst(new THREE.Vector3(p.x-f.x*2.6,p.y+0.5,p.z-f.z*2.6),0x9db4d8,2,1.2); }
```

### 6.4 انجراف (Drift) — يُجمَّع ثم يُصرَف عند الاستقامة
```js
// داخل updateCarDrive، بعد spinWheels(car,steer):
const D=state.drift||(state.drift={active:false,acc:0,sfxCd:0});
const handbraking=!!state.keys['Space'];
if(handbraking&&Math.abs(car.speed)>11&&Math.abs(steer)>0.35){
  if(!D.active){D.active=true;D.acc=0;}
  D.acc+=dt*Math.abs(car.speed)*(0.6+Math.abs(steer));
  D.sfxCd-=dt; if(D.sfxCd<=0){D.sfxCd=0.3;AudioSys.skid();}
}else if(D.active&&(!handbraking||Math.abs(car.speed)<7)){
  D.active=false;
  const pts=Math.round(clamp(D.acc*GP.driftPerM,0,GP.driftMax));
  if(pts>=40){ bumpCombo('drift');
    addScore(pts,`انجراف +${pts}`,'#f472b6'); AudioSys.whoosh();
    if(state.stats){state.stats.driftBanks++;state.stats.driftPts+=pts;}
    bumpDaily('drift',1);
  } D.acc=0;
}
```
ضد الاستغلال: الدوران في دوائر يستهلك السرعة (دراج + فرامل يد) فلا يُبنى رصيد كبير بلا مسافة؛ السقف 600.

### 6.5 اقتراب خطير من المرور (Near Miss)
النطاق `3.7` (تصادم حالي) إلى `5.3`، سرعة >15، تبريد 4s لكل سيارة مرور عبر `car.nmCd`:
```js
// داخل حلقة car-vs-car الحالية في updateCarDrive، بعد كتلة التصادم (أو حلقة منفصلة رخيصة للمرور فقط):
for(const other of state.traffic){ if(other===car) continue;
  if(state.elapsed<(other.nmCd||0)) continue;
  const op=other.group.position, d=Math.hypot(p.x-op.x,p.z-op.z);
  if(d>3.7&&d<5.3&&Math.abs(car.speed)>15){
    other.nmCd=state.elapsed+GP.nearMissCd;
    bumpCombo('near');
    const pts=Math.round(GP.nearMissPts*comboMult());
    addScore(pts,`قريبة! +${pts}`,'#a5f3fc'); AudioSys.whoosh();
    if(state.stats)state.stats.nearMiss++;
    bumpDaily('near',1);
  } }
```
الحلقة `O(traffic)` ≤16 — بلا كلفة. النقاط متواضعة عمدًا (75) كي لا يطغى على الجواهر.

### 6.6 زر نيترو لمسي (شرط عدالة للموبايل في كل سباقات الوقت)
```html
<button class="tBtn" id="tNitro">نيترو</button>   <!-- داخل .touchBtns -->
```
```js
bindHold('#tNitro','ShiftLeft','ShiftLeft');     // بجانب bindHold('#tJump',...) الحالي حرفيًا
```
`bindHold` يدعم هذا النمط أصلًا (`pointerdown/up/leave`). دون هذا يصبح `timed` بالسيارة
مستحيلَ الذهبية على اللمس — لا تُطلق سباقات الوقت قبل إضافته.

---

## 7) صعوبة متدرجة داخل الجلسة (لا مستويات قاسية)

مبدآن: التدرّج **طفيف ومحدود** لأنه جلسة بلا حفظ مستويات، وأثره يُقرأ توستيًا لا عقابيًا.

**أ) مستوى تحدّي المهمات** `missionNo` (موجود في §5): زمن الفوز الذهبي ينكمش 4% لكل مهمة
(حد ‏-30%)، نصف قطر البوابة ينكمش 0.25م/مهمة (حد 3.2م). التوست كل 3 مهمات:
`مستوى التحدي ${1+Math.floor(state.missionNo/3)} — البوابات أصغر والوقت أضيق`.
الجواهر الأساسية لا تتغير أبدًا (سلامة `best` المحفوظ وحفظ جيل المهام).

**ب) «الحرارة» Heat 0–5** — تُرفع بالجمع السريع (§4) وتنخفض بالخمول؛ أثرها الوحيد:
سرعة المرور الفعلية (+3% لكل نقطة ⇒ حتى +15% عند الحرارة القصوى)، لتُقرأ الشوارع أخطر
عندما تلعب بلا توقف. تُطبَّق عند حساب `target` في `updateTrafficCar`:
```js
// بعد سطر تعريف target وقبل منطق التباطؤ الحالي:
target*=1+(state.heat||0)*GP.heatTraffic;
```
لا ترفع `targetSpeed` المخزنة نفسها (حتى يزول الأثر بزوال الحرارة تلقائيًا).
**لا** عقوبة حرارة على النقاط؛ هي إيقاع فقط.

**ج) مسافات أبعد مع التقدم:** ‏`resetGems` الحالي ينقل 40% من الجواهر عشوائيًا؛ عدّله
اختياريًا ليرفض نقاطًا أقرب من 30م من اللاعب بعد جمع 15+ (حلقة رفض قصيرة حول `freePoint`) —
يجعل النصف الثاني من الـ25 أطول رحلةً دون لمس أي نظام آخر.

---

## 8) مهام يومية بسيطة + سلسلة أيام (احتجاز بلا خادم)

**التصميم:** 3 مهام/يوم من مسبح 10، اختيار مُبذَّر بتاريخ اليوم (نفس المهام لكل من يفتح اليوم)،
تقدّم فوري من أحداث موجودة أصلًا، مكافأة 400 لكل مهمة، كلها `localStorage` بنمط `owg_*` الحالي.
أسماء الأحداث (`bumpDaily(id,n)`) تلتصق في مواضع محددة — لا نظام أحداث جديد:

| الحدث | موضع الاستدعاء (سطر واحد) |
|---|---|
| `gems` | `collectGem` بعد `stats.gems++` |
| `driveKm` | `updateCarDrive` حيث `moved` محسوب: `bumpDaily('driveM',moved)` |
| `nitroSec` | داخل `if(boost)`: `bumpDaily('nitroMs',dt*1000)` (ميلي ثوانٍ لتفادي كسور التخزين) |
| `jumps` | فرع القفز في `updatePlayerFoot` (`P.vy=8.2`) |
| `air` | هبوط `integrateAir` بزمن ≥ حد أدنى |
| `drift` | صرف الانجراف (§6.4) |
| `near` | الاقتراب الخطير (§6.5) |
| `missions` | `completeMission` |
| `worlds` | `playWorld(themeKey)` نهايةً: `bumpDailyWorld(themeKey)` |

```js
function todayStr(d=new Date()){ const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`; }  // محلي لا UTC (مقصود للمستخدم)
function mulberry32(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0;
  let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t;
  return ((t^t>>>14)>>>0)/4294967296; }; }
function hashStr(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619);} return h>>>0; }

const DAILY_POOL=[
  {id:'gems',   txt:n=>`اجمع ${n} جواهر`,                 n:10,  unit:''},
  {id:'driveM', txt:n=>`قُد ${(n/1000).toFixed(1)} كم`,    n:2000,unit:'m'},
  {id:'nitroMs',txt:n=>`استخدم النيترو ${n/1000|0} ثانية`,n:20000,unit:'ms'},
  {id:'jumps',  txt:n=>`اقفز ${n} مرة على الأقدام`,       n:15,  unit:''},
  {id:'air',    txt:n=>`حلّق بالسيارة ${n} مرة`,          n:1,   unit:'مرة', max:3},
  {id:'drift',  txt:n=>`نفّذ ${n} انجرافات`,              n:3,   unit:''},
  {id:'near',   txt:n=>`مرّ قريبًا من ${n} سيارات مرور`,  n:5,   unit:''},
  {id:'missions',txt:n=>`أكمل ${n} مهمات`,                n:2,   unit:''},
  {id:'worlds', txt:n=>`زر ${n} عوالم مختلفة اليوم`,      n:2,   unit:'', max:4},
];
function ensureDaily(){
  const today=todayStr(); state.dailyDate=today;
  let data=null;
  try{ data=JSON.parse(localStorage.getItem('owg_daily_'+today)||'null'); }catch(e){}
  if(!data||!Array.isArray(data.tasks)){
    const rnd=mulberry32(hashStr('owg_'+today));
    const copy=[...DAILY_POOL];
    for(let i=copy.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]]; }
    data={tasks:copy.slice(0,3).map(t=>({...t,prog:0,done:false})),bonus:false};
    // سلسلة الأيام: أمس؟
    const yest=todayStr(new Date(Date.now()-864e5));
    let streak=1;
    try{ const prev=JSON.parse(localStorage.getItem('owg_streak')||'null');
      if(prev&&prev.last===yest) streak=(prev.count||1)+1; }catch(e){}
    state.streak=streak;
    try{ localStorage.setItem('owg_streak',JSON.stringify({last:today,count:streak})); }catch(e){}
    if(streak>=3) setTimeout(()=>showToast(`سلسلة ${streak} أيام! استمر`),1500);
  }
  state.daily=data; saveDaily(); updateDailyUI();
}
function saveDaily(){ try{ localStorage.setItem('owg_daily_'+state.dailyDate,
  JSON.stringify(state.daily)); }catch(e){} }
function bumpDaily(id,amt=1){
  const D=state.daily; if(!D) return;
  const t=D.tasks.find(q=>q.id===id); if(!t||t.done) return;
  t.prog=Math.min(t.max||1e9,t.prog+amt);
  if(t.prog>=t.n){ t.done=true;
    addScore(GP.dailyReward,`مهمة يومية +${GP.dailyReward}`,'#a7f3d0');
    AudioSys.tone(784,0.25,'triangle',0.15); AudioSys.tone(1046,0.3,'triangle',0.15,0.12);
    if(D.tasks.every(q=>q.done)&&!D.bonus){ D.bonus=true;
      addScore(500,'أكملت مهام اليوم! +500','#a7f3d0'); }
  }
  saveDaily(); updateDailyUI();
}
function bumpDailyWorld(themeKey){
  const D=state.daily; if(!D) return;
  const t=D.tasks.find(q=>q.id==='worlds'); if(!t) return;
  t.visited=t.visited||[]; if(!t.visited.includes(themeKey)){ t.visited.push(themeKey);
    bumpDaily('worlds',1); } }
function updateDailyUI(){ // سطر ثانٍ داخل صندوق المهمة (عنصر اختياري #dailyTxt)
  const el=$('#dailyTxt'); if(!el||!state.daily) return;
  const left=state.daily.tasks.filter(t=>!t.done);
  el.hidden=!left.length;
  if(left.length) el.textContent='مهمة اليوم: '+left.map(t=>`${t.txt(Math.min(t.prog,t.n))} (${Math.floor(Math.min(t.prog,t.n))}/${t.n}${t.unit==='m'?'م':t.unit==='ms'?'':''})`).join(' • ');
}
```
> ⚠️ `visited` يُحفظ داخل المهمة فيضمن عدم تكرار عدّ نفس العالم؛ و`max` يمنع انفجار التقدم
> في المهام الصغيرة. التاريخ **محلي** (لا `toISOString` العالمي) حتى لا تنقلب المهام عند منتصف
> الليل بتوقيت خاطئ للمستخدم. الرجوع بالساعة للوراء = مهام أمس تبقى كما هي (مقبول محليًا).

**الأوسمة (Sprint 4، اختياري بسيط):** عند `completeMission` من نوع `timed` بوسام ذهبي،
احفظ `owg_medals_<theme>` كمجموعة `{timed:true,cp:true,rings:true,air:true}`؛ اعرضها كنص في
`showWin` فقط. لا بوابات محتوى.

**ملخص الجلسة في شاشة الفوز:** وسّع `$('#winTxt')` بسطر إن وجدت `state.stats`:
```js
if(state.stats){ const s=state.stats;
  winTxt+=` — جواهر ${s.gems} • كومبو أعظم ×${s.bestCombo} • مسافة ${(s.driveM/1000).toFixed(1)}كم • قفزات هواء ${s.air} • انجراف ${s.driftPts}ن • مهمات ${s.missionsDone}`; }
```
(يُبنى على النص الحالي دون مساس بالكونفيتي.)

---

## 9) خطة تنفيذ مرحلية وقواعد سلامة وقبول

### Sprint 1 — إحساس فوري (S)
1. §4 كومبو + `addScore/spawnPop` + نغمة صاعدة + سطر `#comboTxt`.
2. §6.1 مغنطة + §6.2 `shockRing`/نبض FOV.
3. §6.6 زر `#tNitro` + §6.3 ترس/خط أحمر/معايرة شريط/ألسنة (ألسنة قابلة للتأجيل يومًا).
**قبول:** 25 جوهرة بـ+100 عند بطء = الحالي تمامًا؛ الكومبو يرفعها فقط. لا أخطاء كونسول عند `combo=0`.

### Sprint 2 — المهمات (M)
1. §3.1/3.4 + `missionTarget/missionLabel/updateGameplay` + `updateMissionUI` المتفرّعة.
2. بوابات §5.2 ثم سباق وقت §5.3 + زر إعادة §5.6. حلقات قدمًا §5.5 إن اتسع الوقت.
**قبول:** السهم يوجّه للبوابة الحالية؛ النفاد يعيد من نفس الهدف؛ الجواهر تُجمع موازيًا ويعمل الفوز القديم.

### Sprint 3 — قيادة حرة (M)
1. ‏`integrateAir` (§5.4 على الكثبان) + انجراف §6.4 + اقتراب §6.5 + حرارة §7.
**قبول:** لا قفزة مفتعلة على أسفلت مستوٍ؛ الخروج من السيارة أثناء التحليق آمن (`y` أرضي + `rotation.x=0`)؛ لا تراكم `effects`.

### Sprint 4 — احتجاز (M، اختياري)
مهام يومية §8 + أوسمة/ملخص + منحدرات الاختيارية §5.4 مرحلة 2.
**قبول:** فتح عالمين اليومين يحدّث `worlds` مرة واحدة لكل عالم؛ قلب تاريخ الجهاز لا يكسر التخزين (try/catch شامل).

### قواعد سلامة إلزامية عند الدمج
- **كله اختياري التهيئة:** أي دالة جديدة تتحقق `if(!state.stats)`/ `if(!state.daily)` قبل اللمس،
  لأن `collectGem/updateGems` تعمل أيضًا في وضع القائمة (`menu`).
- **لا لمس لثلاثة مواضع** `p.y=groundY` الخاصة بحركة المرور والمتوقفة — الهواء للسيارة المقودة فقط.
- **`disposeScene/buildWorld`:** صفّر `checkpoints/rings/ringsFx/cpBeacon/cpRing` في reset؛
  مشاهد الحلقات والبوابات تُزال صراحة في `clearRings/hideCpMeshes` عند الإكمال.
- **حدود العالم:** كل توليد هدف يستعمل `THEMES.bound`/`boundMode` (`freePoint(...,bound-15)`)
  فيحترم جزيرة الدائرة (154) والمربع (168) معًا؛ والكثبان/المياه عبر `groundY` دائمًا لا أرقام ثابتة.
- **الأداء:** ‏`updateMissions` خطية في ≤31 سيارة و25 جوهرة و≤6 بوابات — بلا تكلفة قياس. جسيمات عبر `burst` الحالي فقط.
- **اللمس أولًا في الاختبار:** كل سباق وقت يُختبر بلا `Shift` (زر النيترو اللمسي) وبعصا التحكم،
  وكل مهمة قدمًا تُختبر دون لمس زر `Space` اليدوي الوهمي (زر القفز اللمسي موجود أصلًا).
- **RTL/الأرقام:** كل النصوص عربية كما في الموقع، الأعداد صريحة (`+100`) بلا تنسيق ألف.

### ما لا يُبنى الآن (مقصودًا)
لا مستويات شخصية/عملة/متجر، لا خسارة نقاط، لا مؤقتات خسارة عالم، لا محتوى مقفل بالمهمات،
ولا مهام توصيل قبل استقرار البوابات والوقت — كلها تتعارض مع «افتح والعب فورًا بلا تسجيل» الحالي.
