'use client';

import { useState } from 'react';
import { Check, ShieldAlert, X } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface EngineeringLayer {
  id: string;
  titleAr: string;
  titleEn: string;
  whyHardAr: string;
  whyHardEn: string;
  diyFailAr: string;
  diyFailEn: string;
}

const INVARIANTS: EngineeringLayer[] = [
  {
    id: 'rls',
    titleAr: '1. عزل 22 جدولاً بـ PostgreSQL RLS لكل منظمة',
    titleEn: '1. 22-Table Multi-Tenant PostgreSQL RLS Isolation',
    whyHardAr: 'كل منظمة لها بياناتها، مرسلو بريدها، موظفوها، وأكوادها المالية معزولة برمجياً على مستوى محرك قاعدة البيانات نفسه.',
    whyHardEn: 'Every organization gets isolated tables, scoped staff PINs, financial ledgers, and sender keys enforced inside PostgreSQL.',
    diyFailAr: 'النسخ السريع يجمع المسجلين في جدول واحد بلا عزل أو صلاحيات أدوار حقيقية.',
    diyFailEn: 'Weekend clones dump everyone into one flat sheet without tenant boundaries or RBAC.',
  },
  {
    id: 'offline-sync',
    titleAr: '2. بوابات IndexedDB أوفلاين + قفل 409 الذري',
    titleEn: '2. Offline IndexedDB Sync + Atomic 409 Collision Lock',
    whyHardAr: 'حفظ محلي عند انقطاع الشبكة + مزامنة دفعات لاحقاً + منع دخول نفس التذكرة من بوابتين في نفس الثانية بقفل ذري.',
    whyHardEn: 'Stores door scans locally during Wi-Fi blackouts, reconciles asynchronously, and blocks concurrent two-door reuse.',
    diyFailAr: 'مكتبات QR البسيطة تتوقف عند سقوط الإنترنت وتسمح بدخول نفس الصورة عشرات المرات.',
    diyFailEn: 'Simple QR scripts freeze without internet and fail when two doors scan one screenshot simultaneously.',
  },
  {
    id: 'sessions',
    titleAr: '3. محرك دخول وخروج الورش IN/OUT وساعات الاعتماد',
    titleEn: '3. Workshop IN/OUT Tracking & Accredited Hours Engine',
    whyHardAr: 'فحص صلاحية الباقة لكل قاعة، تسجيل دخول وخروج كل متدرب، ودمج صافي الساعات المعتمدة تلقائياً في شهادة SHA-256.',
    whyHardEn: 'Validates ticket tier eligibility per room, logs IN/OUT pairs, and stamps net CME hours into SHA-256 certificates.',
    diyFailAr: 'الفورمات العادية تكتفي بتسجيل الحضور العام ولا تحسب دقائق الورش أو ربطها بالشهادات.',
    diyFailEn: 'Basic tools record only front-door arrival with zero session credit math.',
  },
  {
    id: 'outbox',
    titleAr: '4. طابور Outbox مشفر AES-256-GCM + إرسال ثلاثي',
    titleEn: '4. Encrypted AES-256 Outbox + 3-Tier SMTP Failover Pool',
    whyHardAr: 'إعادة المحاولة التلقائية مع Dead-Letter Inspector وتدوير ذكي بين Resend وGmail Pool لعدم حظر أي حملة جماعية.',
    whyHardEn: 'Dead-Letter retry guarantees Telegram/Notion/Sheets delivery while 3-tier SMTP rotation avoids daily caps.',
    diyFailAr: 'الربط اليدوي يسقط عند أول خطأ شبكة ويحظر الإرسال الجماعي بعد أول 100 رسالة.',
    diyFailEn: 'Ad-hoc webhooks drop silently on timeouts and single SMTP senders hit daily caps.',
  },
];

