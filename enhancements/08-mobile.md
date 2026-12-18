# 08 — مراجعة تجربة الموبايل واللمس (Mobile / Touch)

> النطاق: CSS والمنطق الخاص بالموبايل في `C:\Users\الهندسية\open-world-games\index.html`
> (`#touchUI`, `#joyBase/#joyKnob`, `.tBtn`, كاميرا اللمس، HUD أثناء اللعب)،
> مع مقتطفات جاهزة للدمج وقائمة فحص يدوية. **لم يُعدَّل `index.html` في هذه المهمة.**
> أرقام الأسطر أدناه حسب النسخة المقروءة وقت المراجعة؛ عند الدمج اعتمد على أسماء
> المُعرِّفات والكلاسات (`#joyBase`, `.tBtn`...) وليس رقم السطر وحده، لأن وكلاء آخرين
> أضافوا CSS بعد سطر 188 فتزحزحت الأسطر اللاحقة.

---

## 1) الخلاصة التنفيذية

التجربة الحالية تعمل على الهاتف من حيث المبدأ (عصا تحكم + 3 أزرار + سحب الكاميرا)،
لكن فيها **3 تداخلات بصرية مؤكدة بالحساب**، و**غياب كامل للنيترو/الجري باللمس**،
و**شريط علوي أطول من شاشات البورتريه**، و**احتمال تمرير/سحب-للتحديث أثناء اللعب**:

| # | المشكلة | الخطورة | الدليل المختصر |
|---|---------|---------|----------------|
| 1 | عدّاد السرعة `#speedo` يقع **تحت** عمود الأزرار اللمسية ويُغطّى به أثناء القيادة | P0 | `#speedo` عند `bottom:190px` (سطر 170) وعمود `.touchBtns` من `112px` إلى `348px` من الأسفل (سطر 164+173) على نفس الحافة |
| 2 | الخريطة المصغّرة تتداخل مع بطاقة المهمة على اللمس | P0 | المهمة `top:70px` بارتفاع ≈116px تنتهي ≈186px، والخريطة تبدأ `top:150px` (سطر 169) على نفس الجانب |
| 3 | `.topBar` عرضه الأدنى ≈650–690px بينما شاشات البورتريه 320–430px، فالأزرار اليسرى (جودة/كاميرا/وقت/صوت/ملء/إيقاف) تُدفع خارج الشاشة ولا يمكن الوصول إليها | P0 | سطر 116 + 345–356، واستعلام `max-width:640px` (سطر 174) لا يخفي شيئًا منها |
| 4 | **لا يوجد نيترو ولا جري (Sprint) باللمس إطلاقًا**: النيترو يشترط `Shift` (سطر 1582) والجري يشترط `Shift` (سطر 1524)، ولا زرّ لمس لهما؛ ورسائل اللعب تقول «دوّس Shift» (سطر 1673) | P0 | الأزرار اللمسية الحالية: كاميرا/سيارة/قفز فقط (أسطر 469–471) |
| 5 | زر «قفز» أثناء القيادة هو عمليًا فرامل يد (`Space`، سطر 1593) لكن لافتته لا تتغير أبدًا، فيضغطه اللاعب متوقعًا قفزًا فيتباطأ فجأة | P1 | `bindHold('#tJump','Space','Space')` سطر 2095 |
| 6 | لا توجد دواسات قيادة منفصلة: عصا التحكم نفسها هي البنزين/الفرامل/التوجيه معًا (سطر 1512)، بلا منطقة ميتة، وسرعة المشي على الأقدام ثابتة مهما كانت قوة الإمالة (أسطر 1524–1534) | P1 | انظر القسم 5 |
| 7 | الصفحة قابلة للتمرير عموديًا أثناء اللعب لأن `<footer>` لا يُخفى مع `body.playing` (يُخفى `#landing` و`#siteHeader` فقط، سطر 26) ولا يوجد `overflow:hidden`/`overscroll` أثناء اللعب | P1 | أسطر 20، 26، 420 |
| 8 | لا `viewport-fit=cover` ولا `safe-area` في أي موضع، فأزرار سفلية على بعد 16–26px من الحافة قد تقع تحت مؤشر المنزل/النوتش ولا تُحترم النتوءات الجانبية في الوضع الأفقي | P1 | سطر 5، أسطر 162–173 |
| 9 | كاميرا ملمس متعدّد هشّة: أي إصبع ثانٍ على الشاشة يخطف السحب ويسبب قفزة زاوية، ورفع أي إصبع ينهي السحب كله؛ ولا يوجد pinch-to-zoom (العجلة فقط، سطر 2056) | P1 | أسطر 2040–2055 |

ما هو جيد حاليًا ويجب عدم كسره:

- `#bg3d canvas{touch-action:none}` (سطر 23): السحب على الكانفس لا يمرّر الصفحة أبدًا.
- الجويستيك يستخدم Pointer Events مع `setPointerCapture` وتتبّع `pointerId` واحد (أسطر 2067–2084): إصبع الجويستيك وإصبع الكاميرا يعملان معًا فعلًا لأنهما على عنصرين مختلفين.
- أحجام الأزرار اللمسية نفسها سليمة: `.tBtn`‏ 66×66 والكبيرة 80×80 (أسطر 165–167)، أي فوق حدّ Apple HIG ‏(44px) وMaterial ‏(48px) بهامش مريح.
- `#gameUI{pointer-events:none}` مع تفعيل الأزرار فقط (أسطر 114–115): السحب للكاميرا يمرّ من كل فراغات الشاشة ما عدا الأزرار والجويستيك. تصميم صحيح.
- إخفاء `.hintBar` على اللمس (سطر 168) ونقل الخريطة للأعلى (سطر 169) والسرعة للأعلى (سطر 170): نية صحيحة، لكن الأرقام نفسها تسبب التداخلين 1 و2 أعلاه.

---

## 2) جرد القيم الحالية (للمقارنة بعد التعديل)

| العنصر | القيمة الحالية | المصدر |
|---------|----------------|--------|
| Viewport | `width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no` — بلا `viewport-fit` | سطر 5 |
| كشف اللمس | `'ontouchstart' in window \|\| navigator.maxTouchPoints>0` مرة واحدة عند التحميل | أسطر 602–603 |
| قاعدة الجويستيك | 124×124px، `inset-inline-start:18px` (يمين في RTL)، `bottom:96px` ثم تُكتب فوقها `bottom:26px` لجهاز لمس | أسطر 162، 172 |
| مقبض الجويستيك | 54×54px، مدى حركة ثابت `max=42px` في JS | أسطر 163، 2072 |
| أزرار اللمس | عمود رأسي: 66 + فجوة 12 + 80 + فجوة 12 + 66 = **ارتفاع كلي 236px**، `inset-inline-end:16px` (يسار في RTL)، سفله `112px` على اللمس | أسطر 164–167، 173 |
| الخريطة (لمس) | 118×118px، `top:150px` على جانب البداية (يمين) | سطر 169 |
| المهمة | `top:70px` على جانب البداية، عرض أقصى 205px عند ≤640px | أسطر 129، 174 |
| عدّاد السرعة (لمس) | `bottom:190px` على جانب النهاية (يسار)، عرض أدنى 96px، ارتفاع ≈98px | أسطر 143، 170–171 |
| الشريط العلوي | ارتفاع ≈65px (`11px` حشو + زر 43px)، 11 عنصرًا بفجوات 9px، أزرار `flex:none` | أسطر 116–128 |
| كاميرا سحب | yaw ‏`0.0052 rad/px`، pitch ‏`0.004 rad/px` مقيد ‎`-0.12..1.15`‎، مسافة عبر العجلة فقط أو زر التبديل | أسطر 2049–2062 |
| مسافات الكاميرا | أقدام ‎`[11, 6.5, 3.2]`‎، سيارة ‎`[15, 10, 0=hood]`‎، عجلة تقيد ‎`5..22`‎/‎`2.4..16`‎ | أسطر 1517–1518، 2059 |
| ‏FOV | ثابت 74°، نيترو 87°، سيارة ‎`74+min(speed*0.35, 9)`‎ | أسطر 1818–1820 |
| حجم الرندر | `devicePixelRatio` حتى 2 للجميع بما فيهم الموبايل، ظلال 2048 افتراضيًا | أسطر 610، 612 |

