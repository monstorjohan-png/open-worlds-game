# 13 — سجل العوالم، مبدّل «اختر عالمك»، والبوابة الفضائية

> **وكيل 3/10** — وثيقة مقترحات ومقتطفات جاهزة للدمج في `open-world-games/index.html`.
> **لا تعدّل هذه الوثيقة `index.html` مباشرة**؛ كل الكود هنا يُدمج يدويًا.
>
> **أرقام الأسطر** مأخوذة من نسخة الملف وقت القراءة (4207 أسطرًا). الملف يتغيّر باستمرار أثناء دمج الوكلاء الآخرين،
> لذا اعتمد دائمًا على **أسماء الدوال والـ IDs** الموضحة بجانب كل رقم، لا على الرقم وحده.
>
> **ملاحظة سياق مهمة:** وقت قراءتي، كان `index.html` يحتوي بالفعل نسخة أولى عاملة من:
> `WORLD_LIST` و`registerWorld`، ونافذة `#worldMenu`، وزر `#btnWorlds` في الشريط العلوي،
> وزر `#btnPauseWorlds` في قائمة الإيقاف، ودالة `travelTo` بسيطة، وبوابات سفر فضائية أساسية.
> **هذه الوثيقة ترقّي تلك النسخة** (تصنيفات، سجل قابل للتوسّع، انتقال ناعم، بوابة فضائية محسّنة، وإصلاح أخطاء دقيقة)
> ولا تعيد اختراعها من الصفر. كل مقتطف يوضح: هل يُستبدل، يُضاف، أم يُبقى كما هو.

---

## 0) خط الأساس الحالي (مُتحقَّق منه من الكود)

| النظام | الوضع الحالي | المرجع في الملف |
|---|---|---|
| الثيمات | `THEMES` فيها 10 عوالم: `city, night, island, desert, snow, jungle, galaxy, planet, planet_ice, planet_lava`، ويُضاف `THEMES.custom` وقت التشغيل عبر `makeTheme(cfg)` | `const THEMES = {...}`، `makeTheme` |
| سجل العوالم | `WORLD_LIST` مصفوفة كائنات بسيطة `{key,name,tag,space?}` + `registerWorld(def)` يشترط `def.theme` ويدفع عنصرًا جديدًا دائمًا (تكرار محتمل) | أسطر 779–797 |
| مبدّل العوالم | `#worldMenu` وبداخله `#worldGrid` + أزرار عشوائي/منشئ/إغلاق. العرض في `openWorldMenu` يجمع العوالم في مجموعتين فقط: «الفضاء والمجرات» و«العوالم الأرضية» | HTML 573–584، JS 3540–3557 |
| أزرار الفتح | `#btnWorlds` في الشريط العلوي، `#btnPauseWorlds` في قائمة الإيقاف | 500 و556 |
| الانتقال | `travelTo(key)` = توست + `playWorld(key)` مباشرة — بلا حماية من نقر مزدوج وبلا انتقال بصري | 3365–3369 |
| بناء العالم | `playWorld(themeKey, cfg)` يدعم أصلًا العوالم المخصصة `cfg`، ويضبط `state.worldSeed`، ويستخدم `state.forceRebuild` | 3328–3364 |
| منشئ العوالم | `#createMenu` كامل الحقول + `startCreatedWorld()` | 586–626 و3569–3587 |
| البوابة الفضائية | حلقات `Torus` + قرص أرضي حول نقطة الظهور في عوالم `theme.space`، مع `state.portals`, `updatePortals`, والتقاط اللاعب في `updatePlayerFoot`، وتلميح في `updatePrompt` | إنشاء 2627–2645، تحديث 1666–1673، التقاط 2939–2945، تلميح 3051–3071 |
| مسار السفر | `E` في `keydown`، وزر اللمس `#tAction` | 3438 و3524–3530 |
| إعادة ضبط البوابات | `buildWorld` يصفّر `state.portals` و`state.nearestPortal` | 2112 |

**نقاط القوة التي نبني عليها:** `playWorld` يدعم المخصص أصلًا، والبوابة موجودة فعليًا، والـIDs موجودة في الشريط وقائمة الإيقاف.
**نقاط الضعف التي تعالجها هذه الوثيقة:** لا تصنيفات حقيقية، سجل غير قابل للتوسّع بأمان، `travelTo` بلا انتقال ولا حماية،
مرجع `nearestPortal` قديم داخل السيارة، نص «سيارة» في بوابة اللمس، وبوابة بصرية بسيطة.

---

## 1) مبادئ التصميم

1. **`THEMES` تبقى مصدر الحقيقة للثيم.** السجل طبقة ميتاداتا/تصنيف فوقها، لا بديل عنها — حتى لا ينكسر أي كود
   يقرأ `THEMES[state.themeKey]` في مئات المواضع.
2. **توافق كامل للخلف:** كل عنصر في `WORLD_LIST` يحتفظ بحقلي `tag` و`space` القديمين، لأن أي كود قديم (أو دمج جزئي)
   قد يعتمد عليهما.
3. **إضافة عالم جديد = سطر واحد** بـ`registerWorld({...})`، وبدون لمس HTML.
4. **الاستبدال لا التكرار:** تسجيل نفس المفتاح مرتين يحدّث الميتاداتا في مكانها.
5. **الانتقال لا يبدأ أبدًا مرتين:** حماية `state.traveling` + `state.portalCooldown`.
6. **البوابة على الأقدام فقط:** لا سفر بالسيارة، ولا مراجع قديمة (`nearestPortal`) تسبب أفعالًا خاطئة.
7. **صفر مكتبات جديدة:** كل شيء بـDOM/CSS وThree.js الموجودة.
8. **الحركة على الـcompositor:** أنيميشن الانتقال يعتمد `transform/opacity` فقط حتى لا يتجمد أثناء بناء العالم
   المتزامن على الخيط الرئيسي.

---

## 2) خريطة الدمج

| # | الموضع | العنصر/الدالة | الإجراء |
|---|---|---|---|
| 1 | قبل `</style>` (سطر ~309) | CSS | **إضافة** كتلة CSS من §4.3 و§5.2 |
| 2 | `#gameUI .topBar` (سطر 500) | `#btnWorlds` | **موجود — أبقِه** |
| 3 | `#pauseMenu .col` (سطر 556) | `#btnPauseWorlds` | **موجود — أبقِه** |
| 4 | سطور 573–584 | `#worldMenu` | **استبدال المحتوى الداخلي** (نفس الـID) |
| 5 | بعد `#createMenu` (سطر ~626) | `#warp` | **إضافة** عنصر الانتقال |
| 6 | سطور 779–797 | `WORLD_LIST` + `registerWorld` | **استبدال كامل** |
| 7 | سطور 1666–1673 | `updatePortals` | **استبدال** |
| 8 | سطر 2112 | إعادة ضبط `buildWorld` | **تعديل سطر واحد** |
| 9 | سطور 2627–2645 | كتلة إنشاء البوابات | **استبدال** |
| 10 | سطور 2939–2945 | التقاط البوابة في `updatePlayerFoot` | **تعديل** |
| 11 | سطر 3057 | نص تلميح اللمس | **تعديل** |
| 12 | `toggleCar` — فرع الركوب (حول 3038) | `state.currentCar=car;` | **سطر إضافي** |
| 13 | سطور 3365–3369 | `travelTo` | **استبدال** |
| 14 | سطور 3540–3561 | `openWorldMenu` + `closeWorldMenu` | **استبدال** |
| 15 | سطور 3609–3616 | ربط الأزرار | **تعديل جزئي** |
| 16 | سطر 3438 + سطور 3524–3530 | `E` و`#tAction` | **تعديل** |
| 17 | بداية `keydown` (سطر 3433) | معالجة Escape | **إضافة** |
| 18 | سطر 3672 | `updatePortals(dt)` داخل `animate` | **موجود — أبقِه** |

