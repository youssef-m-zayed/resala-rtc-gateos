'use client';

import { useMemo, useState } from 'react';
import { Copy, Mail, MessageCircle, Search, Send, Check } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import type { AdminAttendee, AdminEvent } from './AdminTypes';

export function TicketsStudioTab({
  event,
  attendees,
  onRefresh,
}: {
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  onRefresh: () => Promise<void>;
}) {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminAttendee | null>(null);
  const [targetEmail, setTargetEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedClaim, setCopiedClaim] = useState(false);

  const [waTemplate, setWaTemplate] = useState(
    'أهلاً {{name}} 🌟\nتم تأكيد تسجيلك في {{event}} ({{date}}).\nكود التذكرة: {{code}}\nاستلم بطاقة الـ QR من هنا: {{claimUrl}}'
  );

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return attendees.slice(0, 25);
    return attendees
      .filter(
        (a) =>
          a.full_name.toLowerCase().includes(q) ||
          a.ticket_code.toLowerCase().includes(q) ||
          a.emails.some((e) => e.toLowerCase().includes(q)) ||
          a.phones.some((p) => p.includes(q))
      )
      .slice(0, 25);
  }, [attendees, search]);

  function selectAttendee(att: AdminAttendee) {
    setSelected(att);
    setTargetEmail(att.emails[0] || att.primary_email || '');
    setStatusMsg('');
  }

  async function handleSendEmail() {
    if (!selected || !targetEmail || !event) return;
    setSendingEmail(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/tickets/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          eventName: event.name,
          eventDate: event.event_date,
          venue: event.venue,
          ticketCode: selected.ticket_code,
          fullName: selected.full_name,
          email: targetEmail,
          category: selected.category,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`${t('تنبيه الإرسال:', 'Dispatch notice:')} ${data.error || 'Error'}`);
      } else {
        setStatusMsg(`${t('تم الإرسال بنجاح عبر', 'Dispatched via')} ${data.provider} ✓`);
        await onRefresh();
      }
    } finally {
      setSendingEmail(false);
    }
  }

  const claimUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/claim`
      : 'https://resala-rtc-gateos.vercel.app/claim';

  function buildWhatsAppHref(phone: string) {
    if (!selected || !event) return '#';
    const msg = waTemplate
      .replace(/\{\{name\}\}/g, selected.full_name)
      .replace(/\{\{code\}\}/g, selected.ticket_code)
      .replace(/\{\{event\}\}/g, event.name)
      .replace(/\{\{date\}\}/g, event.event_date)
      .replace(/\{\{claimUrl\}\}/g, claimUrl);

    const digits = phone.replace(/\D/g, '');
    const intl = digits.startsWith('01') && digits.length === 11 ? `2${digits}` : digits;
    return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Live Search List */}
      <div className="lg:col-span-5 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold">{t('اختيار مشارك للإرسال', 'Select Attendee')}</h2>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(claimUrl);
              setCopiedClaim(true);
              setTimeout(() => setCopiedClaim(false), 1800);
            }}
            className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-white/10 text-[11px] font-bold flex items-center gap-1"
          >
            {copiedClaim ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{t('نسخ رابط /claim', 'Copy /claim')}</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('ابحث بالاسم أو الرقم أو الإيميل...', 'Search name, phone, or email...')}
            className="w-full h-10 ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
          />
        </div>

        <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
          {matches.map((att) => (
            <button
              key={att.id}
              type="button"
              onClick={() => selectAttendee(att)}
              className={`w-full text-start p-3 rounded-xl border text-xs transition ${
                selected?.id === att.id
                  ? 'border-[#BE123C] bg-rose-50/70 dark:bg-rose-950/20'
                  : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                <span>{att.full_name}</span>
                <span className="font-mono text-[11px] text-[#BE123C]">{att.ticket_code}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 font-mono truncate" dir="ltr">
                {att.phones.join(', ') || 'No phone'} • {att.emails.join(', ') || 'No email'}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: Omnichannel Dispatch Console */}
      <div className="lg:col-span-7 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-5">
        {!selected ? (
          <div className="py-16 text-center text-xs text-slate-400">
            {t('اختر مشاركاً من القائمة لإرسال تذكرته عبر البريد الإلكتروني أو واتساب.', 'Select an attendee on the left to dispatch via Email or WhatsApp.')}
          </div>
        ) : (
          <>
            <div className="border-b border-slate-200 dark:border-white/10 pb-3 flex items-center justify-between">
              <div>
                <div className="font-bold text-base text-slate-900 dark:text-white">{selected.full_name}</div>
                <div className="font-mono text-xs text-slate-500">{selected.ticket_code} • {selected.category}</div>
              </div>
              <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 font-mono">
                {selected.ticket_sent_at ? t('مُرسلة مسبقاً ✓', 'Sent ✓') : t('لم تُرسل بعد', 'Pending')}
              </span>
            </div>

            {/* Email Dispatch */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <Mail className="w-4 h-4 text-[#BE123C]" />
                <span>{t('إرسال عبر البريد الإلكتروني (Multi-Provider Router)', 'Dispatch via Email Router')}</span>
              </div>
              {selected.emails.length === 0 ? (
                <div className="text-xs text-slate-400">{t('لا يوجد بريد مسجل لهذا المشارك.', 'No email recorded for this attendee.')}</div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={targetEmail}
                    onChange={(e) => setTargetEmail(e.target.value)}
                    dir="ltr"
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10 text-xs font-mono"
                  >
                    {selected.emails.map((em) => (
                      <option key={em} value={em}>{em}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={sendingEmail}
                    onClick={handleSendEmail}
                    className="h-10 px-5 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingEmail ? t('جاري الإرسال...', 'Sending...') : t('إرسال التذكرة الآن', 'Send Ticket Email')}</span>
                  </button>
                </div>
              )}
              {statusMsg && <div className="text-xs font-bold text-slate-700 dark:text-slate-200 pt-1">{statusMsg}</div>}
            </div>

            {/* WhatsApp Template + Direct Phone Buttons */}
            <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>{t('قالب واتساب المباشر لجميع أرقام المشارك', 'WhatsApp Direct Launcher (All Registered Phones)')}</span>
              </div>
              <textarea
                rows={4}
                value={waTemplate}
                onChange={(e) => setWaTemplate(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs leading-relaxed"
              />
              <div className="flex flex-wrap gap-2">
                {selected.phones.length === 0 ? (
                  <span className="text-xs text-slate-400">{t('لا توجد أرقام هاتف مسجلة', 'No phone numbers')}</span>
                ) : (
                  selected.phones.map((ph) => (
                    <a
                      key={ph}
                      href={buildWhatsAppHref(ph)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 font-mono"
                      dir="ltr"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp {ph}</span>
                    </a>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