---

## 3) حسابات التداخل والفيض (قبل أي تعديل)

### 3.1 الشريط العلوي `.topBar` — فيض مؤكد على البورتريه

عناصر الشريط (أسطر 431–443): رجوع 43 + عنوان + نقاط ≈75 + ساعة ≈70 + محدد جودة ≈85 + كاميرا/وقت/صوت/ملء/إيقاف 43×5=215، وفجوات بين 11 عنصرًا = 9×10=90، وحشو جانبي 28. المجموع الأدنى قبل أي انكماش ≈ **650–690px**. في RTL يبدأ الشريط من اليمين، فالعناصر التي تسقط خارج الشاشة هي الأخيرة يسارًا: **ملء الشاشة، الصوت، الوقت، الكاميرا، الجودة** — أي بالضبط الأزرار التي يحتاجها لاعب الموبايل (الكاميرا والوقت لا بديل لمسيًا لهما إلا هذه الأزرار وزر `#tCam`).

استعلام `max-width:640px` الحالي (سطر 174) يصغّر الخطوط فقط ولا يخفي أي عنصر، فلا يحلّ الفيض. على شاشة أفقيّة 667px (iPhone SE landscape) يكون الوضع على الحافة، وعلى بورتريه 360–430px مستحيل.

### 3.2 عدّاد السرعة مقابل عمود الأزرار — تداخل كامل أثناء القيادة

- `.touchBtns`: سفله `112px`، ارتفاعه ‎`66+12+80+12+66=236px`‎، فيمتد من 112px إلى **348px** من الأسفل، على الحافة اليسرى ‎`inset-inline-end:16px`‎.
- `#speedo` على اللمس: سفله `190px`، ارتفاعه ‎`9+24+11+8+6+10+10+4+7 ≈ 98px`‎، فيمتد من 190px إلى ≈288px من الأسفل، على نفس الحافة اليسرى ‎`inset-inline-end:16px`‎ بعرض ≥96px.

النتيجة: العدّاد يقع بالكامل داخل نطاق العمود (190–288 ⊂ 112–348) وبنفس المحاذاة الأفقية، وهو يظهر **فقط أثناء القيادة** (يُخفى سطر 1915 تقريبًا في `updateHUD`)، أي في اللحظة التي تكون فيها الأزرار اللمسية في ذروة استخدامها. وبما أن `#touchUI` يأتي بعد `#speedo` في DOM (سطر 458 مقابل 466)، تُرسم الأزرار فوقه وتخفي الجزء الأوسط منه (شريط السرعة والنيترو تحديدًا).

الأسوأ في الوضع الأفقي: على ارتفاع شاشة 375px (iPhone SE landscape) يمتد العمود حتى ‎`348px`‎ من الأسفل = **27px فقط من الأعلى**، فيغطي عمود الأزرار الشريطَ العلويَّ وبطاقةَ المهمة على الجهة اليسرى، ويبتلع ‎`236/375 = 63%`‎ من ارتفاع الشاشة على تلك الحافة.

### 3.3 الخريطة مقابل المهمة

المهمة على اللمس عند ‎`max-width:640px`‎: حشو ‎`10×2`‎ + عنوان ≈15+3 + نص (سطر/سطرين) ≈20–40 + مسافة 6+17 + شريط تقدّم 9+7 ≈ **97–117px**، تبدأ عند `top:70px` فتنتهي عند ≈167–187px، على الحافة اليمنى بعرض 205px. الخريطة تبدأ عند `top:150px` بحجم 118px على الحافة اليمنى نفسها. التداخل ≈ **17–37px** في أسفل بطاقة المهمة — أي فوق شريط التقدّم `‎.progressTrack`‎ تحديدًا، وهو أخفى عنصر لمعرفة اكتمال المهمة.

### 3.4 زاوية نظر البورتريه ضيقة جدًا

‏FOV عمودي 74° ثابت. على بورتريه نسبتها 0.56 (375×667): ‏`hFOV = 2·atan(tan(37°)·0.56) ≈ 46°`‎ فقط أفقيًا — محيط الرؤية الجانبي للطريق والسيارات القادمة من الجوانب ضائع تقريبًا، وعلى بورتريه أطول (430×932، نسبة 0.46) ينزل إلى ≈38°. الحلّ في التصحيح 7 بالأسفل.

---

## 4) تفصيل المشاكل حسب المحور

### 4.1 مواضع الأزرار والجويستيك على الشاشات الصغيرة

- **اليمين (بداية RTL):** جويستيك سفلي 124px + مهمة علوية + خريطة تحتها. المجموع العمودي على بورتريه 640px: شريط 65 + مهمة تنتهي ≈187 + خريطة 150–268 + جويستيك يبدأ عند ‎`640−26−124=490`‎ — الممرّ الحرّ في المنتصف ≈222px فقط، وهو مقبول لكنه يضيق أكثر في الأفقي القصير.
- **اليسار (نهاية RTL):** عمود أزرار من 3 أزرار بارتفاع 236px (مشكلة 3.2) وفوقه عدّاد السرعة. في الأفقي هذا العمود وحده كارثة (63% من الارتفاع).
- لا يوجد أي استعلام `orientation` أو `max-height` أو `pointer:coarse` في الملف كله (الاستعلامات الموجودة: `max-width:760px` سطر 41، `max-width:640px` سطر 174، و`prefers-reduced-motion` سطر 272). أي أنه لا يوجد تصغير خاص بالوضع الأفقي القصير — وهو الوضع الطبيعي للقيادة على الموبايل.
- الفجوة بين الأزرار 12px كافية، لكن على شاشة 320px يصبح العمود (80px) + الجويستيك (124px) + هوامش 34px = 238px، أي 74% من العرض مشغولًا في الأسفل.

### 4.2 سهولة القيادة باللمس (دواسات/توجيه)

القيادة الحالية بالعصا فقط (سطر 1512): ‎`throttle = −joy.y, steer = joy.x`‎. خصائصها الفعلية:

- **إيجابيات:** تناظرية حقيقية — إمالة جزئية = بنزين جزئي، لأن `inputVec` يمرّر القيمة كما هي، و`updateCarDrive` يضرب التسارع في `throttle`.
- **سلبيات:**
  1. الإبهام مشغول طوال الوقت بدفع العصا للأعلى؛ أي ارتجاف إصبع = تغيّر سرعة وتوجيه معًا. لا يمكن تثبيت السرعة القصوى «براحة» كما مع زر بنزين.
  2. الفرامل وإعادة الخلفية مدمجة في سحب العصا للأسفل (سطر 1589–1592: فرامل ‎`30/s`‎ إن كان هناك تقدّم، وإلا رجوع بتسارع ‎`0.55×`‎). التبديل بين بنزين وفرامل = عبور منطقة الصفر بعصا كاملة، بطيء ومربك بسرعات عالية.
  3. القطر (أعلى+يمين معًا) يُطبَّع إلى طول 1 (أسطر 1513–1514)، فاللفّ المنعطف الحادّ يخفض البنزين إلى ‎`0.707`‎ حتمًا — سلوك مفهوم لكنه يفاجئ اللاعب.
  4. **النيترو مستحيل:** `boost` يشترط `ShiftLeft/Right` (سطر 1582). لاعب الموبايل يجمع النيترو من الجواهر (‎`+26`‎ لكل جوهرة) لكنه لا يستطيع استهلاكه أبدًا، وشريط `#nitroFill` لهذا السبب يمتلئ عبثًا.
  5. توجيه السيارة ‎`heading -= steer · turnFactor · 0.62 · dt`‎ (سطر 1598): الدوران مرتبط بسرعة السيارة، وهو سلوك سيارة سليم، لكن بعصا لمس بلا منطقة ميتة يصبح التوجيه الدقيق عند السرعات المنخفضة متذبذبًا (انظر 4.6).
