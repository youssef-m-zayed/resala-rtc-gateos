'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Check, Lock, Mail, ShieldCheck, Timer, Workflow, X } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

const Globe3DCanvas = dynamic(
  () => import('@/components/Globe3DCanvas').then((m) => m.Globe3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="h-[310px] flex items-center justify-center text-xs font-mono text-[#6E6E73]">
        Loading Global Mesh...
      </div>
    ),
  }
);

interface MoatRow {
  id: string;
  titleAr: string;
  titleEn: string;
  diyAr: string;
  diyEn: string;
  osAr: string;
  osEn: string;
  proof: string;
}

const ROWS: MoatRow[] = [
  {
    id: 'warroom',
    titleAr: 'فريق العمل والورديات والميزانية',
    titleEn: 'Teams, Shifts & Vendor Budgets',
    diyAr: 'جداول Excel ومجموعات شات متفرقة لا يرى فيها القائد من حضر ورديته أو أين صُرفت الميزانية.',
    diyEn: 'Scattered spreadsheets and group chats where directors have zero visibility into shift check-ins or costs.',
    osAr: 'حساب خاص لكل منظم عبر /staff مع إثبات حضور الوردية ومهام اللجان ومتابعة المخطط مقابل الفعلي.',
    osEn: 'Role-isolated /staff workspaces tracking shift clock-ins, committee deliverables, and planned vs. actual spend.',
    proof: 'A-to-Z Team OS',
  },
  {
    id: 'offline-gate',
    titleAr: 'البوابات عند سقوط الإنترنت',
    titleEn: 'Offline Doors & Anti-Passback',
    diyAr: 'تتعطل أداة المسح عند انقطاع الشبكة داخل القاعة وتسمح بتمرير نفس صورة التذكرة لأكثر من شخص.',
    diyEn: 'Scanners stall when venue Wi-Fi drops and allow shared ticket screenshots across two entrances.',
    osAr: 'حفظ فوري داخل IndexedDB مع مزامنة تلقائية وقفل ذري في PostgreSQL يرفض أي تكرار بـ 409.',
    osEn: 'IndexedDB offline check-in cache with auto-sync and atomic PostgreSQL 409 duplicate blocking.',
    proof: 'Zero Drops · 409 Lock',
  },
  {
    id: 'workshops',
    titleAr: 'اعتماد الورش وأجنحة الرعاة',
    titleEn: 'Workshops & Exhibitor Booths',
    diyAr: 'لا يوجد سجل لعدد ساعات حضور كل متدرب ولا أداة لالتقاط عملاء الرعاة في المعرض.',
    diyEn: 'No record of actual workshop credit hours and zero lead-scoring tools for booth sponsors.',
    osAr: 'مسح دخول IN وخروج OUT للورش لحساب ساعات الاعتماد مع تطبيق /exhibitor لتقييم الزوار وتصدير CSV.',
    osEn: 'IN/OUT session scanning computing verified CME hours alongside dedicated sponsor /exhibitor lead capture.',
    proof: 'IN/OUT + Exhibitor App',
  },
  {
    id: 'email-bus',
    titleAr: 'حملات البريد والربط الآلي',
    titleEn: 'Email Pool & Event Automation',
    diyAr: 'حساب إرسال واحد يُحظر يومياً وتصدير يدوي للبيانات إلى Notion أو Telegram بعد فوات الأوان.',
    diyEn: 'Single email sender throttles mid-campaign while organizers export CSVs manually after the event.',
    osAr: 'توزيع Round-Robin على 3 مزودات إرسال + Outbox مشفر يحدّث Telegram وNotion وSheets لحظياً.',
    osEn: '3-tier Round-Robin SMTP pool plus encrypted domain-event Outbox syncing Telegram, Notion & Sheets live.',
    proof: '3-Tier Pool · AES-256',
  },
];

