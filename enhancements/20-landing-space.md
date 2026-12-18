# 20 — مساحة الصفحة الرئيسية (Landing Space): العوالم الجديدة، الأبطال، المستقبل، والإعلانات

> **النطاق:** واجهة الـ Landing فقط في `index.html` — الـ Hero، شريط العوالم، قسم الشخصيات، قسم المستقبل الجديد، ومساحات AdSense. المحرك (`buildWorld`, `playWorld`, `THEMES`, `UPDATE` loop) خارج النطاق.
> **لا يعدّل هذا المستند `index.html`:** كل ما هنا مقتطفات جاهزة للدمج.
> **الهوية:** RTL عربي، خط Cairo، ذهبي `--gold:#f5b942` وسماوي `--cyan:#22d3ee`، زجاج ضبابي، حدود `--line`، زوايا `--radius`.
> **مكمّل لا مكرر:** الصفحة الرئيسية تطوّرت بالفعل عبر Enhancing Agents السابقة (11 العوالم الفضائية، 12 المولّد العشوائي، 14 الشخصيات، 16 الإعلانات). هذا المستند يفترض ما هو مدموج فعليًا في الملف ويبني فوقه: لا يعيد إضافة نافذة إنشاء أو أزرار عشوائي موجودة.

---

## 0) لقطة الحالة الحالية: ماذا يوجد في الـ Landing الآن؟

| العنصر | الحالة في `index.html` | ما يضيفه هذا المستند |
|--------|------------------------|----------------------|
| بطاقات العوالم الأساسية | 4 بطاقات كاملة `.card` (شمس، نيون، جزيرة، صحراء) | تبقى كما هي |
| العوالم الستة الجديدة | صف أزرار نصية `.worldChip` فقط (بدون أغلفة) | **شريط شرائح مصغّرة بأغلفة SVG** — القسم 1 |
| «عالم عشوائي» و«أنشئ عالمك» | زرّان `.worldChipGold` أسفل العوالم، و`handlePlayAction('random'/'create')` | **زرّان في الـ Hero** يعيدان استخدام نفس المنطق — القسم 2 |
| نافذة الإنشاء | `#createMenu` كاملة: اسم، بذرة، بيئة، وقت، شخصية، كثافة، طبيعة، مرور، جواهر، ارتفاع، كائنات | تبقى؛ لا تضف نافذة ثانية — تلميع اختياري فقط |
| مبدّل العوالم | `#worldMenu` + `WORLD_LIST` + `registerWorld()` | يُستثمر في قسم «عوالم المستقبل» — القسم 4 |
| الشخصيات الخارقة | قسم `#characters` + `renderCharacters()` + حفظ الاختيار في `localStorage` | **ترقية بصرية وظيفية** — القسم 3 |
| الإعلانات | `.adSlot#adSlotGames` واحد بعد العوالم | **خريطة مواضع AdSense** — القسم 5 |
| العدّادات والنصوص | الـ Hero يقول «ثمانية عوالم» والعدّاد `8` بينما `WORLD_LIST` فيها **10** | توحيد العدد وربطه بالمصدر — القسم 6 |

**رموز مهمة موجودة بالفعل:**
- `playWorld(themeKey, cfg)` يتولى العالم المخصص: `resolveRandomCfg`, `makeTheme`, البذرة، الشخصية، ثم إعادة البناء.
- `state.forceRebuild` يُجبر إعادة بناء العالم عند تغيير البطل أو توليد عالم جديد.
- `handlePlayAction(key)` يوجّه `random` → `playWorld('custom', randomWorldConfig())`، و`create` → `openCreateMenu()`، وأي مفتاح آخر → `playWorld(key)`.
- `window.registerWorld(def)` يضيف عالمًا إلى `THEMES` و`WORLD_LIST` فيظهر فورًا في مبدّل العوالم.

---

## جدول الأثر (العمل المتبقي من الأعلى إلى الأقل)

| # | التحسين | الأثر | الجهد | يعتمد على |
|---|---------|-------|-------|-----------|
| 1 | شريط الشرائح المصغّرة للعوالم الستة (أغلفة SVG) | ⭐⭐⭐⭐ يحوّل أزرارًا نصية إلى محتوى مرئي قابل للنقر | منخفض | HTML/CSS فقط |
| 2 | زرّا «عالم عشوائي» و«أنشئ عالمك» في الـ Hero | ⭐⭐⭐⭐ فعل فوري أعلى الصفحة بدون تمرير | منخفض جدًا | HTML/CSS (صفر JS) |
| 3 | ترقية بطاقات الشخصيات الخارقة | ⭐⭐⭐ تحسين المقارنة والاختيار البصري | متوسط | استبدال `renderCharacters()` |
| 4 | قسم «عوالم المستقبل» | ⭐⭐ إثبات قابلية التوسّع: `registerWorld` جاهز | منخفض | HTML/CSS + سطر JS |
| 5 | خريطة مواضع AdSense | ⭐⭐ أثر تجاري مع الحفاظ على التجربة | منخفض | HTML/CSS (لا تفعيل الآن) |
| 6 | توحيد العدّاد والنصوص على 10 عوالم | ⭐ صدق المحتوى | منخفض جدًا | HTML |

---

## 1) شريط الشرائح المصغّرة للعوالم الستة — أعلى أثر بصري

### المشكلة

العوالم الستة الجديدة — مدينة الثلج، غابة الأمازون، مجرة النجوم، كوكب الغيوم، كوكب الجليد، كوكب الحمم — موجودة في اللعب منذ مدة وتعرضها الرئيسية كأزرار نصية صغيرة فقط:

```html
<button class="worldChip" data-play="snow"><i style="background:#9fd4f2"></i>مدينة الثلج</button>
```

الزائر لا يرى «غابة» ولا «مجرة» ولا «حمم»؛ يرى كلمات. بينما البطاقات الأربع الأساسية لها أغلفة SVG كاملة. النتيجة: أغلى محتوى في الموقع يبدو كروابط ثانوية.

### الحل

استبدال صف `.moreWorlds` بشريط أفقي من شرائح مصغّرة (Mini Cards) لكل عالم جديد، بزر لعب يعمل عبر `data-play` الحالي، ونتيجة أفضل عبر `data-best-for` الحالي. يبقى زرّا «عالم عشوائي» و«أنشئ عالمك» لكن ينتقلان إلى ترويسة الشريط.

