'use client';

import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BarChart3, Gauge } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { StudioEmptyState, StudioSurface } from '@/components/ui/StudioPrimitives';

interface TimelinePoint {
  label: string;
  registered: number;
  checkedIn: number;
}

interface BarItem {
  name: string;
  value: number;
  secondary?: number;
}

export function RegistrationTimelineChart({
  data,
  accent,
}: {
  data: TimelinePoint[];
  accent: string;
}) {
  const { theme, t } = usePreferences();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const gridStroke = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  return (
    <StudioSurface className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-center">
            <Activity className="w-3.5 h-3.5" style={{ color: accent }} />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
              {t('تدفق التسجيل والدخول عبر الزمن', 'Registration & Gate Velocity Timeline')}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('مقارنة زمنية مباشرة بين المسجلين والواصلين الفعليين', 'Chronological comparison of registrations vs check-ins')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full" style={{ background: accent }} />
            {t('مسجلون', 'Registered')}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {t('حاضرون', 'Checked-in')}
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <StudioEmptyState
          compact
          icon={Activity}
          title={t('بانتظار أول حركة تسجيل أو مسح', 'Waiting for Registration or Scan Activity')}
          description={t(
            'بمجرد تسجيل أول مشارك أو بدء مسح التذاكر عند البوابات سيظهر المنحنى الزمني هنا.',
            'Chronological inflow curves appear automatically as attendees register or scan in.'
          )}
        />
      ) : (
        <div className="h-60 w-full" dir="ltr">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="gateosRegGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accent} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={accent} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="gateosChkGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0B1120' : '#FFFFFF',
                    borderColor: theme === 'dark' ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="registered"
                  name={t('المسجلون', 'Registered')}
                  stroke={accent}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#gateosRegGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="checkedIn"
                  name={t('الحضور', 'Checked-in')}
                  stroke="#10B981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#gateosChkGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full rounded-xl bg-slate-100/80 dark:bg-white/[0.04] animate-pulse" />
          )}
        </div>
      )}
    </StudioSurface>
  );
}

export function BreakdownBarChart({
  title,
  subtitle,
  items,
  accent,
  unitSuffix = '',
}: {
  title: string;
  subtitle: string;
  items: BarItem[];
  accent: string;
  unitSuffix?: string;
}) {
  const { theme, t } = usePreferences();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const gridStroke = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const palette = [accent, '#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6', '#64748B'];

  return (
    <StudioSurface className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-center">
          <BarChart3 className="w-3.5 h-3.5 text-sky-500" />
        </div>
        <div>
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">{title}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <StudioEmptyState
          compact
          icon={BarChart3}
          title={t('لا توجد بيانات تصنيف بعد', 'No Breakdown Data Yet')}
          description={t(
            'أضف مسجلين أو فئات تذاكر أو روابط ?ref= لعرض التوزيع البياني.',
            'Register attendees or configure paid tiers / ?ref= links to populate this chart.'
          )}
        />
      ) : (
        <div className="h-52 w-full" dir="ltr">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: tickColor, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickColor, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => `${Number(v || 0).toLocaleString()}${unitSuffix ? ` ${unitSuffix}` : ''}`}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0B1120' : '#FFFFFF',
                    borderColor: theme === 'dark' ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={38}>
                  {items.map((entry, idx) => (
                    <Cell key={entry.name} fill={palette[idx % palette.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full rounded-xl bg-slate-100/80 dark:bg-white/[0.04] animate-pulse" />
          )}
        </div>
      )}
    </StudioSurface>
  );
}

export function GateVelocityGauge({
  velocityPerMin,
  scansLast15Min,
  netRevenueCents,
  accent,
}: {
  velocityPerMin: number;
  scansLast15Min: number;
  netRevenueCents: number;
  accent: string;
}) {
  const { theme, t } = usePreferences();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Normalize gauge target against 30 scans/min throughput cap for visual scale
  const normalizedPct = Math.min(100, Math.max(velocityPerMin > 0 ? 8 : 0, Math.round((velocityPerMin / 30) * 100)));
  const radialData = [{ name: 'Velocity', value: normalizedPct, fill: accent }];

  return (
    <StudioSurface className="p-5 flex flex-col justify-between space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-center">
            <Gauge className="w-3.5 h-3.5" style={{ color: accent }} />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
              {t('مقياس سرعة البوابات', 'Gate Velocity Gauge')}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('عدد المسحات في الدقيقة', 'Live throughput / minute')}
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-bold tabular">
          {velocityPerMin} /min
        </span>
      </div>

      <div className="h-44 w-full relative" dir="ltr">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart
              cx="50%"
              cy="68%"
              innerRadius="68%"
              outerRadius="100%"
              barSize={14}
              data={radialData}
              startAngle={180}
              endAngle={0}
            >
              <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
              <RadialBar
                background={{ fill: theme === 'dark' ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }}
                dataKey="value"
                cornerRadius={8}
              />
            </RadialBarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full rounded-xl bg-slate-100/80 dark:bg-white/[0.04] animate-pulse" />
        )}
        <div className="absolute inset-x-0 bottom-4 text-center pointer-events-none">
          <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white tabular">
            {velocityPerMin}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('مسحة / دقيقة', 'Scans / Min')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 dark:border-white/[0.08] text-xs">
        <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('آخر 15 دقيقة', 'Last 15 Min')}
          </div>
          <div className="font-extrabold font-mono text-sm text-slate-900 dark:text-white tabular mt-0.5">
            {scansLast15Min}
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('صافي المبيعات', 'Net Revenue')}
          </div>
          <div className="font-extrabold font-mono text-sm text-emerald-600 dark:text-emerald-400 tabular mt-0.5">
            {(netRevenueCents / 100).toLocaleString()} EGP
          </div>
        </div>
      </div>
    </StudioSurface>
  );
}
