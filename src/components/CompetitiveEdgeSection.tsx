'use client';

import { useState } from 'react';
import { Check, Lock, Mail, ShieldCheck, Timer, Workflow, X } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface CapabilityRow {
  id: string;
  titleAr: string;
  titleEn: string;
  cloneAr: string;
  cloneEn: string;
  gateosAr: string;
  gateosEn: string;
  metric: string;
  proofAr: string;
  proofEn: string;
}

const CAPABILITIES: CapabilityRow[] = [
  {
    id: 'gate',
    titleAr: 'فحص التذاكر عند البوابة وانقطاع الشبكة',
    titleEn: 'At-the-Door Scanning & Venue Wi-Fi Drops',
    cloneAr: 'تطبيق مسح عادي يتوقف عند انقطاع الواي فاي ويسمح بدخول نفس لقطة الشاشة عبر أكثر من بوابة.',
    cloneEn: 'Basic QR tools stall during venue Wi-Fi outages and let attendees pass screenshots across two doors.',
    gateosAr: 'تخزين فوري داخل IndexedDB مع مزامنة تلقائية، وتوقيع HMAC-SHA256، وقفل Anti-Passback ذري على PostgreSQL.',
    gateosEn: 'IndexedDB offline check-in queue with auto-sync, HMAC-SHA256 signed tokens, and atomic PostgreSQL 409 lock.',
    metric: '100% Offline Safe',
    proofAr: 'يعمل في أي قاعة مغلقة أو ساحة مفتوحة بدون فقدان مسحة واحدة.',
    proofEn: 'Zero dropped scans even inside underground conference halls.',
  },
  {
    id: 'cme',
    titleAr: 'تتبع الورش وساعات الاعتماد (CME / CPD)',
    titleEn: 'Workshop Accreditation & IN/OUT Hours',
    cloneAr: 'تسجيل حضور عام للفعالية كلها فقط، بدون معرفة من حضر الجلسة الفعلية وكم دقيقة قضاها.',
    cloneEn: 'Only tracks a single door scan with no audit of workshop attendance duration or tier access.',
    gateosAr: 'مسح IN/OUT لكل ورشة مع فحص صلاحية فئة التذكرة وحساب صافي ساعات الاعتماد داخل الشهادة الرسمية.',
    gateosEn: 'IN/OUT session check-ins validate ticket-tier workshop access and stamp verified CME hours onto PNG certificates.',
    metric: 'IN / OUT Precision',
    proofAr: 'مثالي للمؤتمرات الطبية، البرامج التدريبية، والفعاليات الجامعية.',
    proofEn: 'Built for medical conferences, university cohorts, and certified summits.',
  },
  {
    id: 'outbox',
    titleAr: 'ناقل الأحداث والـ Outbox الموثوق',
    titleEn: 'Transactional Outbox & Encrypted Connectors',
    cloneAr: 'تصدير CSV يدوي بعد الحدث أو Webhook غير محمي يسقط صامتاً إذا تأخر Telegram أو Notion.',
    cloneEn: 'Manual spreadsheet exports or fragile webhooks that fail silently when Notion or Telegram times out.',
    gateosAr: 'طابور أحداث Outbox داخل قاعدة البيانات مع Dead-Letter Replay وتشغيل فوري لقواعد الأتمتة المشفرة AES-256-GCM.',
    gateosEn: 'Transactional domain_events table with Dead-Letter retry worker and AES-256-GCM Telegram, Notion & Sheets connectors.',
    metric: 'AES-256 + DLQ',
    proofAr: 'كل بلاغ VIP أو دفعة InstaPay يصل لفريقك مع سجل أخطاء وإعادة تشغيل فورية.',
    proofEn: 'Every VIP arrival, payment, or incident reliably triggers downstream alerts.',
  },
  {
    id: 'email',
    titleAr: 'الإرسال الجماعي وتفادي الحظر اليومي',
    titleEn: 'Multi-Sender Email Pool & Paid Checkout',
    cloneAr: 'إرسال بطيء من حساب واحد يتوقف عند أول 100 رسالة أو يدفعك لاشتراك باهظ على كل تذكرة.',
    cloneEn: 'Single-sender SMTP throttles mid-campaign while ticket platforms charge per-attendee commissions.',
    gateosAr: 'توزيع Round-Robin ذكي عبر 3 مستويات إرسال (Resend + Gmail Pool)، مع مراجعة إيصالات InstaPay بعمولة صفرية.',
    gateosEn: '3-tier Round-Robin SMTP/Resend dispatch pool plus zero-commission InstaPay/Vodafone Cash receipt verification.',
    metric: '0% Commission',
    proofAr: 'استضافة ذاتية كاملة ببياناتك ومعزولة لكل منظمة عبر Row-Level Security.',
    proofEn: '100% isolated Multi-Tenant PostgreSQL RLS per registered organization.',
  },
];

