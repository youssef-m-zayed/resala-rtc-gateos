'use client';

import { use, useEffect, useState } from 'react';
import { CheckCircle2, ImagePlus, Mic, Save, UploadCloud } from 'lucide-react';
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

interface EventInfo {
  id: string;
  name: string;
  event_date: string;
  event_time?: string;
  venue: string;
  accent_color?: string;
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

  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [orgName, setOrgName] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [slidesUrl, setSlidesUrl] = useState('');
  const [techReq, setTechReq] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    fetch(`/api/speaker/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setError(d.error || 'Portal link invalid');
          return;
        }
        setSpeaker(d.speaker);
        setEv(d.event);
        setFullName(d.speaker.full_name || '');
        setTitle(d.speaker.title || '');
        setOrgName(d.speaker.organization_name || '');
        setBio(d.speaker.bio || '');
        setPhotoUrl(d.speaker.photo_url || '');
        setLinkedinUrl(d.speaker.linkedin_url || '');
        setSlidesUrl(d.speaker.slides_url || '');
        setTechReq(d.speaker.tech_requirements || '');
      })
      .catch(() => setError(t('تعذر تحميل بيانات المتحدث', 'Failed to load portal')))
      .finally(() => setLoading(false));
  }, [token, t]);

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

  const accent = ev?.accent_color || '#BE123C';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader eventName={ev?.name} accentColor={accent} />

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {loading ? (
          <div className="h-64 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        ) : error && !speaker ? (
          <div className="bg-white dark:bg-[#0B1120] border border-rose-200 rounded-2xl p-6 text-center text-sm font-bold text-rose-600">
            {error}
          </div>
        ) : (
          <>
            <section className="rounded-2xl bg-[#0B1120] text-white p-6 border border-white/10 space-y-2">
              <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Mic className="w-4 h-4" />
                <span>{t('بوابة المتحدثين الذاتية — تحديث الملف والعرض التقديمي', 'Speaker Self-Service Portal')}</span>
              </div>
              <h1 className="text-xl font-extrabold">{ev?.name}</h1>
              <p className="text-xs text-slate-300 tabular">
                {ev?.event_date} • <span dir="ltr" className="inline-block">{ev?.event_time || '10:00 AM'}</span> — {ev?.venue}
              </p>
            </section>

            <form
              onSubmit={handleSave}
              className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4 text-xs"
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
                    <UploadCloud className="w-3.5 h-3.5 text-[#BE123C]" />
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
