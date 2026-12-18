# 15 — نافذة «أنشئ عالمك» الكاملة (Create World)

> **الوكيل:** 05 من 10 • **الملف الهدف:** `index.html` (لم يُعدَّل) • **الناتج:** `enhancements/15-create-world.md`
> **النوع:** HTML + CSS + JS لنافذة داخلية • **الحالة:** جاهز للدمج

هذا المستند يرقّي نافذة «أنشئ عالمك» **الموجودة فعلًا** (`#createMenu`) بدل إنشاء نافذة ثانية:
نموذج كامل لكل الحقول، تصميم RTL متجاوب مع الموبايل، تحقق صارم من القيم، ملخّص حيّ،
وزر «فاجئني بعالم عشوائي» يملأ النموذج ويبدأ اللعب فورًا.

---

## 0. ملخص سريع

- **10 بيئات قابلة للاختيار** (كل عوالم `WORLD_LIST` + «فاجئني») كبطاقات مصوّرة بألوان السماء والأرض الحقيقية لكل عالم.
- **الوقت** بمنزلق حي (0–23.9) مع اختصارات: فجر / ظهر / غروب / ليل / عشوائي.
- **الشخصية** من `CHARACTERS` مع وصف القدرة، وخيار «شخصية عشوائية».
- **المنزلقات:** كثافة المباني، ارتفاع المباني، الطبيعة، حركة المرور، عدد الجواهر، الكائنات الحية.
- **ملخّص حيّ** أسفل النموذج يعرض ما سيتولّد قبل الضغط.
- **تحقق كامل**: قصّ النصوص، تعقيم القيم، حدود مطابقة لما يفهمه `makeTheme` و`buildWorld`.
- **«فاجئني»** يستخدم `randomWorldConfig` الموجود ثم يملأ النموذج ويطلق العالم.
- **صفر تعديل على `playWorld`**: نمرّر `cfg` نظيفًا لأن `playWorld(themeKey,cfg)` يتولى الباقي.
- **RTL وموبايل**: خصائص CSS منطقية، رأس/جسم/تذييل بتمرير داخلي، مقاسات لمس ≥ 44px، ومنع تكبير iOS.

---

## 1. ما الذي يعتمد عليه هذا التحسين في الكود الحالي

> أرقام الأسطر تتغير باستمرار لأن أكثر من وكيل يعدّل الملف — اعتمد على الأسماء لا الأرقام.

| الاسم | مكانه | ما نستخدمه منه |
|---|---|---|
| `playWorld(themeKey,cfg)` | قسم «Game flow» | إذا مرّرنا `cfg`: يحل `random` عبر `resolveRandomCfg`، يضبط `state.customCfg` و`state.worldSeed` و`state.character`، ينادي `makeTheme(cfg)`، ويحوّل المفتاح إلى `custom` — **لا نكرر هذا العمل** |
| `makeTheme(cfg)` | قسم «Themes» | تقرأ `name/hour/density/height/traffic/nature/gems/creatures` وتضبط `THEMES.custom` |
| `THEMES` + `WORLD_LIST` | قسم «Themes» | مصدر أسماء البيئات وألوانها؛ نستبعد `custom` لأنه نتيجة لا بيئة |
| `CHARACTERS` | قسم «Themes» | خيارات الشخصية والوصف والقدرة |
| `randomWorldConfig(seed)` | قسم «Themes» | زر «فاجئني» — مولّد جاهز ومتوافق مع البذرة |
| `#createMenu` | قسم «Overlays» | النافذة التي نرقّيها (نفس المعرّف) |
| `openCreateMenu` / `closeCreateMenu` / `startCreatedWorld` | قسم «Hub» | الدوال التي **تُستبدل** بالنسخة المحسّنة |
| `state.forceRebuild` | حالة اللعب | عُرف موجود لفرض إعادة البناء؛ نضبطه قبل الإطلاق |
| `formatClock(h)` | قسم HUD | عرض الوقت `HH:MM` |
| `isTouch` | أعلى الموديول | تعطيل التركيز التلقائي على اللمس |

### حقائق مهمة عن `makeTheme` تتحكم في التحقق

```js
theme.densityMul = cfg.density || 1;      // لا يوجد clamp داخلي!
theme.heightMul  = cfg.height  || 1;      // لا يوجد clamp داخلي!
theme.traffic    = clamp(..., 0, 28);     // مقصوص
theme.peds       = clamp(traffic*0.8, 0, 20);
const nat        = cfg.nature || 1;       // ⚠️ القيمة 0 تتحول إلى 1
theme.gemCount   = clamp(cfg.gems || 25, 5, 60); // 0 تصبح 25
theme.creatures  = clamp(cfg.creatures ?? base.creatures ?? 10, 0, 40);
theme.startHour  = typeof cfg.hour === 'number' ? cfg.hour : base.startHour;
```

لذلك:

1. `density` و`height` يعتمدان على تحقق الواجهة فقط → **لا بد** من قصّهما قبل الإرسال.
2. الطبيعة تبدأ من `0.2` في الواجهة (وليس صفرًا) لتفادي فخ `|| 1`.
3. حركة المرور تقصّ داخليًا إلى 28، والجواهر إلى 5..60.
4. الساعة يجب أن تكون رقمًا صالحًا؛ `undefined` تعني «وقت العالم الأصلي».

---

## 2. حدود القيم وقواعد التحقق

