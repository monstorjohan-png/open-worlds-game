# 05 — تحسينات الطبيعة (أشجار، نخيل، صبار، صخور، غيوم، مياه، كثبان)

> **نطاق هذا الملف:** مقتطفات جاهزة للدمج في `index.html` فقط (لم يُعدَّل الملف).
> كل المقتطفات متوافقة مع Three.js `0.160.0` (importmap الحالي، بدون أي إضافات/addons)،
> وتستخدم نفس نمط الكود الحالي: `InstancedMesh` + `dummy` مشترك + `setColorAt` + `state.circles` للتصادم.

---

## 0) ما قرأته من الكود الحالي (خط الأساس)

| العنصر | الموضع الحالي | الوضع الحالي |
|---|---|---|
| `THEMES` (أعداد الطبيعة) | الأسطر 448–501 | مدينة: `trees:115, rocks:14` · نيون: `55/6` · جزيرة: `trees:38, palms:64, rocks:30` · صحراء: `trees:20, palms:22, cactus:60, rocks:48` — لا يوجد عشب/شجيرات إطلاقًا |
| `groundY(x,z)` | 651–665 | صحراء: مسطّح حتى `d≤118` ثم `t²·11 + sin·cos·2.4t + max(0,sin)·3.2t` · جزيرة: `0` حتى `r<145` ثم نزول `-min(3,(r−145)·0.055)` · غير ذلك `0` |
| أرض | 841–854 | `PlaneGeometry(400,400)` بدقة `48` (كثبان `92`)، وكل رأس يُرفع بـ `groundY` ثم `computeVertexNormals()` |
| مياه + رغوة | 855–870 | مستوٍ ثابت عند `y=−0.28`، حركة وحيدة: إزاحة خريطة التكستشر في `animate` (2072). الرغوة `RingGeometry(150,157)` ثابتة (`opacity .35`) لا تتحرك أبدًا |
| أشجار | 1003–1026 | جنس واحد: جذع أسطوانة + **3 كرات `Icosahedron(1.55,1)`** مُسطّحة الظلال، ألوان `HSL` لكل نسخة |
| نخيل | 1027–1050 | **ليس سعفًا**: 3 كرات `Icosahedron(1.9,1)` مضغوطة (`scale y≈.35`) فوق جذع مائل — من أبعد مسافة يبدو "فطرًا" لا نخلة |
| صبار | 1052–1088 | `CapsuleGeometry` رئيسي + ذراعان (عمودي+أفقي)، قياس موحّد `rand(.8,1.5)` لكل المحاور، بدون زهور/أصناف |
| صخور | 1089–1104 | `DodecahedronGeometry(1,0)` واحد لكل العوالم، لون بنّي دائمًا (`HSL .08`) حتى في المدينة/النيون |
| غيوم | 1106–1122 | 11 مجموعة × 3–5 كرات = ~44 `Mesh` منفصل بمادة `MeshBasicMaterial` بيضاء مسطّحة، تنجرف `x+=dt·1.6` (2068) |
| نشر/تصادم | 769–802، 991–1002، 1304–1308 | `scatterPoints(count,roadMin,area,extraCheck)` يحترم `pointFree` (طرق+مبانٍ). التصادم الدائري `state.circles` يُفحص لكل كيان متحرك كل إطار — إضافته لكل غصن/عشب مكلف |
| الحالة | 505–515، 805–808 | `state.clouds/cloudsMat/waterMat/treeTops[]` (الأخير غير مستخدم). `disposeScene` (789) ينظّف أي `InstancedMesh` تلقائيًا عند إعادة بناء العالم |
| الجودة | 2039–2050 | `qualitySel` يغيّر `pixelRatio` وحجم خريطة الظلال فقط — **لا يعيد بناء العالم**؛ أي أعداد جودة يجب أن تُقرأ وقت `buildWorld` أو تتحكم في `visible` |

### عقد `groundY` الذي يجب عدم كسره
1. كل ما يلي يعتمد على `groundY` حرفيًا: اللاعب، السيارات، المارة، الجواهر، المباني، الأعمدة، والمشهد الأرضي نفسه. تغيير الصيغة آمن **فقط** داخل نفس نظام الإحداثيات.
2. **المدينة الداخلية مسطّحة بأمان:** صحراء `d≤118` (الطرق تنتهي عند `126` و`y=0.045` ثابت) وجزيرة `r<145` (الشاطئ). توسيع التموج للداخل سيُغرق الطرق/المباني.
3. أي عنصر جديد يجب أن يزرع عند `y=groundY(x,z)` (أو تحته بقليل للدفن)، لا `0` ثابت — وإلا سيطفو فوق الكثبان/الشاطئ.

---

## 1) ترتيب الأولويات (بالتأثير البصري ÷ المخاطرة)

| # | التحسين | العوالم | التأثير | المخاطرة/الجهد |
|---|---|---|---|---|
| 1 | سعف نخيل حقيقي (منحنى+جذع منحني+جليمات) | جزيرة، صحراء | ★★★★★ هوية الجزيرة كلها | منخفض — استبدال كتلة واحدة |
| 2 | أمواج + رغوة شاطئ متحركة (3 حلقات نابضة) | جزيرة | ★★★★★ | منخفض — `onBeforeCompile` + 3 حلقات |
| 3 | عشب وشجيرات (أرضية مغطاة أخيرًا) | الكل | ★★★★☆ يملأ الفراغ في كل عالم | منخفض — InstancedMesh جديد |
| 4 | تنويع الأشجار (مستديرة/صنوبر/أكاسيا+مزهرة) + اهتزاز ورقي | الكل | ★★★★☆ | متوسط — تقسيم فئات |
| 5 | كثبان أنعم + دقة شبكة أعلى | صحراء | ★★★☆☆ | منخفض جدًا — تغيير دالة + رقم |
| 6 | صخور بـ3 أشكال وعناقيد وألوان لكل عالم | الكل | ★★★☆☆ | منخفض |
| 7 | صبار برميل/ساجوارو+زهور+مقاسات غير موحدة | صحراء | ★★★☆☆ | منخفض |
| 8 | غيوم Instanced مظللة بدل كرات بيضاء | الكل | ★★☆☆☆ | منخفض |

---

## 2) [1] نخيل بسعف حقيقي ★ الأثر الأعلى

