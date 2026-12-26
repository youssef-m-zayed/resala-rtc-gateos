'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import {
  Award,
  Banknote,
  ClipboardList,
  FileBarChart2,
  Languages,
  LayoutDashboard,
  LogOut,
  Mic,
  MonitorPlay,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sun,
  Ticket,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { MotionStage, StudioSkeleton } from '@/components/ui/StudioPrimitives';
import type { AdminOverviewData } from '@/components/admin/AdminTypes';

const CommandEngineModal = dynamic(
  () => import('@/components/admin/CommandEngineModal').then((m) => m.CommandEngineModal),
  { ssr: false }
);
const DashboardTab = dynamic(
  () => import('@/components/admin/DashboardTab').then((m) => m.DashboardTab),
  { loading: () => <StudioSkeleton rows={4} /> }
);
const AttendeesCrmTab = dynamic(
  () => import('@/components/admin/AttendeesCrmTab').then((m) => m.AttendeesCrmTab),
  { loading: () => <StudioSkeleton rows={4} /> }
);
const TicketsStudioTab = dynamic(
  () => import('@/components/admin/TicketsStudioTab').then((m) => m.TicketsStudioTab),
  { loading: () => <StudioSkeleton rows={4} /> }
);
const FinanceOrdersTab = dynamic(
  () => import('@/components/admin/FinanceOrdersTab').then((m) => m.FinanceOrdersTab),
  { loading: () => <StudioSkeleton rows={4} /> }
);
const PrSpeakersAgendaTab = dynamic(
  () => import('@/components/admin/PrSpeakersAgendaTab').then((m) => m.PrSpeakersAgendaTab),
  { loading: () => <StudioSkeleton rows={3} /> }
);
const OperationsRoomTab = dynamic(
  () => import('@/components/admin/OperationsRoomTab').then((m) => m.OperationsRoomTab),
  { loading: () => <StudioSkeleton rows={4} /> }
);
const CertificatesStudioTab = dynamic(
  () => import('@/components/admin/CertificatesStudioTab').then((m) => m.CertificatesStudioTab),
  { loading: () => <StudioSkeleton rows={3} /> }
);
const ConnectorsAutomationsTab = dynamic(
  () => import('@/components/admin/ConnectorsAutomationsTab').then((m) => m.ConnectorsAutomationsTab),
  { loading: () => <StudioSkeleton rows={3} /> }
);
const TeamPortalsTab = dynamic(
  () => import('@/components/admin/TeamPortalsTab').then((m) => m.TeamPortalsTab),
  { loading: () => <StudioSkeleton rows={4} /> }
);
const IntegrationsSettingsTab = dynamic(
  () => import('@/components/admin/IntegrationsSettingsTab').then((m) => m.IntegrationsSettingsTab),
  { loading: () => <StudioSkeleton rows={3} /> }
);

type TabKey = 'dashboard' | 'team' | 'crm' | 'tickets' | 'finance' | 'pr' | 'ops' | 'certificates' | 'automations' | 'settings';