- **البديل المرفوض (عجلة قيادة دوّارة):** تستهلك ‎`≈140×140px`‎ في الأسفل الوسط حيث السيارة على الشاشة، وتتعارض مع دواسات بنزين/فرامل متزامنة اللمس، وتتطلب كود إدخال جديدًا كليًا. العصا الحالية + دواسات أزرار تحقق نفس الدقة بلا تغيير في منطق `inputVec` الجوهري. لذلك التوصية: **أبقِ العصا للتوجيه والمشي، وأضف دواسات منفصلة للبنزين/الفرامل/النيترو** (التصحيح 3+4).

### 4.3 المشي على الأقدام باللمس

- سرعة المشي **ثنائية** رغم أن العصا تناظرية: `moving = hypot>0.01` ثم سرعة كاملة ‎`5.2`‎ أو ‎`9.6`‎ جري (أسطر 1524–1534). إمالة 5px من العصا تُشغّل السرعة القصوى فورًا؛ لا مشي بطيء ولا تسلّل.
- **الجري مستحيل باللمس** لنفس سبب النيترو (لا `Shift`). السرعة القصوى على الموبايل 5.2 مقابل 9.6 على الكيبورد — عالم ‎`bound:168`‎ يصبح التنقل فيه على الأقدام مملًا على الموبايل.
- الحلّ بأناقة واحدة: اجعل مقدار الإمالة هو السرعة (مشي تناسبي)، واعتبر الإمالة ≥92% جريًا — بلا زر إضافي. (التصحيح 4)

### 4.4 منع التمرير العرضي / الرأسي / السحب للتحديث

- الموجود: `body{overflow-x:hidden}` (سطر 20) — يكفي لعدم ظهور شريط تمرير أفقي في الصفحة الرئيسية (`gamesGrid` بأعمدة ‎`minmax(265px,1fr)`‎ تلتفّ عند 320px: ‎`265+40`‎ حشو = 305px، سليم).
- الناقص أثناء اللعب:
  1. `<footer>` (سطر 420) **لا يُخفى** مع `body.playing`، بينما يُخفى `#landing` و`#siteHeader` فقط (سطر 26). ارتفاع التذييل ‎`≈70–120px`‎ يجعل ارتفاع الوثيقة أطول من الشاشة، فتبقى الصفحة قابلة للتمرير الرأسي أثناء اللعب: سحب من أي منطقة HUD غير الكانفس (فوق الخريطة/المهمة/عدّاد السرعة — وهي عناصر بلا `touch-action`) يمرّر الوثيقة ويغيّر ‎`innerHeight`‎ المرئي مع شريط عنوان المتصفح، فتتغيّر أبعاد الرندر في المنتصف.
  2. لا `overscroll-behavior` في أي مكان: السحب للأسفل من أعلى الشاشة أثناء اللعب قد يفعّل **Pull-to-Refresh** في Chrome/Android إذا بدأ من عنصر HUD لا من الكانفس.
  3. `#toast` و`#prompt` بـ`white-space:nowrap` (أسطر 138–140): رسالة دخول السيارة الطويلة (سطر 1673) على 320px تتجاوز العرض وتُقصّ. و`overflow-x:hidden` على الـbody يخفي الفيض دون أن يجعل النص قابلًا للقراءة.
- الكانفس نفسه محميّ جيدًا (`touch-action:none`)، فالمشكلة محصورة في مناطق HUD والوثيقة — تُحلّ بثلاثة أسطر (التصحيح 2).

### 4.5 أحجام اللمس (Touch Target Sizes)

| العنصر | الحجم الحالي | الحكم |
|---------|--------------|--------|
| `.tBtn` عادي | 66×66px، فجوات 12px | ممتاز (فوق 48px بهامش 18px) |
| `.tBtn.big` | 80×80px | ممتاز للدخول/العمل الرئيسي |
| `#joyBase` | 124×124px منطقة التقاط | ممتاز؛ المقبض 54px مرئي فقط |
| `.iconBtn` (شريط علوي) | ‎**43×43px**‎ | **أقل من 44px** بحدّ شعرة؛ على الشاشات الصغيرة مع ازدحام الشريط يرفع نسبة الخطأ (WCAG 2.5.5 توصي بـ44، و2.5.8 الأدنى 24) |
| `#qualitySel` | ارتفاعه ‎`≈10+16+10=36px`‎ | صغير للمس، ويزداد سوءًا عند تصغيره في الفيض؛ الأفضل إخفاؤه على البورتريه الصغير (مع بقائه في الأفقي/سطح المكتب) بدل تصغيره |
| نص `.tBtn` | ‎`.78rem ≈ 12.5px`‎ | صغير نسبيًا لكلمات مثل «كاميرا»؛ يُرفع إلى 14px في التصحيح 2 |
| أزرار الصفحة الرئيسية | ‎`.playBtn`‎ ≈48px ارتفاعًا، ‎`.btn`‎ ≈52px | سليم |

### 4.6 هل يحجب HUD الرؤية؟

- البورتريه 375×667: الشريط 65px (10%) + مهمة على اليمين ≈205×117 + خريطة 118² + جويستيك 124² سفلي يمين + عمود أزرار 80×236 سفلي يسار. المركز الأفقي الحرّ في الأسفل ‎`375−(18+124)−(16+80)=137px`‎ فقط — أي إن سيارة اللاعب نفسها (في مركز الشاشة السفلي عادة) تقع جزئيًا تحت عناصر التحكم في البورتريه. هذا مقبول في البورتريه لأن الكاميرا تبعد ‎`6.5–11`‎ وحدة، لكنه يجعل البورتريه وضعًا «ثانويًا» للقيادة.
- الأفقي 667×375: العمود اليساري يصل إلى 27px من الأعلى (3.2)، والخريطة/المهمة يمينًا، والشريط 65px = 17% من الارتفاع. الممرّ المركزي الصافي أفقيًا ‎`667−142−96=429px (64%)`‎ لكن عموديًا يخنقه العمود.
- التصحيح المقترح (قسم 6) يحوّل الأزرار من عمود 236px إلى **صف أفقي فوق عصا التحكم** بارتفاع 76px، ويضع الدواسات في صفّ سفلي بارتفاع أقصى 158px، فيصبح عرض الأسفل في الأفقي 667: عصا 142 + دواسات 184 = 326px، أي **51% مشغولًا و49% حرًّا في المنتصف**، ولا يصل أي عنصر لمسي سفلي لأعلى من منتصف الشاشة.

### 4.7 أخطاء لمس محتملة في الكود الحالي (تفصيل)

