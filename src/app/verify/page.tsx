'use client';
import { useState } from 'react';

export default function VerifyCertificatePage() {
  const [serial, setSerial] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  async function checkCert(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`/api/verify/${encodeURIComponent(serial.trim())}`);
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h1 className="text-lg font-extrabold text-slate-900">بوابة التحقق الرسمي من الشهادات</h1>
        <p className="text-xs text-slate-500">أدخل الرقم التسلسلي للشهادة للتأكد من صحتها وحضور صاحبها الفعلي بالبوابة.</p>
        <form onSubmit={checkCert} className="flex gap-2">
          <input value={serial} onChange={e => setSerial(e.target.value)} required placeholder="RTC-2026-CERT-1001" className="flex-1 h-11 px-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono" />
          <button disabled={loading} className="h-11 px-5 rounded-xl bg-slate-900 text-white text-xs font-bold">{loading ? '...' : 'تحقق'}</button>
        </form>
        {data && (
          <pre className="p-4 rounded-xl bg-slate-900 text-emerald-300 text-xs font-mono overflow-x-auto" dir="ltr">
            {JSON.stringify(data, null, 2)}
          </pre>
        )}
      </div>
    </main>
  );
}
