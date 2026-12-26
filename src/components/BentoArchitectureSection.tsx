'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import {
  Check,
  Database,
  Lock,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Timer,
  Workflow,
  X,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

const Globe3DCanvas = dynamic(
  () => import('@/components/Globe3DCanvas').then((m) => m.Globe3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="h-[310px] flex items-center justify-center text-xs font-mono text-zinc-500">
        WebGL Mesh Initializing...
      </div>
    ),
  }
);

interface MoatRow {
  id: string;
  titleAr: string;
  titleEn: string;
  cloneAr: string;
  cloneEn: string;
  gateosAr: string;
  gateosEn: string;
  badge: string;
}

const MOAT_ROWS: MoatRow[] = [
  {
    id: 'offline-gate',
    titleAr: 'انقطاع الشبكة ومنع التكرار على البوابات',
    titleEn: 'Offline Continuity & Atomic Anti-Passback',
    cloneAr: 'تتوقف الماسحات التقليدية عند ضعف الواي فاي وتقبل مرور لقطة الشاشة عبر أكثر من بوابة.',
    cloneEn: 'Basic QR apps stall when venue Wi-Fi drops and accept forwarded screenshots at a second door.',
    gateosAr: 'تخزين فوري داخل IndexedDB مع مزامنة آلية وقفل ذري في PostgreSQL يرد لحظياً بكود 409.',
    gateosEn: 'IndexedDB zero-loss scan queue with auto-sync plus atomic PostgreSQL 409 duplicate rejection.',
    badge: 'IndexedDB + 409 Lock',
  },
  {
    id: 'workshops',
    titleAr: 'تتبع الورش وساعات الاعتماد الفعلية',
    titleEn: 'Workshop IN/OUT & CME Accreditation',
    cloneAr: 'تسجيل حضور عام للحدث كله بدون معرفة مدة جلوس المشارك داخل كل ورشة أو صلاحية فئته.',
    cloneEn: 'Only counts main door entrance with zero visibility into workshop duration or tier permissions.',
    gateosAr: 'مسح دخول IN وخروج OUT لكل جلسة مع حساب صافي الدقائق وتضمين ساعات الاعتماد بالشهادة.',
    gateosEn: 'Session-level IN/OUT gate tracking calculating net minutes and stamping hours on SHA-256 certs.',
    badge: 'IN/OUT Accreditation',
  },
  {
    id: 'outbox',
    titleAr: 'طابور Outbox والموصلات المشفرة',
    titleEn: 'Transactional Outbox & Encrypted Connectors',
    cloneAr: 'تصدير جداول CSV يدوياً بعد انتهاء المؤتمر أو سقوط الـ Webhook دون إشعار.',
    cloneEn: 'Manual spreadsheet exports after closing or silent webhook failures without retries.',
    gateosAr: 'كتابة الأحداث داخل PostgreSQL وتنفيذ قواعد Telegram وNotion وSheets مع Dead-Letter Replay.',
    gateosEn: 'Durable domain_events table driving AES-256 Telegram, Notion & Sheets rules with Dead-Letter recovery.',
    badge: 'AES-256 + DLQ',
  },
  {
    id: 'email',
    titleAr: 'مجمع الإرسال الثلاثي والفحص المالي',
    titleEn: '3-Tier SMTP Pool & Paid Receipt Audit',
    cloneAr: 'حظر حساب البريد اليومي بعد أول دفعة رسائل وغياب مراجعة إيصالات InstaPay.',
    cloneEn: 'Single email sender throttles mid-campaign while organizers track bank transfers manually in chat.',
    gateosAr: 'توزيع Round-Robin على Resend وGmail SMTP ومراجعة إيصالات الدفع مع إصدار فوري للتذكرة.',
    gateosEn: 'Automatic Round-Robin across Resend & Gmail pools plus built-in InstaPay proof approval flow.',
    badge: '0% Commission',
  },
];

