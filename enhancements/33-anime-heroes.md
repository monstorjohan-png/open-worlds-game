# 33 — أبطال الأنمي: 8 أبطال أصليين (بيانات + مظهر + قدرات)

> **وكيل 8/10** — وثيقة مقترحات فقط. **لم يُعدَّل `index.html`.** كل الأكواد هنا إضافية وجاهزة للدمج يدويًا.
>
> **مهم:** `index.html` يُحرَّر من عدة وكلاء في نفس الوقت وأرقام الأسطر تتغير باستمرار. لا تعتمد على الأرقام؛ ابحث دائمًا عن:
> `const CHARACTERS`، `const WORLD_NAMES`، `return {group,body,legL,legR,armL,armR,headG}`، `/* ----- player ----- */`، `function updatePlayerFoot`، `function updateGems`، `addEventListener('keydown'`، `updateEffects(dt);`.
>
> **هوية المجموعة:** أبطال **أصليون** مستوحون من *روح* الأنمي (طاقة، هالة، تحوّل، قتال خيالي) وليسوا نسخًا من أي شخصية محمية. الأسماء المخترعة أدناه ليست من أي عمل معروف، والتصاميم مبنية من كلمات العنصر (ظل، نار، ريح، برق، طاقة، جليد، سرعة، مغناطيس).

---

## 0) خط الأساس الحالي (متحقق من الكود)

| النظام | الوضع الحالي | المرتكز |
|---|---|---|
| `CHARACTERS` | 10 مفاتيح: `hero, ninja, pyro, storm, sage, runner, acrobat, magnet, flyer, night`، وكل واحدة: `name, desc, abilityName, shirt, pants, cap, speedMul, jumpMul, ability` (+`carMul` للعدّاء) | `const CHARACTERS` |
| القدرات المربوطة فعليًا | `doublejump` و`glide` في `updatePlayerFoot`، و`magnet` عبر **المفتاح** `state.character==='magnet'` في `updateGems`، و`nightvision` عبر المفتاح في `updateSky` | `updatePlayerFoot`, `updateGems`, `updateSky` |
| `ability:'speed'` | مضاعف سرعة فقط عبر `speedMul`؛ لا يوجد فرع خاص به | `updatePlayerFoot` |
| `makeHumanoid` | ترجع `{group, body, legL, legR, armL, armR, headG}` — القبعة والحافة تُنشآن محليًا ولا تعودان | `function makeHumanoid` |
| مظهر اللاعب | سلسلة `if/else` طويلة داخل `/* ----- player ----- */` تنتهي بـ `else { حقيبة الظهر }` — أي مفتاح جديد يسقط في الحقيبة الافتراضية | كتلة `player` في `buildWorld` |
| `updatePlayerFoot` | سرعة، قفزة، جاذبية، تصادم، أقرب سيارة، بوابة، ثم `updatePrompt()` | `function updatePlayerFoot` |
| `updateGems` | المغناطيس مقيد بالمفتاح `magnet` ونصف قطر 9 | `function updateGems` |
| مفاتيح الحروف المستخدمة | `E` (سيارة/بوابة)، `C` (كاميرا)، `T` (ليل/نهار)، `M` (كتم) — **`Q` حرة** | `keydown` |
| المتجر | **غير موجود بعد**: `state.coins` و`state.owned` و`equippedWeapon` و`equippedPower` معرّفة فقط بلا واجهة ولا منطق شراء | تعريف `state` |
| أعداء | 5 روبوتات تدريب في `state.enemies` لها `hp:40` لكن **لا يوجد أي كود يخفضها** بعد | كتلة «أعداء تدريب» |
| مقذوفات | `state.powerShots` و`state.attackTimer` معرّفتان لكن غير مستخدمتين — جاهزتان لنا | تعريف `state` |

**الخلاصة:** كل ما نحتاجه موجود كخطافات: دوال حركة، أعداء بأقصى صحة، مصفوفة مقذوفات، مفتاح `Q` شاغر. لذلك أبطال الأنمي يمكن دمجهم دون لمس أي بطل قديم.

---

## 1) المبادئ الثمانية

1. **بلا تصادم مفاتيح:** كل المفاتيح الجديدة تبدأ بـ `an_` (`an_shadow`, `an_flame`…) — لا إعادة تسمية لأي مفتاح قائم.
2. **إضافة بحتة:** الحقول الجديدة (`anime`, `look`, `power`, `stats`, `price`, `rarity`) لا يقرأها الكود القديم، فغيابها = السلوك القديم حرفيًا.
3. **الافتراضي آمن:** كل وصول لحقل جديد محمي بـ `?.` أو `||` أو `if`.
4. **القدرات فوق الحركة الحالية:** نعيد استخدام `P.pos` و`P.vy` و`P.yaw` و`P.jumps` و`state.nitro`، ولا نغيّر معادلات المشي الأصلية إلا بمضاعف واحد.
5. **أسماء فريدة في الواجهة:** `renderCharacters` و`#cwChar` يعرضان `ch.name` فقط. لذلك لكل بطل اسم أصلي، واللقب المطلوب (نينجا الظل…) يوضع في `title` ويُذكر في `desc`.
6. **أداء:** المظهر يُبنى **مرة واحدة** عند بناء العالم، ولا تخصيص كائنات في كل إطار. الهالة `MeshBasicMaterial` بلا ظلال.
7. **لا كاش مواد عام:** `disposeScene` يتخلص من مواد المشهد عند إعادة البناء، لذلك لا نخزّن مواد في `Map` عالمية (على عكس بعض التحسينات الأخرى).
8. **تعليقات عربية** في كل المقتطفات.

---

## 2) الأبطال الثمانية: الهوية والأسماء الأصلية

| # | المطلوب | المفتاح | الاسم الأصلي | اللقب `title` | العنصر | الهالة | `speedMul` | `jumpMul` | القوة الخاصة | الإحصاءات (هجوم/دفاع/سرعة/سحر) | الندرة | السعر |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | نينجا الظل | `an_shadow` | **ظِلّان** | نينجا الظل | ظل | بنفسجي `0x8b5cf6` | 1.26 | 1.18 | اندفاع ظلي | 5 / 4 / 9 / 5 | ملحمي | 900 |
| 2 | محارب النار | `an_flame` | **لَهيب** | محارب النار | نار | برتقالي `0xff3d00` | 1.08 | 1.00 | كرة نار | 10 / 5 / 6 / 8 | ملحمي | 1000 |
| 3 | سيّاف الريح | `an_wind` | **نَسيم** | سيّاف الريح | ريح | تركوازي `0x2dd4bf` | 1.20 | 1.12 | دوامة الريح | 6 / 4 / 9 / 6 | نادر | 800 |
| 4 | ساحر البرق | `an_bolt` | **رَعد** | ساحر البرق | برق | أصفر `0xfacc15` | 1.14 | 1.05 | صاعقة متسلسلة | 8 / 4 / 7 / 10 | ملحمي | 1100 |
| 5 | طيّار الطاقة | `an_astral` | **شُعاع** | طيّار الطاقة | طاقة | وردي `0xf472b6` | 1.12 | 1.20 | تحوّل طاقة | 5 / 5 / 8 / 9 | أسطوري | 1300 |
| 6 | حارس الجليد | `an_frost` | **صَقيع** | حارس الجليد | جليد | سماوي `0x7dd3fc` | 1.00 | 1.08 | درع الجليد | 4 / 10 / 5 / 8 | ملحمي | 1000 |
| 7 | مقاتل السرعة | `an_swift` | **خَطفة** | مقاتل السرعة | سرعة | قرمزي `0xf43f5e` | 1.32 | 1.05 | تسارع خارق | 6 / 3 / 10 / 3 | نادر | 850 |
| 8 | حكيم المغناطيس | `an_magnet` | **قُطب** | حكيم المغناطيس | مغناطيس | أزرق `0x60a5fa` | 1.02 | 1.00 | جذب مغناطيسي | 5 / 6 / 5 / 10 | أسطوري | 1200 |

