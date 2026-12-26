'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowUpRight, Award, ClipboardList, Mic, QrCode, Sparkles } from 'lucide-react';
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
  route: string;
  routeLabelAr: string;
  routeLabelEn: string;
}

const CHAPTERS: StageChapter[] = [
  {
    id: 'prep',
    step: '01',
    titleAr: 'التخطيط والميزانية والورديات',
    titleEn: 'Planning, Budgets & Staff Shifts',
    summaryAr: 'إدارة الميزانية والموردين وتوزيع مهام اللجان والورديات قبل فتح الأبواب بوضوح تام.',
    summaryEn: 'Assign committee tasks, monitor planned vs. actual vendor spend, and verify crew shifts before doors open.',
    image: '/images/team-warroom.jpg',
    route: '/staff',
    routeLabelAr: 'بوابة الفريق',
    routeLabelEn: 'Staff Workspace',
  },
  {
    id: 'doors',
    step: '02',
    titleAr: 'التذاكر والبوابات الأوفلاين',
    titleEn: 'Paid Checkout & Signal-Safe Doors',
    summaryAr: 'اعتماد الإيصالات وإصدار تذاكر موقّعة مع مسح بوابات يعمل بدون إنترنت ويمنع التكرار ذرياً.',
    summaryEn: 'Verify receipts into signed boarding passes and run zero-drop offline turnstile scanning with 409 lock.',
    image: '/images/crew-briefing.jpg',
    route: '/gate',
    routeLabelAr: 'وحدة البوابات',
    routeLabelEn: 'Gate Console',
  },
  {
    id: 'stage',
    step: '03',
    titleAr: 'المتحدثون والكواليس والبروجكتور',
    titleEn: 'Speakers, Backstage & Live Stage',
    summaryAr: 'روابط ذاتية لرفع عروض المتحدثين وتصويت أسئلة الجمهور مباشرة إلى شاشة القاعة.',
    summaryEn: 'Self-service speaker slide decks synced seamlessly with backstage cues and live auditorium Q&A.',
    image: '/images/stage-production.jpg',
    route: '/projector',
    routeLabelAr: 'شاشة العرض',
    routeLabelEn: 'Live Projector',
  },
  {
    id: 'exit',
    step: '04',
    titleAr: 'المعرض والشهادات وتقرير الإغلاق',
    titleEn: 'Sponsor ROI, Credentials & Debrief',
    summaryAr: 'تقييم عملاء الأجنحة، ساعات اعتماد الورش، شهادات SHA-256 لـ LinkedIn، وتقرير الإدارة الختامي.',
    summaryEn: 'Exhibitor lead capture, workshop credit hours, LinkedIn-verified certificates, and executive print reports.',
    image: '/images/vip-networking.jpg',
    route: '/verify',
    routeLabelAr: 'التحقق والشهادات',
    routeLabelEn: 'Verify Certs',
  },
];

