# Resala RTC GateOS — Enterprise Multi-Role Event & Check-in Platform

منصة إدارة الفعاليات والتسجيل والتذاكر المشفرة (`HMAC-SHA256`) والتحقق من الشهادات والربط مع أنظمة الفرع لجمعية رسالة — نشاط **RTC فرع المهندسين**.

## الهيكل المعماري (Dual-Track Enterprise Architecture)

1. **التشغيل الفوري ليوم الجمعة (`index.html` & `standalone-friday-app/`)**:
   - تطبيق ويب متكامل (PWA) يعمل أوفلاين وأونلاين بدون سيرفر مع **4 بوابات صلاحيات حية**:
     - `مدير الفرع (Super Admin)` + **مركز الربط والتكامل (Connected Integrations Hub)**: Google Sheets/Forms، Webhooks (n8n / Notion / نظام الفرع)، REST API Keys، إدارة الصلاحيات RBAC.
     - `إدارة الإيفنت (Event Admin)`: إدارة المسجلين (Multi-Email & Multi-Phone)، إرسال التذاكر (Email + WhatsApp + Batch)، تصميم الإيفنت المرن، الشهادات المجمعة ZIP، شاشة العرض.
     - `منظم البوابة (Gate Staff)`: واجهة بوابة معزولة للماسح الضوئي والتسجيل السريع (Walk-in) ووضع Kiosk فقط.
     - `بوابة المشارك (Public User Portal)`: تسجيل فوري، إصدار تذكرة QR PNG + ملف تقويم `.ics`، وبوابة تحقق علني من الشهادات.
2. **المشروع الكامل Full-Stack (`src/`, `supabase/`, `package.json`)**:
   - **Next.js 15 App Router + TypeScript + Tailwind CSS + Supabase PostgreSQL (RLS + RBAC)**.
   - قاعدة بيانات متكاملة في `supabase/schema.sql` مع `UNIQUE(event_id, attendee_id)` لمنع تكرار الدخول الذري (Atomic Anti-Passback) وجدول `webhook_endpoints`.
   - نقاط REST API جاهزة:
     - `POST /api/checkin` — فحص التوقيع + Anti-Passback ذري (`200 / 409 / 403 / 404`) + إطلاق Webhook.
     - `POST /api/tickets/dispatch` — إرسال تذاكر HTML QR عبر Resend.
     - `GET /api/verify/[code]` — التحقق العلني من الشهادات.
     - `POST /api/webhooks/google-forms` — استقبال التسجيلات تلقائياً من Google Forms / n8n / نظام الفرع.
3. **ربط Google Workspace (`google-apps-script/Code.gs`)**:
   - سكربت جاهز للربط المباشر مع Google Forms + Google Sheets + إرسال تذاكر Gmail أوتوماتيكياً.

## النشر السريع على GitHub (بضغطة واحدة أو عبر Antigravity)

```powershell
.\scripts\deploy-to-github.ps1
```

أو افتح المجلد داخل **Google Antigravity** واطلب منه تنفيذ خطوات `AGENTS.md` لرفع المشروع على `https://github.com/youssef-m-zayed/resala-rtc-gateos` وتفعيل GitHub Pages وربط Vercel/Supabase.
