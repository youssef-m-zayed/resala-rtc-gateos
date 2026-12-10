'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Search, Send, Users, X } from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface DirectoryPerson {
  id: string;
  full_name: string;
  category: string;
  major?: string | null;
  networking_headline?: string | null;
  networking_company?: string | null;
  networking_linkedin?: string | null;
  networking_bio?: string | null;
}

export default function NetworkingDirectoryPage() {
  const { t } = usePreferences();
  const [loading, setLoading] = useState(true);
  const [eventMeta, setEventMeta] = useState<{ id: string; name: string; accent_color?: string; logo_url?: string | null; categories?: string[] } | null>(null);
  const [orgName, setOrgName] = useState('GateOS');
  const [attendees, setAttendees] = useState<DirectoryPerson[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');

  // Safe Connect Modal
  const [targetPerson, setTargetPerson] = useState<DirectoryPerson | null>(null);
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [connectMsg, setConnectMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const qs = new URLSearchParams();
      if (sp?.get('event')) qs.set('event', sp.get('event')!);
      if (sp?.get('org')) qs.set('org', sp.get('org')!);
      if (q.trim()) qs.set('q', q.trim());
      if (category) qs.set('category', category);

      const res = await fetch(`/api/public/network?${qs.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        if (d.organization?.name) setOrgName(d.organization.name);
        setEventMeta(d.event || null);
        setAttendees(d.attendees || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, category]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  async function sendConnectRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!targetPerson) return;
    setSending(true);
    try {
      const res = await fetch('/api/public/network', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toAttendeeId: targetPerson.id,
          senderName,
          senderContact,
          message: connectMsg,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(json.message || t('تم إرسال طلب التواصل بنجاح ✓', 'Connect request sent ✓'));
        setTargetPerson(null);
        setConnectMsg('');
      }
    } finally {
      setSending(false);
    }
  }

  const accent = eventMeta?.accent_color || '#BE123C';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader eventName={eventMeta?.name || orgName} accentColor={accent} logoUrl={eventMeta?.logo_url} />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 space-y-6">
        <section className="rounded-2xl bg-[#0B1120] text-white p-6 border border-white/10 space-y-2">
          <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            <span>{t('دليل التشبيك والتعارف الآمن بين المشاركين', 'Opt-In Event Networking Directory')}</span>
          </div>
          <h1 className="text-xl font-extrabold">{eventMeta?.name || t('التشبيك المهني', 'Attendee Directory')}</h1>
          <p className="text-xs text-slate-300">
            {t(
              'يظهر هنا فقط المشاركون الذين فعّلوا خيار التشبيك أثناء التسجيل — يتم التواصل بأمان دون كشف أرقام الهواتف أو الإيميلات.',
              'Only attendees who opted in during registration are listed. Direct phone/email stays private.'
            )}
          </p>
        </section>

        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {notice}
          </div>
        )}

        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4 shadow-sm flex flex-wrap gap-3 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('ابحث بالاسم أو الشركة أو التخصص...', 'Search by name, company, role...')}
              className="w-full h-10 ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10"
          >
            <option value="">{t('جميع الفئات', 'All Categories')}</option>
            {(eventMeta?.categories || []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-slate-200 dark:bg-white/10" />
            ))}
          </div>
        ) : attendees.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-[#0B1120] border border-dashed border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 space-y-2">
            <div>{t('لا يوجد مشاركون مفعلون لدليل التشبيك حالياً.', 'No attendees opted into networking yet.')}</div>
            <Link href="/register" className="inline-block font-bold text-[#BE123C] underline">
              {t('سجّل وفعّل ظهورك في الدليل', 'Register & opt in')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {attendees.map((p) => (
              <div key={p.id} className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl text-white font-extrabold flex items-center justify-center shrink-0" style={{ background: accent }}>
                      {p.full_name.slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate">{p.full_name}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {p.networking_headline || p.major || p.category}
                      </div>
                    </div>
                  </div>
                  {p.networking_company && (
                    <div className="font-bold text-slate-700 dark:text-slate-300">{p.networking_company}</div>
                  )}
                  {p.networking_linkedin && (
                    <a
                      href={p.networking_linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0A66C2] font-bold inline-flex items-center gap-1 hover:underline"
                    >
                      <span>LinkedIn</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setTargetPerson(p)}
                  className="h-9 px-3 rounded-xl bg-[#0B1120] dark:bg-white/10 text-white font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('طلب تواصل', 'Connect')}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {targetPerson && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={sendConnectRequest} className="bg-white dark:bg-[#0B1120] rounded-2xl max-w-md w-full p-6 space-y-3 border border-slate-200 dark:border-white/10 text-xs shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm">
                {t('إرسال طلب تواصل إلى', 'Send Connect Request to')} {targetPerson.full_name}
              </h3>
              <button type="button" onClick={() => setTargetPerson(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={t('اسمك *', 'Your Name *')}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <input
              required
              value={senderContact}
              onChange={(e) => setSenderContact(e.target.value)}
              placeholder={t('رابط LinkedIn أو بريدك للتواصل معك *', 'Your LinkedIn URL or Contact Email *')}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <textarea
              required
              rows={3}
              value={connectMsg}
              onChange={(e) => setConnectMsg(e.target.value)}
              placeholder={t('رسالة تعريفية قصيرة...', 'Short intro message...')}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <button type="submit" disabled={sending} className="w-full h-10 rounded-xl text-white font-bold" style={{ background: accent }}>
              {sending ? t('جاري الإرسال...', 'Sending...') : t('إرسال طلب التواصل', 'Send Connect Request')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
