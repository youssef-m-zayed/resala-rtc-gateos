'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  QrCode,
  ShieldAlert,
  Tag,
  Ticket,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { SocialShareCardPanel } from '@/components/SocialShareCardPanel';
import { usePreferences } from '@/components/AppPreferencesProvider';
import {
  downloadBoardingPassPng,
  downloadEventIcs,
  renderBoardingPassCanvas,
} from '@/lib/canvas-assets';

interface TierItem {
  id: string;
  name: string;
  description?: string | null;
  price_cents: number;
  currency: string;
  quota: number;
  sold_count: number;
}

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
  networking_enabled?: boolean;
  instapay_handle?: string | null;
  vodafone_cash_number?: string | null;
  payment_instructions?: string | null;
}

interface RegisterResult {
  alreadyRegistered?: boolean;
  waitlist?: boolean;
  pendingReview?: boolean;
  orderId?: string;
  passUrl?: string;
  totalCents?: number;
  currency?: string;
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
  const [orgName, setOrgName] = useState('GateOS');
  const [tiers, setTiers] = useState<TierItem[]>([]);
  const [selectedTierId, setSelectedTierId] = useState('');
  const [metaLoading, setMetaLoading] = useState(true);
  const [orgParam, setOrgParam] = useState('');
  const [eventParam, setEventParam] = useState('');
  const [refCode, setRefCode] = useState('');
  const [waitlistActive, setWaitlistActive] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('مشارك عام');
  const [major, setMajor] = useState('');
  const [volunteerInterest, setVolunteerInterest] = useState(false);

  // Networking opt-in
  const [networkingOptIn, setNetworkingOptIn] = useState(false);
  const [networkingHeadline, setNetworkingHeadline] = useState('');
  const [networkingCompany, setNetworkingCompany] = useState('');
  const [networkingLinkedin, setNetworkingLinkedin] = useState('');

  // Promo + Payment proof
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [quote, setQuote] = useState<{
    subtotalCents: number;
    discountCents: number;
    totalCents: number;
    currency: string;
    promoValid: boolean;
    promoError?: string | null;
  } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'instapay' | 'vodafone_cash'>('instapay');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RegisterResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const evParam = sp?.get('event') || '';
    const oParam = sp?.get('org') || '';
    const tierParam = sp?.get('tier') || '';
    const refVal = sp?.get('ref') || sp?.get('utm_source') || '';
    setEventParam(evParam);
    setOrgParam(oParam);
    setRefCode(refVal);

    const q = new URLSearchParams();
    if (oParam) q.set('org', oParam);
    if (evParam) q.set('event', evParam);
    const qs = q.toString() ? `?${q.toString()}` : '';