> **ملاحظة أسماء:** «نينجا الظل»، «محارب النار»، «ساحر البرق» أسماء موجودة أصلًا للمفاتيح `ninja`, `pyro`, `storm`. لذلك تُعرض أسماء أصلية جديدة، ويبقى اللقب المطلوب في `title` و`desc`. إن أراد الدامج عرض اللقب على البطاقة: `ch.title ? ch.name+' · '+ch.title : ch.name`.

---

## 3) نموذج البيانات الموسّع (كود كامل)

يُلصق **بعد** إغلاق `const CHARACTERS = {...};` و**قبل** `const WORLD_NAMES = [...]`:

```js
/* ============================================================
   [33] أبطال الأنمي — مجموعة أصلية مستوحاة من روح الأنمي
   - المفاتيح تبدأ بـ an_ حتى لا تلمس الأبطال الحاليين إطلاقًا.
   - الحقول الجديدة (anime/look/power/stats/price/rarity/title)
     لا يقرأها أي كود قديم؛ غيابها = السلوك القديم 100%.
   - minShop يقرأ price/rarity لاحقًا؛ اليوم هي بيانات خاملة.
============================================================ */
const ANIME_HEROES = {
  an_shadow:{
    name:'ظِلّان', title:'نينجا الظل',
    desc:'نينجا الظل: يختفي في ومضة ثم يظهر خلف الهدف. قفزة مزدوجة واندفاع ظلي.',
    abilityName:'اندفاع ظلي',
    shirt:0x1e1b4b, pants:0x0f0d24, cap:0x8b5cf6,
    speedMul:1.26, jumpMul:1.18, ability:'doublejump',
    anime:true, collection:'anime',
    look:{ hair:'spiky', hairColor:0x0b1020, eyeColor:0x67e8f9, eyeGlow:3.4,
           accent:0x22d3ee, aura:0x8b5cf6, auraMode:'wisps',
           outfit:'ninja', scarf:0x0ea5e9, weapon:'katana' },
    power:{ id:'shadowDash', name:'اندفاع ظلي', cooldown:6, duration:0.35, color:0x8b5cf6, dist:9 },
    stats:{ atk:5, def:4, spd:9, mag:5 },
    rarity:'epic', price:900,
  },

  an_flame:{
    name:'لَهيب', title:'محارب النار',
    desc:'محارب النار: هالة لهب لا تنطفئ، ويرمي كرة نار خارقة.',
    abilityName:'كرة نار',
    shirt:0xb91c1c, pants:0x451a03, cap:0xf97316,
    speedMul:1.08, jumpMul:1.0, ability:'none',
    anime:true, collection:'anime',
    look:{ hair:'spiky', hairColor:0xea580c, eyeColor:0xfde047, eyeGlow:3.0,
           accent:0xfacc15, aura:0xff3d00, auraMode:'fire',
           outfit:'flame', weapon:'fists' },
    power:{ id:'fireball', name:'كرة نار', cooldown:7, duration:0, color:0xff6a3c, dmg:28, speed:26 },
    stats:{ atk:10, def:5, spd:6, mag:8 },
    rarity:'epic', price:1000,
  },

  an_wind:{
    name:'نَسيم', title:'سيّاف الريح',
    desc:'سيّاف الريح: يقطع الهواء بدوامة تجذب الجواهر وترفعك عاليًا.',
    abilityName:'دوامة الريح',
    shirt:0x0f766e, pants:0x134e4a, cap:0x2dd4bf,
    speedMul:1.20, jumpMul:1.12, ability:'none',
    anime:true, collection:'anime',
    look:{ hair:'ponytail', hairColor:0xe2e8f0, eyeColor:0x99f6e4, eyeGlow:2.4,
           accent:0x2dd4bf, aura:0x2dd4bf, auraMode:'wind',
           outfit:'wind', weapon:'katana' },
    power:{ id:'windVortex', name:'دوامة الريح', cooldown:8, duration:4, color:0x2dd4bf, radius:10 },
    stats:{ atk:6, def:4, spd:9, mag:6 },
    rarity:'rare', price:800,
  },

  an_bolt:{
    name:'رَعد', title:'ساحر البرق',
    desc:'ساحر البرق: يستدعي الصاعقة على أقرب عدو ويسرع كالوميض.',
    abilityName:'صاعقة متسلسلة',
    shirt:0x4338ca, pants:0x1e1b4b, cap:0xfde047,
    speedMul:1.14, jumpMul:1.05, ability:'none',
    anime:true, collection:'anime',
    look:{ hair:'crest', hairColor:0xfacc15, eyeColor:0xfde047, eyeGlow:3.2,
           accent:0xfacc15, aura:0xfde047, auraMode:'spark',
           outfit:'bolt', weapon:'staff' },
    power:{ id:'chainBolt', name:'صاعقة متسلسلة', cooldown:7, duration:3, color:0xfde047, dmg:30, range:14 },
    stats:{ atk:8, def:4, spd:7, mag:10 },
    rarity:'epic', price:1100,
  },

  an_astral:{
    name:'شُعاع', title:'طيّار الطاقة',
    desc:'طيّار الطاقة: يتحول مؤقتًا إلى شكل طاقة بأجنحة، يطفو وينزلق بسرعة.',
    abilityName:'تحوّل طاقة',
    shirt:0xf472b6, pants:0x4c1d95, cap:0xa78bfa,
    speedMul:1.12, jumpMul:1.20, ability:'glide',
    anime:true, collection:'anime',
    look:{ hair:'floating', hairColor:0xc4b5fd, eyeColor:0xf9a8d4, eyeGlow:3.0,
           accent:0xf9a8d4, aura:0xf472b6, auraMode:'halo',
           outfit:'astral', weapon:'wings' },
    power:{ id:'astralForm', name:'تحوّل طاقة', cooldown:10, duration:6, color:0xf472b6 },
    stats:{ atk:5, def:5, spd:8, mag:9 },
    rarity:'legendary', price:1300,
  },

  an_frost:{
    name:'صَقيع', title:'حارس الجليد',
    desc:'حارس الجليد: درع جليدي يمتص السقوط، يمنح قفزة هوائية ويشفي الطاقة.',
    abilityName:'درع الجليد',
    shirt:0x38bdf8, pants:0x0c4a6e, cap:0xe0f2fe,
    speedMul:1.0, jumpMul:1.08, ability:'none',
    anime:true, collection:'anime',
    look:{ hair:'ice', hairColor:0xbfdbfe, eyeColor:0xe0f2fe, eyeGlow:2.6,
           accent:0x7dd3fc, aura:0x7dd3fc, auraMode:'frost',
           outfit:'frost', weapon:'shield' },
    power:{ id:'frostGuard', name:'درع الجليد', cooldown:9, duration:6, color:0x7dd3fc, heal:30 },
    stats:{ atk:4, def:10, spd:5, mag:8 },
    rarity:'epic', price:1000,
  },

  an_swift:{
    name:'خَطفة', title:'مقاتل السرعة',
    desc:'مقاتل السرعة: أسرع بطل على الأقدام، ويفتح تسارعًا خرافيًا.',
    abilityName:'تسارع خارق',
    shirt:0xe11d48, pants:0x1f2937, cap:0xfacc15,
    speedMul:1.32, jumpMul:1.05, ability:'speed', carMul:1.2,
    anime:true, collection:'anime',
    look:{ hair:'sport', hairColor:0xfbbf24, eyeColor:0xf43f5e, eyeGlow:2.4,
           accent:0xfacc15, aura:0xf43f5e, auraMode:'trail',
           outfit:'swift', weapon:'boots' },
    power:{ id:'overdrive', name:'تسارع خارق', cooldown:6, duration:3, color:0xf43f5e, mult:1.9 },
    stats:{ atk:6, def:3, spd:10, mag:3 },
    rarity:'rare', price:850,
  },

  an_magnet:{
    name:'قُطب', title:'حكيم المغناطيس',
    desc:'حكيم المغناطيس: يجذب كل الجواهر حوله بحقل مغناطيسي واسع.',
    abilityName:'جذب مغناطيسي',
    shirt:0x1e40af, pants:0x1e3a8a, cap:0xcbd5e1,
    speedMul:1.02, jumpMul:1.0, ability:'none',
    anime:true, collection:'anime',
    look:{ hair:'sage', hairColor:0x94a3b8, eyeColor:0x93c5fd, eyeGlow:2.4,
           accent:0x93c5fd, aura:0x60a5fa, auraMode:'orbit',
           outfit:'magnet', weapon:'gauntlets' },
    power:{ id:'magnetPull', name:'جذب مغناطيسي', cooldown:8, duration:5, color:0x60a5fa, radius:14 },
    stats:{ atk:5, def:6, spd:5, mag:10 },
    rarity:'legendary', price:1200,
  },
};

/* إضافة بحتة: المفاتيح القديمة تبقى كما هي، وتظهر الجديدة بجانبها في
   renderCharacters و #cwChar لأنهما يمرّان على Object.entries(CHARACTERS). */
Object.assign(CHARACTERS, ANIME_HEROES);
```

