'use client';
import { useState } from 'react';

export default function ClaimTicketPage() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/tickets/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'لم نجد تسجيلاً مطابقاً');
      else setResult(data);
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h1 className="text-lg font-extrabold text-slate-900">استلم تذكرة الـ QR الخاصة بك</h1>
        <p className="text-xs text-slate-500">أدخل رقم الموبايل أو الإيميل الذي سجّلت به في الفورم لاستخراج تذكرتك المشفرة فوراً.</p>
        <form onSubmit={handleClaim} className="space-y-3">
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            required
            placeholder="01xxxxxxxxx أو name@email.com"
            className="w-full h-11 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
          <button disabled={loading} className="w-full h-11 rounded-xl bg-[#BE123C] text-white text-sm font-bold disabled:opacity-60">
            {loading ? 'جاري البحث...' : 'استخراج التذكرة الآن'}
          </button>
        </form>
        {error && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">{error}</div>}
        {result && (
          <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2">
            <div className="text-xs text-emerald-400 font-bold">تم تأكيد تسجيلك ✓</div>
            <div className="font-extrabold text-base">{result.attendee.name}</div>
            <div className="text-xs text-slate-300">{result.event.name} • {result.event.date}</div>
            <div className="p-2 rounded-lg bg-white/10 font-mono text-xs break-all" dir="ltr">{result.qrToken}</div>
          </div>
        )}
      </div>
    </main>
  );
}