| الحقل | المدى في الواجهة | الافتراضي | التأثير الداخلي |
|---|---|---|---|
| اسم العالم | نص ≤ 32 حرفًا | «عالمي الجميل NN» | `theme.name` + عنوان HUD |
| البذرة | نص ≤ 40 حرفًا | تُولَّد تلقائيًا | `state.worldSeed` → تثبيت `Math.random` داخل `buildWorld` + مفتاح أفضل نتيجة |
| البيئة | كل `WORLD_LIST` + `random` | `city` | `THEMES[biome]` كقالب أساس |
| الوقت | 0 – 23.9 خطوة 0.1 | 10 | `theme.startHour` |
| الشخصية | مفاتيح `CHARACTERS` + `random` | `hero` | المظهر والقدرات في اللعب |
| كثافة المباني | 0.3 – 1.6 خطوة 0.05 | 1 | احتمال بناء كل قطعة أرض (ثم يُقص إلى 0.04..0.98 داخليًا) |
| ارتفاع المباني | 0.5 – 1.6 خطوة 0.05 | 1 | مضاعف ارتفاع كل مبنى |
| الطبيعة | 0.2 – 2 خطوة 0.05 | 1 | أشجار/نخيل/صبار/صخور/عشب (سقوف: 280/130/150/130/320) |
| حركة المرور | 0 – 28 خطوة 1 | 10 | سيارات متحركة + مارّة (`traffic*0.8` بحد 20) |
| عدد الجواهر | 5 – 60 خطوة 1 | 25 | مدة المهمة وصعوبتها |
| الكائنات الحية | 0 – 30 خطوة 1 | 10 | كائنات برية/طائرة (يُقص إلى 40) |

### قواعد التحقق المطبّقة في الكود أدناه

- **النصوص:** `trim` + دمج الفراغات + `slice` للحد الأقصى. لا تُحقن أبدًا عبر `innerHTML`.
- **البذرة:** إن كانت فارغة تُولَّد وتُكتب عائدة في الحقل؛ `playWorld` يستخدمها للحفظ والتكرار.
  إن مرّرت بذرة فارغة فإن `playWorld` يولّد بذرة داخلية **بعد** أن يكون `resolveRandomCfg` قد استخدم الاسم للحل — فينكسر تكرار نفس العالم.
- **الساعة:** `parseFloat` ثم `clamp` ثم `% 24` للعرض؛ `NaN` → 10.
- **البيئة/الشخصية:** قائمة بيضاء (`THEMES` / `CHARACTERS`) وإلا `city` / `hero`.
- **كل المنزلقات:** `parseFloat` + `Number.isFinite` + `clamp` + تقريب الحقول الصحيحة.
- **حرس إطلاق:** `cwStarting` يمنع نقرتين متتاليتين من بناء العالم مرتين.

---

## 3. HTML — استبدل كتلة `#createMenu` الحالية بهذا

> ابحث في `index.html` عن `<div class="overlay" id="createMenu" hidden>` واستبدل العنصر كاملًا حتى قفل `</div>` الخاص به (قبل `#webglError`).
> **أبقينا نفس المعرّفات القديمة** `cwName, cwSeed, cwBiome, cwHour, cwChar, cwDensity, cwNature, cwTraffic, cwGems, cwHeight, cwCreatures, btnCreateStart, btnCreateRandom, btnCreateClose` حتى لا تنكسر بقية الأكواد.

