'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Printer, Star } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface ReportPayload {
  generatedAt: string;
  organization: { name: string; logo_url?: string | null; accent_color?: string } | null;
  event: {
    id: string;
    name: string;
    event_date: string;
    event_time?: string;
    venue: string;
    capacity: number;
    accent_color?: string;
    logo_url?: string | null;
  };
  summary: {
    totalRegistered: number;
    ticketsSent: number;
    totalCheckedIn: number;
    attendanceRate: number;
    capacityOccupancy: number;
    certsValid: number;
    certsRevoked: number;
    volunteersCount: number;
    speakersCount: number;
    sponsorsCount: number;
    liveQuestionsCount: number;
  };
  peakHours: Array<{ hour: string; count: number }>;
  gateBreakdown: Array<{ gate: string; count: number }>;
  prPerformance: Array<{ source: string; registered: number; checkedIn: number }>;
  feedback: {
    responsesCount: number;
    averageRating: number | null;
    starDistribution: Array<{ stars: number; count: number }>;
    recentComments: Array<{ name: string; score: number; notes: string }>;
  };
  budget: {
    plannedTotal: number;
    actualTotal: number;
    paidTotal: number;
    remaining: number;
    items: Array<{ id: string; category: string; item_name: string; vendor_name?: string | null; planned_amount: number; actual_amount: number; status: string }>;
  };
  incidents: {
    total: number;
    resolved: number;
    open: number;
    critical: number;
  };
  tasks: { total: number; done: number };
  teamShifts: {
    totalMembers: number;
    checkedInShifts: number;
    totalVolunteerHours: number;
    members: Array<{ id: string; full_name?: string | null; email: string; role: string; committee?: string | null; assigned_zone?: string | null; loggedHours: number; shift_checked_in_at?: string | null }>;
  };
  debrief: { went_well?: string | null; to_improve?: string | null; action_items?: string | null } | null;
  volunteers: Array<{ id: string; full_name: string; category: string; major: string; phone: string; email: string; checkedIn: boolean }>;
}

