'use client';

import { Check, X } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

export function CompetitorBenchmarksBand() {
  const { t } = usePreferences();

  const rows = [
    {
      platform: 'Cvent',
      speed: t('أسابيع', 'Weeks'),
      ops: true,
      offline: true,
      pricing: '$50,000+ / yr',
      note: t('قوة مؤسسية لكن واجهة معقدة وتكلفة باهظة', 'Enterprise depth with legacy UI and annual lock-in'),
    },
    {
      platform: 'Bizzabo',
      speed: t('أيام إعداد', 'Days'),
      ops: true,
      offline: true,
      pricing: 'Custom Contract',
      note: t('تحليلات ممتازة لكن صعب على الفرق السريعة', 'Great analytics with steep onboarding contracts'),
    },
    {
      platform: 'Luma',
      speed: t('دقيقتان', '2 mins'),
      ops: false,
      offline: false,
      pricing: '5% / ticket',
      note: t('ممتاز للتجمع البسيط؛ بلا ورديات أو أوفلاين أو رعاة', 'Fast casual UI; lacks shifts, offline gates & booth ROI'),
    },
    {
      platform: 'GateOS',
      speed: t('60 ثانية', '60s'),
      ops: true,
      offline: true,
      pricing: t('0% عمولة', '0% Fee'),
      note: t('سرعة Luma + إدارة فريق كاملة من الميزانية إلى الشهادة', 'Luma-grade speed + complete A-to-Z field operations'),
      featured: true,
    },
  ];

  return (
    <section className="bg-white dark:bg-black py-20 text-[#1D1D1F] dark:text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-3xl font-bold tracking-tight">
            {t('لماذا GateOS وليس أداة عادية؟', 'Where GateOS sits in the global market')}
          </h2>
          <p className="text-sm text-[#6E6E73] dark:text-zinc-300">
            {t(
              'صُممت لتجمع بساطة الإطلاق السريع مع انضباط غرف العمليات الكبرى بدون عمولات على التذاكر.',
              'Built to combine 60-second launch velocity with enterprise onsite discipline at zero ticket commission.'
            )}
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-black/[0.06] dark:border-white/[0.1] bg-[#F5F5F7] dark:bg-[#1D1D1F]">
          <table className="w-full text-xs sm:text-sm text-start">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[#6E6E73] dark:text-zinc-300">
                <th className="p-4 font-semibold">{t('المنصة', 'Platform')}</th>
                <th className="p-4 font-semibold">{t('الإطلاق', 'Launch')}</th>
                <th className="p-4 font-semibold">{t('تشغيل الفريق A–Z', 'Full Team Ops')}</th>
                <th className="p-4 font-semibold">{t('بوابات أوفلاين', 'Offline Gate')}</th>
                <th className="p-4 font-semibold">{t('التكلفة', 'Cost')}</th>
                <th className="p-4 font-semibold">{t('الميزة والحد', 'Summary')}</th>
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
                  <td className="p-4 text-xs">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