**الفكرة:** الجذع نفسه يُثنى في الهندسة (`x += (y/5)²·0.9`) فيحصل انحناء طبيعي، والسعف ورقة واحدة مُقوّسة (مستوى مقسّم 8×1 يُثنى للأسفل ويُدقَّق الطرف) تُنسخ 9 مرات حول القمة: 7 خضراء مائلة للأعلى وقوس نازل، و2 سفليتان بنيتان (تنورة ميتة). مع لحاء مخطّط حلقي وجليمات (coconuts) صغيرة. كل ذلك 3 `InstancedMesh` فقط (جذوع/سعف/جليمات) مهما كثُر النخيل.

**استبدل كتلة النخيل الحالية (1027–1051) بهذا:**

```js
  if(theme.palms>0){
    // نخيل الشاطئ يبقى على اليابسة (r<142) حتى لا يقف في الماء عند r>145
    const beachCheck = theme.water ? (x,z)=>Math.hypot(x,z)<142 : null;
    const pts=scatterPoints(theme.palms,7.5,152,beachCheck);

    // جذع منحني: الانحناء مخبوز في الهندسة فيأكل كل النخيل نفس الشكل ويدور فقط
    const trunkGeo=new THREE.CylinderGeometry(0.13,0.3,5,7,6);
    trunkGeo.translate(0,2.5,0);
    { const p=trunkGeo.attributes.position;
      for(let i=0;i<p.count;i++){ const t=p.getY(i)/5; p.setX(i,p.getX(i)+t*t*0.9); }
      trunkGeo.computeVertexNormals(); }
    const barkTex=makeCanvas(64,128,(g)=>{
      g.fillStyle='#a07d54'; g.fillRect(0,0,64,128);
      g.fillStyle='rgba(70,48,28,0.55)';
      for(let y=0;y<128;y+=10) g.fillRect(0,y,64,3);            // حلقات النخيل
      for(let i=0;i<260;i++){ g.fillStyle='rgba(60,40,22,0.25)'; g.fillRect(rand(0,64),rand(0,128),rand(2,7),2); }
    });
    barkTex.repeat.set(2,3);
    const trunkMat=new THREE.MeshStandardMaterial({map:barkTex,roughness:0.95});

    // سعفة: محورها +X من القاعدة، مقوّسة للأعلى ثم متدلية، ومطوية على شكل V ومدققة الطرف
    const frondGeo=new THREE.PlaneGeometry(3.4,0.85,8,1);
    frondGeo.rotateX(-Math.PI/2); frondGeo.translate(1.7,0,0);
    { const p=frondGeo.attributes.position;
      for(let i=0;i<p.count;i++){
        const t=clamp(p.getX(i)/3.4,0,1), z0=p.getZ(i);
        p.setZ(i,z0*(1-t*0.85));
        p.setY(i, Math.sin(t*Math.PI*0.5)*0.55 - t*t*1.25 - Math.abs(z0)*0.35*(1-t));
      }
      frondGeo.computeVertexNormals(); }
    const frondMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.85,side:THREE.DoubleSide});
    const nutsGeo=new THREE.SphereGeometry(0.17,6,5);
    const nutMat=new THREE.MeshStandardMaterial({color:0x7a5a34,roughness:0.9});

    const FRONDS=9, NUTS=3;
    const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,Math.max(1,pts.length));
    const fronds=new THREE.InstancedMesh(frondGeo,frondMat,Math.max(1,pts.length*FRONDS));
    const nuts=new THREE.InstancedMesh(nutsGeo,nutMat,Math.max(1,pts.length*NUTS));
    const col=new THREE.Color(), _top=new THREE.Vector3(), _e=new THREE.Euler();
    pts.forEach((p,i)=>{
      const y=groundY(p.x,p.z), s=rand(0.85,1.35), yaw=rand(0,Math.PI*2);
      dummy.position.set(p.x,y,p.z); dummy.rotation.set(0,yaw,0); dummy.scale.set(s,s,s); dummy.updateMatrix();
      trunks.setMatrixAt(i,dummy.matrix);
      // قمة الجذع المنحني = النقطة المحلية (0.9,5,0) بعد الدوران والقياس — هكذا تُحسب بدقة بدل تقريب الكود القديم
      _top.set(0.9,5,0).applyEuler(_e.set(0,yaw,0)).multiplyScalar(s).add(dummy.position);
      for(let k=0;k<FRONDS;k++){
        const low=k>=7;   // آخر سعفتين = تنورة بنية ميتة متدلية
        dummy.position.copy(_top);
        // Euler افتراضي XYZ: Rz (الميل) تُطبَّق قبل Ry (اللفّ) فتخرج كل سعفة باتجاه yaw الخاص بها
        dummy.rotation.set(0, yaw+(k/FRONDS)*Math.PI*2+rand(-0.2,0.2), low?rand(-1.0,-0.7):rand(-0.12,0.38));
        const fs=s*rand(0.85,1.15)*(low?0.7:1);
        dummy.scale.set(fs,fs,fs); dummy.updateMatrix();
        fronds.setMatrixAt(i*FRONDS+k,dummy.matrix);
        if(low) col.setHSL(0.09,0.45,rand(0.32,0.42));
        else    col.setHSL(rand(0.30,0.42),rand(0.55,0.75),rand(0.28,0.45));
        fronds.setColorAt(i*FRONDS+k,col);
      }
      for(let k=0;k<NUTS;k++){
        dummy.position.set(_top.x+rand(-0.35,0.35),_top.y-rand(0.25,0.5),_top.z+rand(-0.35,0.35));
        dummy.rotation.set(0,0,0); dummy.scale.setScalar(rand(0.8,1.2)); dummy.updateMatrix();
        nuts.setMatrixAt(i*NUTS+k,dummy.matrix);
      }
      state.circles.push({x:p.x,z:p.z,r:0.5});
    });
    if(fronds.instanceColor) fronds.instanceColor.needsUpdate=true;
    trunks.castShadow=fronds.castShadow=nuts.castShadow=true;
    trunks.frustumCulled=fronds.frustumCulled=nuts.frustumCulled=false;
    scene.add(trunks,fronds,nuts);
  }
```

**ملاحظات:** السعف المقوى المُفلطح يرمي ظلًا أرقّ من الكرات القديمة — قد يلمع (shimmer) على خريطة ظل 2048، مقبول بصريًا. لو بدا رقيقًا جدًا: ارفع `frondGeo` إلى `12` مقطع طولي أو وسّع العرض `0.85→1.05`. التكلفة للجزيرة: `64×9=576` نسخة ×16 مثلثًا ≈ 9 آلاف مثلث. (اهتزاز السعف في الريح: §8.)

---

## 3) [2] أمواج ورغوة شاطئ متحركة للجزيرة