1. **السرعة القصوى على الأقدام عند أي لمسة عصا ولو 1px** — لا منطقة ميتة في `joyMove` (أسطر 2068–2076): ‎`joy.x = dx/42`‎ حتى عند ‎`dx=1`‎ (`0.024`)، و`moving>0.01` تتحقق، فتمشي الشخصية بسرعة 5.2 كاملة بمجرد ملامسة العصا. أي انجراف إصبع = انطلاق كامل.
2. **المقبض يفيض عن القاعدة بـ7px:** نصف قطر القاعدة 62px، والمقبض نصف قطره 27px ومداه 42px فيصل حافّته إلى ‎`42+27=69px > 62px`‎. بصريًا يخرج المقبض عن الحلقة الشفافة عند الأطراف القصوى.
3. **كاميرا متعددة الأصابع قافزة:** `canvas` يحتفظ بـ`state.dragging` كقيمة منطقية واحدة و`lastPX/lastPY` لآخر مؤشر فقط (أسطر 2040–2052)، من دون التحقق من `e.pointerId`. إصبع ثانٍ على الكانفس (محاولة pinch بديهية) يكتب فوق `lastPX`، فتكون قفزة `dx` التالية محسوبة من موضع الإصبع الآخر — دوران مفاجئ بعشرات الدرجات. و`pointerup` من أي إصبع يطفئ `dragging` حتى لو بقي الآخر مضغوطًا.
4. **لا pinch-to-zoom:** التقريب باللمس غير موجود؛ البديل الوحيد هو زر الكاميرا (3 أوضاع متباعدة: 11/6.5/3.2 أقدام). لاعب الموبايل توقّعه البديهي نشر الإصبعين.
5. **أي مسحة 1px على الكانفس في منظور غطاء المحرك تُخرج منه فورًا** (سطر 2051): محاولة لمس خفيفة لتدوير الكاميرا أثناء القيادة من الغطاء تنقلك لمنظور ثالث دون قصد. يحتاج عتبة تراكمية (~24px).
6. **`blur` يصفّر الجويستيك منطقيًا ولا يعيد المقبض بصريًا:** سطر 2023 يضع `joy.active=false` لكنه لا يستدعي `joyReset()`، فيبقى المقبض مزاحًا على الشاشة بينما الشخصية لا تتحرك. كما لا يوجد أي معالجة لـ`visibilitychange` (تبديل تطبيق/قفل شاشة) ولا لـ`lostpointercapture` في أي عنصر؛ و`state.dragging` قد يعلق `true` فيُفسَّر أول `pointermove` بعد العودة كقفزة كاميرا عملاقة.
7. **`setPointerCapture` بلا `try/catch`** (أسطر 2043، 2081): في بعض المتصفحات/الأحداث التركيبية يرمي `NotFoundError` فيسقط بقية المعالج. شائع منخفض الاحتمال لكنه يحدث فعلًا على Safari عند أحداث pointer غير نشطة.
8. **إصبع ثانٍ على العصا يخطفها:** `joyBase` يقبل أي `pointerdown` ويكتب فوق `joyPointer` (سطر 2081)؛ لو لامس إبهام آخر القاعدة عرضًا، قفز المقبض إلى موضعه لحظيًا.
9. **`bindHold` يحرّر `Space` عند `pointerleave` (سطر 2093) بلا Capture:** انزلاق الإصبع 1px خارج زر القفز/فرامل اليد يلغي الإمساك — وهو سلوك معاكس لما يتوقعه اللاعب من زر إمساك (الحل: Capture + `lostpointercapture`).
10. **نبضة `Space` بـ`setTimeout(160)` لزر الفعل بعيدًا عن السيارة (سطر 2101)** يمكن أن تتصارع مع نقرات متتالية سريعة (نقر ثانٍ يمدّد/يُنهي النبضة مبكرًا)، لكن الأثر محدود هنا.
11. **رسائل Toast مخالفة للمس:** الخروج يقول «اضغط E» (سطر 1659)، والدخول يقول «WASD للقيادة»/«دوّس Shift» (سطر 1673) — لاعب الموبايل ليس لديه E ولا Shift. العنصر الوحيد الذي يبدّل نصّه للمس هو `#prompt` (سطر 1682).
12. **لافتات لا تتحدث بعد إعادة البدء:** `resetRunState` (سطر 1953) يصفّر `currentCar` دون إعادة `#tAction` إلى «سيارة» (تتغير فقط داخل `toggleCar` أسطر 1661/1674) — بعد «إعادة البدء» من قائمة الإيقاف وأنت داخل سيارة، يبقى الزر «خروج» وأنت على قدميك.
13. **كشف اللمس عند لابتوب بشاشة لمس:** `maxTouchPoints>0` يجعل الحواسيب الهجينة تُظهر `#touchUI` وتخفي `.hintBar` (سطر 168) حتى لو لعب المستخدم بالكيبورد والفأرة، فتظهر الأزرار فوق HUD بلا حاجة. الأفضل `pointer:coarse` أساسيًا + تفعيل عند أول لمسة فعلية.
14. **`#prompt` ينزلق أفقيًا مع أنيميشن `bob`:** الأنيميشن العام (سطر 63) يعرّف `transform:translateY` فقط عند 50%، فيلغي `translateX(-50%)` الخاص بـ`#prompt` (سطر 138) في منتصف الحركة — قفزة جانبية بمقدار نصف عرض العنصر كل 1.4 ثانية. يُصلح بمفتاح إطارات خاص (التصحيح 2).
15. **أداء موبايل:** `setPixelRatio(min(dpr,2))` (سطر 610) على هواتف DPR×3 يعني رندر بدقة ×2 مع ظلال ‎`2048²`‎ افتراضيًا — ثقيل حراريًا على الفئات المتوسطة، ومحدّد الجودة يبدأ على «عالٍ». التصحيح 8 يخفف إلى 1.75 عند اللمس.
16. **`resize` وحده لا يكفي:** تغيّر ارتفاع ‎`innerHeight`‎ مع إظهار/إخفاء شريط عنوان Chrome للجوال يطلق `resize` أحيانًا وأحيانًا لا (ويختلف بين المتصفحات)، ولا توجد معالجة `visualViewport` ولا `orientationchange` — بعد التدوير قد تبقى نسبة الكاميرا قديمة حتى أول `resize` تالٍ. (التصحيح 8)

---

## 5) التصميم المقترح للتخطيط (أرقام نهائية)

اتجاهات فيزيائية صريحة (الشاشة RTL، ‎`inset-inline-start=يمين`‎، ‎`inset-inline-end=يسار`‎):

```
البورتريه (افتراضي، أي ارتفاع):
┌─────────────────────────────────────────┐
│ [رجوع][نقاط]        [كاميرا][وقت][صوت][إيقاف] │ ← شريط مضغوط، بلا عنوان/ساعة/جودة
│ [المهمة.............]        [الخريطة]     │ الخريطة يسارًا 104px, المهمة يمينًا ≤52vw
│                                          │
│              (منظر حرّ)                   │
│ [عدّاد السرعة]                           │ يسارًا فوق الدواسات (داخل سيارة فقط)
│ [نيترو]                                  │
│ [فرامل][بنزين]        [كاميرا][قفز][سيارة]│ صفّ أزرار فوق العصا يمينًا
│                      (  عصا تحكم  )       │ 124px يمينًا أسفل
└─────────────────────────────────────────┘

الأفقي القصير (max-height:500px):
│ [الخريطة 92px]        [المهمة ≤240px بلا شريط تقدّم]
│ [فرامل][بنزين]   [عدّاد عند 138px من اليمين][كاميرا][قفز][سيارة]
│                    [نيترو^]        [عصا 110px]
```

| العنصر | بورتريه | أفقي ≤500px ارتفاعًا | أفقي ≤400px (طارئ) |
|--------|----------|----------------------|---------------------|
| عصا التحكم | ‎`124×124`‎، يمين 16، أسفل 18 | ‎`110×110`‎، يمين 16، أسفل 14 | ‎`104×104`‎ |
| مقبض العصا | 54px (مدى محسوب ‎`r/2−27`‎) | 48px، هامش ‎`-24px`‎ | 48px |
| صفّ أزرار الأفعال (فوق العصا) | كاميرا 64 / قفز 64 / سيارة 76، فجوة 10، سفله ‎`18+124+12=154px`‎ | ‎`58/58/68px`‎، سفله ‎`14+110+10=134px`‎ | ‎`54/54/64px`‎، سفله 128px |
| دوّاسة بنزين | ‎`88×88`‎ أخضر | ‎`80×80`‎ | ‎`74×74`‎ |
| دوّاسة فرامل | ‎`72×72`‎ أحمر | ‎`66×66`‎ | ‎`62×62`‎ |
| زر نيترو | ‎`60×60`‎ فوق البنزين بفجوة 10 | ‎`54×54`‎، فجوة 8 | ‎`50×50`‎ |
| الخريطة | ‎`104×104`‎ يسارًا، أعلى 70 | ‎`92×92`‎ يسارًا، أعلى 68 | ‎`80×80`‎، أعلى 56 |
| المهمة | يمينًا، أعلى 70، عرض ‎`min(230px,52vw)`‎ | أعلى 68، عرض ≤240، بلا شريط تقدّم | أعلى 56، عرض ≤220 |
| عدّاد السرعة | يسارًا، سفله ‎`18+158+10=186px`‎ (فوق الدواسات) | يسار العصا مباشرة: ‎`inset-inline-start:138px`‎، سفله 14 | كما الأفقي |
| الشريط العلوي | مخفي: العنوان/الساعة/الجودة؛ أزرار 44px | مخفية الساعة وسطر العنوان الثاني، أزرار 44px | أزرار 40px (تنازل طارئ قصير المدة) |