function ReportContent() {
  const { t } = usePreferences();
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId = searchParams.get('eventId') || '';

  const [data, setData] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const qs = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
    fetch(`/api/admin/report${qs}`, { cache: 'no-store' })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.replace('/login?next=/admin/report');
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || 'Report error');
          return;
        }
        setData(json);
      })
      .catch(() => setError(t('تعذر تحميل التقرير التنفيذي', 'Failed to compile report')))
      .finally(() => setLoading(false));
  }, [eventId, router, t]);

  if (loading) {
    return (
      <main className="min-h-screen bg-white p-8">
        <div className="max-w-5xl mx-auto h-96 rounded-2xl bg-slate-100 animate-pulse" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="min-h-screen bg-white p-8">
        <div className="max-w-xl mx-auto p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-sm">
          {error || 'No report data available'}
        </div>
      </main>
    );
  }

  const { event: ev, summary, feedback, budget, incidents, teamShifts, debrief } = data;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#070A12] print:bg-white py-6 px-4 print:p-0">
      {/* Toolbar (hidden on print) */}
      <div className="no-print max-w-5xl mx-auto mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin"
          className="h-10 px-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/15 text-xs font-bold inline-flex items-center gap-2 text-slate-700 dark:text-slate-200"
        >
          <ArrowRight className="w-4 h-4" />
          <span>{t('العودة للوحة الإدارة', 'Back to Admin Console')}</span>
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          data-testid="print-report-btn"
          className="h-10 px-5 rounded-xl bg-[#BE123C] text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm hover:opacity-90"
        >
          <Printer className="w-4 h-4" />
          <span>{t('طباعة / حفظ التقرير PDF', 'Print / Save PDF')}</span>
        </button>
      </div>

      {/* Printable Report Sheet */}
      <article className="max-w-5xl mx-auto bg-white text-slate-900 rounded-2xl print:rounded-none shadow-sm print:shadow-none p-6 sm:p-10 space-y-8 border border-slate-200 print:border-0">
        {/* Report Header */}
        <header className="border-b-2 border-slate-900 pb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {ev.logo_url ? (
              <img src={ev.logo_url} alt={ev.name} width={56} height={56} className="w-14 h-14 rounded-xl object-cover border" />
            ) : (
              <div
                className="w-14 h-14 rounded-xl text-white font-extrabold text-lg flex items-center justify-center"
                style={{ background: ev.accent_color || '#BE123C' }}
              >
                RTC
              </div>
            )}
            <div>
              <div className="text-xs font-bold text-[#BE123C]">
                {data.organization?.name || t('جمعية رسالة للأعمال الخيرية — نشاط RTC فرع المهندسين', 'Resala RTC Mohandessin')}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold">{t('التقرير التنفيذي الختامي:', 'Executive Post-Event Report:')} {ev.name}</h1>
              <p className="text-xs text-slate-600 mt-0.5 tabular">
                {ev.event_date} • <span dir="ltr" className="inline-block">{ev.event_time || '10:00 AM'}</span> • {ev.venue}
              </p>
            </div>
          </div>
          <div className="text-end text-xs text-slate-500 font-sans tabular">
            <div>{t('تاريخ الإصدار:', 'Generated:')}</div>
            <div className="font-bold text-slate-800">{new Date(data.generatedAt).toLocaleString('ar-EG')}</div>
          </div>
        </header>

        {/* 1. Core Metrics Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 break-inside-avoid">
          {[
            { label: t('إجمالي المسجلين', 'Total Registered'), val: summary.totalRegistered },
            { label: t('الحضور الفعلي بالبوابات', 'Actual Attendance'), val: `${summary.totalCheckedIn} (${summary.attendanceRate}%)` },
            { label: t('الشهادات الصادرة', 'Valid Certificates'), val: summary.certsValid },
            { label: t('تقييم الجمهور (NPS)', 'Audience Rating'), val: feedback.averageRating ? `${feedback.averageRating} ★ (${feedback.responsesCount})` : '—' },
            { label: t('ساعات تطوع الفريق', 'Staff Volunteer Hours'), val: `${teamShifts.totalVolunteerHours} ساعة` },
            { label: t('راغبو التطوع الجدد', 'Volunteer Opt-ins'), val: summary.volunteersCount },
            { label: t('إنجاز مهام اللجان', 'Tasks Completed'), val: `${data.tasks.done} / ${data.tasks.total}` },
            { label: t('حوادث تم إغلاقها', 'Incidents Resolved'), val: `${incidents.resolved} / ${incidents.total}` },
          ].map((k) => (
            <div key={k.label} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="text-[11px] font-bold text-slate-500">{k.label}</div>
              <div className="text-lg font-extrabold font-sans tabular text-slate-900 mt-1">{k.val}</div>
            </div>
          ))}
        </section>

        {/* 2. PR Performance & Peak Hours */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 break-inside-avoid">
          <div>
            <h2 className="text-sm font-extrabold border-b border-slate-200 pb-2 mb-3">
              {t('أداء روابط الدعوة والتسويق (PR ?ref=)', 'PR Campaign & Referral Performance')}
            </h2>
            <table className="w-full text-xs text-start">
              <thead className="text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-1.5 text-start">{t('المصدر / المنسق', 'Source')}</th>
                  <th className="py-1.5 text-start">{t('مسجل', 'Registered')}</th>
                  <th className="py-1.5 text-start">{t('حضر فعلياً', 'Checked In')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.prPerformance.map((p) => (
                  <tr key={p.source}>
                    <td className="py-1.5 font-sans font-bold">{p.source}</td>
                    <td className="py-1.5 font-sans tabular">{p.registered}</td>
                    <td className="py-1.5 font-sans tabular">{p.checkedIn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h2 className="text-sm font-extrabold border-b border-slate-200 pb-2 mb-3">
              {t('ساعات الذروة وتوزيع البوابات', 'Peak Arrival Hours & Gate Load')}
            </h2>
            <div className="space-y-2 text-xs">
              {data.gateBreakdown.length > 0 ? (
                data.gateBreakdown.map((g) => (
                  <div key={g.gate} className="flex justify-between border-b border-slate-100 pb-1">
                    <span className="font-bold">{g.gate}</span>
                    <span className="font-sans tabular font-bold">{g.count}</span>
                  </div>
                ))
              ) : (
                <div className="text-slate-400">{t('لا توجد مسحات بوابات بعد', 'No gate scans recorded')}</div>
              )}
              {data.peakHours.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {data.peakHours.map((h) => (
                    <span key={h.hour} className="px-2 py-1 rounded bg-slate-100 text-[11px] font-sans tabular">
                      {h.hour}: <b>{h.count}</b>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. Budget Summary */}
        <section className="break-inside-avoid">
          <h2 className="text-sm font-extrabold border-b border-slate-200 pb-2 mb-3">
            {t('الملخص المالي والميزانية', 'Financial & Budget Summary')}
          </h2>
          <div className="flex flex-wrap gap-6 text-xs font-sans tabular mb-3">
            <span>{t('المخطط:', 'Planned:')} <b>{budget.plannedTotal.toLocaleString()} ج.م</b></span>
            <span>{t('الفعلي:', 'Actual:')} <b>{budget.actualTotal.toLocaleString()} ج.م</b></span>
            <span>{t('المدفوع:', 'Paid:')} <b>{budget.paidTotal.toLocaleString()} ج.م</b></span>
            <span>{t('الفائض / المتبقي:', 'Variance:')} <b>{budget.remaining.toLocaleString()} ج.م</b></span>
          </div>
          {budget.items.length > 0 && (
            <table className="w-full text-xs text-start border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-2 text-start">{t('البند', 'Item')}</th>
                  <th className="p-2 text-start">{t('المورد', 'Vendor')}</th>
                  <th className="p-2 text-start">{t('المخطط', 'Planned')}</th>
                  <th className="p-2 text-start">{t('الفعلي', 'Actual')}</th>
                  <th className="p-2 text-start">{t('الحالة', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {budget.items.map((b) => (
                  <tr key={b.id}>
                    <td className="p-2 font-bold">{b.item_name}</td>
                    <td className="p-2 text-slate-500">{b.vendor_name || '—'}</td>
                    <td className="p-2 font-sans tabular">{Number(b.planned_amount).toLocaleString()}</td>
                    <td className="p-2 font-sans tabular">{Number(b.actual_amount).toLocaleString()}</td>
                    <td className="p-2">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* 4. Audience Feedback & Debrief */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 break-inside-avoid">
          <div>
            <h2 className="text-sm font-extrabold border-b border-slate-200 pb-2 mb-3 flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-500" />
              <span>{t('آراء وتقييمات المشاركين', 'Attendee Feedback & Comments')}</span>
            </h2>
            {feedback.recentComments.length === 0 ? (
              <div className="text-xs text-slate-400">{t('لا توجد تعليقات مضافة بعد', 'No comments yet')}</div>
            ) : (
              <div className="space-y-2 text-xs">
                {feedback.recentComments.slice(0, 6).map((c, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="font-bold">{c.name} — {c.score} ★</div>
                    <div className="text-slate-600 mt-0.5">{c.notes}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-extrabold border-b border-slate-200 pb-2 mb-3">
              {t('الدروس المستفادة وتوصيات الفريق', 'Team Post-Event Debrief')}
            </h2>
            <div className="space-y-2 text-xs">
              <div><b>{t('نقاط القوة:', 'Went Well:')}</b> {debrief?.went_well || '—'}</div>
              <div><b>{t('فرص التحسين:', 'To Improve:')}</b> {debrief?.to_improve || '—'}</div>
              <div><b>{t('خطوات المتابعة:', 'Action Items:')}</b> {debrief?.action_items || '—'}</div>
            </div>
          </div>
        </section>

        {/* 5. Volunteer Opt-Ins List */}
        <section className="break-inside-avoid">
          <h2 className="text-sm font-extrabold border-b border-slate-200 pb-2 mb-3">
            {t('قائمة راغبي التطوع الجدد بنشاط RTC', 'Prospective RTC Volunteers Directory')} ({data.volunteers.length})
          </h2>
          {data.volunteers.length === 0 ? (
            <div className="text-xs text-slate-400">{t('لا يوجد مسجلون بخيار التطوع في هذه الفعالية.', 'No volunteer opt-ins recorded.')}</div>
          ) : (
            <table className="w-full text-xs text-start border border-slate-200">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-2 text-start">{t('الاسم', 'Name')}</th>
                  <th className="p-2 text-start">{t('الموبايل', 'Phone')}</th>
                  <th className="p-2 text-start">{t('الفئة / التخصص', 'Category')}</th>
                  <th className="p-2 text-start">{t('حضر الفعالية', 'Attended')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.volunteers.map((v) => (
                  <tr key={v.id}>
                    <td className="p-2 font-bold">{v.full_name}</td>
                    <td className="p-2 font-mono" dir="ltr">{v.phone || v.email || '—'}</td>
                    <td className="p-2">{v.category}{v.major ? ` — ${v.major}` : ''}</td>
                    <td className="p-2">{v.checkedIn ? '✓' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </article>
    </div>
  );
}

export default function ExecutiveReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="w-80 h-48 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
      }
    >
      <ReportContent />
    </Suspense>
  );
}
