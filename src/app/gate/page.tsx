'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Download,
  Languages,
  Lock,
  Moon,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Sun,
  UserPlus,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { downloadBoardingPassPng } from '@/lib/canvas-assets';
import {
  enqueueOfflineScan,
  flushOfflineQueue,
  getPendingOfflineCount,
} from '@/lib/offline-queue';

interface GateEvent {
  id: string;
  name: string;
  event_date: string;
  event_time?: string;
  venue: string;
  capacity: number;
  accent_color?: string;
  logo_url?: string | null;
  categories?: string[];
}

interface ScanFeedback {
  kind: 'ok' | 'duplicate' | 'error' | 'offline';
  title: string;
  detail: string;
  attendeeName?: string;
  ticketCode?: string;
  category?: string;
  major?: string | null;
  qrToken?: string;
  previousGate?: string;
  previousTime?: string;
}

interface RecentScanItem {
  id: string;
  gateName: string;
  scannedAt: string;
  offlineSynced: boolean;
  ticketCode: string;
  fullName: string;
  category: string;
}

function playGateTone(kind: 'ok' | 'duplicate' | 'error') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const beep = (freq: number, start: number, dur: number, type: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    if (kind === 'ok') {
      beep(880, now, 0.11);
      beep(1320, now + 0.12, 0.16);
    } else if (kind === 'duplicate') {
      beep(440, now, 0.12, 'triangle');
      beep(440, now + 0.16, 0.14, 'triangle');
    } else {
      beep(210, now, 0.25, 'sawtooth');
    }
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch {
    // Ignore audio context restrictions
  }
}

