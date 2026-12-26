'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Languages,
  LogOut,
  MapPin,
  Moon,
  QrCode,
  Radio,
  Shield,
  Sun,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { downloadLanyardBadgePng } from '@/lib/canvas-assets';
import { PrSpeakersAgendaTab } from '@/components/admin/PrSpeakersAgendaTab';

interface StaffProfile {
  organization: { name: string } | null;
  liveAnnouncement?: string | null;
  event: {
    id: string;
    name: string;
    event_date: string;
    venue: string;
    accent_color?: string;
    logo_url?: string | null;
  } | null;
  member: {
    id: string;
    email: string;
    full_name: string | null;
    role: string;
    committee?: string | null;
    assigned_zone?: string | null;
    shift_start?: string | null;
    shift_end?: string | null;
    shift_checked_in_at?: string | null;
  };
  tasks: Array<{
    id: string;
    title: string;
    committee?: string;
    priority: string;
    status: string;
    due_at?: string;
  }>;
  incidents: Array<{
    id: string;
    zone: string;
    severity: string;
    description: string;
    status: string;
    created_at: string;
  }>;
}

export default function StaffWorkspacePage() {
  const router = useRouter();
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [data, setData] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [incZone, setIncZone] = useState('');
  const [incSeverity, setIncSeverity] = useState<'normal' | 'urgent' | 'critical'>('normal');
  const [incDesc, setIncDesc] = useState('');
  const [incMsg, setIncMsg] = useState('');

  const loadStaff = useCallback(async () => {
    try {
      const res = await fetch('/api/staff/me', { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/login?tab=staff&next=/staff');
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as StaffProfile;
        setData(json);
        if (json.member.assigned_zone) setIncZone(json.member.assigned_zone);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadStaff();

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    const sb = createClient(url, key, { auth: { persistSession: false } });
    const ch = sb
      .channel('staff-workspace-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_tasks' }, () => loadStaff())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_incidents' }, () => loadStaff())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'events' }, () => loadStaff())
      .subscribe();

    return () => {
      sb.removeChannel(ch);
    };
  }, [loadStaff]);

  async function handleShiftCheckin() {
    if (!data?.event) return;
    setShiftBusy(true);
    try {
      await fetch('/api/staff/me', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'shift_checkin', eventId: data.event.id }),
      });
      await loadStaff();
    } finally {
      setShiftBusy(false);
    }
  }

  async function handleCompleteTask(taskId: string, currentStatus: string) {
    await fetch('/api/staff/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'complete_task',
        taskId,
        status: currentStatus === 'done' ? 'in_progress' : 'done',
      }),
    });
    await loadStaff();
  }

  async function handleReportIncident(e: React.FormEvent) {
    e.preventDefault();
    if (!incDesc.trim()) return;
    setIncMsg('');
    const res = await fetch('/api/staff/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'report_incident',
        eventId: data?.event?.id,
        zone: incZone || 'عام',
        severity: incSeverity,
        description: incDesc,
      }),
    });
    if (res.ok) {
      setIncDesc('');
      setIncMsg(t('تم إرسال البلاغ لغرفة العمليات ✓', 'Incident reported to Operations Room ✓'));
      await loadStaff();
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'all' }),
    });
    router.push('/login');
  }

  if (loading || !data) {
    return (
      <main className="min-h-screen bg-[#F5F5F7] dark:bg-[#000000] p-6">
        <div className="max-w-5xl mx-auto h-64 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
      </main>
    );
  }

  const m = data.member;
  const ev = data.event;
  const role = m.role;
  const isFullAdmin = role === 'super_admin' || role === 'event_admin';
  const canPr = isFullAdmin || role === 'pr_coordinator' || role === 'media_team';
  const canGate = isFullAdmin || role === 'gate_staff' || role === 'logistics_lead';

  const roleLabels: Record<string, string> = {
    super_admin: t('مدير الفرع العام', 'Super Admin'),
    event_admin: t('مدير الفعالية', 'Event Admin'),
    pr_coordinator: t('منسق العلاقات العامة والمتحدثين', 'PR & Speakers Coordinator'),
    logistics_lead: t('مسؤول اللوجستيات وغرفة العمليات', 'Logistics Operations Lead'),
    gate_staff: t('منظم بوابات الدخول', 'Gate Operations Staff'),
    media_team: t('فريق التغطية الإعلامية', 'Media & Content Team'),
    cert_officer: t('مسؤول الشهادات والتوثيق', 'Certificate Officer'),
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-[#000000] flex flex-col">
      <header className="h-14 bg-[#1D1D1F] text-white px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0071E3] flex items-center justify-center font-extrabold text-xs shrink-0">
            RTC
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm truncate">{ev?.name || 'بوابة فريق التنظيم'}</div>
            <div className="text-[11px] text-slate-400 truncate">
              {m.full_name || m.email} • {roleLabels[role] || role}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canPr && (
            <>
              <Link href="/live" className="h-9 px-3 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-xs font-bold flex items-center gap-1.5">
                <span>{t('أسئلة القاعة /live', 'Live Q&A')}</span>
              </Link>
              <Link href="/exhibitor" className="h-9 px-3 rounded-lg bg-amber-600/80 hover:bg-amber-600 text-xs font-bold flex items-center gap-1.5">
                <span>{t('العارضين /exhibitor', 'Exhibitor')}</span>
              </Link>
            </>
          )}
          {canGate && (
            <Link href="/gate" className="h-9 px-3 rounded-lg bg-[#0071E3] text-xs font-bold flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>{t('فتح البوابة', 'Gate Scanner')}</span>
            </Link>
          )}
          {isFullAdmin && (
            <Link href="/admin" className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t('لوحة الإدارة', 'Admin Console')}</span>
            </Link>
          )}
          <button type="button" onClick={toggleLang} className="h-9 px-2.5 rounded-lg bg-white/10 text-xs font-bold flex items-center gap-1">
            <Languages className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button type="button" onClick={toggleTheme} aria-label="Toggle theme" className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center">
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button type="button" onClick={handleLogout} className="h-9 px-3 rounded-lg bg-white/10 hover:bg-rose-900 text-xs font-bold flex items-center gap-1">
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {data.liveAnnouncement && (
          <div className="p-3.5 rounded-2xl bg-[#0071E3] text-white text-xs font-bold flex items-center gap-2.5 shadow-sm">
            <Radio className="w-4 h-4 shrink-0 animate-pulse" />
            <span>
              {t('توجيه حي من غرفة العمليات:', 'Live Operations Broadcast:')} {data.liveAnnouncement}
            </span>
          </div>
        )}
        {/* Identity, Zone, Shift Check-in & Lanyard Badge */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-8 bg-[#1D1D1F] text-white rounded-2xl p-6 border border-white/10 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-amber-300 text-xs font-bold">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {roleLabels[role] || role}
                </span>
                <h1 className="text-2xl font-extrabold mt-2">{m.full_name || m.email}</h1>
                <div className="text-xs text-slate-300 mt-1 flex flex-wrap gap-3">
                  {m.committee && <span>{t('اللجنة:', 'Committee:')} <b>{m.committee}</b></span>}
                  {m.assigned_zone && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                      {m.assigned_zone}
                    </span>
                  )}
                  {(m.shift_start || m.shift_end) && (
                    <span dir="ltr" className="tabular font-sans">
                      {m.shift_start || '09:00'} - {m.shift_end || '17:00'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={shiftBusy}
                  onClick={handleShiftCheckin}
                  className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    m.shift_checked_in_at
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#0071E3] hover:bg-[#005BB5] text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {m.shift_checked_in_at
                      ? t('تم إثبات حضور الوردية ✓', 'Shift Checked In ✓')
                      : t('إثبات حضور الوردية الآن', 'Check In to Shift')}
                  </span>
                </button>
                {ev && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadLanyardBadgePng(
                        {
                          eventName: ev.name,
                          eventDate: ev.event_date,
                          venue: ev.venue,
                          accentColor: ev.accent_color,
                          logoUrl: ev.logo_url,
                          personName: m.full_name || m.email,
                          roleLabel: roleLabels[role] || role,
                          subtitle: m.committee || undefined,
                          zoneOrOrg: m.assigned_zone || undefined,
                          shiftLabel: m.shift_start && m.shift_end ? `${m.shift_start} - ${m.shift_end}` : undefined,
                          qrValue: `STAFF|${m.id}`,
                          badgeType: 'STAFF',
                        },
                        'staff-badge'
                      )
                    }
                    className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>{t('تحميل بادج المنظم PNG', 'Download Lanyard PNG')}</span>
                  </button>
                )}
              </div>
            </div>

            {m.shift_checked_in_at && (
              <div className="text-[11px] text-emerald-300 font-sans tabular">
                {t('وقت تسجيل الحضور:', 'Checked-in at:')} {new Date(m.shift_checked_in_at).toLocaleString('ar-EG')}
              </div>
            )}
          </div>

          {/* Quick Incident Reporting Card */}
          <form
            onSubmit={handleReportIncident}
            className="md:col-span-4 bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3 text-xs"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>{t('إبلاغ سريع لغرفة العمليات', 'Report Field Incident')}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={incZone}
                onChange={(e) => setIncZone(e.target.value)}
                placeholder={t('المنطقة / البوابة', 'Zone')}
                className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <select
                value={incSeverity}
                onChange={(e) => setIncSeverity(e.target.value as 'normal' | 'urgent' | 'critical')}
                className="h-9 px-2 rounded-lg bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10 font-bold"
              >
                <option value="normal">{t('عادي', 'Normal')}</option>
                <option value="urgent">{t('عاجل', 'Urgent')}</option>
                <option value="critical">{t('حرج', 'Critical')}</option>
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={incDesc}
              onChange={(e) => setIncDesc(e.target.value)}
              placeholder={t('صف الموقف أو المطلوب دعمه...', 'Describe issue or supply request...')}
              className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            {incMsg && <div className="text-emerald-600 font-bold">{incMsg}</div>}
            <button type="submit" className="w-full h-9 rounded-xl bg-[#1D1D1F] dark:bg-[#0071E3] text-white font-bold">
              {t('إرسال البلاغ فوراً', 'Submit Incident')}
            </button>
          </form>
        </section>

        {/* Assigned Tasks */}
        <section className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <ClipboardCheck className="w-4 h-4 text-[#0071E3]" />
            <span>{t('مهامك المكلف بها', 'Assigned Tasks')}</span>
          </div>
          {data.tasks.length === 0 ? (
            <div className="py-4 text-center text-slate-400">
              {t('لا توجد مهام مسجلة حالياً.', 'No tasks assigned yet.')}
            </div>
          ) : (
            <div className="space-y-2">
              {data.tasks.map((task) => (
                <div key={task.id} className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 flex items-center justify-between gap-2">
                  <div>
                    <div className={`font-bold ${task.status === 'done' ? 'line-through text-slate-400' : ''}`}>
                      {task.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {[task.committee, task.priority, task.due_at].filter(Boolean).join(' • ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCompleteTask(task.id, task.status)}
                    className={`h-8 px-3 rounded-lg font-bold ${
                      task.status === 'done'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-[#1D1D1F] text-white'
                    }`}
                  >
                    {task.status === 'done' ? t('مكتملة ✓', 'Done ✓') : t('تحديد كمكتملة', 'Complete')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Role-Scoped Workspace: PR Coordinator / Media Team */}
        {canPr && !isFullAdmin && (
          <section className="space-y-3">
            <div className="text-base font-extrabold">{t('مساحة العلاقات العامة والمتحدثين والأجندة', 'PR, Speakers & Agenda Workspace')}</div>
            <PrSpeakersAgendaTab eventId={ev?.id} />
          </section>
        )}
      </main>
    </div>
  );
}
