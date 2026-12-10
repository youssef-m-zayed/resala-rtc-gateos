'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import {
  CalendarClock,
  Clock,
  Maximize2,
  Megaphone,
  MessageSquareHeart,
  QrCode,
  Radio,
  Sparkles,
  Users,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface Arrival {
  fullName: string;
  category: string;
  gateName: string;
  scannedAt: string;
}

interface AgendaSlot {
  id: string;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  hall: string;
  mc_name: string;
  live_status: 'upcoming' | 'live' | 'completed';
  speaker: {
    id: string;
    full_name: string;
    title: string;
    organization_name: string;
    photo_url: string | null;
  } | null;
}

interface SponsorItem {
  id: string;
  name: string;
  tier: string;
  logo_url: string | null;
}

interface ProjectorState {
  event: {
    id: string;
    slug?: string;
    name: string;
    event_date: string;
    event_time?: string;
    venue: string;
    accent_color?: string;
    logo_url?: string | null;
    live_announcement?: string;
    projector_show_counts?: boolean;
  } | null;
  showCounts: boolean;
  totalRegistered: number | null;
  totalCheckedIn: number | null;
  capacity: number | null;
  recentArrivals: Arrival[];
  currentAgenda: AgendaSlot | null;
  nextAgenda: AgendaSlot | null;
  sponsors: SponsorItem[];
  featuredQuestion: { id: string; attendee_name: string; question: string; upvotes: number } | null;
  claimUrl: string;
  claimQrDataUrl: string;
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
              totalCheckedIn:
                prev.showCounts && typeof prev.totalCheckedIn === 'number'
                  ? prev.totalCheckedIn + 1
                  : prev.totalCheckedIn,
              recentArrivals: [arrival, ...prev.recentArrivals].slice(0, 8),
            };
          });
          fetchState();
        })
        .on('broadcast', { event: 'checkin_undone' }, () => fetchState())
        .on('broadcast', { event: 'pr_updated' }, () => fetchState())
        .on('broadcast', { event: 'live_question_updated' }, () => fetchState())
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
  const showCounts = Boolean(state?.showCounts);
  const capacity = state?.capacity || 1000;
  const checkedIn = state?.totalCheckedIn || 0;
  const registered = state?.totalRegistered || 0;
  const pct = showCounts ? Math.min(100, Math.round((checkedIn / Math.max(1, capacity)) * 100)) : 0;
  const latest = state?.recentArrivals?.[0] || null;
  const announcement = ev?.live_announcement?.trim() || '';

  return (
    <main className="min-h-screen bg-[#070A12] text-white flex flex-col justify-between p-6 sm:p-10 gap-6">
      {/* Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex items-center gap-4">
          {ev?.logo_url ? (
            <img
              src={ev.logo_url}
              alt={ev.name}
              width={56}
              height={56}
              className="w-14 h-14 rounded-2xl bg-white p-1 object-cover"
            />
          ) : (
            <div
              className="w-14 h-14 rounded-2xl font-extrabold text-xl flex items-center justify-center"
              style={{ background: accent }}
            >
              RTC
            </div>
          )}
          <div>
            <div className="text-xs font-bold text-amber-400">
              {t('جمعية رسالة للأعمال الخيرية — نشاط RTC فرع المهندسين', 'Resala Charity Organization — RTC Mohandessin')}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
              {ev?.name || t('بوابة العرض اللحظي بالقاعة', 'Live Hall Display')}
            </h1>
            {ev?.event_date && (
              <p className="text-xs text-slate-400 mt-1 tabular">
                {ev.event_date}
                {ev.venue ? ` • ${ev.venue}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 flex items-center gap-2 text-xs font-bold">
            <Radio
              className={`w-4 h-4 ${realtimeStatus === 'live' ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`}
            />
            <span>{realtimeStatus === 'live' ? t('متصل لحظياً', 'Live Sync') : t('جاري الاتصال', 'Connecting')}</span>
          </div>
          <div className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/10 flex items-center gap-2 font-sans text-lg font-bold tabular">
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

      {/* Live Announcement Banner */}
      {announcement && (
        <div
          data-testid="projector-announcement"
          className="px-5 py-3.5 rounded-2xl border border-amber-400/40 bg-amber-500/10 flex items-center gap-3"
        >
          <Megaphone className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="text-sm sm:text-base font-extrabold text-amber-100">{announcement}</div>
        </div>
      )}

      {/* Main Content */}
      <section className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Instant Gate Welcome + Featured Stage Slot / Q&A */}
        <div className="lg:col-span-7 flex flex-col gap-5 justify-between">
          <div className="flex-1 bg-[#0B1120] border border-white/10 rounded-3xl p-8 sm:p-10 shadow-2xl flex flex-col justify-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 text-amber-300 text-xs font-bold self-start">
              <Sparkles className="w-4 h-4" />
              <span>{t('الترحيب الفوري ببوابة الدخول', 'Instant Gate Welcome')}</span>
            </div>

            {latest ? (
              <div className="space-y-3">
                <div className="text-lg text-slate-300 font-semibold">
                  {t('أهلاً وسهلاً بك في الفعالية', 'Welcome to the Event')}
                </div>
                <div className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                  {latest.fullName}
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span
                    className="px-4 py-1.5 rounded-xl text-sm font-bold text-white"
                    style={{ background: accent }}
                  >
                    {latest.category}
                  </span>
                  <span className="px-4 py-1.5 rounded-xl bg-white/10 text-sm font-semibold text-emerald-300">
                    {latest.gateName}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 py-4">
                <div className="text-3xl sm:text-4xl font-extrabold text-white">
                  {t('أهلاً بضيوف فعالية رسالة RTC', 'Welcome to Resala RTC')}
                </div>
                <p className="text-sm text-slate-400">
                  {t(
                    'سيظهر اسم كل مشارك فور مسح تذكرته على أي بوابة خلال لحظات.',
                    'Every checked-in attendee appears here in real time.'
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Featured Live Question if active */}
          {state?.featuredQuestion && (
            <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-3xl p-6 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-300">
                <span className="flex items-center gap-1.5">
                  <MessageSquareHeart className="w-4 h-4" />
                  {t('سؤال القاعة المختار للنقاش الآن', 'Featured Audience Question')}
                </span>
                <span className="tabular">▲ {state.featuredQuestion.upvotes}</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-white leading-relaxed">
                “{state.featuredQuestion.question}”
              </p>
              <div className="text-xs text-emerald-200/80">— {state.featuredQuestion.attendee_name}</div>
            </div>
          )}

          {/* Current & Next Agenda */}
          {(state?.currentAgenda || state?.nextAgenda) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {state.currentAgenda && (
                <div className="bg-[#0B1120] border border-rose-500/40 rounded-2xl p-5 space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold text-rose-400">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    <span>{t('الآن على المسرح', 'ON STAGE NOW')}</span>
                  </div>
                  <div className="text-base font-extrabold text-white leading-snug">
                    {state.currentAgenda.title}
                  </div>
                  {state.currentAgenda.speaker && (
                    <div className="text-xs text-amber-300 font-bold">
                      {state.currentAgenda.speaker.full_name} — {state.currentAgenda.speaker.title}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400 font-sans tabular">
                    {state.currentAgenda.start_time} - {state.currentAgenda.end_time}
                    {state.currentAgenda.hall ? ` • ${state.currentAgenda.hall}` : ''}
                  </div>
                </div>
              )}

              {state.nextAgenda && (
                <div className="bg-[#0B1120] border border-white/10 rounded-2xl p-5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-sky-400">
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>{t('الفقرة التالية', 'UP NEXT')}</span>
                  </div>
                  <div className="text-base font-extrabold text-white leading-snug">
                    {state.nextAgenda.title}
                  </div>
                  {state.nextAgenda.speaker && (
                    <div className="text-xs text-slate-300 font-semibold">
                      {state.nextAgenda.speaker.full_name}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400 font-sans tabular">
                    {state.nextAgenda.start_time} - {state.nextAgenda.end_time}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Claim QR + Optional Counts (hidden by default!) + Recent Arrivals */}
        <div className="lg:col-span-5 flex flex-col gap-5 justify-between">
          {/* Optional Counts Card: Strictly hidden when projector_show_counts is false */}
          {showCounts && (
            <div
              data-testid="projector-counts-card"
              className="bg-[#0B1120] border border-white/10 rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-300 flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  {t('الحضور الفعلي الآن', 'Live Gate Attendance')}
                </span>
                <span className="font-mono text-2xl font-extrabold text-emerald-400 tabular">
                  {pct}%
                </span>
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
                {t('إجمالي المسجلين:', 'Total Registered:')}{' '}
                <span className="text-white font-bold font-mono">{registered}</span>
              </div>
            </div>
          )}

          {/* Large Scan QR to Claim Ticket */}
          {state?.claimQrDataUrl && (
            <div className="bg-[#0B1120] border border-white/10 rounded-3xl p-6 flex items-center gap-5">
              <div className="bg-white p-2.5 rounded-2xl shrink-0">
                <img
                  src={state.claimQrDataUrl}
                  alt="Scan to claim your ticket"
                  width={132}
                  height={132}
                  className="w-32 h-32 block"
                />
              </div>
              <div className="space-y-2 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-400">
                  <QrCode className="w-4 h-4" />
                  <span>{t('نسيت تذكرتك؟', 'Need Your Ticket?')}</span>
                </div>
                <div className="text-base font-extrabold text-white leading-snug">
                  {t('امسح الكود لاستلام تذكرتك فوراً', 'Scan to claim your pass in seconds')}
                </div>
                <div dir="ltr" className="text-xs font-mono text-slate-400 break-all">
                  {state.claimUrl}
                </div>
              </div>
            </div>
          )}

          {/* Recent Arrivals Feed */}
          <div className="flex-1 bg-[#0B1120] border border-white/10 rounded-3xl p-6 space-y-3">
            <div className="text-xs font-bold text-slate-400">
              {t('أحدث الواصلين للقاعة', 'Recent Arrivals')}
            </div>
            <div className="space-y-2">
              {(state?.recentArrivals || []).slice(0, 5).map((item, idx) => (
                <div
                  key={`${item.fullName}-${item.scannedAt}-${idx}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/5 text-xs"
                >
                  <div className="font-bold truncate">{item.fullName}</div>
                  <div className="text-slate-400 font-sans shrink-0">{item.gateName}</div>
                </div>
              ))}
              {!(state?.recentArrivals?.length) && (
                <div className="text-xs text-slate-500 py-3 text-center">
                  {t('القاعة جاهزة لاستقبال الحضور', 'Hall ready for guests')}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Sponsors Strip + Clean Footer */}
      <footer className="space-y-3 border-t border-white/10 pt-4">
        {state?.sponsors && state.sponsors.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-4 pb-2">
            <span className="text-[11px] font-bold text-slate-400">
              {t('شركاء النجاح والرعاة:', 'Partners & Sponsors:')}
            </span>
            {state.sponsors.map((sp) => (
              <div
                key={sp.id}
                className="px-3.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 flex items-center gap-2 text-xs font-bold text-slate-100"
              >
                {sp.logo_url && (
                  <img
                    src={sp.logo_url}
                    alt={sp.name}
                    width={24}
                    height={24}
                    className="w-5 h-5 rounded object-contain bg-white p-0.5"
                  />
                )}
                <span>{sp.name}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t('منصة تنظيم فعاليات رسالة RTC — فرع المهندسين', 'Resala RTC Event Portal — Mohandessin')}</span>
          <div className="flex items-center gap-4">
            <Link href="/live" className="hover:text-white">
              <span dir="ltr" className="inline-block">/live</span>
            </Link>
            <Link href="/gate" className="hover:text-white">
              <span dir="ltr" className="inline-block">/gate</span>
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