export default function CloudGatePage() {
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [eventMeta, setEventMeta] = useState<GateEvent | null>(null);
  const [gateName, setGateName] = useState('البوابة الرئيسية');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [token, setToken] = useState('');
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [online, setOnline] = useState(true);
  const [pendingOffline, setPendingOffline] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [recentScans, setRecentScans] = useState<RecentScanItem[]>([]);
  const [liveCounts, setLiveCounts] = useState({ registered: 0, checkedIn: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastScannedRef = useRef<{ val: string; at: number }>({ val: '', at: 0 });
  const tokenInputRef = useRef<HTMLInputElement | null>(null);

  // Forgot-Ticket Quick Lookup
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<
    Array<{
      id: string;
      ticketCode: string;
      fullName: string;
      phone: string;
      email: string;
      category: string;
      checkedIn: boolean;
      checkinId: string | null;
      previousGate: string | null;
      qrToken: string;
    }>
  >([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [undoLoadingId, setUndoLoadingId] = useState<string | null>(null);

  // Session / Workshop CME Tracking Mode
  const [scanMode, setScanMode] = useState<'main' | 'session'>('main');
  const [sessionsList, setSessionsList] = useState<
    Array<{ id: string; title: string; start_time: string; hall?: string; insideCount: number; totalEntered: number }>
  >([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [sessionDirection, setSessionDirection] = useState<'in' | 'out'>('in');

  // Walk-in form
  const [walkName, setWalkName] = useState('');
  const [walkPhone, setWalkPhone] = useState('');
  const [walkEmail, setWalkEmail] = useState('');
  const [walkCategory, setWalkCategory] = useState('طالب جامعي');
  const [walkMajor, setWalkMajor] = useState('');
  const [walkVol, setWalkVol] = useState(false);
  const [walkLoading, setWalkLoading] = useState(false);

  const refreshPending = useCallback(async () => {
    const count = await getPendingOfflineCount();
    setPendingOffline(count);
  }, []);

  const refreshSessions = useCallback(async (evId?: string) => {
    try {
      const qs = evId ? `?eventId=${encodeURIComponent(evId)}` : '';
      const r = await fetch(`/api/gate/sessions${qs}`, { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        const list = d.sessions || [];
        setSessionsList(list);
        if (list.length > 0 && !selectedSessionId) {
          setSelectedSessionId(list[0].id);
        }
      }
    } catch {
      // Non-fatal
    }
  }, [selectedSessionId]);

  const refreshRecentScans = useCallback(async (evId?: string) => {
    try {
      const qs = evId ? `?eventId=${encodeURIComponent(evId)}` : '';
      const r = await fetch(`/api/gate/recent${qs}`, { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        setRecentScans(d.recent || []);
        setLiveCounts({ registered: d.totalRegistered || 0, checkedIn: d.totalCheckedIn || 0 });
      }
    } catch {
      // Ignore transient offline fetch errors
    }
  }, []);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    try {
      const r = await flushOfflineQueue();
      await refreshPending();
      if (r.synced > 0) {
        setFeedback({
          kind: 'ok',
          title: t(`تمت مزامنة ${r.synced} مسحة أوفلاين`, `Synced ${r.synced} offline scans`),
          detail: t(`المتبقي في الطابور: ${r.remaining}`, `Remaining in queue: ${r.remaining}`),
        });
      }
    } finally {
      setSyncing(false);
    }
  }, [refreshPending, t]);

  useEffect(() => {
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    refreshPending();

    const onOnline = () => {
      setOnline(true);
      handleSync();
    };
    const onOffline = () => setOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    fetch('/api/auth/gate-pin')
      .then(async (r) => {
        if (!r.ok) {
          setUnlocked(false);
          return;
        }
        const d = await r.json();
        if (d.authenticated) {
          setUnlocked(true);
          if (d.event) {
            setEventMeta(d.event);
            refreshRecentScans(d.event.id);
            refreshSessions(d.event.id);
          } else {
            refreshRecentScans();
            refreshSessions();
          }
          if (d.gateName) setGateName(d.gateName);
          if (d.event?.categories?.[0]) setWalkCategory(d.event.categories[0]);
        }
      })
      .catch(() => {})
      .finally(() => setCheckingAuth(false));

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [handleSync, refreshPending]);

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

  const submitToken = useCallback(
    async (rawToken: string) => {
      const cleanToken = rawToken.trim();
      if (!cleanToken) return;

      setScanning(true);
      try {
        if (!navigator.onLine) {
          await enqueueOfflineScan({
            eventId: eventMeta?.id || '',
            token: cleanToken,
            gateName,
            scannedAt: new Date().toISOString(),
          });
          await refreshPending();
          playGateTone('ok');
          setFeedback({
            kind: 'offline',
            title: t('حفظ أوفلاين (IndexedDB)', 'Saved Offline (IndexedDB)'),
            detail: t('سيتم الرفع التلقائي فور عودة الإنترنت.', 'Will sync automatically when online.'),
          });
          setToken('');
          return;
        }

        if (scanMode === 'session') {
          if (!selectedSessionId) {
            setFeedback({
              kind: 'error',
              title: t('اختر ورشة العمل أولاً', 'Select a Workshop Session First'),
              detail: t('حدد الجلسة الفرعية لتسجيل الدخول أو الخروج.', 'Select a session above.'),
            });
            return;
          }
          const sRes = await fetch('/api/gate/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              eventId: eventMeta?.id || '',
              agendaItemId: selectedSessionId,
              qrToken: cleanToken,
              direction: sessionDirection,
              gateName,
            }),
          });
          const sOut = await sRes.json();
          if (sRes.ok) {
            playGateTone('ok');
            setFeedback({
              kind: 'ok',
              title:
                sessionDirection === 'in'
                  ? t(`دخول للورشة ✓ (${sOut.insideCount} بالداخل)`, `Session IN Approved ✓ (${sOut.insideCount} inside)`)
                  : t(`تسجيل خروج من الورشة ✓ (${sOut.insideCount} بالداخل)`, `Session OUT Recorded ✓ (${sOut.insideCount} inside)`),
              detail: `${sOut.sessionTitle} • ${sOut.attendee?.full_name}`,
              attendeeName: sOut.attendee?.full_name,
              ticketCode: sOut.attendee?.ticket_code,
              category: sOut.attendee?.category,
            });
            refreshSessions(eventMeta?.id);
          } else {
            playGateTone('error');
            setFeedback({
              kind: 'error',
              title: sRes.status === 403 ? t('غير مسموح بهذه الورشة (403)', 'Session Access Denied (403)') : t('مرفوض', 'Rejected'),
              detail: sOut.error || 'Session check-in denied',
            });
          }
          setToken('');
          tokenInputRef.current?.focus();
          return;
        }

        const res = await fetch('/api/checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventId: eventMeta?.id || '',
            qrToken: cleanToken,
            gateName,
          }),
        });
        const out = await res.json();

        if (res.status === 200) {
          playGateTone('ok');
          setFeedback({
            kind: 'ok',
            title: t('مقبول — أهلاً بك ✓', 'Check-in Approved ✓'),
            detail: t(`تم تسجيل الدخول عبر ${out.gateName}`, `Checked in at ${out.gateName}`),
            attendeeName: out.attendee?.full_name,
            ticketCode: out.attendee?.ticket_code,
            category: out.attendee?.category,
          });
          refreshRecentScans(eventMeta?.id);
        } else if (res.status === 409) {
          playGateTone('duplicate');
          const prevTime = out.previousCheckin?.scanned_at
            ? new Date(out.previousCheckin.scanned_at).toLocaleTimeString('ar-EG')
            : '';
          setFeedback({
            kind: 'duplicate',
            title: t('تنبيه Anti-Passback — مسجل مسبقاً', 'Duplicate Blocked (Anti-Passback 409)'),
            detail: t(
              'هذه التذكرة دخلت بالفعل ولا يمكن تمريرها مرتين.',
              'This ticket has already been scanned and cannot re-enter.'
            ),
            attendeeName: out.attendee?.full_name,
            ticketCode: out.attendee?.ticket_code,
            previousGate: out.previousCheckin?.gate_name,
            previousTime: prevTime,
          });
        } else {
          playGateTone('error');
          setFeedback({
            kind: 'error',
            title: res.status === 403 ? t('تذكرة مرفوضة أو مزوّرة (403)', 'Forged or Invalid Signature (403)') : t(`خطأ (${res.status})`, `Rejected (${res.status})`),
            detail: out.error || t('التذكرة غير صالحة', 'Invalid QR token'),
          });
        }
        setToken('');
        tokenInputRef.current?.focus();
      } catch {
        // Network error fallback to IndexedDB
        await enqueueOfflineScan({
          eventId: eventMeta?.id || '',
          token: cleanToken,
          gateName,
          scannedAt: new Date().toISOString(),
        });
        await refreshPending();
        playGateTone('ok');
        setFeedback({
          kind: 'offline',
          title: t('تعذر الشبكة — تم الحفظ في طابور الأوفلاين', 'Network Unavailable — Queued Offline'),
          detail: t('ستتم المزامنة تلقائياً عند استعادة الاتصال.', 'Queued in IndexedDB for automatic replay.'),
        });
        setToken('');
      } finally {
        setScanning(false);
      }
    },
    [eventMeta?.id, gateName, refreshPending, refreshSessions, scanMode, selectedSessionId, sessionDirection, t]
  );

  async function startCamera() {
    setCameraError('');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('gate-qr-reader');
      scannerRef.current = instance;
      setCameraActive(true);
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText: string) => {
          const now = Date.now();
          if (decodedText === lastScannedRef.current.val && now - lastScannedRef.current.at < 2500) {
            return;
          }
          lastScannedRef.current = { val: decodedText, at: now };
          submitToken(decodedText);
        },
        () => {}
      );
    } catch (err: unknown) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? err.message
          : t('تعذر تشغيل الكاميرا — تأكد من منح الصلاحية أو استخدم قارئ USB/الإدخال اليدوي.', 'Unable to start camera — use manual or USB scanner input.')
      );
    }
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setUnlocking(true);
    setPinError('');
    try {
      const res = await fetch('/api/auth/gate-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput, gateName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || t('رمز البوابة غير صحيح', 'Invalid Gate PIN'));
        return;
      }
      setEventMeta(data.event);
      if (data.event?.categories?.[0]) setWalkCategory(data.event.categories[0]);
      setUnlocked(true);
      setPinInput('');
      refreshRecentScans(data.event?.id);
      refreshSessions(data.event?.id);
    } catch {
      setPinError(t('تعذر الاتصال بالخادم', 'Server connection error'));
    } finally {
      setUnlocking(false);
    }
  }

  async function handleLockKiosk() {
    await stopCamera();
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'gate' }),
    });
    setUnlocked(false);
    setFeedback(null);
  }

  async function handleLookup(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const q = lookupQuery.trim();
    if (q.length < 2) {
      setLookupResults([]);
      return;
    }
    setLookupLoading(true);
    try {
      const qs = new URLSearchParams({ q });
      if (eventMeta?.id) qs.set('eventId', eventMeta.id);
      const r = await fetch(`/api/gate/lookup?${qs.toString()}`, { cache: 'no-store' });
      const d = await r.json();
      if (r.ok) {
        setLookupResults(d.attendees || []);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleUndoCheckin(checkinId: string, ticketCode: string) {
    setUndoLoadingId(checkinId);
    try {
      const r = await fetch('/api/gate/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: eventMeta?.id || '',
          checkinId,
          ticketCode,
        }),
      });
      if (r.ok) {
        setFeedback({
          kind: 'ok',
          title: t('تم التراجع عن آخر مسحة', 'Check-in Reverted'),
          detail: t(`تم إلغاء تسجيل دخول التذكرة ${ticketCode}`, `Reverted check-in for ${ticketCode}`),
        });
        await refreshRecentScans(eventMeta?.id);
        if (lookupQuery.trim().length >= 2) handleLookup();
      }
    } finally {
      setUndoLoadingId(null);
    }
  }

  async function handleWalkIn(e: React.FormEvent) {
    e.preventDefault();
    if (!walkName.trim()) return;
    setWalkLoading(true);
    try {
      const res = await fetch('/api/gate/walkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: eventMeta?.id || '',
          fullName: walkName,
          phone: walkPhone,
          email: walkEmail,
          category: walkCategory,
          major: walkMajor,
          volunteerInterest: walkVol,
          gateName,
        }),
      });
      const out = await res.json();
      if (res.ok) {
        playGateTone('ok');
        setFeedback({
          kind: 'ok',
          title: t('تسجيل ودخول فوري Walk-in ✓', 'Walk-in Registered & Checked In ✓'),
          detail: `${out.attendee?.ticket_code} • ${gateName}`,
          attendeeName: out.attendee?.full_name,
          ticketCode: out.attendee?.ticket_code,
          category: out.attendee?.category,
          major: out.attendee?.major || null,
          qrToken: out.qrToken,
        });
        setWalkName('');
        setWalkPhone('');
        setWalkEmail('');
        setWalkMajor('');
        setWalkVol(false);
        refreshRecentScans(eventMeta?.id);
      } else {
        playGateTone('error');
        setFeedback({
          kind: 'error',
          title: t('تعذر تسجيل Walk-in', 'Walk-in Failed'),
          detail: out.error || 'Error',
        });
      }
    } finally {
      setWalkLoading(false);
    }
  }

  if (checkingAuth) {
    return (
      <main className="min-h-screen bg-[#0B1120] text-white flex items-center justify-center p-6">
        <div className="w-full max-w-md h-64 rounded-2xl bg-white/5 border border-white/10 animate-pulse" />
      </main>
    );
  }

  if (!unlocked) {
    return (
      <main className="min-h-screen bg-[#0B1120] text-white flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white/[0.05] border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#BE123C] text-white font-extrabold text-sm flex items-center justify-center">
                GATE
              </div>
              <div>
                <h1 className="text-lg font-extrabold">{t('تفعيل بوابة الدخول (Kiosk PIN)', 'Gate Staff Kiosk Unlock')}</h1>
                <p className="text-xs text-slate-400">{t('جلسة معزولة لمتطوعي البوابة بدون صلاحيات الإدارة', 'Isolated gate session with zero admin access')}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {t('اختر البوابة', 'Select Gate')}
              </label>
              <select
                value={gateName}
                onChange={(e) => setGateName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#131C31] border border-white/15 text-sm font-semibold text-white"
              >
                <option value="البوابة الرئيسية">البوابة الرئيسية (Main Gate)</option>
                <option value="بوابة VIP">بوابة VIP (VIP Gate)</option>
                <option value="مكتب الاستقبال">مكتب الاستقبال (Registration Desk)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {t('رمز البوابة السري (Event Gate PIN)', 'Event Gate PIN')}
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                required
                placeholder="1234"
                dir="ltr"
                className="w-full h-11 px-4 rounded-xl bg-white/10 border border-white/15 text-sm font-mono tracking-widest text-center text-white"
              />
            </div>
            {pinError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold">
                {pinError}
              </div>
            )}
            <button
              type="submit"
              disabled={unlocking}
              className="w-full h-11 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-sm font-bold transition disabled:opacity-60"
            >
              {unlocking ? t('جاري التحقق...', 'Unlocking...') : t('فتح الماسح الضوئي الآن', 'Unlock Gate Scanner')}
            </button>
          </form>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
            <Link href="/" className="hover:text-white">{t('الرئيسية', 'Home')}</Link>
            <Link href="/login" className="hover:text-white">{t('دخول الإدارة', 'Admin Login')}</Link>
          </div>
        </div>
      </main>
    );
  }

  const accent = eventMeta?.accent_color || '#BE123C';
  const categories = eventMeta?.categories?.length
    ? eventMeta.categories
    : ['مهندس برمجيات', 'قائد منتج وتصميم', 'مؤسس / تنفيذي', 'متحدث / VIP'];

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1120] text-white">
      {/* Gate Top Header */}
      <header className="h-16 px-4 sm:px-6 border-b border-white/10 bg-[#070A12] flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          {eventMeta?.logo_url ? (
            <img src={eventMeta.logo_url} alt={eventMeta.name} width={36} height={36} className="w-9 h-9 rounded-lg bg-white p-0.5 object-cover" />
          ) : (
            <div className="w-9 h-9 rounded-lg font-extrabold text-xs flex items-center justify-center shrink-0" style={{ background: accent }}>
              GO
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-extrabold truncate">{eventMeta?.name || 'Cloud Multi-Gate'}</div>
            <div className="text-[11px] text-slate-400 truncate">{t('وضع منظم البوابة السحابي', 'Cloud Gate Scanner Mode')}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Gate selector"
            value={gateName}
            onChange={(e) => setGateName(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#131C31] border border-white/15 text-xs font-bold text-white"
          >
            <option value="البوابة الرئيسية">البوابة الرئيسية</option>
            <option value="بوابة VIP">بوابة VIP</option>
            <option value="مكتب الاستقبال">مكتب الاستقبال</option>
          </select>

          <span
            className={`h-9 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border ${
              online
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{online ? t('متصل', 'Online') : t('أوفلاين', 'Offline')}</span>
          </span>

          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center gap-1.5 tabular disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{t('مزامنة', 'Sync')} ({pendingOffline})</span>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="h-9 px-2.5 rounded-lg bg-white/5 border border-white/10 text-xs font-bold"
          >
            <Languages className="w-3.5 h-3.5 inline me-1" />
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-9 w-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleLockKiosk}
            className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{t('قفل PIN', 'Lock')}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left / Primary: Scanner + Feedback */}
        <section className="lg:col-span-7 space-y-5">
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScanLine className="w-5 h-5 text-rose-400" />
                <h1 className="text-base font-extrabold">{t('ماسح التذاكر السحابي', 'Smart QR Gate Scanner')}</h1>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setScanMode('main')}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-bold ${
                    scanMode === 'main' ? 'bg-[#BE123C] text-white' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {t('البوابة الرئيسية', 'Main Gate')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScanMode('session');
                    refreshSessions(eventMeta?.id);
                  }}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-bold ${
                    scanMode === 'session' ? 'bg-amber-500 text-black' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {t('الورش والجلسات IN/OUT', 'Sessions IN/OUT')}
                </button>
              </div>
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="h-9 px-3 rounded-lg bg-rose-600 text-xs font-bold flex items-center gap-1.5"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  {t('إيقاف الكاميرا', 'Stop Camera')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCamera}
                  className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {t('تشغيل الكاميرا', 'Start Camera')}
                </button>
              )}
            </div>

            {/* Camera Mount */}
            <div className={cameraActive ? 'block' : 'hidden'}>
              <div id="gate-qr-reader" className="w-full max-w-sm mx-auto rounded-xl overflow-hidden border border-white/15 bg-black" />
            </div>

            {scanMode === 'session' && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-amber-300">
                    {t('وضع تتبع الورش وساعات الاعتماد (CME)', 'Session Attendance & Accredited Hours Mode')}
                  </span>
                  {selectedSessionId && (
                    <span className="px-2.5 py-0.5 rounded-full bg-black/40 text-emerald-300 font-bold tabular">
                      {t('متواجدون الآن:', 'Occupancy:')}{' '}
                      {sessionsList.find((s) => s.id === selectedSessionId)?.insideCount || 0}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={selectedSessionId}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#131C31] border border-white/15 text-white font-bold"
                  >
                    {sessionsList.length === 0 ? (
                      <option value="">{t('لا توجد جلسات في الأجندة بعد', 'No agenda sessions yet')}</option>
                    ) : (
                      sessionsList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.insideCount} inside)
                        </option>
                      ))
                    )}
                  </select>
                  <div className="grid grid-cols-2 gap-1 bg-black/40 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSessionDirection('in')}
                      className={`rounded-lg font-bold ${
                        sessionDirection === 'in' ? 'bg-emerald-600 text-white' : 'text-slate-300'
                      }`}
                    >
                      IN ({t('دخول', 'IN')})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSessionDirection('out')}
                      className={`rounded-lg font-bold ${
                        sessionDirection === 'out' ? 'bg-amber-500 text-black' : 'text-slate-300'
                      }`}
                    >
                      OUT ({t('خروج', 'OUT')})
                    </button>
                  </div>
                </div>
              </div>
            )}

            {cameraError && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                {cameraError}
              </div>
            )}

            {/* USB Scanner / Manual Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitToken(token);
              }}
              className="space-y-3"
            >
              <label className="block text-xs font-semibold text-slate-300">
                {lang === 'ar' ? (
                  <>
                    امسح الكود بقارئ USB أو الصق رمز التذكرة (<span dir="ltr" className="inline-block font-mono">RTC1|...</span>)
                  </>
                ) : (
                  'Scan via USB barcode reader or paste QR token (RTC1|...)'
                )}
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  ref={tokenInputRef}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                  autoFocus
                  placeholder="RTC1|..."
                  dir="ltr"
                  className="flex-1 h-12 px-4 rounded-xl bg-black/40 border border-white/15 text-sm font-mono text-white"
                />
                <button
                  type="submit"
                  disabled={scanning}
                  className="h-12 px-6 rounded-xl text-white text-sm font-bold shrink-0 disabled:opacity-60"
                  style={{ background: accent }}
                >
                  {scanning ? t('جاري الفحص...', 'Scanning...') : t('تحقق وتأكيد الدخول', 'Verify & Admit')}
                </button>
              </div>
            </form>

            {/* Result Banner */}
            {feedback && (
              <div
                data-testid={`gate-feedback-${feedback.kind}`}
                className={`p-5 rounded-2xl border-2 space-y-2 transition ${
                  feedback.kind === 'ok'
                    ? 'bg-emerald-950/60 border-emerald-500 text-emerald-100'
                    : feedback.kind === 'duplicate'
                      ? 'bg-amber-950/60 border-amber-500 text-amber-100'
                      : feedback.kind === 'offline'
                        ? 'bg-sky-950/60 border-sky-500 text-sky-100'
                        : 'bg-rose-950/60 border-rose-500 text-rose-100'
                }`}
              >
                <div className="flex items-center gap-2.5 font-extrabold text-base">
                  {feedback.kind === 'ok' && <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />}
                  {feedback.kind === 'duplicate' && <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />}
                  {feedback.kind === 'error' && <XCircle className="w-6 h-6 text-rose-400 shrink-0" />}
                  {feedback.kind === 'offline' && <WifiOff className="w-6 h-6 text-sky-400 shrink-0" />}
                  <span>{feedback.title}</span>
                </div>
                {feedback.attendeeName && (
                  <div className="text-lg font-extrabold text-white">
                    {feedback.attendeeName}{' '}
                    {feedback.ticketCode && <span dir="ltr" className="inline-block font-mono text-sm opacity-80">({feedback.ticketCode})</span>}
                  </div>
                )}
                <p className="text-xs opacity-90">{feedback.detail}</p>
                {(feedback.previousGate || feedback.previousTime) && (
                  <div className="text-xs font-sans pt-1 text-amber-200 tabular">
                    {t('الدخول السابق:', 'Previous Entry:')} {feedback.previousGate} • {feedback.previousTime}
                  </div>
                )}
                {feedback.qrToken && eventMeta && feedback.attendeeName && feedback.ticketCode && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadBoardingPassPng({
                        eventName: eventMeta.name,
                        eventDate: eventMeta.event_date,
                        eventTime: eventMeta.event_time,
                        venue: eventMeta.venue,
                        accentColor: eventMeta.accent_color,
                        logoUrl: eventMeta.logo_url,
                        attendeeName: feedback.attendeeName!,
                        ticketCode: feedback.ticketCode!,
                        category: feedback.category || 'مشارك',
                        major: feedback.major,
                        qrToken: feedback.qrToken!,
                      })
                    }
                    className="mt-2 h-8 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('تحميل تذكرة الـ Walk-in PNG', 'Download Walk-in Pass PNG')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live Gate Attendance Feed */}
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <Clock className="w-4 h-4 text-emerald-400" />
                <span>{t('سجل آخر عمليات الدخول على البوابات', 'Recent Live Gate Scans')}</span>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular font-bold">
                {liveCounts.checkedIn} / {liveCounts.registered}
              </span>
            </div>
            {recentScans.length === 0 ? (
              <div className="text-xs text-slate-400 py-3 text-center">
                {t('لم يتم تسجيل دخول أي تذكرة بعد.', 'No check-ins recorded yet.')}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {recentScans.map((s) => (
                  <div
                    key={s.id}
                    className="px-3 py-2 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-white">{s.fullName}</span>{' '}
                      <span dir="ltr" className="inline-block font-mono text-[11px] text-slate-400">({s.ticketCode})</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-[11px] text-slate-400 font-sans tabular">
                        {s.gateName} • {new Date(s.scannedAt).toLocaleTimeString('ar-EG')}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUndoCheckin(s.id, s.ticketCode)}
                        disabled={undoLoadingId === s.id}
                        title={t('تراجع عن المسحة', 'Undo scan')}
                        className="h-7 px-2 rounded-lg bg-white/10 hover:bg-rose-500/20 text-[11px] font-bold text-slate-200 hover:text-rose-200 inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{t('تراجع', 'Undo')}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Forgot-Ticket Lookup + Walk-in Express Desk */}
        <section className="lg:col-span-5 space-y-5">
          {/* Forgot-Ticket Quick Search & Admit */}
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-extrabold">
                {t('بحث سريع للمسجلين (نسيان التذكرة)', 'Registered Attendee Lookup (Forgot Ticket)')}
              </h2>
            </div>
            <form onSubmit={handleLookup} className="flex gap-2">
              <input
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder={t('ابحث بالاسم أو الموبايل أو البريد أو الكود...', 'Name, phone, email, or code...')}
                className="flex-1 h-10 px-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shrink-0 disabled:opacity-60"
              >
                {lookupLoading ? t('بحث...', 'Searching...') : t('بحث', 'Find')}
              </button>
            </form>
            {lookupResults.length > 0 && (
              <div className="space-y-1.5 max-h-52 overflow-y-auto pt-1">
                {lookupResults.map((a) => (
                  <div
                    key={a.id}
                    className="p-2.5 rounded-xl bg-black/35 border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{a.fullName}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        <span dir="ltr" className="inline-block font-mono">{a.ticketCode}</span>
                        {a.phone ? (
                          <>
                            {' • '}
                            <span dir="ltr" className="inline-block">{a.phone}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    {a.checkedIn ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold shrink-0">
                        {t('حضر بالفعل', 'Checked In')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await submitToken(a.qrToken);
                          handleLookup();
                        }}
                        className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0"
                      >
                        {t('تأكيد الدخول', 'Admit')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-amber-400" />
              <h2 className="text-base font-extrabold">{t('تسجيل ودخول فوري على الباب (Walk-in)', 'Express Walk-in Registration')}</h2>
            </div>
            <p className="text-xs text-slate-400">
              {t('للضيوف غير المسجلين مسبقاً: يُصدر تذكرة مشفرة ويسجل الدخول فوراً على نفس البوابة.', 'Registers door guests, generates HMAC token, and admits them immediately.')}
            </p>

            <form onSubmit={handleWalkIn} className="space-y-3">
              <input
                value={walkName}
                onChange={(e) => setWalkName(e.target.value)}
                required
                placeholder={t('الاسم بالكامل *', 'Full Name *')}
                className="w-full h-11 px-3.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={walkPhone}
                  onChange={(e) => setWalkPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  dir="ltr"
                  className="w-full h-11 px-3.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white font-mono"
                />
                <input
                  type="email"
                  value={walkEmail}
                  onChange={(e) => setWalkEmail(e.target.value)}
                  placeholder="email@example.com"
                  dir="ltr"
                  className="w-full h-11 px-3.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={walkCategory}
                  onChange={(e) => setWalkCategory(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#131C31] border border-white/15 text-sm text-white"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  value={walkMajor}
                  onChange={(e) => setWalkMajor(e.target.value)}
                  placeholder={t('الكلية / التخصص (اختياري)', 'Major / Org (optional)')}
                  className="w-full h-11 px-3.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={walkVol}
                  onChange={(e) => setWalkVol(e.target.checked)}
                  className="rounded"
                />
                <span>{t('أرغب في التطوع والمشاركة في تنظيم الفعاليات القادمة', 'Interested in volunteering for upcoming events')}</span>
              </label>
              <button
                type="submit"
                disabled={walkLoading}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold disabled:opacity-60"
              >
                {walkLoading ? t('جاري التسجيل...', 'Admitting...') : t('تسجيل ودخول فوري', 'Register & Check In')}
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
