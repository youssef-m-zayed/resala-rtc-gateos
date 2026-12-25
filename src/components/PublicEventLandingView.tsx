'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowUpRight,
  Award,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  Layers,
  MapPin,
  MessageSquarePlus,
  Mic,
  QrCode,
  Radio,
  Rocket,
  ShieldCheck,
  Ticket,
  UserPlus,
  Users,
  WifiOff,
  Workflow,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { HeroInteractivePlayground } from '@/components/HeroInteractivePlayground';
import { usePreferences } from '@/components/AppPreferencesProvider';
import type { ShowcasePayload } from '@/lib/showcase-data';

export function PublicEventLandingView({
  initialOrgSlug,
  initialEventSlug,
  initialData,
}: {
  initialOrgSlug?: string;
  initialEventSlug?: string;
  initialData?: ShowcasePayload;
}) {
  const { t } = usePreferences();
  const [data, setData] = useState<ShowcasePayload | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    if (initialData) return;
    const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const evParam = initialEventSlug || sp?.get('event') || '';
    const orgParam = initialOrgSlug || sp?.get('org') || '';

    const q = new URLSearchParams();
    if (orgParam) q.set('org', orgParam);
    if (evParam) q.set('event', evParam);
    const qs = q.toString() ? `?${q.toString()}` : '';

    fetch(`/api/public/showcase${qs}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: ShowcasePayload) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [initialData, initialEventSlug, initialOrgSlug]);

  useEffect(() => {
    const evDate = data?.event?.event_date || '2026-12-30';
    const target = new Date(`${evDate}T09:30:00`).getTime();
    const update = () => {
      const diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);
      setCountdown({ days, hours, mins, secs });
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [data?.event?.event_date]);

  const ev = data?.event;
  const org = data?.organization;
  const accent = ev?.accent_color || org?.accent_color || '#E11D48';

  const qParams = new URLSearchParams();
  if (org?.slug || initialOrgSlug) qParams.set('org', String(org?.slug || initialOrgSlug));
  if (ev?.slug || initialEventSlug) qParams.set('event', String(ev?.slug || initialEventSlug));
  const eventQs = qParams.toString() ? `?${qParams.toString()}` : '';

  const tiers = data?.tiers || [];
  const hasPaidTiers = tiers.some((tr) => tr.price_cents > 0);
  const displayEventName = ev?.name || 'NEXUS 2026 — AI & Product Engineering Summit';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] dark:bg-[#090A0F] text-slate-900 dark:text-slate-100">
      <PortalHeader
        eventName={ev?.name || org?.name || 'GateOS'}
        accentColor={accent}
        logoUrl={ev?.logo_url || org?.logo_url}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14">
        {/* Hero Split Editorial + Live Product Sandbox */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            {loading ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-6 w-52 bg-slate-200 dark:bg-white/10 rounded-full" />
                <div className="h-12 w-full bg-slate-200 dark:bg-white/10 rounded-xl" />
                <div className="h-24 w-full bg-slate-200 dark:bg-white/10 rounded-xl" />
              </div>
            ) : !ev && initialOrgSlug ? (
              <div className="p-8 rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] space-y-3">
                <h1 className="text-2xl font-extrabold">{t('لم يتم العثور على الفعالية', 'Event Not Found')}</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('تأكد من رابط المنظمة والفعالية أو تصفح المنصة الرئيسية.', 'Verify the organization and event URL or return to GateOS home.')}
                </p>
                <Link href="/" className="inline-flex h-10 px-5 rounded-xl bg-slate-900 text-white text-xs font-bold items-center">
                  {t('العودة للرئيسية', 'Back Home')}
                </Link>
              </div>
            ) : (
              <>
                <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.1] shadow-xs text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-slate-700 dark:text-slate-200">{org?.name || 'NEXUS Global Tech Collective'}</span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.22] text-slate-950 dark:text-white">
                  {displayEventName}
                </h1>

                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  {t(
                    'منصة متكاملة للتذاكر الرقمية والمدفوعة، بوابات الدخول فائقة السرعة بدون انقطاع، تتبع ساعات الاعتماد، ومزامنة الأحداث آلياً — اختبر المنصة مباشرة هنا أو أطلق نسختك المستقلة في دقيقة.',
                    'Commercial event operating system uniting 3D wallet ticketing, offline-resilient QR gates, workshop CME hours, exhibitor leads, and an encrypted Event Bus.'
                  )}
                </p>

                {/* Date, Time, Venue Strip */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5 tabular font-semibold">
                    <Calendar className="w-4 h-4" style={{ color: accent }} />
                    {ev?.event_date || '2026-12-30'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular font-semibold">
                    <Clock className="w-4 h-4 text-emerald-500" />
                    <span dir="ltr" className="inline-block">
                      {ev?.event_time || '09:30 AM'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <MapPin className="w-4 h-4 text-sky-500" />
                    {ev?.venue || 'Cairo International Convention Center — Hall A'}
                  </span>
                </div>

                {/* Live Countdown Strip */}
                <div className="grid grid-cols-4 gap-2 max-w-md">
                  {[
                    [countdown.days, t('يوم', 'Days')],
                    [countdown.hours, t('ساعة', 'Hours')],
                    [countdown.mins, t('دقيقة', 'Mins')],
                    [countdown.secs, t('ثانية', 'Secs')],
                  ].map(([val, lbl]) => (
                    <div
                      key={String(lbl)}
                      className="rounded-2xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] py-2.5 px-2 text-center shadow-xs"
                    >
                      <div className="text-xl sm:text-2xl font-extrabold font-mono tabular text-slate-950 dark:text-white">
                        {String(val).padStart(2, '0')}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{lbl}</div>
                    </div>
                  ))}
                </div>

                {ev?.live_announcement && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs font-bold">
                    {ev.live_announcement}
                  </div>
                )}

                {/* Primary Dual CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href={`/register${eventQs}`}
                    className="h-12 px-6 rounded-2xl text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg hover:opacity-95 transition"
                    style={{ background: accent }}
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {data?.waitlistActive
                        ? t('انضم لقائمة الانتظار', 'Join Waitlist')
                        : hasPaidTiers
                          ? t('احجز تذكرتك الآن', 'Reserve Your Pass')
                          : t('سجّل واحصل على تذكرتك', 'Get Free Pass')}
                    </span>
                  </Link>
                  <Link
                    href="/signup"
                    className="h-12 px-5 rounded-2xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-bold text-sm inline-flex items-center gap-2 hover:opacity-90 transition"
                  >
                    <Rocket className="w-4 h-4" />
                    <span>{t('أطلق منصتك في 60 ثانية', 'Launch Your Org (60s)')}</span>
                  </Link>
                </div>

                {/* Quick Utility Links */}
                <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600 dark:text-slate-400 pt-1">
                  <Link href={`/claim${eventQs}`} className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    <Ticket className="w-3.5 h-3.5 text-amber-500" />
                    <span>{t('استلام التذكرة', 'Claim Ticket')}</span>
                  </Link>
                  <Link href={`/verify${eventQs}`} className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    <Award className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{t('التحقق من شهادة', 'Verify Certificate')}</span>
                  </Link>
                  <Link href={`/live${eventQs}`} className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-sky-500" />
                    <span>{t('أسئلة القاعة الحية', 'Live Q&A')}</span>
                  </Link>
                  {ev?.networking_enabled && (
                    <Link href={`/network${eventQs}`} className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                      <Users className="w-3.5 h-3.5 text-rose-500" />
                      <span>{t('دليل التشبيك', 'Networking')}</span>
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-6">
            <HeroInteractivePlayground
              eventName={displayEventName}
              eventDate={ev?.event_date || '2026-12-30'}
              accent={accent}
            />
          </div>
        </section>

        {/* Asymmetric Visual Venue + Architecture Bento Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Editorial Stage Image Spotlight */}
          <div className="lg:col-span-7 relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-white/[0.08] bg-[#0B0C12] min-h-[320px] flex flex-col justify-end group">
            <Image
              src="/images/hero-stage.jpg"
              alt={displayEventName}
              width={1280}
              height={720}
              priority
              className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-[1.02] transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090A0F] via-[#090A0F]/45 to-transparent" />
            <div className="relative p-6 sm:p-8 text-white space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold">
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t('تجهيز القاعات والترحيب الحي', 'Live Stage Projection & Multi-Hall Routing')}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold">
                {t('تشغيل متكامل للبوابات، الورش، وشاشة القاعة لحظياً', 'Orchestrate Doors, Workshops & Live Stage Telemetry')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                {t(
                  'مزامنة فورية عبر Supabase Realtime بين 6+ بوابات، تسجيل حضور وخروج الورش لحساب ساعات الاعتماد، وبث ترحيب الضيوف على الشاشة الرئيسية.',
                  'Zero-latency Realtime sync across multiple check-in gates, IN/OUT workshop hours for CME credits, and live keynote Q&A projection.'
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/gate${eventQs}`}
                  className="h-9 px-4 rounded-xl bg-white text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{t('جرب بوابة الماسح', 'Open Gate Scanner')}</span>
                </Link>
                <Link
                  href={`/projector${eventQs}`}
                  className="h-9 px-4 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-white/15"
                >
                  <span>{t('شاشة البروجكتور', 'Stage Wall')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Bento Stack */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <WifiOff className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-sm">{t('بوابة تعمل بدون إنترنت', 'Offline-First QR Gates')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t(
                    'حفظ المسحات داخل IndexedDB ومزامنتها آلياً فور عودة الشبكة مع منع التزوير عبر HMAC-SHA256.',
                    'IndexedDB local queue syncs automatically when connectivity returns with atomic anti-passback.'
                  )}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div className="w-10 h-10 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400">
                <Workflow className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-sm">{t('موصلات وأتمتة مشفرة', 'Event Bus & Connectors')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t(
                    'ربط فوري مع Telegram وNotion وGoogle Sheets وSlack مع Dead-Letter Queue ومفاتيح AES-256-GCM.',
                    'Route domain events to Telegram, Notion, Google Sheets, and signed webhooks with DLQ replay.'
                  )}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-sm">{t('شهادات وساعات اعتماد LinkedIn', 'Verifiable CME Credentials')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t(
                    'حساب ساعات حضور الورش تلقائياً وإصدار شهادات PNG ببصمة SHA-256 وإضافتها مباشرة لملف LinkedIn.',
                    'Track session hours automatically and issue high-res SHA-256 certificates verified via QR.'
                  )}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-sm">{t('تذاكر مدفوعة وبوابة عارضين', 'Commerce & Exhibitor Leads')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t(
                    'فئات تذاكر، أكواد خصم، مراجعة إيصالات InstaPay، وماسح الرعاة Capture Leads بتصدير CSV.',
                    'Ticket tiers, promo codes, InstaPay receipt review, plus mobile lead scanner for sponsors.'
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Ticket Tiers Showcase */}
        {tiers.length > 0 && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                  <Ticket className="w-5 h-5" style={{ color: accent }} />
                  <span>{t('فئات التذاكر والباقات', 'Passes & Ticket Tiers')}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t('يدعم التسجيل الفوري المجاني والباقات المدفوعة مع أكواد الخصم.', 'Instant pass issuance with optional promo codes and digital receipts.')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {tiers.map((tier, idx) => {
                const remaining = Math.max(0, tier.quota - tier.sold_count);
                const priceLabel =
                  tier.price_cents === 0
                    ? t('مجاناً', 'Free')
                    : `${(tier.price_cents / 100).toLocaleString()} ${tier.currency}`;
                const featured = idx === 1 || tiers.length === 1;
                return (
                  <div
                    key={tier.id}
                    className={`p-6 rounded-3xl border flex flex-col justify-between gap-5 transition ${
                      featured
                        ? 'bg-[#0D0F17] text-white border-white/[0.14] shadow-xl'
                        : 'bg-white dark:bg-[#11131B] border-slate-200/80 dark:border-white/[0.08]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-base">{tier.name}</span>
                        <span className="font-extrabold text-base font-mono tabular" style={{ color: featured ? '#FB7185' : accent }}>
                          {priceLabel}
                        </span>
                      </div>
                      {tier.description && (
                        <p className={`text-xs leading-relaxed ${featured ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                          {tier.description}
                        </p>
                      )}
                    </div>
                    <div
                      className={`flex items-center justify-between pt-4 border-t text-xs ${
                        featured ? 'border-white/[0.1]' : 'border-slate-200/80 dark:border-white/[0.08]'
                      }`}
                    >
                      <span className={`font-mono tabular ${featured ? 'text-slate-400' : 'text-slate-500'}`}>
                        {t('المقاعد المتبقية:', 'Seats left:')} {remaining}
                      </span>
                      <Link
                        href={`/register${eventQs}${eventQs ? '&' : '?'}tier=${encodeURIComponent(tier.id)}`}
                        className="px-4 py-2 rounded-xl text-white font-bold hover:opacity-90 transition"
                        style={{ background: accent }}
                      >
                        {t('احجز الآن', 'Select Pass')}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Featured Speakers with Studio Portraits */}
        {(data?.speakers?.length || 0) > 0 && (
          <section className="space-y-5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
              <Mic className="w-5 h-5" style={{ color: accent }} />
              <span>{t('المتحدثون وقيادات الصناعة', 'Keynote Speakers & Architects')}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {data!.speakers.map((sp) => (
                <div
                  key={sp.id}
                  className="p-5 rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] space-y-4"
                >
                  <div className="flex items-center gap-3.5">
                    {sp.photo_url ? (
                      <img
                        src={sp.photo_url}
                        alt={sp.full_name}
                        width={64}
                        height={64}
                        className="w-16 h-16 rounded-2xl object-cover border border-slate-200/80 dark:border-white/[0.1] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-[#0D0F17] text-white font-extrabold flex items-center justify-center shrink-0">
                        {sp.full_name.slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-slate-950 dark:text-white truncate">{sp.full_name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {[sp.title, sp.organization_name].filter(Boolean).join(' • ')}
                      </div>
                    </div>
                  </div>
                  {sp.bio && <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">{sp.bio}</p>}
                  {sp.linkedin_url && (
                    <a
                      href={sp.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#0A66C2] inline-flex items-center gap-1 hover:underline"
                    >
                      <span>LinkedIn</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Agenda + Sponsors */}
        {(data?.agenda?.length || 0) > 0 && (
          <section className="rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] p-6 sm:p-8 space-y-5">
            <h2 className="text-xl font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5" style={{ color: accent }} />
              <span>{t('البرنامج الزمني والورش', 'Live Stage Agenda & Workshops')}</span>
            </h2>
            <div className="space-y-3">
              {data!.agenda.map((slot) => (
                <div
                  key={slot.id}
                  className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                    slot.live_status === 'live'
                      ? 'bg-emerald-500/[0.08] border-emerald-500/40'
                      : 'bg-slate-50/80 dark:bg-white/[0.02] border-slate-200/80 dark:border-white/[0.08]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="px-2.5 py-0.5 rounded-lg bg-[#0D0F17] text-white text-xs font-mono font-bold tabular">
                        {slot.start_time} - {slot.end_time}
                      </span>
                      {slot.live_status === 'live' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                          <Radio className="w-3 h-3 animate-pulse" />
                          {t('الآن على المسرح', 'Live on Stage')}
                        </span>
                      )}
                      <span className="font-extrabold text-sm text-slate-950 dark:text-white">{slot.title}</span>
                    </div>
                    {(slot.speakers?.full_name || slot.hall) && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {[slot.speakers?.full_name, slot.hall].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {(data?.sponsors?.length || 0) > 0 && (
          <section className="rounded-3xl bg-white dark:bg-[#11131B] border border-slate-200/80 dark:border-white/[0.08] p-6 space-y-4">
            <h2 className="text-xs font-extrabold uppercase text-slate-500 dark:text-slate-400">
              {t('الشركاء ورعاة المؤتمر', 'Ecosystem Partners & Sponsors')}
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              {data!.sponsors.map((sn) => (
                <div
                  key={sn.id}
                  className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] flex items-center gap-2.5 text-xs font-bold"
                >
                  {sn.logo_url && <img src={sn.logo_url} alt={sn.name} className="h-6 w-6 object-contain rounded" />}
                  <span>{sn.name}</span>
                  <span dir="ltr" className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/10 font-mono">
                    {sn.tier}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200/80 dark:border-white/[0.08] py-6 px-4 sm:px-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>{org?.name || 'GateOS'} • {t('منصة GateOS السحابية لإدارة الفعاليات والتذاكر', 'GateOS Cloud Event Operating System')}</span>
          <Link href="/signup" className="inline-flex items-center gap-1.5 font-bold hover:underline" style={{ color: accent }}>
            <Building2 className="w-3.5 h-3.5" />
            <span>{t('أنشئ مساحة منظمتك الآن', 'Launch Your Organization Workspace')}</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