```html
<!-- ================= Create World (agent 05) ================= -->
<div class="overlay" id="createMenu" hidden>
  <div class="modal wide cwModal" role="dialog" aria-modal="true" aria-labelledby="cwTitle">
    <header class="cwHead">
      <div class="cwHeadTxt">
        <span class="cwKicker">✦ صانع العوالم</span>
        <h2 id="cwTitle">أنشئ عالمك</h2>
        <p>اسم، بذرة، بيئة… واضبط كل شيء. نفس البذرة مع نفس الإعدادات تعيد نفس العالم تمامًا.</p>
      </div>
      <button class="iconBtn cwCloseX" id="cwCloseX" type="button" aria-label="إغلاق نافذة إنشاء العالم">✕</button>
    </header>

    <div class="cwBody" id="cwBody">
      <section class="cwSection">
        <h3 class="cwSecTitle"><span>1</span> هوية العالم</h3>
        <div class="cwRow">
          <div class="cwField">
            <label class="cwLabel" for="cwName">اسم العالم</label>
            <input id="cwName" type="text" maxlength="32" placeholder="مثال: عالمي الجميل" autocomplete="off">
          </div>
          <div class="cwField">
            <label class="cwLabel" for="cwSeed">البذرة <small>نفس البذرة = نفس العالم</small></label>
            <span class="cwSeedWrap">
              <input id="cwSeed" type="text" maxlength="40" placeholder="اتركها فارغة لعشوائية" dir="ltr" autocomplete="off" spellcheck="false">
              <button class="cwMini" id="cwDice" type="button" title="بذرة عشوائية" aria-label="توليد بذرة عشوائية">🎲</button>
            </span>
          </div>
        </div>
      </section>

      <section class="cwSection">
        <h3 class="cwSecTitle"><span>2</span> البيئة</h3>
        <!-- قيمة مرجعية مخفية: تبقيها متزامنة مع بطاقات البيئة -->
        <input type="hidden" id="cwBiome" value="city">
        <div class="cwBiomes" id="cwBiomes" role="radiogroup" aria-label="اختر بيئة العالم"></div>
      </section>

      <section class="cwSection">
        <h3 class="cwSecTitle"><span>3</span> الوقت والشخصية</h3>
        <div class="cwRow">
          <div class="cwField">
            <label class="cwLabel" for="cwHour">وقت البداية
              <output class="cwOut" id="cwHourOut" for="cwHour">10:00</output>
            </label>
            <input id="cwHour" type="range" min="0" max="23.9" step="0.1" value="10">
            <div class="cwChips" aria-label="أوقات جاهزة">
              <button type="button" data-hour="6">🌅 فجر</button>
              <button type="button" data-hour="12">☀️ ظهر</button>
              <button type="button" data-hour="17.6">🌇 غروب</button>
              <button type="button" data-hour="22.3">🌙 ليل</button>
              <button type="button" data-hour="random">🎲 عشوائي</button>
            </div>
          </div>
          <div class="cwField">
            <label class="cwLabel" for="cwChar">الشخصية</label>
            <select id="cwChar"></select>
            <small class="cwHint" id="cwCharHint"></small>
          </div>
        </div>
      </section>

      <section class="cwSection">
        <h3 class="cwSecTitle"><span>4</span> التضاريس والحياة</h3>
        <div class="cwSliders">
          <div class="cwSlider">
            <span class="cwSliderTop"><span>🏢 كثافة المباني</span><output class="cwOut" id="cwDensityOut" for="cwDensity">1.00×</output></span>
            <input id="cwDensity" type="range" min="0.3" max="1.6" step="0.05" value="1">
          </div>
          <div class="cwSlider">
            <span class="cwSliderTop"><span>🏗️ ارتفاع المباني</span><output class="cwOut" id="cwHeightOut" for="cwHeight">1.00×</output></span>
            <input id="cwHeight" type="range" min="0.5" max="1.6" step="0.05" value="1">
          </div>
          <div class="cwSlider">
            <span class="cwSliderTop"><span>🌳 الطبيعة</span><output class="cwOut" id="cwNatureOut" for="cwNature">1.0×</output></span>
            <input id="cwNature" type="range" min="0.2" max="2" step="0.05" value="1">
            <small>أشجار ونخيل وصبار وصخور — كلما زادت زادت الحياة البرية.</small>
          </div>
          <div class="cwSlider">
            <span class="cwSliderTop"><span>🚗 حركة المرور</span><output class="cwOut" id="cwTrafficOut" for="cwTraffic">10</output></span>
            <input id="cwTraffic" type="range" min="0" max="28" step="1" value="10">
            <small>تزيد السيارات المتحركة والمارة معًا.</small>
          </div>
          <div class="cwSlider">
            <span class="cwSliderTop"><span>💎 عدد الجواهر</span><output class="cwOut" id="cwGemsOut" for="cwGems">25</output></span>
            <input id="cwGems" type="range" min="5" max="60" step="1" value="25">
          </div>
          <div class="cwSlider">
            <span class="cwSliderTop"><span>🐾 الكائنات الحية</span><output class="cwOut" id="cwCreaturesOut" for="cwCreatures">10</output></span>
            <input id="cwCreatures" type="range" min="0" max="30" step="1" value="10">
          </div>
        </div>
      </section>

      <p class="cwSummary" id="cwSummary" aria-live="polite"></p>
    </div>

    <footer class="cwFoot">
      <button class="btn btnGold" id="btnCreateStart" type="button">🚀 ابدأ اللعب الآن</button>
      <button class="btn btnGhost" id="btnCreateRandom" type="button">🎲 فاجئني بعالم عشوائي</button>
      <button class="btn btnGhost" id="btnCreateClose" type="button">إلغاء</button>
    </footer>
  </div>
</div>
```

---

## 4. CSS — ألصق داخل `<style>` الرئيسية قبل `</style>`

> كل المحدّدات مقيّدة بـ `#createMenu` حتى لا تلمس أي نافذة أو مكوّن آخر (تعايش آمن مع بقية الوكلاء).
> استخدمنا متغيّرات التصميم الموجودة: `--gold, --gold2, --cyan, --muted, --txt`.

