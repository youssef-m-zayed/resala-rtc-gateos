'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  MessageSquarePlus,
  Mic,
  Radio,
  Ticket,
  UserPlus,
  Users,
} from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface TierItem {
  id: string;
  name: string;
  description?: string | null;
  price_cents: number;
  currency: string;
  quota: number;
  sold_count: number;
}

interface ShowcasePayload {
  organization: { id?: string; slug?: string; name: string; logo_url?: string | null; accent_color?: string } | null;
  event: {
    id: string;
    slug?: string;
    name: string;
    event_date: string;
    event_time?: string;
    venue: string;
    capacity: number;
    accent_color?: string;
    logo_url?: string | null;
    allow_public_registration?: boolean;
    live_announcement?: string | null;
    networking_enabled?: boolean;
  } | null;
  speakers: Array<{
    id: string;
    full_name: string;
    title?: string | null;
    organization_name?: string | null;
    bio?: string | null;
    photo_url?: string | null;
    linkedin_url?: string | null;
  }>;
  agenda: Array<{
    id: string;
    title: string;
    description?: string | null;
    start_time: string;
    end_time: string;
    hall?: string | null;
    live_status: 'upcoming' | 'live' | 'completed';
    speakers?: { full_name: string; title?: string | null } | null;
  }>;
  sponsors: Array<{
    id: string;
    name: string;
    tier: string;
    logo_url?: string | null;
    website_url?: string | null;
  }>;
  tiers?: TierItem[];
  waitlistActive: boolean;
}

