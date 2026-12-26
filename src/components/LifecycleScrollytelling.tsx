'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useMotionValueEvent } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Award,
  CheckCircle2,
  CreditCard,
  QrCode,
  Radio,
  ShieldAlert,
  Sparkles,
  Users,
  WifiOff,
  Workflow,
  Zap,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface StageChapter {
  id: string;
  step: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  image: string;
  imageAltAr: string;
  imageAltEn: string;
  route: string;
  routeLabelAr: string;
  routeLabelEn: string;
  highlightsAr: string[];
  highlightsEn: string[];
}

const CHAPTERS: StageChapter[] = [
  {
    id: 'pre-event',
    step: '01',
    titleAr: 'قبل الفعالية: تذاكر مدفوعة وأكواد خصم ومراجعة إيصالات',
    titleEn: 'Pre-Event: Paid Tiers, Promo Engine & InstaPay Review',
    summaryAr:
      'يختار المشارك فئة تذكرته، يطبّق كود الخصم لحظياً، ويرفع إيصال InstaPay أو Vodafone Cash. فور اعتماد الإدارة تصدر تذكرة HMAC-SHA256 المشفرة مع تتبع مصادر فريق الـ PR تلقائياً.',
    summaryEn:
      'Attendees select passes, apply real-time promo discounts, and upload InstaPay or Vodafone Cash receipts. Once verified, an HMAC-SHA256 Boarding Pass is issued with automatic PR referral attribution.',
    image: '/images/chapter-1-tickets.jpg',
    imageAltAr: 'استقبال وتسليم التذاكر الرقمية في ردهة الفعالية',
    imageAltEn: 'Summit registration lounge handing badge while scanning QR pass',
    route: '/register',
    routeLabelAr: 'جرّب صفحة التسجيل والدفع',
    routeLabelEn: 'Explore Ticket Checkout',
    highlightsAr: ['اعتماد إيصالات InstaPay وPaymob', 'تذكرة PNG عالية الدقة + تقويم ICS', 'قائمة انتظار تلقائية عند اكتمال السعة'],
    highlightsEn: ['InstaPay, Vodafone Cash & webhook verification', '840x460 PNG Boarding Pass + .ics export', 'Automatic Waitlist activation at capacity'],
  },
  {
    id: 'at-door',
    step: '02',
    titleAr: 'على البوابة: دخول ذري بدون إنترنت وقفل Anti-Passback',
    titleEn: 'At the Door: Offline-First Atomic Gate & Anti-Passback',
    summaryAr:
      'تمسح البوابات بالكاميرا أو قارئ USB في أجزاء من الثانية. إذا انقطع الإنترنت، تُحفظ المسحات في IndexedDB وتُزامن تلقائياً عند العودة، مع منع تكرار نفس التذكرة لحظياً بـ PostgreSQL Atomic Lock.',
    summaryEn:
      'Gate crews scan passes via camera or USB reader in milliseconds. If Wi-Fi drops, scans queue safely in IndexedDB and auto-sync back online while atomic DB constraints reject duplicate pass reuse.',
    image: '/images/chapter-2-gate.jpg',
    imageAltAr: 'فريق البوابات يمسح رموز QR على أجهزة التابلت عند بوابات الدخول',
    imageAltEn: 'Event staff scanning QR tickets on matte-black tablets at glass turnstile gates',
    route: '/gate',
    routeLabelAr: 'افتح وحدة فحص البوابات',
    routeLabelEn: 'Open Gate Console',
    highlightsAr: ['حفظ تلقائي في IndexedDB عند انقطاع الشبكة', 'رفض التكرار مع إظهار وقت وبوابة أول دخول', 'تسجيل فوري للضيوف بدون تذكرة مسبقة + تراجع سريع'],
    highlightsEn: ['Zero lost check-ins when venue Wi-Fi drops', '409 duplicate alert showing original timestamp & gate', 'Instant Walk-In issuance + quick Undo rollback'],
  },
  {
    id: 'inside-hall',
    step: '03',
    titleAr: 'داخل القاعة: الورش والعارضين وتفاعل البروجكتور الحي',
    titleEn: 'Inside the Hall: Sessions, Exhibitor Leads & Live Stage',
    summaryAr:
      'مسح دخول وخروج كل ورشة لحساب ساعات الاعتماد تلقائياً، جمع عملاء أجنحة الرعاة مع التقييم CSV في جناحهم، وتصويت الأسئلة الحية لتظهر مباشرة على شاشة القاعة الرئيسية.',
    summaryEn:
      'Scan attendees IN/OUT of workshops to accrue verified credit hours, equip sponsors with an interactive lead scanner at their booths, and beam upvoted audience questions straight to the keynote projector.',
    image: '/images/chapter-3-hall.jpg',
    imageAltAr: 'جمهور كامل في القاعة الرئيسية أثناء الكلمة الافتتاحية أمام شاشة عملاقة',
    imageAltEn: 'Packed keynote auditorium watching lit speaker with telemetry screen',
    route: '/live',
    routeLabelAr: 'ادخل قاعة التفاعل والأسئلة',
    routeLabelEn: 'Open Live Audience Q&A',
    highlightsAr: ['مسح IN/OUT لحساب ساعات الحضور المعتمدة', 'بوابة العارضين الخاصة بالرعاة لتقييم الزوار', 'بث إعلانات المسرح وأسئلة الجمهور عبر Supabase Realtime'],
    highlightsEn: ['Workshop IN/OUT accreditation hours engine', 'Sponsor /exhibitor booth lead scorer & CSV export', 'Supabase Realtime projector feed without exposing counts'],
  },
  {
    id: 'under-hood',
    step: '04',
    titleAr: 'تحت الغطاء: ناقل أحداث Transactional Outbox وموصلات مشفرة',
    titleEn: 'Under the Hood: Event Bus, Outbox Queue & AES-256 Connectors',
    summaryAr:
      'كل تسجيل أو مسح بوابة يكتب Domain Event مؤمّن داخل PostgreSQL مع Dead-Letter Retry وإعادة إرسال عبر قواعد If-This-Then-That إلى Telegram وNotion وGoogle Sheets ومجمّع بريد متعدد المرسلين.',
    summaryEn:
      'Every check-in, order, or critical incident emits a PostgreSQL Outbox Domain Event triggering AES-256 encrypted Telegram, Notion, Discord, or Sheets workflows plus 3-tier round-robin SMTP email dispatch.',
    image: '/images/chapter-4-booth.jpg',
    imageAltAr: 'عارض يمسح بطاقة مشارك في جناح الرعاة ويربط البيانات بالنظام',
    imageAltEn: 'Exhibitor scanning attendee badge QR code at sponsor booth',
    route: '/exhibitor',
    routeLabelAr: 'تصفح بوابة العارضين والأتمتة',
    routeLabelEn: 'Explore Exhibitor & Bus Flow',
    highlightsAr: ['طابور Outbox مع Dead-Letter Replay بضغطة واحدة', 'تشفير AES-256-GCM لمفاتيح Telegram وNotion', 'توزيع الإرسال بين Resend وGmail SMTP تلقائياً'],
    highlightsEn: ['Outbox retry worker + Dead-Letter replay inspector', 'AES-256-GCM encrypted connector credentials', 'Round-Robin 3-tier SMTP/Resend sender pool'],
  },
  {
    id: 'post-event',
    step: '05',
    titleAr: 'بعد الفعالية: شهادات SHA-256، بطاقة المشاركة، وتقرير تنفيذي',
    titleEn: 'Post-Event: SHA-256 Credentials, Social Card & BI Report',
    summaryAr:
      'يقوم الحاضرون فقط بتقييم الفعالية وفتح شهاداتهم الموثقة ببصمة SHA-256 جاهزة لإضافة LinkedIn، ومشاركة بطاقة حضور آمنة بدون QR، بينما يحصل المدير على تقرير PDF تنفيذي شامل.',
    summaryEn:
      'Verified attendees unlock SHA-256 signed 1200x850 PNG credentials ready for 1-click LinkedIn verification and viral QR-free share cards, while leadership prints an executive post-event BI report.',
    image: '/images/hero-stage.jpg',
    imageAltAr: 'مسرح المؤتمر والتقرير التحليلي بعد اختتام الفعالية',
    imageAltEn: 'Main summit hall after conclusion representing verified credentials and BI reporting',
    route: '/verify',
    routeLabelAr: 'افتح بوابة توثيق الشهادات',
    routeLabelEn: 'Verify Public Credentials',
    highlightsAr: ['توثيق علني بالبصمة + إلغاء/استعادة فورية', 'بطاقة «أنا حاضر!» 1080×1080 معزولة عن كود التذكرة', 'تقرير طباعة PDF شامل الإيرادات والـ PR والـ NPS'],
    highlightsEn: ['Public SHA-256 verify + instant Revoke/Restore toggle', '1080x1080 social brag card stripping private QR code', 'Executive print report covering revenue, PR attribution & NPS'],
  },
];

