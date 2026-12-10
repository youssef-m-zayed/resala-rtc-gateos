'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CalendarClock,
  Check,
  Copy,
  Download,
  Megaphone,
  Mic,
  Plus,
  Radio,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { StudioSkeleton } from '@/components/ui/StudioPrimitives';
import { downloadLanyardBadgePng, downloadSpeakerBannerPng } from '@/lib/canvas-assets';

interface PrSpeaker {
  id: string;
  full_name: string;
  title?: string | null;
  organization_name?: string | null;
  bio?: string | null;
  photo_url?: string | null;
  linkedin_url?: string | null;
  private_phone?: string | null;
  private_email?: string | null;
  assigned_pr_name?: string | null;
  status: 'invited' | 'confirmed' | 'slides_received' | 'arrived' | 'completed';
  slides_url?: string | null;
  tech_requirements?: string | null;
  self_service_token: string;
}

interface PrAgendaItem {
  id: string;
  speaker_id?: string | null;
  title: string;
  description?: string | null;
  start_time: string;
  end_time: string;
  hall?: string | null;
  mc_name?: string | null;
  live_status: 'upcoming' | 'live' | 'completed';
  speakers?: { full_name: string; title?: string | null } | null;
}

interface PrSponsor {
  id: string;
  name: string;
  tier: 'platinum' | 'gold' | 'partner' | 'media';
  logo_url?: string | null;
  website_url?: string | null;
}

interface PrEventMeta {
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
  social_share_template?: string;
}