**الفكرة:** (أ) موج رأسي بـ `onBeforeCompile` على مستوي الماء (بدون تحديث CPU لأي رأس)، (ب) ثلاث حلقات رغوة **تتبع انحدار `groundY`** (حلقة `RingGeometry` تُرفع رأسًا-رأسًا بنفس الدالة)، تنبض حجمًا وشفافية بأطوار مختلفة فتبدو كأمواج تصل الشاطئ وتتراجع. تُستبدل حلقة الرغوة الثابتة (868–869) والماء (863–866).

**أولًا** أضف في كتلة `reset` (بعد 806):
```js
state.foamRings=[]; state.waterUniforms=null; state.leafUniforms=null;
```

**ثم استبدل أسطر 863–869 بهذا:**

```js
    const wmat=new THREE.MeshStandardMaterial({map:wtex,color:0x35c4d8,transparent:true,opacity:0.88,roughness:0.18,metalness:0.1});
    // موج قمم: إزاحة رأسية بخلية التظليل — صفر تكلفة CPU، والوقت يأتي من state.elapsed
    const uTime={value:0}; state.waterUniforms=uTime;
    wmat.onBeforeCompile=(sh)=>{
      sh.uniforms.uTime=uTime;
      sh.vertexShader='uniform float uTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y += sin(position.x*0.07+uTime*1.1)*0.10 + cos(position.z*0.055+uTime*0.8)*0.08;`);
    };
    wmat.customProgramCacheKey=()=>'owg-water-waves';
    const waterGeo=new THREE.PlaneGeometry(1800,1800,96,96); waterGeo.rotateX(-Math.PI/2); // مخبوز: y للأعلى
    const water=new THREE.Mesh(waterGeo,wmat);
    water.position.y=-0.28; water.receiveShadow=true; scene.add(water);
    state.waterMat=wmat;
    // حلقة أرضية تتبع groundY حرفيًا (شريط مبلل + 3 حلقات رغوة نابضة)
    function groundRing(r0,r1,yOff,mat){
      const g=new THREE.RingGeometry(r0,r1,96,3); g.rotateX(-Math.PI/2);
      const pp=g.attributes.position;
      for(let i=0;i<pp.count;i++) pp.setY(i,groundY(pp.getX(i),pp.getZ(i))+yOff);
      g.computeVertexNormals();
      const m=new THREE.Mesh(g,mat); m.renderOrder=2; scene.add(m); return m;
    }
    groundRing(143,152,0.03,new THREE.MeshBasicMaterial({color:0xc9ab72,transparent:true,opacity:0.35,depthWrite:false}));
    [[146.5,148.3,0.06],[150,152,0.09],[154,156.5,0.12]].forEach(([r0,r1,yo],idx)=>{
      const fm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.4,depthWrite:false});
      const ring=groundRing(r0,r1,yo,fm);
      state.foamRings.push({mesh:ring,mat:fm,phase:idx*2.1,baseY:yo});
    });
```

**أخيرًا** أضف بجانب سطرَي الغيوم/الماء (2071–2072) في `animate`:
```js
    if(state.waterUniforms) state.waterUniforms.value=state.elapsed;
    for(const f of state.foamRings||[]){
      const w=Math.sin(state.elapsed*0.75+f.phase);
      const sc=1+w*0.018;
      f.mesh.scale.set(sc,1,sc);                       // الهندسة مخبوزة بمحاور العالم: النبض x/z
      f.mesh.position.y=Math.max(0,w)*0.05;
      f.mat.opacity=0.22+0.3*(0.5+0.5*w);              // تصل قوية ثم تتلاشى وهي تتراجع
    }
