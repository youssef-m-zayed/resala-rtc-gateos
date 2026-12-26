'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import confetti from 'canvas-confetti';
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  CreditCard,
  QrCode,
  Radio,
  Sparkles,
  Users,
  WifiOff,
  Workflow,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

gsap.registerPlugin(useGSAP, ScrollTrigger);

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
  telemetryTag: string;
  highlightsAr: string[];
  highlightsEn: string[];
}

const CHAPTERS: StageChapter[] = [
  {
    id: 'pre-event',
    step: '01',
    titleAr: 'التسجيل والباقات المدفوعة ومراجعة الإيصالات',
    titleEn: 'Pre-Event Commerce & Receipt Verification',
    summaryAr:
      'يختار الضيف فئة تذكرته، يطبّق كود الخصم لحظياً، ويرفع إيصال InstaPay أو Vodafone Cash. فور اعتماد الإدارة تصدر تذكرة HMAC-SHA256 مع تتبع كامل لروابط فريق الـ PR.',
    summaryEn:
      'Guests pick ticket tiers, apply live promo codes, and attach InstaPay or Vodafone Cash proof. Admin approval issues a signed HMAC-SHA256 boarding pass with full PR attribution.',
    image: '/images/chapter-1-tickets.jpg',
    imageAltAr: 'تسليم التذاكر الرقمية في ردهة الفعالية',
    imageAltEn: 'Registration lounge scanning digital pass and issuing badge',
    route: '/register',
    routeLabelAr: 'افتح بوابة التسجيل والدفع',
    routeLabelEn: 'Launch Checkout Flow',
    telemetryTag: 'order.paid · HMAC-SHA256',
    highlightsAr: ['اعتماد إيصالات InstaPay وPaymob وStripe', 'تذكرة PNG عالية الدقة مع ملف تقويم ICS', 'تحويل تلقائي لقائمة الانتظار عند اكتمال القاعة'],
    highlightsEn: ['InstaPay, Vodafone Cash & webhook reconciliation', 'High-DPI PNG pass + downloadable .ics calendar entry', 'Automatic capacity waitlist protection'],
  },
  {
    id: 'at-door',
    step: '02',
    titleAr: 'البوابة الذكية أوفلاين وقفل منع التكرار الذري',
    titleEn: 'Offline-First Gate & Atomic Anti-Passback',
    summaryAr:
      'تمسح البوابات بالكاميرا أو قارئ الباركود بسرعة فائقة. عند سقوط الواي فاي في القاعة، تُخزّن المسحات في IndexedDB وتُرفع تلقائياً لاحقاً مع منع تكرار التذكرة بـ PostgreSQL Lock.',
    summaryEn:
      'Crew scan tickets via camera or USB scanner in milliseconds. When venue Wi-Fi drops, IndexedDB stores every scan locally and reconciles automatically while atomic DB locks stop duplicate entry.',
    image: '/images/chapter-2-gate.jpg',
    imageAltAr: 'فريق البوابات يمسح رموز التذاكر عبر التابلت عند البوابات',
    imageAltEn: 'Door crew scanning smartphone QR tickets at conference gates',
    route: '/gate',
    routeLabelAr: 'جرّب وحدة مسح البوابات',
    routeLabelEn: 'Open Gate Console',
    telemetryTag: 'indexedDB.sync · 409 Lock',
    highlightsAr: ['استمرارية كاملة في القاعات المغلقة بدون إنترنت', 'رفض التكرار مع كشف وقت وبوابة أول دخول', 'إصدار Walk-In للضيوف عند الباب + تراجع سريع'],
    highlightsEn: ['100% continuity inside signal-dead halls via IndexedDB', 'Instant 409 collision alert showing first scan gate & time', 'Walk-in desk registration with one-click Undo'],
  },
  {
    id: 'inside-hall',
    step: '03',
    titleAr: 'داخل القاعة: الجلسات وساعات الاعتماد وتفاعل المسرح',
    titleEn: 'Inside Hall: Workshop IN/OUT Hours & Stage Q&A',
    summaryAr:
      'مسح دخول وخروج كل ورشة عمل للتحقق من صلاحية الباقة وحساب ساعات الاعتماد تلقائياً، بالتزامن مع تصويت أسئلة الجمهور وبثها مباشرة على شاشة البروجكتور.',
    summaryEn:
      'Scan attendees IN/OUT of workshops to verify tier eligibility and compute official accreditation hours while live upvoted audience questions beam directly to the keynote projector.',
    image: '/images/chapter-3-hall.jpg',
    imageAltAr: 'جمهور المؤتمر داخل القاعة الرئيسية أمام الشاشة العملاقة',
    imageAltEn: 'Packed keynote auditorium facing giant telemetry waveform screen',
    route: '/live',
    routeLabelAr: 'ادخل قاعة التفاعل والأسئلة',
    routeLabelEn: 'Open Live Stage Feed',
    telemetryTag: 'session.inout · CME/CPD',
    highlightsAr: ['احتساب صافي ساعات الاعتماد IN/OUT لكل ورشة', 'بوابة العارضين الخاصة بالرعاة لتقييم الزوار', 'بث إعلانات القاعة وأسئلة الجمهور عبر Supabase Realtime'],
    highlightsEn: ['Exact IN/OUT duration calculation for CME/CPD credits', 'Dedicated Exhibitor Booth scanner with 1-5 lead rating', 'Zero-latency Supabase Realtime projector synchronization'],
  },
  {
    id: 'under-hood',
    step: '04',
    titleAr: 'تحت الغطاء: ناقل الأحداث والموصلات المشفرة وأجنحة الرعاة',
    titleEn: 'Under the Hood: Event Bus, Connectors & Exhibitors',
    summaryAr:
      'كل حدث يكتب في طابور Outbox مؤمّن داخل قاعدة البيانات لتشغيل قواعد الأتمتة المشفرة AES-256-GCM إلى Telegram وNotion وGoogle Sheets ومجمّع البريد متعدد المرسلين.',
    summaryEn:
      'Every door scan, payment, or incident writes to a PostgreSQL Outbox with Dead-Letter retry, executing AES-256-GCM encrypted workflows across Telegram, Notion, Sheets, and Round-Robin SMTP.',
    image: '/images/chapter-4-booth.jpg',
    imageAltAr: 'مسح بطاقة زائر عند جناح أحد الرعاة في المعرض',
    imageAltEn: 'Exhibitor scanning attendee badge at dark sponsor booth',
    route: '/exhibitor',
    routeLabelAr: 'استعرض بوابة العارضين والأتمتة',
    routeLabelEn: 'Open Exhibitor Scanner',
    telemetryTag: 'outbox.dlq · AES-256-GCM',
    highlightsAr: ['طابور Outbox موثوق مع إعادة تشغيل الفاشل بضغطة واحدة', 'تشفير AES-256-GCM لمفاتيح Telegram وNotion', 'توزيع ذكي على 3 مستويات بريد بدون توقف الحملات'],
    highlightsEn: ['Transactional domain_events + Dead-Letter replay inspector', 'AES-256-GCM encrypted third-party connector secrets', '3-tier Round-Robin SMTP/Resend sender pool routing'],
  },
  {
    id: 'post-event',
    step: '05',
    titleAr: 'بعد الاختتام: شهادات SHA-256 وتقرير تنفيذي قابل للطباعة',
    titleEn: 'Post-Event: SHA-256 Credentials & Executive Report',
    summaryAr:
      'تُفتح الشهادة الموثقة تلقائياً للحاضرين بعد تقييم الفعالية، جاهزة للإضافة إلى LinkedIn بضغطة واحدة مع التحقق العلني وإلغاء التوثيق الفوري وتقرير PDF لمدير الفعالية.',
    summaryEn:
      'Confirmed attendees unlock SHA-256 official 1200x850 PNG credentials upon feedback submission with one-click LinkedIn export, public revoke control, and an executive print-ready BI report.',
    image: '/images/hero-stage.jpg',
    imageAltAr: 'قاعة المؤتمر والنتائج الختامية والتقارير',
    imageAltEn: 'Summit stage representing verified post-event credentials and executive BI',
    route: '/verify',
    routeLabelAr: 'افتح بوابة التحقق العلني',
    routeLabelEn: 'Open Credential Verify',
    telemetryTag: 'sha256.signed · BI PDF',
    highlightsAr: ['تحقق علني بالبصمة الرقمية + إلغاء واستعادة فورية', 'بطاقة «أنا حاضر!» آمنة للمشاركة بدون QR التذكرة', 'تقرير تنفيذي شامل للإيرادات والـ PR والـ NPS والميزانية'],
    highlightsEn: ['Public SHA-256 credential ledger with instant Revoke toggle', 'Shareable 1080x1080 attendance brag card omitting ticket QR', 'Print-ready BI report for revenue, attribution, NPS & ops'],
  },
];