> **تنبيه مقصود:** `ability` لأبطال الأنمي يقتصر على القيم الموجودة أصلًا (`doublejump`, `glide`, `speed`, `none`). لا نستخدم `'magnet'` ولا `'nightvision'` لأن الكود الحالي يفحص **اسم المفتاح** `state.character==='magnet'` و`==='night'`، وأي استخدام آخر سيكون مضلِّلًا. قدرة المغناطيس تأتي من `power` وليس من `ability`.

---

## 4) المظهر: `buildAnimeLook(h, key)`

### 4.1 تعديل إضافي صغير على `makeHumanoid`

السطر الأخير حاليًا:

```js
  return {group,body,legL,legR,armL,armR,headG};
```

يصبح:

```js
  // [33] نعيد أيضًا القبعة والحافة (حقول إضافية لا تكسر أي مستهلك قديم)
  return {group,body,legL,legR,armL,armR,headG,cap,brim};
```

> `cap` و`brim` متغيران محليان معرّفان أصلًا داخل الدالة. أي كود قديم يفكّك الكائن أو يقرأ الحقول السبعة سيعمل كما هو.

### 4.2 مصنع المظهر الكامل

يُلصق **قبل** `buildWorld` (بعد تعريفات `makeHumanoid`/`animateHumanoid` مثلًا):