**التمرير:** أفقي أصلي (`overflow-x:auto` + `scroll-snap`) — يعمل بالسحب على الجوال، بالـ Trackpad على الكمبيوتر، وبالأسهم عند التركيز بلوحة المفاتيح. لا JS إطلاقًا.

### HTML

استبدل الكتلة التي تبدأ بـ `<div class="wrap moreWrap">` وتنتهي بعد `.adSlot` بما يلي (**احتفظ بمساحة الإعلان — هي موجودة فعلًا**):

```html
<div class="wrap moreWrap">
  <div class="worldsMoreHead">
    <h3>عوالم جديدة وصلت</h3>
    <span class="newPill">جديد</span>
    <div class="railActions">
      <button class="worldChip worldChipGold" data-play="random">🎲 عالم عشوائي</button>
      <button class="worldChip worldChipGold" data-play="create">✦ أنشئ عالمك</button>
    </div>
    <span class="railHint">اسحب ←</span>
  </div>

  <div class="worldRail" tabindex="0" aria-label="شريط العوالم الجديدة">

    <!-- مدينة الثلج -->
    <article class="miniCard" style="--a1:#7dd3fc;--a2:#e0f2fe">
      <div class="miniCover">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs><linearGradient id="wSnowSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb8e6"/><stop offset=".65" stop-color="#cfe8fa"/><stop offset="1" stop-color="#f4fbff"/></linearGradient></defs>
          <rect width="400" height="220" fill="url(#wSnowSky)"/>
          <circle cx="318" cy="46" r="26" fill="#fff3c4" opacity=".9"/>
          <g fill="#8fa9c2"><rect x="16" y="92" width="48" height="98"/><rect x="72" y="66" width="54" height="124"/><rect x="146" y="104" width="42" height="86"/><rect x="246" y="62" width="58" height="128"/><rect x="314" y="92" width="46" height="98"/><rect x="368" y="116" width="32" height="74"/></g>
          <g fill="#eef7fd"><path d="M12 94h56l-7-11H19z"/><path d="M68 68h62l-8-12H76z"/><path d="M142 106h50l-7-11H149z"/><path d="M242 64h66l-8-12H250z"/><path d="M310 94h54l-7-11H317z"/><path d="M364 118h40l-6-10h-28z"/></g>
          <rect x="176" y="48" width="64" height="142" fill="#d8ecfa"/>
          <rect x="176" y="48" width="64" height="10" fill="#ffffff" opacity=".8"/>
          <g fill="#7fd0ff" opacity=".85"><rect x="186" y="66" width="9" height="11"/><rect x="204" y="66" width="9" height="11"/><rect x="222" y="66" width="9" height="11"/><rect x="186" y="90" width="9" height="11"/><rect x="222" y="90" width="9" height="11"/><rect x="204" y="114" width="9" height="11"/><rect x="186" y="138" width="9" height="11"/><rect x="222" y="138" width="9" height="11"/></g>
          <rect y="188" width="400" height="32" fill="#f7fbff"/>
          <path d="M0 192 Q90 180 170 192 T400 188 V220 H0Z" fill="#ffffff"/>
          <g fill="#2f6b46"><path d="M54 190l16-38 16 38z"/><path d="M62 172l8-18 8 18z"/><path d="M330 190l14-32 14 32z"/></g>
          <g fill="#ffffff" opacity=".85"><circle cx="40" cy="40" r="2.2"/><circle cx="90" cy="24" r="1.7"/><circle cx="150" cy="52" r="2"/><circle cx="220" cy="30" r="1.6"/><circle cx="280" cy="78" r="2.2"/><circle cx="360" cy="60" r="1.8"/><circle cx="120" cy="96" r="1.5"/><circle cx="250" cy="16" r="1.8"/></g>
        </svg>
        <span class="miniTag">ثلج • شتاء</span><span class="miniNew">جديد</span>
      </div>
      <div class="miniBody">
        <h3>مدينة الثلج</h3>
        <p>مدينة جليدية ناصعة البياض مع بطاريق وكلاب ثلجية وأشجار صنوبر.</p>
        <div class="miniFoot"><button class="miniPlay" data-play="snow">العب</button><small>أفضل نتيجة <b data-best-for="snow">0</b></small></div>
      </div>
    </article>

    <!-- غابة الأمازون -->
    <article class="miniCard" style="--a1:#4ade80;--a2:#0d9488">
      <div class="miniCover">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs><linearGradient id="wJungleSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc7a8"/><stop offset=".6" stop-color="#bfe8cf"/><stop offset="1" stop-color="#e8f5dc"/></linearGradient></defs>
          <rect width="400" height="220" fill="url(#wJungleSky)"/>
          <circle cx="312" cy="46" r="24" fill="#fff0b8" opacity=".85"/>
          <path d="M0 150 Q120 128 220 150 T400 142 V220 H0Z" fill="#2f7a47"/>
          <path d="M0 176 Q140 158 250 178 T400 172 V220 H0Z" fill="#1d5a35"/>
          <path d="M0 196 Q120 184 230 198 T400 192 V220 H0Z" fill="#0e7a6e"/>
          <g stroke="#6d4c2f" stroke-width="10" fill="none" stroke-linecap="round"><path d="M56 200 Q48 140 70 96"/><path d="M340 202 Q352 150 330 100"/><path d="M196 202 Q190 150 210 118"/></g>
          <g fill="#2f8a4e"><ellipse cx="70" cy="84" rx="58" ry="34"/><ellipse cx="30" cy="104" rx="38" ry="24"/><ellipse cx="112" cy="104" rx="42" ry="24"/><ellipse cx="330" cy="88" rx="62" ry="36"/><ellipse cx="292" cy="108" rx="36" ry="22"/><ellipse cx="372" cy="108" rx="36" ry="22"/><ellipse cx="210" cy="106" rx="46" ry="26"/></g>
          <g fill="#4c9a5c"><ellipse cx="84" cy="72" rx="38" ry="20"/><ellipse cx="314" cy="76" rx="40" ry="20"/><ellipse cx="222" cy="96" rx="28" ry="15"/></g>
          <path d="M150 96 q14 -12 28 0 q-14 -4 -28 0" fill="#f59e0b"/>
          <path d="M160 90 q8 -8 16 0" fill="#ef4444"/>
          <rect y="208" width="400" height="12" fill="#1b4a2c"/>
        </svg>
        <span class="miniTag">غابة • أدغال</span><span class="miniNew">جديد</span>
      </div>
      <div class="miniBody">
        <h3>غابة الأمازون</h3>
        <p>أدغال كثيفة وأشجار شاهقة وقرود وطيور ملوّنة. ميدان «الطائر الخارق».</p>
        <div class="miniFoot"><button class="miniPlay" data-play="jungle">العب</button><small>أفضل نتيجة <b data-best-for="jungle">0</b></small></div>
      </div>
    </article>

    <!-- مجرة النجوم -->
    <article class="miniCard" style="--a1:#a78bfa;--a2:#22d3ee">
      <div class="miniCover">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="wGalaxySky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05030f"/><stop offset=".65" stop-color="#1b1040"/><stop offset="1" stop-color="#2b1055"/></linearGradient>
            <radialGradient id="wGalaxyNebula" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7c3aed" stop-opacity=".55"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/></radialGradient>
          </defs>
          <rect width="400" height="220" fill="url(#wGalaxySky)"/>
          <ellipse cx="120" cy="80" rx="130" ry="70" fill="url(#wGalaxyNebula)"/>
          <ellipse cx="300" cy="60" rx="110" ry="60" fill="url(#wGalaxyNebula)" opacity=".7"/>
          <g fill="#fff"><circle cx="30" cy="30" r="1.6"/><circle cx="90" cy="18" r="1.2"/><circle cx="150" cy="44" r="1.8"/><circle cx="220" cy="22" r="1.3"/><circle cx="280" cy="40" r="1.7"/><circle cx="350" cy="26" r="1.4"/><circle cx="380" cy="70" r="1.8"/><circle cx="60" cy="70" r="1.2"/><circle cx="190" cy="80" r="1.5"/><circle cx="330" cy="90" r="1.2"/><circle cx="20" cy="110" r="1.4"/><circle cx="260" cy="66" r="1.6"/></g>
          <circle cx="86" cy="58" r="34" fill="#8b5cf6"/>
          <circle cx="86" cy="58" r="34" fill="url(#wGalaxyNebula)" opacity=".5"/>
          <ellipse cx="86" cy="58" rx="56" ry="14" fill="none" stroke="#22d3ee" stroke-width="4" opacity=".8" transform="rotate(-18 86 58)"/>
          <g fill="#0a0c18"><rect x="0" y="140" width="44" height="80"/><rect x="52" y="120" width="34" height="100"/><rect x="94" y="150" width="30" height="70"/><rect x="132" y="112" width="40" height="108"/><rect x="180" y="146" width="28" height="74"/><rect x="216" y="126" width="36" height="94"/><rect x="260" y="154" width="30" height="66"/><rect x="298" y="118" width="42" height="102"/><rect x="348" y="142" width="32" height="78"/><rect x="388" y="158" width="12" height="62"/></g>
          <g><rect x="58" y="132" width="6" height="8" fill="#22d3ee"/><rect x="72" y="150" width="6" height="8" fill="#f472b6"/><rect x="140" y="124" width="6" height="8" fill="#facc15"/><rect x="156" y="146" width="6" height="8" fill="#22d3ee"/><rect x="224" y="138" width="6" height="8" fill="#f472b6"/><rect x="240" y="160" width="6" height="8" fill="#22d3ee"/><rect x="306" y="130" width="6" height="8" fill="#22d3ee"/><rect x="324" y="152" width="6" height="8" fill="#facc15"/></g>
          <rect y="206" width="400" height="14" fill="#07080f"/>
          <rect x="70" y="202" width="250" height="4" fill="#22d3ee" opacity=".4"/>
        </svg>
        <span class="miniTag">فضاء • نيون</span><span class="miniNew">جديد</span>
      </div>
      <div class="miniBody">
        <h3>مجرة النجوم</h3>
        <p>مدينة فضائية بين النجوم، كواكب عملاقة في السماء وروبوتات في الشوارع.</p>
        <div class="miniFoot"><button class="miniPlay" data-play="galaxy">العب</button><small>أفضل نتيجة <b data-best-for="galaxy">0</b></small></div>
      </div>
    </article>

    <!-- كوكب الغيوم -->
    <article class="miniCard" style="--a1:#e879f9;--a2:#f9a8d4">
      <div class="miniCover">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs><linearGradient id="wCloudSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2c5e"/><stop offset=".55" stop-color="#8b5cf6"/><stop offset="1" stop-color="#f9a8d4"/></linearGradient></defs>
          <rect width="400" height="220" fill="url(#wCloudSky)"/>
          <circle cx="310" cy="54" r="30" fill="#ffe9a3" opacity=".25"/>
          <g fill="#f5d0fe" opacity=".35"><ellipse cx="90" cy="60" rx="70" ry="18"/><ellipse cx="150" cy="44" rx="50" ry="14"/><ellipse cx="300" cy="92" rx="80" ry="18"/><ellipse cx="60" cy="110" rx="56" ry="14"/></g>
          <g fill="#5a3b46"><rect x="120" y="122" width="56" height="66"/><rect x="182" y="140" width="40" height="48"/><rect x="252" y="112" width="62" height="76"/><rect x="320" y="142" width="44" height="46"/></g>
          <g fill="#e9b8ff" opacity=".8"><rect x="132" y="134" width="9" height="10"/><rect x="150" y="134" width="9" height="10"/><rect x="132" y="156" width="9" height="10"/><rect x="264" y="124" width="9" height="10"/><rect x="282" y="124" width="9" height="10"/><rect x="264" y="146" width="9" height="10"/><rect x="196" y="150" width="8" height="9"/><rect x="332" y="152" width="8" height="9"/></g>
          <g fill="#9c5a4a"><ellipse cx="148" cy="106" rx="34" ry="12"/><ellipse cx="283" cy="96" rx="40" ry="14"/><ellipse cx="70" cy="148" rx="26" ry="9"/></g>
          <g fill="#7a4a58"><path d="M40 150 q40 -22 80 0 q10 32 -40 32 q-50 0 -40 -32z"/></g>
          <path d="M0 190 Q120 178 200 192 T400 188 V220 H0Z" fill="#6b3f3f"/>
          <path d="M0 204 Q140 194 260 206 T400 202 V220 H0Z" fill="#4a2b30"/>
        </svg>
        <span class="miniTag">فضاء • غيوم</span><span class="miniNew">جديد</span>
      </div>
      <div class="miniBody">
        <h3>كوكب الغيوم</h3>
        <p>كوكب بنفسجي تحوم فوقه جزر عائمة وسحب وردية وجاذبية منخفضة.</p>
        <div class="miniFoot"><button class="miniPlay" data-play="planet">العب</button><small>أفضل نتيجة <b data-best-for="planet">0</b></small></div>
      </div>
    </article>

    <!-- كوكب الجليد -->
    <article class="miniCard" style="--a1:#93c5fd;--a2:#67e8f9">
      <div class="miniCover">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="wIceSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a7fa8"/><stop offset=".55" stop-color="#a8cfe8"/><stop offset="1" stop-color="#eef8ff"/></linearGradient>
            <linearGradient id="wIceCrystal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f7ff"/><stop offset="1" stop-color="#7fb2d9"/></linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#wIceSky)"/>
          <circle cx="320" cy="44" r="24" fill="#fff5cf" opacity=".8"/>
          <path d="M-20 80 Q80 30 180 70 T420 50" fill="none" stroke="#34d399" stroke-width="14" opacity=".25"/>
          <path d="M-20 100 Q100 50 200 90 T420 70" fill="none" stroke="#22d3ee" stroke-width="10" opacity=".3"/>
          <g fill="url(#wIceCrystal)"><path d="M60 190 L84 80 L108 190Z"/><path d="M130 190 L150 110 L170 190Z"/><path d="M270 190 L294 70 L318 190Z"/><path d="M330 190 L348 120 L366 190Z"/></g>
          <g fill="#ffffff" opacity=".55"><path d="M84 80 L84 190 L96 190Z"/><path d="M294 70 L294 190 L306 190Z"/></g>
          <g fill="#9fb8cc"><rect x="20" y="120" width="34" height="70"/><rect x="180" y="136" width="28" height="54"/><rect x="218" y="118" width="32" height="72"/><rect x="370" y="132" width="26" height="58"/></g>
          <g fill="#e8f7ff" opacity=".8"><path d="M16 122h42l-5-9H22z"/><path d="M176 138h36l-5-9h-25z"/><path d="M214 120h40l-5-9h-29z"/></g>
          <rect y="190" width="400" height="30" fill="#f7fcff"/>
          <path d="M0 194 Q100 182 190 194 T400 190 V220 H0Z" fill="#ffffff"/>
          <g fill="#ffffff" opacity=".8"><circle cx="40" cy="40" r="1.8"/><circle cx="120" cy="26" r="1.4"/><circle cx="200" cy="50" r="1.7"/><circle cx="260" cy="30" r="1.4"/><circle cx="360" cy="66" r="1.6"/></g>
        </svg>
        <span class="miniTag">فضاء • جليد</span><span class="miniNew">جديد</span>
      </div>
      <div class="miniBody">
        <h3>كوكب الجليد</h3>
        <p>سهول متجمدة وأبراج بلورية وشفق قطبي، وبطاريق وروبوتات صامدة.</p>
        <div class="miniFoot"><button class="miniPlay" data-play="planet_ice">العب</button><small>أفضل نتيجة <b data-best-for="planet_ice">0</b></small></div>
      </div>
    </article>

    <!-- كوكب الحمم -->
    <article class="miniCard" style="--a1:#fb923c;--a2:#f43f5e">
      <div class="miniCover">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="wLavaSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c0708"/><stop offset=".6" stop-color="#7f1d1d"/><stop offset="1" stop-color="#ff8a3c"/></linearGradient>
            <linearGradient id="wLavaFlow" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f97316"/><stop offset=".5" stop-color="#facc15"/><stop offset="1" stop-color="#f97316"/></linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#wLavaSky)"/>
          <circle cx="312" cy="48" r="22" fill="#ff6a3c" opacity=".55"/>
          <path d="M0 160 L90 80 L180 160 Z" fill="#2a1412"/>
          <path d="M96 160 L180 92 L264 160Z" fill="#1c0f0d"/>
          <path d="M210 160 L300 70 L390 160Z" fill="#2a1412"/>
          <path d="M300 70 l10 16 l-20 0z" fill="#f97316"/>
          <path d="M90 80 l9 14 l-18 0z" fill="#fb923c"/>
          <path d="M0 160 Q100 146 200 162 T400 156 V220 H0Z" fill="#3a2420"/>
          <path d="M0 178 Q120 164 240 182 T400 176 V220 H0Z" fill="#221514"/>
          <path d="M20 220 Q80 186 140 196 Q200 206 250 182 Q300 160 380 178 L400 220Z" fill="url(#wLavaFlow)" opacity=".9"/>
          <g fill="#0f0706"><rect x="36" y="132" width="30" height="40"/><rect x="120" y="144" width="24" height="28"/><rect x="328" y="136" width="34" height="36"/></g>
          <g fill="#facc15" opacity=".8"><rect x="46" y="142" width="8" height="9"/><rect x="130" y="152" width="7" height="8"/><rect x="340" y="146" width="8" height="9"/></g>
          <g fill="#fb923c" opacity=".7"><circle cx="60" cy="60" r="2"/><circle cx="140" cy="40" r="1.6"/><circle cx="250" cy="56" r="2.2"/><circle cx="350" cy="36" r="1.5"/><circle cx="200" cy="30" r="1.8"/></g>
        </svg>
        <span class="miniTag">فضاء • حمم</span><span class="miniNew">جديد</span>
      </div>
      <div class="miniBody">
        <h3>كوكب الحمم</h3>
        <p>براكين متوهجة وأنهار حمم تحت سماء قرمزية. أصعب عالم في المجموعة.</p>
        <div class="miniFoot"><button class="miniPlay" data-play="planet_lava">العب</button><small>أفضل نتيجة <b data-best-for="planet_lava">0</b></small></div>
      </div>
    </article>

  </div>

  <!-- AdSense: الصق كود الإعلان هنا مستقبلًا (data-ad-client / data-ad-slot) -->
  <div class="adSlot" id="adSlotGames" aria-label="مساحة إعلانية">
    <span>مساحة إعلانية — ستُفعّل مستقبلًا عبر AdSense</span>
  </div>
</div>
```

