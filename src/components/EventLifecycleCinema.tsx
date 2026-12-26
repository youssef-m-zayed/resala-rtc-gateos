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
  ClipboardList,
  CreditCard,
  Mic,
  QrCode,
  Radio,
  Sparkles,
  Store,
  WifiOff,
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
    id: 'warroom',
    step: '01',
    titleAr: 'مرحلة التحضير: الميزانية، المهام وتوزيع الفريق',
    titleEn: 'Phase 01: Planning, Vendor Budgets & Team Shifts',
    summaryAr:
      'يضع مدير الفعالية الميزانية وخطة اللجان في غرفة العمليات، ويربط كل متطوع بحسابه الشخصي ليتعرف على منطقته ومهامه وساعات ورديته قبل يوم الافتتاح.',
    summaryEn:
      'Directors map budgets, vendor contracts, and committee deliverables in the Command Room while every organizer receives an isolated /staff shift workspace.',
    image: '/images/team-warroom.jpg',
    imageAltAr: 'فريق إدارة الفعالية في غرفة العمليات يراجع المخططات والجدول الزمني',
    imageAltEn: 'Event operations team collaborating around floorplans and laptops',
    route: '/staff',
    routeLabelAr: 'افتح بوابة الفريق والورديات',
    routeLabelEn: 'Explore Team Workspace',
    telemetryTag: 'A-to-Z Prep · /staff',
    highlightsAr: ['جدول مهام مربوط باللجان والمالكين', 'تتبع المصروفات المخططة مقابل الفعلية', 'تحضير بادج كل منظم للطباعة PNG'],
    highlightsEn: ['Committee tasks mapped to owner accounts', 'Planned vs. actual vendor budget ledger', 'Printable staff lanyard badges'],
  },
  {
    id: 'ticketing',
    step: '02',
    titleAr: 'الإطلاق والتذاكر: الباقات، الأكواد وفحص InstaPay',
    titleEn: 'Phase 02: Paid Ticketing, Promo Codes & Receipt Review',
    summaryAr:
      'صفحة حجز أنيقة بهوية الفعالية مع باقات متعددة وأكواد خصم، ورفع إيصال الدفع لاعتماده وإصدار التذكرة تلقائياً عبر مجمع بريد ثلاثي المرسلين.',
    summaryEn:
      'Branded checkout supporting multi-tier pricing, promo codes, and InstaPay proof verification with automated 3-tier email ticket delivery.',
    image: '/images/chapter-1-tickets.jpg',
    imageAltAr: 'استلام وتسليم التذاكر الرقمية والشارات عند ردهة الاستقبال',
    imageAltEn: 'Organizer handing badge while scanning digital boarding pass',
    route: '/register',
    routeLabelAr: 'افتح بوابة التذاكر والحجز',
    routeLabelEn: 'Open Ticket Checkout',
    telemetryTag: 'Commerce · /register',
    highlightsAr: ['اعتماد إيصالات الدفع مع فاتورة فورية', 'قائمة انتظار تلقائية عند امتلاء المقاعد', 'تتبع مصادر فريق الـ PR تلقائياً'],
    highlightsEn: ['Receipt verification with instant ticket issue', 'Capacity-aware waitlist fallback', 'Built-in PR referral source tracking'],
  },
  {
    id: 'doors',
    step: '03',
    titleAr: 'على البوابات: إحاطة الطاقم والمسح الأوفلاين',
    titleEn: 'Phase 03: Crew Briefing & Offline Turnstile Scanning',
    summaryAr:
      'يمسح فريق البوابات تذاكر الضيوف بالكاميرا أو قارئ USB بدون تأثر بانقطاع الإنترنت بفضل IndexedDB مع رفض تكرار التذكرة لحظياً وحل البلاغات الميدانية.',
    summaryEn:
      'Field crews scan passes via camera or USB reader with zero downtime when Wi-Fi drops thanks to IndexedDB while atomic locks block duplicate entries.',
    image: '/images/crew-briefing.jpg',
    imageAltAr: 'طاقم البوابات يراجع خطة الأبواب بأجهزة التابلت في ردهة المؤتمر',
    imageAltEn: 'Uniformed field crew briefing with gate floorplan tablets in sunlit lobby',
    route: '/gate',
    routeLabelAr: 'استعرض وحدة البوابات',
    routeLabelEn: 'Open Door Console',
    telemetryTag: 'Offline Sync · /gate',
    highlightsAr: ['قفل ذري 409 يمنع استخدام التذكرة مرتين', 'تسجيل ضيوف اللحظة الأخيرة Walk-In فوراً', 'رفع بلاغات الطوارئ من /staff إلى غرفة العمليات'],
    highlightsEn: ['Atomic 409 collision lock stops shared passes', 'Instant Walk-In issuance + Undo rollback', 'Live incident escalation to Ops Room'],
  },
  {
    id: 'stage',
    step: '04',
    titleAr: 'الكواليس والمسرح: سلايدز المتحدثين والبروجكتور',
    titleEn: 'Phase 04: Backstage Production & Live Stage Q&A',
    summaryAr:
      'يرفع المتحدث عرضه ونبذته من رابطه الخاص /speaker/[token]، ويدير المنسق ترتيب الفقرات على المسرح بينما يصوّت الجمهور على الأسئلة للبروجكتور.',
    summaryEn:
      'Speakers submit slides cleanly via private portals while stage producers cue transitions and beam moderated audience questions onto the main projector.',
    image: '/images/stage-production.jpg',
    imageAltAr: 'مسؤول المسرح من الكواليس يتابع الشاشة والعداد الزمني أثناء الكلمة',
    imageAltEn: 'Backstage stage producer watching countdown timer during live keynote',
    route: '/live',
    routeLabelAr: 'ادخل قاعة التفاعل المباشر',
    routeLabelEn: 'Open Live Stage Q&A',
    telemetryTag: 'Backstage · /projector',
    highlightsAr: ['بوابة ذاتية للمتحدثين بدون حسابات معقدة', 'تتبع دخول وخروج الورش IN/OUT للساعات', 'شاشة بروجكتور نظيفة بدون إظهار أرقام حساسة'],
    highlightsEn: ['Zero-friction speaker slide & bio upload links', 'Workshop IN/OUT duration tracking', 'Clean realtime projector stage cues'],
  },
  {
    id: 'exhibitors',
    step: '05',
    titleAr: 'المعرض والرعاة: مسح الزوار وعائد الأجنحة',
    titleEn: 'Phase 05: Sponsor Booths & Accredited Networking',
    summaryAr:
      'كل شريك أو عارض يحصل على تطبيق /exhibitor لالتقاط بيانات المهتمين عند جناحه بتقييم من 5 نجوم وتصدير CSV، مع دليل تشبيك اختياري للحضور.',
    summaryEn:
      'Booth sponsors use /exhibitor on any phone to scan badges, score leads 1-5 stars, and export CSVs while attendees connect via opt-in networking.',
    image: '/images/vip-networking.jpg',
    imageAltAr: 'المشاركون والعارضون يتبادلون الشارات الرقمية في صالة المعرض المضيئة',
    imageAltEn: 'Attendees and exhibitors scanning badges in bright networking atrium',
    route: '/exhibitor',
    routeLabelAr: 'افتح تطبيق العارضين',
    routeLabelEn: 'Open Exhibitor App',
    telemetryTag: 'Lead ROI · /exhibitor',
    highlightsAr: ['ماسح عملاء فوري لكل جناح راعٍ', 'دليل /network اختياري بموافقة المشارك', 'ربط لحظي لنتائج المعرض بالتقرير النهائي'],
    highlightsEn: ['Mobile-first lead scoring at sponsor booths', 'Consent-gated /network attendee directory', 'Real-time footfall analytics in Admin'],
  },
  {
    id: 'closing',
    step: '06',
    titleAr: 'بعد الاختتام: الشهادات الموثقة وتقرير الإدارة',
    titleEn: 'Phase 06: Feedback, SHA-256 Credentials & Final Debrief',
    summaryAr:
      'يقيّم الحاضر الفعالية ليُفتح له رابط شهادته الموثقة بـ SHA-256 الجاهزة لـ LinkedIn، ويطبع المدير تقريراً شاملاً يغطي الحضور والـ PR والميزانية والدروس المستفادة.',
    summaryEn:
      'Confirmed attendees submit NPS feedback to unlock LinkedIn-ready SHA-256 certificates while directors print a full executive debrief report.',
    image: '/images/hero-stage.jpg',
    imageAltAr: 'القاعة الرئيسية للمؤتمر بعد نجاح الحدث وتوثيق النتائج',
    imageAltEn: 'Main auditorium representing audited post-event credentials and executive BI',
    route: '/verify',
    routeLabelAr: 'افتح بوابة التحقق والاعتماد',
    routeLabelEn: 'Verify Credentials',
    telemetryTag: 'Audited Exit · /verify',
    highlightsAr: ['تحقق علني بالبصمة وإلغاء/استعادة فورية', 'بطاقة «أنا حاضر!» للمشاركة دون تعريض QR الدخول', 'تقرير PDF تنفيذي شامل لمدير المؤسسة'],
    highlightsEn: ['Public SHA-256 verify + Revoke/Restore control', 'QR-safe attendance share card for social posts', 'Executive print-ready /admin/report summary'],
  },
];