```css
/* ===== Create World modal (agent 05) ===== */
body.cwLock{overflow:hidden}
#createMenu{z-index:65}
#createMenu .cwModal{
  max-width:880px;width:100%;max-height:min(94dvh,940px);
  margin:auto;padding:0;display:flex;flex-direction:column;text-align:right;overflow:hidden;
  background:linear-gradient(165deg,rgba(17,26,48,.98),rgba(8,13,26,.99) 55%,rgba(11,17,33,.99));
  border:1px solid rgba(245,185,66,.42);border-radius:26px;
  box-shadow:0 34px 90px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.10);
  animation:cwCreateIn .35s cubic-bezier(.22,1,.36,1);
}
@keyframes cwCreateIn{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}

/* ---------- الرأس ---------- */
#createMenu .cwHead{position:relative;flex:none;display:flex;align-items:flex-start;gap:14px;padding:20px 22px 14px;border-bottom:1px solid rgba(255,255,255,.09)}
#createMenu .cwHead::after{content:'';position:absolute;inset-inline:0;bottom:-1px;height:1px;background:linear-gradient(90deg,transparent,rgba(245,185,66,.55),transparent)}
#createMenu .cwHeadTxt{min-width:0}
#createMenu .cwKicker{display:inline-block;font-size:.7rem;font-weight:900;letter-spacing:.14em;color:var(--cyan)}
#createMenu .cwHead h2{
  margin:3px 0 5px;font-size:clamp(1.35rem,3.6vw,1.85rem);font-weight:900;
  background:linear-gradient(90deg,var(--gold2),#fff 45%,var(--cyan));
  -webkit-background-clip:text;background-clip:text;color:transparent;
}
#createMenu .cwHead p{margin:0;color:var(--muted);font-weight:700;font-size:.8rem;line-height:1.65}
#createMenu .cwCloseX{margin-inline-start:auto;flex:none;font-weight:900;font-size:1rem}

/* ---------- الجسم القابل للتمرير ---------- */
#createMenu .cwBody{
  flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;
  padding:16px 22px 10px;display:flex;flex-direction:column;gap:16px;
  scrollbar-width:thin;scrollbar-color:rgba(245,185,66,.55) transparent;
}
#createMenu .cwBody::-webkit-scrollbar{width:8px}
#createMenu .cwBody::-webkit-scrollbar-thumb{background:rgba(245,185,66,.45);border-radius:99px}

/* ---------- الأقسام ---------- */
#createMenu .cwSection{display:flex;flex-direction:column;gap:10px}
#createMenu .cwSecTitle{display:flex;align-items:center;gap:9px;margin:0;font-size:.9rem;font-weight:900;color:#eef3ff}
#createMenu .cwSecTitle span{
  flex:none;width:22px;height:22px;border-radius:8px;display:grid;place-items:center;
  font-size:.68rem;color:#241300;background:linear-gradient(135deg,var(--gold2),var(--gold));
}
#createMenu .cwRow{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#createMenu .cwField{display:flex;flex-direction:column;gap:6px;min-width:0}
#createMenu .cwLabel{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:.8rem;font-weight:900;color:#dbe5fb}
#createMenu .cwLabel small{font-size:.68rem;font-weight:700;color:var(--muted)}
#createMenu .cwHint{font-size:.68rem;font-weight:700;color:var(--muted);line-height:1.6}

/* ---------- الحقول ---------- */
#createMenu .cwField input[type=text],
#createMenu .cwField select{
  width:100%;min-height:44px;padding:0 13px;border-radius:12px;
  border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);
  color:#fff;font-family:inherit;font-weight:700;font-size:1rem;outline:none;transition:.2s;
}
#createMenu .cwField select option{background:#0d1528;color:#fff}
#createMenu .cwField input[type=text]:focus-visible,
#createMenu .cwField select:focus-visible{border-color:rgba(34,211,238,.8);box-shadow:0 0 0 3px rgba(34,211,238,.22)}
#createMenu #cwSeed{direction:ltr;text-align:left;font-family:ui-monospace,Consolas,monospace}
#createMenu .cwSeedWrap{display:flex;gap:7px}
#createMenu .cwSeedWrap input{flex:1;min-width:0}
#createMenu .cwMini{
  flex:none;width:44px;height:44px;border-radius:12px;font-size:1.05rem;transition:.2s;
  border:1px solid rgba(245,185,66,.45);background:rgba(245,185,66,.14);
}
#createMenu .cwMini:hover{background:rgba(245,185,66,.3);transform:translateY(-2px)}

/* ---------- بطاقات البيئة ---------- */
#createMenu .cwBiomes{display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px}
#createMenu .cwBiome{position:relative;display:block;min-width:0;cursor:pointer}
#createMenu .cwBiome input{position:absolute;opacity:0;pointer-events:none}
#createMenu .cwBiomeCard{
  position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;
  height:100%;min-height:74px;padding:9px 5px 7px;border-radius:13px;overflow:hidden;text-align:center;
  border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.045);transition:.2s;
}
#createMenu .cwBiomeCard::before{content:'';position:absolute;inset:0;opacity:.14;transition:.2s;background:linear-gradient(165deg,var(--b1,#f5b942),var(--b2,#22d3ee))}
#createMenu .cwBiomeCard b{position:relative;font-size:1.35rem;line-height:1.25}
#createMenu .cwBiomeCard strong{position:relative;font-size:.72rem;font-weight:900;line-height:1.3}
#createMenu .cwBiomeCard small{position:relative;font-size:.58rem;font-weight:700;color:var(--muted);line-height:1.3}
#createMenu .cwBiome:hover .cwBiomeCard{border-color:rgba(245,185,66,.55);transform:translateY(-2px)}
#createMenu .cwBiome input:checked + .cwBiomeCard{
  border-color:var(--gold);background:rgba(245,185,66,.12);
  box-shadow:0 0 0 2px rgba(245,185,66,.32),0 12px 26px -14px rgba(245,185,66,.7);
}
#createMenu .cwBiome input:checked + .cwBiomeCard::before{opacity:.42}
#createMenu .cwBiome input:checked + .cwBiomeCard::after{
  content:'✓';position:absolute;top:4px;inset-inline-end:5px;width:16px;height:16px;border-radius:50%;
  display:grid;place-items:center;font-size:.6rem;font-weight:900;color:#241300;background:var(--gold);
}
#createMenu .cwBiome input:focus-visible + .cwBiomeCard{outline:3px solid rgba(34,211,238,.9);outline-offset:2px}

/* ---------- أزرار الأوقات ---------- */
#createMenu .cwChips{display:flex;gap:5px;flex-wrap:wrap}
#createMenu .cwChips button{
  padding:5px 9px;border-radius:999px;font-family:inherit;font-weight:800;font-size:.68rem;transition:.2s;
  border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#dbe5fb;
}
#createMenu .cwChips button:hover{background:rgba(245,185,66,.2);border-color:rgba(245,185,66,.55);color:#fff}

/* ---------- المنزلقات ---------- */
#createMenu .cwSliders{display:grid;grid-template-columns:1fr 1fr;gap:9px}
#createMenu .cwSlider{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09)}
#createMenu .cwSliderTop{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:.76rem;font-weight:900;color:#e4ecff}
#createMenu .cwSlider small{font-size:.64rem;font-weight:700;color:var(--muted);line-height:1.5}
#createMenu .cwOut{
  flex:none;min-width:46px;text-align:center;padding:2px 8px;border-radius:999px;
  font-size:.7rem;font-weight:900;color:var(--gold2);
  background:rgba(245,185,66,.14);border:1px solid rgba(245,185,66,.4);
}
#createMenu input[type=range]{
  -webkit-appearance:none;appearance:none;width:100%;height:6px;margin:5px 0 2px;border-radius:99px;outline:none;
  background:linear-gradient(90deg,rgba(34,211,238,.55),rgba(245,185,66,.55));accent-color:var(--gold);
}
#createMenu input[type=range]::-webkit-slider-thumb{
  -webkit-appearance:none;width:19px;height:19px;border-radius:50%;cursor:grab;
  border:2px solid rgba(255,255,255,.85);
  background:radial-gradient(circle at 35% 30%,#fff,#f5b942 48%,#ff8a3c);
  box-shadow:0 3px 10px rgba(0,0,0,.5),0 0 0 4px rgba(245,185,66,.16);
}
#createMenu input[type=range]::-moz-range-thumb{
  width:17px;height:17px;border-radius:50%;cursor:grab;border:2px solid rgba(255,255,255,.85);
  background:#f5b942;box-shadow:0 3px 10px rgba(0,0,0,.5);
}
#createMenu input[type=range]:focus-visible{box-shadow:0 0 0 3px rgba(34,211,238,.35)}

/* ---------- الملخص والتذييل ---------- */
#createMenu .cwSummary{
  display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0;padding:9px 12px;border-radius:12px;
  border:1px dashed rgba(34,211,238,.35);background:rgba(34,211,238,.07);
  color:#cfe8f7;font-size:.72rem;font-weight:800;line-height:1.7;
}
#createMenu .cwSummary.cwErr{border-color:rgba(239,68,68,.5);background:rgba(239,68,68,.12);color:#fecaca}
#createMenu .cwFoot{
  flex:none;display:flex;gap:9px;flex-wrap:wrap;
  padding:12px 22px calc(14px + env(safe-area-inset-bottom));
  border-top:1px solid rgba(255,255,255,.09);background:rgba(6,10,20,.6);
}
#createMenu .cwFoot .btn{flex:1 1 190px;justify-content:center;padding:12px 18px;font-size:.95rem}
#createMenu .cwFoot #btnCreateStart{flex-grow:1.4}
#createMenu .cwFoot #btnCreateClose{flex-grow:.5}

/* ---------- موبايل ---------- */
@media(max-width:640px){
  #createMenu .cwRow{grid-template-columns:1fr}
  #createMenu .cwSliders{grid-template-columns:1fr}
}
@media(max-width:560px){
  #createMenu{padding:6px}
  #createMenu .cwModal{max-height:calc(100dvh - 12px);border-radius:20px}
  #createMenu .cwHead{padding:14px 14px 10px}
  #createMenu .cwHead p{font-size:.72rem}
  #createMenu .cwBody{padding:12px 14px 8px;gap:13px}
  #createMenu .cwFoot{padding:10px 14px calc(12px + env(safe-area-inset-bottom))}
  #createMenu .cwFoot .btn{flex-basis:100%}
}
@media(max-width:480px){
  #createMenu .cwBiomes{grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px}
}
```

