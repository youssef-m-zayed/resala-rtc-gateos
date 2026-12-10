'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarPlus, Download, QrCode, Search, ShieldCheck, Ticket, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { SocialShareCardPanel } from '@/components/SocialShareCardPanel';
import { usePreferences } from '@/components/AppPreferencesProvider';
import {
  downloadBoardingPassPng,
  downloadEventIcs,
  renderBoardingPassCanvas,
} from '@/lib/canvas-assets';

interface PublicEventMeta {
  id: string;
  name: string;
  event_date: string;
  event_time?: string;
  venue: string;
  accent_color?: string;
  logo_url?: string | null;
}

interface ClaimResult {
  event: {
    id: string;
    slug?: string;
    name: string;
    date: string;
    time?: string;
    venue: string;
    accent?: string;
    logoUrl?: string | null;
    socialShareTemplate?: string | null;
  };
  attendee: {
    name: string;
    code: string;
    category: string;
    major?: string | null;
  };
  qrToken: string;
  passUrl?: string | null;
}

export default function ClaimTicketPage() {
  const { t } = usePreferences();
  const [eventMeta, setEventMeta] = useState<PublicEventMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [eventSlug, setEventSlug] = useState('');
  const [query, setQuery] = useState('');
  const [verifier, setVerifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ClaimResult | null>(null);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const evParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('event') || ''
        : '';
    setEventSlug(evParam);
    const qs = evParam ? `?event=${encodeURIComponent(evParam)}` : '';
    fetch(`/api/public/event${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.event) setEventMeta(d.event);
      })
      .catch(() => {})
      .finally(() => setMetaLoading(false));
  }, []);

  useEffect(() => {
    if (!result || !canvasRef.current) return;
    renderBoardingPassCanvas(canvasRef.current, {
      eventName: result.event.name,
      eventDate: result.event.date,
      eventTime: result.event.time,
      venue: result.event.venue,
      accentColor: result.event.accent,
      logoUrl: result.event.logoUrl,
      attendeeName: result.attendee.name,
      ticketCode: result.attendee.code,
      category: result.attendee.category,
      major: result.attendee.major,
      qrToken: result.qrToken,
    }).catch(() => {});
  }, [result]);

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/tickets/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: eventMeta?.id || undefined,
          eventSlug: eventSlug || undefined,
          query,
          verifier,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || t('لم نجد تسجيلاً مطابقاً', 'No matching registration found'));
      else setResult(data);
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Failed to reach server'));
    } finally {
      setLoading(false);
    }
  }

  const accent = eventMeta?.accent_color || '#BE123C';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader eventName={eventMeta?.name} accentColor={accent} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <section className="rounded-2xl bg-[#0B1120] text-white p-6 border border-white/10 shadow-sm">
          {metaLoading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-4 w-40 bg-white/10 rounded" />
              <div className="h-7 w-72 bg-white/10 rounded" />
              <div className="h-4 w-56 bg-white/10 rounded" />
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {eventMeta?.logo_url ? (
                  <img
                    src={eventMeta.logo_url}
                    alt={eventMeta.name}
                    width={56}
                    height={56}
                    className="w-14 h-14 rounded-xl object-cover bg-white p-1 shrink-0"
                  />
                ) : (
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center font-extrabold text-white text-lg shrink-0"
                    style={{ background: accent }}
                  >
                    RTC
                  </div>
                )}
                <div>
                  <div className="text-xs font-bold text-amber-400">
                    {t('بوابة استلام التذاكر الذاتية', 'Self-Serve Entry Pass Portal')}
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">
                    {eventMeta?.name || t('استلم تذكرة الدخول الخاصة بك', 'Claim Your Entry Pass')}
                  </h1>
                  <p className="text-xs text-slate-300 mt-1 tabular">
                    {eventMeta?.event_date} • <span dir="ltr" className="inline-block">{eventMeta?.event_time || '10:00 AM'}</span> — {eventMeta?.venue}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-sans font-bold text-emerald-300 shrink-0">
                <QrCode className="w-4 h-4" />
                <span>{t('تذكرة موثّقة', 'Verified Pass')}</span>
              </div>
            </div>
          )}
        </section>

        {/* Search Card with Two-Factor Verification */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#BE123C] flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {t('استخراج تذكرة الدخول المحمية', 'Retrieve Your Protected Entry Pass')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {t(
                  'لحماية بياناتك، أدخل رقم الموبايل أو الإيميل المسجل مع أول كلمة من اسمك أو آخر 4 أرقام من الموبايل.',
                  'For privacy protection, enter your registered phone/email plus your first name or last 4 phone digits.'
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleClaim} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="relative sm:col-span-5">
              <Search className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                required
                placeholder="010xxxxxxxx / name@email.com / RTC-1001"
                dir="ltr"
                className="w-full h-11 ps-10 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans tabular"
              />
            </div>
            <div className="relative sm:col-span-4">
              <ShieldCheck className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
              <input
                value={verifier}
                onChange={(e) => setVerifier(e.target.value)}
                required
                placeholder={t('الاسم الأول أو آخر 4 أرقام', 'First name or last 4 digits')}
                className="w-full h-11 ps-10 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans tabular"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="sm:col-span-3 h-11 px-5 rounded-xl text-white text-sm font-bold transition disabled:opacity-60 shrink-0"
              style={{ background: accent }}
            >
              {loading ? t('جاري التحقق...', 'Checking...') : t('استخراج التذكرة', 'Claim Pass')}
            </button>
          </form>

          {loading && (
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 animate-pulse space-y-3">
              <div className="h-5 w-48 bg-slate-200 dark:bg-white/10 rounded" />
              <div className="h-44 w-full bg-slate-200 dark:bg-white/10 rounded-xl" />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !result && !error && (
            <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-slate-400">
              {t('ستظهر بطاقة الدخول عالية الدقة (840×460) هنا فور تطابق البيانات.', 'Your 840×460 Entry Pass will appear here immediately after verification.')}
            </div>
          )}

          {result && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {t('تم تأكيد تسجيلك:', 'Registration Confirmed:')} {result.attendee.name}{' '}
                    (<span dir="ltr" className="inline-block font-mono">{result.attendee.code}</span>)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {result.passUrl && (
                    <Link
                      href={result.passUrl}
                      className="h-9 px-4 rounded-lg bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      {t('بطاقة المحفظة الذكية', 'Smart Pass')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadBoardingPassPng({
                        eventName: result.event.name,
                        eventDate: result.event.date,
                        eventTime: result.event.time,
                        venue: result.event.venue,
                        accentColor: result.event.accent,
                        logoUrl: result.event.logoUrl,
                        attendeeName: result.attendee.name,
                        ticketCode: result.attendee.code,
                        category: result.attendee.category,
                        major: result.attendee.major,
                        qrToken: result.qrToken,
                      })
                    }
                    className="h-9 px-4 rounded-lg bg-[#0B1120] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t('تحميل التذكرة PNG', 'Download PNG')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadEventIcs({
                        eventName: result.event.name,
                        eventDate: result.event.date,
                        venue: result.event.venue,
                        ticketCode: result.attendee.code,
                      })
                    }
                    className="h-9 px-4 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-white/10 text-slate-800 dark:text-white text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    {t('إضافة للتقويم (.ics)', 'Add to Calendar (.ics)')}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/40 p-3">
                <canvas
                  ref={canvasRef}
                  width={840}
                  height={460}
                  className="w-full max-w-[840px] h-auto mx-auto rounded-xl shadow-md bg-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-xs break-all flex items-center justify-between gap-3" dir="ltr">
                <span data-testid="claimed-qr-token">{result.qrToken}</span>
                <span className="text-emerald-400 shrink-0 tabular">{result.attendee.code}</span>
              </div>
            </div>
          )}
        </section>

        {result && (
          <SocialShareCardPanel
            eventName={result.event.name}
            eventDate={result.event.date}
            eventTime={result.event.time}
            venue={result.event.venue}
            accentColor={result.event.accent}
            logoUrl={result.event.logoUrl}
            attendeeName={result.attendee.name}
            category={result.attendee.category}
            eventSlug={result.event.slug}
            customTemplate={result.event.socialShareTemplate}
          />
        )}
      </main>
    </div>
  );
}