---

## 3) سجل العوالم v2

### 3.1 عقد تعريف العالم (World Definition)

| الحقل | إلزامي | الافتراضي | المعنى |
|---|---|---|---|
| `key` | ✅ | — | مفتاح فريد = مفتاح `THEMES` |
| `name` | ❌ | `THEMES[key].name` ثم `key` | الاسم المعروض |
| `category` | ❌ | `'city'` | واحد من: `city / nature / space / random / create` |
| `icon` | ❌ | `🌍` | إيموجي البطاقة |
| `tag` | ❌ | من `tags` | السطر القصير القديم (توافق خلفي) |
| `tags` | ❌ | `[]` | شرائح صغيرة على البطاقة |
| `desc` | ❌ | `''` | وصف سطرين |
| `order` | ❌ | `100` | ترتيب الفرز داخل التصنيف |
| `space` | ❌ | من `THEMES[key].space` | توافق خلفي — هل هو عالم فضاء؟ |
| `hidden` | ❌ | `false` | لا يظهر في المبدّل |
| `available` | ❌ | `true` | إن كان `false` تظهر البطاقة معطّلة «قريبًا» |
| `meta` | ❌ | `{}` | `{virtual, generator, builder}` — `virtual` تعني «لا ثيم ثابت» |
| `base` | ❌ | `key` | عند تقديم `theme`: الثيم الأساسي للدمج |
| `theme` | ❌ | — | إن وُجد: يُدمج `Object.assign({}, THEMES[base], theme)` ويُكتب في `THEMES[key]` |

**قواعد:**
- `registerWorld` **لا يضيف** عالمًا لـ`THEMES` إن لم تُمرّر `theme`؛ يفترض أنك سجّلته يدويًا هناك (عادة لا تحتاج).
- تسجيل نفس `key` مرة أخرى = تحديث، وليس عنصرًا جديدًا.
- `WORLD_BY_KEY` هو الفهرس السريع؛ **لا تدفع إلى `WORLD_LIST` مباشرة** بعد ذلك، وإلا اختلّت الخريطة.
- استخدم `registerWorld` دائمًا (متاح أيضًا كـ`window.registerWorld` للتجربة من الـconsole).

### 3.2 الكود الكامل — استبدل سطور 779–797

```js
/* ---------------- سجلّ العوالم v2 (وكيل 3) ----------------
   THEMES يبقى مصدر الحقيقة للثيم. هذا السجل طبقة تصنيف/ميتاداتا.
   إضافة عالم مستقبلًا = سطر واحد:
     registerWorld({ key:'nebula', name:'سديم الفجر', category:'space', icon:'🌫️',
       base:'galaxy', theme:{ name:'سديم الفجر', skyDay:new THREE.Color(0x120a2a) } });
------------------------------------------------------------------ */
const WORLD_CATEGORIES = [
  { id:'city',   name:'مدن',        icon:'🏙' },
  { id:'nature', name:'طبيعة',      icon:'🌴' },
  { id:'space',  name:'فضاء',       icon:'🪐' },
  { id:'random', name:'عشوائي',     icon:'🎲' },
  { id:'create', name:'أنشئ عالمك', icon:'🛠' },
];

const WORLD_LIST = [
  { key:'city',        name:'مدينة الشمس',  category:'city',   icon:'🌞', tag:'مدينة • نهار',  tags:['نهار','قيادة'],          order:10,
    desc:'مدينة نهارية واسعة: ناطحات سحاب وحركة مرور ومارة.' },
  { key:'night',       name:'مدينة النيون',  category:'city',   icon:'🌃', tag:'مدينة • ليل',    tags:['ليل','نيون'],            order:11,
    desc:'شوارع نيون متوهجة ومبانٍ زجاجية ساحرة.' },
  { key:'snow',        name:'مدينة الثلج',   category:'city',   icon:'❄️', tag:'ثلج • نهار',     tags:['ثلج','شتاء'],            order:12,
    desc:'مدينة ثلجية بطرق جليدية وبطاريق وطيور.' },
  { key:'island',      name:'جزيرة النخيل',  category:'nature', icon:'🏝️', tag:'جزيرة • بحر',    tags:['بحر','نخيل','شاطئ'],     order:20,
    desc:'جزيرة استوائية بمياه فيروزية وشواطئ ذهبية.' },
  { key:'desert',      name:'واحة الصحراء',  category:'nature', icon:'🏜️', tag:'صحراء • غروب',   tags:['صحراء','كثبان'],         order:21,
    desc:'كثبان رملية وغروب ذهبي وصبار ونخيل.' },
  { key:'jungle',      name:'غابة الأمازون', category:'nature', icon:'🌴', tag:'غابة • طبيعة',   tags:['غابة','حيوانات'],        order:22,
    desc:'غابة كثيفة بأشجار وأحياء برية.' },
  { key:'galaxy',      name:'مجرة النجوم',   category:'space',  icon:'🌌', tag:'فضاء • مجرة',    tags:['فضاء','كواكب'],          order:30, space:true,
    desc:'كواكب عملاقة تسبح فوق مدينة نيونية.' },
  { key:'planet',      name:'كوكب الغيوم',   category:'space',  icon:'🪐', tag:'فضاء • كوكب',    tags:['كوكب','جاذبية منخفضة'], order:31, space:true,
    desc:'تضاريس وردية وكائنات فضائية غريبة.' },
  { key:'planet_ice',  name:'كوكب الجليد',   category:'space',  icon:'🧊', tag:'فضاء • جليد',    tags:['جليد','فضاء'],           order:32, space:true,
    desc:'كوكب متجمد تحت شمس باردة.' },
  { key:'planet_lava', name:'كوكب الحمم',    category:'space',  icon:'🌋', tag:'فضاء • حمم',     tags:['حمم','فضاء'],            order:33, space:true,
    desc:'كوكب مشتعل بتضاريس خطرة.' },
  { key:'random',      name:'عالم عشوائي',   category:'random', icon:'🎲', tag:'مولّد • ∞',      tags:['مولّد','بذرة'],          order:90,
    desc:'بذرة جديدة = عالم جديد. نفس البذرة = نفس العالم.', meta:{virtual:true,generator:true} },
  { key:'custom',      name:'عالمك المخصص',  category:'create', icon:'🛠️', tag:'مخصص • بذرة',    tags:['مخصص','بذرة'],          order:91,
    desc:'أنشئ عالمك: بيئة وكثافة ومرور وجواهر وشخصية.', meta:{virtual:true,builder:true} },
];

const WORLD_BY_KEY = new Map(WORLD_LIST.map(w=>[w.key,w]));

function worldMeta(key){ return WORLD_BY_KEY.get(key) || null; }
function worldsByCategory(cat){ return WORLD_LIST.filter(w=>w.category===cat && !w.hidden); }
const escWorld = s => String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function registerWorld(def){
  if(!def || !def.key) throw new Error('registerWorld: def.key مطلوب');
  const key = def.key;

  /* 1) الثيم (اختياري): أضف/حدّث THEMES[key] */
  if(def.theme){
    const base = THEMES[def.base || key] || THEMES.city;
    const th = Object.assign({}, base, def.theme);
    const sky = def.theme.skyDay || base.skyDay;
    if(sky && sky.clone) th.skyDay = sky.clone();   // لا تشارك كائن Color بين الثيمات
    THEMES[key] = th;
  }

  /* 2) الميتاداتا: استبدال في المكان لا تكرار */
  const theme = THEMES[key];
  const entry = {
    key,
    name: def.name || (theme && theme.name) || key,
    category: WORLD_CATEGORIES.some(c=>c.id===def.category) ? def.category : 'city',
    icon: def.icon || '🌍',
    tag: def.tag || (def.tags||[]).join(' • ') || 'عالم مفتوح',
    tags: def.tags || [],
    desc: def.desc || '',
    order: def.order ?? 100,
    space: def.space != null ? !!def.space : !!(theme && theme.space),
    hidden: !!def.hidden,
    available: def.available !== false,
    meta: def.meta || {},
  };
  const i = WORLD_LIST.findIndex(w=>w.key===key);
  if(i>=0) WORLD_LIST[i] = entry; else WORLD_LIST.push(entry);
  WORLD_LIST.sort((a,b)=>a.order-b.order);
  WORLD_BY_KEY.set(key, entry);
  return entry;   // ملاحظة: النسخة القديمة كانت ترجع def.key
}
window.registerWorld = registerWorld;
```