export function OperationsProofBand({ accentColor = '#0071E3' }: { accentColor?: string }) {
  const { lang, t } = usePreferences();
  const [selectedId, setSelectedId] = useState(ROWS[0].id);
  const current = ROWS.find((r) => r.id === selectedId) || ROWS[0];

  const iconMap: Record<string, typeof Lock> = {
    warroom: Workflow,
    'offline-gate': Lock,
    workshops: Timer,
    'email-bus': Mail,
  };

  return (
    <section className="bg-[#F5F5F7] dark:bg-[#111113] py-20 sm:py-24 text-[#1D1D1F] dark:text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-3xl space-y-3">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            {t('مقارنة عملية: استمارة سريعة أم تشغيل فعالية كاملة؟', 'Real difference: DIY templates vs. complete A-to-Z execution')}
          </h2>
          <p className="text-sm sm:text-base text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
            {t(
              'المنافس العادي يتوقف عند نموذج التسجيل؛ GateOS تبدأ عملها الفعلي من التحضير والميزانية وحتى تقرير الإغلاق.',
              'Conventional tools end at registration. GateOS coordinates your team before, during, and after doors close.'
            )}
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive Operational Matrix (7 cols) */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1D1D1F] p-5 sm:p-6 shadow-sm border border-black/[0.05] dark:border-white/[0.08] flex flex-col justify-between gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {ROWS.map((row) => {
                  const Icon = iconMap[row.id] || ShieldCheck;
                  const active = row.id === current.id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                        active
                          ? 'text-white shadow-sm'
                          : 'bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-zinc-300 hover:text-[#1D1D1F]'
                      }`}
                      style={active ? { background: accentColor } : undefined}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {lang === 'ar' ? row.titleAr.split(' و')[0] : row.titleEn.split(' &')[0]}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#0071E3]" dir="ltr">
                {current.proof}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 flex-1">
              <div className="rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] p-5 space-y-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-400">
                  <span>{t('الطريقة التقليدية', 'DIY Form & Static QR')}</span>
                  <X className="w-4 h-4" />
                </div>
                <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
                  {lang === 'ar' ? current.diyAr : current.diyEn}
                </p>
              </div>

              <div className="rounded-xl bg-[#1D1D1F] dark:bg-black text-white p-5 space-y-2.5 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
                  <span>{t('منظومة GateOS المتكاملة', 'GateOS A-to-Z Core')}</span>
                  <Check className="w-4 h-4" />
                </div>
                <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                  {lang === 'ar' ? current.osAr : current.osEn}
                </p>
              </div>
            </div>

            {/* Warm Candid Networking Documentary Strip */}
            <div className="rounded-xl overflow-hidden bg-[#F5F5F7] dark:bg-[#2C2C2E] grid sm:grid-cols-12 items-center gap-3">
              <img
                src="/images/vip-networking.jpg"
                alt={t('تفاعل الحضور والعارضين داخل صالة المعرض', 'Founders and sponsors networking in sunlit exhibition atrium')}
                className="sm:col-span-5 w-full h-36 object-cover"
              />
              <div className="sm:col-span-7 p-4 space-y-1">
                <div className="text-xs font-bold">
                  {t('دليل التشبيك وبوابة العارضين في نفس اللحظة', 'Live Sponsor Lead Capture & Opt-In Networking')}
                </div>
                <p className="text-[11px] text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
                  {t(
                    'الضيوف يمسحون شاراتهم عند أجنحة الرعاة ويتواصلون عبر دليل /network الاختياري مع احتساب ROI كل شريك بدقة.',
                    'Attendees connect seamlessly via opt-in /network while booth hosts score leads and measure exact sponsor ROI.'
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Global Venue Network (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1D1D1F] p-5 sm:p-6 shadow-sm border border-black/[0.05] dark:border-white/[0.08]">
            <Globe3DCanvas accentColor={accentColor} />
          </div>
        </div>
      </div>
    </section>
  );
}