```

**ملاحظات التوافق/الأداء:**
- الخطوة الرأسية `96` على `1800م` = رأس كل `18.75م`؛ طول موجة `sin(x·0.07)` ≈ `90م` فينجح الموج البعيد، وتفاصيل القرب تأتي من تكستشر الماء المتحرك أصلًا. السعة القصوى `±0.18` حول `-0.28` لا تغمر الشاطئ (الأرض `0` حتى `r=145`).
- الرغوة `depthWrite:false + renderOrder=2`: تُرسم فوق الماء الشفاف دون اهتزاز عمق. ثلاث مواد فقط — لا تدمجها في مادة واحدة وإلا فقدت اختلاف الأطوار.
- `state.foamRings` تُصفَّر مع كل إعادة بناء (أعلاه) فلا تبقى مراجع لمشاهد مُتخلَّص منها — `disposeScene` يتكفل بالهندسيات/المواد.

---

## 4) [3] عشب وشجيرات — أخيرًا تغطية أرضية

العالم الحالي أرض عارية تمامًا. التغطية الأرضية هي أكبر فرق "حيّ/ميت" بعد النخيل، وتتطلب **صفر تصادم** (العشب يُداس فوقه).

**أضف الحقول إلى `THEMES`** (استبدل مقاطع `trees:`):
```js
// city (452):    trees:115, grass:850, shrubs:75,
// night (465):   trees:55,  grass:250, shrubs:35,
// island (478):  trees:38,  grass:550, shrubs:60,
// desert (491):  trees:20,  grass:140, shrubs:45,
```

**أدخل هذا بعد كتلة الصخور (بعد 1104)، داخل `buildWorld` حيث `dummy` و`scatterPoints` معروفان:**

```js
  /* ----- grass tufts & shrubs ----- */
  if((theme.grass||0)>0){
    const inlandOnly = theme.water ? (x,z)=>Math.hypot(x,z)<132 : null;  // عشب الجزيرة داخل اليابسة لا على الرمل
    const gpts=scatterPoints(theme.grass, theme.buildingMode==='city'||theme.buildingMode==='night'?6.6:3.5, theme.water?132:158, inlandOnly);
    // نصل ورقي مرسوم بالأبيض/الرمادي فقط (alphaTest) فيلوّنه instanceColor لكل عالم
    const bladeTex=makeCanvas(128,128,(g)=>{
      g.clearRect(0,0,128,128);
      for(let i=0;i<11;i++){
        const x=8+i*11+rand(-3,3), bend=rand(-16,16), lite=Math.floor(rand(62,100));
        g.fillStyle=`rgb(${lite},${lite},${lite})`;
        g.beginPath(); g.moveTo(x-5,128);
        g.quadraticCurveTo(x-2,60,x+bend,rand(6,26));
        g.quadraticCurveTo(x+3,60,x+5,128); g.fill();
      }
    });
    const bladeMat=new THREE.MeshStandardMaterial({map:bladeTex,alphaTest:0.4,side:THREE.DoubleSide,roughness:0.9});
    const bladeGeo=new THREE.PlaneGeometry(1.0,0.6); bladeGeo.translate(0,0.27,0);
    const gA=new THREE.InstancedMesh(bladeGeo,bladeMat,Math.max(1,gpts.length));
    const gB=new THREE.InstancedMesh(bladeGeo,bladeMat,Math.max(1,gpts.length)); // نفس المصفوفات بلفّ 90° = خصلة متقاطعة
    const gcol=new THREE.Color();
    const dry=theme.dunes, dark=theme.buildingMode==='night';
    gpts.forEach((p,i)=>{
      const yaw=rand(0,Math.PI*2), s=rand(0.7,1.6)*(dry?0.75:1);
      if(dry)      gcol.setHSL(rand(0.09,0.13),rand(0.35,0.5),rand(0.4,0.55));      // قشّ أصفر
      else if(dark) gcol.setHSL(rand(0.3,0.38),0.4,rand(0.12,0.2));                // أخضر ليلي خافت
      else          gcol.setHSL(rand(0.24,0.36),rand(0.45,0.65),rand(0.26,0.4));    // أخضر نهاري
      [gA,gB].forEach((gm,k)=>{
        dummy.position.set(p.x,groundY(p.x,p.z)-0.04,p.z);
        dummy.rotation.set(0,yaw+k*Math.PI/2,0); dummy.scale.set(s,s,s); dummy.updateMatrix();
        gm.setMatrixAt(i,dummy.matrix); gm.setColorAt(i,gcol);
      });
    });
    gA.receiveShadow=gB.receiveShadow=true;         // بلا castShadow: ظل ورقي رقيق يشوّش خريطة الظل
    gA.frustumCulled=gB.frustumCulled=false;
    scene.add(gA,gB);
  }
  if((theme.shrubs||0)>0){
    const spts=scatterPoints(theme.shrubs,6,158);
    const shGeo=jitterGeo(new THREE.IcosahedronGeometry(0.62,1),0.22);
    shGeo.scale(1,0.72,1);
    const shMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.95,flatShading:true});
    const flGeo=new THREE.SphereGeometry(0.075,5,4);
    const flMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.6,emissive:0x331122});
    const shrubs=new THREE.InstancedMesh(shGeo,shMat,Math.max(1,spts.length));
    const flowers=new THREE.InstancedMesh(flGeo,flMat,Math.max(1,spts.length*2));
    const scol=new THREE.Color(), fcol=new THREE.Color();
    let fi=0;
    spts.forEach((p,i)=>{
      const y=groundY(p.x,p.z), s=rand(0.8,2.1), yaw=rand(0,Math.PI*2);
      dummy.position.set(p.x,y+s*0.3,p.z); dummy.rotation.set(0,yaw,0);
      dummy.scale.set(s,s*rand(0.7,1),s); dummy.updateMatrix();
      shrubs.setMatrixAt(i,dummy.matrix);
      if(theme.dunes) scol.setHSL(0.22,rand(0.15,0.3),rand(0.3,0.42));       // رمادي-أخضر صحراوي
      else if(theme.buildingMode==='night') scol.setHSL(0.33,0.35,rand(0.14,0.22));
      else scol.setHSL(rand(0.26,0.38),rand(0.45,0.6),rand(0.24,0.38));
      shrubs.setColorAt(i,scol);
      if(Math.random()<0.4 && !theme.dunes){                                // شجيرة مزهرة: نقطتان ورديتان
        for(let k=0;k<2;k++){
          dummy.position.set(p.x+rand(-0.5,0.5)*s,y+s*rand(0.55,0.85),p.z+rand(-0.5,0.5)*s);
          dummy.rotation.set(0,0,0); dummy.scale.setScalar(rand(0.8,1.3)); dummy.updateMatrix();
          flowers.setMatrixAt(fi,dummy.matrix);
          fcol.setHSL(pick([0.92,0.85,0.13]),0.7,0.62); flowers.setColorAt(fi,fcol); fi++;
        }
      }
      if(s>1.4) state.circles.push({x:p.x,z:p.z,r:0.55*s});   // تصادم للكبيرة فقط (حلقة 1304 تكلف لكل كيان)
    });
    flowers.count=fi;
    shrubs.castShadow=flowers.castShadow=true; shrubs.receiveShadow=true;
    shrubs.frustumCulled=flowers.frustumCulled=false;
    scene.add(shrubs,flowers);
  }
```

**أداء:** مدينة: `850×2` مستوى عشب = 3400 مثلث، شجيرات `75×80≈6k` — مهمل مقابل المباني. لا `castShadow` للعشب. ملاحظة: `makeCanvas` يضبط `RepeatWrapping` فلا مشكلة مع `alphaTest`.

---

## 5) [4] أشجار متنوعة: مستديرة / صنوبر / أكاسيا (+ مزهرة مرغوبة)

نفس الجذوع والعدد، لكن يُقسم النقاط على 3 فئات بهندسات مظلة مختلفة — كل فئة `InstancedMesh` مستقل و`count` تُقصّ بعد التعبئة (لا حاجة لحيلة الإخفاء `y=−50` هنا).

**أضف المساعد بعد `scatterPoints` مباشرة (يُستخدم أيضًا للصخور/الشجيرات/الغيوم):**
```js
  function jitterGeo(geo,amt=0.22){   // إزاحة حتمية حسب الموضع: الرؤوس المكررة تتحرك معًا فلا شقوق
    const p=geo.attributes.position, v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i);
      const h=Math.sin(v.x*12.9898+v.y*78.233+v.z*37.719)*43758.5453;
      v.multiplyScalar(1+((h-Math.floor(h))-0.5)*2*amt); p.setXYZ(i,v.x,v.y,v.z); }
    geo.computeVertexNormals(); return geo;
  }
