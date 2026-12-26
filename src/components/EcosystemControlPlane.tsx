'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Mic,
  QrCode,
  Store,
  Users,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface ProgressEntry {
  id: string;
  time: string;
  actorAr: string;
  actorEn: string;
  actionAr: string;
  actionEn: string;
  impactNodes: string[];
}

export function EcosystemControlPlane() {
  const { lang, t } = usePreferences();

  const [shiftsCheckedIn, setShiftsCheckedIn] = useState(34);
  const [revenueEgp, setRevenueEgp] = useState(142500);
  const [gateEntered, setGateEntered] = useState(618);
  const [sponsorLeads, setSponsorLeads] = useState(94);
  const [slidesReady, setSlidesReady] = useState(2);
  const [incidentsResolved, setIncidentsResolved] = useState(3);
  const [activeNodes, setActiveNodes] = useState<string[]>(['director', 'crew', 'gate']);
  const [feed, setFeed] = useState<ProgressEntry[]>([
    {
      id: 'init-1',
      time: '09:15',
      actorAr: 'سارة علي (منظمة بوابة B)',
      actorEn: 'Sara Ali (Gate B Crew)',
      actionAr: 'سجّلت حضور الوردية من /staff -> تحديث نسبة جاهزية الفريق إلى 85%',
      actionEn: 'Clocked in shift via /staff -> Team readiness updated to 85%',
      impactNodes: ['crew', 'director', 'gate'],
    },
    {
      id: 'init-2',
      time: '09:28',
      actorAr: 'جناح TechFlow الراعي',
      actorEn: 'TechFlow Sponsor Booth',
      actionAr: 'مسح بطاقة عميل VIP وتقييمه 5/5 -> تحديث عائد الرعاة في /admin',
      actionEn: 'Captured 5/5 VIP lead via /exhibitor -> Sponsor ROI updated live',
      impactNodes: ['sponsor', 'director', 'attendee'],
    },
  ]);

  const [velocitySeries, setVelocitySeries] = useState([
    { slot: '08:30', checkins: 48, leads: 8 },
    { slot: '09:00', checkins: 164, leads: 22 },
    { slot: '09:30', checkins: 392, leads: 58 },
    { slot: '10:00', checkins: 618, leads: 94 },
  ]);

  const fireRoleProgress = (kind: 'shift' | 'slides' | 'payment' | 'gate' | 'sponsor' | 'incident') => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    if (kind === 'shift') {
      setShiftsCheckedIn((v) => Math.min(40, v + 1));
      setActiveNodes(['crew', 'director', 'gate']);
      setFeed((prev) => [
        {
          id: `${Date.now()}`,
          time: nowTime,
          actorAr: 'أحمد محمود (متطوع استقبال)',
          actorEn: 'Ahmed Mahmoud (Logistics)',
          actionAr: 'أثبت حضور الوردية + حمّل بادج /staff -> جاهزية البوابات ارتفعت',
          actionEn: 'Verified /staff shift + downloaded badge -> Door readiness incremented',
          impactNodes: ['crew', 'director'],
        },
        ...prev.slice(0, 4),
      ]);
    } else if (kind === 'slides') {
      setSlidesReady((v) => Math.min(3, v + 1));
      setActiveNodes(['pr', 'director', 'attendee']);
      setFeed((prev) => [
        {
          id: `${Date.now()}`,
          time: nowTime,
          actorAr: 'نادية الشناوي (متحدث رئيسي)',
          actorEn: 'Nadia El-Shenawy (Keynote)',
          actionAr: 'رفعت العرض v3 من /speaker/[token] -> جاهز على شاشة /projector',
          actionEn: 'Uploaded Slide Deck v3 via /speaker -> Pushed live to /projector',
          impactNodes: ['pr', 'director'],
        },
        ...prev.slice(0, 4),
      ]);
    } else if (kind === 'payment') {
      setRevenueEgp((v) => v + 1200);
      setActiveNodes(['finance', 'director', 'attendee']);
      setFeed((prev) => [
        {
          id: `${Date.now()}`,
          time: nowTime,
          actorAr: 'مراجعة المالية + InstaPay',
          actorEn: 'Finance Ops + InstaPay',
          actionAr: 'اعتماد إيصال VIP (+1,200 EGP) -> إرسال تذكرة HMAC وإشعار Telegram',
          actionEn: 'Approved VIP proof (+1,200 EGP) -> Minted signed ticket + Telegram alert',
          impactNodes: ['finance', 'attendee', 'director'],
        },
        ...prev.slice(0, 4),
      ]);
    } else if (kind === 'gate') {
      const nextCount = gateEntered + 24;
      setGateEntered(nextCount);
      setActiveNodes(['gate', 'attendee', 'director']);
      setVelocitySeries((prev) => [
        ...prev.slice(0, 3),
        { slot: nowTime, checkins: nextCount, leads: sponsorLeads },
      ]);
      setFeed((prev) => [
        {
          id: `${Date.now()}`,
          time: nowTime,
          actorAr: 'البوابة الرئيسية + ورشة AI',
          actorEn: 'Main Turnstile + Workshop IN/OUT',
          actionAr: 'دخول +24 مشارك وتحديث ساعات الاعتماد CME/CPD لحظياً',
          actionEn: '+24 check-ins synced & IN/OUT accreditation hours updated live',
          impactNodes: ['gate', 'director'],
        },
        ...prev.slice(0, 4),
      ]);
    } else if (kind === 'sponsor') {
      const nextLeads = sponsorLeads + 6;
      setSponsorLeads(nextLeads);
      setActiveNodes(['sponsor', 'attendee', 'director']);
      setVelocitySeries((prev) => [
        ...prev.slice(0, 3),
        { slot: nowTime, checkins: gateEntered, leads: nextLeads },
      ]);
      setFeed((prev) => [
        {
          id: `${Date.now()}`,
          time: nowTime,
          actorAr: 'جناح الراعي البلاتيني (/exhibitor)',
          actorEn: 'Platinum Booth (/exhibitor)',
          actionAr: 'مسح +6 عملاء مهتمين (5/5) -> تحديث تقرير الـ ROI والتصدير الفوري',
          actionEn: 'Captured +6 qualified leads (5/5) -> Sponsor ROI report updated',
          impactNodes: ['sponsor', 'director'],
        },
        ...prev.slice(0, 4),
      ]);
    } else {
      setIncidentsResolved((v) => v + 1);
      setActiveNodes(['crew', 'gate', 'director']);
      setFeed((prev) => [
        {
          id: `${Date.now()}`,
          time: nowTime,
          actorAr: 'بلاغ عاجل من الميدان -> غرفة العمليات',
          actorEn: 'Critical Zone Alert -> Command Room',
          actionAr: 'تصعيد نفاد شحن تابلت البوابة B وتبديله بالبديل خلال 3 دقائق',
          actionEn: 'Escalated Gate B tablet swap & resolved live in 3 minutes',
          impactNodes: ['crew', 'director'],
        },
        ...prev.slice(0, 4),
      ]);
    }
  };

  const deptReadiness = [
    { dept: t('الورديات', 'Shifts'), pct: Math.round((shiftsCheckedIn / 40) * 100) },
    { dept: t('البوابات', 'Doors'), pct: Math.min(100, Math.round((gateEntered / 800) * 100)) },
    { dept: t('المتحدثون', 'Speakers'), pct: Math.round((slidesReady / 3) * 100) },
    { dept: t('الرعاة', 'Sponsors'), pct: Math.min(100, Math.round((sponsorLeads / 120) * 100)) },
  ];

  const nodes: Node[] = useMemo(() => {
    const mkStyle = (id: string) => {
      const lit = activeNodes.includes(id);
      return {
        borderRadius: '14px',
        padding: '10px 14px',
        fontSize: '12px',
        fontWeight: 700,
        border: lit ? '2px solid #0071E3' : '1px solid rgba(0,0,0,0.12)',
        background: lit ? '#0071E3' : '#FFFFFF',
        color: lit ? '#FFFFFF' : '#1D1D1F',
        boxShadow: lit ? '0 10px 25px -8px rgba(0,113,227,0.45)' : '0 2px 8px rgba(0,0,0,0.05)',
        width: 175,
      };
    };

    return [
      { id: 'director', position: { x: 240, y: 18 }, data: { label: t('1. المدير وغرفة العمليات (/admin)', '1. Director Ops (/admin)') }, style: mkStyle('director') },
      { id: 'pr', position: { x: 20, y: 120 }, data: { label: t('2. المتحدثون والـ PR (/speaker)', '2. PR & Speakers (/speaker)') }, style: mkStyle('pr') },
      { id: 'finance', position: { x: 240, y: 120 }, data: { label: t('3. التذاكر والمالية (/register)', '3. Commerce (/register)') }, style: mkStyle('finance') },
      { id: 'crew', position: { x: 460, y: 120 }, data: { label: t('4. المتطوع والورديات (/staff)', '4. Crew Shifts (/staff)') }, style: mkStyle('crew') },
      { id: 'gate', position: { x: 110, y: 235 }, data: { label: t('5. البوابات الأوفلاين (/gate)', '5. Door Scanner (/gate)') }, style: mkStyle('gate') },
      { id: 'sponsor', position: { x: 370, y: 235 }, data: { label: t('6. الراعي والعارض (/exhibitor)', '6. Sponsor Booth (/exhibitor)') }, style: mkStyle('sponsor') },
      { id: 'attendee', position: { x: 240, y: 345 }, data: { label: t('7. الحاضر والشهادة (/verify)', '7. Attendee & Cert (/verify)') }, style: mkStyle('attendee') },
    ];
  }, [activeNodes, t]);

  const edges: Edge[] = useMemo(() => {
    const pairs: Array<[string, string]> = [
      ['pr', 'director'],
      ['finance', 'director'],
      ['crew', 'director'],
      ['finance', 'gate'],
      ['crew', 'gate'],
      ['gate', 'attendee'],
      ['sponsor', 'attendee'],
      ['sponsor', 'director'],
      ['pr', 'attendee'],
    ];
    return pairs.map(([source, target]) => {
      const lit = activeNodes.includes(source) && activeNodes.includes(target);
      return {
        id: `${source}-${target}`,
        source,
        target,
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed, color: lit ? '#0071E3' : '#9CA3AF' },
        style: {
          stroke: lit ? '#0071E3' : '#CBD5E1',
          strokeWidth: lit ? 2.4 : 1.5,
        },
      };
    });
  }, [activeNodes]);

  return (
    <section className="bg-[#F5F5F7] dark:bg-[#111113] py-20 sm:py-24 text-[#1D1D1F] dark:text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-3xl space-y-2.5">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            {t(
              '7 حسابات متصلة لحظياً: من المتطوع على الباب إلى الراعي إلى المدير العام',
              '7 Live Connected Role Accounts — Every Team Update Flows Automatically'
            )}
          </h2>
          <p className="text-sm sm:text-base text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
            {t(
              'اضغط على أي إجراء ميداني بالأسفل لترى في نفس اللحظة كيف تتفاعل خريطة الأدوار، وتتحدث رسوم الإحصائيات التحليلية، ويصل التقدم لغرفة المدير.',
              'Trigger any live field action below to watch the @xyflow/react role graph illuminate, Recharts telemetry spike, and progress flow straight to leadership.'
            )}
          </p>
        </div>

        {/* Interactive Multi-Role Action Triggers */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'shift', icon: Users, label: t('1. متطوع يثبت وردية (/staff)', '1. Volunteer Clocks In'), route: '/staff' },
            { id: 'slides', icon: Mic, label: t('2. متحدث يرفع Slides', '2. Speaker Uploads Slides'), route: '/projector' },
            { id: 'payment', icon: CreditCard, label: t('3. اعتماد إيصال InstaPay', '3. Approve InstaPay'), route: '/register' },
            { id: 'gate', icon: QrCode, label: t('4. دخول +24 من البوابة', '4. +24 Gate Scans'), route: '/gate' },
            { id: 'sponsor', icon: Store, label: t('5. راعي يمسح +6 عملاء', '5. Sponsor Captures Leads'), route: '/exhibitor' },
            { id: 'incident', icon: AlertTriangle, label: t('6. حل بلاغ طوارئ حي', '6. Resolve Live Incident'), route: '/admin' },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => fireRoleProgress(btn.id as 'shift' | 'slides' | 'payment' | 'gate' | 'sponsor' | 'incident')}
                className="h-9 px-3.5 rounded-full bg-white dark:bg-[#1D1D1F] hover:bg-[#0071E3] hover:text-white border border-black/[0.06] dark:border-white/[0.1] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition"
              >
                <Icon className="w-3.5 h-3.5 text-[#0071E3] group-hover:text-white" />
                {btn.label}
              </button>
            );
          })}
        </div>

        {/* 12-Col Synchronized Graph + Live Recharts Telemetry */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Left 7 Cols: Interactive @xyflow/react Ecosystem Graph */}
          <div className="lg:col-span-7 min-w-0 rounded-2xl bg-white dark:bg-[#1D1D1F] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#0071E3]" />
                {t('خريطة تدفق البيانات بين الحسابات السبع (@xyflow/react)', 'Live 7-Account Data Topology (@xyflow/react)')}
              </span>
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400" dir="ltr">
                Realtime Sync
              </span>
            </div>

            <div className="h-[410px] w-full bg-[#FAFAFC]" dir="ltr">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                fitView
                nodesDraggable={false}
                nodesConnectable={false}
                zoomOnScroll={false}
              >
                <Background gap={18} size={1} color="#E5E5EA" />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>
          </div>

          {/* Right 5 Cols: Real Live Recharts Analytics + Live Cross-Role Progress Feed */}
          <div className="lg:col-span-5 min-w-0 flex flex-col justify-between gap-4">
            {/* Live KPI Strip */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white dark:bg-[#1D1D1F] p-4 border border-black/[0.05] dark:border-white/[0.08]">
                <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('إجمالي الحضور', 'Door Check-Ins')}</div>
                <div className="text-2xl font-bold tabular mt-0.5" dir="ltr">{gateEntered}</div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#1D1D1F] p-4 border border-black/[0.05] dark:border-white/[0.08]">
                <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('صافي المبيعات', 'Ticket Revenue')}</div>
                <div className="text-2xl font-bold tabular text-[#0071E3] mt-0.5" dir="ltr">
                  {revenueEgp.toLocaleString('en-US')} EGP
                </div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#1D1D1F] p-4 border border-black/[0.05] dark:border-white/[0.08]">
                <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('جاهزية الورديات', 'Shift Coverage')}</div>
                <div className="text-2xl font-bold tabular text-emerald-600 mt-0.5" dir="ltr">
                  {shiftsCheckedIn} / 40
                </div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#1D1D1F] p-4 border border-black/[0.05] dark:border-white/[0.08]">
                <div className="text-[11px] text-[#6E6E73] dark:text-zinc-400">{t('عملاء الرعاة + الأزمات', 'Sponsor Leads / Ops')}</div>
                <div className="text-2xl font-bold tabular mt-0.5" dir="ltr">
                  {sponsorLeads} · {incidentsResolved} OK
                </div>
              </div>
            </div>

            {/* Live Recharts Split Visualization */}
            <div className="rounded-2xl bg-white dark:bg-[#1D1D1F] p-4 border border-black/[0.05] dark:border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{t('تحليل تدفق البوابات والجاهزية الفوري', 'Live Door Velocity & Dept Readiness')}</span>
                <span className="font-mono text-[10px] text-[#6E6E73]" dir="ltr">Recharts</span>
              </div>
              <div className="grid grid-cols-2 gap-3 h-32" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={velocitySeries}>
                    <XAxis dataKey="slot" hide />
                    <YAxis hide />
                    <Tooltip />
                    <Area type="monotone" dataKey="checkins" stroke="#0071E3" fill="#0071E3" fillOpacity={0.18} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptReadiness}>
                    <XAxis dataKey="dept" tick={{ fontSize: 10 }} />
                    <YAxis hide domain={[0, 100]} />
                    <Tooltip />
                    <Bar dataKey="pct" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Live Team Progress Stream */}
            <div className="rounded-2xl bg-white dark:bg-[#1D1D1F] p-4 border border-black/[0.05] dark:border-white/[0.08] space-y-2.5 flex-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{t('سجل تقدم الفريق الحي إلى لوحة المدير', 'Live Team Progress Dispatched to Director')}</span>
                <Link href="/admin/report" className="text-[#0071E3] hover:underline inline-flex items-center gap-0.5">
                  {t('تقرير الإدارة', 'Full Report')}
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="space-y-2 max-h-36 overflow-y-auto">
                {feed.map((entry) => (
                  <div key={entry.id} className="p-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[11px] flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-bold flex items-center gap-1.5">
                        <span className="font-mono text-[#0071E3]" dir="ltr">{entry.time}</span>
                        <span className="truncate">{lang === 'ar' ? entry.actorAr : entry.actorEn}</span>
                      </div>
                      <p className="text-[#6E6E73] dark:text-zinc-300 truncate">
                        {lang === 'ar' ? entry.actionAr : entry.actionEn}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Direct Live Workspace Directory */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
          {[
            { href: '/admin', title: t('المدير', 'Director'), sub: t('غرفة العمليات', 'Command') },
            { href: '/staff', title: t('المتطوع', 'Crew'), sub: t('الورديات والبلاغات', 'Shifts') },
            { href: '/gate', title: t('البوابات', 'Doors'), sub: t('أوفلاين QR', 'Offline Scan') },
            { href: '/register', title: t('المالية', 'Commerce'), sub: t('InstaPay وباقات', 'Checkout') },
            { href: '/exhibitor', title: t('الراعي', 'Sponsor'), sub: t('مسح العملاء', 'Booth ROI') },
            { href: '/projector', title: t('المسرح', 'Stage'), sub: t('البروجكتور الحي', 'Projector') },
            { href: '/verify', title: t('الشهادات', 'Verify'), sub: t('بصمة SHA-256', 'Audit Certs') },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-xl bg-white dark:bg-[#1D1D1F] p-3 border border-black/[0.06] dark:border-white/[0.08] hover:border-[#0071E3] transition flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-bold truncate">{item.title}</div>
                <div className="text-[10px] text-[#6E6E73] truncate">{item.sub}</div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#0071E3] shrink-0" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