```js
/* ============================================================
   [33] مظهر أبطال الأنمي
   يُنادى من كتلة اللاعب:
     else if(ch.anime){ buildAnimeLook(h, state.character); }
   - كل شيء يُضاف فوق rig الحالي: لا حذف ولا إعادة تسمية.
   - مواد وهندسات محلية لكل بطل (مرة واحدة عند البناء) لتجنب
     تعارض الكاش مع disposeScene عند إعادة بناء العالم.
============================================================ */
function animeMat(color, emissive=null, intensity=2.2, opacity=1){
  const m=new THREE.MeshStandardMaterial({color, roughness:0.55, metalness:0.15});
  if(emissive!==null){ m.emissive=new THREE.Color(emissive); m.emissiveIntensity=intensity; }
  if(opacity<1){ m.transparent=true; m.opacity=opacity; m.depthWrite=false; }
  return m;
}

function buildAnimeLook(h, key){
  const ch=CHARACTERS[key];
  if(!ch||!ch.anime) return null;          // حماية: أي مفتاح عادي = لا شيء
  const L=ch.look||{};
  const fx={ aura:null, ring:null, wings:[], orbit:[], mode:L.auraMode||'orb' };

  const headM=animeMat(L.hairColor??0x111827);
  const eyeM =animeMat(0xffffff, L.eyeColor??0x22d3ee, L.eyeGlow??2.8);
  const accM =animeMat(L.accent??0x22d3ee, L.accent??0x22d3ee, 1.6);

  /* القبعة الافتراضية تُخفى لصالح الشعر (بعد تعديل 4.1) */
  if(h.cap) h.cap.visible=false;
  if(h.brim) h.brim.visible=false;

  /* عيون متوهجة + حاجبان */
  [-0.1,0.1].forEach(x=>{
    const e=new THREE.Mesh(new THREE.SphereGeometry(0.05,10,8),eyeM);
    e.position.set(x,0.22,0.25); e.castShadow=false; h.headG.add(e);
    const b=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.02,0.03),headM);
    b.position.set(x,0.29,0.26); h.headG.add(b);
  });

  /* ---------- الشعر: شكل واحد مشترك لكل البطل ---------- */
  const cone=new THREE.ConeGeometry(0.1,0.3,5);
  const spike=(x,y,z,rx,rz,len=1)=>{
    const m=new THREE.Mesh(cone,headM);
    m.position.set(x,y,z); m.rotation.set(rx,0,rz); m.scale.set(1,len,1);
    m.castShadow=false; h.headG.add(m); return m;
  };
  const hair=L.hair||'spiky';
  if(hair==='spiky'){
    spike(0,0.44,0,-0.5,0,1.1); spike(-0.16,0.40,0.02,-0.4,0.5); spike(0.16,0.40,0.02,-0.4,-0.5);
    spike(-0.10,0.42,-0.14,-0.9,0.35); spike(0.10,0.42,-0.14,-0.9,-0.35);
  }else if(hair==='ponytail'){
    const tail=new THREE.Mesh(new THREE.ConeGeometry(0.11,0.7,6),headM);
    tail.position.set(0,0.28,-0.26); tail.rotation.x=2.5; h.headG.add(tail);
    spike(0,0.42,0.04,-0.25,0,0.8); spike(-0.14,0.38,0,0.2,0.6); spike(0.14,0.38,0,0.2,-0.6);
  }else if(hair==='crest'){
    spike(0,0.46,0.02,-0.7,0,1.5); spike(-0.12,0.40,-0.02,-0.35,0.5); spike(0.12,0.40,-0.02,-0.35,-0.5);
  }else if(hair==='floating'){
    for(let i=0;i<5;i++){ const a=i/5*Math.PI*2; spike(Math.cos(a)*0.16,0.40+Math.sin(i)*0.03,Math.sin(a)*0.14,-0.2,0,0.9); }
  }else if(hair==='ice'){
    spike(0,0.46,0,-0.2,0,1.3); spike(-0.15,0.41,0,0.1,0.55); spike(0.15,0.41,0,0.1,-0.55);
    spike(-0.08,0.44,-0.12,-0.5,0.25,0.9); spike(0.08,0.44,-0.12,-0.5,-0.25,0.9);
  }else if(hair==='sport'){
    spike(-0.06,0.42,0.02,-0.5,0.3,0.9); spike(0.06,0.42,0.02,-0.5,-0.3,0.9); spike(0,0.44,-0.06,-0.8,0,1.0);
  }else if(hair==='sage'){
    const long=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.26,0.8,8),headM);
    long.position.set(0,0.05,-0.12); h.headG.add(long);
    spike(0,0.44,0,-0.3,0,0.9);
  }else{ /* swept */
    spike(-0.05,0.44,0,-0.2,0.7,1.2); spike(0.10,0.42,-0.04,-0.3,0.2,1.0); spike(-0.16,0.40,0.04,0.1,0.5,0.8);
  }

  /* ---------- الزي والإكسسوار حسب النمط ---------- */
  const outfit=L.outfit||'hero';
  if(outfit==='ninja'){
    const mask=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.18,0.1),animeMat(0x111827));
    mask.position.set(0,0.12,0.24); h.headG.add(mask);
    const band=new THREE.Mesh(new THREE.CylinderGeometry(0.29,0.29,0.09,14),accM);
    band.position.y=0.31; h.headG.add(band);
    const scarf=new THREE.Mesh(new THREE.ConeGeometry(0.14,0.55,8),animeMat(L.scarf??0x0ea5e9));
    scarf.position.set(0.2,1.5,-0.26); scarf.rotation.x=0.9; h.body.add(scarf);
    const blade=new THREE.Mesh(new THREE.BoxGeometry(0.05,1.1,0.02),animeMat(0xe5e7eb));
    blade.position.set(-0.18,1.35,-0.24); blade.rotation.z=0.5; h.body.add(blade);
    const grip=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,0.24,8),accM);
    grip.position.set(-0.02,0.86,-0.24); grip.rotation.z=0.5; h.body.add(grip);
  }else if(outfit==='flame'){
    const collar=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.14,0.3),animeMat(0x7f1d1d));
    collar.position.set(0,1.58,0.02); h.body.add(collar);
    [-1,1].forEach(s=>{
      const lap=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.5,0.05),animeMat(0xfacc15,0xfacc15,1.4));
      lap.position.set(s*0.2,1.36,0.25); lap.rotation.z=s*0.25; h.body.add(lap);
    });
    [h.armL,h.armR].forEach(a=>{
      const ring=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.03,6,16),animeMat(0xff6a3c,0xff3d00,3));
      ring.position.y=-0.66; ring.rotation.x=Math.PI/2; a.add(ring);
    });
  }else if(outfit==='wind'){
    const coat=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.7,0.08),animeMat(0x0f766e));
    coat.position.set(0,1.05,-0.3); coat.rotation.x=0.15; h.body.add(coat);
    const sash=new THREE.Mesh(new THREE.BoxGeometry(0.56,0.1,0.34),accM);
    sash.position.y=1.06; h.body.add(sash);
    const kat=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,1.0,6),animeMat(0xd1d5db));
    kat.position.set(0.3,0.9,0.1); kat.rotation.z=-0.7; h.body.add(kat);
  }else if(outfit==='bolt'){
    const staff=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.04,1.5,8),animeMat(0x7c2d12));
    staff.position.set(0,-0.55,0.08); h.armR.add(staff);
    const orb=new THREE.Mesh(new THREE.SphereGeometry(0.13,12,10),animeMat(0xfde047,0xfacc15,3.2));
    orb.position.y=0.8; staff.add(orb);
    const gaunt=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.3,0.22),accM);
    gaunt.position.y=-0.5; h.armL.add(gaunt);
  }else if(outfit==='astral'){
    const visor=new THREE.Mesh(new THREE.BoxGeometry(0.36,0.08,0.06),animeMat(0xf9a8d4,0xf472b6,2.6,0.9));
    visor.position.set(0,0.26,0.26); h.headG.add(visor);
    const wingM=new THREE.MeshBasicMaterial({color:0xf472b6,transparent:true,opacity:0.45,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false});
    [-1,1].forEach(s=>{
      const w=new THREE.Mesh(new THREE.PlaneGeometry(0.7,0.9),wingM);
      w.position.set(s*0.45,1.35,-0.25); w.rotation.y=s*0.6; h.body.add(w); fx.wings.push(w);
    });
    const halo=new THREE.Mesh(new THREE.TorusGeometry(0.22,0.025,6,20),accM);
    halo.position.y=0.62; halo.rotation.x=Math.PI/2; h.headG.add(halo); fx.orbit.push(halo);
  }else if(outfit==='frost'){
    [-1,1].forEach(s=>{
      const shard=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.28,5),animeMat(0xe0f2fe,0x7dd3fc,2.2));
      shard.position.set(s*0.34,1.6,0); shard.rotation.z=-s*0.5; h.body.add(shard);
    });
    const cape=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.95,0.07),animeMat(0xe0f2fe,0xe0f2fe,0.35,0.85));
    cape.position.set(0,1.1,-0.3); cape.rotation.x=0.18; h.body.add(cape);
    for(let i=0;i<4;i++){
      const sh=new THREE.Mesh(new THREE.OctahedronGeometry(0.06),accM);
      sh.position.set(Math.cos(i)*0.5,1.3+Math.sin(i)*0.2,-0.2);
      h.body.add(sh); fx.orbit.push(sh);
    }
  }else if(outfit==='swift'){
    [-0.09,0.09].forEach(x=>{
      const g=new THREE.Mesh(new THREE.TorusGeometry(0.055,0.018,6,12),animeMat(0xfacc15,0xfacc15,1.6));
      g.position.set(x,0.33,0.24); h.headG.add(g);
    });
    const stripeM=animeMat(0xfacc15,0xfacc15,1.2);
    [-1,1].forEach(s=>{
      const st=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.5,0.26),stripeM);
      st.position.set(s*0.27,1.3,0); h.body.add(st);
    });
    [h.legL,h.legR].forEach(l=>{
      const glow=new THREE.Mesh(new THREE.BoxGeometry(0.25,0.05,0.38),stripeM);
      glow.position.set(0,-0.88,0.06); l.add(glow);
    });
  }else if(outfit==='magnet'){
    const robe=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.48,0.8,12,1,true),animeMat(0x1e40af));
    robe.position.y=0.95; h.body.add(robe);
    [h.armL,h.armR].forEach(a=>{
      const g=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.26,0.22),animeMat(0x93c5fd,0x60a5fa,1.6));
      g.position.y=-0.56; a.add(g);
      const r=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.02,6,16),accM);
      r.position.y=-0.56; r.rotation.x=Math.PI/2; a.add(r); fx.orbit.push(r);
    });
  }

  /* ---------- هالة الطاقة + حلقة الأرض ---------- */
  const auraColor=L.aura??0x22d3ee;
  const auraMat=new THREE.MeshBasicMaterial({color:auraColor,transparent:true,opacity:0.2,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const aura=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.04,8,30),auraMat);
  aura.rotation.x=Math.PI/2; aura.position.y=1.25; h.body.add(aura); fx.aura=aura;

  const ringMat=new THREE.MeshBasicMaterial({color:auraColor,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.5,0.82,30),ringMat);
  ring.rotation.x=-Math.PI/2; ring.position.y=0.05; h.group.add(ring); fx.ring=ring;

  h.animeFX=fx;   // ينتقل تلقائيًا إلى state.player عبر {...h}
  return fx;
}
```