> **اختياري:** إن كنت تفضّل عدم استبدال المصفوفة الحالية، أضف هذين السطرين بعد `registerWorld` لترقية العناصر القديمة بأمان
> (تبقى الميتاداتا الافتراضية بسيطة):
> ```js
> for(const w of WORLD_LIST.slice()) registerWorld({ ...w, meta:{...(w.meta||{}), virtual:w.key==='random'||w.key==='custom'} });
> ```

### 3.3 إضافة عالم جديد بسطر واحد

```js
/* عالم فضائي جديد — يظهر فورًا في تبويب «فضاء» وتُبنى له بوابات سفر تلقائيًا
   لأن base:'galaxy' يرث space:true */
registerWorld({
  key:'nebula', name:'سديم الفجر', category:'space', icon:'🌫️', order:34,
  tags:['فضاء','سديم'], desc:'سحابة بنفسجية تسبح فيها جزر نجمية.',
  base:'galaxy',
  theme:{ name:'سديم الفجر', skyDay:new THREE.Color(0x120a2a), ground:0x101020,
          fogNear:80, fogFar:420, traffic:8, trees:0, creatures:12 },
});

/* مدينة مطيرة */
registerWorld({
  key:'rainCity', name:'مدينة المطر', category:'city', icon:'🌧️', order:13,
  tags:['ليل','مطر'], desc:'شوارع مبلّلة بضوء النيون.',
  base:'night',
  theme:{ name:'مدينة المطر', startHour:20.5, ground:0x1f2a33, road:0x1a2230 },
});
```

بهذا يظهر العالم تلقائيًا في المبدّل، ويعمل عبر `travelTo`, وتحفظ أفضل نتيجة لكل مفتاح عبر `bestKey()` الحالي.
لا حاجة لأي HTML إضافي.

### 3.4 التوافق الخلفي

- عناصر `WORLD_LIST` الجديدة تحتفظ بـ`tag` و`space`، لذا أي كود قديم يقرأهما يعمل.
- `window.registerWorld` يبقى موجودًا.
- ⚠️ **تغيير سلوكي دقيق:** `registerWorld` القديمة كانت ترجع `def.key` (نص). الجديدة ترجع `entry` (كائن).
  أي كود خارجي يعتمد على القيمة المرجعة نصًا يجب تعديله (`return entry.key` عند الحاجة).
- ⚠️ لا تُبقِ `openWorldMenu` القديمة مع القائمة الجديدة: القديمة تستدعي `playWorld(w.key)` لكل عنصر،
  وعنصرا `random` و`custom` ليس لهما ثيم ثابت → `THEMES['random']` غير معرّف. استبدل الاثنين معًا (الخطوة 14).

---

## 4) مبدّل العوالم v2 (World Switcher)

### 4.1 التصميم والتفاعل

- **5 تبويبات** مطابقة لـ`WORLD_CATEGORIES`: مدن، طبيعة، فضاء، عشوائي، أنشئ عالمك.
- بطاقات شبكية: أيقونة، اسم، وصف، شرائح، أفضل نتيجة، شارة «الآن» للعالم الحالي.
- تبويب **عشوائي**: حقل بذرة اختياري + بطاقة المولّد. نفس البذرة تعيد نفس العالم (البذور مدعومة أصلًا في `randomWorldConfig`).
- تبويب **أنشئ عالمك**: زر يفتح `#createMenu` الموجود + بطاقة «آخر عالم صنعته» إن وُجد `state.customCfg`.
- يبقى `#worldMenu` و`#worldGrid` و`#btnWorldRandom/#btnWorldCreate/#btnWorldClose` بنفس الـIDs لتقليل مخاطر الدمج.
- الإغلاق واعٍ بالمصدر: فُتح من قائمة الإيقاف → يعود لقائمة الإيقاف؛ فُتح من اللعب → يستأنف اللعب.

### 4.2 HTML — استبدل محتوى `#worldMenu` (سطور 573–584)

```html
<div class="overlay" id="worldMenu" hidden>
  <div class="modal wide worldHub" role="dialog" aria-modal="true" aria-label="اختر عالمك">
    <div class="wsHead">
      <div>
        <h2>اختر عالمك</h2>
        <p>انتقل فورًا بين العوالم دون مغادرة اللعب — مدن وطبيعة وفضاء وعشوائي أو اصنع عالمك.</p>
      </div>
      <button type="button" class="wsX" id="btnWorldX" title="إغلاق">✕</button>
    </div>

    <div class="wsTabs" id="wsTabs" role="tablist">
      <button type="button" class="wsTab active" data-world-cat="city"   role="tab">🏙 مدن</button>
      <button type="button" class="wsTab"        data-world-cat="nature" role="tab">🌴 طبيعة</button>
      <button type="button" class="wsTab"        data-world-cat="space"  role="tab">🪐 فضاء</button>
      <button type="button" class="wsTab"        data-world-cat="random" role="tab">🎲 عشوائي</button>
      <button type="button" class="wsTab"        data-world-cat="create" role="tab">🛠 أنشئ عالمك</button>
    </div>

    <div id="worldGrid"></div>

    <div class="wsFoot">
      <button class="btn btnGold"  id="btnWorldRandom">🎲 ولّد عالمًا عشوائيًا</button>
      <button class="btn btnGhost" id="btnWorldCreate">🛠 أنشئ عالمك</button>
      <button class="btn btnGhost" id="btnWorldClose">إغلاق</button>
    </div>
  </div>
</div>
```