### CSS

ألصق قبل `</style>`:

```css
/* ===== [20-1] شريط العوالم المصغّر ===== */
.worldsMoreHead{display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap}
.worldsMoreHead h3{font-size:1.15rem;font-weight:900}
.newPill{background:linear-gradient(135deg,var(--gold2),var(--gold));color:#241300;border-radius:999px;padding:3px 11px;font-size:.7rem;font-weight:900}
.railActions{display:flex;gap:8px;flex-wrap:wrap}
.railHint{margin-inline-start:auto;color:var(--muted);font-size:.78rem;font-weight:700}

.worldRail{display:grid;grid-auto-flow:column;grid-auto-columns:clamp(230px,64vw,280px);gap:16px;
  overflow-x:auto;padding:4px 2px 16px;scroll-snap-type:x mandatory;
  scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
.worldRail::-webkit-scrollbar{display:none}
.worldRail:focus-visible{outline:3px solid rgba(34,211,238,.9);outline-offset:4px;border-radius:18px}

.miniCard{--a1:var(--gold);--a2:#ff7a3c;scroll-snap-align:start;position:relative;overflow:hidden;
  background:linear-gradient(145deg,rgba(255,255,255,.10),rgba(255,255,255,.035) 45%,rgba(255,255,255,.06));
  border:1px solid var(--line);border-radius:18px;
  -webkit-backdrop-filter:blur(18px) saturate(165%);backdrop-filter:blur(18px) saturate(165%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.17),0 18px 44px rgba(0,0,0,.35);
  transition:transform .3s,border-color .3s,box-shadow .3s}
.miniCard:hover{transform:translateY(-5px);border-color:color-mix(in srgb,var(--a1) 60%,transparent);
  box-shadow:0 22px 48px rgba(0,0,0,.45),0 0 0 1px color-mix(in srgb,var(--a1) 35%,transparent)}
.miniCover{position:relative;height:132px;overflow:hidden}
.miniCover svg{width:100%;height:100%;display:block;transition:transform .8s cubic-bezier(.22,1,.36,1)}
.miniCard:hover .miniCover svg{transform:scale(1.09)}
.miniCover::after{content:'';position:absolute;inset:auto 0 0;height:56px;pointer-events:none;
  background:linear-gradient(180deg,transparent,rgba(10,16,30,.9))}
.miniTag{position:absolute;top:10px;inset-inline-start:10px;z-index:2;background:rgba(0,0,0,.55);
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.25);
  color:#fff;font-size:.68rem;font-weight:900;padding:4px 10px;border-radius:999px}
.miniNew{position:absolute;top:10px;inset-inline-end:10px;z-index:2;background:linear-gradient(135deg,var(--a1),var(--a2));
  color:#08101f;font-size:.66rem;font-weight:900;padding:4px 10px;border-radius:999px}
.miniBody{padding:14px 15px 16px}
.miniBody h3{font-size:1.05rem;font-weight:900}
.miniBody p{color:var(--muted);font-size:.8rem;font-weight:600;line-height:1.65;margin:3px 0 12px;min-height:2.6em}
.miniFoot{display:flex;align-items:center;gap:8px}
.miniPlay{border:0;border-radius:11px;padding:9px 18px;font-family:inherit;font-weight:900;font-size:.88rem;
  color:#08101f;background:linear-gradient(135deg,var(--a1),var(--a2));
  box-shadow:0 8px 20px -6px color-mix(in srgb,var(--a1) 55%,transparent);transition:.2s}
.miniPlay:hover{transform:scale(1.05)}
.miniFoot small{margin-inline-start:auto;color:var(--muted);font-weight:800;font-size:.7rem}
.miniFoot small b{color:var(--gold2)}
@media(max-width:640px){.railHint{display:none}.worldsMoreHead h3{font-size:1rem}}
```