كل العناصر اللمسية الأساسية ≥54px حتى في الوضع الطارئ — فوق حدّ 48px بهامش. الهوامش السفلية ‎`14–18px + safe-area-inset-bottom`‎ ترفع الأزرار فوق مؤشر المنزل (iPhone) وعن حافة النوتش الجانبية في الأفقي (عبر ‎`safe-area-inset-right/left`‎).

---

## 6) المقتطفات الجاهزة للدمج

نفّذها بالترتيب. التصحيح 2 (CSS) لا يعتمد على 3 (HTML) ليعمل — الدواسات تظهر فقط عند وجود عناصرها — لكن التصحيحين 4–5 (JS) ضروريان لعمل الدواسات والنيترو.

### التصحيح 0 — وسْم العرض (سطر 5)

استبدل سطر الـviewport ليضيف `viewport-fit=cover` (بدونه تكون قيم `env(safe-area-*)` صفرًا دائمًا على iPhone بالنوتش) ويعيد إتاحة التكبير في الصفحة الرئيسية (الوقاية من تكبير اللعبة تأتي من `touch-action:none` أدناه، لا من منع تكبير المستخدم ضعيف البصر):

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
```

ملاحظة توافق: مع `viewport-fit=cover` قد تلامس عناصر الصفحة الرئيسية النوتش — الهيدر الحالي `position:fixed` بحشو ‎`12px`‎؛ عند الدمج يُفضّل أن يتولّى وكيل الصفحة الرئيسية إضافة `padding-top:env(safe-area-inset-top)` للهيدر و`.hero`. في اللعبة (موضوع هذا التقرير) كل شيء مغطّى بتصحيح 2.

### التصحيح 1 — كشف لمس أدقّ (استبدال أسطر 602–603)

```js
const isTouch = matchMedia('(pointer: coarse)').matches
  || ('ontouchstart' in window && !matchMedia('(pointer: fine)').matches);
if (isTouch) document.body.classList.add('touch');
// لابتوب هجين: أظهر عناصر اللمس عند أول لمسة فعلية فقط
addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') document.body.classList.add('touch');
}, { passive: true });
```

### التصحيح 2 — CSS تخطيط اللمس الكامل (استبدال الأسطر 159–174 كلها)

```css
/* ===== Touch controls v2 (agent 08): layout + safe-area + pedals ===== */
body.playing{overflow:hidden;overscroll-behavior:none}
body.playing footer{display:none}
#gameUI{overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#gameUI button,#gameUI select{touch-action:none}
#touchUI{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#touchUI{display:none}
body.touch.playing #touchUI{display:block}
body.touch .hintBar{display:none}

/* joystick: bottom-right (inline-start in RTL) */
#joyBase{position:absolute;bottom:calc(18px + env(safe-area-inset-bottom,0px));inset-inline-start:calc(16px + env(safe-area-inset-right,0px));width:124px;height:124px;border-radius:50%;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.3);pointer-events:auto;touch-action:none}
#joyKnob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 6px 18px rgba(0,0,0,.4);will-change:transform}

