'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Filter,
  GitBranch,
  Mail,
  MessageSquare,
  Play,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Trash2,
  Webhook,
  Workflow,
  XCircle,
  Zap,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import { StudioEmptyState, StudioSkeleton, StudioSurface } from '@/components/ui/StudioPrimitives';

type ConnectorProvider = 'telegram' | 'notion' | 'google_sheets' | 'discord' | 'slack' | 'webhook' | 'email';

interface ConnectorItem {
  id: string;
  provider: ConnectorProvider;
  name: string;
  config_preview: Record<string, string>;
  status: 'connected' | 'error' | 'untested';
  last_latency_ms: number | null;
  last_error: string | null;
  last_tested_at: string | null;
  active: boolean;
}

interface AutomationRuleItem {
  id: string;
  name: string;
  trigger_event: string;
  condition_json: Record<string, unknown>;
  connector_id: string | null;
  action_type: ConnectorProvider;
  action_config: Record<string, unknown>;
  active: boolean;
  last_triggered_at: string | null;
  run_count: number;
  connector_integrations?: { id: string; name: string; provider: string; status: string } | null;
}

interface DomainEventItem {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'processing' | 'processed' | 'failed' | 'dead_letter';
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  dispatch_results: Array<Record<string, unknown>>;
  processed_at: string | null;
  created_at: string;
}

const PROVIDER_META: Record<
  ConnectorProvider,
  { labelAr: string; labelEn: string; icon: typeof Bot; badge: string }
> = {
  telegram: { labelAr: 'بوت تيليجرام', labelEn: 'Telegram Bot', icon: Bot, badge: 'Real-time Alerts' },
  notion: { labelAr: 'قاعدة Notion', labelEn: 'Notion Database', icon: Database, badge: 'CRM & Ops Sync' },
  google_sheets: { labelAr: 'Google Sheets (ثنائي)', labelEn: 'Google Sheets 2-Way', icon: FileSpreadsheet, badge: 'Code.gs Sync' },
  discord: { labelAr: 'Discord Webhook', labelEn: 'Discord Channel', icon: MessageSquare, badge: 'Team Ops' },
  slack: { labelAr: 'Slack Webhook', labelEn: 'Slack Channel', icon: MessageSquare, badge: 'Workspace' },
  webhook: { labelAr: 'Signed REST Webhook', labelEn: 'Custom Signed Webhook', icon: Webhook, badge: 'HMAC-SHA256' },
  email: { labelAr: 'بريد تنبيهي (SMTP/Resend)', labelEn: 'Alert Email', icon: Mail, badge: 'Email Pool' },
};

const TRIGGER_OPTIONS = [
  { value: 'attendee.registered', labelAr: 'تسجيل مشارك جديد (attendee.registered)', labelEn: 'Attendee Registered' },
  { value: 'order.paid', labelAr: 'اعتماد دفع طلب (order.paid)', labelEn: 'Paid Order Confirmed' },
  { value: 'gate.checked_in', labelAr: 'تسجيل دخول عند البوابة (gate.checked_in)', labelEn: 'Gate Check-in Scanned' },
  { value: 'certificate.issued', labelAr: 'إصدار شهادة موثقة (certificate.issued)', labelEn: 'Certificate Issued' },
  { value: 'incident.created', labelAr: 'تسجيل بلاغ/أزمة (incident.created)', labelEn: 'Operations Incident Created' },
  { value: 'lead.captured', labelAr: 'تسجيل عميل عارض (lead.captured)', labelEn: 'Exhibitor Lead Captured' },
  { value: '*', labelAr: 'جميع أحداث المنصة (*)', labelEn: 'All Platform Events (*)' },
];

