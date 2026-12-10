'use client';

import { Award, CheckCircle2, Clock, Radio, ShieldCheck, Ticket, UserCheck, Users } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import type { AdminEvent, AdminStats } from './AdminTypes';

export function DashboardTab({
  event,
  stats,
  realtimeLive,
  dbHealthOk,
}: {
  event: AdminEvent | null;
  stats: AdminStats | null;
  realtimeLive: boolean;
  dbHealthOk: boolean | null;
}) {
  const { t } = usePreferences();

  const total = stats?.totalRegistered || 0;
  const sent = stats?.ticketsSent || 0;
  const checked = stats?.checkedInCount || 0;
  const certs = stats?.certificatesIssued || 0;
  const accent = event?.accent_color || '#BE123C';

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
      label: t('الشهادات الموثقة', 'Verified Certificates'),
      value: certs,
      sub: checked ? `${Math.round((certs / checked) * 100)}% ${t('من الحاضرين', 'of attendees')}` : '0%',
      icon: Award,
    },
  ];

  const categories = Object.entries(stats?.categoryBreakdown || {});
  const hours = Object.entries(stats?.hourlyBreakdown || {}).sort((a, b) => a[0].localeCompare(b[0]));

  const readiness = [
    { ok: dbHealthOk === true, label: t('اتصال قاعدة البيانات (/api/health)', 'Database Health (/api/health)') },
    { ok: Boolean(event), label: t('إعداد الفعالية النشطة والتاريخ', 'Active Event Configuration') },
    { ok: Boolean(event?.kiosk_pin), label: t('تفعيل رمز البوابة Gate PIN', 'Event Gate PIN Configured') },
    { ok: realtimeLive, label: t('بث Supabase Realtime النشط', 'Supabase Realtime Active') },
    { ok: total > 0, label: t('جاهزية قاعدة بيانات المسجلين', 'Attendee Registry Populated') },
  ];

  return (
    <div className="space-y-6">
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
              {t('لا توجد بيانات مسجلين بعد — ارفع ملف CSV للبدء.', 'No attendees yet — import a CSV file to begin.')}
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

      {/* Peak Hours & Pre-Flight QA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <Clock className="w-4 h-4 text-[#BE123C]" />
            <span>{t('ساعات الذروة في البوابات', 'Gate Peak Hours')}</span>
          </div>
          {hours.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              {t('ستظهر إحصائيات ساعات الذروة فور بدء مسح التذاكر.', 'Peak arrival hours appear once gate scans start.')}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {hours.map(([hr, count]) => (
                <div key={hr} className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-center">
                  <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular">{hr}</div>
                  <div className="font-mono text-lg font-extrabold text-slate-900 dark:text-white tabular">{count}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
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
                  className={`inline-flex items-center gap-1 font-bold ${
                    item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {item.ok ? t('جاهز', 'Ready') : t('بانتظار البيانات', 'Pending')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