export function CompetitiveEdgeSection({ accentColor = '#BE123C' }: { accentColor?: string }) {
  const { lang, t } = usePreferences();
  const [selectedId, setSelectedId] = useState<string>(CAPABILITIES[0].id);
  const current = CAPABILITIES.find((c) => c.id === selectedId) || CAPABILITIES[0];

  const iconFor = (id: string) => {
    if (id === 'gate') return Lock;
    if (id === 'cme') return Timer;
    if (id === 'outbox') return Workflow;
    return Mail;
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-6">
      <div className="max-w-3xl space-y-2">
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          {t(
            'لماذا GateOS وليس نموذج تسجيل أو أداة QR تقليدية؟',
            'What separates GateOS from generic forms and basic QR clones'
          )}
        </h2>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          {t(
            'أي شخص يستطيع إنشاء استمارة أو طباعة QR ثابت، لكن تشغيل يوم الفعالية الفعلي يحتاج بنية تتحمل الازدحام وانقطاع الإنترنت والمراجعة المالية.',
            'Anyone can build a registration form or static QR image. Running a live floor under congestion, Wi-Fi drops, and paid receipt audits requires deeper architecture.'
          )}
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-2.5">
          {CAPABILITIES.map((cap) => {
            const Icon = iconFor(cap.id);
            const active = cap.id === current.id;
            return (
              <button
                key={cap.id}
                type="button"
                onClick={() => setSelectedId(cap.id)}
                className={`w-full text-start p-4 rounded-2xl border transition flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-[#0B1120] text-white border-[#0B1120] dark:border-rose-500/40 shadow-lg'
                    : 'bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'text-white' : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200'
                    }`}
                    style={active ? { background: accentColor } : undefined}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="font-extrabold text-sm truncate">
                    {lang === 'ar' ? cap.titleAr : cap.titleEn}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                    active ? 'bg-white/10 text-emerald-300' : 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400'
                  }`}
                  dir="ltr"
                >
                  {cap.metric}
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                {t('أدوات التسجيل والـ QR التقليدية', 'Generic Forms & Basic Scanners')}
              </span>
              <span className="w-7 h-7 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center">
                <X className="w-4 h-4" />
              </span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed min-h-[76px]">
              {lang === 'ar' ? current.cloneAr : current.cloneEn}
            </p>
            <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] text-xs text-slate-500">
              {t('نقطة الفشل الشائعة: يوم الافتتاح عند ضغط الدخول', 'Common failure point: opening hour gate congestion')}
            </div>
          </div>

          <div className="rounded-3xl bg-[#0B1120] text-white border border-emerald-500/35 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-emerald-300">
                {t('هندسة GateOS الإنتاجية', 'GateOS Production Architecture')}
              </span>
              <span className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
                <Check className="w-4 h-4" />
              </span>
            </div>
            <p className="text-sm text-slate-100 leading-relaxed min-h-[76px]">
              {lang === 'ar' ? current.gateosAr : current.gateosEn}
            </p>
            <div className="pt-3 border-t border-white/10 text-xs text-emerald-300 flex items-center gap-2 font-bold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{lang === 'ar' ? current.proofAr : current.proofEn}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