### لماذا يعمل بدون JS؟

- كل زر `miniPlay` يحمل `data-play="snow"`… والوحدة تربط كل `[data-play]` عند الإقلاع بـ `handlePlayAction`.
- `data-best-for="snow"` يقرأ تلقائيًا من `getBest('snow')` عبر `updateBestLabels()`.
- التمرير والـ snap والتركيز كلها CSS/HTML أصلية.

> **بديل خفيف جدًا** إن لم ترغب في استبدال الأزرار النصية دفعة واحدة: أضف داخل كل `.worldChip` مصغّرًا SVG بحجم ثابت بدل `<i>` الملونة:
> ```html
> <button class="worldChip" data-play="snow">
>   <svg width="26" height="16" viewBox="0 0 400 220" aria-hidden="true"><rect width="400" height="220" fill="#cfe8fa"/><path d="M0 190h400v30H0z" fill="#fff"/><rect x="160" y="40" width="80" height="150" fill="#d8ecfa"/></svg>
>   مدينة الثلج
> </button>
> ```
> ثم `.worldChip svg{border-radius:5px;flex:none;overflow:hidden}`. لكن الشريط الكامل هو الحل الموصى به.

---

## 2) زرّا «عالم عشوائي» و«أنشئ عالمك» في الـ Hero