```

**استبدل كتلة الأشجار (1003–1026):**
```js
  if(theme.trees>0){
    const pts=scatterPoints(theme.trees,theme.buildingMode==='city'||theme.buildingMode==='night'?6.6:3,theme.water?138:158);
    pts.forEach(p=>{ const r=Math.random();
      p.kind = theme.dunes ? (r<0.55?'acacia':r<0.8?'round':'pine')        // الصحراء: أكاسيا غالبة
               : theme.water ? (r<0.75?'round':'pine')
               : (r<0.68?'round':'pine');
      p.bloom=!theme.dunes && Math.random()<0.08;                          // 8% مزهرة (وردي/أصفر)
    });
    const nOf=k=>pts.filter(p=>p.kind===k).length;
    const trunkGeo=new THREE.CylinderGeometry(0.17,0.3,2.3,7); trunkGeo.translate(0,1.15,0);
    const branchGeo=new THREE.CylinderGeometry(0.05,0.12,1.7,5); branchGeo.translate(0,0.85,0);
    const trunkMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.95});
    const folMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.9,flatShading:true});
    const roundGeo=jitterGeo(new THREE.IcosahedronGeometry(1.55,1),0.18);
    const coneGeo=new THREE.ConeGeometry(1.5,3.4,7); coneGeo.translate(0,1.7,0);
    const umbGeo=jitterGeo(new THREE.IcosahedronGeometry(2.3,1),0.12); umbGeo.scale(1,0.32,1);
    const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,Math.max(1,pts.length));
    const branches=new THREE.InstancedMesh(branchGeo,trunkMat,Math.max(1,nOf('acacia')*2));
    const roundFol=new THREE.InstancedMesh(roundGeo,folMat,Math.max(1,nOf('round')*3));
    const pineFol=new THREE.InstancedMesh(coneGeo,folMat,Math.max(1,nOf('pine')*3));
    const umbFol=new THREE.InstancedMesh(umbGeo,folMat,Math.max(1,nOf('acacia')*2));
    const col=new THREE.Color(); let ri=0,pi=0,ui=0,bi=0;
    pts.forEach((p,i)=>{
      const y=groundY(p.x,p.z), s=rand(0.8,1.45), yaw=rand(0,Math.PI*2);
      const sy = p.kind==='pine' ? s*1.45 : p.kind==='acacia' ? s*1.15 : s;  // صنوبر أطول جذعًا
      dummy.position.set(p.x,y,p.z); dummy.rotation.set(0,yaw,0); dummy.scale.set(s,sy,s); dummy.updateMatrix();
      trunks.setMatrixAt(i,dummy.matrix);
      col.setHSL(0.07,0.42,rand(0.24,0.34)); trunks.setColorAt(i,col);
      if(p.kind==='round'){
        for(let k=0;k<3;k++){
          dummy.position.set(p.x+rand(-0.9,0.9),y+(2.5+k*0.55)*s,p.z+rand(-0.9,0.9));
          const fs=rand(0.75,1.25)*s; dummy.scale.set(fs,fs*0.8,fs); dummy.rotation.set(rand(0,3),rand(0,3),0); dummy.updateMatrix();
          roundFol.setMatrixAt(ri,dummy.matrix);
          if(p.bloom) col.setHSL(pick([0.92,0.13]),rand(0.5,0.7),rand(0.55,0.68));
          else col.setHSL(rand(0.26,0.38),rand(0.45,0.65),rand(0.26,0.42));
          roundFol.setColorAt(ri,col); ri++;
        }
      }else if(p.kind==='pine'){
        for(let k=0;k<3;k++){   // 3 طبقات مخروطية متناقصة = صنوبر واضح من بعيد
          dummy.position.set(p.x,y+(1.6+k*1.1)*s,p.z);
          const fs=s*(1-k*0.2); dummy.scale.set(fs,fs,fs); dummy.rotation.set(0,rand(0,3),0); dummy.updateMatrix();
          pineFol.setMatrixAt(pi,dummy.matrix);
          col.setHSL(rand(0.36,0.42),rand(0.4,0.55),rand(0.16,0.26)); pineFol.setColorAt(pi,col); pi++;
        }
      }else{ // acacia: جذع قصير + غصنان + مظلة عريضة مسطّحة بطبقتين
        for(const side of [-1,1]){
          const a=yaw+side*0.7, tilt=0.65;
          const dx=Math.cos(a)*1.6*s, dz=-Math.sin(a)*1.6*s;
          dummy.position.set(p.x,y+1.9*s,p.z);
          dummy.rotation.set(-tilt*Math.sin(a),0,-tilt*Math.cos(a)); dummy.scale.set(s,s,s); dummy.updateMatrix();
          branches.setMatrixAt(bi,dummy.matrix); branches.setColorAt(bi,col.setHSL(0.07,0.4,0.28)); bi++;
          dummy.position.set(p.x+dx,y+3.15*s,p.z+dz);
          dummy.rotation.set(0,rand(0,3),0); const fs=s*rand(0.85,1.1); dummy.scale.set(fs,fs,fs); dummy.updateMatrix();
          umbFol.setMatrixAt(ui,dummy.matrix);
          col.setHSL(rand(0.2,0.28),rand(0.35,0.5),rand(0.26,0.36)); umbFol.setColorAt(ui,col); ui++;
        }
      }
      state.circles.push({x:p.x,z:p.z,r:0.55*s});
    });
    roundFol.count=ri; pineFol.count=pi; umbFol.count=ui; branches.count=bi;
    [roundFol,pineFol,umbFol].forEach(m=>{ if(m.instanceColor)m.instanceColor.needsUpdate=true; });
    if(trunks.instanceColor) trunks.instanceColor.needsUpdate=true;
    trunks.castShadow=branches.castShadow=roundFol.castShadow=pineFol.castShadow=umbFol.castShadow=true;
    roundFol.receiveShadow=true;
    scene.add(trunks,branches,roundFol,pineFol,umbFol);
  }
```

> تحقق بصريًا من إشارة ميل الغصنين مرة واحدة (نقطة البداية يجب أن تلامس صدفة المظلة) — الصيغة مشتقة بحيث `Ry` للجذع تتوافق مع إزاحة `(cos a, −sin a)` المستعملة أصلًا في أذرع الصبار (1071).
> الواحة: في الصحراء وزّع `kind='round'` قسرًا قرب النخيل إن أردت واحة خضراء مميزة — يكفي `extraCheck` يرفض `acacia` بعيدًا عن أي نخلة (اختياري).

---

## 6) [5] كثبان أنعم + شبكة أدق

المشكلة مزدوجة: الدالة فيها انكسار مشتق عند `d=118` (الحد `·t` خطي) وترددات عالية (`0.045/0.05`) تولّد تموجًا حادًا، والشبكة `92` قسمًا على 400م = رأس كل 4.3م تُظهر أوجهًا مسطّحة.

**استبدل فرع الكثبان في `groundY` (653–657) فقط — تبقى المنطقة المسطّحة `d≤118` كما هي فلا تتأثر الطرق:**
```js
  if(th.dunes){
    const d=Math.max(Math.abs(x),Math.abs(z));
    if(d<=118) return 0;
    const t0=Math.min(1,(d-118)/75);
    const t=t0*t0*(3-2*t0);                                            // smoothstep: مشتق صفري عند الحدين
    const ridge=Math.pow(Math.max(0,Math.sin(x*0.016+z*0.011)),3)*4.5; // قمة متموّجة حادة نسبيًا
    return t0*t0*10 + (Math.sin(x*0.018)*Math.cos(z*0.021)*3.0 + ridge)*t;
  }
