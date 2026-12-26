'use client';

import { useEffect, useMemo, useState } from 'react';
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
  QrCode,
  Radio,
  Rocket,
  ShieldCheck,
  Store,
  Ticket,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { HeroShaderCanvas } from '@/components/HeroShaderCanvas';
import { HeroInteractivePlayground } from '@/components/HeroInteractivePlayground';
import { EventLifecycleCinema } from '@/components/EventLifecycleCinema';
import { BentoArchitectureSection } from '@/components/BentoArchitectureSection';
import { SmoothScrollProvider } from '@/components/SmoothScrollProvider';
import type { ShowcasePayload } from '@/lib/showcase-data';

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
  const accent = !rawAccent || rawAccent.toUpperCase() === '#BE123C' ? '#4F46E5' : rawAccent;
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

  const registerHref = data.event?.id ? `/register?eventId=${encodeURIComponent(data.event.id)}` : '/register';
  const isTenantPortal = Boolean(initialOrgSlug || initialEventSlug);

  return (
    <SmoothScrollProvider>
      <div className="min-h-screen overflow-x-clip bg-[#FAFAFC] dark:bg-[#050507] text-zinc-900 dark:text-zinc-100">
        <PortalHeader eventName={orgName} accentColor={accent} logoUrl={logoUrl} />

        {/* Live Stage Broadcast Banner */}
        {data.event?.live_announcement ? (
          <div className="bg-amber-400 text-zinc-950 text-xs font-bold px-4 py-2 text-center flex items-center justify-center gap-2">
            <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
            <span>{data.event.live_announcement}</span>
          </div>
        ) : null}

        {/* SECTION 1: WebGL GLSL Interactive Shader Hero + Hardware Product Theater */}
        <section className="relative overflow-hidden bg-[#050507] text-white border-b border-white/[0.08]">
          {/* Interactive Cursor-Driven WebGL GLSL Shader */}
          <HeroShaderCanvas />

          {/* Architectural Grid + Subtle Documentary Stage Texture */}
          <div className="absolute inset-0 pointer-events-none architectural-grid opacity-55" />
          <div className="absolute inset-0 pointer-events-none opacity-[0.16]">
            <img src="/images/hero-stage.jpg" alt="" aria-hidden="true" className="w-full h-full object-cover" />
          </div>
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#050507]/50 via-transparent to-[#050507]" />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-20">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Thesis & Action Column */}
              <div className="lg:col-span-6 min-w-0 space-y-6">
                <div className="space-y-4">
                  <h1 className="text-3xl sm:text-5xl xl:text-[52px] font-bold tracking-tight leading-[1.14] text-white">
                    {isTenantPortal
                      ? `${orgName} — ${eventName}`
                      : t(
                          'نظام تشغيل الفعاليات الحية، من التذكرة المشفرة حتى الشهادة الموثقة',
                          'The Event Operating System for live gates, workshops & audited credentials'
                        )}
                  </h1>
                  <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl">
                    {t(
                      'بنية متعددة المنظمات تدير التذاكر المدفوعة وفحص الإيصالات، بوابات الدخول بدون إنترنت، ساعات الاعتماد للورش، وناقل الأحداث Event Bus لحظياً.',
                      'Multi-tenant architecture handling paid checkouts, offline-first IndexedDB door scanning with atomic anti-passback, IN/OUT accreditation hours, and encrypted workflows.'
                    )}
                  </p>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/signup"
                    className="h-11 px-5 rounded-xl text-white font-semibold text-sm inline-flex items-center gap-2 shadow-[0_8px_30px_-8px_rgba(79,70,229,0.85)] transition hover:opacity-95"
                    style={{ background: accent }}
                  >
                    <Rocket className="w-4 h-4" />
                    {t('أنشئ مساحة منظمتك الآن', 'Launch Organization in 60s')}
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href={registerHref}
                    className="h-11 px-4 rounded-xl bg-white text-zinc-950 font-semibold text-sm inline-flex items-center gap-2 hover:bg-zinc-100 transition"
                  >
                    <Ticket className="w-4 h-4 text-indigo-600" />
                    {data.waitlistActive
                      ? t('انضم لقائمة الانتظار', 'Join Waitlist')
                      : t('جرّب حجز التذكرة الحي', 'Try Live Checkout')}
                  </Link>
                  <Link
                    href="/claim"
                    className="h-11 px-4 rounded-xl bg-white/[0.06] border border-white/[0.12] font-semibold text-sm text-zinc-200 inline-flex items-center gap-2 hover:bg-white/[0.1] transition"
                  >
                    <QrCode className="w-4 h-4 text-cyan-300" />
                    {t('استلام التذكرة', 'Claim Pass')}
                  </Link>
                </div>

                {/* Precision Horizontal Event Anchor Strip (replaces bulky boxy countdown cards) */}
                <div className="rounded-xl border border-white/[0.1] bg-[#090B10]/85 backdrop-blur-xl px-4 py-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-indigo-300 block" dir="ltr">{orgName}</span>
                      <h2 className="text-sm sm:text-base font-bold text-white leading-snug" dir="ltr">{eventName}</h2>
                    </div>
                    <a
                      href="#lifecycle-cinema"
                      className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 shrink-0"
                    >
                      {t('استعرض رحلة الحدث', 'Explore Stage Journey')}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/[0.08] text-xs text-zinc-300">
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                        <span dir="ltr" className="font-mono tabular-nums">{eventDate} · {eventTime}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium truncate">
                        <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">{venue}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-white tabular-nums shrink-0" dir="ltr">
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.08]">{String(countdown.days).padStart(2, '0')}d</span>
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.08]">{String(countdown.hours).padStart(2, '0')}h</span>
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.08]">{String(countdown.mins).padStart(2, '0')}m</span>
                      <span className="px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-indigo-200">{String(countdown.secs).padStart(2, '0')}s</span>
                    </div>
                  </div>
                </div>

                {/* Role Surfaces Quick Jump */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                  <Link
                    href="/verify"
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] font-medium inline-flex items-center gap-1.5 transition"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    {t('التحقق من الشهادات', 'Verify Credentials')}
                  </Link>
                  <Link
                    href="/exhibitor"
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] font-medium inline-flex items-center gap-1.5 transition"
                  >
                    <Store className="w-3.5 h-3.5 text-cyan-400" />
                    {t('بوابة العارضين', 'Exhibitor Scanner')}
                  </Link>
                  <Link
                    href="/network"
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] font-medium inline-flex items-center gap-1.5 transition"
                  >
                    <Network className="w-3.5 h-3.5 text-indigo-400" />
                    {t('دليل التشبيك', 'Networking')}
                  </Link>
                </div>
              </div>

              {/* Right Interactive 3D Hardware Sandbox */}
              <div className="lg:col-span-6 min-w-0">
                <HeroInteractivePlayground eventName={eventName} eventDate={eventDate} accent={accent} />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: GSAP ScrollTrigger Pinned 3D Event Cinema */}
        <EventLifecycleCinema accentColor={accent} />

        {/* SECTION 3: Asymmetric Linear-Grade Spotlight Bento + 3D Global Mesh + Moat */}
        <BentoArchitectureSection accentColor={accent} />

        {/* SECTION 4: Crisp Swiss Daylight / Carbon Editorial Showcase (Speakers + Tiers + Agenda + Partners) */}
        <div className="bg-[#FAFAFC] dark:bg-[#050507] border-t border-zinc-200/80 dark:border-white/[0.08]">
          {/* Speakers */}
          {data.speakers.length > 0 ? (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-12 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
                  {t('المتحدثون الرئيسيون في العرض الحي', 'Featured Keynote Speakers')}
                </h2>
                <Link href="/live" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
                  {t('اطرح سؤالك للمتحدثين مباشرة', 'Submit Audience Questions')}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid md:grid-cols-3 gap-5">
                {data.speakers.map((sp, idx) => (
                  <article
                    key={sp.id}
                    className="rounded-2xl overflow-hidden bg-white dark:bg-[#090B10] border border-zinc-200/80 dark:border-white/[0.08] shadow-sm flex flex-col"
                  >
                    <div className="relative h-64 overflow-hidden bg-zinc-900">
                      <img
                        src={resolveSpeakerPhoto(sp.photo_url, idx)}
                        alt={sp.full_name}
                        className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/20 to-transparent" />
                      <div className="absolute bottom-3.5 inset-x-4 flex items-end justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-white">{sp.full_name}</h3>
                          <p className="text-xs text-zinc-300">
                            {[sp.title, sp.organization_name].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        {sp.linkedin_url ? (
                          <a
                            href={sp.linkedin_url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={sp.full_name}
                            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition"
                          >
                            <Linkedin className="w-4 h-4" />
                          </a>
                        ) : null}
                      </div>
                    </div>
                    {sp.bio ? (
                      <div className="p-4 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed flex-1">
                        {sp.bio}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {/* Ticket Tiers */}
          {data.tiers.length > 0 ? (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
                  {t('باقات التذاكر والحجز الفوري', 'Pass Tiers & Instant Checkout')}
                </h2>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {t('أكواد خصم فورية + اعتماد إيصالات InstaPay وVodafone Cash', 'Live promo engine + instant InstaPay / Vodafone Cash review')}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.tiers.map((tier, idx) => {
                  const remaining = Math.max(0, Number(tier.quota || 0) - Number(tier.sold_count || 0));
                  const featured = idx === 1;
                  return (
                    <div
                      key={tier.id}
                      className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border ${
                        featured
                          ? 'bg-[#090B10] text-white border-indigo-500/45 shadow-xl'
                          : 'bg-white dark:bg-[#090B10] text-zinc-900 dark:text-white border-zinc-200/80 dark:border-white/[0.08] shadow-sm'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-base">{tier.name}</span>
                          <span
                            className={`text-xs font-mono font-semibold tabular-nums ${
                              featured ? 'text-cyan-300' : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {remaining} {t('متبقي', 'left')}
                          </span>
                        </div>
                        <div className="text-2xl font-bold font-mono tabular-nums" dir="ltr">
                          {formatMoney(tier.price_cents, tier.currency || 'EGP', lang)}
                        </div>
                        {tier.description ? (
                          <p className={`text-xs leading-relaxed ${featured ? 'text-zinc-300' : 'text-zinc-500 dark:text-zinc-400'}`}>
                            {tier.description}
                          </p>
                        ) : null}
                      </div>
                      <Link
                        href={`${registerHref}${registerHref.includes('?') ? '&' : '?'}tier=${encodeURIComponent(tier.id)}`}
                        className="h-10 rounded-xl font-semibold text-xs text-white flex items-center justify-center gap-1.5 transition hover:opacity-90"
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

          {/* Agenda + Sponsors */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 min-w-0 bg-white dark:bg-[#090B10] border border-zinc-200/80 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
                  {t('الأجندة وجلسات الاعتماد المباشرة', 'Run-of-Show & Tracked Workshops')}
                </h2>
                <Link href="/live" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {t('قاعة الأسئلة', 'Live Q&A')}
                </Link>
              </div>
              <div className="space-y-2.5">
                {data.agenda.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-zinc-200/70 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#11141D]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-cyan-300 tabular-nums" dir="ltr">
                          {item.start_time} – {item.end_time}
                        </span>
                        {item.live_status === 'live' ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 inline-flex items-center gap-1">
                            <Radio className="w-3 h-3 animate-pulse" />
                            {t('الآن على المسرح', 'Live Now')}
                          </span>
                        ) : null}
                      </div>
                      <div className="font-bold text-sm text-zinc-900 dark:text-white">{item.title}</div>
                      {item.speakers?.full_name ? (
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          {item.speakers.full_name} {item.hall ? `· ${item.hall}` : ''}
                        </div>
                      ) : null}
                    </div>
                    <Award className="w-4 h-4 text-zinc-400 shrink-0 hidden sm:block" />
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 min-w-0 bg-white dark:bg-[#090B10] border border-zinc-200/80 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
                  {t('الرعاة وأجنحة المعرض', 'Partners & Exhibitor Booths')}
                </h2>
                <Link href="/exhibitor" className="text-xs font-semibold text-indigo-600 dark:text-cyan-400">
                  {t('ماسح الرعاة', 'Exhibitor App')}
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.sponsors.map((sp) => (
                  <a
                    key={sp.id}
                    href={sp.website_url || '#'}
                    target={sp.website_url ? '_blank' : undefined}
                    rel="noreferrer"
                    className="p-3.5 rounded-xl border border-zinc-200/70 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#11141D]/70 flex items-center justify-between gap-3 opacity-85 hover:opacity-100 hover:border-indigo-400/50 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#050507] border border-zinc-200 dark:border-white/10 flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4 text-zinc-600 dark:text-zinc-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">{sp.name}</div>
                        <div className="text-[10px] font-mono uppercase text-zinc-500">{sp.tier}</div>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* SECTION 5: Architectural Footer */}
        <footer className="bg-[#050507] text-white border-t border-white/[0.08]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-sm">
                <span className="w-6 h-6 rounded-md text-white text-[11px] flex items-center justify-center" style={{ background: accent }}>
                  G
                </span>
                <span>GateOS</span>
              </div>
              <p className="text-xs text-zinc-400">
                {t(
                  'منصة متعددة المنظمات للتذاكر المدفوعة، بوابات الدخول أوفلاين، والاعتماد الموثق.',
                  'White-label Multi-Tenant Event OS for Paid Ticketing, Offline Gates & Audited Credentials.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 text-xs font-semibold">
              <Link href="/signup" className="px-4 py-2 rounded-lg text-white" style={{ background: accent }}>
                {t('أطلق منظمتك', 'Launch Workspace')}
              </Link>
              <Link href="/gate" className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08]">
                {t('بوابة المسح', 'Gate Console')}
              </Link>
              <Link href="/projector" className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08]">
                {t('البروجكتور', 'Live Projector')}
              </Link>
              <Link href="/login" className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08]">
                {t('تسجيل الدخول', 'Console Login')}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </SmoothScrollProvider>
  );
}
