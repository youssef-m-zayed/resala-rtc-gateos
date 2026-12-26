'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Mic,
  QrCode,
  ShieldAlert,
  Users,
  Wallet,
  WifiOff,
  Workflow,
  Zap,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

type StudioTab = 'ops' | 'scanner' | 'crew' | 'bus';

export function HeroStudioShowcase({
  eventName,
  eventDate,
  accent = '#0071E3',
}: {
  eventName: string;
  eventDate: string;
  accent?: string;
}) {
  const { lang, t } = usePreferences();
  const [tab, setTab] = useState<StudioTab>('ops');
  const [scanResult, setScanResult] = useState<'idle' | 'valid' | 'duplicate' | 'forged'>('valid');
  const [scanLineY, setScanLineY] = useState(12);
  const [busStep, setBusStep] = useState(3);
  const [busRunning, setBusRunning] = useState(false);

  const playBeep = (freq: number) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Audio blocked before interaction
    }
  };

  const triggerScan = (outcome: 'valid' | 'duplicate' | 'forged') => {
    setScanLineY((y) => (y === 12 ? 84 : 12));
    setScanResult(outcome);
    if (outcome === 'valid') playBeep(880);
    else if (outcome === 'duplicate') playBeep(440);
    else playBeep(220);
  };

  const triggerBusSimulation = () => {
    if (busRunning) return;
    setBusRunning(true);
    setBusStep(1);
    setTimeout(() => setBusStep(2), 320);
    setTimeout(() => {
      setBusStep(3);
      setBusRunning(false);
    }, 680);
  };

  const tabs: { id: StudioTab; label: string; icon: typeof ClipboardCheck }[] = [
    { id: 'ops', label: t('غرفة العمليات', 'Command Room'), icon: ClipboardCheck },
    { id: 'scanner', label: t('ماسح البوابة', 'Gate Scanner'), icon: QrCode },
    { id: 'crew', label: t('الفريق والورديات', 'Crew & Speakers'), icon: Users },
    { id: 'bus', label: t('محرك Event Bus', 'Event Bus'), icon: Workflow },
  ];

  return (
    <div className="w-full max-w-full rounded-2xl bg-white dark:bg-[#1D1D1F] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_24px_64px_-24px_rgba(0,0,0,0.16)] overflow-hidden text-[#1D1D1F] dark:text-white">
      {/* Studio Workspace Navigation Bar */}
      <div className="px-4 py-3 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7]/70 dark:bg-[#2C2C2E]/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span dir="ltr" className="text-xs font-semibold text-[#1D1D1F] dark:text-white truncate">
            {eventName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-black/[0.04] dark:bg-white/[0.06] p-1 rounded-full max-w-full">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-white dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white shadow-sm'
                    : 'text-[#6E6E73] dark:text-zinc-300 hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" style={active ? { color: accent } : undefined} />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Workspace Stage */}
      <div className="p-4 sm:p-6 min-h-[340px] flex flex-col justify-between gap-4">
        {tab === 'ops' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] space-y-1">
                <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-[#0071E3]" />
                  {t('الميزانية المعتمدة', 'Vendor Budget')}
                </div>
                <div className="text-base sm:text-lg font-bold tabular" dir="ltr">
                  84,500 / 100k EGP
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] space-y-1">
                <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  {t('حضور الورديات', 'Crew Shifts')}
                </div>
                <div className="text-base sm:text-lg font-bold tabular" dir="ltr">
                  38 / 40 Checked In
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] space-y-1">
                <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  {t('سجل الأزمات', 'Live Incidents')}
                </div>
                <div className="text-base sm:text-lg font-bold tabular" dir="ltr">
                  0 Open · 4 Resolved
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
              <div className="px-3.5 py-2 bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[11px] font-semibold text-[#6E6E73] dark:text-zinc-300 flex items-center justify-between">
                <span>{t('مسار تسليم اللجان المباشر قبل فتح الأبواب', 'Pre-Doors Committee Readiness')}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400" dir="ltr">
                  {eventDate} · ON SCHEDULE
                </span>
              </div>
              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-xs">
                {[
                  {
                    committee: t('لجنة PR والمتحدثين', 'PR & Speakers Desk'),
                    task: t('اعتماد عروض 3 متحدثين + بانر المسرح', '3 keynote decks & VIP badges ready'),
                    status: t('مكتمل 100%', 'Ready'),
                  },
                  {
                    committee: t('لجنة البوابات والأمن', 'Doors & Access Control'),
                    task: t('تجهيز 6 أجهزة تابلت + مزامنة IndexedDB', '6 tablets paired + offline cache'),
                    status: t('نشط الآن', 'Active'),
                  },
                  {
                    committee: t('المالية والرعاة', 'Sponsor Booths & Commerce'),
                    task: t('اعتماد إيصالات InstaPay + أجنحة المعرض', 'InstaPay receipts verified + 4 booths'),
                    status: t('معتمد', 'Audited'),
                  },
                ].map((row) => (
                  <div key={row.committee} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{row.committee}</div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400 truncate">{row.task}</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold shrink-0">
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'scanner' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#6E6E73] dark:text-zinc-300 flex items-center gap-1.5">
                <WifiOff className="w-4 h-4 text-emerald-600" />
                {t('تشغيل أوفلاين + قفل منع التكرار الذري بين البوابات', 'Offline-Safe Queue + Atomic Gate Collision Lock')}
              </span>
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular" dir="ltr">
                IndexedDB Sync Ready
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
              <div className="sm:col-span-5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] p-4 flex flex-col items-center justify-center relative overflow-hidden">
                <motion.div
                  animate={{ top: `${scanLineY}%` }}
                  transition={{ duration: 0.45, ease: 'easeInOut' }}
                  className="absolute inset-x-5 h-0.5 bg-[#0071E3] shadow-[0_0_10px_rgba(0,113,227,0.7)]"
                />
                <QrCode className="w-24 h-24 text-[#1D1D1F] dark:text-white" strokeWidth={1.3} />
                <span dir="ltr" className="mt-2 font-mono text-[10px] text-[#6E6E73] dark:text-zinc-400">
                  VIP · GT-9042
                </span>
              </div>

              <div className="sm:col-span-7 flex flex-col justify-between gap-3">
                <div
                  className={`p-4 rounded-xl border text-xs transition ${
                    scanResult === 'valid'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                      : scanResult === 'duplicate'
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500/30 text-amber-900 dark:text-amber-200'
                        : scanResult === 'forged'
                          ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-500/30 text-rose-900 dark:text-rose-200'
                          : 'bg-[#F5F5F7] dark:bg-[#2C2C2E] border-black/[0.06] dark:border-white/[0.08] text-[#6E6E73] dark:text-zinc-300'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1.5">
                      {scanResult === 'valid' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : scanResult === 'duplicate' ? (
                        <ShieldAlert className="w-4 h-4 text-amber-600" />
                      ) : scanResult === 'forged' ? (
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                      ) : (
                        <QrCode className="w-4 h-4 text-[#0071E3]" />
                      )}
                      {scanResult === 'valid'
                        ? t('دخول مُعتمد 200', 'Entry Authorized 200')
                        : scanResult === 'duplicate'
                          ? t('تذكرة مكررة 409 — تم الدخول مسبقاً', '409 Duplicate Blocked')
                          : scanResult === 'forged'
                            ? t('توقيع مزيف 403 — مرفوض', '403 Invalid Signature')
                            : t('اختر حالة لمحاكاة قرار البوابة الحقيقي:', 'Trigger a real gate decision:')}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] opacity-85">
                    {scanResult === 'duplicate'
                      ? t('دخلت بالفعل من البوابة الرئيسية الساعة 10:14 AM ولا يمكن إعادة استخدامها.', 'Already scanned at Main Gate @ 10:14 AM.')
                      : scanResult === 'valid'
                        ? t('تم التحقق من توقيع التذكرة وتسجيل الدخول + حساب ساعات الورشة.', 'Signature verified and session check-in recorded.')
                        : scanResult === 'forged'
                          ? t('توقيع HMAC غير مطابق للسجل المشفر.', 'HMAC signature mismatch rejected before entry.')
                          : t('يدعم كاميرا الهاتف، قارئ الباركود USB، والتراجع الفوري Undo.', 'Supports camera, USB readers, Walk-In desk & Undo.')}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => triggerScan('valid')}
                    className="py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white transition"
                  >
                    {t('دخول سليم 200', 'Valid 200')}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerScan('duplicate')}
                    className="py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white transition"
                  >
                    {t('مكرر 409', 'Duplicate 409')}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerScan('forged')}
                    className="py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white transition"
                  >
                    {t('مزيف 403', 'Forged 403')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'crew' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#6E6E73] dark:text-zinc-300 flex items-center gap-1.5">
                <Mic className="w-4 h-4 text-[#0071E3]" />
                {t('حسابات الفريق المستقلة وبوابة المتحدثين الذاتية', 'Staff Workspaces (/staff) & Speaker Self-Service')}
              </span>
              <span className="text-[11px] text-[#0071E3] font-semibold">Role-Isolated RBAC</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {[
                {
                  role: t('منسق البوابة (Gate Crew)', 'Gate Officer (/staff + /gate)'),
                  detail: t('إثبات حضور الوردية + بادج منظم PNG + قفل شاشة بـ PIN مستقل', 'Shift clock-in, badge export, isolated PIN access'),
                },
                {
                  role: t('مسؤول PR والمتحدثين', 'PR Lead (/speaker/[token])'),
                  detail: t('رابط خاص للمتحدث لرفع الصورة والسلايدز ومراجعة الأجندة تلقائياً', 'Zero-login speaker links upload decks & bio cleanly'),
                },
                {
                  role: t('عارض وجناح راعي', 'Sponsor Booth (/exhibitor)'),
                  detail: t('مسح بطاقة أي زائر عند الجناح مع تقييم 1–5 وتصدير CSV فوري', 'Lead capture scanner with 1-5 rating & instant CSV'),
                },
                {
                  role: t('التشغيل والأزمات', 'Operations Lead (/admin/report)'),
                  detail: t('متابعة البلاغات الميدانية حتى الإغلاق + تقرير P&L وNPS للطباعة', 'Zone incident triage + print-ready executive debrief'),
                },
              ].map((card) => (
                <div key={card.role} className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] space-y-1">
                  <div className="font-bold text-[#1D1D1F] dark:text-white">{card.role}</div>
                  <p className="text-[11px] text-[#6E6E73] dark:text-zinc-300 leading-relaxed">{card.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'bus' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#6E6E73] dark:text-zinc-300 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#0071E3]" />
                {t('تكامل لحظي عبر Event Bus و Outbox المشفر', 'Transactional Outbox & Connector Routing')}
              </span>
              <button
                type="button"
                onClick={triggerBusSimulation}
                disabled={busRunning}
                className="px-3.5 py-1.5 rounded-full text-white text-[11px] font-semibold flex items-center gap-1.5 disabled:opacity-60 transition"
                style={{ background: accent }}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{busRunning ? t('جاري التشغيل...', 'Dispatching...') : t('تشغيل حدث حي', 'Simulate Event')}</span>
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {[
                {
                  step: 1,
                  title: '1. Domain Event Emitted: order.paid',
                  meta: 'PostgreSQL Outbox • Idempotent financial ledger lock',
                  status: busStep >= 1 ? 'QUEUED · 3ms' : 'WAITING',
                },
                {
                  step: 2,
                  title: '2. Rules Engine & Credential Vault',
                  meta: 'Generates signed QR boarding pass + invoice summary',
                  status: busStep >= 2 ? 'MATCHED · 6ms' : 'IDLE',
                },
                {
                  step: 3,
                  title: '3. Delivery: Telegram + Notion + Sheets + SMTP Pool',
                  meta: 'Automatic Dead-Letter retry guarantees zero dropped alerts',
                  status: busStep >= 3 ? '200 OK · 24ms' : 'PENDING',
                },
              ].map((node) => {
                const lit = busStep >= node.step;
                return (
                  <div
                    key={node.step}
                    className={`p-3 rounded-xl border transition flex items-center justify-between gap-3 ${
                      lit
                        ? 'bg-[#F5F5F7] dark:bg-[#2C2C2E] border-black/[0.08] dark:border-white/[0.12]'
                        : 'bg-white dark:bg-[#1D1D1F] border-black/[0.04] opacity-55'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Database className={`w-4 h-4 shrink-0 ${lit ? 'text-[#0071E3]' : 'text-[#6E6E73]'}`} />
                      <div className="min-w-0">
                        <div className="font-bold truncate" dir="ltr">
                          {node.title}
                        </div>
                        <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400 truncate" dir="ltr">
                          {node.meta}
                        </div>
                      </div>
                    </div>
                    <span
                      dir="ltr"
                      className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold shrink-0 tabular ${
                        lit ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'text-[#6E6E73]'
                      }`}
                    >
                      {node.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