```
أطوال موجية أطول (`×0.018` بدل `0.045`) = تلال أوسع وأنعم، و`pow(...,3)` يعطي قمم كثبان مميزة دون حافّة حادة. الارتفاع الأقصى يبقى ~17.5م مشابهًا للحالي.

**وارفع دقة الأرض** (845): `theme.dunes?92:48` ← `theme.dunes?128:48`
(128 = رأس كل 3.1م، 16.5 ألف رأس — تافه على GPU). كل الكيانات (لاعب/سيارات/أعمدة/نباتات) تقرأ `groundY` نفسه فلا انزلاق.

**تحسين أفقي اختياري (رخيص):** المريلة البعيدة (`far`، 852–853) مسطّحة عند `−0.35` فيبدو الأفق خطًا مستقيمًا خلف الكثبان. اجعلها شبكة تُرفع بنفس الدالة:
```js
    const farGeo=new THREE.PlaneGeometry(1800,1800,72,72); farGeo.rotateX(-Math.PI/2);
    const fp=farGeo.attributes.position;
    const fOff = theme.water?-3.2 : theme.dunes?-0.02 : -0.35;
    for(let i=0;i<fp.count;i++) fp.setY(i,groundY(fp.getX(i),fp.getZ(i))+fOff);
    farGeo.computeVertexNormals();
    const far=new THREE.Mesh(farGeo,new THREE.MeshStandardMaterial({color:theme.ground,roughness:1}));
    far.receiveShadow=true; scene.add(far);
```
الثابت `-0.02` للكثبان يمنع الوميض مع الأرض الرئيسية عند الحافة. (خارج `d>200` قيم `groundY` محدودة بـ `t0=1` فلا انفجار ارتفاع).

---

## 7) [6] الصخور: 3 أشكال + عناقيد + لون لكل عالم

استبدل كتلة الصخور (1089–1104). التوزيع الجديد: مقاس منحاز للصغير (`pow(rand,1.8)`) — صخور قليلة ضخمة وكثير صغير واقعي، و30% منها عنقود. يُدفن أكثر (-بدل `+s*0.3` الحالي الذي يطفئ على المنحدرات).

```js
  if(theme.rocks>0){
    const raw=scatterPoints(theme.rocks,4,theme.water?155:168);
    const pts=[];
    for(const rp of raw){ const kind=randi(0,2); pts.push({...rp,kind});
      if(Math.random()<0.3) for(let k=0,n=randi(1,2);k<n;k++)   // أقمار صخرية حول الصخرة الأم
        pts.push({x:rp.x+rand(-2.2,2.2),z:rp.z+rand(-2.2,2.2),kind,sat:true});
    }
    const rockGeos=[
      jitterGeo(new THREE.DodecahedronGeometry(1,0),0.16),
      jitterGeo(new THREE.IcosahedronGeometry(1,0),0.2),
      jitterGeo(new THREE.OctahedronGeometry(1.15,0),0.14),
    ];
    const rockMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.95,flatShading:true});
    const rockMeshes=rockGeos.map(g=>new THREE.InstancedMesh(g,rockMat,Math.max(1,pts.length)));
    const rockCount=[0,0,0], col=new THREE.Color();
    pts.forEach(p=>{
      const s=p.sat? rand(0.25,0.7) : 0.35+Math.pow(Math.random(),1.8)*2.6;
      const idx=rockCount[p.kind]++;
      dummy.position.set(p.x,groundY(p.x,p.z)+s*0.12,p.z);   // دفن جزئي ضد الطفو على المنحدر
      dummy.rotation.set(rand(0,3),rand(0,3),rand(0,3));
      dummy.scale.set(s,s*rand(0.5,0.85),s*rand(0.7,1.1)); dummy.updateMatrix();
      rockMeshes[p.kind].setMatrixAt(idx,dummy.matrix);
      if(theme.dunes) col.setHSL(0.09,rand(0.25,0.4),rand(0.42,0.58));          // رمل رملي
      else if(theme.water) col.setHSL(0.08,rand(0.08,0.18),rand(0.38,0.52));    // رمادي بركانـي فاتح
      else if(theme.buildingMode==='night') col.setHSL(0.6,0.05,rand(0.22,0.32));
      else col.setHSL(0.6,rand(0.03,0.1),rand(0.4,0.55));                       // رمادي مدني
      rockMeshes[p.kind].setColorAt(idx,col);
      if(!p.sat && s>1.1) state.circles.push({x:p.x,z:p.z,r:s*1.05});
    });
    rockMeshes.forEach((m,k)=>{ m.count=rockCount[k];
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
      m.castShadow=m.receiveShadow=true; m.frustumCulled=false; scene.add(m); });
  }
```

---

## 8) [7] الصبار: برميل + ساجوارو + زهور + قياس غير موحّد

أضف صنف "برميل" (كرة مضغوطة) بجانب الساجوارو الحالي، وقيّس `sy` مستقلًا عن `sx/z` (طول/عرض)، وزهرة أعلى النبات أحيانًا. ملاحظة دمج مهمة: أذرع الكود الحالي تضع الأذرع بـ `groundY(vx,vz)` منفصلًا — حافظ على ذلك (يمنع طفو الذراع على الكثبان) لكن اضرب الارتفاع بـ `sy`. **استبدل حلقة 1062–1085 داخل كتلة الصبار الحالية مع إبقاء الهندسيات (1054–1060)، وأضف قبلها:**

```js
    const barrelGeo=new THREE.SphereGeometry(0.55,10,8); barrelGeo.scale(1,0.78,1); barrelGeo.translate(0,0.43,0);
    const barrels=new THREE.InstancedMesh(barrelGeo,mat,Math.max(1,pts.length));
    const flowerGeo=new THREE.SphereGeometry(0.15,6,5); flowerGeo.scale(1,0.55,1);
    const flowerMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.55});
    const flowers=new THREE.InstancedMesh(flowerGeo,flowerMat,Math.max(1,pts.length));
    const fcol=new THREE.Color();
    const isBarrel=pts.map(()=>Math.random()<0.28);
    let bi2=0, fi=0;   // عدّادات منفصلة — لا تستخدم vi الخاص بالأذرع