/* action row above the stick (was a 236px column on the opposite edge) */
.touchBtns{position:absolute;inset-inline-start:calc(16px + env(safe-area-inset-right,0px));bottom:calc(154px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:row;align-items:flex-end;gap:10px}
.tBtn{pointer-events:auto;width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(8,13,25,.75);color:#fff;font-weight:900;font-size:14px;backdrop-filter:blur(6px);touch-action:none}
.tBtn.big{width:76px;height:76px;background:rgba(245,185,66,.85);color:#241300;border-color:var(--gold2)}
.tBtn:active,.tBtn.held{background:rgba(245,185,66,.9);color:#241300}

/* driving pedals: bottom-left, physical order brake | nitro-over-gas */
.pedals{display:none;position:absolute;inset-inline-end:calc(16px + env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));flex-direction:row;direction:ltr;gap:12px;align-items:flex-end}
body.touch.playing.in-car .pedals{display:flex}
.pedalStack{display:flex;flex-direction:column;gap:10px;align-items:center}
#tGas{width:88px;height:88px;font-size:16px;background:rgba(34,197,94,.88);color:#04150a;border-color:rgba(134,239,172,.95)}
#tBrake{width:72px;height:72px;font-size:15px;background:rgba(239,68,68,.86);color:#fff;border-color:rgba(252,165,165,.95)}
#tNitro{width:60px;height:60px;font-size:13px;background:rgba(8,145,178,.88);color:#fff;border-color:rgba(103,232,249,.95)}

/* split-screen / very short portrait hint */
#rotateHint{display:none;position:absolute;left:50%;top:calc(122px + env(safe-area-inset-top,0px));transform:translateX(-50%);max-width:calc(100vw - 32px);text-align:center;background:rgba(8,13,25,.8);border:1px solid var(--line);border-radius:999px;padding:8px 16px;font-weight:800;font-size:.85rem}
@media(pointer:coarse) and (orientation:portrait) and (max-height:520px){body.touch.playing #rotateHint{display:block}}

/* HUD corners on touch: minimap left, mission right — no overlap.
   NOTE: env(safe-area-inset-right) matches inset-inline-start while dir=rtl. */
body.touch #minimapWrap{width:104px;height:104px;bottom:auto;top:calc(70px + env(safe-area-inset-top,0px));inset-inline-end:calc(14px + env(safe-area-inset-left,0px))}
body.touch .mission{top:calc(70px + env(safe-area-inset-top,0px));inset-inline-start:calc(14px + env(safe-area-inset-right,0px));max-width:min(230px,52vw)}
body.touch #speedo{bottom:calc(186px + env(safe-area-inset-bottom,0px));inset-inline-end:calc(16px + env(safe-area-inset-left,0px));min-width:96px;padding:9px 13px}
body.touch #speedo b{font-size:1.5rem}

/* long toasts/prompts wrap instead of clipping off-screen */
#toast,#prompt{max-width:calc(100vw - 32px);white-space:normal;text-align:center;line-height:1.35}
@keyframes promptBob{50%{transform:translateX(-50%) translateY(7px)}}
#prompt{animation:promptBob 1.4s ease-in-out infinite}

@media(max-width:640px){
  .mission{max-width:min(230px,52vw);padding:10px 13px;top:70px}
  .mission p{font-size:.82rem}
  .hudTitle b{font-size:.82rem}
  .hudPill{padding:7px 11px;font-size:.8rem}
  .hintBar{display:none}
}
/* topBar fits 360px portrait: drop title/clock/quality, keep 44px targets */
@media(max-width:640px) and (orientation:portrait){
  .hudTitle,.topBar .hudPill:not(.scorePill),#qualitySel{display:none}
  .topBar{gap:7px;padding:calc(8px + env(safe-area-inset-top,0px)) 10px}
  .iconBtn{width:44px;height:44px}
  .scorePill{padding:7px 10px}
}
@media(max-width:380px) and (orientation:portrait){
  #btnFull{display:none}
  .iconBtn{width:40px;height:40px}
  .topBar{gap:6px}
}
@media(max-width:900px) and (orientation:landscape){
  .topBar .hudPill:not(.scorePill){display:none}
  .hudTitle span{display:none}
}
/* short landscape = the primary driving orientation: shrink everything */
@media(orientation:landscape) and (max-height:500px){
  .topBar{padding-top:calc(9px + env(safe-area-inset-top,0px));padding-bottom:9px}
  #joyBase{width:110px;height:110px;bottom:calc(14px + env(safe-area-inset-bottom,0px))}
  #joyKnob{width:48px;height:48px;margin:-24px}
  .touchBtns{bottom:calc(134px + env(safe-area-inset-bottom,0px))}
  .tBtn{width:58px;height:58px}
  .tBtn.big{width:68px;height:68px}
  #tGas{width:80px;height:80px}
  #tBrake{width:66px;height:66px}
  #tNitro{width:54px;height:54px}
  .pedals{bottom:calc(14px + env(safe-area-inset-bottom,0px))}
  .pedalStack{gap:8px}
  body.touch #minimapWrap{width:92px;height:92px;top:calc(68px + env(safe-area-inset-top,0px))}
  body.touch .mission{top:calc(68px + env(safe-area-inset-top,0px));max-width:240px;padding:9px 13px}
  body.touch .mission p{font-size:.82rem;line-height:1.35}
  body.touch .mission .progressTrack{display:none}
  body.touch #speedo{bottom:calc(14px + env(safe-area-inset-bottom,0px));inset-inline-end:auto;inset-inline-start:calc(138px + env(safe-area-inset-right,0px))}
  #prompt{bottom:calc(124px + env(safe-area-inset-bottom,0px))}
}
@media(orientation:landscape) and (max-height:400px){
  .topBar{padding-top:calc(6px + env(safe-area-inset-top,0px));padding-bottom:6px}
  .iconBtn{width:40px;height:40px}
  #joyBase{width:104px;height:104px}
  .touchBtns{bottom:calc(128px + env(safe-area-inset-bottom,0px))}
  .tBtn{width:54px;height:54px;font-size:12px}
  .tBtn.big{width:64px;height:64px}
  #tGas{width:74px;height:74px}
  #tBrake{width:62px;height:62px}
  #tNitro{width:50px;height:50px}
  body.touch #minimapWrap{width:80px;height:80px;top:calc(56px + env(safe-area-inset-top,0px))}
  body.touch .mission{top:calc(56px + env(safe-area-inset-top,0px));max-width:220px}
}
```

### التصحيح 3 — HTML الدواسات (استبدال كتلة `#touchUI`، أسطر 466–473)

```html
<div id="touchUI">
  <div id="joyBase"><div id="joyKnob"></div></div>
  <div class="touchBtns">
    <button class="tBtn" id="tCam">كاميرا</button>
    <button class="tBtn big" id="tAction">سيارة</button>
    <button class="tBtn" id="tJump">قفز</button>
  </div>
  <div class="pedals">
    <button class="tBtn" id="tBrake">فرامل</button>
    <div class="pedalStack">
      <button class="tBtn" id="tNitro">نيترو</button>
      <button class="tBtn" id="tGas">بنزين</button>
    </div>
  </div>
  <div id="rotateHint">لقيادة مريحة: أدر الجهاز أفقيًا</div>
</div>
```

الدواسات تظهر فقط داخل السيارة (كلاس `in-car`)؛ على الأقدام يبقى الجويستيك وحده هو المحرّك.

### التصحيح 4 — JS: دواسات + منطقة ميتة + مشي تناسبي + نيترو/جري (4 تعديلات صغيرة)

**(أ) `inputVec` — أضف الدواسات وأعد `mag`** (استبدال سطر 1512 والسطر 1515):

```js
  if(state.joy.active){ str+=state.joy.x; fwd+=-state.joy.y; }
  if(state.pedals?.gas) fwd=1;
  if(state.pedals?.brake) fwd=-1; // الفرامل لها أولوية السلامة إن ضُغطتا معًا
  const len=Math.hypot(fwd,str);
  if(len>1){ fwd/=len; str/=len; }
  return {fwd,str,mag:Math.hypot(fwd,str)};
```

**(ب) سرعة المشي التناسبية + جري بالإمالة الكاملة** (استبدال أسطر 1523–1525):

```js
  const {fwd,str,mag}=inputVec();
  const sprint=state.keys['ShiftLeft']||state.keys['ShiftRight']||mag>=0.92;
  const speedBase=sprint?9.6:5.2*Math.pow(clamp(mag,0,1),1.15);
```

**(ج) النيترو بالدواسة** (سطر 1582):

```js
  const boost=((state.keys['ShiftLeft']||state.keys['ShiftRight'])||state.pedals?.nitro)&&state.nitro>0&&throttle>0;
```

**(د) تسميات الأزرار وكلاس `in-car`** — في `toggleCar`: بعد ‎`state.currentCar=null;`‎ (سطر 1657) أضف:

```js
    document.body.classList.remove('in-car');
    $('#tJump').textContent='قفز';
```

وبعد ‎`state.currentCar=car;`‎ (سطر 1666) أضف:

```js
    document.body.classList.add('in-car');
    $('#tJump').textContent='فرامل';
```

وفي `resetRunState` بعد سطر 1953 أضف (إصلاح العطل 12):

```js
  document.body.classList.remove('in-car');
  const _ta=$('#tAction'),_tj=$('#tJump');
  if(_ta)_ta.textContent='سيارة';
  if(_tj)_tj.textContent='قفز';
```

**(هـ) نصوص Toast ملائمة للمس** — استبدل سطر 1659:

```js
    showToast(document.body.classList.contains('touch') ? 'تركت السيارة' : 'تركت السيارة — اضغط E لركوب سيارة أخرى');
```

واستبدل سطر حالة الدخول (1673):

```js
    showToast(car.type==='sports'
      ? (document.body.classList.contains('touch') ? 'سيارة رياضية! اضغط «نيترو» للسرعة القصوى' : 'سيارة رياضية! دوّس Shift للنيترو')
      : car.type==='police' ? 'سيارة شرطة! أضواؤها تومض'
      : car.type==='taxi' ? 'تاكسي جاهز للانطلاق'
      : document.body.classList.contains('touch') ? 'انطلق! العصا للتوجيه، و«بنزين» للدفع' : 'انطلق! WASD للقيادة');
```

وللدقة في الهجين، في `updatePrompt` (سطر 1682) استبدل `isTouch` بـ`document.body.classList.contains('touch')`.

### التصحيح 5 — JS: كاميرا متعددة المؤشرات + Pinch (استبدال أسطر 2038–2055، مع إبقاء كتلة `wheel` و`contextmenu` بعدها كما هي)

```js
// camera drag + pinch (multi-pointer safe)
const canvas=renderer.domElement;
const camPointers=new Map(); // pointerId -> {x,y,sx,sy}
let pinchDist=0;
function camPointerEnd(e){
  camPointers.delete(e.pointerId);
  if(camPointers.size<2) pinchDist=0;
  if(camPointers.size===0) state.dragging=false;
}
canvas.addEventListener('pointerdown',e=>{
  if(state.mode!=='game') return;
  camPointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});
  try{ canvas.setPointerCapture(e.pointerId); }catch(_){}
  if(camPointers.size===2){
    const [a,b]=[...camPointers.values()];
    pinchDist=Math.hypot(a.x-b.x,a.y-b.y);
    state.dragging=false;
  }else if(camPointers.size===1){
    state.dragging=true;
  }
});
canvas.addEventListener('pointermove',e=>{
  const p=camPointers.get(e.pointerId);
  if(!p||state.mode!=='game') return;
  const dx=e.clientX-p.x, dy=e.clientY-p.y;
  p.x=e.clientX; p.y=e.clientY;
  if(camPointers.size===2){
    const [a,b]=[...camPointers.values()];
    const nd=Math.hypot(a.x-b.x,a.y-b.y);
    if(pinchDist>0&&nd>0){
      const min=state.currentCar?5:2.4, max=state.currentCar?22:16;
      state.camDist=clamp(state.camDist*(pinchDist/nd),min,max);
      if(state.currentCar&&state.camMode===2){ state.camMode=1; state.camDist=CAM_DISTANCES_CAR[1]; }
    }
    pinchDist=nd;
    return;
  }
  if(camPointers.size!==1||!state.dragging) return;
  // ignore the first 24px of travel so hood-cam is not dropped by accident
  if(Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<24) return;
  state.camYaw-=dx*0.0052;
  state.camPitch=clamp(state.camPitch+dy*0.004,-0.12,1.15);
  if(state.currentCar&&state.camMode===2){ state.camMode=1; state.camDist=CAM_DISTANCES_CAR[1]; }
});
canvas.addEventListener('pointerup',camPointerEnd);
canvas.addEventListener('pointercancel',camPointerEnd);
canvas.addEventListener('lostpointercapture',camPointerEnd);
```

ملاحظات: بقاء موضع المؤشر الباقي محدّثًا أثناء الـpinch يمنع أي قفزة عند العودة لإصبع واحد. العجلة (سطر 2056) تبقى كما هي لسطح المكتب ولوحات اللمس الدقيقة.

### التصحيح 6 — JS: جويستيك بمنطقة ميتة ومدى محسوب + ربط الدواسات (استبدال أسطر 2065–2103)

```js
// joystick
const joyBase=$('#joyBase'), joyKnob=$('#joyKnob');
let joyPointer=null;
function joyMove(e){
  const r=joyBase.getBoundingClientRect();
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  let dx=e.clientX-cx, dy=e.clientY-cy;
  const max=Math.max(30, r.width/2-27); // knob (54px) stays inside the 124px base
  const d=Math.hypot(dx,dy), dead=7;
  if(d<dead){
    state.joy.x=0; state.joy.y=0; state.joy.active=false;
    joyKnob.style.transform='translate(0px,0px) scale(1)';
    return;
  }
  const travel=Math.min(d,max);
  const ux=dx/d, uy=dy/d;
  const magnitude=(travel-dead)/Math.max(1,max-dead);
  joyKnob.style.transform=`translate(${ux*travel}px,${uy*travel}px) scale(1.08)`;
  state.joy.x=ux*magnitude; state.joy.y=uy*magnitude; state.joy.active=true;
}
function joyReset(e){
  if(e&&joyPointer!==null&&e.pointerId!==joyPointer) return;
  joyPointer=null; state.joy.active=false; state.joy.x=0; state.joy.y=0;
  joyKnob.style.transform='translate(0px,0px) scale(1)';
}
joyBase.addEventListener('pointerdown',e=>{
  if(joyPointer!==null) return; // second thumb must not hijack the stick
  joyPointer=e.pointerId;
  try{ joyBase.setPointerCapture(e.pointerId); }catch(_){}
  joyMove(e); e.preventDefault();
});
joyBase.addEventListener('pointermove',e=>{ if(e.pointerId===joyPointer) joyMove(e); });
joyBase.addEventListener('pointerup',joyReset);
joyBase.addEventListener('pointercancel',joyReset);
joyBase.addEventListener('lostpointercapture',joyReset);

// hold buttons: capture so a 1px finger drift does not release them
function bindHold(id,onCode,offCode){
  const el=$(id); if(!el) return;
  const down=e=>{
    e.preventDefault();
    try{ el.setPointerCapture(e.pointerId); }catch(_){}
    el.classList.add('held');
    AudioSys.ensure(); navigator.vibrate?.(8);
    if(onCode) state.keys[onCode]=true;
  };
  const up=()=>{ el.classList.remove('held'); if(offCode) state.keys[offCode]=false; };
  el.addEventListener('pointerdown',down);
  el.addEventListener('pointerup',up);
  el.addEventListener('pointercancel',up);
  el.addEventListener('lostpointercapture',up);
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
bindHold('#tJump','Space','Space');

// pedals
state.pedals={gas:false,brake:false,nitro:false};
function bindPedal(id,key){
  const el=$(id); if(!el) return;
  const down=e=>{
    e.preventDefault();
    try{ el.setPointerCapture(e.pointerId); }catch(_){}
    el.classList.add('held');
    AudioSys.ensure(); navigator.vibrate?.(8);
    state.pedals[key]=true;
  };
  const up=()=>{ el.classList.remove('held'); state.pedals[key]=false; };
  el.addEventListener('pointerdown',down);
  el.addEventListener('pointerup',up);
  el.addEventListener('pointercancel',up);
  el.addEventListener('lostpointercapture',up);
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
bindPedal('#tGas','gas');
bindPedal('#tBrake','brake');
bindPedal('#tNitro','nitro');

// any interruption (call, app switch, lock) must neutralize all touch input
function resetTouchInput(){
  state.keys={};
  joyReset();
  camPointers.clear(); pinchDist=0; state.dragging=false;
  if(state.pedals) state.pedals.gas=state.pedals.brake=state.pedals.nitro=false;
  document.querySelectorAll('#touchUI .held').forEach(el=>el.classList.remove('held'));
}
addEventListener('blur',resetTouchInput);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) resetTouchInput(); });
document.addEventListener('contextmenu',e=>{ if(e.target.closest?.('#touchUI')) e.preventDefault(); });
```

(يبقى معالج `blur` القديم في سطر 2023 بلا ضرر — إنه يصفّر الحالة أولًا ثم يكمل هذا المعالج إعادة المقبض؛ أو يُحذف عند الدمج.)

أزرار `#tAction` و`#tCam` تبقى كما هي (أسطر 2097–2103 الحالية) — نقرة واحدة بلا إمساك، مع إضافة اختيارية `navigator.vibrate?.(8);` داخل معالجيهما.

### التصحيح 7 — JS: FOV ومسافة كاميرا حسب نسبة العرض (سطر 1803 وأسطر 1818–1820)

```js
    const dist=state.camDist*(camera.aspect<0.6?1.35:camera.aspect<0.8?1.22:camera.aspect<1.1?1.12:1);
```

```js
  const _asp=camera.aspect||1;
  let targetFov=_asp<0.6?96:_asp<0.75?92:_asp<1?86:_asp<1.4?80:74;
  if(state.nitroActive) targetFov=Math.max(targetFov+4,94);
  else if(inCar) targetFov+=clamp(Math.abs(state.currentCar.speed)*0.18,0,6);
  targetFov=clamp(targetFov,74,100);
```

نتيجة: بورتريه 375×667 ‏`hFOV ≈ 2·atan(tan48°·0.56) ≈ 63°` بدل 46°؛ بورتريه 430×932 ≈ ‎`2·atan(tan48°·0.46)≈54°`‎ بدل 38°؛ أفقي واسع يبقى 74° كما هو.

### التصحيح 8 — JS: معالجة تغيّر الحجم (استبدال أسطر 621–624) + تخفيف بكسل موبايل (سطر 610)

```js
let _rsRaf=0;
function onResize(){
  if(_rsRaf) return;
  _rsRaf=requestAnimationFrame(()=>{
    _rsRaf=0;
    const w=innerWidth, h=innerHeight;
    camera.aspect=w/h; camera.updateProjectionMatrix();
    renderer.setSize(w,h);
  });
}
addEventListener('resize',onResize,{passive:true});
addEventListener('orientationchange',()=>setTimeout(onResize,120));
visualViewport?.addEventListener('resize',onResize,{passive:true});
```

```js
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch?1.75:2));
```

(ملاحظة: خفض ‎`devicePixelRatio`‎ وحده لا يغيّر حجم خريطة الظلال 2048؛ إن أريد خفضها على الموبايل فليتم عبر حدث تغيير الجودة عند الإقلاع — خارج نطاق اللمس هنا.)

---

## 7) أولوية التنفيذ

| الأولوية | البند | التصحيحات |
|----------|--------|-----------|
| P0 — قبل أي إصدار موبايل | تداخل عدّاد السرعة، تداخل الخريطة/المهمة، فيض الشريط العلوي، غياب نيترو/جري | 2، 3، 4 |
| P1 — التجربة «المريحة» | دواسات بنزين/فرامل، منطقة ميتة وسرعة تناسبية، منع تمرير/تحديث أثناء اللعب، safe-area، pinch، إصلاح قفزات الكاميرا | 0، 1، 2، 4، 5، 6 |
| P2 — صقل | FOV بورتريه، معالجة `visualViewport`، اهتزاز خفيف، تلميح التدوير، بكسل موبايل | 7، 8 + `vibrate` في 6 |

---

## 8) قائمة فحص الاختبار اليدوية

الأجهزة المرجعية (CSS px): بورتريه ‎`320×568`‎ (أصغر أندرويد) — ‎`360×740`‎ (Galaxy) — ‎`375×667`‎ (iPhone SE) — ‎`390×844`‎ (iPhone 14) — ‎`430×932`‎ (Pro Max بالنوتش/الجزيرة). أفقي: ‎`667×375`‎ — ‎`740×360`‎ — ‎`844×390`‎ — ‎`915×412`‎ (Pixel). لوحي: ‎`820×1180 / 1180×820`‎. لا يكفي DevTools وحده لأن محاكاة `pointer:coarse` و`safe-area` غير واقعية — اختبر على جهاز حقيقي واحد على الأقل لكل نظام (iOS Safari + Android Chrome).

### أ) التخطيط والفيض
- [ ] على 360×740 بورتريه: كل أزرار الشريط العلوي (رجوع/نقاط/جودة مخفية متعمّدة/كاميرا/وقت/صوت/ملء مخفي/إيقاف) مرئية وقابلة للنقر بالإبهام، أيٌّ منها لا يخرج عن الشاشة يسارًا.
- [ ] في الكونسول أثناء اللعب: `document.documentElement.scrollWidth <= innerWidth` و`scrollLeft`/`scrollTop` يبقيان 0 مهما سُحب على HUD.
- [ ] داخل سيارة: عدّاد السرعة **كامل** المرئية (الرقم + الشريط + شريط النيترو) لا يغطّيه أي زر؛ أثناء المشي يختفي ولا تظهر فجوة.
- [ ] الخريطة لا تلامس بطاقة المهمة في أي عرض (320/360/430) — افحص بالكونسول (المقتطف بالأسفل).
- [ ] على iPhone بالنوتش: لا زرّ تحت مؤشر المنزل في البورتريه، ولا زرّ تحت النوتش الجانبي في الأفقي (دوّر الجهازين).
- [ ] كل زر لمسي ≥54px يُقاس من الـRect، وفجواته ≥8px، ولا يلتصق أي زرين.

### ب) الجويستيك والمشي
- [ ] إمالة العصا ‎`≤6px`‎ من المركز: لا حركة إطلاقًا (منطقة ميتة). إمالة ‎`15px`‎: مشي بطيء ملموس أبطأ من الكامل بوضوح.
- [ ] إمالة كاملة باتجاه ما: سرعة 5.2 (جري) — ورسميًا أسرع من نصف الإمالة.
- [ ] قبضة العصا عند الطرف الأقصى (يمين/يسار/فوق/تحت/قطري): المقبض لا يخرج عن حلقة القاعدة، ولا يختفي تحت حافة الشاشة.
- [ ] انزلاق الإصبع خارج القاعدة ثم الرفع: تتوقف الحركة فور الرفع ويعود المقبض للمركز (Capture يعمل).
- [ ] رفع الإصبع من خارج نافذة المتصفح، ثم العودة: لا حركة شبحية ولا مقبض عالقًا في الطرف.

### ج) القيادة والدواسات
- [ ] ضغطة بنزين واحدة مطوّلة: تتسارع السيارة لحدّها الأقصى وتبقى عليه دون إرهاق إبهام (على عكس العصا وحدها).
- [ ] عند سرعة ‎`80+ km/h`‎: فرامل تنقص السرعة بقوة دون رجوع، وبعد التوقف التام تستمر الضغطة نفسها فرجوعًا — وتعمل الدواسة في الاتجاهين بلا رفع الإصبع.
- [ ] بنزين + فرامل معًا بإصبعين: الفرامل تكسب (تتباطأ السيارة، لا تتسارع).
- [ ] نيترو: مع شحن >0 يرتفع ‏FOV وينفد الخزان بمعدل ‎`32/s`‎، مع اهتزاز خفيف عند الضغط فقط؛ عند نفاد الشحن لا يعمل ولا يعلّق.
- [ ] ثلاثة لمسات متزامنة لمدة 10 ثوانٍ (عصا يمين + بنزين يسار + سحب كاميرا بإصبع ثالث على المنتصف): لا قفزة كاميرا، لا انقطاع بنزين، لا توقف توجيه.
- [ ] أثناء القيادة يتغيّر زر «قفز» إلى «فرامل» (فرامل يد بـSpace) ويعود «قفز» عند النزول — وبعد «إعادة البدء» من الإيقاف يعود «سيارة/قفز» صحيحين.
- [ ] رسائل الدخول/الخروج لا تذكر E/WASD/Shift على جهاز لمسي.

### د) الكاميرا
- [ ] سحب بإصبع واحد 100px: دوران yaw ≈30° ناعم بلا قفزة بداية؛ 200px ≈60°.
- [ ] قبضة (pinch) بفتح الإصبعين من 50px إلى 150px: تنقص مسافة الكاميرا بسلاسة بين حدّيها (أقدام ‎`2.4..16`‎، سيارة ‎`5..22`‎) دون دوران.
- [ ] إنهاء الـpinch بإصبع واحد وإبقاء الآخر: يستأنف السحب من موضعه نفسه — صفر قفزة.
- [ ] لمسة خفيفة ‎`≤20px`‎ على الكانفس في منظور الغطاء: لا تخرج من المنظور. سحبة ‎`>24px`‎: تخرج مرة واحدة لمنظور ثالث.
- [ ] على بورتريه 375×667: ترى السيارةَ وتقاطعَ الطريق الجانبيين دون أن تضطر لتدوير الكاميرا (FOV موسّع)، وفي الأفقي لا يتغيّر إحساس السرعة عمّا كان.

### هـ) تمرير/تكبير/إيماءات النظام
- [ ] سحب للأسفل من أول الشاشة (فوق الشريط العلوي) أثناء اللعب: لا Pull-to-Refresh ولا اهتزاز صفحة.
- [ ] سحب أفقي قوي من أي مكان في اللعبة: لا انزياح وثيقة أفقي (‎`scrollWidth<=innerWidth`‎).
- [ ] نقر مزدوج سريع ×10 على زر الإيقاف وزر الكاميرا: لا تكبير للصفحة بين النقرات.
- [ ] ضغطة مطوّلة (1.5 ثانية) على أي زر لمسي وعلى المقبض: لا قائمة سياق ولا نافذة Callout ولا تحديد نص.
- [ ] تدوير الجهاز أثناء قيادة بسرعة 100: يبقى التحكم حيًّا (بنزين يبقى مضغوطًا أو يصفّر بأمان)، ولا تتجمد الكاميرا ولا يتشوّه الـaspect.
- [ ] قفل الشاشة 5 ثوانٍ أثناء الضغط على البنزين ثم فتحها: السيارة متوقفة أو تسير بلا بنزين (لا بنزين «شبحي»)، والمقبض في مركزه.
- [ ] تبديل لتطبيق آخر والعودة (`visibilitychange`): نفس شرط القفل أعلاه.
- [ ] إظهار/إخفاء شريط عنوان Chrome (مرّر في الصفحة الرئيسية ثم العب): لا قفزة في عرض اللعبة عند دخول اللعبة.

### و) أداء وحالات طرفية
- [ ] 10 دقائق قيادة متواصلة على جهاز متوسط: لا هبوط FPS ملحوظ إلى أقل من ~30، ولا سخونة تفرض خنقًا واضحًا (وإن حدث، جرّب «متوسط» من محدد الجودة — تأكد أن المحدد قابل للوصول في الأفقي/التابلت كما في التصحيح 2).
- [ ] نافذة مقسّمة (Split-screen) أندرويد بارتفاع قصير بورتريه: يظهر تلميح التدوير ولا تتداخل العناصر.
- [ ] لابتوب بشاشة لمس: قبل أي لمسة لا تظهر أزرار لمس ولا يُخفى شريط التلميحات؛ بعد لمس الشاشة مرة تظهر الأزرار وتبقى لوحة المفاتيح عاملة بالتوازي.

### مقتطف كونسول للتحقق من التداخلات (الصقه أثناء القيادة)

```js
const R = s => document.querySelector(s)?.getBoundingClientRect();
const overlap = (a, b) => !!(a && b && a.width && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
console.log('scrollW<=innerW:', document.documentElement.scrollWidth <= innerWidth);
console.log('speedo x pedals:', overlap(R('#speedo'), R('#tGas')), overlap(R('#speedo'), R('#tBrake')));
console.log('minimap x mission:', overlap(R('#minimapWrap'), R('.mission')));
console.log('minimap x speedo:', overlap(R('#minimapWrap'), R('#speedo')));
console.log('touchBtns x topBar:', overlap(R('.touchBtns'), R('.topBar')));
```

كل القيم المتوقعة: `true` للأول، و`false` للباقي.