### الفكرة

الزرّان موجودان أسفل العوالم لكن الزائر يراهما بعد التمرير. رفعهما إلى الـ Hero يعني أن أول ما يراه الزائر: العب، أو ولّد عالمًا فورًا، أو اصنع عالمك.

### HTML

ابحث عن `<div class="heroBtns">` واستبدل محتواه:

```html
<div class="heroBtns">
  <button class="btn btnGold" data-play="city">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3l16 9-16 9z"/></svg>
    العب الآن مجانًا
  </button>
  <button class="btn btnCyan" data-play="random">
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.4" fill="currentColor" stroke="none"/></svg>
    عالم عشوائي
  </button>
  <button class="btn btnGhost" data-play="create">✦ أنشئ عالمك</button>
  <a class="btn btnGhost" href="#games">اختر عالمك</a>
</div>
```

### CSS

```css
/* ===== [20-2] زر Hero سماوي ===== */
.btnCyan{background:linear-gradient(135deg,#67e8f9,#22d3ee 55%,#0ea5e9);color:#06222b;
  box-shadow:0 16px 38px rgba(34,211,238,.32)}
.btnCyan:hover{transform:translateY(-3px) scale(1.02);box-shadow:0 22px 48px rgba(34,211,238,.5),
  0 0 0 1px rgba(103,232,249,.4)}
```