```

```js
    pts.forEach((p,i)=>{
      const y=groundY(p.x,p.z), s=rand(0.8,1.5), yaw=rand(0,6.28);
      if(isBarrel[i]){
        const bs=s*rand(0.9,1.5);
        dummy.position.set(p.x,y,p.z); dummy.rotation.set(0,yaw,0); dummy.scale.set(bs,bs,bs); dummy.updateMatrix();
        barrels.setMatrixAt(bi2,dummy.matrix);
        col.setHSL(0.33,rand(0.35,0.5),rand(0.28,0.38)); barrels.setColorAt(bi2,col); bi2++;
        if(Math.random()<0.6){ dummy.position.set(p.x,y+0.88*bs,p.z); dummy.scale.setScalar(bs); dummy.updateMatrix();
          flowers.setMatrixAt(fi,dummy.matrix); fcol.setHSL(pick([0.95,0.13,0.75]),0.75,0.6); flowers.setColorAt(fi,fcol); fi++; }
        state.circles.push({x:p.x,z:p.z,r:0.55*bs});
        return;
      }
      const sy=s*rand(0.85,1.5);   // ارتفاع مستقل عن العرض
      dummy.position.set(p.x,y,p.z); dummy.rotation.set(0,yaw,0); dummy.scale.set(s,sy,s); dummy.updateMatrix();
      mains.setMatrixAt(i,dummy.matrix); col.setHSL(0.33,rand(0.4,0.55),rand(0.3,0.4)); mains.setColorAt(i,col);
      if(Math.random()<0.35){ dummy.position.set(p.x,y+2.44*sy,p.z); dummy.rotation.set(0,yaw,0); dummy.scale.set(s,s,s); dummy.updateMatrix();
        flowers.setMatrixAt(fi,dummy.matrix); fcol.setHSL(pick([0.95,0.13]),0.75,0.6); flowers.setColorAt(fi,fcol); fi++; }
      const armsN=pick([1,2,2]);
      for(let k=0;k<2;k++){
        if(k<armsN){
          const side=k===0?-1:1, armH=rand(1.0,1.5)*sy;   // الارتفاع الآن بضرب sy
          const vx=p.x+Math.cos(yaw)*side*0.62*s, vz=p.z-Math.sin(yaw)*side*0.62*s;
          dummy.position.set(vx,groundY(vx,vz)+armH, vz); dummy.rotation.set(0,yaw,0); dummy.scale.set(s,sy,s); dummy.updateMatrix();
          armVs.setMatrixAt(vi,dummy.matrix); armVs.setColorAt(vi,col);
          const hx=p.x+Math.cos(yaw)*side*0.32*s, hz=p.z-Math.sin(yaw)*side*0.32*s;
          dummy.position.set(hx,groundY(hx,hz)+armH,hz); dummy.rotation.set(0,yaw,Math.PI/2); dummy.scale.set(s,sy,s); dummy.updateMatrix();
          armHs.setMatrixAt(vi,dummy.matrix); armHs.setColorAt(vi,col);
        }else{
          dummy.position.set(p.x,-50,p.z); dummy.scale.set(0.001,0.001,0.001); dummy.updateMatrix();
          armVs.setMatrixAt(vi,dummy.matrix); armHs.setMatrixAt(vi,dummy.matrix);
        }
        vi++;
      }
      state.circles.push({x:p.x,z:p.z,r:0.6*s});
    });
    barrels.count=bi2; flowers.count=fi;
    barrels.castShadow=true; scene.add(barrels,flowers);
```
> انتبه: `mains/armVs/armHs` تُنشأ بأحجام `pts.length` / `×2` أصلًا (1058–1060) فتظل "ذوو" البراميل فراغات هوية في `mains` عند فهارسها — عالِجها بتقليص: اجمع عدّاد `si` للساجوارو فقط و`mains.count=si` (في هذه الحالة انقل `setMatrixAt(i,...)` إلى فهرس `si++`)، أو اترك الفراغات بمصفوفة هوية (كرة صبار عند الأصل 0,0 — **مرئي!**). استخدم العدّاد. صنف ثالث لاحقًا (تين شوكي: وسادات مسطّحة `Sphere scaled(1,1.25,.28)`) بنفس نمط التقسيم — لم يُدمج هنا توفيرًا للتعقيد.

---

## 9) [8] الغيوم + اهتزاز ورقي في الريح (اختياري أخير)

### أ) غيوم Instanced مظللة
الكرات البيضاء الحالية ~44 رسمًا. استبدل كتلة الغيوم (1106–1122): كل غيمة `InstancedMesh` واحد من كرات مسطّحة مخبوزة (`scale y .55`) بمادة `MeshStandardMaterial` — السطح السفلي يأخذ لون الأرض (رمادي) والعلوي أبيض من الشمس ميكانيكيًا، ويبقى سطر `updateSky` (`opacity=0.82−night·0.55`، 1402) يعمل كما هو لأن `state.cloudsMat` ما زال يُضبط. `fog:false` وبدون ظلال.
```js
    const cmat=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.82,roughness:1,metalness:0,fog:false,emissive:0x666677,emissiveIntensity:0.25});
    state.cloudsMat=cmat;
    const cgeo=new THREE.SphereGeometry(1,10,7); cgeo.scale(1,0.55,1);
    for(let i=0;i<11;i++){
      const cl=new THREE.Group(); const nb=randi(3,5);
      const puffs=new THREE.InstancedMesh(cgeo,cmat,nb);
      for(let k=0;k<nb;k++){
        dummy.position.set(k*rand(2.4,4)-nb*1.6,rand(-0.5,0.7),rand(-1.4,1.4));
        dummy.rotation.set(0,rand(0,3),0);
        dummy.scale.set(rand(3.2,6),rand(1.1,1.7),rand(2,3.1)); dummy.updateMatrix();
        puffs.setMatrixAt(k,dummy.matrix);
      }
      puffs.frustumCulled=false; cl.add(puffs);
      cl.position.set(rand(-260,260),rand(64,112),rand(-260,260));
      scene.add(cl); state.clouds.push(cl);
    }