---

## 5. JavaScript

### 5.1 استبدل الدوال الثلاث الحالية

> في قسم «Hub: world switcher, create world, characters» احذف الكتلة التالية **كاملة**:
>
> ```js
> function openCreateMenu(){ ... }
> function closeCreateMenu(){ ... }
> function startCreatedWorld(){ ... }
> ```
>
> ثم ألصق الكتلة الجديدة مكانها. **لا تلصق الجديد فوق القديم**: في `type="module"` تكرار
> `function startCreatedWorld` يعطي `SyntaxError` فيوقف الصفحة كلها.

```js
/* ===== Create World enhancements (agent 05) ===== */
const CW_LIMITS={hour:[0,23.9],density:[0.3,1.6],height:[0.5,1.6],nature:[0.2,2],traffic:[0,28],gems:[5,60],creatures:[0,30]};
const CW_EMOJI={city:'🏙️',night:'🌃',island:'🏝️',desert:'🏜️',snow:'❄️',jungle:'🌿',galaxy:'🌌',planet:'🪐',planet_ice:'🧊',planet_lava:'🌋'};
let cwStarting=false;

function cwNum(sel,range,fallback){
  const el=$(sel);
  const v=el?parseFloat(el.value):NaN;
  return Number.isFinite(v)?clamp(v,range[0],range[1]):fallback;
}
function cwNewSeed(){
  return 'w-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e5).toString(36);
}
function cwWorldDefs(){
  if(typeof WORLD_LIST!=='undefined'&&Array.isArray(WORLD_LIST)&&WORLD_LIST.length) return WORLD_LIST;
  return Object.keys(THEMES).filter(k=>k!=='custom').map(k=>({key:k,name:THEMES[k].name,tag:''}));
}
function cwRenderBiomes(){
  const box=$('#cwBiomes'); if(!box) return;
  const current=$('#cwBiome')?$('#cwBiome').value:'city';
  box.textContent='';
  const defs=[...cwWorldDefs(),{key:'random',name:'فاجئني',tag:'بيئة عشوائية'}];
  for(const def of defs){
    const th=THEMES[def.key];
    const lab=document.createElement('label'); lab.className='cwBiome';
    const inp=document.createElement('input');
    inp.type='radio'; inp.name='cwBiomeCard'; inp.value=def.key; inp.checked=def.key===current;
    const card=document.createElement('span'); card.className='cwBiomeCard';
    if(def.key==='random'||!th){ card.style.setProperty('--b1','#f5b942'); card.style.setProperty('--b2','#22d3ee'); }
    else{
      card.style.setProperty('--b1','#'+th.skyDay.getHexString());
      card.style.setProperty('--b2','#'+th.ground.toString(16).padStart(6,'0'));
    }
    const emo=document.createElement('b'); emo.textContent=CW_EMOJI[def.key]||(def.space?'🚀':'🌍');
    const nm=document.createElement('strong'); nm.textContent=def.name||(th?th.name:def.key);
    const tg=document.createElement('small'); tg.textContent=def.tag||'';
    card.append(emo,nm,tg); lab.append(inp,card); box.appendChild(lab);
  }
  if(!box.querySelector('input:checked')){
    const first=box.querySelector('input');
    if(first){ first.checked=true; $('#cwBiome').value=first.value; }
  }
}
function cwCharOptions(){
  const sel=$('#cwChar'); if(!sel) return null;
  if(!sel.options.length){
    for(const [k,ch] of Object.entries(CHARACTERS)){
      const o=document.createElement('option'); o.value=k; o.textContent=ch.name+' — '+ch.abilityName; sel.appendChild(o);
    }
    const ro=document.createElement('option'); ro.value='random'; ro.textContent='🎲 شخصية عشوائية'; sel.appendChild(ro);
  }
  return sel;
}
function cwSync(){
  const hour=cwNum('#cwHour',CW_LIMITS.hour,10)%24;
  const set=(sel,txt)=>{ const el=$(sel); if(el) el.textContent=txt; };
  set('#cwHourOut',formatClock(hour));
  set('#cwDensityOut',cwNum('#cwDensity',CW_LIMITS.density,1).toFixed(2)+'×');
  set('#cwHeightOut',cwNum('#cwHeight',CW_LIMITS.height,1).toFixed(2)+'×');
  set('#cwNatureOut',cwNum('#cwNature',CW_LIMITS.nature,1).toFixed(1)+'×');
  set('#cwTrafficOut',Math.round(cwNum('#cwTraffic',CW_LIMITS.traffic,10)));
  set('#cwGemsOut',Math.round(cwNum('#cwGems',CW_LIMITS.gems,25)));
  set('#cwCreaturesOut',Math.round(cwNum('#cwCreatures',CW_LIMITS.creatures,10)));
  const chKey=$('#cwChar')?$('#cwChar').value:'hero';
  const ch=CHARACTERS[chKey];
  set('#cwCharHint',chKey==='random'?'اختيار عشوائي كامل — خليها للحظ':(ch?ch.desc+' • '+ch.abilityName:''));
  const b=$('#cwBiome')?$('#cwBiome').value:'city';
  const bName=b==='random'?'بيئة عشوائية':(THEMES[b]?THEMES[b].name:b);
  const name=($('#cwName')?$('#cwName').value:'').trim()||'عالمي الجديد';
  const seed=($('#cwSeed')?$('#cwSeed').value:'').trim()||'تلقائية';
  const sum=$('#cwSummary');
  if(sum){
    sum.classList.remove('cwErr');
    sum.textContent='🌍 '+name+' • '+bName+' • '+formatClock(hour)+' • '+
      (chKey==='random'?'شخصية عشوائية':(ch?ch.name:''))+' • '+
      Math.round(cwNum('#cwGems',CW_LIMITS.gems,25))+' جوهرة • البذرة: '+seed;
  }
}
function cwFill(cfg){
  const put=(sel,v)=>{ const el=$(sel); if(el&&v!=null) el.value=v; };
  put('#cwName',cfg.name); put('#cwSeed',cfg.seed); put('#cwHour',cfg.hour);
  const sel=cwCharOptions(); if(sel&&cfg.character!=null) sel.value=cfg.character;
  put('#cwDensity',cfg.density); put('#cwHeight',cfg.height); put('#cwNature',cfg.nature);
  put('#cwTraffic',cfg.traffic); put('#cwGems',cfg.gems); put('#cwCreatures',cfg.creatures);
  const key=THEMES[cfg.biome]?cfg.biome:'random';
  $('#cwBiome').value=key;
  for(const r of $$('#cwBiomes input')) r.checked=r.value===key;
  cwSync();
}
function cwError(msg){
  const s=$('#cwSummary'); if(!s) return;
  s.classList.add('cwErr');
  s.textContent='⚠️ '+msg;
  s.scrollIntoView({block:'nearest'});
}
function openCreateMenu(){
  cwRenderBiomes();
  const sel=cwCharOptions();
  if(sel) sel.value=CHARACTERS[state.character]?state.character:'hero';
  const seedEl=$('#cwSeed');
  if(seedEl&&!seedEl.value) seedEl.value=cwNewSeed();
  cwSync();
  $('#createMenu').hidden=false;
  document.body.classList.add('cwLock');
  if(!isTouch) setTimeout(()=>{ if(!$('#createMenu').hidden) $('#cwName').focus({preventScroll:true}); },40);
}
function closeCreateMenu(){
  const box=$('#createMenu');
  if(!box||box.hidden) return;
  box.hidden=true;
  document.body.classList.remove('cwLock');
  if(state.mode==='paused') state.mode='game'; // نفس سلوك النسخة السابقة
}
async function startCreatedWorld(){
  if(cwStarting) return;
  /* ---------- جمع + تحقق ---------- */
  const nameRaw=($('#cwName').value||'').replace(/\s+/g,' ').trim();
  const name=(nameRaw||('عالمي الجميل '+randi(2,99))).slice(0,32);
  let seed=($('#cwSeed').value||'').trim().slice(0,40);
  if(!seed){ seed=cwNewSeed(); $('#cwSeed').value=seed; } // بذرة غير فارغة دائمًا: التكرار وأفضل نتيجة يعتمدان عليها
  const biome=$('#cwBiome').value;
  if(biome!=='random'&&!THEMES[biome]){ cwError('البيئة المختارة غير متاحة.'); return; }
  const charKey=$('#cwChar').value;
  const cfg={
    name, seed, biome,
    hour:cwNum('#cwHour',CW_LIMITS.hour,10),
    character:(charKey==='random'||CHARACTERS[charKey])?charKey:'hero',
    density:cwNum('#cwDensity',CW_LIMITS.density,1),
    height:cwNum('#cwHeight',CW_LIMITS.height,1),
    nature:cwNum('#cwNature',CW_LIMITS.nature,1),
    traffic:Math.round(cwNum('#cwTraffic',CW_LIMITS.traffic,10)),
    gems:Math.round(cwNum('#cwGems',CW_LIMITS.gems,25)),
    creatures:Math.round(cwNum('#cwCreatures',CW_LIMITS.creatures,10)),
  };
  /* ---------- الإطلاق ---------- */
  cwStarting=true;
  $('#createMenu').hidden=true;          // مهم: لا تغطِ شاشة التحميل (نفس z-index وترتيب DOM)
  document.body.classList.remove('cwLock');
  state.forceRebuild=true;
  const origRandom=Math.random;         // شبكة أمان لو رمى buildWorld قبل استرجاع Math.random
  try{
    await playWorld('custom',cfg);      // playWorld يحل random ويبني الثيم ويضبط الحالة بنفسه
  }catch(err){
    console.error('[CreateWorld] فشل بناء العالم:',err);
    Math.random=origRandom;
    $('#createMenu').hidden=false;
    document.body.classList.add('cwLock');
    cwError('تعذّر بناء العالم بهذه الإعدادات — جرّب إعدادات أخف.');
  }finally{
    cwStarting=false;
  }
}
function cwSurprise(){
  cwFill(randomWorldConfig(cwNewSeed())); // نفس مولّد العوالم الموجود
  startCreatedWorld();                    // انطلاق فوري؛ للاكتفاء بالملء احذف هذا السطر
}
function cwBind(){
  const box=$('#createMenu');
  if(!box) return;
  box.addEventListener('input',e=>{ if(e.target.closest('.cwBody')) cwSync(); });
  box.addEventListener('change',e=>{
    const t=e.target;
    if(t.matches('#cwBiomes input[type="radio"]')) $('#cwBiome').value=t.value;
    if(t.closest('.cwBody')) cwSync();
  });
  $$('#createMenu [data-hour]').forEach(b=>b.addEventListener('click',()=>{
    $('#cwHour').value=b.dataset.hour==='random'?(Math.random()*24).toFixed(1):b.dataset.hour;
    cwSync();
  }));
  $('#cwDice')?.addEventListener('click',()=>{ $('#cwSeed').value=cwNewSeed(); cwSync(); $('#cwSeed').focus({preventScroll:true}); });
  $('#cwCloseX')?.addEventListener('click',closeCreateMenu);
  box.addEventListener('click',e=>{ if(e.target===box) closeCreateMenu(); });
  addEventListener('keydown',e=>{
    if(box.hidden) return;
    if(e.code==='Escape'){ e.preventDefault(); closeCreateMenu(); }
    e.stopPropagation(); // اعزل اختصارات اللعبة (E/C/T/M/Esc) أثناء الكتابة داخل النافذة
  },true);
}
cwBind();
```