export function LifecycleScrollytelling({ accentColor = '#0071E3' }: { accentColor?: string }) {
  const { lang, t } = usePreferences();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [gateSimState, setGateSimState] = useState<'valid' | 'duplicate'>('valid');
  const [mintedCount, setMintedCount] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const idx = Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor(latest * CHAPTERS.length)));
    if (idx !== activeIndex) {
      setActiveIndex(idx);
    }
  });

  const handleMintPreview = () => {
    setMintedCount((c) => c + 1);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      void confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.72 },
        colors: [accentColor, '#10B981', '#F59E0B', '#38BDF8'],
      });
    }
  };

  const active = CHAPTERS[activeIndex];

  return (
    <section
      id="lifecycle-cinema"
      className="py-12 sm:py-16 border-y border-slate-200/80 dark:border-white/[0.08] bg-slate-950 text-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              {t(
                'رحلة الفعالية الكاملة في مسار واحد متصل من البداية للنهاية',
                'Follow a single pass from checkout to audited credential'
              )}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {t(
                'مرّر لأسفل أو اختر المرحلة لترى كيف يعمل النظام ميدانياً وتحت الغطاء في كل دقيقة من عمر الحدث.',
                'Scroll or jump across every operational stage to inspect both the live venue floor and the distributed backend engine.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {CHAPTERS.map((chap, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`h-9 px-3 rounded-xl text-xs font-extrabold tabular-nums transition border ${
                    selected
                      ? 'text-white border-transparent shadow-lg'
                      : 'bg-white/[0.05] text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                  style={selected ? { background: accentColor } : undefined}
                >
                  {chap.step}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Scrollytelling Track + Pinned Stage Viewport */}
        <div ref={trackRef} className="hidden lg:grid lg:grid-cols-12 gap-8 relative">
          {/* Left sticky visual cinema */}
          <div className="lg:col-span-7">
            <div className="sticky top-20 rounded-3xl overflow-hidden border border-white/10 bg-[#1D1D1F] shadow-2xl">
              <div className="relative h-[430px] overflow-hidden">
                {CHAPTERS.map((chap, idx) => (
                  <img
                    key={chap.id}
                    src={chap.image}
                    alt={lang === 'ar' ? chap.imageAltAr : chap.imageAltEn}
                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ${
                      idx === activeIndex ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
                    }`}
                  />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-[#1D1D1F] via-[#1D1D1F]/45 to-transparent" />

                {/* Progress pill + route indicator */}
                <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-3">
                  <span
                    className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#1D1D1F]/85 backdrop-blur-md border border-white/15 tabular-nums"
                    dir="ltr"
                  >
                    STAGE {active.step} / 05
                  </span>
                  <span
                    className="px-3 py-1 rounded-full text-xs font-mono text-emerald-300 bg-[#1D1D1F]/85 backdrop-blur-md border border-emerald-500/25"
                    dir="ltr"
                  >
                    {active.route}
                  </span>
                </div>

                {/* Live Interactive Control inside Sticky Cinema */}
                <div className="absolute bottom-4 inset-x-4 rounded-2xl bg-[#1D1D1F]/90 backdrop-blur-md border border-white/15 p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-white">
                        {lang === 'ar' ? active.titleAr : active.titleEn}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        {lang === 'ar' ? active.summaryAr : active.summaryEn}
                      </p>
                    </div>
                  </div>

                  {/* Interactive widget tailored per stage */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                    {active.id === 'at-door' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setGateSimState(gateSimState === 'valid' ? 'duplicate' : 'valid')}
                          className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-1.5"
                        >
                          <WifiOff className="w-3.5 h-3.5 text-amber-300" />
                          {gateSimState === 'valid'
                            ? t('حالة المحاكاة: 200 دخول سليم (اضغط لتجربة التكرار)', 'State: 200 Valid (click for 409 Lock)')
                            : t('حالة المحاكاة: 409 مكرر — Gate B @ 10:14', 'State: 409 Anti-Passback Locked')}
                        </button>
                      </div>
                    ) : active.id === 'post-event' ? (
                      <button
                        type="button"
                        onClick={handleMintPreview}
                        className="h-8 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Award className="w-3.5 h-3.5" />
                        {t('إصدار شهادة تجريبية + بصمة SHA-256', 'Mint Verified SHA-256 Sample')}
                        {mintedCount > 0 ? <span className="font-mono tabular-nums">({mintedCount})</span> : null}
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>
                          {lang === 'ar' ? active.highlightsAr[0] : active.highlightsEn[0]}
                        </span>
                      </div>
                    )}

                    <Link
                      href={active.route}
                      className="h-8 px-3.5 rounded-lg text-xs font-extrabold text-white inline-flex items-center gap-1.5 transition hover:opacity-90"
                      style={{ background: accentColor }}
                    >
                      {lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}
                    </Link>
                  </div>
                </div>
              </div>

              {/* Scroll progress strip */}
              <div className="h-1 bg-white/10 w-full overflow-hidden">
                <motion.div
                  className="h-full origin-left"
                  style={{ scaleX: scrollYProgress, background: accentColor }}
                />
              </div>
            </div>
          </div>

          {/* Right scrollable chapters triggering visual swaps smoothly */}
          <div className="lg:col-span-5 space-y-6 pb-8">
            {CHAPTERS.map((chap, idx) => {
              const isCurrent = idx === activeIndex;
              const Icon =
                idx === 0
                  ? CreditCard
                  : idx === 1
                    ? QrCode
                    : idx === 2
                      ? Users
                      : idx === 3
                        ? Workflow
                        : Award;
              return (
                <div
                  key={chap.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  className={`min-h-[260px] rounded-2xl p-5 border transition cursor-pointer flex flex-col justify-between ${
                    isCurrent
                      ? 'bg-[#2C2C2E] border-rose-500/50 shadow-xl'
                      : 'bg-white/[0.03] border-white/10 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-mono font-bold text-rose-300 tabular-nums">
                        <Icon className="w-4 h-4" />
                        {chap.step}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400" dir="ltr">
                        {chap.route}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-white">
                      {lang === 'ar' ? chap.titleAr : chap.titleEn}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {lang === 'ar' ? chap.summaryAr : chap.summaryEn}
                    </p>
                  </div>

                  <ul className="mt-4 pt-3 border-t border-white/10 space-y-1.5">
                    {(lang === 'ar' ? chap.highlightsAr : chap.highlightsEn).map((bullet) => (
                      <li key={bullet} className="flex items-center gap-2 text-xs text-slate-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile / Tablet Responsive Cinema Card Switcher (Zero Overflow on 390px) */}
        <div className="lg:hidden space-y-4">
          <div className="rounded-3xl overflow-hidden border border-white/10 bg-[#1D1D1F] shadow-xl">
            <div className="relative h-56 sm:h-72">
              <img
                src={active.image}
                alt={lang === 'ar' ? active.imageAltAr : active.imageAltEn}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1D1D1F] via-transparent to-transparent" />
              <span
                className="absolute top-3 start-3 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-[#1D1D1F]/85 border border-white/15 tabular-nums"
                dir="ltr"
              >
                {active.step} / 05
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <h3 className="text-lg font-extrabold text-white">
                {lang === 'ar' ? active.titleAr : active.titleEn}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {lang === 'ar' ? active.summaryAr : active.summaryEn}
              </p>
              <ul className="space-y-1.5">
                {(lang === 'ar' ? active.highlightsAr : active.highlightsEn).map((bullet) => (
                  <li key={bullet} className="flex items-center gap-2 text-xs text-slate-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap gap-2">
                {active.id === 'post-event' ? (
                  <button
                    type="button"
                    onClick={handleMintPreview}
                    className="h-9 px-3.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('جرّب إصدار شهادة', 'Mint Sample Credential')}
                  </button>
                ) : null}
                <Link
                  href={active.route}
                  className="h-9 px-4 rounded-xl text-xs font-extrabold text-white inline-flex items-center gap-1.5"
                  style={{ background: accentColor }}
                >
                  {lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {CHAPTERS.map((chap, idx) => (
              <button
                key={chap.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`py-2 rounded-xl text-xs font-mono font-bold border transition ${
                  idx === activeIndex
                    ? 'text-white border-transparent'
                    : 'bg-white/[0.04] text-slate-300 border-white/10'
                }`}
                style={idx === activeIndex ? { background: accentColor } : undefined}
              >
                {chap.step}
              </button>
            ))}
          </div>
        </div>

        {/* Live Telemetry Summary Strip */}
        <div className="mt-8 grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-center gap-3">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-slate-200">
              {t('قفل ذري يمنع تمرير التذكرة مرتين بين البوابات', 'Atomic DB lock prevents multi-gate pass sharing')}
            </span>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-center gap-3">
            <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-slate-200">
              {t('تحديث لحظي لقاعة العرض والبوابات عبر Supabase Realtime', 'Real-time gate velocity & stage sync over Supabase Realtime')}
            </span>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-center gap-3">
            <Workflow className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-slate-200">
              {t('أحداث Outbox مشفرة مع إعادة محاولة تلقائية للويب هوكس', 'Encrypted Outbox events with automatic Dead-Letter replay')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
