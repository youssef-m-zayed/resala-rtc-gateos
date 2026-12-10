'use client';
import { useState } from 'react';
import { enqueueOfflineScan, flushOfflineQueue } from '@/lib/offline-queue';

export default function CloudGatePage() {
  const [eventId, setEventId] = useState('');
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<string>('');

  async function handleScan(e: React.FormEvent) {
    e.preventDefault();
    if (!navigator.onLine) {
      await enqueueOfflineScan({ eventId, token, gateName: 'Main Gate', scannedAt: new Date().toISOString() });
      setStatus('تم الحفظ في طابور الأوفلاين (IndexedDB) — سيتزامن تلقائياً عند عودة الإنترنت');
      setToken('');
      return;
    }
    const res = await fetch('/api/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId, qrToken: token, gateName: 'Main Gate' }),
    });
    const out = await res.json();
    setStatus(`HTTP ${res.status}: ${JSON.stringify(out)}`);
    setToken('');
  }

  async function handleSync() {
    const r = await flushOfflineQueue();
    setStatus(`تمت مزامنة ${r.synced} مسحة أوفلاين (المتبقي: ${r.remaining})`);
  }

  return (
    <main className="min-h-screen bg-[#0B1120] text-white flex items-center justify-center p-5">
      <div className="max-w-lg w-full bg-white/[0.05] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-extrabold">بوابة الدخول السحابية (Cloud Multi-Gate)</h1>
          <button onClick={handleSync} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold">مزامنة الأوفلاين</button>
        </div>
        <form onSubmit={handleScan} className="space-y-3">
          <input value={eventId} onChange={e => setEventId(e.target.value)} placeholder="Event UUID" className="w-full h-10 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-mono" />
          <input value={token} onChange={e => setToken(e.target.value)} required placeholder="امسح QR أو الصق التوكن RTC1|..." className="w-full h-11 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-mono" />
          <button className="w-full h-11 rounded-xl bg-[#BE123C] text-sm font-bold">تحقق ودخول ذري</button>
        </form>
        {status && <div className="p-3 rounded-xl bg-black/40 text-xs font-mono break-all" dir="ltr">{status}</div>}
      </div>
    </main>
  );
}
