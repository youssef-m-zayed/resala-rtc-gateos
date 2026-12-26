'use client';

import {
  Award,
  ClipboardList,
  Layers,
  Mic,
  QrCode,
  Store,
  Users,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

export function AtoZOperationsBand() {
  const { lang, t } = usePreferences();

  const pillars = [
    {
      icon: ClipboardList,
      titleAr: '1. الفكرة والميزانية واللجان',
      titleEn: '1. Planning, Budgets & Committees',
      bodyAr: 'إدارة المهام حسب اللجنة مع متابعة المصروفات الفعلية مقابل المخطط لكل مورد وقاعة قبل الافتتاح.',
      bodyEn: 'Committee task tracking, vendor invoices, and planned vs. actual event budgets in one live room.',
    },
    {
      icon: Mic,
      titleAr: '2. بروتوكول المتحدثين والـ PR',
      titleEn: '2. PR & Speaker Operations',
      bodyAr: 'روابط خاصة لكل متحدث يرفع منها صورته والـ Slides مباشرة، مع تحكم حي في ترتيب المسرح.',
      bodyEn: 'Dedicated self-service links for speakers to submit slides and bios directly into live Run-of-Show.',
    },
    {
      icon: Layers,
      titleAr: '3. التذاكر والمدفوعات والحملات',
      titleEn: '3. Ticketing, Promo & Receipt Audit',
      bodyAr: 'باقات متعددة وأكواد خصم، مراجعة إيصالات InstaPay بضغطة زر، وإرسال جماعي عبر 3 مستويات بريد.',
      bodyEn: 'Multi-tier checkout, promo discounts, manual receipt verification, and multi-sender email dispatch.',
    },
    {
      icon: Users,
      titleAr: '4. حسابات الفريق والورديات (/staff)',
      titleEn: '4. Staff Accounts & Field Shifts',
      bodyAr: 'كل منظم يدخل بحسابه المستقل ليرى منطقته، يثبت حضور ورديته، يحمل بادجه، ويرفع بلاغاً فورياً.',
      bodyEn: 'Each team member receives an isolated account for shift check-in, badge export, and zone escalation.',
    },
    {
      icon: QrCode,
      titleAr: '5. البوابات الأوفلاين ومنع التكرار',
      titleEn: '5. Signal-Proof Doors & Workshops',
      bodyAr: 'تعمل البوابات حتى عند سقوط الإنترنت داخل القاعة، مع قفل تكرار التذكرة وحساب ساعات الورش IN/OUT.',
      bodyEn: 'Offline IndexedDB queue protects check-ins when Wi-Fi drops while calculating IN/OUT workshop hours.',
    },
    {
      icon: Store,
      titleAr: '6. الرعاة والشهادات والتقرير التنفيذي',
      titleEn: '6. Sponsors, Credentials & BI Report',
      bodyAr: 'ماسح عملاء للأجنحة، أسئلة تفاعلية للبروجكتور، وشهادات SHA-256 تفتح بعد التقييم مع تقرير P&L.',
      bodyEn: 'Booth lead scanners, live moderated projector Q&A, feedback-gated LinkedIn certs & print BI reports.',
    },
  ];

  return (
    <section className="bg-[#F5F5F7] dark:bg-[#111113] py-20 sm:py-24 text-[#1D1D1F] dark:text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
        {/* Editorial Thesis + Side-by-Side Real Team Photography */}
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              {t(
                'لماذا يختار المنظمون منظومة A to Z متكاملة بدلاً من استمارة تسجيل عشوائية؟',
                'Why event teams choose an integrated A-to-Z OS over stitched-together forms'
              )}
            </h2>
            <p className="text-sm sm:text-base text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
              {t(
                'أي شخص يستطيع إنشاء استمارة أو طباعة QR خلال دقيقتين — لكن إدارة فريق كامل من اللجان، الميزانية، المتحدثين، طوابير البوابات، والرعاة في يوم الحدث تتطلب بنية تشغيل حقيقية متصلة.',
                'Anyone can create a 2-minute form. Coordinating committees, vendor budgets, speaker decks, gate shifts, sponsor ROI, and audited certificates on event day demands unified infrastructure.'
              )}
            </p>
            <div className="pt-2 flex items-center gap-3 text-xs font-semibold text-[#0071E3]">
              <Award className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  'فريقك الكامل يعمل على مصدر حقيقة واحد من قبل الإعلان حتى تقرير ما بعد الحدث',
                  'One operational source of truth from first announcement to post-event executive debrief'
                )}
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
            <figure className="rounded-2xl overflow-hidden bg-white dark:bg-[#1D1D1F] shadow-sm">
              <img
                src="/images/crew-briefing.jpg"
                alt={t('فريق التشغيل الميداني يراجع خطة البوابات على التابلت قبل الافتتاح', 'Field crew reviewing gate floorplan tablets before doors open')}
                className="w-full h-56 sm:h-64 object-cover"
              />
              <figcaption className="p-3.5 text-xs font-medium text-[#6E6E73] dark:text-zinc-300">
                {t('إحاطة فريق البوابات وتوزيع المناطق قبل دخول الحضور', 'Pre-doors crew briefing & zone telemetry assignment')}
              </figcaption>
            </figure>

            <figure className="rounded-2xl overflow-hidden bg-white dark:bg-[#1D1D1F] shadow-sm">
              <img
                src="/images/stage-production.jpg"
                alt={t('مدير المسرح يتابع العداد والعروض من الكواليس أثناء المؤتمر', 'Backstage producer monitoring keynote timer and slides during live conference')}
                className="w-full h-56 sm:h-64 object-cover"
              />
              <figcaption className="p-3.5 text-xs font-medium text-[#6E6E73] dark:text-zinc-300">
                {t('تحكم الكواليس وتوقيت المتحدثين وعرض الأسئلة الحية', 'Backstage slide handoff & synchronized auditorium telemetry')}
              </figcaption>
            </figure>
          </div>
        </div>

        {/* 6 Complete A-to-Z Pillars */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.titleEn}
                className="rounded-2xl bg-white dark:bg-[#1D1D1F] p-6 space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
              >
                <div className="w-9 h-9 rounded-xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base">
                  {lang === 'ar' ? item.titleAr : item.titleEn}
                </h3>
                <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
                  {lang === 'ar' ? item.bodyAr : item.bodyEn}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
