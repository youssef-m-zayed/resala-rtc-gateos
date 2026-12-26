'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  Building2,
  Calendar,
  ExternalLink,
  Linkedin,
  MapPin,
  Network,
  Pause,
  Play,
  QrCode,
  Radio,
  ShieldCheck,
  Store,
  Ticket,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { HeroStudioShowcase } from '@/components/HeroStudioShowcase';
import { AtoZOperationsBand } from '@/components/AtoZOperationsBand';
import { EventLifecycleCinema } from '@/components/EventLifecycleCinema';
import { OperationsProofBand } from '@/components/OperationsProofBand';
import { CompetitorBenchmarksBand } from '@/components/CompetitorBenchmarksBand';
import { SmoothScrollProvider } from '@/components/SmoothScrollProvider';
import type { ShowcasePayload } from '@/lib/showcase-data';

const VenueDigitalTwin3D = dynamic(
  () => import('@/components/VenueDigitalTwin3D').then((m) => m.VenueDigitalTwin3D),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white dark:bg-black py-24 text-center text-xs font-mono text-[#6E6E73]">
        Loading Three.js 3D Venue Twin...
      </div>
    ),
  }
);

const EcosystemControlPlane = dynamic(
  () => import('@/components/EcosystemControlPlane').then((m) => m.EcosystemControlPlane),
  {
    ssr: false,
    loading: () => (
      <div className="bg-[#F5F5F7] dark:bg-[#111113] py-24 text-center text-xs font-mono text-[#6E6E73]">
        Loading 7-Role Flow Graph & Live Analytics...
      </div>
    ),
  }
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

        {/* Live Stage Broadcast Banner */}
        {data.event?.live_announcement ? (
          <div className="bg-amber-400 text-[#1D1D1F] text-xs font-bold px-4 py-2 text-center flex items-center justify-center gap-2">
            <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
            <span>{data.event.live_announcement}</span>
          </div>
        ) : null}

        {/* ACT 1: Architectural Hero + HD Documentary Showreel Video + Studio Showcase */}
        <section className="bg-white dark:bg-black pt-10 pb-16 sm:pt-14 sm:pb-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
            <div className="max-w-4xl mx-auto text-center space-y-6">
              <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-tight leading-[1.1] text-[#1D1D1F] dark:text-white">
                {isTenantPortal
                  ? `${orgName} — ${eventName}`
                  : t(
                      'منصة تشغيل متكاملة ومنظومة فريق تدير حدثك من الفكرة حتى التقرير الختامي',
                      'One complete operations platform for teams running events from A to Z'
                    )}
              </h1>
              <p className="text-base sm:text-xl text-[#6E6E73] dark:text-zinc-300 leading-relaxed max-w-3xl mx-auto">
                {t(
                  '7 حسابات متصلة لحظياً من العامل على الباب إلى الراعي إلى المدير: ميزانيات، ورديات، بوابات أوفلاين، سلايدز المتحدثين، معارض، وشهادات SHA-256.',
                  'Seven connected accounts spanning field crew, speaker logistics, paid receipts, offline turnstiles, sponsor booths, and verified executive reporting.'
                )}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/signup"
                  className="h-11 px-6 rounded-full text-white font-medium text-sm inline-flex items-center gap-2 transition hover:opacity-90"
                  style={{ background: accent }}
                >
                  {t('أطلق مساحة فريقك في 60 ثانية', 'Launch Your Org in 60s')}
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <Link
                  href={registerHref}
                  className="h-11 px-6 rounded-full bg-[#F5F5F7] dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white font-medium text-sm inline-flex items-center gap-2 hover:bg-black/[0.08] dark:hover:bg-[#2C2C2E] transition"
                >
                  <Ticket className="w-4 h-4 text-[#0071E3]" />
                  {data.waitlistActive
                    ? t('سجّل في قائمة الانتظار', 'Join Waitlist')
                    : t('استعرض التذاكر والحجز الحي', 'Try Live Checkout')}
                </Link>
                <Link
                  href="/claim"
                  className="h-11 px-4 rounded-full text-sm font-medium text-[#0071E3] hover:underline inline-flex items-center gap-1.5"
                >
                  <QrCode className="w-4 h-4" />
                  {t('استلام التذكرة', 'Claim Pass')}
                </Link>
              </div>
            </div>

            {/* Real Moving Documentary Showreel MP4 + Event Overlay */}
            <div className="rounded-3xl overflow-hidden bg-[#1D1D1F] shadow-[0_24px_70px_-30px_rgba(0,0,0,0.28)]">
              <div className="relative h-64 sm:h-[440px]">
                <video
                  ref={videoRef}
                  src="/videos/gateos-showreel.mp4"
                  poster="/images/team-warroom.jpg"
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={t('عرض فيديو وثائقي لمراحل تشغيل الفعالية في GateOS', 'Live documentary operations showreel video')}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                <button
                  type="button"
                  onClick={toggleShowreel}
                  aria-label={videoPlaying ? 'Pause showreel' : 'Play showreel'}
                  className="absolute top-4 end-4 h-9 px-3.5 rounded-full bg-black/65 backdrop-blur-md text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-black/85 transition"
                >
                  {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{videoPlaying ? t('إيقاف العرض', 'Pause Reel') : t('تشغيل العرض', 'Play Reel')}</span>
                </button>

                <div className="absolute bottom-4 inset-x-4 sm:bottom-6 sm:inset-x-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
                  <div className="space-y-1">
                    <span className="text-xs font-medium text-zinc-200 block" dir="ltr">
                      {orgName}
                    </span>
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
                    <span className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md">{String(countdown.days).padStart(2, '0')}d</span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md">{String(countdown.hours).padStart(2, '0')}h</span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md">{String(countdown.mins).padStart(2, '0')}m</span>
                    <span className="px-2.5 py-1 rounded-lg text-white" style={{ background: accent }}>{String(countdown.secs).padStart(2, '0')}s</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Live Product Studio */}
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                  {t('اختبر وحدات التشغيل الحية على شاشات المنصة', 'Test real operational modules live')}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Link href="/verify" className="px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-[#1D1D1F] font-medium inline-flex items-center gap-1.5 hover:bg-black/[0.07]">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    {t('التحقق من الشهادات', 'Verify')}
                  </Link>
                  <Link href="/exhibitor" className="px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-[#1D1D1F] font-medium inline-flex items-center gap-1.5 hover:bg-black/[0.07]">
                    <Store className="w-3.5 h-3.5 text-[#0071E3]" />
                    {t('بوابة العارضين', 'Exhibitor App')}
                  </Link>
                  <Link href="/network" className="px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-[#1D1D1F] font-medium inline-flex items-center gap-1.5 hover:bg-black/[0.07]">
                    <Network className="w-3.5 h-3.5 text-[#0071E3]" />
                    {t('دليل التشبيك', 'Networking')}
                  </Link>
                </div>
              </div>

              <HeroStudioShowcase eventName={eventName} eventDate={eventDate} accent={accent} />
            </div>
          </div>
        </section>

        {/* ACT 2: Interactive @xyflow/react 7-Role Ecosystem + Recharts Telemetry Control Plane */}
        <EcosystemControlPlane />

        {/* ACT 3: Real Interactive Three.js / React Three Fiber 3D Venue Digital Twin */}
        <VenueDigitalTwin3D />

        {/* ACT 4: Full A-to-Z Team Workflow & Candid Crew Photography */}
        <AtoZOperationsBand />

        {/* ACT 5: Pitch Matte Black (#000000) — GSAP ScrollTrigger 3D A-to-Z Lifecycle Cinema */}
        <EventLifecycleCinema accentColor={accent} />

        {/* ACT 6: Global Competitor Benchmarks (Cvent vs Bizzabo vs Luma vs Hopin vs GateOS) & Invariants */}
        <CompetitorBenchmarksBand />

        {/* ACT 7: Cool Silver (#F5F5F7) — Architectural Proof + Global Multi-City 3D Globe */}
        <OperationsProofBand accentColor={accent} />

        {/* ACT 8: Gallery White (#FFFFFF) — Live Showcase Event Details (Speakers, Tiers, Agenda, Partners) */}
        <div className="bg-white dark:bg-black">
          {data.speakers.length > 0 ? (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-14 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {t('المتحدثون الرئيسيون في الفعالية الحية', 'Featured Keynote Speakers')}
                </h2>
                <Link href="/live" className="text-xs font-semibold text-[#0071E3] hover:underline inline-flex items-center gap-1">
                  {t('أرسل سؤالك للمتحدثين الآن', 'Submit Live Questions')}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid md:grid-cols-3 gap-5">
                {data.speakers.map((sp, idx) => (
                  <article
                    key={sp.id}
                    className="rounded-2xl overflow-hidden bg-[#F5F5F7] dark:bg-[#1D1D1F] flex flex-col"
                  >
                    <div className="relative h-64 overflow-hidden">
                      <img
                        src={resolveSpeakerPhoto(sp.photo_url, idx)}
                        alt={sp.full_name}
                        className="w-full h-full object-cover object-top"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      <div className="absolute bottom-3.5 inset-x-4 flex items-end justify-between gap-2 text-white">
                        <div>
                          <h3 className="text-base font-bold">{sp.full_name}</h3>
                          <p className="text-xs text-zinc-200">
                            {[sp.title, sp.organization_name].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        {sp.linkedin_url ? (
                          <a
                            href={sp.linkedin_url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={sp.full_name}
                            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center shrink-0 transition"
                          >
                            <Linkedin className="w-4 h-4" />
                          </a>
                        ) : null}
                      </div>
                    </div>
                    {sp.bio ? (
                      <div className="p-5 text-xs text-[#6E6E73] dark:text-zinc-300 leading-relaxed flex-1">
                        {sp.bio}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {data.tiers.length > 0 ? (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {t('فئات التذاكر والحجز الفوري', 'Pass Tiers & Instant Checkout')}
                </h2>
                <span className="text-xs text-[#6E6E73] dark:text-zinc-400">
                  {t('أكواد خصم فورية + مراجعة إيصالات InstaPay وVodafone Cash', 'Live promo engine + InstaPay / Vodafone Cash verification')}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {data.tiers.map((tier, idx) => {
                  const remaining = Math.max(0, Number(tier.quota || 0) - Number(tier.sold_count || 0));
                  const featured = idx === 1;
                  return (
                    <div
                      key={tier.id}
                      className={`rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                        featured
                          ? 'bg-[#1D1D1F] text-white shadow-xl'
                          : 'bg-[#F5F5F7] dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-base">{tier.name}</span>
                          <span
                            className={`text-xs font-mono font-semibold tabular ${
                              featured ? 'text-zinc-300' : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {remaining} {t('متبقي', 'left')}
                          </span>
                        </div>
                        <div className="text-2xl font-bold font-mono tabular" dir="ltr">
                          {formatMoney(tier.price_cents, tier.currency || 'EGP', lang)}
                        </div>
                        {tier.description ? (
                          <p className={`text-xs leading-relaxed ${featured ? 'text-zinc-300' : 'text-[#6E6E73] dark:text-zinc-300'}`}>
                            {tier.description}
                          </p>
                        ) : null}
                      </div>
                      <Link
                        href={`${registerHref}${registerHref.includes('?') ? '&' : '?'}tier=${encodeURIComponent(tier.id)}`}
                        className="h-10 rounded-full font-medium text-xs text-white flex items-center justify-center gap-1.5 transition hover:opacity-90"
                        style={{ background: accent }}
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        {t('اختر هذه التذكرة', 'Select Pass')}
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 min-w-0 bg-[#F5F5F7] dark:bg-[#1D1D1F] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  {t('الأجندة وتتبع ساعات الورش IN/OUT', 'Run-of-Show & Workshop Accreditation')}
                </h2>
                <Link href="/live" className="text-xs font-semibold text-[#0071E3] hover:underline">
                  {t('الأسئلة المباشرة', 'Live Q&A')}
                </Link>
              </div>
              <div className="space-y-2.5">
                {data.agenda.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-white dark:bg-[#2C2C2E] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#0071E3] tabular" dir="ltr">
                          {item.start_time} – {item.end_time}
                        </span>
                        {item.live_status === 'live' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                            <Radio className="w-3 h-3 animate-pulse" />
                            {t('الآن على المسرح', 'Live Now')}
                          </span>
                        ) : null}
                      </div>
                      <div className="font-bold text-sm">{item.title}</div>
                      {item.speakers?.full_name ? (
                        <div className="text-xs text-[#6E6E73] dark:text-zinc-300">
                          {item.speakers.full_name} {item.hall ? `· ${item.hall}` : ''}
                        </div>
                      ) : null}
                    </div>
                    <Award className="w-4 h-4 text-[#6E6E73] shrink-0 hidden sm:block" />
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 min-w-0 bg-[#F5F5F7] dark:bg-[#1D1D1F] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  {t('الرعاة وأجنحة المعرض', 'Partners & Exhibitor Booths')}
                </h2>
                <Link href="/exhibitor" className="text-xs font-semibold text-[#0071E3] hover:underline">
                  {t('بوابة العارضين', 'Exhibitor App')}
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.sponsors.map((sp) => (
                  <a
                    key={sp.id}
                    href={sp.website_url || '#'}
                    target={sp.website_url ? '_blank' : undefined}
                    rel="noreferrer"
                    className="p-4 rounded-xl bg-white dark:bg-[#2C2C2E] flex items-center justify-between gap-3 hover:shadow-sm transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#F5F5F7] dark:bg-[#1D1D1F] flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4 text-[#6E6E73] dark:text-zinc-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{sp.name}</div>
                        <div className="text-[10px] font-mono uppercase text-[#6E6E73]">{sp.tier}</div>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-[#6E6E73] shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* ACT 9: Quiet Editorial Directory Footer */}
        <footer className="bg-[#F5F5F7] dark:bg-[#111113] border-t border-black/[0.06] dark:border-white/[0.08]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-sm">
                <span className="w-6 h-6 rounded-md bg-[#1D1D1F] text-white text-[11px] flex items-center justify-center">
                  G
                </span>
                <span>GateOS</span>
              </div>
              <p className="text-xs text-[#6E6E73] dark:text-zinc-400">
                {t(
                  'منصة التشغيل المتكاملة لإدارة الفعاليات من الميزانية وفريق العمل حتى البوابات والشهادات الموثقة.',
                  'End-to-End Event Operating System from Budgets & Staff Shifts to Offline Gates & Audited Credentials.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-medium">
              <Link href="/signup" className="px-4 py-2 rounded-full text-white" style={{ background: accent }}>
                {t('أطلق منظمتك', 'Launch Workspace')}
              </Link>
              <Link href="/staff" className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white">
                {t('بوابة الموظفين', 'Staff Portal')}
              </Link>
              <Link href="/gate" className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white">
                {t('بوابة المسح', 'Gate Console')}
              </Link>
              <Link href="/exhibitor" className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white">
                {t('العارضين', 'Exhibitors')}
              </Link>
              <Link href="/projector" className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white">
                {t('البروجكتور', 'Projector')}
              </Link>
              <Link href="/login" className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white">
                {t('دخول المدير', 'Admin Login')}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </SmoothScrollProvider>
  );
}