export function PrSpeakersAgendaTab({ eventId }: { eventId?: string }) {
  const { t } = usePreferences();
  const [loading, setLoading] = useState(true);
  const [ev, setEv] = useState<PrEventMeta | null>(null);
  const [speakers, setSpeakers] = useState<PrSpeaker[]>([]);
  const [agenda, setAgenda] = useState<PrAgendaItem[]>([]);
  const [sponsors, setSponsors] = useState<PrSponsor[]>([]);
  const [attribution, setAttribution] = useState<Array<{ source: string; count: number }>>([]);
  const [notice, setNotice] = useState('');
  const [copiedToken, setCopiedToken] = useState('');

  // Broadcast & Projector visibility
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [showCounts, setShowCounts] = useState(false);

  // Add Speaker form
  const [spName, setSpName] = useState('');
  const [spTitle, setSpTitle] = useState('');
  const [spOrg, setSpOrg] = useState('');
  const [spPr, setSpPr] = useState('');
  const [spPhone, setSpPhone] = useState('');
  const [spEmail, setSpEmail] = useState('');
  const [spTech, setSpTech] = useState('');

  // Add Agenda form
  const [agTitle, setAgTitle] = useState('');
  const [agStart, setAgStart] = useState('10:30');
  const [agEnd, setAgEnd] = useState('11:15');
  const [agHall, setAgHall] = useState('القاعة الرئيسية');
  const [agMc, setAgMc] = useState('');
  const [agSpeakerId, setAgSpeakerId] = useState('');

  // Add Sponsor form
  const [snName, setSnName] = useState('');
  const [snTier, setSnTier] = useState<'platinum' | 'gold' | 'partner' | 'media'>('partner');
  const [snLogo, setSnLogo] = useState('');

  const loadPr = useCallback(async () => {
    try {
      const qs = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
      const res = await fetch(`/api/admin/pr${qs}`, { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setEv(d.event);
        setSpeakers(d.speakers || []);
        setAgenda(d.agenda || []);
        setSponsors(d.sponsors || []);
        setAttribution(d.prAttribution || []);
        if (d.event) {
          setLiveAnnouncement(d.event.live_announcement || '');
          setShowCounts(Boolean(d.event.projector_show_counts));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadPr();
  }, [loadPr]);

  async function saveBroadcastSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!ev) return;
    const res = await fetch('/api/admin/pr', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'event_broadcast',
        eventId: ev.id,
        liveAnnouncement,
        projectorShowCounts: showCounts,
      }),
    });
    if (res.ok) {
      setNotice(t('تم تحديث البروجكتور والإعلان الحي ✓', 'Updated live projector settings ✓'));
      loadPr();
    }
  }

  async function handleAddSpeaker(e: React.FormEvent) {
    e.preventDefault();
    if (!ev || !spName.trim()) return;
    const res = await fetch('/api/admin/pr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'speaker',
        eventId: ev.id,
        fullName: spName,
        title: spTitle,
        organizationName: spOrg,
        assignedPrName: spPr,
        privatePhone: spPhone,
        privateEmail: spEmail,
        techRequirements: spTech,
      }),
    });
    if (res.ok) {
      setSpName('');
      setSpTitle('');
      setSpOrg('');
      setSpPr('');
      setSpPhone('');
      setSpEmail('');
      setSpTech('');
      setNotice(t('تمت إضافة المتحدث وإنشاء رابطه الذاتي ✓', 'Speaker added with self-service portal ✓'));
      loadPr();
    }
  }

  async function handleAddAgenda(e: React.FormEvent) {
    e.preventDefault();
    if (!ev || !agTitle.trim()) return;
    const res = await fetch('/api/admin/pr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'agenda',
        eventId: ev.id,
        title: agTitle,
        startTime: agStart,
        endTime: agEnd,
        hall: agHall,
        mcName: agMc,
        speakerId: agSpeakerId || null,
      }),
    });
    if (res.ok) {
      setAgTitle('');
      setAgMc('');
      loadPr();
    }
  }

  async function handleAgendaStatus(id: string, liveStatus: 'upcoming' | 'live' | 'completed') {
    if (!ev) return;
    await fetch('/api/admin/pr', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'agenda_status', eventId: ev.id, id, liveStatus }),
    });
    loadPr();
  }

  async function handleSpeakerStatus(id: string, status: string) {
    if (!ev) return;
    await fetch('/api/admin/pr', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'speaker_status', eventId: ev.id, id, status }),
    });
    loadPr();
  }

  async function handleAddSponsor(e: React.FormEvent) {
    e.preventDefault();
    if (!ev || !snName.trim()) return;
    const res = await fetch('/api/admin/pr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'sponsor',
        eventId: ev.id,
        name: snName,
        tier: snTier,
        logoUrl: snLogo || null,
      }),
    });
    if (res.ok) {
      setSnName('');
      setSnLogo('');
      loadPr();
    }
  }

  async function handleDelete(kind: 'speaker' | 'agenda' | 'sponsor', id: string) {
    await fetch(`/api/admin/pr?kind=${kind}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadPr();
  }

  if (loading) {
    return <StudioSkeleton rows={3} />;
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
          {notice}
        </div>
      )}

      {/* Live Projector Broadcast + Privacy Controls */}
      <form
        onSubmit={saveBroadcastSettings}
        className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Megaphone className="w-4 h-4 text-[#BE123C]" />
            <span>{t('بث الإعلان الحي والتحكم في شاشة البروجكتور', 'Live Projector Broadcast & Visibility')}</span>
          </div>
          <label className="flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={showCounts}
              onChange={(e) => setShowCounts(e.target.checked)}
            />
            <span>{t('إظهار أعداد الحضور على البروجكتور (مخفية افتراضياً)', 'Show attendance counts on Projector')}</span>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={liveAnnouncement}
            onChange={(e) => setLiveAnnouncement(e.target.value)}
            placeholder={t('رسالة عاجلة تظهر على شاشة القاعة... (مثال: استراحة الغداء تبدأ الساعة 2 ظهراً)', 'Live hall announcement banner...')}
            className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <button
            type="submit"
            className="h-10 px-5 rounded-xl bg-[#BE123C] text-white font-bold shrink-0"
          >
            {t('حفظ وبث على البروجكتور', 'Save & Broadcast')}
          </button>
        </div>
      </form>

      {/* Speakers CRM + Banners + VIP Badges */}
      <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Mic className="w-4 h-4 text-[#BE123C]" />
          <span>{t('إدارة المتحدثين والعلاقات العامة (Speakers CRM & Badges)', 'Speakers & PR Operations')}</span>
        </div>

        <form onSubmit={handleAddSpeaker} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
          <input
            required
            value={spName}
            onChange={(e) => setSpName(e.target.value)}
            placeholder={t('اسم المتحدث / الضيف *', 'Speaker Name *')}
            className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            value={spTitle}
            onChange={(e) => setSpTitle(e.target.value)}
            placeholder={t('المسمى الوظيفي', 'Title / Role')}
            className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            value={spOrg}
            onChange={(e) => setSpOrg(e.target.value)}
            placeholder={t('الشركة / الجهة', 'Company / Org')}
            className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            value={spPr}
            onChange={(e) => setSpPr(e.target.value)}
            placeholder={t('مسؤول الـ PR المتابع', 'Assigned PR Lead')}
            className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            value={spPhone}
            onChange={(e) => setSpPhone(e.target.value)}
            placeholder="010xxxxxxxx (Private)"
            dir="ltr"
            className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
          />
          <input
            type="email"
            value={spEmail}
            onChange={(e) => setSpEmail(e.target.value)}
            placeholder="speaker@email.com (Private)"
            dir="ltr"
            className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans"
          />
          <input
            value={spTech}
            onChange={(e) => setSpTech(e.target.value)}
            placeholder={t('المتطلبات التقنية (HDMI / Mic)', 'Tech Needs')}
            className="h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <button type="submit" className="h-9 px-4 rounded-lg bg-[#BE123C] text-white font-bold flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" />
            <span>{t('إضافة متحدث', 'Add Speaker')}</span>
          </button>
        </form>

        <div className="space-y-2.5">
          {speakers.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              {t('لا يوجد متحدثون مضافون بعد.', 'No speakers added yet.')}
            </div>
          ) : (
            speakers.map((s) => {
              const speakerPortalUrl =
                typeof window !== 'undefined'
                  ? `${window.location.origin}/speaker/${s.self_service_token}`
                  : `/speaker/${s.self_service_token}`;
              const linkedSession = agenda.find((a) => a.speaker_id === s.id);
              return (
                <div
                  key={s.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{s.full_name}</span>
                      {s.assigned_pr_name && (
                        <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-[10px]">
                          PR: {s.assigned_pr_name}
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500">
                      {[s.title, s.organization_name].filter(Boolean).join(' • ') || t('لم تُحدد الوظيفة', 'No title set')}
                    </div>
                    {s.slides_url && (
                      <div className="text-[11px] text-emerald-600 font-bold" dir="ltr">
                        Slides Ready ✓
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <select
                      value={s.status}
                      onChange={(e) => handleSpeakerStatus(s.id, e.target.value)}
                      className="h-8 px-2 rounded-lg bg-white dark:bg-[#131C31] border border-slate-200 dark:border-white/10 font-bold"
                    >
                      <option value="invited">{t('مدعو', 'Invited')}</option>
                      <option value="confirmed">{t('مؤكد', 'Confirmed')}</option>
                      <option value="slides_received">{t('استلام Slides', 'Slides Received')}</option>
                      <option value="arrived">{t('وصل القاعة', 'Arrived')}</option>
                      <option value="completed">{t('انهى فقرته', 'Completed')}</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(speakerPortalUrl);
                        setCopiedToken(s.id);
                        setTimeout(() => setCopiedToken(''), 1800);
                      }}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 font-bold flex items-center gap-1"
                    >
                      {copiedToken === s.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{t('رابط المتحدث', 'Portal Link')}</span>
                    </button>

                    {ev && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            downloadSpeakerBannerPng({
                              eventName: ev.name,
                              eventDate: ev.event_date,
                              venue: ev.venue,
                              accentColor: ev.accent_color,
                              logoUrl: ev.logo_url,
                              speakerName: s.full_name,
                              speakerTitle: s.title || undefined,
                              speakerOrg: s.organization_name || undefined,
                              sessionTitle: linkedSession?.title,
                              photoUrl: s.photo_url,
                            })
                          }
                          className="h-8 px-2.5 rounded-lg bg-[#0B1120] text-white font-bold flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          <span>{t('بانر 1080×1080', 'Banner PNG')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadLanyardBadgePng(
                              {
                                eventName: ev.name,
                                eventDate: ev.event_date,
                                venue: ev.venue,
                                accentColor: ev.accent_color,
                                logoUrl: ev.logo_url,
                                personName: s.full_name,
                                roleLabel: s.title || t('متحدث رسمي', 'Guest Speaker'),
                                zoneOrOrg: s.organization_name || '',
                                badgeType: 'SPEAKER / VIP',
                              },
                              'vip-badge'
                            )
                          }
                          className="h-8 px-2.5 rounded-lg bg-[#BE123C] text-white font-bold flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>{t('بادج VIP', 'VIP Badge')}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete('speaker', s.id)}
                      className="h-8 w-8 rounded-lg border border-rose-200 text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Agenda & Run-of-Show + Sponsors + PR Attribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <CalendarClock className="w-4 h-4 text-[#BE123C]" />
            <span>{t('الأجندة والتحكم المباشر في المسرح (Run of Show)', 'Agenda & Live Stage Control')}</span>
          </div>

          <form onSubmit={handleAddAgenda} className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <input
              required
              value={agTitle}
              onChange={(e) => setAgTitle(e.target.value)}
              placeholder={t('عنوان الفقرة *', 'Session Title *')}
              className="col-span-2 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <input
              required
              value={agStart}
              onChange={(e) => setAgStart(e.target.value)}
              dir="ltr"
              placeholder="10:30"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
            />
            <input
              required
              value={agEnd}
              onChange={(e) => setAgEnd(e.target.value)}
              dir="ltr"
              placeholder="11:15"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
            />
            <select
              value={agSpeakerId}
              onChange={(e) => setAgSpeakerId(e.target.value)}
              className="col-span-2 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10"
            >
              <option value="">{t('بدون متحدث محدد', 'No linked speaker')}</option>
              {speakers.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </select>
            <input
              value={agHall}
              onChange={(e) => setAgHall(e.target.value)}
              placeholder={t('القاعة', 'Hall')}
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <button type="submit" className="h-9 px-3 rounded-lg bg-[#0B1120] text-white font-bold">
              {t('إضافة فقرة', 'Add Slot')}
            </button>
          </form>

          <div className="space-y-2">
            {agenda.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">{t('لا توجد فقرات مسجلة بالأجندة بعد.', 'No agenda slots yet.')}</div>
            ) : (
              agenda.map((item) => (
                <div key={item.id} className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold flex items-center gap-2">
                      <span dir="ltr" className="font-sans tabular text-[#BE123C]">{item.start_time} - {item.end_time}</span>
                      <span>{item.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {[item.speakers?.full_name, item.hall, item.mc_name ? `MC: ${item.mc_name}` : null].filter(Boolean).join(' • ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAgendaStatus(item.id, 'live')}
                      className={`h-7 px-2.5 rounded-lg font-bold flex items-center gap-1 ${
                        item.live_status === 'live'
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Radio className="w-3 h-3" />
                      <span>{t('الآن على المسرح', 'Live')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAgendaStatus(item.id, 'completed')}
                      className={`h-7 px-2.5 rounded-lg font-bold ${
                        item.live_status === 'completed'
                          ? 'bg-slate-700 text-white'
                          : 'border border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {t('منتهية', 'Done')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('agenda', item.id)}
                      className="h-7 w-7 rounded-lg border border-rose-200 text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="lg:col-span-5 space-y-5">
          {/* Sponsors */}
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3 text-xs">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <Award className="w-4 h-4 text-amber-500" />
              <span>{t('الرعاة والشركاء (Sponsors)', 'Sponsors & Partners')}</span>
            </div>
            <form onSubmit={handleAddSponsor} className="grid grid-cols-3 gap-2">
              <input
                required
                value={snName}
                onChange={(e) => setSnName(e.target.value)}
                placeholder={t('اسم الراعي *', 'Sponsor Name *')}
                className="col-span-2 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <select
                value={snTier}
                onChange={(e) => setSnTier(e.target.value as 'platinum' | 'gold' | 'partner' | 'media')}
                className="h-9 px-2 rounded-lg bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10 font-bold"
              >
                <option value="platinum">Platinum</option>
                <option value="gold">Gold</option>
                <option value="partner">Partner</option>
                <option value="media">Media</option>
              </select>
              <input
                value={snLogo}
                onChange={(e) => setSnLogo(e.target.value)}
                placeholder="Logo URL (optional)"
                dir="ltr"
                className="col-span-2 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <button type="submit" className="h-9 px-3 rounded-lg bg-[#BE123C] text-white font-bold">
                {t('إضافة', 'Add')}
              </button>
            </form>

            <div className="space-y-1.5">
              {sponsors.map((sp) => (
                <div key={sp.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold">{sp.name}</span>{' '}
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">{sp.tier}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete('sponsor', sp.id)}
                    className="h-7 w-7 rounded-lg border border-rose-200 text-rose-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* PR Referral Attribution */}
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-2.5 text-xs">
            <div className="font-extrabold text-sm">
              {t('تتبع حملات التسويق وروابط الـ PR', 'PR & Referral Link Attribution')}{' '}
              (<span dir="ltr" className="inline-block font-mono text-[11px]">?ref=</span>)
            </div>
            <div className="space-y-1.5">
              {attribution.map((row) => (
                <div key={row.source} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 tabular">
                  <span dir="ltr" className="font-mono font-bold">{row.source}</span>
                  <span className="font-bold">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