```
التحذير: الشفافية في `MeshStandardMaterial` مع نسخ متداخلة تُرتَّب لكل `Mesh` لا لكل نسخة — قد تظهر حواف ترتيب خفيفة؛ مقبول للغيوم العالية. ولا `castShadow` (افتراضيًا معطّل).

### ب) اهتزاز خفيف عبر الخلية (اختياري، مخاطره أعلى)
لا تحرّك النسخ على CPU (يفرض `needsUpdate` للبافر كل إطار). بدلًا منه، أضف إزاحة في `begin_vertex` تعتمد `instanceMatrix` (الموضع العالمي للنسخة) كطور:
```js
// داخل كتلة الأشجار بعد folMat، وداخل كتلة النخيل بعد frondMat:
state.leafUniforms = state.leafUniforms || {value:0};
folMat.onBeforeCompile=(sh)=>{ sh.uniforms.uTime=state.leafUniforms;
  sh.vertexShader='uniform float uTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',
  `#include <begin_vertex>
   vec4 ipos = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
   float swPh = sin(uTime*1.7 + ipos.x*0.35 + ipos.z*0.43);
   transformed.x += swPh * 0.045 * (position.y+1.6);
   transformed.z += swPh * 0.028 * (position.y+1.6);`); };
folMat.customProgramCacheKey=()=>'owg-fol-sway';
```
وللسعف استبدل سطرَي الإزاحة بـ `transformed.y -= (0.5+0.5*swPh) * position.x * 0.035;` (الأطراف ترفرف أكثر). حدّث الوقت في `animate`: `if(state.leafUniforms) state.leafUniforms.value=state.elapsed;`
> ملاحظة كاش البرامج: `customProgramCacheKey` مميز لكل مادة إجباري هنا، وإلا قد يعيد Three.js استخدام برنامج مادة عادية بدون الحقن. اختبر في الكونسول: لا `undefined` لـ `instanceMatrix` (تتوفر فقط مع `USE_INSTANCING`).

---

## 10) ميزانية الأداء التقديرية (الأسوأ لكل عالم)

| العنصر | العدد | مثلثات تقريبًا | Draw calls مضافة |
|---|---|---|---|
| سعف النخيل (جزيرة 64) | 576 نسخة | 9k | +1 (إجمالي النخيل 3) |
| عشب المدينة | 1700 مستوى | 3.4k | +2 |
| شجيرات المدينة | 75 + زهور ~60 | 6k | +2 |
| أشجار مقسّمة (مدينة 115) | ~345 مظلة (مخاريط أرخص) | ~15k↓ عن الكرات | +3 (أغصان+2 مظلة) |
| صخور الصحراء بالعناقيد | ~65 | <1k | +2 (3 بدل 1) |
| صبار الصحراء +براميل/زهور | 60 | ~8k | +2 |
| أمواج/رغوة | 4 حلقات + مستوى مقسّم | +18k (مستوى الماء نفسه) | +4 |
| غيوم | 45 نفخة | ~6k | **−33** (44 مش ← 11) |

**القواعد:**
1. **الظلال هي الكلفة الحقيقية لا المثلثات:** كل ما هو `castShadow=true` يُرسم في ممر الظل أيضًا. العشب بلا ظل، والغيوم بلا، والسعف يرمي (صغيره رقيق — فعّل/عطّل حسب ذوقك). حدود كاميرا الظل ±95م (822) تعني النباتات البعيدة تُرسم في ممر الظل عبثًا لأن `InstancedMesh` كائن واحد — مقبول بالأعداد الحالية.
2. **`frustumCulled=false`** على كل شبكة منتشرة عالميًا: كرة الإحاطة الافتراضية لهندسة النسخة الواحدة قد تخفي الشبكة كلها عند أطراف الشاشة. (نفس السبب: لا تعتمد على كرة إحاطة `InstancedMesh`.)
3. **لا تحدّث مصفوفات على CPU لكل إطار** (عشب/سعف): اهتزاز الخلية (§9ب) أو لا شيء.
4. **أعداد الجودة:** اختياريًا اقرأ `$('#qualitySel').value` مرة في `buildWorld` واضرب `grass/shrubs` بـ `1 / 0.65 / 0.35` (عالٍ/متوسط/خفيف). تغيير القائمة أثناء اللعب لن يعيد البناء (2039) — ولتأثير فوري أخفِ/أظهر شبكتي العشب فقط (`state` مرجع) دون لمس باقي العالم.
5. كل المقاطع تعمل بلا أي استيراد جديد، وتُبنى داخل نفس دورة حياة `buildWorld/disposeScene` — شروط إعادة الاستخدام الآمنة محفوظة (`instanceColor.needsUpdate` بعد التعبئة الأولى موصى به دائمًا عند أول رفع).

---

## 11) قائمة تحقق التوافق مع `groundY` والدمج

- [ ] كل زرع جديد: `y = groundY(x,z) − ε` للعشب السطحي، `+` دفن جزئي للصخور/الشجيرات. لا `y=0` ثابت إلا داخل نطاق `d≤118`/`r<145` المسطّح.
- [ ] أبقِ نصف قطر التسطيح (`118` صحراء، `145` جزيرة) دون تغيير — الطرق (طول `252/292`، ارتفاع ثابت) ومبانٍ تعتمد عليه.
- [ ] الجزيرة: نخيل `r<142`، عشب `r<132`، رغوة تتبع الانحدار — لا يقف نبات في الماء ولا تطفو حلقة الرغوة فوق المنحدر.
- [ ] الصحراء: صخور/صبار على منحدرات — ازرع بـ `groundY` عند كل جزء (الأذرع تفعل هذا أصلًا) وادفن 12–25% من الحجم.
- [ ] التصادم: أضف `state.circles` للجذوع/الصخور الكبيرة/الشجيرات الكبيرة/الصبار فقط — العشب والسعف والزهور والغيوم بلا تصادم أبدًا.
- [ ] صفّر الحقول الجديدة (`foamRings/waterUniforms/leafUniforms`) في كتلة `reset` (805–807) حتى لا ترث إعادة البناء مراجع قديمة.
- [ ] جرّب العوالم الأربعة: جزيرة على الشاطئ `r≈140–160` (رغوة/نخيل)، صحراء خلف `d=118` (قيادة على الكثبان دون قفزات)، مدينة (عشب لا ينبت على الطرق/داخل المباني)، نيون (ألوان ليليّة لا تتوّهج).
- [ ] كونسول خالٍ من أخطاء الشيدر (`onBeforeCompile` للماء والورق) على Chrome/Edge — واختبر الجودة الخفيفة (ظل 512) أن السعف لا يختفي.

**ترتيب دمج مقترح:** (1) النخيل → (2) الماء/الرغوة → (3) العشب/الشجيرات + حقول `THEMES` → (4) تقسيم الأشجار → (5) الكثبان → (6) الصخور → (7) الصبار → (8) الغيوم، وبعده (§9ب) اهتزاز الورق اختياريًا بعد التأكد من سلامة الشيدر.