export function EventLifecycleCinema({ accentColor = '#4F46E5' }: { accentColor?: string }) {
  const { lang, t } = usePreferences();
  const pinSectionRef = useRef<HTMLDivElement | null>(null);
  const stage3dRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [doorSimValid, setDoorSimValid] = useState(true);
  const [mintCount, setMintCount] = useState(0);

  useGSAP(
    () => {
      if (!pinSectionRef.current || !stage3dRef.current) return;
      const mm = gsap.matchMedia();

      mm.add('(min-width: 1024px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: pinSectionRef.current,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.6,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const idx = Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor(self.progress * CHAPTERS.length)));
              setActiveIndex((prev) => (prev === idx ? prev : idx));
              if (progressBarRef.current) {
                progressBarRef.current.style.transform = `scaleX(${Math.max(0.05, self.progress)})`;
              }
            },
          },
        });

        tl.fromTo(
          stage3dRef.current,
          { rotateX: 7, rotateY: -3, scale: 0.96 },
          { rotateX: 0, rotateY: 0, scale: 1, ease: 'power1.out', duration: 0.3 }
        )
          .to(stage3dRef.current, { rotateY: 2.5, rotateX: -1.5, scale: 1.01, ease: 'none', duration: 0.4 })
          .to(stage3dRef.current, { rotateY: 0, rotateX: 0, scale: 0.99, ease: 'power1.out', duration: 0.3 });
      });

      return () => mm.revert();
    },
    { scope: pinSectionRef }
  );

  const triggerMintConfetti = () => {
    setMintCount((c) => c + 1);
    if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void confetti({
        particleCount: 52,
        spread: 64,
        origin: { y: 0.7 },
        colors: [accentColor, '#06B6D4', '#10B981', '#F59E0B'],
      });
    }
  };

  const active = CHAPTERS[activeIndex];
  const icons = [CreditCard, QrCode, Users, Workflow, Award];

  return (
    <section
      id="lifecycle-cinema"
      className="relative bg-[#050507] text-white border-y border-white/[0.08]"
    >
      {/* Desktop Sticky + GSAP ScrollTrigger Scrub 3D Stage */}
      <div ref={pinSectionRef} className="hidden lg:block min-h-[280vh] relative max-w-7xl mx-auto px-6 py-12">
        <div className="sticky top-[72px] flex flex-col justify-center min-h-[calc(100vh-96px)]">
        <div className="flex items-end justify-between gap-6 mb-6">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-3xl xl:text-4xl font-bold tracking-tight text-white">
              {t('من لحظة الحجز حتى الشهادة، كل مرحلة تدفع الأخرى بسلاسة', 'Watch a single attendee move across five live stages')}
            </h2>
            <p className="text-sm text-zinc-400">
              {t(
                'استمر بالتمرير للدخول في المراحل المتتابعة بتحكم ثلاثي الأبعاد، أو اختر أي مرحلة للمعاينة الفورية.',
                'Scroll to glide through the 3D venue stage or select any stage directly to inspect live telemetry.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {CHAPTERS.map((chap, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`h-8 px-3 rounded-lg text-xs font-mono font-semibold tabular-nums transition border ${
                    selected
                      ? 'text-white border-transparent shadow-md'
                      : 'bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-white hover:border-white/20'
                  }`}
                  style={selected ? { background: accentColor } : undefined}
                >
                  {chap.step}
                </button>
              );
            })}
          </div>
        </div>

        {/* Perspective 3D Frame */}
        <div style={{ perspective: '1400px' }}>
          <div
            ref={stage3dRef}
            style={{ transformStyle: 'preserve-3d' }}
            className="grid grid-cols-12 gap-6 rounded-2xl border border-white/[0.1] bg-[#090B10] p-4 shadow-2xl"
          >
            {/* Left Stage Viewport (7 cols) — Real Photography + Clean Corner Telemetry HUD */}
            <div className="col-span-7 relative h-[460px] rounded-xl overflow-hidden bg-black border border-white/[0.08]">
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
              <div className="absolute inset-0 bg-gradient-to-t from-[#050507]/90 via-transparent to-[#050507]/40" />

              {/* Top Telemetry Chips */}
              <div className="absolute top-3.5 inset-x-3.5 flex items-center justify-between gap-2">
                <span
                  className="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-[#050507]/85 backdrop-blur-md border border-white/15 text-zinc-200 tabular-nums"
                  dir="ltr"
                >
                  STAGE {active.step} / 05
                </span>
                <span
                  className="px-2.5 py-1 rounded-md text-[11px] font-mono text-cyan-300 bg-[#050507]/85 backdrop-blur-md border border-cyan-500/25"
                  dir="ltr"
                >
                  {active.telemetryTag}
                </span>
              </div>

              {/* Minimal Bottom Action HUD (doesn't cover center of photography!) */}
              <div className="absolute bottom-3.5 inset-x-3.5 rounded-xl bg-[#050507]/85 backdrop-blur-xl border border-white/[0.12] px-4 py-3 flex items-center justify-between gap-3">
                {active.id === 'at-door' ? (
                  <button
                    type="button"
                    onClick={() => setDoorSimValid((v) => !v)}
                    className="h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold flex items-center gap-2 text-zinc-100"
                  >
                    <WifiOff className="w-3.5 h-3.5 text-cyan-300" />
                    {doorSimValid
                      ? t('المحاكاة: 200 دخول معتمد (اضغط لمحاكاة 409)', 'Sim: 200 Authorized (click for 409)')
                      : t('المحاكاة: 409 مكرر — قفل بوابة B', 'Sim: 409 Anti-Passback Triggered')}
                  </button>
                ) : active.id === 'post-event' ? (
                  <button
                    type="button"
                    onClick={triggerMintConfetti}
                    className="h-8 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('إصدار عينة شهادة SHA-256', 'Mint Sample Credential')}
                    {mintCount > 0 ? <span className="font-mono tabular-nums">({mintCount})</span> : null}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-zinc-300 truncate">
                    <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{lang === 'ar' ? active.highlightsAr[0] : active.highlightsEn[0]}</span>
                  </div>
                )}

                <Link
                  href={active.route}
                  className="h-8 px-3.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 transition hover:opacity-90"
                  style={{ background: accentColor }}
                >
                  {lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Interactive Rail + Stage Copy (5 cols) */}
            <div className="col-span-5 flex flex-col justify-between gap-3 py-1">
              <div className="space-y-2">
                {CHAPTERS.map((chap, idx) => {
                  const Icon = icons[idx];
                  const current = idx === activeIndex;
                  return (
                    <button
                      key={chap.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`w-full text-start p-3.5 rounded-xl border transition ${
                        current
                          ? 'bg-white/[0.06] border-indigo-500/50'
                          : 'bg-transparent border-white/[0.05] opacity-65 hover:opacity-100 hover:bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                          <Icon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          {lang === 'ar' ? chap.titleAr : chap.titleEn}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400 tabular-nums">{chap.step}</span>
                      </div>
                      {current ? (
                        <div className="space-y-2 mt-2">
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {lang === 'ar' ? chap.summaryAr : chap.summaryEn}
                          </p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                            {(lang === 'ar' ? chap.highlightsAr : chap.highlightsEn).map((bullet) => (
                              <span key={bullet} className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300">
                                <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                                {bullet}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* GSAP Scroll Progress Strip */}
              <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  ref={progressBarRef}
                  className="h-full origin-left transition-transform duration-150"
                  style={{ width: '100%', transform: `scaleX(${(activeIndex + 1) / CHAPTERS.length})`, background: accentColor }}
                />
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Mobile & Tablet Interactive Tactile Deck (Zero Horizontal Overflow) */}
      <div className="lg:hidden py-10 px-4 max-w-2xl mx-auto space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            {t('من لحظة الحجز حتى الشهادة', 'Five Connected Event Stages')}
          </h2>
          <p className="text-xs text-zinc-400">
            {t('اختر المرحلة لمعاينة تجربة الحدث والنظام الميداني.', 'Switch stage to inspect venue execution.')}
          </p>
        </div>

        <div className="rounded-2xl overflow-hidden border border-white/[0.1] bg-[#090B10]">
          <div className="relative h-56">
            <img
              src={active.image}
              alt={lang === 'ar' ? active.imageAltAr : active.imageAltEn}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-transparent to-transparent" />
            <span
              className="absolute top-3 start-3 px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold bg-[#050507]/85 border border-white/15 tabular-nums"
              dir="ltr"
            >
              {active.step} / 05
            </span>
          </div>

          <div className="p-4 space-y-3">
            <h3 className="text-base font-bold text-white">
              {lang === 'ar' ? active.titleAr : active.titleEn}
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {lang === 'ar' ? active.summaryAr : active.summaryEn}
            </p>
            <ul className="space-y-1.5">
              {(lang === 'ar' ? active.highlightsAr : active.highlightsEn).map((bullet) => (
                <li key={bullet} className="flex items-center gap-2 text-xs text-zinc-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2 flex flex-wrap gap-2">
              {active.id === 'post-event' ? (
                <button
                  type="button"
                  onClick={triggerMintConfetti}
                  className="h-9 px-3 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t('إصدار عينة شهادة', 'Mint Sample')}
                </button>
              ) : null}
              <Link
                href={active.route}
                className="h-9 px-4 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5"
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
              className={`py-2 rounded-lg text-xs font-mono font-semibold border transition ${
                idx === activeIndex
                  ? 'text-white border-transparent'
                  : 'bg-white/[0.04] text-zinc-400 border-white/[0.08]'
              }`}
              style={idx === activeIndex ? { background: accentColor } : undefined}
            >
              {chap.step}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
