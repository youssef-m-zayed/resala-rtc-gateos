'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BellRing,
  Command,
  CornerDownLeft,
  Download,
  FileBarChart2,
  Languages,
  Layers,
  MonitorPlay,
  Moon,
  Plus,
  QrCode,
  Search,
  Send,
  Sun,
  UserCheck,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import type { AdminAttendee, AdminEvent } from './AdminTypes';

export interface CommandActionItem {
  id: string;
  title: string;
  subtitle: string;
  group: 'action' | 'navigate' | 'attendee';
  shortcut?: string;
  run: () => void | Promise<void>;
  icon: typeof Zap;
}

export function CommandEngineModal({
  open,
  onClose,
  event,
  attendees,
  onNavigateTab,
  onOpenNewEvent,
  onOpenAttendeeDrawer,
  onRunOutboxWorker,
  onRunReminders,
  onTestFirstWebhook,
}: {
  open: boolean;
  onClose: () => void;
  event: AdminEvent | null;
  attendees: AdminAttendee[];
  onNavigateTab: (
    tab: 'dashboard' | 'team' | 'crm' | 'tickets' | 'finance' | 'pr' | 'ops' | 'certificates' | 'automations' | 'settings'
  ) => void;
  onOpenNewEvent: () => void;
  onOpenAttendeeDrawer: (id: string) => void;
  onRunOutboxWorker: () => Promise<void>;
  onRunReminders: () => Promise<void>;
  onTestFirstWebhook: () => Promise<void>;
}) {
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  const staticActions = useMemo<CommandActionItem[]>(() => {
    const evQs = event?.id ? `?eventId=${encodeURIComponent(event.id)}` : '';
    const evSlugQs = event?.slug ? `?event=${encodeURIComponent(event.slug)}` : '';
    return [
      {
        id: 'act-new-event',
        title: t('إنشاء فعالية جديدة', 'Create New Event'),
        subtitle: t('فتح نافذة إطلاق فعالية ضمن المنظمة', 'Launch a new event inside your workspace'),
        group: 'action',
        shortcut: 'N E',
        icon: Plus,
        run: () => onOpenNewEvent(),
      },
      {
        id: 'nav-automations',
        title: t('فتح الموصلات والأتمتة (n8n Workflows)', 'Open Connectors & Automations'),
        subtitle: t('Telegram / Notion / Google Sheets / Outbox Queue', 'Manage Telegram, Notion, Sheets & Outbox queue'),
        group: 'navigate',
        shortcut: 'G A',
        icon: Workflow,
        run: () => onNavigateTab('automations'),
      },
      {
        id: 'act-run-outbox',
        title: t('تشغيل معالج Outbox وإعادة المحاولة الآن', 'Run Outbox Queue Worker Now'),
        subtitle: t('معالجة الأحداث المعلقة وإعادة إرسال Dead-Letter', 'Flush pending domain events & retry failed connectors'),
        group: 'action',
        shortcut: 'R O',
        icon: Zap,
        run: () => onRunOutboxWorker(),
      },
      {
        id: 'act-test-webhook',
        title: t('إطلاق Webhook اختباري الآن', 'Fire Test Webhook Ping'),
        subtitle: t('اختبار اتصال وزمن استجابة أول Endpoint مفعل', 'Send signed ping to first active webhook endpoint'),
        group: 'action',
        shortcut: 'T W',
        icon: Webhook,
        run: () => onTestFirstWebhook(),
      },
      {
        id: 'act-reminders',
        title: t('إرسال تذكيرات الـ 24 ساعة الآن', 'Send 24h Event Reminders Now'),
        subtitle: t('تشغيل دفعة التذكير عبر محرك البريد', 'Run automated reminder dispatch via email pool'),
        group: 'action',
        icon: BellRing,
        run: () => onRunReminders(),
      },
      {
        id: 'nav-gate',
        title: t('فتح بوابة الدخول والورش (/gate)', 'Open Gate Scanner (/gate)'),
        subtitle: t('مسح QR وتحضير الورش IN/OUT', 'Scan tickets and track workshop attendance'),
        group: 'navigate',
        icon: QrCode,
        run: () => {
          window.open(`/gate${evSlugQs}`, '_blank', 'noopener,noreferrer');
        },
      },
      {
        id: 'nav-exhibitor',
        title: t('فتح بوابة العارضين (/exhibitor)', 'Open Exhibitor Scanner (/exhibitor)'),
        subtitle: t('مسح زوار أجنحة الرعاة وتصدير Leads', 'Capture sponsor booth leads and export CSV'),
        group: 'navigate',
        icon: UserCheck,
        run: () => {
          window.open('/exhibitor', '_blank', 'noopener,noreferrer');
        },
      },
      {
        id: 'nav-staff',
        title: t('فتح بوابة المنظمين والورديات (/staff)', 'Open Staff Workspace (/staff)'),
        subtitle: t('تسجيل حضور الوردية، المهام، والبلاغات', 'Shift clock-in, tasks & zone incidents'),
        group: 'navigate',
        icon: UserCheck,
        run: () => {
          window.open('/staff', '_blank', 'noopener,noreferrer');
        },
      },
      {
        id: 'nav-team-hub',
        title: t('إدارة الفريق وحسابات الرعاة والبوابات', 'Open Team, Sponsors & Portals Hub'),
        subtitle: t('إنشاء حسابات الموظفين والعارضين والمتحدثين', 'Create & link crew, exhibitor & speaker accounts'),
        group: 'navigate',
        icon: Layers,
        run: () => onNavigateTab('team'),
      },
      {
        id: 'nav-projector',
        title: t('فتح شاشة البروجكتور الحية (/projector)', 'Open Projector Wall (/projector)'),
        subtitle: t('شاشة القاعة اللحظية للترحيب والأسئلة', 'Live stage welcome wall & featured questions'),
        group: 'navigate',
        icon: MonitorPlay,
        run: () => {
          window.open(`/projector${evSlugQs}`, '_blank', 'noopener,noreferrer');
        },
      },
      {
        id: 'act-report',
        title: t('فتح وتصدير التقرير التنفيذي PDF', 'Open & Export Executive Report PDF'),
        subtitle: t('ملخص الحضور والميزانية وتقييم NPS', 'Attendance, budget, PR links & NPS printable report'),
        group: 'action',
        icon: FileBarChart2,
        run: () => {
          window.open(`/admin/report${evQs}`, '_blank', 'noopener,noreferrer');
        },
      },
      {
        id: 'act-backup',
        title: t('تصدير نسخة احتياطية JSON كاملة', 'Download Full JSON Backup'),
        subtitle: t('تنزيل بيانات الفعالية والمسجلين والشهادات', 'Export event, attendees & certificates archive'),
        group: 'action',
        icon: Download,
        run: () => {
          window.open('/api/admin/backup', '_blank', 'noopener,noreferrer');
        },
      },
      {
        id: 'nav-finance',
        title: t('الانتقال إلى المالية والتذاكر المدفوعة', 'Open Finance & Paid Tiers'),
        subtitle: t('اعتماد إيصالات InstaPay وأكواد الخصم', 'Approve InstaPay receipts & manage ticket tiers'),
        group: 'navigate',
        icon: Layers,
        run: () => onNavigateTab('finance'),
      },
      {
        id: 'nav-tickets',
        title: t('الانتقال إلى استوديو التذاكر والحملات', 'Open Tickets & Bulk Dispatch'),
        subtitle: t('إرسال التذاكر والشهادات عبر محرك البريد', 'Send boarding passes & bulk campaigns'),
        group: 'navigate',
        icon: Send,
        run: () => onNavigateTab('tickets'),
      },
      {
        id: 'act-theme',
        title:
          theme === 'dark'
            ? t('التبديل إلى وضع Crisp Daylight النهاري', 'Switch to Crisp Daylight Theme')
            : t('التبديل إلى وضع Obsidian Studio الليلي', 'Switch to Obsidian Studio Dark Theme'),
        subtitle: t('تحديث فوري لواجهة العمل', 'Instant workspace appearance toggle'),
        group: 'action',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => toggleTheme(),
      },
      {
        id: 'act-lang',
        title:
          lang === 'ar'
            ? 'Switch Interface Language to English (LTR)'
            : 'تبديل لغة الواجهة إلى العربية (RTL)',
        subtitle: t('تغيير الاتجاه والترجمة فوراً', 'Toggle RTL/LTR locale immediately'),
        group: 'action',
        icon: Languages,
        run: () => toggleLang(),
      },
    ];
  }, [
    event?.id,
    event?.slug,
    lang,
    onNavigateTab,
    onOpenNewEvent,
    onRunOutboxWorker,
    onRunReminders,
    onTestFirstWebhook,
    t,
    theme,
    toggleLang,
    toggleTheme,
  ]);

  const items = useMemo<CommandActionItem[]>(() => {
    const q = query.trim().toLowerCase();
    const matchedActions = staticActions.filter(
      (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );

    const matchedAttendees: CommandActionItem[] = attendees
      .filter(
        (a) =>
          !q ||
          a.full_name.toLowerCase().includes(q) ||
          a.ticket_code.toLowerCase().includes(q) ||
          (a.certificate?.serial_number || '').toLowerCase().includes(q) ||
          a.phones.some((p) => p.includes(q)) ||
          a.emails.some((e) => e.toLowerCase().includes(q))
      )
      .slice(0, q ? 8 : 4)
      .map((a) => ({
        id: `att-${a.id}`,
        title: a.full_name,
        subtitle: `${a.ticket_code}${a.emails[0] ? ` • ${a.emails[0]}` : ''}${a.phones[0] ? ` • ${a.phones[0]}` : ''}`,
        group: 'attendee' as const,
        shortcut: a.certificate ? a.certificate.serial_number : a.category,
        icon: Search,
        run: () => onOpenAttendeeDrawer(a.id),
      }));

    return [...matchedActions, ...matchedAttendees];
  }, [attendees, onOpenAttendeeDrawer, query, staticActions]);

  useEffect(() => {
    setSelectedIndex((prev) => (items.length === 0 ? 0 : Math.min(prev, items.length - 1)));
  }, [items.length]);

  async function executeItem(item: CommandActionItem) {
    setBusyId(item.id);
    try {
      await item.run();
      onClose();
    } finally {
      setBusyId('');
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-20 p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1D1D1F] border border-slate-200/90 dark:border-white/[0.1] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl"
          >
            {/* Search & Command Input */}
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.08]">
              <Command className="w-4 h-4 text-[#0071E3] shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
                  } else if (e.key === 'Enter' && items[selectedIndex]) {
                    e.preventDefault();
                    executeItem(items[selectedIndex]);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    onClose();
                  }
                }}
                placeholder={t(
                  'ابحث عن مشارك أو نفّذ أمراً (إنشاء فعالية، Outbox، تصدير، ثيم)...',
                  'Search attendee, run action (create event, outbox, export, theme)...'
                )}
                className="flex-1 bg-transparent text-xs sm:text-sm outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
              />
              <kbd
                dir="ltr"
                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] font-mono text-[10px] text-slate-500"
              >
                ESC
              </kbd>
            </div>

            {/* Results List */}
            <div className="max-h-96 overflow-y-auto p-2 space-y-1">
              {items.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {t('لا توجد أوامر أو سجلات مطابقة.', 'No matching commands or attendees.')}
                </div>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={busyId === item.id}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => executeItem(item)}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-start transition ${
                        active
                          ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                            active
                              ? 'bg-[#0071E3] text-white border-[#0071E3]'
                              : 'bg-slate-50 dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 border-slate-200/80 dark:border-white/[0.08]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.shortcut && (
                          <span
                            dir="ltr"
                            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular"
                          >
                            {item.shortcut}
                          </span>
                        )}
                        {active && <CornerDownLeft className="w-3.5 h-3.5 text-slate-400" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div className="px-4 py-2 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02] flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
              <span>{t('استخدم ↑ ↓ للتنقل و Enter للتنفيذ الفوري', 'Use ↑ ↓ to navigate and Enter to execute')}</span>
              <span dir="ltr" className="font-mono">GateOS Command Engine</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
