'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Mic,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { StudioEmptyState, StudioSurface } from '@/components/ui/StudioPrimitives';
import type {
  AdminAttendee,
  AdminEvent,
  AdminSpeakerSummary,
  AdminSponsorSummary,
  AdminStats,
  AdminTeamMember,
} from './AdminTypes';

export function TeamPortalsTab({
  event,
  attendees,
  teamMembers,
  sponsors,
  speakers,
  stats,
  opsTasks,
  onNavigateTab,
  onRefresh,
}: {
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  teamMembers: AdminTeamMember[];
  sponsors: AdminSponsorSummary[];
  speakers: AdminSpeakerSummary[];
  stats: AdminStats | null;
  opsTasks: Array<{ id: string; owner_member_id?: string | null; status: string }>;
  onNavigateTab?: (tab: 'pr' | 'ops' | 'settings') => void;
  onRefresh: () => Promise<void>;
}) {
  const { t } = usePreferences();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminTeamMember['role']>('gate_staff');
  const [committee, setCommittee] = useState('');
  const [assignedZone, setAssignedZone] = useState('');
  const [shiftStart, setShiftStart] = useState('09:00');
  const [shiftEnd, setShiftEnd] = useState('17:00');
  const [sponsorId, setSponsorId] = useState('');
  const [busy, setBusy] = useState(false);
  const [bootBusy, setBootBusy] = useState(false);
  const [bootList, setBootList] = useState<Array<{ roleLabel: string; email: string; password: string; portalPath: string }>>([]);
  const [notice, setNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [lastCreatedCreds, setLastCreatedCreds] = useState<{
    name: string;
    email: string;
    password: string;
    role: string;
    portal: string;
  } | null>(null);

  const volunteerCandidates = useMemo(
    () =>
      attendees.filter((a) => {
        const isVol = Array.isArray(a.tags) && a.tags.includes('volunteer_opt_in');
        const alreadyMember =
          a.primary_email &&
          teamMembers.some((m) => m.email.toLowerCase() === a.primary_email?.toLowerCase());
        return isVol && !alreadyMember;
      }),
    [attendees, teamMembers]
  );

  const sponsorMap = useMemo(() => new Map(sponsors.map((s) => [s.id, s])), [sponsors]);
  const footfallMap = useMemo(
    () => new Map((stats?.bi?.sponsorFootfall || []).map((f) => [f.name, f])),
    [stats?.bi?.sponsorFootfall]
  );

  const roleLabels: Record<string, string> = {
    super_admin: t('مدير المنظمة (/admin)', 'Super Admin (/admin)'),
    event_admin: t('مدير الفعالية (/admin)', 'Event Admin (/admin)'),
    pr_coordinator: t('منسق PR ومتحدثين (/staff)', 'PR Coordinator (/staff)'),
    logistics_lead: t('مسؤول عمليات (/staff)', 'Logistics Lead (/staff)'),
    gate_staff: t('منظم البوابات (/gate & /staff)', 'Gate Staff (/gate)'),
    media_team: t('فريق الميديا (/staff)', 'Media Team (/staff)'),
    cert_officer: t('مسؤول الشهادات (/staff)', 'Cert Officer (/staff)'),
    exhibitor: t('عارض / راعي (/exhibitor)', 'Exhibitor (/exhibitor)'),
  };

  function resolvePortalPath(r: string) {
    if (r === 'exhibitor') return '/exhibitor';
    if (r === 'super_admin' || r === 'event_admin') return '/admin';
    if (r === 'gate_staff') return '/gate';
    return '/staff';
  }

  async function handleSaveMember(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/admin/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          role,
          committee: committee.trim() || undefined,
          assignedZone: assignedZone.trim() || undefined,
          shiftStart: shiftStart.trim() || undefined,
          shiftEnd: shiftEnd.trim() || undefined,
          sponsorId: role === 'exhibitor' ? sponsorId || undefined : undefined,
          password: password.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(json.error || t('تعذر حفظ الحساب', 'Failed to save member'));
        return;
      }

      const savedCreds = {
        name: fullName.trim() || email.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim() || '(كود حالي)',
        role: roleLabels[role] || role,
        portal: resolvePortalPath(role),
      };
      setLastCreatedCreds(savedCreds);
      setNotice(
        json.inviteEmail?.sent
          ? t(
              `تم إنشاء الحساب وإرسال بيانات الدخول عبر ${json.inviteEmail.provider} ✓`,
              `Account created & invite email sent via ${json.inviteEmail.provider} ✓`
            )
          : t(
              'تم إنشاء الحساب وربطه بنجاح ✓ انسخ بطاقة الدخول بالأسفل وشاركها مع الشخص مباشرة.',
              'Account created & linked ✓ Copy the ready login card below to share.'
            )
      );

      setFullName('');
      setEmail('');
      setPassword('');
      setCommittee('');
      setAssignedZone('');
      setSponsorId('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(id: string, nextRole: string) {
    await fetch('/api/admin/team', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, role: nextRole }),
    });
    await onRefresh();
  }

  async function handleDeleteMember(id: string) {
    await fetch(`/api/admin/team?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await onRefresh();
  }

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  }

  function prefillForSponsor(sp: AdminSponsorSummary) {
    setRole('exhibitor');
    setSponsorId(sp.id);
    setFullName(`${sp.name} Booth`);
    setCommittee('العارضين والرعاة');
    setAssignedZone(`Booth — ${sp.name}`);
    setEmail(`${sp.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'sponsor'}@booth.gateos.app`);
    setPassword(`BOOTH${Math.floor(1000 + Math.random() * 8999)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function prefillForVolunteer(att: AdminAttendee) {
    setRole('gate_staff');
    setFullName(att.full_name);
    setEmail(att.primary_email || '');
    setCommittee('التنظيم والاستقبال');
    setAssignedZone('البوابة الرئيسية');
    setPassword(`RTC${Math.floor(1000 + Math.random() * 8999)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleBootstrap() {
    if (!event) return;
    setBootBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/admin/bootstrap-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: event.id }),
      });
      const json = await res.json();
      if (res.ok) {
        setBootList(json.credentials || []);
        setNotice(t('تم إنشاء حسابات الفريق والسبونسر والمتحدثين والمهام بنجاح ✓', 'Connected crew, sponsor booth & speakers provisioned ✓'));
        await onRefresh();
      }
    } finally {
      setBootBusy(false);
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const checkedInCount = teamMembers.filter((m) => Boolean(m.shift_checked_in_at)).length;
  const exhibitorAccounts = teamMembers.filter((m) => m.role === 'exhibitor').length;
  const readySpeakers = speakers.filter((s) => s.slides_url || s.status === 'arrived' || s.status === 'completed').length;

  return (
    <div className="space-y-5">
      {/* Top Role Counters & Live Portal Shortcuts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StudioSurface className="p-4">
          <div className="text-xs font-bold text-slate-500">{t('حسابات الفريق والورديات', 'Team Accounts On-Shift')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-slate-900 dark:text-white">
            {checkedInCount} / {teamMembers.length}
          </div>
          <Link href="/staff" target="_blank" className="text-[11px] font-bold text-[#0071E3] hover:underline inline-flex items-center gap-1 mt-1">
            <span>{t('فتح بوابة المنظمين /staff', 'Open /staff')}</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </StudioSurface>

        <StudioSurface className="p-4">
          <div className="text-xs font-bold text-slate-500">{t('الرعاة وحسابات البوث', 'Sponsors & Booth Accounts')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-slate-900 dark:text-white">
            {exhibitorAccounts} / {sponsors.length}
          </div>
          <Link href="/exhibitor" target="_blank" className="text-[11px] font-bold text-[#0071E3] hover:underline inline-flex items-center gap-1 mt-1">
            <span>{t('فتح تطبيق العارض /exhibitor', 'Open /exhibitor')}</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </StudioSurface>

        <StudioSurface className="p-4">
          <div className="text-xs font-bold text-slate-500">{t('جاهزية المتحدثين', 'Speakers Ready / Arrived')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-emerald-600">
            {readySpeakers} / {speakers.length}
          </div>
          {onNavigateTab && (
            <button type="button" onClick={() => onNavigateTab('pr')} className="text-[11px] font-bold text-[#0071E3] hover:underline mt-1">
              {t('إدارة المتحدثين والأجندة', 'Manage Speakers')}
            </button>
          )}
        </StudioSurface>

        <StudioSurface className="p-4">
          <div className="text-xs font-bold text-slate-500">{t('مرشحو التطوع للترقية', 'Volunteer Candidates')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-amber-600">
            {volunteerCandidates.length}
          </div>
          <Link href="/gate" target="_blank" className="text-[11px] font-bold text-[#0071E3] hover:underline inline-flex items-center gap-1 mt-1">
            <QrCode className="w-3 h-3" />
            <span>{t('فتح وحدة البوابات /gate', 'Open /gate')}</span>
          </Link>
        </StudioSurface>
      </div>

      {/* Unified Account Creation Card (Staff, Gate, Ops, PR, Exhibitor) */}
      <StudioSurface className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0071E3]" />
              <span>{t('إنشاء وتفعيل حساب لأي فرد (منظم / عامل بوابة / راعي بوث / PR / عمليات)', 'Provision & Link Any Account (Crew / Gate / Sponsor Booth / PR / Ops)')}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('كل حساب يدخل بالبريد وكلمة المرور من /login ويُفتح له مساره وصلاحياته تلقائياً.', 'Each account signs in via /login with Email + Password and lands directly on their scoped workspace.')}
            </p>
          </div>
          {event?.kiosk_pin && (
            <div className="flex flex-wrap items-center gap-2">
              {teamMembers.length <= 1 && sponsors.length === 0 && (
                <button
                  type="button"
                  disabled={bootBusy}
                  onClick={handleBootstrap}
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {bootBusy ? t('جاري التوليد...', 'Generating...') : t('توليد طاقم تجريبي متكامل بضغطة', '1-Click Demo Crew Setup')}
                </button>
              )}
              <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 text-xs font-mono font-bold">
                Gate Kiosk PIN: {event.kiosk_pin}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSaveMember} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            placeholder={t('الاسم الكامل / اسم المسؤول *', 'Full Name *')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            dir="ltr"
            placeholder="member@company.com"
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={4}
            placeholder={t('كلمة المرور (6+ أحرف) *', 'Password (6+ chars) *')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminTeamMember['role'])}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10 font-bold"
          >
            {Object.entries(roleLabels).map(([val, lbl]) => (
              <option key={val} value={val}>
                {lbl}
              </option>
            ))}
          </select>

          {role === 'exhibitor' ? (
            <select
              value={sponsorId}
              onChange={(e) => setSponsorId(e.target.value)}
              className="h-10 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 font-bold sm:col-span-2"
            >
              <option value="">{t('— اختر الراعي / الجناح المربوط بهذا الحساب —', '— Link Account to Sponsor Booth —')}</option>
              {sponsors.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} ({sp.tier})
                </option>
              ))}
            </select>
          ) : (
            <>
              <input
                value={committee}
                onChange={(e) => setCommittee(e.target.value)}
                placeholder={t('اللجنة (استقبال / PR / لوجستيات)', 'Committee')}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <input
                value={assignedZone}
                onChange={(e) => setAssignedZone(e.target.value)}
                placeholder={t('المنطقة / البوابة المخصصة', 'Assigned Zone')}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              value={shiftStart}
              onChange={(e) => setShiftStart(e.target.value)}
              dir="ltr"
              placeholder="09:00"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-center"
            />
            <input
              value={shiftEnd}
              onChange={(e) => setShiftEnd(e.target.value)}
              dir="ltr"
              placeholder="17:00"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-center"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="h-10 px-4 rounded-xl bg-[#0071E3] hover:bg-[#005BB5] text-white font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{busy ? t('جاري التفعيل...', 'Creating...') : t('إنشاء وتفعيل الحساب', 'Create & Link Account')}</span>
          </button>
        </form>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200">
            {notice}
          </div>
        )}

        {bootList.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            {bootList.map((item) => (
              <div key={item.email} className="p-3 rounded-xl bg-slate-900 text-white space-y-1">
                <div className="font-bold text-emerald-400">{item.roleLabel}</div>
                <div className="font-mono text-[11px] truncate" dir="ltr">{item.email}</div>
                <div className="font-mono text-[11px] text-amber-300" dir="ltr">Pass: {item.password}</div>
              </div>
            ))}
          </div>
        )}

        {lastCreatedCreds && (
          <div className="p-4 rounded-xl bg-slate-900 text-white text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="font-bold text-emerald-400 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>{t('بطاقة دخول جاهزة للمشاركة فوراً:', 'Ready Access Card:')} {lastCreatedCreds.name}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-300" dir="ltr">
                Email: {lastCreatedCreds.email} · Pass: {lastCreatedCreds.password} · Portal: {lastCreatedCreds.portal}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                copyText(
                  'last-creds',
                  `دخولك إلى فريق ${event?.name || 'GateOS'}\nالدور: ${lastCreatedCreds.role}\nرابط الدخول: ${origin}/login?tab=supabase&email=${encodeURIComponent(lastCreatedCreds.email)}\nالبريد: ${lastCreatedCreds.email}\nكلمة المرور: ${lastCreatedCreds.password}`
                )
              }
              className="h-9 px-3.5 rounded-lg bg-[#0071E3] text-white font-bold inline-flex items-center gap-1.5"
            >
              {copiedKey === 'last-creds' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'last-creds' ? t('تم النسخ!', 'Copied!') : t('نسخ بيانات الدخول لواتساب', 'Copy Credentials')}</span>
            </button>
          </div>
        )}
      </StudioSurface>

      {/* Connected Directory: Team Members + Sponsor Booth Accounts + Speaker Portals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 1. Crew & Organizers Table */}
        <StudioSurface className="lg:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0071E3]" />
              <span>{t('دليل فريق العمل وحالة الورديات', 'Crew Directory & Live Shift Status')} ({teamMembers.length})</span>
            </h3>
            {onNavigateTab && (
              <button type="button" onClick={() => onNavigateTab('ops')} className="text-xs font-bold text-[#0071E3] hover:underline">
                {t('إسناد مهام', 'Assign Tasks')}
              </button>
            )}
          </div>

          {teamMembers.length === 0 ? (
            <StudioEmptyState
              compact
              icon={Users}
              title={t('لا يوجد أعضاء بعد', 'No Team Accounts Yet')}
              description={t('أنشئ أول حساب منظم أو عامل بوابة من النموذج بالأعلى.', 'Create your first crew or gate staff account above.')}
            />
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {teamMembers.map((m) => {
                const assignedTasks = opsTasks.filter((tk) => tk.owner_member_id === m.id);
                const doneTasks = assignedTasks.filter((tk) => tk.status === 'done').length;
                const linkedSponsor = m.sponsor_id ? sponsorMap.get(m.sponsor_id) : null;
                const loginLink = `${origin}/login?tab=supabase&email=${encodeURIComponent(m.email)}`;
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold">{m.full_name || m.email}</span>
                        {m.shift_checked_in_at ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            {t('حاضر الوردية', 'On-Shift')}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-500 text-[10px] font-semibold">
                            {t('بانتظار الدخول', 'Pending')}
                          </span>
                        )}
                        {linkedSponsor && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                            Booth: {linkedSponsor.name}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-sans truncate" dir="ltr">
                        {m.email}
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-2">
                        {m.committee && <span>{m.committee}</span>}
                        {m.assigned_zone && <span>• {m.assigned_zone}</span>}
                        {assignedTasks.length > 0 && (
                          <span className="font-mono text-[#0071E3] font-bold">
                            • {doneTasks}/{assignedTasks.length} {t('مهام', 'tasks')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(m.id, e.target.value)}
                        className="h-8 px-2 rounded-lg bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10 text-[11px] font-bold"
                      >
                        {Object.entries(roleLabels).map(([val, lbl]) => (
                          <option key={val} value={val}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => copyText(`link-${m.id}`, loginLink)}
                        className="h-8 px-2.5 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[11px] font-bold inline-flex items-center gap-1"
                        title={t('نسخ رابط دخول العضو', 'Copy login link')}
                      >
                        {copiedKey === `link-${m.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(m.id)}
                        aria-label="Delete member"
                        className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </StudioSurface>

        {/* 2. Sponsors Booth Portals & Speakers Portals */}
        <div className="lg:col-span-5 space-y-5">
          {/* Sponsors -> Exhibitor Accounts */}
          <StudioSurface className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-sky-500" />
                <span>{t('السبونسرز وحسابات العارضين (/exhibitor)', 'Sponsor Booths & Exhibitor Access')}</span>
              </h3>
              {onNavigateTab && (
                <button type="button" onClick={() => onNavigateTab('pr')} className="text-xs font-bold text-[#0071E3] hover:underline">
                  {t('+ راعي جديد', '+ Add Sponsor')}
                </button>
              )}
            </div>

            {sponsors.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
                {t('أضف رعاة في تبويب PR لتفعيل حسابات البوث لهم هنا.', 'Add sponsors in PR tab to provision booth accounts.')}
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {sponsors.map((sp) => {
                  const foot = footfallMap.get(sp.name);
                  const linkedMembers = teamMembers.filter((m) => m.sponsor_id === sp.id);
                  return (
                    <div key={sp.id} className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{sp.name} <span className="text-[10px] font-mono uppercase text-slate-400">({sp.tier})</span></div>
                        <div className="text-[11px] text-slate-500">
                          {linkedMembers.length > 0
                            ? `${linkedMembers.map((x) => x.email).join(', ')} • `
                            : t('لا يوجد حساب بوث بعد • ', 'No booth login yet • ')}
                          <span className="font-mono font-bold text-[#0071E3]">{foot?.leadsCount || 0} Leads</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => prefillForSponsor(sp)}
                        className="h-8 px-2.5 rounded-lg bg-[#1D1D1F] dark:bg-[#0071E3] text-white text-[11px] font-bold shrink-0"
                      >
                        {linkedMembers.length > 0 ? t('+ حساب آخر', '+ Add User') : t('تفعيل حساب البوث', 'Create Login')}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </StudioSurface>

          {/* Speakers Self-Portals */}
          <StudioSurface className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Mic className="w-4 h-4 text-amber-500" />
                <span>{t('روابط وحسابات المتحدثين الذاتية', 'Speaker Self-Service Portals')}</span>
              </h3>
              {onNavigateTab && (
                <button type="button" onClick={() => onNavigateTab('pr')} className="text-xs font-bold text-[#0071E3] hover:underline">
                  {t('+ متحدث جديد', '+ Add Speaker')}
                </button>
              )}
            </div>

            {speakers.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
                {t('أضف متحدثاً من تبويب PR لإصدار رابط بوابته الذاتية.', 'Add speakers in PR tab to generate portals.')}
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {speakers.map((sp) => {
                  const spUrl = `${origin}/speaker/${sp.self_service_token}`;
                  return (
                    <div key={sp.id} className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{sp.full_name}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          <span className="font-mono font-bold text-emerald-600">{sp.status}</span>
                          {sp.slides_url ? <span>• Slides ✓</span> : <span>• No slides</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyText(`sp-${sp.id}`, spUrl)}
                          className="h-8 px-2.5 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          {copiedKey === `sp-${sp.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{t('الرابط', 'Link')}</span>
                        </button>
                        <Link
                          href={`/speaker/${sp.self_service_token}`}
                          target="_blank"
                          className="h-8 px-2.5 rounded-lg bg-[#0071E3] text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <span>{t('فتح', 'Open')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </StudioSurface>
        </div>
      </div>

      {/* Volunteer Attendees Ready for Promotion */}
      {volunteerCandidates.length > 0 && (
        <StudioSurface className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <BadgeCheck className="w-4 h-4 text-emerald-600" />
            <span>{t('مشاركون سجلوا كراغبين في التطوع — جاهزون للترقية كمنظمين', 'Volunteer-Opted Attendees Ready for Crew Promotion')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {volunteerCandidates.slice(0, 6).map((v) => (
              <div key={v.id} className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold truncate">{v.full_name}</div>
                  <div className="text-[11px] text-slate-500 truncate" dir="ltr">{v.primary_email || v.primary_phone || v.ticket_code}</div>
                </div>
                <button
                  type="button"
                  onClick={() => prefillForVolunteer(v)}
                  className="h-8 px-3 rounded-lg bg-emerald-600 text-white font-bold text-[11px] shrink-0"
                >
                  {t('ترقية لمنظم', 'Promote')}
                </button>
              </div>
            ))}
          </div>
        </StudioSurface>
      )}
    </div>
  );
}