export function EventLifecycleCinema({ accentColor = '#0071E3' }: { accentColor?: string }) {
  const { lang, t } = usePreferences();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useGSAP(
    () => {
      if (!trackRef.current || !stageRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        gsap.to(stageRef.current, {
          scale: 1.01,
          ease: 'none',
          scrollTrigger: {
            trigger: trackRef.current,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.6,
            onUpdate: (self) => {
              const idx = Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor(self.progress * CHAPTERS.length)));
              setActiveIndex((prev) => (prev === idx ? prev : idx));
            },
          },
        });
      });
      return () => mm.revert();
    },
    { scope: trackRef }
  );

  const mintSample = async () => {
    if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const { default: confetti } = await import('canvas-confetti');
      void confetti({ particleCount: 48, spread: 60, origin: { y: 0.7 }, colors: [accentColor, '#10B981', '#FFFFFF'] });
    }
  };

  const active = CHAPTERS[activeIndex];
  const icons = [ClipboardList, QrCode, Mic, Award];

  return (
    <section id="lifecycle-cinema" className="bg-[#111113] text-white">
      {/* Desktop Sticky 4-Act Documentary Cinema */}
      <div ref={trackRef} className="hidden lg:block min-h-[240vh] relative max-w-6xl mx-auto px-6 py-16">
        <div className="sticky top-[76px] flex flex-col justify-center min-h-[calc(100vh-110px)] space-y-6">
          <div className="flex items-end justify-between gap-6">
            <h2 className="text-3xl font-bold tracking-tight">
              {t('من غرفة التخطيط إلى لحظة الاختتام', 'Four field phases, one continuous rhythm')}
            </h2>
            <div className="flex items-center gap-1.5">
              {CHAPTERS.map((chap, idx) => (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`h-8 px-3 rounded-full text-xs font-mono font-semibold tabular transition ${
                    idx === activeIndex ? 'text-white' : 'bg-white/10 text-zinc-300 hover:bg-white/20'
                  }`}
                  style={idx === activeIndex ? { background: accentColor } : undefined}
                >
                  {chap.step}
                </button>
              ))}
            </div>
          </div>

          <div ref={stageRef} className="grid grid-cols-12 gap-6 items-center">
            <div className="col-span-8 relative h-[430px] rounded-2xl overflow-hidden bg-black">
              {CHAPTERS.map((chap, idx) => (
                <img
                  key={chap.id}
                  src={chap.image}
                  alt={lang === 'ar' ? chap.titleAr : chap.titleEn}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
                    idx === activeIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-4 inset-x-4 flex items-center justify-between gap-3">
                <span className="px-3 py-1 rounded-full text-xs font-mono bg-black/65 backdrop-blur-md tabular" dir="ltr">
                  {active.step} / 04
                </span>
                <div className="flex items-center gap-2">
                  {active.id === 'exit' ? (
                    <button
                      type="button"
                      onClick={mintSample}
                      className="h-8 px-3.5 rounded-full bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {t('تجربة شهادة', 'Sample Cert')}
                    </button>
                  ) : null}
                  <Link
                    href={active.route}
                    className="h-8 px-4 rounded-full text-xs font-medium text-white inline-flex items-center gap-1.5"
                    style={{ background: accentColor }}
                  >
                    {lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="col-span-4 space-y-2">
              {CHAPTERS.map((chap, idx) => {
                const Icon = icons[idx];
                const current = idx === activeIndex;
                return (
                  <button
                    key={chap.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`w-full text-start p-4 rounded-xl transition ${
                      current ? 'bg-white/[0.08]' : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Icon className="w-4 h-4 text-[#0071E3] shrink-0" />
                      <span>{lang === 'ar' ? chap.titleAr : chap.titleEn}</span>
                    </div>
                    {current ? (
                      <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                        {lang === 'ar' ? chap.summaryAr : chap.summaryEn}
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Clean 4-Step Deck */}
      <div className="lg:hidden py-14 px-4 max-w-xl mx-auto space-y-4">
        <h2 className="text-2xl font-bold">{t('من التخطيط إلى الاختتام', 'Four Field Phases')}</h2>
        <div className="rounded-2xl overflow-hidden bg-white/[0.06]">
          <img src={active.image} alt={lang === 'ar' ? active.titleAr : active.titleEn} className="w-full h-52 object-cover" />
          <div className="p-4 space-y-2.5">
            <h3 className="font-bold text-base">{lang === 'ar' ? active.titleAr : active.titleEn}</h3>
            <p className="text-xs text-zinc-300 leading-relaxed">{lang === 'ar' ? active.summaryAr : active.summaryEn}</p>
            <Link
              href={active.route}
              className="h-9 px-4 rounded-full text-xs font-medium text-white inline-flex items-center gap-1.5"
              style={{ background: accentColor }}
            >
              {lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {CHAPTERS.map((chap, idx) => (
            <button
              key={chap.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`py-2 rounded-full text-xs font-mono font-semibold ${
                idx === activeIndex ? 'text-white' : 'bg-white/10 text-zinc-300'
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