> أزرار الشريط العلوي وقائمة الإيقاف **موجودة ولا تتغير**:
> `#btnWorlds` (سطر 500) و`#btnPauseWorlds` (سطر 556).

### 4.3 CSS — أضف قبل `</style>` (سطر ~309)

```css
/* ===== World Switcher v2 (وكيل 3) ===== */
.worldHub{display:flex;flex-direction:column;gap:14px;padding:26px 24px 20px}
.wsHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.wsHead h2{margin:0;font-size:1.55rem}
.wsHead p{margin:4px 0 0;font-size:.86rem;line-height:1.7}
.wsX{flex:none;width:38px;height:38px;border-radius:12px;border:1px solid var(--line);
  background:rgba(8,13,25,.78);color:#fff;font-weight:900;font-size:1rem;transition:.2s}
.wsX:hover{background:rgba(255,255,255,.16)}
.wsTabs{display:flex;gap:8px;flex-wrap:wrap}
.wsTab{border:1px solid var(--line);background:rgba(255,255,255,.05);color:#dbe5fb;border-radius:999px;
  padding:8px 15px;font-family:inherit;font-weight:900;font-size:.84rem;transition:.2s}
.wsTab:hover{background:rgba(255,255,255,.13)}
.wsTab.active{background:linear-gradient(135deg,var(--gold2),var(--gold));color:#241300;
  border-color:transparent;box-shadow:0 8px 20px -8px rgba(245,185,66,.6)}
#worldGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:11px;
  max-height:46vh;overflow:auto;padding:4px;scrollbar-width:thin}
.wsCard{position:relative;display:flex;flex-direction:column;gap:7px;text-align:right;
  font-family:inherit;color:var(--txt);cursor:pointer;
  background:linear-gradient(150deg,rgba(255,255,255,.09),rgba(255,255,255,.03));
  border:1px solid var(--line);border-radius:16px;padding:13px 14px;
  transition:transform .2s,border-color .2s,box-shadow .2s}
.wsCard:hover{transform:translateY(-3px);border-color:rgba(245,185,66,.55)}
.wsCard.current{border-color:var(--cyan);box-shadow:0 0 0 1px var(--cyan),0 16px 34px -16px rgba(34,211,238,.55)}
.wsCard[disabled]{opacity:.5;cursor:not-allowed;transform:none}
.wsIco{font-size:1.55rem;line-height:1}
.wsCard b{font-size:.95rem;font-weight:900}
.wsCard small{color:var(--muted);font-weight:700;font-size:.73rem;line-height:1.55;min-height:2.2em}
.wsCard .wsTags{display:flex;gap:5px;flex-wrap:wrap}
.wsCard .wsTags i{font-style:normal;font-size:.6rem;font-weight:800;background:rgba(255,255,255,.08);
  border:1px solid var(--line);border-radius:999px;padding:2px 8px;color:#cfdcf7}
.wsRow{display:flex;align-items:center;gap:8px;margin-top:auto;padding-top:4px}
.wsBest{font-size:.66rem;color:var(--muted);font-weight:800}
.wsBest b{color:var(--gold2)}
.wsGo{margin-inline-start:auto;font-size:.72rem;font-weight:900;color:#241300;
  background:linear-gradient(135deg,var(--gold2),var(--gold));border-radius:9px;padding:5px 11px}
.wsNow{position:absolute;top:10px;inset-inline-end:10px;font-size:.58rem;font-weight:900;
  padding:3px 8px;border-radius:999px;background:rgba(34,211,238,.16);
  border:1px solid rgba(34,211,238,.5);color:#7ff3ff}
.wsSeedRow{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap}
.wsSeed{flex:1;min-width:180px;background:rgba(8,13,25,.85);border:1px solid var(--line);
  border-radius:11px;color:#fff;padding:10px 12px;font-family:inherit;font-weight:700;font-size:.84rem}
.wsSeedGo{flex:none}
.wsCardCta{border-style:dashed;border-color:rgba(245,185,66,.5)}
.wsFoot{display:flex;gap:9px;flex-wrap:wrap}
.wsFoot .btn{padding:11px 18px;font-size:.9rem}
@media(max-width:640px){
  .worldHub{padding:18px 14px}
  #worldGrid{grid-template-columns:1fr 1fr;max-height:42vh}
  .wsHead h2{font-size:1.2rem}
  .wsTab{font-size:.76rem;padding:7px 11px}
  .wsFoot .btn{flex:1;justify-content:center}
}
```

### 4.4 JS — استبدل `openWorldMenu` و`closeWorldMenu` (سطور 3540–3561)

```js
/* ---------------- World Switcher v2 ---------------- */
const wsState = { cat:'city', origin:'game' };

function wsTabsUI(){
  for(const t of $$('.wsTab')) t.classList.toggle('active', t.dataset.worldCat===wsState.cat);
}

function worldCardHTML(w){
  const cur = state.themeKey===w.key;
  const virtual = !!(w.meta && w.meta.virtual);
  const best = virtual ? '' : `<span class="wsBest">أفضل <b>${getBest(w.key)}</b></span>`;
  const tags = ((w.tags && w.tags.length) ? w.tags : [w.tag]).filter(Boolean)
    .map(t=>`<i>${escWorld(t)}</i>`).join('');
  return `<button type="button" class="wsCard${cur?' current':''}" data-world-go="${escWorld(w.key)}" ${w.available===false?'disabled':''}>
    <span class="wsIco">${w.icon||'🌍'}</span>
    ${cur?'<span class="wsNow">الآن</span>':''}
    <b>${escWorld(w.name)}</b>
    <small>${escWorld(w.desc || w.tag)}</small>
    <span class="wsTags">${tags}</span>
    <span class="wsRow">${best}<span class="wsGo">${cur?'أعد البدء':'انتقل ←'}</span></span>
  </button>`;
}

function renderWorldMenu(){
  const grid = $('#worldGrid'); if(!grid) return;
  wsTabsUI();
  const cat = wsState.cat;
  let html = '';
  if(cat==='random'){
    html = `<div class="wsSeedRow">
      <input id="wsSeedInput" class="wsSeed" maxlength="32" placeholder="بذرة اختيارية — نفس البذرة = نفس العالم">
      <button type="button" class="btn btnGold wsSeedGo" data-world-random>🎲 ولّد وادخل</button>
    </div>`;
    const w = worldMeta('random'); if(w) html += worldCardHTML(w);
  }else if(cat==='create'){
    html = `<button type="button" class="wsCard wsCardCta" data-world-open="create">
      <span class="wsIco">🛠</span><b>أنشئ عالمك</b>
      <small>بيئة ووقت وكثافة ومرور وجواهر وشخصية — كل شيء بيدك.</small>
      <span class="wsRow"><span class="wsGo">افتح المنشئ ←</span></span>
    </button>`;
    const cfg = state.customCfg;
    if(cfg) html += `<button type="button" class="wsCard" data-world-go="custom">
      <span class="wsIco">✨</span><b>${escWorld(cfg.name || 'عالمك الأخير')}</b>
      <small>بذرة: ${escWorld(cfg.seed || '—')}</small>
      <span class="wsRow"><span class="wsGo">أعد اللعب ←</span></span>
    </button>`;
  }else{
    html = worldsByCategory(cat).map(worldCardHTML).join('');
  }
  grid.innerHTML = html;
}

function openWorldMenu(){
  if(state.traveling) return;
  if(state.mode!=='game' && state.mode!=='paused') return;
  const fromPause = state.mode==='paused' && !$('#pauseMenu').hidden;
  wsState.origin = state.mode==='game' ? 'game' : (fromPause ? 'pause' : 'overlay');
  if(state.mode==='game') state.mode='paused';
  $('#pauseMenu').hidden = true;
  $('#winMenu').hidden = true;
  const cur = worldMeta(state.themeKey);
  wsState.cat = cur ? cur.category : 'city';
  $('#worldMenu').hidden = false;
  renderWorldMenu();
  AudioSys.click();
}

function closeWorldMenu(){
  $('#worldMenu').hidden = true;
  if(state.traveling) return;
  if(wsState.origin==='pause'){
    $('#pauseMenu').hidden = false;
    state.mode = 'paused';
  }else{
    pauseGame(false);
  }
  AudioSys.click();
}
```

