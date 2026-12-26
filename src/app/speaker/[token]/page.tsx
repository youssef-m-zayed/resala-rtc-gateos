'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { CalendarClock, CheckCircle2, ImagePlus, MessageSquare, Mic, Radio, Save, UploadCloud } from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface SpeakerData {
  id: string;
  full_name: string;
  title?: string | null;
  organization_name?: string | null;
  bio?: string | null;
  photo_url?: string | null;
  linkedin_url?: string | null;
  slides_url?: string | null;
  tech_requirements?: string | null;
  status: string;
}

interface AgendaSlot {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  hall?: string | null;
  mc_name?: string | null;
  live_status: 'upcoming' | 'live' | 'completed';
}

interface LiveQuestion {
  id: string;
  attendee_name: string;
  question: string;
  upvotes: number;
  status: string;
}

interface EventInfo {
  id: string;
  name: string;
  event_date: string;
  event_time?: string;
  venue: string;
  accent_color?: string;
  live_announcement?: string | null;
}

export default function SpeakerSelfServicePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const { t } = usePreferences();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [speaker, setSpeaker] = useState<SpeakerData | null>(null);
  const [ev, setEv] = useState<EventInfo | null>(null);
  const [agenda, setAgenda] = useState<AgendaSlot[]>([]);
  const [liveQuestions, setLiveQuestions] = useState<LiveQuestion[]>([]);

  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [orgName, setOrgName] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [slidesUrl, setSlidesUrl] = useState('');
  const [techReq, setTechReq] = useState('');
  const [saving, setSaving] = useState(false);
  const [arriving, setArriving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const loadPortal = useCallback((initial = false) => {
    fetch(`/api/speaker/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setError(d.error || 'Portal link invalid');
          return;
        }
        setSpeaker(d.speaker);
        setEv(d.event);
        setAgenda(d.agenda || []);
        setLiveQuestions(d.liveQuestions || []);
        if (initial) {
          setFullName(d.speaker.full_name || '');
          setTitle(d.speaker.title || '');
          setOrgName(d.speaker.organization_name || '');
          setBio(d.speaker.bio || '');
          setPhotoUrl(d.speaker.photo_url || '');
          setLinkedinUrl(d.speaker.linkedin_url || '');
          setSlidesUrl(d.speaker.slides_url || '');
          setTechReq(d.speaker.tech_requirements || '');
        }
      })
      .catch(() => setError(t('تعذر تحميل بيانات المتحدث', 'Failed to load portal')))
      .finally(() => setLoading(false));
  }, [token, t]);

  useEffect(() => {
    loadPortal(true);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    const sb = createClient(url, key, { auth: { persistSession: false } });
    const ch = sb
      .channel(`speaker-live-${token}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agenda_items' }, () => loadPortal(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_questions' }, () => loadPortal(false))
      .subscribe();

    return () => {
      sb.removeChannel(ch);
    };
  }, [loadPortal, token]);

  async function handleMarkArrived() {
    setArriving(true);
    setSavedMsg('');
    try {
      const res = await fetch(`/api/speaker/${encodeURIComponent(token)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_arrived' }),
      });
      const d = await res.json();
      if (res.ok) {
        setSpeaker(d.speaker);
        setSavedMsg(t('تم إبلاغ فريق الـ PR وغرفة العمليات بوصولك ✓', 'Backstage & PR notified of your arrival ✓'));
      }
    } finally {
      setArriving(false);
    }
  }

  function handlePhotoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await fetch(`/api/speaker/${encodeURIComponent(token)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          title,
          organization_name: orgName,
          bio,
          photo_url: photoUrl,
          linkedin_url: linkedinUrl,
          slides_url: slidesUrl,
          tech_requirements: techReq,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        setSpeaker(d.speaker);
        setSavedMsg(t('تم حفظ ملفك الشخصي وملفات العرض بنجاح ✓', 'Profile & presentation saved ✓'));
      } else {
        setError(d.error || 'Update failed');
      }
    } finally {
      setSaving(false);
    }
  }

  const accent = ev?.accent_color || '#0071E3';

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F7] dark:bg-[#000000]">
      <PortalHeader eventName={ev?.name} accentColor={accent} />

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {loading ? (
          <div className="h-64 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        ) : error && !speaker ? (
          <div className="bg-white dark:bg-[#1D1D1F] border border-rose-200 rounded-2xl p-6 text-center text-sm font-bold text-rose-600">
            {error}
          </div>
        ) : (
          <>
            <section className="rounded-2xl bg-[#1D1D1F] text-white p-6 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <Mic className="w-4 h-4" />
                  <span>{t('بوابة المتحدثين الذاتية — متصلة بالمسرح وغرفة العمليات', 'Speaker Self-Service Portal — Stage & Ops Connected')}</span>
                </div>
                <button
                  type="button"
                  disabled={arriving}
                  onClick={handleMarkArrived}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                    speaker?.status === 'arrived'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#0071E3] hover:bg-[#005BB5] text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {speaker?.status === 'arrived'
                      ? t('تم تأكيد وصولك للقاعة ✓', 'Arrived at Venue ✓')
                      : arriving
                        ? t('جاري الإبلاغ...', 'Notifying...')
                        : t('أؤكد وصولي للقاعة الآن', 'Notify Backstage I Arrived')}
                  </span>
                </button>
              </div>
              <h1 className="text-xl font-extrabold">{ev?.name}</h1>
              <p className="text-xs text-slate-300 tabular">
                {ev?.event_date} • <span dir="ltr" className="inline-block">{ev?.event_time || '10:00 AM'}</span> — {ev?.venue}
              </p>
              {ev?.live_announcement && (
                <div className="p-2.5 rounded-xl bg-white/10 text-[11px] font-bold flex items-center gap-2">
                  <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{ev.live_announcement}</span>
                </div>
              )}
            </section>

            {/* Assigned Stage Schedule & Live Stage Q&A */}
            {(agenda.length > 0 || liveQuestions.length > 0) && (
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-4 space-y-2.5">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4 text-[#0071E3]" />
                    <span>{t('فقراتك في الأجندة', 'Your Stage Schedule')}</span>
                  </div>
                  {agenda.length === 0 ? (
                    <p className="text-slate-400">{t('لم يتم ربط فقرة زمنية بك بعد.', 'No agenda slot linked yet.')}</p>
                  ) : (
                    agenda.map((slot) => (
                      <div key={slot.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{slot.title}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              slot.live_status === 'live'
                                ? 'bg-rose-600 text-white animate-pulse'
                                : slot.live_status === 'completed'
                                  ? 'bg-emerald-500/15 text-emerald-700'
                                  : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {slot.live_status === 'live'
                              ? t('الآن على المسرح LIVE', 'LIVE NOW')
                              : slot.live_status === 'completed'
                                ? t('منتهية', 'Done')
                                : t('قادمة', 'Upcoming')}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                          {slot.start_time} - {slot.end_time} {slot.hall ? `• ${slot.hall}` : ''}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="font-extrabold flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4 text-emerald-600" />
                      <span>{t('أسئلة الجمهور المباشرة (/live)', 'Live Audience Questions')}</span>
                    </div>
                    <Link href="/live" className="text-[11px] font-bold text-[#0071E3] hover:underline">
                      /live
                    </Link>
                  </div>
                  {liveQuestions.length === 0 ? (
                    <p className="text-slate-400">{t('ستظهر أسئلة القاعة المعتمدة هنا فور إرسالها.', 'Approved audience questions appear here live.')}</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {liveQuestions.map((q) => (
                        <div key={q.id} className="p-2 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
                          <div className="font-bold">{q.question}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {q.attendee_name} · ▲ {q.upvotes}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            <form
              onSubmit={handleSave}
              className="bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">{t('الاسم بالكامل', 'Full Name')}</label>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('المسمى الوظيفي', 'Title')}</label>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('الجهة / الشركة', 'Organization')}</label>
                  <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">LinkedIn URL</label>
                  <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} dir="ltr" placeholder="https://linkedin.com/in/..." className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">{t('نبذة مختصرة (Bio)', 'Speaker Bio')}</label>
                <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              </div>

              <div className="space-y-2">
                <label className="block font-bold">{t('الصورة الشخصية (للبانر والموقع)', 'Profile Photo')}</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="h-10 px-4 rounded-xl bg-slate-100 dark:bg-white/10 font-bold flex items-center gap-2 cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>{t('رفع صورة', 'Upload Photo')}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handlePhotoFile} />
                  </label>
                  <input value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} dir="ltr" placeholder="https://..." className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                  {photoUrl && <img src={photoUrl} alt={fullName} className="w-11 h-11 rounded-full object-cover border border-slate-200" />}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold mb-1 flex items-center gap-1">
                    <UploadCloud className="w-3.5 h-3.5 text-[#0071E3]" />
                    <span>{t('رابط العرض التقديمي (Slides URL)', 'Presentation Slides URL')}</span>
                  </label>
                  <input value={slidesUrl} onChange={(e) => setSlidesUrl(e.target.value)} dir="ltr" placeholder="https://drive.google.com/..." className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('متطلبات تقنية على المسرح', 'Technical Needs')}</label>
                  <input value={techReq} onChange={(e) => setTechReq(e.target.value)} placeholder="HDMI / Pointer / Audio..." className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                </div>
              </div>

              {savedMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 text-emerald-700 font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full h-11 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2"
                style={{ background: accent }}
              >
                <Save className="w-4 h-4" />
                <span>{saving ? t('جاري الحفظ...', 'Saving...') : t('حفظ وتأكيد الجاهزية', 'Save & Confirm Readiness')}</span>
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