export function CompetitorBenchmarksBand() {
  const { lang, t } = usePreferences();
  const [activeLayerId, setActiveLayerId] = useState(INVARIANTS[0].id);
  const currentLayer = INVARIANTS.find((i) => i.id === activeLayerId) || INVARIANTS[0];

  const rows = [
    {
      platform: 'Cvent',
      speed: t('أسابيع + تدريب خاص', 'Weeks + Certified Admin'),
      ops: true,
      offline: true,
      pricing: '$50,000+ / yr',
      gap: t('واجهة قديمة ثقيلة وعقود سنوية باهظة', 'Clunky legacy UI & high custom lock-in'),
    },
    {
      platform: 'Bizzabo',
      speed: t('أيام إعداد متقدمة', 'Days of enterprise setup'),
      ops: true,
      offline: true,
      pricing: 'Custom Annual Contract',
      gap: t('مكلف جداً ومعقد على الفرق المتوسطة', 'Opaque pricing & steep onboarding curve'),
    },
    {
      platform: 'Luma (lu.ma)',
      speed: t('دقيقتان', '2 mins'),
      ops: false,
      offline: false,
      pricing: '5% per paid ticket',
      gap: t('بلا إدارة ورديات أو ميزانية أو بوابات أوفلاين أو ساعات ورش', 'No crew shifts, budgets, offline doors or CME hours'),
    },
    {
      platform: 'Hopin / RingCentral',
      speed: t('ساعات', 'Hours'),
      ops: false,
      offline: false,
      pricing: 'Tiered Subscription',
      gap: t('موجه للبث الافتراضي مع احتكاك كبير للدخول الميداني', 'Virtual-first with high onsite registration friction'),
    },
    {
      platform: 'GateOS (Ours)',
      speed: t('60 ثانية إطلاق فوري', '60s Instant Launch'),
      ops: true,
      offline: true,
      pricing: t('0% عمولة تذاكر', '0% Ticket Commission'),
      gap: t('يجمع بساطة Luma + عمق Bizzabo الكامل للفريق من A–Z', 'Unifies Luma speed + full A-to-Z enterprise team ops'),
      featured: true,
    },
  ];

  return (
    <section className="bg-white dark:bg-black py-20 sm:py-24 text-[#1D1D1F] dark:text-white border-t border-black/[0.06] dark:border-white/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
        {/* Global Platform Benchmark Table */}
        <div className="space-y-5">
          <div className="max-w-3xl space-y-2">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              {t('أين تقف GateOS مقارنة بأكبر المنصات العالمية؟', 'How GateOS stacks up against global event platforms')}
            </h2>
            <p className="text-sm sm:text-base text-[#6E6E73] dark:text-zinc-300">
              {t(
                'تحليل واقعي للمميزات والعيوب بناءً على مقارنة Cvent وBizzabo وLuma وHopin في السوق العالمي.',
                'Honest teardown of strengths and pain points across Cvent, Bizzabo, Luma, and RingCentral Events.'
              )}
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-black/[0.07] dark:border-white/[0.1] bg-[#F5F5F7] dark:bg-[#1D1D1F]">
            <table className="w-full text-xs sm:text-sm text-start">
              <thead>
                <tr className="border-b border-black/[0.07] dark:border-white/[0.1] text-[#6E6E73] dark:text-zinc-300">
                  <th className="p-4 font-semibold">{t('المنصة', 'Platform')}</th>
                  <th className="p-4 font-semibold">{t('سرعة التشغيل', 'Time to Launch')}</th>
                  <th className="p-4 font-semibold">{t('فريق A–Z والورديات', 'Full A–Z Ops')}</th>
                  <th className="p-4 font-semibold">{t('بوابات أوفلاين', 'Offline Gates')}</th>
                  <th className="p-4 font-semibold">{t('التسعير والعمولة', 'Cost Model')}</th>
                  <th className="p-4 font-semibold">{t('الخلاصة والمميزات/العيوب', 'Trade-off / Edge')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {rows.map((r) => (
                  <tr
                    key={r.platform}
                    className={
                      r.featured
                        ? 'bg-[#1D1D1F] dark:bg-[#0071E3] text-white font-semibold'
                        : 'bg-white dark:bg-[#1D1D1F]'
                    }
                  >
                    <td className="p-4 font-bold">{r.platform}</td>
                    <td className="p-4">{r.speed}</td>
                    <td className="p-4">
                      {r.ops ? (
                        <Check className={`w-4 h-4 ${r.featured ? 'text-emerald-300' : 'text-emerald-600'}`} />
                      ) : (
                        <X className="w-4 h-4 text-rose-500" />
                      )}
                    </td>
                    <td className="p-4">
                      {r.offline ? (
                        <Check className={`w-4 h-4 ${r.featured ? 'text-emerald-300' : 'text-emerald-600'}`} />
                      ) : (
                        <X className="w-4 h-4 text-rose-500" />
                      )}
                    </td>
                    <td className="p-4 font-mono text-xs" dir="ltr">{r.pricing}</td>
                    <td className="p-4 text-xs">{r.gap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Why an Engineer Won't Rebuild This in 5 Minutes */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-2xl font-bold tracking-tight">
              {t('لماذا لا يستطيع مبرمج بناء هذا النظام في 5 دقائق؟', 'Why this takes months of systems engineering, not 5 minutes')}
            </h3>
            <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
              {t(
                'ما تراه على السطح هو واجهة بسيطة، لكن أسفلها 4 طبقات هندسية حرجة تحمي أموال التذاكر وأمن الدخول وتزامن الفريق.',
                'Simple interfaces hide deep reliability invariants that keep tickets, finances, offline doors, and staff synchronized under peak load.'
              )}
            </p>
            <div className="space-y-1.5 pt-2">
              {INVARIANTS.map((item) => {
                const active = item.id === currentLayer.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveLayerId(item.id)}
                    className={`w-full text-start px-4 py-3 rounded-xl text-xs font-semibold transition ${
                      active
                        ? 'bg-[#0071E3] text-white'
                        : 'bg-[#F5F5F7] dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-zinc-200 hover:bg-black/[0.06]'
                    }`}
                  >
                    {lang === 'ar' ? item.titleAr : item.titleEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#F5F5F7] dark:bg-[#1D1D1F] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0071E3]">
              <ShieldAlert className="w-4 h-4" />
              <span>{t('عمق المعمارية الإنتاجية', 'Production Architecture Proof')}</span>
            </div>
            <h4 className="text-xl font-bold">
              {lang === 'ar' ? currentLayer.titleAr : currentLayer.titleEn}
            </h4>
            <p className="text-sm text-[#1D1D1F] dark:text-zinc-200 leading-relaxed">
              {lang === 'ar' ? currentLayer.whyHardAr : currentLayer.whyHardEn}
            </p>
            <div className="rounded-xl bg-white dark:bg-[#2C2C2E] p-4 border border-rose-500/25 text-xs text-[#6E6E73] dark:text-zinc-300 space-y-1">
              <div className="font-bold text-rose-600 dark:text-rose-400">
                {t('أين تنهار القوالب السريعة:', 'Where 5-minute DIY templates fail:')}
              </div>
              <p>{lang === 'ar' ? currentLayer.diyFailAr : currentLayer.diyFailEn}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