### 4.5 ربط الأحداث — استبدل/أضف في سطور 3609–3616

```js
$('#btnWorlds').addEventListener('click',openWorldMenu);
$('#btnPauseWorlds').addEventListener('click',openWorldMenu);
$('#btnWorldClose').addEventListener('click',closeWorldMenu);
$('#btnWorldX').addEventListener('click',closeWorldMenu);
$('#worldMenu').addEventListener('click',e=>{ if(e.target.id==='worldMenu') closeWorldMenu(); });
$('#wsTabs').addEventListener('click',e=>{
  const t = e.target.closest('[data-world-cat]'); if(!t) return;
  wsState.cat = t.dataset.worldCat; renderWorldMenu(); AudioSys.click();
});
$('#worldGrid').addEventListener('click',e=>{
  const go = e.target.closest('[data-world-go]');
  if(go){ $('#worldMenu').hidden=true; travelTo(go.dataset.worldGo); return; }
  const open = e.target.closest('[data-world-open]');
  if(open){ $('#worldMenu').hidden=true; openCreateMenu(); return; }
  if(e.target.closest('[data-world-random]')) startRandomWorld();
});
function startRandomWorld(){
  const seedEl = $('#wsSeedInput');
  const seed = seedEl ? seedEl.value.trim() : '';
  $('#worldMenu').hidden = true;
  travelTo('custom',{ cfg: randomWorldConfig(seed || undefined) });
}
$('#btnWorldRandom').addEventListener('click',startRandomWorld);
$('#btnWorldCreate').addEventListener('click',()=>{ $('#worldMenu').hidden=true; openCreateMenu(); });
```

> احذف المستمعين القديمين المكررين لـ`#btnWorldRandom` و`#btnWorldCreate` و`#btnWorldClose` إن أبقيت السطر القديم
> (سطر 3611) وإلا نُفّذ الإجراء مرتين. الأفضل استبدال الكتلة كاملة.

---

## 5) `travelTo(key)` والانتقال الناعم

### 5.1 الفكرة

1. حماية `state.traveling` تمنع بناءين متداخلين (نقرتان سريعتان، أو `E` على بوابة أثناء فتح المبدّل).
2. طبقة `#warp` فوق كل شيء (`z-index:90` فوق `loading` ‏60 و`gameUI` ‏10) تعرض وميض انتقال.
3. الأنيميشن `transform/opacity` فقط، فيستمر بسلاسة على الـcompositor حتى أثناء `buildWorld` المتزامن.
4. بعد `playWorld` تُضاف `out` ثم تُخفى الطبقة، ويوضع `portalCooldown` فلا تعيد البوابة التفعيل فور الوصول.
5. المفاتيح الافتراضية: `random` و`custom` يمرّان عبر `playWorld('custom', cfg)` الموجود أصلًا؛ أي مفتاح آخر عبر `playWorld(key)`.

### 5.2 HTML — أضف بعد `#createMenu` (سطر ~626)

```html
<!-- ===== انتقال السفر (وكيل 3) ===== -->
<div id="warp" hidden>
  <div class="warpStreaks"></div>
  <div id="warpTxt">جارٍ الانتقال…</div>
</div>
```

### 5.3 CSS — أضف مع كتلة §4.3

```css
/* ===== انتقال السفر ===== */
#warp{position:fixed;inset:0;z-index:90;display:grid;place-items:center;pointer-events:none;
  opacity:0;transition:opacity .45s ease}
#warp.on{opacity:1}
#warp.on.out{opacity:0}
#warp::before{content:'';position:absolute;inset:-25%;transform:scale(.15);opacity:0;
  background:radial-gradient(circle at 50% 50%,#fff 0%,rgba(159,243,255,.95) 10%,
    rgba(34,211,238,.55) 28%,rgba(9,14,28,.92) 56%,#05070f 82%)}
#warp.on::before{animation:warpJump .85s cubic-bezier(.55,0,.3,1) forwards}
@keyframes warpJump{0%{transform:scale(.15);opacity:0}30%{opacity:1}100%{transform:scale(2.6);opacity:.99}}
.warpStreaks{position:absolute;inset:0;opacity:0;transition:opacity .3s;
  background:repeating-conic-gradient(from 0deg at 50% 50%,transparent 0 5deg,
    rgba(255,255,255,.18) 5deg 5.6deg,transparent 5.6deg 11deg);
  -webkit-mask:radial-gradient(circle at 50% 50%,transparent 16%,#000 60%);
  mask:radial-gradient(circle at 50% 50%,transparent 16%,#000 60%);
  animation:warpSpin 1.1s linear infinite}
#warp.on .warpStreaks{opacity:1}
@keyframes warpSpin{to{transform:rotate(360deg)}}
#warpTxt{position:relative;z-index:1;font-weight:900;font-size:1.15rem;color:#fff;
  text-shadow:0 4px 24px rgba(0,0,0,.75);text-align:center;padding:0 18px}
@media (prefers-reduced-motion: reduce){
  #warp.on::before{animation:none;transform:scale(1.2);opacity:.99}
  .warpStreaks{animation:none}
}
```

### 5.4 JS — استبدل `travelTo` (سطور 3365–3369)

