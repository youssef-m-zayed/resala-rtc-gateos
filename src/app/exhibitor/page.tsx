'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import {
  Building2,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  Languages,
  LogOut,
  Moon,
  QrCode,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface SponsorMeta {
  id: string;
  name: string;
  tier: string;
}

interface LeadRow {
  id: string;
  sponsor_id?: string | null;
  rating: number;
  interest_tags: string[];
  notes?: string | null;
  captured_by?: string | null;
  captured_at: string;
  attendees?: {
    full_name: string;
    ticket_code: string;
    primary_email?: string | null;
    primary_phone?: string | null;
    category?: string | null;
    major?: string | null;
  } | null;
  sponsors?: { name: string; tier: string } | null;
}

const PRESET_TAGS = ['ديمو منتج', 'شراكة أعمال', 'توظيف', 'عرض سعر', 'متابعة فورية'];

export default function ExhibitorScannerPage() {
  const router = useRouter();
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [loading, setLoading] = useState(true);
  const [eventMeta, setEventMeta] = useState<{ id: string; slug?: string; name: string; accent_color?: string } | null>(null);
  const [sponsors, setSponsors] = useState<SponsorMeta[]>([]);
  const [selectedSponsorId, setSelectedSponsorId] = useState('');
  const [role, setRole] = useState('');
  const [leads, setLeads] = useState<LeadRow[]>([]);

  const [qrInput, setQrInput] = useState('');
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  const loadLeads = useCallback(async (spId?: string) => {
    try {
      const qs = spId ? `?sponsorId=${encodeURIComponent(spId)}` : '';
      const res = await fetch(`/api/exhibitor/leads${qs}`, { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/login?next=/exhibitor');
        return;
      }
      if (res.ok) {
        const d = await res.json();
        setEventMeta(d.event || null);
        setSponsors(d.sponsors || []);
        setRole(d.role || '');
        if (d.activeSponsorId) setSelectedSponsorId(d.activeSponsorId);
        setLeads(d.leads || []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadLeads();

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    const sb = createClient(url, key, { auth: { persistSession: false } });
    const ch = sb
      .channel('exhibitor-leads-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exhibitor_leads' }, () => loadLeads(selectedSponsorId || undefined))
      .subscribe();

    return () => {
      sb.removeChannel(ch);
    };
  }, [loadLeads, selectedSponsorId]);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore stop error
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

  async function startCamera() {
    setCameraError('');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('exhibitor-qr-reader');
      scannerRef.current = instance;
      setCameraActive(true);
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded: string) => {
          setQrInput(decoded.trim());
          stopCamera();
        },
        () => {}
      );
    } catch (err: unknown) {
      setCameraActive(false);
      setCameraError(err instanceof Error ? err.message : t('تعذر فتح الكاميرا', 'Camera unavailable'));
    }
  }

  async function captureLead(e: React.FormEvent) {
    e.preventDefault();
    if (!qrInput.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/exhibitor/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: eventMeta?.id || '',
          sponsorId: selectedSponsorId || null,
          qrToken: qrInput.trim(),
          rating,
          interestTags: selectedTags,
          notes,
          sendWebhook: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error || t('تعذر حفظ العميل المحتمل', 'Failed to capture lead') });
        return;
      }
      const name = json.lead?.attendees?.full_name || qrInput;
      setFeedback({ ok: true, text: t(`تم حفظ العميل المحتمل (${name}) وإرساله لنظام المتابعة ✓`, `Lead captured for ${name} ✓`) });
      setQrInput('');
      setNotes('');
      setSelectedTags([]);
      setRating(5);
      loadLeads(selectedSponsorId);
    } finally {
      setSaving(false);
    }
  }

  async function deleteLead(id: string) {
    await fetch(`/api/exhibitor/leads?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadLeads(selectedSponsorId);
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scope: 'all' }) });
    window.location.href = '/login';
  }

  const accent = eventMeta?.accent_color || '#0071E3';
  const csvHref = `/api/exhibitor/leads?format=csv${selectedSponsorId ? `&sponsorId=${encodeURIComponent(selectedSponsorId)}` : ''}`;

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-[#000000] flex flex-col">
      <header className="h-14 bg-[#1D1D1F] text-white px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg font-extrabold text-xs flex items-center justify-center shrink-0" style={{ background: accent }}>
            GO
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm truncate">{t('بوابة العارضين والتقاط العملاء (Lead Scanner)', 'Exhibitor Booth Lead Scanner')}</div>
            <div className="text-[11px] text-slate-400 truncate">{eventMeta?.name || 'GateOS Exhibitor Hub'}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(role === 'super_admin' || role === 'event_admin') && (
            <Link href="/admin" className="h-9 px-3 rounded-lg bg-white/10 text-xs font-bold flex items-center">
              {t('لوحة الإدارة', 'Admin')}
            </Link>
          )}
          <button type="button" onClick={toggleLang} className="h-9 px-2.5 rounded-lg bg-white/10 text-xs font-bold flex items-center gap-1">
            <Languages className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button type="button" onClick={toggleTheme} aria-label="Toggle theme" className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center">
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button type="button" onClick={handleLogout} className="h-9 px-3 rounded-lg bg-white/10 hover:bg-rose-900 text-xs font-bold flex items-center">
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Capture Scanner */}
        <section className="lg:col-span-6 bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-base font-extrabold flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#0071E3]" />
              <span>{t('مسح QR الزائر وتسجيل الاهتمام', 'Scan Attendee Badge')}</span>
            </h1>
            {cameraActive ? (
              <button type="button" onClick={stopCamera} className="h-9 px-3 rounded-lg bg-rose-600 text-white text-xs font-bold flex items-center gap-1">
                <CameraOff className="w-3.5 h-3.5" />
                <span>{t('إيقاف', 'Stop')}</span>
              </button>
            ) : (
              <button type="button" onClick={startCamera} className="h-9 px-3 rounded-lg bg-[#1D1D1F] text-white text-xs font-bold flex items-center gap-1">
                <Camera className="w-3.5 h-3.5" />
                <span>{t('كاميرا QR', 'Scan Camera')}</span>
              </button>
            )}
          </div>

          {cameraActive && (
            <div className="p-2 rounded-xl bg-black">
              <div id="exhibitor-qr-reader" className="w-full max-w-xs mx-auto" />
            </div>
          )}
          {cameraError && <div className="text-xs text-amber-600 font-bold">{cameraError}</div>}

          <form onSubmit={captureLead} className="space-y-3 text-xs">
            {sponsors.length > 0 && role !== 'exhibitor' && (
              <div>
                <label className="block font-bold mb-1 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{t('العارض / الجناح (Booth)', 'Sponsor Booth')}</span>
                </label>
                <select
                  value={selectedSponsorId}
                  onChange={(e) => {
                    setSelectedSponsorId(e.target.value);
                    loadLeads(e.target.value);
                  }}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                >
                  <option value="">{t('جميع الأجنحة (General)', 'All Booths')}</option>
                  {sponsors.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.tier})</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-bold mb-1">{t('رمز تذكرة الزائر (QR Token أو كود التذكرة) *', 'Visitor QR Token or Ticket Code *')}</label>
              <input
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                required
                dir="ltr"
                placeholder="RTC1|... / GT-..."
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-sm"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">{t('تقييم جودة العميل المحتمل (1 - 5 نجوم)', 'Lead Interest Rating (1-5)')}</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className={`h-9 w-9 rounded-lg border flex items-center justify-center ${
                      n <= rating ? 'bg-amber-400/20 border-amber-400 text-amber-500' : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${n <= rating ? 'fill-amber-400 text-amber-500' : ''}`} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1">{t('اهتمامات الزائر', 'Interest Tags')}</label>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TAGS.map((tg) => {
                  const active = selectedTags.includes(tg);
                  return (
                    <button
                      key={tg}
                      type="button"
                      onClick={() =>
                        setSelectedTags((prev) =>
                          active ? prev.filter((x) => x !== tg) : [...prev, tg]
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg font-bold border ${
                        active ? 'bg-[#0071E3] border-[#0071E3] text-white' : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {tg}
                    </button>
                  );
                })}
              </div>
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('ملاحظات المحادثة أو المتابعة...', 'Booth conversation notes...')}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />

            {feedback && (
              <div
                data-testid={feedback.ok ? 'exhibitor-lead-saved' : 'exhibitor-lead-error'}
                className={`p-3 rounded-xl font-bold flex items-center gap-2 ${
                  feedback.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {feedback.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl text-white font-bold text-sm"
              style={{ background: accent }}
            >
              {saving ? t('جاري الحفظ...', 'Saving Lead...') : t('حفظ العميل المحتمل + إرسال Webhook', 'Save Lead & Trigger CRM')}
            </button>
          </form>
        </section>

        {/* Right: Leads List + CSV Export */}
        <section className="lg:col-span-6 bg-white dark:bg-[#1D1D1F] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold">{t('سجل العملاء المحتملين الملتقطين', 'Captured Booth Leads')}</h2>
              <div className="text-xs text-slate-500 font-sans tabular">{leads.length} {t('عميل محتمل', 'leads')}</div>
            </div>
            <a
              href={csvHref}
              className="h-9 px-3.5 rounded-xl bg-[#1D1D1F] dark:bg-[#0071E3] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('تصدير CSV', 'Export CSV')}</span>
            </a>
          </div>

          {loading ? (
            <div className="h-40 rounded-xl bg-slate-100 dark:bg-white/10 animate-pulse" />
          ) : leads.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
              {t('امسح بطاقة أول زائر عند جناحك ليظهر هنا.', 'Scan your first booth visitor badge to start collecting leads.')}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {leads.map((l) => (
                <div key={l.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{l.attendees?.full_name || 'Guest'}</span>
                      <span className="text-amber-500 font-sans tabular">{'★'.repeat(l.rating)}</span>
                    </div>
                    <div dir="ltr" className="text-[11px] text-slate-500 font-sans">
                      {l.attendees?.primary_phone || l.attendees?.primary_email || l.attendees?.ticket_code}
                    </div>
                    {l.interest_tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {l.interest_tags.map((tag) => (
                          <span key={tag} className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-[10px] font-bold">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {l.notes && <p className="text-[11px] text-slate-600 dark:text-slate-300">{l.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteLead(l.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