    fetch(`/api/public/showcase${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.waitlistActive) setWaitlistActive(true);
      })
      .catch(() => {});

    fetch(`/api/public/event${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.organization?.name) setOrgName(d.organization.name);
        if (d.event) {
          setEventMeta(d.event);
          if (d.event.categories?.[0]) setCategory(d.event.categories[0]);
        }
        const loadedTiers: TierItem[] = d.tiers || [];
        setTiers(loadedTiers);
        if (tierParam && loadedTiers.some((x) => x.id === tierParam)) {
          setSelectedTierId(tierParam);
        } else if (loadedTiers.length > 0) {
          const freeFirst = loadedTiers.find((x) => x.price_cents === 0) || loadedTiers[0];
          setSelectedTierId(freeFirst.id);
        }
      })
      .catch(() => {})
      .finally(() => setMetaLoading(false));
  }, []);

  const selectedTier = tiers.find((tItem) => tItem.id === selectedTierId) || null;
  const effectiveSubtotalCents = quote ? quote.subtotalCents : selectedTier?.price_cents || 0;
  const effectiveDiscountCents = quote ? quote.discountCents : 0;
  const effectiveTotalCents = quote ? quote.totalCents : selectedTier?.price_cents || 0;
  const currency = quote?.currency || selectedTier?.currency || 'EGP';
  const requiresPayment = effectiveTotalCents > 0;

  useEffect(() => {
    if (!selectedTierId || !eventMeta?.id) {
      setQuote(null);
      return;
    }
    const q = new URLSearchParams({ eventId: eventMeta.id, tierId: selectedTierId });
    if (appliedPromoCode) q.set('promoCode', appliedPromoCode);
    fetch(`/api/public/checkout?${q.toString()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setQuote(d);
      })
      .catch(() => {});
  }, [selectedTierId, appliedPromoCode, eventMeta?.id]);

  useEffect(() => {
    if (!result || result.waitlist || result.pendingReview || !canvasRef.current) return;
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

  async function handleProofUpload(file: File | undefined) {
    if (!file) return;
    setUploadingProof(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/public/upload-proof', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('تعذر رفع صورة الإيصال', 'Failed to upload payment receipt'));
        return;
      }
      setPaymentProofUrl(data.url);
    } catch {
      setError(t('تعذر رفع الملف', 'Upload network error'));
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      // Use commercial checkout whenever tiers are configured or payment/promo is engaged; otherwise keep lightweight /api/public/register
      const useCheckout = Boolean(selectedTier || appliedPromoCode || requiresPayment || networkingOptIn);
      const endpoint = useCheckout ? '/api/public/checkout' : '/api/public/register';
      const payload = useCheckout
        ? {
            eventId: eventMeta?.id || '',
            eventSlug: eventParam,
            orgSlug: orgParam,
            fullName,
            phone,
            email,
            category: selectedTier?.name || category,
            major,
            tierId: selectedTier?.id || null,
            promoCode: appliedPromoCode || promoCodeInput || '',
            paymentMethod: requiresPayment ? paymentMethod : 'free',
            paymentReference: requiresPayment ? paymentReference : null,
            paymentProofUrl: requiresPayment ? paymentProofUrl : null,
            networkingOptIn,
            networkingHeadline,
            networkingCompany,
            networkingLinkedin,
            ref: refCode,
          }
        : {
            eventId: eventMeta?.id || '',
            eventSlug: eventParam,
            fullName,
            phone,
            email,
            category,
            major,
            volunteerInterest,
            ref: refCode,
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('تعذر إتمام التسجيل', 'Registration failed'));
        return;
      }

      if (data.status === 'pending_review') {
        setResult({
          pendingReview: true,
          orderId: data.order?.id,
          totalCents: data.order?.total_cents,
          currency: data.order?.currency,
          event: {
            id: eventMeta?.id || '',
            slug: eventMeta?.slug,
            name: eventMeta?.name || 'Event',
            date: eventMeta?.event_date || '',
            time: eventMeta?.event_time,
            venue: eventMeta?.venue || '',
            accent: eventMeta?.accent_color,
            logoUrl: eventMeta?.logo_url,
          },
          attendee: {
            name: fullName,
            code: data.order?.id?.slice(0, 8)?.toUpperCase() || 'PENDING',
            category: selectedTier?.name || category,
            major,
          },
          qrToken: '',
        });
        return;
      }

      setResult(data);
    } catch {
      setError(t('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى', 'Network error — please try again'));
    } finally {
      setSubmitting(false);
    }
  }

  const accent = eventMeta?.accent_color || '#0071E3';
  const categories = eventMeta?.categories?.length
    ? eventMeta.categories
    : ['مشارك عام', 'طالب', 'ضيف VIP', 'شريك / عارض'];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F7] dark:bg-[#000000]">
      <PortalHeader eventName={eventMeta?.name || orgName} accentColor={accent} logoUrl={eventMeta?.logo_url} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <section className="rounded-2xl bg-[#1D1D1F] text-white p-6 border border-white/10 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {eventMeta?.logo_url ? (
                <img src={eventMeta.logo_url} alt={eventMeta.name} width={48} height={48} className="w-12 h-12 rounded-xl bg-white p-1 object-cover" />
              ) : (
                <div className="w-12 h-12 rounded-xl flex items-center justify-center font-extrabold text-sm" style={{ background: accent }}>
                  GO
                </div>
              )}
              <div>
                <div className="text-xs font-bold text-amber-400">{orgName}</div>
                <h1 className="text-xl font-extrabold">{eventMeta?.name || t('التسجيل في الفعالية', 'Event Registration')}</h1>
                {metaLoading ? (
                  <p className="text-xs text-slate-400 mt-1">{t('جاري مزامنة تفاصيل القاعة والتذاكر...', 'Syncing event tiers and schedule...')}</p>
                ) : (
                  <p className="text-xs text-slate-300 mt-1 tabular">
                    {eventMeta?.event_date} • <span dir="ltr" className="inline-block">{eventMeta?.event_time || '10:00 AM'}</span> — {eventMeta?.venue}
                  </p>
                )}
              </div>
            </div>
            {waitlistActive && !selectedTier && (
              <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
                {t('قائمة الانتظار مفتوحة', 'Waitlist Open')}
              </span>
            )}
          </div>
        </section>

        {!metaLoading && eventMeta?.allow_public_registration === false ? (
          <div className="bg-white dark:bg-[#1D1D1F] border border-amber-300 dark:border-amber-700 rounded-2xl p-6 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
            <div className="text-sm font-extrabold">{t('التسجيل الذاتي مغلق حالياً لهذه الفعالية', 'Self-Registration Currently Closed')}</div>
          </div>
        ) : !result ? (
          <form onSubmit={handleSubmit} className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-5 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-base text-slate-900 dark:text-white">
              <UserPlus className="w-5 h-5 text-[#0071E3]" />
              <span>{t('بيانات التذكرة والحجز', 'Ticket Checkout & Registration')}</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold mb-1">{t('الاسم بالكامل *', 'Full Name *')}</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder={t('مثال: سارة محمود أحمد', 'e.g. Sara Mahmoud')}
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">{t('رقم الموبايل (واتساب) *', 'Phone / WhatsApp *')}</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    dir="ltr"
                    placeholder="010xxxxxxxx"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-mono tabular"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('البريد الإلكتروني *', 'Email Address *')}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    dir="ltr"
                    placeholder="you@domain.com"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">{t('الفئة', 'Category')}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10 text-sm font-semibold"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('الجهة / التخصص / الشركة', 'Company / Major / Org')}</label>
                  <input
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    placeholder={t('المهندسين / شركة تقنية...', 'Organization / Major...')}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Ticket Tiers Selection */}
            {tiers.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                <div className="font-extrabold text-sm flex items-center gap-2 text-slate-900 dark:text-white">
                  <Ticket className="w-4 h-4 text-[#0071E3]" />
                  <span>{t('اختر باقة التذكرة', 'Select Ticket Tier')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {tiers.map((tr) => {
                    const active = selectedTierId === tr.id;
                    const soldOut = tr.sold_count >= tr.quota;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        disabled={soldOut}
                        onClick={() => setSelectedTierId(tr.id)}
                        className={`p-3.5 rounded-xl border text-start transition flex items-start justify-between gap-2 ${
                          active
                            ? 'border-[#0071E3] bg-rose-50/70 dark:bg-rose-950/30 ring-1 ring-[#0071E3]'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]'
                        } ${soldOut ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <div>
                          <div className="font-extrabold text-slate-900 dark:text-white">{tr.name}</div>
                          {tr.description && <div className="text-[11px] text-slate-500 mt-0.5">{tr.description}</div>}
                        </div>
                        <div className="font-extrabold font-sans tabular shrink-0" style={{ color: accent }}>
                          {soldOut
                            ? t('نفدت', 'Sold Out')
                            : tr.price_cents === 0
                              ? t('مجاني', 'Free')
                              : `${tr.price_cents / 100} ${tr.currency}`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Promo Code Box */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Tag className="w-3.5 h-3.5 text-slate-400 absolute top-3.5 start-3" />
                    <input
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                      dir="ltr"
                      placeholder={t('كود خصم Promo Code', 'Promo Code (optional)')}
                      className="w-full h-10 ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppliedPromoCode(promoCodeInput.trim().toUpperCase())}
                    className="h-10 px-4 rounded-xl border border-slate-300 dark:border-white/20 font-bold hover:bg-slate-100 dark:hover:bg-white/10"
                  >
                    {t('تطبيق الكود', 'Apply')}
                  </button>
                </div>

                {quote?.promoError && (
                  <div className="text-rose-600 font-bold">{quote.promoError}</div>
                )}

                {/* Order Pricing Breakdown */}
                <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-white/5 flex flex-wrap items-center justify-between gap-3 font-sans tabular">
                  <span>{t('السعر الأساسي:', 'Subtotal:')} <b>{effectiveSubtotalCents / 100} {currency}</b></span>
                  {effectiveDiscountCents > 0 && (
                    <span className="text-emerald-600 font-bold">
                      {t('الخصم:', 'Discount:')} -{effectiveDiscountCents / 100} {currency}
                    </span>
                  )}
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t('الإجمالي:', 'Total:')}{' '}
                    {effectiveTotalCents === 0 ? t('مجاني (0 EGP)', 'Free') : `${effectiveTotalCents / 100} ${currency}`}
                  </span>
                </div>
              </div>
            )}

            {/* Paid Transfer Section (InstaPay / Vodafone Cash + Proof Upload) */}
            {requiresPayment && (
              <div className="p-4 rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/20 space-y-3">
                <div className="font-extrabold text-sm text-amber-900 dark:text-amber-200">
                  {t('إتمام الدفع ورفع إيصال التحويل', 'Payment Details & Receipt Proof')}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('instapay')}
                    className={`h-9 px-3.5 rounded-lg font-bold ${
                      paymentMethod === 'instapay'
                        ? 'bg-[#1D1D1F] text-white'
                        : 'bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15'
                    }`}
                  >
                    InstaPay
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('vodafone_cash')}
                    className={`h-9 px-3.5 rounded-lg font-bold ${
                      paymentMethod === 'vodafone_cash'
                        ? 'bg-[#1D1D1F] text-white'
                        : 'bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15'
                    }`}
                  >
                    Vodafone Cash
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 space-y-1">
                  {paymentMethod === 'instapay' ? (
                    <div>
                      {t('حساب InstaPay للتحويل:', 'InstaPay Handle:')}{' '}
                      <span dir="ltr" className="font-mono font-extrabold text-[#0071E3]">
                        {eventMeta?.instapay_handle || t('اطلب الحساب من المنظمين', 'Contact organizer')}
                      </span>
                    </div>
                  ) : (
                    <div>
                      {t('رقم فودافون كاش:', 'Vodafone Cash Number:')}{' '}
                      <span dir="ltr" className="font-mono font-extrabold text-[#0071E3]">
                        {eventMeta?.vodafone_cash_number || t('اطلب الرقم من المنظمين', 'Contact organizer')}
                      </span>
                    </div>
                  )}
                  {eventMeta?.payment_instructions && (
                    <div className="text-[11px] text-slate-500">{eventMeta.payment_instructions}</div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    dir="ltr"
                    placeholder={t('رقم مرجع التحويل / رقم المرسل *', 'Transfer Reference / Sender Phone')}
                    className="h-10 px-3 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                  />
                  <label className="h-10 px-3 rounded-xl bg-white dark:bg-white/5 border border-dashed border-slate-400 flex items-center justify-center gap-2 cursor-pointer font-bold">
                    <Upload className="w-3.5 h-3.5 text-[#0071E3]" />
                    <span>
                      {uploadingProof
                        ? t('جاري الرفع...', 'Uploading...')
                        : paymentProofUrl
                          ? t('تم إرفاق الإيصال ✓', 'Receipt Attached ✓')
                          : t('إرفاق صورة الإيصال (اختياري)', 'Upload Receipt Image')}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => handleProofUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Opt-in Networking Toggle + Volunteer Option */}
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={networkingOptIn}
                  onChange={(e) => setNetworkingOptIn(e.target.checked)}
                />
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t('أوافق على الظهور في دليل التشبيك والتعارف الرسمي بين الحضور', 'Include my profile in the Opt-in Attendee Networking Directory')}</span>
              </label>

              {networkingOptIn && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <input
                    value={networkingHeadline}
                    onChange={(e) => setNetworkingHeadline(e.target.value)}
                    placeholder={t('المسمى الوظيفي للتشبيك', 'Headline / Role')}
                    className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                  <input
                    value={networkingCompany}
                    onChange={(e) => setNetworkingCompany(e.target.value)}
                    placeholder={t('الشركة / الجامعة', 'Company / Org')}
                    className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                  <input
                    value={networkingLinkedin}
                    onChange={(e) => setNetworkingLinkedin(e.target.value)}
                    dir="ltr"
                    placeholder="https://linkedin.com/in/..."
                    className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={volunteerInterest}
                  onChange={(e) => setVolunteerInterest(e.target.checked)}
                />
                <span>{t('أرغب في التطوع والمشاركة في تنظيم الفعاليات القادمة', 'Interested in volunteering in future events')}</span>
              </label>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-bold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingProof}
              className="w-full h-11 rounded-xl text-white text-sm font-bold disabled:opacity-60"
              style={{ background: accent }}
            >
              {submitting
                ? t('جاري المعالجة...', 'Processing...')
                : requiresPayment
                  ? t(`إرسال الطلب وإيصال التحويل (${effectiveTotalCents / 100} ${currency})`, `Submit Order & Payment Proof (${effectiveTotalCents / 100} ${currency})`)
                  : waitlistActive && !selectedTier
                    ? t('التسجيل في قائمة الانتظار', 'Join Event Waitlist')
                    : t('تأكيد التسجيل واستخراج التذكرة فوراً', 'Register & Generate Entry Pass')}
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            {result.pendingReview ? (
              <section
                data-testid="checkout-order-pending"
                className="bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-400 rounded-2xl p-6 space-y-3 text-xs"
              >
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-extrabold text-base">
                  <Clock className="w-5 h-5" />
                  <span>{t('تم استلام طلبك وإيصال الدفع قيد المراجعة', 'Order Received — Payment Under Review')}</span>
                </div>
                <p className="text-amber-900 dark:text-amber-100">
                  {t(
                    `رقم الطلب: ${result.orderId?.slice(0, 8).toUpperCase()}. فور اعتماد المالية للإيصال ستصلك التذكرة المشفرة والفاتورة على بريدك الإلكتروني فوراً.`,
                    `Order Ref: ${result.orderId?.slice(0, 8).toUpperCase()}. Once verified by finance, your QR pass and invoice will be dispatched.`
                  )}
                </p>
              </section>
            ) : result.waitlist ? (
              <section className="bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-400 rounded-2xl p-6 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-extrabold text-base">
                  <Clock className="w-5 h-5" />
                  <span>{t('تم تسجيلك في قائمة الانتظار (Waitlist)', 'Added to Event Waitlist')}</span>
                </div>
                <p className="text-amber-900 dark:text-amber-100">
                  {t(`كود تسجيلك: ${result.attendee.code}. سنتواصل معك فور توفر مقعد بالفعالية.`, `Your waitlist code: ${result.attendee.code}.`)}
                </p>
              </section>
            ) : (
              <section className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {result.alreadyRegistered
                        ? t('أنت مسجل بالفعل — تم استرجاع بطاقتك:', 'Already registered — ticket retrieved:')
                        : t('تم الحجز بنجاح! بطاقتك جاهزة:', 'Registration complete!')}{' '}
                      {result.attendee.name} (<span dir="ltr" className="inline-block font-mono">{result.attendee.code}</span>)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {result.passUrl && (
                      <Link
                        href={result.passUrl}
                        className="h-9 px-4 rounded-lg bg-[#0071E3] text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>{t('بطاقة المحفظة الذكية', 'Smart Wallet Pass')}</span>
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
                      className="h-9 px-4 rounded-lg bg-[#1D1D1F] text-white text-xs font-bold flex items-center gap-1.5"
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
