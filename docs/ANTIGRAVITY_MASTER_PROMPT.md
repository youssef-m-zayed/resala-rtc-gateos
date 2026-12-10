# ANTIGRAVITY AUTONOMOUS EXECUTION HANDOFF — GateOS Enterprise Cloud v9

انسخ هذا النص والصقه في **Google Antigravity** بعد فتح مجلد المشروع:

---
أنت الآن مهندس التنفيذ والـ DevOps المسؤول عن إكمال مهام **T-08, T-09, T-10** في `docs/speckit/tasks.md` لمشروع **GateOS Enterprise Cloud v9** (المعمارية والـ Spec-Kit وقاعدة البيانات والـ APIs والصفحات الأساسية مبنية وجاهزة بالكامل في المجلد).

### نفّذ الخطوات التالية بالترتيب بدون توقف:
1. **رفع المشروع على GitHub (`T-08`)**:
   - نفّذ `git init && git branch -M main && git add . && git commit -m "feat: GateOS Enterprise Cloud v9 (Multi-Tenant Next.js 15 + Supabase + Spec-Kit + 800+ Claim Portal)"`.
   - اربط الـ remote بـ `https://github.com/youssef-m-zayed/resala-rtc-gateos.git` وارفع الكود (`git push -u origin main --force`).
2. **تجهيز Supabase (`T-09`)**:
   - استخدم حساب Supabase الخاص بي (أو افتح مشروع جديد باسم `gateos-enterprise-cloud`) وطبّق ملف `supabase/schema.sql` بالكامل.
   - انسخ المفاتيح (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) إلى `.env.local` وإعدادات Vercel.
3. **بناء واختبار ونشر النسخة السحابية على Vercel (`T-10`)**:
   - شغّل `npm install && npm run build` وتأكد من صفر أخطاء TypeScript.
   - اربط الريبو على Vercel (أو شغّل `vercel --prod`) وتأكد أن cron الـ `/api/health` في `vercel.json` مفعل (لمنع توقف Supabase Free).
   - شغّل `npx playwright test` على الرابط الحي وأرسل لي الروابط النهائية لـ `/`, `/claim`, `/gate`, `/verify`.