> **لماذا `h.animeFX`؟** كتلة اللاعب تبني `state.player={...h, cape, ...}`، فالحقل الجديد ينتقل تلقائيًا. لا حاجة لتعديل تعريف `state.player`.

---

## 5) محرّك القدرات (مفتاح `Q`)

يُلصق **بعد** `updatePlayerFoot` (أو قرب `updateGems`)، فهو يستخدم دوال موجودة: `burst`, `groundY`, `collideCircle`, `clampToWorld`, `showToast`, `updateScoreUI`, `CHARACTERS`, `state`.

```js
/* ============================================================
   [33] قدرات أبطال الأنمي — تُشغَّل بمفتاح Q
   - الحالة كسولة: state.anime تُنشأ عند أول استخدام،
     فلا نلمس تعريف state الأصلي.
   - كل المؤثرات تُعيد استخدام أنظمة موجودة:
     burst() للجسيمات، state.effects للخطوط، state.powerShots للمقذوفات،
     state.enemies للروبوتات التدريبية.
============================================================ */
function animeState(){
  if(!state.anime) state.anime={ char:null, cd:0, dashT:0, magnetT:0, shieldT:0, hasteT:0, formT:0, spacePrev:false, hud:null };
  return state.anime;
}
function currentAnimePower(){
  const ch=CHARACTERS[state.character];
  return ch&&ch.anime ? ch.power : null;
}
/* مضاعف السرعة الموحّد: يُضاف مرة واحدة إلى سطر speedBase في updatePlayerFoot */
function animeSpeedMul(){
  const A=state.anime;
  if(!A) return 1;
  return (A.hasteT>0?1.9:1)*(A.formT>0?1.25:1);
}

function triggerAnimePower(){
  if(state.mode!=='game'||state.currentCar) return;   // على الأقدام فقط
  const pw=currentAnimePower(); if(!pw) return;
  const A=animeState();
  if(A.cd>0){ showToast(`«${pw.name}» جاهزة بعد ${Math.ceil(A.cd)} ث`); return; }
  const P=state.player; if(!P) return;
  A.cd=pw.cooldown||7;
  const col=pw.color||0x22d3ee;

  if(pw.id==='shadowDash'){
    A.dashT=pw.duration||0.35;
  }else if(pw.id==='fireball'){
    spawnAnimeShot(P,col,pw.dmg||28,pw.speed||26);
  }else if(pw.id==='windVortex'){
    A.magnetT=pw.duration||4; P.vy=Math.max(P.vy,7.5); P.grounded=false;
  }else if(pw.id==='chainBolt'){
    animeLightning(P,col,pw.dmg||30,pw.range||14); A.hasteT=pw.duration||3;
  }else if(pw.id==='astralForm'){
    A.formT=pw.duration||6;
  }else if(pw.id==='frostGuard'){
    A.shieldT=pw.duration||6;
    state.nitro=100;                               // شفاء الطاقة
    if(P.hp!==undefined) P.hp=Math.min(P.maxHp||100,P.hp+(pw.heal||30)); // للمستقبل إن أُضيف HP
  }else if(pw.id==='overdrive'){
    A.hasteT=pw.duration||3;
  }else if(pw.id==='magnetPull'){
    A.magnetT=pw.duration||5;
  }
  burst(new THREE.Vector3(P.pos.x,P.pos.y+1.2,P.pos.z),col,34,5);
  showToast(`⚡ ${pw.name}!`);
  try{ AudioSys.collect(5); }catch(e){}
}

/* ---------- تحديث القدرات كل إطار (يُنادى من الحلقة الرئيسية) ---------- */
function updateAnimePower(dt){
  const A=animeState();
  /* تبديل البطل أو إعادة بناء العالم = تصفير المؤقتات */
  if(A.char!==state.character){
    A.char=state.character; A.cd=0;
    A.dashT=A.magnetT=A.shieldT=A.hasteT=A.formT=0;
  }
  A.cd=Math.max(0,A.cd-dt);
  A.dashT=Math.max(0,A.dashT-dt);
  A.magnetT=Math.max(0,A.magnetT-dt);
  A.shieldT=Math.max(0,A.shieldT-dt);
  A.hasteT=Math.max(0,A.hasteT-dt);
  A.formT=Math.max(0,A.formT-dt);

  const P=state.player;
  const playing=P&&state.mode==='game'&&!state.currentCar;
  if(playing){
    /* اندفاع ظلي: انطلاق في اتجاه النظر ثم تصادم آمن */
    if(A.dashT>0){
      P.pos.x+=Math.sin(P.yaw)*22*dt;
      P.pos.z+=Math.cos(P.yaw)*22*dt;
      collideCircle(P.pos,0.5); clampToWorld(P.pos);
      P.pos.y=Math.max(P.pos.y,groundY(P.pos.x,P.pos.z));
      if(Math.random()<0.45) burst(new THREE.Vector3(P.pos.x,P.pos.y+0.8,P.pos.z),0x8b5cf6,4,1.4);
    }
    /* تحوّل الطاقة: جاذبية أخف + انزلاق تلقائي أثناء التحوّل */
    if(A.formT>0&&!P.grounded){
      P.vy+=24*dt*0.55;                       // نعوّض 55% من الجاذبية المطبقة
      if(state.keys['Space']&&P.vy<-1.2) P.vy=Math.max(P.vy,-1.2);
    }
    /* درع الجليد: قفزة هوائية إضافية واحدة أثناء الدرع */
    const sp=!!state.keys['Space'];
    const pressed=sp&&!A.spacePrev; A.spacePrev=sp;
    if(pressed&&A.shieldT>0&&!P.grounded&&(P.jumps||0)<2){
      P.vy=7.2; P.jumps=2;
      burst(new THREE.Vector3(P.pos.x,P.pos.y+0.4,P.pos.z),0x7dd3fc,14,3);
    }
    /* نبض الهالة والإكسسوارات */
    if(P.animeFX){
      const fx=P.animeFX, t=state.elapsed;
      if(fx.aura){
        fx.aura.rotation.z+=dt*2.2;
        const s=1+Math.sin(t*4)*0.06; fx.aura.scale.set(s,s,1);
        fx.aura.material.opacity=0.16+(A.formT>0||A.hasteT>0?0.14:0)+Math.sin(t*5)*0.04;
      }
      if(fx.ring){ fx.ring.rotation.z+=dt*1.4; fx.ring.material.opacity=0.12+(A.shieldT>0?0.2:0)+Math.sin(t*3)*0.03; }
      for(let i=0;i<fx.orbit.length;i++) fx.orbit[i].rotation.z+=dt*(1.5+i*0.3);
      for(let i=0;i<fx.wings.length;i++){
        const w=fx.wings[i];
        const s=A.formT>0?1.25+Math.sin(t*6+i)*0.12:0.9;
        w.scale.set(s,s,1); w.rotation.z=Math.sin(t*3+i)*0.12;
      }
    }
  }
  updateAnimeShots(dt);
  updateAnimeHUD();
}

/* ---------- مقذوفات (كرة النار) ---------- */
function spawnAnimeShot(P, color, dmg, speed){
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(0.3,10,8),new THREE.MeshBasicMaterial({color}));
  mesh.position.set(P.pos.x+Math.sin(P.yaw)*0.8, P.pos.y+1.3, P.pos.z+Math.cos(P.yaw)*0.8);
  state.scene.add(mesh);
  state.powerShots.push({ mesh, vx:Math.sin(P.yaw)*speed, vz:Math.cos(P.yaw)*speed, life:1.4, dmg, color });
}
function updateAnimeShots(dt){
  const arr=state.powerShots; if(!arr||!arr.length) return;
  for(let i=arr.length-1;i>=0;i--){
    const s=arr[i]; s.life-=dt;
    s.mesh.position.x+=s.vx*dt; s.mesh.position.z+=s.vz*dt;
    s.mesh.position.y=groundY(s.mesh.position.x,s.mesh.position.z)+1.3;
    s.mesh.rotation.y+=dt*9;
    let hit=false;
    for(const en of state.enemies){
      if(en.dead) continue;
      const dx=s.mesh.position.x-en.pos.x, dz=s.mesh.position.z-en.pos.z;
      if(dx*dx+dz*dz<3.6){ animeHitEnemy(en,s.dmg); hit=true; break; }
    }
    if(hit||s.life<=0){
      burst(s.mesh.position.clone(),s.color,hit?24:10,hit?4.5:2.4);
      state.scene.remove(s.mesh);
      s.mesh.geometry.dispose(); s.mesh.material.dispose();   // تنظيف كامل
      arr.splice(i,1);
    }
  }
}
function animeHitEnemy(en,dmg){
  if(!en||en.dead) return;
  en.hp-=dmg;
  burst(new THREE.Vector3(en.pos.x,en.pos.y+1.2,en.pos.z),0xffffff,10,2.6);
  if(en.hp<=0){
    en.dead=true; en.deadAt=state.elapsed; en.rig.group.visible=false;
    state.score+=250; state.coins=(state.coins||0)+15;
    showToast('+250 نقطة و15 عملة!');
    updateScoreUI();
  }
}

/* ---------- صاعقة متسلسلة: خط متعرج مؤقت + ضرر فوري ---------- */
function animeLightning(P,color,dmg,range){
  let target=null, best=(range||14)*(range||14);
  for(const en of state.enemies){
    if(en.dead) continue;
    const dx=en.pos.x-P.pos.x, dz=en.pos.z-P.pos.z, d=dx*dx+dz*dz;
    if(d<best){ best=d; target=en; }
  }
  const end=target
    ? new THREE.Vector3(target.pos.x,target.pos.y+1.4,target.pos.z)
    : new THREE.Vector3(P.pos.x+Math.sin(P.yaw)*7,P.pos.y+1.4,P.pos.z+Math.cos(P.yaw)*7);
  const start=new THREE.Vector3(P.pos.x,P.pos.y+1.7,P.pos.z);
  const pts=[], tmp=new THREE.Vector3();
  for(let i=0;i<=8;i++){
    tmp.lerpVectors(start,end,i/8);
    if(i>0&&i<8) tmp.add(new THREE.Vector3(rand(-0.3,0.3),rand(-0.2,0.2),rand(-0.3,0.3)));
    pts.push(tmp.clone());
  }
  const line=new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({color,transparent:true,opacity:0.95})
  );
  state.scene.add(line);
  state.effects.push({ pts:line, vels:[], life:0.35, max:0.35 });  // updateEffects تتكفل بالتلاشي والتنظيف
  if(target){
    animeHitEnemy(target,dmg||30);
    burst(new THREE.Vector3(target.pos.x,target.pos.y+1.4,target.pos.z),color,18,4);
  }
}

/* ---------- واجهة صغيرة عائمة للقدرة (تُنشأ برمجيًا، بلا تعديل HTML) ---------- */
function updateAnimeHUD(){
  const A=animeState();
  const pw=currentAnimePower();
  if(!pw||state.mode!=='game'){
    if(A.hud) A.hud.style.display='none';
    return;
  }
  if(!A.hud){
    const d=document.createElement('div'); d.id='animePowerHUD';
    d.style.cssText='position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:40;padding:6px 14px;border-radius:999px;background:rgba(8,12,24,.72);border:1px solid rgba(255,255,255,.18);color:#fff;font:600 13px/1.4 system-ui,sans-serif;pointer-events:none;text-align:center;direction:rtl';
    document.body.appendChild(d); A.hud=d;
  }
  A.hud.style.display='block';
  A.hud.textContent = A.cd>0 ? `${pw.name} · ${Math.ceil(A.cd)} ث` : `${pw.name} · جاهزة (Q)`;
  A.hud.style.opacity = A.cd>0 ? '0.65' : '1';
}
```

