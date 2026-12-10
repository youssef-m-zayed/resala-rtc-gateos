import Link from 'next/link';
import { Award, LayoutDashboard, MonitorPlay, QrCode, ShieldCheck, Ticket } from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader eventName="GateOS Enterprise Cloud" />

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-4xl w-full space-y-6">
          <div className="bg-[#0B1120] text-white rounded-3xl p-7 sm:p-10 border border-white/10 shadow-xl space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-xs font-bold">
              GateOS Enterprise Cloud v9 • Multi-Tenant PostgreSQL + Realtime
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              منصة إدارة الفعاليات والبوابات وتوثيق الشهادات
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
              معمارية سحابية جاهزة لاستقبال 800 إلى 100,000+ مشارك مع مزامنة لحظية بين البوابات، حماية Anti-Passback ذرية، بوابة استلام تذاكر ذاتية، وسجل توثيق شهادات علني بـ SHA-256.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              <Link
                href="/register"
                className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition space-y-1.5"
              >
                <Ticket className="w-5 h-5 text-emerald-400" />
                <div className="font-extrabold text-base">سجّل الآن (/register)</div>
                <div className="text-xs text-slate-400">
                  تسجيل ذاتي فوري + إصدار تذكرة QR Boarding Pass + إيميل تلقائي
                </div>
              </Link>

              <Link
                href="/claim"
                className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition space-y-1.5"
              >
                <Ticket className="w-5 h-5 text-amber-400" />
                <div className="font-extrabold text-base">استلم تذكرتك (/claim)</div>
                <div className="text-xs text-slate-400">
                  استخراج Boarding Pass PNG (840×460) + ملف التقويم .ics بالرقم أو الإيميل
                </div>
              </Link>

              <Link
                href="/gate"
                className="p-5 rounded-2xl bg-[#BE123C] hover:opacity-95 transition space-y-1.5"
              >
                <QrCode className="w-5 h-5 text-white" />
                <div className="font-extrabold text-base">بوابة الدخول (/gate)</div>
                <div className="text-xs text-rose-100">
                  ماسح كاميرا + قارئ USB + طابور أوفلاين IndexedDB + Walk-in عبر Gate PIN
                </div>
              </Link>

              <Link
                href="/verify"
                className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition space-y-1.5"
              >
                <Award className="w-5 h-5 text-emerald-400" />
                <div className="font-extrabold text-base">توثيق الشهادات (/verify)</div>
                <div className="text-xs text-slate-400">
                  تحقق علني ببصمة SHA-256 + تحميل الشهادة PNG + إضافة لـ LinkedIn
                </div>
              </Link>

              <Link
                href="/projector"
                className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition space-y-1.5"
              >
                <MonitorPlay className="w-5 h-5 text-sky-400" />
                <div className="font-extrabold text-base">شاشة البروجكتور (/projector)</div>
                <div className="text-xs text-slate-400">
                  ترحيب لحظي عبر Supabase Realtime مع عدادات الحضور الحية
                </div>
              </Link>

              <Link
                href="/admin"
                className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition space-y-1.5"
              >
                <LayoutDashboard className="w-5 h-5 text-rose-400" />
                <div className="font-extrabold text-base">لوحة التحكم (/admin)</div>
                <div className="text-xs text-slate-400">
                  استيراد CSV لـ 800+ صف، CRM، التذاكر، استوديو الشهادات، والربط السحابي
                </div>
              </Link>

              <Link
                href="/login"
                className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition space-y-1.5"
              >
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <div className="font-extrabold text-base">تسجيل الدخول (/login)</div>
                <div className="text-xs text-slate-400">
                  بوابة صلاحيات RBAC للإدارة أو تفعيل رمز البوابة Kiosk PIN
                </div>
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
