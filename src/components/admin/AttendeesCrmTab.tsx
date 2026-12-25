'use client';

import { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Mail,
  Plus,
  Search,
  Square,
  Tag,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { downloadBoardingPassPng } from '@/lib/canvas-assets';
import { parseCsvRecords, type ParsedCsvAttendee } from '@/lib/phone';
import type { AdminAttendee, AdminEvent } from './AdminTypes';

type FilterType = 'all' | 'checked_in' | 'not_checked_in' | 'ticket_pending' | 'volunteer' | 'walk_in';

const PAGE_SIZE = 50;

export function AttendeesCrmTab({
  event,
  attendees,
  onRefresh,
  onBulkDispatchIds,
  externalEditId,
  onClearExternalEdit,
}: {
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  onRefresh: () => Promise<void>;
  onBulkDispatchIds?: (ids: string[]) => void;
  externalEditId?: string | null;
  onClearExternalEdit?: () => void;
}) {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Import Modal State
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState('');

  // Add Single Attendee Modal
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addCategory, setAddCategory] = useState(event?.categories?.[0] || 'طالب جامعي');
  const [addMajor, setAddMajor] = useState('');
  const [addNotes, setAddNotes] = useState('');
  const [addVol, setAddVol] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  // Bulk Action Bar State
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNotice, setBulkNotice] = useState('');
  const [bulkCategory, setBulkCategory] = useState(event?.categories?.[0] || 'طالب جامعي');

  // Drawer Edit State
  const externalAttendee = useMemo(
    () => (externalEditId ? attendees.find((a) => a.id === externalEditId) || null : null),
    [attendees, externalEditId]
  );

  const [editing, setEditing] = useState<AdminAttendee | null>(null);
  const activeDrawer = editing || externalAttendee;

  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editMajor, setEditMajor] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editNps, setEditNps] = useState('');
  const [editEmails, setEditEmails] = useState<string[]>([]);
  const [editPhones, setEditPhones] = useState<string[]>([]);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [newPhoneInput, setNewPhoneInput] = useState('');
  const [editVolunteer, setEditVolunteer] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [drawerSeededId, setDrawerSeededId] = useState<string | null>(null);

  if (activeDrawer && drawerSeededId !== activeDrawer.id) {
    setDrawerSeededId(activeDrawer.id);
    setEditName(activeDrawer.full_name);
    setEditCategory(activeDrawer.category);
    setEditMajor(activeDrawer.major || '');
    setEditNotes(activeDrawer.notes || '');
    setEditNps(activeDrawer.nps_score ? String(activeDrawer.nps_score) : '');
    setEditEmails([...activeDrawer.emails]);
    setEditPhones([...activeDrawer.phones]);
    setEditVolunteer(activeDrawer.tags.includes('volunteer_opt_in'));
    setNewEmailInput('');
    setNewPhoneInput('');
  }

  const preview = useMemo(
    () => (csvText.trim() ? parseCsvRecords(csvText) : { headers: [], rows: [] as ParsedCsvAttendee[] }),
    [csvText]
  );

  const counts = useMemo(() => {
    return {
      all: attendees.length,
      checked_in: attendees.filter((a) => a.checkedIn).length,
      not_checked_in: attendees.filter((a) => !a.checkedIn).length,
      ticket_pending: attendees.filter((a) => !a.ticket_sent_at).length,
      volunteer: attendees.filter((a) => a.tags.includes('volunteer_opt_in')).length,
      walk_in: attendees.filter((a) => a.walk_in).length,
    };
  }, [attendees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendees.filter((a) => {
      if (filter === 'checked_in' && !a.checkedIn) return false;
      if (filter === 'not_checked_in' && a.checkedIn) return false;
      if (filter === 'ticket_pending' && a.ticket_sent_at) return false;
      if (filter === 'volunteer' && !a.tags.includes('volunteer_opt_in')) return false;
      if (filter === 'walk_in' && !a.walk_in) return false;

      if (!q) return true;
      return (
        a.full_name.toLowerCase().includes(q) ||
        a.ticket_code.toLowerCase().includes(q) ||
        (a.major || '').toLowerCase().includes(q) ||
        (a.notes || '').toLowerCase().includes(q) ||
        a.emails.some((e) => e.toLowerCase().includes(q)) ||
        a.phones.some((p) => p.includes(q))
      );
    });
  }, [attendees, filter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openEditDrawer(att: AdminAttendee) {
    setEditing(att);
    setDrawerSeededId(att.id);
    setEditName(att.full_name);
    setEditCategory(att.category);
    setEditMajor(att.major || '');
    setEditNotes(att.notes || '');
    setEditNps(att.nps_score ? String(att.nps_score) : '');
    setEditEmails([...att.emails]);
    setEditPhones([...att.phones]);
    setEditVolunteer(att.tags.includes('volunteer_opt_in'));
    setNewEmailInput('');
    setNewPhoneInput('');
  }

  function closeDrawer() {
    setEditing(null);
    setDrawerSeededId(null);
    onClearExternalEdit?.();
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllPage() {
    const pageIds = paged.map((a) => a.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  async function runBulkAction(action: 'set_category' | 'add_tag' | 'delete', extra?: { category?: string; tag?: string }) {
    if (!selectedIds.size) return;
    setBulkBusy(true);
    setBulkNotice('');
    try {
      const res = await fetch('/api/admin/attendees/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          attendeeIds: Array.from(selectedIds),
          ...extra,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBulkNotice(t(`تم تنفيذ الإجراء على ${data.affected} مشارك ✓`, `Updated ${data.affected} attendee(s) ✓`));
        if (action === 'delete') setSelectedIds(new Set());
        await onRefresh();
      } else {
        setBulkNotice(data.error || 'Bulk action failed');
      }
    } finally {
      setBulkBusy(false);
    }
  }

  function exportSelectedCsv() {
    const chosen = attendees.filter((a) => selectedIds.has(a.id));
    const rows = [
      ['Code', 'FullName', 'Phones', 'Emails', 'Category', 'Major', 'CheckedIn', 'Source', 'Notes'],
      ...chosen.map((a) => [
        a.ticket_code,
        a.full_name,
        a.phones.join(' | '),
        a.emails.join(' | '),
        a.category,
        a.major || '',
        a.checkedIn ? 'YES' : 'NO',
        a.source || 'csv',
        a.notes || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `selected-attendees-${chosen.length}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setImportMsg('');
  }

  async function handleImportSubmit() {
    if (!csvText.trim() || !event) return;
    setImporting(true);
    setImportMsg('');
    try {
      const res = await fetch('/api/attendees/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: event.id, csvText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportMsg(data.error || 'Import failed');
        return;
      }
      setImportMsg(
        t(
          `تم استيراد ${data.imported} مشارك بنجاح (دمج/استبعاد ${data.deduplicated} مكرر عبر ${data.batches || 1} دفعة)`,
          `Imported ${data.imported} attendees (${data.deduplicated} deduplicated/merged in ${data.batches || 1} batch(es))`
        )
      );
      await onRefresh();
    } finally {
      setImporting(false);
    }
  }

  async function handleAddAttendee(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !addName.trim()) return;
    setAdding(true);
    setAddError('');
    try {
      const res = await fetch('/api/admin/attendees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          fullName: addName,
          email: addEmail,
          phone: addPhone,
          category: addCategory,
          major: addMajor,
          notes: addNotes,
          volunteerInterest: addVol,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddError(data.error || 'Failed to add attendee');
        return;
      }
      setAddOpen(false);
      setAddName('');
      setAddEmail('');
      setAddPhone('');
      setAddMajor('');
      setAddNotes('');
      setAddVol(false);
      await onRefresh();
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit() {
    if (!activeDrawer) return;
    setSavingEdit(true);
    try {
      const nextTags = editVolunteer
        ? Array.from(new Set([...activeDrawer.tags, 'volunteer_opt_in']))
        : activeDrawer.tags.filter((x) => x !== 'volunteer_opt_in');

      const res = await fetch(`/api/admin/attendees/${activeDrawer.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: editName,
          category: editCategory,
          major: editMajor,
          notes: editNotes,
          nps_score: editNps ? Number(editNps) : null,
          emails: editEmails,
          phones: editPhones,
          tags: nextTags,
        }),
      });
      if (res.ok) {
        closeDrawer();
        await onRefresh();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteAttendee(id: string) {
    const res = await fetch(`/api/admin/attendees/${id}`, { method: 'DELETE' });
    if (res.ok) {
      closeDrawer();
      await onRefresh();
    }
  }

  const allPageSelected = paged.length > 0 && paged.every((a) => selectedIds.has(a.id));

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('ابحث بالاسم، الكود، الإيميل، الموبايل أو الملاحظات...', 'Search name, code, email, phone, or notes...')}
              className="w-full h-10 ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAddOpen(true);
                setAddError('');
                setAddCategory(event?.categories?.[0] || 'طالب جامعي');
              }}
              className="h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-white/15 hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('إضافة مشارك', 'Add Attendee')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setImportOpen(true);
                setImportMsg('');
              }}
              className="h-10 px-4 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>{t('استيراد CSV', 'Import CSV')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', t('الكل', 'All'), counts.all],
              ['checked_in', t('حضر', 'Checked In'), counts.checked_in],
              ['not_checked_in', t('لم يحضر', 'Absent'), counts.not_checked_in],
              ['ticket_pending', t('تذكرة معلقة', 'Ticket Pending'), counts.ticket_pending],
              ['volunteer', t('راغب تطوع', 'Volunteer'), counts.volunteer],
              ['walk_in', 'Walk-in', counts.walk_in],
            ] as Array<[FilterType, string, number]>
          ).map(([k, lbl, cnt]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setFilter(k);
                setPage(1);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-bold transition tabular ${
                filter === k
                  ? 'bg-[#0B1120] dark:bg-[#BE123C] text-white'
                  : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
              }`}
            >
              {lbl} ({cnt})
            </button>
          ))}
        </div>
      </div>

      {/* Floating Bulk Selection Bar */}
      {selectedIds.size > 0 && (
        <div className="rounded-2xl bg-[#0B1120] text-white p-3.5 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-extrabold tabular">
            {t(`تم تحديد ${selectedIds.size} مشارك`, `${selectedIds.size} attendee(s) selected`)}
            {bulkNotice && <span className="ms-3 text-emerald-400 font-normal">{bulkNotice}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {onBulkDispatchIds && (
              <button
                type="button"
                onClick={() => onBulkDispatchIds(Array.from(selectedIds))}
                className="h-8 px-3 rounded-lg bg-[#BE123C] text-white font-bold flex items-center gap-1"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{t('إرسال بريد جماعي للمحددين', 'Bulk Email Selected')}</span>
              </button>
            )}
            <select
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              className="h-8 px-2 rounded-lg bg-white/10 border border-white/20 text-white text-xs"
            >
              {(event?.categories || ['مهندس برمجيات', 'قائد منتج وتصميم', 'مؤسس / تنفيذي', 'متحدث / VIP']).map((c) => (
                <option key={c} value={c} className="text-slate-900">{c}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkAction('set_category', { category: bulkCategory })}
              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 font-bold"
            >
              {t('تطبيق الفئة', 'Set Category')}
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkAction('add_tag', { tag: 'vip' })}
              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 font-bold flex items-center gap-1"
            >
              <Tag className="w-3 h-3" />
              <span>+ VIP</span>
            </button>
            <button
              type="button"
              onClick={exportSelectedCsv}
              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 font-bold flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkAction('delete')}
              className="h-8 px-2.5 rounded-lg bg-rose-700 hover:bg-rose-600 font-bold flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t('حذف المحدد', 'Delete')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="h-8 px-2 rounded-lg text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* CRM Table */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-bold">
            {t('عرض', 'Showing')} <span className="font-mono text-slate-900 dark:text-white tabular">{paged.length}</span>{' '}
            {t('من', 'of')} <span className="font-mono tabular">{filtered.length}</span>
          </span>
          <span className="font-mono tabular">
            {t('صفحة', 'Page')} {safePage} / {totalPages}
          </span>
        </div>

        {paged.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {t('لا توجد نتائج مطابقة للبحث أو الفلتر الحالي.', 'No attendees match your search or filter.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10">
                <tr>
                  <th className="py-3 px-3 text-start w-9">
                    <button
                      type="button"
                      onClick={toggleSelectAllPage}
                      aria-label="Select all on page"
                      className="text-slate-500 hover:text-[#BE123C]"
                    >
                      {allPageSelected ? <CheckSquare className="w-4 h-4 text-[#BE123C]" /> : <Square className="w-4 h-4" />}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-bold text-start">{t('الكود والمصدر', 'Code & Source')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('الاسم والتخصص', 'Name & Major')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('جهات الاتصال (متعدد)', 'Contacts (Multi)')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('الفئة والوسوم', 'Category & Tags')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('الحضور والإيميل', 'Check-in & Mail')}</th>
                  <th className="py-3 px-4 font-bold text-end">{t('تعديل', 'Edit')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {paged.map((att) => {
                  const isChecked = selectedIds.has(att.id);
                  return (
                    <tr
                      key={att.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-white/[0.02] ${
                        isChecked ? 'bg-rose-50/40 dark:bg-rose-950/10' : ''
                      }`}
                    >
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleRow(att.id)}
                          aria-label={`Select ${att.full_name}`}
                          className="text-slate-400 hover:text-[#BE123C]"
                        >
                          {isChecked ? <CheckSquare className="w-4 h-4 text-[#BE123C]" /> : <Square className="w-4 h-4" />}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900 dark:text-white tabular" dir="ltr">{att.ticket_code}</div>
                        <div className="text-[10px] font-sans text-slate-400" dir="ltr">{att.source || (att.walk_in ? 'walk_in' : 'csv')}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{att.full_name}</div>
                        {att.major && <div className="text-[11px] text-slate-500">{att.major}</div>}
                        {att.notes && <div className="text-[10px] text-amber-600 dark:text-amber-400 truncate max-w-[180px]">📝 {att.notes}</div>}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] tabular" dir="ltr">
                        <div className="text-slate-700 dark:text-slate-200">{att.phones.join(' | ') || '—'}</div>
                        <div className="text-slate-500 dark:text-slate-400">{att.emails.join(' | ') || '—'}</div>
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold">
                          {att.category}
                        </span>
                        {att.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {att.tags.slice(0, 3).map((tg) => (
                              <span key={tg} className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10px] font-mono">
                                {tg}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        <div>
                          {att.checkedIn ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                              ✓ {att.gateName}
                            </span>
                          ) : (
                            <span className="text-slate-400">{t('لم يحضر', 'Pending')}</span>
                          )}
                        </div>
                        <div className="text-[10px] font-sans">
                          {att.ticket_sent_at ? (
                            <span className="text-sky-600 dark:text-sky-400">✉ {t('أُرسلت', 'Sent')}</span>
                          ) : (
                            <span className="text-slate-400">{t('بانتظار الإرسال', 'Unsent')}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(att)}
                          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 font-bold"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{t('إدارة', 'Manage')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs">
            <div className="text-slate-500">
              {t('إجمالي الصفحات:', 'Total pages:')} <span className="font-mono tabular">{totalPages}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label={t('السابق', 'Previous')}
                className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/10 font-bold disabled:opacity-40 inline-flex items-center gap-1"
              >
                <ChevronRight className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
                <span>{t('السابق', 'Prev')}</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label={t('التالي', 'Next')}
                className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/10 font-bold disabled:opacity-40 inline-flex items-center gap-1"
              >
                <span>{t('التالي', 'Next')}</span>
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Individual Attendee Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddAttendee}
            className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#BE123C]" />
                <span>{t('إضافة مشارك جديد يدوياً', 'Add Single Attendee')}</span>
              </h3>
              <button type="button" onClick={() => setAddOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <input
                required
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder={t('الاسم بالكامل *', 'Full Name *')}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={addPhone}
                  onChange={(e) => setAddPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  dir="ltr"
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                />
                <input
                  type="email"
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  placeholder="name@email.com"
                  dir="ltr"
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={addCategory}
                  onChange={(e) => setAddCategory(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10"
                >
                  {(event?.categories || ['مهندس برمجيات', 'قائد منتج وتصميم', 'مؤسس / تنفيذي', 'متحدث / VIP']).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  value={addMajor}
                  onChange={(e) => setAddMajor(e.target.value)}
                  placeholder={t('الكلية / الجهة', 'Major / Organization')}
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>
              <textarea
                rows={2}
                value={addNotes}
                onChange={(e) => setAddNotes(e.target.value)}
                placeholder={t('ملاحظات داخلية للمنظم (اختياري)', 'Admin notes (optional)')}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={addVol} onChange={(e) => setAddVol(e.target.checked)} />
                <span className="font-semibold">{t('راغب في التطوع', 'Volunteer opt-in')}</span>
              </label>
              {addError && <div className="text-rose-600 font-bold">{addError}</div>}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddOpen(false)} className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold">
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={adding}
                className="h-10 px-5 rounded-xl bg-[#BE123C] text-white text-xs font-bold disabled:opacity-60"
              >
                {adding ? t('جاري الحفظ...', 'Saving...') : t('إضافة وإصدار كود', 'Save & Generate Code')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-base text-slate-900 dark:text-white">
                <FileSpreadsheet className="w-5 h-5 text-[#BE123C]" />
                <span>{t('استيراد Google Forms / CSV ذكي مع دمج المكرر', 'Smart Deduplicating CSV / TSV Importer')}</span>
              </div>
              <button type="button" onClick={() => setImportOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="h-10 px-4 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold flex items-center gap-2 cursor-pointer hover:opacity-90">
                <Upload className="w-4 h-4" />
                <span>{t('اختر ملف CSV / TSV', 'Choose CSV / TSV File')}</span>
                <input type="file" accept=".csv,.tsv,.txt" className="hidden" onChange={handleFileUpload} />
              </label>
              <span className="text-[11px] font-sans text-slate-500">
                {t('يدعم UTF-8 BOM والعناوين العربية والإنجليزية والرفع على دفعات.', 'Supports UTF-8 BOM, Arabic/English headers, and batching.')}
              </span>
            </div>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              dir="ltr"
              placeholder={'Name,Email,Phone,Category,Major\nAhmed Ali,ahmed@test.com,+201012345678,Student,Engineering'}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-sans tabular"
            />

            {preview.rows.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2 text-xs">
                <div className="font-bold text-slate-800 dark:text-white">
                  {t('معاينة:', 'Preview:')} <span className="font-mono tabular">{preview.rows.length}</span> {t('صف مكتشف', 'detected rows')}
                </div>
                <div className="text-[11px] text-slate-500 font-mono truncate">
                  {preview.headers.join(' | ')}
                </div>
              </div>
            )}

            {importMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                {importMsg}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setImportOpen(false)} className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold">
                {t('إغلاق', 'Close')}
              </button>
              <button
                type="button"
                disabled={importing || preview.rows.length === 0}
                onClick={handleImportSubmit}
                className="h-10 px-5 rounded-xl bg-[#BE123C] text-white text-xs font-bold disabled:opacity-60"
              >
                {importing ? t('جاري الاستيراد...', 'Importing...') : t('بدء الاستيراد الآن', 'Run Batch Import')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Edit Drawer */}
      {activeDrawer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white dark:bg-[#0B1120] w-full max-w-md h-full p-6 border-s border-slate-200 dark:border-white/10 overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
              <div>
                <div className="font-mono text-xs text-[#BE123C] font-bold">{activeDrawer.ticket_code}</div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{t('تعديل بيانات وجهات اتصال المشارك', 'Edit Attendee & Multi-Contacts')}</h3>
              </div>
              <button type="button" onClick={closeDrawer} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {event && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadBoardingPassPng({
                      eventName: event.name,
                      eventDate: event.event_date,
                      eventTime: event.event_time,
                      venue: event.venue,
                      accentColor: event.accent_color,
                      logoUrl: event.logo_url,
                      attendeeName: activeDrawer.full_name,
                      ticketCode: activeDrawer.ticket_code,
                      category: activeDrawer.category,
                      major: activeDrawer.major,
                      qrToken: activeDrawer.qrToken,
                    })
                  }
                  className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-white/10 text-[11px] font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('تحميل التذكرة PNG', 'Download Pass PNG')}</span>
                </button>
                {onBulkDispatchIds && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeDrawer.id;
                      closeDrawer();
                      onBulkDispatchIds([id]);
                    }}
                    className="h-8 px-3 rounded-lg bg-[#0B1120] dark:bg-[#BE123C] text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{t('إرسال تذكرة الآن', 'Dispatch Email')}</span>
                  </button>
                )}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">{t('الاسم بالكامل', 'Full Name')}</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">{t('الفئة', 'Category')}</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-white/10"
                  >
                    {(event?.categories || ['مهندس برمجيات', 'قائد منتج وتصميم', 'مؤسس / تنفيذي', 'متحدث / VIP']).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('التخصص / الكلية', 'Major')}</label>
                  <input
                    value={editMajor}
                    onChange={(e) => setEditMajor(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">{t('تقييم التجربة NPS (1-10)', 'NPS Score (1-10)')}</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={editNps}
                    onChange={(e) => setEditNps(e.target.value)}
                    placeholder="—"
                    dir="ltr"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t('المصدر', 'Source')}</label>
                  <div className="h-10 px-3 rounded-xl bg-slate-100 dark:bg-white/5 flex items-center font-sans text-slate-500" dir="ltr">
                    {activeDrawer.source || 'csv'}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">{t('ملاحظات المنظمين', 'Organizer Notes')}</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder={t('أي تفاصيل متابعة، احتياجات خاصة، أو تقييم...', 'Follow-up details, VIP instructions...')}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>

              {/* Multi-Phones */}
              <div className="space-y-2 pt-2">
                <label className="block font-bold">{t('أرقام الموبايل (متعدد)', 'Phone Numbers (Multi)')}</label>
                <div className="flex gap-1.5">
                  <input
                    value={newPhoneInput}
                    onChange={(e) => setNewPhoneInput(e.target.value)}
                    placeholder="010xxxxxxxx"
                    dir="ltr"
                    className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newPhoneInput.trim()) {
                        setEditPhones((p) => Array.from(new Set([...p, newPhoneInput.trim()])));
                        setNewPhoneInput('');
                      }
                    }}
                    className="h-9 px-3 rounded-lg bg-[#0B1120] text-white font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {editPhones.map((ph) => (
                    <span key={ph} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 font-mono text-[11px]" dir="ltr">
                      {ph}
                      <button type="button" onClick={() => setEditPhones((p) => p.filter((x) => x !== ph))}>
                        <X className="w-3 h-3 text-rose-500" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Multi-Emails */}
              <div className="space-y-2 pt-2">
                <label className="block font-bold">{t('عناوين البريد الإلكتروني (متعدد)', 'Email Addresses (Multi)')}</label>
                <div className="flex gap-1.5">
                  <input
                    type="email"
                    value={newEmailInput}
                    onChange={(e) => setNewEmailInput(e.target.value)}
                    placeholder="name@email.com"
                    dir="ltr"
                    className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newEmailInput.trim()) {
                        setEditEmails((p) => Array.from(new Set([...p, newEmailInput.trim().toLowerCase()])));
                        setNewEmailInput('');
                      }
                    }}
                    className="h-9 px-3 rounded-lg bg-[#0B1120] text-white font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {editEmails.map((em) => (
                    <span key={em} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 font-mono text-[11px]" dir="ltr">
                      {em}
                      <button type="button" onClick={() => setEditEmails((p) => p.filter((x) => x !== em))}>
                        <X className="w-3 h-3 text-rose-500" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editVolunteer}
                  onChange={(e) => setEditVolunteer(e.target.checked)}
                />
                <span className="font-semibold">{t('راغب في التطوع بنشاط RTC', 'Volunteer Opt-in')}</span>
              </label>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleDeleteAttendee(activeDrawer.id)}
                className="h-10 px-3 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-bold flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t('حذف', 'Delete')}
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={handleSaveEdit}
                className="h-10 px-5 rounded-xl bg-[#BE123C] text-white text-xs font-bold disabled:opacity-60"
              >
                {savingEdit ? t('جاري الحفظ...', 'Saving...') : t('حفظ التعديلات', 'Save Changes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
