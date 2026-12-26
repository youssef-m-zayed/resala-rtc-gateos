'use client';

import { useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  DatabaseBackup,
  Download,
  ImagePlus,
  Key,
  Mail,
  Plus,
  Power,
  RefreshCw,
  Save,
  Send,
  Shield,
  Trash2,
  Upload,
  Users,
  Webhook,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import type {
  AdminApiKey,
  AdminAttendee,
  AdminAuditLog,
  AdminEmailSender,
  AdminEvent,
  AdminTeamMember,
  AdminWebhook,
} from './AdminTypes';

export function IntegrationsSettingsTab({
  event,
  attendees,
  webhooks,
  auditLogs,
  emailSenders,
  teamMembers,
  apiKeys,
  onRefresh,
}: {
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  webhooks: AdminWebhook[];
  auditLogs: AdminAuditLog[];
  emailSenders: AdminEmailSender[];
  teamMembers: AdminTeamMember[];
  apiKeys: AdminApiKey[];
  onRefresh: () => Promise<void>;
}) {
  const { t } = usePreferences();

  // Event Branding & Config
  const [name, setName] = useState(event?.name || '');
  const [eventDate, setEventDate] = useState(event?.event_date || '2026-12-11');
  const [eventTime, setEventTime] = useState(event?.event_time || '10:00 AM');
  const [venue, setVenue] = useState(event?.venue || '');
  const [capacity, setCapacity] = useState(String(event?.capacity || 1000));
  const [accentColor, setAccentColor] = useState(event?.accent_color || '#0071E3');
  const [logoUrl, setLogoUrl] = useState(event?.logo_url || '');
  const [kioskPin, setKioskPin] = useState(event?.kiosk_pin || '1234');
  const [categoriesText, setCategoriesText] = useState((event?.categories || []).join(', '));
  const [allowPublicReg, setAllowPublicReg] = useState(event?.allow_public_registration !== false);
  const [networkingEnabled, setNetworkingEnabled] = useState(Boolean(event?.networking_enabled));
  const [routingStrategy, setRoutingStrategy] = useState<'round_robin' | 'least_used' | 'priority_failover'>(
    event?.email_routing_strategy || 'round_robin'
  );
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventMsg, setEventMsg] = useState('');

  // Multi-Account Email Pool State
  const [senderProvider, setSenderProvider] = useState<'smtp_gmail' | 'apps_script' | 'brevo' | 'resend' | 'smtp_custom'>('smtp_gmail');
  const [senderLabel, setSenderLabel] = useState('');
  const [fromName, setFromName] = useState('GateOS Tickets');
  const [fromEmail, setFromEmail] = useState('');
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('465');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [providerApiKey, setProviderApiKey] = useState('');
  const [appsScriptUrl, setAppsScriptUrl] = useState('');
  const [appsScriptSecret, setAppsScriptSecret] = useState('');
  const [dailyLimit, setDailyLimit] = useState('450');
  const [senderBusy, setSenderBusy] = useState(false);
  const [senderMsg, setSenderMsg] = useState('');
  const [testEmailTo, setTestEmailTo] = useState('');
  const [testingPool, setTestingPool] = useState(false);
  const [testDiagnostics, setTestDiagnostics] = useState('');

  // RBAC Team State
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<
    'super_admin' | 'event_admin' | 'pr_coordinator' | 'logistics_lead' | 'gate_staff' | 'cert_officer' | 'media_team' | 'exhibitor'
  >('gate_staff');
  const [memberCommittee, setMemberCommittee] = useState('');
  const [memberZone, setMemberZone] = useState('');
  const [memberShiftStart, setMemberShiftStart] = useState('09:00');
  const [memberShiftEnd, setMemberShiftEnd] = useState('17:00');
  const [memberPassword, setMemberPassword] = useState('');
  const [teamMsg, setTeamMsg] = useState('');
  const [copiedMemberId, setCopiedMemberId] = useState('');

  // API Keys State
  const [keyName, setKeyName] = useState('');
  const [revealedKey, setRevealedKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);

  // Webhooks
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookMsg, setWebhookMsg] = useState('');
  const [backupMsg, setBackupMsg] = useState('');

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!event) return;
    setSavingEvent(true);
    setEventMsg('');
    try {
      const categories = categoriesText
        .split(/[,،]+/)
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/event', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          name,
          event_date: eventDate,
          event_time: eventTime,
          venue,
          capacity: Number(capacity) || 1000,
          accent_color: accentColor,
          logo_url: logoUrl || null,
          kiosk_pin: kioskPin,
          categories,
          allow_public_registration: allowPublicReg,
          networking_enabled: networkingEnabled,
          email_routing_strategy: routingStrategy,
        }),
      });
      const data = await res.json();
      if (!res.ok) setEventMsg(data.error || 'Error saving settings');
      else {
        setEventMsg(t('تم حفظ إعدادات وتوحيد شعار الإيفنت واستراتيجية البريد ✓', 'Event configuration saved ✓'));
        await onRefresh();
      }
    } finally {
      setSavingEvent(false);
    }
  }

  function handleProviderPresetChange(next: 'smtp_gmail' | 'apps_script' | 'brevo' | 'resend' | 'smtp_custom') {
    setSenderProvider(next);
    if (next === 'smtp_gmail') {
      setSmtpHost('smtp.gmail.com');
      setSmtpPort('465');
      setDailyLimit('450');
    } else if (next === 'brevo') {
      setDailyLimit('300');
    } else if (next === 'resend' || next === 'apps_script') {
      setDailyLimit('100');
    } else {
      setSmtpPort('587');
      setDailyLimit('1000');
    }
  }

  async function handleAddSender(e: React.FormEvent) {
    e.preventDefault();
    setSenderBusy(true);
    setSenderMsg('');
    try {
      const res = await fetch('/api/admin/email-senders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: senderLabel || `${senderProvider.toUpperCase()} Account`,
          provider: senderProvider,
          fromName,
          fromEmail: fromEmail || smtpUser || 'apps-script@gmail.com',
          smtpHost,
          smtpPort: Number(smtpPort),
          smtpSecure: Number(smtpPort) === 465,
          smtpUser: smtpUser || fromEmail,
          smtpPass,
          apiKey: providerApiKey,
          webhookUrl: appsScriptUrl,
          webhookSecret: appsScriptSecret,
          dailyLimit: Number(dailyLimit) || 450,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSenderMsg(data.error || 'Failed to add sender');
      } else {
        setSenderLabel('');
        setSmtpPass('');
        setProviderApiKey('');
        setSenderMsg(t('تمت إضافة حساب الإرسال وتشفير بياناته بـ AES-256-GCM ✓', 'Sender added & encrypted ✓'));
        await onRefresh();
      }
    } finally {
      setSenderBusy(false);
    }
  }

  async function handleToggleSender(id: string, active: boolean) {
    await fetch('/api/admin/email-senders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, active: !active }),
    });
    await onRefresh();
  }

  async function handleResetCooldown(id: string) {
    await fetch('/api/admin/email-senders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, resetCooldown: true }),
    });
    await onRefresh();
  }

  async function handleDeleteSender(id: string) {
    await fetch(`/api/admin/email-senders?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleTestSender(senderId?: string) {
    if (!testEmailTo || !testEmailTo.includes('@')) {
      setTestDiagnostics(t('أدخل بريد استلام تجريبي صحيح أولاً', 'Enter a valid destination test email first'));
      return;
    }
    setTestingPool(true);
    setTestDiagnostics('');
    try {
      const res = await fetch('/api/admin/email-senders/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: testEmailTo, senderId, eventId: event?.id }),
      });
      const data = await res.json();
      setTestDiagnostics(
        data.ok
          ? `✓ SUCCESS via ${data.senderLabel || data.provider} (${data.messageId || 'ok'})`
          : `✗ FAILED: ${data.error}`
      );
      await onRefresh();
    } finally {
      setTestingPool(false);
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setTeamMsg('');
    const res = await fetch('/api/admin/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: memberName,
        email: memberEmail,
        role: memberRole,
        committee: memberCommittee || undefined,
        assignedZone: memberZone || undefined,
        shiftStart: memberShiftStart || undefined,
        shiftEnd: memberShiftEnd || undefined,
        password: memberPassword,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMemberName('');
      setMemberEmail('');
      setMemberCommittee('');
      setMemberZone('');
      setMemberPassword('');
      setTeamMsg(
        data.inviteEmail?.sent
          ? t(
              `تم حفظ المنظم وإرسال دعوة الدخول بالبريد عبر ${data.inviteEmail.provider} ✓`,
              `Organizer saved & invite email sent via ${data.inviteEmail.provider} ✓`
            )
          : data.authCreated
            ? t(
                'تم إنشاء حساب المنظم ✓ (لم يُفعّل مرسل بريد بعد — شارك رابط الدخول يدوياً أو فعّل Gmail/Resend أعلاه)',
                'Organizer account created ✓ (No active mail sender yet — share login link or enable Gmail/Resend above)'
              )
            : t(
                'تم حفظ حساب المنظم ✓ (لم يُفعّل مرسل بريد بعد — شارك كلمة المرور يدوياً)',
                'Organizer saved ✓ (No active mail sender — share credentials manually)'
              )
      );
      await onRefresh();
    } else {
      setTeamMsg(data.error || 'Error saving member');
    }
  }

  async function handleRoleChange(id: string, role: string) {
    await fetch('/api/admin/team', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, role }),
    });
    await onRefresh();
  }

  async function handleDeleteMember(id: string) {
    await fetch(`/api/admin/team?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleCreateApiKey(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/api-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: keyName || 'Branch System Key' }),
    });
    const data = await res.json();
    if (res.ok && data.rawKey) {
      setRevealedKey(data.rawKey);
      setKeyName('');
      await onRefresh();
    }
  }

  async function handleRevokeApiKey(id: string) {
    await fetch(`/api/admin/api-keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleAddWebhook(e: React.FormEvent) {
    e.preventDefault();
    setWebhookMsg('');
    const res = await fetch('/api/admin/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: webhookUrl }),
    });
    const data = await res.json();
    if (res.ok) {
      setWebhookUrl('');
      setWebhookMsg(t('تمت إضافة Webhook بنجاح ✓', 'Webhook added ✓'));
      await onRefresh();
    } else {
      setWebhookMsg(data.error || 'Error');
    }
  }

  async function handleTestWebhook(id: string) {
    setWebhookMsg('');
    const res = await fetch('/api/admin/webhooks/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    setWebhookMsg(
      data.ok
        ? `Webhook Ping OK (HTTP ${data.status}, ${data.latencyMs}ms)`
        : `Webhook Ping Failed (${data.status || data.error})`
    );
  }

  async function handleDeleteWebhook(id: string) {
    await fetch(`/api/admin/webhooks?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await onRefresh();
  }

  function downloadCsv(filename: string, rows: string[][]) {
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportPostEventReport() {
    const rows = [
      ['TicketCode', 'FullName', 'PrimaryPhone', 'PrimaryEmail', 'Category', 'Major', 'CheckedIn', 'GateName', 'ScannedAt', 'CertificateSerial', 'CertificateStatus', 'VolunteerOptIn', 'Source', 'NPS', 'Notes'],
      ...attendees.map((a) => [
        a.ticket_code,
        a.full_name,
        a.primary_phone || '',
        a.primary_email || '',
        a.category,
        a.major || '',
        a.checkedIn ? 'YES' : 'NO',
        a.gateName || '',
        a.scannedAt || '',
        a.certificate?.serial_number || '',
        a.certificate?.status || '',
        a.tags.includes('volunteer_opt_in') ? 'YES' : 'NO',
        a.source || 'csv',
        a.nps_score ? String(a.nps_score) : '',
        a.notes || '',
      ]),
    ];
    downloadCsv(`${event?.slug || 'gateos'}-post-event-report.csv`, rows);
  }

  function exportVolunteersReport() {
    const volunteers = attendees.filter((a) => a.tags.includes('volunteer_opt_in'));
    const rows = [
      ['TicketCode', 'FullName', 'AllPhones', 'AllEmails', 'Category', 'Major', 'CheckedIn'],
      ...volunteers.map((a) => [
        a.ticket_code,
        a.full_name,
        a.phones.join(' | '),
        a.emails.join(' | '),
        a.category,
        a.major || '',
        a.checkedIn ? 'YES' : 'NO',
      ]),
    ];
    downloadCsv(`${event?.slug || 'gateos'}-volunteers.csv`, rows);
  }

  function exportAuditCsv() {
    const rows = [
      ['Time', 'ActorRole', 'Action', 'Detail'],
      ...auditLogs.map((l) => [l.created_at, l.actor_role, l.action, l.detail]),
    ];
    downloadCsv(`${event?.slug || 'gateos'}-audit-logs.csv`, rows);
  }

  async function handleExportJsonBackup() {
    if (!event) return;
    setBackupMsg('');
    const res = await fetch(`/api/admin/backup?eventId=${encodeURIComponent(event.id)}`);
    if (!res.ok) return;
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${event.slug}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupMsg(t('تم تحميل النسخة الاحتياطية JSON ✓', 'JSON Backup exported ✓'));
  }

  async function handleRestoreJsonBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !event) return;
    setBackupMsg('');
    try {
      const parsed = JSON.parse(await file.text());
      const res = await fetch('/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: event.id, attendees: parsed.attendees || [] }),
      });
      const out = await res.json();
      if (res.ok) {
        setBackupMsg(t(`تمت استعادة ${out.restored} سجل مشارك بنجاح ✓`, `Restored ${out.restored} records ✓`));
        await onRefresh();
      } else {
        setBackupMsg(out.error || 'Restore error');
      }
    } catch {
      setBackupMsg(t('ملف JSON غير صالح', 'Invalid JSON backup file'));
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. MULTI-ACCOUNT ROTATING EMAIL POOL ENGINE */}
      <section className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#0071E3]" />
              <span>{t('محرك البريد متعدد الحسابات والتدوير الذكي (Multi-Sender Rotating Pool)', 'Multi-Account Rotating Email Pool')}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                'أضف أكثر من حساب Gmail عادي (App Password = ~450/يوم لكل حساب) + Apps Script + Brevo/Resend للتوزيع الآمن ومقاومة التوقف.',
                'Combine multiple normal Gmail accounts (App Password), Google Apps Script, Brevo, and Resend with automatic failover & quota balancing.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <input
              type="email"
              value={testEmailTo}
              onChange={(e) => setTestEmailTo(e.target.value)}
              placeholder="test@email.com"
              dir="ltr"
              className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono w-48"
            />
            <button
              type="button"
              disabled={testingPool}
              onClick={() => handleTestSender()}
              className="h-9 px-3.5 rounded-xl bg-[#1D1D1F] dark:bg-[#0071E3] text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testingPool ? '...' : t('اختبار الإرسال', 'Test Pool')}</span>
            </button>
          </div>
        </div>

        {testDiagnostics && (
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/10 font-mono text-xs break-all" dir="ltr">
            {testDiagnostics}
          </div>
        )}

        {/* Active Pool Accounts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {emailSenders.length === 0 ? (
            <div className="md:col-span-2 p-5 rounded-xl border border-dashed border-slate-300 dark:border-white/15 text-center text-xs text-slate-500">
              {t('لا توجد حسابات إرسال مضافة بعد — أضف أول حساب Gmail App Password أو Apps Script بالأسفل.', 'No sender accounts yet — add your first sender below.')}
            </div>
          ) : (
            emailSenders.map((s) => {
              const quotaPct = s.dailyLimit ? Math.min(100, Math.round((s.sentToday / s.dailyLimit) * 100)) : 0;
              const inCooldown = Boolean(s.cooldownUntil && new Date(s.cooldownUntil).getTime() > Date.now());
              return (
                <div
                  key={s.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{s.label}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 font-mono text-[10px]">
                          {s.provider}
                        </span>
                        {inCooldown && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-mono text-[10px]">
                            Cooldown
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5" dir="ltr">
                        {s.fromEmail}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTestSender(s.id)}
                        className="h-7 px-2 rounded-lg border border-slate-200 dark:border-white/10 font-bold hover:bg-white dark:hover:bg-white/10"
                      >
                        Test
                      </button>
                      {s.source === 'db' && (
                        <>
                          {(inCooldown || s.lastError) && (
                            <button
                              type="button"
                              onClick={() => handleResetCooldown(s.id)}
                              title="Reset cooldown"
                              className="h-7 w-7 rounded-lg border border-amber-300 text-amber-600 flex items-center justify-center"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleSender(s.id, s.active)}
                            title={s.active ? 'Disable' : 'Enable'}
                            className={`h-7 w-7 rounded-lg border flex items-center justify-center ${
                              s.active
                                ? 'border-emerald-300 text-emerald-600'
                                : 'border-slate-300 text-slate-400'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSender(s.id)}
                            aria-label="Delete sender"
                            className="h-7 w-7 rounded-lg border border-rose-200 text-rose-600 flex items-center justify-center"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono tabular">
                      <span>{t('الاستهلاك اليومي:', 'Daily Quota:')} {s.sentToday} / {s.dailyLimit}</span>
                      <span>{t('المتبقي:', 'Left:')} {s.remainingToday}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div className="h-full bg-[#0071E3]" style={{ width: `${quotaPct}%` }} />
                    </div>
                  </div>
                  {s.lastError && (
                    <div className="text-[11px] text-rose-600 font-mono truncate" dir="ltr">
                      Last error: {s.lastError}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Add Sender Account Form */}
        <form onSubmit={handleAddSender} className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3 text-xs">
          <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#0071E3]" />
            <span>{t('إضافة حساب إرسال جديد إلى المصفوفة (Pool)', 'Add Sender Account to Pool')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block font-bold mb-1">{t('نوع المزود', 'Provider Type')}</label>
              <select
                value={senderProvider}
                onChange={(e) => handleProviderPresetChange(e.target.value as 'smtp_gmail' | 'apps_script' | 'brevo' | 'resend' | 'smtp_custom')}
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10"
              >
                <option value="smtp_gmail">Gmail عادي (SMTP App Password)</option>
                <option value="apps_script">Google Apps Script Relay (Code.gs)</option>
                <option value="brevo">Brevo API (300/day Free)</option>
                <option value="resend">Resend API (100/day Free)</option>
                <option value="smtp_custom">Custom SMTP Server</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">{t('اسم مميز للحساب', 'Account Label')}</label>
              <input
                required
                value={senderLabel}
                onChange={(e) => setSenderLabel(e.target.value)}
                placeholder="Gmail Team #1"
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">{t('بريد المرسل (From)', 'From Email')}</label>
              <input
                required
                type="email"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="account1@gmail.com"
                dir="ltr"
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">{t('الحد اليومي', 'Daily Limit')}</label>
              <input
                type="number"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                dir="ltr"
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
              />
            </div>
          </div>

          {(senderProvider === 'smtp_gmail' || senderProvider === 'smtp_custom') && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              {senderProvider === 'smtp_custom' && (
                <>
                  <input
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.example.com"
                    dir="ltr"
                    className="h-9 px-2.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                  />
                  <input
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    placeholder="465 / 587"
                    dir="ltr"
                    className="h-9 px-2.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                  />
                </>
              )}
              <input
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder={t('إيميل الدخول SMTP', 'SMTP Username')}
                dir="ltr"
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans sm:col-span-2"
              />
              <input
                required
                type="password"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder="Google 16-char App Password"
                dir="ltr"
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono sm:col-span-2"
              />
            </div>
          )}

          {(senderProvider === 'brevo' || senderProvider === 'resend') && (
            <input
              required
              type="password"
              value={providerApiKey}
              onChange={(e) => setProviderApiKey(e.target.value)}
              placeholder={senderProvider === 'resend' ? 're_...' : 'xkeysib-...'}
              dir="ltr"
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
            />
          )}

          {senderProvider === 'apps_script' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                type="url"
                value={appsScriptUrl}
                onChange={(e) => setAppsScriptUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                dir="ltr"
                className="sm:col-span-2 h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
              />
              <input
                value={appsScriptSecret}
                onChange={(e) => setAppsScriptSecret(e.target.value)}
                placeholder="RELAY_SECRET (optional)"
                dir="ltr"
                className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              placeholder="Sender Display Name"
              className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 w-56"
            />
            <div className="flex items-center gap-3">
              {senderMsg && <span className="font-bold text-emerald-600">{senderMsg}</span>}
              <button
                type="submit"
                disabled={senderBusy}
                className="h-9 px-4 rounded-xl bg-[#0071E3] text-white font-bold disabled:opacity-50"
              >
                {senderBusy ? '...' : t('حفظ وتشفير الحساب في الـ Pool', 'Encrypt & Save Sender')}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 2. EVENT BRANDING, PUBLIC REG & REPORTS + BACKUP */}
      <form
        onSubmit={handleSaveEvent}
        className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t('إعدادات الإيفنت وتصدير التقارير والنسخ الاحتياطي', 'Event Config, Reports & JSON Backup')}
            </h2>
            <p className="text-xs text-slate-500">
              {t('توحيد الهوية + استراتيجية تدوير الإيميل + بوابة التسجيل الذاتي + تصدير CSV/JSON.', 'Unified branding, routing strategy, public /register toggle, and backups.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportPostEventReport} className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" />
              <span>{t('تقرير ما بعد الإيفنت CSV', 'Post-Event CSV')}</span>
            </button>
            <button type="button" onClick={exportVolunteersReport} className="h-9 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" />
              <span>{t('راغبي التطوع CSV', 'Volunteers CSV')}</span>
            </button>
            <button type="button" onClick={handleExportJsonBackup} className="h-9 px-3 rounded-xl bg-[#1D1D1F] dark:bg-white/15 text-white text-xs font-bold flex items-center gap-1.5">
              <DatabaseBackup className="w-3.5 h-3.5" />
              <span>{t('نسخة JSON', 'Export JSON')}</span>
            </button>
            <label className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{t('استعادة JSON', 'Restore JSON')}</span>
              <input type="file" accept=".json" className="hidden" onChange={handleRestoreJsonBackup} />
            </label>
          </div>
        </div>

        {backupMsg && <div className="text-xs font-bold text-emerald-600">{backupMsg}</div>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold mb-1">{t('اسم الإيفنت', 'Event Name')}</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('التاريخ', 'Event Date')}</label>
            <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} dir="ltr" className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('الوقت', 'Event Time')}</label>
            <input value={eventTime} onChange={(e) => setEventTime(e.target.value)} dir="ltr" className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('المكان', 'Venue')}</label>
            <input value={venue} onChange={(e) => setVenue(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('السعة الاستيعابية', 'Capacity')}</label>
            <input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} dir="ltr" className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('رمز البوابة Gate PIN', 'Event Gate PIN')}</label>
            <input value={kioskPin} onChange={(e) => setKioskPin(e.target.value)} dir="ltr" className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('استراتيجية تدوير حسابات الإيميل', 'Email Routing Strategy')}</label>
            <select
              value={routingStrategy}
              onChange={(e) => setRoutingStrategy(e.target.value as 'round_robin' | 'least_used' | 'priority_failover')}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10"
            >
              <option value="round_robin">{t('تدوير متوازن بالتساوي (Round Robin)', 'Balanced Round-Robin')}</option>
              <option value="least_used">{t('الحساب الأقل استهلاكاً اليوم (Least Used)', 'Least Daily Usage First')}</option>
              <option value="priority_failover">{t('حسب الأولوية والاحتياطي (Priority Failover)', 'Priority Order Failover')}</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">{t('الفئات المرنة', 'Categories (comma-separated)')}</label>
            <input value={categoriesText} onChange={(e) => setCategoriesText(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('اللون الأساسي (Accent)', 'Accent Color')}</label>
            <div className="flex items-center gap-2">
              <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="h-10 w-12 rounded-lg cursor-pointer" />
              <input value={accentColor} onChange={(e) => setAccentColor(e.target.value)} dir="ltr" className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono" />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer font-bold">
              <input
                type="checkbox"
                checked={allowPublicReg}
                onChange={(e) => setAllowPublicReg(e.target.checked)}
              />
              <span>
                {t('تفعيل بوابة التسجيل الذاتي العامة', 'Enable Public Self-Registration')}{' '}
                (<span dir="ltr" className="inline-block font-mono">/register</span>)
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-bold">
              <input
                type="checkbox"
                checked={networkingEnabled}
                onChange={(e) => setNetworkingEnabled(e.target.checked)}
              />
              <span>
                {t('تفعيل دليل التشبيك بين الحضور', 'Enable Attendee Networking')}{' '}
                (<span dir="ltr" className="inline-block font-mono">/network</span>)
              </span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="h-10 px-4 rounded-xl bg-slate-100 dark:bg-white/10 font-bold flex items-center gap-2 cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              <span>{t('رفع شعار الإيفنت', 'Upload Logo')}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </label>
            <input
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://... or DataURL"
              dir="ltr"
              className="w-48 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-[11px]"
            />
            <button
              type="submit"
              disabled={savingEvent}
              className="h-10 px-5 rounded-xl bg-[#0071E3] text-white font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingEvent ? '...' : t('حفظ الإعدادات', 'Save Settings')}</span>
            </button>
          </div>
        </div>
        {eventMsg && <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{eventMsg}</div>}
      </form>

      {/* 3. TEAM RBAC + BRANCH REST API KEYS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <Users className="w-4 h-4 text-[#0071E3]" />
            <span>{t('فريق الإدارة والصلاحيات (RBAC + Supabase Auth)', 'Team Access Control (RBAC)')}</span>
          </div>

          <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <input
              required
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder={t('اسم المنظم *', 'Organizer Name *')}
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <input
              required
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="member@company.com"
              dir="ltr"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans"
            />
            <select
              value={memberRole}
              onChange={(e) =>
                setMemberRole(
                  e.target.value as
                    | 'super_admin'
                    | 'event_admin'
                    | 'pr_coordinator'
                    | 'logistics_lead'
                    | 'gate_staff'
                    | 'cert_officer'
                    | 'media_team'
                    | 'exhibitor'
                )
              }
              className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10"
            >
              <option value="super_admin">Super Admin — مدير المنظمة</option>
              <option value="event_admin">Event Admin — مدير الفعالية</option>
              <option value="pr_coordinator">PR Coordinator — منسق العلاقات العامة</option>
              <option value="logistics_lead">Logistics Lead — مسؤول اللوجستيات</option>
              <option value="gate_staff">Gate Staff — منظم البوابة</option>
              <option value="media_team">Media Team — فريق الميديا</option>
              <option value="cert_officer">Cert Officer — مسؤول الشهادات</option>
              <option value="exhibitor">Exhibitor — عارض / راعي (/exhibitor)</option>
            </select>
            <input
              value={memberCommittee}
              onChange={(e) => setMemberCommittee(e.target.value)}
              placeholder={t('اللجنة (مثال: استقبال / PR / تنظيم)', 'Committee')}
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <input
              value={memberZone}
              onChange={(e) => setMemberZone(e.target.value)}
              placeholder={t('المنطقة المخصصة (مثال: البوابة الرئيسية)', 'Assigned Zone')}
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                value={memberShiftStart}
                onChange={(e) => setMemberShiftStart(e.target.value)}
                placeholder="09:00"
                dir="ltr"
                className="h-9 px-2 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
              />
              <input
                value={memberShiftEnd}
                onChange={(e) => setMemberShiftEnd(e.target.value)}
                placeholder="17:00"
                dir="ltr"
                className="h-9 px-2 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
              />
            </div>
            <div className="sm:col-span-2 flex gap-1.5">
              <input
                type="password"
                value={memberPassword}
                onChange={(e) => setMemberPassword(e.target.value)}
                placeholder={t('كلمة المرور أو الكود الشخصي (4+ أحرف)', 'Password or Personal PIN (4+ chars)')}
                className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans"
              />
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#1D1D1F] text-white font-bold">
                {t('حفظ المنظم', 'Save Organizer')}
              </button>
            </div>
          </form>
          {teamMsg && <div className="text-xs font-bold text-emerald-600">{teamMsg}</div>}

          <div className="space-y-2 max-h-[260px] overflow-y-auto">
            {teamMembers.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">{t('لا يوجد أعضاء مسجلون بعد.', 'No team members added yet.')}</div>
            ) : (
              teamMembers.map((m) => {
                const inviteHref =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/login?tab=staff&email=${encodeURIComponent(m.email)}`
                    : `/login?tab=staff&email=${encodeURIComponent(m.email)}`;
                return (
                  <div key={m.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold truncate">{m.full_name || m.email}</div>
                      <div className="font-sans text-[11px] text-slate-500 truncate" dir="ltr">{m.email}</div>
                      {(m.committee || m.assigned_zone || m.shift_start) && (
                        <div className="text-[10px] text-slate-500 mt-0.5 tabular">
                          {[m.committee, m.assigned_zone, m.shift_start && m.shift_end ? `${m.shift_start}-${m.shift_end}` : null].filter(Boolean).join(' • ')}
                          {m.shift_checked_in_at ? ` • ✓ ${t('حضر ورديته', 'Checked in')}` : ''}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(inviteHref);
                          setCopiedMemberId(m.id);
                          setTimeout(() => setCopiedMemberId(''), 1800);
                        }}
                        title={t('نسخ رابط دخول المنظم', 'Copy organizer login link')}
                        className="h-8 px-2 rounded-lg border border-slate-200 dark:border-white/10 font-bold flex items-center gap-1"
                      >
                        {copiedMemberId === m.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span className="text-[10px]">{t('رابط', 'Link')}</span>
                      </button>
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(m.id, e.target.value)}
                        className="h-8 px-2 rounded-lg bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10 font-bold"
                      >
                        <option value="super_admin">super_admin</option>
                        <option value="event_admin">event_admin</option>
                        <option value="pr_coordinator">pr_coordinator</option>
                        <option value="logistics_lead">logistics_lead</option>
                        <option value="gate_staff">gate_staff</option>
                        <option value="media_team">media_team</option>
                        <option value="cert_officer">cert_officer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(m.id)}
                        className="h-8 w-8 rounded-lg border border-rose-200 text-rose-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <Key className="w-4 h-4 text-amber-500" />
            <span>
              {t('مفاتيح الربط البرمجي REST API', 'Branch REST API Keys')}{' '}
              (<span dir="ltr" className="inline-block font-mono">/api/v1/attendees</span>)
            </span>
          </div>

          <form onSubmit={handleCreateApiKey} className="flex gap-2 text-xs">
            <input
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder={t('اسم المفتاح (مثال: Google Forms Sync / n8n)', 'Key name (e.g. Google Forms / n8n)')}
              className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <button type="submit" className="h-9 px-4 rounded-lg bg-[#0071E3] text-white font-bold">
              {t('توليد مفتاح', 'Generate Key')}
            </button>
          </form>

          {revealedKey && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700 text-xs space-y-1">
              <div className="font-bold text-emerald-800 dark:text-emerald-200">
                {t('انسخ المفتاح الآن (لن يظهر كاملاً مرة أخرى):', 'Copy key now (shown once):')}
              </div>
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]" dir="ltr">
                <span className="break-all">{revealedKey}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(revealedKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 1800);
                  }}
                  className="h-7 px-2.5 rounded bg-[#1D1D1F] text-white font-bold shrink-0 flex items-center gap-1"
                >
                  {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copy
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-[200px] overflow-y-auto text-xs">
            {apiKeys.length === 0 ? (
              <div className="py-4 text-center text-slate-400">{t('لا توجد مفاتيح API منشأة بعد.', 'No API keys issued yet.')}</div>
            ) : (
              apiKeys.map((k) => (
                <div key={k.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">{k.name}</div>
                    <div className="font-mono text-[11px] text-slate-500" dir="ltr">
                      {k.key_prefix}•••••••• {k.revoked_at ? '• REVOKED' : ''}
                    </div>
                  </div>
                  {!k.revoked_at && (
                    <button
                      type="button"
                      onClick={() => handleRevokeApiKey(k.id)}
                      className="h-7 px-2.5 rounded-lg border border-rose-200 text-rose-600 font-bold"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 4. WEBHOOKS + AUDIT LOGS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <Webhook className="w-4 h-4 text-[#0071E3]" />
            <span>{t('نقاط الربط الموقّعة Webhooks (n8n / Notion / ERP)', 'Signed Outbound Webhooks')}</span>
          </div>

          <form onSubmit={handleAddWebhook} className="flex gap-2">
            <input
              type="url"
              required
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hooks.example.com/gateos"
              dir="ltr"
              className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono"
            />
            <button type="submit" className="h-10 px-4 rounded-xl bg-[#1D1D1F] dark:bg-[#0071E3] text-white text-xs font-bold flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>{t('إضافة', 'Add')}</span>
            </button>
          </form>

          {webhookMsg && <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{webhookMsg}</div>}

          <div className="space-y-2">
            {webhooks.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">{t('لا توجد نقاط Webhook مضافة بعد.', 'No webhooks configured yet.')}</div>
            ) : (
              webhooks.map((w) => (
                <div key={w.id} className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-mono font-bold truncate" dir="ltr">{w.url}</div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">{w.events.join(', ')}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => handleTestWebhook(w.id)} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 font-bold flex items-center gap-1">
                      <Send className="w-3 h-3" />
                      <span>Test</span>
                    </button>
                    <button type="button" onClick={() => handleDeleteWebhook(w.id)} aria-label="Delete webhook" className="h-8 w-8 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 flex items-center justify-center">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Shield className="w-4 h-4 text-emerald-600" />
              <span>{t('سجل التدقيق الأمني (Audit Trail)', 'Immutable Security Audit Logs')}</span>
            </div>
            <button
              type="button"
              onClick={exportAuditCsv}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-[11px] font-bold flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              CSV
            </button>
          </div>

          <div className="space-y-2 max-h-[340px] overflow-y-auto">
            {auditLogs.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">{t('لا توجد سجلات بعد.', 'No audit entries yet.')}</div>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#0071E3] flex items-center gap-1">
                      <Activity className="w-3 h-3" />
                      {log.action}
                    </span>
                    <span className="font-sans text-[10px] text-slate-400 tabular">
                      {new Date(log.created_at).toLocaleString('ar-EG')}
                    </span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-300">{log.detail}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