export function ConnectorsAutomationsTab({ eventId }: { eventId?: string }) {
  const { t } = usePreferences();
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [connectors, setConnectors] = useState<ConnectorItem[]>([]);
  const [rules, setRules] = useState<AutomationRuleItem[]>([]);
  const [domainEvents, setDomainEvents] = useState<DomainEventItem[]>([]);
  const [summary, setSummary] = useState({ pending: 0, processed: 0, failed: 0, deadLetter: 0 });

  // Add Connector Form
  const [provider, setProvider] = useState<ConnectorProvider>('telegram');
  const [connName, setConnName] = useState('');
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [notionKey, setNotionKey] = useState('');
  const [notionDbId, setNotionDbId] = useState('');
  const [notionTitleProp, setNotionTitleProp] = useState('Name');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [endpointSecret, setEndpointSecret] = useState('');
  const [alertEmail, setAlertEmail] = useState('');
  const [savingConn, setSavingConn] = useState(false);
  const [testingConnId, setTestingConnId] = useState('');

  // Rule Builder Form
  const [ruleName, setRuleName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('incident.created');
  const [condField, setCondField] = useState('');
  const [condOp, setCondOp] = useState('eq');
  const [condValue, setCondValue] = useState('');
  const [selectedConnectorId, setSelectedConnectorId] = useState('');
  const [messageTemplate, setMessageTemplate] = useState(
    '🚨 [{{eventType}}] {{fullName}} {{severity}} — {{zone}} {{description}}'
  );
  const [savingRule, setSavingRule] = useState(false);

  // Outbox Filter & Worker
  const [outboxFilter, setOutboxFilter] = useState<'all' | 'pending' | 'processed' | 'failed' | 'dead_letter'>('all');
  const [workerBusy, setWorkerBusy] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState('');

  const loadAutomations = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/automations', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      setConnectors(json.connectors || []);
      setRules(json.rules || []);
      setDomainEvents(json.domainEvents || []);
      setSummary(json.summary || { pending: 0, processed: 0, failed: 0, deadLetter: 0 });
      if (!selectedConnectorId && json.connectors?.[0]?.id) {
        setSelectedConnectorId(json.connectors[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedConnectorId]);

  useEffect(() => {
    loadAutomations();
  }, [loadAutomations]);

  async function handleCreateConnector(e: React.FormEvent) {
    e.preventDefault();
    setSavingConn(true);
    setNotice('');
    try {
      const config =
        provider === 'telegram'
          ? { botToken, chatId }
          : provider === 'notion'
            ? { apiKey: notionKey, databaseId: notionDbId, titleProperty: notionTitleProp }
            : provider === 'email'
              ? { recipientEmail: alertEmail }
              : provider === 'webhook'
                ? { url: endpointUrl, secret: endpointSecret }
                : { webhookUrl: endpointUrl, secret: endpointSecret };

      const res = await fetch('/api/admin/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'connector',
          provider,
          name: connName.trim() || PROVIDER_META[provider].labelEn,
          config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'Failed to save connector');
        return;
      }
      setConnName('');
      setBotToken('');
      setChatId('');
      setNotionKey('');
      setNotionDbId('');
      setEndpointUrl('');
      setEndpointSecret('');
      setAlertEmail('');
      if (data.connector?.id) setSelectedConnectorId(data.connector.id);
      setNotice(t('تم حفظ وتشفير الموصل بنجاح (AES-256-GCM) ✓', 'Connector encrypted & saved ✓'));
      await loadAutomations();
    } finally {
      setSavingConn(false);
    }
  }

  async function testConnector(id: string) {
    setTestingConnId(id);
    setNotice('');
    try {
      const res = await fetch('/api/admin/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'test_connector', id }),
      });
      const json = await res.json();
      setNotice(
        json.ok
          ? t(`اتصال ناجح (${json.latencyMs}ms) ✓`, `Connected (${json.latencyMs}ms) ✓`)
          : `${t('فشل الاختبار:', 'Connection failed:')} ${json.error || json.statusCode}`
      );
      await loadAutomations();
    } finally {
      setTestingConnId('');
    }
  }

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedConnectorId) {
      setNotice(t('أضف موصلاً أو اختر موصلاً أولاً', 'Please select or create a target connector first'));
      return;
    }
    setSavingRule(true);
    setNotice('');
    try {
      const conditionJson =
        condField.trim() && condValue.trim()
          ? { field: condField.trim(), op: condOp, value: condValue.trim() }
          : {};

      const res = await fetch('/api/admin/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'rule',
          eventId,
          name: ruleName.trim() || `${triggerEvent} workflow`,
          triggerEvent,
          conditionJson,
          connectorId: selectedConnectorId,
          actionConfig: { messageTemplate },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(json.error || 'Failed to create automation rule');
        return;
      }
      setRuleName('');
      setCondField('');
      setCondValue('');
      setNotice(t('تم تفعيل قاعدة الأتمتة بنجاح ✓', 'Automation rule activated ✓'));
      await loadAutomations();
    } finally {
      setSavingRule(false);
    }
  }

  async function runOutboxWorker(opts?: { includeDeadLetter?: boolean; domainEventId?: string }) {
    setWorkerBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/workers/outbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          includeDeadLetter: Boolean(opts?.includeDeadLetter),
          domainEventId: opts?.domainEventId,
          forceNow: true,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(
          t(
            `Outbox Worker: فحص ${json.scanned} • تم تنفيذ ${json.processed} • فشل ${json.failed} • Dead-Letter ${json.deadLettered}`,
            `Outbox Worker: scanned ${json.scanned}, processed ${json.processed}, failed ${json.failed}, dead-letter ${json.deadLettered}`
          )
        );
      } else {
        setNotice(json.error || 'Worker run failed');
      }
      await loadAutomations();
    } finally {
      setWorkerBusy(false);
    }
  }

  async function simulateTestEvent() {
    setWorkerBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/admin/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'simulate_event',
          eventId,
          eventType: triggerEvent === '*' ? 'incident.created' : triggerEvent,
          payload: {
            fullName: 'Workflow Smoke Verification',
            severity: condField === 'severity' && condValue ? condValue : 'critical',
            category: condField === 'category' && condValue ? condValue : 'VIP',
            zone: 'Main Hall',
            rating: 5,
            description: 'Simulated automation event from GateOS Workflows Studio',
          },
        }),
      });
      if (res.ok) {
        setNotice(t('تم إطلاق الحدث إلى Event Bus ومعالجته ✓', 'Event emitted to Outbox Bus ✓'));
      }
      await loadAutomations();
    } finally {
      setWorkerBusy(false);
    }
  }

  if (loading) return <StudioSkeleton rows={3} />;

  const filteredEvents = domainEvents.filter(
    (e) => outboxFilter === 'all' || e.status === outboxFilter
  );

  return (
    <div className="space-y-6">
      {notice && (
        <div
          data-testid="automations-notice"
          className="rounded-xl px-4 py-3 bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-2"
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="opacity-70 hover:opacity-100">
            ✕
          </button>
        </div>
      )}

      {/* 1. Connectors Vault Grid */}
      <StudioSurface className="p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#BE123C]/10 border border-[#BE123C]/20 flex items-center justify-center text-[#BE123C]">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t('الموصلات الخارجية المشفّرة (Connectors Vault)', 'Encrypted External Connectors Vault')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  'Telegram Bot • Notion Database • Google Sheets 2-Way • Discord • Slack • Signed Webhooks (AES-256-GCM)',
                  'Connect Telegram, Notion, Google Sheets, Discord, Slack, or HMAC Signed Webhooks'
                )}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular">
            {connectors.length} {t('موصل', 'connectors')}
          </span>
        </div>

        {/* Provider Tabs & Setup Form */}
        <form
          onSubmit={handleCreateConnector}
          className="p-4 rounded-xl bg-slate-50/90 dark:bg-[#111827]/75 border border-slate-200/80 dark:border-white/[0.08] space-y-4"
        >
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(PROVIDER_META) as ConnectorProvider[]).map((key) => {
              const meta = PROVIDER_META[key];
              const Icon = meta.icon;
              const active = provider === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setProvider(key)}
                  className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition ${
                    active
                      ? 'bg-[#0B1120] dark:bg-white text-white dark:text-[#0B1120] border-transparent'
                      : 'bg-white dark:bg-white/[0.03] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t(meta.labelAr, meta.labelEn)}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <input
              value={connName}
              onChange={(e) => setConnName(e.target.value)}
              placeholder={t('اسم تعريفي للموصل (مثال: غرفة العمليات Telegram)', 'Connector label (e.g. Ops Telegram Group)')}
              className="h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
            />

            {provider === 'telegram' && (
              <>
                <input
                  required
                  type="password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  dir="ltr"
                  placeholder="Bot Token (123456:ABC...)"
                  className="h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
                />
                <input
                  required
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  dir="ltr"
                  placeholder="Chat / Group ID (-100...)"
                  className="h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
                />
              </>
            )}

            {provider === 'notion' && (
              <>
                <input
                  required
                  type="password"
                  value={notionKey}
                  onChange={(e) => setNotionKey(e.target.value)}
                  dir="ltr"
                  placeholder="Notion Integration Token (ntn_...)"
                  className="h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
                />
                <div className="flex gap-2">
                  <input
                    required
                    value={notionDbId}
                    onChange={(e) => setNotionDbId(e.target.value)}
                    dir="ltr"
                    placeholder="Database ID"
                    className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
                  />
                  <input
                    value={notionTitleProp}
                    onChange={(e) => setNotionTitleProp(e.target.value)}
                    dir="ltr"
                    placeholder="Title Prop (Name)"
                    className="w-28 h-9 px-2.5 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
                  />
                </div>
              </>
            )}

            {(provider === 'google_sheets' || provider === 'discord' || provider === 'slack' || provider === 'webhook') && (
              <>
                <input
                  required
                  type="url"
                  value={endpointUrl}
                  onChange={(e) => setEndpointUrl(e.target.value)}
                  dir="ltr"
                  placeholder={
                    provider === 'google_sheets'
                      ? 'Apps Script / Sheets Webhook URL (https://...)'
                      : 'Webhook URL (https://...)'
                  }
                  className="h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
                />
                <input
                  type="password"
                  value={endpointSecret}
                  onChange={(e) => setEndpointSecret(e.target.value)}
                  dir="ltr"
                  placeholder={t('سر التوقيع الاختياري (HMAC / Secret)', 'Optional HMAC / Shared Secret')}
                  className="h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
                />
              </>
            )}

            {provider === 'email' && (
              <input
                required
                type="email"
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                dir="ltr"
                placeholder="ops-alerts@organization.org"
                className="sm:col-span-2 h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
              />
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingConn}
              className="h-9 px-4 rounded-xl bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingConn ? '...' : t('حفظ وتشفير الموصل', 'Encrypt & Save Connector')}</span>
            </button>
          </div>
        </form>

        {/* Saved Connectors Grid */}
        {connectors.length === 0 ? (
          <StudioEmptyState
            compact
            icon={Zap}
            title={t('لا توجد موصلات مربوطة بعد', 'No Connectors Configured Yet')}
            description={t(
              'اربط Telegram Bot أو Notion أو Google Sheets لتفعيل التدفقات التلقائية فور وقوع الأحداث.',
              'Add Telegram, Notion, Google Sheets, or Custom Webhooks above to power real-time workflows.'
            )}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {connectors.map((c) => {
              const meta = PROVIDER_META[c.provider];
              const Icon = meta.icon;
              return (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.08] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#BE123C]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate text-slate-900 dark:text-white">{c.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{meta.badge}</div>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        c.status === 'connected'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : c.status === 'error'
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          c.status === 'connected'
                            ? 'bg-emerald-500'
                            : c.status === 'error'
                              ? 'bg-rose-500'
                              : 'bg-amber-500'
                        }`}
                      />
                      {c.status === 'connected'
                        ? `Connected${c.last_latency_ms !== null ? ` • ${c.last_latency_ms}ms` : ''}`
                        : c.status === 'error'
                          ? 'Error'
                          : 'Untested'}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 space-y-0.5 truncate" dir="ltr">
                    {Object.entries(c.config_preview || {}).map(([k, v]) => (
                      <div key={k} className="truncate">
                        {k}: {String(v)}
                      </div>
                    ))}
                    {c.last_error && <div className="text-rose-500 truncate">{c.last_error}</div>}
                  </div>

                  <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-white/[0.06]">
                    <button
                      type="button"
                      disabled={testingConnId === c.id}
                      onClick={() => testConnector(c.id)}
                      className="h-7 px-2.5 rounded-lg bg-white dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] text-[11px] font-bold flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      <Activity className="w-3 h-3 text-emerald-500" />
                      <span>{testingConnId === c.id ? '...' : t('اختبار الاتصال', 'Test Latency')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/admin/automations', {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ kind: 'connector', id: c.id, active: !c.active }),
                        });
                        await loadAutomations();
                      }}
                      className="h-7 px-2 rounded-lg border border-slate-200/80 dark:border-white/[0.08] text-[11px] font-bold"
                      title={c.active ? 'Disable' : 'Enable'}
                    >
                      <Power className={`w-3 h-3 ${c.active ? 'text-emerald-500' : 'text-slate-400'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/automations?kind=connector&id=${c.id}`, { method: 'DELETE' });
                        await loadAutomations();
                      }}
                      className="h-7 px-2 rounded-lg border border-rose-500/20 text-rose-500 hover:bg-rose-500/10 ms-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </StudioSurface>

      {/* 2. n8n Visual If-This-Then-That Workflow Builder */}
      <StudioSurface className="p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500">
              <Workflow className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t('محرك قواعد الأتمتة المرئي (If-This-Then-That)', 'Visual Workflow & Automation Engine')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('اربط أحداث GateOS المباشرة بشروط ذكية وتنفيذ تلقائي عبر الموصلات', 'Route live domain events through filters to connected integrations')}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={workerBusy}
            onClick={simulateTestEvent}
            className="h-9 px-3.5 rounded-xl bg-[#0B1120] dark:bg-white/[0.08] border border-transparent dark:border-white/[0.1] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
          >
            <Play className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t('إطلاق حدث تجريبي الآن', 'Simulate Live Event')}</span>
          </button>
        </div>

        {/* Visual Flow Pipeline Nodes */}
        <form
          onSubmit={handleCreateRule}
          className="p-4 rounded-xl bg-slate-50/90 dark:bg-[#111827]/75 border border-slate-200/80 dark:border-white/[0.08] space-y-4"
        >
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-[#BE123C]/10 text-[#BE123C] border border-[#BE123C]/20 flex items-center gap-1">
              <Zap className="w-3 h-3" /> 1. TRIGGER: {triggerEvent}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 rtl:rotate-180" />
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1">
              <Filter className="w-3 h-3" /> 2. FILTER: {condField && condValue ? `${condField} ${condOp} ${condValue}` : t('كل الأحداث', 'Always Match')}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 rtl:rotate-180" />
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
              <GitBranch className="w-3 h-3" /> 3. ACTION: {connectors.find((c) => c.id === selectedConnectorId)?.name || t('اختر موصلاً', 'Pick Connector')}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 text-xs">
            <input
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder={t('اسم القاعدة (مثال: تنبيه أزمة حرجة)', 'Workflow rule name')}
              className="lg:col-span-3 h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
            />
            <select
              value={triggerEvent}
              onChange={(e) => setTriggerEvent(e.target.value)}
              className="lg:col-span-3 h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
            >
              {TRIGGER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="text-slate-900">
                  {t(opt.labelAr, opt.labelEn)}
                </option>
              ))}
            </select>
            <div className="lg:col-span-3 flex gap-1.5">
              <input
                value={condField}
                onChange={(e) => setCondField(e.target.value)}
                dir="ltr"
                placeholder="severity / category"
                className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
              />
              <select
                value={condOp}
                onChange={(e) => setCondOp(e.target.value)}
                dir="ltr"
                className="w-14 shrink-0 h-9 px-1 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
              >
                <option value="eq">=</option>
                <option value="contains">~</option>
                <option value="gte">&gt;=</option>
              </select>
              <input
                value={condValue}
                onChange={(e) => setCondValue(e.target.value)}
                dir="ltr"
                placeholder="critical"
                className="w-24 shrink-0 h-9 px-2.5 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] font-mono"
              />
            </div>
            <select
              value={selectedConnectorId}
              onChange={(e) => setSelectedConnectorId(e.target.value)}
              className="lg:col-span-3 h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
            >
              <option value="">{t('اختر الموصل الهدف...', 'Select target connector...')}</option>
              {connectors.map((c) => (
                <option key={c.id} value={c.id} className="text-slate-900">
                  {c.name} ({c.provider})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              placeholder={t('قالب الرسالة المرسلة...', 'Message payload template...')}
              className="flex-1 min-w-[240px] h-9 px-3 rounded-lg bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-xs font-mono"
            />
            <button
              type="submit"
              disabled={savingRule}
              className="h-9 px-4 rounded-xl bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingRule ? '...' : t('حفظ وتفعيل القاعدة', 'Create Workflow Rule')}</span>
            </button>
          </div>
        </form>

        {rules.length === 0 ? (
          <StudioEmptyState
            compact
            icon={Workflow}
            title={t('لا توجد قواعد أتمتة نشطة', 'No Workflow Rules Created')}
            description={t(
              'أنشئ أول قاعدة أعلاه (مثال: عند حدوث بلاغ incident.created بدرجة critical ← أرسل فوراً على Telegram/Webhook).',
              'Build your first If-This-Then-That rule above to automate alerts & external CRM sync.'
            )}
          />
        ) : (
          <div className="space-y-2">
            {rules.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-white">{r.name}</span>
                    <span dir="ltr" className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-white/[0.08] font-mono text-[10px]">
                      {r.trigger_event}
                    </span>
                    <span className="text-[11px] text-slate-500">➔</span>
                    <span className="font-bold text-[#BE123C]">
                      {r.connector_integrations?.name || r.action_type}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular" dir="ltr">
                    Runs: {r.run_count || 0}
                    {r.last_triggered_at ? ` • Last: ${new Date(r.last_triggered_at).toLocaleString()}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/admin/automations', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ kind: 'rule', id: r.id, active: !r.active }),
                      });
                      await loadAutomations();
                    }}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold ${
                      r.active
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'border-slate-200 dark:border-white/[0.08] text-slate-400'
                    }`}
                  >
                    {r.active ? t('مفعّلة', 'Active') : t('متوقفة', 'Paused')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/automations?kind=rule&id=${r.id}`, { method: 'DELETE' });
                      await loadAutomations();
                    }}
                    className="h-8 px-2.5 rounded-lg border border-rose-500/20 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </StudioSurface>

      {/* 3. Transactional Outbox & Dead-Letter Queue Inspector */}
      <StudioSurface className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-emerald-500" />
              <span>{t('مراقب طابور الأحداث و Dead-Letter Queue (Outbox Inspector)', 'Transactional Outbox & Dead-Letter Inspector')}</span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'سجل غير قابل للفقدان لكل أحداث النظام مع إعادة المحاولة الآلية وعند الطلب',
                'Durable domain_events ledger with automatic backoff and one-click Dead-Letter replay'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={workerBusy}
              onClick={() => runOutboxWorker({ includeDeadLetter: false })}
              className="h-9 px-3 rounded-xl border border-slate-200/80 dark:border-white/[0.1] text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/[0.05]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${workerBusy ? 'animate-spin' : ''}`} />
              <span>{t('تشغيل Outbox Worker', 'Run Outbox Worker')}</span>
            </button>
            <button
              type="button"
              disabled={workerBusy}
              onClick={() => runOutboxWorker({ includeDeadLetter: true })}
              className="h-9 px-3 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('إعادة تشغيل الفاشل', 'Replay Failed / DLQ')}</span>
            </button>
          </div>
        </div>

        {/* Status Filter Bar */}
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { key: 'all' as const, label: `${t('الكل', 'All')} (${domainEvents.length})` },
            { key: 'processed' as const, label: `Processed (${summary.processed})` },
            { key: 'pending' as const, label: `Pending (${summary.pending})` },
            { key: 'failed' as const, label: `Failed (${summary.failed})` },
            { key: 'dead_letter' as const, label: `Dead-Letter (${summary.deadLetter})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setOutboxFilter(tab.key)}
              className={`h-8 px-3 rounded-lg font-bold tabular border transition ${
                outboxFilter === tab.key
                  ? 'bg-[#0B1120] dark:bg-white text-white dark:text-[#0B1120] border-transparent'
                  : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredEvents.length === 0 ? (
          <StudioEmptyState
            compact
            icon={AlertTriangle}
            title={t('لا توجد أحداث ضمن هذا الفلتر', 'No Outbox Events Match Filter')}
            description={t(
              'أي تسجيل مشارك أو مسح بوابة أو اعتماد دفع أو بلاغ يتم تسجيله هنا لحظياً.',
              'Domain events appear here automatically whenever registrations, scans, payments, or incidents happen.'
            )}
          />
        ) : (
          <div className="space-y-2">
            {filteredEvents.slice(0, 30).map((ev) => {
              const expanded = expandedEventId === ev.id;
              return (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.08] text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {ev.status === 'processed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : ev.status === 'failed' || ev.status === 'dead_letter' ? (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      ) : (
                        <RefreshCw className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                      <span dir="ltr" className="font-mono font-bold text-slate-900 dark:text-white">
                        {ev.event_type}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          ev.status === 'processed'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : ev.status === 'dead_letter'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : ev.status === 'failed'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {ev.status} • {ev.attempts}/{ev.max_attempts}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-sans tabular text-slate-500">
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                      {(ev.status === 'failed' || ev.status === 'dead_letter' || ev.status === 'pending') && (
                        <button
                          type="button"
                          onClick={() => runOutboxWorker({ includeDeadLetter: true, domainEventId: ev.id })}
                          className="h-7 px-2.5 rounded-lg bg-[#BE123C] text-white text-[11px] font-bold"
                        >
                          {t('إعادة', 'Retry')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedEventId(expanded ? '' : ev.id)}
                        className="h-7 px-2.5 rounded-lg border border-slate-200/80 dark:border-white/[0.08] text-[11px] font-bold"
                      >
                        {expanded ? t('إخفاء', 'Hide') : 'JSON'}
                      </button>
                    </div>
                  </div>

                  {ev.last_error && (
                    <div className="text-[11px] font-mono text-rose-500" dir="ltr">
                      Error: {ev.last_error}
                    </div>
                  )}

                  {expanded && (
                    <pre
                      dir="ltr"
                      className="p-3 rounded-lg bg-[#070A12] text-slate-200 text-[11px] font-mono overflow-x-auto"
                    >
                      {JSON.stringify({ payload: ev.payload, dispatch_results: ev.dispatch_results }, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </StudioSurface>
    </div>
  );
}
