'use client';

import { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  Activity,
  Bot,
  CheckCircle2,
  Database,
  Lock,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

type PlaygroundTab = 'pass' | 'scanner' | 'bus';

function playDemoTone(kind: 'ok' | 'dup' | 'bad', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'bad' ? 'sawtooth' : kind === 'dup' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kind === 'ok' ? 980 : kind === 'dup' ? 460 : 210, now);
    if (kind === 'ok') osc.frequency.exponentialRampToValueAtTime(1380, now + 0.11);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    setTimeout(() => ctx.close().catch(() => {}), 300);
  } catch {
    // Audio playback optional
  }
}

export function HeroInteractivePlayground({
  eventName,
  eventDate,
  accent,
}: {
  eventName: string;
  eventDate: string;
  accent: string;
}) {
  const { t } = usePreferences();
  const [tab, setTab] = useState<PlaygroundTab>('pass');
  const [passTheme, setPassTheme] = useState<'obsidian' | 'ivory'>('obsidian');
  const [muted, setMuted] = useState(false);

  // Scanner simulator state
  const [scanResult, setScanResult] = useState<'idle' | 'ok' | 'dup' | 'bad'>('ok');
  const [scanCount, setScanCount] = useState(418);
  const [scanNonce, setScanNonce] = useState(0);

  // Event Bus simulator state
  const [busRunning, setBusRunning] = useState(false);
  const [busStep, setBusStep] = useState(3);

  // 3D Tilt springs for Digital Wallet Pass
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 220, damping: 24 });
  const sy = useSpring(my, { stiffness: 220, damping: 24 });
  const rotateX = useTransform(sy, [-0.5, 0.5], [10, -10]);
  const rotateY = useTransform(sx, [-0.5, 0.5], [-12, 12]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  }

  function resetTilt() {
    mx.set(0);
    my.set(0);
  }

  function triggerScan(kind: 'ok' | 'dup' | 'bad') {
    setScanResult(kind);
    setScanNonce((n) => n + 1);
    if (kind === 'ok') setScanCount((c) => c + 1);
    playDemoTone(kind, muted);
  }

  function triggerBusSimulation() {
    if (busRunning) return;
    setBusRunning(true);
    setBusStep(0);
    setTimeout(() => setBusStep(1), 220);
    setTimeout(() => setBusStep(2), 480);
    setTimeout(() => {
      setBusStep(3);
      setBusRunning(false);
    }, 820);
  }

  const tabs: Array<{ id: PlaygroundTab; label: string; icon: typeof QrCode }> = [
    { id: 'pass', label: t('تذكرة Wallet 3D', '3D Wallet Pass'), icon: Sparkles },
    { id: 'scanner', label: t('ماسح البوابة', 'Gate Scanner'), icon: QrCode },
    { id: 'bus', label: t('محرك Event Bus', 'Event Bus'), icon: Workflow },
  ];

  return (
    <div className="w-full max-w-full rounded-2xl bg-[#090B10]/95 backdrop-blur-xl text-white border border-white/[0.1] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden">
      {/* Studio Top Bar */}
      <div className="px-3 sm:px-4 py-3 border-b border-white/[0.08] bg-white/[0.02] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 shrink-0" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 shrink-0" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 shrink-0" />
          <span dir="ltr" className="ms-2 font-mono text-[11px] text-slate-400 truncate">
            sandbox.gateos.live
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/[0.06] max-w-full">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hero-playground-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="absolute inset-0 rounded-lg bg-white/[0.12] border border-white/[0.1]"
                  />
                )}
                <Icon className="w-3 h-3 relative z-10" style={active ? { color: accent } : undefined} />
                <span className="relative z-10 whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Stage Body */}
      <div className="p-5 sm:p-6 min-h-[340px] flex flex-col justify-between">
        {tab === 'pass' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">
                {t('حرّك المؤشر فوق البطاقة لمعاينة العمق الثلاثي الأبعاد', 'Move cursor across pass to inspect 3D parallax')}
              </span>
              <button
                type="button"
                onClick={() => setPassTheme((p) => (p === 'obsidian' ? 'ivory' : 'obsidian'))}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] font-bold text-slate-200"
              >
                {passTheme === 'obsidian' ? t('مظهر Titanium', 'Titanium Finish') : t('مظهر Obsidian', 'Obsidian Finish')}
              </button>
            </div>

            <div className="flex justify-center py-2" style={{ perspective: 1000 }}>
              <motion.div
                ref={cardRef}
                onPointerMove={handlePointerMove}
                onPointerLeave={resetTilt}
                style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
                className={`w-full max-w-md rounded-2xl p-5 border transition-colors duration-300 shadow-2xl relative overflow-hidden cursor-grab active:cursor-grabbing ${
                  passTheme === 'obsidian'
                    ? 'bg-gradient-to-br from-[#161925] via-[#0E1018] to-[#08090D] border-white/[0.14] text-white'
                    : 'bg-gradient-to-br from-[#FAF9F5] via-[#F2F0E8] to-[#E6E2D6] border-slate-300 text-slate-900'
                }`}
              >
                <div
                  className="h-1.5 w-full absolute top-0 inset-x-0"
                  style={{ background: accent }}
                />

                <div className="flex items-start justify-between gap-3 pt-1">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-6 h-6 rounded-md text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                        style={{ background: accent }}
                      >
                        GO
                      </span>
                      <span
                        dir="ltr"
                        className={`font-mono text-[10px] font-bold uppercase ${
                          passTheme === 'obsidian' ? 'text-emerald-400' : 'text-emerald-700'
                        }`}
                      >
                        HMAC-SHA256 VERIFIED
                      </span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold leading-snug pt-1" dir="ltr">{eventName}</h3>
                    <div
                      className={`text-[11px] font-mono tabular ${
                        passTheme === 'obsidian' ? 'text-slate-400' : 'text-slate-600'
                      }`}
                      dir="ltr"
                    >
                      {eventDate} • VIP ALL-ACCESS
                    </div>
                  </div>

                  {/* Crisp Geometric QR Emblem */}
                  <div className="p-2 rounded-xl bg-white text-slate-950 border border-slate-200 shrink-0 shadow-sm">
                    <QrCode className="w-12 h-12 text-[#090B10]" />
                  </div>
                </div>

                <div
                  className={`mt-5 pt-3.5 border-t flex items-center justify-between text-xs ${
                    passTheme === 'obsidian' ? 'border-white/[0.08]' : 'border-slate-300'
                  }`}
                >
                  <div>
                    <div className={`text-[10px] ${passTheme === 'obsidian' ? 'text-slate-400' : 'text-slate-500'}`}>
                      {t('حامل البطاقة', 'Pass Holder')}
                    </div>
                    <div className="font-bold">Youssef M. Zayed</div>
                  </div>
                  <div className="text-end">
                    <div className={`text-[10px] ${passTheme === 'obsidian' ? 'text-slate-400' : 'text-slate-500'}`}>
                      {t('كود الدخول', 'Ticket Code')}
                    </div>
                    <div dir="ltr" className="font-mono font-bold tabular" style={{ color: accent }}>
                      GT-9042-VIP
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <div className="font-mono font-bold text-white tabular">840x460 PNG</div>
                <div className="text-slate-400">{t('تذكرة عالية الدقة', 'High-DPI Boarding Pass')}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <div className="font-mono font-bold text-emerald-400 tabular">Wallet + .ICS</div>
                <div className="text-slate-400">{t('تصدير تقويم ومحفظة', 'Calendar & Pass Sync')}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <div className="font-mono font-bold text-amber-300 tabular">Zero Spoof</div>
                <div className="text-slate-400">{t('توقيع تشفيري موثق', 'Timing-Safe HMAC')}</div>
              </div>
            </div>
          </div>
        )}

        {tab === 'scanner' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {t('تجربة مسح البوابة اللحظي (Anti-Passback)', 'Atomic Gate Anti-Passback Simulator')}
              </span>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label="Toggle scanner audio"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
              <div className="sm:col-span-5 rounded-2xl bg-[#07080D] border border-white/[0.08] p-4 flex flex-col items-center justify-center relative overflow-hidden">
                <QrCode className="w-20 h-20 text-slate-200 opacity-90" />
                <motion.div
                  key={scanNonce}
                  initial={{ y: -42, opacity: 0.9 }}
                  animate={{ y: 42, opacity: 0.25 }}
                  transition={{ duration: 0.75, repeat: Infinity, repeatType: 'reverse' }}
                  className="absolute inset-x-4 h-0.5 shadow-[0_0_12px_2px_rgba(225,29,72,0.8)]"
                  style={{ background: accent }}
                />
                <span dir="ltr" className="mt-3 font-mono text-[10px] text-slate-400 tabular">
                  MAIN GATE A • {scanCount} IN
                </span>
              </div>

              <div className="sm:col-span-7 flex flex-col justify-between gap-2.5">
                <div
                  className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                    scanResult === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : scanResult === 'dup'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1.5">
                      {scanResult === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : scanResult === 'dup' ? (
                        <ShieldAlert className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Lock className="w-4 h-4 text-rose-400" />
                      )}
                      {scanResult === 'ok'
                        ? t('200 OK — دخول مُعتمد', '200 OK — Entry Authorized')
                        : scanResult === 'dup'
                          ? t('409 Duplicate — تم الدخول مسبقاً', '409 Anti-Passback Blocked')
                          : t('403 Forged — توقيع QR مزيف', '403 Invalid HMAC Signature')}
                    </span>
                    <span dir="ltr" className="font-mono text-[10px] opacity-80 tabular">
                      14ms
                    </span>
                  </div>
                  <p className="text-[11px] opacity-85 leading-relaxed">
                    {scanResult === 'ok'
                      ? t('تم التحقق من التوقيع وتسجيل الدخول ذرياً وبث الترحيب على شاشة البروجكتور.', 'Verified HMAC-SHA256 signature & broadcast live projector welcome.')
                      : scanResult === 'dup'
                        ? t('محاولة استخدام مكررة للتذكرة: دخل سابقاً من بوابة VIP الساعة 09:42 AM.', 'Duplicate scan rejected atomically: first entered Gate VIP at 09:42 AM.')
                        : t('رفض فوري لتذكرة غير موقّعة مع تسجيل المحاولة في سجل الأمان.', 'Cryptographic mismatch rejected immediately and logged to audit trail.')}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => triggerScan('ok')}
                    className="h-9 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300"
                  >
                    {t('دخول سليم', 'Valid 200')}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerScan('dup')}
                    className="h-9 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300"
                  >
                    {t('مكرر 409', 'Duplicate')}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerScan('bad')}
                    className="h-9 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300"
                  >
                    {t('مزيف 403', 'Forged')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'bus' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-sky-400" />
                {t('محرك Event Bus و Outbox المشفر', 'Transactional Outbox & Connector Pipeline')}
              </span>
              <button
                type="button"
                onClick={triggerBusSimulation}
                disabled={busRunning}
                className="px-3 py-1.5 rounded-xl text-white text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-60"
                style={{ background: accent }}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{busRunning ? t('جاري البث...', 'Dispatching...') : t('إطلاق حدث تجريبي', 'Fire Event')}</span>
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                {
                  step: 1,
                  icon: Zap,
                  title: '1. Domain Event Emitted: order.paid',
                  meta: 'PostgreSQL RLS • domain_events (idempotent)',
                  status: busStep >= 1 ? 'QUEUED • 3ms' : 'WAITING',
                  color: 'text-amber-300',
                },
                {
                  step: 2,
                  icon: Lock,
                  title: '2. Filter & Decrypt Vault (AES-256-GCM)',
                  meta: 'Condition: tier = VIP All-Access • 3 rules matched',
                  status: busStep >= 2 ? 'MATCHED • 6ms' : 'IDLE',
                  color: 'text-sky-300',
                },
                {
                  step: 3,
                  icon: Bot,
                  title: '3. Fan-Out: Telegram + Notion DB + HMAC Webhook',
                  meta: 'Retry Queue & Dead-Letter Inspector Ready',
                  status: busStep >= 3 ? '200 OK • 24ms' : 'PENDING',
                  color: 'text-emerald-300',
                },
              ].map((node) => {
                const Icon = node.icon;
                const lit = busStep >= node.step;
                return (
                  <div
                    key={node.step}
                    className={`p-3 rounded-xl border transition flex items-center justify-between gap-3 ${
                      lit
                        ? 'bg-white/[0.06] border-white/[0.14]'
                        : 'bg-white/[0.02] border-white/[0.05] opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0">
                        <Icon className={`w-4 h-4 ${lit ? node.color : 'text-slate-400'}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate" dir="ltr">
                          {node.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate" dir="ltr">
                          {node.meta}
                        </div>
                      </div>
                    </div>
                    <span
                      dir="ltr"
                      className={`px-2 py-0.5 rounded-md bg-black/40 font-mono text-[10px] font-bold shrink-0 tabular ${
                        lit ? node.color : 'text-slate-500'
                      }`}
                    >
                      {node.status}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span className="flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" /> Notion + Google Sheets
              </span>
              <span className="flex items-center gap-1.5">
                <Webhook className="w-3.5 h-3.5" /> Signed Webhooks
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Dead-Letter Safe
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
