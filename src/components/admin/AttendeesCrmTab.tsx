'use client';

import { useMemo, useState } from 'react';
import { Edit3, FileSpreadsheet, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { parseCsvRecords, type ParsedCsvAttendee } from '@/lib/phone';
import type { AdminAttendee, AdminEvent } from './AdminTypes';

type FilterType = 'all' | 'checked_in' | 'not_checked_in' | 'ticket_pending' | 'volunteer';

export function AttendeesCrmTab({
  event,
  attendees,
  onRefresh,
}: {
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  onRefresh: () => Promise<void>;
}) {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');

  // Import Modal State
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState('');

  // Drawer Edit State
  const [editing, setEditing] = useState<AdminAttendee | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editMajor, setEditMajor] = useState('');
  const [editEmails, setEditEmails] = useState<string[]>([]);
  const [editPhones, setEditPhones] = useState<string[]>([]);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [newPhoneInput, setNewPhoneInput] = useState('');
  const [editVolunteer, setEditVolunteer] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const preview = useMemo(() => (csvText.trim() ? parseCsvRecords(csvText) : { headers: [], rows: [] as ParsedCsvAttendee[] }), [csvText]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendees.filter((a) => {
      if (filter === 'checked_in' && !a.checkedIn) return false;
      if (filter === 'not_checked_in' && a.checkedIn) return false;
      if (filter === 'ticket_pending' && a.ticket_sent_at) return false;
      if (filter === 'volunteer' && !a.tags.includes('volunteer_opt_in')) return false;

      if (!q) return true;
      return (
        a.full_name.toLowerCase().includes(q) ||
        a.ticket_code.toLowerCase().includes(q) ||
        (a.major || '').toLowerCase().includes(q) ||
        a.emails.some((e) => e.toLowerCase().includes(q)) ||
        a.phones.some((p) => p.includes(q))
      );
    });
  }, [attendees, filter, search]);

  function openEditDrawer(att: AdminAttendee) {
    setEditing(att);
    setEditName(att.full_name);
    setEditCategory(att.category);
    setEditMajor(att.major || '');
    setEditEmails([...att.emails]);
    setEditPhones([...att.phones]);
    setEditVolunteer(att.tags.includes('volunteer_opt_in'));
    setNewEmailInput('');
    setNewPhoneInput('');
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

  async function handleSaveEdit() {
    if (!editing) return;
    setSavingEdit(true);
    try {
      const nextTags = editVolunteer
        ? Array.from(new Set([...editing.tags, 'volunteer_opt_in']))
        : editing.tags.filter((x) => x !== 'volunteer_opt_in');

      const res = await fetch(`/api/admin/attendees/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: editName,
          category: editCategory,
          major: editMajor,
          emails: editEmails,
          phones: editPhones,
          tags: nextTags,
        }),
      });
      if (res.ok) {
        setEditing(null);
        await onRefresh();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteAttendee(id: string) {
    const res = await fetch(`/api/admin/attendees/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setEditing(null);
      await onRefresh();
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ابحث بالاسم، الكود، أي إيميل أو موبايل...', 'Search name, code, any email or phone...')}
              className="w-full h-10 ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                ['all', t('الكل', 'All')],
                ['checked_in', t('حضر', 'Checked In')],
                ['not_checked_in', t('لم يحضر', 'Absent')],
                ['ticket_pending', t('تذكرة معلقة', 'Ticket Pending')],
                ['volunteer', t('راغب تطوع', 'Volunteer')],
              ] as Array<[FilterType, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`h-9 px-3 rounded-lg text-xs font-bold transition ${
                  filter === k
                    ? 'bg-[#0B1120] dark:bg-[#BE123C] text-white'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setImportOpen(true);
            setImportMsg('');
          }}
          className="h-10 px-4 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-xs font-bold flex items-center gap-2 shrink-0"
        >
          <Upload className="w-4 h-4" />
          <span>{t('استيراد CSV / Google Forms (800+)', 'Import CSV / Google Forms')}</span>
        </button>
      </div>

      {/* CRM Table */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between text-xs text-slate-500">
          <span className="font-bold">
            {t('عرض', 'Showing')} <span className="font-mono text-slate-900 dark:text-white tabular">{filtered.length}</span> {t('من', 'of')}{' '}
            <span className="font-mono tabular">{attendees.length}</span>
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {t('لا توجد نتائج مطابقة للبحث أو الفلتر الحالي.', 'No attendees match your search or filter.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10">
                <tr>
                  <th className="py-3 px-4 font-bold text-start">{t('الكود', 'Code')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('الاسم والتخصص', 'Name & Major')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('جهات الاتصال (متعدد)', 'Contacts (Multi)')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('الفئة', 'Category')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('الحضور', 'Check-in')}</th>
                  <th className="py-3 px-4 font-bold text-start">{t('الشهادة', 'Certificate')}</th>
                  <th className="py-3 px-4 font-bold text-end">{t('تعديل', 'Edit')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filtered.slice(0, 250).map((att) => (
                  <tr key={att.id} className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white tabular">{att.ticket_code}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{att.full_name}</div>
                      {att.major && <div className="text-[11px] text-slate-500">{att.major}</div>}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] tabular" dir="ltr">
                      <div className="text-slate-700 dark:text-slate-200">{att.phones.join(' | ') || '—'}</div>
                      <div className="text-slate-500 dark:text-slate-400">{att.emails.join(' | ') || '—'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold">
                        {att.category}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {att.checkedIn ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                          ✓ {att.gateName}
                        </span>
                      ) : (
                        <span className="text-slate-400">{t('لم يحضر', 'Pending')}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {att.certificate ? (
                        <span
                          className={
                            att.certificate.status === 'valid'
                              ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                              : 'text-rose-600 dark:text-rose-400 font-bold'
                          }
                        >
                          {att.certificate.serial_number} ({att.certificate.status})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
              <span className="text-[11px] text-slate-500">
                {t('يدعم UTF-8 BOM والعناوين العربية/الإنجليزية والرفع على دفعات 200 صف.', 'Supports UTF-8 BOM, Arabic/English headers, and 200-row batching.')}
              </span>
            </div>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              dir="ltr"
              placeholder={'Name,Email,Phone,Category,Major\nأحمد علي,ahmed@test.com,+201012345678,طالب جامعي,هندسة'}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono"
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

      {/* Slide-over Edit Drawer (Multi-Email & Multi-Phone) */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white dark:bg-[#0B1120] w-full max-w-md h-full p-6 border-s border-slate-200 dark:border-white/10 overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
              <div>
                <div className="font-mono text-xs text-[#BE123C] font-bold">{editing.ticket_code}</div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{t('تعديل بيانات وجهات اتصال المشارك', 'Edit Attendee & Multi-Contacts')}</h3>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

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
                    {(event?.categories || ['طالب جامعي', 'خريج / موظف', 'متطوع رسالة', 'ضيف VIP / متحدث']).map((c) => (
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
                onClick={() => handleDeleteAttendee(editing.id)}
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
