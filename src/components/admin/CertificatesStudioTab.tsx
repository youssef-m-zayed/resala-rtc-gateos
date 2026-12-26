'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import JSZip from 'jszip';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Mail,
  RotateCcw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { generateCertificatePngBlob, renderCertificateCanvas } from '@/lib/canvas-assets';
import type { AdminAttendee, AdminEvent, AdminOrganization } from './AdminTypes';

const PAGE_SIZE = 50;

export function CertificatesStudioTab({
  organization,
  event,
  attendees,
  onRefresh,
  onEmailCertificates,
}: {
  organization: AdminOrganization | null;
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  onRefresh: () => Promise<void>;
  onEmailCertificates?: () => void;
}) {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [signatoryName, setSignatoryName] = useState(event?.signatory_name || 'د. كريم منصور — رئيس المؤتمر');
  const [signatoryTitle, setSignatoryTitle] = useState(event?.signatory_title || 'NEXUS Global Tech Collective');
  const [overrideReason, setOverrideReason] = useState('');
  const [revokeReason, setRevokeReason] = useState('إلغاء إداري');
  const [busy, setBusy] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const eligibleUnissued = attendees.filter((a) => a.checkedIn && !a.certificate);
  const validCerts = attendees.filter((a) => a.certificate?.status === 'valid');

  useEffect(() => {
    if (!event || !previewCanvasRef.current) return;
    const sample = validCerts[0] || attendees[0];
    renderCertificateCanvas(previewCanvasRef.current, {
      organizationName: organization?.name,
      eventName: event.name,
      eventDate: event.event_date,
      venue: event.venue,
      accentColor: event.accent_color,
      logoUrl: event.logo_url,
      attendeeName: sample?.full_name || 'نموذج اسم المشارك',
      category: sample?.category || 'طالب جامعي',
      serialNumber: sample?.certificate?.serial_number || 'RTC-2026-CERT-PREVIEW',
      sha256Hash: sample?.certificate?.sha256_hash || 'PREVIEWDIGESTSHA256',
      signatoryName,
      signatoryTitle,
    }).catch(() => {});
  }, [attendees, event, organization?.name, signatoryName, signatoryTitle, validCerts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter(
      (a) =>
        a.full_name.toLowerCase().includes(q) ||
        a.ticket_code.toLowerCase().includes(q) ||
        (a.certificate?.serial_number || '').toLowerCase().includes(q)
    );
  }, [attendees, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function issueForIds(ids: string[], withOverride = false) {
    if (!event || !ids.length) return;
    setBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/certificates/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          attendeeIds: ids,
          overrideReason: withOverride ? overrideReason.trim() || 'Administrative Exception' : undefined,
          signatoryName,
          signatoryTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'Failed to issue certificate(s)');
      } else {
        setNotice(t(`تم إصدار وتوثيق ${data.issued} شهادة بنجاح ✓`, `Issued ${data.issued} certificate(s) ✓`));
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleRevoke(serialNumber: string, currentStatus: 'valid' | 'revoked') {
    setBusy(true);
    setNotice('');
    try {
      const nextStatus = currentStatus === 'valid' ? 'revoked' : 'valid';
      const res = await fetch('/api/certificates/revoke', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serialNumber,
          status: nextStatus,
          reason: nextStatus === 'revoked' ? revokeReason : null,
        }),
      });
      if (res.ok) {
        setNotice(
          nextStatus === 'revoked'
            ? t(`تم إلغاء توثيق الشهادة ${serialNumber}`, `Revoked ${serialNumber}`)
            : t(`تمت إعادة تفعيل الشهادة ${serialNumber}`, `Restored ${serialNumber}`)
        );
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadAllZip() {
    if (!event || !validCerts.length) return;
    setZipBusy(true);
    setNotice('');
    try {
      const zip = new JSZip();
      for (const att of validCerts) {
        const cert = att.certificate!;
        const blob = await generateCertificatePngBlob({
          organizationName: organization?.name,
          eventName: event.name,
          eventDate: event.event_date,
          venue: event.venue,
          accentColor: event.accent_color,
          logoUrl: event.logo_url,
          attendeeName: att.full_name,
          category: att.category,
          serialNumber: cert.serial_number,
          sha256Hash: cert.sha256_hash,
          signatoryName,
          signatoryTitle,
        });
        zip.file(`${cert.serial_number}-${att.full_name.replace(/[\\/:*?"<>|]/g, '_')}.png`, blob);
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${event.slug}-certificates.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(t(`تم تجهيز وتحميل ملف ZIP لـ ${validCerts.length} شهادة ✓`, `Downloaded ZIP with ${validCerts.length} certificates ✓`));
    } finally {
      setZipBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#0071E3]" />
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t('استوديو توثيق وإصدار الشهادات المشفرة (SHA-256)', 'Cryptographic Certificate Studio')}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  'مؤمّن تلقائياً على الحاضرين فعلياً بالبوابة فقط (مع تسجيل أي استثناء إداري في Audit Logs).',
                  'Locked to physical gate check-ins by default (administrative overrides logged in audit trail).'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || eligibleUnissued.length === 0}
              onClick={() => issueForIds(eligibleUnissued.map((a) => a.id))}
              className="h-10 px-4 rounded-xl bg-[#0071E3] text-white text-xs font-bold disabled:opacity-50"
            >
              {t(`إصدار جماعي للمستحقين (${eligibleUnissued.length})`, `Batch Issue Eligible (${eligibleUnissued.length})`)}
            </button>
            {onEmailCertificates && (
              <button
                type="button"
                disabled={validCerts.length === 0}
                onClick={onEmailCertificates}
                className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Mail className="w-4 h-4" />
                <span>{t(`إرسال الشهادات بالإيميل (${validCerts.length})`, `Email Certificates (${validCerts.length})`)}</span>
              </button>
            )}
            <button
              type="button"
              disabled={zipBusy || validCerts.length === 0}
              onClick={handleDownloadAllZip}
              className="h-10 px-4 rounded-xl bg-[#1D1D1F] dark:bg-white/15 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{zipBusy ? t('جاري الضغط...', 'Zipping...') : t(`تحميل الكل ZIP (${validCerts.length})`, `Download All ZIP (${validCerts.length})`)}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
          <div>
            <label className="block font-bold mb-1">{t('اسم الموقّع', 'Signatory Name')}</label>
            <input
              value={signatoryName}
              onChange={(e) => setSignatoryName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('صفة الموقّع', 'Signatory Title')}</label>
            <input
              value={signatoryTitle}
              onChange={(e) => setSignatoryTitle(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('سبب الاستثناء الإداري (للغائبين)', 'Admin Override Reason (Optional)')}</label>
            <input
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder={t('متحدث / ضيف / عذر مقبول...', 'Speaker / VIP / Approved excuse')}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">{t('سبب إلغاء الشهادة (Revoke)', 'Revocation Reason')}</label>
            <input
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
            {notice}
          </div>
        )}

        {/* Live 1200x850 Certificate Preview */}
        {event && (
          <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
            <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              {t('معاينة حية لتصميم الشهادة الرسمية (1200×850)', 'Live Certificate Template Preview (1200×850)')}
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/30 p-2 max-w-2xl">
              <canvas ref={previewCanvasRef} width={1200} height={850} className="w-full h-auto rounded-lg bg-white" />
            </div>
          </div>
        )}
      </div>

      {/* Search + Registry Table */}
      <div className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('ابحث بالاسم أو كود التذكرة أو رقم الشهادة...', 'Search name, ticket code, or serial...')}
              className="w-full h-9 ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>
          <div className="text-xs text-slate-500 font-mono tabular">
            {t('صفحة', 'Page')} {safePage} / {totalPages} ({filtered.length})
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 border-b border-slate-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-bold text-start">{t('المشارك', 'Attendee')}</th>
                <th className="py-3 px-4 font-bold text-start">{t('الأهلية بالبوابة', 'Gate Eligibility')}</th>
                <th className="py-3 px-4 font-bold text-start">{t('الرقم التسلسلي وبصمة SHA-256', 'Serial & SHA-256')}</th>
                <th className="py-3 px-4 font-bold text-start">{t('الحالة', 'Status')}</th>
                <th className="py-3 px-4 font-bold text-end">{t('إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {paged.map((att) => {
                const cert = att.certificate;
                return (
                  <tr key={att.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{att.full_name}</div>
                      <div className="font-sans text-[11px] text-slate-500">
                        <span className="font-mono" dir="ltr">{att.ticket_code}</span> • {att.category}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {att.checkedIn ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t('حضر بالبوابة', 'Checked In')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          {t('مقفل (لم يحضر)', 'Locked (Absent)')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] tabular" dir="ltr">
                      {cert ? (
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{cert.serial_number}</div>
                          <div className="text-slate-500">{cert.sha256_hash}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {cert ? (
                        cert.status === 'valid' ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                            Valid
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-bold">
                            Revoked
                          </span>
                        )
                      ) : (
                        <span className="text-slate-400">{t('غير صادرة', 'Unissued')}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-end">
                      <div className="inline-flex items-center gap-1.5">
                        {!cert && att.checkedIn && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => issueForIds([att.id], false)}
                            className="h-8 px-3 rounded-lg bg-[#0071E3] text-white font-bold"
                          >
                            {t('إصدار', 'Issue')}
                          </button>
                        )}
                        {!cert && !att.checkedIn && (
                          <button
                            type="button"
                            disabled={busy || !overrideReason.trim()}
                            title={t('اكتب سبب الاستثناء أولاً', 'Enter override reason first')}
                            onClick={() => issueForIds([att.id], true)}
                            className="h-8 px-3 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 font-bold disabled:opacity-40"
                          >
                            {t('استثناء إداري', 'Override')}
                          </button>
                        )}
                        {cert && (
                          <>
                            <Link
                              href={`/verify?code=${encodeURIComponent(cert.serial_number)}`}
                              target="_blank"
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 inline-flex items-center gap-1 font-bold"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{t('تحقق', 'Verify')}</span>
                            </Link>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => toggleRevoke(cert.serial_number, cert.status)}
                              className={`h-8 px-2.5 rounded-lg font-bold inline-flex items-center gap-1 ${
                                cert.status === 'valid'
                                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              }`}
                            >
                              {cert.status === 'valid' ? (
                                <>
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Revoke</span>
                                </>
                              ) : (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Restore</span>
                                </>
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-2 text-xs">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/10 font-bold disabled:opacity-40 inline-flex items-center gap-1"
            >
              <ChevronRight className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
              <span>{t('السابق', 'Prev')}</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/10 font-bold disabled:opacity-40 inline-flex items-center gap-1"
            >
              <span>{t('التالي', 'Next')}</span>
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