function SpotlightPanel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [coords, setCoords] = useState({ x: -999, y: -999 });

  return (
    <div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onPointerLeave={() => setCoords({ x: -999, y: -999 })}
      className={`relative rounded-2xl border border-white/[0.08] bg-[#090B10] overflow-hidden transition-colors hover:border-white/[0.16] ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(360px circle at ${coords.x}px ${coords.y}px, rgba(79,70,229,0.14), transparent 70%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export function BentoArchitectureSection({ accentColor = '#4F46E5' }: { accentColor?: string }) {
  const { lang, t } = usePreferences();
  const [activeTrigger, setActiveTrigger] = useState<'order' | 'gate' | 'alert'>('order');
  const [activeTierIdx, setActiveTierIdx] = useState(0);
  const [selectedMoat, setSelectedMoat] = useState(MOAT_ROWS[0].id);

  const moat = MOAT_ROWS.find((m) => m.id === selectedMoat) || MOAT_ROWS[0];
  const senderPool = [
    { name: 'Tier 1 · Resend API', quota: '94% Healthy', latency: '42ms' },
    { name: 'Tier 2 · Workspace SMTP', quota: 'Standby Ready', latency: '118ms' },
    { name: 'Tier 3 · Failover Relay', quota: 'Zero Drops', latency: '140ms' },
  ];

  const iconMap: Record<string, typeof Lock> = {
    'offline-gate': Lock,
    workshops: Timer,
    outbox: Workflow,
    email: Mail,
  };

  return (
    <section className="bg-[#050507] text-white py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-3xl space-y-2.5">
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
            {t('بنية مصممة لضغط يوم الافتتاح وليس لاستمارة تسجيل عادية', 'Engineered for opening-hour gate load, not static forms')}
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            {t(
              'أربعة أنظمة حقيقية تعمل معاً تحت غطاء GateOS لتضمن عدم سقوط البوابة أو ضياع إشعار أو تسرب تذكرة مكررة.',
              'Four synchronized subsystems power GateOS beneath the surface so venues survive Wi-Fi drops, traffic spikes, and third-party API timeouts.'
            )}
          </p>
        </div>

        {/* Asymmetric 12-Col Spotlight Bento Matrix */}
        <div className="grid lg:grid-cols-12 gap-4">
          {/* Cell A (7 cols): Live Animated Event Bus SVG Circuit */}
          <SpotlightPanel className="lg:col-span-7 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Workflow className="w-4 h-4 text-indigo-400" />
                  {t('ناقل الأحداث الحي والتكامل المشفّر', 'Transactional Event Bus & Encrypted Routing')}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {t('اختر حدثاً لرؤية تدفق التنفيذ عبر PostgreSQL Outbox.', 'Select an event trigger to inspect downstream routing.')}
                </p>
              </div>
              <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-lg border border-white/[0.08]">
                {(
                  [
                    { id: 'order', label: 'order.paid' },
                    { id: 'gate', label: 'gate.in' },
                    { id: 'alert', label: 'incident' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTrigger(item.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition ${
                      activeTrigger === item.id ? 'text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                    style={activeTrigger === item.id ? { background: accentColor } : undefined}
                    dir="ltr"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive SVG Node Circuit */}
            <div className="rounded-xl border border-white/[0.08] bg-[#050507] p-4 architectural-grid overflow-hidden">
              <div className="grid grid-cols-3 gap-3 items-center" dir="ltr">
                {/* Source Node */}
                <div className="rounded-xl border border-indigo-500/40 bg-[#0D1017] p-3 space-y-1">
                  <span className="text-[10px] font-mono text-cyan-300 uppercase">Source Event</span>
                  <div className="text-xs font-mono font-bold text-white">
                    {activeTrigger === 'order' ? 'order.paid' : activeTrigger === 'gate' ? 'gate.checked_in' : 'incident.critical'}
                  </div>
                  <div className="text-[10px] text-zinc-400">PostgreSQL Trigger</div>
                </div>

                {/* Center Outbox Hub with Animated SVG Beam */}
                <div className="relative flex flex-col items-center">
                  <svg className="w-full h-6 mb-1" viewBox="0 0 180 24" fill="none" aria-hidden="true">
                    <line x1="0" y1="12" x2="180" y2="12" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
                    <circle r="3.5" cy="12" fill="#38BDF8">
                      <animate attributeName="cx" values="0;180" dur="1.8s" repeatCount="indefinite" />
                    </circle>
                  </svg>
                  <div className="w-full rounded-xl border border-emerald-500/35 bg-[#0D1017] p-3 text-center space-y-1">
                    <Database className="w-4 h-4 text-emerald-400 mx-auto" />
                    <div className="text-[11px] font-mono font-bold text-white">Outbox + DLQ</div>
                    <div className="text-[10px] text-emerald-300 font-mono">AES-256-GCM</div>
                  </div>
                </div>

                {/* Targets */}
                <div className="space-y-2">
                  {[
                    { name: 'Telegram Bot', state: activeTrigger === 'alert' ? 'Urgent Alert' : 'Delivered 38ms' },
                    { name: 'Notion + Sheets', state: 'Synced Row #842' },
                    { name: 'Resend / SMTP', state: activeTrigger === 'order' ? 'Ticket Sent' : 'Standby' },
                  ].map((target) => (
                    <div
                      key={target.name}
                      className="rounded-lg border border-white/[0.08] bg-[#0D1017] px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-[11px] font-semibold text-white truncate">{target.name}</span>
                      <span className="text-[10px] font-mono text-cyan-300 shrink-0">{target.state}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </SpotlightPanel>

          {/* Cell B (5 cols): Interactive WebGL 3D Global Mesh */}
          <SpotlightPanel className="lg:col-span-5 p-5 sm:p-6">
            <Globe3DCanvas accentColor={accentColor} />
          </SpotlightPanel>

          {/* Cell C (5 cols): Multi-Sender SMTP Round-Robin Visualizer */}
          <SpotlightPanel className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Send className="w-4 h-4 text-cyan-400" />
                  {t('تدوير الإرسال الثلاثي بدون حظر', '3-Tier Round-Robin Email Pool')}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {t('تبديل آلي فوري عند امتلاء حصة أي مزود إرسال.', 'Automatic carrier failover prevents campaign throttling.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTierIdx((i) => (i + 1) % senderPool.length)}
                className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className="w-3 h-3 text-cyan-300" />
                {t('تبديل المسار', 'Rotate')}
              </button>
            </div>

            <div className="space-y-2" dir="ltr">
              {senderPool.map((pool, idx) => {
                const selected = idx === activeTierIdx;
                return (
                  <div
                    key={pool.name}
                    className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between transition ${
                      selected
                        ? 'bg-indigo-500/10 border-indigo-500/45'
                        : 'bg-white/[0.02] border-white/[0.06] opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          selected ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
                        }`}
                      />
                      <span className="text-xs font-mono font-semibold text-white">{pool.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
                      <span className="text-emerald-300">{pool.quota}</span>
                      <span className="text-zinc-400">{pool.latency}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </SpotlightPanel>

          {/* Cell D (7 cols): Competitive Moat Matrix */}
          <SpotlightPanel className="lg:col-span-7 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {t('لماذا يعجز نموذج التسجيل التقليدي عن منافسة GateOS؟', 'Why generic registration clones fail on event day')}
              </h3>
              <span className="text-[11px] font-mono text-indigo-300" dir="ltr">
                {moat.badge}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MOAT_ROWS.map((row) => {
                const Icon = iconMap[row.id] || Lock;
                const active = row.id === moat.id;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => setSelectedMoat(row.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition ${
                      active
                        ? 'text-white border-transparent'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                    style={active ? { background: accentColor } : undefined}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {lang === 'ar' ? row.titleAr.split(' و')[0] : row.titleEn.split(' &')[0]}
                  </button>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/[0.08] bg-[#050507] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-rose-400">
                  <span>{t('الأدوات التقليدية', 'Generic Forms')}</span>
                  <X className="w-4 h-4" />
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {lang === 'ar' ? moat.cloneAr : moat.cloneEn}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/15 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span>{t('معمارية GateOS', 'GateOS Core')}</span>
                  <Check className="w-4 h-4" />
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  {lang === 'ar' ? moat.gateosAr : moat.gateosEn}
                </p>
              </div>
            </div>
          </SpotlightPanel>
        </div>
      </div>
    </section>
  );
}