```js
const wait = ms => new Promise(r=>setTimeout(r,ms));
let _warpTimer = null;

async function travelTo(key, opts={}){
  if(state.traveling) return;
  key = key || state.themeKey;

  if(key==='create'){ openCreateMenu(); return; }
  if(key==='custom' && !opts.cfg && !state.customCfg){ openCreateMenu(); return; }
  if(key!=='custom' && key!=='random' && !THEMES[key]){ showToast('هذا العالم غير متاح بعد'); return; }

  const meta = worldMeta(key);
  const destName = opts.cfg ? (opts.cfg.name || 'عالمك')
    : (meta ? meta.name : (THEMES[key] ? THEMES[key].name : key));

  state.traveling = true;
  $('#pauseMenu').hidden = true;
  $('#winMenu').hidden = true;

  const warp = $('#warp');
  if(warp){
    $('#warpTxt').textContent = 'السفر إلى ' + destName + '…';
    warp.hidden = false;
    warp.classList.remove('out');
    requestAnimationFrame(()=>warp.classList.add('on'));
  }
  try{ AudioSys.ensure(); AudioSys.tone(140,.55,'sawtooth',.06,0,720); }catch(e){}

  await wait(380);   // منتصف الأنيميشن قبل البناء المتزامن

  try{
    if(opts.cfg)          await playWorld('custom', opts.cfg);
    else if(key==='custom') await playWorld('custom', state.customCfg);
    else if(key==='random') await playWorld('custom', randomWorldConfig());
    else                    await playWorld(key);
  } finally {
    state.portalCooldown = 2.5;
    if(warp){
      warp.classList.add('out');
      clearTimeout(_warpTimer);
      _warpTimer = setTimeout(()=>{
        warp.classList.remove('on','out');
        warp.hidden = true;
        state.traveling = false;
      }, 480);
    }else{
      state.traveling = false;
    }
  }
}
```

> **لماذا لا نحتاج تعديل `playWorld`؟** لأنه يدعم أصلًا `cfg` (عوالم مخصصة) و`state.forceRebuild`
> و`state.worldSeed`، ويخفي `#worldMenu` و`#createMenu` و`#pauseMenu` بنفسه.
> لا تكرر منطق البناء داخل `travelTo` — الاستدعاء فقط.

### 5.5 ربط المنشئ بالانتقال (اختياري لكنه متسق)

في `startCreatedWorld()` و`#btnCreateRandom` استبدل `playWorld(...)` المباشر بـ:

```js
// بدلًا من:  state.forceRebuild=true; playWorld('custom',cfg);
travelTo('custom',{ cfg });
// وبدلًا من:  playWorld('custom',randomWorldConfig());
startRandomWorld(); // أو: travelTo('custom',{ cfg: randomWorldConfig() });
```

`playWorld` مع `cfg` يعيد البناء دائمًا (شرط `!cfg` في `sameTheme`)، فـ`forceRebuild` غير لازم هنا.

---

## 6) البوابة الفضائية بين المجرة والكواكب

### 6.1 الوضع الحالي والمشكلات

الموجود: حلقات + قرص أرضي حول نقطة الظهور، `updatePortals` يحرّك الحلقة وينبض الانبعاث،
و`updatePlayerFoot` يلتقط `nearestPortal` ضمن 4.6 م، و`E`/`#tAction` يستدعيان `travelTo`.

| المشكلة | الأثر | الإصلاح في هذه الوثيقة |
|---|---|---|
| `state.nearestPortal` لا يُمسح عند ركوب السيارة | ضغط `E` للخروج من السيارة قرب بوابة قديمة → سفر بدل خروج | مسحه في `toggleCar` + شرط `!state.currentCar` |
| نص اللمس «اضغط زر سيارة للسفر» | إرشاد خاطئ | «اضغط زر سافر» + تغيير نص `#tAction` |
| لا تهدئة بعد الوصول | إعادة تفعيل فورية محتملة | `portalCooldown` في `travelTo` و`updatePortals` |
| في عالم كوكب بوابة تعود لنفس الكوكب | سفر دائري بلا معنى | الكوكب → المجرة فقط |
| `travelTo` بلا انتقال | وميض شاشة أبيض/قفزة | طبقة `#warp` من §5 |
| بوابات بصرية بسيطة | لا تُرى من بعيد ولا تبدو «بوابة» | حلقة ثانية + قرص دوّار + شعاع ضوئي + جزيئات مدارية |

### 6.2 إنشاء البوابة — استبدل كتلة `buildWorld` (سطور 2627–2645)

```js
  /* ----- بوابات السفر بين المجرة والكواكب (وكيل 3) ----- */
  if(theme.space){
    const dests = themeKey==='galaxy'
      ? [['planet','كوكب الغيوم'],['planet_ice','كوكب الجليد'],['planet_lava','كوكب الحمم']]
      : [['galaxy','مجرة النجوم']];   // من أي كوكب: عودة للمجرة فقط (لا بوابة للكوكب نفسه)
    const ringGeo  = new THREE.TorusGeometry(2.7,0.3,14,44);
    const ring2Geo = new THREE.TorusGeometry(2.15,0.09,8,44);
    const discGeo  = new THREE.CircleGeometry(2.4,36);
    const padGeo   = new THREE.CircleGeometry(3.6,28);
    dests.forEach((dst,i)=>{
      const ang=(i/Math.max(1,dests.length))*Math.PI*2+0.6;
      const x=theme.spawn[0]+Math.cos(ang)*16, z=theme.spawn[1]+Math.sin(ang)*16;
      const gy=groundY(x,z);
      const gate=new THREE.Group(); gate.position.set(x,gy,z); scene.add(gate);

      const padMat=new THREE.MeshBasicMaterial({color:0x22d3ee,transparent:true,opacity:0.25,
        blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
      const pad=new THREE.Mesh(padGeo,padMat); pad.rotation.x=-Math.PI/2; pad.position.y=0.08; gate.add(pad);

      const mat=new THREE.MeshStandardMaterial({color:0x22d3ee,emissive:0x22d3ee,emissiveIntensity:2.2,
        metalness:0.6,roughness:0.2});
      const ring=new THREE.Mesh(ringGeo,mat); ring.position.y=3; ring.rotation.y=ang; ring.castShadow=true; gate.add(ring);

      const ring2=new THREE.Mesh(ring2Geo,new THREE.MeshBasicMaterial({color:0x9ff3ff,transparent:true,opacity:0.7}));
      ring2.position.y=3; ring2.rotation.y=ang; gate.add(ring2);

      const disc=new THREE.Mesh(discGeo,new THREE.MeshBasicMaterial({color:0x22d3ee,transparent:true,
        opacity:0.16,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
      disc.position.y=3; disc.rotation.y=ang; gate.add(disc);

      const beamGeo=new THREE.CylinderGeometry(0.6,0.6,44,10,1,true); beamGeo.translate(0,22,0);
      const beam=new THREE.Mesh(beamGeo,new THREE.MeshBasicMaterial({color:0x22d3ee,transparent:true,
        opacity:0.09,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
      gate.add(beam);

      const n=26, pArr=new Float32Array(n*3);
      const pGeo=new THREE.BufferGeometry(); pGeo.setAttribute('position',new THREE.BufferAttribute(pArr,3));
      const parts=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xaef6ff,size:1.5,transparent:true,
        opacity:0.9,blending:THREE.AdditiveBlending,depthWrite:false}));
      gate.add(parts);

      state.portals.push({group:gate,mesh:ring,ring2,disc,beam,parts,pArr,pad,
        x,z,target:dst[0],name:dst[1],phase:rand(0,6)});
    });
  }
```

### 6.3 تحديث البوابة — استبدل `updatePortals` (سطور 1666–1673)