### صفر JS

`handlePlayAction` يستقبل المفتاحين أصلًا:

```js
if(key==='random'){ state.forceRebuild=true; playWorld('custom',randomWorldConfig()); return; }
if(key==='create'){ openCreateMenu(); return; }
playWorld(key);
```

لذلك لا تضف مستمعًا جديدًا ولا دالة جديدة — فقط الزرّان بالـ `data-play` الصحيحين. أي تكرار للتوصيل سيسبب فتح النافذة مرتين.

> **موبايل:** الصف `.heroBtns` يستخدم `flex-wrap` أصلًا؛ على 360px ستكون الأزرار 2×2 أو زرًا في كل سطر. لا حاجة لتعديل إضافي. إن أردت اختصار النص على الشاشات الصغيرة: `@media(max-width:420px){.heroBtns .btn{padding:13px 20px;font-size:1rem}}`.

---

## 3) ترقية قسم الشخصيات الخارقة

### الحالة

القسم موجود (`#characters`) ويُبنى من `renderCharacters()`، والاختيار يُحفظ في `localStorage` ويُقرأ عند الإقلاع، وتغيير البطل يضبط `state.forceRebuild=true`. البطاقات الحالية نصية:

```js
b.innerHTML=`<b>${ch.name}</b><span>${ch.desc}</span><em>${ch.abilityName}</em>`;
```

### الترقية المقترحة

1. أيقونة كبيرة لكل بطل تعبّر عن قدرته (Emoji متوافق مع كل المنصات، قابل للاستبدال بـ SVG لاحقًا).
2. `aria-pressed` صريح للبطاقة المختارة.
3. شارة ✓ بصرية (CSS) بدل الاعتماد على لون الحدود وحده.
4. نص الـ note يذكر أن التغيير سيُطبّق على العالم التالي.

### JS

استبدل دالة `renderCharacters()` الحالية بهذه النسخة (نفس السلوك + الترقية):

```js
const CHAR_ICONS={hero:'🦸',runner:'🏃',acrobat:'🤸',magnet:'🧲',flyer:'🕊️',night:'🌙'};
function renderCharacters(){
  const grid=$('#charGrid'); if(!grid) return;
  grid.innerHTML='';
  for(const [key,ch] of Object.entries(CHARACTERS)){
    const active=state.character===key;
    const b=document.createElement('button'); b.type='button';
    b.className='charCard'+(active?' active':'');
    b.setAttribute('aria-pressed', active?'true':'false');
    b.innerHTML=`<span class="charIcon" aria-hidden="true">${CHAR_ICONS[key]||'🦸'}</span>
      <b>${ch.name}</b><span>${ch.desc}</span><em>${ch.abilityName}</em>`;
    b.addEventListener('click',()=>{
      state.character=key; state.forceRebuild=true;
      try{ localStorage.setItem('owg_char',key); }catch(e){}
      renderCharacters(); AudioSys.click();
      const note=$('#charNote');
      if(note) note.textContent='اخترت: '+ch.name+' — '+ch.abilityName+' • ستُطبَّق على العالم التالي';
    });
    grid.appendChild(b);
  }
}
```

### CSS

أضف فوق الأنماط الحالية لـ `.charCard`:

```css
/* ===== [20-3] ترقية بطاقات الأبطال ===== */
.charCard{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:start}
.charCard:focus-visible{outline:3px solid rgba(34,211,238,.95);outline-offset:3px}
.charIcon{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-size:1.45rem;
  margin-bottom:6px;background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.32)}
.charCard.active .charIcon{background:rgba(245,185,66,.18);border-color:rgba(245,185,66,.5)}
.charCard.active::after{content:'✓';position:absolute;top:10px;inset-inline-end:10px;width:22px;height:22px;
  border-radius:50%;display:grid;place-items:center;background:var(--gold);color:#241300;
  font-size:.72rem;font-weight:900;box-shadow:0 4px 12px rgba(245,185,66,.45)}
@media(max-width:420px){.charGrid{grid-template-columns:1fr 1fr;gap:10px}.charCard{padding:14px 12px}.charCard span:not(.charIcon){display:none}}
```

> لا حاجة لتعديل `state` أو `localStorage` أو `#cwChar` — كلها تعمل بالفعل. الأيقونة مجرد طبقة إضافية.

---

## 4) قسم «عوالم المستقبل» — قابلية التوسّع المثبتة في الكود

### الفكرة

المحرك يملك بالفعل `WORLD_LIST` و`registerWorld(def)` و`window.registerWorld`:

```js
function registerWorld(def){
  if(!def||!def.key||!def.theme) throw new Error('registerWorld: مطلوب {key, name, theme}');
  THEMES[def.key]=def.theme;
  WORLD_LIST.push({key:def.key,name:def.name,tag:def.tag||'عالم جديد',space:!!def.space});
  return def.key;
}
```

أي أن «إضافة عالم» ليست وعدًا تسويقيًا؛ هي سطر واحد. القسم يشرح ذلك للزائر ويعرض خريطة توسّع صادقة بدل إخفائها.

### HTML

ألصق بعد `</section>` الخاصة بقسم «طريقة اللعب» (`#how`، الذي يحتوي الـ CTA) وقبل `</main>`:

