'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Award,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  FileJson,
  MapPin,
  Wallet,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { downloadBoardingPassPng } from '@/lib/canvas-assets';

interface PassPayload {
  organization: { id: string; slug: string; name: string; logo_url?: string | null; accent_color?: string } | null;
  event: {
    id: string;
    slug: string;
    name: string;
    event_date: string;
    event_time?: string;
    venue: string;
    accent_color?: string;
    logo_url?: string | null;
  };
  attendee: {
    id: string;
    full_name: string;
    ticket_code: string;
    category: string;
    major?: string | null;
    pass_token: string;
    accreditedHours: number;
  };
  tier: { name: string; price_cents: number; currency: string } | null;
  order: { id: string; status: string; total_cents: number; currency: string; payment_method: string } | null;
  checkin: { gate_name: string; scanned_at: string } | null;
  certificate: { serial_number: string; status: string } | null;
  agenda: Array<{
    id: string;
    title: string;
    start_time: string;
    end_time: string;
    hall?: string | null;
    includedInTier: boolean;
  }>;
  qrToken: string;
  qrDataUrl: string;
}

export default function SmartPassPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || '';
  const { t } = usePreferences();

  const [data, setData] = useState<PassPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch(`/api/public/pass/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) setError(json.error || t('التذكرة غير موجودة', 'Pass not found'));
        else setData(json);
      })
      .catch(() => setError(t('تعذر تحميل البطاقة', 'Failed to load pass')))
      .finally(() => setLoading(false));
  }, [token, t]);

  const accent = data?.event?.accent_color || '#BE123C';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader
        eventName={data?.event?.name || data?.organization?.name || 'GateOS'}
        accentColor={accent}
        logoUrl={data?.event?.logo_url}
      />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 space-y-6">
        {loading ? (
          <div className="h-96 rounded-3xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        ) : error || !data ? (
          <div className="bg-white dark:bg-[#0B1120] border border-rose-200 rounded-2xl p-6 text-center text-sm font-bold text-rose-600">
            {error || 'Pass not found'}
          </div>
        ) : (
          <>
            {/* Digital Wallet Pass Card */}
            <section
              data-testid="smart-wallet-pass"
              className="rounded-3xl bg-[#0B1120] text-white border border-white/10 overflow-hidden shadow-xl"
            >
              <div className="p-6 border-b border-white/10 flex items-center justify-between gap-3" style={{ borderTop: `6px solid ${accent}` }}>
                <div>
                  <div className="text-xs font-bold text-amber-400">{data.organization?.name || 'GateOS'}</div>
                  <h1 className="text-xl font-extrabold mt-0.5">{data.event.name}</h1>
                  <div className="text-xs text-slate-300 mt-1 flex flex-wrap gap-3 tabular">
                    <span>{data.event.event_date}</span>
                    <span dir="ltr">{data.event.event_time || '10:00 AM'}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-rose-400" />
                      {data.event.venue}
                    </span>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-extrabold text-emerald-300 shrink-0">
                  {data.order?.status === 'paid' && data.order.total_cents > 0
                    ? t('مدفوعة ✓', 'Paid ✓')
                    : t('مؤكدة ✓', 'Confirmed ✓')}
                </span>
              </div>

              <div className="p-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                <div className="sm:col-span-7 space-y-3">
                  <div>
                    <div className="text-[11px] text-slate-400 font-bold">{t('اسم المشارك', 'Pass Holder')}</div>
                    <div className="text-2xl font-extrabold">{data.attendee.full_name}</div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-3 py-1 rounded-xl font-bold text-white" style={{ background: accent }}>
                      {data.tier?.name || data.attendee.category}
                    </span>
                    <span dir="ltr" className="px-3 py-1 rounded-xl bg-white/10 font-mono font-bold">
                      {data.attendee.ticket_code}
                    </span>
                  </div>

                  {data.checkin && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2 font-sans tabular">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        {t('تم تسجيل الدخول عبر:', 'Checked in at:')} {data.checkin.gate_name}
                      </span>
                    </div>
                  )}

                  {data.attendee.accreditedHours > 0 && (
                    <div className="text-xs font-bold text-amber-300 font-sans tabular">
                      {t('ساعات الاعتماد المسجلة:', 'Accredited Hours:')} {data.attendee.accreditedHours}h
                    </div>
                  )}
                </div>

                <div className="sm:col-span-5 flex flex-col items-center gap-2">
                  <div className="bg-white p-3 rounded-2xl">
                    <img src={data.qrDataUrl} alt={data.attendee.ticket_code} width={180} height={180} className="w-44 h-44" />
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                    HMAC-SHA256 PASS
                  </div>
                </div>
              </div>

              {/* Actions Bar */}
              <div className="px-6 py-4 bg-white/[0.04] border-t border-white/10 flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    downloadBoardingPassPng({
                      eventName: data.event.name,
                      eventDate: data.event.event_date,
                      eventTime: data.event.event_time,
                      venue: data.event.venue,
                      accentColor: accent,
                      logoUrl: data.event.logo_url,
                      attendeeName: data.attendee.full_name,
                      ticketCode: data.attendee.ticket_code,
                      category: data.tier?.name || data.attendee.category,
                      major: data.attendee.major,
                      qrToken: data.qrToken,
                    })
                  }
                  className="h-9 px-3.5 rounded-xl bg-white text-slate-900 font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('تحميل التذكرة PNG', 'Download PNG')}</span>
                </button>
                <a
                  href={`/api/public/pass/${encodeURIComponent(token)}?format=ics`}
                  className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 font-bold inline-flex items-center gap-1.5"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>{t('إضافة للتقويم .ics', 'Add .ics')}</span>
                </a>
                <a
                  href={`/api/public/pass/${encodeURIComponent(token)}?format=wallet_json`}
                  className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 font-bold inline-flex items-center gap-1.5"
                >
                  <FileJson className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('تصدير Wallet Pass JSON', 'Wallet Pass JSON')}</span>
                </a>
                {data.certificate?.serial_number && data.certificate.status === 'valid' && (
                  <Link
                    href={`/verify?code=${encodeURIComponent(data.certificate.serial_number)}`}
                    className="h-9 px-3.5 rounded-xl bg-emerald-600 font-bold inline-flex items-center gap-1.5"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>{t('عرض الشهادة', 'View Certificate')}</span>
                  </Link>
                )}
              </div>
            </section>

            {/* Personal Schedule */}
            {data.agenda.length > 0 && (
              <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-3">
                <h2 className="text-sm font-extrabold flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#BE123C]" />
                  <span>{t('الجدول الشخصي والجلسات المشمولة بباقتك', 'Your Event Schedule')}</span>
                </h2>
                <div className="space-y-2 text-xs">
                  {data.agenda.map((slot) => (
                    <div
                      key={slot.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        slot.includedInTier
                          ? 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/10'
                          : 'bg-slate-100/50 dark:bg-white/[0.01] border-dashed border-slate-300 opacity-60'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{slot.title}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 tabular">
                          <Clock className="w-3 h-3" />
                          <span dir="ltr">{slot.start_time} - {slot.end_time}</span>
                          {slot.hall ? `• ${slot.hall}` : ''}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg font-bold text-[10px] shrink-0 ${
                          slot.includedInTier ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {slot.includedInTier ? t('مشمولة ✓', 'Included') : t('تتطلب ترقية', 'Upgrade Required')}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
