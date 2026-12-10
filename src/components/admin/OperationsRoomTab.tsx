'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  Plus,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface OpsTask {
  id: string;
  committee: string;
  title: string;
  owner_member_id?: string | null;
  owner_name?: string | null;
  due_at?: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'todo' | 'in_progress' | 'done';
}

interface OpsBudgetItem {
  id: string;
  category: string;
  item_name: string;
  vendor_name?: string | null;
  vendor_phone?: string | null;
  planned_amount: number;
  actual_amount: number;
  status: 'planned' | 'approved' | 'paid' | 'cancelled';
}

interface OpsIncident {
  id: string;
  reporter_name: string;
  zone: string;
  severity: 'normal' | 'urgent' | 'critical';
  description: string;
  assigned_to?: string | null;
  status: 'open' | 'in_progress' | 'resolved';
  resolved_at?: string | null;
  created_at: string;
}

interface OpsShiftMember {
  id: string;
  full_name?: string | null;
  email: string;
  role: string;
  committee?: string | null;
  assigned_zone?: string | null;
  shift_start?: string | null;
  shift_end?: string | null;
  shift_checked_in_at?: string | null;
}

export function OperationsRoomTab({ eventId }: { eventId?: string }) {
  const { t } = usePreferences();
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [tasks, setTasks] = useState<OpsTask[]>([]);
  const [budget, setBudget] = useState<OpsBudgetItem[]>([]);
  const [budgetSummary, setBudgetSummary] = useState({
    plannedTotal: 0,
    actualTotal: 0,
    paidTotal: 0,
    remaining: 0,
  });
  const [incidents, setIncidents] = useState<OpsIncident[]>([]);
  const [shifts, setShifts] = useState<OpsShiftMember[]>([]);

  // New Task Form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCommittee, setTaskCommittee] = useState('لوجستيات');
  const [taskOwnerId, setTaskOwnerId] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState<'normal' | 'high' | 'urgent'>('normal');

  // New Budget Item Form
  const [bCat, setBCat] = useState('لوجستيات وتجهيزات');
  const [bName, setBName] = useState('');
  const [bVendor, setBVendor] = useState('');
  const [bVendorPhone, setBVendorPhone] = useState('');
  const [bPlanned, setBPlanned] = useState('');
  const [bActual, setBActual] = useState('');

  // New Incident Form
  const [incZone, setIncZone] = useState('البوابة الرئيسية');
  const [incSeverity, setIncSeverity] = useState<'normal' | 'urgent' | 'critical'>('urgent');
  const [incDesc, setIncDesc] = useState('');
  const [incAssignee, setIncAssignee] = useState('');

  // Debrief Notes
  const [wentWell, setWentWell] = useState('');
  const [toImprove, setToImprove] = useState('');
  const [actionItems, setActionItems] = useState('');
  const [savingDebrief, setSavingDebrief] = useState(false);

  const loadOps = useCallback(async () => {
    setLoading(true);
    try {
      const qs = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
      const res = await fetch(`/api/admin/ops${qs}`, { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setTasks(d.tasks || []);
        setBudget(d.budget || []);
        setBudgetSummary(d.budgetSummary || { plannedTotal: 0, actualTotal: 0, paidTotal: 0, remaining: 0 });
        setIncidents(d.incidents || []);
        setShifts(d.shifts || []);
        setWentWell(d.debrief?.went_well || '');
        setToImprove(d.debrief?.to_improve || '');
        setActionItems(d.debrief?.action_items || '');
      }
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadOps();

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    const sb = createClient(url, key, { auth: { persistSession: false } });
    const channel = sb
      .channel('ops-realtime-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_incidents' }, () => loadOps())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_tasks' }, () => loadOps())
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [loadOps]);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const res = await fetch('/api/admin/ops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'task',
        eventId,
        title: taskTitle,
        committee: taskCommittee,
        ownerMemberId: taskOwnerId || null,
        dueAt: taskDue || null,
        priority: taskPriority,
      }),
    });
    if (res.ok) {
      setTaskTitle('');
      setTaskDue('');
      setNotice(t('تمت إضافة المهمة وإسنادها بنجاح', 'Task added and assigned'));
      loadOps();
    }
  }

  async function toggleTaskStatus(task: OpsTask) {
    const next = task.status === 'todo' ? 'in_progress' : task.status === 'in_progress' ? 'done' : 'todo';
    await fetch('/api/admin/ops', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'task', id: task.id, status: next }),
    });
    loadOps();
  }

  async function addBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!bName.trim()) return;
    const res = await fetch('/api/admin/ops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'budget',
        eventId,
        category: bCat,
        itemName: bName,
        vendorName: bVendor,
        vendorPhone: bVendorPhone,
        plannedAmount: Number(bPlanned || 0),
        actualAmount: Number(bActual || 0),
        status: Number(bActual || 0) > 0 ? 'approved' : 'planned',
      }),
    });
    if (res.ok) {
      setBName('');
      setBVendor('');
      setBVendorPhone('');
      setBPlanned('');
      setBActual('');
      setNotice(t('تمت إضافة بند الميزانية', 'Budget item saved'));
      loadOps();
    }
  }

  async function addIncident(e: React.FormEvent) {
    e.preventDefault();
    if (!incDesc.trim()) return;
    const res = await fetch('/api/admin/ops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'incident',
        eventId,
        zone: incZone,
        severity: incSeverity,
        description: incDesc,
        assignedTo: incAssignee,
      }),
    });
    if (res.ok) {
      setIncDesc('');
      setIncAssignee('');
      setNotice(t('تم تسجيل البلاغ في غرفة العمليات', 'Incident logged in operations room'));
      loadOps();
    }
  }

  async function updateIncidentStatus(inc: OpsIncident, status: OpsIncident['status']) {
    await fetch('/api/admin/ops', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'incident', id: inc.id, status }),
    });
    loadOps();
  }

  async function saveDebrief(e: React.FormEvent) {
    e.preventDefault();
    setSavingDebrief(true);
    try {
      const res = await fetch('/api/admin/ops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'debrief',
          eventId,
          wentWell,
          toImprove,
          actionItems,
        }),
      });
      if (res.ok) {
        setNotice(t('تم حفظ خلاصة تقييم ما بعد الفعالية ✓', 'Post-event debrief notes saved ✓'));
      }
    } finally {
      setSavingDebrief(false);
    }
  }

  async function removeItem(kind: 'task' | 'budget' | 'incident', id: string) {
    await fetch(`/api/admin/ops?kind=${kind}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadOps();
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200 dark:bg-white/10" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-white/10" />
      </div>
    );
  }

  const checkedShifts = shifts.filter((s) => Boolean(s.shift_checked_in_at)).length;
  const openIncidents = incidents.filter((i) => i.status !== 'resolved').length;
  const doneTasks = tasks.filter((tItem) => tItem.status === 'done').length;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            {t('إخفاء', 'Dismiss')}
          </button>
        </div>
      )}

      {/* Executive Summary Banner + Link to Printable Report */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {t('غرفة العمليات واللوجستيات والميزانية', 'Operations Room, Logistics & Budget Control')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('إدارة مهام اللجان قبل الفعالية، متابعة الميزانية والموردين، حضور الورديات، وبلاغات القاعة الحية.', 'Pre-event committee tasks, vendor budget tracker, shift check-ins, and live incidents.')}
          </p>
        </div>
        <Link
          href={eventId ? `/admin/report?eventId=${encodeURIComponent(eventId)}` : '/admin/report'}
          target="_blank"
          className="h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-xs font-bold inline-flex items-center gap-2 hover:opacity-90"
        >
          <FileBarChart2 className="w-4 h-4" />
          <span>{t('فتح التقرير التنفيذي للطباعة PDF', 'Open Printable Executive Report')}</span>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('إنجاز المهام', 'Tasks Completed')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-slate-900 dark:text-white">
            {doneTasks} / {tasks.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('الفعلي من الميزانية', 'Budget Actual / Planned')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-slate-900 dark:text-white">
            {budgetSummary.actualTotal.toLocaleString()} / {budgetSummary.plannedTotal.toLocaleString()}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('حضور ورديات الفريق', 'Staff Shifts Checked In')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-emerald-600 dark:text-emerald-400">
            {checkedShifts} / {shifts.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('بلاغات نشطة الآن', 'Active Open Incidents')}</div>
          <div className={`text-2xl font-extrabold font-sans tabular mt-1 ${openIncidents > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {openIncidents}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Committee Tasks */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <ClipboardCheck className="w-4 h-4 text-[#BE123C]" />
            <span>{t('مهام اللجان قبل وأثناء الفعالية', 'Committee Tasks & Ownership')}</span>
          </div>

          <form onSubmit={addTask} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
              placeholder={t('عنوان المهمة *', 'Task title *')}
              className="sm:col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <input
              value={taskCommittee}
              onChange={(e) => setTaskCommittee(e.target.value)}
              placeholder={t('اللجنة (لوجستيات / PR...)', 'Committee')}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <select
              value={taskOwnerId}
              onChange={(e) => setTaskOwnerId(e.target.value)}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            >
              <option value="">{t('— إسناد لمنظم (اختياري) —', '— Assign Organizer —')}</option>
              {shifts.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name || m.email}
                </option>
              ))}
            </select>
            <input
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              placeholder={t('الموعد النهائي (مثلاً: الخميس 8 م)', 'Due date / time')}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <div className="flex gap-2">
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as 'normal' | 'high' | 'urgent')}
                className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              >
                <option value="normal">{t('عادي', 'Normal')}</option>
                <option value="high">{t('مهم', 'High')}</option>
                <option value="urgent">{t('عاجل', 'Urgent')}</option>
              </select>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('إضافة', 'Add')}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {tasks.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
                {t('لم تتم إضافة مهام لوجستية بعد.', 'No tasks created yet.')}
              </div>
            ) : (
              tasks.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className={`font-bold ${item.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {item.committee}
                      {item.owner_name ? ` • ${item.owner_name}` : ''}
                      {item.due_at ? ` • ${item.due_at}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleTaskStatus(item)}
                      className={`h-7 px-2.5 rounded-lg font-bold text-[11px] ${
                        item.status === 'done'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : item.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200'
                      }`}
                    >
                      {item.status === 'done'
                        ? t('مكتمل ✓', 'Done')
                        : item.status === 'in_progress'
                          ? t('قيد التنفيذ', 'Doing')
                          : t('معلق', 'Todo')}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem('task', item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 2. Live Incident Log */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            <span>{t('سجل الحوادث والأزمات الحي', 'Live Operations Incident Log')}</span>
          </div>

          <form onSubmit={addIncident} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input
              value={incZone}
              onChange={(e) => setIncZone(e.target.value)}
              placeholder={t('المنطقة / القاعة', 'Zone')}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <select
              value={incSeverity}
              onChange={(e) => setIncSeverity(e.target.value as 'normal' | 'urgent' | 'critical')}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            >
              <option value="normal">{t('عادي', 'Normal')}</option>
              <option value="urgent">{t('عاجل', 'Urgent')}</option>
              <option value="critical">{t('حرج (Critical)', 'Critical')}</option>
            </select>
            <input
              value={incDesc}
              onChange={(e) => setIncDesc(e.target.value)}
              required
              placeholder={t('وصف الموقف أو البلاغ *', 'Incident description *')}
              className="sm:col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <input
              value={incAssignee}
              onChange={(e) => setIncAssignee(e.target.value)}
              placeholder={t('المكلف بالمعالجة (اختياري)', 'Assigned responder')}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center justify-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{t('تسجيل بلاغ حي', 'Log Incident')}</span>
            </button>
          </form>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {incidents.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
                {t('لا توجد بلاغات مسجلة — الأمور مستقرة.', 'No incidents logged yet.')}
              </div>
            ) : (
              incidents.map((inc) => (
                <div
                  key={inc.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold me-1.5 ${
                          inc.severity === 'critical'
                            ? 'bg-rose-600 text-white'
                            : inc.severity === 'urgent'
                              ? 'bg-amber-500 text-white'
                              : 'bg-slate-200 text-slate-800 dark:bg-white/10 dark:text-slate-200'
                        }`}
                      >
                        {inc.severity}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">{inc.zone}</span>
                      <p className="text-slate-600 dark:text-slate-300 mt-1">{inc.description}</p>
                      <div className="text-[11px] text-slate-400 mt-1 font-sans tabular">
                        {t('المُبلّغ:', 'Reporter:')} {inc.reporter_name} • {new Date(inc.created_at).toLocaleTimeString('ar-EG')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <select
                        value={inc.status}
                        onChange={(e) => updateIncidentStatus(inc, e.target.value as OpsIncident['status'])}
                        className="h-7 px-2 rounded-lg bg-white dark:bg-[#131C31] border border-slate-200 dark:border-white/15 text-[11px] font-bold"
                      >
                        <option value="open">{t('مفتوح', 'Open')}</option>
                        <option value="in_progress">{t('جاري الحل', 'In Progress')}</option>
                        <option value="resolved">{t('تم الحل ✓', 'Resolved')}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeItem('incident', inc.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 3. Budget & Vendors Tracker */}
      <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Wallet className="w-4 h-4 text-emerald-500" />
            <span>{t('متتبع الميزانية والموردين (ج.م)', 'Event Budget & Vendors Tracker (EGP)')}</span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-sans tabular">
            <span>{t('المخطط:', 'Planned:')} <b>{budgetSummary.plannedTotal.toLocaleString()}</b></span>
            <span>{t('الفعلي:', 'Actual:')} <b>{budgetSummary.actualTotal.toLocaleString()}</b></span>
            <span>{t('المدفوع:', 'Paid:')} <b className="text-emerald-600">{budgetSummary.paidTotal.toLocaleString()}</b></span>
            <span>{t('المتبقي:', 'Remaining:')} <b>{budgetSummary.remaining.toLocaleString()}</b></span>
          </div>
        </div>

        <form onSubmit={addBudget} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
          <input
            value={bCat}
            onChange={(e) => setBCat(e.target.value)}
            placeholder={t('البند / الفئة', 'Category')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            value={bName}
            onChange={(e) => setBName(e.target.value)}
            required
            placeholder={t('اسم المصروف *', 'Expense item *')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            value={bVendor}
            onChange={(e) => setBVendor(e.target.value)}
            placeholder={t('المورد (اختياري)', 'Vendor')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <input
            type="number"
            value={bPlanned}
            onChange={(e) => setBPlanned(e.target.value)}
            dir="ltr"
            placeholder={t('المخطط', 'Planned')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
          />
          <input
            type="number"
            value={bActual}
            onChange={(e) => setBActual(e.target.value)}
            dir="ltr"
            placeholder={t('الفعلي', 'Actual')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
          />
          <button
            type="submit"
            className="h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white font-bold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('إضافة بند', 'Add Item')}</span>
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="border-b border-slate-200 dark:border-white/10 text-slate-500">
              <tr>
                <th className="py-2 text-start">{t('الفئة', 'Category')}</th>
                <th className="py-2 text-start">{t('البند', 'Item')}</th>
                <th className="py-2 text-start">{t('المورد', 'Vendor')}</th>
                <th className="py-2 text-start">{t('المخطط', 'Planned')}</th>
                <th className="py-2 text-start">{t('الفعلي', 'Actual')}</th>
                <th className="py-2 text-start">{t('الحالة', 'Status')}</th>
                <th className="py-2 text-end">{t('حذف', 'Del')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {budget.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 font-semibold">{b.category}</td>
                  <td className="py-2 font-bold text-slate-900 dark:text-white">{b.item_name}</td>
                  <td className="py-2 text-slate-500">{b.vendor_name || '—'}</td>
                  <td className="py-2 font-sans tabular">{Number(b.planned_amount).toLocaleString()}</td>
                  <td className="py-2 font-sans tabular">{Number(b.actual_amount).toLocaleString()}</td>
                  <td className="py-2">
                    <select
                      value={b.status}
                      onChange={async (e) => {
                        await fetch('/api/admin/ops', {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ kind: 'budget', id: b.id, status: e.target.value }),
                        });
                        loadOps();
                      }}
                      className="h-7 px-2 rounded-lg bg-slate-50 dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[11px] font-bold"
                    >
                      <option value="planned">{t('مخطط', 'Planned')}</option>
                      <option value="approved">{t('معتمد', 'Approved')}</option>
                      <option value="paid">{t('مدفوع ✓', 'Paid')}</option>
                      <option value="cancelled">{t('ملغى', 'Cancelled')}</option>
                    </select>
                  </td>
                  <td className="py-2 text-end">
                    <button
                      type="button"
                      onClick={() => removeItem('budget', b.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 4. Team Shifts Monitor */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Clock className="w-4 h-4 text-sky-500" />
            <span>{t('جدول الورديات وحضور المنظمين', 'Staff Shifts & Zone Attendance')}</span>
          </div>
          {shifts.length === 0 ? (
            <div className="text-xs text-slate-400 py-5 text-center">
              {t('أضف حسابات المنظمين من تبويب الإعدادات لتظهر وردياتهم هنا.', 'Add organizers in Settings -> Team RBAC.')}
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {shifts.map((m) => (
                <div
                  key={m.id}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{m.full_name || m.email}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {m.committee || m.role}
                      {m.assigned_zone ? ` • ${m.assigned_zone}` : ''}
                      {m.shift_start ? ` • ${m.shift_start}-${m.shift_end || ''}` : ''}
                    </div>
                  </div>
                  {m.shift_checked_in_at ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold text-[11px] inline-flex items-center gap-1 shrink-0 font-sans tabular">
                      <CheckCircle2 className="w-3 h-3" />
                      {new Date(m.shift_checked_in_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400 font-bold text-[11px] shrink-0">
                      {t('لم يحضر بعد', 'Pending')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. Post-Event Debrief Notes */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="font-extrabold text-sm">
            {t('ملاحظات الدروس المستفادة (تُدرج في تقرير مدير الفرع)', 'Post-Event Debrief (Included in Executive Report)')}
          </div>
          <form onSubmit={saveDebrief} className="space-y-2.5 text-xs">
            <textarea
              rows={2}
              value={wentWell}
              onChange={(e) => setWentWell(e.target.value)}
              placeholder={t('ما الذي نجح وتميز في الفعالية؟', 'What went well?')}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <textarea
              rows={2}
              value={toImprove}
              onChange={(e) => setToImprove(e.target.value)}
              placeholder={t('ما الذي يحتاج لتحسين في المرة القادمة؟', 'What should be improved next time?')}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <textarea
              rows={2}
              value={actionItems}
              onChange={(e) => setActionItems(e.target.value)}
              placeholder={t('التوصيات وخطوات المتابعة القادمة', 'Follow-up action items')}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <button
              type="submit"
              disabled={savingDebrief}
              className="h-9 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white font-bold"
            >
              {savingDebrief ? t('جاري الحفظ...', 'Saving...') : t('حفظ الدروس المستفادة', 'Save Debrief Notes')}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
