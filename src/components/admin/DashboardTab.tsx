'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Activity,
  Award,
  BellRing,
  Building2,
  CheckCircle2,
  DoorOpen,
  ExternalLink,
  Mail,
  Mic,
  Radio,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { StudioEmptyState, StudioSurface } from '@/components/ui/StudioPrimitives';
import {
  BreakdownBarChart,
  GateVelocityGauge,
  RegistrationTimelineChart,
} from './DashboardCharts';
import type {
  AdminDomainEventSummary,
  AdminEmailCampaign,
  AdminEvent,
  AdminSpeakerSummary,
  AdminSponsorSummary,
  AdminStats,
  AdminTeamMember,
} from './AdminTypes';

export function DashboardTab({
  event,
  stats,
  campaigns,
  teamMembers = [],
  sponsors = [],
  speakers = [],
  domainEvents = [],
  opsTasks = [],
  opsIncidents = [],
  realtimeLive,
  dbHealthOk,
  onNavigateTab,
  onRefresh,
}: {
  event: AdminEvent | null;
  stats: AdminStats | null;
  campaigns?: AdminEmailCampaign[];
  teamMembers?: AdminTeamMember[];
  sponsors?: AdminSponsorSummary[];
  speakers?: AdminSpeakerSummary[];
  domainEvents?: AdminDomainEventSummary[];
  opsTasks?: Array<{ id: string; status: string }>;
  opsIncidents?: Array<{ id: string; status: string }>;
  realtimeLive: boolean;
  dbHealthOk: boolean | null;
  onNavigateTab?: (tab: 'dashboard' | 'team' | 'crm' | 'tickets' | 'pr' | 'ops' | 'certificates' | 'settings' | 'automations') => void;
  onRefresh?: () => Promise<void>;
}) {
  const { t } = usePreferences();
  const [cronBusy, setCronBusy] = useState(false);
  const [cronNotice, setCronNotice] = useState('');
  const [bootBusy, setBootBusy] = useState(false);
  const [bootCreds, setBootCreds] = useState<Array<{ roleLabel: string; email: string; password: string; portalPath: string }>>([]);

  async function bootstrapDemoCrew() {
    if (!event) return;
    setBootBusy(true);
    try {
      const res = await fetch('/api/admin/bootstrap-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: event.id }),
      });
      const json = await res.json();
      if (res.ok) {
        setBootCreds(json.credentials || []);
        if (onRefresh) await onRefresh();
      }
    } finally {
      setBootBusy(false);
    }
  }

  async function triggerRemindersNow() {
    setCronBusy(true);
    setCronNotice('');
    try {
      const res = await fetch('/api/cron/reminders', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setCronNotice(
          t(
            `تم فحص ${data.eventsChecked} فعاليات وإرسال ${data.sentCount} تذكير بنجاح`,
            `Checked ${data.eventsChecked} event(s), sent ${data.sentCount} reminders`
          )
        );
      } else {
        setCronNotice(data.error || 'Reminder trigger failed');
      }
    } finally {
      setCronBusy(false);
    }
  }

  const total = stats?.totalRegistered || 0;
  const sent = stats?.ticketsSent || 0;
  const checked = stats?.checkedInCount || 0;
  const certs = stats?.certificatesIssued || 0;
  const accent = event?.accent_color || '#0071E3';
  const emailStats = stats?.emailStats;
  const emailPoolReady = (emailStats?.activeSenders || 0) > 0;

  const kpis = [
    {
      label: t('إجمالي المسجلين', 'Registered'),
      value: total,
      sub: `${stats?.walkInCount || 0} Walk-in • ${stats?.volunteerOptInCount || 0} ${t('تطوع', 'volunteers')}`,
      icon: Users,
      delta: `${event?.capacity ? Math.min(100, Math.round((total / event.capacity) * 100)) : 0}% ${t('إشغال', 'cap')}`,
    },
    {
      label: t('التذاكر المرسلة', 'Tickets Dispatched'),
      value: sent,
      sub: total ? `${Math.round((sent / total) * 100)}% ${t('مُرسل أو مستلم', 'delivered')}` : '0%',
      icon: Ticket,
      delta: `${Math.max(0, total - sent)} ${t('متبقي', 'pending')}`,
    },
    {
      label: t('الحضور الفعلي بالبوابة', 'Checked-in at Gate'),
      value: checked,
      sub: total ? `${Math.round((checked / total) * 100)}% ${t('معدل التحول', 'turnout')}` : '0%',
      icon: UserCheck,
      delta: `${stats?.bi?.scansLast15Min || 0} / 15m`,
    },
    {
      label: t('سعة البريد اليومية', 'Email Pool Remaining'),
      value: emailStats?.poolRemainingToday || 0,
      sub: `${emailStats?.activeSenders || 0} ${t('حساب نشط', 'active')} • ${emailStats?.poolSentToday || 0}/${emailStats?.poolDailyCapacity || 0}`,
      icon: Mail,
      delta: emailPoolReady ? 'POOL OK' : 'SETUP',
    },
  ];

  const categories = Object.entries(stats?.categoryBreakdown || {});
  const gates = Object.entries(stats?.gateBreakdown || {}).sort((a, b) => b[1] - a[1]);
  const sources = Object.entries(stats?.sourceBreakdown || {}).sort((a, b) => b[1] - a[1]);

  const categoryChartItems = useMemo(
    () => categories.map(([name, info]) => ({ name, value: info.registered, secondary: info.checkedIn })),
    [categories]
  );

  const revenueOrSourceItems = useMemo(() => {
    const revTiers = stats?.bi?.revenueByTier || [];
    if (revTiers.some((r) => r.revenueCents > 0 || r.soldCount > 0)) {
      return revTiers.map((r) => ({ name: r.name, value: Math.round(r.revenueCents / 100) }));
    }
    return sources.slice(0, 6).map(([src, count]) => ({
      name: src.replace(/^ref:/, '@'),
      value: count,
    }));
  }, [stats?.bi?.revenueByTier, sources]);

  const hasPaidRevenue = (stats?.bi?.revenueByTier || []).some((r) => r.revenueCents > 0);

  const readiness = [
    { ok: dbHealthOk === true, label: t('اتصال قاعدة البيانات (/api/health)', 'Database Health (/api/health)') },
    { ok: Boolean(event), label: t('إعداد الفعالية النشطة والتاريخ', 'Active Event Configuration') },
    { ok: Boolean(event?.kiosk_pin), label: t('تفعيل رمز البوابة Gate PIN', 'Event Gate PIN Configured') },
    { ok: emailPoolReady, label: t('تفعيل حساب إرسال بريد واحد على الأقل', 'Email Sender Pool Configured') },
    { ok: realtimeLive, label: t('بث Supabase Realtime النشط', 'Supabase Realtime Active') },
    { ok: total > 0, label: t('جاهزية قاعدة بيانات المسجلين', 'Attendee Registry Populated') },
  ];

  return (
    <div className="space-y-5">
      {teamMembers.length <= 1 && sponsors.length === 0 && speakers.length === 0 && bootCreds.length === 0 && (
        <StudioSurface elevated className="p-4 flex flex-wrap items-center justify-between gap-3 border-[#0071E3]/30">
          <div className="text-xs space-y-0.5">
            <div className="font-extrabold text-slate-900 dark:text-white">
              {t('فعالية جديدة جاهزة للتشغيل — فعّل الطاقم والأدوار في ثانية', 'New Event Workspace Ready — Provision Connected Crew')}
            </div>
            <div className="text-slate-600 dark:text-slate-300 text-[11px]">
              {t(
                'ولّد طاقماً تجريبياً مترابطاً (منظم بوابة + قائدة عمليات + PR + عارض سبونسر + متحدثين + مهام وميزانية) لتجربة المنظومة فوراً.',
                'Generate linked crew accounts (Gate Staff, Ops Lead, PR, Sponsor Exhibitor, Speakers, Tasks & Tiers) to test every portal end-to-end.'
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={bootBusy}
              onClick={bootstrapDemoCrew}
              className="h-9 px-4 rounded-xl bg-[#0071E3] hover:bg-[#005BB5] text-white text-xs font-bold disabled:opacity-50"
            >
              {bootBusy ? t('جاري التجهيز...', 'Provisioning...') : t('توليد طاقم مترابط للتجربة', 'Bootstrap Live Crew')}
            </button>
          </div>
        </StudioSurface>
      )}

      {bootCreds.length > 0 && (
        <StudioSurface elevated className="p-4 space-y-2.5 border-emerald-500/40">
          <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
            {t('تم توليد الطاقم والسبونسرز والمتحدثين بنجاح ✓ جرّب الدخول بأي حساب من /login:', 'Connected Team Accounts Ready ✓ Sign into any role via /login:')}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
            {bootCreds.map((c) => (
              <div key={c.email} className="p-2.5 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-1">
                <div className="font-bold">{c.roleLabel}</div>
                <div className="font-mono text-[10px] text-slate-500 truncate" dir="ltr">{c.email}</div>
                <div className="font-mono text-[10px] text-[#0071E3] font-bold" dir="ltr">Pass: {c.password}</div>
              </div>
            ))}
          </div>
        </StudioSurface>
      )}

      {!emailPoolReady && (
        <StudioSurface elevated className="p-4 flex flex-wrap items-center justify-between gap-3 border-amber-500/30 dark:border-amber-500/25">
          <div className="text-xs space-y-0.5">
            <div className="font-extrabold text-amber-900 dark:text-amber-300">
              {t('محرك البريد الجماعي بانتظار ربط أول حساب إرسال', 'Email Sender Pool Not Configured Yet')}
            </div>
            <div className="text-amber-800/80 dark:text-amber-200/75 text-[11px]">
              {t(
                'أضف Gmail App Password أو Google Apps Script أو Brevo/Resend لتفعيل الإرسال الفردي والجماعي الآمن.',
                'Connect Gmail SMTP, Apps Script, Brevo, or Resend in Settings to activate multi-sender email routing.'
              )}
            </div>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="h-9 px-4 rounded-xl bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] text-xs font-bold shrink-0 hover:opacity-90 transition"
            >
              {t('إعداد حسابات الإرسال', 'Configure Pool')}
            </button>
          )}
        </StudioSurface>
      )}

      {/* KPI Metric Strip with Crisp 1px Studio Borders & Tabular Numerics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k, idx) => {
          const Icon = k.icon;
          return (
            <motion.div
              key={k.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
              className="rounded-2xl p-5 bg-white dark:bg-[#1D1D1F] border border-slate-200/80 dark:border-white/[0.08] shadow-studio-light dark:shadow-studio-dark flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 truncate">{k.label}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular whitespace-nowrap">
                    {k.delta}
                  </span>
                  <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </div>
              <div className="text-3xl font-extrabold font-mono text-slate-900 dark:text-white mt-2.5 tabular tracking-tight">
                {k.value.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular">{k.sub}</div>
            </motion.div>
          );
        })}
      </div>

      {/* Primary Data Viz Layer: Recharts Area Timeline + Gate Velocity Radial Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          <RegistrationTimelineChart
            data={stats?.bi?.timelineSeries || []}
            accent={accent}
          />
        </div>
        <div className="lg:col-span-4">
          <GateVelocityGauge
            velocityPerMin={stats?.bi?.gateVelocityPerMin || 0}
            scansLast15Min={stats?.bi?.scansLast15Min || 0}
            netRevenueCents={stats?.bi?.netRevenueCents || 0}
            accent={accent}
          />
        </div>
      </div>

      {/* Secondary Data Viz Layer: Category Distribution Bar + Revenue/Ref Sources Bar + Conversion Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4">
          <BreakdownBarChart
            title={t('توزيع الفئات المسجلة', 'Category Distribution')}
            subtitle={t('توزيع المسجلين عبر الفئات المرنة', 'Registered headcount by category')}
            items={categoryChartItems}
            accent={accent}
          />
        </div>
        <div className="lg:col-span-4">
          <BreakdownBarChart
            title={
              hasPaidRevenue
                ? t('الإيرادات حسب الباقة (EGP)', 'Revenue by Ticket Tier')
                : t('مصادر التسجيل وروابط الـ PR', 'Acquisition & ?ref= Sources')
            }
            subtitle={
              hasPaidRevenue
                ? t('صافي المبيعات المدفوعة لكل فئة تذاكر', 'Verified net revenue per tier')
                : t('تحليل قنوات الاستقطاب والحملات', 'Channel performance & referrals')
            }
            items={revenueOrSourceItems}
            accent="#0EA5E9"
            unitSuffix={hasPaidRevenue ? 'EGP' : ''}
          />
        </div>

        {/* Crisp Conversion Funnel */}
        <StudioSurface className="lg:col-span-4 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
              {t('قمع التحويل الحي', 'Live Conversion Funnel')}
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
              <Radio className="w-3 h-3" />
              {realtimeLive ? 'LIVE' : 'SYNC'}
            </span>
          </div>
          <div className="space-y-3">
            {[
              { label: t('1. مسجلون بالنظام', '1. Registered'), count: total, color: '#334155' },
              { label: t('2. تذاكر مُرسلة', '2. Dispatched'), count: sent, color: '#0EA5E9' },
              { label: t('3. حضور فعلي بالبوابة', '3. Checked In'), count: checked, color: accent },
              { label: t('4. شهادات موثقة', '4. Certificates'), count: certs, color: '#10B981' },
            ].map((step) => {
              const pct = total ? Math.round((step.count / total) * 100) : 0;
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-700 dark:text-slate-200">{step.label}</span>
                    <span className="font-mono tabular text-slate-900 dark:text-white">
                      {step.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(pct, step.count > 0 ? 4 : 0)}%`, background: step.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </StudioSurface>
      </div>

      {/* Operational Health, Gates, Booth Footfall, Workshops & Pre-Flight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Gate-by-Gate + Recent Bulk Campaigns */}
        <StudioSurface className="lg:col-span-4 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
            <DoorOpen className="w-4 h-4 text-[#0071E3]" />
            <span>{t('حركة البوابات والحملات', 'Gates & Email Campaigns')}</span>
          </div>

          {gates.length === 0 ? (
            <StudioEmptyState
              compact
              icon={DoorOpen}
              title={t('لا توجد مسحات بوابات بعد', 'No Gate Traffic Yet')}
              description={t('تظهر البوابات الأعلى كثافة هنا فور بدء الدخول.', 'Per-gate arrival split appears once check-in begins.')}
            />
          ) : (
            <div className="space-y-2.5">
              {gates.map(([g, cnt]) => {
                const gp = checked ? Math.round((cnt / checked) * 100) : 0;
                return (
                  <div key={g} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{g}</span>
                      <span className="font-mono tabular">
                        {cnt} ({gp}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(4, gp)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                {t('حملات البريد الجماعية', 'Bulk Email Campaigns')}
              </span>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('tickets')}
                  className="text-[11px] text-[#0071E3] hover:underline"
                >
                  {t('فتح الاستوديو', 'Open Studio')}
                </button>
              )}
            </div>
            {(campaigns || []).length === 0 ? (
              <div className="text-[11px] text-slate-400">{t('لم يتم تشغيل حملات بريد بعد.', 'No bulk campaigns yet.')}</div>
            ) : (
              <div className="space-y-1.5">
                {(campaigns || []).slice(0, 3).map((c) => (
                  <div
                    key={c.id}
                    className="p-2 rounded-lg bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-[11px] flex items-center justify-between gap-2"
                  >
                    <span className="font-bold truncate">{c.title}</span>
                    <span className="font-mono shrink-0 tabular text-emerald-600 dark:text-emerald-400">
                      {c.sent_count}/{c.total_targeted}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </StudioSurface>

        {/* Sponsor Leads & Workshop Occupancy */}
        <StudioSurface className="lg:col-span-4 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
            <Building2 className="w-4 h-4 text-sky-500" />
            <span>{t('العارضون وإشغال الورش', 'Sponsor Footfall & Workshops')}</span>
          </div>

          {(stats?.bi?.sponsorFootfall || []).length === 0 &&
          (stats?.bi?.sessionOccupancy || []).length === 0 ? (
            <StudioEmptyState
              compact
              icon={Activity}
              title={t('بانتظار بيانات العارضين والورش', 'Awaiting Booth & Workshop Activity')}
              description={t(
                'ستظهر نتائج مسح الرعاة في /exhibitor وإشغال القاعات هنا.',
                'Sponsor booth leads and workshop occupancy populate live from /exhibitor and /gate.'
              )}
            />
          ) : (
            <div className="space-y-3 text-xs">
              {(stats?.bi?.sponsorFootfall || []).map((sp) => (
                <div
                  key={sp.name}
                  className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold">{sp.name}</div>
                    <div className="text-[10px] uppercase text-slate-400">{sp.tier}</div>
                  </div>
                  <div className="text-end font-mono tabular">
                    <div className="font-extrabold">{sp.leadsCount} leads</div>
                    {sp.avgRating !== null && <div className="text-[11px] text-amber-500">{sp.avgRating} ★</div>}
                  </div>
                </div>
              ))}
              {(stats?.bi?.sessionOccupancy || []).slice(0, 4).map((ss) => (
                <div
                  key={ss.id}
                  className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{ss.title}</div>
                    {ss.hall && <div className="text-[10px] text-slate-400">{ss.hall}</div>}
                  </div>
                  <div className="font-mono tabular shrink-0 text-end">
                    <span className="font-extrabold text-emerald-600">{ss.insideCount}</span>{' '}
                    <span className="text-slate-400">({ss.totalEntered})</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </StudioSurface>

        {/* Pre-Flight Checklist + 24h Reminder Trigger */}
        <StudioSurface className="lg:col-span-4 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>{t('فحص الجاهزية التشغيلية', 'Pre-Flight QA Checklist')}</span>
          </div>
          <div className="space-y-1.5">
            {readiness.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-xs"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-200">{item.label}</span>
                <span
                  className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                    item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {item.ok ? t('جاهز', 'Ready') : t('معلّق', 'Pending')}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.08] space-y-2">
            <button
              type="button"
              disabled={cronBusy}
              onClick={triggerRemindersNow}
              className="w-full h-9 px-3 rounded-xl bg-[#1D1D1F] dark:bg-white/[0.08] border border-transparent dark:border-white/[0.1] text-white text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition"
            >
              <BellRing className="w-3.5 h-3.5 text-amber-400" />
              <span>{cronBusy ? t('جاري الإرسال...', 'Running...') : t('تشغيل تذكيرات الـ 24 ساعة الآن', 'Send 24h Event Reminders Now')}</span>
            </button>
            {cronNotice && <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">{cronNotice}</div>}
          </div>
        </StudioSurface>
      </div>

      {/* Live Interconnected Role Mesh & Cross-Portal Pulse */}
      <StudioSurface className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Radio className={`w-4 h-4 ${realtimeLive ? 'text-emerald-500 animate-pulse' : 'text-[#0071E3]'}`} />
              <span>{t('شبكة الحسابات والبوابات المتصلة لحظياً', 'Connected Role Accounts & Live Mesh')}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('كل حسابات الفريق والرعاة والمتحدثين والمهام متصلة عبر Realtime والـ Event Bus.', 'Crew shifts, sponsor booths, speaker portals, and gate scans stream here live.')}
            </p>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('team')}
              className="h-9 px-4 rounded-xl bg-[#0071E3] text-white text-xs font-bold hover:opacity-90"
            >
              {t('إدارة وإضافة كل الحسابات', 'Manage & Create Accounts')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between font-bold">
              <span>{t('حسابات الفريق (/staff)', 'Staff Portals (/staff)')}</span>
              <Users className="w-3.5 h-3.5 text-[#0071E3]" />
            </div>
            <div className="text-lg font-extrabold font-mono tabular">
              {teamMembers.filter((m) => Boolean(m.shift_checked_in_at)).length} / {teamMembers.length} {t('في الوردية', 'on-shift')}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>{opsTasks.filter((tk) => tk.status === 'done').length}/{opsTasks.length} {t('مهام', 'tasks')}</span>
              <Link href="/staff" target="_blank" className="text-[#0071E3] font-bold hover:underline inline-flex items-center gap-0.5">
                {t('فتح', 'Open')} <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between font-bold">
              <span>{t('الرعاة والعارضون (/exhibitor)', 'Exhibitors (/exhibitor)')}</span>
              <Building2 className="w-3.5 h-3.5 text-sky-500" />
            </div>
            <div className="text-lg font-extrabold font-mono tabular">
              {sponsors.length} {t('راعي', 'booths')} • {(stats?.bi?.sponsorFootfall || []).reduce((s, f) => s + f.leadsCount, 0)} Leads
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>{teamMembers.filter((m) => m.role === 'exhibitor').length} {t('حساب بوث', 'logins')}</span>
              <Link href="/exhibitor" target="_blank" className="text-[#0071E3] font-bold hover:underline inline-flex items-center gap-0.5">
                {t('فتح', 'Open')} <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between font-bold">
              <span>{t('المتحدثون (/speaker)', 'Speakers (/speaker)')}</span>
              <Mic className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-lg font-extrabold font-mono tabular">
              {speakers.filter((sp) => Boolean(sp.slides_url) || sp.status === 'arrived').length} / {speakers.length} {t('جاهز', 'ready')}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>{speakers.filter((sp) => sp.status === 'arrived').length} {t('وصل للقاعة', 'arrived')}</span>
              {onNavigateTab && (
                <button type="button" onClick={() => onNavigateTab('pr')} className="text-[#0071E3] font-bold hover:underline">
                  {t('الأجندة والروابط', 'Agenda')}
                </button>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between font-bold">
              <span>{t('البوابات والبلاغات (/gate)', 'Doors & Incidents')}</span>
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-lg font-extrabold font-mono tabular">
              {checked} {t('دخل', 'in')} • {opsIncidents.filter((i) => i.status !== 'resolved').length} {t('بلاغ نشط', 'open')}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>{stats?.bi?.scansLast15Min || 0} / 15m</span>
              <Link href="/gate" target="_blank" className="text-[#0071E3] font-bold hover:underline inline-flex items-center gap-0.5">
                {t('فتح البوابة', 'Gate')} <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        {domainEvents.length > 0 && (
          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
            <div className="text-[11px] font-bold text-slate-500">
              {t('آخر الأحداث الفورية عبر المنظومة (Event Bus Stream):', 'Latest Live Cross-Portal Stream:')}
            </div>
            <div className="flex flex-wrap gap-2">
              {domainEvents.slice(0, 6).map((de) => (
                <span
                  key={de.id}
                  dir="ltr"
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] text-[11px] font-mono"
                >
                  <b className="text-[#0071E3]">{de.event_type}</b> · {de.status}
                </span>
              ))}
            </div>
          </div>
        )}
      </StudioSurface>
    </div>
  );
}
