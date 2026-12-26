'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ReactFlow,
  Background,
  MarkerType,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Mic,
  QrCode,
  ShieldAlert,
  Store,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

type StudioLens = 'command' | 'scanner' | 'roles' | 'bus';

export function ProductWorkspaceShowcase({
  eventName,
  accent = '#0071E3',
}: {
  eventName: string;
  accent?: string;
}) {
  const { lang, t } = usePreferences();
  const [lens, setLens] = useState<StudioLens>('command');
  const [shiftsChecked, setShiftsChecked] = useState(36);
  const [doorEntered, setDoorEntered] = useState(642);
  const [leadsCount, setLeadsCount] = useState(94);
  const [revenueEgp, setRevenueEgp] = useState(142500);
  const [scanResult, setScanResult] = useState<'valid' | 'duplicate' | 'forged'>('valid');
  const [scanLineY, setScanLineY] = useState(14);
  const [busStep, setBusStep] = useState(3);
  const [busRunning, setBusRunning] = useState(false);

  const [series, setSeries] = useState([
    { time: '08:30', door: 90, leads: 12 },
    { time: '09:00', door: 240, leads: 34 },
    { time: '09:30', door: 460, leads: 62 },
    { time: '10:00', door: 642, leads: 94 },
  ]);

  const fireLiveAction = (type: 'shift' | 'gate' | 'sponsor' | 'payment') => {
    if (type === 'shift') setShiftsChecked((s) => Math.min(40, s + 1));
    if (type === 'payment') setRevenueEgp((r) => r + 1200);
    if (type === 'gate') {
      const next = doorEntered + 28;
      setDoorEntered(next);
      setSeries((p) => [...p.slice(0, 3), { time: '10:15', door: next, leads: leadsCount }]);
    }
    if (type === 'sponsor') {
      const next = leadsCount + 8;
      setLeadsCount(next);
      setSeries((p) => [...p.slice(0, 3), { time: '10:15', door: doorEntered, leads: next }]);
    }
  };

  const triggerScan = (outcome: 'valid' | 'duplicate' | 'forged') => {
    setScanLineY((y) => (y === 14 ? 82 : 14));
    setScanResult(outcome);
  };

  const triggerBusSimulation = () => {
    if (busRunning) return;
    setBusRunning(true);
    setBusStep(1);
    setTimeout(() => setBusStep(2), 300);
    setTimeout(() => {
      setBusStep(3);
      setBusRunning(false);
    }, 620);
  };

  const flowNodes: Node[] = useMemo(
    () => [
      { id: 'director', position: { x: 175, y: 12 }, data: { label: t('المدير وغرفة العمليات', 'Director Console') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 700, background: '#1D1D1F', color: '#fff', border: 'none', width: 155 } },
      { id: 'crew', position: { x: 20, y: 108 }, data: { label: t('المتطوع والورديات', 'Field Crew') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#F5F5F7', color: '#1D1D1F', border: '1px solid #E5E5EA', width: 145 } },
      { id: 'speaker', position: { x: 180, y: 108 }, data: { label: t('المتحدث والـ PR', 'Speakers Desk') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#F5F5F7', color: '#1D1D1F', border: '1px solid #E5E5EA', width: 145 } },
      { id: 'sponsor', position: { x: 340, y: 108 }, data: { label: t('الراعي والمعرض', 'Sponsor Booth') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#F5F5F7', color: '#1D1D1F', border: '1px solid #E5E5EA', width: 145 } },
      { id: 'gate', position: { x: 95, y: 205 }, data: { label: t('البوابة الأوفلاين', 'Offline Gate') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 700, background: '#0071E3', color: '#fff', border: 'none', width: 145 } },
      { id: 'cert', position: { x: 265, y: 205 }, data: { label: t('الشهادة الموثقة', 'Audited Cert') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', width: 145 } },
    ],
    [t]
  );

  const flowEdges: Edge[] = useMemo(
    () => [
      { id: 'e1', source: 'crew', target: 'director', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#0071E3' }, style: { stroke: '#0071E3' } },
      { id: 'e2', source: 'speaker', target: 'director', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#0071E3' }, style: { stroke: '#0071E3' } },
      { id: 'e3', source: 'sponsor', target: 'director', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#0071E3' }, style: { stroke: '#0071E3' } },
      { id: 'e4', source: 'crew', target: 'gate', animated: true, style: { stroke: '#94A3B8' } },
      { id: 'e5', source: 'gate', target: 'cert', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#10B981' }, style: { stroke: '#10B981' } },
      { id: 'e6', source: 'sponsor', target: 'cert', animated: true, style: { stroke: '#94A3B8' } },
    ],
    []
  );

  const lenses: { id: StudioLens; label: string; icon: typeof ClipboardCheck }[] = [
    { id: 'command', label: t('غرفة العمليات', 'Command Room'), icon: ClipboardCheck },
    { id: 'scanner', label: t('ماسح البوابة', 'Gate Scanner'), icon: QrCode },
    { id: 'roles', label: t('ترابط الـ 7 أدوار', 'Connected Team'), icon: Users },
    { id: 'bus', label: t('محرك Event Bus', 'Event Bus'), icon: Workflow },
  ];

  return (
    <section className="bg-[#F5F5F7] dark:bg-[#111113] py-20 sm:py-24 text-[#1D1D1F] dark:text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            {t('مساحة عمل موحدة تربط كل فرد في الفريق بالقرار اللحظي', 'One unified workspace connecting crew, gates, sponsors, and leadership')}
          </h2>
          <p className="text-sm sm:text-base text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
            {t(
              'استكشف الشاشات الحية من منظور المدير، فريق البوابات، المتحدثين، والأتمتة الخلفية في مكان واحد.',
              'Inspect live operations across Command Room telemetry, offline door scanners, connected role accounts, and event automation.'
            )}
          </p>
        </div>

        {/* Single Apple Studio Window Container */}
        <div className="rounded-2xl bg-white dark:bg-[#1D1D1F] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.12)] overflow-hidden">
          {/* Header Rail */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span dir="ltr" className="text-xs font-semibold truncate">
                {eventName}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-[#F5F5F7] dark:bg-[#2C2C2E] p-1 rounded-full">
              {lenses.map((item) => {
                const Icon = item.icon;
                const active = lens === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLens(item.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
                      active
                        ? 'bg-white dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white shadow-sm font-semibold'
                        : 'text-[#6E6E73] dark:text-zinc-300 hover:text-[#1D1D1F]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" style={active ? { color: accent } : undefined} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Stage View */}
          <div className="p-5 sm:p-8 min-h-[360px] flex flex-col justify-between gap-6">
            {lens === 'command' && (
              <div className="grid lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('الحضور الفعلي', 'Checked In')}</div>
                      <div className="text-2xl font-bold tabular mt-0.5" dir="ltr">{doorEntered}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('صافي التذاكر', 'Revenue')}</div>
                      <div className="text-xl font-bold tabular text-[#0071E3] mt-0.5" dir="ltr">
                        {revenueEgp.toLocaleString('en-US')} EGP
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('ورديات الفريق', 'Staff Shifts')}</div>
                      <div className="text-xl font-bold tabular text-emerald-600 mt-0.5" dir="ltr">{shiftsChecked} / 40</div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('عملاء الرعاة', 'Booth Leads')}</div>
                      <div className="text-xl font-bold tabular mt-0.5" dir="ltr">{leadsCount}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fireLiveAction('gate')}
                      className="px-3 py-1.5 rounded-full bg-[#0071E3] text-white text-xs font-medium hover:opacity-90 transition"
                    >
                      {t('+28 مسح بوابة', '+28 Gate Scans')}
                    </button>
                    <button
                      type="button"
                      onClick={() => fireLiveAction('sponsor')}
                      className="px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-xs font-medium hover:bg-black/[0.06]"
                    >
                      {t('+8 عميل راعٍ', '+8 Booth Leads')}
                    </button>
                    <button
                      type="button"
                      onClick={() => fireLiveAction('payment')}
                      className="px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-xs font-medium hover:bg-black/[0.06]"
                    >
                      {t('+اعتماد InstaPay', '+Approve InstaPay')}
                    </button>
                    <button
                      type="button"
                      onClick={() => fireLiveAction('shift')}
                      className="px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-xs font-medium hover:bg-black/[0.06]"
                    >
                      {t('+إثبات وردية', '+Clock-In Shift')}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 h-56 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] p-4 flex flex-col justify-between" dir="ltr">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#1D1D1F] dark:text-white">
                    <span>{lang === 'ar' ? 'سرعة الدخول ومعدل تفاعل المعرض' : 'Live Gate Velocity & Sponsor Footfall'}</span>
                    <span className="font-mono text-[10px] text-emerald-600">Live Telemetry</span>
                  </div>
                  <div className="flex-1 pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={series}>
                        <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                        <YAxis hide />
                        <Tooltip />
                        <Area type="monotone" dataKey="door" stroke="#0071E3" fill="#0071E3" fillOpacity={0.14} strokeWidth={2.5} />
                        <Area type="monotone" dataKey="leads" stroke="#10B981" fill="#10B981" fillOpacity={0.14} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {lens === 'scanner' && (
              <div className="grid sm:grid-cols-12 gap-5 items-center">
                <div className="sm:col-span-5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] p-6 flex flex-col items-center justify-center relative overflow-hidden">
                  <motion.div
                    animate={{ top: `${scanLineY}%` }}
                    transition={{ duration: 0.4, ease: 'easeInOut' }}
                    className="absolute inset-x-6 h-0.5 bg-[#0071E3]"
                  />
                  <QrCode className="w-28 h-28 text-[#1D1D1F] dark:text-white" strokeWidth={1.25} />
                  <span dir="ltr" className="mt-2 font-mono text-[11px] text-[#6E6E73]">
                    Offline IndexedDB Ready · Anti-Passback
                  </span>
                </div>

                <div className="sm:col-span-7 space-y-4">
                  <div
                    className={`p-5 rounded-xl border text-xs transition ${
                      scanResult === 'valid'
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                        : scanResult === 'duplicate'
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500/30 text-amber-900 dark:text-amber-200'
                          : 'bg-rose-50 dark:bg-rose-950/30 border-rose-500/30 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    <div className="font-bold text-sm flex items-center gap-2">
                      {scanResult === 'valid' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-amber-600" />
                      )}
                      {scanResult === 'valid'
                        ? t('دخول مُعتمد 200', 'Entry Authorized 200')
                        : scanResult === 'duplicate'
                          ? t('تذكرة مكررة 409 — تم الدخول مسبقاً', '409 Duplicate Blocked')
                          : t('توقيع مزيف 403 — مرفوض', '403 Invalid Signature')}
                    </div>
                    <p className="mt-1.5 opacity-85">
                      {scanResult === 'valid'
                        ? t('التوقيع الرقمي سليم، وسُجّل الدخول مع احتساب ساعات الورشة.', 'Cryptographic token verified and attendance timestamped.')
                        : scanResult === 'duplicate'
                          ? t('سُجلت هذه التذكرة عند البوابة الرئيسية 10:14 AM وتم منع تكرارها ذرياً.', 'Already checked in at Main Door @ 10:14 AM.')
                          : t('التوكن لا يطابق المفتاح السري للمنظمة.', 'HMAC signature mismatch rejected before door release.')}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs font-medium">
                    <button type="button" onClick={() => triggerScan('valid')} className="py-2.5 rounded-full bg-emerald-600 text-white">
                      {t('دخول سليم 200', 'Valid 200')}
                    </button>
                    <button type="button" onClick={() => triggerScan('duplicate')} className="py-2.5 rounded-full bg-amber-500 text-white">
                      {t('مكرر 409', 'Duplicate 409')}
                    </button>
                    <button type="button" onClick={() => triggerScan('forged')} className="py-2.5 rounded-full bg-rose-600 text-white">
                      {t('مزيف 403', 'Forged 403')}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {lens === 'roles' && (
              <div className="grid lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-7 h-[270px] rounded-xl border border-black/[0.06] overflow-hidden bg-white" dir="ltr">
                  <ReactFlow
                    nodes={flowNodes}
                    edges={flowEdges}
                    fitView
                    nodesDraggable={false}
                    nodesConnectable={false}
                    zoomOnScroll={false}
                    style={{ backgroundColor: '#ffffff' }}
                  >
                    <Background gap={18} size={1} color="#E5E5EA" />
                  </ReactFlow>
                </div>
                <div className="lg:col-span-5 space-y-3 text-xs">
                  {[
                    { icon: Users, title: t('حساب لكل متطوع ومنظم', 'Staff Workspaces'), href: '/staff' },
                    { icon: Mic, title: t('رابط ذاتي للمتحدث والـ Slides', 'Speaker Portal'), href: '/live' },
                    { icon: Store, title: t('ماسح عملاء للعارضين والرعاة', 'Exhibitor App'), href: '/exhibitor' },
                    { icon: ClipboardCheck, title: t('تقرير الإغلاق التنفيذي للمدير', 'Executive Report'), href: '/admin/report' },
                  ].map((r) => {
                    const Icon = r.icon;
                    return (
                      <Link
                        key={r.href}
                        href={r.href}
                        className="p-3 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-between hover:bg-black/[0.06] transition"
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          <Icon className="w-4 h-4 text-[#0071E3]" />
                          {r.title}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#0071E3]" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {lens === 'bus' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#6E6E73] dark:text-zinc-300 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-[#0071E3]" />
                    {t('ناقل الأحداث Transactional Outbox والتكامل المشفر', 'Transactional Outbox & Connector Routing')}
                  </span>
                  <button
                    type="button"
                    onClick={triggerBusSimulation}
                    disabled={busRunning}
                    className="px-3.5 py-1.5 rounded-full text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
                    style={{ background: accent }}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{busRunning ? t('جاري البث...', 'Dispatching...') : t('تشغيل الحدث', 'Fire Event')}</span>
                  </button>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  {[
                    {
                      step: 1,
                      title: '1. Domain Event Emitted: order.paid',
                      meta: 'PostgreSQL Outbox · Idempotent lock',
                      status: busStep >= 1 ? 'QUEUED · 3ms' : 'WAIT',
                    },
                    {
                      step: 2,
                      title: '2. Sign Pass & Rules Vault',
                      meta: 'AES-256-GCM credentials decrypted',
                      status: busStep >= 2 ? 'MATCHED · 6ms' : 'IDLE',
                    },
                    {
                      step: 3,
                      title: '3. Deliver Telegram + Notion + Mail',
                      meta: '3-Tier SMTP + Dead-Letter safe',
                      status: busStep >= 3 ? '200 OK · 24ms' : 'PENDING',
                    },
                  ].map((node) => {
                    const lit = busStep >= node.step;
                    return (
                      <div
                        key={node.step}
                        className={`p-4 rounded-xl border transition space-y-2 ${
                          lit
                            ? 'bg-[#F5F5F7] dark:bg-[#2C2C2E] border-black/[0.06]'
                            : 'bg-white opacity-55 border-black/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Database className="w-4 h-4 text-[#0071E3]" />
                          <span dir="ltr" className="font-mono text-[10px] font-semibold text-emerald-600 tabular">
                            {node.status}
                          </span>
                        </div>
                        <div className="font-bold text-[#1D1D1F] dark:text-white" dir="ltr">{node.title}</div>
                        <div className="text-[11px] text-[#6E6E73] dark:text-zinc-300" dir="ltr">{node.meta}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Single Clean Role Navigation Footer inside Showcase */}
            <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E6E73]">
              <span>{t('روابط مباشرة لحسابات النظام الفعلية:', 'Open live accounts directly:')}</span>
              <div className="flex flex-wrap gap-3 font-medium text-[#0071E3]">
                <Link href="/admin" className="hover:underline">{t('لوحة المدير', 'Admin')}</Link>
                <Link href="/staff" className="hover:underline">{t('بوابة الفريق', 'Staff')}</Link>
                <Link href="/gate" className="hover:underline">{t('البوابة', 'Gate')}</Link>
                <Link href="/exhibitor" className="hover:underline">{t('العارضين', 'Exhibitor')}</Link>
                <Link href="/projector" className="hover:underline">{t('البروجكتور', 'Projector')}</Link>
                <Link href="/verify" className="hover:underline">{t('الشهادات', 'Verify')}</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
