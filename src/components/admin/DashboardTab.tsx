'use client';

import {
  Activity,
  Award,
  BellRing,
  Building2,
  CheckCircle2,
  Clock,
  DoorOpen,
  Gauge,
  Mail,
  Radio,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import type { AdminEmailCampaign, AdminEvent, AdminStats } from './AdminTypes';

export function DashboardTab({
  event,
  stats,
  campaigns,
  realtimeLive,
  dbHealthOk,
  onNavigateTab,
}: {
  event: AdminEvent | null;
  stats: AdminStats | null;
  campaigns?: AdminEmailCampaign[];
  realtimeLive: boolean;
  dbHealthOk: boolean | null;
  onNavigateTab?: (tab: 'dashboard' | 'crm' | 'tickets' | 'certificates' | 'settings') => void;
}) {
  const { t } = usePreferences();
  const [cronBusy, setCronBusy] = useState(false);
  const [cronNotice, setCronNotice] = useState('');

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
  const accent = event?.accent_color || '#BE123C';
  const emailStats = stats?.emailStats;
  const emailPoolReady = (emailStats?.activeSenders || 0) > 0;

  const kpis = [
    {
      label: t('إجمالي المسجلين', 'Registered'),
      value: total,
      sub: `${stats?.walkInCount || 0} Walk-in • ${stats?.volunteerOptInCount || 0} ${t('تطوع', 'volunteers')}`,
      icon: Users,
    },
    {
      label: t('التذاكر المرسلة', 'Tickets Dispatched'),
      value: sent,
      sub: total ? `${Math.round((sent / total) * 100)}% ${t('أو عبر /claim', 'or via /claim')}` : '0%',
      icon: Ticket,
    },
    {
      label: t('الحضور الفعلي بالبوابة', 'Checked-in at Gate'),
      value: checked,
      sub: event?.capacity ? `${Math.round((checked / event.capacity) * 100)}% ${t('من السعة', 'of capacity')}` : '0%',
      icon: UserCheck,
    },
    {
      label: t('سعة محرك البريد اليومية', 'Daily Email Pool Quota'),
      value: emailStats?.poolRemainingToday || 0,
      sub: `${emailStats?.activeSenders || 0} ${t('حساب نشط', 'active')} • ${emailStats?.poolSentToday || 0}/${emailStats?.poolDailyCapacity || 0}`,
      icon: Mail,
    },
  ];

  const categories = Object.entries(stats?.categoryBreakdown || {});
  const hours = Object.entries(stats?.hourlyBreakdown || {}).sort((a, b) => a[0].localeCompare(b[0]));
  const gates = Object.entries(stats?.gateBreakdown || {}).sort((a, b) => b[1] - a[1]);
  const sources = Object.entries(stats?.sourceBreakdown || {}).sort((a, b) => b[1] - a[1]);

  const sourceLabel = (k: string) => {
    const map: Record<string, string> = {
      csv: t('استيراد CSV / Forms', 'CSV Import'),
      walk_in: t('دخول فوري Walk-in', 'Gate Walk-in'),
      public_reg: t('التسجيل الذاتي /register', 'Self-Registration'),
      manual: t('إضافة يدوية', 'Manual Entry'),
      google_forms: 'Google Forms Webhook',
      rest_api: 'REST API v1',
      backup_restore: 'Backup Restore',
    };
    return map[k] || k;
  };

  const readiness = [
    { ok: dbHealthOk === true, label: t('اتصال قاعدة البيانات (/api/health)', 'Database Health (/api/health)') },
    { ok: Boolean(event), label: t('إعداد الفعالية النشطة والتاريخ', 'Active Event Configuration') },
    { ok: Boolean(event?.kiosk_pin), label: t('تفعيل رمز البوابة Gate PIN', 'Event Gate PIN Configured') },
    { ok: emailPoolReady, label: t('تفعيل حساب إرسال بريد واحد على الأقل (Sender Pool)', 'Email Sender Pool Configured') },
    { ok: realtimeLive, label: t('بث Supabase Realtime النشط', 'Supabase Realtime Active') },
    { ok: total > 0, label: t('جاهزية قاعدة بيانات المسجلين', 'Attendee Registry Populated') },
  ];

  return (
    <div className="space-y-6">
      {!emailPoolReady && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-amber-900 dark:text-amber-200 space-y-0.5">
            <div className="font-extrabold">
              {t('محرك البريد الجماعي بانتظار ربط أول حساب إرسال', 'Email Sender Pool Not Configured Yet')}
            </div>
            <div className="opacity-90">
              {t(
                'أضف حساب Gmail عادي (App Password) أو Google Apps Script أو Brevo/Resend لتفعيل الإرسال الفردي والجماعي وتدوير الحسابات.',
                'Add one or more Gmail SMTP (App Password), Apps Script, Brevo, or Resend senders to enable single & bulk dispatch.'
              )}
            </div>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="h-9 px-4 rounded-xl bg-[#0B1120] text-white text-xs font-bold shrink-0"
            >
              {t('إعداد حسابات الإرسال الآن', 'Configure Sender Pool')}
            </button>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>{k.label}</span>
                <Icon className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-3xl font-extrabold font-mono text-slate-900 dark:text-white mt-2 tabular">
                {k.value.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular">{k.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Funnel + Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t('قمع التحويل الحي (Conversion Funnel)', 'Live Conversion Funnel')}
            </h2>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Radio className="w-3.5 h-3.5" />
              {realtimeLive ? 'LIVE' : 'SYNC'}
            </span>
          </div>

          <div className="space-y-3">
            {[
              { label: t('1. مسجلون بالنظام', '1. Registered'), count: total, color: '#0B1120' },
              { label: t('2. تذاكر مُصدّرة / مرسلة', '2. Ticket Dispatched'), count: sent, color: '#334155' },
              { label: t('3. حضور فعلي بالبوابة', '3. Checked In'), count: checked, color: accent },
              { label: t('4. شهادات صادرة وموثقة', '4. Certificates Issued'), count: certs, color: '#059669' },
            ].map((step) => {
              const pct = total ? Math.round((step.count / total) * 100) : 0;
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-700 dark:text-slate-200">{step.label}</span>
                    <span className="font-mono tabular text-slate-900 dark:text-white">
                      {step.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(pct, step.count > 0 ? 3 : 0)}%`, background: step.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Flexible Category Breakdown */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {t('توزيع الفئات المرنة', 'Flexible Category Distribution')}
          </h2>
          {categories.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {t('لا توجد بيانات مسجلين بعد — ارفع ملف CSV أو فعّل /register.', 'No attendees yet — import CSV or use /register.')}
            </div>
          ) : (
            <div className="space-y-3">
              {categories.map(([cat, info]) => {
                const pct = info.registered ? Math.round((info.checkedIn / info.registered) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{cat}</span>
                      <span className="font-mono tabular text-slate-500 dark:text-slate-400">
                        {info.checkedIn} / {info.registered} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${total ? Math.max(4, Math.round((info.registered / total) * 100)) : 0}%`,
                          background: accent,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Gate Telemetry + Registration Sources + Peak Hours + Pre-Flight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <DoorOpen className="w-4 h-4 text-[#BE123C]" />
            <span>{t('تحليل الدخول حسب البوابة', 'Gate-by-Gate Traffic')}</span>
          </div>
          {gates.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              {t('لا توجد مسحات دخول مسجلة حتى الآن.', 'No gate scans recorded yet.')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {gates.map(([g, cnt]) => {
                const gp = checked ? Math.round((cnt / checked) * 100) : 0;
                return (
                  <div key={g} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{g}</span>
                      <span className="font-mono tabular">{cnt} ({gp}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(4, gp)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
            <div className="text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-sky-500" />
              <span>{t('مصادر التسجيل', 'Acquisition Sources')}</span>
            </div>
            {sources.length === 0 ? (
              <div className="text-[11px] text-slate-400">—</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {sources.map(([src, cnt]) => (
                  <span
                    key={src}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-[11px] font-bold tabular"
                  >
                    {sourceLabel(src)}: <span className="font-mono">{cnt}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <Clock className="w-4 h-4 text-[#BE123C]" />
            <span>{t('ساعات الذروة وأحدث الحملات', 'Peak Hours & Campaigns')}</span>
          </div>
          {hours.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-400">
              {t('ستظهر إحصائيات ساعات الذروة فور بدء مسح التذاكر.', 'Peak arrival hours appear once gate scans start.')}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {hours.map(([hr, count]) => (
                <div key={hr} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-center">
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular">{hr}</div>
                  <div className="font-mono text-base font-extrabold text-slate-900 dark:text-white tabular">{count}</div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                {t('حملات البريد الجماعية الأخيرة', 'Recent Bulk Campaigns')}
              </span>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('tickets')}
                  className="text-[11px] text-[#BE123C] hover:underline"
                >
                  {t('إدارة', 'Open Studio')}
                </button>
              )}
            </div>
            {(campaigns || []).length === 0 ? (
              <div className="text-[11px] text-slate-400">{t('لم يتم تشغيل حملات إرسال جماعي بعد.', 'No bulk campaigns run yet.')}</div>
            ) : (
              <div className="space-y-1.5">
                {(campaigns || []).slice(0, 3).map((c) => (
                  <div key={c.id} className="p-2 rounded-lg bg-slate-50 dark:bg-white/5 text-[11px] flex items-center justify-between gap-2">
                    <span className="font-bold truncate">{c.title}</span>
                    <span className="font-mono shrink-0 tabular text-emerald-600 dark:text-emerald-400">
                      {c.sent_count}/{c.total_targeted} ({c.status})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{t('قائمة جاهزية الإيفنت (Pre-Flight QA)', 'Pre-Flight Readiness Checklist')}</span>
          </div>
          <div className="space-y-2">
            {readiness.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 text-xs"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">{item.label}</span>
                <span
                  className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                    item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {item.ok ? t('جاهز', 'Ready') : t('بانتظار الإعداد', 'Pending')}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2">
            <button
              type="button"
              disabled={cronBusy}
              onClick={triggerRemindersNow}
              className="w-full h-9 px-3 rounded-xl bg-[#0B1120] dark:bg-white/10 text-white text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
            >
              <BellRing className="w-3.5 h-3.5 text-amber-400" />
              <span>{cronBusy ? t('جاري الإرسال...', 'Running...') : t('تشغيل تذكيرات الـ 24 ساعة الآن', 'Send 24h Event Reminders Now')}</span>
            </button>
            {cronNotice && <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">{cronNotice}</div>}
          </div>
        </div>
      </div>

      {/* SaaS Executive BI Row */}
      {stats?.bi && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Gate Velocity + Revenue Breakdown */}
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <Gauge className="w-4 h-4 text-[#BE123C]" />
                <span>{t('سرعة البوابات والإيرادات', 'Gate Velocity & Net Revenue')}</span>
              </div>
              <span className="font-mono text-xs font-bold text-emerald-600 tabular">
                {stats.bi.gateVelocityPerMin}/min
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                <div className="text-slate-500">{t('مسحات آخر 15 دقيقة', 'Last 15m Scans')}</div>
                <div className="text-lg font-extrabold font-sans tabular mt-0.5">{stats.bi.scansLast15Min}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                <div className="text-slate-500 flex items-center gap-1">
                  <Wallet className="w-3 h-3 text-emerald-500" />
                  <span>{t('صافي المبيعات', 'Net Paid')}</span>
                </div>
                <div className="text-lg font-extrabold font-sans tabular text-emerald-600 mt-0.5">
                  {(stats.bi.netRevenueCents / 100).toLocaleString()} EGP
                </div>
              </div>
            </div>
            {stats.bi.revenueByTier.length > 0 && (
              <div className="space-y-1.5 text-xs pt-1">
                {stats.bi.revenueByTier.map((tr) => (
                  <div key={tr.name} className="flex items-center justify-between">
                    <span className="font-semibold truncate">{tr.name}</span>
                    <span className="font-sans tabular text-slate-600 dark:text-slate-300 shrink-0">
                      {tr.soldCount} • {(tr.revenueCents / 100).toLocaleString()} {tr.currency}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sponsor Lead Footfall */}
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <Building2 className="w-4 h-4 text-sky-500" />
              <span>{t('تفاعل أجنحة الرعاة (Lead Footfall)', 'Sponsor Booth Performance')}</span>
            </div>
            {stats.bi.sponsorFootfall.length === 0 ? (
              <div className="text-xs text-slate-400 py-5 text-center">
                {t('أضف رعاة وسجّل مسحات /exhibitor لمتابعة أداء الأجنحة.', 'Add sponsors & capture booth leads in /exhibitor.')}
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {stats.bi.sponsorFootfall.map((sp) => (
                  <div key={sp.name} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between">
                    <div>
                      <div className="font-bold">{sp.name}</div>
                      <div className="text-[10px] uppercase text-slate-400">{sp.tier}</div>
                    </div>
                    <div className="text-end font-sans tabular">
                      <div className="font-extrabold">{sp.leadsCount} leads</div>
                      {sp.avgRating !== null && <div className="text-[11px] text-amber-500">{sp.avgRating} ★</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Workshop Session Occupancy */}
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <Users className="w-4 h-4 text-amber-500" />
              <span>{t('حضور وإشغال الورش الفرعية', 'Session Attendance & Occupancy')}</span>
            </div>
            {stats.bi.sessionOccupancy.length === 0 ? (
              <div className="text-xs text-slate-400 py-5 text-center">
                {t('تظهر معدلات حضور الورش عند إضافة فقرات الأجندة والمسح في /gate.', 'Agenda session check-in metrics appear here.')}
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {stats.bi.sessionOccupancy.slice(0, 5).map((ss) => (
                  <div key={ss.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold truncate">{ss.title}</div>
                      {ss.hall && <div className="text-[10px] text-slate-400">{ss.hall}</div>}
                    </div>
                    <div className="font-sans tabular shrink-0 text-end">
                      <span className="font-extrabold text-emerald-600">{ss.insideCount}</span>{' '}
                      <span className="text-slate-400">({ss.totalEntered} total)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
