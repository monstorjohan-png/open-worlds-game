/* ============================================================
   وكيل 4 — واجهات مبانٍ محسّنة (04-buildings.js)
   الدمج: استبدل دوال facadePool و groundTexture و roadTexture
   الأصلية بهذه النسخ داخل الملف الرئيسي. لا imports —
   THREE و makeCanvas و pick و rand موجودة أصلًا هناك.
   الواجهة البرمجية كما هي: facadePool ترجع [{map, emis, metal}]
   ============================================================ */

/* ---------------- واجهات المباني ---------------- */
function facadePool(theme){
  // ثلاثة ألوان نيون فقط للافتات المضيئة (سماوي، وردي، كهرماني)
  const NEON = ['#22d3ee', '#f472b6', '#facc15'];
  const WARM_LIT = ['#ffd27a', '#ffe9b0', '#ffc46b', '#fff3c9'];
  const SIGN_WORDS = ['مقهى', 'متجر', 'فندق', 'مطعم', 'صيدلية', 'نيون'];
  const mode = theme.buildingMode || 'city';
  const isNight = mode === 'night';

  // مستطيل مدوّر الزوايا
  function rr(g, x, y, w, h, r){
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);       g.arcTo(x + w, y, x + w, y + h, r);
    g.lineTo(x + w, y + h - r);   g.arcTo(x + w, y + h, x, y + h, r);
    g.lineTo(x + r, y + h);       g.arcTo(x, y + h, x, y, r);
    g.lineTo(x, y + r);           g.arcTo(x, y, x, y, r);
    g.closePath();
  }

  // أنماط التنويع: كل لوحة لون تنتج 3 مبانٍ بمظهر مختلف (6 لوحات ← 18 واجهة)
  function styleFor(v){
    if (v === 0) return 'mixed';
    if (mode === 'desert') return v === 1 ? 'stone' : 'shutters';
    if (mode === 'island') return v === 1 ? 'shutters' : 'mixed';
    return v === 1 ? 'glass' : 'balcony'; // city / night
  }
  function styleCfg(style){
    switch (style){
      case 'glass':    return { balcony: 0.08, ac: 0.10, signProb: 0.85, fin: 7 };
      case 'balcony':  return { balcony: 0.55, ac: 0.35, signProb: 0.65, fin: 9 };
      case 'stone':    return { balcony: 0.10, ac: 0.20, signProb: 0,    fin: 12 };
      case 'shutters': return { balcony: 0.32, ac: 0.24, signProb: 0,    fin: 8 };
      default:         return { balcony: 0.38, ac: 0.30, signProb: 0.50, fin: 9 };
    }
  }

  // لافتة أفقية متوهجة (تُرسَم على map و emis بنفس الموضع)
  function drawSign(g, s, onEmis){
    rr(g, s.x, s.y, s.w, s.h, 6);
    g.fillStyle = onEmis ? '#000' : 'rgba(7,9,14,0.92)';
    g.fill();
    g.lineWidth = onEmis ? 3 : 2;
    g.strokeStyle = s.color; g.shadowColor = s.color; g.shadowBlur = onEmis ? 16 : 10;
    g.stroke();
    g.font = 'bold 15px Cairo, Tahoma, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = s.color;
    g.fillText(s.text, s.x + s.w / 2, s.y + s.h / 2 + 1);
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText(s.text, s.x + s.w / 2, s.y + s.h / 2 + 1);
  }
  // لافتة عمودية متوهجة على حافة المبنى
  function drawVSign(g, s, onEmis){
    rr(g, s.x, s.y, s.w, s.h, 7);
    g.fillStyle = onEmis ? '#000' : 'rgba(7,9,14,0.92)';
    g.fill();
    g.lineWidth = onEmis ? 3 : 2;
    g.strokeStyle = s.color; g.shadowColor = s.color; g.shadowBlur = onEmis ? 16 : 10;
    g.stroke();
    g.save();
    g.beginPath(); g.rect(s.x, s.y, s.w, s.h); g.clip();
    g.translate(s.x + s.w / 2, s.y + s.h / 2);
    g.rotate(-Math.PI / 2);
    g.font = 'bold 13px Cairo, Tahoma, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = s.color;
    g.fillText(s.text, 0, 0);
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText(s.text, 0, 0);
    g.restore();
    g.shadowBlur = 0;
  }

  // شرفة: بلاطة + درابزين عمودي + أصيص اختياري
  function drawBalcony(g, w, slabCol){
    const slabY = w.y + w.h + 5;
    if (slabY + 22 > 256) return; // لا شرفة في الصف الأخير من البلاطة
    const x0 = w.x - 6, x1 = w.x + w.w + 6;
    // جسم البلاطة ووجهها وظلّها على الجدار تحتها
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x0, slabY + 7, x1 - x0, 5);
    g.fillStyle = slabCol;           g.fillRect(x0, slabY, x1 - x0, 7);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x0, slabY, x1 - x0, 2);
    g.fillStyle = 'rgba(0,0,0,0.30)';       g.fillRect(x0, slabY + 5, x1 - x0, 2);
    // درابزين: أعمدة رفيعة وسكّة علوية
    const railTop = slabY - 13;
    g.fillStyle = 'rgba(26,30,36,0.9)';
    for (let bx = x0 + 2; bx < x1 - 2; bx += 6) g.fillRect(bx, railTop + 3, 2, slabY - railTop - 2);
    rr(g, x0 - 1, railTop, x1 - x0 + 2, 4, 2);
    g.fillStyle = '#39404a'; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.30)'; g.fillRect(x0 - 1, railTop, x1 - x0 + 2, 1);
    // أصيص أخضر على البلاطة أحيانًا
    if (w.planter){
      g.fillStyle = '#7a4a2e'; g.fillRect(w.x + 4, slabY - 5, 16, 5);
      g.fillStyle = '#3f7d3a';
      [[8, 0], [13, -3], [18, 0]].forEach(([dx, dy])=>{
        g.beginPath(); g.arc(w.x + 4 + dx, slabY - 6 + dy, 4, 0, 7); g.fill();
      });
    }
  }

  // وحدة تكييف: صندوق بمروحة وفتحات تهوية وأنبوب تصريف
  function drawAC(g, w, acCol){
    const ax = w.x + w.w - 24, ay = w.y + w.h + 6;
    if (ay + 24 > 256) return; // لا تكييف في الصف الأخير من البلاطة
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(ax + 2, ay + 3, 24, 16); // ظل
    g.fillStyle = acCol;             g.fillRect(ax, ay, 24, 16);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(ax, ay, 24, 3);
    g.strokeStyle = 'rgba(10,12,14,0.45)'; g.lineWidth = 1; g.strokeRect(ax, ay, 24, 16);
    // مروحة دائرية يسارًا
    g.beginPath(); g.arc(ax + 8, ay + 8, 5, 0, 7);
    g.strokeStyle = 'rgba(20,24,28,0.8)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(20,24,28,0.8)'; g.fillRect(ax + 7, ay + 7, 2, 2);
    // فتحات تهوية يمينًا
    g.fillStyle = 'rgba(0,0,0,0.28)';
    for (let ly = ay + 4; ly < ay + 14; ly += 3) g.fillRect(ax + 15, ly, 7, 1);
    // أنبوب وقوسا تثبيت
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(ax + 18, ay + 16, 3, 7);
    g.fillRect(ax + 2, ay + 16, 4, 4); g.fillRect(ax + 18, ay + 16, 4, 4);
  }

  const pool = [];
  theme.facadePalettes.forEach((p) => {
    for (let v = 0; v < 3; v++){
      const style = styleFor(v);
      const cfg = styleCfg(style);
      const isGlass = style === 'glass';
      const slabCol = style === 'stone' || style === 'shutters' ? '#a98a5f' : '#9399a1';
      const acCol = style === 'stone' || style === 'shutters' ? '#d8cbb2' : '#cfd3d6';

      /* --- توليد النوافذ مسبقًا حتى تتطابق map و emis تمامًا --- */
      const wins = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++){
        let ww = 46, wh = 42;
        if (isGlass)                    { ww = 52; wh = 48; }
        else if (style === 'stone')     { ww = 34; wh = 30; }
        else if (style === 'shutters')  { ww = 40; wh = 38; }
        else                            { ww = rand(40, 48); wh = rand(36, 44); }
        const lit = Math.random() < p.lit;
        const hasBalcony = Math.random() < cfg.balcony;
        wins.push({
          x: c * 64 + (64 - ww) / 2, y: r * 64 + (64 - wh) / 2, w: ww, h: wh,
          lit,
          litColor: lit ? (p.neon && Math.random() < 0.45 ? pick(NEON) : pick(WARM_LIT)) : null,
          col: pick(p.win),
          blind: Math.random() < 0.22,
          curtain: Math.random() < 0.18,
          shutter: style === 'shutters' && Math.random() < 0.55,
          balcony: hasBalcony,
          ac: !hasBalcony && Math.random() < cfg.ac,
          planter: Math.random() < 0.3,
          refl: rand(0.12, 0.34),          // قوة انعكاس السماء المائل
          reflOff: rand(-8, ww * 0.5)      // موضع شريط الانعكاس
        });
      }

      /* --- لافتات النيون: للوضع الليلي فقط، بأحد الألوان الثلاثة --- */
      const signProb = (p.neon || isNight) ? cfg.signProb : 0;
      let sign = null, vsign = null;
      if (Math.random() < signProb){
        sign = { x: rand(6, 90), y: pick([52, 116, 180]), w: rand(105, 155), h: 21,
                 color: pick(NEON), text: pick(SIGN_WORDS) };
        sign.x = Math.min(sign.x, 256 - sign.w - 6);
      }
      if ((p.neon || isNight) && Math.random() < cfg.signProb * 0.45){
        vsign = { x: pick([6, 70, 134, 198]) + 2, y: rand(12, 90), w: 17, h: rand(105, 140),
                  color: pick(NEON), text: pick(SIGN_WORDS) };
        vsign.y = Math.min(vsign.y, 256 - vsign.h - 6);
      }

      /* --- الخريطة النهارية --- */
      const map = makeCanvas(256, 256, (g) => {
        g.fillStyle = p.bg; g.fillRect(0, 0, 256, 256);
        // صبغة تنويع خفيفة بين النسخ الثلاث
        if (isGlass)       { g.fillStyle = 'rgba(10,20,30,0.16)';  g.fillRect(0, 0, 256, 256); }
        else if (v === 2)  { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 0, 256, 256); }
        else if (v === 1)  { g.fillStyle = 'rgba(120,85,40,0.10)';  g.fillRect(0, 0, 256, 256); }

        // حبيبات جدار خفيفة وبقع اتساخ عمودية
        for (let i = 0; i < 650; i++){
          g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
          g.fillRect(rand(0, 256), rand(0, 256), rand(1, 3), rand(1, 2));
        }
        for (let i = 0; i < 5; i++){
          g.fillStyle = 'rgba(0,0,0,0.05)';
          g.fillRect(rand(0, 250), rand(0, 80), rand(3, 9), rand(60, 180));
        }

        // أحزمة الطوابق الأفقية
        for (let by = 0; by <= 256; by += 64){
          g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(0, by, 256, 2);
          g.fillStyle = 'rgba(0,0,0,0.18)';       g.fillRect(0, by + 2, 256, 3);
        }

        // خطوط عمودية معمارية (زعانف/أعمدة بين النوافذ وعلى الحواف لسلاسة التكرار)
        for (let bx = 0; bx <= 256; bx += 64){
          g.fillStyle = 'rgba(0,0,0,0.20)';            g.fillRect(bx - cfg.fin / 2, 0, cfg.fin, 256);
          g.fillStyle = 'rgba(255,255,255,0.20)';      g.fillRect(bx - cfg.fin / 2, 0, 2, 256);
          g.fillStyle = 'rgba(0,0,0,0.30)';            g.fillRect(bx + cfg.fin / 2 - 2, 0, 2, 256);
        }
        if (isGlass){ // فواصل زجاجية ثانوية في منتصف كل خلية
          for (let bx = 32; bx < 256; bx += 64){
            g.fillStyle = 'rgba(8,12,16,0.55)';     g.fillRect(bx - 1, 0, 3, 256);
            g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(bx + 2, 0, 1, 256);
          }
        }

        // تدرّج إضاءة عام: أعلى أفتح وأسفل أغمق
        const grad = g.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, 'rgba(255,255,255,0.09)');
        grad.addColorStop(1, 'rgba(0,0,0,0.10)');
        g.fillStyle = grad; g.fillRect(0, 0, 256, 256);

        /* --- النوافذ --- */
        wins.forEach((w) => {
          // مصاريع جانبية للأسلوب المغلق
          if (w.shutter){
            const shCol = mode === 'island' ? '#2f6f6a' : '#6b4a2c';
            [w.x - 13, w.x + w.w + 2].forEach((sx) => {
              g.fillStyle = shCol; g.fillRect(sx, w.y, 11, w.h);
              g.fillStyle = 'rgba(255,255,255,0.18)';
              for (let ly = w.y + 4; ly < w.y + w.h - 2; ly += 5) g.fillRect(sx + 1, ly, 9, 1);
              g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.strokeRect(sx, w.y, 11, w.h);
            });
          }

          // ظل النافذة على الجدار
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(w.x + 3, w.y + 4, w.w, w.h);

          if (w.lit){
            // نافذة مضيئة: لون داخلي دافئ (أو نيون ليلًا) بنفس لون emis
            g.fillStyle = w.litColor; g.fillRect(w.x, w.y, w.w, w.h);
          } else {
            // زجاج عاكس: لون اللوحة + تدرّج سماء + انعكاس مائل
            g.fillStyle = w.col; g.fillRect(w.x, w.y, w.w, w.h);
            const gr = g.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
            gr.addColorStop(0, 'rgba(255,255,255,0.55)');
            gr.addColorStop(0.45, 'rgba(255,255,255,0.08)');
            gr.addColorStop(1, 'rgba(0,0,0,0.32)');
            g.fillStyle = gr; g.fillRect(w.x, w.y, w.w, w.h);
            g.save();
            g.beginPath(); g.rect(w.x, w.y, w.w, w.h); g.clip();
            g.fillStyle = 'rgba(255,255,255,' + w.refl + ')';
            g.beginPath();
            g.moveTo(w.x + w.reflOff, w.y);
            g.lineTo(w.x + w.reflOff + w.w * 0.34, w.y);
            g.lineTo(w.x + w.reflOff + w.w * 0.05, w.y + w.h);
            g.lineTo(w.x + w.reflOff - w.w * 0.29, w.y + w.h);
            g.closePath(); g.fill();
            g.fillStyle = 'rgba(255,255,255,' + (w.refl * 0.5) + ')';
            g.beginPath();
            g.moveTo(w.x + w.reflOff + w.w * 0.45, w.y);
            g.lineTo(w.x + w.reflOff + w.w * 0.55, w.y);
            g.lineTo(w.x + w.reflOff + w.w * 0.26, w.y + w.h);
            g.lineTo(w.x + w.reflOff + w.w * 0.16, w.y + w.h);
            g.closePath(); g.fill();
            // خط أفق مبنى منطعكس في الزجاج
            g.fillStyle = 'rgba(255,255,255,0.16)';
            g.fillRect(w.x, w.y + w.h * 0.62, w.w, 2);
            g.restore();
          }

          // ستارة جانبية أو شرائح عمياء علوية فوق الزجاج/الإضاءة
          if (w.curtain){ g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(w.x, w.y, w.w * 0.18, w.h); }
          if (w.blind){
            g.fillStyle = 'rgba(0,0,0,0.20)'; g.fillRect(w.x, w.y, w.w, w.h * 0.28);
            g.fillStyle = 'rgba(255,255,255,0.12)';
            for (let ly = w.y + 3; ly < w.y + w.h * 0.28; ly += 4) g.fillRect(w.x, ly, w.w, 1);
          }

          // إطار النافذة وفاصلها الأوسط وحافّتها السفلية
          g.strokeStyle = 'rgba(10,14,18,0.55)'; g.lineWidth = 3; g.strokeRect(w.x, w.y, w.w, w.h);
          g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1;
          g.strokeRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
          if (w.w > 40){
            g.fillStyle = 'rgba(0,0,0,0.40)'; g.fillRect(w.x + w.w / 2 - 1, w.y, 3, w.h);
            g.fillStyle = 'rgba(255,255,255,0.20)'; g.fillRect(w.x + w.w / 2 + 2, w.y, 1, w.h);
          }
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(w.x - 3, w.y + w.h, w.w + 6, 3); // عتبة
          g.fillStyle = 'rgba(0,0,0,0.25)';       g.fillRect(w.x - 3, w.y + w.h + 3, w.w + 6, 2);

          // شرفة وتكييف (لا يجتمعان على نفس النافذة)
          if (w.balcony) drawBalcony(g, w, slabCol);
          else if (w.ac) drawAC(g, w, acCol);
        });

        // اللافتات فوق كل شيء
        if (sign)  drawSign(g, sign, false);
        if (vsign) drawVSign(g, vsign, false);
      });

      /* --- خريطة الانبعاث: النوافذ المضيئة واللافتات فقط --- */
      const emis = makeCanvas(256, 256, (g) => {
        g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
        wins.forEach((w) => {
          if (!w.lit) return;
          g.fillStyle = w.litColor;
          if (w.blind){ // الشرائح تخفّت الجزء العلوي لتناسب الـ map
            g.globalAlpha = 0.35; g.fillRect(w.x, w.y, w.w, w.h * 0.3);
            g.globalAlpha = 1;    g.fillRect(w.x, w.y + w.h * 0.3, w.w, w.h * 0.7);
          } else {
            g.fillRect(w.x, w.y, w.w, w.h);
          }
          if (w.curtain){ g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(w.x, w.y, w.w * 0.18, w.h); }
        });
        if (sign)  drawSign(g, sign, true);
        if (vsign) drawVSign(g, vsign, true);
      });

      // المعدنية: الزجاج الكامل أكثر انعكاسًا، والحجري أقلّها
      let metal = p.metal;
      if (isGlass)          metal = Math.min(0.85, p.metal + 0.35);
      else if (style === 'stone') metal = Math.min(p.metal, 0.08);

      pool.push({ map, emis, metal });
    }
  });
  return pool;
}