export function EventLifecycleCinema({ accentColor = '#0071E3' }: { accentColor?: string }) {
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
          { rotateX: 5, scale: 0.97 },
          { rotateX: 0, scale: 1, ease: 'power1.out', duration: 0.3 }
        )
          .to(stage3dRef.current, { rotateY: 1.5, scale: 1.005, ease: 'none', duration: 0.4 })
          .to(stage3dRef.current, { rotateY: 0, rotateX: 0, scale: 0.995, ease: 'power1.out', duration: 0.3 });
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
        colors: [accentColor, '#10B981', '#F59E0B', '#FFFFFF'],
      });
    }
  };

  const active = CHAPTERS[activeIndex];
  const icons = [ClipboardList, CreditCard, QrCode, Mic, Store, Award];

  return (
    <section id="lifecycle-cinema" className="relative bg-black text-white">
      {/* Desktop Apple-Style Sticky GSAP ScrollTrigger 3D Journey */}
      <div ref={pinSectionRef} className="hidden lg:block min-h-[300vh] relative max-w-7xl mx-auto px-6 py-14">
        <div className="sticky top-[72px] flex flex-col justify-center min-h-[calc(100vh-96px)]">
          <div className="flex items-end justify-between gap-6 mb-7">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-3xl xl:text-4xl font-bold tracking-tight text-white">
                {t('رحلة التشغيل الكاملة من الفكرة حتى تقرير الإغلاق', 'From idea and budget to final executive report')}
              </h2>
              <p className="text-sm text-zinc-400">
                {t(
                  'مرّر لأسفل للانتقال بين المراحل الست كما يراها فريق العمل والجمهور على أرض الواقع.',
                  'Scroll smoothly through all six phases of a live conference run.'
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
                    className={`h-8 px-3 rounded-full text-xs font-mono font-semibold tabular-nums transition ${
                      selected
                        ? 'text-white'
                        : 'bg-white/[0.08] text-zinc-300 hover:bg-white/[0.15]'
                    }`}
                    style={selected ? { background: accentColor } : undefined}
                  >
                    {chap.step}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ perspective: '1400px' }}>
            <div
              ref={stage3dRef}
              style={{ transformStyle: 'preserve-3d' }}
              className="grid grid-cols-12 gap-6 rounded-2xl bg-[#1D1D1F] p-5 shadow-2xl"
            >
              {/* Crisp Photography Stage (7 cols) */}
              <div className="col-span-7 relative h-[460px] rounded-xl overflow-hidden bg-black">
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />

                <div className="absolute top-3.5 inset-x-3.5 flex items-center justify-between gap-2">
                  <span
                    className="px-3 py-1 rounded-full text-[11px] font-mono font-semibold bg-black/70 backdrop-blur-md text-white tabular-nums"
                    dir="ltr"
                  >
                    STAGE {active.step} / 06
                  </span>
                  <span
                    className="px-3 py-1 rounded-full text-[11px] font-mono bg-black/70 backdrop-blur-md text-zinc-200"
                    dir="ltr"
                  >
                    {active.telemetryTag}
                  </span>
                </div>

                <div className="absolute bottom-3.5 inset-x-3.5 rounded-xl bg-black/75 backdrop-blur-xl border border-white/10 px-4 py-3 flex items-center justify-between gap-3">
                  {active.id === 'doors' ? (
                    <button
                      type="button"
                      onClick={() => setDoorSimValid((v) => !v)}
                      className="h-8 px-3 rounded-full bg-white/15 hover:bg-white/25 text-xs font-medium flex items-center gap-2 text-white"
                    >
                      <WifiOff className="w-3.5 h-3.5" />
                      {doorSimValid
                        ? t('محاكاة: دخول معتمد 200 (اضغط لتجربة التكرار)', 'Sim: 200 Valid (click for 409)')
                        : t('محاكاة: رفض تكرار 409 — البوابة B', 'Sim: 409 Anti-Passback Blocked')}
                    </button>
                  ) : active.id === 'closing' ? (
                    <button
                      type="button"
                      onClick={triggerMintConfetti}
                      className="h-8 px-3 rounded-full bg-emerald-600/80 hover:bg-emerald-600 text-white text-xs font-medium flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {t('تجربة إصدار شهادة رسمية', 'Mint Sample Credential')}
                      {mintCount > 0 ? <span className="font-mono tabular-nums">({mintCount})</span> : null}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-zinc-200 truncate">
                      <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">{lang === 'ar' ? active.highlightsAr[0] : active.highlightsEn[0]}</span>
                    </div>
                  )}

                  <Link
                    href={active.route}
                    className="h-8 px-4 rounded-full text-xs font-medium text-white inline-flex items-center gap-1.5 shrink-0 transition hover:opacity-90"
                    style={{ background: accentColor }}
                  >
                    {lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* A-to-Z Rail (5 cols) */}
              <div className="col-span-5 flex flex-col justify-between gap-2 py-0.5">
                <div className="space-y-1.5">
                  {CHAPTERS.map((chap, idx) => {
                    const Icon = icons[idx];
                    const current = idx === activeIndex;
                    return (
                      <button
                        key={chap.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`w-full text-start p-3 rounded-xl transition ${
                          current ? 'bg-[#2C2C2E]' : 'opacity-65 hover:opacity-100 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                            <Icon className="w-3.5 h-3.5 text-[#0071E3] shrink-0" />
                            {lang === 'ar' ? chap.titleAr : chap.titleEn}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-400 tabular-nums">{chap.step}</span>
                        </div>
                        {current ? (
                          <div className="space-y-2 mt-2">
                            <p className="text-xs text-zinc-300 leading-relaxed">
                              {lang === 'ar' ? chap.summaryAr : chap.summaryEn}
                            </p>
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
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

                <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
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

      {/* Mobile Stage Card Deck (Zero Horizontal Overflow) */}
      <div className="lg:hidden py-12 px-4 max-w-2xl mx-auto space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            {t('مسار الحدث الكامل A–Z', 'Complete A-to-Z Event Run')}
          </h2>
          <p className="text-xs text-zinc-400">
            {t('اختر أي مرحلة لمعاينة عمل الفريق والنظام الميداني.', 'Select a phase to inspect field execution.')}
          </p>
        </div>

        <div className="rounded-2xl overflow-hidden bg-[#1D1D1F]">
          <div className="relative h-56">
            <img
              src={active.image}
              alt={lang === 'ar' ? active.imageAltAr : active.imageAltEn}
              className="w-full h-full object-cover"
            />
            <span
              className="absolute top-3 start-3 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-black/75 text-white tabular-nums"
              dir="ltr"
            >
              {active.step} / 06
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
              {active.id === 'closing' ? (
                <button
                  type="button"
                  onClick={triggerMintConfetti}
                  className="h-9 px-3 rounded-full bg-emerald-600/80 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t('عينة شهادة', 'Mint Sample')}
                </button>
              ) : null}
              <Link
                href={active.route}
                className="h-9 px-4 rounded-full text-xs font-medium text-white inline-flex items-center gap-1.5"
                style={{ background: accentColor }}
              >
                {lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}
              </Link>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {CHAPTERS.map((chap, idx) => (
            <button
              key={chap.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`py-2 rounded-full text-xs font-mono font-semibold transition ${
                idx === activeIndex ? 'text-white' : 'bg-[#1D1D1F] text-zinc-400'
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
