'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Award, CheckCircle2, ExternalLink, Search, Star } from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface FeedbackEvent {
  id: string;
  slug?: string;
  name: string;
  event_date: string;
  venue: string;
  accent_color?: string;
}

interface FeedbackResult {
  attendeeName: string;
  ticketCode: string;
  rating: number;
  checkedIn: boolean;
  certificate: { serial_number: string; status: string } | null;
}

function FeedbackContent() {
  const { t } = usePreferences();
  const searchParams = useSearchParams();
  const eventRef = searchParams.get('event') || '';

  const [ev, setEv] = useState<FeedbackEvent | null>(null);
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<FeedbackResult | null>(null);

  useEffect(() => {
    const qs = eventRef ? `?event=${encodeURIComponent(eventRef)}` : '';
    fetch(`/api/public/feedback${qs}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.event) setEv(d.event);
      })
      .catch(() => {});
  }, [eventRef]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/public/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: ev?.id || '',
          eventSlug: eventRef,
          query,
          rating,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('تعذر حفظ التقييم', 'Feedback error'));
        return;
      }
      setResult(data);
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Network error'));
    } finally {
      setSubmitting(false);
    }
  }

  const accent = ev?.accent_color || '#BE123C';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader eventName={ev?.name} accentColor={accent} />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 space-y-6">
        <section className="rounded-2xl bg-[#0B1120] text-white p-6 border border-white/10 space-y-2">
          <div className="text-xs font-bold text-amber-400">
            {t('تقييم الفعالية واستلام شهادة الحضور', 'Event Feedback & Certificate Unlock')}
          </div>
          <h1 className="text-xl font-extrabold">{ev?.name || t('تقييم فعالية جمعية رسالة RTC', 'Event Feedback')}</h1>
          <p className="text-xs text-slate-300 tabular">
            {ev?.event_date} • {ev?.venue}
          </p>
        </section>

        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-5">
          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-200 text-xs font-bold">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('رقم الموبايل أو البريد الإلكتروني أو كود التذكرة *', 'Registered Phone, Email, or Ticket Code *')}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    required
                    dir="ltr"
                    placeholder="010xxxxxxxx / email@domain.com / RTC-1001"
                    className="w-full h-11 ps-10 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  {t('ما تقييمك لتجربة اليوم؟ (من 1 إلى 5 نجوم)', 'How would you rate the event? (1-5 Stars)')}
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      data-testid={`feedback-star-${star}`}
                      className={`h-11 w-11 rounded-xl border flex items-center justify-center transition ${
                        star <= rating
                          ? 'bg-amber-400/20 border-amber-400 text-amber-500'
                          : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'
                      }`}
                    >
                      <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400 text-amber-500' : ''}`} />
                    </button>
                  ))}
                  <span className="ms-2 text-sm font-extrabold font-sans tabular">{rating} / 5</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('مقترحاتك أو تعليقك للفريق التنظيمي (اختياري)', 'Comments or Suggestions (Optional)')}
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t('أكثر شيء أعجبك أو تود تطويره مستقبلاً...', 'What stood out or could be improved...')}
                  className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl text-white text-sm font-bold disabled:opacity-60"
                style={{ background: accent }}
              >
                {submitting ? t('جاري الإرسال...', 'Submitting...') : t('إرسال التقييم وفتح الشهادة', 'Submit Feedback & Check Certificate')}
              </button>
            </form>
          ) : (
            <div data-testid="feedback-success" className="space-y-4">
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-extrabold text-base">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{t('شكراً لك،', 'Thank you,')} {result.attendeeName}!</span>
                </div>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 font-sans tabular">
                  {t(`تم تسجيل تقييمك (${result.rating}/5) بنجاح في سجل الفعالية.`, `Your ${result.rating}/5 rating has been recorded.`)}
                </p>
              </div>

              {result.certificate && result.certificate.status === 'valid' ? (
                <div className="p-5 rounded-2xl bg-[#0B1120] text-white space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                    <Award className="w-4 h-4" />
                    <span>{t('شهادتك الموثّقة جاهزة للتحميل والمشاركة!', 'Your Verified Certificate is Ready!')}</span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {t('الرقم التسلسلي:', 'Serial Number:')}{' '}
                    <span dir="ltr" className="inline-block font-mono font-bold text-white">
                      {result.certificate.serial_number}
                    </span>
                  </div>
                  <Link
                    href={`/verify?code=${encodeURIComponent(result.certificate.serial_number)}`}
                    className="h-10 px-4 rounded-xl bg-[#BE123C] text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t('فتح وتحميل الشهادة PNG وإضافتها لـ LinkedIn', 'Open Certificate & Add to LinkedIn')}</span>
                  </Link>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-white/5 text-xs text-slate-600 dark:text-slate-300">
                  {result.checkedIn
                    ? t('تم توثيق حضورك بالبوابة، وستُصدر الشهادة من الإدارة قريباً على بوابة التحقق /verify.', 'Attendance recorded — certificate will appear on /verify once issued.')
                    : t('ملاحظة: إصدار الشهادة متاح للمشاركين الذين تم تسجيل حضورهم عبر البوابة.', 'Note: Certificates unlock for attendees checked in at the event gate.')}
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] dark:bg-[#070A12]">
          <div className="w-80 h-48 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        </div>
      }
    >
      <FeedbackContent />
    </Suspense>
  );
}