### 5.2 استبدل سطر ربط زر «فاجئني» القديم

> ابحث عن:
>
> ```js
> $('#btnCreateRandom').addEventListener('click',()=>{ $('#createMenu').hidden=true; state.forceRebuild=true; playWorld('custom',randomWorldConfig()); });
> ```
>
> واستبدله بـ:
>
> ```js
> $('#btnCreateRandom').addEventListener('click',cwSurprise);
> ```

### 5.3 (اختياري) زر «أنشئ عالمك» في الواجهة الرئيسية

`handlePlayAction` يدعم `create` مسبقًا. أضف الزر في الهيرو بجوار أزرار اللعب:

```html
<button class="btn btnGhost" data-play="create">🎨 أنشئ عالمك</button>
```

> ⚠️ يجب أن يكون الزر موجودًا في HTML **قبل** تنفيذ سطر الربط:
> `$$('[data-play]').forEach(btn=>btn.addEventListener('click',()=>handlePlayAction(btn.dataset.play)));`
> إذا أضفته من JavaScript بعد الربط فلن يعمل إلا إذا ربطته بنفسك.

---

## 6. خريطة الدمج (خلاصة)

1. **CSS:** داخل `<style>` الرئيسية قبل `</style>` (قسم 4).
2. **HTML:** استبدل عنصر `<div class="overlay" id="createMenu" hidden> … </div>` كاملًا (قسم 3).
3. **JS:** استبدل `openCreateMenu` + `closeCreateMenu` + `startCreatedWorld` بالكتلة الجديدة (قسم 5.1).
4. **JS:** استبدل سطر `#btnCreateRandom` (قسم 5.2).
5. *(اختياري)* زر الهيرو `data-play="create"` (قسم 5.3).
6. لا تلمس `#worldMenu` أو `playWorld` أو `makeTheme` — التحسين يتكامل معها كما هي.

