'use client';

import { useState } from 'react';
import { Activity, Download, ImagePlus, Plus, Save, Send, Shield, Trash2, Webhook } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import type { AdminAttendee, AdminAuditLog, AdminEvent, AdminWebhook } from './AdminTypes';

export function IntegrationsSettingsTab({
  event,
  attendees,
  webhooks,
  auditLogs,
  onRefresh,
}: {
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  webhooks: AdminWebhook[];
  auditLogs: AdminAuditLog[];
  onRefresh: () => Promise<void>;
}) {
  const { t } = usePreferences();

  // Event Branding & Config
  const [name, setName] = useState(event?.name || '');
  const [eventDate, setEventDate] = useState(event?.event_date || '2026-12-11');
  const [eventTime, setEventTime] = useState(event?.event_time || '10:00 AM');
  const [venue, setVenue] = useState(event?.venue || '');
  const [capacity, setCapacity] = useState(String(event?.capacity || 1000));
  const [accentColor, setAccentColor] = useState(event?.accent_color || '#BE123C');
  const [logoUrl, setLogoUrl] = useState(event?.logo_url || '');
  const [kioskPin, setKioskPin] = useState(event?.kiosk_pin || '1234');
  const [categoriesText, setCategoriesText] = useState((event?.categories || []).join(', '));
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventMsg, setEventMsg] = useState('');

  // Webhooks
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookMsg, setWebhookMsg] = useState('');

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
        }),
      });
      const data = await res.json();
      if (!res.ok) setEventMsg(data.error || 'Error saving settings');
      else {
        setEventMsg(t('تم حفظ إعدادات وتوحيد شعار الإيفنت بنجاح ✓', 'Event configuration & unified branding saved ✓'));
        await onRefresh();
      }
    } finally {
      setSavingEvent(false);
    }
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
      ['TicketCode', 'FullName', 'PrimaryPhone', 'PrimaryEmail', 'Category', 'Major', 'CheckedIn', 'GateName', 'ScannedAt', 'CertificateSerial', 'CertificateStatus', 'VolunteerOptIn'],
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

  return (
    <div className="space-y-6">
      {/* Event Branding & Configuration */}
      <form
        onSubmit={handleSaveEvent}
        className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t('تخصيص الإيفنت وتوحيد الهوية البصرية (Unified Branding)', 'Event Customization & Unified White-Label Branding')}
            </h2>
            <p className="text-xs text-slate-500">
              {t('ينعكس الشعار واللون والفئات فوراً على /claim و/verify و/projector و/gate.', 'Logo, accent color, and categories sync across /claim, /verify, /projector, and /gate.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportPostEventReport}
              className="h-9 px-3.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('تقرير ما بعد الإيفنت CSV', 'Post-Event Report CSV')}</span>
            </button>
            <button
              type="button"
              onClick={exportVolunteersReport}
              className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('قائمة راغبي التطوع CSV', 'Volunteer Opt-ins CSV')}</span>
            </button>
          </div>
        </div>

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
          <div className="md:col-span-2">
            <label className="block font-bold mb-1">{t('الفئات المرنة (مفصولة بفاصلة)', 'Flexible Categories (comma-separated)')}</label>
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

        <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
          <label className="h-10 px-4 rounded-xl bg-slate-100 dark:bg-white/10 font-bold flex items-center gap-2 cursor-pointer">
            <ImagePlus className="w-4 h-4" />
            <span>{t('رفع الشعار الرسمي للإيفنت', 'Upload Official Event Logo')}</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
          </label>
          <input
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://... or uploaded DataURL"
            dir="ltr"
            className="flex-1 min-w-[220px] h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-[11px]"
          />
          {logoUrl && <img src={logoUrl} alt="Event Logo" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />}
          <button
            type="submit"
            disabled={savingEvent}
            className="h-10 px-5 rounded-xl bg-[#BE123C] text-white font-bold flex items-center gap-1.5 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingEvent ? t('جاري الحفظ...', 'Saving...') : t('حفظ التخصيص', 'Save Event Settings')}</span>
          </button>
        </div>
        {eventMsg && <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{eventMsg}</div>}
      </form>

      {/* Outbound Signed Webhooks + Immutable Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <Webhook className="w-4 h-4 text-[#BE123C]" />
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
            <button type="submit" className="h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1">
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
                    <button
                      type="button"
                      onClick={() => handleTestWebhook(w.id)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 font-bold flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      <span>Test</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWebhook(w.id)}
                      aria-label="Delete webhook"
                      className="h-8 w-8 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Immutable Audit Trail */}
        <div className="lg:col-span-6 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span>{t('سجل التدقيق الأمني غير القابل للتعديل (Audit Trail)', 'Immutable Security Audit Logs')}</span>
          </div>

          <div className="space-y-2 max-h-[340px] overflow-y-auto">
            {auditLogs.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">{t('لا توجد سجلات بعد.', 'No audit entries yet.')}</div>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#BE123C] flex items-center gap-1">
                      <Activity className="w-3 h-3" />
                      {log.action}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 tabular">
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