```html
<!-- [20-4] عوالم المستقبل -->
<section class="section wrap" id="future">
  <div class="secHead" data-ghost="المستقبل">
    <div class="kicker">عالم يتوسّع بلا توقف</div>
    <h2>عوالم المستقبل</h2>
    <p>المحرك واحد والعوالم بيانات: أضف تعريفًا واحدًا فيظهر عالم جديد في القائمة ويعمل فورًا.</p>
  </div>

  <div class="futureGrid">
    <article class="futureCard live">
      <span class="fTag">متاح الآن</span>
      <b><span data-world-count>10</span> عوالم</b>
      <p>مدن، جزيرة، صحراء، ثلج، أدغال، مجرة وثلاثة كواكب فضائية… والعدد يتوسّع عبر <code>registerWorld</code>.</p>
    </article>

    <article class="futureCard soon">
      <span class="fTag">قريبًا</span>
      <b>مدينة الأعماق</b>
      <p>عالم تحت الماء بشعاب مرجانية وأسماك مضيئة وسيارة برمائية.</p>
    </article>

    <article class="futureCard soon">
      <span class="fTag">قريبًا</span>
      <b>مملكة العصور</b>
      <p>قلعة وقرى تاريخية وخيول بدل السيارات… تجربة تعود بالزمن.</p>
    </article>

    <article class="futureCard slot">
      <span class="fTag">مفتوح للجميع</span>
      <b>+ عالمك القادم</b>
      <p>أنشئه الآن من نافذة الإنشاء، أو عرّفه في المحرك بـ <code>registerWorld</code> ليظهر تلقائيًا.</p>
      <button class="slotBtn" data-play="create" type="button">أنشئ عالمك ←</button>
    </article>
  </div>

  <div class="futureNote">
    <b>كيف يُضاف عالم؟</b> تعريف واحد يكفي:
    <code>registerWorld({ key:'nebula', name:'سديم الفجر', tag:'فضاء • سديم', space:true, theme:{ ...THEMES.galaxy, name:'سديم الفجر' } })</code>
    — ثم يظهر في مبدّل العوالم ويعمل بلا أي تعديل على منطق اللعب.
  </div>
</section>
```

### CSS

```css
/* ===== [20-4] عوالم المستقبل ===== */
.futureGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px}
.futureCard{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:18px;
  padding:22px 20px;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);overflow:hidden;transition:.3s}
.futureCard:hover{transform:translateY(-4px);border-color:rgba(34,211,238,.45)}
.futureCard b{display:block;font-size:1.15rem;font-weight:900;margin:8px 0 5px}
.futureCard p{color:var(--muted);font-size:.86rem;font-weight:600;line-height:1.7}
.fTag{display:inline-block;font-size:.68rem;font-weight:900;border-radius:999px;padding:4px 11px}
.futureCard.live .fTag{background:rgba(34,197,94,.16);border:1px solid rgba(34,197,94,.4);color:#6ee7a3}
.futureCard.soon .fTag{background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.35);color:var(--cyan)}
.futureCard.slot{border-style:dashed;border-color:rgba(245,185,66,.4);
  background:linear-gradient(145deg,rgba(245,185,66,.08),rgba(34,211,238,.05))}
.futureCard.slot .fTag{background:rgba(245,185,66,.14);border:1px solid rgba(245,185,66,.4);color:var(--gold2)}
.futureCard code,.futureNote code{background:rgba(255,255,255,.08);border:1px solid var(--line);border-radius:6px;
  padding:1px 6px;font-size:.8em;direction:ltr;display:inline-block}
.slotBtn{margin-top:14px;border:0;border-radius:11px;padding:9px 16px;font-family:inherit;font-weight:900;
  font-size:.85rem;color:#241300;background:linear-gradient(135deg,var(--gold2),var(--gold));transition:.2s}
.slotBtn:hover{transform:scale(1.04)}
.futureNote{margin-top:18px;background:var(--panel2);border:1px solid var(--line);border-radius:16px;
  padding:18px 20px;color:var(--muted);font-weight:600;font-size:.9rem;line-height:1.85}
.futureNote b{color:var(--txt)}
```

### JS (سطر واحد داخل الوحدة)

أضف في نهاية الوحدة قبل `buildWorld('city');` أو بعد `renderCharacters();`:

```js
/* [20-4] عدّاد العوالم الحقيقي بدل رقم مكتوب يدويًا */
$$('[data-world-count]').forEach(el=>{ el.textContent=WORLD_LIST.length; });
```

> هذا العدّاد يتحدّث عند تحميل الصفحة فقط. إذا أضفت عالمًا في الجلسة نفسها عبر `registerWorld` يمكن استدعاء `$$('[data-world-count]').forEach(...)` مرة أخرى بعد الإضافة.

---

## 5) خريطة مواضع AdSense المستقبلية

### الحالة

الموجود حاليًا: `.adSlot#adSlotGames` واحد بعد شريط العوالم، بارتفاع محجوز 90px. هذا جيد، لكن خريطة المواضع الكاملة تجعل التفعيل لاحقًا قرارًا واعيًا لا ارتجالًا.

### الخريطة المقترحة

| الأولوية | الموضع | ID مقترح | لماذا |
|----------|--------|----------|-------|
| P1 (موجود) | بعد شريط العوالم وقبل المميزات | `#adSlotGames` | بعد استهلاك المحتوى الأول — أعلى تفاعل وبعيد عن أزرار اللعب |
| P2 | بعد الـ Hero وقبل `#games` | `#adSlotHero` | أول مشاهدة، لكن لا تدفع العوالم للأسفل كثيرًا |
| P3 | بعد قسم الشخصيات | `#adSlotChars` | فاصل طبيعي بين محتويين تفاعليين |
| اختياري | قبل الفوتر مباشرة | `#adSlotFooter` | إعلان ختامي للمستخدمين الذين وصلوا للنهاية |

**التوصية:** فعّل P1 وP2 فقط في البداية، وراقب `CLS` ومعدل بدء اللعب. لا تضع أكثر من 3 وحدات إعلانية في الصفحة الرئيسية.

### HTML

```html
<!-- [20-5] P2: بعد الـ Hero وقبل #games -->
<div class="adSlot adSlotWide" id="adSlotHero" aria-label="مساحة إعلانية">
  <span>مساحة إعلانية — ستُفعّل مستقبلًا عبر AdSense</span>
</div>
```

```html
<!-- [20-5] P3: بعد قسم الشخصيات -->
<div class="adSlot adSlotWide" id="adSlotChars" aria-label="مساحة إعلانية">
  <span>مساحة إعلانية — ستُفعّل مستقبلًا عبر AdSense</span>
</div>
```

