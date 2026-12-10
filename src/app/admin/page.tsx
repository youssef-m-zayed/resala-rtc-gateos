'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import {
  Award,
  Languages,
  LayoutDashboard,
  LogOut,
  MonitorPlay,
  Moon,
  RefreshCw,
  Settings2,
  Sun,
  Ticket,
  Users,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { DashboardTab } from '@/components/admin/DashboardTab';
import { AttendeesCrmTab } from '@/components/admin/AttendeesCrmTab';
import { TicketsStudioTab } from '@/components/admin/TicketsStudioTab';
import { CertificatesStudioTab } from '@/components/admin/CertificatesStudioTab';
import { IntegrationsSettingsTab } from '@/components/admin/IntegrationsSettingsTab';
import type { AdminOverviewData } from '@/components/admin/AdminTypes';

type TabKey = 'dashboard' | 'crm' | 'tickets' | 'certificates' | 'settings';

export default function AdminConsolePage() {
  const router = useRouter();
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [dbHealthOk, setDbHealthOk] = useState<boolean | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const [overviewRes, healthRes] = await Promise.all([
        fetch('/api/admin/overview', { cache: 'no-store' }),
        fetch('/api/health', { cache: 'no-store' }),
      ]);

      if (overviewRes.status === 401 || overviewRes.status === 403) {
        router.replace('/login?next=/admin');
        return;
      }

      if (!overviewRes.ok) {
        const errJson = await overviewRes.json().catch(() => ({}));
        setError(errJson.error || 'Failed to load admin overview');
      } else {
        const json = (await overviewRes.json()) as AdminOverviewData;
        setData(json);
        setError('');
      }

      if (healthRes.ok) {
        const h = await healthRes.json();
        setDbHealthOk(h.status === 'ok' && h.db === 'connected');
      }
    } catch {
      setError(t('تعذر تحميل بيانات لوحة التحكم', 'Failed to fetch admin console data'));
    } finally {
      setLoading(false);
    }
  }, [router, t]);

  useEffect(() => {
    loadOverview();

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) return;

    const sb = createClient(url, key, { auth: { persistSession: false } });
    const channel = sb
      .channel('gateos-live')
      .on('broadcast', { event: 'checkin' }, () => {
        loadOverview();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeLive(true);
      });

    return () => {
      sb.removeChannel(channel);
    };
  }, [loadOverview]);

  async function handleLogout() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'admin' }),
    });
    router.push('/login');
  }

  const ev = data?.event || null;
  const stats = data?.stats || null;
  const accent = ev?.accent_color || '#BE123C';
  const pct = ev?.capacity && stats ? Math.min(100, Math.round((stats.checkedInCount / ev.capacity) * 100)) : 0;

  const navItems: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'dashboard', label: t('لوحة القيادة الحية', 'Live Dashboard'), icon: LayoutDashboard },
    { key: 'crm', label: t('سجل المسجلين (CRM)', 'Attendee CRM (800+)'), icon: Users },
    { key: 'tickets', label: t('استوديو التذاكر', 'Ticket Studio'), icon: Ticket },
    { key: 'certificates', label: t('توثيق الشهادات', 'Certificates Studio'), icon: Award },
    { key: 'settings', label: t('الربط والإعدادات', 'Integrations & Settings'), icon: Settings2 },
  ];

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] dark:bg-[#070A12]">
      {/* Obsidian Executive Sidebar */}
      <aside className="w-64 shrink-0 bg-[#0B1120] text-slate-300 border-e border-white/10 hidden md:flex flex-col justify-between sticky top-0 h-screen">
        <div className="flex flex-col min-h-0 flex-1">
          <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
            {ev?.logo_url ? (
              <img src={ev.logo_url} alt={ev.name} width={40} height={40} className="w-10 h-10 rounded-xl bg-white p-0.5 object-cover shrink-0" />
            ) : (
              <div className="w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-white text-sm shrink-0" style={{ background: accent }}>
                RTC
              </div>
            )}
            <div className="min-w-0">
              <div className="font-extrabold text-white text-sm truncate">GateOS Cloud</div>
              <div className="text-[11px] text-slate-400 truncate">{data?.organization?.name || 'Resala RTC'}</div>
            </div>
          </div>

          {/* Live Gate Pulse Meter */}
          <div className="mx-3.5 mt-4 p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${realtimeLive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                {t('نبض البوابات', 'Gate Pulse')}
              </span>
              <span className="font-mono font-bold text-emerald-400 tabular">{pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: accent }} />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular text-slate-400">
              <span>Super Admin</span>
              <span>{stats?.checkedInCount || 0} / {stats?.totalRegistered || 0}</span>
            </div>
          </div>

          <nav className="mt-4 px-2.5 space-y-1 flex-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition text-start ${
                    active
                      ? 'bg-white/10 text-white'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" style={active ? { color: accent } : undefined} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 space-y-2">
          <Link
            href="/projector"
            target="_blank"
            className="w-full h-9 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-2"
          >
            <MonitorPlay className="w-4 h-4 text-amber-400" />
            <span>{t('شاشة البروجكتور الحية', 'Live Projector Wall')}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-9 px-3 rounded-lg bg-white/5 hover:bg-rose-950/60 text-xs font-bold text-slate-300 hover:text-rose-200 flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('تسجيل الخروج', 'Sign Out')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white dark:bg-[#0B1120] border-b border-slate-200 dark:border-white/10 sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {ev?.name || t('لوحة التحكم السحابية', 'GateOS Admin Console')}
            </h1>
            <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular whitespace-nowrap shrink-0">
              {ev?.event_date}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={loadOverview}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('تحديث', 'Refresh')}</span>
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-bold"
            >
              <Languages className="w-3.5 h-3.5 inline me-1" />
              {lang === 'ar' ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="md:hidden flex gap-1 p-2 bg-white dark:bg-[#0B1120] border-b border-slate-200 dark:border-white/10 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                activeTab === item.key ? 'bg-[#0B1120] dark:bg-[#BE123C] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {error && (
            <div role="alert" className="mb-4 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-bold">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-white/10" />
                ))}
              </div>
              <div className="h-72 rounded-2xl bg-slate-200 dark:bg-white/10" />
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardTab event={ev} stats={stats} realtimeLive={realtimeLive} dbHealthOk={dbHealthOk} />
              )}
              {activeTab === 'crm' && (
                <AttendeesCrmTab event={ev} attendees={data?.attendees || []} onRefresh={loadOverview} />
              )}
              {activeTab === 'tickets' && (
                <TicketsStudioTab event={ev} attendees={data?.attendees || []} onRefresh={loadOverview} />
              )}
              {activeTab === 'certificates' && (
                <CertificatesStudioTab
                  key={ev ? `cert-${ev.id}-${ev.signatory_name}` : 'cert-none'}
                  organization={data?.organization || null}
                  event={ev}
                  attendees={data?.attendees || []}
                  onRefresh={loadOverview}
                />
              )}
              {activeTab === 'settings' && (
                <IntegrationsSettingsTab
                  key={ev ? `set-${ev.id}-${ev.name}-${ev.accent_color}-${ev.kiosk_pin}` : 'set-none'}
                  event={ev}
                  attendees={data?.attendees || []}
                  webhooks={data?.webhooks || []}
                  auditLogs={data?.auditLogs || []}
                  onRefresh={loadOverview}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
