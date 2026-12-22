# رَحْل | Rahl

مصحف وتفسير وتلاوة — تطبيق ويب (PWA) يعمل على الجوال والحاسوب، ويعمل دون اتصال بعد أول فتح.

## الميزات
- **المصحف:** صفحات مصحف المدينة (٦٠٤ صفحات × ١٥ سطراً) بالرسم العثماني برواية حفص، وضع الصفحة ووضع السورة، فهرس السور والأجزاء والأحزاب، بحث.
- **التفسير:** ابن كثير، السعدي، التفسير الميسر — نصوص منسوبة كما هي دون تعديل.
- **الاستماع:** ٨ قرّاء آية بآية، تظليل الآية في المصحف، تكرار الآية والمقطع، السرعة، مؤقت النوم، تحميل السورة للاستماع دون اتصال، أزرار شاشة القفل.
- **الحفظ:** إخفاء النص وكشفه، تتبع الحفظ حسب السورة والجزء.
- **مواقيت الصلاة والقبلة:** حسب الموقع أو المدينة، طرق حساب متعددة منها طريقة قطر، جدول ٣٠ يوماً، وبوصلة قبلة.
- **خطة الختمة:** ورد يومي يُحسب من موضعك ويتعدّل تلقائياً، مع تذكير يومي في تقويم Google أو ملف .ics.
- **خطة الحفظ:** ورد حفظ يومي، ومراجعة متباعدة للصفحات المحفوظة.
- **حسابي:** إشارات، مفضلة، ملاحظات، إحصاءات القراءة، نسخة احتياطية، ومزامنة بين الأجهزة (Supabase — قيد التفعيل).

## المصادر
| المحتوى | المصدر | الترخيص |
|---|---|---|
| نص القرآن (حفص، الرسم العثماني v3.0) والخط | مجمع الملك فهد لطباعة المصحف الشريف، عبر مجموعة بيانات quran.ws | CC BY 4.0 (البيانات) |
| حدود الأحزاب | quran-meta | MIT |
| التفاسير | المكتبة القرآنية الشاملة QUL (Tarteel) عبر spa5k/tafsir_api | غير موثّق — انظر SOURCES.md |
| التلاوات | EveryAyah.com (تُبث مباشرة من الموقع) | غير موثّق — انظر SOURCES.md |
| حساب المواقيت والقبلة | مكتبة adhan (Batoul Apps) | MIT |

السجل الكامل للمصادر والتراخيص وحالة توثيق كل منها: [`SOURCES.md`](SOURCES.md).

لا يولّد التطبيق أي تفسير أو حديث أو فتوى بالذكاء الاصطناعي.

## اختبارات الجودة (`tools/`)
- `verify-external.py` — يعمل في كل فحص CI: يقابل النص آيةً آية بنسخة المجمع في QuranEnc (حزمة quran-json 3.1.2 مثبّتة بالإصدار والبصمة)، ويفشل عند أي اختلاف في حرف أو حركة، أو تغيّر في المرجع، أو اختفاء أحد الفرقين الترميزيين الموثّقين (٢:٧٢ و٥٢:٣٧).
- `check.py` — مقابلة الآيات ٦٢٣٦ آيةً آية بنسخة المجمع في QuranEnc: صفر اختلاف في الحروف والحركات (١٧ فرقاً ترميزياً موثّقاً).
- `meta_check.py` — مقارنة حدود الصفحات والأجزاء.
- يتحقق التطبيق عند كل تشغيل من: ١١٤ سورة، ٦٢٣٦ آية، ٦٠٤ صفحات، ١٥ سطراً لكل صفحة، ١٥ سجدة، وبصمة SHA-256 للنص.

## الاختبارات
- `tests/e2e.py` — ٢٨ اختباراً شاملاً (Playwright): `python3 tests/e2e.py http://localhost:8765/` بعد `python3 -m http.server 8765`.
- `tests/merge.test.js` — ٨ اختبارات لدمج بيانات المزامنة: `node tests/merge.test.js`.
- `tools/check.py` — مقابلة النص القرآني آيةً آية.

## قاعدة البيانات
Supabase (المشروع `rahl`): جدول `rahl_state` صف لكل مستخدم، RLS، وكتابة بشرط الإصدار `rahl_push`. المخطط في `tools/supabase.sql`.

## خطوات الإصدار
1. شغّل الاختبارات كلها.
2. ارفع رقم `VERSION` في `sw.js` (وإلا بقيت الملفات القديمة في ذاكرة التطبيق المثبّت).
3. ادفع إلى `main`؛ ينشر GitHub Pages خلال دقيقة أو دقيقتين.

## النشر
GitHub Pages من الفرع `main` (المجلد الجذر).

## Development (since v1.1, Vite + TypeScript)

```
npm ci
npm run dev            # local dev server
npm run build          # type-check, verify Quran data fingerprints, build to dist/, generate sw.js
npm test               # unit tests (vitest)
npm run preview        # serve dist/ on :8765
npm run test:e2e       # 28 browser tests against :8765
```

- `public/` holds the data byte-for-byte (quran.json, imla.json, hafs.ttf, t/, lib/). The build **fails** if the Quran text, font or search index differ from `tools/fingerprints.json`.
- `public/sw.js` is a template: VERSION and the precache list are written by the build. Do not bump VERSION by hand any more.
- Storage key `noor.v1` is unchanged.
- Rollback: branch `legacy-v1` is the last single-file version.

## Staging (isolated from production)
- Lives on its own domain (`VITE_APP_URL` in `.env.staging`, planned: Cloudflare Pages), so the browser keeps its storage, caches, service worker and notification permission apart from production.
- Uses its own Supabase project (`VITE_SUPABASE_URL` / `VITE_SUPABASE_KEY` in `.env.staging`) — never the production project.
- `npm run build:staging` ends with `tools/check-isolation.mjs`: the build fails if the production project, storage key, caches or address appear in it.
- `tests/staging_network.py dist-staging` opens every screen of the staging build and fails on any request to production.
- Nothing reaches production except a merge to `main`, and only with the owner's explicit approval of that release.
