'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  ExternalLink,
  Linkedin,
  MapPin,
  Pause,
  Play,
  Radio,
  Ticket,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { ProductWorkspaceShowcase } from '@/components/ProductWorkspaceShowcase';
import { CompetitorBenchmarksBand } from '@/components/CompetitorBenchmarksBand';
import { SmoothScrollProvider } from '@/components/SmoothScrollProvider';
import type { ShowcasePayload } from '@/lib/showcase-data';

const EventLifecycleCinema = dynamic(
  () => import('@/components/EventLifecycleCinema').then((m) => m.EventLifecycleCinema),
  { loading: () => <div className="min-h-[480px] bg-[#111113]" /> }
);

function formatMoney(cents: number, currency: string, lang: 'ar' | 'en') {
  if (!cents) return lang === 'ar' ? 'مجانية' : 'Free';
  const val = (cents / 100).toLocaleString('en-US');
  return `${val} ${currency}`;
}

function resolveSpeakerPhoto(rawUrl?: string | null, index = 0) {
  if (rawUrl && rawUrl.trim().length > 0 && !rawUrl.includes('resala')) return rawUrl;
  const fallbacks = ['/images/speaker-1.jpg', '/images/speaker-2.jpg', '/images/speaker-3.jpg'];
  return fallbacks[index % fallbacks.length];
}

