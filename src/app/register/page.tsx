'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarPlus, CheckCircle2, Clock, Download, ShieldAlert, UserPlus } from 'lucide-react';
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
  slug?: string;
  name: string;
  event_date: string;
  event_time?: string;
  venue: string;
  accent_color?: string;
  logo_url?: string | null;
  categories?: string[];
  allow_public_registration?: boolean;
}

interface RegisterResult {
  alreadyRegistered: boolean;
  waitlist?: boolean;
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
}

export default function PublicRegisterPage() {
  const { t } = usePreferences();
  const [eventMeta, setEventMeta] = useState<PublicEventMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [eventParam, setEventParam] = useState('');
  const [refCode, setRefCode] = useState('');
  const [waitlistActive, setWaitlistActive] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('طالب جامعي');
  const [major, setMajor] = useState('');
  const [volunteerInterest, setVolunteerInterest] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RegisterResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const evParam = sp?.get('event') || '';
    const refVal = sp?.get('ref') || sp?.get('utm_source') || '';
    setEventParam(evParam);
    setRefCode(refVal);

    const qs = evParam ? `?event=${encodeURIComponent(evParam)}` : '';
    fetch(`/api/public/showcase${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.event) setEventMeta(d.event);
        if (d.waitlistActive) setWaitlistActive(true);
      })
      .catch(() => {});

    fetch(`/api/public/event${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.event) {
          setEventMeta(d.event);
          if (d.event.categories?.[0]) setCategory(d.event.categories[0]);
        }
      })
      .catch(() => {})
      .finally(() => setMetaLoading(false));
  }, []);

  useEffect(() => {
    if (!result || result.waitlist || !canvasRef.current) return;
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/public/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: eventMeta?.id || undefined,
          eventSlug: eventParam || undefined,
          ref: refCode || undefined,
          fullName,
          phone,
          email,
          category,
          major,
          volunteerInterest,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || t('تعذر إتمام التسجيل', 'Registration failed'));
      else setResult(data);
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Server error'));
    } finally {
      setSubmitting(false);
    }
  }

  const accent = eventMeta?.accent_color || '#BE123C';
  const categories = eventMeta?.categories?.length
    ? eventMeta.categories
    : ['طالب جامعي', 'خريج / موظف', 'متطوع رسالة', 'ضيف VIP / متحدث'];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader eventName={eventMeta?.name} accentColor={accent} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <section className="rounded-2xl bg-[#0B1120] text-white p-6 border border-white/10 shadow-sm">
          {metaLoading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-4 w-36 bg-white/10 rounded" />
              <div className="h-7 w-72 bg-white/10 rounded" />
            </div>
          ) : (
            <div className="flex items-center gap-4">
              {eventMeta?.logo_url ? (
                <img src={eventMeta.logo_url} alt={eventMeta.name} width={52} height={52} className="w-13 h-13 rounded-xl bg-white p-1 object-cover shrink-0" />
              ) : (
                <div className="w-13 h-13 rounded-xl flex items-center justify-center font-extrabold text-white text-base shrink-0 px-3 py-3" style={{ background: accent }}>
                  RTC
                </div>
              )}
              <div>
                <div className="text-xs font-bold text-amber-400">
                  {waitlistActive
                    ? t('اكتملت السعة — التسجيل متاح في قائمة الانتظار', 'Capacity Full — Auto Waitlist Open')
                    : t('التسجيل الذاتي واستخراج بطاقة الدخول', 'Self-Registration & Entry Pass')}
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">
                  {eventMeta?.name || t('التسجيل في الفعالية', 'Event Registration')}
                </h1>
                <p className="text-xs text-slate-300 mt-1 tabular">
                  {eventMeta?.event_date} • <span dir="ltr" className="inline-block">{eventMeta?.event_time || '10:00 AM'}</span> — {eventMeta?.venue}
                </p>
              </div>
            </div>
          )}
        </section>

        {!metaLoading && eventMeta?.allow_public_registration === false ? (
          <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
            <h2 className="text-base font-extrabold">{t('التسجيل العام مغلق حالياً', 'Public Registration is Closed')}</h2>
            <p className="text-xs text-slate-500">
              {t('إذا كنت مسجلاً مسبقاً يمكنك استخراج تذكرتك من صفحة استلام التذاكر.', 'Already registered? Claim your pass.')}
            </p>
            <Link href="/claim" className="inline-flex h-10 px-5 rounded-xl bg-[#BE123C] text-white text-xs font-bold items-center">
              {t('استلام تذكرة مسجلة', 'Claim Existing Ticket')}
            </Link>
          </section>
        ) : !result ? (
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4 text-xs"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <UserPlus className="w-4 h-4 text-[#BE123C]" />
              <span>{t('بيانات المشارك الأساسية', 'Participant Details')}</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold mb-1">{t('الاسم بالكامل *', 'Full Name *')}</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('مثال: أحمد طارق حسن', 'e.g. Ahmed Tarek Hassan')}
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">{t('رقم الموبايل (واتساب) *', 'Mobile Number *')}</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    dir="ltr"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans tabular"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('البريد الإلكتروني (لإرسال التذكرة والشهادة)', 'Email Address')}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    dir="ltr"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">{t('الفئة', 'Category')}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10 text-sm font-semibold"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('الكلية / التخصص / الجهة', 'University / Major / Org')}</label>
                  <input
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    placeholder={t('هندسة القاهرة / حاسبات...', 'Cairo Engineering / CS...')}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={volunteerInterest}
                  onChange={(e) => setVolunteerInterest(e.target.checked)}
                />
                <span>{t('أرغب في التطوع والمشاركة في نشاط RTC بجمعية رسالة فرع المهندسين', 'Interested in volunteering with Resala RTC Mohandessin')}</span>
              </label>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-bold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl text-white text-sm font-bold disabled:opacity-60"
              style={{ background: accent }}
            >
              {submitting
                ? t('جاري التسجيل...', 'Registering...')
                : waitlistActive
                  ? t('التسجيل في قائمة الانتظار', 'Join Event Waitlist')
                  : t('تأكيد التسجيل واستخراج التذكرة فوراً', 'Register & Generate Entry Pass')}
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            {result.waitlist ? (
              <section className="bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-400 rounded-2xl p-6 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-extrabold text-base">
                  <Clock className="w-5 h-5" />
                  <span>{t('تم تسجيلك في قائمة الانتظار (Waitlist)', 'Added to Event Waitlist')}</span>
                </div>
                <p className="text-amber-900 dark:text-amber-100">
                  {t(
                    `كود تسجيلك: ${result.attendee.code}. سنتواصل معك فور توفر مقعد بالفعالية.`,
                    `Your waitlist code: ${result.attendee.code}. We will notify you as soon as a spot opens.`
                  )}
                </p>
              </section>
            ) : (
              <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {result.alreadyRegistered
                        ? t('أنت مسجل بالفعل — تم استرجاع بطاقتك:', 'Already registered — ticket retrieved:')
                        : t('تم التسجيل بنجاح! بطاقتك جاهزة:', 'Registration complete!')}{' '}
                      {result.attendee.name} (<span dir="ltr" className="inline-block font-mono">{result.attendee.code}</span>)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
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
                      className="h-9 px-4 rounded-lg bg-[#0B1120] text-white text-xs font-bold flex items-center gap-1.5"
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
                      className="h-9 px-4 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-bold flex items-center gap-1.5"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      {t('إضافة للتقويم .ics', 'Add .ics')}
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/40 p-3">
                  <canvas ref={canvasRef} width={840} height={460} className="w-full max-w-[840px] h-auto mx-auto rounded-xl bg-white" />
                </div>

                <div className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-xs break-all flex items-center justify-between gap-3" dir="ltr">
                  <span data-testid="registered-qr-token">{result.qrToken}</span>
                  <span className="text-emerald-400 shrink-0 tabular">{result.attendee.code}</span>
                </div>
              </section>
            )}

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
          </div>
        )}
      </main>
    </div>
  );
}