/* ---------------- خامة الأرض المحسّنة ---------------- */
function groundTexture(theme){
  return makeCanvas(256, 256, (g) => {
    g.fillStyle = '#' + theme.ground.toString(16).padStart(6, '0');
    g.fillRect(0, 0, 256, 256);

    // لطخات كبيرة مرسومة ملفوفة على الحواف فلا تظهر فجوات عند التكرار
    function blotch(x, y, rx, ry, rot, alpha){
      g.fillStyle = pick(theme.groundSpeck);
      g.globalAlpha = alpha;
      for (let dx = -256; dx <= 256; dx += 256)
        for (let dy = -256; dy <= 256; dy += 256){
          g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, rot, 0, 7); g.fill();
        }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 46; i++)
      blotch(rand(0, 256), rand(0, 256), rand(18, 64), rand(10, 36), rand(0, 3), rand(0.05, 0.13));

    // حبيبات متوسطة ودقيقة متعددة الألوان
    for (let i = 0; i < 2200; i++){
      g.fillStyle = pick(theme.groundSpeck); g.globalAlpha = rand(0.12, 0.4);
      g.fillRect(rand(0, 256), rand(0, 256), rand(1, 3), rand(1, 3));
    }
    for (let i = 0; i < 900; i++){
      g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.20)' : 'rgba(255,255,255,0.18)';
      g.globalAlpha = rand(0.15, 0.35);
      g.fillRect(rand(0, 256), rand(0, 256), 1, 1);
    }
    g.globalAlpha = 1;

    // خطوط قصيرة كعشب/حصى وحصى داكنة صغيرة
    g.lineWidth = 1;
    for (let i = 0; i < 260; i++){
      const x = rand(0, 256), y = rand(0, 256);
      g.strokeStyle = pick(theme.groundSpeck); g.globalAlpha = rand(0.2, 0.35);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-1.5, 1.5), y - rand(3, 6)); g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 120; i++){
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.globalAlpha = rand(0.15, 0.3);
      g.fillRect(rand(0, 256), rand(0, 256), rand(1, 2.5), rand(1, 2.5));
    }
    g.globalAlpha = 1;
  });
}

