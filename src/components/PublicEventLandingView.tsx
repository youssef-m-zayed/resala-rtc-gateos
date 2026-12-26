'use client';

import dynamic from 'next/dynamic';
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
import { HeroInteractivePlayground } from '@/components/HeroInteractivePlayground';
import { LifecycleScrollytelling } from '@/components/LifecycleScrollytelling';
import { CompetitiveEdgeSection } from '@/components/CompetitiveEdgeSection';
import { SmoothScrollProvider } from '@/components/SmoothScrollProvider';
import type { ShowcasePayload } from '@/lib/showcase-data';

const Globe3DCanvas = dynamic(
  () => import('@/components/Globe3DCanvas').then((m) => m.Globe3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-3xl bg-[#0B1120] border border-white/10 p-5 h-[396px] flex items-center justify-center text-xs font-mono text-slate-400">
        Loading 3D Telemetry Mesh...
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

  const accent = data.organization?.accent_color || data.event?.accent_color || '#BE123C';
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
      <div className="min-h-screen overflow-x-clip bg-[#F6F8FB] dark:bg-[#070A12] text-slate-900 dark:text-slate-100">
        <PortalHeader eventName={orgName} accentColor={accent} logoUrl={logoUrl} />

        {/* Live Stage Broadcast Banner */}
        {data.event?.live_announcement ? (
          <div className="bg-amber-500 text-slate-950 text-xs font-extrabold px-4 py-2 text-center flex items-center justify-center gap-2">
            <Radio className="w-4 h-4 animate-pulse shrink-0" />
            <span>{data.event.live_announcement}</span>
          </div>
        ) : null}

        {/* SECTION 1: Editorial Hero + Live Photography + 3D Sandbox + WebGL Globe */}
        <section className="relative overflow-hidden bg-[#070A12] text-white border-b border-white/10">
          {/* Atmospheric live venue photography */}
          <div className="absolute inset-0 pointer-events-none">
            <img
              src="/images/hero-stage.jpg"
              alt={eventName}
              className="w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#070A12]/80 via-[#070A12]/85 to-[#070A12]" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 space-y-8">
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Left: Core Value Prop, CTAs, Live Event Anchors, Countdown */}
              <div className="lg:col-span-6 min-w-0 space-y-6">
                <div className="space-y-4">
                  <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.15] text-white">
                    {isTenantPortal
                      ? `${orgName} — ${eventName}`
                      : t(
                          'منصة تشغيل الفعاليات المتكاملة من التذكرة المدفوعة حتى الشهادة الموثقة',
                          'The Operating System for Live Summits, Offline Gates & Audited Credentials'
                        )}
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                    {t(
                      'تذاكر مدفوعة ومراجعة إيصالات InstaPay، بوابات مسح Offline تمنع التكرار ذرياً، تتبع ورش العمل وساعات الاعتماد، وناقل أحداث Event Bus مع موصلات مشفرة.',
                      'Manage paid tiers and InstaPay verification, zero-drop offline QR check-ins with atomic anti-passback, IN/OUT workshop accreditation, exhibitor lead scoring, and encrypted Outbox workflows.'
                    )}
                  </p>
                </div>

                {/* Primary CTAs */}
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/signup"
                    className="h-11 px-5 rounded-xl text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-xl transition hover:opacity-95"
                    style={{ background: accent }}
                  >
                    <Rocket className="w-4 h-4" />
                    {t('أطلق منظمتك في 60 ثانية', 'Launch Your Org in 60s')}
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href={registerHref}
                    className="h-11 px-4 rounded-xl bg-white text-slate-900 font-extrabold text-sm inline-flex items-center gap-2 hover:bg-slate-100 transition"
                  >
                    <Ticket className="w-4 h-4 text-rose-700" />
                    {data.waitlistActive
                      ? t('سجّل في قائمة الانتظار', 'Join Event Waitlist')
                      : t('احجز تذكرة العرض الحي', 'Get Live Showcase Pass')}
                  </Link>
                  <Link
                    href="/claim"
                    className="h-11 px-4 rounded-xl bg-white/[0.08] border border-white/15 font-bold text-sm text-white inline-flex items-center gap-2 hover:bg-white/[0.14] transition"
                  >
                    <QrCode className="w-4 h-4 text-emerald-300" />
                    {t('استلم التذكرة', 'Claim Pass')}
                  </Link>
                </div>

                {/* Featured Live Summit Card */}
                <div className="rounded-3xl bg-[#0B1120]/90 backdrop-blur-md border border-white/15 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-rose-300">{orgName}</p>
                      <h2 className="text-base sm:text-lg font-extrabold text-white mt-0.5">{eventName}</h2>
                    </div>
                    <a
                      href="#lifecycle-cinema"
                      className="text-xs font-bold text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
                    >
                      {t('شاهد رحلة الحدث بالتمرير', 'Scroll Event Journey')}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-slate-200">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 font-bold">
                      <Calendar className="w-3.5 h-3.5 text-rose-400" />
                      <span dir="ltr" className="tabular-nums">{eventDate} · {eventTime}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 font-bold">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      {venue}
                    </span>
                  </div>

                  {/* Tabular-nums Live Countdown */}
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/10">
                    {[
                      { label: t('يوم', 'Days'), value: countdown.days },
                      { label: t('ساعة', 'Hours'), value: countdown.hours },
                      { label: t('دقيقة', 'Mins'), value: countdown.mins },
                      { label: t('ثانية', 'Secs'), value: countdown.secs },
                    ].map((cell) => (
                      <div key={cell.label} className="rounded-xl bg-white/[0.04] border border-white/10 py-2 text-center">
                        <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-white" dir="ltr">
                          {String(cell.value).padStart(2, '0')}
                        </div>
                        <div className="text-[10px] font-bold text-slate-400">{cell.label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Direct Role Portals Strip */}
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link
                    href="/verify"
                    className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 font-bold text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    {t('التحقق من الشهادات', 'Verify Credentials')}
                  </Link>
                  <Link
                    href="/exhibitor"
                    className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 font-bold text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Store className="w-3.5 h-3.5 text-amber-400" />
                    {t('بوابة العارضين', 'Exhibitor Scanner')}
                  </Link>
                  <Link
                    href="/network"
                    className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 font-bold text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Network className="w-3.5 h-3.5 text-sky-400" />
                    {t('دليل التشبيك', 'Networking Directory')}
                  </Link>
                </div>
              </div>

              {/* Right: Interactive Sandbox + Live 3D WebGL Earth */}
              <div className="lg:col-span-6 min-w-0 space-y-5">
                <HeroInteractivePlayground eventName={eventName} eventDate={eventDate} accent={accent} />
                <Globe3DCanvas accentColor={accent} />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: End-to-End Scroll-Driven Lifecycle Cinema */}
        <LifecycleScrollytelling accentColor={accent} />

        {/* SECTION 3: Architectural Differentiators */}
        <CompetitiveEdgeSection accentColor={accent} />

        {/* SECTION 4: Expressive Editorial Speakers Showcase */}
        {data.speakers.length > 0 ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {t('المتحدثون والخبراء المشاركون', 'Keynote Speakers & Architects')}
              </h2>
              <Link href="/live" className="text-xs font-extrabold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                {t('اطرح سؤالك للمتحدثين الآن', 'Submit Live Audience Questions')}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {data.speakers.map((sp, idx) => (
                <article
                  key={sp.id}
                  className="rounded-3xl overflow-hidden bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08] shadow-sm flex flex-col"
                >
                  <div className="relative h-64 overflow-hidden bg-slate-900">
                    <img
                      src={resolveSpeakerPhoto(sp.photo_url, idx)}
                      alt={sp.full_name}
                      className="w-full h-full object-cover object-top"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-transparent to-transparent" />
                    <div className="absolute bottom-3 inset-x-4 flex items-end justify-between gap-2">
                      <div>
                        <h3 className="text-base font-extrabold text-white">{sp.full_name}</h3>
                        <p className="text-xs text-slate-300">
                          {[sp.title, sp.organization_name].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      {sp.linkedin_url ? (
                        <a
                          href={sp.linkedin_url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={sp.full_name}
                          className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
                        >
                          <Linkedin className="w-4 h-4" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                  {sp.bio ? (
                    <div className="p-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
                      {sp.bio}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {/* SECTION 5: Paid Ticket Tiers & Checkout */}
        {data.tiers.length > 0 ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {t('فئات التذاكر والتسجيل المباشر', 'Ticket Tiers & Instant Checkout')}
              </h2>
              <span className="text-xs text-slate-500">
                {t('دعم أكواد الخصم + رفع إيصال InstaPay / Vodafone Cash', 'Promo codes + instant InstaPay / Vodafone Cash proof review')}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.tiers.map((tier, idx) => {
                const remaining = Math.max(0, Number(tier.quota || 0) - Number(tier.sold_count || 0));
                const featured = idx === 1;
                return (
                  <div
                    key={tier.id}
                    className={`rounded-3xl p-5 flex flex-col justify-between gap-4 border ${
                      featured
                        ? 'bg-[#0B1120] text-white border-[#0B1120] dark:border-rose-500/40 shadow-xl'
                        : 'bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white border-slate-200/80 dark:border-white/[0.08] shadow-sm'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-base">{tier.name}</span>
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            featured ? 'text-rose-300' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {remaining} {t('متبقي', 'left')}
                        </span>
                      </div>
                      <div className="text-2xl font-black tabular-nums" dir="ltr">
                        {formatMoney(tier.price_cents, tier.currency || 'EGP', lang)}
                      </div>
                      {tier.description ? (
                        <p className={`text-xs leading-relaxed ${featured ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                          {tier.description}
                        </p>
                      ) : null}
                    </div>
                    <Link
                      href={`${registerHref}${registerHref.includes('?') ? '&' : '?'}tier=${encodeURIComponent(tier.id)}`}
                      className="h-10 rounded-xl font-extrabold text-xs text-white flex items-center justify-center gap-1.5 transition hover:opacity-90"
                      style={{ background: accent }}
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      {t('احجز هذه الفئة', 'Select Pass')}
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* SECTION 6: Agenda + Sponsors */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14 grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 min-w-0 bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                {t('جدول الجلسات والورش (IN/OUT Accreditation)', 'Live Agenda & Workshop Tracks')}
              </h2>
              <Link href="/live" className="text-xs font-bold text-rose-600 dark:text-rose-400">
                {t('قاعة الأسئلة', 'Live Q&A')}
              </Link>
            </div>
            <div className="space-y-3">
              {data.agenda.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-slate-50 dark:bg-[#131C31]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-300 tabular-nums" dir="ltr">
                        {item.start_time} – {item.end_time}
                      </span>
                      {item.live_status === 'live' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-300 inline-flex items-center gap-1">
                          <Radio className="w-3 h-3 animate-pulse" />
                          {t('الآن على المسرح', 'Live Now')}
                        </span>
                      ) : null}
                    </div>
                    <div className="font-extrabold text-sm text-slate-900 dark:text-white">{item.title}</div>
                    {item.speakers?.full_name ? (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.speakers.full_name} {item.hall ? `· ${item.hall}` : ''}
                      </div>
                    ) : null}
                  </div>
                  <Award className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                {t('الرعاة وشركاء التقنية', 'Exhibitors & Technology Partners')}
              </h2>
              <Link href="/exhibitor" className="text-xs font-bold text-amber-600 dark:text-amber-400">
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
                  className="p-4 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-slate-50 dark:bg-[#131C31]/70 flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-white/25 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{sp.name}</div>
                      <div className="text-[10px] font-mono uppercase text-slate-500">{sp.tier}</div>
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 7: Clean Multi-Tenant Footer */}
        <footer className="bg-[#0B1120] text-white border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-black text-base">
                <span className="w-7 h-7 rounded-lg text-white text-xs flex items-center justify-center" style={{ background: accent }}>
                  GO
                </span>
                <span>GateOS</span>
              </div>
              <p className="text-xs text-slate-400">
                {t(
                  'منصة متعددة المنظمات لإدارة التذاكر، البوابات الـ Offline، العارضين، والشهادات الموثقة.',
                  'White-label Multi-Tenant Event OS for Paid Ticketing, Offline Gates, Exhibitors & Audited Credentials.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-bold">
              <Link href="/signup" className="px-4 py-2 rounded-xl text-white" style={{ background: accent }}>
                {t('أنشئ مساحة منظمتك', 'Create Org Workspace')}
              </Link>
              <Link href="/gate" className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15">
                {t('شاشة البوابة', 'Gate Console')}
              </Link>
              <Link href="/projector" className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15">
                {t('شاشة البروجكتور', 'Live Projector')}
              </Link>
              <Link href="/login" className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15">
                {t('دخول الفريق', 'Team Login')}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </SmoothScrollProvider>
  );
}
