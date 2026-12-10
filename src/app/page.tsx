import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#0B1120] text-white flex items-center justify-center p-6">
      <div className="max-w-3xl w-full space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-xs font-bold">
          GateOS Enterprise Cloud v9 • Multi-Tenant PostgreSQL + Realtime
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          منصة إدارة الفعاليات والبوابات وتوثيق الشهادات
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          معمارية سحابية جاهزة لاستقبال 800 إلى 100,000+ مشارك مع مزامنة لحظية بين البوابات، حماية Anti-Passback ذرية، بوابة استلام تذاكر ذاتية، وسجل توثيق شهادات علني.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <Link href="/claim" className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition">
            <div className="font-extrabold text-base mb-1">استلم تذكرتك (/claim)</div>
            <div className="text-xs text-slate-400">للمسجلين (800+) — استخراج فوري لتذكرة الـ QR بالرقم أو الإيميل</div>
          </Link>
          <Link href="/gate" className="p-5 rounded-2xl bg-[#BE123C] hover:opacity-95 transition">
            <div className="font-extrabold text-base mb-1">بوابة الدخول (/gate)</div>
            <div className="text-xs text-rose-100">ماسح QR سحابي + طابور أوفلاين IndexedDB + منع تكرار ذري</div>
          </Link>
          <Link href="/verify" className="p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 transition">
            <div className="font-extrabold text-base mb-1">توثيق الشهادات (/verify)</div>
            <div className="text-xs text-slate-400">بوابة التحقق العلني من الشهادات وإضافتها إلى LinkedIn</div>
          </Link>
        </div>
      </div>
    </main>
  );
}