/* ---------------- خامة الطريق المحسّنة ---------------- */
function roadTexture(colorHex){
  const base = '#' + colorHex.toString(16).padStart(6, '0');
  return makeCanvas(256, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);

    // بقع تآكل كبيرة ملفوفة على الحواف
    for (let i = 0; i < 18; i++){
      const x = rand(0, 256), y = rand(0, 256), rx = rand(14, 44), ry = rand(8, 22);
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.globalAlpha = rand(0.5, 1);
      for (let dx = -256; dx <= 256; dx += 256)
        for (let dy = -256; dy <= 256; dy += 256){
          g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, rand(0, 3), 0, 7); g.fill();
        }
    }
    g.globalAlpha = 1;

    // رقع إصلاح: مستطيلات أغمق بحواف ظاهرة
    for (let i = 0; i < 5; i++){
      const x = rand(0, 210), y = rand(0, 210), w = rand(30, 90), h = rand(20, 60);
      g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.18)';       g.lineWidth = 1; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    }

    // شقوق متعرجة رفيعة
    g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++){
      let x = rand(0, 256), y = rand(0, 256);
      g.strokeStyle = 'rgba(0,0,0,0.28)';
      g.beginPath(); g.moveTo(x, y);
      const steps = 5 + Math.floor(rand(0, 5));
      for (let s = 0; s < steps; s++){ x += rand(-18, 18); y += rand(-18, 18); g.lineTo(x, y); }
      g.stroke();
    }

    // رملات أسفلت دقيقة ولمسات مهترئة فاتحة
    for (let i = 0; i < 2600; i++){
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
      g.globalAlpha = rand(0.4, 1);
      g.fillRect(rand(0, 256), rand(0, 256), rand(1, 2.5), rand(1, 2.5));
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 8; i++){
      g.fillStyle = 'rgba(255,255,255,0.04)';
      g.beginPath(); g.ellipse(rand(0, 256), rand(0, 256), rand(10, 30), rand(4, 12), rand(0, 3), 0, 7); g.fill();
    }
  });
}

/* أسماء بديلة إن فضّل المُدمِج إبقاء الأصلية والاستدعاء من هنا */
const facadePoolEnhanced = facadePool;
const groundTextureEnhanced = groundTexture;
const roadTextureEnhanced = roadTexture;
