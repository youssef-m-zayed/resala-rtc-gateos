'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { Maximize2, Radio, Users, Clock, Sparkles } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface Arrival {
  fullName: string;
  category: string;
  gateName: string;
  scannedAt: string;
}

interface ProjectorState {
  event: {
    id: string;
    name: string;
    event_date: string;
    event_time?: string;
    venue: string;
    capacity: number;
    accent_color?: string;
    logo_url?: string | null;
  } | null;
  totalRegistered: number;
  totalCheckedIn: number;
  recentArrivals: Arrival[];
}

export default function ProjectorWallPage() {
  const { t } = usePreferences();
  const [state, setState] = useState<ProjectorState | null>(null);
  const [clock, setClock] = useState('');
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live'>('connecting');

  const fetchState = useCallback(async () => {
    try {
      const evParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('event') || ''
          : '';
      const qs = evParam ? `?event=${encodeURIComponent(evParam)}` : '';
      const res = await fetch(`/api/projector/state${qs}`, { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as ProjectorState;
        setState(json);
      }
    } catch {
      // Retry next cycle
    }
  }, []);

  useEffect(() => {
    fetchState();
    const poll = setInterval(fetchState, 15_000);

    const tick = () =>
      setClock(
        new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    tick();
    const clockTimer = setInterval(tick, 1000);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    let cleanupRealtime = () => {};
    if (url && key) {
      const sb = createClient(url, key, { auth: { persistSession: false } });
      const channel = sb
        .channel('gateos-live')
        .on('broadcast', { event: 'checkin' }, (msg) => {
          const arrival = msg.payload as Arrival;
          setState((prev) => {
            if (!prev) return prev;
            const exists = prev.recentArrivals.some(
              (a) => a.fullName === arrival.fullName && a.scannedAt === arrival.scannedAt
            );
            if (exists) return prev;
            return {
              ...prev,
              totalCheckedIn: prev.totalCheckedIn + 1,
              recentArrivals: [arrival, ...prev.recentArrivals].slice(0, 8),
            };
          });
          fetchState();
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') setRealtimeStatus('live');
        });

      cleanupRealtime = () => {
        sb.removeChannel(channel);
      };
    }

    return () => {
      clearInterval(poll);
      clearInterval(clockTimer);
      cleanupRealtime();
    };
  }, [fetchState]);

  const ev = state?.event;
  const accent = ev?.accent_color || '#BE123C';
  const capacity = ev?.capacity || 1000;
  const checkedIn = state?.totalCheckedIn || 0;
  const registered = state?.totalRegistered || 0;
  const pct = Math.min(100, Math.round((checkedIn / Math.max(1, capacity)) * 100));
  const latest = state?.recentArrivals?.[0] || null;

  return (
    <main className="min-h-screen bg-[#070A12] text-white flex flex-col justify-between p-6 sm:p-10">
      {/* Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex items-center gap-4">
          {ev?.logo_url ? (
            <img src={ev.logo_url} alt={ev.name} width={56} height={56} className="w-14 h-14 rounded-2xl bg-white p-1 object-cover" />
          ) : (
            <div className="w-14 h-14 rounded-2xl font-extrabold text-xl flex items-center justify-center" style={{ background: accent }}>
              RTC
            </div>
          )}
          <div>
            <div className="text-xs font-bold text-amber-400">
              {t('جمعية رسالة للأعمال الخيرية — نشاط RTC فرع المهندسين', 'Resala Charity Organization — RTC Mohandessin')}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
              {ev?.name || t('بوابة العرض اللحظي للبروجكتور', 'Live Event Projector Wall')}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {ev?.event_date} • {ev?.venue}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 flex items-center gap-2 text-xs font-bold">
            <Radio className={`w-4 h-4 ${realtimeStatus === 'live' ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
            <span>{realtimeStatus === 'live' ? 'Supabase Realtime LIVE' : t('متصل لحظياً', 'Live Sync')}</span>
          </div>
          <div className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/10 flex items-center gap-2 font-mono text-lg font-bold tabular" dir="ltr">
            <Clock className="w-4 h-4 text-slate-400" />
            <span>{clock || '--:--:--'}</span>
          </div>
          <button
            type="button"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            aria-label="Fullscreen"
            className="h-10 w-10 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center hover:bg-white/15"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Center Spotlight Welcome */}
      <section className="my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 bg-[#0B1120] border border-white/10 rounded-3xl p-8 sm:p-12 shadow-2xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 text-amber-300 text-xs font-bold">
            <Sparkles className="w-4 h-4" />
            <span>{t('الترحيب الفوري ببوابة الدخول', 'Instant Gate Welcome')}</span>
          </div>

          {latest ? (
            <div className="space-y-3">
              <div className="text-lg text-slate-300 font-semibold">
                {t('أهلاً وسهلاً بك في الفعالية', 'Welcome to the Event')}
              </div>
              <div className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
                {latest.fullName}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <span className="px-4 py-1.5 rounded-xl text-sm font-bold text-white" style={{ background: accent }}>
                  {latest.category}
                </span>
                <span className="px-4 py-1.5 rounded-xl bg-white/10 text-sm font-mono text-emerald-300">
                  {latest.gateName}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-2 py-6">
              <div className="text-3xl sm:text-4xl font-extrabold text-white">
                {t('في انتظار وصول أول المشاركين...', 'Awaiting first gate check-in...')}
              </div>
              <p className="text-sm text-slate-400">
                {t('سيظهر اسم كل مشارك فور مسح التذكرة من أي بوابة خلال أقل من ثانية.', 'Every checked-in attendee will appear here live in real time.')}
              </p>
            </div>
          )}
        </div>

        {/* Live Metrics + Recent Ticker */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#0B1120] border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-300 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" />
                {t('الحضور الفعلي الآن', 'Live Gate Attendance')}
              </span>
              <span className="font-mono text-2xl font-extrabold text-emerald-400 tabular">{pct}%</span>
            </div>
            <div className="text-5xl font-extrabold font-mono tabular">
              {checkedIn}{' '}
              <span className="text-xl text-slate-400 font-semibold">/ {capacity}</span>
            </div>
            <div className="h-3 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, background: accent }}
              />
            </div>
            <div className="text-xs text-slate-400 tabular">
              {t('إجمالي المسجلين:', 'Total Registered:')} <span className="text-white font-bold font-mono">{registered}</span>
            </div>
          </div>

          <div className="bg-[#0B1120] border border-white/10 rounded-3xl p-6 space-y-3">
            <div className="text-xs font-bold text-slate-400">{t('أحدث الواصلين', 'Recent Arrivals')}</div>
            <div className="space-y-2">
              {(state?.recentArrivals || []).slice(0, 5).map((item, idx) => (
                <div
                  key={`${item.fullName}-${item.scannedAt}-${idx}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/5 text-xs"
                >
                  <div className="font-bold truncate">{item.fullName}</div>
                  <div className="text-slate-400 font-mono shrink-0 tabular">
                    {item.gateName}
                  </div>
                </div>
              ))}
              {!(state?.recentArrivals?.length) && (
                <div className="text-xs text-slate-500 py-3 text-center">{t('لا يوجد حضور بعد', 'No arrivals yet')}</div>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="flex items-center justify-between text-xs text-slate-500 border-t border-white/10 pt-4">
        <span>GateOS Enterprise Cloud • Realtime Broadcast</span>
        <div className="flex items-center gap-4">
          <Link href="/gate" className="hover:text-white">/gate</Link>
          <Link href="/admin" className="hover:text-white">/admin</Link>
        </div>
      </footer>
    </main>
  );
}
