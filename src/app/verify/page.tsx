'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Award, Camera, CameraOff, CheckCircle2, Download, ExternalLink, Search, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';
import {
  buildLinkedInCertUrl,
  generateCertificatePngBlob,
  renderCertificateCanvas,
} from '@/lib/canvas-assets';

interface VerifyPayload {
  verified: boolean;
  status: 'valid' | 'revoked' | 'unissued' | 'not_found' | 'error';
  organization?: string;
  error?: string;
  accreditedHours?: number;
  sessionCheckinsCount?: number;
  checkin?: { scanned_at: string; gate_name: string } | null;
  certificate?: {
    serial_number: string;
    sha256_hash: string;
    status: 'valid' | 'revoked';
    issued_at: string;
    revoked_at?: string | null;
    revoke_reason?: string | null;
    override_reason?: string | null;
    attendees?: {
      ticket_code: string;
      full_name: string;
      category?: string;
      major?: string | null;
    } | null;
    events?: {
      name: string;
      event_date: string;
      event_time?: string;
      venue: string;
      accent_color?: string;
      logo_url?: string | null;
      signatory_name?: string;
      signatory_title?: string;
    } | null;
  };
}

function VerifyContent() {
  const { t } = usePreferences();
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('code') || '';

  const [serial, setSerial] = useState(initialCode);
  const [data, setData] = useState<VerifyPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [defaultEv, setDefaultEv] = useState<{ name?: string; accent_color?: string } | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    fetch('/api/public/showcase', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.event) {
          setDefaultEv({ name: d.event.name, accent_color: d.event.accent_color });
        }
      })
      .catch(() => {});
  }, []);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const runVerification = useCallback(async (codeToCheck: string) => {
    const clean = codeToCheck.trim();
    if (!clean) return;
    setLoading(true);
    setData(null);
    try {
      const res = await fetch(`/api/verify/${encodeURIComponent(clean)}`);
      const json = (await res.json()) as VerifyPayload;
      setData(json);
    } catch {
      setData({ verified: false, status: 'error', error: 'تعذر الاتصال بخادم التحقق' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) {
      setSerial(initialCode);
      runVerification(initialCode);
    }
  }, [initialCode, runVerification]);

  useEffect(() => {
    if (!data?.certificate || data.certificate.status !== 'valid' || !canvasRef.current) return;
    const cert = data.certificate;
    renderCertificateCanvas(canvasRef.current, {
      organizationName: data.organization,
      eventName: cert.events?.name || 'Resala RTC Event',
      eventDate: cert.events?.event_date || '2026-12-11',
      venue: cert.events?.venue || 'Resala Mohandessin',
      accentColor: cert.events?.accent_color || '#BE123C',
      logoUrl: cert.events?.logo_url,
      attendeeName: cert.attendees?.full_name || 'Participant',
      category: cert.attendees?.category,
      accreditedHours: data.accreditedHours || 0,
      serialNumber: cert.serial_number,
      sha256Hash: cert.sha256_hash,
      signatoryName: cert.events?.signatory_name,
      signatoryTitle: cert.events?.signatory_title,
    }).catch(() => {});
  }, [data]);

  async function handleDownloadPng() {
    if (!data?.certificate) return;
    setDownloading(true);
    try {
      const cert = data.certificate;
      const blob = await generateCertificatePngBlob({
        organizationName: data.organization,
        eventName: cert.events?.name || 'Resala RTC Event',
        eventDate: cert.events?.event_date || '2026-12-11',
        venue: cert.events?.venue || 'Resala Mohandessin',
        accentColor: cert.events?.accent_color || '#BE123C',
        logoUrl: cert.events?.logo_url,
        attendeeName: cert.attendees?.full_name || 'Participant',
        category: cert.attendees?.category,
        accreditedHours: data.accreditedHours || 0,
        serialNumber: cert.serial_number,
        sha256Hash: cert.sha256_hash,
        signatoryName: cert.events?.signatory_name,
        signatoryTitle: cert.events?.signatory_title,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cert.serial_number}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setDownloading(false);
    }
  }

  async function startQrScan() {
    setCameraError('');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('verify-qr-reader');
      scannerRef.current = instance;
      setCameraActive(true);
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded: string) => {
          const text = decoded.trim();
          let resolved = text;
          try {
            if (text.startsWith('http://') || text.startsWith('https://')) {
              const u = new URL(text);
              resolved = u.searchParams.get('code') || text;
            } else if (text.startsWith('RTC1|')) {
              const parts = text.split('|');
              if (parts[2]) resolved = parts[2];
            }
          } catch {
            // Keep raw decoded value
          }
          setSerial(resolved);
          stopCamera();
          runVerification(resolved);
        },
        () => {}
      );
    } catch (err: unknown) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? err.message
          : t('تعذر تشغيل الكاميرا — يرجى كتابة الرقم التسلسلي يدوياً.', 'Unable to access camera — please enter the serial manually.')
      );
    }
  }

  const cert = data?.certificate;
  const isValid = data?.status === 'valid' && cert;
  const isRevoked = data?.status === 'revoked' && cert;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader
        eventName={cert?.events?.name || defaultEv?.name}
        accentColor={cert?.events?.accent_color || defaultEv?.accent_color || '#BE123C'}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B1120] text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                {t('بوابة التحقق الرسمي من الشهادات', 'Official Cryptographic Certificate Verification')}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {t(
                  'أدخل الرقم التسلسلي للشهادة (أو كود التذكرة) للتحقق من صحتها وبصمة SHA-256 والحضور الفعلي بالبوابة.',
                  'Enter a certificate serial number (or ticket code) to verify authenticity, SHA-256 hash, and physical gate attendance.'
                )}
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runVerification(serial);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
              <input
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
                required
                placeholder="RTC-2026-CERT-1001"
                dir="ltr"
                className="w-full h-11 ps-10 pe-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-11 px-6 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-sm font-bold disabled:opacity-60 shrink-0"
            >
              {loading ? t('جاري الفحص...', 'Verifying...') : t('تحقق من الشهادة', 'Verify Now')}
            </button>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="h-11 px-4 rounded-xl bg-rose-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <CameraOff className="w-4 h-4" />
                <span>{t('إيقاف الكاميرا', 'Stop')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startQrScan}
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Camera className="w-4 h-4 text-[#BE123C]" />
                <span>{t('مسح QR بالكاميرا', 'Scan QR')}</span>
              </button>
            )}
          </form>

          {cameraActive && (
            <div className="p-3 rounded-2xl bg-black/90 border border-slate-200 dark:border-white/15">
              <div id="verify-qr-reader" className="w-full max-w-xs mx-auto rounded-xl overflow-hidden" />
            </div>
          )}

          {cameraError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-amber-800 dark:text-amber-200">
              {cameraError}
            </div>
          )}

          {loading && (
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 animate-pulse space-y-3">
              <div className="h-6 w-52 bg-slate-200 dark:bg-white/10 rounded" />
              <div className="h-24 w-full bg-slate-200 dark:bg-white/10 rounded-xl" />
            </div>
          )}

          {!loading && !data && (
            <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-slate-400">
              {t('بانتظار إدخال الرقم التسلسلي للشهادة لعرض حالة الاعتماد الرسمية.', 'Enter a serial number above to view official verification status.')}
            </div>
          )}

          {!loading && data && (data.status === 'not_found' || data.status === 'unissued' || data.status === 'error') && (
            <div className="p-5 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/10 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {data.status === 'unissued'
                    ? t('التذكرة مسجلة ولكن لم تصدر لها شهادة بعد', 'Registered, Certificate Not Yet Issued')
                    : t('غير مسجل — لم يتم العثور على شهادة بهذا الرقم', 'Not Registered — Certificate Not Found')}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {data.error || t('تأكد من كتابة الرقم التسلسلي بشكل صحيح مثل RTC-2026-CERT-1001.', 'Verify the serial number format (e.g. RTC-2026-CERT-1001).')}
                </p>
              </div>
            </div>
          )}

          {!loading && isRevoked && cert && (
            <div
              data-testid="verify-status-revoked"
              className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-500 space-y-3"
            >
              <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-200">
                <XCircle className="w-6 h-6 shrink-0" />
                <div>
                  <div className="text-base font-extrabold">
                    {t('شهادة ملغاة (Revoked Certificate)', 'Revoked Certificate')}
                  </div>
                  <div className="text-xs opacity-90 font-mono">{cert.serial_number}</div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-rose-900 dark:text-rose-200 pt-2 border-t border-rose-200 dark:border-rose-800">
                <div>
                  <span className="opacity-70">{t('الاسم:', 'Name:')} </span>
                  <span className="font-bold">{cert.attendees?.full_name}</span>
                </div>
                <div>
                  <span className="opacity-70">{t('سبب الإلغاء:', 'Revocation Reason:')} </span>
                  <span className="font-bold">{cert.revoke_reason || t('إلغاء إداري', 'Administrative revocation')}</span>
                </div>
              </div>
            </div>
          )}

          {!loading && isValid && cert && (
            <div
              data-testid="verify-status-valid"
              className="space-y-5"
            >
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-500 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-base font-extrabold">
                        {t('شهادة أصلية وموثّقة ✓', 'Valid & Cryptographically Verified ✓')}
                      </div>
                      <div className="text-xs font-mono tabular">{cert.serial_number}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildLinkedInCertUrl({
                        eventName: cert.events?.name || 'Resala RTC Event',
                        organizationName: data.organization,
                        issuedAt: cert.issued_at,
                        serialNumber: cert.serial_number,
                        verifyUrl:
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/verify?code=${encodeURIComponent(cert.serial_number)}`
                            : `https://resala-rtc-gateos.vercel.app/verify?code=${encodeURIComponent(cert.serial_number)}`,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-4 rounded-lg bg-[#0A66C2] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-95"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {t('إضافة إلى LinkedIn', 'Add to LinkedIn')}
                    </a>
                    <button
                      type="button"
                      onClick={handleDownloadPng}
                      disabled={downloading}
                      className="h-9 px-4 rounded-lg bg-[#0B1120] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {downloading ? t('جاري التجهيز...', 'Rendering...') : t('تحميل الشهادة PNG', 'Download Certificate PNG')}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-emerald-200 dark:border-emerald-800/60 text-xs">
                  <div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-semibold">{t('اسم المشارك', 'Recipient')}</div>
                    <div className="font-extrabold text-slate-900 dark:text-white text-sm mt-0.5">{cert.attendees?.full_name}</div>
                  </div>
                  <div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-semibold">{t('الفعالية والتاريخ', 'Event & Date')}</div>
                    <div className="font-bold text-slate-900 dark:text-white mt-0.5 tabular">
                      {cert.events?.name} ({cert.events?.event_date})
                    </div>
                  </div>
                  <div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-semibold">{t('توثيق البوابة الفعلي', 'Physical Gate Check-in')}</div>
                    <div className="font-bold text-slate-900 dark:text-white mt-0.5 tabular">
                      {data.checkin
                        ? `${data.checkin.gate_name} • ${new Date(data.checkin.scanned_at).toLocaleString('ar-EG')}`
                        : cert.override_reason
                          ? `${t('استثناء إداري:', 'Admin Override:')} ${cert.override_reason}`
                          : t('موثق', 'Verified')}
                      {(data.accreditedHours || 0) > 0 && (
                        <div className="text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold mt-0.5">
                          {t(`الساعات المعتمدة (CME): ${data.accreditedHours} ساعة`, `Accredited Hours: ${data.accreditedHours}h`)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-semibold">{t('بصمة SHA-256', 'SHA-256 Digest')}</div>
                    <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 mt-0.5 break-all tabular">
                      {cert.sha256_hash}
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/40 p-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                  <Award className="w-4 h-4 text-[#BE123C]" />
                  <span>{t('معاينة الشهادة الرسمية عالية الدقة (1200×850)', 'Official High-Res Certificate Preview (1200x850)')}</span>
                </div>
                <canvas
                  ref={canvasRef}
                  width={1200}
                  height={850}
                  className="w-full max-w-[900px] h-auto mx-auto rounded-xl shadow-md bg-white"
                />
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function VerifyCertificatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] dark:bg-[#070A12]">
          <div className="w-96 h-64 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
