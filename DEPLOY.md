# نشر «العوالم المفتوحة» على الإنترنت

الموقع **ثابت بالكامل** (HTML/JS فقط)، لذا أي منصة استضافة ثابتة تدعم CDN ستتحمّل آلاف الزوار يوميًا مجانًا. لا يحتاج سيرفر خاص ولا قاعدة بيانات.

> ⚠️ ملاحظة صادقة: الاستضافة على سيرفر تجعل الموقع دائمًا وسريعًا لكل الزوار، لكن الرسم ثلاثي الأبعاد يحدث داخل متصفح الجهاز الذي يلعب. لذلك أضفنا «وضع السرعة التلقائي» الذي يخفّض الدقة والظلال تلقائيًا على الأجهزة الضعيفة.

## الخيار الموصى به: Vercel (مجاني، سريع عالميًا، HTTPS ودومين مجاني)

من داخل مجلد المشروع:

```powershell
npx vercel login
npx vercel --prod
```

- `vercel login` يفتح المتصفح لتسجيل دخولك مرة واحدة (ببريدك أو GitHub).
- الأمر الثاني ينشر الموقع ويعطيك رابطًا دائمًا مثل `https://open-worlds.vercel.app`.
- يمكن ربط دومينك الخاص لاحقًا من لوحة Vercel (Domains).

## بديل: Cloudflare Pages (غالبًا الأسرع في الشرق الأوسط)

```powershell
npx wrangler login
npx wrangler pages deploy . --project-name open-worlds
```

## بديل: Netlify

```powershell
npx netlify-cli login
npx netlify-cli deploy --prod --dir .
```

أو بدون أوامر: افتح https://app.netlify.com/drop واسحب مجلد الموقع (بعد تسجيل الدخول) ⇒ رابط دائم فورًا.

## بديل: GitHub Pages

```powershell
gh auth login
git init
git add .
git commit -m "Open Worlds site"
gh repo create open-worlds --public --source . --push
```

ثم فعّل Pages من إعدادات المستودع (Settings → Pages → Branch: main).

## بعد النشر (مستقبلًا)

1. **AdSense**: قدّم النطاق من https://adsense.google.com بعد قبول المحتوى، ثم أضف كود الإعلان في حاويات `.adSlot` وملف `ads.txt`.
2. **خصوصية**: صفحة `privacy.html` جاهزة — استبدل البريد النموذجي ببريدك.
3. **دومين خاص**: أي مزوّد (Cloudflare Registrar، Namecheap…) ثم أضفه من لوحة الاستضافة.

## ما هو جاهز الآن؟

- `index.html` الموقع الكامل (عوالم أرضية وفضائية، شخصيات، كائنات، متجر العوالم، عوالم عشوائية).
- `privacy.html` سياسة الخصوصية.
- `vendor/` محرك Three.js محلي (تحميل أسرع واستقلال عن CDN خارجي).
- `vercel.json` / `netlify.toml` / `_headers` إعدادات كاش وأمان.
- `start-site.bat` للتشغيل المحلي بنقرة.