```html
<!-- [20-5] اختياري: قبل الفوتر -->
<div class="adSlot adSlotWide" id="adSlotFooter" aria-label="مساحة إعلانية">
  <span>مساحة إعلانية — ستُفعّل مستقبلًا عبر AdSense</span>
</div>
```

### CSS

الأنماط الأساسية لـ `.adSlot` موجودة. أضف فقط:

```css
/* ===== [20-5] توسيع المساحات الإعلانية ===== */
.adSlotWide{max-width:970px}
.adSlot + .adSlot{margin-top:14px}
body.playing .adSlot{display:none!important}      /* لا إعلانات فوق اللعب */
@media(max-width:640px){.adSlot{min-height:110px;font-size:.72rem;padding:10px}}
```

### عند التفعيل لاحقًا (لا تنفّذ الآن)

1. سكربت AdSense مرة واحدة في `<head>` (مع `crossorigin="anonymous"`).
2. استبدل محتوى كل `.adSlot` بوحدة `<ins class="adsbygoogle" ...>` ثم `(adsbygoogle=window.adsbygoogle||[]).push({});`.
3. `ads.txt` في جذر الموقع + بانر موافقة (CMP) + سياسة الخصوصية (الفوتر يحتوي رابط `privacy.html` أصلًا).
4. لا تحفّز النقر، ولا تضع إعلانًا داخل `#gameUI` أو فوق زر «العب»، ولا تستخدم تحديثًا تلقائيًا للوحدات.

> خطة التفعيل التجارية الكاملة (المواقع، الشركاء، المتوقع) تبقى في `16-monetization.md`؛ هذا القسم يخص **تموضع** الوحدات في الـ Landing فقط.

---

## 6) تلميع صغير عالي القيمة

### العدّاد والنصوص تقول 8 بينما القائمة 10

`WORLD_LIST` تحتوي عشرة عوالم، بينما:

```html
<div class="stat"><b data-count="8">0</b><span>عوالم + لا نهائي</span></div>
<p>ثمانية عوالم مفتوحة ثلاثية الأبعاد…</p>   <!-- في الـ Hero -->
<p>ثمانية عوالم وعوالم لا نهائية…</p>          <!-- في الـ CTA -->
```

وحّدها على عشرة:

```html
<div class="stat"><b data-count="10">0</b><span>عوالم + لا نهائي</span></div>
```

وفي الـ Hero:

```html
<p>عشرة عوالم مفتوحة ثلاثية الأبعاد (مدن وجزر وصحارى وغابات وثلوج ومجرات وكواكب)، وعوالم عشوائية لا نهائية تصنعها بنفسك — كلها بجرافيك قوي وواقعية عالية وكائنات حية وشخصيات خارقة. امشِ بحرية، قُد السيارات وسط حركة المرور، واجمع الجواهر في مهمات لا تنتهي. كل ذلك مباشرة في متصفحك، مجانًا تمامًا، بدون تسجيل وبدون تحميل أي شيء.</p>
```

وفي الـ CTA:

```html
<p>عشرة عوالم وعوالم لا نهائية بانتظارك الآن — بدون تسجيل، بدون تحميل، مجانًا للأبد.</p>
```

> عند إضافة عالم جديد عبر `registerWorld` حدّث `data-count` يدويًا (أو مرّر العدد من المحرك عند البناء) لأن سكربت العدّ التصاعدي يقرأ القيمة من الـ HTML.

### روابط التنقّل

أضف إلى `.navLinks`:

```html
<a href="#characters">الأبطال</a><a href="#future">المستقبل</a>
```

الترتيب المقترح: العوالم، الأبطال، المميزات، المستقبل، طريقة اللعب.

---

## خطة الدمج بالترتيب

1. **CSS:** ألصق كتل `[20-1]` إلى `[20-5]` قبل `</style>` (بعد أنماط Hub الحالية).
2. **الشريط:** استبدل `.moreWorlds` داخل `.wrap.moreWrap` بالترويسة + `.worldRail`، واحتفظ بـ `#adSlotGames`.
3. **الـ Hero:** أضف الزرّين `data-play="random"` و`data-play="create"`، وعدّل العدّاد والنصوص.
4. **الشخصيات:** استبدل `renderCharacters()` بالنسخة الموسّعة وأضف CSS الخاص بها.
5. **المستقبل:** أضف `#future` بعد `#how`، وسطر العدّاد داخل الوحدة.
6. **الإعلانات:** أضف `#adSlotHero` (و`#adSlotChars` اختياريًا) بنفس النمط.
7. **التنقّل:** أضف رابطي `#characters` و`#future`.
8. افتح الصفحة واختبر الشريط والزرّين وأبطال القدرات.

---

## قائمة تحقق بعد الدمج

- [ ] الشريط يعرض 6 عوالم بأغلفة، وكل زر يفتح العالم الصحيح، وأفضل نتيجة تظهر وتتحدّث.
- [ ] التمرير الأفقي يعمل بالسحب على الجوال وبالـ Trackpad على الكمبيوتر، والتركيز بلوحة المفاتيح يمرّ على الشريط والأزرار دون عوائق.
- [ ] زرّا الـ Hero يفتحان نفس ما يفتحه زرّا الشرائح تمامًا (لا فتح مزدوج للنافذة — لا مستمعين مكررين).
- [ ] اختيار بطل من القسم يحدّث البطاقة النشطة، ويُحفظ بعد إعادة التحميل، ويُطبَّق على العالم التالي.
- [ ] قسم المستقبل يعرض العدد الفعلي للعوالم، وزر «أنشئ عالمك» فيه يفتح `#createMenu`.
- [ ] مساحات الإعلانات محجوزة الارتفاع، ولا تظهر أثناء اللعب (`body.playing`).
- [ ] لا تمرير أفقي للصفحة على 360px؛ الشريط وحده يتمرر أفقيًا.
- [ ] لا `letter-spacing` على نص عربي، وكل الأيقونات الزخرفية `aria-hidden="true"`.
- [ ] `prefers-reduced-motion` يوقف حركات الشريط (القاعدة العامة الموجودة تتكفل).
- [ ] لا أخطاء في الكونسول عند فتح كل عالم جديد من الشريط.
