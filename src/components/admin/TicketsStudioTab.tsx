'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Save,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { downloadBoardingPassPng, renderBoardingPassCanvas } from '@/lib/canvas-assets';
import type {
  AdminAttendee,
  AdminEmailCampaign,
  AdminEmailLog,
  AdminEmailSender,
  AdminEvent,
} from './AdminTypes';

export function TicketsStudioTab({
  event,
  attendees,
  emailSenders,
  campaigns,
  emailLogs,
  preselectedIds,
  initialBulkFilter,
  onClearPreselect,
  onOpenSettings,
  onRefresh,
}: {
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  emailSenders: AdminEmailSender[];
  campaigns: AdminEmailCampaign[];
  emailLogs: AdminEmailLog[];
  preselectedIds?: string[];
  initialBulkFilter?: string | null;
  onClearPreselect?: () => void;
  onOpenSettings?: () => void;
  onRefresh: () => Promise<void>;
}) {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminAttendee | null>(attendees[0] || null);
  const [targetEmail, setTargetEmail] = useState(attendees[0]?.emails[0] || attendees[0]?.primary_email || '');
  const [preferredSenderId, setPreferredSenderId] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedClaim, setCopiedClaim] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Persistent Templates
  const [emailSubjectTpl, setEmailSubjectTpl] = useState(
    event?.email_subject_template || 'تذكرتك الرسمية: {{event}} — {{code}}'
  );
  const [emailBodyTpl, setEmailBodyTpl] = useState(
    event?.email_body_template ||
      'أهلاً {{name}}، تم تأكيد تسجيلك في {{event}} بتاريخ {{date}} في {{venue}}. اعرض كود الـ QR المرفق عند البوابة أو حمّل بطاقتك من {{claimUrl}}.'
  );
  const [waTemplate, setWaTemplate] = useState(
    event?.whatsapp_template ||
      'أهلاً {{name}} 🌟\nتم تأكيد تسجيلك في {{event}} ({{date}}).\nكود التذكرة: {{code}}\nاستلم بطاقة الـ QR من هنا: {{claimUrl}}'
  );
  const [savingTpl, setSavingTpl] = useState(false);
  const [tplSavedMsg, setTplSavedMsg] = useState('');

  // Bulk Campaign State
  const [bulkTitle, setBulkTitle] = useState('');
  const [bulkType, setBulkType] = useState<'ticket' | 'certificate' | 'announcement'>('ticket');
  const [audienceFilter, setAudienceFilter] = useState(initialBulkFilter || 'pending_tickets');
  const [categoryFilter, setCategoryFilter] = useState(event?.categories?.[0] || '');
  const [runningCampaign, setRunningCampaign] = useState<AdminEmailCampaign | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNotice, setBulkNotice] = useState('');
  const pausedRef = useRef(false);

  useEffect(() => {
    if (preselectedIds && preselectedIds.length > 0) {
      setAudienceFilter('selected_ids');
      setBulkType('ticket');
    } else if (initialBulkFilter === 'checked_in_certs') {
      setAudienceFilter('checked_in_certs');
      setBulkType('certificate');
      setEmailSubjectTpl('شهادتك الرسمية الموثقة: {{event}} — {{serial}}');
      setEmailBodyTpl('تهانينا {{name}} على حضورك {{event}}. رقم شهادتك: {{serial}} — رابط التحقق والـ LinkedIn: {{verifyUrl}}');
    }
  }, [preselectedIds, initialBulkFilter]);

  const activeSenders = useMemo(() => emailSenders.filter((s) => s.active), [emailSenders]);
  const totalPoolCapacity = activeSenders.reduce((sum, s) => sum + s.dailyLimit, 0);
  const totalPoolRemaining = activeSenders.reduce((sum, s) => sum + s.remainingToday, 0);

  const pendingCount = useMemo(() => attendees.filter((a) => !a.ticket_sent_at).length, [attendees]);
  const failedLogsCount = useMemo(() => emailLogs.filter((l) => l.status === 'failed').length, [emailLogs]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return attendees.slice(0, 40);
    return attendees
      .filter(
        (a) =>
          a.full_name.toLowerCase().includes(q) ||
          a.ticket_code.toLowerCase().includes(q) ||
          a.emails.some((e) => e.toLowerCase().includes(q)) ||
          a.phones.some((p) => p.includes(q))
      )
      .slice(0, 40);
  }, [attendees, search]);

  useEffect(() => {
    if (!selected || !event || !canvasRef.current) return;
    renderBoardingPassCanvas(canvasRef.current, {
      eventName: event.name,
      eventDate: event.event_date,
      eventTime: event.event_time,
      venue: event.venue,
      accentColor: event.accent_color,
      logoUrl: event.logo_url,
      attendeeName: selected.full_name,
      ticketCode: selected.ticket_code,
      category: selected.category,
      major: selected.major,
      qrToken: selected.qrToken,
    }).catch(() => {});
  }, [selected, event]);

  function selectAttendee(att: AdminAttendee) {
    setSelected(att);
    setTargetEmail(att.emails[0] || att.primary_email || '');
    setStatusMsg('');
  }

  async function handleSaveTemplates() {
    if (!event) return;
    setSavingTpl(true);
    setTplSavedMsg('');
    try {
      const res = await fetch('/api/admin/event', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          email_subject_template: emailSubjectTpl,
          email_body_template: emailBodyTpl,
          whatsapp_template: waTemplate,
        }),
      });
      if (res.ok) {
        setTplSavedMsg(t('تم حفظ قوالب البريد وواتساب ✓', 'Saved templates ✓'));
        await onRefresh();
      }
    } finally {
      setSavingTpl(false);
    }
  }

  async function handleSendEmail() {
    if (!selected || !targetEmail || !event) return;
    setSendingEmail(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/tickets/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          attendeeId: selected.id,
          ticketCode: selected.ticket_code,
          fullName: selected.full_name,
          email: targetEmail,
          category: selected.category,
          type: 'ticket',
          customSubject: emailSubjectTpl,
          customBody: emailBodyTpl,
          preferredSenderId: preferredSenderId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`${t('فشل الإرسال:', 'Dispatch failed:')} ${data.error || 'Error'}`);
      } else {
        setStatusMsg(`${t('تم الإرسال بنجاح عبر', 'Dispatched via')} ${data.senderLabel || data.provider} ✓`);
        await onRefresh();
      }
    } finally {
      setSendingEmail(false);
    }
  }

  async function runChunkLoop(campaign: AdminEmailCampaign) {
    setRunningCampaign(campaign);
    setBulkBusy(true);
    pausedRef.current = false;

    try {
      let current = campaign;
      let remaining = Math.max(1, campaign.total_targeted - campaign.skipped_count);

      while (remaining > 0 && !pausedRef.current) {
        const chunkRes = await fetch('/api/tickets/dispatch-bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ campaignId: current.id, batchSize: 10 }),
        });
        const chunkData = await chunkRes.json();
        if (!chunkRes.ok) {
          setBulkNotice(chunkData.error || 'Bulk chunk error');
          break;
        }
        current = chunkData.campaign || current;
        setRunningCampaign(current);
        remaining = Number(chunkData.remainingCount || 0);
        if (chunkData.paused || current.status === 'completed' || current.status === 'failed' || current.status === 'cancelled') {
          break;
        }
      }

      setBulkNotice(
        t(
          `انتهت الحملة (${current.status}): أُرسل ${current.sent_count}، فشل ${current.failed_count}، تخطى بدون إيميل ${current.skipped_count}`,
          `Campaign ${current.status}: ${current.sent_count} sent, ${current.failed_count} failed, ${current.skipped_count} skipped`
        )
      );
      await onRefresh();
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleStartBulkCampaign(overrideFilter?: string, retryCampId?: string) {
    if (!event) return;
    setBulkBusy(true);
    setBulkNotice('');
    try {
      const resolvedFilter = overrideFilter || audienceFilter;
      const res = await fetch('/api/admin/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          title:
            bulkTitle.trim() ||
            `${bulkType.toUpperCase()} — ${resolvedFilter} (${new Date().toLocaleTimeString('ar-EG')})`,
          templateType: bulkType,
          audienceFilter: resolvedFilter,
          categoryFilter: resolvedFilter === 'category' ? categoryFilter : undefined,
          attendeeIds: resolvedFilter === 'selected_ids' ? preselectedIds : undefined,
          retryCampaignId: retryCampId || undefined,
          subjectTemplate: emailSubjectTpl,
          bodyTemplate: emailBodyTpl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBulkNotice(data.error || 'Failed to queue campaign');
        setBulkBusy(false);
        return;
      }

      if (resolvedFilter === 'selected_ids') onClearPreselect?.();

      if (data.queuedCount === 0) {
        setBulkNotice(
          t(
            `لا توجد إيميلات صالحة في الشريحة المختارة (تم تخطي ${data.skippedCount} بدون بريد إلكتروني).`,
            `No valid emails in target segment (${data.skippedCount} skipped without email).`
          )
        );
        setBulkBusy(false);
        await onRefresh();
        return;
      }

      await runChunkLoop(data.campaign as AdminEmailCampaign);
    } catch {
      setBulkBusy(false);
    }
  }

  async function handlePauseResume(camp: AdminEmailCampaign) {
    if (bulkBusy) {
      pausedRef.current = true;
      await fetch('/api/admin/campaigns', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaignId: camp.id, status: 'paused' }),
      });
      await onRefresh();
    } else {
      await fetch('/api/admin/campaigns', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaignId: camp.id, status: 'running' }),
      });
      await runChunkLoop(camp);
    }
  }

  const claimUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/claim${event?.slug ? `?event=${encodeURIComponent(event.slug)}` : ''}`
      : 'https://resala-rtc-gateos.vercel.app/claim';

  function buildWhatsAppHref(phone: string) {
    if (!selected || !event) return '#';
    const msg = waTemplate
      .replace(/\{\{name\}\}/g, selected.full_name)
      .replace(/\{\{code\}\}/g, selected.ticket_code)
      .replace(/\{\{event\}\}/g, event.name)
      .replace(/\{\{date\}\}/g, event.event_date)
      .replace(/\{\{claimUrl\}\}/g, claimUrl);

    const digits = phone.replace(/\D/g, '');
    const intl = digits.startsWith('01') && digits.length === 11 ? `2${digits}` : digits;
    return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
  }

  function buildGmailComposeUrl(email: string) {
    if (!selected || !event) return '#';
    const subj = emailSubjectTpl
      .replace(/\{\{event\}\}/g, event.name)
      .replace(/\{\{code\}\}/g, selected.ticket_code)
      .replace(/\{\{name\}\}/g, selected.full_name);
    const body =
      `${emailBodyTpl
        .replace(/\{\{name\}\}/g, selected.full_name)
        .replace(/\{\{code\}\}/g, selected.ticket_code)
        .replace(/\{\{event\}\}/g, event.name)
        .replace(/\{\{date\}\}/g, event.event_date)
        .replace(/\{\{venue\}\}/g, event.venue)
        .replace(/\{\{claimUrl\}\}/g, claimUrl)}\n\nToken: ${selected.qrToken}`;
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <div className="space-y-6">
      {/* Rotating Pool Health Strip */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
          activeSenders.length > 0
            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
        }`}
      >
        <div className="text-xs space-y-0.5">
          <div className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white">
            {activeSenders.length > 0 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            )}
            <span>
              {activeSenders.length > 0
                ? t(
                    `محرك الإرسال النشط: ${activeSenders.length} حسابات بتدوير تلقائي (${totalPoolRemaining}/${totalPoolCapacity} متاح اليوم)`,
                    `Active Rotating Pool: ${activeSenders.length} sender(s) (${totalPoolRemaining}/${totalPoolCapacity} remaining today)`
                  )
                : t(
                    'تنبيه: لا يوجد حساب إرسال مفعّل حالياً (لذا يفشل الإرسال المباشر)',
                    'No active email sender configured in pool yet'
                  )}
            </span>
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300">
            {activeSenders.length > 0
              ? activeSenders.map((s) => `${s.label} (${s.remainingToday}/${s.dailyLimit})`).join(' • ')
              : t(
                  'يمكنك إضافة أكثر من حساب Gmail عادي (App Password) أو Apps Script أو Brevo/Resend للتوزيع الآمن بدون حد أقصى واحد.',
                  'Add multiple Gmail SMTP (App Password), Apps Script, Brevo, or Resend accounts in Settings.'
                )}
          </div>
        </div>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="h-9 px-4 rounded-xl bg-[#0B1120] text-white text-xs font-bold shrink-0"
          >
            {activeSenders.length > 0 ? t('إدارة الحسابات', 'Manage Pool') : t('إعداد حسابات الإرسال', 'Add Sender Account')}
          </button>
        )}
      </div>

      {/* BULK CAMPAIGN ENGINE */}
      <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-[#BE123C]" />
              <span>{t('محرك الإرسال الجماعي المتدرج على دفعات', 'Chunked Bulk Email & Campaign Dispatcher')}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                'يرسل على دفعات ذكية (10 رسائل/دفعة) عبر كل الحسابات النشطة مع إرفاق QR PNG وملف .ics وتسجيل كل رسالة.',
                'Dispatches in Vercel-safe batches across rotating accounts with inline QR PNG & .ics attachments.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {failedLogsCount > 0 && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleStartBulkCampaign('retry_failed')}
                className="h-9 px-3.5 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t(`إعادة إرسال الفاشل (${failedLogsCount})`, `Retry Failed (${failedLogsCount})`)}</span>
              </button>
            )}
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleStartBulkCampaign()}
              className="h-10 px-5 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {bulkBusy
                  ? t('جاري تنفيذ الحملة...', 'Dispatching Chunks...')
                  : t('بدء الإرسال الجماعي الآن', 'Launch Bulk Campaign')}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold mb-1">{t('اسم الحملة', 'Campaign Title')}</label>
            <input
              value={bulkTitle}
              onChange={(e) => setBulkTitle(e.target.value)}
              placeholder={t('إرسال تذاكر الدفعة الأولى...', 'Batch #1 Dispatch')}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('نوع الرسالة', 'Dispatch Type')}</label>
            <select
              value={bulkType}
              onChange={(e) => setBulkType(e.target.value as 'ticket' | 'certificate' | 'announcement')}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10"
            >
              <option value="ticket">{t('تذاكر QR + .ics', 'QR Ticket + .ics')}</option>
              <option value="certificate">{t('الشهادات الموثقة SHA-256', 'Verified Certificates')}</option>
              <option value="announcement">{t('إعلان وتنبيه عام', 'General Announcement')}</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">{t('الشريحة المستهدفة', 'Target Audience')}</label>
            <select
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10"
            >
              <option value="pending_tickets">{t(`المتبقيون بدون تذكرة (${pendingCount})`, `Pending Tickets (${pendingCount})`)}</option>
              <option value="all_with_email">{t(`جميع المسجلين (${attendees.length})`, `All Attendees (${attendees.length})`)}</option>
              {preselectedIds && preselectedIds.length > 0 && (
                <option value="selected_ids">{t(`المحددون من CRM (${preselectedIds.length})`, `CRM Selected (${preselectedIds.length})`)}</option>
              )}
              <option value="category">{t('حسب الفئة', 'By Category')}</option>
              <option value="checked_in">{t('الحاضرون فعلياً', 'Checked-In Attendees')}</option>
              <option value="checked_in_certs">{t('أصحاب الشهادات الصالحة', 'Valid Certificate Holders')}</option>
              <option value="volunteers">{t('راغبو التطوع فقط', 'Volunteer Opt-ins')}</option>
            </select>
          </div>
          {audienceFilter === 'category' ? (
            <div>
              <label className="block font-bold mb-1">{t('الفئة', 'Category')}</label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10"
              >
                {(event?.categories || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleSaveTemplates}
                disabled={savingTpl}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 font-bold flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingTpl ? '...' : t('حفظ القوالب في DB', 'Save Templates')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Editable Email Subject & Body Template */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200 dark:border-white/10">
          <div className="space-y-1.5">
            <label className="block font-bold">{t('عنوان الإيميل (Subject Template)', 'Email Subject Template')}</label>
            <input
              value={emailSubjectTpl}
              onChange={(e) => setEmailSubjectTpl(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <div className="text-[10px] font-mono text-slate-400" dir="ltr">
              Vars: {'{{name}} {{code}} {{event}} {{date}} {{venue}} {{claimUrl}} {{serial}} {{verifyUrl}}'}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-bold">{t('نص الرسالة الرئيسي', 'Email Body Content')}</label>
              {tplSavedMsg && <span className="text-emerald-600 font-bold">{tplSavedMsg}</span>}
            </div>
            <textarea
              rows={2}
              value={emailBodyTpl}
              onChange={(e) => setEmailBodyTpl(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>
        </div>

        {runningCampaign && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold">{runningCampaign.title} — {runningCampaign.status}</span>
              <div className="flex items-center gap-2 font-sans tabular">
                <span className="text-emerald-600 font-bold">{t('نجح:', 'Sent:')} {runningCampaign.sent_count}</span>
                <span className="text-rose-600 font-bold">{t('فشل:', 'Failed:')} {runningCampaign.failed_count}</span>
                <span className="text-slate-500 font-bold">{t('تخطي:', 'Skipped:')} {runningCampaign.skipped_count}</span>
                {runningCampaign.status !== 'completed' && runningCampaign.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => handlePauseResume(runningCampaign)}
                    className="h-7 px-2.5 rounded-lg bg-[#0B1120] text-white font-bold flex items-center gap-1"
                  >
                    {bulkBusy ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{bulkBusy ? t('إيقاف مؤقت', 'Pause') : t('استئناف', 'Resume')}</span>
                  </button>
                )}
              </div>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#BE123C] transition-all duration-300"
                style={{
                  width: `${
                    runningCampaign.total_targeted
                      ? Math.min(
                          100,
                          Math.round(
                            ((runningCampaign.sent_count +
                              runningCampaign.failed_count +
                              runningCampaign.skipped_count) /
                              runningCampaign.total_targeted) *
                              100
                          )
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {bulkNotice && (
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold text-slate-800 dark:text-white">
            {bulkNotice}
          </div>
        )}
      </section>

      {/* SINGLE DISPATCH + LIVE BOARDING PASS PREVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Live Search List */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold">{t('إرسال مباشر لمشارك محدد', 'Single Attendee Dispatch')}</h2>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(claimUrl);
                setCopiedClaim(true);
                setTimeout(() => setCopiedClaim(false), 1800);
              }}
              className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-white/10 text-[11px] font-bold flex items-center gap-1"
            >
              {copiedClaim ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{t('نسخ رابط /claim', 'Copy /claim')}</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ابحث بالاسم أو الرقم أو الإيميل...', 'Search name, phone, or email...')}
              className="w-full h-10 ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>

          <div className="space-y-1.5 max-h-[460px] overflow-y-auto">
            {matches.map((att) => (
              <button
                key={att.id}
                type="button"
                onClick={() => selectAttendee(att)}
                className={`w-full text-start p-3 rounded-xl border text-xs transition ${
                  selected?.id === att.id
                    ? 'border-[#BE123C] bg-rose-50/70 dark:bg-rose-950/20'
                    : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                  <span>{att.full_name}</span>
                  <span className="font-mono text-[11px] text-[#BE123C]">{att.ticket_code}</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 font-mono truncate" dir="ltr">
                  {att.phones.join(', ') || 'No phone'} • {att.emails.join(', ') || 'No email'}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Omnichannel Dispatch + 840x460 Preview */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-5">
          {!selected ? (
            <div className="py-16 text-center text-xs text-slate-400">
              {t('اختر مشاركاً من القائمة لمعاينة تذكرته وإرسالها عبر البريد أو واتساب.', 'Select an attendee to preview and dispatch.')}
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 dark:border-white/10 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-base text-slate-900 dark:text-white">{selected.full_name}</div>
                  <div className="font-sans text-xs text-slate-500">
                    <span className="font-mono" dir="ltr">{selected.ticket_code}</span> • {selected.category}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {event && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadBoardingPassPng({
                          eventName: event.name,
                          eventDate: event.event_date,
                          eventTime: event.event_time,
                          venue: event.venue,
                          accentColor: event.accent_color,
                          logoUrl: event.logo_url,
                          attendeeName: selected.full_name,
                          ticketCode: selected.ticket_code,
                          category: selected.category,
                          major: selected.major,
                          qrToken: selected.qrToken,
                        })
                      }
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/10 text-[11px] font-bold flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </button>
                  )}
                  <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 font-sans font-bold">
                    {selected.ticket_sent_at ? t('مُرسلة مسبقاً ✓', 'Sent ✓') : t('لم تُرسل بعد', 'Pending')}
                  </span>
                </div>
              </div>

              {/* Email Dispatch */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <Mail className="w-4 h-4 text-[#BE123C]" />
                  <span>{t('إرسال مباشر مع QR مدمج + .ics', 'Direct Email with Embedded QR PNG + .ics')}</span>
                </div>
                {selected.emails.length === 0 ? (
                  <div className="text-xs text-slate-400">{t('لا يوجد بريد مسجل لهذا المشارك.', 'No email recorded for this attendee.')}</div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={targetEmail}
                        onChange={(e) => setTargetEmail(e.target.value)}
                        dir="ltr"
                        className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10 text-xs font-mono"
                      >
                        {selected.emails.map((em) => (
                          <option key={em} value={em}>{em}</option>
                        ))}
                      </select>
                      {activeSenders.length > 0 && (
                        <select
                          value={preferredSenderId}
                          onChange={(e) => setPreferredSenderId(e.target.value)}
                          className="h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10 text-xs"
                        >
                          <option value="">{t('تدوير تلقائي (Auto Pool)', 'Auto Rotate Pool')}</option>
                          {activeSenders.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label} ({s.remainingToday})
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        disabled={sendingEmail}
                        onClick={handleSendEmail}
                        className="h-10 px-5 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{sendingEmail ? t('جاري الإرسال...', 'Sending...') : t('إرسال التذكرة', 'Send Email')}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <a
                        href={buildGmailComposeUrl(targetEmail)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-600 dark:text-sky-400 font-bold inline-flex items-center gap-1 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{t('فتح كرسالة جاهزة في Gmail Web (بديل يدوي)', 'Open prefilled in Gmail Web')}</span>
                      </a>
                      {statusMsg && <span className="font-bold text-slate-700 dark:text-slate-200">{statusMsg}</span>}
                    </div>
                  </div>
                )}
              </div>

              {/* Live 840x460 Boarding Pass Canvas */}
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/30 p-2">
                <canvas ref={canvasRef} width={840} height={460} className="w-full h-auto rounded-lg bg-white" />
              </div>

              {/* WhatsApp */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>{t('قالب واتساب المباشر لجميع أرقام المشارك', 'WhatsApp Direct Launcher')}</span>
                </div>
                <textarea
                  rows={3}
                  value={waTemplate}
                  onChange={(e) => setWaTemplate(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  {selected.phones.length === 0 ? (
                    <span className="text-xs text-slate-400">{t('لا توجد أرقام هاتف مسجلة', 'No phone numbers')}</span>
                  ) : (
                    selected.phones.map((ph) => (
                      <a
                        key={ph}
                        href={buildWhatsAppHref(ph)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 font-mono"
                        dir="ltr"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp {ph}</span>
                      </a>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Outbox Delivery & Diagnostics Log */}
      <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold">{t('سجل تسليم البريد الإلكتروني وتشخيص الأخطاء (Email Outbox)', 'Email Delivery Outbox & Diagnostics')}</h3>
          <span className="text-xs text-slate-500 font-sans tabular">
            {t('آخر', 'Latest')} {emailLogs.length} {t('محاولة', 'attempt(s)')}
          </span>
        </div>

        {emailLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            {t('لا توجد عمليات إرسال بريد مسجلة لهذه الفعالية بعد.', 'No email logs recorded yet.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 border-b border-slate-200 dark:border-white/10">
                <tr>
                  <th className="py-2.5 px-4 text-start">{t('المستلم', 'Recipient')}</th>
                  <th className="py-2.5 px-4 text-start">{t('النوع والمزود', 'Type & Provider')}</th>
                  <th className="py-2.5 px-4 text-start">{t('الحالة', 'Status')}</th>
                  <th className="py-2.5 px-4 text-start">{t('تفاصيل التشخيص', 'Diagnostics')}</th>
                  <th className="py-2.5 px-4 text-end">{t('الوقت', 'Time')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {emailLogs.slice(0, 40).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-mono" dir="ltr">{log.recipient_email}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{log.template_type} • {log.provider}</td>
                    <td className="py-2.5 px-4">
                      {log.status === 'sent' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Sent
                        </span>
                      ) : log.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                          <XCircle className="w-3.5 h-3.5" /> Failed
                        </span>
                      ) : (
                        <span className="text-slate-500 font-bold">{log.status}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-slate-500 max-w-xs truncate">
                      {log.error_detail || log.subject}
                    </td>
                    <td className="py-2.5 px-4 text-end font-sans text-[11px] text-slate-400 tabular">
                      {new Date(log.sent_at || log.created_at).toLocaleString('ar-EG')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