> **اختياري للموبايل:** بعد تعريف الدالة أعلاه يمكن إنشاء زر لمس:
> ```js
> if(isTouch){
>   const b=document.createElement('button');
>   b.textContent='⚡'; b.style.cssText='position:fixed;right:18px;bottom:150px;z-index:41;width:52px;height:52px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(8,12,24,.7);color:#fff;font-size:22px';
>   b.addEventListener('pointerdown',e=>{ e.preventDefault(); triggerAnimePower(); });
>   document.body.appendChild(b);
> }
> ```

---

## 6) نقاط الدمج الدقيقة (7 تعديلات صغيرة)

| # | المكان | البحث عن | التعديل |
|---|---|---|---|
| 1 | بعد `CHARACTERS` | `const WORLD_NAMES` | ألصق كتلة البيانات (§3) كاملة قبل السطر |
| 2 | نهاية `makeHumanoid` | `return {group,body,legL,legR,armL,armR,headG};` | أضف `cap,brim` كما في §4.1 |
| 3 | مظهر اللاعب | آخر `}else{` بعد `state.character==='sage'` | أدرج الفرع الجديد (أدناه) |
| 4 | `keydown` | `if(e.code==='KeyC'&&!e.repeat) cycleCamera();` | أضف بعدها سطر `Q` (أدناه) |
| 5 | `updatePlayerFoot` | `const speedBase=(sprint?9.6:5.2)*(ch.speedMul||1);` | اضرب في `animeSpeedMul()` (أدناه) |
| 6 | الحلقة الرئيسية | `updateEffects(dt);` | أضف `updateAnimePower(dt);` بعدها |
| 7 | `updateGems` | سطر شرط المغناطيس | استبدله بالنسخة المعمّمة (أدناه) |