```js
function updatePortals(dt){
  if(state.portalCooldown>0) state.portalCooldown=Math.max(0,state.portalCooldown-dt);
  if(!state.portals) return;
  const t=state.elapsed;
  for(const pt of state.portals){
    pt.phase+=dt;
    if(pt.mesh){
      pt.mesh.rotation.z+=dt*0.9;
      pt.mesh.material.emissiveIntensity=2+Math.sin(t*3+pt.phase)*1.1;
    }
    if(pt.ring2) pt.ring2.rotation.z-=dt*1.6;
    if(pt.disc){ pt.disc.material.opacity=0.13+Math.sin(t*2.6+pt.phase)*0.07; pt.disc.rotation.z+=dt*0.5; }
    if(pt.pad)  pt.pad.material.opacity=0.2+Math.sin(t*2.4+pt.phase)*0.1;
    if(pt.beam) pt.beam.material.opacity=0.07+Math.sin(t*1.7+pt.phase)*0.03;
    if(pt.parts&&pt.pArr){
      const n=pt.pArr.length/3;
      for(let i=0;i<n;i++){
        const a=t*(0.7+i*0.02)+i*2.4;
        const r=2.1+Math.sin(t*1.4+i)*0.65;
        pt.pArr[i*3]  =Math.cos(a)*r;
        pt.pArr[i*3+1]=3+Math.sin(t*1.9+i*1.3)*1.2;
        pt.pArr[i*3+2]=Math.sin(a)*r;
      }
      pt.parts.geometry.attributes.position.needsUpdate=true;
    }
  }
}
```

> `animate()` يستدعي `updatePortals(dt)` أصلًا (سطر 3672) داخل كتلة `state.mode!=='paused'` — لا تعديل مطلوب هناك.

### 6.4 الالتقاط والتفعيل — تعديلات دقيقة

**أ) إعادة ضبط العدّاد عند بناء عالم** — سطر 2112:

```diff
-  state.spaceBodies=[]; state.portals=[]; state.nearestPortal=null;
+  state.spaceBodies=[]; state.portals=[]; state.nearestPortal=null; state.portalCooldown=0;
```

**ب) شرط التهدئة في `updatePlayerFoot`** (سطور 2939–2945):

```diff
   state.nearestPortal=null; let pbest=4.6;
-  if(state.portals) for(const pt of state.portals){
+  if(state.portals && !(state.portalCooldown>0)) for(const pt of state.portals){
     const d=Math.hypot(P.pos.x-pt.x,P.pos.z-pt.z);
     if(d<pbest){ pbest=d; state.nearestPortal=pt; }
   }
   updatePrompt();
```

**ج) مسح المرجع القديم عند ركوب سيارة** — في `toggleCar`، فرع `if(state.nearestCar)`:

```diff
   if(state.nearestCar){
     const car=state.nearestCar;
     state.currentCar=car;
+    state.nearestPortal=null;
     car._wasTraffic=car.isTraffic;
```

**د) حراسة في `keydown`** — سطر 3438:

```diff
-    if(e.code==='KeyE'&&!e.repeat){ if(state.nearestPortal) travelTo(state.nearestPortal.target); else toggleCar(); }
+    if(e.code==='KeyE'&&!e.repeat){ if(state.nearestPortal && !state.currentCar) travelTo(state.nearestPortal.target); else toggleCar(); }
```

**هـ) حراسة زر اللمس `#tAction`** (سطور 3524–3530):

```diff
-  if(state.nearestPortal) travelTo(state.nearestPortal.target);
+  if(state.nearestPortal && !state.currentCar) travelTo(state.nearestPortal.target);
   else if(state.currentCar||state.nearestCar) toggleCar();
   else { state.keys['Space']=true; setTimeout(()=>state.keys['Space']=false,160); }
```

**و) تلميح اللمس ونص الزر** — سطر 3057 وما بعده:

```diff
-      pr.innerHTML = isTouch ? 'اضغط زر «سيارة» للسفر إلى '+state.nearestPortal.name : '<kbd>E</kbd>السفر إلى '+state.nearestPortal.name;
+      pr.innerHTML = isTouch ? 'اضغط زر «سافر» للانتقال إلى '+state.nearestPortal.name : '<kbd>E</kbd>السفر إلى '+state.nearestPortal.name;
+      const ta=$('#tAction'); if(ta) ta.textContent='سافر';
     }
     state._promptCar=null;
     if(pr.hidden)pr.hidden=false;
     return;
   }
   state._promptPortal=null;
+  { const ta=$('#tAction'); if(ta && ta.textContent==='سافر') ta.textContent = state.currentCar?'خروج':'سيارة'; }
   if(state.nearestCar){
```

### 6.5 علامة البوابة على الخريطة المصغرة (اختياري)

داخل `drawMinimap` بعد رسم الجواهر (ابحث عن حلقة `for(const g of state.gems)`):

```js
  // بوابات السفر الفضائي
  if(state.portals) for(const pt of state.portals){
    mmCtx.fillStyle='#22d3ee';
    mmCtx.beginPath(); mmCtx.arc(X(pt.x), Z(pt.z), 4, 0, 7); mmCtx.fill();
    mmCtx.strokeStyle='#fff'; mmCtx.lineWidth=1.2; mmCtx.stroke();
  }
```

---

## 7) تحذيرات الدمج

1. **أرقام الأسطر تتحرك مع كل دمج وكيل آخر.** اعتمد أسماء الدوال والـIDs؛ خذ نسخة احتياطية من `index.html` قبل الدمج.
2. **لا تستبدل `WORLD_LIST` استبدالًا أعمى** إن كان وكيل آخر قد أضاف عوالم بين قراءتي والدمج: قارن العناصر، وأعد تسجيل العوالم الجديدة بـ`registerWorld`.
3. **`registerWorld` تغيّرت قيمة إرجاعها** من `def.key` إلى كائن `entry`. راجع أي استدعاء خارجي.
4. **`#worldMenu` يجب أن يبقى بنفس الـID** لأن `playWorld` و`exitToMenu` يخفونه صراحة.
5. **لا تدمج القائمة الجديدة مع `openWorldMenu` القديمة**: عناصر `random/custom` بلا ثيم، والقديمة تستدعي `playWorld(w.key)` مباشرة → `THEMES['random']` غير معرّف.
6. **Escape:** بدون معالجة الطبقات، الضغط على Esc والنافذة مفتوحة يستدعي `pauseGame(false)` فيستأنف اللعب خلف النافذة. أضف في بداية مستمع `keydown`:
   ```js
   if(e.code==='Escape'){
     if(!$('#worldMenu').hidden){ e.preventDefault(); closeWorldMenu(); return; }
     if(!$('#createMenu').hidden){ e.preventDefault(); closeCreateMenu(); return; }
   }
   ```