export default function AdminConsolePage() {
  const router = useRouter();
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [dbHealthOk, setDbHealthOk] = useState<boolean | null>(null);

  // Cross-Tab Helpers
  const [bulkPreselectIds, setBulkPreselectIds] = useState<string[]>([]);
  const [initialBulkFilter, setInitialBulkFilter] = useState<string | null>(null);
  const [drawerOpenId, setDrawerOpenId] = useState<string | null>(null);

  // New Event Modal
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [newEvName, setNewEvName] = useState('');
  const [newEvDate, setNewEvDate] = useState('2026-12-18');
  const [newEvVenue, setNewEvVenue] = useState('Main Conference Center');
  const [newEvCap, setNewEvCap] = useState('1000');
  const [creatingEvent, setCreatingEvent] = useState(false);

  // Command Engine (Ctrl+K)
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdToast, setCmdToast] = useState('');

  const loadOverview = useCallback(
    async (eventIdOverride?: string) => {
      const targetId = eventIdOverride !== undefined ? eventIdOverride : selectedEventId;
      try {
        const qs = targetId ? `?eventId=${encodeURIComponent(targetId)}` : '';
        const [overviewRes, healthRes] = await Promise.all([
          fetch(`/api/admin/overview${qs}`, { cache: 'no-store' }),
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
          if (!selectedEventId && json.event?.id) {
            setSelectedEventId(json.event.id);
          }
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
    },
    [router, selectedEventId, t]
  );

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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'checkins' }, () => loadOverview())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_members' }, () => loadOverview())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exhibitor_leads' }, () => loadOverview())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'speakers' }, () => loadOverview())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_tasks' }, () => loadOverview())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_incidents' }, () => loadOverview())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadOverview())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeLive(true);
      });

    return () => {
      sb.removeChannel(channel);
    };
  }, [loadOverview]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setNewEventOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function handleLogout() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'admin' }),
    });
    router.push('/login');
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!newEvName.trim()) return;
    setCreatingEvent(true);
    try {
      const res = await fetch('/api/admin/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newEvName,
          event_date: newEvDate,
          venue: newEvVenue,
          capacity: Number(newEvCap) || 1000,
        }),
      });
      const json = await res.json();
      if (res.ok && json.event?.id) {
        setSelectedEventId(json.event.id);
        setNewEventOpen(false);
        setNewEvName('');
        await loadOverview(json.event.id);
      }
    } finally {
      setCreatingEvent(false);
    }
  }

  const ev = data?.event || null;
  const allEvents = data?.events || [];
  const stats = data?.stats || null;
  const accent = ev?.accent_color || '#0071E3';
  const pct = ev?.capacity && stats ? Math.min(100, Math.round((stats.checkedInCount / ev.capacity) * 100)) : 0;

  const pendingTicketsBadge = useMemo(
    () => (data?.attendees || []).filter((a) => !a.ticket_sent_at).length,
    [data?.attendees]
  );
  const eligibleCertsBadge = useMemo(
    () => (data?.attendees || []).filter((a) => a.checkedIn && !a.certificate).length,
    [data?.attendees]
  );

  async function runCmdOutboxWorker() {
    const res = await fetch('/api/workers/outbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ includeDeadLetter: false, forceNow: true }),
    });
    const j = await res.json();
    setCmdToast(
      res.ok
        ? t(`تم تشغيل Outbox: معالجة ${j.processed} حدث`, `Outbox processed ${j.processed} event(s)`)
        : j.error || 'Worker failed'
    );
  }

  async function runCmdReminders() {
    const res = await fetch('/api/cron/reminders', { method: 'POST' });
    const j = await res.json();
    setCmdToast(
      res.ok
        ? t(`تم إرسال ${j.sentCount} تذكير بنجاح`, `Sent ${j.sentCount} reminders`)
        : j.error || 'Reminders failed'
    );
  }

  async function runCmdTestWebhook() {
    const first = (data?.webhooks || []).find((w) => w.active);
    if (!first) {
      setCmdToast(t('لا يوجد Webhook مفعّل في الإعدادات — انتقل إلى الموصلات', 'No active webhook endpoint configured'));
      return;
    }
    const res = await fetch('/api/admin/webhooks/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: first.id }),
    });
    const j = await res.json();
    setCmdToast(
      j.ok
        ? t(`Webhook اختباري ناجح (${j.latencyMs}ms)`, `Test webhook OK (${j.latencyMs}ms)`)
        : j.error || 'Webhook ping failed'
    );
  }

  const navItems: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { key: 'dashboard', label: t('لوحة القيادة الحية', 'Live Dashboard'), icon: LayoutDashboard },
    {
      key: 'team',
      label: t('الفريق والحسابات والبوابات', 'Team, Sponsors & Portals'),
      icon: ShieldCheck,
      badge: (data?.teamMembers?.length || 0) + (data?.speakers?.length || 0),
    },
    { key: 'crm', label: t('سجل المسجلين (CRM)', 'Attendee CRM'), icon: Users, badge: stats?.totalRegistered || 0 },
    { key: 'tickets', label: t('استوديو التذاكر والجماعي', 'Tickets & Bulk Mail'), icon: Ticket, badge: pendingTicketsBadge },
    { key: 'finance', label: t('المالية والطلبات والتذاكر', 'Finance & Paid Tiers'), icon: Banknote },
    { key: 'pr', label: t('الـ PR والمتحدثين والأجندة', 'PR, Speakers & Agenda'), icon: Mic },
    { key: 'ops', label: t('غرفة العمليات واللوجستيات', 'Operations & Logistics'), icon: ClipboardList },
    { key: 'certificates', label: t('توثيق الشهادات', 'Certificates Studio'), icon: Award, badge: eligibleCertsBadge },
    { key: 'automations', label: t('الموصلات والأتمتة (n8n)', 'Connectors & Workflows'), icon: Workflow },
    { key: 'settings', label: t('الإعدادات ومحرك البريد', 'Settings & Email Pool'), icon: Settings2 },
  ];

  return (
    <div className="min-h-screen flex bg-[#F5F5F7] dark:bg-[#000000]">
      {/* Obsidian Executive Sidebar */}
      <aside className="w-64 shrink-0 bg-[#1D1D1F] text-slate-300 border-e border-white/[0.08] hidden md:flex flex-col justify-between sticky top-0 h-screen">
        <div className="flex flex-col min-h-0 flex-1">
          <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
            {ev?.logo_url ? (
              <img src={ev.logo_url} alt={ev.name} width={40} height={40} className="w-10 h-10 rounded-xl bg-white p-0.5 object-cover shrink-0" />
            ) : (
              <div className="w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-white text-sm shrink-0" style={{ background: accent }}>
                GO
              </div>
            )}
            <div className="min-w-0">
              <div className="font-extrabold text-white text-sm truncate">GateOS Cloud</div>
              <div className="text-[11px] text-slate-400 truncate">{data?.organization?.name || 'GateOS Organization'}</div>
            </div>
          </div>

          {/* Multi-Event Switcher */}
          <div className="px-3.5 pt-3 flex items-center gap-1.5">
            <select
              aria-label="Event switcher"
              value={ev?.id || selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                loadOverview(e.target.value);
              }}
              className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-white/10 border border-white/15 text-xs font-bold text-white truncate"
            >
              {allEvents.map((item) => (
                <option key={item.id} value={item.id} className="text-slate-900">
                  {item.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setNewEventOpen(true)}
              title={t('إنشاء فعالية جديدة', 'New Event')}
              className="h-9 w-9 shrink-0 rounded-lg bg-[#0071E3] hover:bg-[#005BB5] text-white flex items-center justify-center"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Live Gate Pulse Meter */}
          <div className="mx-3.5 mt-3 p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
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

          <nav className="mt-3 px-2.5 space-y-1 flex-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition text-start ${
                    active ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" style={active ? { color: accent } : undefined} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-white/10 font-mono text-[10px] text-slate-200 tabular shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 space-y-2">
          <Link
            href={ev?.slug ? `/register?event=${encodeURIComponent(ev.slug)}` : '/register'}
            target="_blank"
            className="w-full h-9 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5"
          >
            <span>{t('بوابة التسجيل الذاتي', 'Public Form')}</span>
            <span dir="ltr" className="inline-block font-mono text-[11px]">/register</span>
          </Link>
          <Link
            href={ev?.id ? `/admin/report?eventId=${encodeURIComponent(ev.id)}` : '/admin/report'}
            target="_blank"
            className="w-full h-9 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-2"
          >
            <FileBarChart2 className="w-4 h-4 text-sky-400" />
            <span>{t('التقرير التنفيذي PDF', 'Executive Report PDF')}</span>
          </Link>
          <Link
            href={ev?.slug ? `/projector?event=${encodeURIComponent(ev.slug)}` : '/projector'}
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
        <header className="h-14 bg-white/95 dark:bg-[#1D1D1F]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.08] sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {ev?.name || t('لوحة التحكم السحابية', 'GateOS Admin Console')}
            </h1>
            <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular whitespace-nowrap shrink-0">
              {ev?.event_date}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCmdOpen(true);
              }}
              className="h-9 px-2.5 rounded-lg border border-slate-200/80 dark:border-white/[0.08] text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/[0.05]"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('أوامر وبحث', 'Command')}</span>
              <kbd dir="ltr" className="hidden lg:inline px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 font-mono text-[10px]">Ctrl+K</kbd>
            </button>
            <button
              type="button"
              onClick={() => loadOverview()}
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
        <div className="md:hidden flex gap-1 p-2 bg-white dark:bg-[#1D1D1F] border-b border-slate-200 dark:border-white/10 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                activeTab === item.key ? 'bg-[#1D1D1F] dark:bg-[#0071E3] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {cmdToast && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between">
              <span>{cmdToast}</span>
              <button type="button" onClick={() => setCmdToast('')}>✕</button>
            </div>
          )}

          {error && (
            <div role="alert" className="mb-4 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-bold">
              {error}
            </div>
          )}

          {!loading && data && (data.emailSenders || []).filter((s) => s.active).length === 0 && activeTab !== 'settings' && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {t(
                  'تنبيه الإرسال البريدي: لم يتم ربط حساب Gmail App Password أو Resend أو Brevo لهذه المنظمة بعد — رسائل التذاكر والدعوات واستعادة كلمة المرور تتطلب تفعيل مرسل واحد على الأقل.',
                  'Email Dispatch Notice: No active Gmail App Password, Resend, or Brevo sender is connected yet — ticket emails, team invites, and OTP resets need at least 1 active sender.'
                )}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="h-8 px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0"
              >
                {t('ربط مرسل البريد الآن', 'Connect Mail Sender')}
              </button>
            </div>
          )}

          {loading ? (
            <StudioSkeleton rows={4} />
          ) : (
            <MotionStage stageKey={activeTab}>
              {activeTab === 'dashboard' && (
                <DashboardTab
                  event={ev}
                  stats={stats}
                  campaigns={data?.campaigns || []}
                  teamMembers={data?.teamMembers || []}
                  sponsors={data?.sponsors || []}
                  speakers={data?.speakers || []}
                  domainEvents={data?.domainEvents || []}
                  opsTasks={data?.opsTasks || []}
                  opsIncidents={data?.opsIncidents || []}
                  realtimeLive={realtimeLive}
                  dbHealthOk={dbHealthOk}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}
              {activeTab === 'team' && (
                <TeamPortalsTab
                  event={ev}
                  attendees={data?.attendees || []}
                  teamMembers={data?.teamMembers || []}
                  sponsors={data?.sponsors || []}
                  speakers={data?.speakers || []}
                  stats={stats}
                  opsTasks={data?.opsTasks || []}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onRefresh={() => loadOverview()}
                />
              )}
              {activeTab === 'crm' && (
                <AttendeesCrmTab
                  event={ev}
                  attendees={data?.attendees || []}
                  onRefresh={() => loadOverview()}
                  externalEditId={drawerOpenId}
                  onClearExternalEdit={() => setDrawerOpenId(null)}
                  onBulkDispatchIds={(ids) => {
                    setBulkPreselectIds(ids);
                    setInitialBulkFilter('selected_ids');
                    setActiveTab('tickets');
                  }}
                />
              )}
              {activeTab === 'tickets' && (
                <TicketsStudioTab
                  key={ev ? `tkt-${ev.id}-${preselectKey(bulkPreselectIds, initialBulkFilter)}` : 'tkt-none'}
                  event={ev}
                  attendees={data?.attendees || []}
                  emailSenders={data?.emailSenders || []}
                  campaigns={data?.campaigns || []}
                  emailLogs={data?.emailLogs || []}
                  preselectedIds={bulkPreselectIds}
                  initialBulkFilter={initialBulkFilter}
                  onClearPreselect={() => {
                    setBulkPreselectIds([]);
                    setInitialBulkFilter(null);
                  }}
                  onOpenSettings={() => setActiveTab('settings')}
                  onRefresh={() => loadOverview()}
                />
              )}
              {activeTab === 'finance' && <FinanceOrdersTab eventId={ev?.id} />}
              {activeTab === 'pr' && <PrSpeakersAgendaTab eventId={ev?.id} />}
              {activeTab === 'ops' && <OperationsRoomTab eventId={ev?.id} />}
              {activeTab === 'certificates' && (
                <CertificatesStudioTab
                  key={ev ? `cert-${ev.id}-${ev.signatory_name}` : 'cert-none'}
                  organization={data?.organization || null}
                  event={ev}
                  attendees={data?.attendees || []}
                  onRefresh={() => loadOverview()}
                  onEmailCertificates={() => {
                    setInitialBulkFilter('checked_in_certs');
                    setActiveTab('tickets');
                  }}
                />
              )}
              {activeTab === 'automations' && <ConnectorsAutomationsTab eventId={ev?.id} />}
              {activeTab === 'settings' && (
                <IntegrationsSettingsTab
                  key={ev ? `set-${ev.id}-${ev.name}-${ev.accent_color}-${ev.kiosk_pin}` : 'set-none'}
                  event={ev}
                  attendees={data?.attendees || []}
                  webhooks={data?.webhooks || []}
                  auditLogs={data?.auditLogs || []}
                  emailSenders={data?.emailSenders || []}
                  teamMembers={data?.teamMembers || []}
                  apiKeys={data?.apiKeys || []}
                  onRefresh={() => loadOverview()}
                />
              )}
            </MotionStage>
          )}
        </main>
      </div>

      {/* Create New Event Modal */}
      {newEventOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateEvent}
            className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">{t('إنشاء فعالية جديدة في الفرع', 'Create New Event')}</h3>
              <button type="button" onClick={() => setNewEventOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                required
                value={newEvName}
                onChange={(e) => setNewEvName(e.target.value)}
                placeholder={t('اسم الفعالية الجديدة *', 'New Event Name *')}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={newEvDate}
                  onChange={(e) => setNewEvDate(e.target.value)}
                  dir="ltr"
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                />
                <input
                  type="number"
                  value={newEvCap}
                  onChange={(e) => setNewEvCap(e.target.value)}
                  dir="ltr"
                  placeholder="Capacity"
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                />
              </div>
              <input
                value={newEvVenue}
                onChange={(e) => setNewEvVenue(e.target.value)}
                placeholder={t('المكان', 'Venue')}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewEventOpen(false)} className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold">
                {t('إلغاء', 'Cancel')}
              </button>
              <button type="submit" disabled={creatingEvent} className="h-10 px-5 rounded-xl bg-[#0071E3] text-white text-xs font-bold">
                {creatingEvent ? '...' : t('إنشاء وتفعيل', 'Create Event')}
              </button>
            </div>
          </form>
        </div>
      )}

      <CommandEngineModal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        event={ev}
        attendees={data?.attendees || []}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenNewEvent={() => setNewEventOpen(true)}
        onOpenAttendeeDrawer={(id) => {
          setActiveTab('crm');
          setDrawerOpenId(id);
        }}
        onRunOutboxWorker={runCmdOutboxWorker}
        onRunReminders={runCmdReminders}
        onTestFirstWebhook={runCmdTestWebhook}
      />
    </div>
  );
}

function preselectKey(ids: string[], filter: string | null): string {
  return `${ids.length}-${filter || 'none'}`;
}