### 6.1 مظهر اللاعب (التعديل 3)

```js
    }else if(state.character==='sage'){
      /* ... الكود الحالي للحكيم ... */
    }else if(ch.anime){                       // [33] أبطال الأنمي: يُدرج قبل else الأخير
      buildAnimeLook(h, state.character);
    }else{
      /* ... حقيبة الظهر الافتراضية الحالية ... */
    }
```

> إن أردت إبقاء الافتراضي كما هو تمامًا دون لمس السلسلة: ألصق بعد السلسلة `if(ch.anime) buildAnimeLook(h, state.character);` وستحصل أيضًا على حقيبة الظهر الافتراضية — لكن الفرع أعلاه أنظف بصريًا.

### 6.2 مفتاح Q (التعديل 4)

```js
    if(e.code==='KeyC'&&!e.repeat) cycleCamera();
    if(e.code==='KeyQ'&&!e.repeat) triggerAnimePower();   // [33] قدرة بطل الأنمي
```

> `Q` غير مستخدمة حاليًا (المستخدم: `E`, `C`, `T`, `M`, `Escape`).

### 6.3 سرعة القدرة (التعديل 5)

```js
  const speedBase=(sprint?9.6:5.2)*(ch.speedMul||1)*animeSpeedMul();
```

> `animeSpeedMul()` ترجع `1` إن لم تكن هناك قدرة نشطة، فالسلوك القديم مطابق تمامًا.

### 6.4 الحلقة الرئيسية (التعديل 6)

```js
    updateGems(dt);
    updateEffects(dt);
    updateAnimePower(dt);   // [33] مؤقتات وقدرات ومقذوفات أبطال الأنمي
```

### 6.5 مغناطيس الجواهر (التعديل 7)

الكود الحالي داخل `updateGems`:

```js
    if(state.mode==='game'&&state.character==='magnet'&&!g.collected){
      const mvx=focus.x-g.x, mvz=focus.z-g.z, md=Math.hypot(mvx,mvz);
      if(md<9&&md>0.6){ const pull=dt*(10-md)*1.5; g.x+=mvx/md*pull; g.z+=mvz/md*pull; }
    }
```

النسخة المعمّمة (السحر = `magnet` القديم بلا أي تغيير، أو قدرة الأنمي النشطة بنصف قطر 14):

```js
    const animeMagnet = state.anime && state.anime.magnetT>0;
    const magnetOn = state.character==='magnet' || animeMagnet;
    const magnetR  = animeMagnet ? 14 : 9;
    if(state.mode==='game'&&magnetOn&&!g.collected){
      const mvx=focus.x-g.x, mvz=focus.z-g.z, md=Math.hypot(mvx,mvz);
      if(md<magnetR&&md>0.6){ const pull=dt*(magnetR+1-md)*1.5; g.x+=mvx/md*pull; g.z+=mvz/md*pull; }
    }
```

> عند عدم وجود قدرة نشطة: `magnetR=9` فتصبح الصيغة `(10-md)*1.5` — **مطابقة حرفيًا** للقديم.

---

## 7) تفاصيل المظهر لكل بطل (ملخص التصميم)

| البطل | الشعر | العيون | الزي | الإكسسوار | الهالة |
|---|---|---|---|---|---|
| ظِلّان | شوكي داكن | سماوية متوهجة 3.4 | زي نينجا + قناع سفلي | عصابة رأس، وشاح، كاتانا على الظهر | حلقة بنفسجية + بقايا ظل |
| لَهيب | شوكي برتقالي | صفراء كاللهب | ياقة معطف + ياقتان ذهبيتان | حلقا لهب حول الكفين | حلقة نارية برتقالية |
| نَسيم | ذيل فرس أبيض | نعناعية | معطف طويل + وشاح | كاتانا على الحوض | حلقة تركوازية دوّارة |
| رَعد | عرف صاعقة أصفر | صفراء متوهجة | درع يد يسرى | عصا + كرة برق في اليمنى | شرر أصفر |
| شُعاع | شعر طائر بنفسجي | وردية | نظارة طاقة | أجنحة طاقة + هالة رأس | حلقة وردية نابضة |
| صَقيع | شوك جليدي أزرق | سماوية فاتحة | عباءة جليدية | كتفان بلوريان + شظايا مدارية | حلقة سماوية باردة |
| خَطفة | شوكي ذهبي قصير | قرمزية | سترة رياضية بشرائط | نظارات على الجبهة + حذاء متوهج | حلقة قرمزية + خطوط سرعة |
| قُطب | شعر طويل فضي | زرقاء هادئة | عباءة مغناطيسية | قفازان + حلقتان حول المعصمين | مدارات زرقاء |

