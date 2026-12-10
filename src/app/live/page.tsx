'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import {
  CheckCircle2,
  MessageSquareHeart,
  Radio,
  Send,
  Sparkles,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface LiveQuestion {
  id: string;
  attendee_name: string;
  question: string;
  upvotes: number;
  status: 'pending' | 'approved' | 'featured' | 'answered';
  created_at: string;
}

interface LivePayload {
  event: {
    id: string;
    slug?: string;
    name: string;
    event_date: string;
    event_time?: string;
    venue: string;
    accent_color?: string;
    live_announcement?: string;
  } | null;
  currentAgenda: {
    title: string;
    start_time: string;
    end_time: string;
    speakers?: { full_name: string } | null;
  } | null;
  questions: LiveQuestion[];
  canModerate: boolean;
}

function LiveHallContent() {
  const { t } = usePreferences();
  const searchParams = useSearchParams();
  const eventRef = searchParams.get('event') || '';

  const [data, setData] = useState<LivePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [question, setQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});
  const [modMode, setModMode] = useState(false);

  const loadLive = useCallback(
    async (all = modMode) => {
      try {
        const qs = new URLSearchParams();
        if (eventRef) qs.set('event', eventRef);
        if (all) qs.set('includeAll', '1');
        const res = await fetch(`/api/public/live?${qs.toString()}`, { cache: 'no-store' });
        if (res.ok) {
          const json = (await res.json()) as LivePayload;
          setData(json);
          if (json.canModerate && !all) {
            // Auto-fetch pending queue cleanly for authorized moderators
            const modRes = await fetch(
              `/api/public/live?${new URLSearchParams({ ...(eventRef ? { event: eventRef } : {}), includeAll: '1' }).toString()}`,
              { cache: 'no-store' }
            );
            if (modRes.ok) {
              setData(await modRes.json());
              setModMode(true);
            }
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [eventRef, modMode]
  );

  useEffect(() => {
    loadLive();
    const timer = setInterval(() => loadLive(), 15_000);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    let cleanup = () => {};
    if (url && key) {
      const sb = createClient(url, key, { auth: { persistSession: false } });
      const ch = sb
        .channel('gateos-live')
        .on('broadcast', { event: 'live_question_updated' }, () => loadLive())
        .on('broadcast', { event: 'pr_updated' }, () => loadLive())
        .subscribe();
      cleanup = () => {
        sb.removeChannel(ch);
      };
    }
    return () => {
      clearInterval(timer);
      cleanup();
    };
  }, [loadLive]);

  async function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/public/live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ask',
          eventId: data?.event?.id,
          attendeeName: name,
          question,
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        setError(out.error || t('تعذر إرسال السؤال', 'Failed to submit question'));
        return;
      }
      setQuestion('');
      setNotice(
        data?.canModerate
          ? t('تم إرسال السؤال إلى قائمة المراجعة ✓', 'Question submitted ✓')
          : t('تم استلام سؤالك! سيظهر في القاعة فور مراجعته من منسق الجلسة ✓', 'Question received! It will appear once approved by the session moderator ✓')
      );
      loadLive();
    } finally {
      setSubmitting(false);
    }
  }

  async function upvoteQuestion(id: string) {
    if (votedIds[id]) return;
    setVotedIds((prev) => ({ ...prev, [id]: true }));
    await fetch('/api/public/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upvote', questionId: id }),
    });
    loadLive();
  }

  async function moderate(id: string, status: LiveQuestion['status']) {
    await fetch('/api/public/live', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    loadLive(true);
  }

  async function removeQuestion(id: string) {
    await fetch(`/api/public/live?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadLive(true);
  }

  const ev = data?.event;
  const accent = ev?.accent_color || '#BE123C';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader eventName={ev?.name} accentColor={accent} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <section className="rounded-2xl bg-[#0B1120] text-white p-6 border border-white/10 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-400">
              <Radio className="w-4 h-4 animate-pulse" />
              <span>{t('منصة تفاعل القاعة والأسئلة الحية (Q&A)', 'Live Hall Audience Q&A')}</span>
            </div>
            {data?.canModerate && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                {t('وضع الإشراف والموافقة مفعّل', 'Moderator Mode Active')}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">{ev?.name || t('التفاعل الحي مع القاعة', 'Live Audience Q&A')}</h1>
          {data?.currentAgenda && (
            <div className="text-xs text-slate-300">
              {t('الفقرة الحالية:', 'Current Session:')}{' '}
              <strong className="text-white">{data.currentAgenda.title}</strong>
            </div>
          )}
          {ev?.live_announcement && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-100 text-xs font-bold">
              {ev.live_announcement}
            </div>
          )}
        </section>

        {/* Submit Question Form */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-[#BE123C]" />
            <span>{t('أرسل سؤالك للمتحدث على المسرح', 'Ask the Speaker On Stage')}</span>
          </h2>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-200 text-xs font-bold">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
              {notice}
            </div>
          )}

          <form onSubmit={submitQuestion} className="space-y-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder={t('اسمك *', 'Your Name *')}
              className="w-full h-11 px-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
            />
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              required
              placeholder={t('اكتب سؤالك باختصار ووضوح...', 'Write a concise question for the speaker...')}
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 rounded-xl text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
              style={{ background: accent }}
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? t('جاري الإرسال...', 'Sending...') : t('إرسال السؤال', 'Submit Question')}</span>
            </button>
          </form>
        </section>

        {/* Questions Feed */}
        <section className="space-y-3">
          <div className="text-xs font-extrabold text-slate-500">
            {t('الأسئلة المطروحة والتصويت للأهم', 'Audience Questions & Upvotes')} ({data?.questions.length || 0})
          </div>

          {loading ? (
            <div className="h-32 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
          ) : !(data?.questions?.length) ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#0B1120] border border-dashed border-slate-200 dark:border-white/10 text-center text-xs text-slate-500">
              {t('لا توجد أسئلة معتمدة بعد — كن أول من يسأل!', 'No approved questions yet — be the first to ask!')}
            </div>
          ) : (
            data.questions.map((q) => (
              <div
                key={q.id}
                data-testid={`live-question-${q.id}`}
                className={`p-5 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  q.status === 'featured'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500'
                    : q.status === 'pending'
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-700'
                      : 'bg-white dark:bg-[#0B1120] border-slate-200 dark:border-white/10'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">{q.attendee_name}</span>
                    {q.status === 'featured' && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        {t('معروض الآن على البروجكتور', 'On Projector')}
                      </span>
                    )}
                    {q.status === 'pending' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                        {t('بانتظار الموافقة', 'Pending Review')}
                      </span>
                    )}
                    {q.status === 'answered' && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {t('تمت الإجابة', 'Answered')}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                    {q.question}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => upvoteQuestion(q.id)}
                    disabled={Boolean(votedIds[q.id])}
                    className={`h-9 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 font-sans tabular ${
                      votedIds[q.id]
                        ? 'bg-[#BE123C] border-[#BE123C] text-white'
                        : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/15 hover:border-[#BE123C]'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{q.upvotes}</span>
                  </button>

                  {data.canModerate && (
                    <>
                      {q.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => moderate(q.id, 'approved')}
                          className="h-9 px-3 rounded-xl bg-sky-600 text-white text-xs font-bold"
                        >
                          {t('موافقة', 'Approve')}
                        </button>
                      )}
                      {q.status !== 'featured' && (
                        <button
                          type="button"
                          onClick={() => moderate(q.id, 'featured')}
                          className="h-9 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                        >
                          {t('عرض بالبروجكتور', 'Feature')}
                        </button>
                      )}
                      {q.status !== 'answered' && (
                        <button
                          type="button"
                          onClick={() => moderate(q.id, 'answered')}
                          className="h-9 px-3 rounded-xl bg-slate-200 dark:bg-white/10 text-xs font-bold"
                        >
                          {t('تمت الإجابة', 'Answered')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeQuestion(q.id)}
                        className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  );
}

export default function LiveHallPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] dark:bg-[#070A12]">
          <div className="w-80 h-48 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        </div>
      }
    >
      <LiveHallContent />
    </Suspense>
  );
}