7. **`closeWorldMenu` واعية بالمصدر:** بدون `wsState.origin` ستقفز من قائمة الإيقاف إلى اللعب مباشرة بدل العودة للقائمة.
8. **حماية `state.traveling` ضرورية:** بدونها نقرتان سريعتان (أو سفر من البوابة + فتح المبدّل) تبدأ `buildWorld` مرتين متداخلتين وتستبدل `state.scene` أثناء البناء.
9. **`state.portalCooldown` يُصفّر في `buildWorld`** (patch §6.4-أ). إن نسيته، يأتي أول انتقال بعوّام قديم أو لا يعمل أبدًا.
10. **امسح `nearestPortal` عند ركوب السيارة**، وإلا ضغط `E` للخروج سافر بك بدلًا من إخراجك.
11. **`#warp` يجب أن يكون فوق الجميع** (`z-index:90` مقابل `60` للـoverlays و`10` لـ`gameUI`).
12. **لا تستخدم في أنيميشن الانتقال خصائص تُعيد التدفق** (`width/height/filter` الثقيل): الحفاظ على `transform/opacity` فقط هو ما يجعل الحركة تستمر أثناء `buildWorld` المتزامن.
13. **`playWorld` يصفّر `state.worldSeed` تلقائيًا للثيمات العادية** (الفرع `else`). لا تُعِد ضبطه بعده.
14. **عوالم `custom`:** عند تمرير `cfg` يتجاوز `playWorld` شرط `sameTheme` ويبني دائمًا. لا تحتاج `state.forceRebuild` (لكنه غير ضار).
15. **`THEMES.custom` كائن واحد يتغيّر في مكانه.** بطاقة «آخر عالم» في المبدّل تعرض `state.customCfg.name` المحفوظ، لا `THEMES.custom.name` بعد بناء عالم آخر.
16. **`registerWorld` مع `theme` يدمج سطحيًا** (`Object.assign`): المصفوفات مثل `facadePalettes` و`shirt` تبقى مشتركة بالمرجع مع الثيم الأساسي. لا تعدّلها في المكان (`THEMES[key].facadePalettes.push(...)`) وإلا تلوّثت عوالم أخرى؛ استنسخ عند الحاجة.
17. **`skyDay` يجب أن يبقى `THREE.Color`** لأن `updateSky` يستخدم `.copy()` و`.getHex()`؛ `registerWorld` ينسخه بـ`clone()` إن كان Color.
18. **`#worldGrid` يستخدم `innerHTML`** مع أسماء قد تأتي من إدخال المستخدم (اسم العالم المخصص، البذرة). استخدم `escWorld` كما في الكود أعلاه لتجنب حقن HTML.
19. **الشريط العلوي مزدحم أصلًا** على الموبايل (`flex-wrap` عند 640px). زر `#btnWorlds` موجود؛ لا تضف زرًا آخر للعوالم.
20. **`WORLD_BY_KEY` يصبح قديمًا** إذا دفعت مباشرة إلى `WORLD_LIST` بعد التهيئة. استخدم `registerWorld` دائمًا.
21. **دمج جزئي:** أبقِ `#btnWorldRandom/#btnWorldCreate/#btnWorldClose` إن كنت ستؤجل جزءًا من الكود؛ لكن احذف الربط القديم المكرر لأن كل زر سيُنفّذ مرتين.
22. **البوابة في `buildWorld` تعتمد `rand()`** الذي قد يكون مبذورًا في العوالم المخصصة (`worldSeed`)؛ هذا مقصود لتكرار نفس العالم. لا تستدعِ `Math.random` بدلًا منه.
23. **`state.portals` تُصفّر في `buildWorld`**؛ لا تحتفظ بمراجع قديمة من عالم سابق (مثلًا في `state.nearestPortal`) بعد إعادة البناء.
24. **الاختبار على الموبايل:** `body.touch` يخفي `.hudPill` ويغيّر أحجام الأزرار. تأكد أن تبويبات المبدّل قابلة للتمرير ولا تفيض أفقيًا عند عرض 360px.

---

## 8) قائمة اختبار QA

**المبدّل:**
- [ ] فتح من `#btnWorlds` أثناء اللعب → إغلاق → يستأنف اللعب.
- [ ] فتح من `#btnPauseWorlds` → إغلاق → تعود قائمة الإيقاف.
- [ ] الضغط على Esc والنافذة مفتوحة يغلقها فقط (لا يستأنف خلفها).
- [ ] كل تبويب يعرض عوالمه الصحيحة، وشارة «الآن» على العالم الحالي.
- [ ] بطاقة عالم `available:false` معطّلة ولا تُطلق انتقالًا.
- [ ] أفضل نتيجة تظهر لكل عالم وتتطابق مع `owg_best_<key>`.
- [ ] النقر خارج النافذة (على `.overlay`) يغلقها.

**الانتقال:**
- [ ] من مدينة النهار إلى النيون: تغيّر الاسم في HUD، وظهر وميض الانتقال، ولا تتجمد الشاشة.
- [ ] أثناء الانتقال، النقر المتكرر لا يبدأ انتقالًا ثانيًا.
- [ ] `عشوائي` بنفس البذرة مرتين يعطي نفس العالم (اسم/بذرة/تضاريس).
- [ ] العودة من عالم مخصص إلى عالم ثابت تصفّر `state.worldSeed` (تحقق من الكونسول).
- [ ] الضغط على بطاقة العالم الحالي يعيد ضبط الجولة (نقاط 0، جواهر كاملة) دون كسر.

**البوابة الفضائية:**
- [ ] في «مجرة النجوم»: 3 بوابات حول الظهور، ولكل واحدة وجهة صحيحة.
- [ ] في أي كوكب: بوابة واحدة تعود للمجرة.
- [ ] الاقتراب < 4.6م يظهر `#prompt` بالنص الصحيح، وعلى اللمس «سافر» ويتغير زر `#tAction`.
- [ ] `E` أو زر اللمس ينقل مع وميض، ثم لا تعمل البوابة فورًا (تهدئة).
- [ ] ركوب سيارة قرب بوابة ثم `E` → يخرج من السيارة ولا يسافر.
- [ ] التلميح يختفي عند الابتعاد أو الركوب.
- [ ] لا تتكرر البوابة نحو الكوكب نفسه من الكوكب.

**الأداء والتوافق:**
- [ ] لا أخطاء في الكونسول عند فتح/إغلاق المبدّل 10 مرات.
- [ ] `renderer.info.render.calls` لا يقفز بشكل ملحوظ بسبب البوابات.
- [ ] لا أخطاء على متصفح لا يدعم `mask` (الخلفية تتدهور بلطف).
- [ ] تجربة 360×640 و1280×800.

---

## 9) ما لم أفعله / الحدود

- لا تعديل على `index.html` ضمن هذه المهمة.
- لا محتوى ثلاثي الأبعاد جديد للعوالم: السجل يعيد استخدام `THEMES` الحالية.
- لا تعديل على صفحة الهبوط (`#games` وبطاقات العوالم الأربع).
- لا حفظ لاختيار العالم الأخير في `localStorage` (يمكن إضافته لاحقًا بسطرين في `travelTo`).
- لا منشئ عوالم مضمّن داخل المبدّل: تبويب «أنشئ عالمك» يفتح `#createMenu` الموجود لتجنب تكرار النموذج.
- لا موسيقى/مؤثرات جديدة: نستخدم `AudioSys.tone` الموجود.
- بوابات السفر تُنشأ لعوالم `theme.space` فقط؛ إن أردت بوابة في عالم غير فضائي، أضف `space:true` في تعريفه أو عدّل شرط `buildWorld`.