> كل ذلك يُبنى من الأكواد نفسها (cones/spheres/boxes/torus) بلا أي textures أو تحميل خارجي.

---

## 8) المتجر والأسعار (جاهز للمستقبل)

المتجر **غير موجود بعد**، لكن الحقول موجودة في البيانات:

| البطل | الندرة | السعر (عملات) | ملاحظة |
|---|---|---|---|
| نَسيم | نادر | 800 | سعر الدخول |
| خَطفة | نادر | 850 | أسرع بطل |
| ظِلّان | ملحمي | 900 | ظل + قفزة مزدوجة |
| لَهيب | ملحمي | 1000 | أعلى هجوم |
| صَقيع | ملحمي | 1000 | أعلى دفاع |
| رَعد | ملحمي | 1100 | أعلى سحر بصري |
| قُطب | أسطوري | 1200 | مغناطيس واسع |
| شُعاع | أسطوري | 1300 | تحوّل كامل |

عند بناء المتجر لاحقًا (لا تلمس شيئًا الآن):

```js
/* [33] عند بناء المتجر: الملكية في localStorage لا داخل CHARACTERS */
// state.owned = JSON.parse(localStorage.getItem('owg_owned')||'{}');
// function buyCharacter(key){
//   const ch=CHARACTERS[key]; if(!ch||!ch.price||state.owned[key]) return;
//   if((state.coins||0)<ch.price){ showToast('تحتاج '+ch.price+' عملة'); return; }
//   state.coins-=ch.price; state.owned[key]=true;
//   localStorage.setItem('owg_owned',JSON.stringify(state.owned));
// }
// ولإظهار القفل في renderCharacters:
// b.classList.toggle('locked', !!ch.price && !(state.owned&&state.owned[key]));
```

> `state.owned` حاليًا `null` و`state.coins` صفر و`equippedPower` غير مستخدم — كل ذلك يبقى كما هو. الأبطال الثمانية **يظهرون ويُختارون** مباشرة بمجرد دمج البيانات، بلا متجر، لأن الاختيار الحالي مجاني.

---

## 9) الأداء والتوافق

| البند | القرار |
|---|---|
| عدد المجسمات | ~14–22 مجسمًا إضافيًا **للاعب فقط** (نسخة واحدة). المارة لا يتأثرون إطلاقًا. |
| المواد | محلية لكل بناء، بلا كاش عالمي — `disposeScene` عند إعادة بناء العالم لا يترك مواد مُتلفة. |
| الهندسات | مخروط الشعر مشترك داخل البطل الواحد؛ لا هندسات جديدة في كل إطار. |
| التحديث | `updateAnimePower` عمل ثابت O(1) + مقذوفات (حد أقصى عملي 3) — لا `new Vector3` إلا عند تأثير فعلي. |
| الظلال | قطع التوهج (`eyeM`, الهالة, الحلقة) بلا `castShadow`. |
| التوافق | يعمل مع `EnhancedFX` وغيره لأنه لا يلمس `updateEffects` ولا `state.effects` إلا بصيغتها الحالية. |
| الموبايل | مفتاح `Q` غير متاح؛ زر اللمس الاختياري في §5 يحل ذلك. |
| الاختيار العشوائي | `randomWorldConfig` يسحب من `Object.keys(CHARACTERS)` فتظهر الأبطال الجديدة تلقائيًا. لإبقاء العشوائي على الأصليين فقط: `.filter(k=>!CHARACTERS[k].anime)` — اختياري. |
| الحفظ | `localStorage['owg_char']` يحفظ أي مفتاح `an_*`؛ والكود الحالي فيه احتياط `||CHARACTERS.hero` لو حُذف المفتاح مستقبلًا. |

---

## 10) اختبارات يدوية قبل الاعتماد

| # | السيناريو | المتوقع |
|---|---|---|
| 1 | فتح اللعبة بكل الأبطال العشرة الأصليين | المظهر والقبعات والقدرات كما كانت حرفيًا |
| 2 | اختيار `an_shadow` | شعر شوكي + عيون سماوية + كاتانا + هالة، **بلا حقيبة ظهر** |
| 3 | قفزتان متتاليتان بـ`an_shadow` | تعمل لأن `ability:'doublejump'` |
| 4 | `Q` بـ`an_flame` ثم الاصطدام بروبوت | الروبوت يفقد 28 صحة، وبعد 3 كرات يختفي ويظهر +250 و15 عملة |
| 5 | `Q` بـ`an_magnet` | الجواهر تنجذب من ~14م لمدة 5 ثوانٍ ثم تعود للسلوك العادي |
| 6 | `Q` بـ`an_frost` والوقوف على مرتفع ثم السقوط | سقوط أبطأ + قفزة هوائية إضافية + النيترو يعود 100 |
| 7 | `Q` بـ`an_astral` | التحوّل 6 ثوانٍ: أجنحة أكبر، جاذبية أقل، انزلاق تلقائي، سرعة أعلى |
| 8 | `Q` داخل سيارة | لا شيء (القدرات على الأقدام فقط) |
| 9 | إعادة بناء العالم والقدرة نشطة | المؤقتات تُصفَّر تلقائيًا لأن `A.char` يُقارن بالمفتاح الحالي
| 10 | فتح `#cwChar` | 18 خيارًا، والجديد بلا أخطاء |
| 11 | تشغيل مع 20 مارًا | لا تغيير بصري عليهم ولا خطأ في الكونسول |
| 12 | تبديل الكاميرا/الليل/النيترو أثناء الهالة | لا تعارض لأن الهالة أبناء `body` فقط |

---

## 11) قائمة تحقق الدمج

- [ ] نسخة احتياطية من `index.html`.
- [ ] كتلة `ANIME_HEROES` + `Object.assign` قبل `WORLD_NAMES`.
- [ ] `return {...,headG,cap,brim};` في `makeHumanoid`.
- [ ] `buildAnimeLook` مضافة قبل `buildWorld`.
- [ ] فرع `else if(ch.anime)` قبل `else` الأخير في مظهر اللاعب.
- [ ] سطر `KeyQ` في `keydown`.
- [ ] `animeSpeedMul()` في سطر `speedBase`.
- [ ] `updateAnimePower(dt)` بعد `updateEffects(dt)`.
- [ ] شرط `updateGems` المعمم مع مطابقة الصيغة القديمة.
- [ ] تجربة الأبطال العشرة الأصليين قبل وبعد.
- [ ] تجربة على شاشة لمس (زر اللمس إن أُضيف).

---

> **ملخص التغيير:** 8 أبطال جدد بمفاتيح `an_*` فقط، 7 أسطر دمج صغيرة، ولا حذف ولا إعادة تسمية لأي نظام قائم. القدرات مبنية فوق `burst` و`state.powerShots` و`state.enemies` و`state.effects` الموجودة أصلًا، والمظهر فوق `makeHumanoid` نفسها.