---

## 7. تحذيرات مهمة

1. **لا تكرر تعريف الدوال.** `openCreateMenu` و`closeCreateMenu` و`startCreatedWorld` موجودة مسبقًا؛ في الموديول التكرار = `SyntaxError` يوقف كل اللعبة. استبدل، لا تلصق فوق.
2. **لا تنادِ `makeTheme` يدويًا ولا تضبط `state.worldSeed`.** النسخة الحالية من `playWorld(themeKey,cfg)` تفعل ذلك: `resolveRandomCfg` → `state.customCfg` → `state.worldSeed` → `state.character` → `makeTheme` → `themeKey='custom'`. أي تكرار قد يتضارب معها.
3. **أخفِ `#createMenu` قبل `playWorld`.** كل النوافذ `.overlay` بنفس `z-index:60`، وشاشة التحميل تأتي قبل `#createMenu` في DOM؛ لو بقيت النافذة ظاهرة فستغطي شاشة التحميل حتى يخفيها `playWorld` في النهاية.
4. **`state.forceRebuild=true` قبل الإطلاق.** عُرف موجود في الكود؛ ومع تمرير `cfg` يصبح `sameTheme=false` تلقائيًا، لكنه يحميك لو استدعيت `playWorld('custom')` بدون `cfg` لاحقًا.
5. **البذرة غير الفارغة شرط للتكرار.** `playWorld` يولّد بذرة داخلية إذا كانت فارغة، لكن `resolveRandomCfg` يكون قد استخدم الاسم لحل `random` قبلها. واجهتنا تضمن بذرة دائمًا.
6. **`density` و`height` غير مقصوصين داخل `makeTheme`.** اعتمد فقط على `cwNum` (0.3–1.6 و0.5–1.6). إرسال 5 مثلًا يرفع المباني لمستويات قد تحاصر اللاعب عند نقطة الظهور.
7. **الطبيعة لا تقبل صفرًا.** `const nat=cfg.nature||1` تعني أن 0 تصبح 1. لذلك الحد الأدنى في الواجهة 0.2. إن أردت صفرًا حقيقيًا فعدّل `makeTheme` إلى `cfg.nature ?? 1` (تغيير صغير لكنه جراحي — تحقق من كل مستخدمي `grass` لاحقًا).
8. **الساعة رقم صالح فقط.** `typeof cfg.hour==='number'` وإلا يرجع لوقت العالم الأصلي. واجهتنا تعطي 0–23.9؛ لا ترسل 24 (المنزلق يقصّها تلقائيًا).
9. **البيئة يجب أن تكون مفتاحًا في `THEMES` أو `'random'`.** لا تسمح أبدًا بـ `'custom'` كخيار: `makeTheme` تستبدل `THEMES.custom` عند كل بناء، وقد يحدث ازدواج/تسلسل غريب.
10. **الشخصية مفتاح صالح من `CHARACTERS` أو `'random'`.** قيمة غير صالحة تبني شخصية `hero` بصريًا بينما قدرات أخرى تُفحص بالاسم.
11. **`Math.random` داخل `buildWorld` يبدّل مؤقتًا بالبذرة.** لا تكتب كودًا يعتمد على `Math.random` أثناء البناء (مثل توليد بذرة ثانية). التوليد العشوائي في واجهتنا يحدث قبل `playWorld` فقط.
12. **Esc يعمل على مستويين.** المستمع العام يستأنف اللعب فقط في وضعي `game`/`paused`. لو ضغطت Esc والنافذة مفتوحة والوضع `paused` فسيستأنف اللعب خلف النافذة. مستمع `capture` في `cwBind` يغلق النافذة أولًا ويمنع الحدث من الوصول.
13. **قفل التمرير والتركيز.** `body.cwLock` يمنع تمرير الصفحة خلف النافذة، والجسم الداخلي `.cwBody` هو الذي يمرر. على اللمس لا نفرض التركيز على حقل الاسم حتى لا تنفتح لوحة المفاتيح فورًا.
14. **iOS لا يكبّر إلا إذا كان `font-size` أقل من 16px.** كل حقول النص والاختيار عندنا `1rem` (16px) تحديدًا لهذا.
15. **حرس النقر المزدوج.** `cwStarting` يمنع تنفيذ `startCreatedWorld` مرتين في نفس اللحظة؛ بدونها قد يبني `buildWorld` مشهدين متتاليين ويكسر المراجع.
16. **أفضل نتيجة مرتبطة بالبذرة.** `bestKey()` للعوالم المخصصة يستخدم `state.worldSeed` (أو الاسم). نفس البذرة بإعدادات مختلفة تشترك في أفضل نتيجة — هذا سلوك مقصود لكنه يستحق الانتباه.
17. **أضف أي زر جديد قبل ربط `[data-play]`.** الربط يتم مرة واحدة عند التحميل.
18. **ترتيب الملف مهم للأنماط.** ألصق CSS بعد قواعد `.field` و`.modal.wide` القديمة (أي قرب نهاية `<style>`) لتفوز محدداتنا ذات الأولوية `#createMenu`.
19. **لا تعِد استخدام أسماء `cw*` لدوال أخرى.** البادئة `cw` محجوزة لهذا التحسين داخل هذا المستند.
20. **اختبر دائمًا بعد الدمج:** افتح النافذة، كل الخيارات، زر «فاجئني»، الإلغاء، Esc، والنقر خارج النافذة، ثم العب عالمًا عاديًا للتأكد من عدم تسرب البذرة (يفعلها `playWorld` في الفرع `else`).