export function PublicEventLandingView({
  initialOrgSlug,
  initialEventSlug,
}: {
  initialOrgSlug?: string;
  initialEventSlug?: string;
}) {
  const { t } = usePreferences();
  const [data, setData] = useState<ShowcasePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0 });

  useEffect(() => {
    const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const evParam = initialEventSlug || sp?.get('event') || '';
    const orgParam = initialOrgSlug || sp?.get('org') || '';

    const q = new URLSearchParams();
    if (orgParam) q.set('org', orgParam);
    if (evParam) q.set('event', evParam);
    const qs = q.toString() ? `?${q.toString()}` : '';

    fetch(`/api/public/showcase${qs}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: ShowcasePayload) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [initialEventSlug, initialOrgSlug]);

  useEffect(() => {
    const evDate = data?.event?.event_date || '2026-12-20';
    const target = new Date(`${evDate}T10:00:00`).getTime();
    const update = () => {
      const diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      setCountdown({ days, hours, mins });
    };
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [data?.event?.event_date]);

  const ev = data?.event;
  const org = data?.organization;
  const accent = ev?.accent_color || org?.accent_color || '#BE123C';

  const qParams = new URLSearchParams();
  if (org?.slug || initialOrgSlug) qParams.set('org', String(org?.slug || initialOrgSlug));
  if (ev?.slug || initialEventSlug) qParams.set('event', String(ev?.slug || initialEventSlug));
  const eventQs = qParams.toString() ? `?${qParams.toString()}` : '';

  const tiers = data?.tiers || [];
  const hasPaidTiers = tiers.some((tr) => tr.price_cents > 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] dark:bg-[#070A12]">
      <PortalHeader
        eventName={ev?.name || org?.name || 'GateOS'}
        accentColor={accent}
        logoUrl={ev?.logo_url || org?.logo_url}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Hero Card */}
        <section className="bg-[#0B1120] text-white rounded-3xl p-7 sm:p-10 border border-white/10 shadow-xl space-y-6">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-5 w-48 bg-white/10 rounded" />
              <div className="h-10 w-80 bg-white/10 rounded" />
              <div className="h-12 w-full bg-white/10 rounded-xl" />
            </div>
          ) : !ev && initialOrgSlug ? (
            <div className="text-center py-8 space-y-3">
              <h1 className="text-2xl font-extrabold">{t('لم يتم العثور على الفعالية', 'Event Not Found')}</h1>
              <p className="text-xs text-slate-300">
                {t('تأكد من رابط المنظمة والفعالية أو تصفح المنصة الرئيسية.', 'Verify the organization and event URL or return to GateOS home.')}
              </p>
              <Link href="/" className="inline-flex h-10 px-5 rounded-xl bg-white/10 text-xs font-bold items-center">
                {t('العودة للرئيسية', 'Back Home')}
              </Link>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="flex items-center gap-3">
                    {ev?.logo_url || org?.logo_url ? (
                      <img
                        src={ev?.logo_url || org?.logo_url || ''}
                        alt={org?.name || ev?.name || 'Event'}
                        width={52}
                        height={52}
                        className="w-12 h-12 rounded-2xl bg-white p-1 object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-2xl font-extrabold text-base flex items-center justify-center shrink-0"
                        style={{ background: accent }}
                      >
                        GO
                      </div>
                    )}
                    <div className="text-xs font-bold text-amber-400">
                      {org?.name || 'GateOS Event Platform'}
                    </div>
                  </div>

                  <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                    {ev?.name || 'GateOS Event Showcase'}
                  </h1>

                  <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-300">
                    <span className="inline-flex items-center gap-1.5 tabular">
                      <Calendar className="w-4 h-4 text-amber-400" />
                      {ev?.event_date || '—'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular">
                      <Clock className="w-4 h-4 text-emerald-400" />
                      <span dir="ltr" className="inline-block">{ev?.event_time || '10:00 AM'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-rose-400" />
                      {ev?.venue || t('القاعة الرئيسية', 'Main Venue')}
                    </span>
                  </div>
                </div>

                {/* Live Countdown */}
                <div className="grid grid-cols-3 gap-2.5 bg-white/[0.05] border border-white/10 rounded-2xl p-3.5 text-center shrink-0">
                  {[
                    [countdown.days, t('يوم', 'Days')],
                    [countdown.hours, t('ساعة', 'Hrs')],
                    [countdown.mins, t('دقيقة', 'Min')],
                  ].map(([val, lbl]) => (
                    <div key={String(lbl)} className="px-3 py-1">
                      <div className="text-2xl font-extrabold font-sans tabular text-white">{val}</div>
                      <div className="text-[11px] text-slate-400 font-bold">{lbl}</div>
                    </div>
                  ))}
                </div>
              </div>

              {ev?.live_announcement && (
                <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-bold">
                  {ev.live_announcement}
                </div>
              )}

              {/* Public Action CTAs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                <Link
                  href={`/register${eventQs}`}
                  className="p-4 rounded-2xl text-white transition flex items-center gap-3 font-extrabold text-sm shadow-sm hover:opacity-95"
                  style={{ background: accent }}
                >
                  <UserPlus className="w-5 h-5 shrink-0" />
                  <div>
                    <div>
                      {data?.waitlistActive
                        ? t('سجّل بقائمة الانتظار', 'Join Waitlist')
                        : hasPaidTiers
                          ? t('احجز تذكرتك الآن', 'Get Tickets')
                          : t('سجّل الآن مجاناً', 'Register Now')}
                    </div>
                    <div className="text-[11px] font-normal opacity-90">{t('إصدار بطاقة الدخول', 'Instant Entry Pass')}</div>
                  </div>
                </Link>

                <Link
                  href={`/claim${eventQs}`}
                  className="p-4 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 transition flex items-center gap-3 font-extrabold text-sm"
                >
                  <Ticket className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <div>{t('استلم تذكرتك', 'Claim Ticket')}</div>
                    <div className="text-[11px] font-normal text-slate-300">{t('بالموبايل أو الإيميل', 'Phone or Email Lookup')}</div>
                  </div>
                </Link>

                <Link
                  href={`/verify${eventQs}`}
                  className="p-4 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 transition flex items-center gap-3 font-extrabold text-sm"
                >
                  <Award className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <div>{t('تحقق من شهادة', 'Verify Certificate')}</div>
                    <div className="text-[11px] font-normal text-slate-300">{t('التحقق والإضافة لـ LinkedIn', 'Official Registry')}</div>
                  </div>
                </Link>

                <Link
                  href={`/live${eventQs}`}
                  className="p-4 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 transition flex items-center gap-3 font-extrabold text-sm"
                >
                  <MessageSquarePlus className="w-5 h-5 text-sky-400 shrink-0" />
                  <div>
                    <div>{t('تفاعل القاعة والأسئلة', 'Live Q&A')}</div>
                    <div className="text-[11px] font-normal text-slate-300">{t('اسأل المتحدث مباشرة', 'Ask Speakers Live')}</div>
                  </div>
                </Link>
              </div>

              {ev?.networking_enabled && (
                <div className="pt-1">
                  <Link
                    href={`/network${eventQs}`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-100"
                  >
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>{t('تصفح دليل التشبيك والتعارف الاختياري بين المشاركين', 'Explore Attendee Networking Directory')}</span>
                  </Link>
                </div>
              )}
            </>
          )}
        </section>

        {/* Ticket Tiers Showcase (When Configured) */}
        {tiers.length > 0 && (
          <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Ticket className="w-5 h-5 text-[#BE123C]" />
              <span>{t('فئات التذاكر والباقات المتاحة', 'Available Ticket Tiers')}</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {tiers.map((tier) => {
                const remaining = Math.max(0, tier.quota - tier.sold_count);
                const priceLabel =
                  tier.price_cents === 0
                    ? t('مجاناً', 'Free')
                    : `${(tier.price_cents / 100).toLocaleString()} ${tier.currency}`;
                return (
                  <div
                    key={tier.id}
                    className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white">{tier.name}</span>
                        <span className="font-extrabold text-sm font-sans tabular" style={{ color: accent }}>
                          {priceLabel}
                        </span>
                      </div>
                      {tier.description && <p className="text-xs text-slate-500 dark:text-slate-400">{tier.description}</p>}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
                      <span className="text-slate-500 font-sans tabular">
                        {t('المتبقي:', 'Remaining:')} {remaining}
                      </span>
                      <Link
                        href={`/register${eventQs}${eventQs ? '&' : '?'}tier=${encodeURIComponent(tier.id)}`}
                        className="px-3.5 py-1.5 rounded-xl text-white font-bold"
                        style={{ background: accent }}
                      >
                        {t('اختر الباقة', 'Select Tier')}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Agenda + Speakers Showcase */}
        {(data?.agenda?.length || 0) > 0 && (
          <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#BE123C]" />
              <span>{t('جدول الفعالية والأجندة', 'Event Agenda & Schedule')}</span>
            </h2>
            <div className="space-y-3">
              {data!.agenda.map((slot) => (
                <div
                  key={slot.id}
                  className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                    slot.live_status === 'live'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-400'
                      : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="px-2.5 py-0.5 rounded-lg bg-[#0B1120] text-white text-xs font-bold tabular">
                        {slot.start_time} - {slot.end_time}
                      </span>
                      {slot.live_status === 'live' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                          <Radio className="w-3 h-3 animate-pulse" />
                          {t('الآن على المسرح', 'Live Now')}
                        </span>
                      )}
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">{slot.title}</span>
                    </div>
                    {(slot.speakers?.full_name || slot.hall) && (
                      <div className="text-xs text-slate-500">
                        {[slot.speakers?.full_name, slot.hall].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {(data?.speakers?.length || 0) > 0 && (
          <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Mic className="w-5 h-5 text-[#BE123C]" />
              <span>{t('المتحدثون وضيوف الشرف', 'Featured Speakers & Guests')}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data!.speakers.map((sp) => (
                <div key={sp.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex items-center gap-3">
                    {sp.photo_url ? (
                      <img src={sp.photo_url} alt={sp.full_name} className="w-14 h-14 rounded-full object-cover border border-slate-200 shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#0B1120] text-white font-extrabold flex items-center justify-center shrink-0">
                        {sp.full_name.slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate">{sp.full_name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {[sp.title, sp.organization_name].filter(Boolean).join(' • ')}
                      </div>
                    </div>
                  </div>
                  {sp.bio && <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">{sp.bio}</p>}
                  {sp.linkedin_url && (
                    <a
                      href={sp.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#0A66C2] inline-flex items-center gap-1 hover:underline"
                    >
                      <span>LinkedIn</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {(data?.sponsors?.length || 0) > 0 && (
          <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-extrabold text-slate-600 dark:text-slate-300">
              {t('الرعاة وشركاء النجاح', 'Sponsors & Community Partners')}
            </h2>
            <div className="flex flex-wrap items-center gap-4">
              {data!.sponsors.map((sn) => (
                <div key={sn.id} className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center gap-2.5 text-xs font-bold">
                  {sn.logo_url && <img src={sn.logo_url} alt={sn.name} className="h-6 w-6 object-contain rounded" />}
                  <span>{sn.name}</span>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 font-sans">
                    {sn.tier}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-white/10 py-5 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>{org?.name || 'GateOS'} • {t('مدعوم بمنصة GateOS لإدارة الفعاليات', 'Powered by GateOS SaaS')}</span>
          <Link href="/signup" className="inline-flex items-center gap-1.5 font-bold text-[#BE123C] hover:underline">
            <Building2 className="w-3.5 h-3.5" />
            <span>{t('أنشئ منصة منظمتك مجاناً', 'Launch Your Organization on GateOS')}</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