export function PublicEventLandingView({
  initialOrgSlug,
  initialEventSlug,
  initialData,
}: {
  initialOrgSlug?: string;
  initialEventSlug?: string;
  initialData?: ShowcasePayload;
}) {
  const { lang, t } = usePreferences();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [data, setData] = useState<ShowcasePayload>(
    initialData ?? {
      organization: null,
      event: null,
      speakers: [],
      agenda: [],
      sponsors: [],
      tiers: [],
      waitlistActive: false,
    }
  );
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (initialData?.event && !initialOrgSlug) return;
    const controller = new AbortController();
    const qs = new URLSearchParams();
    if (initialOrgSlug) qs.set('orgSlug', initialOrgSlug);
    if (initialEventSlug) qs.set('eventSlug', initialEventSlug);
    fetch(`/api/public/showcase${qs.toString() ? `?${qs.toString()}` : ''}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((json: ShowcasePayload) => {
        if (json?.event) setData(json);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [initialOrgSlug, initialEventSlug, initialData]);

  const rawAccent = data.organization?.accent_color || data.event?.accent_color;
  const accent =
    !rawAccent || rawAccent.toUpperCase() === '#BE123C' || rawAccent.toUpperCase() === '#4F46E5'
      ? '#0071E3'
      : rawAccent;
  const orgName = data.organization?.name || 'NEXUS Global Tech Collective';
  const eventName = data.event?.name || 'NEXUS 2026 — AI & Product Engineering Summit';
  const eventDate = data.event?.event_date || '2026-12-30';
  const eventTime = data.event?.event_time || '09:30 AM';
  const venue = data.event?.venue || 'Cairo International Convention Center — Hall A';
  const logoUrl = data.organization?.logo_url || data.event?.logo_url || null;

  const countdown = useMemo(() => {
    if (now === null) return { days: 0, hours: 0, mins: 0, secs: 0 };
    const target = new Date(`${eventDate}T09:30:00+02:00`).getTime();
    const diff = Math.max(0, target - now);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);
    return { days, hours, mins, secs };
  }, [eventDate, now]);

  const toggleShowreel = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setVideoPlaying(true);
    } else {
      vid.pause();
      setVideoPlaying(false);
    }
  };

  const registerHref = data.event?.id ? `/register?eventId=${encodeURIComponent(data.event.id)}` : '/register';
  const isTenantPortal = Boolean(initialOrgSlug || initialEventSlug);

  return (
    <SmoothScrollProvider>
      <div className="min-h-screen overflow-x-clip bg-white dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
        <PortalHeader eventName={orgName} accentColor={accent} logoUrl={logoUrl} />

        {data.event?.live_announcement ? (
          <div className="bg-amber-400 text-[#1D1D1F] text-xs font-bold px-4 py-2 text-center flex items-center justify-center gap-2">
            <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
            <span>{data.event.live_announcement}</span>
          </div>
        ) : null}

        {/* ACT 1: Pure Focused Hero + Documentary Showreel Video */}
        <section className="bg-white dark:bg-black pt-14 pb-20 sm:pt-20 sm:pb-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight leading-[1.12] text-[#1D1D1F] dark:text-white">
                {isTenantPortal
                  ? `${orgName} — ${eventName}`
                  : t(
                      'منصة تشغيل الفعاليات المتكاملة من التخطيط حتى التقرير النهائي',
                      'The operating system for teams running live events end to end'
                    )}
              </h1>
              <p className="text-base sm:text-lg text-[#6E6E73] dark:text-zinc-300 leading-relaxed max-w-2xl mx-auto">
                {t(
                  'تذاكر مدفوعة بلا عمولات، حسابات مستقلة لكل فرد في الفريق، بوابات مسح بدون إنترنت، وشهادات موثقة.',
                  'Zero-commission paid ticketing, role-isolated crew workspaces, offline turnstile scanning, and audited credentials.'
                )}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/signup"
                  className="h-11 px-6 rounded-full text-white font-medium text-sm inline-flex items-center gap-2 transition hover:opacity-90"
                  style={{ background: accent }}
                >
                  {t('أطلق منظمتك الآن', 'Launch Organization')}
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <Link
                  href={registerHref}
                  className="h-11 px-6 rounded-full bg-[#F5F5F7] dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white font-medium text-sm inline-flex items-center gap-2 hover:bg-black/[0.08] transition"
                >
                  <Ticket className="w-4 h-4 text-[#0071E3]" />
                  {data.waitlistActive ? t('قائمة الانتظار', 'Join Waitlist') : t('جرّب حجز التذكرة', 'Live Checkout')}
                </Link>
              </div>
            </div>

            {/* Clean Widescreen Showreel Stage */}
            <div className="rounded-3xl overflow-hidden bg-[#1D1D1F] shadow-[0_28px_70px_-32px_rgba(0,0,0,0.28)]">
              <div className="relative h-64 sm:h-[460px]">
                <video
                  ref={videoRef}
                  src="/videos/gateos-showreel.mp4"
                  poster="/images/team-warroom.jpg"
                  preload="metadata"
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={t('فيديو استعراض تشغيل الفعالية', 'Live documentary event operations showreel')}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                <button
                  type="button"
                  onClick={toggleShowreel}
                  aria-label={videoPlaying ? 'Pause showreel' : 'Play showreel'}
                  className="absolute top-4 end-4 h-9 px-3.5 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-black/80 transition"
                >
                  {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{videoPlaying ? t('إيقاف', 'Pause') : t('تشغيل', 'Play')}</span>
                </button>

                <div className="absolute bottom-5 inset-x-5 sm:bottom-7 sm:inset-x-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
                  <div className="space-y-1">
                    <h2 className="text-lg sm:text-2xl font-bold leading-snug" dir="ltr">
                      {eventName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-200">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        <span dir="ltr" className="font-mono tabular">{eventDate} · {eventTime}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        {venue}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular shrink-0" dir="ltr">
                    <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md">{String(countdown.days).padStart(2, '0')}d</span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md">{String(countdown.hours).padStart(2, '0')}h</span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md">{String(countdown.mins).padStart(2, '0')}m</span>
                    <span className="px-2.5 py-1 rounded-lg text-white" style={{ background: accent }}>{String(countdown.secs).padStart(2, '0')}s</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ACT 2: Consolidated Interactive Product Studio (Command + Scanner + 7-Role Flow + Event Bus) */}
        <ProductWorkspaceShowcase eventName={eventName} accent={accent} />

        {/* ACT 3: Sticky 4-Phase Documentary Scroll Cinema */}
        <EventLifecycleCinema accentColor={accent} />

        {/* ACT 4: Global Benchmark Table + Concise Live Summit Preview */}
        <CompetitorBenchmarksBand />

        {(data.speakers.length > 0 || data.tiers.length > 0) ? (
          <section className="bg-[#F5F5F7] dark:bg-[#111113] py-20">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-14">
              {data.speakers.length > 0 ? (
                <div className="space-y-6">
                  <div className="flex items-end justify-between gap-2">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                      {t('متحدثو العرض الحي', 'Featured Keynote Speakers')}
                    </h2>
                    <Link href="/live" className="text-xs font-semibold text-[#0071E3] hover:underline">
                      {t('الأسئلة المباشرة', 'Live Q&A')}
                    </Link>
                  </div>
                  <div className="grid md:grid-cols-3 gap-5">
                    {data.speakers.map((sp, idx) => {
                      const spName = lang === 'en' && sp.full_name_en ? sp.full_name_en : sp.full_name;
                      const spBio = lang === 'en' && sp.bio_en ? sp.bio_en : sp.bio;
                      const isExternal = Boolean(sp.linkedin_url && sp.linkedin_url.startsWith('http'));
                      return (
                      <article key={sp.id} className="rounded-2xl overflow-hidden bg-white dark:bg-[#1D1D1F] flex flex-col">
                        <div className="relative h-60 overflow-hidden">
                          <img src={resolveSpeakerPhoto(sp.photo_url, idx)} alt={spName} className="w-full h-full object-cover object-top" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                          <div className="absolute bottom-3.5 inset-x-4 flex items-end justify-between gap-2 text-white">
                            <div>
                              <h3 className="text-base font-bold">{spName}</h3>
                              <p className="text-xs text-zinc-200">{[sp.title, sp.organization_name].filter(Boolean).join(' · ')}</p>
                            </div>
                            {sp.linkedin_url ? (
                              isExternal ? (
                                <a href={sp.linkedin_url} target="_blank" rel="noreferrer" aria-label={spName} className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center shrink-0">
                                  <Linkedin className="w-4 h-4" />
                                </a>
                              ) : (
                                <Link href={sp.linkedin_url} aria-label={spName} className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center shrink-0">
                                  <Radio className="w-4 h-4" />
                                </Link>
                              )
                            ) : null}
                          </div>
                        </div>
                        {spBio ? <p className="p-4 text-xs text-[#6E6E73] dark:text-zinc-300 leading-relaxed">{spBio}</p> : null}
                      </article>
                    );})}
                  </div>
                </div>
              ) : null}

              {data.tiers.length > 0 ? (
                <div className="space-y-6">
                  <div className="flex items-end justify-between gap-2">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                      {t('التذاكر والباقات', 'Passes & Checkout')}
                    </h2>
                    <span className="text-xs text-[#6E6E73]">{t('أكواد خصم + مراجعة InstaPay', 'Promo codes + InstaPay audit')}</span>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-5">
                    {data.tiers.map((tier, idx) => {
                      const remaining = Math.max(0, Number(tier.quota || 0) - Number(tier.sold_count || 0));
                      const featured = idx === 1;
                      return (
                        <div
                          key={tier.id}
                          className={`rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                            featured ? 'bg-[#1D1D1F] text-white shadow-lg' : 'bg-white dark:bg-[#1D1D1F]'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-base">{tier.name}</span>
                              <span className="text-xs font-mono tabular text-emerald-500">{remaining} {t('متبقي', 'left')}</span>
                            </div>
                            <div className="text-2xl font-bold font-mono tabular" dir="ltr">
                              {formatMoney(tier.price_cents, tier.currency || 'EGP', lang)}
                            </div>
                            {(lang === 'en' && tier.description_en ? tier.description_en : tier.description) ? (
                              <p className={`text-xs leading-relaxed ${featured ? 'text-zinc-300' : 'text-[#6E6E73] dark:text-zinc-300'}`}>
                                {lang === 'en' && tier.description_en ? tier.description_en : tier.description}
                              </p>
                            ) : null}
                          </div>
                          <Link
                            href={`${registerHref}${registerHref.includes('?') ? '&' : '?'}tier=${encodeURIComponent(tier.id)}`}
                            className="h-10 rounded-full font-medium text-xs text-white flex items-center justify-center gap-1.5"
                            style={{ background: accent }}
                          >
                            {t('احجز الآن', 'Select Pass')}
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {data.sponsors.length > 0 ? (
                <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs font-semibold text-[#6E6E73]">{t('الشركاء والرعاة', 'Technology Partners')}</span>
                  <div className="flex flex-wrap gap-3">
                    {data.sponsors.map((sp) => (
                      <Link
                        key={sp.id}
                        href={sp.website_url && sp.website_url.startsWith('http') ? sp.website_url : sp.website_url || '/exhibitor'}
                        target={sp.website_url && sp.website_url.startsWith('http') ? '_blank' : undefined}
                        className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1D1D1F] text-xs font-semibold inline-flex items-center gap-2 hover:shadow-sm transition"
                      >
                        <Building2 className="w-3.5 h-3.5 text-[#6E6E73]" />
                        <span>{sp.name}</span>
                        <ExternalLink className="w-3 h-3 text-[#6E6E73]" />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* ACT 5: Quiet Editorial Footer */}
        <footer className="bg-white dark:bg-black border-t border-black/[0.06] dark:border-white/[0.08]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="font-bold text-sm">GateOS</div>
              <p className="text-xs text-[#6E6E73]">
                {t('منظومة تشغيل الفعاليات المتكاملة للفرق والشركات.', 'End-to-End Event Operations OS.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-medium text-[#6E6E73]">
              <Link href="/signup" className="text-[#0071E3] font-semibold hover:underline">{t('أطلق منظمتك', 'Launch Org')}</Link>
              <Link href="/claim" className="hover:text-[#1D1D1F]">{t('استلام التذكرة', 'Claim Pass')}</Link>
              <Link href="/verify" className="hover:text-[#1D1D1F]">{t('الشهادات', 'Verify')}</Link>
              <Link href="/gate" className="hover:text-[#1D1D1F]">{t('البوابة', 'Gate')}</Link>
              <Link href="/staff" className="hover:text-[#1D1D1F]">{t('الفريق', 'Staff')}</Link>
              <Link href="/login" className="hover:text-[#1D1D1F]">{t('دخول الإدارة', 'Console')}</Link>
            </div>
          </div>
        </footer>
      </div>
    </SmoothScrollProvider>
  );
}