---

## 8. اختبر بهذا الترتيب

- [ ] افتح الصفحة من الهاتف (عرض 360px) ومن الكمبيوتر: النافذة كاملة، التذييل ظاهر، والجسم يمرر.
- [ ] كل بطاقات البيئة تظهر (10 + «فاجئني») بألوانها، واختيار الواحدة يحدّث الملخّص.
- [ ] حرّك كل المنزلقات إلى الحد الأدنى والأقصى: لا `NaN` ولا قيمة سالبة في الملخّص.
- [ ] اترك الاسم والبذرة فارغين واضغط «ابدأ»: يظهر اسم افتراضي وتتولّد بذرة وتُكتب في الحقل.
- [ ] أدخل اسمًا بطول 100 حرف وبذرة طويلة: يُقصّان إلى 32/40.
- [ ] اختر نفس البذرة ونفس الإعدادات مرتين: نفس العالم (قارن أول جوهرة على الخريطة المصغرة أو شكل المباني).
- [ ] غيّر الكثافة/الارتفاع فقط مع نفس البذرة: العالم يتغيّر (البذرة تثبّت العشوائية، والإعدادات تُطبَّق فوقها).
- [ ] اضغط «فاجئني»: يبدأ عالم فورًا، وإن فشل يكون النموذج مملوءًا بالقيم المولّدة.
- [ ] اضغط «ابدأ» بسرعة مرتين: لا يظهر خطأ ولا يتم بناء العالم مرتين.
- [ ] اضغط Esc والنافذة مفتوحة (منها ومن وضع الإيقاف المؤقت): تُغلق وحدها ولا يستأنف اللعب خلفها.
- [ ] اضغط «إلغاء»: تعود كما كنت (قائمة أو لعب).
- [ ] بعد عالم مخصص، العب «مدينة الشمس»: لا تتسرب البذرة (الاسم والعالم الافتراضيان).
- [ ] راجع Console: لا أخطاء، ولا تحذيرات Three.js جديدة.
